// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as ClientIO, type Socket as ClientSocket } from 'socket.io-client';
import { GameManager } from '../../game/GameManager';
import { createIoServer, type TetrisServer } from '../ioServer';

let httpServer: HttpServer;
let ioServer: TetrisServer;
let port = 0;
const clients: ClientSocket[] = [];

const startServer = (): Promise<void> =>
  new Promise((resolve) => {
    const manager = new GameManager(() => 4242); // fixed seed → deterministic pieces
    httpServer = createServer();
    ioServer = createIoServer(httpServer, manager);
    httpServer.listen(() => {
      port = (httpServer.address() as AddressInfo).port;
      resolve();
    });
  });

const connect = (): ClientSocket => {
  const socket = ClientIO(`http://localhost:${port}`, { forceNew: true, transports: ['websocket'] });
  clients.push(socket);
  return socket;
};

const waitFor = <T = Record<string, unknown>>(socket: ClientSocket, event: string): Promise<T> =>
  new Promise((resolve) => socket.once(event, (payload: T) => resolve(payload)));

// Resolves on the first event whose payload matches `predicate`, ignoring earlier ones.
// Avoids races where a `server:lobby` from a prior join arrives after the listener attaches.
const waitForMatching = <T = Record<string, unknown>>(
  socket: ClientSocket,
  event: string,
  predicate: (payload: T) => boolean,
): Promise<T> =>
  new Promise((resolve) => {
    const handler = (payload: T): void => {
      if (predicate(payload)) {
        socket.off(event, handler);
        resolve(payload);
      }
    };
    socket.on(event, handler);
  });

const join = (socket: ClientSocket, room: string, name: string): Promise<{ ok: boolean; you?: { isHost: boolean }; reason?: string }> =>
  new Promise((resolve) => socket.emit('client:join', { room, name }, resolve));

const start = (socket: ClientSocket): Promise<{ ok: boolean }> =>
  new Promise((resolve) => socket.emit('client:start', { mode: {} }, resolve));

beforeEach(() => startServer());

afterEach(async () => {
  clients.forEach((c) => c.disconnect());
  clients.length = 0;
  await new Promise<void>((resolve) => ioServer.close(() => resolve()));
});

describe('socket integration', () => {
  it('makes the first joiner host and broadcasts the lobby', async () => {
    const a = connect();
    const ackA = await join(a, 'r', 'alice');
    expect(ackA.ok).toBe(true);
    expect(ackA.you?.isHost).toBe(true);

    const b = connect();
    const lobbyOnA = waitForMatching<{ players: unknown[] }>(
      a,
      'server:lobby',
      (p) => p.players.length === 2,
    );
    const ackB = await join(b, 'r', 'bob');
    expect(ackB.you?.isHost).toBe(false);
    expect((await lobbyOnA).players).toHaveLength(2);
  });

  it('blocks non-host start and broadcasts identical first pieces on host start', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');

    expect((await start(b)).ok).toBe(false);

    const startedA = waitFor<{ firstPieces: string[] }>(a, 'server:gameStarted');
    const startedB = waitFor<{ firstPieces: string[] }>(b, 'server:gameStarted');
    expect((await start(a)).ok).toBe(true);
    const [sa, sb] = await Promise.all([startedA, startedB]);
    expect(sa.firstPieces).toEqual(sb.firstPieces);
    expect(sa.firstPieces.length).toBeGreaterThan(0);
  });

  it('refuses to join a game in progress', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    await start(a);
    const b = connect();
    const ackB = await join(b, 'r', 'bob');
    expect(ackB.ok).toBe(false);
    expect(ackB.reason).toBe('GAME_IN_PROGRESS');
  });

  it('serves pieces by index deterministically', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    await start(a);
    const get = (): Promise<{ pieces: string[] }> =>
      new Promise((resolve) => a.emit('client:getPieces', { fromIndex: 0, count: 5 }, resolve));
    const first = await get();
    const second = await get();
    expect(first.pieces).toEqual(second.pieces);
    expect(first.pieces).toHaveLength(5);
  });

  it('sends n-1 penalty lines to opponents only', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');
    await start(a);

    let clearerGotPenalty = false;
    a.on('server:penalty', () => {
      clearerGotPenalty = true;
    });
    const penaltyOnB = waitFor<{ count: number; from: string }>(b, 'server:penalty');
    a.emit('client:lineClear', { lines: 3 });
    const penalty = await penaltyOnB;
    expect(penalty.count).toBe(2);
    expect(penalty.from).toBe('alice');
    expect(clearerGotPenalty).toBe(false);
  });

  it('broadcasts a spectrum to opponents', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');
    await start(a);
    const spectrumOnB = waitFor<{ name: string; spectrum: number[] }>(b, 'server:spectrum');
    a.emit('client:spectrum', { spectrum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    const received = await spectrumOnB;
    expect(received.name).toBe('alice');
    expect(received.spectrum).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('declares the last remaining player the winner', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');
    await start(a);
    const endedOnA = waitFor<{ winnerName: string }>(a, 'server:gameEnded');
    b.emit('client:gameOver');
    expect((await endedOnA).winnerName).toBe('alice');
  });

  it("includes this round's scores in the game-ended payload", async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');
    await start(a);
    // alice reports a score with her spectrum; wait for the relay so the server has stored it.
    const spectrumOnB = waitFor(b, 'server:spectrum');
    a.emit('client:spectrum', { spectrum: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0], score: 500 });
    await spectrumOnB;
    const endedOnA = waitFor<{ scores: { name: string; score: number }[] }>(a, 'server:gameEnded');
    b.emit('client:gameOver');
    const { scores } = await endedOnA;
    expect(scores.find((s) => s.name === 'alice')?.score).toBe(500);
  });

  it('migrates the host when the host disconnects', async () => {
    const a = connect();
    await join(a, 'r', 'alice');
    const b = connect();
    await join(b, 'r', 'bob');
    const bId = b.id;
    const lobbyOnB = waitForMatching<{ hostId: string }>(b, 'server:lobby', (p) => p.hostId === bId);
    a.disconnect();
    expect((await lobbyOnB).hostId).toBe(bId);
  });
});

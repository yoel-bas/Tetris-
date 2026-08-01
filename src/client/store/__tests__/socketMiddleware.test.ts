import { describe, it, expect, beforeEach, vi } from 'vitest';
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { io } from 'socket.io-client';
import { gameActions, gameReducer } from '../gameSlice';
import { roomReducer } from '../roomSlice';
import { socketMiddleware } from '../socketMiddleware';
import { socketConnect, socketDisconnect } from '../socketActions';
import { DEFAULT_MODE, type PlayerView } from '../../../shared/protocol';

// A controllable fake socket. `vi.hoisted` ensures it exists before the module mock runs.
const mocks = vi.hoisted(() => {
  const handlers: Record<string, (payload?: unknown) => void> = {};
  const emit = vi.fn((event: string, _payload?: unknown, ack?: (res: unknown) => void) => {
    if (event === 'client:join' && ack) {
      ack({
        ok: true,
        you: { id: 'a', name: 'alice', isHost: true, isAlive: true },
        players: [{ id: 'a', name: 'alice', isHost: true, isAlive: true }],
        state: 'WAITING',
        mode: { invisible: false, fastGravity: false },
      });
    }
    if (event === 'client:getPieces' && ack) ack({ pieces: [] });
  });
  const socket = {
    on: vi.fn((event: string, cb: (payload?: unknown) => void) => {
      handlers[event] = cb;
    }),
    emit,
    disconnect: vi.fn(),
  };
  return { handlers, emit, socket };
});

vi.mock('socket.io-client', () => ({ io: vi.fn(() => mocks.socket) }));

const makeStore = () =>
  configureStore({
    reducer: combineReducers({ game: gameReducer, room: roomReducer }),
    middleware: (getDefault) => getDefault({ serializableCheck: false }).concat(socketMiddleware),
  });

const v = (id: string, name: string, isHost = false): PlayerView => ({ id, name, isHost, isAlive: true });

beforeEach(() => {
  vi.mocked(io).mockClear();
  mocks.emit.mockClear();
  mocks.socket.on.mockClear();
  mocks.socket.disconnect.mockClear();
  Object.keys(mocks.handlers).forEach((k) => delete mocks.handlers[k]);
});

describe('socketMiddleware', () => {
  it('connects, registers handlers, and joins on socketConnect', () => {
    const store = makeStore();
    store.dispatch(socketConnect({ room: 'r', name: 'alice' }));
    expect(io).toHaveBeenCalledTimes(1);
    expect(mocks.socket.on).toHaveBeenCalledWith('server:lobby', expect.any(Function));
    expect(mocks.emit).toHaveBeenCalledWith('client:join', { room: 'r', name: 'alice' }, expect.any(Function));
    // the join ack resolved synchronously → identity is in the store
    expect(store.getState().room.selfId).toBe('a');
    expect(store.getState().room.isHost).toBe(true);
  });

  it('dispatches actions for inbound server events', () => {
    const store = makeStore();
    store.dispatch(socketConnect({ room: 'r', name: 'alice' }));
    mocks.handlers['server:lobby']({ players: [v('a', 'alice', true), v('c', 'carol')], hostId: 'a', state: 'WAITING' });
    expect(store.getState().room.players).toHaveLength(2);
    expect(store.getState().room.opponents[0].name).toBe('carol');
  });

  it('emits a spectrum when the board changes', () => {
    const store = makeStore();
    store.dispatch(socketConnect({ room: 'r', name: 'alice' }));
    mocks.emit.mockClear();
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'I', 'T', 'L', 'S', 'Z'], mode: DEFAULT_MODE }));
    expect(mocks.emit).toHaveBeenCalledWith('client:spectrum', expect.objectContaining({ spectrum: expect.anything() }));
  });

  it('emits gameOver when the player tops out', () => {
    const store = makeStore();
    store.dispatch(socketConnect({ room: 'r', name: 'alice' }));
    store.dispatch(gameActions.startGame({ firstPieces: ['O', 'I', 'T', 'L', 'S', 'Z'], mode: DEFAULT_MODE }));
    mocks.emit.mockClear();
    store.dispatch(gameActions.applyPenalty(25));
    expect(mocks.emit).toHaveBeenCalledWith('client:gameOver');
  });

  it('disconnects on socketDisconnect', () => {
    const store = makeStore();
    store.dispatch(socketConnect({ room: 'r', name: 'alice' }));
    store.dispatch(socketDisconnect());
    expect(mocks.socket.disconnect).toHaveBeenCalled();
  });
});

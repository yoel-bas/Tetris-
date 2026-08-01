import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/protocol';
import type { GameManager } from '../game/GameManager';
import type { ScoreStore } from '../game/ScoreStore';
import { registerHandlers } from './handlers';

export type TetrisServer = Server<ClientToServerEvents, ServerToClientEvents>;

/** Attach a typed socket.io server to an existing HTTP server and wire up connections. */
export const createIoServer = (
  httpServer: HttpServer,
  manager: GameManager,
  corsOrigin?: string,
  scoreStore?: ScoreStore,
): TetrisServer => {
  const io: TetrisServer = new Server(httpServer, {
    cors: corsOrigin ? { origin: corsOrigin, methods: ['GET', 'POST'] } : undefined,
  });
  io.on('connection', (socket) => registerHandlers(io, socket, manager, scoreStore));
  return io;
};

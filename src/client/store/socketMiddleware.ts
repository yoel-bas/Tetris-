import type { Middleware } from '@reduxjs/toolkit';
import { io, type Socket } from 'socket.io-client';
import { LOOKAHEAD } from '../../shared/constants';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/protocol';
import { gameActions } from './gameSlice';
import { roomActions } from './roomSlice';
import { emitRestart, emitStart, socketConnect, socketDisconnect } from './socketActions';
import type { RootState } from './store';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const REFILL_THRESHOLD = 3;

/**
 * Owns the single socket.io connection. Inbound socket events are dispatched as actions;
 * specific dispatched actions (and the resulting state transitions) are translated into
 * outbound emits. Keeping all socket I/O here lets components stay pure dispatchers.
 */
export const socketMiddleware: Middleware<object, RootState> = (store) => {
  let socket: ClientSocket | null = null;
  let fetching = false;

  const bind = (s: ClientSocket): void => {
    s.on('connect', () => store.dispatch(roomActions.connected()));
    s.on('disconnect', () => store.dispatch(roomActions.disconnected()));
    s.on('server:lobby', (payload) => store.dispatch(roomActions.lobby(payload)));
    s.on('server:gameStarted', (payload) => {
      store.dispatch(roomActions.gameStarted(payload));
      store.dispatch(gameActions.startGame({ firstPieces: payload.firstPieces, mode: payload.mode }));
    });
    s.on('server:penalty', (payload) => store.dispatch(gameActions.applyPenalty(payload.count)));
    s.on('server:spectrum', (payload) => store.dispatch(roomActions.opponentSpectrum(payload)));
    s.on('server:playerDied', (payload) => store.dispatch(roomActions.playerDied(payload)));
    s.on('server:gameEnded', (payload) => store.dispatch(roomActions.gameEnded(payload)));
    s.on('server:error', (payload) => store.dispatch(roomActions.setError(payload.message)));
  };

  return (next) => (action) => {
    if (socketConnect.match(action)) {
      if (socket) socket.disconnect();
      socket = io({ autoConnect: true });
      bind(socket);
      socket.emit('client:join', { room: action.payload.room, name: action.payload.name }, (ack) => {
        if (ack.ok) {
          store.dispatch(
            roomActions.joined({ ...ack, room: action.payload.room, name: action.payload.name }),
          );
        } else {
          store.dispatch(roomActions.setError(ack.reason));
        }
      });
      return next(action);
    }

    if (socketDisconnect.match(action)) {
      socket?.emit('client:leave');
      socket?.disconnect();
      socket = null;
      return next(action);
    }

    if (emitStart.match(action)) {
      socket?.emit('client:start', { mode: action.payload?.mode }, () => undefined);
      return next(action);
    }

    if (emitRestart.match(action)) {
      socket?.emit('client:restart', {}, () => undefined);
      return next(action);
    }

    const before = store.getState();
    const result = next(action);
    const after = store.getState();
    if (!socket) return result;

    // The board reference changes only when the pile changes — emit the new spectrum then.
    // The score rides along so the server always has each player's latest score (bonus).
    if (before.game.board !== after.game.board && after.game.status !== 'idle') {
      socket.emit('client:spectrum', { spectrum: after.game.spectrum, score: after.game.score });
    }
    // A completed lock reports cleared lines so the server can send penalties.
    if (after.game.pendingClear > 0) {
      socket.emit('client:lineClear', { lines: after.game.pendingClear });
      store.dispatch(gameActions.clearPending());
    }
    // Report topping out exactly once.
    if (before.game.status !== 'over' && after.game.status === 'over') {
      socket.emit('client:gameOver');
    }
    // Keep the upcoming-piece buffer topped up from the shared sequence.
    if (after.game.status === 'playing' && !fetching && after.game.queue.length < REFILL_THRESHOLD) {
      fetching = true;
      const fromIndex = after.game.consumed + after.game.queue.length;
      socket.emit('client:getPieces', { fromIndex, count: LOOKAHEAD }, (res) => {
        fetching = false;
        if (res.pieces.length > 0) store.dispatch(gameActions.enqueuePieces(res.pieces));
      });
    }
    return result;
  };
};

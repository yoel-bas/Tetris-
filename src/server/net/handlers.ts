import type { Server, Socket } from 'socket.io';
import { LOOKAHEAD } from '../../shared/constants';
import type { ClientToServerEvents, ServerToClientEvents } from '../../shared/protocol';
import type { Game } from '../game/Game';
import type { GameManager } from '../game/GameManager';
import { Player } from '../game/Player';
import type { ScoreStore } from '../game/ScoreStore';

export type TetrisIo = Server<ClientToServerEvents, ServerToClientEvents>;
export type TetrisSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const broadcastLobby = (io: TetrisIo, game: Game): void => {
  io.to(game.room).emit('server:lobby', {
    players: game.listPlayers(),
    hostId: game.hostId,
    state: game.state,
  });
};

const emitGameEnded = (
  io: TetrisIo,
  game: Game,
  winnerId: string | null,
  scoreStore?: ScoreStore,
): void => {
  const winner = winnerId ? game.getPlayer(winnerId) : undefined;
  // Bonus: persist this round's scores, then surface the all-time leaderboard — falling back
  // to this round's scores so the board is never empty (e.g. a fresh store, or a 0-score round).
  const roundScores = [...game.scores()].sort((a, b) => b.score - a.score);
  scoreStore?.recordMany(roundScores);
  const top = scoreStore?.top(5) ?? [];
  const scores = top.length > 0 ? top : roundScores;
  io.to(game.room).emit('server:gameEnded', {
    winnerId,
    winnerName: winner ? winner.name : null,
    scores,
  });
  broadcastLobby(io, game);
};

const handleLeave = (
  io: TetrisIo,
  manager: GameManager,
  socket: TetrisSocket,
  scoreStore?: ScoreStore,
): void => {
  const ref = manager.findPlayerBySocket(socket.id);
  manager.dropSocket(socket.id);
  if (!ref) return;
  const { game, player } = ref;
  const wasPlaying = game.state === 'PLAYING';
  const { deleted } = game.removePlayer(player.id);
  socket.leave(game.room);
  if (deleted) {
    manager.removeGame(game.room);
    return;
  }
  if (wasPlaying) {
    const result = game.checkEnd();
    if (result.gameOver) {
      emitGameEnded(io, game, result.winnerId, scoreStore);
      return;
    }
  }
  broadcastLobby(io, game);
};

const startRound = (io: TetrisIo, game: Game): void => {
  io.to(game.room).emit('server:gameStarted', {
    seed: game.seed,
    mode: game.mode,
    firstPieces: game.pieces(0, LOOKAHEAD),
  });
  broadcastLobby(io, game);
};

/** Wires every socket event for one connection to the game classes. Holds no game logic. */
export const registerHandlers = (
  io: TetrisIo,
  socket: TetrisSocket,
  manager: GameManager,
  scoreStore?: ScoreStore,
): void => {
  socket.on('client:join', ({ room, name }, ack) => {
    if (!room || !name) {
      ack({ ok: false, reason: 'INVALID' });
      return;
    }
    const game = manager.getOrCreateGame(room);
    const result = game.addPlayer(new Player(socket.id, name, socket.id));
    if (!result.ok) {
      ack({ ok: false, reason: result.reason ?? 'INVALID' });
      return;
    }
    socket.join(room);
    manager.indexSocket(socket.id, room, socket.id);
    const you = game.getPlayer(socket.id);
    if (!you) {
      ack({ ok: false, reason: 'INVALID' });
      return;
    }
    ack({ ok: true, you: you.toView(), players: game.listPlayers(), state: game.state, mode: game.mode });
    broadcastLobby(io, game);
  });

  socket.on('client:start', ({ mode }, ack) => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref) {
      ack({ ok: false, error: 'NOT_IN_GAME' });
      return;
    }
    if (mode) ref.game.setMode(mode);
    if (!ref.game.start(ref.player.id)) {
      ack({ ok: false, error: 'NOT_ALLOWED' });
      return;
    }
    ack({ ok: true });
    startRound(io, ref.game);
  });

  socket.on('client:restart', (_payload, ack) => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref) {
      ack({ ok: false, error: 'NOT_IN_GAME' });
      return;
    }
    if (!ref.game.restart(ref.player.id)) {
      ack({ ok: false, error: 'NOT_ALLOWED' });
      return;
    }
    ack({ ok: true });
    startRound(io, ref.game);
  });

  socket.on('client:getPieces', ({ fromIndex, count }, ack) => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref) {
      ack({ pieces: [] });
      return;
    }
    const safeCount = Math.max(0, Math.min(count, 64));
    ack({ pieces: ref.game.pieces(fromIndex, safeCount) });
  });

  socket.on('client:lineClear', ({ lines }) => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref || ref.game.state !== 'PLAYING') return;
    const plan = ref.game.applyLineClear(ref.player.id, lines);
    if (plan.penaltyLines <= 0) return;
    plan.targets.forEach((targetId) => {
      const target = ref.game.getPlayer(targetId);
      if (target) {
        io.to(target.socketId).emit('server:penalty', { count: plan.penaltyLines, from: ref.player.name });
      }
    });
  });

  socket.on('client:spectrum', ({ spectrum, score }) => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref || ref.game.state !== 'PLAYING') return;
    ref.game.updateSpectrum(ref.player.id, spectrum);
    ref.game.setScore(ref.player.id, score);
    socket.to(ref.game.room).emit('server:spectrum', {
      playerId: ref.player.id,
      name: ref.player.name,
      spectrum,
    });
  });

  socket.on('client:gameOver', () => {
    const ref = manager.findPlayerBySocket(socket.id);
    if (!ref || ref.game.state !== 'PLAYING') return;
    io.to(ref.game.room).emit('server:playerDied', { playerId: ref.player.id, name: ref.player.name });
    const result = ref.game.markDead(ref.player.id);
    if (result.gameOver) emitGameEnded(io, ref.game, result.winnerId, scoreStore);
  });

  socket.on('client:leave', () => handleLeave(io, manager, socket, scoreStore));
  socket.on('disconnect', () => handleLeave(io, manager, socket, scoreStore));
};

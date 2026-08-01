// The socket.io contract shared by client and server. Importing the same types on both
// ends makes the wire protocol compiler-checked and prevents drift.
import type { PieceType, Spectrum } from './engine/types';

export type GameStateName = 'WAITING' | 'PLAYING' | 'FINISHED';

/** Optional game modes the host can toggle (bonus features). */
export interface GameMode {
  invisible: boolean;
  fastGravity: boolean;
}

export const DEFAULT_MODE: GameMode = { invisible: false, fastGravity: false };

export interface PlayerView {
  id: string;
  name: string;
  isHost: boolean;
  isAlive: boolean;
}

export interface ScoreEntry {
  name: string;
  score: number;
}

export type JoinReject = 'GAME_IN_PROGRESS' | 'NAME_TAKEN' | 'ROOM_FULL' | 'INVALID';

export type JoinAck =
  | { ok: true; you: PlayerView; players: PlayerView[]; state: GameStateName; mode: GameMode }
  | { ok: false; reason: JoinReject };

export interface SimpleAck {
  ok: boolean;
  error?: string;
}

export interface PiecesAck {
  pieces: PieceType[];
}

export interface LobbyPayload {
  players: PlayerView[];
  hostId: string | null;
  state: GameStateName;
}

export interface GameStartedPayload {
  seed: number;
  mode: GameMode;
  firstPieces: PieceType[];
}

export interface PenaltyPayload {
  count: number;
  from: string;
}

export interface SpectrumPayload {
  playerId: string;
  name: string;
  spectrum: Spectrum;
}

export interface PlayerDiedPayload {
  playerId: string;
  name: string;
}

export interface GameEndedPayload {
  winnerId: string | null;
  winnerName: string | null;
  scores?: ScoreEntry[];
}

export interface ErrorPayload {
  code: string;
  message: string;
}

// Client → Server. Events with an `ack` reply use a callback (socket.io acknowledgements).
export interface ClientToServerEvents {
  'client:join': (payload: { room: string; name: string }, ack: (res: JoinAck) => void) => void;
  'client:start': (payload: { mode?: Partial<GameMode> }, ack: (res: SimpleAck) => void) => void;
  'client:restart': (payload: Record<string, never>, ack: (res: SimpleAck) => void) => void;
  'client:getPieces': (
    payload: { fromIndex: number; count: number },
    ack: (res: PiecesAck) => void,
  ) => void;
  'client:lineClear': (payload: { lines: number }) => void;
  'client:spectrum': (payload: { spectrum: Spectrum; score: number }) => void;
  'client:gameOver': () => void;
  'client:leave': () => void;
}

// Server → Client.
export interface ServerToClientEvents {
  'server:lobby': (payload: LobbyPayload) => void;
  'server:gameStarted': (payload: GameStartedPayload) => void;
  'server:penalty': (payload: PenaltyPayload) => void;
  'server:spectrum': (payload: SpectrumPayload) => void;
  'server:playerDied': (payload: PlayerDiedPayload) => void;
  'server:gameEnded': (payload: GameEndedPayload) => void;
  'server:error': (payload: ErrorPayload) => void;
}

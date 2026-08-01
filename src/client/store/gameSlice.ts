import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_GRAVITY_MS, FAST_GRAVITY_MS } from '../../shared/constants';
import {
  addPenaltyLines,
  clearLines,
  collides,
  computeSpectrum,
  createEmptyBoard,
  getFullRows,
  getPieceCells,
  hardDropPiece,
  isGrounded,
  isStackOverflowing,
  mergePiece,
  move,
  rotate,
  softDrop,
  spawnPiece,
  type Board,
  type Piece,
  type PieceType,
  type Position,
  type Spectrum,
} from '../../shared/engine';
import { DEFAULT_MODE, type GameMode } from '../../shared/protocol';

export type LocalStatus = 'idle' | 'playing' | 'over';

export interface GameState {
  board: Board;
  current: Piece | null;
  queue: PieceType[];
  consumed: number; // pieces taken from the shared sequence so far
  status: LocalStatus;
  spectrum: Spectrum;
  linesCleared: number;
  score: number;
  gravityMs: number;
  mode: GameMode;
  pendingClear: number; // lines cleared in the last lock, awaiting emit
  clearing: number[]; // rows currently flashing before they collapse (animation phase)
  lastPlaced: Position[]; // cells of the piece that just locked (placement "pop")
}

// Classic-ish scoring (bonus): points scale with simultaneous lines cleared.
const LINE_SCORES = [0, 100, 300, 500, 800];

const gravityFor = (mode: GameMode): number => (mode.fastGravity ? FAST_GRAVITY_MS : DEFAULT_GRAVITY_MS);

const freshState = (): GameState => {
  const board = createEmptyBoard();
  return {
    board,
    current: null,
    queue: [],
    consumed: 0,
    status: 'idle',
    spectrum: computeSpectrum(board),
    linesCleared: 0,
    score: 0,
    gravityMs: DEFAULT_GRAVITY_MS,
    mode: { ...DEFAULT_MODE },
    pendingClear: 0,
    clearing: [],
    lastPlaced: [],
  };
};

// Spawn the next queued piece; tops out if it cannot enter the field.
const spawnNext = (state: GameState): void => {
  const type = state.queue[0];
  if (type === undefined) {
    state.current = null;
    return;
  }
  const piece = spawnPiece(type);
  if (collides(state.board, piece)) {
    state.current = null;
    state.status = 'over';
    return;
  }
  state.current = piece;
  state.queue = state.queue.slice(1);
  state.consumed += 1;
};

// Lock the active piece into the board. If it completes lines, enter the "clearing" phase
// (flash, then `finishClear` collapses + spawns); otherwise spawn the next piece right away.
const lockAndAdvance = (state: GameState): void => {
  if (!state.current) return;
  const placed = getPieceCells(state.current).filter((c) => c.y >= 0);
  const merged = mergePiece(state.board, state.current);
  state.board = merged;
  state.spectrum = computeSpectrum(merged);
  state.lastPlaced = placed;

  const fullRows = getFullRows(merged);
  if (fullRows.length > 0) {
    state.clearing = fullRows; // freeze (current = null) until finishClear
    state.current = null;
    return;
  }
  spawnNext(state);
};

const gameSlice = createSlice({
  name: 'game',
  initialState: freshState(),
  reducers: {
    startGame: (state, action: PayloadAction<{ firstPieces: PieceType[]; mode: GameMode }>) => {
      const board = createEmptyBoard();
      state.board = board;
      state.current = null;
      state.queue = [...action.payload.firstPieces];
      state.consumed = 0;
      state.status = 'playing';
      state.spectrum = computeSpectrum(board);
      state.linesCleared = 0;
      state.score = 0;
      state.mode = action.payload.mode;
      state.gravityMs = gravityFor(action.payload.mode);
      state.pendingClear = 0;
      state.clearing = [];
      state.lastPlaced = [];
      spawnNext(state);
    },
    enqueuePieces: (state, action: PayloadAction<PieceType[]>) => {
      state.queue.push(...action.payload);
    },
    // Gravity: drop the piece one row. A grounded piece is left in place — locking is handled
    // separately by the short lock-delay timer (see useLockDelay), not by gravity.
    tick: (state) => {
      if (state.status !== 'playing' || !state.current) return;
      if (!isGrounded(state.board, state.current)) {
        state.current = softDrop(state.board, state.current);
      }
    },
    // Commit the active piece, but only if it is still resting (a move during the lock delay
    // may have lifted it back into the air).
    lockNow: (state) => {
      if (state.status !== 'playing' || !state.current) return;
      if (!isGrounded(state.board, state.current)) return;
      lockAndAdvance(state);
    },
    moveLeft: (state) => {
      if (state.status === 'playing' && state.current) state.current = move(state.board, state.current, -1);
    },
    moveRight: (state) => {
      if (state.status === 'playing' && state.current) state.current = move(state.board, state.current, 1);
    },
    rotateCW: (state) => {
      if (state.status === 'playing' && state.current) state.current = rotate(state.board, state.current, 1);
    },
    softDropStep: (state) => {
      if (state.status === 'playing' && state.current) state.current = softDrop(state.board, state.current);
    },
    hardDrop: (state) => {
      if (state.status !== 'playing' || !state.current) return;
      state.current = hardDropPiece(state.board, state.current);
      lockAndAdvance(state);
    },
    // Ends the clearing-animation phase: collapse the flashed rows, score, then spawn.
    finishClear: (state) => {
      if (state.clearing.length === 0) return;
      const { board, cleared } = clearLines(state.board);
      state.board = board;
      state.spectrum = computeSpectrum(board);
      state.clearing = [];
      if (cleared > 0) {
        state.pendingClear = cleared;
        state.linesCleared += cleared;
        state.score += LINE_SCORES[cleared] ?? 0;
      }
      spawnNext(state);
    },
    applyPenalty: (state, action: PayloadAction<number>) => {
      if (state.status !== 'playing') return;
      state.board = addPenaltyLines(state.board, action.payload);
      state.spectrum = computeSpectrum(state.board);
      if ((state.current && collides(state.board, state.current)) || isStackOverflowing(state.board)) {
        state.status = 'over';
        state.current = null;
      }
    },
    clearPending: (state) => {
      state.pendingClear = 0;
    },
    clearPlaced: (state) => {
      state.lastPlaced = [];
    },
    setMode: (state, action: PayloadAction<Partial<GameMode>>) => {
      state.mode = { ...state.mode, ...action.payload };
      state.gravityMs = gravityFor(state.mode);
    },
    resetGame: () => freshState(),
  },
});

export const gameActions = gameSlice.actions;
export const gameReducer = gameSlice.reducer;

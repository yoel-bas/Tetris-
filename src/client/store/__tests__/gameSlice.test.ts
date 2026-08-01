import { describe, it, expect } from 'vitest';
import { gameActions, gameReducer, type GameState } from '../gameSlice';
import { isGrounded } from '../../../shared/engine';
import { DEFAULT_GRAVITY_MS, FAST_GRAVITY_MS } from '../../../shared/constants';
import { DEFAULT_MODE } from '../../../shared/protocol';
import type { PieceType } from '../../../shared/engine/types';

const init = (): GameState => gameReducer(undefined, { type: '@@init' });
const startWith = (pieces: PieceType[], mode = DEFAULT_MODE): GameState =>
  gameReducer(init(), gameActions.startGame({ firstPieces: pieces, mode }));

const repeat = (state: GameState, action: ReturnType<typeof gameActions.tick>, times: number): GameState => {
  let next = state;
  for (let i = 0; i < times; i += 1) next = gameReducer(next, action);
  return next;
};

describe('gameSlice — start & queue', () => {
  it('startGame spawns the first piece and buffers the rest', () => {
    const state = startWith(['O', 'I', 'T']);
    expect(state.status).toBe('playing');
    expect(state.current?.type).toBe('O');
    expect(state.queue).toEqual(['I', 'T']);
    expect(state.consumed).toBe(1);
    expect(state.gravityMs).toBe(DEFAULT_GRAVITY_MS);
  });

  it('fast-gravity mode lowers the tick interval', () => {
    const state = startWith(['O'], { invisible: false, fastGravity: true });
    expect(state.gravityMs).toBe(FAST_GRAVITY_MS);
  });

  it('enqueuePieces appends to the buffer', () => {
    const state = gameReducer(startWith(['O']), gameActions.enqueuePieces(['I', 'L']));
    expect(state.queue).toEqual(['I', 'L']);
  });
});

describe('gameSlice — movement', () => {
  it('moves the active piece left and right', () => {
    const start = startWith(['O']);
    const startX = start.current!.position.x;
    expect(gameReducer(start, gameActions.moveLeft()).current!.position.x).toBe(startX - 1);
    expect(gameReducer(start, gameActions.moveRight()).current!.position.x).toBe(startX + 1);
  });

  it('rotates the active piece', () => {
    const start = startWith(['T']);
    expect(gameReducer(start, gameActions.rotateCW()).current!.rotation).toBe(1);
  });

  it('hard drop locks immediately and spawns the next piece', () => {
    const start = startWith(['O', 'I']);
    const dropped = gameReducer(start, gameActions.hardDrop());
    expect(dropped.current?.type).toBe('I'); // next piece spawned
    expect(dropped.consumed).toBe(2);
    expect(dropped.board).not.toBe(start.board); // pile changed
  });
});

describe('gameSlice — lock delay', () => {
  const dropToFloor = (pieces: PieceType[]) => {
    let state = startWith(pieces);
    let guard = 0;
    while (state.current && !isGrounded(state.board, state.current) && guard < 60) {
      state = gameReducer(state, gameActions.tick());
      guard += 1;
    }
    return state;
  };

  it('a gravity tick leaves a grounded piece in place (locking is timer-driven, not gravity)', () => {
    const state = dropToFloor(['O', 'O']);
    expect(isGrounded(state.board, state.current!)).toBe(true);
    const ticked = gameReducer(state, gameActions.tick());
    expect(ticked.board).toBe(state.board); // unchanged
    expect(ticked.current).toBe(state.current);
  });

  it('lockNow commits a grounded piece', () => {
    const state = dropToFloor(['O', 'O']);
    const locked = gameReducer(state, gameActions.lockNow());
    expect(locked.board).not.toBe(state.board);
    expect(locked.current?.type).toBe('O'); // next piece spawned
  });

  it('lockNow is a no-op while the piece is still airborne', () => {
    const state = startWith(['O', 'O']); // fresh piece at the top
    expect(gameReducer(state, gameActions.lockNow())).toBe(state);
  });
});

describe('gameSlice — penalties & line clears', () => {
  it('applies indestructible penalty lines at the bottom', () => {
    const state = gameReducer(startWith(['O']), gameActions.applyPenalty(2));
    const H = state.board.length;
    expect(state.board[H - 1].every((c) => c === 'X')).toBe(true);
    expect(state.board[H - 2].every((c) => c === 'X')).toBe(true);
  });

  it('a flood of penalty lines tops the player out', () => {
    const state = gameReducer(startWith(['O']), gameActions.applyPenalty(20));
    expect(state.status).toBe('over');
  });

  it('completing rows enters a clearing phase, then finishClear collapses + scores', () => {
    // Place five O pieces across the bottom to complete the bottom two rows.
    let s = startWith(['O', 'O', 'O', 'O', 'O', 'O', 'O']);
    type GameAction = Parameters<typeof gameReducer>[1];
    const place = (state: GameState, moves: GameAction[]): GameState => {
      const moved = moves.reduce((acc, m) => gameReducer(acc, m), state);
      return gameReducer(moved, gameActions.hardDrop());
    };
    s = place(s, [gameActions.moveLeft(), gameActions.moveLeft(), gameActions.moveLeft(), gameActions.moveLeft()]); // x=0
    s = place(s, [gameActions.moveLeft(), gameActions.moveLeft()]); // x=2
    s = place(s, []); // x=4
    s = place(s, [gameActions.moveRight(), gameActions.moveRight()]); // x=6
    s = place(s, [gameActions.moveRight(), gameActions.moveRight(), gameActions.moveRight(), gameActions.moveRight()]); // x=8

    // The two bottom rows are complete → clearing phase: frozen, no active piece, not scored yet.
    expect(s.clearing).toHaveLength(2);
    expect(s.current).toBeNull();
    expect(s.linesCleared).toBe(0);

    // Gravity is frozen during the clear (no active piece to tick).
    const frozen = gameReducer(s, gameActions.tick());
    expect(frozen.board).toBe(s.board);
    expect(frozen.current).toBeNull();

    // Finish the clear: collapse, score, flag the penalty, and spawn the next piece.
    s = gameReducer(s, gameActions.finishClear());
    expect(s.clearing).toEqual([]);
    expect(s.linesCleared).toBe(2);
    expect(s.score).toBeGreaterThan(0);
    expect(s.pendingClear).toBe(2);
    expect(s.current).not.toBeNull();
    expect(gameReducer(s, gameActions.clearPending()).pendingClear).toBe(0);
  });

  it('records the placement marker on lock and clears it', () => {
    const placed = gameReducer(startWith(['O', 'I']), gameActions.hardDrop());
    expect(placed.lastPlaced).toHaveLength(4);
    expect(gameReducer(placed, gameActions.clearPlaced()).lastPlaced).toEqual([]);
  });
});

describe('gameSlice — misc', () => {
  it('setMode toggles fast gravity', () => {
    const state = gameReducer(init(), gameActions.setMode({ fastGravity: true }));
    expect(state.mode.fastGravity).toBe(true);
    expect(state.gravityMs).toBe(FAST_GRAVITY_MS);
  });

  it('resetGame returns to idle', () => {
    const state = gameReducer(startWith(['O']), gameActions.resetGame());
    expect(state.status).toBe('idle');
    expect(state.current).toBeNull();
  });

  it('ignores input when not playing', () => {
    const idle = init();
    expect(repeat(idle, gameActions.tick(), 3)).toEqual(idle);
  });
});

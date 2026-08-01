import { describe, it, expect } from 'vitest';
import { clearLines, addPenaltyLines, isStackOverflowing, getFullRows } from '../lines';
import { createEmptyBoard } from '../board';
import type { Cell } from '../types';
import { H, W, mutableBoard, fullRow, emptyRow } from './helpers';

const rowsWith = (mut: (rows: Cell[][]) => void): Cell[][] => {
  const rows = Array.from({ length: H }, () => emptyRow());
  mut(rows);
  return rows;
};

describe('clearLines', () => {
  it('clears nothing on an empty board', () => {
    const { board, cleared } = clearLines(createEmptyBoard());
    expect(cleared).toBe(0);
    expect(board).toEqual(createEmptyBoard());
  });

  it('removes a completed row and keeps the board height', () => {
    const rows = rowsWith((r) => {
      r[H - 1] = fullRow(1);
    });
    const { board, cleared } = clearLines(rows);
    expect(cleared).toBe(1);
    expect(board).toHaveLength(H);
    expect(board.every((row) => row.every((c) => c === 0))).toBe(true);
  });

  it('never clears an indestructible (full but X) row', () => {
    const rows = rowsWith((r) => {
      r[H - 1] = fullRow('X');
    });
    const { board, cleared } = clearLines(rows);
    expect(cleared).toBe(0);
    expect(board[H - 1].every((c) => c === 'X')).toBe(true);
  });

  it('clears a color row sitting on top of a penalty row, leaving the penalty', () => {
    const rows = rowsWith((r) => {
      r[H - 2] = fullRow(1);
      r[H - 1] = fullRow('X');
    });
    const { board, cleared } = clearLines(rows);
    expect(cleared).toBe(1);
    expect(board[H - 1].every((c) => c === 'X')).toBe(true);
    expect(board.filter((row) => row.every((c) => c === 1))).toHaveLength(0);
  });

  it('clears multiple completed rows at once', () => {
    const rows = rowsWith((r) => {
      r[H - 1] = fullRow(1);
      r[H - 2] = fullRow(1);
      r[H - 3] = fullRow(1);
    });
    expect(clearLines(rows).cleared).toBe(3);
  });

  it('does not clear a partially filled row', () => {
    const rows = rowsWith((r) => {
      const row = fullRow(1) as Cell[];
      row[0] = 0;
      r[H - 1] = row;
    });
    expect(clearLines(rows).cleared).toBe(0);
  });
});

describe('addPenaltyLines', () => {
  it('returns the same board for a count of 0 or less', () => {
    const b = createEmptyBoard();
    expect(addPenaltyLines(b, 0)).toBe(b);
    expect(addPenaltyLines(b, -3)).toBe(b);
  });

  it('adds indestructible rows at the bottom and preserves height', () => {
    const out = addPenaltyLines(createEmptyBoard(), 2);
    expect(out).toHaveLength(H);
    expect(out[H - 1].every((c) => c === 'X')).toBe(true);
    expect(out[H - 2].every((c) => c === 'X')).toBe(true);
    expect(out[H - 3].every((c) => c === 0)).toBe(true);
  });

  it('pushes the existing stack upward', () => {
    const rows = rowsWith((r) => {
      r[H - 1] = fullRow(1);
    });
    const out = addPenaltyLines(rows, 1);
    expect(out[H - 1].every((c) => c === 'X')).toBe(true);
    expect(out[H - 2].every((c) => c === 1)).toBe(true);
  });
});

describe('getFullRows', () => {
  it('returns the indices of completed, non-indestructible rows', () => {
    const rows = rowsWith((r) => {
      r[H - 1] = fullRow(1);
      r[H - 2] = fullRow('X'); // penalty row — excluded
      r[H - 3] = fullRow(1);
    });
    expect(getFullRows(rows)).toEqual([H - 3, H - 1]);
  });

  it('is empty for an empty board', () => {
    expect(getFullRows(createEmptyBoard())).toEqual([]);
  });
});

describe('isStackOverflowing', () => {
  it('detects a block in the top row', () => {
    const b = mutableBoard();
    expect(isStackOverflowing(b)).toBe(false);
    b[0][0] = 1;
    expect(isStackOverflowing(b)).toBe(true);
  });

  it('is false for an empty board of width W', () => {
    expect(isStackOverflowing(createEmptyBoard())).toBe(false);
    expect(W).toBe(10);
  });
});

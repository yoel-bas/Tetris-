import { describe, it, expect } from 'vitest';
import { createEmptyBoard, collides, mergePiece, computeSpectrum, isTopOut } from '../board';
import { COLOR_ID, spawnPiece } from '../tetriminoes';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../../constants';
import { H, W, mutableBoard, piece } from './helpers';

describe('createEmptyBoard', () => {
  it('makes a 20x10 grid of zeros', () => {
    const b = createEmptyBoard();
    expect(b).toHaveLength(BOARD_HEIGHT);
    expect(b[0]).toHaveLength(BOARD_WIDTH);
    expect(b.flat().every((c) => c === 0)).toBe(true);
  });

  it('returns independent rows (no shared references)', () => {
    const b = createEmptyBoard();
    expect(b[0]).not.toBe(b[1]);
  });
});

describe('collides', () => {
  const empty = createEmptyBoard();

  it('is false for a piece inside an empty board', () => {
    expect(collides(empty, spawnPiece('O'))).toBe(false);
  });

  it('detects the left and right walls', () => {
    expect(collides(empty, piece('O', 0, -1, 0))).toBe(true);
    expect(collides(empty, piece('O', 0, W - 1, 0))).toBe(true); // occupies W-1 and W
  });

  it('detects the floor', () => {
    expect(collides(empty, piece('O', 0, 4, H - 1))).toBe(true); // occupies H-1 and H
  });

  it('detects overlap with the existing pile', () => {
    const b = mutableBoard();
    b[1][4] = 1;
    expect(collides(b, piece('O', 0, 4, 0))).toBe(true);
  });

  it('allows cells above the field (spawn buffer, y < 0)', () => {
    expect(collides(empty, piece('T', 0, 3, -1))).toBe(false);
  });
});

describe('mergePiece', () => {
  it('writes the piece color and does not mutate the input', () => {
    const empty = createEmptyBoard();
    const merged = mergePiece(empty, spawnPiece('O'));
    expect(merged[0][4]).toBe(COLOR_ID.O);
    expect(merged[0][5]).toBe(COLOR_ID.O);
    expect(merged[1][4]).toBe(COLOR_ID.O);
    expect(merged[1][5]).toBe(COLOR_ID.O);
    expect(empty[0][4]).toBe(0); // original untouched
  });
});

describe('computeSpectrum', () => {
  it('is all zeros for an empty board', () => {
    expect(computeSpectrum(createEmptyBoard())).toEqual(new Array(W).fill(0));
  });

  it('reports the height of each column', () => {
    const b = mutableBoard();
    b[H - 1][0] = 1; // column 0: bottom block → height 1
    b[H - 3][2] = 1; // column 2: top block at row H-3 → height 3
    const s = computeSpectrum(b);
    expect(s[0]).toBe(1);
    expect(s[1]).toBe(0);
    expect(s[2]).toBe(3);
  });

  it('counts indestructible cells as filled', () => {
    const b = mutableBoard();
    b[H - 1][5] = 'X';
    expect(computeSpectrum(b)[5]).toBe(1);
  });
});

describe('isTopOut', () => {
  it('is true when a spawned piece overlaps the pile', () => {
    const b = mutableBoard();
    b[0][4] = 1;
    expect(isTopOut(b, spawnPiece('O'))).toBe(true);
  });

  it('is false on an empty board', () => {
    expect(isTopOut(createEmptyBoard(), spawnPiece('O'))).toBe(false);
  });
});

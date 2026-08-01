import { describe, it, expect } from 'vitest';
import { SHAPES, COLOR_ID, PIECE_TYPES, getPieceCells, spawnPiece } from '../tetriminoes';
import type { Rotation } from '../types';
import { piece } from './helpers';

describe('tetriminoes', () => {
  it('defines all 7 piece types', () => {
    expect(PIECE_TYPES).toHaveLength(7);
    expect([...PIECE_TYPES].sort()).toEqual(['I', 'J', 'L', 'O', 'S', 'T', 'Z']);
  });

  it('every piece has 4 rotation states, each with exactly 4 filled cells', () => {
    for (const type of PIECE_TYPES) {
      expect(SHAPES[type]).toHaveLength(4);
      for (let r = 0; r < 4; r += 1) {
        const filled = SHAPES[type][r].flat().filter((c) => c === 1).length;
        expect(filled).toBe(4);
      }
    }
  });

  it('assigns a distinct color id 1..7 to each type', () => {
    const ids = PIECE_TYPES.map((t) => COLOR_ID[t]);
    expect(new Set(ids).size).toBe(7);
    ids.forEach((id) => {
      expect(id).toBeGreaterThanOrEqual(1);
      expect(id).toBeLessThanOrEqual(7);
    });
  });

  it('getPieceCells returns 4 absolute cells offset by the piece position', () => {
    const cells = getPieceCells(piece('O', 0, 4, 0));
    expect(cells).toHaveLength(4);
    expect(cells).toEqual([
      { x: 4, y: 0 },
      { x: 5, y: 0 },
      { x: 4, y: 1 },
      { x: 5, y: 1 },
    ]);
  });

  it('the O piece is identical across all rotations', () => {
    const r0 = getPieceCells(piece('O', 0, 0, 0));
    for (const r of [1, 2, 3] as Rotation[]) {
      expect(getPieceCells(piece('O', r, 0, 0))).toEqual(r0);
    }
  });

  it('spawnPiece centers pieces at the top in rotation 0', () => {
    expect(spawnPiece('I').position).toEqual({ x: 3, y: 0 });
    expect(spawnPiece('O').position).toEqual({ x: 4, y: 0 });
    expect(spawnPiece('T').position).toEqual({ x: 3, y: 0 });
    expect(spawnPiece('Z').rotation).toBe(0);
  });

  it('the I piece spans four columns in its spawn rotation', () => {
    const cells = getPieceCells(spawnPiece('I'));
    expect(cells.map((c) => c.x).sort((a, b) => a - b)).toEqual([3, 4, 5, 6]);
    expect(new Set(cells.map((c) => c.y)).size).toBe(1);
  });

  it('every shape matrix is square', () => {
    for (const type of PIECE_TYPES) {
      for (const matrix of SHAPES[type]) {
        for (const row of matrix) expect(row).toHaveLength(matrix.length);
      }
    }
  });
});

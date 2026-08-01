import { describe, it, expect } from 'vitest';
import { Piece } from '../Piece';
import { COLOR_ID } from '../../../shared/engine/tetriminoes';

describe('Piece', () => {
  it('exposes the canonical color id', () => {
    expect(new Piece('T').colorId).toBe(COLOR_ID.T);
    expect(Piece.fromType('I').colorId).toBe(COLOR_ID.I);
  });

  it('returns the shape matrix for a rotation', () => {
    const shape = new Piece('O').shape(0);
    expect(shape.flat().filter((c) => c === 1)).toHaveLength(4);
  });

  it('materialises a spawn piece at rotation 0', () => {
    const spawn = new Piece('Z').spawn();
    expect(spawn.type).toBe('Z');
    expect(spawn.rotation).toBe(0);
    expect(spawn.position.y).toBe(0);
  });
});

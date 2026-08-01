import { describe, it, expect } from 'vitest';
import * as engine from '../index';
import type { Board, Cell } from '../types';

const deepFreeze = (board: Cell[][]): Board => {
  board.forEach((row) => Object.freeze(row));
  Object.freeze(board);
  return board;
};

describe('engine purity', () => {
  it('never mutates its board input (operates on deep-frozen data without throwing)', () => {
    const board = deepFreeze(engine.createEmptyBoard());
    const piece = Object.freeze(engine.spawnPiece('T'));

    expect(() => {
      engine.collides(board, piece);
      engine.mergePiece(board, piece);
      engine.clearLines(board);
      engine.addPenaltyLines(board, 2);
      engine.computeSpectrum(board);
      engine.isStackOverflowing(board);
      engine.move(board, piece, 1);
      engine.rotate(board, piece, 1);
      engine.softDrop(board, piece);
      engine.hardDropPiece(board, piece);
      engine.lockPiece(board, piece);
      engine.isGrounded(board, piece);
      engine.isTopOut(board, piece);
    }).not.toThrow();
  });

  it('produces a new board reference from transforms', () => {
    const board = engine.createEmptyBoard();
    expect(engine.mergePiece(board, engine.spawnPiece('O'))).not.toBe(board);
    expect(engine.clearLines(board).board).not.toBe(board);
    expect(engine.addPenaltyLines(board, 1)).not.toBe(board);
  });
});

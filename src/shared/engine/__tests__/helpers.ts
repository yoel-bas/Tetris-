import { BOARD_HEIGHT, BOARD_WIDTH } from '../../constants';
import type { Cell, Piece, PieceType, Rotation } from '../types';

export const W = BOARD_WIDTH;
export const H = BOARD_HEIGHT;

/** A mutable empty board, convenient for arranging test scenarios before freezing. */
export const mutableBoard = (): Cell[][] =>
  Array.from({ length: H }, () => Array.from({ length: W }, (): Cell => 0));

export const fullRow = (cell: Cell = 1): Cell[] => Array.from({ length: W }, () => cell);
export const emptyRow = (): Cell[] => Array.from({ length: W }, (): Cell => 0);

export const piece = (type: PieceType, rotation: Rotation, x: number, y: number): Piece => ({
  type,
  rotation,
  position: { x, y },
});

export const fillAll = (board: Cell[][], cell: Cell = 1): void => {
  for (let y = 0; y < board.length; y += 1) {
    for (let x = 0; x < board[y].length; x += 1) board[y][x] = cell;
  }
};

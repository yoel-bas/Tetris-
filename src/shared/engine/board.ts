import { BOARD_HEIGHT, BOARD_WIDTH } from '../constants';
import type { Board, Cell, Piece, Spectrum } from './types';
import { COLOR_ID, getPieceCells } from './tetriminoes';

/** A fresh empty board. New arrays every call — never shares references. */
export const createEmptyBoard = (width = BOARD_WIDTH, height = BOARD_HEIGHT): Board =>
  Array.from({ length: height }, () => Array.from({ length: width }, (): Cell => 0));

/**
 * True if the piece is out of bounds (walls/floor) or overlaps a solid cell.
 * Cells above the field (`y < 0`) are allowed — that's the spawn buffer.
 */
export const collides = (board: Board, piece: Piece): boolean => {
  const height = board.length;
  const width = board[0]?.length ?? 0;
  return getPieceCells(piece).some(({ x, y }) => {
    if (x < 0 || x >= width) return true;
    if (y >= height) return true;
    if (y < 0) return false;
    return board[y][x] !== 0;
  });
};

/** A new board with the piece written in as its color id. Does not mutate the input. */
export const mergePiece = (board: Board, piece: Piece): Board => {
  const cells = getPieceCells(piece);
  const color = COLOR_ID[piece.type];
  return board.map((row, y) =>
    row.map((cell, x) => (cells.some((p) => p.x === x && p.y === y) ? color : cell)),
  );
};

/** Height of each column's highest filled cell (penalty cells count as filled). */
export const computeSpectrum = (board: Board): Spectrum => {
  const height = board.length;
  const width = board[0]?.length ?? 0;
  const spectrum: number[] = [];
  for (let x = 0; x < width; x += 1) {
    let columnHeight = 0;
    for (let y = 0; y < height; y += 1) {
      if (board[y][x] !== 0) {
        columnHeight = height - y;
        break;
      }
    }
    spectrum.push(columnHeight);
  }
  return spectrum;
};

/** A newly spawned piece that already collides means the player has topped out. */
export const isTopOut = (board: Board, spawned: Piece): boolean => collides(board, spawned);

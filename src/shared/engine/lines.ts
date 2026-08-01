import { BOARD_WIDTH } from '../constants';
import type { Board, Cell, Row } from './types';

export interface ClearResult {
  readonly board: Board;
  readonly cleared: number;
}

const isFull = (row: Row): boolean => row.every((cell) => cell !== 0);
const hasIndestructible = (row: Row): boolean => row.some((cell) => cell === 'X');

/** A row clears only if it is completely solid AND contains no indestructible (`'X'`) cell. */
const isClearable = (row: Row): boolean => isFull(row) && !hasIndestructible(row);

const emptyRow = (width: number): Cell[] => Array.from({ length: width }, (): Cell => 0);

/**
 * Removes completed lines and prepends the same number of empty rows at the top,
 * keeping the board height constant. Indestructible rows are never removed.
 */
export const clearLines = (board: Board): ClearResult => {
  const width = board[0]?.length ?? BOARD_WIDTH;
  const kept = board.filter((row) => !isClearable(row));
  const cleared = board.length - kept.length;
  const newRows: Board = Array.from({ length: cleared }, () => emptyRow(width));
  return { board: [...newRows, ...kept], cleared };
};

/**
 * Adds `count` indestructible lines at the bottom, pushing the existing stack up.
 * Rows pushed past the top are dropped (which will trigger a top-out on the next spawn).
 */
export const addPenaltyLines = (board: Board, count: number): Board => {
  if (count <= 0) return board;
  const width = board[0]?.length ?? BOARD_WIDTH;
  const penaltyRow = (): Cell[] => Array.from({ length: width }, (): Cell => 'X');
  const penaltyRows: Board = Array.from({ length: count }, penaltyRow);
  const remaining = board.slice(count);
  return [...remaining, ...penaltyRows];
};

/** True if the top row holds any block — the stack has reached the ceiling. */
export const isStackOverflowing = (board: Board): boolean =>
  (board[0]?.some((cell) => cell !== 0)) ?? false;

/** Indices of the rows that are completed and clearable (used to animate the clear). */
export const getFullRows = (board: Board): number[] => {
  const rows: number[] = [];
  board.forEach((row, y) => {
    if (isClearable(row)) rows.push(y);
  });
  return rows;
};

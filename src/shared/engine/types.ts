// Core value types for the pure game engine. Everything here is data only — no behavior,
// no `this`. The engine functions take these in and return brand-new values.

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

/**
 * A board cell:
 *  - `0`      empty
 *  - `1..7`   a locked block, numbered by piece type (see COLOR_ID) for coloring
 *  - `'X'`    an indestructible penalty cell (solid, but never cleared by completing a line)
 */
export type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 'X';

// Note: arrays are typed mutable so they integrate cleanly with Immer/Redux state. The
// engine still treats every input as immutable (it never mutates a parameter and always
// returns fresh arrays — enforced by the immutability test suite).
export type Row = Cell[];

/** Row-major grid: `board[y][x]`, with `y = 0` at the TOP and `x = 0` at the LEFT. */
export type Board = Row[];

export type Rotation = 0 | 1 | 2 | 3;

export interface Position {
  readonly x: number;
  readonly y: number;
}

/** A live piece. Its filled cells are derived from `type` + `rotation` via a shape lookup. */
export interface Piece {
  readonly type: PieceType;
  readonly rotation: Rotation;
  /** Top-left corner of the piece's bounding box, in board coordinates. */
  readonly position: Position;
}

/** Height of the highest filled cell in each column (length = board width). */
export type Spectrum = number[];

/** A single rotation state: an N×N matrix of 0/1. */
export type ShapeMatrix = readonly (readonly (0 | 1)[])[];

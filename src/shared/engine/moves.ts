import type { Board, Piece, Rotation } from './types';
import { collides, mergePiece } from './board';
import { clearLines, type ClearResult } from './lines';

/** A copy of the piece shifted by (dx, dy). Pure. */
const offset = (piece: Piece, dx: number, dy: number): Piece => ({
  ...piece,
  position: { x: piece.position.x + dx, y: piece.position.y + dy },
});

const wrapRotation = (rotation: number): Rotation => ((((rotation % 4) + 4) % 4) as Rotation);

/** True if the piece cannot move down one row (resting on the floor or the pile). */
export const isGrounded = (board: Board, piece: Piece): boolean =>
  collides(board, offset(piece, 0, 1));

/** Move left (`-1`) or right (`1`). Returns the moved piece, or the original if blocked. */
export const move = (board: Board, piece: Piece, dir: -1 | 1): Piece => {
  const moved = offset(piece, dir, 0);
  return collides(board, moved) ? piece : moved;
};

/** Drop one row if possible; otherwise return the piece unchanged. */
export const softDrop = (board: Board, piece: Piece): Piece => {
  const moved = offset(piece, 0, 1);
  return collides(board, moved) ? piece : moved;
};

/** The piece dropped to its lowest legal row. Does not lock it. */
export const hardDropPiece = (board: Board, piece: Piece): Piece => {
  let current = piece;
  while (!collides(board, offset(current, 0, 1))) {
    current = offset(current, 0, 1);
  }
  return current;
};

/**
 * Rotate clockwise (`1`) or counter-clockwise (`-1`), with simple wall kicks: if the
 * rotated piece collides, try nudging it horizontally by ±1, ±2. Returns the original
 * piece if no nudge frees it.
 */
export const rotate = (board: Board, piece: Piece, dir: 1 | -1 = 1): Piece => {
  const rotated: Piece = { ...piece, rotation: wrapRotation(piece.rotation + dir) };
  const kicks = [0, -1, 1, -2, 2];
  for (const dx of kicks) {
    const candidate = offset(rotated, dx, 0);
    if (!collides(board, candidate)) return candidate;
  }
  return piece;
};

export type { ClearResult };

/** Lock the piece into the board and clear any completed lines. Pure. */
export const lockPiece = (board: Board, piece: Piece): ClearResult =>
  clearLines(mergePiece(board, piece));

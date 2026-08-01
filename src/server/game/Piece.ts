import type { Piece as EnginePiece, PieceType, Rotation, ShapeMatrix } from '../../shared/engine/types';
import { COLOR_ID, SHAPES, spawnPiece } from '../../shared/engine/tetriminoes';

/**
 * Server-side Piece class (required by the subject). It wraps a tetrimino type and exposes
 * its canonical shape/color/spawn from the shared tables, so the server and every client
 * agree on each piece's geometry.
 */
export class Piece {
  readonly type: PieceType;

  constructor(type: PieceType) {
    this.type = type;
  }

  get colorId(): number {
    return COLOR_ID[this.type];
  }

  shape(rotation: Rotation = 0): ShapeMatrix {
    return SHAPES[this.type][rotation];
  }

  /** The piece materialised at its spawn position (rotation 0, top of the field). */
  spawn(): EnginePiece {
    return spawnPiece(this.type);
  }

  static fromType(type: PieceType): Piece {
    return new Piece(type);
  }
}

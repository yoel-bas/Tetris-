import type { PieceType } from '../../shared/engine/types';
import { PIECE_TYPES } from '../../shared/engine/tetriminoes';
import { mulberry32, shuffle } from './rng';

/**
 * The "7-bag" random generator: it yields each of the 7 tetriminoes once per bag, in a
 * shuffled order, refilling when empty. Seeded so the exact stream is reproducible.
 */
export class SevenBag {
  private readonly rng: () => number;
  private queue: PieceType[] = [];

  constructor(seed: number) {
    this.rng = mulberry32(seed);
  }

  next(): PieceType {
    if (this.queue.length === 0) {
      this.queue = shuffle(PIECE_TYPES, this.rng);
    }
    return this.queue.shift() as PieceType;
  }
}

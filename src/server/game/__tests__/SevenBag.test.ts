import { describe, it, expect } from 'vitest';
import { SevenBag } from '../SevenBag';
import { PIECE_TYPES } from '../../../shared/engine/tetriminoes';

describe('SevenBag', () => {
  it('yields valid piece types', () => {
    const bag = new SevenBag(1);
    for (let i = 0; i < 21; i += 1) {
      expect(PIECE_TYPES).toContain(bag.next());
    }
  });

  it('emits each of the 7 pieces exactly once per bag', () => {
    const bag = new SevenBag(123);
    for (let round = 0; round < 5; round += 1) {
      const seven = Array.from({ length: 7 }, () => bag.next());
      expect([...seven].sort()).toEqual([...PIECE_TYPES].sort());
    }
  });

  it('is deterministic for a given seed (identical sequences)', () => {
    const a = new SevenBag(999);
    const b = new SevenBag(999);
    const seqA = Array.from({ length: 35 }, () => a.next());
    const seqB = Array.from({ length: 35 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });
});

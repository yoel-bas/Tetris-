import { describe, it, expect } from 'vitest';
import { BOARD_WIDTH, BOARD_HEIGHT } from '../constants';

describe('constants', () => {
  it('defines a 10x20 playing field', () => {
    expect(BOARD_WIDTH).toBe(10);
    expect(BOARD_HEIGHT).toBe(20);
  });
});

import { describe, it, expect } from 'vitest';
import { Player } from '../Player';
import { BOARD_WIDTH } from '../../../shared/constants';

describe('Player', () => {
  it('starts alive, not host, at piece index 0 with a flat spectrum', () => {
    const p = new Player('s1', 'alice', 's1');
    expect(p.isAlive).toBe(true);
    expect(p.isHost).toBe(false);
    expect(p.pieceIndex).toBe(0);
    expect(p.spectrum).toEqual(new Array(BOARD_WIDTH).fill(0));
  });

  it('consumeNextIndex returns the current index then advances', () => {
    const p = new Player('s1', 'alice', 's1');
    expect(p.consumeNextIndex()).toBe(0);
    expect(p.consumeNextIndex()).toBe(1);
    expect(p.pieceIndex).toBe(2);
  });

  it('reset restores per-round state', () => {
    const p = new Player('s1', 'alice', 's1');
    p.isAlive = false;
    p.pieceIndex = 17;
    p.spectrum = [1, 2, 3];
    p.reset();
    expect(p.isAlive).toBe(true);
    expect(p.pieceIndex).toBe(0);
    expect(p.spectrum).toEqual(new Array(BOARD_WIDTH).fill(0));
  });

  it('toView exposes the public fields', () => {
    const p = new Player('s1', 'alice', 's1');
    p.isHost = true;
    expect(p.toView()).toEqual({ id: 's1', name: 'alice', isHost: true, isAlive: true });
  });
});

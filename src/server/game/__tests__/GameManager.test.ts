import { describe, it, expect } from 'vitest';
import { GameManager } from '../GameManager';
import { Player } from '../Player';

describe('GameManager', () => {
  it('creates a game on first request and reuses it after', () => {
    const manager = new GameManager(() => 1);
    const a = manager.getOrCreateGame('room');
    const b = manager.getOrCreateGame('room');
    expect(a).toBe(b);
    expect(manager.roomCount).toBe(1);
  });

  it('resolves a player from its socket id', () => {
    const manager = new GameManager(() => 1);
    const game = manager.getOrCreateGame('room');
    game.addPlayer(new Player('s1', 'alice', 's1'));
    manager.indexSocket('s1', 'room', 's1');
    const ref = manager.findPlayerBySocket('s1');
    expect(ref?.game).toBe(game);
    expect(ref?.player.name).toBe('alice');
  });

  it('returns undefined for an unknown or dropped socket', () => {
    const manager = new GameManager(() => 1);
    expect(manager.findPlayerBySocket('nope')).toBeUndefined();
    manager.getOrCreateGame('room').addPlayer(new Player('s1', 'a', 's1'));
    manager.indexSocket('s1', 'room', 's1');
    manager.dropSocket('s1');
    expect(manager.findPlayerBySocket('s1')).toBeUndefined();
  });

  it('removes a game', () => {
    const manager = new GameManager(() => 1);
    manager.getOrCreateGame('room');
    manager.removeGame('room');
    expect(manager.getGame('room')).toBeUndefined();
    expect(manager.roomCount).toBe(0);
  });
});

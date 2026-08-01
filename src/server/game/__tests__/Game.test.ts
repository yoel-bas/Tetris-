import { describe, it, expect } from 'vitest';
import { Game } from '../Game';
import { Player } from '../Player';

const fixedSeed = () => 12345;
const makeGame = () => new Game('room', fixedSeed);
const addPlayer = (game: Game, id: string, name = id) => {
  const player = new Player(id, name, id);
  const result = game.addPlayer(player);
  return { player, result };
};

describe('Game — membership & host', () => {
  it('makes the first player the host and others not', () => {
    const game = makeGame();
    const { player: a } = addPlayer(game, 'a');
    const { player: b } = addPlayer(game, 'b');
    expect(a.isHost).toBe(true);
    expect(b.isHost).toBe(false);
    expect(game.hostId).toBe('a');
    expect(game.playerCount).toBe(2);
  });

  it('rejects a duplicate name', () => {
    const game = makeGame();
    addPlayer(game, 'a', 'alice');
    const { result } = addPlayer(game, 'b', 'alice');
    expect(result).toEqual({ ok: false, reason: 'NAME_TAKEN' });
  });

  it('rejects joining a game in progress', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    game.start('a');
    const { result } = addPlayer(game, 'b');
    expect(result).toEqual({ ok: false, reason: 'GAME_IN_PROGRESS' });
  });

  it('promotes the next player when the host leaves', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    addPlayer(game, 'b');
    addPlayer(game, 'c');
    const removal = game.removePlayer('a');
    expect(removal.promotedHostId).toBe('b');
    expect(removal.deleted).toBe(false);
    expect(game.hostId).toBe('b');
    expect(game.getPlayer('b')?.isHost).toBe(true);
  });

  it('reports deletion when the last player leaves', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    expect(game.removePlayer('a').deleted).toBe(true);
    expect(game.isEmpty()).toBe(true);
  });
});

describe('Game — shared piece sequence', () => {
  it('is deterministic and idempotent for an index', () => {
    const game = makeGame();
    expect(game.pieceAt(10)).toBe(game.pieceAt(10));
  });

  it('gives every player the same piece at the same index, regardless of order', () => {
    const game = makeGame();
    // Read far ahead, then read an earlier index — the earlier one is already fixed.
    const ahead = game.pieceAt(50);
    const early = game.pieceAt(5);
    expect(game.pieceAt(50)).toBe(ahead);
    expect(game.pieceAt(5)).toBe(early);
  });

  it('two games with the same seed produce the same sequence', () => {
    const g1 = new Game('r1', fixedSeed);
    const g2 = new Game('r2', fixedSeed);
    expect(g1.pieces(0, 20)).toEqual(g2.pieces(0, 20));
  });

  it('restart produces a fresh sequence (different seed)', () => {
    let seed = 1;
    const game = new Game('room', () => {
      seed += 1;
      return seed;
    });
    addPlayer(game, 'a');
    game.start('a');
    const first = game.pieces(0, 14);
    game.state = 'FINISHED';
    game.restart('a');
    const second = game.pieces(0, 14);
    expect(second).not.toEqual(first);
  });
});

describe('Game — lifecycle', () => {
  it('only the host can start', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    addPlayer(game, 'b');
    expect(game.start('b')).toBe(false);
    expect(game.start('a')).toBe(true);
    expect(game.state).toBe('PLAYING');
  });

  it('cannot start a game that is already playing', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    game.start('a');
    expect(game.start('a')).toBe(false);
  });

  it('resets players on start', () => {
    const game = makeGame();
    const { player: a } = addPlayer(game, 'a');
    a.isAlive = false;
    a.pieceIndex = 9;
    game.start('a');
    expect(a.isAlive).toBe(true);
    expect(a.pieceIndex).toBe(0);
  });
});

describe('Game — penalties', () => {
  it('clearing 1 line sends 0 penalty lines', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    addPlayer(game, 'b');
    expect(game.applyLineClear('a', 1).penaltyLines).toBe(0);
  });

  it('clearing n lines sends n-1 to every opponent', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    addPlayer(game, 'b');
    addPlayer(game, 'c');
    const plan = game.applyLineClear('a', 4);
    expect(plan.penaltyLines).toBe(3);
    expect(plan.targets.sort()).toEqual(['b', 'c']);
  });
});

describe('Game — winner detection', () => {
  it('multiplayer ends when one player remains, naming the winner', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    addPlayer(game, 'b');
    addPlayer(game, 'c');
    game.start('a');
    expect(game.markDead('c').gameOver).toBe(false);
    const result = game.markDead('b');
    expect(result.gameOver).toBe(true);
    expect(result.winnerId).toBe('a');
    expect(game.state).toBe('FINISHED');
  });

  it('solo ends with no winner when the player tops out', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    game.start('a');
    const result = game.markDead('a');
    expect(result.gameOver).toBe(true);
    expect(result.winnerId).toBeNull();
  });

  it('checkEnd does nothing outside a playing round', () => {
    const game = makeGame();
    addPlayer(game, 'a');
    expect(game.checkEnd().gameOver).toBe(false);
  });
});

describe('Game — spectrum & mode', () => {
  it('stores a player spectrum', () => {
    const game = makeGame();
    const { player } = addPlayer(game, 'a');
    game.updateSpectrum('a', [1, 2, 3]);
    expect(player.spectrum).toEqual([1, 2, 3]);
  });

  it('merges mode flags', () => {
    const game = makeGame();
    game.setMode({ invisible: true });
    expect(game.mode).toEqual({ invisible: true, fastGravity: false });
  });
});

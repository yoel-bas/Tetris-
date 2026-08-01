import { Game } from './Game';
import type { Player } from './Player';

/**
 * Registry of all active games (rooms), plus a socket→player index so a `disconnect`
 * (which only gives us a socket id) can be resolved to its game/player in O(1).
 */
export class GameManager {
  private readonly games = new Map<string, Game>();
  private readonly socketIndex = new Map<string, { room: string; playerId: string }>();
  private readonly seedFactory?: () => number;

  constructor(seedFactory?: () => number) {
    this.seedFactory = seedFactory;
  }

  getOrCreateGame(room: string): Game {
    const existing = this.games.get(room);
    if (existing) return existing;
    const game = this.seedFactory ? new Game(room, this.seedFactory) : new Game(room);
    this.games.set(room, game);
    return game;
  }

  getGame(room: string): Game | undefined {
    return this.games.get(room);
  }

  removeGame(room: string): void {
    this.games.delete(room);
  }

  indexSocket(socketId: string, room: string, playerId: string): void {
    this.socketIndex.set(socketId, { room, playerId });
  }

  dropSocket(socketId: string): void {
    this.socketIndex.delete(socketId);
  }

  findPlayerBySocket(socketId: string): { game: Game; player: Player } | undefined {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return undefined;
    const game = this.games.get(ref.room);
    const player = game?.getPlayer(ref.playerId);
    if (!game || !player) return undefined;
    return { game, player };
  }

  get roomCount(): number {
    return this.games.size;
  }
}

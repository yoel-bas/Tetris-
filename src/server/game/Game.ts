import { MAX_PIECE_INDEX } from '../../shared/constants';
import type { PieceType, Spectrum } from '../../shared/engine/types';
import {
  DEFAULT_MODE,
  type GameMode,
  type GameStateName,
  type JoinReject,
  type PlayerView,
  type ScoreEntry,
} from '../../shared/protocol';
import { Player } from './Player';
import { SevenBag } from './SevenBag';

export interface AddResult {
  ok: boolean;
  reason?: JoinReject;
}

export interface PenaltyPlan {
  penaltyLines: number;
  targets: string[];
}

export interface GameOverResult {
  gameOver: boolean;
  winnerId: string | null;
}

export interface RemoveResult {
  promotedHostId: string | null;
  deleted: boolean;
}

let seedCounter = 1;
const defaultSeedFactory = (): number => {
  seedCounter += 1;
  return (Math.floor(Math.random() * 0xffffffff) ^ Math.imul(seedCounter, 2654435761)) >>> 0;
};

/**
 * A room. Owns its players (in join order), the host, the lifecycle state, and the shared
 * per-round piece sequence produced by a single seeded 7-bag. This class is transport
 * agnostic (it never imports socket.io), which keeps it fully unit-testable.
 */
export class Game {
  readonly room: string;
  state: GameStateName = 'WAITING';
  mode: GameMode = { ...DEFAULT_MODE };

  private readonly playersById = new Map<string, Player>();
  private playerOrder: string[] = [];
  private hostIdValue: string | null = null;
  private roundPlayerCount = 0;

  private readonly seedFactory: () => number;
  private seedValue: number;
  private bag: SevenBag;
  private sequence: PieceType[] = [];

  constructor(room: string, seedFactory: () => number = defaultSeedFactory) {
    this.room = room;
    this.seedFactory = seedFactory;
    this.seedValue = seedFactory();
    this.bag = new SevenBag(this.seedValue);
  }

  get hostId(): string | null {
    return this.hostIdValue;
  }

  get seed(): number {
    return this.seedValue;
  }

  get playerCount(): number {
    return this.playersById.size;
  }

  isEmpty(): boolean {
    return this.playersById.size === 0;
  }

  /** New players may join unless a round is actively in progress. */
  canJoin(): boolean {
    return this.state !== 'PLAYING';
  }

  getPlayer(id: string): Player | undefined {
    return this.playersById.get(id);
  }

  listPlayers(): PlayerView[] {
    return this.orderedPlayers().map((p) => p.toView());
  }

  private orderedPlayers(): Player[] {
    return this.playerOrder
      .map((id) => this.playersById.get(id))
      .filter((p): p is Player => p !== undefined);
  }

  hasName(name: string): boolean {
    return this.orderedPlayers().some((p) => p.name === name);
  }

  addPlayer(player: Player): AddResult {
    if (this.state === 'PLAYING') return { ok: false, reason: 'GAME_IN_PROGRESS' };
    if (this.hasName(player.name)) return { ok: false, reason: 'NAME_TAKEN' };
    const isFirst = this.playersById.size === 0;
    player.isHost = isFirst;
    if (isFirst) this.hostIdValue = player.id;
    this.playersById.set(player.id, player);
    this.playerOrder.push(player.id);
    return { ok: true };
  }

  removePlayer(id: string): RemoveResult {
    const existed = this.playersById.delete(id);
    this.playerOrder = this.playerOrder.filter((pid) => pid !== id);
    let promotedHostId: string | null = null;
    if (existed && id === this.hostIdValue) {
      const next = this.playerOrder[0] ?? null;
      this.hostIdValue = next;
      if (next) {
        const promoted = this.playersById.get(next);
        if (promoted) {
          promoted.isHost = true;
          promotedHostId = next;
        }
      }
    }
    return { promotedHostId, deleted: this.playersById.size === 0 };
  }

  start(byPlayerId: string): boolean {
    return this.tryBegin(byPlayerId);
  }

  restart(byPlayerId: string): boolean {
    return this.tryBegin(byPlayerId);
  }

  private tryBegin(byPlayerId: string): boolean {
    if (byPlayerId !== this.hostIdValue) return false;
    if (this.state === 'PLAYING') return false;
    this.seedValue = this.seedFactory();
    this.bag = new SevenBag(this.seedValue);
    this.sequence = [];
    this.orderedPlayers().forEach((p) => p.reset());
    this.roundPlayerCount = this.playersById.size;
    this.state = 'PLAYING';
    return true;
  }

  setMode(mode: Partial<GameMode>): void {
    this.mode = { ...this.mode, ...mode };
  }

  private ensureSequenceLength(minLen: number): void {
    while (this.sequence.length < minLen) this.sequence.push(this.bag.next());
  }

  /** The piece type at a given index in the shared sequence (idempotent and deterministic). */
  pieceAt(index: number): PieceType {
    const clamped = Math.max(0, Math.min(index, MAX_PIECE_INDEX));
    this.ensureSequenceLength(clamped + 1);
    return this.sequence[clamped];
  }

  /** A run of `count` pieces starting at `fromIndex`. */
  pieces(fromIndex: number, count: number): PieceType[] {
    const result: PieceType[] = [];
    for (let i = 0; i < count; i += 1) result.push(this.pieceAt(fromIndex + i));
    return result;
  }

  /** Clearing `lines` lines sends `lines - 1` penalty rows to every opponent. */
  applyLineClear(byPlayerId: string, lines: number): PenaltyPlan {
    return {
      penaltyLines: Math.max(0, lines - 1),
      targets: this.playerOrder.filter((id) => id !== byPlayerId),
    };
  }

  updateSpectrum(id: string, spectrum: Spectrum): void {
    const player = this.playersById.get(id);
    if (player) player.spectrum = spectrum;
  }

  setScore(id: string, score: number): void {
    const player = this.playersById.get(id);
    if (player) player.score = score;
  }

  /** Bonus: each player's current score (for the scoreboard / persistence). */
  scores(): ScoreEntry[] {
    return this.orderedPlayers().map((p) => ({ name: p.name, score: p.score }));
  }

  alivePlayers(): Player[] {
    return this.orderedPlayers().filter((p) => p.isAlive);
  }

  markDead(id: string): GameOverResult {
    const player = this.playersById.get(id);
    if (player) player.isAlive = false;
    return this.checkEnd();
  }

  /**
   * Decides whether the round is over. Multiplayer (2+ at round start) ends when one player
   * remains — that player wins. Solo ends when the player tops out (no winner).
   */
  checkEnd(): GameOverResult {
    if (this.state !== 'PLAYING') return { gameOver: false, winnerId: null };
    const alive = this.alivePlayers();
    const isMultiplayer = this.roundPlayerCount >= 2;
    const over = isMultiplayer ? alive.length <= 1 : alive.length === 0;
    if (!over) return { gameOver: false, winnerId: null };
    this.state = 'FINISHED';
    return { gameOver: true, winnerId: alive.length === 1 ? alive[0].id : null };
  }
}

import { BOARD_WIDTH } from '../../shared/constants';
import type { Spectrum } from '../../shared/engine/types';
import type { PlayerView } from '../../shared/protocol';

/**
 * One participant in a Game. Holds identity, the host flag, alive/dead state, the player's
 * own cursor into the shared piece sequence, and their last-known spectrum.
 */
export class Player {
  readonly id: string;
  readonly name: string;
  socketId: string;
  isHost = false;
  isAlive = true;
  pieceIndex = 0;
  score = 0;
  spectrum: Spectrum;

  constructor(id: string, name: string, socketId: string) {
    this.id = id;
    this.name = name;
    this.socketId = socketId;
    this.spectrum = new Array(BOARD_WIDTH).fill(0);
  }

  /** Reset per-round state (called when a new round begins). */
  reset(): void {
    this.isAlive = true;
    this.pieceIndex = 0;
    this.score = 0;
    this.spectrum = new Array(BOARD_WIDTH).fill(0);
  }

  /** Return the current cursor, then advance it. */
  consumeNextIndex(): number {
    const current = this.pieceIndex;
    this.pieceIndex += 1;
    return current;
  }

  toView(): PlayerView {
    return { id: this.id, name: this.name, isHost: this.isHost, isAlive: this.isAlive };
  }
}

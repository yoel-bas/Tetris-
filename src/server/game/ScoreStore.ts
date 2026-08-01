import fs from 'node:fs';
import path from 'node:path';
import type { ScoreEntry } from '../../shared/protocol';

/**
 * Bonus: persistent best-score-per-player store. Backed by a JSON file (gitignored) so
 * scores survive server restarts. Without a file path it behaves as an in-memory store
 * (handy for tests).
 */
export class ScoreStore {
  private readonly best = new Map<string, number>();
  private readonly filePath?: string;

  constructor(filePath?: string) {
    this.filePath = filePath;
    this.load();
  }

  private load(): void {
    if (!this.filePath) return;
    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Record<string, number>;
      Object.entries(data).forEach(([name, score]) => this.best.set(name, score));
    } catch {
      // No file yet (or unreadable) — start empty.
    }
  }

  private save(): void {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const obj = Object.fromEntries(this.best);
      fs.writeFileSync(this.filePath, JSON.stringify(obj, null, 2));
    } catch {
      // Best-effort persistence; ignore write failures.
    }
  }

  /** Record a player's score, keeping only their personal best. */
  record(name: string, score: number): void {
    if (score > (this.best.get(name) ?? 0)) {
      this.best.set(name, score);
      this.save();
    }
  }

  recordMany(entries: ScoreEntry[]): void {
    let changed = false;
    entries.forEach(({ name, score }) => {
      if (score > (this.best.get(name) ?? 0)) {
        this.best.set(name, score);
        changed = true;
      }
    });
    if (changed) this.save();
  }

  /** The all-time top `n` scores, highest first. */
  top(n: number): ScoreEntry[] {
    return [...this.best.entries()]
      .map(([name, score]) => ({ name, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, n);
  }
}

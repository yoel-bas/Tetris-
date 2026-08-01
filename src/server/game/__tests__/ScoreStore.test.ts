import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ScoreStore } from '../ScoreStore';

const tmpFiles: string[] = [];
const tmpPath = (): string => {
  const p = path.join(os.tmpdir(), `red-tetris-scores-${tmpFiles.length}-${process.pid}.json`);
  tmpFiles.push(p);
  return p;
};

afterEach(() => {
  tmpFiles.splice(0).forEach((p) => fs.rmSync(p, { force: true }));
});

describe('ScoreStore (in-memory)', () => {
  it('keeps only each player personal best', () => {
    const store = new ScoreStore();
    store.record('alice', 300);
    store.record('alice', 100); // lower — ignored
    store.record('bob', 500);
    expect(store.top(5)).toEqual([
      { name: 'bob', score: 500 },
      { name: 'alice', score: 300 },
    ]);
  });

  it('recordMany updates several players and top(n) truncates', () => {
    const store = new ScoreStore();
    store.recordMany([
      { name: 'a', score: 10 },
      { name: 'b', score: 30 },
      { name: 'c', score: 20 },
    ]);
    expect(store.top(2)).toEqual([
      { name: 'b', score: 30 },
      { name: 'c', score: 20 },
    ]);
  });
});

describe('ScoreStore (persistent)', () => {
  it('persists to disk and reloads on restart', () => {
    const file = tmpPath();
    const first = new ScoreStore(file);
    first.record('alice', 800);
    expect(fs.existsSync(file)).toBe(true);

    const reopened = new ScoreStore(file);
    expect(reopened.top(5)).toEqual([{ name: 'alice', score: 800 }]);
  });
});

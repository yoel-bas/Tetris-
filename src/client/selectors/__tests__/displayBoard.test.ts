import { describe, it, expect } from 'vitest';
import { selectDisplayBoard } from '../displayBoard';
import { COLOR_ID, createEmptyBoard, spawnPiece } from '../../../shared/engine';
import { DEFAULT_MODE } from '../../../shared/protocol';
import type { RootState } from '../../store/store';

const stateWith = (
  current: ReturnType<typeof spawnPiece> | null,
  opts: { invisible?: boolean; clearing?: number[]; lastPlaced?: { x: number; y: number }[] } = {},
) =>
  ({
    game: {
      board: createEmptyBoard(),
      current,
      mode: { ...DEFAULT_MODE, invisible: opts.invisible ?? false },
      clearing: opts.clearing ?? [],
      lastPlaced: opts.lastPlaced ?? [],
    },
  }) as unknown as RootState;

describe('selectDisplayBoard', () => {
  it('overlays the active piece (in its color) and a ghost', () => {
    const flat = selectDisplayBoard(stateWith(spawnPiece('O'))).flat();
    expect(flat.filter((c) => c.value === COLOR_ID.O)).toHaveLength(4); // active O cells
    expect(flat.some((c) => c.value === 'G')).toBe(true); // ghost landing preview
  });

  it('renders only the pile in invisible mode', () => {
    const grid = selectDisplayBoard(stateWith(spawnPiece('O'), { invisible: true }));
    expect(grid.flat().every((c) => c.value === 0)).toBe(true);
  });

  it('returns the bare board when there is no active piece', () => {
    const grid = selectDisplayBoard(stateWith(null));
    expect(grid.flat().every((c) => c.value === 0)).toBe(true);
  });

  it('flags clearing rows and freshly-placed cells', () => {
    const grid = selectDisplayBoard(stateWith(null, { clearing: [19], lastPlaced: [{ x: 0, y: 18 }] }));
    expect(grid[19].every((c) => c.fx === 'clearing')).toBe(true);
    expect(grid[18][0].fx).toBe('placed');
    expect(grid[0][0].fx).toBe('');
  });
});

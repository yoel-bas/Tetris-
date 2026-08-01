import { createSelector } from '@reduxjs/toolkit';
import { COLOR_ID, getPieceCells, hardDropPiece, type Cell } from '../../shared/engine';
import type { RootState } from '../store/store';

/** A board cell value augmented with `'G'` for the hard-drop ghost preview. */
export type DisplayValue = Cell | 'G';

/** Per-cell animation flag: a flashing line, or a freshly-placed block. */
export type CellFx = '' | 'clearing' | 'placed';

export interface DisplayCell {
  value: DisplayValue;
  fx: CellFx;
}

/**
 * The board to render: the locked pile, plus the active piece and its landing ghost overlaid,
 * with per-cell animation flags. In "invisible" mode the active piece (and ghost) are omitted.
 */
export const selectDisplayBoard = createSelector(
  [
    (s: RootState) => s.game.board,
    (s: RootState) => s.game.current,
    (s: RootState) => s.game.mode,
    (s: RootState) => s.game.clearing,
    (s: RootState) => s.game.lastPlaced,
  ],
  (board, current, mode, clearing, lastPlaced): DisplayCell[][] => {
    const values: DisplayValue[][] = board.map((row) => [...row]);

    if (current && !mode.invisible) {
      const ghost = hardDropPiece(board, current);
      getPieceCells(ghost).forEach(({ x, y }) => {
        if (y >= 0 && values[y][x] === 0) values[y][x] = 'G';
      });
      getPieceCells(current).forEach(({ x, y }) => {
        if (y >= 0) values[y][x] = COLOR_ID[current.type];
      });
    }

    const clearingRows = new Set(clearing);
    const placedKeys = new Set(lastPlaced.map((p) => `${p.y}-${p.x}`));

    return values.map((row, y) =>
      row.map((value, x) => {
        const fx: CellFx = clearingRows.has(y) ? 'clearing' : placedKeys.has(`${y}-${x}`) ? 'placed' : '';
        return { value, fx };
      }),
    );
  },
);

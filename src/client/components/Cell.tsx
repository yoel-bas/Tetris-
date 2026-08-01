import { memo } from 'react';
import type { CellFx, DisplayValue } from '../selectors/displayBoard';

const classFor = (value: DisplayValue): string => {
  if (value === 0) return 'cell cell-empty';
  if (value === 'X') return 'cell cell-penalty';
  if (value === 'G') return 'cell cell-ghost';
  return `cell cell-${value}`;
};

// `fx` adds a one-shot animation class (`cell-clearing` / `cell-placed`). Memoized on the
// primitive props, so the animation class is added/removed only when it actually changes.
export const Cell = memo(({ value, fx }: { value: DisplayValue; fx?: CellFx }) => (
  <div className={fx ? `${classFor(value)} cell-${fx}` : classFor(value)} />
));
Cell.displayName = 'Cell';

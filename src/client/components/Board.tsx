import { BOARD_HEIGHT, BOARD_WIDTH } from '../../shared/constants';
import type { DisplayCell } from '../selectors/displayBoard';
import { Cell } from './Cell';

// The playing field: a CSS grid of <div> cells (no canvas / svg / table).
export const Board = ({ cells }: { cells: DisplayCell[][] }) => (
  <div
    className="board"
    style={{
      gridTemplateColumns: `repeat(${BOARD_WIDTH}, 1fr)`,
      gridTemplateRows: `repeat(${BOARD_HEIGHT}, 1fr)`,
    }}
  >
    {cells.flatMap((row, y) => row.map((c, x) => <Cell key={`${y}-${x}`} value={c.value} fx={c.fx} />))}
  </div>
);

import { COLOR_ID, SHAPES } from '../../shared/engine/tetriminoes';
import type { PieceType } from '../../shared/engine/types';

export const NextPreview = ({ type }: { type: PieceType | null }) => {
  if (!type) {
    return (
      <div className="next">
        <span className="label">Next</span>
      </div>
    );
  }
  const matrix = SHAPES[type][0];
  return (
    <div className="next">
      <span className="label">Next</span>
      <div
        className="next-grid"
        style={{
          gridTemplateColumns: `repeat(${matrix.length}, 1fr)`,
          gridTemplateRows: `repeat(${matrix.length}, 1fr)`,
        }}
      >
        {matrix.flatMap((row, r) =>
          row.map((filled, c) => (
            <div key={`${r}-${c}`} className={filled ? `cell cell-${COLOR_ID[type]}` : 'cell cell-empty'} />
          )),
        )}
      </div>
    </div>
  );
};

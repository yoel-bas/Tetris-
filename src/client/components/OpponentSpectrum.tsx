import { BOARD_HEIGHT, BOARD_WIDTH } from '../../shared/constants';
import type { Spectrum } from '../../shared/engine/types';

// A miniature outline of an opponent's field, derived from their column heights.
export const OpponentSpectrum = ({
  name,
  spectrum,
  alive,
}: {
  name: string;
  spectrum: Spectrum;
  alive: boolean;
}) => {
  const cells = [];
  for (let y = 0; y < BOARD_HEIGHT; y += 1) {
    for (let x = 0; x < BOARD_WIDTH; x += 1) {
      const filled = (spectrum[x] ?? 0) >= BOARD_HEIGHT - y;
      cells.push(<div key={`${y}-${x}`} className={filled ? 'mini mini-filled' : 'mini'} />);
    }
  }
  return (
    <div className={alive ? 'opponent' : 'opponent opponent-dead'}>
      <div className="opp-name">
        {name}
        {!alive && ' ☠'}
      </div>
      <div
        className="mini-board"
        style={{
          gridTemplateColumns: `repeat(${BOARD_WIDTH}, 1fr)`,
          gridTemplateRows: `repeat(${BOARD_HEIGHT}, 1fr)`,
        }}
      >
        {cells}
      </div>
    </div>
  );
};

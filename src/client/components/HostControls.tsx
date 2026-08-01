import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { emitRestart, emitStart } from '../store/socketActions';

// Host-only controls. `start` shows the start button + mode toggles; `restart` is the
// post-game restart button.
export const HostControls = ({ variant }: { variant: 'start' | 'restart' }) => {
  const dispatch = useAppDispatch();
  const currentMode = useAppSelector((s) => s.room.mode);
  const [invisible, setInvisible] = useState(currentMode.invisible);
  const [fastGravity, setFastGravity] = useState(currentMode.fastGravity);

  if (variant === 'restart') {
    return (
      <button type="button" className="btn" onClick={() => dispatch(emitRestart())}>
        Restart
      </button>
    );
  }

  return (
    <div className="host-controls">
      <div className="modes">
        <label>
          <input type="checkbox" checked={invisible} onChange={(e) => setInvisible(e.target.checked)} />
          Invisible pieces
        </label>
        <label>
          <input
            type="checkbox"
            checked={fastGravity}
            onChange={(e) => setFastGravity(e.target.checked)}
          />
          Increased gravity
        </label>
      </div>
      <button
        type="button"
        className="btn"
        onClick={() => dispatch(emitStart({ mode: { invisible, fastGravity } }))}
      >
        Start game
      </button>
    </div>
  );
};

import { useAppSelector } from '../store/hooks';
import { OpponentSpectrum } from './OpponentSpectrum';

export const OpponentsPanel = () => {
  const opponents = useAppSelector((s) => s.room.opponents);
  return (
    <div className="opponents">
      <span className="label">Opponents</span>
      {opponents.length === 0 ? (
        <p className="muted">None — solo game</p>
      ) : (
        <div className="opponents-grid">
          {opponents.map((o) => (
            <OpponentSpectrum key={o.id} name={o.name} spectrum={o.spectrum} alive={o.alive} />
          ))}
        </div>
      )}
    </div>
  );
};

import { Link } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { HostControls } from './HostControls';

export const GameOver = () => {
  const winner = useAppSelector((s) => s.room.winnerName);
  const isHost = useAppSelector((s) => s.room.isHost);
  const playerName = useAppSelector((s) => s.room.playerName);
  const scores = useAppSelector((s) => s.room.scores);
  const youWon = Boolean(winner) && winner === playerName;

  return (
    <div className="screen">
      <div className="panel">
        <h1 className="brand">{youWon ? 'You win! 🏆' : winner ? `${winner} wins!` : 'Game over'}</h1>
        {scores.length > 0 && (
          <>
            <span className="label">High scores</span>
            <ul className="scores">
              {scores.map((s) => (
                <li key={s.name}>
                  <span>{s.name}</span>
                  <span>{s.score}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {/* Host can restart the round; everyone can leave to Home. Non-host gets Home only. */}
        <div className="actions">
          {isHost && <HostControls variant="restart" />}
          <Link className="btn btn-ghost" to="/">
            Home
          </Link>
        </div>
        {!isHost && <p className="muted">Waiting for the host to restart — or head home.</p>}
      </div>
    </div>
  );
};

import { Link, useParams } from 'react-router-dom';
import { useSocketConnect } from '../hooks/useSocketConnect';
import { useAppSelector } from '../store/hooks';
import { GameOver } from './GameOver';
import { GameView } from './GameView';
import { Lobby } from './Lobby';

// Reads /:room/:playerName, connects the socket, and shows the right view for the room state.
export const GameRoute = () => {
  const { room, playerName } = useParams();
  useSocketConnect(room, playerName);

  const error = useAppSelector((s) => s.room.error);
  const connected = useAppSelector((s) => s.room.connected);
  const state = useAppSelector((s) => s.room.state);

  if (error) {
    return (
      <div className="screen">
        <div className="panel">
          <h2 className="brand">Cannot join</h2>
          <p className="muted">{error}</p>
          <Link className="btn" to="/">
            Back
          </Link>
        </div>
      </div>
    );
  }

  if (!connected) {
    return (
      <div className="screen">
        <div className="panel">
          <p className="muted">Connecting…</p>
        </div>
      </div>
    );
  }

  if (state === 'PLAYING') return <GameView />;
  if (state === 'FINISHED') return <GameOver />;
  return <Lobby />;
};

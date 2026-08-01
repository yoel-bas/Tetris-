import { useAppSelector } from '../store/hooks';
import { HostControls } from './HostControls';
import { PlayersList } from './PlayersList';

export const Lobby = () => {
  const room = useAppSelector((s) => s.room.room);
  const isHost = useAppSelector((s) => s.room.isHost);
  const players = useAppSelector((s) => s.room.players);

  return (
    <div className="screen">
      <div className="panel">
        <h1 className="brand">Red Tetris</h1>
        <p className="muted">
          Room <strong>{room}</strong>
        </p>
        <PlayersList players={players} />
        {isHost ? <HostControls variant="start" /> : <p className="muted">Waiting for the host to start…</p>}
      </div>
    </div>
  );
};

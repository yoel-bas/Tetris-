import type { PlayerView } from '../../shared/protocol';

export const PlayersList = ({ players }: { players: PlayerView[] }) => (
  <ul className="players">
    {players.map((p) => (
      <li key={p.id}>
        <span>{p.name}</span>
        {p.isHost && <span className="badge">host</span>}
        {!p.isAlive && <span className="badge badge-dead">out</span>}
      </li>
    ))}
  </ul>
);

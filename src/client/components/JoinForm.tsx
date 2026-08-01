import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

export const JoinForm = () => {
  const navigate = useNavigate();
  const [room, setRoom] = useState('');
  const [name, setName] = useState('');

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const trimmedRoom = room.trim();
    const trimmedName = name.trim();
    if (trimmedRoom && trimmedName) {
      navigate(`/${encodeURIComponent(trimmedRoom)}/${encodeURIComponent(trimmedName)}`);
    }
  };

  return (
    <div className="screen">
      <form className="panel" onSubmit={submit}>
        <h1 className="brand">Red Tetris</h1>
        <label className="field">
          Room
          <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="room name" autoFocus />
        </label>
        <label className="field">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="your name" />
        </label>
        <button type="submit" className="btn">
          Join
        </button>
      </form>
    </div>
  );
};

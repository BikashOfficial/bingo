import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import ThemeToggle from './ThemeToggle';
import '../arcade.css';

export default function GameEntry({ title, initialPlayerName, inviteCode, loading, onCreateRoom, onJoinRoom }) {
  const { connected, connectionError } = useSocket();
  const [name, setName] = useState(initialPlayerName);
  const [code, setCode] = useState(inviteCode || '');
  const [join, setJoin] = useState(!!inviteCode);
  const ready = connected && !loading && name.trim() && (!join || code.length === 6);

  const submit = (event) => {
    event.preventDefault();
    if (!ready) return;
    if (join) onJoinRoom(code, name);
    else onCreateRoom(name);
  };

  return (
    <main className="arcade intermission">
      <div className="theme-tools"><ThemeToggle /></div>
      <form className="round-panel" onSubmit={submit}>
        <i className={title === "Bingo" ? "toy toy-bingo" : "toy toy-dots"} aria-hidden="true" />
        <h1>{title}</h1>
        <input className="input-field" aria-label="Your name" placeholder="Your name" maxLength={20}
          value={name} onChange={event => setName(event.target.value)} />
        {join && <input className="input-field" aria-label="Room code" placeholder="Room code" readOnly={!!inviteCode}
          value={code} onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} />}
        <button className="btn-primary" disabled={!ready}>{join ? 'Join room' : 'Create room'}</button>
        {!inviteCode && <button type="button" className="btn-secondary" onClick={() => setJoin(!join)}>
          {join ? 'Create a room instead' : 'Join with code'}
        </button>}
        {!connected && <p role="status">{connectionError || 'Connecting…'}</p>}
        <Link to="/">← Back to lobby</Link>
      </form>
    </main>
  );
}

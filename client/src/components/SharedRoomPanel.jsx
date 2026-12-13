import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSharedRoom } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import { normalizeRoomCode } from '../utils/roomInvites';
import RoomInviteButton from './RoomInviteButton';

function suggestName() {
  const animals = ['Fox', 'Panda', 'Otter', 'Tiger', 'Koala', 'Falcon'];
  const animal = animals[Math.floor(Math.random() * animals.length)];
  return animal + Math.floor(100 + Math.random() * 900);
}

export default function SharedRoomPanel() {
  const [params, setParams] = useSearchParams();
  const invite = params.get('room');
  const inviteCode = normalizeRoomCode(invite);
  const { session, connected, members, enter, leave } = useSharedRoom();
  const { connected: socketConnected, connectionError } = useSocket();
  const [name, setName] = useState(suggestName);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setJoining(false);
    setCode('');
    setError('');
    if (invite !== null) setParams({}, { replace: true });
  };

  const roomCode = inviteCode || normalizeRoomCode(code);
  const canEnter = socketConnected && !pending && name.trim() &&
    (!(joining || invite !== null) || roomCode);

  const submit = async (event) => {
    event.preventDefault();
    if (!canEnter) return;
    setPending(true);
    setError('');
    const problem = await enter(roomCode ? 'join' : 'create', { name: name.trim(), code: roomCode });
    if (problem) setError(problem);
    else reset();
    setPending(false);
  };

  if (session) {
    return (
      <section id="shared-room" aria-label="Your shared room" className="mx-auto max-w-lg">
        <div className="inline-flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-slate-950/50 p-2">
          <span className="px-3 font-mono text-2xl font-bold tracking-widest text-white">{session.code}</span>
          <RoomInviteButton roomCode={session.code} className="btn-primary" />
        </div>
        <p role="status" className="mt-4 break-words text-sm text-slate-200">
          {connected ? (members.length ? members.join(', ') : session.name) : 'Reconnecting to your room…'}
        </p>
        {inviteCode && inviteCode !== session.code && (
          <p className="mt-2 text-sm text-amber-300">Leave this room to join {inviteCode}.</p>
        )}
        <button type="button" onClick={leave} className="mt-2 p-2 text-sm text-slate-400 hover:text-rose-300">Leave shared room</button>
      </section>
    );
  }

  if (invite !== null && !inviteCode) {
    return (
      <section id="shared-room">
        <p role="alert" className="text-rose-300">This invitation link is invalid.</p>
        <button onClick={reset} className="btn-secondary mt-3">Back to home</button>
      </section>
    );
  }

  return (
    <form id="shared-room" onSubmit={submit} className="mx-auto max-w-md">
      <div className="flex flex-wrap items-center justify-center gap-3">
        {joining && !inviteCode && (
          <input
            id="shared-code"
            autoFocus
            aria-label="Room code"
            className="input-field max-w-44 text-center font-mono text-lg tracking-widest"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="Room code"
            autoComplete="off"
            disabled={pending}
          />
        )}
        <button type="submit" disabled={!canEnter} className="btn-primary disabled:opacity-50">
          {pending ? 'Please wait…' : inviteCode ? `Join room ${inviteCode}` : joining ? 'Join room' : '+ Create room'}
        </button>
        {joining || inviteCode ? (
          <button type="button" disabled={pending} onClick={reset} className="p-2 text-sm text-slate-300 hover:text-white">Cancel</button>
        ) : (
          <button type="button" disabled={pending} className="btn-secondary" onClick={() => { setJoining(true); setError(''); }}>
            Join with code
          </button>
        )}
      </div>
      <label className="mt-4 inline-flex cursor-text items-center gap-2 text-sm text-slate-300">
        Playing as
        <span className="flex items-center gap-1 border-b border-violet-300/40 py-1 text-violet-200 focus-within:border-white">
          <input
            id="shared-name"
            aria-label="Nickname"
            value={name}
            size={Math.max(5, name.length)}
            maxLength={20}
            disabled={pending}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setName(event.target.value)}
            className="max-w-[42vw] bg-transparent text-center font-semibold outline-none"
          />
          <span aria-hidden="true">✎</span>
        </span>
      </label>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}
      {!socketConnected && <p role="status" className="mt-2 text-sm text-slate-300">{connectionError || 'Connecting…'}</p>}
    </form>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import { useChat } from '../context/ChatContext';
import { useSharedRoom } from '../context/SharedRoomContext';
import { useChatActions } from '../sockets/chatHandlers';
import { getOrCreateKeyPair } from '../utils/crypto';
import { toast } from 'react-hot-toast';
import LobbyEntryTemplate from '../components/LobbyEntryTemplate';

export default function ChatEntryPage({ inviteCode }) {
  const navigate = useNavigate();
  const { socket, connected } = useSocket();
  const sharedRoom = useSharedRoom();
  const { state } = useChat();
  const { createRoom, joinRoom } = useChatActions();
  const [loading, setLoading] = useState(false);
  const sharedCode = !inviteCode && sharedRoom.session ? `SHARED-CHAT-${sharedRoom.session.code}` : '';

  useEffect(() => {
    const expectedCode = sharedCode || inviteCode;
    if (state.roomCode && (!expectedCode || state.roomCode === expectedCode)) {
      navigate(`/chat/room/${state.roomCode}`, { replace: true });
    }
  }, [state.roomCode, inviteCode, sharedCode, navigate]);

  useEffect(() => {
    if (!sharedCode || !sharedRoom.connected || state.roomCode === sharedCode) return;
    let cancelled = false;
    getOrCreateKeyPair().then(({ publicJwk }) => {
      if (!cancelled) socket.emit('shared_open_chat', { publicKey: publicJwk });
    }).catch(() => {
      if (!cancelled) {
        toast.error('Failed to initialize encryption keys.');
        navigate('/', { replace: true });
      }
    });
    return () => { cancelled = true; };
  }, [sharedCode, sharedRoom.connected, state.roomCode, socket, navigate]);

  if (sharedCode) {
    return <p role="status" className="p-8 text-center text-slate-300">Opening shared chat…</p>;
  }

  const handleCreate = async (playerName) => {
    if (!playerName.trim()) {
      toast.error('Enter your display name!');
      return;
    }
    if (!connected) {
      toast.error('Connecting… please wait.');
      return;
    }
    setLoading(true);
    try {
      const keys = await getOrCreateKeyPair();
      createRoom(playerName.trim(), keys.publicJwk);
    } catch (err) {
      console.error('[E2EE] Key gen failed:', err);
      toast.error('Failed to initialize encryption keys.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (roomCode, playerName) => {
    if (!playerName.trim()) {
      toast.error('Enter your display name!');
      return;
    }
    if (roomCode.trim().length < 6) {
      toast.error('Enter a valid 6‑character room code!');
      return;
    }
    if (!connected) {
      toast.error('Connecting… please wait.');
      return;
    }
    setLoading(true);
    try {
      const keys = await getOrCreateKeyPair();
      joinRoom(roomCode.trim().toUpperCase(), playerName.trim(), keys.publicJwk);
    } catch (err) {
      console.error('[E2EE] Key gen failed:', err);
      toast.error('Failed to initialize encryption keys.');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: '🔒', text: 'End-to-end encrypted' },
    { icon: '⚡', text: 'Instant, no sign-up' },
    { icon: '🫧', text: 'Room vanishes on exit' },
  ];

  return (
    <LobbyEntryTemplate
      title="Chat Room"
      subtitle="Private rooms, zero accounts, gone when you leave."
      icon="💬"
      features={features}
      theme="purple"
      inviteCode={inviteCode}
      loading={loading}
      onCreateRoom={handleCreate}
      onJoinRoom={handleJoin}
      onBack={() => navigate('/')}
      createHint="Invite friends with a link or room code."
      placeholderName="Cosmic Wolf 🐺"
    />
  );
}

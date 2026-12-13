import { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { useDotsBoxes } from '../context/DotsBoxesContext';
import { toast } from 'react-hot-toast';
import GameEntry from '../components/GameEntry';

export default function DotsBoxesHomePage({ inviteCode }) {
  const { socket, connected } = useSocket();
  const { state, dispatch } = useDotsBoxes();
  const [loading, setLoading] = useState(false);

  const handleCreateRoom = (playerName) => {
    if (!playerName.trim()) {
      toast.error('Please enter your name first!');
      return;
    }
    if (!connected) {
      toast.error('Connecting to server... Please wait.');
      return;
    }
    dispatch({ type: 'DB_SET_PLAYER_NAME', payload: playerName.trim() });
    setLoading(true);
    socket.emit('db_create_room', { playerName: playerName.trim() });
    setTimeout(() => setLoading(false), 3000);
  };

  const handleJoinRoom = (roomCode, playerName) => {
    if (!playerName.trim()) {
      toast.error('Please enter your name first!');
      return;
    }
    if (!roomCode.trim()) {
      toast.error('Please enter a room code!');
      return;
    }
    if (!connected) {
      toast.error('Connecting to server... Please wait.');
      return;
    }
    dispatch({ type: 'DB_SET_PLAYER_NAME', payload: playerName.trim() });
    setLoading(true);
    socket.emit('db_join_room', {
      roomCode: roomCode.toUpperCase().trim(),
      playerName: playerName.trim(),
    });
    setTimeout(() => setLoading(false), 4000);
  };

  return (
    <GameEntry
      title="Dots & Boxes"
      initialPlayerName={state.playerName || ''}
      inviteCode={inviteCode}
      loading={loading}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
    />
  );
}

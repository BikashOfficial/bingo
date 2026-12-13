import { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { useGame } from '../context/GameContext';
import { toast } from 'react-hot-toast';
import GameEntry from '../components/GameEntry';

export default function BingoHomePage({ inviteCode }) {
  const { socket, connected } = useSocket();
  const { state, dispatch } = useGame();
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
    dispatch({ type: 'SET_PLAYER_NAME', payload: playerName.trim() });
    setLoading(true);
    socket.emit('create_room', { playerName: playerName.trim() });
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
    dispatch({ type: 'SET_PLAYER_NAME', payload: playerName.trim() });
    setLoading(true);
    socket.emit('join_room', {
      roomCode: roomCode.toUpperCase().trim(),
      playerName: playerName.trim(),
    });
    setTimeout(() => setLoading(false), 4000);
  };

  return (
    <GameEntry
      title="Bingo"
      initialPlayerName={state.playerName || ''}
      inviteCode={inviteCode}
      loading={loading}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
    />
  );
}

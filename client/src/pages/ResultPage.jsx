import { Navigate, useNavigate } from 'react-router-dom';
import { useRoomReturnPath } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import { useGame } from '../context/GameContext';
import { RoundPanel } from '../components/Match';

export default function ResultPage() {
  const { socket } = useSocket();
  const { state, dispatch } = useGame();
  const navigate = useNavigate();
  const returnPath = useRoomReturnPath('bingo');
  const { roomCode } = state;
  if (!roomCode) return <Navigate to={returnPath} replace />;
  if (state.gameState === 'playing') return <Navigate to="/bingo/game" replace />;

  const leave = () => {
    socket?.emit('leave_room', { roomCode });
    dispatch({ type: 'LEAVE_ROOM' });
    navigate(returnPath);
  };

  return (
    <RoundPanel
      state={state}
      leave={leave}
      rematch={() => socket?.emit('play_again', { roomCode })}
    />
  );
}

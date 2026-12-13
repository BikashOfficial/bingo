import { Navigate, useNavigate } from 'react-router-dom';
import { useRoomReturnPath } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import { useDotsBoxes } from '../context/DotsBoxesContext';
import { RoundPanel } from '../components/Match';

export default function DotsBoxesResultPage() {
  const { socket } = useSocket();
  const { state, dispatch } = useDotsBoxes();
  const navigate = useNavigate();
  const returnPath = useRoomReturnPath('dotsboxes');
  const { roomCode } = state;
  if (!roomCode) return <Navigate to={returnPath} replace />;
  if (state.gameState === 'playing') return <Navigate to="/dotsboxes/game" replace />;

  const leave = () => {
    socket?.emit('db_leave_room', { roomCode });
    dispatch({ type: 'DB_LEAVE_ROOM' });
    navigate(returnPath);
  };

  return (
    <RoundPanel
      dots
      state={state}
      leave={leave}
      rematch={() => socket?.emit('db_play_again', { roomCode })}
    />
  );
}

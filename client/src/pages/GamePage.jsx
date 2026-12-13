import { Match } from '../components/Match';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useGame } from '../context/GameContext';
import { useRoomReturnPath } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import BingoBoard from '../components/BingoBoard';
import BingoProgress from '../components/BingoProgress';
import Chat from '../components/Chat';

export default function GamePage() {
  const { state, dispatch } = useGame();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const returnPath = useRoomReturnPath('bingo');
  const [chatOpen, setChatOpen] = useState(false);

  const {
    myBoard, myMarkedCells, myCompletedLines,
    markedNumbers, bingoLetters,
    roomCode, gameState, unreadChat,
    isMyTurn,
  } = state;

  useEffect(() => {
    if (!roomCode || gameState === 'home') {
      navigate(returnPath);
    }
  }, [roomCode, gameState, navigate, returnPath]);

  const stateRef = useRef(state);
  const socketRef = useRef(socket);

  useEffect(() => {
    stateRef.current = state;
    socketRef.current = socket;
  }, [state, socket]);

  const handleCellClick = useCallback((number) => {
    const currentState = stateRef.current;
    const currentSocket = socketRef.current;
    if (!currentSocket || currentState.gameState !== 'playing') return;
    if (!currentState.isMyTurn) {
      toast("It's not your turn!", {
        icon: '🚫',
        style: { background: '#1e293b', color: '#f87171', border: '1px solid rgba(248,113,113,0.3)' },
        duration: 1500,
      });
      return;
    }
    if (currentState.markedNumbers.includes(number)) {
      toast('Already marked!', { icon: '⚠️', duration: 1200 });
      return;
    }
    currentSocket.emit('mark_number', { roomCode: currentState.roomCode, number });
  }, []);

  const handleLeave = () => {
    if (socket) {
      socket.emit('leave_room', { roomCode });
    }
    dispatch({ type: 'LEAVE_ROOM' });
    navigate(returnPath);
  };

  const handleChatToggle = () => {
    setChatOpen((prev) => !prev);
    if (!chatOpen) dispatch({ type: 'CLEAR_UNREAD_CHAT' });
  };

  if (!roomCode || gameState === 'home') return null;

  return (
    <>
      <Chat isOpen={chatOpen} onClose={() => setChatOpen(false)} />
      {chatOpen && <div className="fixed inset-0 bg-black/30 z-40" onClick={handleChatToggle} />}
      <Match
        state={state}
        leave={handleLeave}
        chat={<button id="chat-toggle-btn" onClick={handleChatToggle}>Chat {unreadChat || ''}</button>}
        progress={<BingoProgress bingoLetters={bingoLetters} completedCount={myCompletedLines.length} />}
      >
        <BingoBoard board={myBoard} markedCells={myMarkedCells} markedNumbers={markedNumbers} completedLines={myCompletedLines}
          isMyTurn={isMyTurn} onCellClick={handleCellClick} />
      </Match>
    </>
  );
}

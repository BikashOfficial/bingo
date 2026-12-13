import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useSocket } from './SocketContext';
import { useGame } from './GameContext';
import { useDotsBoxes } from './DotsBoxesContext';
import { useChat } from './ChatContext';

import { savedCharacter } from '../utils/characters';

const SharedRoomContext = createContext(null);
const storageKey = 'playspace-room-session';

function readSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

function storeSession(session) {
  try {
    if (session) sessionStorage.setItem(storageKey, JSON.stringify(session));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The current connection works even if this browser blocks session storage.
  }
}

export function SharedRoomProvider({ children }) {
  const { socket, connected } = useSocket();
  const { dispatch: dispatchBingo, state: bingo } = useGame();
  const { dispatch: dispatchDots, state: dots } = useDotsBoxes();
  const { dispatch: dispatchChat, state: chat } = useChat();
  const [character, setCharacter] = useState(savedCharacter);
  const chooseCharacter = (id) => {
    setCharacter(id);
    try {
      localStorage.setItem('playspace-character', id);
    } catch { /* Keep the selection in memory when storage is blocked. */ }
  };

  const [session, setSession] = useState(readSession);
  const sessionRef = useRef(session);
  const [members, setMembers] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!socket) return;

    const resume = () => {
      const saved = sessionRef.current;
      if (!saved) return;
      socket.emit('shared_resume', saved, (result) => {
        if (sessionRef.current?.token !== saved.token) return;
        if (result.error) {
          storeSession(null);
          sessionRef.current = null;
          setSession(null);
          setReady(false);
          toast.error(result.error);
          return;
        }
        setSession(result);
        setReady(true);
      });
    };
    const disconnect = () => setReady(false);
    socket.on('connect', resume);
    socket.on('disconnect', disconnect);
    socket.on('shared_members', setMembers);
    if (socket.connected) resume();
    return () => {
      socket.off('connect', resume);
      socket.off('disconnect', disconnect);
      socket.off('shared_members', setMembers);
    };
  }, [socket]);

  useEffect(() => {
    if (connected && ready && session) socket.emit('shared_character', character);
  }, [connected, ready, session, socket, character]);

  const enter = async (action, details) => {
    if (!socket?.connected) return 'The room server is connecting. Try again in a moment.';
    try {
      const result = await socket.timeout(8000).emitWithAck(`shared_${action}`, { ...details, character });
      if (result.error) return result.error;
      storeSession(result);
      sessionRef.current = result;
      setSession(result);
      setReady(true);
    } catch {
      return 'The room server did not respond. Try again.';
    }
  };

  const leave = () => {
    if (socket?.connected) socket.emit('shared_leave');
    if (bingo.roomCode?.startsWith('SHARED-')) dispatchBingo({ type: 'LEAVE_ROOM' });
    if (dots.roomCode?.startsWith('SHARED-')) dispatchDots({ type: 'DB_LEAVE_ROOM' });
    if (chat.roomCode?.startsWith('SHARED-')) dispatchChat({ type: 'LEAVE' });
    storeSession(null);
    sessionRef.current = null;
    setSession(null);
    setMembers(null);
    setReady(false);
  };

  return (
    <SharedRoomContext.Provider value={{
      character, chooseCharacter,
      profiles: members?.code === session?.code ? members?.profiles ?? [] : [],
      session, connected: connected && ready, enter, leave,
      members: members?.code === session?.code ? members?.names : [],
    }}>
      {children}
    </SharedRoomContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSharedRoom() {
  return useContext(SharedRoomContext);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRoomReturnPath(section) {
  const { session } = useSharedRoom();
  return session ? '/' : `/${section}`;
}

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

async function checkServerSupportsSharedRooms(socketUrl) {
  if (!socketUrl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const httpBase = socketUrl.replace(/^ws(s?):\/\//i, 'http$1://');
    const res = await fetch(`${httpBase}/api/health`, { signal: controller.signal });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.sharedRooms === true;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function SharedRoomProvider({ children }) {
  const { socket, connected, socketUrl } = useSocket();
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

    const resume = async () => {
      const saved = sessionRef.current;
      if (!saved) return;
      try {
        const result = await socket.timeout(10000).emitWithAck('shared_resume', saved);
        if (sessionRef.current?.token !== saved.token) return;
        if (!result || result.error) {
          storeSession(null);
          sessionRef.current = null;
          setSession(null);
          setReady(false);
          if (result?.error) toast.error(result.error);
          return;
        }
        setSession(result);
        setReady(true);
      } catch {
        if (sessionRef.current?.token === saved.token) setReady(false);
      }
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
      const result = await socket.timeout(12000).emitWithAck(`shared_${action}`, { ...details, character });
      if (!result || typeof result !== 'object') return 'The room server returned an unexpected response. Try again.';
      if (result.error) return result.error;
      storeSession(result);
      sessionRef.current = result;
      setSession(result);
      setReady(true);
    } catch {
      if (!socket.connected) return 'Lost connection to the room server. Try again.';
      const supported = await checkServerSupportsSharedRooms(socketUrl);
      if (supported === false) {
        return 'The deployed room server is out of date and needs to be redeployed.';
      }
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

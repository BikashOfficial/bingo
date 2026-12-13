import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const rawSocketUrl = import.meta.env.VITE_SOCKET_URL?.trim().replace(/\/+$/, '');
const SOCKET_URL = rawSocketUrl
  ? (/^(https?|wss?):\/\//i.test(rawSocketUrl) || rawSocketUrl.startsWith('/')
      ? rawSocketUrl
      : `${isLocal ? 'http' : 'https'}://${rawSocketUrl}`)
  : (import.meta.env.DEV || isLocal ? 'http://localhost:5000' : '');

const SocketContext = createContext(null);

// Create the socket ONCE outside React so it's never recreated on re-renders
const socket = SOCKET_URL ? io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
  tryAllTransports: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000,
  autoConnect: false,
}) : null;

export function SocketProvider({ children }) {
  const [connected, setConnected] = useState(socket?.connected ?? false);
  const [connectionError, setConnectionError] = useState(
    socket ? '' : 'Room server is not configured.',
  );

  useEffect(() => {
    if (!socket) return;

    const handleConnect = () => {
      setConnected(true);
      setConnectionError('');
      console.log('[Socket] Connected:', socket.id);
    };
    const handleDisconnect = () => {
      setConnected(false);
      console.log('[Socket] Disconnected');
    };
    const handleConnectError = () => {
      setConnectionError('Could not reach the room server. Retrying…');
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);

    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, connected, connectionError, socketUrl: SOCKET_URL }}>
      {children}
    </SocketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocket() {
  return useContext(SocketContext);
}

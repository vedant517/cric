import { io } from 'socket.io-client';
import { getServerUrl } from './api';

let socketInstance = null;
let currentTarget = null;

export function getSocket() {
  const target = getServerUrl() || undefined;
  if (!socketInstance || currentTarget !== target) {
    if (socketInstance) {
      socketInstance.disconnect();
    }
    currentTarget = target;
    socketInstance = io(target, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
  }
  return socketInstance;
}

export function reconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  return getSocket();
}

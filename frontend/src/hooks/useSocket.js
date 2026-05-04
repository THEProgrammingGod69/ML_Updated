// src/hooks/useSocket.js
// Connects to the Express/Socket.io backend.
// Falls back gracefully to demo mode if VITE_BACKEND_URL is not set.
// Fires browser push notifications on alert:triggered.

import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { useTradingContext } from '../context/TradingContext';
import { usePushNotifications } from './usePushNotifications';

export function useSocket() {
  const { state, dispatch } = useTradingContext();
  const socketRef = useRef(null);
  const { sendNotification } = usePushNotifications();

  useEffect(() => {
    const url = import.meta.env.VITE_BACKEND_URL;
    if (!url) {
      console.info('[useSocket] No VITE_BACKEND_URL set — running in demo mode');
      return;
    }

    const socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      timeout: 6000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.info('[Socket.io] Connected:', socket.id);
      dispatch({ type: 'SET_CONNECTED', payload: true });

      const symbols = state.stocks.map(s => s.symbol);
      socket.emit('subscribe', { symbols });
    });

    socket.on('disconnect', (reason) => {
      console.warn('[Socket.io] Disconnected:', reason);
      dispatch({ type: 'SET_CONNECTED', payload: false });
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket.io] Connection error — falling back to demo mode:', err.message);
      dispatch({ type: 'SET_CONNECTED', payload: false });
    });

    socket.on('price:update', (tick) => {
      dispatch({ type: 'PRICE_TICK', payload: tick });
      setTimeout(() => dispatch({ type: 'CLEAR_FLASH', payload: tick.symbol }), 500);
    });

    socket.on('alert:triggered', (data) => {
      dispatch({ type: 'TRIGGER_ALERT', payload: data });
      sendNotification(
        `🚨 ${data.symbol} Alert Triggered`,
        `${data.symbol} has reached your target price of $${data.targetPrice}`,
        { tag: `alert-${data.alertId}`, url: '/alerts' }
      );
    });

    socket.on('market:status', (data) => {
      console.info('[Socket.io] Market status update:', data);
    });

    return () => {
      const symbols = state.stocks.map(s => s.symbol);
      socket.emit('unsubscribe', { symbols });
      socket.disconnect();
    };
  }, []);

  return { isConnected: state.isConnected, socket: socketRef.current };
}

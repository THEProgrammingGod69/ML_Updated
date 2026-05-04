/**
 * src/websocket/socketServer.js — Socket.io Server
 *
 * Responsibility:
 *   - Initialises the Socket.io server on the shared HTTP server
 *   - Manages symbol rooms ("symbol:AAPL") and user rooms ("user:<uuid>")
 *   - Handles client events:
 *       "subscribe"    → join symbol rooms + subscribe on Finnhub WS
 *       "unsubscribe"  → leave symbol rooms + unsubscribe on Finnhub WS
 *   - Injects the io reference into alertService so it can emit personal events
 *   - Exports initSocketServer(httpServer) → io
 *
 * Room naming conventions:
 *   <SYMBOL>          — broadcast channel for a specific stock ticker (e.g. "AAPL")
 *   user:<userId>     — private channel for alert notifications
 */

const { Server }  = require('socket.io');
const alertService = require('../services/alertService');
const { subscribeSymbols, unsubscribeSymbols } = require('../services/finnhubService');

let io = null;

/**
 * initSocketServer(httpServer) → io
 * Attaches Socket.io to the given http.Server and wires up all event handlers.
 */
function initSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    // Prefer WebSocket, fall back to polling
    transports: ['websocket', 'polling'],
  });

  // Give alertService access to io for personal user notifications
  alertService.setIo(io);

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    // ── subscribe: { symbols: ["AAPL", "TSLA"], userId?: "uuid" } ────────────
    socket.on('subscribe', ({ symbols, userId } = {}) => {
      if (!Array.isArray(symbols) || symbols.length === 0) return;

      symbols.forEach(symbol => {
        const s = symbol.toUpperCase();
        socket.join(s);
        subscribeSymbols([s]);   // tell Finnhub to stream this symbol
        console.log(`[Socket.io] ${socket.id} subscribed to ${s}`);
      });

      // Join user-specific room for alert:triggered notifications
      if (userId && typeof userId === 'string') {
        socket.join(`user:${userId}`);
        console.log(`[Socket.io] ${socket.id} joined user room: user:${userId}`);
      }
    });

    // ── unsubscribe: { symbols: ["AAPL"] } ──────────────────────────────────
    socket.on('unsubscribe', ({ symbols } = {}) => {
      if (!Array.isArray(symbols) || symbols.length === 0) return;

      symbols.forEach(symbol => {
        const s = symbol.toUpperCase();
        socket.leave(s);
        console.log(`[Socket.io] ${socket.id} unsubscribed from ${s}`);

        // Only stop Finnhub streaming if NO other clients are in this room
        const room = io.sockets.adapter.rooms.get(s);
        if (!room || room.size === 0) {
          unsubscribeSymbols([s]);
        }
      });
    });

    // ── disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);

      // After disconnect, clean up any now-empty symbol rooms from Finnhub
      io.sockets.adapter.rooms.forEach((sockets, room) => {
        // Skip Socket.io internal rooms (socket IDs) and user: rooms
        if (room.startsWith('user:') || room === socket.id) return;
        if (sockets.size === 0) {
          unsubscribeSymbols([room]);
        }
      });
    });
  });

  console.log('[Socket.io] Server initialised');
  return io;
}

/**
 * broadcastMarketStatus({ market, is_open })
 * Can be called from anywhere to push market status to all connected clients.
 */
function broadcastMarketStatus(statusData) {
  if (io) {
    io.emit('market:status', statusData);
  }
}

/**
 * getIo() — Returns the Socket.io Server instance (for modules that need it).
 */
function getIo() {
  return io;
}

module.exports = { initSocketServer, broadcastMarketStatus, getIo };

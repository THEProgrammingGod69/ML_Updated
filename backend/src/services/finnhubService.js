const WebSocket = require('ws');
const arenaService = require('./arenaService');
const { FINNHUB_WS_URL, FINNHUB_API_KEY } = require('../config/finnhub');

let socket = null;
let subscribedSymbols = new Set();
let reconnectDelay = 1000;
let onTickCallback = null;
let streamDisabledReason = null;

// ── REST Rate-limit queue (60 req/min free tier) ──────────────────────────────
const queue = [];
let requestsThisMinute = 0;

setInterval(() => {
  requestsThisMinute = 0;
  processQueue();
}, 60000);

function processQueue() {
  while (queue.length > 0 && requestsThisMinute < 55) {
    const { fn, resolve, reject } = queue.shift();
    requestsThisMinute++;
    fn().then(resolve).catch(reject);
  }
}

function queueRequest(fn) {
  return new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject });
    processQueue();
  });
}

// ── WebSocket connection ───────────────────────────────────────────────────────
function connectFinnhub(onTick) {
  if (!FINNHUB_API_KEY) {
    console.warn('Finnhub WebSocket disabled: FINNHUB_API_KEY is missing.');
    return;
  }

  if (streamDisabledReason) {
    console.warn(`Finnhub WebSocket disabled: ${streamDisabledReason}`);
    return;
  }

  onTickCallback = onTick;
  socket = new WebSocket(FINNHUB_WS_URL);

  socket.on('open', () => {
    console.log('✅ Finnhub WebSocket connected');
    reconnectDelay = 1000;
    subscribedSymbols.forEach(symbol => sendSubscribe(symbol));
  });

  socket.on('message', (data) => {
    const msg = JSON.parse(data);
    if (msg.type === 'trade' && msg.data) {
      msg.data.forEach(tick => {
        if (onTickCallback) {
          onTickCallback({
            symbol:    tick.s,
            price:     tick.p,
            volume:    tick.v,
            tick_time: new Date(tick.t).toISOString(),
          });
        }
      });
    }
  });

  socket.on('unexpected-response', (_req, res) => {
    if ([401, 403, 429].includes(res.statusCode)) {
      streamDisabledReason = `Finnhub returned HTTP ${res.statusCode}; check the API key, active connection limits, or rate limits.`;
      console.warn(streamDisabledReason);
      socket.removeAllListeners('close');
      socket.terminate();
    }
  });

  socket.on('close', () => {
    console.log(`🔴 Finnhub disconnected. Reconnecting in ${reconnectDelay}ms...`);
    setTimeout(() => connectFinnhub(onTickCallback), reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30000);
  });

  socket.on('error', (err) => {
    if (streamDisabledReason) {
      return;
    }

    if (/Unexpected server response: (401|403|429)/.test(err.message)) {
      streamDisabledReason = `${err.message}; check the API key, active connection limits, or rate limits.`;
      console.warn(`Finnhub WebSocket disabled: ${streamDisabledReason}`);
      socket.removeAllListeners('close');
      socket.terminate();
      return;
    }

    console.error('Finnhub WS error:', err.message);
    socket.close();
  });
}

// ── Symbol subscription ────────────────────────────────────────────────────────
function subscribeSymbol(symbol) {
  if (subscribedSymbols.has(symbol)) return;
  subscribedSymbols.add(symbol);
  sendSubscribe(symbol);
}

function unsubscribeSymbol(symbol) {
  subscribedSymbols.delete(symbol);
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'unsubscribe', symbol }));
  }
}

function sendSubscribe(symbol) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'subscribe', symbol }));
    console.log(`📈 Subscribed to: ${symbol}`);
  }
}

// ── Array-based wrappers (used by socketServer.js) ───────────────────────────
function subscribeSymbols(symbols) {
  symbols.forEach(s => subscribeSymbol(s));
}

function unsubscribeSymbols(symbols) {
  symbols.forEach(s => unsubscribeSymbol(s));
}

// initFinnhubSocket is the canonical entry point called from server.js.
// It wires the Socket.io io instance as the tick broadcast target.
function initFinnhubSocket(io) {
  connectFinnhub((tick) => {
    // Broadcast to all clients subscribed to this symbol's room
    io.to(tick.symbol).emit('price:update', tick);

    // Run debounced ML arena predictions and broadcast model race updates.
    arenaService.handleArenaTick(io, tick);

    // Persist tick to Supabase (non-blocking)
    const priceService = require('./priceService');
    priceService.saveTick(tick).catch(err =>
      console.error('[finnhubService] saveTick error:', err.message)
    );
  });
}

module.exports = {
  initFinnhubSocket,
  connectFinnhub,
  subscribeSymbol,
  subscribeSymbols,
  unsubscribeSymbol,
  unsubscribeSymbols,
  queueRequest,
};

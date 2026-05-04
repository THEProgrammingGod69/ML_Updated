// src/context/TradingContext.jsx
// Global state management via useReducer.
// Owns demo-mode simulation and Supabase auth state.
// Watchlist is persisted to Supabase and synced on auth.

import React, { createContext, useContext, useReducer, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { supabase } from '../config/supabase';

/* ── Demo seed data ──────────────────────────────────────────────────────── */
const DEMO_CONFIG = [
  { symbol: 'AAPL',  name: 'Apple Inc.',        sector: 'Technology',    exchange: 'NASDAQ', base: 189.45 },
  { symbol: 'NVDA',  name: 'NVIDIA Corp.',       sector: 'Technology',    exchange: 'NASDAQ', base: 875.20 },
  { symbol: 'TSLA',  name: 'Tesla Inc.',         sector: 'Automotive',    exchange: 'NASDAQ', base: 245.80 },
  { symbol: 'MSFT',  name: 'Microsoft Corp.',    sector: 'Technology',    exchange: 'NASDAQ', base: 415.30 },
  { symbol: 'AMZN',  name: 'Amazon.com Inc.',    sector: 'Consumer Disc.',exchange: 'NASDAQ', base: 185.60 },
  { symbol: 'META',  name: 'Meta Platforms',     sector: 'Technology',    exchange: 'NASDAQ', base: 520.15 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.',      sector: 'Technology',    exchange: 'NASDAQ', base: 168.90 },
  { symbol: 'JPM',   name: 'JPMorgan Chase',     sector: 'Finance',       exchange: 'NYSE',   base: 198.75 },
];

function genHistory(base) {
  const history = [];
  let price = base;
  const now = Date.now();
  for (let i = 80; i >= 0; i--) {
    const delta = (Math.random() - 0.5) * base * 0.006;
    price = Math.max(+(price + delta).toFixed(2), base * 0.75);
    history.push({ price, timestamp: new Date(now - i * 60_000).toISOString() });
  }
  return history;
}

function initStock(cfg) {
  const history = genHistory(cfg.base);
  const price   = history[history.length - 1].price;
  const open    = history[0].price;
  const prices  = history.map(h => h.price);
  return {
    ...cfg,
    price, open,
    high:      Math.max(...prices),
    low:       Math.min(...prices),
    volume:    Math.floor(Math.random() * 45_000_000) + 8_000_000,
    history,
    changePct: ((price - open) / open) * 100,
    changeAbs: price - open,
    flash: null,
  };
}

/* ── Initial state ───────────────────────────────────────────────────────── */
const initialStocks = DEMO_CONFIG.map(initStock);

const initialState = {
  stocks:         initialStocks,
  selectedSymbol: 'AAPL',
  watchlist:      ['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'META', 'GOOGL', 'JPM'],
  alerts:         [],
  activity:       [],
  sentiment:      52,
  isConnected:    false,
  isDemoMode:     true,
};

/* ── Reducer ─────────────────────────────────────────────────────────────── */
function reducer(state, action) {
  switch (action.type) {

    case 'SET_STOCKS': {
      const stocks = action.payload.map(s => ({
        ...s,
        history:   s.history   || [],
        changePct: s.changePct || 0,
        changeAbs: s.changeAbs || 0,
        flash:     null,
      }));
      return { ...state, stocks, isDemoMode: false };
    }

    case 'SET_HISTORY': {
      const { symbol, history } = action.payload;
      const stocks = state.stocks.map(s => {
        if (s.symbol !== symbol) return s;
        const open = history.length > 0 ? history[0].price : s.base;
        const changePct = open > 0 ? ((s.price - open) / open) * 100 : 0;
        const changeAbs = s.price - open;
        return { ...s, history, open, changePct, changeAbs };
      });
      return { ...state, stocks };
    }

    case 'SELECT_SYMBOL':
      return { ...state, selectedSymbol: action.payload };

    case 'SET_WATCHLIST':
      return { ...state, watchlist: action.payload };

    case 'ADD_TO_WATCHLIST': {
      const symbol = action.payload;
      if (state.watchlist.includes(symbol)) return state;
      return { ...state, watchlist: [...state.watchlist, symbol] };
    }

    case 'REMOVE_FROM_WATCHLIST':
      return { ...state, watchlist: state.watchlist.filter(s => s !== action.payload) };

    case 'PRICE_TICK': {
      const { symbol, price, volume, tick_time } = action.payload;
      let didChange = false;
      const stocks = state.stocks.map(s => {
        if (s.symbol !== symbol) return s;
        didChange = true;
        const newEntry = { price, timestamp: tick_time || new Date().toISOString() };
        const history  = [...s.history, newEntry].slice(-80);
        const changePct = ((price - s.open) / s.open) * 100;
        const changeAbs = price - s.open;
        const flash = price > s.price ? 'up' : price < s.price ? 'dn' : null;
        return {
          ...s, price, history,
          high: Math.max(s.high, price),
          low:  Math.min(s.low, price),
          volume: volume || s.volume,
          changePct, changeAbs, flash,
        };
      });

      if (!didChange) return state;

      const prevStock = state.stocks.find(s => s.symbol === symbol);
      const dir = prevStock && price > prevStock.price ? 'up' : 'dn';
      const activity = [
        { symbol, price, dir, time: new Date().toISOString() },
        ...state.activity,
      ].slice(0, 14);

      const sentiment = Math.min(100, Math.max(0,
        state.sentiment + (Math.random() - 0.5) * 1.5
      ));

      return { ...state, stocks, activity, sentiment: +sentiment.toFixed(1) };
    }

    case 'CLEAR_FLASH': {
      const stocks = state.stocks.map(s =>
        s.symbol === action.payload ? { ...s, flash: null } : s
      );
      return { ...state, stocks };
    }

    case 'SET_SENTIMENT':
      return { ...state, sentiment: action.payload };

    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload, isDemoMode: !action.payload };

    case 'TRIGGER_ALERT': {
      const alerts = [{ ...action.payload, id: Date.now() }, ...state.alerts].slice(0, 5);
      return { ...state, alerts };
    }

    case 'DISMISS_ALERT':
      return { ...state, alerts: state.alerts.filter(a => a.id !== action.payload) };

    default:
      return state;
  }
}

/* ── Context & Provider ──────────────────────────────────────────────────── */
const TradingContext = createContext(null);

export function TradingProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  // ── Auth state ────────────────────────────────────────────────────────────
  const [user, setUser]       = useState(null);
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // ── Watchlist persistence: load from Supabase after auth ─────────────────
  useEffect(() => {
    if (!supabase || !user) return;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('watchlist')
          .select('stocks(symbol)')
          .eq('user_id', user.id);
        if (error) throw error;
        if (data && data.length > 0) {
          const symbols = data.map(r => r.stocks?.symbol).filter(Boolean);
          dispatch({ type: 'SET_WATCHLIST', payload: symbols });
        }
      } catch (err) {
        console.warn('[TradingContext] Could not load watchlist:', err.message);
      }
    })();
  }, [user]);

  // ── Watchlist helpers with optimistic updates ─────────────────────────────
  const addToWatchlist = async (symbol) => {
    dispatch({ type: 'ADD_TO_WATCHLIST', payload: symbol });
    if (!supabase || !user) return;
    try {
      const stock = state.stocks.find(s => s.symbol === symbol);
      if (!stock) return;
      await supabase.from('watchlist').insert({ user_id: user.id, stock_id: stock.id });
    } catch (err) {
      dispatch({ type: 'REMOVE_FROM_WATCHLIST', payload: symbol });
      toast.error('Could not add to watchlist: ' + err.message);
    }
  };

  const removeFromWatchlist = async (symbol) => {
    const prev = [...state.watchlist];
    dispatch({ type: 'REMOVE_FROM_WATCHLIST', payload: symbol });
    if (!supabase || !user) return;
    try {
      const stock = state.stocks.find(s => s.symbol === symbol);
      if (!stock) return;
      await supabase.from('watchlist')
        .delete()
        .eq('user_id', user.id)
        .eq('stock_id', stock.id);
    } catch (err) {
      dispatch({ type: 'SET_WATCHLIST', payload: prev });
      toast.error('Could not remove from watchlist: ' + err.message);
    }
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  };

  // ── Demo price simulation ─────────────────────────────────────────────────
  const stocksRef = useRef(state.stocks);
  useEffect(() => { stocksRef.current = state.stocks; }, [state.stocks]);

  useEffect(() => {
    if (state.isConnected) return;

    const interval = setInterval(() => {
      stocksRef.current.forEach(stock => {
        const delta    = (Math.random() - 0.5) * stock.base * 0.006;
        const newPrice = Math.max(+(stock.price + delta).toFixed(2), stock.base * 0.70);
        dispatch({
          type: 'PRICE_TICK',
          payload: { symbol: stock.symbol, price: newPrice, tick_time: new Date().toISOString() },
        });
        setTimeout(() => dispatch({ type: 'CLEAR_FLASH', payload: stock.symbol }), 500);
      });
    }, 1600);

    return () => clearInterval(interval);
  }, [state.isConnected]);

  return (
    <TradingContext.Provider value={{
      state, dispatch,
      user, session, authLoading, signOut,
      addToWatchlist, removeFromWatchlist,
    }}>
      {children}
    </TradingContext.Provider>
  );
}

export function useTradingContext() {
  const ctx = useContext(TradingContext);
  if (!ctx) throw new Error('useTradingContext must be inside <TradingProvider>');
  return ctx;
}

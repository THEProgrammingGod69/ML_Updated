// src/hooks/useStockData.js
// Fetches stock list and price history from Supabase.
// If Supabase credentials are missing, the demo data from TradingContext is used.

import { useEffect, useState } from 'react';
import { supabase } from '../config/supabase';
import { useTradingContext } from '../context/TradingContext';
import { calcChangePct, calcChangeAbs } from '../utils/formatters';

export function useStockData() {
  const { state, dispatch } = useTradingContext();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const hasSupabase = supabase !== null;

  // On mount: fetch all stocks from Supabase
  useEffect(() => {
    if (!hasSupabase) return; // demo mode — use seeded data

    async function fetchStocks() {
      setLoading(true);
      try {
        const { data, error: err } = await supabase
          .from('stocks')
          .select('*')
          .order('symbol');

        if (err) throw err;

        if (data && data.length > 0) {
          const PRICE_FALLBACKS = {
            AAPL: 189.45, MSFT: 415.30, GOOGL: 168.90, AMZN: 185.60,
            TSLA: 245.80, META: 520.15, NVDA: 875.20, JPM: 198.75,
            NFLX: 168.00, AMD: 142.50
          };

          // Map DB rows to state shape
          const stocks = data.map(s => {
            const base = s.current_price || s.price || s.base_price || PRICE_FALLBACKS[s.symbol] || 150;
            const open = s.open_price || base;
            return {
              symbol: s.symbol,
              name: s.name || s.symbol,
              sector: s.sector || 'Unknown',
              base: base,
              price: base,
              open: open,
              high: s.high_price || +(base * 1.012).toFixed(2),
              low: s.low_price || +(base * 0.988).toFixed(2),
              volume: s.volume || Math.floor(Math.random() * 50e6 + 5e6),
              history: [],
              changePct: calcChangePct(base, open),
              changeAbs: calcChangeAbs(base, open),
              flash: null,
            };
          });
          dispatch({ type: 'SET_STOCKS', payload: stocks });
        }
      } catch (err) {
        console.warn('[useStockData] Failed to fetch stocks:', err.message);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchStocks();
  }, []);

  // When selectedSymbol changes: fetch its last 80 price history rows
  useEffect(() => {
    if (!hasSupabase) return;

    async function loadHistory() {
      const sym = state.selectedSymbol;
      if (!sym) return;

      try {
        // Step 1: get the stock_id for this symbol
        const { data: stock } = await supabase
          .from('stocks')
          .select('id')
          .eq('symbol', sym)
          .single();

        if (!stock) return;

        // Step 2: fetch price_history using stock_id
        const { data: rows, error: err } = await supabase
          .from('price_history')
          .select('close, timestamp')
          .eq('stock_id', stock.id)
          .eq('interval', '1min')
          .order('timestamp', { ascending: true })
          .limit(80);

        if (err) throw err;

        if (rows && rows.length > 0) {
          // Step 3: map to the format the chart expects
          const history = rows.map(row => ({
            price: parseFloat(row.close),
            timestamp: row.timestamp
          }));
          dispatch({ type: 'SET_HISTORY', payload: { symbol: sym, history } });
        }
      } catch (err) {
        console.warn('[useStockData] Failed to fetch history:', err.message);
      }
    }

    loadHistory();
  }, [state.selectedSymbol]);

  return { loading, error };
}

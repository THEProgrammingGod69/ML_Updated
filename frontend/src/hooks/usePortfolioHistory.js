// src/hooks/usePortfolioHistory.js
// Fetches 30-day portfolio value by summing holdings × price_history.close.

import { useState, useEffect } from 'react';
import { supabase } from '../config/supabase';

export function usePortfolioHistory(holdings, enriched) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!holdings || holdings.length === 0) {
      setHistory([]);
      return;
    }
    fetchHistory(holdings, enriched);
  }, [holdings.length]);

  async function fetchHistory(holdings, enriched) {
    setLoading(true);
    try {
      const results = await fetchPortfolioHistory(holdings, enriched, 30);
      setHistory(results);
    } catch (err) {
      console.warn('[usePortfolioHistory]', err.message);
      // Fall back to demo data built from enriched holdings
      setHistory(buildDemoHistory(enriched, 30));
    } finally {
      setLoading(false);
    }
  }

  return { history, loading };
}

async function fetchPortfolioHistory(holdings, enriched, days = 30) {
  if (!supabase) return buildDemoHistory(enriched, days);

  const results = [];
  const today = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];

    let dayValue = 0;
    let hasData  = false;

    for (const holding of holdings) {
      try {
        const { data } = await supabase
          .from('price_history')
          .select('close')
          .eq('stock_id', holding.stock_id || holding.id)
          .gte('timestamp', dateStr + 'T00:00:00')
          .lt('timestamp',  dateStr + 'T23:59:59')
          .order('timestamp', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (data?.close) {
          dayValue += holding.qty * data.close;
          hasData = true;
        } else {
          // Fallback to current enriched price
          const e = enriched.find(e => e.symbol === holding.symbol);
          dayValue += holding.qty * (e?.current ?? holding.avg);
        }
      } catch {
        const e = enriched.find(e => e.symbol === holding.symbol);
        dayValue += holding.qty * (e?.current ?? holding.avg);
      }
    }

    if (hasData || i === 0) {
      results.push({
        date:  dateStr,
        value: +dayValue.toFixed(2),
        label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      });
    }
  }

  return results;
}

// Builds smooth demo history from current prices ± random walk
function buildDemoHistory(enriched, days) {
  if (!enriched || enriched.length === 0) return [];
  const results = [];
  const today = new Date();
  let totalValue = enriched.reduce((s, h) => s + h.value, 0);

  for (let i = days; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const delta = (Math.random() - 0.48) * totalValue * 0.008;
    totalValue = Math.max(totalValue + delta, totalValue * 0.5);
    results.push({
      date:  date.toISOString().split('T')[0],
      value: +totalValue.toFixed(2),
      label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    });
  }
  // Make the last point match current value exactly
  if (results.length > 0) {
    results[results.length - 1].value = enriched.reduce((s, h) => s + h.value, 0);
  }
  return results;
}

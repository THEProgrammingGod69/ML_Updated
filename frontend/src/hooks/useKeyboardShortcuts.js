// src/hooks/useKeyboardShortcuts.js
// Dashboard keyboard shortcuts. Only active when no input is focused.

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTradingContext } from '../context/TradingContext';

export function useKeyboardShortcuts({ onOpenSearch, setTimeframe } = {}) {
  const { state, dispatch } = useTradingContext();
  const navigate = useNavigate();

  useEffect(() => {
    function handleKey(e) {
      // Skip if an input/textarea/select is focused
      const tag = document.activeElement?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      // Cmd+K / Ctrl+K — open global search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onOpenSearch?.();
        return;
      }

      // Escape — handled by GlobalSearch internally

      // No modifier keys for single-letter shortcuts
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case 'j': {
          // Next stock in watchlist
          const { watchlist, selectedSymbol } = state;
          const idx = watchlist.indexOf(selectedSymbol);
          const next = watchlist[(idx + 1) % watchlist.length];
          if (next) dispatch({ type: 'SELECT_SYMBOL', payload: next });
          break;
        }
        case 'k': {
          // Previous stock in watchlist
          const { watchlist, selectedSymbol } = state;
          const idx = watchlist.indexOf(selectedSymbol);
          const prev = watchlist[(idx - 1 + watchlist.length) % watchlist.length];
          if (prev) dispatch({ type: 'SELECT_SYMBOL', payload: prev });
          break;
        }
        case '1': setTimeframe?.('1D'); break;
        case '2': setTimeframe?.('1W'); break;
        case '3': setTimeframe?.('1M'); break;
        case '4': setTimeframe?.('3M'); break;
        case 'a': navigate('/alerts');    break;
        case 'p': navigate('/portfolio'); break;
        case 'n': navigate('/news');      break;
        default:  break;
      }
    }

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [state, dispatch, navigate, onOpenSearch, setTimeframe]);
}

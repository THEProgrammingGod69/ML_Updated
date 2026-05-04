import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, 
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ZAxis,
  LineChart, Line, AreaChart, Area, ReferenceLine
} from 'recharts';

import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';
import { SkeletonBlock } from '../components/Skeleton';
import { useTradingContext } from '../context/TradingContext';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';

export default function SmartBuilder() {
  const [universe, setUniverse] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [weights, setWeights] = useState({});
  const [lockedWeights, setLockedWeights] = useState({});
  const [scores, setScores] = useState(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [activeTab, setActiveTab] = useState('canvas'); // canvas | frontier | backtest
  
  const [frontier, setFrontier] = useState(null);
  const [frontierLoading, setFrontierLoading] = useState(false);
  const [frontierError, setFrontierError] = useState(null);
  const [frontierStale, setFrontierStale] = useState(false);
  
  const [backtest, setBacktest] = useState(null);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [backtestError, setBacktestError] = useState(null);
  const [backtestWeights, setBacktestWeights] = useState('current'); // current | max_sharpe | equal

  const canvasRef = useRef(null);
  const [nodePositions, setNodePositions] = useState({});
  const debounceTimer = useRef(null);

  // Preload and fetch universe
  useEffect(() => {
    fetch(`${API_BASE}/api/ml/builder/preload`).catch(e => console.error("Preload error", e));
    fetch(`${API_BASE}/api/ml/builder/universe`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setUniverse(data);
      })
      .catch(e => console.error("Universe error", e));
  }, []);

  // Score portfolio whenever portfolio or weights change
  useEffect(() => {
    if (portfolio.length >= 2) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      setLoading(true);
      
      debounceTimer.current = setTimeout(async () => {
        try {
          const res = await fetch(`${API_BASE}/api/ml/builder/score`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbols: portfolio, weights })
          });
          const data = await res.json();
          if (data && data.score_breakdown) {
            setScores(data);
            if (data.pairwise_correlations) {
              const highCorrSymbols = new Set();
              data.pairwise_correlations.forEach(p => {
                if (p.correlation > 0.7) {
                  highCorrSymbols.add(p.pair[0]);
                  highCorrSymbols.add(p.pair[1]);
                }
              });
              
              if (highCorrSymbols.size > 0) {
                const allSuggs = [];
                for (const sym of highCorrSymbols) {
                  const sRes = await fetch(`${API_BASE}/api/ml/builder/suggest`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ symbol_to_replace: sym, current_portfolio: portfolio })
                  });
                  const sData = await sRes.json();
                  if (Array.isArray(sData) && sData.length > 0) {
                    allSuggs.push({ symbolToReplace: sym, options: sData });
                  }
                }
                setSuggestions(allSuggs);
              } else {
                setSuggestions([]);
              }
            } else {
              setSuggestions([]);
            }
          } else {
            setScores(null);
            setSuggestions([]);
          }
        } catch (e) {
          console.error("Score error", e);
        } finally {
          setLoading(false);
        }
      }, 500);
    } else {
      setScores(null);
      setSuggestions([]);
      setLoading(false);
    }
  }, [portfolio, weights]);

  // Update node positions for SVG lines
  const updatePositions = useCallback(() => {
    if (!canvasRef.current) return;
    const containerRect = canvasRef.current.getBoundingClientRect();
    const newPositions = {};
    
    portfolio.forEach(sym => {
      const el = document.getElementById(`node-${sym}`);
      if (el) {
        const rect = el.getBoundingClientRect();
        newPositions[sym] = {
          x: rect.left - containerRect.left + rect.width / 2,
          y: rect.top - containerRect.top + rect.height / 2
        };
      }
    });
    setNodePositions(newPositions);
  }, [portfolio]);

  useEffect(() => {
    updatePositions();
    const observer = new ResizeObserver(() => updatePositions());
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener('resize', updatePositions);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePositions);
    };
  }, [updatePositions, activeTab]);

  // --- ACTIONS ---
  
  const handleWeightsChange = (newPortfolio) => {
    const n = newPortfolio.length;
    if (n === 0) {
      setWeights({});
      setLockedWeights({});
      return;
    }
    
    // Assign 1/n to new additions, rebalance others
    const w = { ...weights };
    const lw = { ...lockedWeights };
    
    // Remove deleted
    Object.keys(w).forEach(k => {
      if (!newPortfolio.includes(k)) {
        delete w[k];
        delete lw[k];
      }
    });
    
    // Add new
    newPortfolio.forEach(k => {
      if (w[k] === undefined) {
        w[k] = 1.0 / n;
        lw[k] = false;
      }
    });
    
    // Normalize
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    if (total > 0) {
      Object.keys(w).forEach(k => w[k] /= total);
    }
    
    setWeights(w);
    setLockedWeights(lw);
  };

  const addStock = (sym) => {
    if (!portfolio.includes(sym) && portfolio.length < 15) {
      const next = [...portfolio, sym];
      setPortfolio(next);
      handleWeightsChange(next);
      setFrontierStale(true);
      setBacktest(null);
      setTimeout(updatePositions, 50);
    }
  };

  const removeStock = (sym) => {
    const next = portfolio.filter(s => s !== sym);
    setPortfolio(next);
    handleWeightsChange(next);
    setFrontierStale(true);
    setBacktest(null);
  };

  const replaceStock = (oldSym, newSym) => {
    const next = portfolio.filter(s => s !== oldSym);
    if (!next.includes(newSym)) next.push(newSym);
    setPortfolio(next);
    handleWeightsChange(next);
    setFrontierStale(true);
    setBacktest(null);
    setTimeout(updatePositions, 50);
  };

  const adjustWeight = (sym, percentVal) => {
    let newW = Math.max(0, Math.min(100, percentVal)) / 100;
    const w = { ...weights };
    w[sym] = newW;
    
    let lockedSum = 0;
    let unlockedKeys = [];
    portfolio.forEach(s => {
      if (s === sym) lockedSum += w[s];
      else if (lockedWeights[s]) lockedSum += w[s];
      else unlockedKeys.push(s);
    });
    
    const remaining = 1.0 - lockedSum;
    
    if (unlockedKeys.length > 0) {
      if (remaining < 0) {
        unlockedKeys.forEach(k => w[k] = 0);
      } else {
        const unSum = unlockedKeys.reduce((a, k) => a + w[k], 0);
        if (unSum === 0) {
          unlockedKeys.forEach(k => w[k] = remaining / unlockedKeys.length);
        } else {
          unlockedKeys.forEach(k => w[k] = (w[k] / unSum) * remaining);
        }
      }
    }
    
    // Normalize fully
    const t = Object.values(w).reduce((a, b) => a + b, 0);
    if (t > 0) Object.keys(w).forEach(k => w[k] /= t);
    
    setWeights(w);
    setBacktest(null);
  };

  const toggleLock = (sym) => {
    setLockedWeights({ ...lockedWeights, [sym]: !lockedWeights[sym] });
  };

  const applyWeights = (newWeightsObj) => {
    setWeights(newWeightsObj);
    setBacktest(null);
  };

  const exportPortfolio = () => {
    const data = {
      portfolio_name: "My Portfolio",
      created_at: new Date().toISOString(),
      symbols: portfolio,
      weights,
      scores,
      warnings: scores?.warnings || []
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runFrontier = async () => {
    if (portfolio.length < 2) return;
    setFrontierLoading(true);
    setFrontierError(null);
    try {
      const res = await fetch(`${API_BASE}/api/ml/builder/frontier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: portfolio, n_portfolios: 300 })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFrontier(data);
      setFrontierStale(false);
    } catch (e) {
      setFrontierError(e.message || "Analysis failed \u2014 try with fewer symbols");
    } finally {
      setFrontierLoading(false);
    }
  };

  const runBacktest = async () => {
    if (portfolio.length === 0) return;
    setBacktestLoading(true);
    setBacktestError(null);
    
    let targetWeights = weights;
    if (backtestWeights === 'max_sharpe' && frontier?.max_sharpe_portfolio?.weights) {
      targetWeights = frontier.max_sharpe_portfolio.weights;
    } else if (backtestWeights === 'equal') {
      const w = {};
      portfolio.forEach(s => w[s] = 1.0 / portfolio.length);
      targetWeights = w;
    }
    
    try {
      const res = await fetch(`${API_BASE}/api/ml/builder/backtest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols: portfolio, weights: targetWeights, benchmark: 'SPY' })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setBacktest(data);
    } catch (e) {
      setBacktestError(e.message || "Backtest unavailable \u2014 ensure SPY is loadable");
    } finally {
      setBacktestLoading(false);
    }
  };

  // --- RENDERING HELPERS ---

  const sectors = useMemo(() => {
    const map = {};
    universe.forEach(s => {
      if (!map[s.sector]) map[s.sector] = [];
      map[s.sector].push(s);
    });
    return map;
  }, [universe]);

  const renderLines = () => {
    if (!scores || !scores.pairwise_correlations) return null;
    return scores.pairwise_correlations.map((pairData) => {
      const [sym1, sym2] = pairData.pair;
      const pos1 = nodePositions[sym1];
      const pos2 = nodePositions[sym2];
      const corr = pairData.correlation;
      
      if (!pos1 || !pos2 || corr < 0.4) return null;
      
      const isHigh = corr > 0.7;
      const strokeColor = isHigh ? 'rgb(239, 68, 68)' : 'rgb(245, 158, 11)';
      const strokeWidth = isHigh ? 2 : 1.5;
      
      return (
        <motion.line
          key={`${sym1}-${sym2}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: corr }}
          transition={{ duration: 0.5 }}
          x1={pos1.x} y1={pos1.y} x2={pos2.x} y2={pos2.y}
          stroke={strokeColor} strokeWidth={strokeWidth}
        />
      );
    });
  };

  const BreakdownBar = ({ label, score }) => (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: 'var(--t2)' }}>{label}</span>
        <span style={{ fontSize: 13, color: 'var(--t1)', fontWeight: 600 }}>{Math.round(score)} / 100</span>
      </div>
      <div style={{ height: 6, background: 'var(--border2)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ 
          height: '100%', 
          background: score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--accent)' : 'var(--red)',
          width: `${Math.max(0, Math.min(100, score))}%`,
          transition: 'width 0.4s ease, background 0.4s ease'
        }} />
      </div>
    </div>
  );

  const getInterpretation = () => {
    if (!backtest) return "";
    const m = backtest.metrics;
    const a = (m.alpha * 100).toFixed(1);
    const s = m.sharpe.toFixed(2);
    let alphaStr = "performed in line with";
    if (m.alpha > 0.03) alphaStr = "significantly outperformed";
    else if (m.alpha < -0.03) alphaStr = "underperformed";
    
    let sharpeStr = "moderate";
    if (m.sharpe > 1.0) sharpeStr = "strong";
    else if (m.sharpe < 0.5) sharpeStr = "poor";
    
    return `Your portfolio returned ${(m.total_return * 100).toFixed(1)}% vs SPY's ${(m.benchmark_return * 100).toFixed(1)}%. The max drawdown was ${(m.max_drawdown * 100).toFixed(1)}%. A Sharpe ratio of ${s} indicates ${sharpeStr} risk-adjusted performance, and the portfolio ${alphaStr} the market.`;
  };

  // Build scatter chart data
  const scatterData = useMemo(() => {
    if (!frontier) return [];
    return frontier.frontier_points.map(p => ({
      ...p,
      volatility: p.volatility * 100,
      return: p.return * 100
    }));
  }, [frontier]);

  // Handle auto-run of frontier when switching to tab 2
  useEffect(() => {
    if (activeTab === 'frontier' && frontierStale && portfolio.length >= 2 && !frontierLoading) {
      runFrontier();
    }
  }, [activeTab, frontierStale, portfolio]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)', color: 'var(--t1)' }}>
      <Navbar />
      <TickerBar />

      {/* TABS */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', background: 'var(--surf)', padding: '0 24px' }}>
        <button 
          onClick={() => setActiveTab('canvas')}
          style={{ padding: '16px 24px', background: 'none', border: 'none', borderBottom: activeTab === 'canvas' ? '2px solid var(--accent)' : '2px solid transparent', color: activeTab === 'canvas' ? 'var(--t1)' : 'var(--t3)', fontWeight: 600, cursor: 'pointer' }}
        >
          Portfolio Canvas
        </button>
        <button 
          onClick={() => setActiveTab('frontier')}
          style={{ padding: '16px 24px', background: 'none', border: 'none', borderBottom: activeTab === 'frontier' ? '2px solid var(--accent)' : '2px solid transparent', color: activeTab === 'frontier' ? 'var(--t1)' : 'var(--t3)', fontWeight: 600, cursor: 'pointer' }}
        >
          Efficient Frontier
        </button>
        <button 
          onClick={() => setActiveTab('backtest')}
          style={{ padding: '16px 24px', background: 'none', border: 'none', borderBottom: activeTab === 'backtest' ? '2px solid var(--accent)' : '2px solid transparent', color: activeTab === 'backtest' ? 'var(--t1)' : 'var(--t3)', fontWeight: 600, cursor: 'pointer' }}
        >
          Backtest
        </button>
      </div>

      <main style={{ flex: 1, overflow: 'hidden', display: 'flex', position: 'relative' }}>
        
        {/* --- TAB 1: CANVAS --- */}
        <div style={{ display: activeTab === 'canvas' ? 'flex' : 'none', width: '100%', height: '100%' }}>
          {/* Left: Canvas */}
          <div style={{ width: '60%', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column' }}>
            <div style={{ height: 140, background: 'var(--surf)', borderBottom: '1px solid var(--border)', padding: '16px 24px', overflowY: 'auto' }}>
              <h3 style={{ fontSize: 11, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 12px 0' }}>Available Universe</h3>
              {universe.length === 0 ? <SkeletonBlock height="60px" /> : (
                <div style={{ display: 'flex', gap: 24, overflowX: 'auto', paddingBottom: 8 }}>
                  {Object.keys(sectors).map(sec => (
                    <div key={sec} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: 10, color: 'var(--t3)', fontWeight: 600 }}>{sec}</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {sectors[sec].map(stock => {
                          const added = portfolio.includes(stock.symbol);
                          return (
                            <div 
                              key={stock.symbol} onClick={() => addStock(stock.symbol)}
                              style={{ 
                                background: added ? 'var(--bg)' : 'var(--card)', border: `1px solid ${added ? 'transparent' : 'var(--border)'}`,
                                opacity: added ? 0.4 : 1, borderRadius: 6, padding: '6px 12px', cursor: added ? 'default' : 'pointer',
                                display: 'flex', flexDirection: 'column', minWidth: 60, transition: 'background 0.2s'
                              }}
                            >
                              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{stock.symbol}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div ref={canvasRef} style={{ flex: 1, position: 'relative', padding: 40, overflowY: 'auto', background: 'var(--bg)' }}>
              <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}>
                {renderLines()}
              </svg>
              {portfolio.length === 0 ? (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--t3)' }}>
                  Click stocks above to build your portfolio.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 40, position: 'relative', zIndex: 2 }}>
                  <AnimatePresence>
                    {portfolio.map(sym => (
                      <motion.div
                        key={sym} id={`node-${sym}`}
                        initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }}
                        style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}
                      >
                        <div style={{ 
                          width: 80, height: 80, borderRadius: '50%', background: 'var(--surf)', 
                          border: '2px solid var(--border)', display: 'flex', alignItems: 'center', 
                          justifyContent: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
                        }}>
                          <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)' }}>{sym}</span>
                        </div>
                        
                        {/* Weight Slider */}
                        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 4, padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <input 
                            type="number" 
                            value={Math.round((weights[sym] || 0) * 100)} 
                            onChange={(e) => adjustWeight(sym, parseInt(e.target.value) || 0)}
                            style={{ width: 40, background: 'none', border: 'none', color: 'var(--t1)', fontSize: 12, textAlign: 'right' }}
                          />
                          <span style={{ fontSize: 12, color: 'var(--t3)' }}>%</span>
                          <button onClick={() => toggleLock(sym)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, opacity: lockedWeights[sym] ? 1 : 0.4 }}>
                            🔒
                          </button>
                        </div>
                        
                        <button 
                          onClick={() => removeStock(sym)}
                          style={{
                            position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: '50%',
                            background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--t2)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 12
                          }}
                        >×</button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Right: Scorecard */}
          <div style={{ width: '40%', background: 'var(--surf)', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
            <div style={{ padding: 24, borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ fontSize: 18, margin: '0 0 4px', color: 'var(--t1)' }}>Portfolio ML Scorecard</h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--t3)' }}>Real-time diversification & risk analysis</p>
              </div>
              <button onClick={exportPortfolio} style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 4, color: 'var(--t1)', cursor: 'pointer' }}>
                Export
              </button>
            </div>
            
            <div style={{ padding: 24, opacity: loading ? 0.5 : 1, transition: 'opacity 0.3s' }}>
              {portfolio.length < 2 ? (
                <div style={{ textAlign: 'center', color: 'var(--t3)', padding: '40px 0' }}>Add at least 2 stocks to see scores.</div>
              ) : scores ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <div style={{ position: 'relative', width: 140, height: 140 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[{value: scores.overall_score}, {value: 100 - scores.overall_score}]}
                            innerRadius={55} outerRadius={70} startAngle={90} endAngle={-270}
                            dataKey="value" stroke="none" isAnimationActive={false}
                          >
                            <Cell fill={scores.overall_score >= 70 ? 'var(--green)' : scores.overall_score >= 40 ? 'var(--accent)' : 'var(--red)'} />
                            <Cell fill="var(--border2)" />
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                        <div style={{ fontSize: 40, fontWeight: 800, color: 'var(--t1)', lineHeight: 1 }}>{Math.round(scores.overall_score)}</div>
                        <div style={{ fontSize: 10, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 }}>Score</div>
                      </div>
                    </div>
                  </div>
                  
                  <div style={{ marginTop: 40, background: 'var(--card)', padding: 20, borderRadius: 12, border: '1px solid var(--border)' }}>
                    <BreakdownBar label="Diversification" score={scores.score_breakdown.diversification.score} />
                    <BreakdownBar label="Volatility Risk" score={scores.score_breakdown.volatility.score} />
                    <BreakdownBar label="Regime Safety" score={scores.score_breakdown.regime_safety.score} />
                  </div>
                  
                  <button 
                    onClick={async () => {
                      if (!frontier) await runFrontier();
                      else applyWeights(frontier.max_sharpe_portfolio.weights);
                    }}
                    style={{ width: '100%', marginTop: 24, background: 'rgba(245, 158, 11, 0.1)', border: '1px solid var(--accent)', color: 'var(--accent)', padding: '12px', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}
                  >
                    Optimize weights (Max Sharpe)
                  </button>
                  
                  {scores.warnings && scores.warnings.length > 0 && (
                    <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {scores.warnings.map((w, i) => (
                        <div key={i} style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', color: 'var(--red)', padding: '10px 14px', borderRadius: 6, fontSize: 13 }}>⚠️ {w}</div>
                      ))}
                    </div>
                  )}
                  
                  {suggestions.length > 0 && (
                    <div style={{ marginTop: 24 }}>
                      <h4 style={{ fontSize: 12, color: 'var(--t3)', textTransform: 'uppercase', letterSpacing: 1, margin: '0 0 12px 0' }}>AI Swap Suggestions</h4>
                      {suggestions.map((sugg, i) => (
                        <div key={i} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, marginBottom: 12 }}>
                          <div style={{ fontSize: 13, color: 'var(--t1)', marginBottom: 8 }}>
                            <span style={{ fontWeight: 700, color: 'var(--accent)' }}>{sugg.symbolToReplace}</span> is hurting diversification. Consider replacing with:
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            {sugg.options.map(opt => (
                              <button
                                key={opt.symbol} onClick={() => replaceStock(sugg.symbolToReplace, opt.symbol)}
                                style={{ background: 'var(--bg)', border: '1px solid var(--border2)', color: 'var(--t2)', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 12 }}
                              >
                                {opt.symbol} <span style={{ color: 'var(--green)' }}>+{opt.improvement}%</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* --- TAB 2: FRONTIER --- */}
        <div style={{ display: activeTab === 'frontier' ? 'flex' : 'none', width: '100%', height: '100%', flexDirection: 'column', overflowY: 'auto' }}>
          <div style={{ padding: '24px 40px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: 24, margin: '0 0 8px' }}>Efficient Frontier</h2>
              <p style={{ margin: 0, color: 'var(--t3)' }}>Monte Carlo simulation — 300 random weight combinations</p>
              {portfolio.length > 0 && <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--accent)' }}>Analyzing: {portfolio.join(' · ')}</p>}
            </div>
            <button 
              onClick={runFrontier} disabled={frontierLoading}
              style={{ background: 'var(--accent)', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, opacity: frontierLoading ? 0.7 : 1 }}
            >
              {frontierLoading ? 'Computing...' : 'Run Analysis'}
            </button>
          </div>
          
          <div style={{ padding: 40, flex: 1 }}>
            {frontierLoading ? (
              <div style={{ height: 420, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)', animation: 'pulse 1.5s infinite', fontSize: 18 }}>
                Running 300 simulations...
              </div>
            ) : frontierError ? (
              <div style={{ color: 'var(--red)' }}>{frontierError}</div>
            ) : !frontier ? (
              <div style={{ color: 'var(--t3)', textAlign: 'center', marginTop: 100 }}>Add at least 2 stocks in the Portfolio Canvas tab to run frontier analysis.</div>
            ) : (
              <>
                <div style={{ position: 'relative', height: 420, marginBottom: 40 }}>
                  <div style={{ position: 'absolute', top: 0, right: 0, background: 'var(--card)', padding: 12, borderRadius: 8, border: '1px solid var(--border)', zIndex: 10, fontSize: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}><span style={{ color: '#EF4444' }}>●</span> Low Sharpe (&lt;0.5)</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}><span style={{ color: '#F59E0B' }}>●</span> Med Sharpe (0.5-1.0)</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><span style={{ color: '#10B981' }}>●</span> High Sharpe (&gt;1.0)</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}><span style={{ color: '#3B82F6', fontSize: 16 }}>♦</span> Min Risk</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ color: '#F59E0B', fontSize: 16 }}>★</span> Best Sharpe</div>
                  </div>
                  
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border2)" />
                      <XAxis type="number" dataKey="volatility" name="Risk (Annual Vol)" unit="%" tick={{fill: 'var(--t3)'}} domain={['auto', 'auto']} />
                      <YAxis type="number" dataKey="return" name="Expected Return" unit="%" tick={{fill: 'var(--t3)'}} domain={['auto', 'auto']} />
                      <Tooltip 
                        cursor={{ strokeDasharray: '3 3' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div style={{ background: 'var(--surf)', padding: 12, border: '1px solid var(--border)', borderRadius: 6 }}>
                                <p style={{ margin: '0 0 4px', fontWeight: 600 }}>{d.name || 'Random Portfolio'}</p>
                                <p style={{ margin: 0, fontSize: 12, color: 'var(--t2)' }}>Return: {d.return.toFixed(2)}% | Vol: {d.volatility.toFixed(2)}% | Sharpe: {d.sharpe.toFixed(2)}</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Scatter data={scatterData} fill="#8884d8">
                        {scatterData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.sharpe < 0.5 ? '#EF4444' : entry.sharpe > 1.0 ? '#10B981' : '#F59E0B'} opacity={0.5} />
                        ))}
                      </Scatter>
                      
                      {/* Special Portfolios */}
                      <Scatter 
                        name="Min Risk" 
                        data={[{ ...frontier.min_vol_portfolio, return: frontier.min_vol_portfolio.return*100, volatility: frontier.min_vol_portfolio.volatility*100, name: 'Min Risk' }]} 
                        fill="#3B82F6" shape="diamond" 
                      />
                      <Scatter 
                        name="Best Sharpe" 
                        data={[{ ...frontier.max_sharpe_portfolio, return: frontier.max_sharpe_portfolio.return*100, volatility: frontier.max_sharpe_portfolio.volatility*100, name: 'Best Sharpe' }]} 
                        fill="#F59E0B" shape="star" 
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
                
                <h3 style={{ margin: '0 0 20px' }}>Optimal Portfolio Breakdown</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
                  
                  {/* Min Risk Card */}
                  <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderTop: '4px solid #3B82F6', borderRadius: 8, padding: 20 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Minimum Risk</h4>
                    <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--t2)' }}>
                      {(frontier.min_vol_portfolio.volatility*100).toFixed(1)}% volatility · {(frontier.min_vol_portfolio.return*100).toFixed(1)}% return · Sharpe {frontier.min_vol_portfolio.sharpe.toFixed(2)}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                      {Object.entries(frontier.min_vol_portfolio.weights).map(([s, w]) => (
                        <span key={s} style={{ background: 'var(--bg)', padding: '4px 8px', borderRadius: 4, fontSize: 12 }}>{s} {(w*100).toFixed(1)}%</span>
                      ))}
                    </div>
                    <button onClick={() => applyWeights(frontier.min_vol_portfolio.weights)} style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', padding: '8px', borderRadius: 4, cursor: 'pointer', color: 'var(--t1)' }}>Apply these weights</button>
                  </div>
                  
                  {/* Max Sharpe Card */}
                  <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderTop: '4px solid #F59E0B', borderRadius: 8, padding: 20 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Maximum Sharpe</h4>
                    <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--t2)' }}>
                      {(frontier.max_sharpe_portfolio.volatility*100).toFixed(1)}% volatility · {(frontier.max_sharpe_portfolio.return*100).toFixed(1)}% return · Sharpe {frontier.max_sharpe_portfolio.sharpe.toFixed(2)}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                      {Object.entries(frontier.max_sharpe_portfolio.weights).map(([s, w]) => (
                        <span key={s} style={{ background: 'var(--bg)', padding: '4px 8px', borderRadius: 4, fontSize: 12 }}>{s} {(w*100).toFixed(1)}%</span>
                      ))}
                    </div>
                    <button onClick={() => applyWeights(frontier.max_sharpe_portfolio.weights)} style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', padding: '8px', borderRadius: 4, cursor: 'pointer', color: 'var(--t1)' }}>Apply these weights</button>
                  </div>
                  
                  {/* Equal Weight Card */}
                  <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderTop: '4px solid var(--t3)', borderRadius: 8, padding: 20 }}>
                    <h4 style={{ margin: '0 0 8px' }}>Equal Weight (Baseline)</h4>
                    <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--t2)' }}>
                      {(frontier.equal_weight_portfolio.volatility*100).toFixed(1)}% volatility · {(frontier.equal_weight_portfolio.return*100).toFixed(1)}% return · Sharpe {frontier.equal_weight_portfolio.sharpe.toFixed(2)}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                      {Object.entries(frontier.equal_weight_portfolio.weights).map(([s, w]) => (
                        <span key={s} style={{ background: 'var(--bg)', padding: '4px 8px', borderRadius: 4, fontSize: 12 }}>{s} {(w*100).toFixed(1)}%</span>
                      ))}
                    </div>
                    <button onClick={() => applyWeights(frontier.equal_weight_portfolio.weights)} style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', padding: '8px', borderRadius: 4, cursor: 'pointer', color: 'var(--t1)' }}>Apply these weights</button>
                  </div>
                  
                </div>
              </>
            )}
          </div>
        </div>

        {/* --- TAB 3: BACKTEST --- */}
        <div style={{ display: activeTab === 'backtest' ? 'flex' : 'none', width: '100%', height: '100%', flexDirection: 'column', overflowY: 'auto' }}>
          <div style={{ padding: '24px 40px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: 24, margin: '0 0 8px' }}>Portfolio Backtest vs SPY</h2>
            <p style={{ margin: 0, color: 'var(--t3)' }}>How your portfolio would have performed over the past year</p>
            
            <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 24 }}>
              <div style={{ display: 'flex', gap: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
                  <input type="radio" checked={backtestWeights === 'current'} onChange={() => setBacktestWeights('current')} /> Current weights
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer', opacity: frontier ? 1 : 0.5 }}>
                  <input type="radio" checked={backtestWeights === 'max_sharpe'} onChange={() => { if(frontier) setBacktestWeights('max_sharpe'); }} disabled={!frontier} /> Max Sharpe (Tab 2)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
                  <input type="radio" checked={backtestWeights === 'equal'} onChange={() => setBacktestWeights('equal')} /> Equal weight
                </label>
              </div>
              <button 
                onClick={runBacktest} disabled={backtestLoading}
                style={{ background: 'var(--accent)', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600, opacity: backtestLoading ? 0.7 : 1 }}
              >
                {backtestLoading ? 'Running...' : 'Run Backtest'}
              </button>
            </div>
          </div>
          
          <div style={{ padding: 40, flex: 1 }}>
            {backtestError ? (
              <div style={{ color: 'var(--red)' }}>{backtestError}</div>
            ) : !backtest ? (
              <div style={{ color: 'var(--t3)', textAlign: 'center', marginTop: 100 }}>Add stocks in the Portfolio Canvas, then click Run Backtest.</div>
            ) : (
              <>
                {/* Metrics Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 16, marginBottom: 40 }}>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>Total Return</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: backtest.metrics.total_return >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {(backtest.metrics.total_return * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>SPY Return</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>
                      {(backtest.metrics.benchmark_return * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>Alpha</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: backtest.metrics.alpha >= 0 ? 'var(--green)' : 'var(--red)' }}>
                      {(backtest.metrics.alpha * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>Max Drawdown</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--red)' }}>
                      {(backtest.metrics.max_drawdown * 100).toFixed(2)}%
                    </div>
                  </div>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>Sharpe</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>
                      {backtest.metrics.sharpe.toFixed(2)}
                    </div>
                  </div>
                  <div style={{ background: 'var(--surf)', padding: 16, borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 4 }}>Beta</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)' }}>
                      {backtest.metrics.beta.toFixed(2)}
                    </div>
                  </div>
                </div>
                
                {/* Main Chart */}
                <div style={{ height: 350, marginBottom: 24 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={backtest.cumulative_curve} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border2)" vertical={false} />
                      <XAxis dataKey="date" tick={{fill: 'var(--t3)', fontSize: 12}} tickFormatter={val => val.substring(0, 7)} minTickGap={30} />
                      <YAxis domain={['auto', 'auto']} tick={{fill: 'var(--t3)', fontSize: 12}} width={40} />
                      <Tooltip 
                        contentStyle={{ background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 8 }}
                        itemStyle={{ fontSize: 13, fontWeight: 600 }}
                        formatter={(val, name) => [val.toFixed(1), name === 'portfolio' ? 'You' : 'SPY']}
                        labelStyle={{ color: 'var(--t3)', marginBottom: 4 }}
                      />
                      <Legend />
                      <ReferenceLine y={100} stroke="var(--border)" strokeDasharray="3 3" />
                      <Line type="monotone" dataKey="portfolio" name="Portfolio" stroke={backtest.metrics.total_return >= backtest.metrics.benchmark_return ? 'var(--green)' : 'var(--red)'} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="benchmark" name="SPY Benchmark" stroke="var(--t3)" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                
                {/* Drawdown Chart */}
                <div style={{ height: 150, marginBottom: 32 }}>
                  <h4 style={{ fontSize: 12, color: 'var(--t3)', margin: '0 0 8px 40px' }}>Drawdown from peak</h4>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={backtest.cumulative_curve} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border2)" vertical={false} />
                      <XAxis dataKey="date" hide />
                      <YAxis domain={['auto', 0]} tick={{fill: 'var(--t3)', fontSize: 12}} width={40} />
                      <Tooltip 
                        contentStyle={{ background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 8 }}
                        formatter={(val) => [val.toFixed(2) + '%', 'Drawdown']}
                        labelStyle={{ color: 'var(--t3)' }}
                      />
                      <Area type="step" dataKey="drawdown" stroke="var(--red)" fill="var(--red)" fillOpacity={0.4} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                
                {/* Interpretation */}
                <div style={{ background: 'var(--card)', padding: 24, borderRadius: 8, border: '1px solid var(--border)' }}>
                  <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>AI Analysis</h4>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--t2)', lineHeight: 1.6 }}>
                    {getInterpretation()}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}

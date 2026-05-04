import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';
import { SkeletonBlock } from '../components/Skeleton';
import { useTradingContext } from '../context/TradingContext';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';
const FEATURE_COLORS = ['#3b82f6', '#a855f7', '#f59e0b', '#06b6d4']; // Colors for top features

function buildInitialFeatures(symbol, stocks) {
  const stock = stocks.find(item => item.symbol === symbol);
  if (!stock) return { symbol };
  
  return {
    symbol,
    RSI_14: 50,
    MACD: 0,
    MACD_signal: 0,
    BB_width: 0.05,
    ATR_14: Number(stock.price || 100) * 0.015,
    SMA_20: Number(stock.price || 100),
    EMA_20: Number(stock.price || 100),
    volume_ratio: 1.0,
    return_1d: stock.changePct ? Number(stock.changePct) / 100 : 0,
    return_5d: stock.changePct ? Number(stock.changePct) / 100 * 2.2 : 0,
    volatility_20d: 0.015,
  };
}

export default function ModelExplainer() {
  const { state } = useTradingContext();
  const [symbol, setSymbol] = useState(state.selectedSymbol || 'AAPL');
  
  const [loading, setLoading] = useState(true);
  const [liveData, setLiveData] = useState(null);
  const [history, setHistory] = useState([]);
  
  const [ranges, setRanges] = useState({});
  const [overrides, setOverrides] = useState({});
  const [whatifData, setWhatifData] = useState(null);
  
  const socketRef = useRef(null);
  const debounceTimer = useRef(null);
  
  const symbols = useMemo(() => (
    state.stocks.map(stock => ({ symbol: stock.symbol, name: stock.name }))
  ), [state.stocks]);
  
  // Fetch ranges on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/ml/explain/ranges`)
      .then(res => res.json())
      .then(data => setRanges(data))
      .catch(err => console.error("Failed to load ranges", err));
  }, []);
  
  const fetchAttribution = async (features) => {
    try {
      const res = await fetch(`${API_BASE}/api/ml/explain/attribution`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(features)
      });
      if (!res.ok) throw new Error("Failed to fetch attribution");
      const data = await res.json();
      
      setLiveData(data);
      setHistory(prev => {
        const entry = { time: new Date().toLocaleTimeString() };
        data.classifier_explanation.attributions.forEach(a => {
          entry[a.feature] = a.attribution;
        });
        const next = [...prev, entry];
        return next.length > 20 ? next.slice(next.length - 20) : next;
      });
      setLoading(false);
    } catch (err) {
      console.error(err);
    }
  };
  
  const fetchWhatIf = async (currentOverrides) => {
    try {
      const res = await fetch(`${API_BASE}/api/ml/explain/whatif`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbol, overrides: currentOverrides })
      });
      if (!res.ok) throw new Error("Failed to fetch whatif");
      const data = await res.json();
      setWhatifData(data);
    } catch (err) {
      console.error(err);
    }
  };
  
  // Initial fetch
  useEffect(() => {
    setLoading(true);
    setHistory([]);
    setOverrides({});
    setWhatifData(null);
    const features = buildInitialFeatures(symbol, state.stocks);
    fetchAttribution(features);
  }, [symbol]);
  
  // Socket listener
  useEffect(() => {
    const socket = io(API_BASE, {
      transports: ['websocket', 'polling']
    });
    socketRef.current = socket;
    
    socket.on('connect', () => {
      socket.emit('subscribe', { symbols: [symbol] });
    });
    
    socket.on('ml_arena_update', (update) => {
      if (update?.symbol === symbol) {
        const features = buildInitialFeatures(symbol, state.stocks);
        fetchAttribution(features);
      }
    });
    
    return () => {
      socket.emit('unsubscribe', { symbols: [symbol] });
      socket.disconnect();
    };
  }, [symbol, state.stocks]);
  
  // Handle slider changes with debounce
  const handleSliderChange = (feature, value) => {
    const nextOverrides = { ...overrides, [feature]: parseFloat(value) };
    setOverrides(nextOverrides);
    
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchWhatIf(nextOverrides);
    }, 300);
  };
  
  const resetWhatIf = () => {
    setOverrides({});
    setWhatifData(null);
  };
  
  const renderWaterfall = (explanation, isSmall = false) => {
    if (!explanation) return null;
    
    const attributions = explanation.attributions || [];
    const maxAttr = Math.max(...attributions.map(a => Math.abs(a.attribution)), 0.001);
    const scaleFactor = (isSmall ? 100 : 200) / maxAttr;
    
    return (
      <div style={{ position: 'relative', width: '100%', maxWidth: isSmall ? 400 : 600, margin: '0 auto', fontFamily: 'monospace' }}>
        {/* Center line */}
        <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--border2)' }} />
        
        {attributions.map(attr => {
          const w = Math.abs(attr.attribution) * scaleFactor;
          const isPos = attr.direction === 'positive';
          const opacity = 0.4 + (Math.abs(attr.attribution) / maxAttr) * 0.6;
          
          return (
            <div key={attr.feature} style={{ display: 'flex', alignItems: 'center', height: isSmall ? 28 : 36, marginBottom: 4, position: 'relative' }}>
              <div style={{ width: '50%', textAlign: 'right', paddingRight: isSmall ? 10 : 16, color: 'var(--t2)', fontSize: isSmall ? 11 : 13, zIndex: 2 }}>
                {!isPos && <span style={{ marginRight: 8, fontSize: isSmall ? 10 : 12, color: 'var(--t3)' }}>{attr.value}</span>}
                {attr.feature}
              </div>
              <div style={{ width: '50%', position: 'relative', paddingLeft: isSmall ? 10 : 16, textAlign: 'left', color: 'var(--t2)', fontSize: isSmall ? 11 : 13, zIndex: 2 }}>
                {isPos && attr.feature}
                {isPos && <span style={{ marginLeft: 8, fontSize: isSmall ? 10 : 12, color: 'var(--t3)' }}>{attr.value}</span>}
              </div>
              
              {/* The visual bar */}
              <div style={{ 
                position: 'absolute', 
                height: isSmall ? 16 : 22, 
                background: isPos ? `rgba(34, 197, 94, ${opacity})` : `rgba(239, 68, 68, ${opacity})`,
                transition: 'width 0.6s ease',
                width: w,
                [isPos ? 'left' : 'right']: '50%',
                borderRadius: isPos ? '0 4px 4px 0' : '4px 0 0 4px',
                zIndex: 1
              }} />
              
              {/* Tooltip value */}
              <div style={{
                position: 'absolute',
                [isPos ? 'left' : 'right']: `calc(50% + ${w + 6}px)`,
                fontSize: isSmall ? 9 : 11,
                color: isPos ? 'var(--green)' : 'var(--red)',
                fontWeight: 700,
                zIndex: 2
              }}>
                {attr.attribution > 0 ? '+' : ''}{attr.attribution.toFixed(3)}
              </div>
            </div>
          );
        })}
      </div>
    );
  };
  
  const expl = liveData?.classifier_explanation;
  const whatifExpl = whatifData?.classifier_explanation || expl;
  
  // Get top 4 features for line chart
  const topFeatures = expl?.attributions.slice(0, 4).map(a => a.feature) || [];

  const keyFeatures = ["RSI_14", "MACD", "BB_width", "ATR_14", "volume_ratio", "volatility_20d"];
  const featureDescriptions = {
    RSI_14: "Momentum (14-day)",
    MACD: "Trend strength",
    BB_width: "Volatility band width",
    ATR_14: "Average true range",
    volume_ratio: "Volume vs 20-day avg",
    volatility_20d: "Historical volatility"
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)' }}
    >
      <Navbar />
      <TickerBar />

      <main style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
          
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h1 style={{ color: 'var(--t1)', fontSize: 24, margin: 0 }}>Model Explainability Studio</h1>
              <p style={{ color: 'var(--t3)', fontSize: 13, margin: '6px 0 0' }}>Why did the model predict {expl?.prediction || '...'} for {symbol}?</p>
            </div>
            <select value={symbol} onChange={e => setSymbol(e.target.value)} style={styles.select}>
              {symbols.map(stock => (
                <option key={stock.symbol} value={stock.symbol}>{stock.symbol} - {stock.name}</option>
              ))}
            </select>
          </header>

          {/* SECTION 1: Live Attribution Waterfall Chart */}
          <section style={styles.card}>
            <h2 style={{ fontSize: 14, color: 'var(--t2)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 20 }}>Live Attribution Waterfall</h2>
            
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
                <SkeletonBlock width="400px" height="30px" />
                <SkeletonBlock width="400px" height="30px" />
                <SkeletonBlock width="400px" height="30px" />
                <SkeletonBlock width="400px" height="30px" />
                <SkeletonBlock width="400px" height="30px" />
              </div>
            ) : expl && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ 
                  display: 'inline-block',
                  background: expl.prediction === 'BUY' ? 'rgba(34, 197, 94, 0.15)' : expl.prediction === 'SELL' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(150,150,150,0.15)',
                  color: expl.prediction === 'BUY' ? 'var(--green)' : expl.prediction === 'SELL' ? 'var(--red)' : 'var(--t2)',
                  border: `1px solid ${expl.prediction === 'BUY' ? 'var(--green)' : expl.prediction === 'SELL' ? 'var(--red)' : 'var(--border)'}`,
                  fontSize: 28, fontWeight: 900, padding: '10px 40px', borderRadius: 8, marginBottom: 32,
                  letterSpacing: 2
                }}>
                  {expl.prediction}
                </div>
                
                {renderWaterfall(expl)}
                
                <div style={{ marginTop: 32, fontSize: 13, color: 'var(--t3)' }}>
                  Base probability: <span style={{ color: 'var(--t1)' }}>{Math.round(expl.base_score * 100)}%</span> 
                  &nbsp;→&nbsp; Final: <span style={{ color: 'var(--t1)' }}>{Math.round(expl.final_score * 100)}%</span> 
                  &nbsp;<span style={{ color: expl.final_score >= expl.base_score ? 'var(--green)' : 'var(--red)' }}>
                    ({expl.final_score >= expl.base_score ? '+' : ''}{Math.round((expl.final_score - expl.base_score) * 100)}% from features)
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* SECTION 2: Feature Contribution Timeline */}
          <section style={styles.card}>
            <h2 style={{ fontSize: 14, color: 'var(--t2)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 20 }}>Feature Contribution Timeline</h2>
            
            {!loading && history.length > 0 ? (
              <div style={{ height: 200, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={history}>
                    <XAxis dataKey="time" stroke="var(--border2)" tick={{ fill: 'var(--t3)', fontSize: 10 }} />
                    <YAxis stroke="var(--border2)" tick={{ fill: 'var(--t3)', fontSize: 10 }} domain={[-0.5, 0.5]} />
                    <Tooltip contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6 }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    {topFeatures.map((f, i) => (
                      <Line key={f} type="monotone" dataKey={f} stroke={FEATURE_COLORS[i % FEATURE_COLORS.length]} strokeWidth={2} dot={false} isAnimationActive={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <SkeletonBlock height="200px" />
            )}
          </section>

          {/* SECTION 3: What-If Simulator */}
          <section style={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 14, color: 'var(--t2)', textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>What-If Simulator</h2>
                <p style={{ color: 'var(--t3)', fontSize: 12, margin: '4px 0 0' }}>Drag sliders to see how the prediction changes</p>
              </div>
              {Object.keys(overrides).length > 0 && (
                <button 
                  onClick={resetWhatIf}
                  style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--t1)', padding: '6px 12px', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}
                >
                  Reset to live values
                </button>
              )}
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 40 }}>
              
              {/* Sliders */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {keyFeatures.map(f => {
                  const range = ranges[f] || { min: 0, max: 100, median: 50 };
                  const liveVal = expl?.attributions.find(a => a.feature === f)?.value || range.median;
                  const currentVal = overrides[f] !== undefined ? overrides[f] : liveVal;
                  
                  return (
                    <div key={f} style={{ background: 'var(--bg)', padding: '12px 16px', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <div>
                          <div style={{ color: 'var(--t1)', fontSize: 13, fontWeight: 700 }}>{f}</div>
                          <div style={{ color: 'var(--t3)', fontSize: 10 }}>{featureDescriptions[f]}</div>
                        </div>
                        <div style={{ color: 'var(--accent)', fontSize: 14, fontWeight: 700, fontFamily: 'monospace' }}>
                          {currentVal.toFixed(2)}
                        </div>
                      </div>
                      <input 
                        type="range"
                        min={range.min}
                        max={range.max}
                        step={(range.max - range.min) / 100 || 0.1}
                        value={currentVal}
                        onChange={(e) => handleSliderChange(f, e.target.value)}
                        style={{ width: '100%', cursor: 'pointer' }}
                      />
                    </div>
                  );
                })}
              </div>
              
              {/* Simulator Output */}
              <div style={{ background: 'var(--bg)', padding: 24, borderRadius: 8, border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                {loading ? <SkeletonBlock height="200px" /> : (
                  <>
                    <div style={{ 
                      display: 'inline-block',
                      background: whatifExpl.prediction === 'BUY' ? 'rgba(34, 197, 94, 0.15)' : whatifExpl.prediction === 'SELL' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(150,150,150,0.15)',
                      color: whatifExpl.prediction === 'BUY' ? 'var(--green)' : whatifExpl.prediction === 'SELL' ? 'var(--red)' : 'var(--t2)',
                      border: `1px solid ${whatifExpl.prediction === 'BUY' ? 'var(--green)' : whatifExpl.prediction === 'SELL' ? 'var(--red)' : 'var(--border)'}`,
                      fontSize: 20, fontWeight: 900, padding: '8px 32px', borderRadius: 8, marginBottom: 24,
                      letterSpacing: 2, transition: 'all 0.3s'
                    }}>
                      {whatifExpl.prediction}
                    </div>
                    {renderWaterfall(whatifExpl, true)}
                  </>
                )}
              </div>
            </div>
          </section>

        </div>
      </main>
    </motion.div>
  );
}

const styles = {
  select: {
    minWidth: 200, background: 'var(--card)', border: '1px solid var(--border)',
    color: 'var(--t1)', borderRadius: 6, padding: '8px 12px', fontSize: 13, outline: 'none'
  },
  card: {
    background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 12, padding: 24
  }
};

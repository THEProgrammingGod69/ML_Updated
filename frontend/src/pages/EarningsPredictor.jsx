import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';
import { SkeletonBlock } from '../components/Skeleton';
import { useTradingContext } from '../context/TradingContext';

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';

// Format date helpers
function formatDateShort(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function formatDateLong(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

// Colors
const colors = {
  Beat: 'var(--green)',
  Miss: 'var(--red)',
  InLine: 'var(--accent)'
};
const bgTint = {
  Beat: 'rgba(90, 158, 106, 0.1)',
  Miss: 'rgba(185, 95, 85, 0.1)',
  InLine: 'rgba(201, 151, 58, 0.1)'
};

function ProgressBar({ label, pct, color, delay = 0 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
      <div style={{ width: 60, color: 'var(--t2)', fontSize: 13, textAlign: 'right', fontWeight: 600 }}>{label}</div>
      <div style={{ flex: 1, height: 10, background: 'var(--border)', borderRadius: 5, overflow: 'hidden' }}>
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut', delay }}
          style={{ height: '100%', background: color, borderRadius: 5 }}
        />
      </div>
      <div style={{ width: 40, color: 'var(--t1)', fontSize: 14, fontWeight: 700 }}>{Math.round(pct)}%</div>
    </div>
  );
}

function LiveCountdown({ targetDate }) {
  const [timeLeft, setTimeLeft] = useState('');
  
  useEffect(() => {
    if (!targetDate) return;
    const target = new Date(targetDate).getTime();
    
    const update = () => {
      const now = new Date().getTime();
      const diff = target - now;
      if (diff <= 0) {
        setTimeLeft('00:00:00');
        return;
      }
      const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setTimeLeft(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    };
    
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{timeLeft}</span>;
}

export default function EarningsPredictor() {
  const { state } = useTradingContext();
  const [symbol, setSymbol] = useState(state.selectedSymbol || 'AAPL');
  
  const [data, setData] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  
  const [loading, setLoading] = useState(true);
  const [training, setTraining] = useState(false);
  const [cmModel, setCmModel] = useState('nb'); // 'nb' or 'lr'
  const [featuresOpen, setFeaturesOpen] = useState(true);

  const symbols = useMemo(() => (
    state.stocks.map(stock => ({ symbol: stock.symbol, name: stock.name }))
  ), [state.stocks]);

  const fetchData = async (sym) => {
    setLoading(true);
    setTraining(false);
    try {
      const [predRes, histRes] = await Promise.all([
        fetch(`${API_BASE}/api/ml/earnings/${sym}`),
        fetch(`${API_BASE}/api/ml/earnings/history/${sym}`)
      ]);
      
      if (!predRes.ok) {
        // Assume model needs training
        setTraining(true);
        const trainRes = await fetch(`${API_BASE}/api/ml/earnings/train/${sym}`, { method: 'POST' });
        if (!trainRes.ok) throw new Error('Training failed');
        
        // Re-fetch
        const [predRes2, histRes2] = await Promise.all([
          fetch(`${API_BASE}/api/ml/earnings/${sym}`),
          fetch(`${API_BASE}/api/ml/earnings/history/${sym}`)
        ]);
        if (!predRes2.ok) throw new Error('Prediction failed after training');
        
        setData(await predRes2.json());
        setHistoryData(await histRes2.json());
      } else {
        setData(await predRes.json());
        setHistoryData(await histRes.json());
      }
    } catch (err) {
      toast.error('Failed to load earnings data: ' + err.message);
      setData(null);
      setHistoryData(null);
    } finally {
      setLoading(false);
      setTraining(false);
    }
  };

  useEffect(() => {
    fetchData(symbol);
  }, [symbol]);

  const renderSkeleton = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SkeletonBlock width="300px" height="40px" borderRadius="8px" />
        <SkeletonBlock width="200px" height="30px" borderRadius="8px" />
      </div>
      
      <div style={{ display: 'grid', gridTemplateColumns: '55% 45%', gap: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SkeletonBlock height="300px" borderRadius="12px" />
          <div style={{ display: 'flex', gap: 16 }}>
            <SkeletonBlock height="120px" borderRadius="12px" flex={1} />
            <SkeletonBlock height="120px" borderRadius="12px" flex={1} />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <SkeletonBlock height="200px" borderRadius="12px" />
          <SkeletonBlock height="240px" borderRadius="12px" />
        </div>
      </div>
      
      <SkeletonBlock height="200px" borderRadius="12px" />
      <SkeletonBlock height="300px" borderRadius="12px" />
    </div>
  );

  const renderHeader = () => {
    let countdownDisplay = null;
    if (data?.days_until_earnings > 30) {
      countdownDisplay = <span style={{ color: 'var(--t3)', fontSize: 16 }}>{data.days_until_earnings} days until earnings</span>;
    } else if (data?.days_until_earnings > 7) {
      countdownDisplay = (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{...styles.badge, background: 'var(--accent)', color: '#000', animation: 'pulse 2s infinite'}}>Earnings approaching</div>
          <span style={{ color: 'var(--t1)', fontSize: 16, fontWeight: 700 }}>{data.days_until_earnings} days</span>
        </div>
      );
    } else if (data?.days_until_earnings >= 0) {
      countdownDisplay = (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{...styles.badge, background: 'var(--red)', color: '#fff', animation: 'imminentPulse 1s infinite'}}>EARNINGS IMMINENT</div>
          <span style={{ color: 'var(--t2)', fontSize: 14 }}>{formatDateLong(data.next_earnings_date)}</span>
          <div style={{ color: 'var(--t1)', fontSize: 18, background: 'var(--surf)', padding: '4px 12px', borderRadius: 6, border: '1px solid var(--border)' }}>
            <LiveCountdown targetDate={data.next_earnings_date} />
          </div>
        </div>
      );
    } else {
      countdownDisplay = <span style={{ color: 'var(--t3)', fontSize: 16 }}>Earnings date unknown</span>;
    }

    return (
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <select value={symbol} onChange={e => setSymbol(e.target.value)} style={styles.select}>
              {symbols.map(s => <option key={s.symbol} value={s.symbol}>{s.symbol} - {s.name}</option>)}
            </select>
            <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: 'var(--t1)' }}>Earnings Shock Predictor</h1>
          </div>
          <div>{countdownDisplay}</div>
        </div>
        
        {data?.risk_flag && (
          <div style={{ marginTop: 16, background: 'rgba(201,151,58,0.15)', border: '1px solid var(--accent)', padding: '12px 16px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 18 }}>⚠️</span>
            <div style={{ color: 'var(--accent)', fontSize: 14 }}>
              <strong>Model operating outside normal range:</strong> {data.risk_flag_reason}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderMainSection = () => {
    if (!data) return null;
    const predColor = colors[data.prediction] || colors.InLine;
    const predBg = bgTint[data.prediction] || bgTint.InLine;

    return (
      <div style={{ display: 'grid', gridTemplateColumns: '55% 45%', gap: 24, marginBottom: 32 }}>
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ ...styles.card, background: predBg, border: `1px solid ${predColor}40`, padding: 32, display: 'flex', flexDirection: 'column', minHeight: 250 }}>
            <div style={{ color: 'var(--t2)', fontSize: 14, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 16 }}>Current Prediction</div>
            
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ fontSize: 64, fontWeight: 900, color: predColor, letterSpacing: 2, textTransform: 'uppercase', lineHeight: 1 }}>
                {data.prediction}
              </div>
              
              <div style={{ marginTop: 16, marginBottom: 32 }}>
                {data.model_agreement ? (
                  <div style={{ background: 'rgba(90,158,106,0.2)', color: 'var(--green)', padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 700, border: '1px solid var(--green)' }}>
                    Both models agree
                  </div>
                ) : (
                  <div style={{ background: 'rgba(201,151,58,0.2)', color: 'var(--accent)', padding: '6px 16px', borderRadius: 20, fontSize: 13, fontWeight: 700, border: '1px solid var(--accent)', display: 'flex', gap: 12 }}>
                    <span>Models disagree:</span>
                    <span>NB: <strong style={{color: colors[data.nb_prediction]}}>{data.nb_prediction.toUpperCase()}</strong></span> | 
                    <span>LR: <strong style={{color: colors[data.lr_prediction]}}>{data.lr_prediction.toUpperCase()}</strong></span>
                  </div>
                )}
              </div>
            </div>
            
            <div style={{ width: '100%', maxWidth: 400, margin: '0 auto' }}>
              <ProgressBar label="Beat" pct={data.probabilities?.Beat * 100 || 0} color={colors.Beat} delay={0} />
              <ProgressBar label="In-Line" pct={data.probabilities?.InLine * 100 || 0} color={colors.InLine} delay={0.15} />
              <ProgressBar label="Miss" pct={data.probabilities?.Miss * 100 || 0} color={colors.Miss} delay={0.3} />
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div style={styles.card}>
              <div style={{ fontSize: 13, color: 'var(--t2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Naive Bayes</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: colors[data.nb_prediction] }}>{data.nb_prediction}</span>
                <span style={{ background: 'var(--surf)', padding: '4px 8px', borderRadius: 4, fontSize: 12, color: 'var(--t1)' }}>Overall Acc: {(data.historical_accuracy?.nb * 100).toFixed(0)}%</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 11, color: 'var(--t3)', background: 'var(--bg)', padding: '8px', borderRadius: 4, border: '1px solid var(--border)' }}>
                <span>Beat: {Math.round(data.per_class_accuracy?.Beat * 100 || 0)}%</span>
                <span>InLine: {Math.round(data.per_class_accuracy?.InLine * 100 || 0)}%</span>
                <span>Miss: {Math.round(data.per_class_accuracy?.Miss * 100 || 0)}%</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--t3)', margin: '12px 0 0 0' }}>Bayesian probability model</p>
            </div>
            
            <div style={styles.card}>
              <div style={{ fontSize: 13, color: 'var(--t2)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>Logistic Regression</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: colors[data.lr_prediction] }}>{data.lr_prediction}</span>
                <span style={{ background: 'var(--surf)', padding: '4px 8px', borderRadius: 4, fontSize: 12, color: 'var(--t1)' }}>Overall Acc: {(data.historical_accuracy?.lr * 100).toFixed(0)}%</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, fontSize: 11, color: 'var(--t3)', background: 'var(--bg)', padding: '8px', borderRadius: 4, border: '1px solid var(--border)' }}>
                <span>Beat: {Math.round(data.per_class_accuracy?.Beat * 100 || 0)}%</span>
                <span>InLine: {Math.round(data.per_class_accuracy?.InLine * 100 || 0)}%</span>
                <span>Miss: {Math.round(data.per_class_accuracy?.Miss * 100 || 0)}%</span>
              </div>
              <p style={{ fontSize: 12, color: 'var(--t3)', margin: '12px 0 0 0' }}>Linear classification model</p>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          
          <div style={{ ...styles.card, flex: 1 }}>
            <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--t1)' }}>Similar Historical Setups</h3>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--t3)' }}>Current pre-earnings pattern vs past quarters</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.similar_patterns?.map((pat, idx) => {
                const matchPct = Math.round(pat.similarity * 100);
                const confirms = pat.outcome === data.prediction;
                
                return (
                  <div key={idx} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{matchPct}% match</span>
                      {confirms ? (
                        <span style={{ fontSize: 11, background: 'rgba(90,158,106,0.2)', color: 'var(--green)', padding: '2px 8px', borderRadius: 10 }}>Confirms prediction</span>
                      ) : (
                        <span style={{ fontSize: 11, background: 'rgba(201,151,58,0.2)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 10 }}>Contradicts prediction</span>
                      )}
                    </div>
                    
                    <div style={{ height: 4, background: 'var(--surf)', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
                      <div style={{ width: `${matchPct}%`, height: '100%', background: confirms ? 'var(--green)' : 'var(--accent)', borderRadius: 2 }} />
                    </div>
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <div style={{ fontSize: 12, color: 'var(--t2)' }}>Pre-move: <span style={{color: pat.pre_return.includes('-') ? 'var(--red)' : 'var(--green)', fontWeight: 600}}>{pat.pre_return}</span></div>
                      <div style={{ fontSize: 12, color: 'var(--t2)' }}>Post: <span style={{color: colors[pat.outcome], fontWeight: 700}}>{pat.outcome.toUpperCase()} {pat.post_return}</span></div>
                    </div>
                    
                    <div style={{ fontSize: 11, color: 'var(--t3)', textAlign: 'right' }}>
                      {pat.quarter} &middot; {formatDateShort(pat.date)}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          
          <div style={styles.card}>
            <div 
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
              onClick={() => setFeaturesOpen(!featuresOpen)}
            >
              <div>
                <h3 style={{ margin: '0 0 4px', fontSize: 16, color: 'var(--t1)' }}>Feature Percentiles</h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--t3)' }}>Where current setup sits historically</p>
              </div>
              <span style={{ color: 'var(--t3)', transform: featuresOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>▼</span>
            </div>
            
            <AnimatePresence>
              {featuresOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                  <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {Object.entries(data.current_feature_percentiles || {}).map(([key, info]) => {
                      let barColor = 'var(--green)';
                      if (info.percentile < 25) barColor = 'var(--red)';
                      else if (info.percentile > 75) barColor = 'var(--accent)';
                      
                      return (
                        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ width: 140, fontSize: 12, color: 'var(--t2)', fontFamily: 'monospace', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{key}</div>
                          <div style={{ flex: 1, height: 6, background: 'var(--surf)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${info.percentile}%`, height: '100%', background: barColor }} />
                          </div>
                          <div style={{ width: 100, fontSize: 11, color: 'var(--t1)', textAlign: 'right' }}>
                            {info.percentile}th pctile
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>
      </div>
    );
  };

  const renderTrackRecord = () => {
    const hist = data?.historical_performance || historyData?.historical_performance || [];
    if (!hist.length) return null;
    
    const displayHist = hist.slice(0, 12);
    
    return (
      <div style={{ ...styles.card, marginBottom: 32 }}>
        <h3 style={{ margin: '0 0 4px', fontSize: 18, color: 'var(--t1)' }}>Model Track Record</h3>
        <p style={{ margin: '0 0 24px', fontSize: 13, color: 'var(--t3)' }}>{symbol} &mdash; Last {displayHist.length} quarters</p>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          {displayHist.map((q, idx) => {
            const nbCorrect = q.nb_predicted === q.actual;
            const lrCorrect = q.lr_predicted === q.actual;
            let bgTintCell = 'var(--bg)';
            if (nbCorrect && lrCorrect) bgTintCell = 'rgba(90,158,106,0.1)';
            else if (!nbCorrect && !lrCorrect) bgTintCell = 'rgba(185,95,85,0.1)';
            else bgTintCell = 'rgba(201,151,58,0.1)';

            return (
              <div key={idx} style={{ background: bgTintCell, border: '1px solid var(--border)', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{q.quarter}</span>
                  <span style={{ fontSize: 11, color: 'var(--t3)' }}>{formatDateShort(q.date)}</span>
                </div>
                
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                  <div style={{ flex: 1, padding: '4px', background: 'var(--surf)', borderRadius: 4, textAlign: 'center', fontSize: 10, border: `1px solid ${nbCorrect ? 'var(--green)' : 'var(--red)'}40` }}>
                    <div style={{ color: 'var(--t3)', marginBottom: 2 }}>NB</div>
                    <div style={{ color: colors[q.nb_predicted], fontWeight: 700 }}>{q.nb_predicted.substring(0,4).toUpperCase()}</div>
                  </div>
                  <div style={{ flex: 1, padding: '4px', background: 'var(--surf)', borderRadius: 4, textAlign: 'center', fontSize: 10, border: `1px solid ${lrCorrect ? 'var(--green)' : 'var(--red)'}40` }}>
                    <div style={{ color: 'var(--t3)', marginBottom: 2 }}>LR</div>
                    <div style={{ color: colors[q.lr_predicted], fontWeight: 700 }}>{q.lr_predicted.substring(0,4).toUpperCase()}</div>
                  </div>
                </div>
                
                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 10, color: 'var(--t2)', textTransform: 'uppercase' }}>Actual</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ background: colors[q.actual], color: q.actual === 'InLine' ? '#000' : '#fff', fontSize: 10, fontWeight: 800, padding: '2px 6px', borderRadius: 4 }}>
                      {q.actual.toUpperCase()}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: q.stock_move_pct < 0 ? 'var(--red)' : 'var(--green)' }}>
                      {q.stock_move_pct > 0 ? '+' : ''}{(q.stock_move_pct * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        
        <div style={{ display: 'flex', gap: 16, marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--border)' }}>
          <div style={styles.statBox}>
            <div style={styles.statLabel}>NB Overall</div>
            <div style={styles.statValue}>{(data.historical_accuracy?.nb * 100).toFixed(0)}%</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statLabel}>LR Overall</div>
            <div style={styles.statValue}>{(data.historical_accuracy?.lr * 100).toFixed(0)}%</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statLabel}>Beat Accuracy</div>
            <div style={styles.statValue}>{(data.per_class_accuracy?.Beat * 100).toFixed(0)}%</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statLabel}>Miss Accuracy</div>
            <div style={styles.statValue}>{(data.per_class_accuracy?.Miss * 100).toFixed(0)}%</div>
          </div>
        </div>
      </div>
    );
  };

  const renderConfusionMatrix = () => {
    const cmData = historyData?.confusion_matrices?.[cmModel];
    if (!cmData) return null;
    
    const labels = ['Beat', 'InLine', 'Miss'];
    
    let maxVal = 0;
    cmData.forEach(row => row.forEach(val => maxVal = Math.max(maxVal, val)));
    
    let offDiagMax = { r: 0, c: 0, val: -1 };
    for (let r=0; r<3; r++) {
      for (let c=0; c<3; c++) {
        if (r !== c && cmData[r][c] > offDiagMax.val) {
          offDiagMax = { r, c, val: cmData[r][c] };
        }
      }
    }
    
    const struggleText = offDiagMax.val > 0 ? 
      `The model struggles most with ${labels[offDiagMax.r]} actuals — these tend to get misclassified as ${labels[offDiagMax.c]}.` :
      "The model performs exceptionally well with very few misclassifications.";

    return (
      <div style={styles.card}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 18, color: 'var(--t1)' }}>Prediction vs Actual</h3>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--t3)' }}>Confusion Matrix Analysis</p>
          </div>
          <div style={{ display: 'flex', background: 'var(--bg)', borderRadius: 6, padding: 2, border: '1px solid var(--border)' }}>
            <button 
              onClick={() => setCmModel('nb')}
              style={{ ...styles.toggleBtn, background: cmModel === 'nb' ? 'var(--surf)' : 'transparent', color: cmModel === 'nb' ? 'var(--t1)' : 'var(--t3)' }}
            >
              Naive Bayes
            </button>
            <button 
              onClick={() => setCmModel('lr')}
              style={{ ...styles.toggleBtn, background: cmModel === 'lr' ? 'var(--surf)' : 'transparent', color: cmModel === 'lr' ? 'var(--t1)' : 'var(--t3)' }}
            >
              Logistic Regression
            </button>
          </div>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '80px auto', gap: 8 }}>
            <div />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
              {labels.map(l => <div key={l} style={{ textAlign: 'center', fontSize: 12, color: 'var(--t2)', fontWeight: 600 }}>Pred {l}</div>)}
            </div>
            
            <div style={{ display: 'grid', gridTemplateRows: 'repeat(3, 1fr)', gap: 4 }}>
              {labels.map(l => <div key={l} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', fontSize: 12, color: 'var(--t2)', fontWeight: 600, paddingRight: 8 }}>Act {l}</div>)}
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 100px)', gridTemplateRows: 'repeat(3, 60px)', gap: 4 }}>
              {cmData.map((row, r) => row.map((val, c) => {
                const isCorrect = r === c;
                const intensity = maxVal > 0 ? (val / maxVal) : 0;
                const opacity = 0.05 + (intensity * 0.75);
                const bgColor = isCorrect ? `rgba(90, 158, 106, ${opacity})` : `rgba(185, 95, 85, ${opacity})`;
                const textColor = intensity > 0.5 ? '#fff' : 'var(--t1)';
                
                return (
                  <div key={`${r}-${c}`} style={{ background: bgColor, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, fontSize: 18, fontWeight: 700, color: textColor, border: `1px solid ${isCorrect ? 'rgba(90, 158, 106, 0.2)' : 'rgba(185, 95, 85, 0.2)'}` }}>
                    {val}
                  </div>
                )
              }))}
            </div>
          </div>
        </div>
        
        <div style={{ marginTop: 24, textAlign: 'center', color: 'var(--t2)', fontSize: 13, fontStyle: 'italic', background: 'var(--bg)', padding: '12px', borderRadius: 8, border: '1px solid var(--border)' }}>
          {struggleText}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)', overflow: 'hidden' }}
    >
      <Navbar />
      <TickerBar />

      <main style={styles.page}>
        <div style={styles.shell}>
          {training ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '50vh' }}>
              <div style={{ width: 40, height: 40, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              <div style={{ marginTop: 20, color: 'var(--t1)', fontSize: 18, fontWeight: 600 }}>Training models for {symbol}...</div>
              <div style={{ marginTop: 8, color: 'var(--t3)', fontSize: 13 }}>Compiling historical earnings data and fitting classifiers</div>
            </div>
          ) : loading ? renderSkeleton() : (
            <>
              {renderHeader()}
              {renderMainSection()}
              {renderTrackRecord()}
              {renderConfusionMatrix()}
            </>
          )}
        </div>
      </main>

      <style>{`
        @keyframes imminentPulse {
          0% { box-shadow: 0 0 0 0 rgba(185,95,85,0.6); }
          70% { box-shadow: 0 0 0 12px rgba(185,95,85,0); }
          100% { box-shadow: 0 0 0 0 rgba(185,95,85,0); }
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(201,151,58,0.4); }
          70% { box-shadow: 0 0 0 8px rgba(201,151,58,0); }
          100% { box-shadow: 0 0 0 0 rgba(201,151,58,0); }
        }
        @keyframes spin {
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </motion.div>
  );
}

const styles = {
  page: { flex: 1, overflowY: 'auto', padding: '32px 24px', background: 'var(--bg)' },
  shell: { maxWidth: 1100, margin: '0 auto' },
  select: {
    minWidth: 200, background: 'var(--card)', border: '1px solid var(--border)',
    color: 'var(--t1)', borderRadius: 6, padding: '10px 12px', fontSize: 14, outline: 'none', fontWeight: 600
  },
  card: { background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 12, padding: 24 },
  badge: { fontSize: 11, fontWeight: 800, padding: '4px 10px', borderRadius: 4, letterSpacing: 1, textTransform: 'uppercase' },
  statBox: { flex: 1, background: 'var(--bg)', border: '1px solid var(--border)', padding: '16px', borderRadius: 8, textAlign: 'center' },
  statLabel: { color: 'var(--t3)', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  statValue: { color: 'var(--t1)', fontSize: 20, fontWeight: 800 },
  toggleBtn: { border: 'none', cursor: 'pointer', padding: '6px 16px', fontSize: 12, fontWeight: 700, borderRadius: 4, transition: 'all 0.2s' }
};

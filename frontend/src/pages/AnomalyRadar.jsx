import React, { useState, useEffect } from 'react';
import { useTradingContext } from '../context/TradingContext';
import { motion } from 'framer-motion';
import { ComposedChart, Area, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer } from 'recharts';
import Navbar from '../components/layout/Navbar';
import TickerBar from '../components/TickerBar';

const ML_API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001';

export default function AnomalyRadar() {
  const { state } = useTradingContext();
  const [symbol, setSymbol] = useState(state.selectedSymbol || 'AAPL');
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  
  // Stats
  const [stats, setStats] = useState({
    count: 0,
    rate: 0,
    worstSpikeDate: '--',
  });

  useEffect(() => {
    let active = true;
    
    async function fetchData() {
      setLoading(true);
      try {
        const res = await fetch(`${ML_API_BASE}/api/ml/anomaly/history/${symbol}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        
        if (!active) return;
        
        data.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        const chartPoints = [];
        const anomalyList = [];
        
        let maxScore = -1;
        let worstSpike = '--';
        
        data.forEach(d => {
          const pt = {
            date: d.date,
            close: d.close,
            anomaly_score: d.is_anomaly ? d.score : null,
            anomaly_type: d.is_anomaly ? d.type : null,
            anomaly_y: d.is_anomaly ? d.close : null,
            z: d.is_anomaly ? Math.max(d.score * 100, 20) : null
          };
          
          chartPoints.push(pt);
          
          if (d.is_anomaly) {
            anomalyList.push(d);
            if (d.score > maxScore) {
              maxScore = d.score;
              worstSpike = d.date;
            }
          }
        });
        
        anomalyList.reverse();
        
        setChartData(chartPoints);
        setAnomalies(anomalyList);
        
        setStats({
          count: anomalyList.length,
          rate: data.length ? ((anomalyList.length / data.length) * 100).toFixed(2) : 0,
          worstSpikeDate: worstSpike,
        });
        
      } catch (err) {
        console.error('Failed to fetch anomaly history:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    
    fetchData();
    
    return () => { active = false; };
  }, [symbol]);

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const isAnomaly = payload.find(p => p.dataKey === 'anomaly_y');
      return (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', padding: '10px', borderRadius: '6px' }}>
          <p style={{ color: 'var(--t1)', margin: '0 0 5px 0', fontSize: '12px' }}>{label}</p>
          <p style={{ color: 'var(--green)', margin: '0 0 5px 0', fontSize: '13px' }}>Price: ${payload[0]?.payload?.close?.toFixed(2)}</p>
          {isAnomaly && (
            <>
              <p style={{ color: 'var(--red)', margin: '0 0 5px 0', fontSize: '13px' }}>Type: {isAnomaly.payload.anomaly_type}</p>
              <p style={{ color: 'var(--red)', margin: '0', fontSize: '13px' }}>Score: {(isAnomaly.payload.anomaly_score * 100).toFixed(0)}%</p>
            </>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--app-bg)' }}>
      <Navbar />
      <TickerBar />
      
      <div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h1 style={{ color: 'var(--t1)', margin: 0, fontSize: '24px' }}>Anomaly Radar</h1>
            <select 
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              style={{
                background: 'var(--card)', border: '1px solid var(--border)',
                color: 'var(--t1)', padding: '8px 16px', borderRadius: '6px',
                fontSize: '14px', outline: 'none'
              }}
            >
              {state.stocks.map(s => (
                <option key={s.symbol} value={s.symbol}>{s.symbol} - {s.name}</option>
              ))}
            </select>
          </div>
          
          <div style={{ 
            background: 'var(--surf)', border: '1px solid var(--border)', 
            borderRadius: '12px', padding: '24px', marginBottom: '24px',
            position: 'relative', height: '400px'
          }}>
            {loading ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <span style={{ color: 'var(--t3)' }}>Loading Anomaly Data...</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData}>
                  <defs>
                    <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--green)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--green)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis 
                    dataKey="date" 
                    stroke="var(--t3)" 
                    tick={{fill: 'var(--t3)', fontSize: 11}}
                    tickFormatter={(val) => {
                       const d = new Date(val);
                       return `${d.getMonth()+1}/${d.getDate()}`;
                    }}
                  />
                  <YAxis 
                    domain={['auto', 'auto']} 
                    stroke="var(--t3)" 
                    tick={{fill: 'var(--t3)', fontSize: 11}}
                    tickFormatter={(val) => `$${val}`}
                  />
                  <ZAxis dataKey="z" range={[20, 200]} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area 
                    type="monotone" 
                    dataKey="close" 
                    stroke="var(--green)" 
                    fillOpacity={1} 
                    fill="url(#colorClose)" 
                    isAnimationActive={false}
                  />
                  <Scatter 
                    dataKey="anomaly_y" 
                    fill="var(--red)" 
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <StatCard label="Anomalies Found" value={stats.count} />
              <StatCard label="Anomaly Rate" value={`${stats.rate}%`} />
              <StatCard label="Worst Spike" value={stats.worstSpikeDate} />
              <StatCard label="Model" value="Isolation Forest" />
            </div>
            
            <div style={{ 
              background: 'var(--surf)', border: '1px solid var(--border)', 
              borderRadius: '12px', padding: '16px', maxHeight: '250px', 
              overflowY: 'auto' 
            }}>
              <h3 style={{ color: 'var(--t2)', fontSize: '12px', textTransform: 'uppercase', margin: '0 0 16px 0', letterSpacing: '1px' }}>
                Anomaly Feed
              </h3>
              {anomalies.length === 0 ? (
                <div style={{ color: 'var(--t3)', fontSize: '13px', padding: '10px 0' }}>No anomalies detected.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {anomalies.map((a, i) => {
                    let dotColor = 'var(--red)';
                    if (a.type === 'Volume Surge') dotColor = 'orange';
                    if (a.type === 'Combined') dotColor = 'yellow';
                    
                    return (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>
                        <div style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor, boxShadow: `0 0 8px ${dotColor}` }} />
                        <div style={{ flex: 1 }}>
                          <div style={{ color: 'var(--t1)', fontSize: '13px' }}>{a.type}</div>
                          <div style={{ color: 'var(--t3)', fontSize: '11px' }}>{a.date}</div>
                        </div>
                        <div style={{ width: '60px' }}>
                          <div style={{ color: 'var(--t2)', fontSize: '11px', textAlign: 'right', marginBottom: '4px' }}>
                            {(a.score * 100).toFixed(0)}%
                          </div>
                          <div style={{ height: '4px', background: 'var(--card)', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${a.score * 100}%`, background: dotColor }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            
          </div>
          
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div style={{ 
      background: 'var(--surf)', border: '1px solid var(--border)', 
      borderRadius: '12px', padding: '20px', display: 'flex', 
      flexDirection: 'column', justifyContent: 'center'
    }}>
      <div style={{ color: 'var(--t3)', fontSize: '12px', marginBottom: '8px' }}>{label}</div>
      <div style={{ color: 'var(--t1)', fontSize: '20px', fontWeight: 'bold' }}>{value}</div>
    </div>
  );
}

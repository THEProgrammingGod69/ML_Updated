// src/pages/NewsPage.jsx
// Fetches financial news from Finnhub API.
// Contains fallback data if API limit is reached or not configured.

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import Navbar from '../components/layout/Navbar';
import { useTradingContext } from '../context/TradingContext';

const API_KEY = import.meta.env.VITE_FINNHUB_KEY;

const FALLBACK_NEWS = [
  { id: 1, category: 'technology', headline: 'Tech Giants Announce Unified AI Guidelines', summary: 'Major silicon valley companies have agreed on a new set of ethical standards for artificial intelligence development and deployment.', source: 'Reuters', datetime: Date.now() / 1000 - 3600, url: '#' },
  { id: 2, category: 'finance', headline: 'Federal Reserve Hints at Possible Rate Cuts Later This Year', summary: 'The central bank indicated an openness to reducing benchmark interest rates if inflation data continues its downward trajectory over the next two quarters.', source: 'Bloomberg', datetime: Date.now() / 1000 - 7200, url: '#' },
  { id: 3, category: 'markets', headline: 'S&P 500 Reaches New All-Time High Amid Tech Rally', summary: 'Propelled by strong earnings from semiconductor and software companies, the broader market index surpassed previous resistance levels.', source: 'CNBC', datetime: Date.now() / 1000 - 14400, url: '#' },
  { id: 4, category: 'economy', headline: 'Consumer Spending Remains Resilient Despite Headwinds', summary: 'Retail sales figures posted unexpected gains for the third consecutive month, showcasing the underlying strength of the consumer economy.', source: 'Wall Street Journal', datetime: Date.now() / 1000 - 28800, url: '#' },
  { id: 5, category: 'technology', headline: 'EV Maker Unveils Next-Generation Solid State Battery', summary: 'A breakthrough in battery technology could double the range of electric vehicles while significantly reducing charging times and manufacturing costs.', source: 'TechCrunch', datetime: Date.now() / 1000 - 43200, url: '#' },
  { id: 6, category: 'markets', headline: 'Commodities Surge on Supply Chain Disruptions', summary: 'Key industrial metals and energy products saw sudden price spikes following unexpected bottlenecks in global shipping routes.', source: 'Financial Times', datetime: Date.now() / 1000 - 86400, url: '#' },
  { id: 7, category: 'finance', headline: 'Major Bank Beats Earnings Estimates, Increases Dividend', summary: 'Investment banking revenues helped offset weakness in consumer lending, leading to a strong quarter and increased shareholder returns.', source: 'Barron\'s', datetime: Date.now() / 1000 - 120000, url: '#' },
  { id: 8, category: 'technology', headline: 'Semiconductor Shortage Easing, Analysts Say', summary: 'Chip manufacturers report stabilizing inventories, signaling an end to the supply crunch that has plagued multiple industries for two years.', source: 'Bloomberg', datetime: Date.now() / 1000 - 172800, url: '#' },
];

const FILTERS = ['All', 'Technology', 'Finance', 'Markets', 'Economy'];
const TRENDING_SYMBOLS = ['NVDA', 'AAPL', 'TSLA', 'MSFT', 'AMD', 'SPY', 'QQQ', 'BTC'];

// Relative time formatter
function timeAgo(unixTs) {
  const diff = Math.floor(Date.now() / 1000) - unixTs;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function NewsPage() {
  const { state } = useTradingContext();
  const { stocks } = state;

  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const fetchNews = async () => {
    setLoading(true);
    try {
      if (!API_KEY) throw new Error('No API key');
      const res = await fetch(`https://finnhub.io/api/v1/news?category=general&token=${API_KEY}`);
      if (!res.ok) throw new Error('API Rate limit or error');
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) throw new Error('No data');
      setNews(data.slice(0, 50));
      setLastUpdated(new Date());
    } catch (err) {
      console.warn('Finnhub API failed, using fallback:', err.message);
      setNews(FALLBACK_NEWS);
      setLastUpdated(new Date());
      if (API_KEY) toast.error('API Error, showing offline data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const filteredNews = useMemo(() => {
    if (filter === 'All') return news.slice(0, 20);
    return news.filter(n => (n.category || '').toLowerCase() === filter.toLowerCase()).slice(0, 20);
  }, [news, filter]);

  // Market Movers calculation
  const movers = useMemo(() => {
    const valid = stocks.filter(s => s.price && s.open);
    const sorted = [...valid].sort((a, b) => b.changePct - a.changePct);
    return {
      gainers: sorted.slice(0, 3),
      losers: sorted.slice(-3).reverse(),
    };
  }, [stocks]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--bg)' }}
    >
      <Navbar />
      <div style={{ flex: 1, overflowY: 'auto', padding: 'clamp(16px, 2vw, 28px)' }}>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1200, margin: '0 auto' }}>
          
          <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
            
            {/* Left: News Feed (65%) */}
            <div style={{ flex: '1 1 65%', minWidth: 320 }}>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 }}>
                <div>
                  <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--t1)', marginBottom: 4 }}>Market News</h1>
                  <div style={{ fontSize: 11, color: 'var(--t3)' }}>
                    Last updated: {lastUpdated.toLocaleTimeString()}
                  </div>
                </div>
                <button
                  onClick={fetchNews}
                  disabled={loading}
                  style={{
                    background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 6,
                    color: 'var(--t2)', padding: '6px 12px', fontSize: 11, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}
                >
                  {loading ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>

              {/* Filters */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 20, overflowX: 'auto', paddingBottom: 4 }}>
                {FILTERS.map(f => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    style={{
                      background: filter === f ? 'var(--accent)' : 'var(--surf)',
                      color: filter === f ? '#0e0d0b' : 'var(--t2)',
                      border: `1px solid ${filter === f ? 'var(--accent)' : 'var(--border)'}`,
                      borderRadius: 12, padding: '4px 14px', fontSize: 11, fontWeight: filter === f ? 600 : 400,
                      cursor: 'pointer', whiteSpace: 'nowrap',
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* Feed */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {loading && news.length === 0 ? (
                  <div style={{ color: 'var(--t3)', fontSize: 13, padding: 20 }}>Loading news feed...</div>
                ) : filteredNews.length === 0 ? (
                  <div style={{ color: 'var(--t3)', fontSize: 13, padding: 20 }}>No articles found for this category.</div>
                ) : (
                  filteredNews.map((article, i) => (
                    <a
                      key={article.id || i}
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderLeft: '3px solid var(--border)',
                        borderRadius: 8,
                        padding: '14px 16px',
                        display: 'flex',
                        gap: 16,
                        textDecoration: 'none',
                        transition: 'all 0.15s',
                        color: 'inherit',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderLeftColor = 'var(--accent)';
                        e.currentTarget.style.background = 'var(--surf)';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderLeftColor = 'var(--border)';
                        e.currentTarget.style.background = 'var(--card)';
                      }}
                    >
                      {/* Thumbnail Placeholder */}
                      <div style={{
                        width: 80, height: 80, flexShrink: 0,
                        background: article.image ? `url(${article.image}) center/cover` : 'var(--surf)',
                        borderRadius: 6, border: '1px solid var(--border2)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'var(--t3)', fontSize: 24,
                      }}>
                        {!article.image && '📰'}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <span style={{
                              background: 'rgba(201,151,58,0.15)', color: 'var(--accent)',
                              padding: '2px 6px', borderRadius: 4, fontSize: 9, fontWeight: 700, textTransform: 'uppercase',
                            }}>
                              {article.source}
                            </span>
                          </div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 4, lineHeight: 1.3 }}>
                            {article.headline}
                          </div>
                          <div style={{
                            fontSize: 12, color: 'var(--t2)', lineHeight: 1.5,
                            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                          }}>
                            {article.summary}
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 }}>
                          <span style={{ fontSize: 10, color: 'var(--t3)' }}>{timeAgo(article.datetime)}</span>
                          <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 500 }}>Read more →</span>
                        </div>
                      </div>
                    </a>
                  ))
                )}
                
                {filteredNews.length > 0 && (
                  <button style={{
                    background: 'none', border: '1px dashed var(--border)', borderRadius: 8,
                    color: 'var(--t2)', padding: '12px', fontSize: 12, cursor: 'pointer',
                    marginTop: 8, transition: 'color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--t1)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--t2)'}>
                    Load more articles
                  </button>
                )}
              </div>
            </div>

            {/* Right: Panels (35%) */}
            <div style={{ flex: '1 1 30%', minWidth: 260, display: 'flex', flexDirection: 'column', gap: 20 }}>
              
              {/* Market Movers */}
              <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
                <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 16 }}>Market Movers</h3>
                
                <div style={{ fontSize: 11, color: 'var(--green)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Gainers</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {movers.gainers.map(s => <MoverRow key={s.symbol} stock={s} />)}
                </div>

                <div style={{ fontSize: 11, color: 'var(--red)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Losers</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {movers.losers.map(s => <MoverRow key={s.symbol} stock={s} />)}
                </div>
              </div>

              {/* Trending */}
              <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: 16 }}>
                <h3 style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 12 }}>Trending Symbols</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {TRENDING_SYMBOLS.map(sym => (
                    <span key={sym} style={{
                      background: 'var(--surf)', border: '1px solid var(--border)', borderRadius: 4,
                      padding: '4px 8px', fontSize: 11, color: 'var(--accent)', fontWeight: 600, cursor: 'pointer'
                    }}>
                      ${sym}
                    </span>
                  ))}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function MoverRow({ stock }) {
  const isUp = stock.changePct >= 0;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)' }}>{stock.symbol}</div>
        <div style={{ fontSize: 10, color: 'var(--t3)', maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stock.name}</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 12, color: 'var(--t1)' }}>${stock.price.toFixed(2)}</div>
        <div style={{ fontSize: 10, color: isUp ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
          {isUp ? '+' : ''}{stock.changePct.toFixed(2)}%
        </div>
      </div>
    </div>
  );
}

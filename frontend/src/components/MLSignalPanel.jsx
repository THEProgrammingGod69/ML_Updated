// src/components/MLSignalPanel.jsx
// Displays the ML-predicted trading signal (BUY / HOLD / SELL).

import React from 'react';
import { SkeletonBlock } from './Skeleton';

const SIGNAL_CONFIG = {
  BUY: {
    arrow: '▲',
    color: 'var(--green)',
    bg: 'rgba(90,158,106,0.12)',
    border: 'rgba(90,158,106,0.25)',
  },
  SELL: {
    arrow: '▼',
    color: 'var(--red)',
    bg: 'rgba(185,95,85,0.12)',
    border: 'rgba(185,95,85,0.25)',
  },
  HOLD: {
    arrow: '—',
    color: 'var(--t3)',
    bg: 'rgba(140,140,140,0.08)',
    border: 'rgba(140,140,140,0.15)',
  },
};

export default function MLSignalPanel({ symbol, data, isLoading }) {
  const signal = data?.signal || 'HOLD';
  const cfg = SIGNAL_CONFIG[signal] || SIGNAL_CONFIG.HOLD;

  return (
    <div style={{
      borderTop: '1px solid var(--border)',
      padding: '10px 12px 12px',
    }}>
      {/* Header */}
      <div className="label-caps" style={{
        marginBottom: 10,
        display: 'flex', alignItems: 'center', gap: 6,
      }}>
        <span style={{ fontSize: 11, lineHeight: 1 }}>⚡</span>
        Trade Signal
      </div>

      {/* Loading skeleton */}
      {isLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <SkeletonBlock width="60%" height="22px" />
          <SkeletonBlock width="80%" height="10px" />
          <SkeletonBlock width="45%" height="10px" />
        </div>
      )}

      {/* ML Offline */}
      {!isLoading && data?.mlOffline && (
        <div style={{
          fontSize: 10, color: 'var(--t3)', fontStyle: 'italic',
          padding: '12px 0', textAlign: 'center',
        }}>
          ML Service Offline
        </div>
      )}

      {/* Prediction data */}
      {!isLoading && data && !data.mlOffline && (
        <>
          {/* Signal badge with arrow */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8,
            marginBottom: 8,
          }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '5px 14px',
              borderRadius: 5,
              background: cfg.bg,
              border: `1px solid ${cfg.border}`,
            }}>
              <span style={{
                fontSize: 16, fontWeight: 700, color: cfg.color, lineHeight: 1,
              }}>
                {cfg.arrow}
              </span>
              <span style={{
                fontSize: 14, fontWeight: 700, letterSpacing: '1.5px',
                color: cfg.color, textTransform: 'uppercase',
              }}>
                {signal}
              </span>
            </div>
          </div>

          {/* Confidence */}
          <div style={{
            fontSize: 10, color: 'var(--t2)', marginBottom: 4,
          }}>
            Confidence: {(data.confidence * 100).toFixed(0)}%
          </div>

          {/* Progress bar */}
          <div style={{
            height: 3, borderRadius: 2, background: 'var(--border)',
            overflow: 'hidden', marginBottom: 8,
          }}>
            <div style={{
              height: '100%',
              width: `${data.confidence * 100}%`,
              background: cfg.color,
              opacity: 0.6,
              borderRadius: 2,
              transition: 'width 0.8s ease',
            }} />
          </div>

          {/* Subtitle */}
          <div style={{
            fontSize: 9, color: 'var(--t3)', letterSpacing: '0.3px',
          }}>
            KNN classifier · 5-day horizon
          </div>
        </>
      )}
    </div>
  );
}

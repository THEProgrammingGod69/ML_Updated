// src/components/MarketRegimePanel.jsx
// Displays the ML-detected market regime via K-Means clustering.

import React from 'react';
import { SkeletonBlock } from './Skeleton';

const REGIME_CONFIG = {
  'Trending Bull': {
    color: 'var(--green)',
    bg: 'rgba(90,158,106,0.12)',
    border: 'rgba(90,158,106,0.25)',
    desc: 'Upward momentum detected',
  },
  'Sideways Choppy': {
    color: 'var(--accent)',
    bg: 'rgba(201,151,58,0.12)',
    border: 'rgba(201,151,58,0.25)',
    desc: 'Range-bound, low conviction',
  },
  'Trending Bear': {
    color: 'var(--red)',
    bg: 'rgba(185,95,85,0.12)',
    border: 'rgba(185,95,85,0.25)',
    desc: 'Downward pressure dominant',
  },
};

const DEFAULT_CFG = {
  color: 'var(--t3)',
  bg: 'rgba(140,140,140,0.08)',
  border: 'rgba(140,140,140,0.15)',
  desc: 'Unknown regime',
};

export default function MarketRegimePanel({ data, isLoading }) {
  const regime = data?.regime || 'Unknown';
  const cfg = REGIME_CONFIG[regime] || DEFAULT_CFG;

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
        <span style={{ fontSize: 11, lineHeight: 1 }}>🔮</span>
        Market Regime
      </div>

      {/* Loading skeleton */}
      {isLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <SkeletonBlock width="75%" height="20px" />
          <SkeletonBlock width="60%" height="10px" />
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

      {/* Regime data */}
      {!isLoading && data && !data.mlOffline && (
        <>
          {/* Regime badge */}
          <div style={{
            display: 'inline-block',
            padding: '5px 14px',
            borderRadius: 5,
            background: cfg.bg,
            border: `1px solid ${cfg.border}`,
            marginBottom: 8,
          }}>
            <span style={{
              fontSize: 12, fontWeight: 700, letterSpacing: '0.5px',
              color: cfg.color,
            }}>
              {regime}
            </span>
          </div>

          {/* Description */}
          <div style={{
            fontSize: 10, color: 'var(--t2)', marginBottom: 8,
          }}>
            {cfg.desc}
          </div>

          {/* Colored indicator dot */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            marginBottom: 6,
          }}>
            <div
              className="blink"
              style={{
                width: 5, height: 5, borderRadius: '50%',
                background: cfg.color, flexShrink: 0,
              }}
            />
            <span style={{ fontSize: 9, color: 'var(--t3)' }}>
              Cluster {data.cluster_id}
            </span>
          </div>

          {/* Subtitle */}
          <div style={{
            fontSize: 9, color: 'var(--t3)', letterSpacing: '0.3px',
          }}>
            K-Means clustering · Unsupervised model
          </div>
        </>
      )}
    </div>
  );
}

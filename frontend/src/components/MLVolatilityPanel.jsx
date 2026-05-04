// src/components/MLVolatilityPanel.jsx
// Displays predicted 5-day forward volatility from the ML service.

import React from 'react';
import { SkeletonBlock } from './Skeleton';

const LEVEL_STYLES = {
  Low: {
    bg: 'rgba(90,158,106,0.12)',
    border: 'rgba(90,158,106,0.25)',
    color: 'var(--green)',
  },
  Medium: {
    bg: 'rgba(201,151,58,0.12)',
    border: 'rgba(201,151,58,0.25)',
    color: 'var(--accent)',
  },
  High: {
    bg: 'rgba(185,95,85,0.12)',
    border: 'rgba(185,95,85,0.25)',
    color: 'var(--red)',
  },
};

export default function MLVolatilityPanel({ symbol, data, isLoading }) {
  const level = data?.level || 'Medium';
  const style = LEVEL_STYLES[level] || LEVEL_STYLES.Medium;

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
        <span style={{ fontSize: 11, lineHeight: 1 }}>📊</span>
        Volatility Forecast
      </div>

      {/* Loading skeleton */}
      {isLoading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <SkeletonBlock width="70%" height="18px" />
          <SkeletonBlock width="90%" height="10px" />
          <SkeletonBlock width="50%" height="10px" />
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
          {/* Level badge */}
          <div style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: 5,
            background: style.bg,
            border: `1px solid ${style.border}`,
            marginBottom: 8,
          }}>
            <span style={{
              fontSize: 13, fontWeight: 700, letterSpacing: '1px',
              color: style.color, textTransform: 'uppercase',
            }}>
              {level}
            </span>
          </div>

          {/* Predicted value */}
          <div style={{
            fontSize: 12, fontFamily: 'monospace', fontWeight: 600,
            color: 'var(--t1)', marginBottom: 4,
          }}>
            Predicted: {(data.predicted_volatility * 100).toFixed(3)}%
          </div>

          {/* Confidence */}
          <div style={{
            fontSize: 10, color: 'var(--t2)', marginBottom: 6,
          }}>
            Confidence: {(data.confidence * 100).toFixed(0)}%
          </div>

          {/* Progress bar for confidence */}
          <div style={{
            height: 3, borderRadius: 2, background: 'var(--border)',
            overflow: 'hidden', marginBottom: 8,
          }}>
            <div style={{
              height: '100%',
              width: `${data.confidence * 100}%`,
              background: style.color,
              opacity: 0.6,
              borderRadius: 2,
              transition: 'width 0.8s ease',
            }} />
          </div>

          {/* Subtitle */}
          <div style={{
            fontSize: 9, color: 'var(--t3)', letterSpacing: '0.3px',
          }}>
            5-day forward volatility · Regression model
          </div>
        </>
      )}
    </div>
  );
}

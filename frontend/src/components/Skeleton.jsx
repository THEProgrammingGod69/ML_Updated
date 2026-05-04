import React from 'react';

const shimmerStyle = {
  background: 'linear-gradient(90deg, var(--card) 25%, var(--border) 50%, var(--card) 75%)',
  backgroundSize: '200% 100%',
  animation: 'shimmer 1.5s infinite',
  borderRadius: 4,
};

export function SkeletonBlock({ width = '100%', height = '16px', borderRadius = '4px', style = {} }) {
  return (
    <div style={{
      ...shimmerStyle,
      width,
      height,
      borderRadius,
      flexShrink: 0,
      ...style,
    }} />
  );
}

export function SkeletonChart() {
  return (
    <div style={{ width: '100%', height: '100%', padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <style>{`@keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }`}</style>
      {/* Y-axis gridlines */}
      {[0.15, 0.38, 0.60, 0.82].map((top, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
          <SkeletonBlock width="32px" height="8px" />
          <div style={{ flex: 1, height: 1, background: 'var(--border)', opacity: 0.5 }} />
        </div>
      ))}
      {/* X-axis ticks */}
      <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 40 }}>
        {[0,1,2,3,4].map(i => <SkeletonBlock key={i} width="36px" height="8px" />)}
      </div>
    </div>
  );
}

export function SkeletonWatchlistItem() {
  return (
    <div style={{ padding: '9px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <SkeletonBlock width="40px" height="11px" />
        <SkeletonBlock width="52px" height="11px" />
      </div>
      <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end', marginTop: 2 }}>
        {[14, 18, 11, 20, 15].map((h, i) => (
          <SkeletonBlock key={i} width="8px" height={`${h}px`} borderRadius="2px" />
        ))}
      </div>
    </div>
  );
}

export function SkeletonStatsCard() {
  return (
    <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <SkeletonBlock width="60px" height="8px" />
      <SkeletonBlock width="80px" height="18px" />
    </div>
  );
}

export function SkeletonActivityRow() {
  return (
    <div style={{ padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
      <SkeletonBlock width="28px" height="11px" />
      <SkeletonBlock width="48px" height="9px" />
      <div style={{ flex: 1 }} />
      <SkeletonBlock width="36px" height="9px" />
    </div>
  );
}

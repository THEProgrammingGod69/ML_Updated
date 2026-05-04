// src/utils/formatters.js — All display formatting helpers

export const fmtPrice = (p) =>
  p == null ? '—' : `$${Number(p).toFixed(2)}`;

export const fmtPct = (v) => {
  if (v == null) return '—';
  const n = Number(v);
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`;
};

export const fmtChange = (v) => {
  if (v == null) return '—';
  const n = Number(v);
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
};

export const fmtVolume = (v) => {
  if (v == null) return '—';
  const n = Number(v);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)         return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

export const fmtTime = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
};

export const fmtTimeShort = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
};

export const calcChangePct = (price, open) =>
  open ? ((price - open) / open) * 100 : 0;

export const calcChangeAbs = (price, open) =>
  (price - open) || 0;

import React from 'react';

// Custom Recharts shape for rendering a single candlestick (body + wicks).
// Used as the shape prop on a <Bar> inside a ComposedChart.
export function CandlestickBar(props) {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;

  const { open, high, low, close } = payload;
  if (open == null || high == null || low == null || close == null) return null;

  const isUp   = close >= open;
  const color  = isUp ? 'var(--green)' : 'var(--red)';

  // The <Bar> in Recharts gives us x, y, width, height based on dataKey.
  // We use the yAxis scale from props to convert price → pixel.
  const { yAxis } = props;
  if (!yAxis || !yAxis.scale) return null;

  const scale = yAxis.scale;

  const yHigh  = scale(high);
  const yLow   = scale(low);
  const yOpen  = scale(open);
  const yClose = scale(close);

  const bodyTop    = Math.min(yOpen, yClose);
  const bodyBottom = Math.max(yOpen, yClose);
  const bodyHeight = Math.max(bodyBottom - bodyTop, 1);

  const bodyWidth  = Math.max(width * 0.8, 2);
  const bodyX      = x + (width - bodyWidth) / 2;
  const wickX      = x + width / 2;

  return (
    <g>
      {/* Upper wick: from high to top of body */}
      <line
        x1={wickX} y1={yHigh}
        x2={wickX} y2={bodyTop}
        stroke={color} strokeWidth={1}
      />
      {/* Body */}
      <rect
        x={bodyX} y={bodyTop}
        width={bodyWidth} height={bodyHeight}
        fill={color} opacity={0.9}
      />
      {/* Lower wick: from bottom of body to low */}
      <line
        x1={wickX} y1={bodyBottom}
        x2={wickX} y2={yLow}
        stroke={color} strokeWidth={1}
      />
    </g>
  );
}

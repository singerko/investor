import React from 'react';
import type { TimeRange } from '../services/PriceHistoryService';

export type { TimeRange };

interface DataPoint { x: number; y: number; }

interface PriceChartProps {
    data: DataPoint[];
    formatY?: (val: number) => string;
    color?: string;
}

interface RangeSelectorProps {
    value: TimeRange;
    onChange: (r: TimeRange) => void;
}

const RANGES: { key: TimeRange; label: string }[] = [
    { key: '7d', label: '7D' },
    { key: '1m', label: '1M' },
    { key: '3m', label: '3M' },
    { key: '1y', label: '1R' },
    { key: 'all', label: 'Max' },
];

export const RangeSelector: React.FC<RangeSelectorProps> = ({ value, onChange }) => (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {RANGES.map(r => (
            <button
                key={r.key}
                onClick={() => onChange(r.key)}
                style={{
                    background: value === r.key ? 'var(--primary-color)' : 'rgba(255,255,255,0.06)',
                    color: value === r.key ? 'white' : 'rgba(148,163,184,0.9)',
                    border: 'none',
                    borderRadius: 6,
                    padding: '4px 10px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                }}
            >
                {r.label}
            </button>
        ))}
    </div>
);

export const PriceChart: React.FC<PriceChartProps> = ({ data, formatY, color }) => {
    const width = 400;
    const height = 150;
    const pad = { top: 12, right: 8, bottom: 22, left: 56 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;

    if (data.length < 2) {
        return (
            <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ display: 'block' }}>
                <text
                    x={width / 2}
                    y={height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="rgba(148,163,184,0.6)"
                    fontSize={11}
                >
                    Nedostatok dát pre zobrazenie grafu
                </text>
            </svg>
        );
    }

    const xs = data.map(d => d.x);
    const ys = data.map(d => d.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const rangeY = maxY - minY || 1;
    const rangeX = maxX - minX || 1;

    const toSvgX = (x: number) => pad.left + ((x - minX) / rangeX) * innerW;
    const toSvgY = (y: number) => pad.top + (1 - (y - minY) / rangeY) * innerH;

    const lineColor = color ?? (ys[ys.length - 1] >= ys[0] ? '#22c55e' : '#ef4444');
    const gradientId = `price-chart-gradient-${lineColor.replace('#', '')}`;

    // Build polyline points
    const points = data.map(d => `${toSvgX(d.x)},${toSvgY(d.y)}`).join(' ');

    // Build closed area path for gradient fill
    const areaPath = [
        `M ${toSvgX(data[0].x)},${toSvgY(data[0].y)}`,
        ...data.slice(1).map(d => `L ${toSvgX(d.x)},${toSvgY(d.y)}`),
        `L ${toSvgX(data[data.length - 1].x)},${pad.top + innerH}`,
        `L ${toSvgX(data[0].x)},${pad.top + innerH}`,
        'Z',
    ].join(' ');

    // Y-axis labels: min, mid, max
    const yLabels = [
        { val: minY, y: toSvgY(minY) },
        { val: minY + rangeY / 2, y: toSvgY(minY + rangeY / 2) },
        { val: maxY, y: toSvgY(maxY) },
    ];

    const defaultFormatY = (v: number) =>
        new Intl.NumberFormat('sk-SK', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(v);
    const fmtY = formatY ?? defaultFormatY;

    // X-axis date labels: up to 4 evenly distributed
    const xLabelCount = Math.min(4, data.length);
    const xLabelIndices: number[] = [];
    if (xLabelCount === 1) {
        xLabelIndices.push(0);
    } else {
        for (let i = 0; i < xLabelCount; i++) {
            xLabelIndices.push(Math.round((i / (xLabelCount - 1)) * (data.length - 1)));
        }
    }

    const formatXDate = (ts: number) => {
        const d = new Date(ts);
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}.${mm}`;
    };

    // Grid lines (3 horizontal)
    const gridYs = [0, 0.5, 1].map(f => pad.top + f * innerH);

    return (
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ display: 'block' }}>
            <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={lineColor} stopOpacity={0.2} />
                    <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
                </linearGradient>
            </defs>

            {/* Grid lines */}
            {gridYs.map((gy, i) => (
                <line
                    key={i}
                    x1={pad.left}
                    y1={gy}
                    x2={pad.left + innerW}
                    y2={gy}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth={1}
                />
            ))}

            {/* Gradient fill area */}
            <path d={areaPath} fill={`url(#${gradientId})`} />

            {/* Line */}
            <polyline
                points={points}
                fill="none"
                stroke={lineColor}
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
            />

            {/* Y-axis labels */}
            {yLabels.map((lbl, i) => (
                <text
                    key={i}
                    x={pad.left - 4}
                    y={lbl.y}
                    textAnchor="end"
                    dominantBaseline="middle"
                    fontSize={9}
                    fill="rgba(148,163,184,0.8)"
                >
                    {fmtY(lbl.val)}
                </text>
            ))}

            {/* X-axis labels */}
            {xLabelIndices.map((idx, i) => (
                <text
                    key={i}
                    x={toSvgX(data[idx].x)}
                    y={pad.top + innerH + 13}
                    textAnchor="middle"
                    fontSize={9}
                    fill="rgba(148,163,184,0.8)"
                >
                    {formatXDate(data[idx].x)}
                </text>
            ))}
        </svg>
    );
};

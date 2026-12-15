"use client";

import React, { useState } from "react";
import { CurrencyCode } from "@/types/finance";
import { formatCurrency } from "@/lib/finance";

export interface ChartSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface DashboardChartProps {
  slices: ChartSlice[];
  currency: CurrencyCode;
}

export default function DashboardChart({
  slices,
  currency,
}: DashboardChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + Math.max(0, s.value), 0);

  const size = 180;
  const center = size / 2;
  const radius = 70;
  const innerRadius = 42;

  let cumulativeAngle = -Math.PI / 2;

  const paths = slices
    .filter((s) => s.value > 0)
    .map((slice) => {
      const fraction = total > 0 ? slice.value / total : 0;
      const angle = fraction * Math.PI * 2;
      const startAngle = cumulativeAngle;
      const endAngle = cumulativeAngle + angle;
      cumulativeAngle = endAngle;

      // Full circle edge case
      if (fraction >= 0.9999) {
        return {
          ...slice,
          fraction,
          isFull: true,
          d: "",
        };
      }

      const x1 = center + radius * Math.cos(startAngle);
      const y1 = center + radius * Math.sin(startAngle);
      const x2 = center + radius * Math.cos(endAngle);
      const y2 = center + radius * Math.sin(endAngle);

      const ix1 = center + innerRadius * Math.cos(endAngle);
      const iy1 = center + innerRadius * Math.sin(endAngle);
      const ix2 = center + innerRadius * Math.cos(startAngle);
      const iy2 = center + innerRadius * Math.sin(startAngle);

      const largeArc = angle > Math.PI ? 1 : 0;
      const d = [
        `M ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}`,
        `L ${ix1} ${iy1}`,
        `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${ix2} ${iy2}`,
        "Z",
      ].join(" ");

      return {
        ...slice,
        fraction,
        isFull: false,
        d,
      };
    });

  const activeSlice = slices.find((s) => s.id === hoveredId) || null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
      <div className="relative flex-shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {total <= 0 ? (
            <circle
              cx={center}
              cy={center}
              r={(radius + innerRadius) / 2}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth={radius - innerRadius}
            />
          ) : (
            paths.map((p) =>
              p.isFull ? (
                <circle
                  key={p.id}
                  cx={center}
                  cy={center}
                  r={(radius + innerRadius) / 2}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={radius - innerRadius}
                  className="cursor-pointer transition-opacity"
                  onMouseEnter={() => setHoveredId(p.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              ) : (
                <path
                  key={p.id}
                  d={p.d}
                  fill={p.color}
                  opacity={hoveredId && hoveredId !== p.id ? 0.45 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setHoveredId(p.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              )
            )
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            {activeSlice ? activeSlice.label : "Allocated"}
          </span>
          <span className="text-sm font-extrabold text-white truncate max-w-[82px]">
            {activeSlice
              ? `${total > 0 ? ((activeSlice.value / total) * 100).toFixed(1) : "0"}%`
              : formatCurrency(total, currency)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
        {slices.map((slice) => {
          const pct = total > 0 ? ((slice.value / total) * 100).toFixed(1) : "0.0";
          const isHovered = hoveredId === slice.id;
          return (
            <div
              key={slice.id}
              onMouseEnter={() => setHoveredId(slice.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                isHovered
                  ? "bg-slate-800/90 border-indigo-400/50"
                  : "bg-slate-900/50 border-white/10"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="text-xs font-semibold text-slate-200 truncate">
                  {slice.label}
                </span>
              </div>
              <div className="text-right flex-shrink-0">
                <div className="text-xs font-bold text-white">
                  {formatCurrency(slice.value, currency)}
                </div>
                <div className="text-[11px] text-slate-400">{pct}%</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// src/components/Dashboard/SmogHeatmap.tsx
// Light-Theme Atmospheric Dispersion Bar Matrix & Sector Grid
// Preserves WCAG SC 1.1.1 Twin Representation & zone selection
// ============================================================

import { memo } from 'react';
import type { UrbanZone } from '@/types';
import { getAQIColor } from '@/lib/aqiCompute';

interface SmogHeatmapProps {
  zones: UrbanZone[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
}

export const SmogHeatmap = memo(function SmogHeatmap({
  zones,
  selectedZoneId,
  onSelectZone,
}: SmogHeatmapProps) {
  const maxAqi = Math.max(350, ...zones.map((z) => z.aqi));

  return (
    <div className="lg:col-span-7 strata-card p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 font-display flex items-center gap-2">
            <span aria-hidden="true">🗺️</span> Urban Smog Heatmap &amp; Dispersion Grid
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Sector-by-sector AQI intensity, inversion trapping, and wind dispersion comparison
          </p>
        </div>
        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
          Click any sector to inspect
        </span>
      </div>

      {/* WCAG SC 1.1.1 Twin Representation Rule: Textual equivalent */}
      <ul className="sr-only" aria-label="Urban air quality heatmap description">
        {zones.map((zone) => (
          <li key={zone.zoneId}>
            Sector {zone.zoneName}: AQI is {zone.aqi}, Category {zone.category},
            PM2.5 is {zone.pm25} micrograms per cubic meter,
            dominant pollutant is {zone.dominantPollutant},
            inversion risk is {zone.inversionRisk ? 'Active hazard' : 'Normal atmospheric mixing'}.
          </li>
        ))}
      </ul>

      {/* Native SVG Horizontal Dispersion & Stratification Chart */}
      <div className="w-full bg-slate-50 rounded-2xl border border-slate-200 p-4 overflow-hidden">
        <svg
          viewBox="0 0 600 220"
          aria-hidden="true"
          role="presentation"
          className="w-full h-auto"
        >
          {/* EPA Reference Band Lines */}
          {[50, 100, 200, 300].map((threshold) => {
            const x = 155 + (threshold / maxAqi) * 410;
            return (
              <g key={threshold}>
                <line
                  x1={x}
                  y1={12}
                  x2={x}
                  y2={195}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text x={x} y={210} textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
                  {threshold}
                </text>
              </g>
            );
          })}

          {/* Horizontal Sector Bars */}
          {zones.map((zone, idx) => {
            const y = 18 + idx * 36;
            const barWidth = Math.max(18, (zone.aqi / maxAqi) * 410);
            const color = getAQIColor(zone.aqi);
            const isSelected = zone.zoneId === selectedZoneId;

            return (
              <g
                key={zone.zoneId}
                className="cursor-pointer"
                onClick={() => onSelectZone(zone.zoneId)}
              >
                <rect
                  x={4}
                  y={y - 4}
                  width={592}
                  height={30}
                  rx={8}
                  fill={isSelected ? '#e6fffa' : 'transparent'}
                  stroke={isSelected ? '#0d9488' : 'transparent'}
                  strokeWidth="1.5"
                />
                <text
                  x={14}
                  y={y + 15}
                  fill={isSelected ? '#0f172a' : '#334155'}
                  fontSize="11.5"
                  fontWeight={isSelected ? '700' : '600'}
                >
                  {zone.zoneName.split(' ').slice(0, 2).join(' ')}
                </text>

                {/* Track */}
                <rect x={155} y={y + 4} width={410} height={14} rx={7} fill="#e2e8f0" />
                {/* Fill Bar */}
                <rect x={155} y={y + 4} width={barWidth} height={14} rx={7} fill={color} />

                {/* AQI Value Label */}
                <text
                  x={Math.min(586, 163 + barWidth)}
                  y={y + 15}
                  fill="#0f172a"
                  fontSize="11"
                  fontWeight="700"
                >
                  {zone.aqi}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Sector Matrix Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {zones.map((zone) => {
          const color = getAQIColor(zone.aqi);
          const isSelected = zone.zoneId === selectedZoneId;
          return (
            <button
              key={zone.zoneId}
              type="button"
              onClick={() => onSelectZone(zone.zoneId)}
              aria-pressed={isSelected}
              className={`p-3 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                isSelected
                  ? 'bg-teal-50/80 border-teal-600 shadow-xs ring-1 ring-teal-500/30'
                  : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-slate-900 truncate">
                  {zone.zoneName.split(' ')[0]}
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
              </div>
              <div className="text-lg font-extrabold font-mono-num text-slate-900 mt-1">
                {zone.aqi}
              </div>
              <div className="text-[10px] text-slate-600 flex items-center justify-between mt-0.5">
                <span>{zone.dominantPollutant}</span>
                <span>{zone.windSpeedKmh} km/h</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-200">
        <span className="font-medium">EPA Breakpoints:</span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1 text-emerald-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-600" /> Good (0-50)
          </span>
          <span className="flex items-center gap-1 text-amber-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Moderate (51-100)
          </span>
          <span className="flex items-center gap-1 text-orange-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-orange-500" /> Unhealthy (101-200)
          </span>
          <span className="flex items-center gap-1 text-purple-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-purple-600" /> Severe (201+)
          </span>
        </div>
      </div>
    </div>
  );
});

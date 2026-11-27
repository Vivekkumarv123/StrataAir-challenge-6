// ============================================================
// src/components/Planner/ExposurePlanner.tsx
// Standout Feature: Personal Pollution Exposure Planner
// Accepts daily schedule, uses zone telemetry + freshness, suggests
// lower-exposure timings & routes, and compares original vs recommended
// ============================================================

import { memo, useState, useMemo, useCallback } from 'react';
import { useAppContext } from '@/context/AppContext';
import { useExposureRouting } from '@/hooks/useExposureRouting';
import { apiService, type ExposureSummaryResponse } from '@/services/apiService';
import {
  DEFAULT_SCHEDULE_BLOCKS,
  SCHEDULE_MODE_FACTORS,
  buildDeterministicExposurePlan,
} from '@/lib/compute/exposurePlanner';
import type {
  ScheduleBlock,
  ScheduleActivityType,
  ScheduleEnvironmentMode,
} from '@/types';

const ACTIVITY_LABELS: Record<ScheduleActivityType, string> = {
  commute: 'Commute',
  'outdoor-activity': 'Outdoor Activity',
  'indoor-home': 'Indoor (Home)',
  'indoor-work': 'Indoor (Work / School)',
};

export const ExposurePlanner = memo(function ExposurePlanner() {
  const { selectedZone, language } = useAppContext();
  const { pathNodes, routeDistanceKm, lowestExposureResult } = useExposureRouting();

  const [blocks, setBlocks] = useState<ScheduleBlock[]>(DEFAULT_SCHEDULE_BLOCKS);
  const [aiSummary, setAiSummary] = useState<ExposureSummaryResponse | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const cleanRoute = useMemo(() => {
    if (!lowestExposureResult || pathNodes.length === 0) return undefined;
    return {
      pathLabels: pathNodes.map((n) => n.name),
      distanceKm: routeDistanceKm,
      exposureCost: lowestExposureResult.totalExposure,
    };
  }, [lowestExposureResult, pathNodes, routeDistanceKm]);

  const plan = useMemo(() => {
    return buildDeterministicExposurePlan(blocks, selectedZone, cleanRoute);
  }, [blocks, selectedZone, cleanRoute]);

  const handleUpdateBlock = useCallback(
    (id: string, patch: Partial<ScheduleBlock>) => {
      setBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== id) return b;
          const updated = { ...b, ...patch };
          if (updated.endHour <= updated.startHour) {
            updated.endHour = Math.min(24, updated.startHour + 1);
          }
          return updated;
        })
      );
    },
    []
  );

  const handleAddBlock = useCallback(() => {
    const newId = `blk-${Date.now()}`;
    setBlocks((prev) => [
      ...prev,
      {
        id: newId,
        label: 'Afternoon Errand',
        startHour: 15,
        endHour: 16,
        activityType: 'outdoor-activity',
        mode: 'walking',
        flexibleTiming: true,
      },
    ]);
  }, []);

  const handleRemoveBlock = useCallback((id: string) => {
    setBlocks((prev) => (prev.length > 1 ? prev.filter((b) => b.id !== id) : prev));
  }, []);

  const handleReset = useCallback(() => {
    setBlocks(DEFAULT_SCHEDULE_BLOCKS);
    setAiSummary(null);
    setSummaryError(null);
  }, []);

  const handleGenerateAiSummary = useCallback(async () => {
    setIsSummarizing(true);
    setSummaryError(null);
    try {
      const res = await apiService.generateExposureSummary(blocks, selectedZone, language);
      setAiSummary(res);
    } catch {
      setSummaryError('AI summary service unavailable right now. Deterministic comparison remains active below.');
    } finally {
      setIsSummarizing(false);
    }
  }, [blocks, selectedZone, language]);

  return (
    <section aria-label="Personal Pollution Exposure Planner" className="flex flex-col gap-6 fade-in">
      {/* Hero Header & Data Freshness Disclosure */}
      <div className="strata-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-950 text-teal-300 border border-teal-500/40">
              Personal Exposure Planner
            </span>
            <span className="text-xs text-slate-400 font-mono-num" data-testid="planner-freshness">
              {plan.dataFreshnessLabel}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-white font-display">
            Daily Routine vs. Recommended Low-Exposure Plan
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Enter your daily commute, outdoor, and indoor blocks for{' '}
            <strong className="text-white">{plan.zoneName}</strong> (AQI{' '}
            <span className="font-mono-num font-bold text-teal-300">{plan.zoneAqi}</span>, PM2.5{' '}
            <span className="font-mono-num">{plan.zonePm25} µg/m³</span>). StrataAir estimates relative
            inhaled dose changes and suggests lower-exposure timings and routes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAiSummary}
            disabled={isSummarizing}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-400 text-slate-950 hover:bg-teal-300 transition-all disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-300"
          >
            {isSummarizing ? 'Synthesizing AI Note…' : 'Get AI Exposure Summary'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700 transition-all"
          >
            Reset Schedule
          </button>
        </div>
      </div>

      {/* Optional AI Summary Banner */}
      {summaryError && (
        <div role="status" className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs">
          {summaryError}
        </div>
      )}
      {aiSummary && (
        <div
          role="region"
          aria-label="AI exposure summary"
          className="strata-card p-4 border-teal-500/40 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-teal-300">
              Exposure Brief ({aiSummary.source === 'gemini' ? 'Gemini AI' : 'Deterministic Engine'})
            </span>
            {aiSummary.fallbackReason && (
              <span className="text-amber-300">{aiSummary.fallbackReason}</span>
            )}
          </div>
          <p className="text-sm text-slate-100 leading-relaxed">{aiSummary.summary}</p>
        </div>
      )}

      {/* Comparison KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="strata-card p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Original Routine Est. Dose
          </span>
          <div className="text-3xl font-extrabold text-rose-400 font-mono-num mt-1" data-testid="original-dose">
            {plan.originalTotalDoseUg} <span className="text-xs font-normal text-slate-400">µg est.</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Modeled across {blocks.length} daily schedule blocks
          </p>
        </div>

        <div className="strata-card p-5 border-teal-500/40">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
            Recommended Routine Est. Dose
          </span>
          <div className="text-3xl font-extrabold text-teal-300 font-mono-num mt-1" data-testid="recommended-dose">
            {plan.recommendedTotalDoseUg} <span className="text-xs font-normal text-slate-400">µg est.</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Using midday dispersion &amp; filtered transit/IAQ
          </p>
        </div>

        <div className="strata-card p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Estimated Relative Reduction
          </span>
          <div className="text-3xl font-extrabold text-sky-300 font-mono-num mt-1" data-testid="relative-reduction">
            -{plan.relativeReductionPercent}%
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Relative model estimate (not a medical guarantee)
          </p>
        </div>
      </div>

      {/* Interactive Schedule Editor */}
      <div className="strata-card p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white font-display">Your Daily Schedule</h3>
            <p className="text-xs text-slate-400">
              Adjust timings, transport modes, or indoor filtration to see live exposure comparisons.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddBlock}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 text-teal-300 border border-teal-500/40 hover:bg-slate-700 transition-all"
          >
            + Add Activity Block
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {blocks.map((block) => (
            <div
              key={block.id}
              className="bg-[#0b1115]/80 border border-slate-800 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-3 flex flex-col gap-1">
                <label htmlFor={`label-${block.id}`} className="text-[11px] text-slate-400 font-semibold">
                  Activity Label
                </label>
                <input
                  id={`label-${block.id}`}
                  type="text"
                  maxLength={60}
                  value={block.label}
                  onChange={(e) => handleUpdateBlock(block.id, { label: e.target.value })}
                  className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-1">
                <label htmlFor={`type-${block.id}`} className="text-[11px] text-slate-400 font-semibold">
                  Category
                </label>
                <select
                  id={`type-${block.id}`}
                  value={block.activityType}
                  onChange={(e) =>
                    handleUpdateBlock(block.id, { activityType: e.target.value as ScheduleActivityType })
                  }
                  className="bg-[#121b22] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
                >
                  {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1">
                <label htmlFor={`mode-${block.id}`} className="text-[11px] text-slate-400 font-semibold">
                  Mode / Environment
                </label>
                <select
                  id={`mode-${block.id}`}
                  value={block.mode}
                  onChange={(e) =>
                    handleUpdateBlock(block.id, { mode: e.target.value as ScheduleEnvironmentMode })
                  }
                  className="bg-[#121b22] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
                >
                  {Object.entries(SCHEDULE_MODE_FACTORS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <label htmlFor={`start-${block.id}`} className="text-[11px] text-slate-400 font-semibold">
                    Start
                  </label>
                  <input
                    id={`start-${block.id}`}
                    type="number"
                    min={0}
                    max={23}
                    value={block.startHour}
                    onChange={(e) =>
                      handleUpdateBlock(block.id, {
                        startHour: Math.max(0, Math.min(23, Number(e.target.value) || 0)),
                      })
                    }
                    className="bg-[#121b22] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={`end-${block.id}`} className="text-[11px] text-slate-400 font-semibold">
                    End
                  </label>
                  <input
                    id={`end-${block.id}`}
                    type="number"
                    min={1}
                    max={24}
                    value={block.endHour}
                    onChange={(e) =>
                      handleUpdateBlock(block.id, {
                        endHour: Math.max(1, Math.min(24, Number(e.target.value) || 1)),
                      })
                    }
                    className="bg-[#121b22] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white font-mono-num"
                  />
                </div>
              </div>

              <div className="md:col-span-2 flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={block.flexibleTiming}
                    onChange={(e) => handleUpdateBlock(block.id, { flexibleTiming: e.target.checked })}
                    className="accent-teal-400"
                  />
                  Flexible
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveBlock(block.id)}
                  disabled={blocks.length <= 1}
                  aria-label={`Remove ${block.label}`}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] text-rose-300 hover:bg-rose-950/50 border border-rose-500/30 disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Original vs Recommended Comparison & Explanations */}
      <div className="strata-card p-6 flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-bold text-white font-display">
            Original vs. Recommended Routine Breakdown
          </h3>
          {plan.suggestedCleanRoute && (
            <p className="text-xs text-teal-300 mt-1">
              Clean Corridor Available: {plan.suggestedCleanRoute.pathLabels.join(' → ')} (
              {plan.suggestedCleanRoute.distanceKm} km)
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-2.5 pr-3">Activity</th>
                <th className="py-2.5 px-3">Original</th>
                <th className="py-2.5 px-3">Recommended</th>
                <th className="py-2.5 px-3 text-right">Est. Dose Change</th>
                <th className="py-2.5 pl-3">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {plan.comparisons.map((row) => (
                <tr key={row.blockId} className="align-top">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-white">{row.label}</div>
                    <div className="text-[11px] text-teal-300 mt-0.5">{row.explanation.action}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{row.explanation.why}</div>
                  </td>
                  <td className="py-3 px-3 text-slate-300">
                    <div className="font-mono-num">{row.originalWindow}</div>
                    <div className="text-[11px] text-slate-400">
                      {SCHEDULE_MODE_FACTORS[row.originalMode].label}
                    </div>
                    <div className="font-mono-num text-rose-300 mt-0.5">{row.originalDoseUg} µg</div>
                  </td>
                  <td className="py-3 px-3 text-slate-200">
                    <div className="font-mono-num">{row.recommendedWindow}</div>
                    <div className="text-[11px] text-teal-300">
                      {SCHEDULE_MODE_FACTORS[row.recommendedMode].label}
                    </div>
                    <div className="font-mono-num text-teal-300 mt-0.5">{row.recommendedDoseUg} µg</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono-num font-bold">
                    <span className={row.relativeChangePercent < 0 ? 'text-teal-300' : 'text-slate-400'}>
                      {row.relativeChangePercent > 0 ? `+${row.relativeChangePercent}%` : `${row.relativeChangePercent}%`}
                    </span>
                  </td>
                  <td className="py-3 pl-3">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-800 text-slate-200 border border-slate-700">
                      {row.explanation.confidence}
                    </span>
                    <p className="text-[10px] text-slate-400 mt-1 max-w-[200px]">
                      {row.explanation.assumptionsAndLimitations}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Documented Assumptions & Non-Medical Disclaimer */}
        <div className="bg-[#0b1115]/90 border border-slate-800 rounded-xl p-4 flex flex-col gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Documented Model Assumptions &amp; Limitations
          </h4>
          <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-1">
            {plan.documentedAssumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <p className="text-[11px] text-amber-300/90 font-medium pt-1 border-t border-slate-800">
            {plan.disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
});

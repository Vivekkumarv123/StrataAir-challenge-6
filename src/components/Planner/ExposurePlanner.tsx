// ============================================================
// src/components/Planner/ExposurePlanner.tsx
// Personal Pollution Exposure Planner orchestrator
// ============================================================

import { memo, useState, useMemo, useCallback } from 'react';
import { useAppContext } from '@/context/AppContext';
import { useExposureRouting } from '@/hooks/useExposureRouting';
import { apiService, type ExposureSummaryResponse } from '@/services/apiService';
import { DEFAULT_SCHEDULE_BLOCKS, buildDeterministicExposurePlan } from '@/lib/compute/exposurePlanner';
import type { ScheduleBlock } from '@/types';
import { ExposureScheduleEditor } from './ExposureScheduleEditor';
import { ExposureComparisonView } from './ExposureComparisonView';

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

  const plan = useMemo(
    () => buildDeterministicExposurePlan(blocks, selectedZone, cleanRoute),
    [blocks, selectedZone, cleanRoute]
  );

  const handleUpdateBlock = useCallback((id: string, patch: Partial<ScheduleBlock>) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const updated = { ...b, ...patch };
        if (updated.endHour <= updated.startHour) updated.endHour = Math.min(24, updated.startHour + 1);
        return updated;
      })
    );
  }, []);

  const handleAddBlock = useCallback(() => {
    setBlocks((prev) => [
      ...prev,
      {
        id: `blk-${Date.now()}`,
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
      setAiSummary(await apiService.generateExposureSummary(blocks, selectedZone, language));
    } catch {
      setSummaryError('AI summary service unavailable right now. Deterministic comparison remains active below.');
    } finally {
      setIsSummarizing(false);
    }
  }, [blocks, selectedZone, language]);

  return (
    <section aria-label="Personal Pollution Exposure Planner" className="flex flex-col gap-6 fade-in">
      <div className="strata-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              Personal Exposure Planner
            </span>
            <span className="text-xs text-slate-600 font-mono-num" data-testid="planner-freshness">
              {plan.dataFreshnessLabel}
            </span>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-display">
            Daily Routine vs. Recommended Low-Exposure Plan
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Enter your daily commute, outdoor, and indoor blocks for{' '}
            <strong className="text-slate-900">{plan.zoneName}</strong> (AQI{' '}
            <span className="font-mono-num font-bold text-teal-700">{plan.zoneAqi}</span>, PM2.5{' '}
            <span className="font-mono-num">{plan.zonePm25} µg/m³</span>). StrataAir estimates relative
            inhaled dose changes and suggests lower-exposure timings and routes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAiSummary}
            disabled={isSummarizing}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 transition-all disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            {isSummarizing ? 'Synthesizing AI Note…' : 'Get AI Exposure Summary'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition-all"
          >
            Reset Schedule
          </button>
        </div>
      </div>

      {summaryError && (
        <div role="status" className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs">
          {summaryError}
        </div>
      )}
      {aiSummary && (
        <div role="region" aria-label="AI exposure summary" className="strata-card p-4 border-teal-300 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold uppercase tracking-wider text-teal-800">
              Exposure Brief ({aiSummary.source === 'gemini' ? 'Gemini AI' : 'Deterministic Engine'})
            </span>
            {aiSummary.fallbackReason && <span className="text-amber-700">{aiSummary.fallbackReason}</span>}
          </div>
          <p className="text-sm text-slate-800 leading-relaxed">{aiSummary.summary}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="strata-card p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Original Routine Est. Dose</span>
          <div className="text-3xl font-extrabold text-rose-700 font-mono-num mt-1" data-testid="original-dose">
            {plan.originalTotalDoseUg} <span className="text-xs font-normal text-slate-500">µg est.</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-1">Modeled across {blocks.length} daily schedule blocks</p>
        </div>
        <div className="strata-card p-5 border-teal-300">
          <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">Recommended Routine Est. Dose</span>
          <div className="text-3xl font-extrabold text-teal-700 font-mono-num mt-1" data-testid="recommended-dose">
            {plan.recommendedTotalDoseUg} <span className="text-xs font-normal text-slate-500">µg est.</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-1">Using midday dispersion &amp; filtered transit/IAQ</p>
        </div>
        <div className="strata-card p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800">Estimated Relative Reduction</span>
          <div className="text-3xl font-extrabold text-sky-700 font-mono-num mt-1" data-testid="relative-reduction">
            -{plan.relativeReductionPercent}%
          </div>
          <p className="text-[11px] text-slate-600 mt-1">Relative model estimate (not a medical guarantee)</p>
        </div>
      </div>

      <ExposureScheduleEditor
        blocks={blocks}
        onUpdateBlock={handleUpdateBlock}
        onAddBlock={handleAddBlock}
        onRemoveBlock={handleRemoveBlock}
      />

      <ExposureComparisonView plan={plan} />
    </section>
  );
});

// ============================================================
// src/components/Planner/ExposureComparisonView.tsx
// Original vs. Recommended routine comparison table & assumptions
// ============================================================

import { memo } from 'react';
import { SCHEDULE_MODE_FACTORS } from '@/lib/compute/exposurePlanner';
import type { ExposurePlanResult } from '@/types';

interface ExposureComparisonViewProps {
  plan: ExposurePlanResult;
}

export const ExposureComparisonView = memo(function ExposureComparisonView({ plan }: ExposureComparisonViewProps) {
  return (
    <div className="strata-card p-6 flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-bold text-slate-900 font-display">
          Original vs. Recommended Routine Breakdown
        </h3>
        {plan.suggestedCleanRoute && (
          <p className="text-xs text-teal-700 font-medium mt-1">
            Clean Corridor Available: {plan.suggestedCleanRoute.pathLabels.join(' → ')} (
            {plan.suggestedCleanRoute.distanceKm} km)
          </p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
              <th className="py-2.5 pr-3">Activity</th>
              <th className="py-2.5 px-3">Original</th>
              <th className="py-2.5 px-3">Recommended</th>
              <th className="py-2.5 px-3 text-right">Est. Dose Change</th>
              <th className="py-2.5 pl-3">Confidence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {plan.comparisons.map((row) => (
              <tr key={row.blockId} className="align-top">
                <td className="py-3 pr-3">
                  <div className="font-bold text-slate-900">{row.label}</div>
                  <div className="text-[11px] text-teal-700 font-medium mt-0.5">{row.explanation.action}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{row.explanation.why}</div>
                </td>
                <td className="py-3 px-3 text-slate-700">
                  <div className="font-mono-num">{row.originalWindow}</div>
                  <div className="text-[11px] text-slate-500">{SCHEDULE_MODE_FACTORS[row.originalMode].label}</div>
                  <div className="font-mono-num text-rose-700 font-semibold mt-0.5">{row.originalDoseUg} µg</div>
                </td>
                <td className="py-3 px-3 text-slate-800">
                  <div className="font-mono-num">{row.recommendedWindow}</div>
                  <div className="text-[11px] text-teal-700 font-medium">{SCHEDULE_MODE_FACTORS[row.recommendedMode].label}</div>
                  <div className="font-mono-num text-teal-700 font-bold mt-0.5">{row.recommendedDoseUg} µg</div>
                </td>
                <td className="py-3 px-3 text-right font-mono-num font-bold">
                  <span className={row.relativeChangePercent < 0 ? 'text-teal-700' : 'text-slate-600'}>
                    {row.relativeChangePercent > 0 ? `+${row.relativeChangePercent}%` : `${row.relativeChangePercent}%`}
                  </span>
                </td>
                <td className="py-3 pl-3">
                  <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-800 border border-slate-300">
                    {row.explanation.confidence}
                  </span>
                  <p className="text-[10px] text-slate-600 mt-1 max-w-[200px]">
                    {row.explanation.assumptionsAndLimitations}
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Documented Model Assumptions &amp; Limitations
        </h4>
        <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-1">
          {plan.documentedAssumptions.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
        </ul>
        <p className="text-[11px] text-amber-800 font-medium pt-1 border-t border-slate-200">
          {plan.disclaimer}
        </p>
      </div>
    </div>
  );
});

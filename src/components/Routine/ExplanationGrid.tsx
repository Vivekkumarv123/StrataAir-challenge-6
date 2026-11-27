// ============================================================
// src/components/Routine/ExplanationGrid.tsx
// Structured recommendation rationale, assumptions, and confidence cards
// ============================================================

import { memo } from 'react';
import type { RecommendationExplanation } from '@/types';

interface ExplanationGridProps {
  explanations: RecommendationExplanation[];
}

export const ExplanationGrid = memo(function ExplanationGrid({ explanations }: ExplanationGridProps) {
  if (!explanations || explanations.length === 0) return null;

  return (
    <div className="strata-card p-6 flex flex-col gap-4">
      <h3 className="text-base font-bold text-slate-900 font-display">
        Personalized Rationale, Assumptions &amp; Confidence
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {explanations.map((exp, idx) => (
          <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                Confidence: {exp.confidence}
              </span>
            </div>
            <h4 className="text-sm font-bold text-slate-900 leading-snug">{exp.action}</h4>
            <p className="text-xs text-slate-700 leading-relaxed">{exp.why}</p>
            <p className="text-xs text-teal-700 font-medium leading-relaxed">{exp.exposureOrEmissionImpact}</p>
            <p className="text-[11px] text-slate-600 pt-2 border-t border-slate-200">
              <strong>Assumptions:</strong> {exp.assumptionsAndLimitations}
            </p>
            <p className="text-[10px] text-slate-500">{exp.confidenceReason}</p>
          </div>
        ))}
      </div>
    </div>
  );
});

// ============================================================
// src/components/Routine/PersonalizationControls.tsx
// Household, commute, ventilation, budget, and outdoor goal inputs
// ============================================================

import { memo } from 'react';
import type { PersonalizationContext } from '@/types';

interface PersonalizationControlsProps {
  value: PersonalizationContext;
  onChange: (updater: (prev: PersonalizationContext) => PersonalizationContext) => void;
}

export const PersonalizationControls = memo(function PersonalizationControls({
  value,
  onChange,
}: PersonalizationControlsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="ctx-household" className="text-[11px] font-semibold text-slate-600">
          Household
        </label>
        <select
          id="ctx-household"
          value={value.householdComposition}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              householdComposition: e.target.value as PersonalizationContext['householdComposition'],
            }))
          }
          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
        >
          <option value="solo">Solo Adult</option>
          <option value="young-children">Young Children</option>
          <option value="elderly-care">Elderly Care</option>
          <option value="multi-generational">Multi-Generational</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ctx-commute" className="text-[11px] font-semibold text-slate-600">
          Commute Pattern
        </label>
        <select
          id="ctx-commute"
          value={value.commutePattern}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              commutePattern: e.target.value as PersonalizationContext['commutePattern'],
            }))
          }
          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
        >
          <option value="public-transit">Public Transit / Metro</option>
          <option value="walking-cycling">Walking / Cycling</option>
          <option value="private-vehicle">Private Vehicle</option>
          <option value="work-from-home">Work From Home</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ctx-ventilation" className="text-[11px] font-semibold text-slate-600">
          Indoor Environment
        </label>
        <select
          id="ctx-ventilation"
          value={value.indoorVentilation}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              indoorVentilation: e.target.value as PersonalizationContext['indoorVentilation'],
            }))
          }
          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
        >
          <option value="natural-windows">Natural Windows</option>
          <option value="sealed-hepa">Sealed + HEPA Purifier</option>
          <option value="mixed-ac">Mixed AC / Split</option>
          <option value="basic-fan">Basic Ceiling Fan</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ctx-budget" className="text-[11px] font-semibold text-slate-600">
          Budget Preference
        </label>
        <select
          id="ctx-budget"
          value={value.budgetLevel}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              budgetLevel: e.target.value as PersonalizationContext['budgetLevel'],
            }))
          }
          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
        >
          <option value="low-cost-diy">Low-Cost / DIY</option>
          <option value="moderate">Moderate</option>
          <option value="flexible">Flexible</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="ctx-exercise" className="text-[11px] font-semibold text-slate-600">
          Outdoor Goal (min/day)
        </label>
        <input
          id="ctx-exercise"
          type="number"
          min={0}
          max={180}
          value={value.outdoorExerciseMinutes}
          onChange={(e) =>
            onChange((p) => ({
              ...p,
              outdoorExerciseMinutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
            }))
          }
          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-mono-num"
        />
      </div>
    </div>
  );
});

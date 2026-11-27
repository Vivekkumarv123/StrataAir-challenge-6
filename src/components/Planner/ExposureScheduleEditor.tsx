// ============================================================
// src/components/Planner/ExposureScheduleEditor.tsx
// Interactive daily schedule block editor for ExposurePlanner
// ============================================================

import { memo } from 'react';
import { SCHEDULE_MODE_FACTORS } from '@/lib/compute/exposurePlanner';
import type { ScheduleBlock, ScheduleActivityType, ScheduleEnvironmentMode } from '@/types';

const ACTIVITY_LABELS: Record<ScheduleActivityType, string> = {
  commute: 'Commute',
  'outdoor-activity': 'Outdoor Activity',
  'indoor-home': 'Indoor (Home)',
  'indoor-work': 'Indoor (Work / School)',
};

interface ExposureScheduleEditorProps {
  blocks: ScheduleBlock[];
  onUpdateBlock: (id: string, patch: Partial<ScheduleBlock>) => void;
  onAddBlock: () => void;
  onRemoveBlock: (id: string) => void;
}

export const ExposureScheduleEditor = memo(function ExposureScheduleEditor({
  blocks,
  onUpdateBlock,
  onAddBlock,
  onRemoveBlock,
}: ExposureScheduleEditorProps) {
  return (
    <div className="strata-card p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-slate-900 font-display">Your Daily Schedule</h3>
          <p className="text-xs text-slate-600">
            Adjust timings, transport modes, or indoor filtration to see live exposure comparisons.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddBlock}
          className="px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-50 text-teal-800 border border-teal-300 hover:bg-teal-100 transition-all"
        >
          + Add Activity Block
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {blocks.map((block) => (
          <div
            key={block.id}
            className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor={`label-${block.id}`} className="text-[11px] text-slate-600 font-semibold">
                Activity Label
              </label>
              <input
                id={`label-${block.id}`}
                type="text"
                maxLength={60}
                value={block.label}
                onChange={(e) => onUpdateBlock(block.id, { label: e.target.value })}
                className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor={`type-${block.id}`} className="text-[11px] text-slate-600 font-semibold">
                Category
              </label>
              <select
                id={`type-${block.id}`}
                value={block.activityType}
                onChange={(e) => onUpdateBlock(block.id, { activityType: e.target.value as ScheduleActivityType })}
                className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {Object.entries(ACTIVITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor={`mode-${block.id}`} className="text-[11px] text-slate-600 font-semibold">
                Mode / Environment
              </label>
              <select
                id={`mode-${block.id}`}
                value={block.mode}
                onChange={(e) => onUpdateBlock(block.id, { mode: e.target.value as ScheduleEnvironmentMode })}
                className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {Object.entries(SCHEDULE_MODE_FACTORS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor={`start-${block.id}`} className="text-[11px] text-slate-600 font-semibold">Start</label>
                <input
                  id={`start-${block.id}`}
                  type="number"
                  min={0}
                  max={23}
                  value={block.startHour}
                  onChange={(e) => onUpdateBlock(block.id, { startHour: Math.max(0, Math.min(23, Number(e.target.value) || 0)) })}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono-num"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`end-${block.id}`} className="text-[11px] text-slate-600 font-semibold">End</label>
                <input
                  id={`end-${block.id}`}
                  type="number"
                  min={1}
                  max={24}
                  value={block.endHour}
                  onChange={(e) => onUpdateBlock(block.id, { endHour: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })}
                  className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-mono-num"
                />
              </div>
            </div>

            <div className="md:col-span-2 flex items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={block.flexibleTiming}
                  onChange={(e) => onUpdateBlock(block.id, { flexibleTiming: e.target.checked })}
                  className="accent-teal-600"
                />
                Flexible
              </label>
              <button
                type="button"
                onClick={() => onRemoveBlock(block.id)}
                disabled={blocks.length <= 1}
                aria-label={`Remove ${block.label}`}
                className="px-2.5 py-1.5 rounded-lg text-[11px] text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

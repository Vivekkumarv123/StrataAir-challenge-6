// ============================================================
// src/lib/compute/exposureConstants.ts
// Documented ventilation, penetration, and default schedule constants
// ============================================================

import type { ScheduleBlock, ScheduleEnvironmentMode } from '@/types';

export interface ModeFactor {
  ventilationM3H: number;
  penetrationFactor: number;
  label: string;
}

export const SCHEDULE_MODE_FACTORS: Record<ScheduleEnvironmentMode, ModeFactor> = {
  walking: { ventilationM3H: 1.2, penetrationFactor: 1.0, label: 'Unshielded Walking' },
  cycling: { ventilationM3H: 2.2, penetrationFactor: 1.0, label: 'Outdoor Cycling' },
  metro: { ventilationM3H: 0.7, penetrationFactor: 0.25, label: 'Underground Metro' },
  'diesel-bus': { ventilationM3H: 0.7, penetrationFactor: 0.85, label: 'Diesel Bus' },
  'electric-bus': { ventilationM3H: 0.7, penetrationFactor: 0.65, label: 'Electric Bus' },
  'ev-car': { ventilationM3H: 0.6, penetrationFactor: 0.2, label: 'HEPA-Filtered EV' },
  'gas-car': { ventilationM3H: 0.6, penetrationFactor: 0.55, label: 'Gasoline Car' },
  'indoor-unfiltered': { ventilationM3H: 0.5, penetrationFactor: 0.65, label: 'Indoor (Unfiltered)' },
  'indoor-hepa': { ventilationM3H: 0.5, penetrationFactor: 0.2, label: 'Indoor (HEPA / DIY Box)' },
};

export const DEFAULT_SCHEDULE_BLOCKS: ScheduleBlock[] = [
  {
    id: 'blk-morning-commute',
    label: 'Morning Commute',
    startHour: 8,
    endHour: 9,
    activityType: 'commute',
    mode: 'diesel-bus',
    flexibleTiming: false,
  },
  {
    id: 'blk-work-indoor',
    label: 'Work / Study Indoors',
    startHour: 9,
    endHour: 13,
    activityType: 'indoor-work',
    mode: 'indoor-unfiltered',
    flexibleTiming: false,
  },
  {
    id: 'blk-outdoor-errand',
    label: 'Outdoor Walk / Errands',
    startHour: 18,
    endHour: 19,
    activityType: 'outdoor-activity',
    mode: 'walking',
    flexibleTiming: true,
  },
  {
    id: 'blk-evening-commute',
    label: 'Evening Commute',
    startHour: 17,
    endHour: 18,
    activityType: 'commute',
    mode: 'walking',
    flexibleTiming: false,
  },
  {
    id: 'blk-evening-home',
    label: 'Evening Home Time',
    startHour: 19,
    endHour: 22,
    activityType: 'indoor-home',
    mode: 'indoor-unfiltered',
    flexibleTiming: false,
  },
];

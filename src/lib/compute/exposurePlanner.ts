// ============================================================
// src/lib/compute/exposurePlanner.ts
// Deterministic Personal Pollution Exposure Planner engine
// ============================================================

import type {
  UrbanZone,
  ScheduleBlock,
  ScheduleEnvironmentMode,
  ExposureComparisonRow,
  ExposurePlanResult,
} from '@/types';
import { assertFiniteNumber } from './asserts';
import { SCHEDULE_MODE_FACTORS, DEFAULT_SCHEDULE_BLOCKS } from './exposureConstants';

export { SCHEDULE_MODE_FACTORS, DEFAULT_SCHEDULE_BLOCKS };

export function formatDataFreshness(lastUpdatedMs: number, nowMs = Date.now()): {
  label: string;
  ageMinutes: number;
} {
  const ageMinutes = Math.max(0, Math.round((nowMs - lastUpdatedMs) / 60000));
  if (ageMinutes < 1) {
    return { label: 'Updated < 1 min ago (Simulated local telemetry)', ageMinutes: 0 };
  }
  if (ageMinutes < 60) {
    return { label: `Updated ${ageMinutes} min ago (Simulated local telemetry)`, ageMinutes };
  }
  const hours = Math.round(ageMinutes / 60);
  return { label: `Updated ${hours}h ago (Stale — consider refreshing)`, ageMinutes };
}

export function getDiurnalMultiplier(hour: number, inversionRisk: boolean): number {
  if (hour >= 6 && hour <= 10) return inversionRisk ? 1.15 : 1.0;
  if (hour >= 12 && hour <= 16) return 0.7;
  if (hour >= 17 && hour <= 20) return 1.05;
  return 0.9;
}

export function formatHourRange(startHour: number, endHour: number): string {
  const s = `${Math.max(0, Math.min(23, Math.floor(startHour))).toString().padStart(2, '0')}:00`;
  const e = `${Math.max(1, Math.min(24, Math.floor(endHour))).toString().padStart(2, '0')}:00`;
  return `${s}–${e}`;
}

export function calculateBlockDoseUg(block: ScheduleBlock, zone: UrbanZone): number {
  assertFiniteNumber(zone.pm25, 'pm25');
  const durationHours = Math.max(0.5, block.endHour - block.startHour);
  const midHour = (block.startHour + block.endHour) / 2;
  const diurnal = getDiurnalMultiplier(midHour, zone.inversionRisk);
  const factor = SCHEDULE_MODE_FACTORS[block.mode] || SCHEDULE_MODE_FACTORS['indoor-unfiltered'];
  return Math.round(durationHours * zone.pm25 * diurnal * factor.penetrationFactor * factor.ventilationM3H * 10) / 10;
}

function recommendBlockAdjustment(
  block: ScheduleBlock,
  zone: UrbanZone,
  ageMinutes: number,
  cleanRoute?: { pathLabels: string[]; distanceKm: number; exposureCost: number }
): {
  recommendedStartHour: number;
  recommendedEndHour: number;
  recommendedMode: ScheduleEnvironmentMode;
  action: string;
  why: string;
  impactNote: string;
} {
  const duration = Math.max(1, block.endHour - block.startHour);
  const highPollution = zone.aqi > 120 || zone.inversionRisk;

  if (block.activityType === 'outdoor-activity' && block.flexibleTiming && highPollution) {
    const isAlreadyMidday = block.startHour >= 12 && block.endHour <= 16;
    const recStart = isAlreadyMidday ? block.startHour : 13;
    const recEnd = Math.min(16, recStart + duration);
    const recMode: ScheduleEnvironmentMode = zone.aqi > 200 ? 'indoor-hepa' : block.mode;
    return {
      recommendedStartHour: recStart,
      recommendedEndHour: recEnd,
      recommendedMode: recMode,
      action:
        recMode === 'indoor-hepa'
          ? `Move "${block.label}" indoors with HEPA/DIY filtration`
          : `Shift "${block.label}" to midday window (${formatHourRange(recStart, recEnd)})`,
      why:
        recMode === 'indoor-hepa'
          ? `Zone AQI (${zone.aqi}) is in a severe range; unshielded outdoor activity elevates inhaled PM2.5.`
          : 'Midday solar convection (13:00–16:00) weakens thermal inversions and disperses surface PM2.5.',
      impactNote: 'Lowers estimated inhaled PM2.5 dose by avoiding peak stagnation hours.',
    };
  }

  if (block.activityType === 'commute' && ['walking', 'cycling', 'diesel-bus', 'gas-car'].includes(block.mode) && highPollution) {
    const routeHint = cleanRoute && cleanRoute.pathLabels.length > 1
      ? ` via clean corridor (${cleanRoute.pathLabels.join(' → ')})`
      : '';
    return {
      recommendedStartHour: block.startHour,
      recommendedEndHour: block.endHour,
      recommendedMode: 'metro',
      action: `Switch "${block.label}" to Underground Metro${routeHint}`,
      why: `Surface corridors during AQI ${zone.aqi} expose travelers to traffic emissions; underground metro reduces ambient PM2.5 penetration.`,
      impactNote: 'Reduces estimated commute PM2.5 dose and avoids tailpipe NO2/CO hotspots.',
    };
  }

  if ((block.activityType === 'indoor-home' || block.activityType === 'indoor-work') && block.mode === 'indoor-unfiltered' && highPollution) {
    return {
      recommendedStartHour: block.startHour,
      recommendedEndHour: block.endHour,
      recommendedMode: 'indoor-hepa',
      action: `Use HEPA or DIY Corsi-Rosenthal filtration during "${block.label}"`,
      why: `Outdoor PM2.5 (${zone.pm25} µg/m³) infiltrates unfiltered rooms; continuous 4 ACH filtration lowers indoor particulate concentration.`,
      impactNote: 'Substantially reduces resting indoor PM2.5 inhalation without requiring outdoor schedule changes.',
    };
  }

  const confidenceSuffix = ageMinutes > 60 ? ' (verify current local AQI)' : '';
  return {
    recommendedStartHour: block.startHour,
    recommendedEndHour: block.endHour,
    recommendedMode: block.mode,
    action: `Keep "${block.label}" as scheduled${confidenceSuffix}`,
    why: `Current timing and mode (${SCHEDULE_MODE_FACTORS[block.mode].label}) already align with lower-exposure practices.`,
    impactNote: 'Maintains baseline exposure; use a well-fitted N95/FFP2 respirator if stepping outdoors during spikes.',
  };
}

export function buildDeterministicExposurePlan(
  blocks: ScheduleBlock[],
  zone: UrbanZone,
  cleanRoute?: { pathLabels: string[]; distanceKm: number; exposureCost: number }
): ExposurePlanResult {
  const safeBlocks = blocks.length > 0 ? blocks : DEFAULT_SCHEDULE_BLOCKS;
  const freshness = formatDataFreshness(zone.lastUpdated);
  const confidence: 'moderate' | 'low' = freshness.ageMinutes <= 15 ? 'moderate' : 'low';
  const confidenceReason =
    freshness.ageMinutes <= 15
      ? 'Moderate confidence: based on deterministic ventilation/filtration equations and current zone telemetry, though indoor sealing varies.'
      : 'Low confidence: zone telemetry is over 15 minutes old; verify local station readings before acting.';

  const comparisons: ExposureComparisonRow[] = safeBlocks.map((block) => {
    const originalDoseUg = calculateBlockDoseUg(block, zone);
    const rec = recommendBlockAdjustment(block, zone, freshness.ageMinutes, cleanRoute);
    const recommendedDoseUg = calculateBlockDoseUg(
      { ...block, startHour: rec.recommendedStartHour, endHour: rec.recommendedEndHour, mode: rec.recommendedMode },
      zone
    );
    const relativeChangePercent =
      originalDoseUg > 0 ? Math.round(((recommendedDoseUg - originalDoseUg) / originalDoseUg) * 100) : 0;

    return {
      blockId: block.id,
      label: block.label,
      originalWindow: formatHourRange(block.startHour, block.endHour),
      recommendedWindow: formatHourRange(rec.recommendedStartHour, rec.recommendedEndHour),
      originalMode: block.mode,
      recommendedMode: rec.recommendedMode,
      originalDoseUg,
      recommendedDoseUg,
      relativeChangePercent,
      explanation: {
        action: rec.action,
        why: rec.why,
        exposureOrEmissionImpact: rec.impactNote,
        assumptionsAndLimitations:
          'Assumes average adult ventilation rates (0.5–2.2 m³/h), typical metro/HEPA penetration factors (0.20–0.25), and uniform zone PM2.5.',
        confidence,
        confidenceReason,
      },
    };
  });

  const originalTotalDoseUg = Math.round(comparisons.reduce((acc, r) => acc + r.originalDoseUg, 0) * 10) / 10;
  const recommendedTotalDoseUg = Math.round(comparisons.reduce((acc, r) => acc + r.recommendedDoseUg, 0) * 10) / 10;
  const relativeReductionPercent =
    originalTotalDoseUg > 0
      ? Math.max(0, Math.round(((originalTotalDoseUg - recommendedTotalDoseUg) / originalTotalDoseUg) * 100))
      : 0;

  return {
    generatedAt: Date.now(),
    zoneName: zone.zoneName,
    zoneAqi: zone.aqi,
    zonePm25: zone.pm25,
    dataFreshnessLabel: freshness.label,
    isSimulatedData: true,
    source: 'deterministic',
    originalTotalDoseUg,
    recommendedTotalDoseUg,
    relativeReductionPercent,
    suggestedCleanRoute: cleanRoute,
    comparisons,
    documentedAssumptions: [
      'Ventilation rates: resting indoor 0.5 m³/h, transit 0.6–0.7 m³/h, walking 1.2 m³/h, cycling 2.2 m³/h.',
      'Filtration/penetration factors: HEPA indoor 0.20, underground metro 0.25, unfiltered indoor 0.65, outdoor unshielded 1.00.',
      'Diurnal dispersion factors: morning inversion 1.15×, midday convection (12:00–16:00) 0.70×, evening peak 1.05×.',
      'Zone telemetry uses simulated/local station values; actual street-level concentrations vary by micro-environment.',
    ],
    disclaimer:
      'Estimates reflect relative exposure changes under documented modeling assumptions and are not medical advice or guaranteed health protection.',
  };
}

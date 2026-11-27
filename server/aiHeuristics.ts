// ============================================================
// server/aiHeuristics.ts
// Deterministic heuristic routine & explanation builders
// ============================================================

import type {
  ValidatedPersona,
  ValidatedZone,
  ValidatedPersonalizationContext,
} from './validators';

export interface ExplanationItem {
  action: string;
  why: string;
  exposureOrEmissionImpact: string;
  assumptionsAndLimitations: string;
  confidence: 'high' | 'moderate' | 'low';
  confidenceReason: string;
}

export function formatFreshness(minutes: number): string {
  if (minutes <= 1) return 'Telemetry updated < 1 min ago (simulated local station)';
  if (minutes < 60) return `Telemetry updated ${minutes} min ago`;
  return `Telemetry updated ${Math.round(minutes / 60)}h ago (stale — verify local readings)`;
}

export function buildHourlySlots(
  persona: ValidatedPersona,
  zone: ValidatedZone,
  ctx?: ValidatedPersonalizationContext
) {
  const isHighRisk =
    persona.sensitivityLevel === 'high' ||
    zone.aqi > 150 ||
    ctx?.householdComposition === 'young-children' ||
    ctx?.householdComposition === 'elderly-care' ||
    ctx?.householdComposition === 'multi-generational';
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;
  const hasHepa = ctx?.indoorVentilation === 'sealed-hepa';

  return [7, 8, 9, 12, 14, 17, 19, 21].map((h) => {
    const isMorningInversion = h >= 7 && h <= 10 && zone.inversionRisk;
    const isMiddaySafe = h >= safeStart && h <= safeEnd;

    let recommendation: 'safe-outdoor' | 'moderate-caution' | 'indoor-only' | 'mask-required' = 'moderate-caution';
    let activity = 'Indoor productive work / rest';
    let healthNote = hasHepa
      ? 'Maintain sealed HEPA filtration (4 ACH) and avoid opening street-facing windows.'
      : 'Keep windows closed during peak stagnation; consider a low-cost Corsi-Rosenthal DIY box.';

    if (isMorningInversion) {
      recommendation = 'indoor-only';
      activity = hasHepa ? 'Indoor routine with HEPA active' : 'Low-exertion indoor routine (drafts sealed)';
      healthNote = `Morning inversion risk with AQI ${zone.aqi}. Surface particulate trapping increases alveolar deposition.`;
    } else if (isMiddaySafe && zone.aqi < 200) {
      recommendation = isHighRisk ? 'moderate-caution' : 'safe-outdoor';
      activity = isHighRisk
        ? `Brief outdoor window (${ctx?.outdoorExerciseMinutes ?? 20} min max) with N95`
        : 'Preferred outdoor errands / light exercise window';
      healthNote = 'Solar convection typically improves vertical mixing during midday hours.';
    } else if (h >= 17) {
      recommendation = isHighRisk ? 'indoor-only' : 'mask-required';
      activity = ctx?.commutePattern === 'public-transit'
        ? 'Evening commute via underground metro / enclosed transit'
        : 'Evening indoor recreation & meal preparation';
      healthNote = 'Evening traffic and cooling air elevate ground-level PM2.5 and NO2.';
    }

    return {
      hour: h,
      timeLabel: `${h.toString().padStart(2, '0')}:00`,
      activity,
      recommendation,
      predictedAQI: Math.max(30, Math.round(isMorningInversion ? zone.aqi * 1.15 : isMiddaySafe ? zone.aqi * 0.7 : zone.aqi)),
      smogDispersionFactor: isMiddaySafe ? 0.85 : 0.35,
      inversionLikelihood: isMorningInversion ? 'high' : isMiddaySafe ? 'low' : 'moderate',
      healthImpactNotes: healthNote,
      environmentalOffsetNotes:
        ctx?.commutePattern === 'private-vehicle'
          ? 'Combining trips or shifting to electric transit avoids ~1.8 kg CO2.'
          : 'Public/active clean-corridor transit avoids ~1.8 kg CO2.',
    };
  });
}

export function buildExplanations(
  persona: ValidatedPersona,
  zone: ValidatedZone,
  ctx?: ValidatedPersonalizationContext
): ExplanationItem[] {
  const freshnessMin = ctx?.dataFreshnessMinutes ?? 1;
  const confidence: 'high' | 'moderate' | 'low' = freshnessMin <= 15 ? 'moderate' : 'low';
  const confidenceReason =
    freshnessMin <= 15
      ? 'Moderate confidence: grounded in current zone telemetry and deterministic atmospheric dispersion rules, but indoor sealing varies.'
      : 'Low confidence: zone telemetry is older than 15 minutes; check updated local readings before making outdoor plans.';

  const budgetAction =
    ctx?.budgetLevel === 'low-cost-diy'
      ? 'Build a $40 DIY Corsi-Rosenthal MERV-13 box fan filter and seal door gaps with weatherstripping.'
      : 'Run a CADR-sized HEPA purifier continuously at 4 ACH in primary living/sleeping rooms.';

  return [
    {
      action: `Schedule outdoor tasks between ${zone.inversionRisk ? '13:00 and 16:00' : '11:00 and 17:00'}`,
      why: `${zone.zoneName} reports AQI ${zone.aqi} (PM2.5: ${zone.pm25} µg/m³) with ${zone.inversionRisk ? 'active thermal inversion trapping' : 'moderate mixing'}.`,
      exposureOrEmissionImpact: 'May reduce relative outdoor PM2.5 inhalation compared to early morning or evening rush hours.',
      assumptionsAndLimitations: 'Assumes typical diurnal boundary-layer warming; sudden plumes or wind shifts can alter local levels.',
      confidence,
      confidenceReason,
    },
    {
      action: budgetAction,
      why: `Tailored for ${ctx?.householdComposition ?? 'household'} (${persona.name}) with "${ctx?.indoorVentilation ?? 'natural-windows'}" ventilation and "${ctx?.budgetLevel ?? 'low-cost-diy'}" budget.`,
      exposureOrEmissionImpact: 'Reduces indoor fine particulate infiltration during high-AQI episodes without expensive renovations.',
      assumptionsAndLimitations: 'Actual indoor reduction depends on room volume, door/window sealing, and filter seating.',
      confidence,
      confidenceReason,
    },
    {
      action:
        ctx?.commutePattern === 'walking-cycling'
          ? 'Use clean-corridor park/side-street routes and an N95/FFP2 respirator during AQI > 100.'
          : 'Prioritize underground metro or filtered transit over unshielded roadside waiting.',
      why: `Commute pattern is "${ctx?.commutePattern ?? 'public-transit'}" while NO2 is ${zone.no2} ppb and PM2.5 is ${zone.pm25} µg/m³.`,
      exposureOrEmissionImpact: 'Lowers peak roadside particulate and tailpipe NO2 exposure; shifting from private cars also cuts CO2 emissions.',
      assumptionsAndLimitations: 'Estimated reductions are relative and not a guarantee of medical protection.',
      confidence,
      confidenceReason,
    },
  ];
}

export function generateHeuristicRoutine(
  persona: ValidatedPersona,
  zone: ValidatedZone,
  language: string,
  ctx?: ValidatedPersonalizationContext,
  fallbackReason?: string
) {
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const safeStart = zone.inversionRisk ? 13 : 11;
  const safeEnd = zone.inversionRisk ? 16 : 17;
  const freshnessMin = ctx?.dataFreshnessMinutes ?? 1;

  return {
    generatedAt: Date.now(),
    persona: persona.name,
    language,
    source: 'heuristic-fallback' as const,
    fallbackReason,
    dataFreshnessLabel: formatFreshness(freshnessMin),
    optimalOutdoorWindow: {
      startHour: safeStart,
      endHour: safeEnd,
      rationale: `Thermal solar convection typically weakens morning inversion caps between ${safeStart}:00 and ${safeEnd}:00 in ${zone.zoneName}.`,
    },
    hourlySchedule: buildHourlySlots(persona, zone, ctx),
    totalExposureScore: Math.round(zone.pm25 * (isHighRisk ? 2.1 : 4.5)),
    carbonOffsetKg: ctx?.commutePattern === 'private-vehicle' ? 1.2 : 3.4,
    generalAdvice: [
      ctx?.budgetLevel === 'low-cost-diy'
        ? 'Use a DIY Corsi-Rosenthal box fan (MERV-13 filters) for low-cost indoor particulate removal.'
        : 'Equip bedrooms with CADR-rated HEPA purification targeting 4 ACH.',
      'Avoid cross-ventilating rooms during early morning calm winds (06:00–10:00).',
      'Use a well-fitted N95/FFP2 respirator outdoors when AQI exceeds 150; cloth masks do not filter PM2.5.',
      'Check in on elderly neighbors or family members with respiratory conditions during inversion alerts.',
    ],
    explanations: buildExplanations(persona, zone, ctx),
  };
}

// ============================================================
// server/aiService.ts
// Server-side Gemini 3.1 Flash Lite gateway with strict schema validation
// and deterministic, transparent heuristic fallback
// ============================================================

import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  isFiniteNumber,
  sanitizeText,
  type ValidatedPersona,
  type ValidatedZone,
  type ValidatedPersonalizationContext,
  type ValidatedScheduleBlock,
} from './validators';

let cachedClient: GoogleGenerativeAI | null = null;
let cachedKey = '';

function getAiClient(): GoogleGenerativeAI | null {
  if (process.env.NODE_ENV === 'test') return null;
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenerativeAI(key);
    cachedKey = key;
  }
  return cachedClient;
}

export interface ExplanationItem {
  action: string;
  why: string;
  exposureOrEmissionImpact: string;
  assumptionsAndLimitations: string;
  confidence: 'high' | 'moderate' | 'low';
  confidenceReason: string;
}

const GEMINI_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'] as const;

export async function generateWithModelFallback(
  client: GoogleGenerativeAI,
  prompt: string,
  models: readonly string[] = GEMINI_MODELS
): Promise<string> {
  let lastError: unknown;
  for (const modelName of models) {
    try {
      const model = client.getGenerativeModel({ model: modelName });
      const res = await model.generateContent(prompt);
      const text = res.response.text();
      if (text) return text;
    } catch (err) {
      lastError = err;
      console.warn(`[AI GATEWAY LOG] Model ${modelName} failed, trying next fallback:`, err);
    }
  }
  throw lastError ?? new Error('All Gemini models failed to return content');
}

function formatFreshness(minutes: number): string {
  if (minutes <= 1) return 'Telemetry updated < 1 min ago (simulated local station)';
  if (minutes < 60) return `Telemetry updated ${minutes} min ago`;
  return `Telemetry updated ${Math.round(minutes / 60)}h ago (stale — verify local readings)`;
}

function buildHourlySlots(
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

function buildExplanations(
  persona: ValidatedPersona,
  zone: ValidatedZone,
  ctx?: ValidatedPersonalizationContext
): ExplanationItem[] {
  const freshnessMin = ctx?.dataFreshnessMinutes ?? 1;
  const confidence: 'high' | 'moderate' | 'low' = freshnessMin <= 15 ? 'moderate' : 'low';
  const confidenceReason =
    freshnessMin <= 15
      ? 'Moderate confidence: grounded in current zone telemetry and deterministic atmospheric dispersion rules, but indoor sealing and micro-environment exposure vary.'
      : 'Low confidence: zone telemetry is older than 15 minutes; check updated local readings before making outdoor plans.';

  const budgetAction =
    ctx?.budgetLevel === 'low-cost-diy'
      ? 'Build a $40 DIY Corsi-Rosenthal MERV-13 box fan filter and seal door gaps with weatherstripping.'
      : 'Run a CADR-sized HEPA purifier continuously at 4 ACH in primary living/sleeping rooms.';

  return [
    {
      action: `Schedule outdoor tasks between ${zone.inversionRisk ? '13:00 and 16:00' : '11:00 and 17:00'}`,
      why: `${zone.zoneName} reports AQI ${zone.aqi} (PM2.5: ${zone.pm25} µg/m³) with ${zone.inversionRisk ? 'active thermal inversion trapping' : 'moderate mixing'}. Midday solar warming improves dispersion.`,
      exposureOrEmissionImpact: 'May reduce relative outdoor PM2.5 inhalation compared to early morning or evening rush hours.',
      assumptionsAndLimitations: 'Assumes typical diurnal boundary-layer warming; sudden industrial plumes or wind shifts can alter local levels.',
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
    fallbackReason: fallbackReason || (!getAiClient() ? 'Gemini API key not configured; using deterministic atmospheric rules.' : undefined),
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

export function validateAiRoutineResponse(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.persona !== 'string' || !obj.optimalOutdoorWindow || !Array.isArray(obj.hourlySchedule)) {
    return null;
  }
  const win = obj.optimalOutdoorWindow as Record<string, unknown>;
  if (!isFiniteNumber(win.startHour) || !isFiniteNumber(win.endHour) || typeof win.rationale !== 'string') {
    return null;
  }
  if (obj.hourlySchedule.length === 0 || !isFiniteNumber(obj.totalExposureScore) || !isFiniteNumber(obj.carbonOffsetKg)) {
    return null;
  }
  if (!Array.isArray(obj.generalAdvice)) return null;
  return obj;
}

export async function getAiRoutineInsights(
  persona: ValidatedPersona,
  zone: ValidatedZone,
  cleanLang: string,
  ctx?: ValidatedPersonalizationContext
) {
  const freshnessMin = ctx?.dataFreshnessMinutes ?? 1;
  const isHighRisk = persona.sensitivityLevel === 'high' || zone.aqi > 150;
  const deterministicExposureScore = Math.round(zone.pm25 * (isHighRisk ? 2.1 : 4.5));
  const deterministicCarbonOffset = ctx?.commutePattern === 'private-vehicle' ? 1.2 : 3.4;
  const aiClient = getAiClient();
  if (aiClient) {
    try {
      const prompt = `You are StrataAir, an urban air quality and exposure-planning assistant.
Do NOT make medical claims or fabricate measured clinical outcomes. Clearly state assumptions and limitations.
Profile: ${persona.name} (${persona.subCategory}, Sensitivity: ${persona.sensitivityLevel})
Household: ${ctx?.householdComposition ?? 'multi-generational'}, Commute: ${ctx?.commutePattern ?? 'public-transit'}, Indoor Ventilation: ${ctx?.indoorVentilation ?? 'natural-windows'}, Budget: ${ctx?.budgetLevel ?? 'low-cost-diy'}, Outdoor Exercise Goal: ${ctx?.outdoorExerciseMinutes ?? 30} min
Urban Zone: ${zone.zoneName}
Telemetry (${formatFreshness(freshnessMin)}): AQI ${zone.aqi}, PM2.5: ${zone.pm25} ug/m3, NO2: ${zone.no2} ppb, Temp: ${zone.temperatureC}°C, Wind: ${zone.windSpeedKmh} km/h, Inversion Risk: ${zone.inversionRisk}
Language: ${cleanLang}
Return ONLY a strict valid JSON object with 6-8 hourlySchedule items and 3 explanations items (1: outdoor timing, 2: indoor ventilation/budget, 3: commute):
{"generatedAt": ${Date.now()}, "persona": "${persona.name}", "optimalOutdoorWindow": {"startHour": ${zone.inversionRisk ? 13 : 11}, "endHour": ${zone.inversionRisk ? 16 : 17}, "rationale": "string"}, "hourlySchedule": [{"hour": 8, "timeLabel": "08:00", "activity": "string", "recommendation": "indoor-only", "predictedAQI": ${zone.aqi}, "smogDispersionFactor": 0.4, "inversionLikelihood": "high", "healthImpactNotes": "string", "environmentalOffsetNotes": "string"}], "totalExposureScore": ${deterministicExposureScore}, "carbonOffsetKg": ${deterministicCarbonOffset}, "generalAdvice": ["string"], "explanations": [{"action": "string", "why": "string", "exposureOrEmissionImpact": "string", "assumptionsAndLimitations": "string", "confidence": "moderate", "confidenceReason": "string"}]}`;

      const rawText = await generateWithModelFallback(aiClient, prompt);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        const validated = validateAiRoutineResponse(parsed);
        if (validated) {
          return {
            ...validated,
            totalExposureScore: deterministicExposureScore,
            carbonOffsetKg: deterministicCarbonOffset,
            source: 'gemini',
            dataFreshnessLabel: formatFreshness(freshnessMin),
            explanations: Array.isArray(validated.explanations) && validated.explanations.length > 0
              ? validated.explanations
              : buildExplanations(persona, zone, ctx),
          };
        }
        return generateHeuristicRoutine(persona, zone, cleanLang, ctx, 'Gemini response failed schema validation; served deterministic fallback.');
      }
      return generateHeuristicRoutine(persona, zone, cleanLang, ctx, 'Gemini returned non-JSON output; served deterministic fallback.');
    } catch (err) {
      console.error('[AI GATEWAY LOG] Routine generation fallback triggered:', err);
      return generateHeuristicRoutine(persona, zone, cleanLang, ctx, 'Gemini API request failed; served deterministic fallback.');
    }
  }
  return generateHeuristicRoutine(persona, zone, cleanLang, ctx);
}

export async function getExposureAiSummary(
  blocks: ValidatedScheduleBlock[],
  zone: ValidatedZone,
  cleanLang: string
): Promise<{ summary: string; source: 'gemini' | 'deterministic'; fallbackReason?: string }> {
  const aiClient = getAiClient();
  if (aiClient) {
    try {
      const blockSummary = blocks
        .map((b) => `${sanitizeText(b.label, 60)} (${b.startHour}:00-${b.endHour}:00, ${b.mode})`)
        .join('; ');
      const prompt = `You are StrataAir. Provide a concise 2-sentence practical note in "${cleanLang}" on reducing relative PM2.5 exposure for this schedule in ${zone.zoneName} (AQI ${zone.aqi}, PM2.5 ${zone.pm25} ug/m3, inversion=${zone.inversionRisk}): ${blockSummary}. Do not claim medical protection. Return plain text only.`;
      const rawText = await generateWithModelFallback(aiClient, prompt);
      const text = sanitizeText(rawText, 600);
      if (text) return { summary: text, source: 'gemini' };
    } catch (err) {
      console.error('[AI EXPOSURE LOG] Fallback triggered:', err);
      return {
        summary: `Deterministic exposure model applied for ${zone.zoneName} (AQI ${zone.aqi}). Prioritize midday outdoor windows and filtered transit/indoor spaces.`,
        source: 'deterministic',
        fallbackReason: 'Gemini API unavailable; deterministic comparison shown.',
      };
    }
  }
  return {
    summary: `Deterministic exposure model applied for ${zone.zoneName} (AQI ${zone.aqi}). Prioritize midday outdoor windows and filtered transit/indoor spaces.`,
    source: 'deterministic',
  };
}

export async function getEmergencyAdvisoryText(zone: ValidatedZone, cleanLang: string): Promise<string> {
  const aiClient = getAiClient();
  if (aiClient) {
    try {
      const prompt = `You are StrataAir public safety broadcaster. Generate an urgent 2-sentence public safety smog advisory in language "${cleanLang}" for ${zone.zoneName} reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} ug/m3, boundary inversion: ${zone.inversionRisk}). Focus on masks, indoor sealing, and vulnerable resident welfare. Return ONLY the advisory text.`;
      const rawText = await generateWithModelFallback(aiClient, prompt);
      const text = rawText.trim();
      if (text) return text;
    } catch (err) {
      console.error('[AI ADVISORY LOG] Falling back to default advisory:', err);
    }
  }
  return `EMERGENCY SMOG ADVISORY: ${zone.zoneName} is reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} µg/m³). Severe boundary layer inversion detected. All schools should suspend outdoor recreation. High-risk residents must seal room perimeters and run HEPA air filtration. Commuters should avoid open-air cycling and switch to underground metro lines.`;
}

// ============================================================
// server/aiService.ts
// Server-side Gemini gateway with model cascade, input sanitization,
// strict schema validation, and deterministic heuristic fallback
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
import {
  formatFreshness,
  buildExplanations,
  generateHeuristicRoutine,
} from './aiHeuristics';

export { generateHeuristicRoutine };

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
  if (obj.hourlySchedule.length === 0 || obj.hourlySchedule.length > 24) return null;
  if (!isFiniteNumber(obj.totalExposureScore) || !isFiniteNumber(obj.carbonOffsetKg)) return null;
  if (!Array.isArray(obj.generalAdvice) || obj.generalAdvice.length > 12) return null;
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
    const safePersonaName = sanitizeText(persona.name, 80);
    const safeSubCat = sanitizeText(persona.subCategory, 40);
    const safeZoneName = sanitizeText(zone.zoneName, 80);
    try {
      const prompt = `You are StrataAir, an urban air quality and exposure-planning assistant.
Do NOT make medical claims or fabricate measured clinical outcomes. Clearly state assumptions and limitations.
Profile: ${safePersonaName} (${safeSubCat}, Sensitivity: ${sanitizeText(persona.sensitivityLevel, 20)})
Household: ${ctx?.householdComposition ?? 'multi-generational'}, Commute: ${ctx?.commutePattern ?? 'public-transit'}, Indoor Ventilation: ${ctx?.indoorVentilation ?? 'natural-windows'}, Budget: ${ctx?.budgetLevel ?? 'low-cost-diy'}, Outdoor Exercise Goal: ${ctx?.outdoorExerciseMinutes ?? 30} min
Urban Zone: ${safeZoneName}
Telemetry (${formatFreshness(freshnessMin)}): AQI ${zone.aqi}, PM2.5: ${zone.pm25} ug/m3, NO2: ${zone.no2} ppb, Temp: ${zone.temperatureC}°C, Wind: ${zone.windSpeedKmh} km/h, Inversion Risk: ${zone.inversionRisk}
Language: ${cleanLang}
Return ONLY a strict valid JSON object with 6-8 hourlySchedule items and 3 explanations items (1: outdoor timing, 2: indoor ventilation/budget, 3: commute):
{"generatedAt": ${Date.now()}, "persona": "${safePersonaName}", "optimalOutdoorWindow": {"startHour": ${zone.inversionRisk ? 13 : 11}, "endHour": ${zone.inversionRisk ? 16 : 17}, "rationale": "string"}, "hourlySchedule": [{"hour": 8, "timeLabel": "08:00", "activity": "string", "recommendation": "indoor-only", "predictedAQI": ${zone.aqi}, "smogDispersionFactor": 0.4, "inversionLikelihood": "high", "healthImpactNotes": "string", "environmentalOffsetNotes": "string"}], "totalExposureScore": ${deterministicExposureScore}, "carbonOffsetKg": ${deterministicCarbonOffset}, "generalAdvice": ["string"], "explanations": [{"action": "string", "why": "string", "exposureOrEmissionImpact": "string", "assumptionsAndLimitations": "string", "confidence": "moderate", "confidenceReason": "string"}]}`;

      const rawText = await generateWithModelFallback(aiClient, prompt);
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const validated = validateAiRoutineResponse(JSON.parse(jsonMatch[0]));
        if (validated) {
          return {
            ...validated,
            totalExposureScore: deterministicExposureScore,
            carbonOffsetKg: deterministicCarbonOffset,
            source: 'gemini',
            dataFreshnessLabel: formatFreshness(freshnessMin),
            explanations:
              Array.isArray(validated.explanations) && validated.explanations.length > 0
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
  return generateHeuristicRoutine(persona, zone, cleanLang, ctx, 'Gemini API key not configured; using deterministic atmospheric rules.');
}

export async function getExposureAiSummary(
  blocks: ValidatedScheduleBlock[],
  zone: ValidatedZone,
  cleanLang: string
): Promise<{ summary: string; source: 'gemini' | 'deterministic'; fallbackReason?: string }> {
  const safeZoneName = sanitizeText(zone.zoneName, 80);
  const aiClient = getAiClient();
  if (aiClient) {
    try {
      const blockSummary = blocks
        .map((b) => `${sanitizeText(b.label, 60)} (${b.startHour}:00-${b.endHour}:00, ${b.mode})`)
        .join('; ');
      const prompt = `You are StrataAir. Provide a concise 2-sentence practical note in "${cleanLang}" on reducing relative PM2.5 exposure for this schedule in ${safeZoneName} (AQI ${zone.aqi}, PM2.5 ${zone.pm25} ug/m3, inversion=${zone.inversionRisk}): ${blockSummary}. Do not claim medical protection. Return plain text only.`;
      const text = sanitizeText(await generateWithModelFallback(aiClient, prompt), 600);
      if (text) return { summary: text, source: 'gemini' };
    } catch (err) {
      console.error('[AI EXPOSURE LOG] Fallback triggered:', err);
      return {
        summary: `Deterministic exposure model applied for ${safeZoneName} (AQI ${zone.aqi}). Prioritize midday outdoor windows and filtered transit/indoor spaces.`,
        source: 'deterministic',
        fallbackReason: 'Gemini API unavailable; deterministic comparison shown.',
      };
    }
  }
  return {
    summary: `Deterministic exposure model applied for ${safeZoneName} (AQI ${zone.aqi}). Prioritize midday outdoor windows and filtered transit/indoor spaces.`,
    source: 'deterministic',
  };
}

export async function getEmergencyAdvisoryText(zone: ValidatedZone, cleanLang: string): Promise<string> {
  const safeZoneName = sanitizeText(zone.zoneName, 80);
  const aiClient = getAiClient();
  if (aiClient) {
    try {
      const prompt = `You are StrataAir public safety broadcaster. Generate an urgent 2-sentence public safety smog advisory in language "${cleanLang}" for ${safeZoneName} reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} ug/m3, boundary inversion: ${zone.inversionRisk}). Focus on masks, indoor sealing, and vulnerable resident welfare. Return ONLY the advisory text.`;
      const text = sanitizeText(await generateWithModelFallback(aiClient, prompt), 600);
      if (text) return text;
    } catch (err) {
      console.error('[AI ADVISORY LOG] Falling back to default advisory:', err);
    }
  }
  return `EMERGENCY SMOG ADVISORY: ${safeZoneName} is reporting AQI ${zone.aqi} (PM2.5: ${zone.pm25} µg/m³). Severe boundary layer inversion detected. All schools should suspend outdoor recreation. High-risk residents must seal room perimeters and run HEPA air filtration. Commuters should avoid open-air cycling and switch to underground metro lines.`;
}

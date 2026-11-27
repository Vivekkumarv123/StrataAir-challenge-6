// ============================================================
// src/test/aiService.test.ts
// AI Personalization, Schema Validation & Model Cascade Tests
// ============================================================

import { describe, it, expect, vi } from 'vitest';
import {
  validateAiRoutineResponse,
  generateHeuristicRoutine,
  generateWithModelFallback,
} from '../../server/aiService';
import { normalizePersonalizationContext, validateScheduleBlocks } from '../../server/validators';
import { DEFAULT_SCHEDULE_BLOCKS } from '@/lib/compute/exposurePlanner';
import { DEFAULT_ZONES, DEFAULT_PERSONAS } from '@/lib/constants';

describe('AI Personalization & Malformed Output Guards', () => {
  it('rejects malformed Gemini JSON objects cleanly', () => {
    expect(validateAiRoutineResponse(null)).toBeNull();
    expect(validateAiRoutineResponse({})).toBeNull();
    expect(validateAiRoutineResponse({ persona: 'Test', hourlySchedule: [] })).toBeNull();
    expect(
      validateAiRoutineResponse({
        persona: 'Test',
        optimalOutdoorWindow: { startHour: 'bad', endHour: 16, rationale: 'ok' },
        hourlySchedule: [{ hour: 8 }],
        totalExposureScore: 100,
        carbonOffsetKg: 2,
        generalAdvice: [],
      })
    ).toBeNull();
  });

  it('normalizes invalid personalization inputs to safe defaults', () => {
    const ctx = normalizePersonalizationContext({
      householdComposition: 'invalid-value',
      commutePattern: 123,
      outdoorExerciseMinutes: 9999,
      dataFreshnessMinutes: -50,
    });
    expect(ctx.householdComposition).toBe('multi-generational');
    expect(ctx.commutePattern).toBe('public-transit');
    expect(ctx.outdoorExerciseMinutes).toBe(30);
    expect(ctx.dataFreshnessMinutes).toBe(1);
  });

  it('generates structured explanations with confidence and limitations in fallback mode', () => {
    const routine = generateHeuristicRoutine(DEFAULT_PERSONAS[0], DEFAULT_ZONES[0], 'en');
    expect(routine.source).toBe('heuristic-fallback');
    expect(routine.explanations.length).toBeGreaterThan(0);
    for (const exp of routine.explanations) {
      expect(exp.action.length).toBeGreaterThan(0);
      expect(exp.why.length).toBeGreaterThan(0);
      expect(exp.assumptionsAndLimitations.length).toBeGreaterThan(0);
      expect(['high', 'moderate', 'low']).toContain(exp.confidence);
    }
  });

  it('validates schedule blocks and rejects invalid ranges', () => {
    expect(validateScheduleBlocks(DEFAULT_SCHEDULE_BLOCKS)).toBe(true);
    expect(validateScheduleBlocks([])).toBe(false);
    expect(
      validateScheduleBlocks([
        { id: 'x', label: 'Bad', startHour: 15, endHour: 10, activityType: 'commute', mode: 'walking', flexibleTiming: false },
      ])
    ).toBe(false);
  });

  it('falls back to secondary Gemini model when primary model throws 503', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calledModels: string[] = [];
    const mockClient = {
      getGenerativeModel({ model }: { model: string }) {
        calledModels.push(model);
        return {
          async generateContent() {
            if (model === 'gemini-3.1-flash-lite') throw new Error('503 Service Unavailable');
            return { response: { text: () => 'Secondary model ok' } };
          },
        };
      },
    } as unknown as Parameters<typeof generateWithModelFallback>[0];

    try {
      const out = await generateWithModelFallback(mockClient, 'test prompt');
      expect(out).toBe('Secondary model ok');
      expect(calledModels).toEqual(['gemini-3.1-flash-lite', 'gemini-3.6-flash']);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('cascades to third Gemini model and throws if all models fail', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const calledModels: string[] = [];
    const mockThirdOk = {
      getGenerativeModel({ model }: { model: string }) {
        calledModels.push(model);
        return {
          async generateContent() {
            if (model !== 'gemini-3.5-flash-lite') throw new Error('503 Service Unavailable');
            return { response: { text: () => 'Third model ok' } };
          },
        };
      },
    } as unknown as Parameters<typeof generateWithModelFallback>[0];

    const mockAllFail = {
      getGenerativeModel() {
        return {
          async generateContent() {
            throw new Error('All models unavailable');
          },
        };
      },
    } as unknown as Parameters<typeof generateWithModelFallback>[0];

    try {
      const out = await generateWithModelFallback(mockThirdOk, 'test prompt');
      expect(out).toBe('Third model ok');
      expect(calledModels).toEqual(['gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']);
      await expect(generateWithModelFallback(mockAllFail, 'test prompt')).rejects.toThrow('All models unavailable');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

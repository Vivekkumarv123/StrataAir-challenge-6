// ============================================================
// src/test/exposurePlanner.test.ts
// Regression & feature tests for Personal Pollution Exposure Planner,
// AI personalization validation, malformed AI output handling, and keyboard nav
// ============================================================

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Server } from 'http';
import { app } from '../../server';
import {
  validateAiRoutineResponse,
  generateHeuristicRoutine,
  generateWithModelFallback,
} from '../../server/aiService';
import { normalizePersonalizationContext, validateScheduleBlocks } from '../../server/validators';
import {
  DEFAULT_SCHEDULE_BLOCKS,
  buildDeterministicExposurePlan,
  formatDataFreshness,
} from '@/lib/compute/exposurePlanner';
import { DEFAULT_ZONES, DEFAULT_PERSONAS } from '@/lib/constants';
import App from '@/App';
import { AppContextProvider } from '@/context/AppContext';
import { ExposurePlanner } from '@/components/Planner/ExposurePlanner';

describe('Exposure Planner Deterministic Engine', () => {
  it('computes lower recommended dose than original high-AQI routine with documented assumptions', () => {
    const plan = buildDeterministicExposurePlan(DEFAULT_SCHEDULE_BLOCKS, DEFAULT_ZONES[0]);
    expect(plan.originalTotalDoseUg).toBeGreaterThan(0);
    expect(plan.recommendedTotalDoseUg).toBeLessThan(plan.originalTotalDoseUg);
    expect(plan.relativeReductionPercent).toBeGreaterThan(0);
    expect(plan.documentedAssumptions.length).toBeGreaterThanOrEqual(3);
    expect(plan.disclaimer).toMatch(/not medical advice/i);
    expect(plan.comparisons.length).toBe(DEFAULT_SCHEDULE_BLOCKS.length);
  });

  it('discloses stale telemetry when lastUpdated is over 60 minutes old', () => {
    const twoHoursAgo = Date.now() - 120 * 60 * 1000;
    const freshness = formatDataFreshness(twoHoursAgo);
    expect(freshness.ageMinutes).toBeGreaterThanOrEqual(119);
    expect(freshness.label).toMatch(/Stale/i);
  });
});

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
            if (model === 'gemini-3.1-flash-lite') {
              throw new Error('503 Service Unavailable');
            }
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
            if (model !== 'gemini-3.5-flash-lite') {
              throw new Error('503 Service Unavailable');
            }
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

describe('Exposure Planner UI & Keyboard Navigation', () => {
  it('renders ExposurePlanner, compares routines, and allows adding/removing blocks', () => {
    render(
      <AppContextProvider>
        <ExposurePlanner />
      </AppContextProvider>
    );

    expect(screen.getByText(/Daily Routine vs\. Recommended Low-Exposure Plan/i)).toBeInTheDocument();
    expect(screen.getByTestId('original-dose')).toBeInTheDocument();
    expect(screen.getByTestId('recommended-dose')).toBeInTheDocument();
    expect(screen.getByTestId('planner-freshness')).toBeInTheDocument();

    const addBtn = screen.getByRole('button', { name: /\+ Add Activity Block/i });
    fireEvent.click(addBtn);
    expect(screen.getAllByDisplayValue('Afternoon Errand').length).toBe(1);
  });

  it('supports ArrowRight keyboard navigation between tabs in Header', () => {
    render(<App />);
    const dashboardTab = screen.getByRole('tab', { name: /Air Telemetry/i });
    dashboardTab.focus();
    fireEvent.keyDown(dashboardTab, { key: 'ArrowRight' });

    expect(screen.getByText(/Daily Routine vs\. Recommended Low-Exposure Plan/i)).toBeInTheDocument();
  });
});

describe('Exposure Plan & Personalized Routine HTTP Endpoints', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://localhost:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it('POST /api/exposure-plan returns 200 for valid schedule and 400 for invalid blocks', async () => {
    const okRes = await fetch(`${baseUrl}/api/exposure-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blocks: DEFAULT_SCHEDULE_BLOCKS, zone: DEFAULT_ZONES[0], language: 'en' }),
    });
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(typeof okData.summary).toBe('string');
    expect(okData.source).toBe('deterministic');

    const badRes = await fetch(`${baseUrl}/api/exposure-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blocks: [], zone: DEFAULT_ZONES[0], language: 'en' }),
    });
    expect(badRes.status).toBe(400);
  });

  it('POST /api/routine-insights accepts personalization context and returns explanations', async () => {
    const res = await fetch(`${baseUrl}/api/routine-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        persona: DEFAULT_PERSONAS[0],
        zone: DEFAULT_ZONES[0],
        language: 'en',
        personalization: {
          householdComposition: 'young-children',
          commutePattern: 'walking-cycling',
          indoorVentilation: 'natural-windows',
          budgetLevel: 'low-cost-diy',
          outdoorExerciseMinutes: 25,
          dataFreshnessMinutes: 2,
        },
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.explanations)).toBe(true);
    expect(data.explanations.length).toBeGreaterThan(0);
    expect(data.source).toBe('heuristic-fallback');
  });
});

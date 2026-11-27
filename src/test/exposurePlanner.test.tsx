// ============================================================
// src/test/exposurePlanner.test.tsx
// Exposure Planner deterministic engine, UI, keyboard nav & HTTP tests
// ============================================================

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Server } from 'http';
import { app } from '../../server';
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

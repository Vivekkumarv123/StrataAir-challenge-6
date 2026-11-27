// ============================================================
// src/components/Routine/DailyRoutineOptimizer.tsx
// Personalized GenAI Daily Routine & Smog Exposure Optimizer
// ============================================================

import { memo, useState, useCallback } from 'react';
import { useAppContext } from '@/context/AppContext';
import { apiService } from '@/services/apiService';
import type { PersonaProfile, PersonalizationContext } from '@/types';
import { PersonalizationControls } from './PersonalizationControls';
import { ExplanationGrid } from './ExplanationGrid';
import { RoutineTimeline } from './RoutineTimeline';

export const DailyRoutineOptimizer = memo(function DailyRoutineOptimizer() {
  const {
    personas,
    activePersona,
    setActivePersona,
    selectedZone,
    language,
    routinePlan,
    setRoutinePlan,
  } = useAppContext();

  const [personalization, setPersonalization] = useState<PersonalizationContext>({
    householdComposition: 'multi-generational',
    commutePattern: 'public-transit',
    indoorVentilation: 'natural-windows',
    budgetLevel: 'low-cost-diy',
    outdoorExerciseMinutes: 30,
    dataFreshnessMinutes: 1,
  });

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    const ageMinutes = Math.max(0, Math.round((Date.now() - selectedZone.lastUpdated) / 60000));

    try {
      const plan = await apiService.generateDailyRoutine({
        persona: activePersona,
        zone: selectedZone,
        language,
        personalization: { ...personalization, dataFreshnessMinutes: ageMinutes },
      });
      setRoutinePlan(plan);
    } catch (err: unknown) {
      console.error('Failed to generate routine:', err);
      setErrorMessage('Unable to reach the AI schedule service. Please check your connection and retry.');
    } finally {
      setIsLoading(false);
    }
  }, [activePersona, selectedZone, language, personalization, setRoutinePlan]);

  return (
    <section aria-label="GenAI Daily Routine and Exposure Optimizer" className="flex flex-col gap-6 fade-in">
      <div className="strata-card p-6 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 font-display flex items-center gap-2">
              <span aria-hidden="true">🤖</span> GenAI Daily Routine &amp; Smog Exposure Optimizer
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Tailored to your vulnerability profile, household composition, commute pattern, indoor ventilation, and budget.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="px-6 py-3 rounded-xl font-bold text-sm bg-teal-700 text-white hover:bg-teal-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-teal-500 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span>Optimizing Schedule…</span>
              </>
            ) : (
              <span>Generate Smart Schedule</span>
            )}
          </button>
        </div>

        <PersonalizationControls value={personalization} onChange={setPersonalization} />

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-semibold text-slate-700">Target Family &amp; Commuter Persona:</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {personas.map((p: PersonaProfile) => {
              const isSelected = p.id === activePersona.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActivePersona(p)}
                  className={`p-3.5 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                    isSelected
                      ? 'bg-teal-50/70 border-teal-600 shadow-sm ring-1 ring-teal-500/30'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{p.name}</span>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        p.sensitivityLevel === 'high'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {p.sensitivityLevel} Risk
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">{p.description}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div aria-live="polite" aria-busy={isLoading} className="sr-only">
          {isLoading ? 'Generating personalized air quality daily schedule…' : 'Schedule ready.'}
        </div>

        {errorMessage && (
          <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <button type="button" onClick={handleGenerate} className="px-2.5 py-1 rounded-lg bg-rose-700 text-white font-semibold">
              Retry
            </button>
          </div>
        )}
      </div>

      {isLoading && (
        <div className="strata-card p-6 animate-pulse flex flex-col gap-4" aria-hidden="true">
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 bg-slate-100 rounded-xl" />
            <div className="h-24 bg-slate-100 rounded-xl" />
            <div className="h-24 bg-slate-100 rounded-xl" />
          </div>
        </div>
      )}

      {!isLoading && !routinePlan && (
        <div className="strata-card p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm font-semibold text-slate-800">
            No personalized schedule generated yet for {selectedZone.zoneName}.
          </p>
          <p className="text-xs text-slate-600 max-w-md">
            Configure your household, commute, and ventilation preferences above, then select &ldquo;Generate Smart Schedule&rdquo;.
          </p>
        </div>
      )}

      {!isLoading && routinePlan && (
        <div className="flex flex-col gap-6 fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full font-bold bg-teal-50 text-teal-800 border border-teal-200">
                {routinePlan.source === 'gemini' ? 'Gemini AI Personalized' : 'Deterministic Atmospheric Engine'}
              </span>
              {routinePlan.fallbackReason && <span className="text-amber-700">{routinePlan.fallbackReason}</span>}
            </div>
            {routinePlan.dataFreshnessLabel && (
              <span className="text-slate-600 font-mono-num">{routinePlan.dataFreshnessLabel}</span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-teal-50/70 border border-teal-200 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-teal-800">Optimal Outdoor Activity Window</span>
                <div className="text-2xl font-extrabold text-slate-900 font-mono-num mt-1">
                  {routinePlan.optimalOutdoorWindow.startHour}:00 – {routinePlan.optimalOutdoorWindow.endHour}:00
                </div>
              </div>
              <p className="text-xs text-teal-900 mt-2 leading-relaxed">{routinePlan.optimalOutdoorWindow.rationale}</p>
            </div>
            <div className="strata-card p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-600">Modeled PM2.5 Exposure Index</span>
                <div className="text-2xl font-extrabold text-sky-700 font-mono-num mt-1">{routinePlan.totalExposureScore} µg·h</div>
              </div>
              <p className="text-xs text-slate-600 mt-2">Relative daily estimate under current zone conditions; not a clinical measurement.</p>
            </div>
            <div className="strata-card p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-600">Estimated CO₂ Offset</span>
                <div className="text-2xl font-extrabold text-teal-700 font-mono-num mt-1">{routinePlan.carbonOffsetKg} kg</div>
              </div>
              <p className="text-xs text-slate-600 mt-2">Estimated emissions avoided by prioritizing clean-corridor or electric transit.</p>
            </div>
          </div>

          <ExplanationGrid explanations={routinePlan.explanations || []} />
          <RoutineTimeline routinePlan={routinePlan} zoneName={selectedZone.zoneName} />

          <div className="strata-card p-5 flex flex-col gap-2">
            <h3 className="text-sm font-bold text-slate-900">Practical Household Guidance</h3>
            <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
              {routinePlan.generalAdvice.map((tip, idx) => <li key={idx}>{tip}</li>)}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
});

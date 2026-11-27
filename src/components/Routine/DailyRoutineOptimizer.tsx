// ============================================================
// src/components/Routine/DailyRoutineOptimizer.tsx
// Personalized GenAI Daily Routine & Smog Exposure Optimizer
// Considers household, commute, indoor ventilation, budget, and freshness
// ============================================================

import { memo, useState, useCallback } from 'react';
import { useAppContext } from '@/context/AppContext';
import { apiService } from '@/services/apiService';
import type { PersonaProfile, PersonalizationContext } from '@/types';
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

  const [isLoading, setIsLoading] = useState<boolean>(false);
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
        personalization: {
          ...personalization,
          dataFreshnessMinutes: ageMinutes,
        },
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
      {/* Persona & Household Personalization Card */}
      <div className="strata-card p-6 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-white font-display flex items-center gap-2">
              <span aria-hidden="true">🤖</span> GenAI Daily Routine &amp; Smog Exposure Optimizer
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Tailored to your vulnerability profile, household composition, commute pattern, indoor ventilation, and budget.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isLoading}
            className="px-6 py-3 rounded-xl font-bold text-sm bg-teal-400 text-slate-950 hover:bg-teal-300 transition-all shadow-lg shadow-teal-950/50 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-teal-300 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                <span>Optimizing Schedule…</span>
              </>
            ) : (
              <span>Generate Smart Schedule</span>
            )}
          </button>
        </div>

        {/* Household & Lifestyle Personalization Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#0b1115]/70 border border-slate-800 rounded-xl p-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="ctx-household" className="text-[11px] font-semibold text-slate-400">
              Household
            </label>
            <select
              id="ctx-household"
              value={personalization.householdComposition}
              onChange={(e) =>
                setPersonalization((p) => ({
                  ...p,
                  householdComposition: e.target.value as PersonalizationContext['householdComposition'],
                }))
              }
              className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="solo">Solo Adult</option>
              <option value="young-children">Young Children</option>
              <option value="elderly-care">Elderly Care</option>
              <option value="multi-generational">Multi-Generational</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="ctx-commute" className="text-[11px] font-semibold text-slate-400">
              Commute Pattern
            </label>
            <select
              id="ctx-commute"
              value={personalization.commutePattern}
              onChange={(e) =>
                setPersonalization((p) => ({
                  ...p,
                  commutePattern: e.target.value as PersonalizationContext['commutePattern'],
                }))
              }
              className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="public-transit">Public Transit / Metro</option>
              <option value="walking-cycling">Walking / Cycling</option>
              <option value="private-vehicle">Private Vehicle</option>
              <option value="work-from-home">Work From Home</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="ctx-ventilation" className="text-[11px] font-semibold text-slate-400">
              Indoor Environment
            </label>
            <select
              id="ctx-ventilation"
              value={personalization.indoorVentilation}
              onChange={(e) =>
                setPersonalization((p) => ({
                  ...p,
                  indoorVentilation: e.target.value as PersonalizationContext['indoorVentilation'],
                }))
              }
              className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="natural-windows">Natural Windows</option>
              <option value="sealed-hepa">Sealed + HEPA Purifier</option>
              <option value="mixed-ac">Mixed AC / Split</option>
              <option value="basic-fan">Basic Ceiling Fan</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="ctx-budget" className="text-[11px] font-semibold text-slate-400">
              Budget Preference
            </label>
            <select
              id="ctx-budget"
              value={personalization.budgetLevel}
              onChange={(e) =>
                setPersonalization((p) => ({
                  ...p,
                  budgetLevel: e.target.value as PersonalizationContext['budgetLevel'],
                }))
              }
              className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="low-cost-diy">Low-Cost / DIY</option>
              <option value="moderate">Moderate</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="ctx-exercise" className="text-[11px] font-semibold text-slate-400">
              Outdoor Goal (min/day)
            </label>
            <input
              id="ctx-exercise"
              type="number"
              min={0}
              max={180}
              value={personalization.outdoorExerciseMinutes}
              onChange={(e) =>
                setPersonalization((p) => ({
                  ...p,
                  outdoorExerciseMinutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)),
                }))
              }
              className="bg-[#121b22] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono-num"
            />
          </div>
        </div>

        {/* Persona Selector Chips */}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-semibold text-slate-300">Target Family &amp; Commuter Persona:</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {personas.map((p: PersonaProfile) => {
              const isSelected = p.id === activePersona.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setActivePersona(p)}
                  className={`p-3.5 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-teal-400 ${
                    isSelected
                      ? 'bg-teal-50/70 border-teal-600 shadow-sm ring-1 ring-teal-500/30'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-white text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-bold text-sm ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                      {p.name}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                        p.sensitivityLevel === 'high'
                          ? 'bg-rose-950 text-rose-300 border border-rose-500/40'
                          : 'bg-amber-950 text-amber-300 border border-amber-500/40'
                      }`}
                    >
                      {p.sensitivityLevel} Risk
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div aria-live="polite" aria-busy={isLoading} className="sr-only">
          {isLoading ? 'Generating personalized air quality daily schedule…' : 'Schedule ready.'}
        </div>

        {errorMessage && (
          <div role="alert" className="p-3 bg-rose-950/40 border border-rose-500/50 rounded-xl text-rose-200 text-xs flex items-center justify-between gap-2">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={handleGenerate}
              className="px-2.5 py-1 rounded-lg bg-rose-900/60 hover:bg-rose-800 text-white font-semibold"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Loading Skeleton State */}
      {isLoading && (
        <div className="strata-card p-6 animate-pulse flex flex-col gap-4" aria-hidden="true">
          <div className="h-5 w-48 bg-slate-800 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 bg-slate-800/70 rounded-xl" />
            <div className="h-24 bg-slate-800/70 rounded-xl" />
            <div className="h-24 bg-slate-800/70 rounded-xl" />
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !routinePlan && (
        <div className="strata-card p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm font-semibold text-slate-200">
            No personalized schedule generated yet for {selectedZone.zoneName}.
          </p>
          <p className="text-xs text-slate-400 max-w-md">
            Configure your household, commute, and ventilation preferences above, then select &ldquo;Generate Smart Schedule&rdquo;.
          </p>
        </div>
      )}

      {/* Routine Plan Results */}
      {!isLoading && routinePlan && (
        <div className="flex flex-col gap-6 fade-in">
          {/* Source & Freshness Disclosure */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full font-bold bg-teal-950 text-teal-300 border border-teal-500/40">
                {routinePlan.source === 'gemini' ? 'Gemini AI Personalized' : 'Deterministic Atmospheric Engine'}
              </span>
              {routinePlan.fallbackReason && (
                <span className="text-amber-300">{routinePlan.fallbackReason}</span>
              )}
            </div>
            {routinePlan.dataFreshnessLabel && (
              <span className="text-slate-400 font-mono-num">{routinePlan.dataFreshnessLabel}</span>
            )}
          </div>

          {/* Key Metric Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-teal-950/35 border border-teal-500/40 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-teal-300">
                  Optimal Outdoor Activity Window
                </span>
                <div className="text-2xl font-extrabold text-white font-mono-num mt-1">
                  {routinePlan.optimalOutdoorWindow.startHour}:00 – {routinePlan.optimalOutdoorWindow.endHour}:00
                </div>
              </div>
              <p className="text-xs text-teal-100/90 mt-2 leading-relaxed">
                {routinePlan.optimalOutdoorWindow.rationale}
              </p>
            </div>

            <div className="strata-card p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Modeled PM2.5 Exposure Index
                </span>
                <div className="text-2xl font-extrabold text-sky-400 font-mono-num mt-1">
                  {routinePlan.totalExposureScore} µg·h
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Relative daily estimate under current zone conditions; not a clinical measurement.
              </p>
            </div>

            <div className="strata-card p-5 flex flex-col justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  Estimated CO₂ Offset
                </span>
                <div className="text-2xl font-extrabold text-teal-300 font-mono-num mt-1">
                  {routinePlan.carbonOffsetKg} kg
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">
                Estimated emissions avoided by prioritizing clean-corridor or electric transit.
              </p>
            </div>
          </div>

          {/* Structured Explanations (Action, Why, Impact, Assumptions, Confidence) */}
          {routinePlan.explanations && routinePlan.explanations.length > 0 && (
            <div className="strata-card p-6 flex flex-col gap-4">
              <h3 className="text-base font-bold text-white font-display">
                Personalized Rationale, Assumptions &amp; Confidence
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {routinePlan.explanations.map((exp, idx) => (
                  <div key={idx} className="bg-[#0b1115]/80 border border-slate-800 rounded-xl p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-teal-300 border border-teal-500/30">
                        Confidence: {exp.confidence}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white leading-snug">{exp.action}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{exp.why}</p>
                    <p className="text-xs text-teal-300/90 leading-relaxed">{exp.exposureOrEmissionImpact}</p>
                    <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800">
                      <strong>Assumptions:</strong> {exp.assumptionsAndLimitations}
                    </p>
                    <p className="text-[10px] text-slate-500">{exp.confidenceReason}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hourly Schedule Timeline */}
          <RoutineTimeline routinePlan={routinePlan} zoneName={selectedZone.zoneName} />

          {/* General Advice */}
          <div className="strata-card p-5 flex flex-col gap-2">
            <h3 className="text-sm font-bold text-white">Practical Household Guidance</h3>
            <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
              {routinePlan.generalAdvice.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
});

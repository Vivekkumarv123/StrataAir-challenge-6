// ============================================================
// src/types/routine.ts
// Persona profiles, hourly schedules, and GenAI routine plans
// ============================================================

export interface PersonaProfile {
  id: string;
  name: string;
  subCategory: 'infant' | 'elderly' | 'asthmatic' | 'school-run' | 'cyclist' | 'transit-rider' | 'neighborhood-lead';
  sensitivityLevel: 'high' | 'moderate' | 'low';
  preferredStartHour: number;
  preferredEndHour: number;
  description: string;
}

export interface RoutineHour {
  hour: number;
  timeLabel: string;
  activity: string;
  recommendation: 'safe-outdoor' | 'moderate-caution' | 'indoor-only' | 'mask-required';
  predictedAQI: number;
  smogDispersionFactor: number;
  inversionLikelihood: 'low' | 'moderate' | 'high';
  healthImpactNotes: string;
  environmentalOffsetNotes: string;
}

export interface PersonalizationContext {
  householdComposition: 'solo' | 'young-children' | 'elderly-care' | 'multi-generational';
  commutePattern: 'public-transit' | 'walking-cycling' | 'private-vehicle' | 'work-from-home';
  indoorVentilation: 'sealed-hepa' | 'natural-windows' | 'mixed-ac' | 'basic-fan';
  budgetLevel: 'low-cost-diy' | 'moderate' | 'flexible';
  outdoorExerciseMinutes: number;
  dataFreshnessMinutes: number;
}

export interface RecommendationExplanation {
  action: string;
  why: string;
  exposureOrEmissionImpact: string;
  assumptionsAndLimitations: string;
  confidence: 'high' | 'moderate' | 'low';
  confidenceReason: string;
}

export interface DailyRoutinePlan {
  generatedAt: number;
  persona: string;
  source?: 'gemini' | 'heuristic-fallback';
  fallbackReason?: string;
  dataFreshnessLabel?: string;
  optimalOutdoorWindow: {
    startHour: number;
    endHour: number;
    rationale: string;
  };
  hourlySchedule: RoutineHour[];
  totalExposureScore: number;
  carbonOffsetKg: number;
  generalAdvice: string[];
  explanations?: RecommendationExplanation[];
}

export type ScheduleActivityType = 'commute' | 'outdoor-activity' | 'indoor-home' | 'indoor-work';
export type ScheduleEnvironmentMode =
  | 'walking'
  | 'cycling'
  | 'metro'
  | 'diesel-bus'
  | 'electric-bus'
  | 'ev-car'
  | 'gas-car'
  | 'indoor-unfiltered'
  | 'indoor-hepa';

export interface ScheduleBlock {
  id: string;
  label: string;
  startHour: number;
  endHour: number;
  activityType: ScheduleActivityType;
  mode: ScheduleEnvironmentMode;
  flexibleTiming: boolean;
}

export interface ExposureComparisonRow {
  blockId: string;
  label: string;
  originalWindow: string;
  recommendedWindow: string;
  originalMode: ScheduleEnvironmentMode;
  recommendedMode: ScheduleEnvironmentMode;
  originalDoseUg: number;
  recommendedDoseUg: number;
  relativeChangePercent: number;
  explanation: RecommendationExplanation;
}

export interface ExposurePlanResult {
  generatedAt: number;
  zoneName: string;
  zoneAqi: number;
  zonePm25: number;
  dataFreshnessLabel: string;
  isSimulatedData: boolean;
  source: 'gemini' | 'deterministic';
  fallbackReason?: string;
  originalTotalDoseUg: number;
  recommendedTotalDoseUg: number;
  relativeReductionPercent: number;
  suggestedCleanRoute?: {
    pathLabels: string[];
    distanceKm: number;
    exposureCost: number;
  };
  comparisons: ExposureComparisonRow[];
  documentedAssumptions: string[];
  disclaimer: string;
}

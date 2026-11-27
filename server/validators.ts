// ============================================================
// server/validators.ts
// Strict boundary type guards and input sanitization
// ============================================================

export function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function sanitizeText(text: unknown, maxLen = 2000): string {
  if (typeof text !== 'string') return '';
  const controlCharPattern = new RegExp('[' + String.fromCharCode(0) + '-' + String.fromCharCode(31) + ']', 'g');
  return text.replace(controlCharPattern, '').trim().slice(0, maxLen);
}

export interface ValidatedZone {
  zoneId: string;
  zoneName: string;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  temperatureC: number;
  windSpeedKmh: number;
  inversionRisk: boolean;
}

export function validateZone(z: unknown): z is ValidatedZone {
  if (typeof z !== 'object' || z === null) return false;
  const obj = z as Record<string, unknown>;

  if (typeof obj.zoneId !== 'string' || obj.zoneId.length === 0 || obj.zoneId.length > 50) return false;
  if (typeof obj.zoneName !== 'string' || obj.zoneName.length === 0 || obj.zoneName.length > 100) return false;
  if (!isFiniteNumber(obj.aqi) || obj.aqi < 0 || obj.aqi > 2000) return false;
  if (!isFiniteNumber(obj.pm25) || obj.pm25 < 0 || obj.pm25 > 2000) return false;
  if (!isFiniteNumber(obj.pm10) || obj.pm10 < 0 || obj.pm10 > 2000) return false;
  if (!isFiniteNumber(obj.no2) || obj.no2 < 0 || obj.no2 > 1000) return false;
  if (!isFiniteNumber(obj.temperatureC) || obj.temperatureC < -50 || obj.temperatureC > 60) return false;
  if (!isFiniteNumber(obj.windSpeedKmh) || obj.windSpeedKmh < 0 || obj.windSpeedKmh > 250) return false;

  return true;
}

export interface ValidatedPersona {
  id: string;
  name: string;
  subCategory: string;
  sensitivityLevel: string;
  preferredStartHour: number;
  preferredEndHour: number;
}

export function validatePersona(p: unknown): p is ValidatedPersona {
  if (typeof p !== 'object' || p === null) return false;
  const obj = p as Record<string, unknown>;

  if (typeof obj.id !== 'string' || obj.id.length === 0 || obj.id.length > 50) return false;
  if (typeof obj.name !== 'string' || obj.name.length === 0 || obj.name.length > 100) return false;
  if (typeof obj.subCategory !== 'string' || obj.subCategory.length === 0) return false;
  if (!isFiniteNumber(obj.preferredStartHour) || obj.preferredStartHour < 0 || obj.preferredStartHour > 23) return false;
  if (!isFiniteNumber(obj.preferredEndHour) || obj.preferredEndHour < 0 || obj.preferredEndHour > 23) return false;

  return true;
}

export interface ValidatedPersonalizationContext {
  householdComposition: 'solo' | 'young-children' | 'elderly-care' | 'multi-generational';
  commutePattern: 'public-transit' | 'walking-cycling' | 'private-vehicle' | 'work-from-home';
  indoorVentilation: 'sealed-hepa' | 'natural-windows' | 'mixed-ac' | 'basic-fan';
  budgetLevel: 'low-cost-diy' | 'moderate' | 'flexible';
  outdoorExerciseMinutes: number;
  dataFreshnessMinutes: number;
}

const VALID_HOUSEHOLDS = new Set(['solo', 'young-children', 'elderly-care', 'multi-generational']);
const VALID_COMMUTES = new Set(['public-transit', 'walking-cycling', 'private-vehicle', 'work-from-home']);
const VALID_VENTILATION = new Set(['sealed-hepa', 'natural-windows', 'mixed-ac', 'basic-fan']);
const VALID_BUDGETS = new Set(['low-cost-diy', 'moderate', 'flexible']);

export function normalizePersonalizationContext(raw: unknown): ValidatedPersonalizationContext {
  const defaults: ValidatedPersonalizationContext = {
    householdComposition: 'multi-generational',
    commutePattern: 'public-transit',
    indoorVentilation: 'natural-windows',
    budgetLevel: 'low-cost-diy',
    outdoorExerciseMinutes: 30,
    dataFreshnessMinutes: 1,
  };
  if (typeof raw !== 'object' || raw === null) return defaults;
  const obj = raw as Record<string, unknown>;

  return {
    householdComposition:
      typeof obj.householdComposition === 'string' && VALID_HOUSEHOLDS.has(obj.householdComposition)
        ? (obj.householdComposition as ValidatedPersonalizationContext['householdComposition'])
        : defaults.householdComposition,
    commutePattern:
      typeof obj.commutePattern === 'string' && VALID_COMMUTES.has(obj.commutePattern)
        ? (obj.commutePattern as ValidatedPersonalizationContext['commutePattern'])
        : defaults.commutePattern,
    indoorVentilation:
      typeof obj.indoorVentilation === 'string' && VALID_VENTILATION.has(obj.indoorVentilation)
        ? (obj.indoorVentilation as ValidatedPersonalizationContext['indoorVentilation'])
        : defaults.indoorVentilation,
    budgetLevel:
      typeof obj.budgetLevel === 'string' && VALID_BUDGETS.has(obj.budgetLevel)
        ? (obj.budgetLevel as ValidatedPersonalizationContext['budgetLevel'])
        : defaults.budgetLevel,
    outdoorExerciseMinutes:
      isFiniteNumber(obj.outdoorExerciseMinutes) && obj.outdoorExerciseMinutes >= 0 && obj.outdoorExerciseMinutes <= 240
        ? Math.round(obj.outdoorExerciseMinutes)
        : defaults.outdoorExerciseMinutes,
    dataFreshnessMinutes:
      isFiniteNumber(obj.dataFreshnessMinutes) && obj.dataFreshnessMinutes >= 0 && obj.dataFreshnessMinutes <= 1440
        ? Math.round(obj.dataFreshnessMinutes)
        : defaults.dataFreshnessMinutes,
  };
}

export interface ValidatedScheduleBlock {
  id: string;
  label: string;
  startHour: number;
  endHour: number;
  activityType: 'commute' | 'outdoor-activity' | 'indoor-home' | 'indoor-work';
  mode: string;
  flexibleTiming: boolean;
}

const VALID_ACTIVITY_TYPES = new Set(['commute', 'outdoor-activity', 'indoor-home', 'indoor-work']);
const VALID_MODES = new Set([
  'walking',
  'cycling',
  'metro',
  'diesel-bus',
  'electric-bus',
  'ev-car',
  'gas-car',
  'indoor-unfiltered',
  'indoor-hepa',
]);

export function validateScheduleBlocks(blocks: unknown): blocks is ValidatedScheduleBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0 || blocks.length > 12) return false;
  for (const item of blocks) {
    if (typeof item !== 'object' || item === null) return false;
    const b = item as Record<string, unknown>;
    if (typeof b.id !== 'string' || b.id.length === 0 || b.id.length > 50) return false;
    if (typeof b.label !== 'string' || b.label.trim().length === 0 || b.label.length > 80) return false;
    if (!isFiniteNumber(b.startHour) || b.startHour < 0 || b.startHour > 23) return false;
    if (!isFiniteNumber(b.endHour) || b.endHour <= b.startHour || b.endHour > 24) return false;
    if (typeof b.activityType !== 'string' || !VALID_ACTIVITY_TYPES.has(b.activityType)) return false;
    if (typeof b.mode !== 'string' || !VALID_MODES.has(b.mode)) return false;
  }
  return true;
}

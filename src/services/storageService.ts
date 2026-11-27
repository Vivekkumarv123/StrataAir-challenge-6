// ============================================================
// src/services/storageService.ts
// Offline-first resilient browser persistence with safeParse<T>()
// Per CODING_CONVENTIONS.md §5 & ARCHITECTURE_PATTERNS.md §4.2
// ============================================================

import type {
  UrbanZone,
  PersonaProfile,
  DailyRoutinePlan,
  IAQRoomConfig,
  CommunityPledge,
} from '@/types';
import {
  DEFAULT_ZONES,
  DEFAULT_PERSONAS,
  DEFAULT_ROOMS,
  DEFAULT_PLEDGES,
} from '@/lib/constants';

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const STORAGE_KEYS = {
  ZONES: 'aeroguard_zones_v1',
  SELECTED_ZONE: 'aeroguard_selected_zone_id_v1',
  PERSONA: 'aeroguard_active_persona_v1',
  ROUTINE: 'aeroguard_routine_plan_v1',
  ROOMS: 'aeroguard_iaq_rooms_v1',
  PLEDGES: 'aeroguard_community_pledges_v1',
  LANGUAGE: 'aeroguard_language_v1',
  ACCESSIBILITY_MODE: 'aeroguard_accessibility_mode_v1',
} as const;

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  const ls = window.localStorage;
  if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') {
    return null;
  }
  return ls;
}

export const storageService = {
  getZones(): UrbanZone[] {
    const ls = getStorage();
    if (!ls) return DEFAULT_ZONES;
    return safeParse<UrbanZone[]>(ls.getItem(STORAGE_KEYS.ZONES), DEFAULT_ZONES);
  },

  saveZones(zones: UrbanZone[]): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.ZONES, JSON.stringify(zones));
    } catch {
      // Storage quota or sandboxed iframe
    }
  },

  getSelectedZoneId(): string {
    const ls = getStorage();
    if (!ls) return DEFAULT_ZONES[0].zoneId;
    return safeParse<string>(ls.getItem(STORAGE_KEYS.SELECTED_ZONE), DEFAULT_ZONES[0].zoneId);
  },

  saveSelectedZoneId(zoneId: string): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.SELECTED_ZONE, JSON.stringify(zoneId));
    } catch {
      // Ignored
    }
  },

  getActivePersona(): PersonaProfile {
    const ls = getStorage();
    if (!ls) return DEFAULT_PERSONAS[0];
    return safeParse<PersonaProfile>(ls.getItem(STORAGE_KEYS.PERSONA), DEFAULT_PERSONAS[0]);
  },

  saveActivePersona(persona: PersonaProfile): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.PERSONA, JSON.stringify(persona));
    } catch {
      // Ignored
    }
  },

  getRoutinePlan(): DailyRoutinePlan | null {
    const ls = getStorage();
    if (!ls) return null;
    return safeParse<DailyRoutinePlan | null>(ls.getItem(STORAGE_KEYS.ROUTINE), null);
  },

  saveRoutinePlan(plan: DailyRoutinePlan): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.ROUTINE, JSON.stringify(plan));
    } catch {
      // Ignored
    }
  },

  getRooms(): IAQRoomConfig[] {
    const ls = getStorage();
    if (!ls) return DEFAULT_ROOMS;
    return safeParse<IAQRoomConfig[]>(ls.getItem(STORAGE_KEYS.ROOMS), DEFAULT_ROOMS);
  },

  saveRooms(rooms: IAQRoomConfig[]): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
    } catch {
      // Ignored
    }
  },

  getPledges(): CommunityPledge[] {
    const ls = getStorage();
    if (!ls) return DEFAULT_PLEDGES;
    return safeParse<CommunityPledge[]>(ls.getItem(STORAGE_KEYS.PLEDGES), DEFAULT_PLEDGES);
  },

  savePledges(pledges: CommunityPledge[]): void {
    const ls = getStorage();
    if (!ls) return;
    try {
      ls.setItem(STORAGE_KEYS.PLEDGES, JSON.stringify(pledges));
    } catch {
      // Ignored
    }
  },
};

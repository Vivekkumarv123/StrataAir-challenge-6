// ============================================================
// src/components/Navigation/Header.tsx
// StrataAir Command Header, Zone Quick-Switcher, and Accessible Tablist
// ============================================================

import { memo, useCallback, useMemo, type KeyboardEvent } from 'react';
import { useAppContext } from '@/context/AppContext';
import { TabId, Language, AccessibilityMode } from '@/types';
import { TRANSLATIONS } from '@/lib/constants';
import { getAQIColor, formatDataFreshness } from '@/lib/aqiCompute';

export const Header = memo(function Header() {
  const {
    activeTab,
    setActiveTab,
    zones,
    selectedZone,
    setSelectedZoneId,
    language,
    setLanguage,
    accessibilityMode,
    setAccessibilityMode,
  } = useAppContext();

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;
  const aqiColor = getAQIColor(selectedZone.aqi);
  const freshness = formatDataFreshness(selectedZone.lastUpdated);

  const tabs = useMemo(
    () => [
      { id: TabId.Dashboard, label: t.tabDashboard || 'Air Telemetry', badge: 'Live' },
      { id: TabId.Planner, label: t.tabPlanner || 'Exposure Planner', badge: 'New' },
      { id: TabId.Routine, label: t.tabRoutine || 'Routine Optimizer' },
      { id: TabId.Transit, label: t.tabTransit || 'Low-Emission Transit' },
      { id: TabId.IAQ, label: t.tabIAQ || 'Indoor Air & Hacks' },
      { id: TabId.Community, label: t.tabCommunity || 'Community Action' },
    ],
    [t]
  );

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabs[(index + 1) % tabs.length];
        setActiveTab(next.id);
        document.getElementById(`tab-${next.id}`)?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabs[(index - 1 + tabs.length) % tabs.length];
        setActiveTab(prev.id);
        document.getElementById(`tab-${prev.id}`)?.focus();
      }
    },
    [setActiveTab, tabs]
  );

  return (
    <header
      aria-label="StrataAir application header"
      className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand Mark & Status */}
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-600 to-cyan-700 flex items-center justify-center shadow-md shadow-teal-900/15 shrink-0"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6 text-white" fill="currentColor">
              <path d="M3 6.5h18v2.2H3V6.5zm2.5 4.4h13v2.2h-13v-2.2zm3 4.4h7v2.2h-7v-2.2z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-slate-900 tracking-tight font-display">
                {t.appTitle || 'StrataAir'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" aria-hidden="true" />
                LIVE
              </span>
            </div>
            <p className="text-[11px] text-slate-600 hidden sm:block">
              {t.appSubtitle || 'Atmospheric Exposure & Urban Air Resilience Studio'}
            </p>
          </div>
        </div>

        {/* Global Zone Switcher & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-2 px-2.5 py-1 rounded-xl border bg-slate-50 text-xs"
            style={{ borderColor: `${aqiColor}66` }}
          >
            <label htmlFor="header-zone-select" className="sr-only">
              Active Monitoring Zone
            </label>
            <select
              id="header-zone-select"
              value={selectedZone.zoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
              className="bg-transparent text-xs text-slate-800 font-semibold pr-1 py-0.5 focus:outline-none cursor-pointer max-w-[165px] truncate"
            >
              {zones.map((z) => (
                <option key={z.zoneId} value={z.zoneId} className="bg-white text-slate-900">
                  {z.zoneName}
                </option>
              ))}
            </select>
            <span
              className="font-mono-num font-bold px-1.5 py-0.5 rounded-md bg-white border border-slate-200 text-[11px]"
              style={{ color: aqiColor }}
              title={freshness.label}
            >
              AQI {selectedZone.aqi}
            </span>
          </div>

          {/* Language Selector */}
          <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-200">
            <label htmlFor="language-select" className="sr-only">
              Select Language
            </label>
            <select
              id="language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="bg-transparent text-xs text-slate-800 font-semibold px-2 py-0.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value={Language.English} className="bg-white text-slate-900">EN</option>
              <option value={Language.Hindi} className="bg-white text-slate-900">HI</option>
              <option value={Language.Arabic} className="bg-white text-slate-900">AR</option>
              <option value={Language.Spanish} className="bg-white text-slate-900">ES</option>
            </select>
          </div>

          {/* Accessibility Mode Selector */}
          <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-200">
            <label htmlFor="a11y-select" className="sr-only">
              Accessibility Mode
            </label>
            <select
              id="a11y-select"
              value={accessibilityMode}
              onChange={(e) => setAccessibilityMode(e.target.value as AccessibilityMode)}
              className="bg-transparent text-xs text-slate-700 font-medium px-2 py-0.5 rounded-lg focus:outline-none cursor-pointer"
            >
              <option value={AccessibilityMode.Standard} className="bg-white text-slate-900">Standard</option>
              <option value={AccessibilityMode.HighContrast} className="bg-white text-slate-900">High Contrast</option>
              <option value={AccessibilityMode.ReducedMotion} className="bg-white text-slate-900">Reduced Motion</option>
              <option value={AccessibilityMode.ScreenReader} className="bg-white text-slate-900">Screen Reader</option>
            </select>
          </div>
        </div>
      </div>

      {/* Accessible Navigation Rail */}
      <nav aria-label="Main application tabs" className="max-w-7xl mx-auto px-4 pb-2">
        <div
          role="tablist"
          aria-label="Main navigation panels"
          className="flex gap-1.5 overflow-x-auto pb-0.5"
        >
          {tabs.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                  isActive
                    ? 'text-white bg-teal-700 shadow-sm'
                    : 'text-slate-700 bg-slate-100/80 border border-slate-200 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-teal-50 text-teal-700 border border-teal-200'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
});

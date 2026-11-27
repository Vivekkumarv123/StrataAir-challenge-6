// ============================================================
// src/App.tsx
// StrataAir AppShell Router and Layout Orchestrator
// ============================================================

import { memo } from 'react';
import { AppContextProvider, useAppContext } from '@/context/AppContext';
import { TabId, AccessibilityMode } from '@/types';
import { Header } from '@/components/Navigation/Header';
import { AlertBanner } from '@/components/shared/AlertBanner';
import { AirTelemetryDashboard } from '@/components/Dashboard/AirTelemetryDashboard';
import { ExposurePlanner } from '@/components/Planner/ExposurePlanner';
import { DailyRoutineOptimizer } from '@/components/Routine/DailyRoutineOptimizer';
import { TransitPlanner } from '@/components/Transit/TransitPlanner';
import { IAQCenter } from '@/components/IAQ/IAQCenter';
import { CommunityHub } from '@/components/Community/CommunityHub';

const AppShell = memo(function AppShell() {
  const { activeTab, alerts, dismissAlert, accessibilityMode } = useAppContext();

  const a11yClasses = [
    accessibilityMode === AccessibilityMode.HighContrast ? 'contrast-125' : '',
    accessibilityMode === AccessibilityMode.ReducedMotion ? 'reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`strata-light-scope min-h-screen bg-[#f4f7f8] text-slate-900 flex flex-col justify-between ${a11yClasses}`}>
      {/* 1. Command Header with Tab Navigation */}
      <Header />

      {/* 2. Global Alert Banner Overlay */}
      <AlertBanner alerts={alerts} onDismiss={dismissAlert} />

      {/* 3. Primary Semantic Landmark Viewport */}
      <main
        id="main-content"
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        tabIndex={-1}
        className="max-w-7xl w-full mx-auto px-4 py-6 flex-1 focus:outline-none"
      >
        {activeTab === TabId.Dashboard && <AirTelemetryDashboard />}
        {activeTab === TabId.Planner && <ExposurePlanner />}
        {activeTab === TabId.Routine && <DailyRoutineOptimizer />}
        {activeTab === TabId.Transit && <TransitPlanner />}
        {activeTab === TabId.IAQ && <IAQCenter />}
        {activeTab === TabId.Community && <CommunityHub />}
      </main>

      {/* 4. Footer Landmark */}
      <footer
        aria-label="Application footer"
        className="border-t border-slate-200 bg-white/90 py-5 text-xs text-slate-600"
      >
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-teal-700 font-display">StrataAir</span>
            <span aria-hidden="true">•</span>
            <span>WCAG 2.2 AA</span>
            <span aria-hidden="true">•</span>
            <span>EPA Breakpoints Standardized</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-slate-600">
            <span>Server-Side Gemini Gateway + Deterministic Fallback</span>
            <span aria-hidden="true">•</span>
            <span>Estimates are non-medical</span>
          </div>
        </div>
      </footer>
    </div>
  );
});

export default function App() {
  return (
    <AppContextProvider>
      <AppShell />
    </AppContextProvider>
  );
}

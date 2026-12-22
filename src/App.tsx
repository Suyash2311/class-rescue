import { useEffect, useMemo, useState } from 'react';
import { createInitialTimetable } from './data/initialData.ts';
import { processDisruption } from './engine/disruptionService.ts';
import { slotOrder } from './engine/timeUtils.ts';
import { validateTimetable } from './engine/validator.ts';
import { getStoredApiKey, saveApiKey } from './services/geminiService.ts';
import type {
  AppSnapshot,
  DisruptionHistoryItem,
  ResolutionOutcome,
  TimetableEntry,
  Unavailability,
} from './types/timetable.ts';
import { AddLectureModal } from './components/AddLectureModal.tsx';
import { DisruptionHistory } from './components/DisruptionHistory.tsx';
import { DisruptionInputPanel } from './components/DisruptionInputPanel.tsx';
import { FreeResourcesPanel } from './components/FreeResourcesPanel.tsx';
import { Header } from './components/Header.tsx';
import { ResolutionPanel } from './components/ResolutionPanel.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { StatsStrip } from './components/StatsStrip.tsx';
import { StudentNoticeCard } from './components/StudentNoticeCard.tsx';
import { TimetableCard } from './components/TimetableCard.tsx';

function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem('classrescue_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [schedule, setSchedule] = useState<TimetableEntry[]>(() => createInitialTimetable());
  const [unavailabilities, setUnavailabilities] = useState<Unavailability[]>([]);
  const [history, setHistory] = useState<DisruptionHistoryItem[]>([]);
  const [lastOutcome, setLastOutcome] = useState<ResolutionOutcome | null>(null);
  const [undoStack, setUndoStack] = useState<AppSnapshot[]>([]);

  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | undefined>(undefined);

  const [apiKey, setApiKey] = useState<string>(() => getStoredApiKey());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addLectureOpen, setAddLectureOpen] = useState(false);

  // Sync theme class on <html> and persist in localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('classrescue_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const liveValidation = useMemo(
    () => validateTimetable(schedule, unavailabilities),
    [schedule, unavailabilities],
  );

  const latestDisruptionId =
    lastOutcome && lastOutcome.status === 'resolved' ? lastOutcome.disruptionId : null;

  const highlightedUnfixableIds = useMemo(() => {
    if (!lastOutcome || lastOutcome.status !== 'no_solution') return new Set<string>();
    return new Set(lastOutcome.unfixableClasses.map((u) => u.entryId));
  }, [lastOutcome]);

  const handleSaveApiKey = (nextKey: string) => {
    saveApiKey(nextKey);
    setApiKey(nextKey);
    setFallbackNotice(undefined);
  };

  const handleAddLecture = (newEntry: TimetableEntry) => {
    const snapshot: AppSnapshot = {
      schedule,
      unavailabilities,
      history,
      lastOutcome,
    };
    setUndoStack((prev) => [...prev, snapshot]);
    setSchedule((prev) =>
      [...prev, newEntry].sort((a, b) => {
        const diff = slotOrder(a.timeSlot) - slotOrder(b.timeSlot);
        if (diff !== 0) return diff;
        return a.className.localeCompare(b.className);
      }),
    );
    setFallbackNotice(undefined);
  };

  const handleSubmitDisruption = async (overrideText?: string) => {
    const query = (overrideText ?? inputText).trim();
    if (!query || isProcessing) return;

    // Guard against duplicate consecutive identical disruptions
    const lastHistoryItem = history[history.length - 1];
    if (
      lastHistoryItem &&
      normalizeQuery(lastHistoryItem.rawInput) === normalizeQuery(query)
    ) {
      setFallbackNotice(
        `Already logged (#${lastHistoryItem.index}): skipping duplicate consecutive disruption.`,
      );
      return;
    }

    setIsProcessing(true);
    setFallbackNotice(undefined);

    try {
      const result = await processDisruption({
        rawInput: query,
        currentSchedule: schedule,
        currentUnavailabilities: unavailabilities,
        currentHistoryLength: history.length,
        apiKeyOverride: apiKey,
      });

      if (result.fallbackNotice) {
        setFallbackNotice(result.fallbackNotice);
      }

      if (result.outcome.status !== 'clarify') {
        const snapshot: AppSnapshot = {
          schedule,
          unavailabilities,
          history,
          lastOutcome,
        };
        setUndoStack((prev) => [...prev, snapshot]);
        setSchedule(result.nextSchedule);
        setUnavailabilities(result.nextUnavailabilities);
        if (result.historyEntry) {
          setHistory((prev) => [...prev, result.historyEntry!]);
        }
      }

      setLastOutcome(result.outcome);
    } catch {
      setLastOutcome({
        disruptionId: `err-${Date.now()}`,
        rawInput: query,
        status: 'clarify',
        source: 'local',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        summary: 'Could not process that message',
        clarifyingQuestion:
          'Something went wrong while analyzing your request. Please rephrase with the faculty/room and time window (e.g., "Patil sir is on leave after 11").',
        clarifyingSuggestions: [
          'Patil sir is on leave after 11',
          'Lab 2 PCs are down today',
        ],
        parsedTargets: [],
        affectedEntryIds: [],
        invalidatedFixes: [],
        changes: [],
        unfixableClasses: [],
        validation: liveValidation,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplySuggestion = (text: string) => {
    setInputText(text);
    void handleSubmitDisruption(text);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setSchedule(prev.schedule);
    setUnavailabilities(prev.unavailabilities);
    setHistory(prev.history);
    setLastOutcome(prev.lastOutcome);
    setFallbackNotice(undefined);
  };

  const handleReset = () => {
    setSchedule(createInitialTimetable());
    setUnavailabilities([]);
    setHistory([]);
    setLastOutcome(null);
    setUndoStack([]);
    setInputText('');
    setFallbackNotice(undefined);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink transition-colors">
      <Header
        validation={liveValidation}
        hasApiKey={Boolean(apiKey)}
        canUndo={undoStack.length > 0}
        historyCount={history.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        onUndo={handleUndo}
        onReset={handleReset}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:py-6">
        <StatsStrip
          schedule={schedule}
          unavailabilities={unavailabilities}
          historyCount={history.length}
          validation={liveValidation}
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left column: Live Timetable + Free Resources + Disruption History */}
          <div className="space-y-5 lg:col-span-7">
            <TimetableCard
              schedule={schedule}
              latestDisruptionId={latestDisruptionId}
              highlightedUnfixableIds={highlightedUnfixableIds}
              onOpenAddLecture={() => setAddLectureOpen(true)}
            />

            <FreeResourcesPanel schedule={schedule} unavailabilities={unavailabilities} />

            <DisruptionHistory history={history} />
          </div>

          {/* Right column: Input + Resolution + Notice */}
          <div className="space-y-5 lg:col-span-5">
            <DisruptionInputPanel
              value={inputText}
              onChange={setInputText}
              onSubmit={handleSubmitDisruption}
              isProcessing={isProcessing}
              hasApiKey={Boolean(apiKey)}
            />

            <ResolutionPanel
              outcome={lastOutcome}
              fallbackNotice={fallbackNotice}
              onApplySuggestion={handleApplySuggestion}
            />

            {lastOutcome?.notice && (
              <StudentNoticeCard notice={lastOutcome.notice} source={lastOutcome.noticeSource} />
            )}
          </div>
        </div>
      </main>

      <footer className="mt-4 border-t border-line bg-surface/60 py-3.5 text-center text-[11px] text-ink-muted transition-colors">
        ClassRescue · Deterministic CSP Solver &amp; Zero-Clash Validator · Gemini 3.5 Flash-Lite
        optional
      </footer>

      <SettingsModal
        open={settingsOpen}
        currentKey={apiKey}
        onSaveKey={handleSaveApiKey}
        onClose={() => setSettingsOpen(false)}
      />

      <AddLectureModal
        open={addLectureOpen}
        schedule={schedule}
        unavailabilities={unavailabilities}
        onAdd={handleAddLecture}
        onClose={() => setAddLectureOpen(false)}
      />
    </div>
  );
}

export default App;

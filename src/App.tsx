import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BookOpen,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Eye,
  GitCompare,
  GraduationCap,
  Layers,
  Menu,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ArmillarySphere } from './components/ArmillarySphere';
import { CloudAccountModal, MigrationModal, type SyncStatus } from './components/CloudAccountModal';
import { InspectorPanel, type InspectionTarget } from './components/InspectorPanel';
import {
  ObservatoryTimeConsole,
  dateToIsoDate,
  dateToTimeStr,
  shiftObservationDate,
  type TimePlaySpeed,
} from './components/ObservatoryTimeConsole';
import { OnboardingCeremony } from './components/OnboardingCeremony';
import { StarfieldCanvas } from './components/StarfieldCanvas';
import { StargazingOverlay } from './components/StargazingOverlay';
import { WesternChart } from './components/WesternChart';
import { ZiWeiChart } from './components/ZiWeiChart';
import { formatCoordinates } from './engines/timezone';
import { computeSkyPlanetsAtDate } from './engines/transits';
import { exportObservatoryChartCardPng } from './utils/chartCardExport';
import { formatZhDate, formatZhDateTime } from './utils/formatters';
import {
  computeCurrentSky,
  computeWesternChart,
  type ChartAspect,
  type HouseCusp,
  type PlanetId,
  type PlanetPosition,
  type ZodiacSignInfo,
} from './engines/western';
import {
  computeZiWeiChart,
  formatPalaceTitle,
  getSanFangSiZhengIndices,
  type ZiWeiPalaceData,
  type ZiWeiStarData,
} from './engines/ziwei';
import {
  archiveStorage,
  DEFAULT_CALCULATION_SETTINGS,
  EMPTY_CONSTELLATION,
  type ArchiveSnapshot,
} from './storage/archiveStorage';
import {
  deleteCloudRow,
  hasLocalArchiveData,
  mergeArchiveSnapshots,
  pullCloudArchive,
  purgeAllCloudArchive,
  pushCloudArchive,
} from './storage/cloudRepository';
import { getSupabaseClient } from './storage/supabaseClient';
import type {
  ActiveRoom,
  BirthProfile,
  CalculationSettings,
  ChartViewMode,
  ConstellationState,
  JournalEntry,
  LifeEvent,
  ReadingDensity,
  SavedSynastry,
} from './types/archive';

// Route-level code splitting for faster initial Observatory paint
const TodayView = lazy(() =>
  import('./components/TodayView').then((m) => ({ default: m.TodayView }))
);
const RosterView = lazy(() =>
  import('./components/RosterView').then((m) => ({ default: m.RosterView }))
);
const SynastryView = lazy(() =>
  import('./components/SynastryView').then((m) => ({ default: m.SynastryView }))
);
const TimelineView = lazy(() =>
  import('./components/TimelineView').then((m) => ({ default: m.TimelineView }))
);
const ConvergenceView = lazy(() =>
  import('./components/ConvergenceView').then((m) => ({ default: m.ConvergenceView }))
);
const CodexView = lazy(() =>
  import('./components/CodexView').then((m) => ({ default: m.CodexView }))
);
const GlossaryView = lazy(() =>
  import('./components/GlossaryView').then((m) => ({ default: m.GlossaryView }))
);
const GlossaryDrawer = lazy(() =>
  import('./components/GlossaryView').then((m) => ({ default: m.GlossaryDrawer }))
);
const DesignSystemView = lazy(() =>
  import('./components/DesignSystemView').then((m) => ({ default: m.DesignSystemView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);

function RoomLoadingFallback() {
  return (
    <div
      className="folio-panel"
      style={{
        padding: 36,
        textAlign: 'center',
        color: 'var(--gold-champagne)',
        letterSpacing: '0.12em',
        fontFamily: 'var(--font-serif-zh)',
      }}
    >
      星軌載入中…
    </div>
  );
}

const MIGRATION_DONE_PREFIX = 'astral_archive.v2.migrated.';

export function App() {
  const [profiles, setProfiles] = useState<BirthProfile[]>(() => archiveStorage.loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string | null>(() => {
    const stored = archiveStorage.loadActiveProfileId();
    const list = archiveStorage.loadProfiles();
    if (stored && list.some((p) => p.id === stored)) return stored;
    return list[0]?.id ?? null;
  });
  const [settings, setSettings] = useState<CalculationSettings>(() => archiveStorage.loadSettings());

  // Phase 2 persistent collections
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() =>
    archiveStorage.loadJournalEntries()
  );
  const [lifeEvents, setLifeEvents] = useState<LifeEvent[]>(() => archiveStorage.loadLifeEvents());
  const [savedSynastries, setSavedSynastries] = useState<SavedSynastry[]>(() =>
    archiveStorage.loadSavedSynastries()
  );
  const [constellation, setConstellation] = useState<ConstellationState>(() =>
    archiveStorage.loadConstellation()
  );

  // Cloud auth & sync state
  const [configVersion, setConfigVersion] = useState(0);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);

  // First-login local-to-cloud migration prompt
  const [migrationPending, setMigrationPending] = useState<{
    user: User;
    localSnapshot: ArchiveSnapshot;
    cloudSnapshot: ArchiveSnapshot;
  } | null>(null);
  const [migrationBusy, setMigrationBusy] = useState(false);

  const [showCeremony, setShowCeremony] = useState<boolean>(() => profiles.length === 0);
  const [activeRoom, setActiveRoom] = useState<ActiveRoom>('chart');
  const [chartMode, setChartMode] = useState<ChartViewMode>('split');
  const [density, setDensity] = useState<ReadingDensity>('pro');
  const [lastNonImmersiveDensity, setLastNonImmersiveDensity] = useState<'overview' | 'pro'>('pro');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);

  // Stage 3: Global Shared Observation Time Console state
  const [observationDate, setObservationDate] = useState<Date>(() => new Date());
  const [realNow, setRealNow] = useState<Date>(() => new Date());
  const [isPlayingTime, setIsPlayingTime] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<TimePlaySpeed>('day');
  const [timeConsoleExpanded, setTimeConsoleExpanded] = useState(false);

  const [stargazing, setStargazing] = useState(false);
  const [skyPaused, setSkyPaused] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [motionPopoverOpen, setMotionPopoverOpen] = useState(false);

  // Stage 4: Accessible Motion & Background Animation Preferences (persisted locally)
  const [motionPrefs, setMotionPrefs] = useState<{
    reducedMotion: boolean;
    disableBgAnimation: boolean;
  }>(() => {
    try {
      const raw = window.localStorage.getItem('astral_archive_motion_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          reducedMotion: Boolean(parsed.reducedMotion),
          disableBgAnimation: Boolean(parsed.disableBgAnimation),
        };
      }
    } catch {
      // ignore storage errors
    }
    return { reducedMotion: false, disableBgAnimation: false };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('astral_archive_motion_v1', JSON.stringify(motionPrefs));
    } catch {
      // ignore storage errors
    }
    document.documentElement.classList.toggle('is-reduced-motion', motionPrefs.reducedMotion);
  }, [motionPrefs]);

  // Keep real-time clock reference fresh every minute
  useEffect(() => {
    const id = window.setInterval(() => setRealNow(new Date()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Auto-play time advancement driving real deterministic ephemeris & Zi Wei calculations
  useEffect(() => {
    if (!isPlayingTime) return;
    const id = window.setInterval(() => {
      setObservationDate((prev) => {
        if (playSpeed === 'day') return shiftObservationDate(prev, { days: 1 });
        if (playSpeed === 'week') return shiftObservationDate(prev, { days: 7 });
        if (playSpeed === 'month') return shiftObservationDate(prev, { months: 1 });
        return shiftObservationDate(prev, { years: 1 });
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [isPlayingTime, playSpeed]);

  const horoscopeYear = observationDate.getFullYear();
  const handleHoroscopeYearChange = (nextYear: number) => {
    setObservationDate((prev) => {
      const d = new Date(prev.getTime());
      d.setFullYear(nextYear);
      return d;
    });
  };

  // Escape exits full-screen immersive chart mode cleanly
  useEffect(() => {
    if (density !== 'immersive') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDensity(lastNonImmersiveDensity);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [density, lastNonImmersiveDensity]);

  const selectDensityMode = (mode: ReadingDensity) => {
    if (mode !== 'immersive') {
      setLastNonImmersiveDensity(mode);
    }
    setDensity(mode);
  };

  const toggleImmersiveChart = () => {
    if (density === 'immersive') {
      setDensity(lastNonImmersiveDensity);
    } else {
      setLastNonImmersiveDensity(density);
      setDensity('immersive');
    }
  };

  // Pre-selected pair for Synastry room
  const [synastryPair, setSynastryPair] = useState<{ a: string | null; b: string | null }>({
    a: null,
    b: null,
  });

  // Glossary slide-over drawer state
  const [glossaryDrawerOpen, setGlossaryDrawerOpen] = useState(false);
  const [glossaryTermId, setGlossaryTermId] = useState<string | null>(null);

  // Interactive selection states for Personal Chart
  const [inspection, setInspection] = useState<InspectionTarget | null>(null);
  const [selectedZiWeiPalaceIdx, setSelectedZiWeiPalaceIdx] = useState<number | null>(null);
  const [selectedZiWeiStarName, setSelectedZiWeiStarName] = useState<string | null>(null);
  const [selectedWesternPlanetId, setSelectedWesternPlanetId] = useState<PlanetId | null>(null);
  const [selectedWesternAspectId, setSelectedWesternAspectId] = useState<string | null>(null);
  const [selectedWesternHouseNum, setSelectedWesternHouseNum] = useState<number | null>(null);

  const buildCurrentSnapshot = useCallback((): ArchiveSnapshot => {
    return {
      profiles,
      activeProfileId,
      settings,
      journalEntries,
      lifeEvents,
      savedSynastries,
      constellation,
    };
  }, [profiles, activeProfileId, settings, journalEntries, lifeEvents, savedSynastries, constellation]);

  const snapshotRef = useRef<ArchiveSnapshot>(buildCurrentSnapshot());
  useEffect(() => {
    snapshotRef.current = buildCurrentSnapshot();
  }, [buildCurrentSnapshot]);

  const applySnapshotLocally = useCallback((snap: ArchiveSnapshot) => {
    setProfiles(snap.profiles);
    setActiveProfileId(snap.activeProfileId);
    setSettings(snap.settings);
    setJournalEntries(snap.journalEntries);
    setLifeEvents(snap.lifeEvents);
    setSavedSynastries(snap.savedSynastries);
    setConstellation(snap.constellation);

    archiveStorage.saveProfiles(snap.profiles);
    archiveStorage.saveActiveProfileId(snap.activeProfileId);
    archiveStorage.saveSettings(snap.settings);
    archiveStorage.saveJournalEntries(snap.journalEntries);
    archiveStorage.saveLifeEvents(snap.lifeEvents);
    archiveStorage.saveSavedSynastries(snap.savedSynastries);
    archiveStorage.saveConstellation(snap.constellation);

    if (snap.profiles.length > 0) {
      setShowCeremony(false);
    }
  }, []);

  // Debounced background cloud push when authenticated
  const syncTimerRef = useRef<number | null>(null);
  const scheduleCloudPush = useCallback(
    (overrideSnap?: ArchiveSnapshot) => {
      if (!cloudUser || migrationPending) return;
      const client = getSupabaseClient();
      if (!client) return;

      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
      setSyncStatus('syncing');
      setSyncError(null);

      syncTimerRef.current = window.setTimeout(async () => {
        try {
          await pushCloudArchive(client, cloudUser.id, overrideSnap ?? snapshotRef.current);
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
        } catch (err) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '背景同步失敗');
        }
      }, 450);
    },
    [cloudUser, migrationPending]
  );

  // Initialize Supabase session listener & pull/migration check on sign-in
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setCloudUser(null);
      setSyncStatus('guest');
      return;
    }

    let cancelled = false;

    const handleAuthenticatedUser = async (user: User) => {
      if (cancelled) return;
      setCloudUser(user);
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const { snapshot: cloudSnap, hasCloudData } = await pullCloudArchive(client, user.id);
        if (cancelled) return;

        const localSnap = snapshotRef.current;
        const alreadyMigrated = Boolean(
          window.localStorage.getItem(`${MIGRATION_DONE_PREFIX}${user.id}`)
        );

        if (!alreadyMigrated && hasLocalArchiveData(localSnap)) {
          // Always confirm before merging or overwriting local guest data
          setMigrationPending({
            user,
            localSnapshot: localSnap,
            cloudSnapshot: cloudSnap,
          });
          setSyncStatus('synced');
          return;
        }

        if (hasCloudData) {
          applySnapshotLocally(cloudSnap);
        }
        window.localStorage.setItem(`${MIGRATION_DONE_PREFIX}${user.id}`, '1');
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : '雲端連線失敗');
      }
    };

    client.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      if (data.session?.user) {
        handleAuthenticatedUser(data.session.user);
      } else {
        setCloudUser(null);
        setSyncStatus('guest');
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      if (session?.user) {
        handleAuthenticatedUser(session.user);
      } else {
        setCloudUser(null);
        setSyncStatus('guest');
        setLastSyncedAt(null);
        setMigrationPending(null);
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [configVersion, applySnapshotLocally]);

  const handleManualSync = async () => {
    const client = getSupabaseClient();
    if (!client || !cloudUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const { snapshot: cloudSnap } = await pullCloudArchive(client, cloudUser.id);
      const merged = mergeArchiveSnapshots(snapshotRef.current, cloudSnap);
      applySnapshotLocally(merged);
      await pushCloudArchive(client, cloudUser.id, merged);
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncStatus('error');
      const msg = err instanceof Error ? err.message : '同步失敗';
      setSyncError(msg);
      throw err;
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    setCloudUser(null);
    setSyncStatus('guest');
    setLastSyncedAt(null);
    setMigrationPending(null);
  };

  const handlePurgeCloudData = async () => {
    const client = getSupabaseClient();
    if (!client || !cloudUser) return;
    await purgeAllCloudArchive(client, cloudUser.id);
    setLastSyncedAt(new Date().toISOString());
  };

  const handleMigrationMerge = async () => {
    if (!migrationPending) return;
    const client = getSupabaseClient();
    if (!client) return;
    setMigrationBusy(true);
    try {
      const merged = mergeArchiveSnapshots(
        migrationPending.localSnapshot,
        migrationPending.cloudSnapshot
      );
      applySnapshotLocally(merged);
      await pushCloudArchive(client, migrationPending.user.id, merged);
      window.localStorage.setItem(`${MIGRATION_DONE_PREFIX}${migrationPending.user.id}`, '1');
      setMigrationPending(null);
      setSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '資料遷移失敗');
    } finally {
      setMigrationBusy(false);
    }
  };

  const handleMigrationUseCloudOnly = async (exportBackupFirst: boolean) => {
    if (!migrationPending) return;
    if (exportBackupFirst) handleExportJson();
    applySnapshotLocally(migrationPending.cloudSnapshot);
    window.localStorage.setItem(`${MIGRATION_DONE_PREFIX}${migrationPending.user.id}`, '1');
    setMigrationPending(null);
    setSyncStatus('synced');
    setLastSyncedAt(new Date().toISOString());
  };

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null,
    [profiles, activeProfileId]
  );

  const handleResetToNow = useCallback(() => {
    setIsPlayingTime(false);
    const now = new Date();
    setRealNow(now);
    setObservationDate(now);
  }, []);

  const handleJumpToBirth = useCallback(() => {
    if (!activeProfile) return;
    setIsPlayingTime(false);
    const [y, m, d] = activeProfile.birthDate.split('-').map(Number);
    const [hh, mm] = (activeProfile.timeUnknown ? '12:00' : activeProfile.birthTime)
      .split(':')
      .map(Number);
    if (y && m && d) {
      setObservationDate(new Date(y, m - 1, d, hh || 12, mm || 0, 0));
    }
  }, [activeProfile]);

  const currentSky = useMemo(() => computeCurrentSky(observationDate), [observationDate]);

  const transitPlanets = useMemo(
    () => computeSkyPlanetsAtDate(observationDate),
    [observationDate]
  );

  const ziweiChart = useMemo(() => {
    if (!activeProfile) return null;
    return computeZiWeiChart(activeProfile, settings.ziwei, observationDate);
  }, [activeProfile, settings.ziwei, observationDate]);

  const westernChart = useMemo(() => {
    if (!activeProfile) return null;
    return computeWesternChart(activeProfile, settings.western);
  }, [activeProfile, settings.western]);

  // Reset viewport scroll cleanly when switching rooms
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeRoom]);

  // Set default inspection target to Soul Palace when switching profile
  useEffect(() => {
    if (!ziweiChart) return;
    const soul = ziweiChart.palaces[ziweiChart.soulPalaceIndex];
    if (soul) {
      const sf = getSanFangSiZhengIndices(soul.index);
      const sfPalaces = sf.all.map((i) => ziweiChart.palaces[i]).filter(Boolean);
      setSelectedZiWeiPalaceIdx(soul.index);
      setSelectedZiWeiStarName(null);
      setSelectedWesternPlanetId(null);
      setSelectedWesternAspectId(null);
      setSelectedWesternHouseNum(null);
      setInspection({ kind: 'ziwei-palace', palace: soul, sanFangPalaces: sfPalaces });
    }
  }, [activeProfile?.id, settings.ziwei.algorithm]);

  const handleOpenGlossaryTerm = (termId: string) => {
    setGlossaryTermId(termId);
    setGlossaryDrawerOpen(true);
  };

  const handleCeremonyComplete = (newProfile: BirthProfile) => {
    const exists = profiles.some((p) => p.id === newProfile.id);
    const updated = exists ? profiles : [...profiles, newProfile];
    setProfiles(updated);
    setActiveProfileId(newProfile.id);
    archiveStorage.saveProfiles(updated);
    archiveStorage.saveActiveProfileId(newProfile.id);
    setShowCeremony(false);
    setActiveRoom('chart');
    scheduleCloudPush({ ...snapshotRef.current, profiles: updated, activeProfileId: newProfile.id });
  };

  const handleUpdateSettings = (next: CalculationSettings) => {
    setSettings(next);
    archiveStorage.saveSettings(next);
    scheduleCloudPush({ ...snapshotRef.current, settings: next });
  };

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    archiveStorage.saveActiveProfileId(id);
    setActiveRoom('chart');
    scheduleCloudPush({ ...snapshotRef.current, activeProfileId: id });
  };

  const handleUpdateProfile = (updatedProfile: BirthProfile) => {
    const next = profiles.map((p) => (p.id === updatedProfile.id ? updatedProfile : p));
    setProfiles(next);
    archiveStorage.saveProfiles(next);
    scheduleCloudPush({ ...snapshotRef.current, profiles: next });
  };

  const handleAddProfilesBatch = (items: BirthProfile[]) => {
    const existingIds = new Set(profiles.map((p) => p.id));
    const toAdd = items.filter((i) => !existingIds.has(i.id));
    if (toAdd.length === 0) return;
    const next = [...profiles, ...toAdd];
    setProfiles(next);
    archiveStorage.saveProfiles(next);
    scheduleCloudPush({ ...snapshotRef.current, profiles: next });
  };

  const handleDeleteProfile = (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    const nextActive = activeProfileId === id ? next[0]?.id ?? null : activeProfileId;
    setProfiles(next);
    archiveStorage.saveProfiles(next);
    if (activeProfileId === id) {
      setActiveProfileId(nextActive);
      archiveStorage.saveActiveProfileId(nextActive);
    }
    const client = getSupabaseClient();
    if (client && cloudUser) {
      deleteCloudRow(client, cloudUser.id, 'birth_profiles', id).catch(() => {});
      scheduleCloudPush({ ...snapshotRef.current, profiles: next, activeProfileId: nextActive });
    }
  };

  // Phase 2 persistence handlers (local immediate + cloud sync)
  const handleSaveJournalEntry = (entry: JournalEntry) => {
    const exists = journalEntries.some((e) => e.id === entry.id);
    const next = exists
      ? journalEntries.map((e) => (e.id === entry.id ? entry : e))
      : [...journalEntries, entry];
    setJournalEntries(next);
    archiveStorage.saveJournalEntries(next);
    scheduleCloudPush({ ...snapshotRef.current, journalEntries: next });
  };

  const handleDeleteJournalEntry = (id: string) => {
    const next = journalEntries.filter((e) => e.id !== id);
    setJournalEntries(next);
    archiveStorage.saveJournalEntries(next);
    const client = getSupabaseClient();
    if (client && cloudUser) {
      deleteCloudRow(client, cloudUser.id, 'journal_entries', id).catch(() => {});
    }
  };

  const handleAddLifeEvent = (event: LifeEvent) => {
    const next = [...lifeEvents, event];
    setLifeEvents(next);
    archiveStorage.saveLifeEvents(next);
    scheduleCloudPush({ ...snapshotRef.current, lifeEvents: next });
  };

  const handleDeleteLifeEvent = (id: string) => {
    const next = lifeEvents.filter((e) => e.id !== id);
    setLifeEvents(next);
    archiveStorage.saveLifeEvents(next);
    const client = getSupabaseClient();
    if (client && cloudUser) {
      deleteCloudRow(client, cloudUser.id, 'life_events', id).catch(() => {});
    }
  };

  const handleSaveSynastry = (item: SavedSynastry) => {
    const exists = savedSynastries.some((s) => s.id === item.id);
    const next = exists
      ? savedSynastries.map((s) => (s.id === item.id ? item : s))
      : [...savedSynastries, item];
    setSavedSynastries(next);
    archiveStorage.saveSavedSynastries(next);
    scheduleCloudPush({ ...snapshotRef.current, savedSynastries: next });
  };

  const handleDeleteSynastry = (id: string) => {
    const next = savedSynastries.filter((s) => s.id !== id);
    setSavedSynastries(next);
    archiveStorage.saveSavedSynastries(next);
    const client = getSupabaseClient();
    if (client && cloudUser) {
      deleteCloudRow(client, cloudUser.id, 'saved_synastries', id).catch(() => {});
    }
  };

  const handleUpdateConstellation = (next: ConstellationState) => {
    setConstellation(next);
    archiveStorage.saveConstellation(next);
    scheduleCloudPush({ ...snapshotRef.current, constellation: next });
  };

  const handleSaveCustomNote = (noteKey: string, text: string) => {
    const nextNotes = { ...(constellation.customNotes ?? {}) };
    if (text.trim()) {
      nextNotes[noteKey] = text.trim();
    } else {
      delete nextNotes[noteKey];
    }
    handleUpdateConstellation({
      ...constellation,
      customNotes: nextNotes,
    });
  };

  const handleStartSynastry = (aId: string, bId: string) => {
    setSynastryPair({ a: aId, b: bId });
    setActiveRoom('synastry');
  };

  const handleExportJson = () => {
    const json = archiveStorage.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astral-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string) => {
    const imported = archiveStorage.importJson(raw);
    applySnapshotLocally(imported);
    scheduleCloudPush(imported);
  };

  const handleClearLocalData = () => {
    archiveStorage.clearAll();
    setProfiles([]);
    setActiveProfileId(null);
    setSettings(DEFAULT_CALCULATION_SETTINGS);
    setJournalEntries([]);
    setLifeEvents([]);
    setSavedSynastries([]);
    setConstellation(EMPTY_CONSTELLATION);
    setShowCeremony(true);
  };

  // Selection callbacks syncing charts <-> inspector
  const handleSelectZiWeiPalace = (palace: ZiWeiPalaceData, sanFangPalaces: ZiWeiPalaceData[]) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(null);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'ziwei-palace', palace, sanFangPalaces });
  };

  const handleSelectZiWeiStar = (star: ZiWeiStarData, palace: ZiWeiPalaceData) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(star.name);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'ziwei-star', star, palace });
  };

  const handleSelectZiWeiMutagen = (
    mutagen: '祿' | '權' | '科' | '忌',
    starName: string,
    palace: ZiWeiPalaceData
  ) => {
    setSelectedZiWeiPalaceIdx(palace.index);
    setSelectedZiWeiStarName(starName);
    setInspection({ kind: 'ziwei-mutagen', mutagen, starName, palace });
  };

  const handleSelectWesternPlanet = (planet: PlanetPosition, relatedAspects: ChartAspect[]) => {
    setSelectedWesternPlanetId(planet.id);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(planet.house);
    setInspection({ kind: 'western-planet', planet, aspects: relatedAspects });
  };

  const handleSelectWesternHouse = (house: HouseCusp, planetsInHouse: PlanetPosition[]) => {
    setSelectedWesternHouseNum(house.house);
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setInspection({ kind: 'western-house', house, planetsInHouse });
  };

  const handleSelectWesternAspect = (aspect: ChartAspect) => {
    setSelectedWesternAspectId(aspect.id);
    setSelectedWesternPlanetId(null);
    setInspection({ kind: 'western-aspect', aspect });
  };

  const handleSelectWesternSign = (sign: ZodiacSignInfo, planetsInSign: PlanetPosition[]) => {
    setSelectedWesternPlanetId(null);
    setSelectedWesternAspectId(null);
    setSelectedWesternHouseNum(null);
    setInspection({ kind: 'western-sign', sign, planetsInSign });
  };

  if (showCeremony || !activeProfile) {
    return (
      <>
        <StarfieldCanvas
          reducedMotion={motionPrefs.reducedMotion}
          disableAnimation={motionPrefs.disableBgAnimation}
          moonIllumination={currentSky.moonIllumination}
        />
        <CloudAccountModal
          open={cloudModalOpen}
          user={cloudUser}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          syncError={syncError}
          onClose={() => setCloudModalOpen(false)}
          onConfigChanged={() => setConfigVersion((v) => v + 1)}
          onManualSync={handleManualSync}
          onSignOut={handleSignOut}
          onExportJson={handleExportJson}
          onPurgeCloudData={handlePurgeCloudData}
        />
        {migrationPending && (
          <MigrationModal
            open
            userEmail={migrationPending.user.email ?? ''}
            localSnapshot={migrationPending.localSnapshot}
            cloudSnapshot={migrationPending.cloudSnapshot}
            busy={migrationBusy}
            onMergeAndSync={handleMigrationMerge}
            onUseCloudOnly={handleMigrationUseCloudOnly}
            onCancelSignOut={handleSignOut}
          />
        )}
        <OnboardingCeremony
          existingProfiles={profiles}
          onComplete={handleCeremonyComplete}
          onCancel={profiles.length > 0 ? () => setShowCeremony(false) : undefined}
        />
      </>
    );
  }

  const navigate = (room: ActiveRoom) => {
    setActiveRoom(room);
    setMobileNavOpen(false);
    setMotionPopoverOpen(false);
  };

  return (
    <>
      <StarfieldCanvas
        stargazingMode={stargazing}
        paused={stargazing && skyPaused}
        reducedMotion={motionPrefs.reducedMotion}
        disableAnimation={motionPrefs.disableBgAnimation}
        moonIllumination={currentSky.moonIllumination}
      />

      {/* Cloud Account & Migration Modals */}
      <CloudAccountModal
        open={cloudModalOpen}
        user={cloudUser}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        onClose={() => setCloudModalOpen(false)}
        onConfigChanged={() => setConfigVersion((v) => v + 1)}
        onManualSync={handleManualSync}
        onSignOut={handleSignOut}
        onExportJson={handleExportJson}
        onPurgeCloudData={handlePurgeCloudData}
      />

      {migrationPending && (
        <MigrationModal
          open
          userEmail={migrationPending.user.email ?? ''}
          localSnapshot={migrationPending.localSnapshot}
          cloudSnapshot={migrationPending.cloudSnapshot}
          busy={migrationBusy}
          onMergeAndSync={handleMigrationMerge}
          onUseCloudOnly={handleMigrationUseCloudOnly}
          onCancelSignOut={handleSignOut}
        />
      )}

      {/* Slide-over Glossary Quick Reference Drawer */}
      {glossaryDrawerOpen && (
        <Suspense fallback={null}>
          <GlossaryDrawer
            open={glossaryDrawerOpen}
            termId={glossaryTermId}
            onClose={() => setGlossaryDrawerOpen(false)}
            onOpenFullRoom={() => navigate('glossary')}
          />
        </Suspense>
      )}

      {/* Stage 4: Motion & Background Animation Preferences Popover */}
      {motionPopoverOpen && (
        <>
          <div
            className="motion-popover-backdrop"
            onClick={() => setMotionPopoverOpen(false)}
          />
          <div
            id="motion-prefs-popover"
            className="folio-panel folio-fiducial motion-popover animate-enter"
            role="dialog"
            aria-label="動態與星空視覺設定"
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow">動態與星空體驗設定</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: 4 }}
                onClick={() => setMotionPopoverOpen(false)}
                aria-label="關閉動態設定"
              >
                <X size={14} />
              </button>
            </div>

            <label className="motion-toggle-row" htmlFor="toggle-reduced-motion">
              <div>
                <div style={{ fontSize: 13, color: 'var(--ink-ivory)', fontWeight: 500 }}>
                  降低動態效果
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  停用頁面轉場、視差位移、流星與命盤漸進動畫
                </div>
              </div>
              <input
                id="toggle-reduced-motion"
                type="checkbox"
                checked={motionPrefs.reducedMotion}
                onChange={(e) =>
                  setMotionPrefs((prev) => ({ ...prev, reducedMotion: e.target.checked }))
                }
              />
            </label>

            <hr className="hairline-divider" />

            <label className="motion-toggle-row" htmlFor="toggle-disable-bg-anim">
              <div>
                <div style={{ fontSize: 13, color: 'var(--ink-ivory)', fontWeight: 500 }}>
                  關閉背景星空動畫
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
                  保留靜態深空星幕，降低裝置耗電與畫面干擾
                </div>
              </div>
              <input
                id="toggle-disable-bg-anim"
                type="checkbox"
                checked={motionPrefs.disableBgAnimation}
                onChange={(e) =>
                  setMotionPrefs((prev) => ({ ...prev, disableBgAnimation: e.target.checked }))
                }
              />
            </label>
          </div>
        </>
      )}

      {/* Stage 4: Deepened Stargazing Mode (Armillary + Web Audio Ambience + Pause/HUD controls) */}
      {stargazing && (
        <>
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              opacity: 0.34,
            }}
          >
            <ArmillarySphere />
          </div>
          <StargazingOverlay
            observationDate={observationDate}
            currentSky={currentSky}
            skyPaused={skyPaused}
            onToggleSkyPaused={() => setSkyPaused((v) => !v)}
            onExit={() => {
              setStargazing(false);
              setSkyPaused(false);
            }}
          />
        </>
      )}

      <div className={`observatory-shell ${stargazing ? 'is-stargazing' : ''}`}>
        {/* Top Observatory Bar */}
        <header className="observatory-topbar observatory-chrome">
          <div className="topbar-left">
            <button
              type="button"
              className="btn btn-ghost btn-sm mobile-menu-btn"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="切換側邊導覽"
            >
              {mobileNavOpen ? <X size={17} /> : <Menu size={17} />}
            </button>

            <button
              type="button"
              id="desktop-sidebar-toggle"
              className="btn btn-ghost btn-sm desktop-sidebar-btn"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? '展開側邊導覽列' : '收合側邊導覽列'}
              title={sidebarCollapsed ? '展開側邊導覽列' : '收合側邊導覽列以放大命盤空間'}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>

            <button
              type="button"
              className="brand-mark"
              onClick={() => navigate('chart')}
            >
              <Compass size={20} color="var(--gold-champagne)" strokeWidth={1.5} />
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.15 }}>
                <span className="brand-mark-title">星籍</span>
                <span className="brand-mark-en">Astral Archive</span>
              </div>
            </button>

            {/* Live Astronomical Sky Ticker (clickable to jump to Today Observatory) */}
            <button
              type="button"
              className="sky-ticker"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate('today')}
              title="點擊前往「今日天象」觀測台"
            >
              <span className="sky-ticker-item">
                <Sun size={12} color="var(--gold-champagne)" />
                <span>
                  太陽 {currentSky.sunSign.name}{' '}
                  <span className="font-mono-num">{currentSky.sunDegree}</span>
                </span>
              </span>
              <span className="sky-ticker-dot" />
              <span className="sky-ticker-item">
                <Moon size={12} color="var(--gold-champagne)" />
                <span>
                  {currentSky.moonPhaseName.split('·')[0].trim()}（{currentSky.moonIllumination}%）
                </span>
              </span>
              {currentSky.retrogradePlanets.length > 0 && (
                <>
                  <span className="sky-ticker-dot" />
                  <span className="sky-ticker-item" style={{ color: '#dfa69c' }}>
                    ℞ 逆行：{currentSky.retrogradePlanets.map((r) => r.name).join('・')}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              id="open-cloud-account-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => setCloudModalOpen(true)}
              title={
                cloudUser
                  ? `已登入 ${cloudUser.email}（點擊管理雲端同步）`
                  : '目前為本機訪客模式，點擊登入啟用跨裝置雲端同步'
              }
            >
              {cloudUser ? (
                <Cloud size={14} color="#88b392" />
              ) : (
                <CloudOff size={14} color="var(--ink-muted)" />
              )}
              <span>
                {cloudUser
                  ? syncStatus === 'syncing'
                    ? '同步中…'
                    : syncStatus === 'error'
                      ? '待同步'
                      : '已同步'
                  : '雲端登入'}
              </span>
            </button>

            <button
              type="button"
              id="open-glossary-drawer-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setGlossaryTermId(null);
                setGlossaryDrawerOpen(true);
              }}
              title="隨時查詢飛入、自化、三方四正、容許度等名詞解釋"
            >
              <GraduationCap size={15} color="var(--gold-champagne)" />
              <span>小學堂</span>
            </button>

            <button
              type="button"
              id="motion-prefs-btn"
              className={`btn btn-ghost btn-sm ${
                motionPopoverOpen || motionPrefs.reducedMotion || motionPrefs.disableBgAnimation
                  ? 'is-toggled'
                  : ''
              }`}
              onClick={() => setMotionPopoverOpen((v) => !v)}
              title="調整動態效果或關閉背景星空動畫"
              aria-label="動態效果設定"
            >
              <SlidersHorizontal size={14} />
              <span>動態</span>
            </button>

            <button
              type="button"
              id="enter-stargazing-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMotionPopoverOpen(false);
                setStargazing(true);
              }}
              title="隱藏介面，沉浸欣賞深空星幕、星雲與環境星音"
            >
              <Eye size={14} />
              <span>觀星模式</span>
            </button>

            <button
              type="button"
              id="open-ceremony-btn"
              className="btn btn-sm"
              onClick={() => setShowCeremony(true)}
              title="重溫開場天球儀式或建立新人物"
            >
              <Plus size={13} />
              <span>新建星籍</span>
            </button>

            <button
              type="button"
              className="profile-pill"
              onClick={() => navigate('roster')}
              title="管理人物名冊或切換觀測人物"
            >
              <span
                className="profile-avatar-dot"
                style={{ background: activeProfile.avatarTint }}
              >
                {activeProfile.name.slice(0, 1)}
              </span>
              <span>{activeProfile.name}</span>
            </button>
          </div>
        </header>

        {/* Body Layout */}
        <div
          className={`observatory-body observatory-chrome ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}
        >
          {/* Sidebar Navigation */}
          <nav
            className={`observatory-sidebar ${mobileNavOpen ? 'is-open' : ''}`}
            aria-label="星籍導覽"
          >
            <div>
              <div className="nav-section-title">核心觀測</div>
              <div className="nav-list">
                {(
                  [
                    ['today', '今日天象', Sun],
                    ['chart', '個人命盤', Compass],
                    ['roster', '群星名冊', Users],
                    ['synastry', '雙星交會', GitCompare],
                    ['timeline', '人生長廊', Clock],
                    ['convergence', '東西方交會', Layers],
                  ] as const
                ).map(([room, label, Icon]) => (
                  <button
                    key={room}
                    type="button"
                    id={`nav-${room}`}
                    className={`nav-item ${activeRoom === room ? 'is-active' : ''}`}
                    onClick={() => navigate(room)}
                    title={sidebarCollapsed ? label : undefined}
                  >
                    <span className="nav-item-main">
                      <Icon size={16} />
                      <span className="nav-item-label">{label}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <hr className="hairline-divider" />

            <div>
              <div className="nav-section-title">典藏與知識</div>
              <div className="nav-list">
                {(
                  [
                    ['codex', '星曜圖鑑', BookOpen],
                    ['glossary', '星象小學堂', GraduationCap],
                  ] as const
                ).map(([room, label, Icon]) => (
                  <button
                    key={room}
                    type="button"
                    id={`nav-${room}`}
                    className={`nav-item ${activeRoom === room ? 'is-active' : ''}`}
                    onClick={() => navigate(room)}
                    title={sidebarCollapsed ? label : undefined}
                  >
                    <span className="nav-item-main">
                      <Icon size={16} />
                      <span className="nav-item-label">{label}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="sidebar-footer-note" style={{ marginTop: 'auto', paddingTop: 12 }}>
              <div
                style={{
                  padding: '10px 11px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--brass-hairline)',
                  background: 'rgba(11, 17, 31, 0.55)',
                  fontSize: 11.5,
                  color: 'var(--ink-muted)',
                  lineHeight: 1.65,
                }}
              >
                <div style={{ color: 'var(--gold-champagne)', marginBottom: 3 }}>
                  {cloudUser ? '雲端加密同步啟用中' : '零 AI 額度純運算模式'}
                </div>
                {cloudUser
                  ? '私人星籍受帳號 RLS 隔離保護，跨裝置自動同步。'
                  : '所有星盤由本機星曆與曆法即時解算，免登入即可完整使用。'}
              </div>
            </div>
          </nav>

          {/* Main Workspace Area */}
          <main className="observatory-main">
            {/* Stage 3: Global Shared Observation Time Console (synced across Today, Chart, Synastry, Timeline) */}
            {(activeRoom === 'today' ||
              activeRoom === 'chart' ||
              activeRoom === 'synastry' ||
              activeRoom === 'timeline') && (
              timeConsoleExpanded ? (
                <ObservatoryTimeConsole
                  observationDate={observationDate}
                  realNow={realNow}
                  activeProfile={activeProfile}
                  isPlaying={isPlayingTime}
                  playSpeed={playSpeed}
                  onChangeObservationDate={setObservationDate}
                  onTogglePlay={() => setIsPlayingTime((v) => !v)}
                  onChangePlaySpeed={setPlaySpeed}
                  onResetToNow={handleResetToNow}
                  onJumpToBirth={handleJumpToBirth}
                  onClose={() => setTimeConsoleExpanded(false)}
                />
              ) : (
                <div
                  id="global-time-dock"
                  className={`time-dock-compact ${
                    dateToIsoDate(observationDate) !== dateToIsoDate(realNow) ? 'is-time-traveling' : ''
                  }`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--gold-champagne)', fontWeight: 500 }}>
                      <Clock size={14} /> 全站觀測時間
                    </span>
                    <strong className="font-mono-num" style={{ color: 'var(--ink-ivory)' }}>
                      {formatZhDate(dateToIsoDate(observationDate))} · {dateToTimeStr(observationDate)}
                    </strong>
                    <span className="tag tag-muted" style={{ fontSize: 11, padding: '1px 7px' }}>
                      {isPlayingTime
                        ? '推演播放中'
                        : dateToIsoDate(observationDate) === activeProfile.birthDate
                          ? '出生那一刻'
                          : dateToIsoDate(observationDate) === dateToIsoDate(realNow)
                            ? '即時真實天象'
                            : '時間旅行觀測中'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      id="dock-play-toggle"
                      className={`btn btn-sm ${isPlayingTime ? 'btn-ceremony' : 'btn-ghost'}`}
                      onClick={() => setIsPlayingTime((v) => !v)}
                    >
                      {isPlayingTime ? <Pause size={12} /> : <Play size={12} />}
                      <span>{isPlayingTime ? '暫停' : '播放'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleResetToNow}
                      title="返回目前真實時間"
                    >
                      <RotateCcw size={12} /> 現在
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleJumpToBirth}
                      title="返回出生那一刻"
                    >
                      <Sparkles size={12} /> 出生日
                    </button>
                    <button
                      type="button"
                      id="toggle-time-console-btn"
                      className="btn btn-sm"
                      onClick={() => setTimeConsoleExpanded(true)}
                    >
                      <Clock size={12} /> 展開天文鐘
                    </button>
                  </div>
                </div>
              )
            )}

            <div key={activeRoom} className="room-transition-stage">
              <Suspense fallback={<RoomLoadingFallback />}>
                {activeRoom === 'today' && (
                <TodayView
                  profile={activeProfile}
                  settings={settings}
                  journalEntries={journalEntries}
                  onSaveJournalEntry={handleSaveJournalEntry}
                  onDeleteJournalEntry={handleDeleteJournalEntry}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
                  observationDate={observationDate}
                  onChangeObservationDate={setObservationDate}
                />
              )}

              {activeRoom === 'chart' && ziweiChart && westernChart && (() => {
                const soulPalace = ziweiChart.palaces[ziweiChart.soulPalaceIndex];
                const bodyPalace = ziweiChart.palaces[ziweiChart.bodyPalaceIndex];
                const sunPlanet = westernChart.planets.find((p) => p.id === 'sun');
                const moonPlanet = westernChart.planets.find((p) => p.id === 'moon');
                const handleInspectorSelectPalace = (palace: ZiWeiPalaceData) => {
                  const sf = getSanFangSiZhengIndices(palace.index).all.map((i) => ziweiChart.palaces[i]);
                  handleSelectZiWeiPalace(palace, sf);
                };

                const renderInspector = () => (
                  <InspectorPanel
                    target={inspection}
                    profileId={activeProfile.id}
                    customNotes={constellation.customNotes}
                    onSaveCustomNote={handleSaveCustomNote}
                    onSelectZiWeiPalace={handleInspectorSelectPalace}
                    onSelectZiWeiStar={handleSelectZiWeiStar}
                    onSelectWesternAspect={handleSelectWesternAspect}
                    onSelectWesternPlanet={(p) =>
                      handleSelectWesternPlanet(
                        p,
                        westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                      )
                    }
                    onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    onCollapse={() => setInspectorCollapsed(true)}
                  />
                );

                return (
                  <div className="animate-enter">
                    {/* Workspace Header */}
                    <div className="workspace-header">
                      <div className="workspace-subject">
                        <div className="eyebrow">個人雙重命盤</div>
                        <div className="workspace-title-row">
                          <h1 className="workspace-h1">{activeProfile.name} 的本命星籍</h1>
                          <span className="tag font-mono-num">
                            {formatZhDateTime(
                              activeProfile.birthDate,
                              activeProfile.birthTime,
                              activeProfile.timeUnknown
                            )}
                          </span>
                        </div>
                        <div className="workspace-meta">
                          <span>
                            出生地：{activeProfile.birthPlace.name}（
                            {formatCoordinates(
                              activeProfile.birthPlace.lat,
                              activeProfile.birthPlace.lng
                            )}
                            ）
                          </span>
                          <span>·</span>
                          <span className="font-mono-num">
                            {westernChart.instant.offsetLabel}
                            {westernChart.instant.isDstActive ? ' 歷史夏令時間' : ''}
                          </span>
                        </div>
                      </div>

                      {/* View Mode & 3 Reading Modes */}
                      <div className="workspace-controls">
                        <div className="segmented" role="group" aria-label="命盤視圖切換">
                          <button
                            type="button"
                            id="view-mode-ziwei"
                            className={`segmented-btn ${chartMode === 'ziwei' ? 'is-active' : ''}`}
                            onClick={() => setChartMode('ziwei')}
                          >
                            紫微斗數
                          </button>
                          <button
                            type="button"
                            id="view-mode-western"
                            className={`segmented-btn ${chartMode === 'western' ? 'is-active' : ''}`}
                            onClick={() => setChartMode('western')}
                          >
                            西洋占星
                          </button>
                          <button
                            type="button"
                            id="view-mode-split"
                            className={`segmented-btn ${chartMode === 'split' ? 'is-active' : ''}`}
                            onClick={() => setChartMode('split')}
                          >
                            東西並排
                          </button>
                        </div>

                        <div className="segmented" role="group" aria-label="命盤閱讀模式">
                          <button
                            type="button"
                            id="density-overview"
                            className={`segmented-btn ${density === 'overview' ? 'is-active' : ''}`}
                            onClick={() => selectDensityMode('overview')}
                            title="以易讀方式呈現核心星曜、人格重點與精簡盤面"
                          >
                            概覽模式
                          </button>
                          <button
                            type="button"
                            id="density-pro"
                            className={`segmented-btn ${density === 'pro' ? 'is-active' : ''}`}
                            onClick={() => selectDensityMode('pro')}
                            title="完整呈現十二宮、輔雜曜、度數、相位與四化"
                          >
                            專業模式
                          </button>
                          <button
                            type="button"
                            id="density-immersive"
                            className={`segmented-btn ${density === 'immersive' ? 'is-active' : ''}`}
                            onClick={() => selectDensityMode('immersive')}
                            title="全螢幕沉浸探索命盤（支援拖曳縮放與可收合解讀）"
                          >
                            沉浸模式
                          </button>
                        </div>

                        <button
                          type="button"
                          id="export-chart-card-btn"
                          className="btn btn-sm"
                          onClick={() =>
                            exportObservatoryChartCardPng(activeProfile, ziweiChart, westernChart)
                          }
                          title="匯出 1400×1840 高解析度皇家天文台典藏命盤圖卡 (PNG)"
                        >
                          <Download size={13} /> 匯出命盤圖卡
                        </button>
                      </div>
                    </div>

                    {/* Overview Mode: Open Editorial Core Summary Ribbon (shares identical chart data) */}
                    {density === 'overview' && (
                      <section className="overview-ribbon animate-enter" aria-label="本命核心星象概覽">
                        <button
                          type="button"
                          className="overview-stat"
                          style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }}
                          onClick={() => {
                            if (soulPalace) handleInspectorSelectPalace(soulPalace);
                          }}
                          title="點擊檢視命宮詳解"
                        >
                          <span className="overview-stat-label">紫微命宮主星</span>
                          <span className="overview-stat-value">
                            {soulPalace?.majorStars.length
                              ? soulPalace.majorStars.map((s) => s.name).join('・')
                              : '空宮（借對宮）'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="overview-stat"
                          style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }}
                          onClick={() => {
                            if (bodyPalace) handleInspectorSelectPalace(bodyPalace);
                          }}
                          title="點擊檢視身宮詳解"
                        >
                          <span className="overview-stat-label">身宮落點與五行局</span>
                          <span className="overview-stat-value">
                            {bodyPalace ? formatPalaceTitle(bodyPalace.name) : '—'} · {ziweiChart.fiveElementsClass}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="overview-stat"
                          style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }}
                          onClick={() => {
                            if (sunPlanet) {
                              handleSelectWesternPlanet(
                                sunPlanet,
                                westernChart.aspects.filter(
                                  (a) => a.planetA === sunPlanet.id || a.planetB === sunPlanet.id
                                )
                              );
                            }
                          }}
                          title="點擊檢視太陽星座詳解"
                        >
                          <span className="overview-stat-label">西洋太陽</span>
                          <span className="overview-stat-value">
                            <span className="astro-glyph">{sunPlanet?.sign.glyph}</span>{' '}
                            {sunPlanet?.sign.name} {sunPlanet?.formattedDegree}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="overview-stat"
                          style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0, cursor: 'pointer' }}
                          onClick={() => {
                            if (moonPlanet) {
                              handleSelectWesternPlanet(
                                moonPlanet,
                                westernChart.aspects.filter(
                                  (a) => a.planetA === moonPlanet.id || a.planetB === moonPlanet.id
                                )
                              );
                            }
                          }}
                          title="點擊檢視月亮星座詳解"
                        >
                          <span className="overview-stat-label">西洋月亮</span>
                          <span className="overview-stat-value">
                            <span className="astro-glyph">{moonPlanet?.sign.glyph}</span>{' '}
                            {moonPlanet?.sign.name} {moonPlanet?.formattedDegree}
                          </span>
                        </button>

                        <div className="overview-stat">
                          <span className="overview-stat-label">上升星座 (ASC)</span>
                          <span className="overview-stat-value">
                            {westernChart.ascendant ? (
                              <>
                                <span className="astro-glyph">{westernChart.ascendant.sign.glyph}</span>{' '}
                                {westernChart.ascendant.sign.name} {westernChart.ascendant.formattedDegree}
                              </>
                            ) : (
                              '時辰不明'
                            )}
                          </span>
                        </div>
                      </section>
                    )}

                    {/* Transparent School & Calculation Declaration Bar */}
                    <div className="rule-strip">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                        <span>
                          <strong style={{ color: 'var(--gold-champagne)', fontWeight: 500 }}>紫微規則：</strong>
                          {ziweiChart.ruleSummary}
                        </span>
                        <span>
                          <strong style={{ color: 'var(--gold-champagne)', fontWeight: 500 }}>西占規則：</strong>
                          {westernChart.ruleSummary}
                        </span>
                      </div>
                      {inspectorCollapsed && (
                        <button
                          type="button"
                          id="reopen-inspector-btn"
                          className="btn btn-sm"
                          onClick={() => setInspectorCollapsed(false)}
                        >
                          <PanelRightOpen size={14} /> 展開解讀面板
                        </button>
                      )}
                    </div>

                    {/* Chart Stage + Collapsible Archival Inspector */}
                    {chartMode === 'split' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                        <div className="split-charts-row">
                          <ZiWeiChart
                            chart={ziweiChart}
                            density={density}
                            horoscopeYear={horoscopeYear}
                            onHoroscopeYearChange={handleHoroscopeYearChange}
                            selectedPalaceIndex={selectedZiWeiPalaceIdx}
                            selectedStarName={selectedZiWeiStarName}
                            onSelectPalace={handleSelectZiWeiPalace}
                            onSelectStar={handleSelectZiWeiStar}
                            onSelectMutagen={handleSelectZiWeiMutagen}
                            onOpenGlossaryTerm={handleOpenGlossaryTerm}
                            isImmersive={density === 'immersive'}
                            onToggleImmersive={toggleImmersiveChart}
                          />
                          <WesternChart
                            chart={westernChart}
                            density={density}
                            selectedPlanetId={selectedWesternPlanetId}
                            selectedAspectId={selectedWesternAspectId}
                            selectedHouseNum={selectedWesternHouseNum}
                            onSelectPlanet={handleSelectWesternPlanet}
                            onSelectHouse={handleSelectWesternHouse}
                            onSelectAspect={handleSelectWesternAspect}
                            onSelectSign={handleSelectWesternSign}
                            onOpenGlossaryTerm={handleOpenGlossaryTerm}
                            isImmersive={density === 'immersive'}
                            onToggleImmersive={toggleImmersiveChart}
                            transitPlanets={transitPlanets}
                            observationLabel={formatZhDate(dateToIsoDate(observationDate))}
                          />
                        </div>
                        {!inspectorCollapsed && renderInspector()}
                      </div>
                    ) : (
                      <div className={`workspace-grid ${inspectorCollapsed ? 'is-inspector-collapsed' : ''}`}>
                        <div>
                          {chartMode === 'ziwei' ? (
                            <ZiWeiChart
                              chart={ziweiChart}
                              density={density}
                              horoscopeYear={horoscopeYear}
                              onHoroscopeYearChange={handleHoroscopeYearChange}
                              selectedPalaceIndex={selectedZiWeiPalaceIdx}
                              selectedStarName={selectedZiWeiStarName}
                              onSelectPalace={handleSelectZiWeiPalace}
                              onSelectStar={handleSelectZiWeiStar}
                              onSelectMutagen={handleSelectZiWeiMutagen}
                              onOpenGlossaryTerm={handleOpenGlossaryTerm}
                              isImmersive={density === 'immersive'}
                              onToggleImmersive={toggleImmersiveChart}
                            />
                          ) : (
                            <WesternChart
                              chart={westernChart}
                              density={density}
                              selectedPlanetId={selectedWesternPlanetId}
                              selectedAspectId={selectedWesternAspectId}
                              selectedHouseNum={selectedWesternHouseNum}
                              onSelectPlanet={handleSelectWesternPlanet}
                              onSelectHouse={handleSelectWesternHouse}
                              onSelectAspect={handleSelectWesternAspect}
                              onSelectSign={handleSelectWesternSign}
                              onOpenGlossaryTerm={handleOpenGlossaryTerm}
                              isImmersive={density === 'immersive'}
                              onToggleImmersive={toggleImmersiveChart}
                              transitPlanets={transitPlanets}
                              observationLabel={formatZhDate(dateToIsoDate(observationDate))}
                            />
                          )}
                        </div>
                        {!inspectorCollapsed && renderInspector()}
                      </div>
                    )}

                  </div>
                );
              })()}

              {activeRoom === 'roster' && (
                <RosterView
                  profiles={profiles}
                  activeProfileId={activeProfile.id}
                  settings={settings}
                  constellation={constellation}
                  onSelectProfile={handleSelectProfile}
                  onUpdateProfile={handleUpdateProfile}
                  onDeleteProfile={handleDeleteProfile}
                  onAddProfilesBatch={handleAddProfilesBatch}
                  onOpenNewProfileCeremony={() => setShowCeremony(true)}
                  onStartSynastry={handleStartSynastry}
                  onUpdateConstellation={handleUpdateConstellation}
                />
              )}

              {activeRoom === 'synastry' && (
                <SynastryView
                  profiles={profiles}
                  initialProfileAId={synastryPair.a ?? activeProfile.id}
                  initialProfileBId={synastryPair.b}
                  settings={settings}
                  savedSynastries={savedSynastries}
                  onSaveSynastry={handleSaveSynastry}
                  onDeleteSynastry={handleDeleteSynastry}
                  onAddProfilesBatch={handleAddProfilesBatch}
                  onOpenNewProfileCeremony={() => setShowCeremony(true)}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
                  observationDate={observationDate}
                  onChangeObservationDate={setObservationDate}
                />
              )}

              {activeRoom === 'timeline' && (
                <TimelineView
                  profile={activeProfile}
                  profiles={profiles}
                  settings={settings}
                  lifeEvents={lifeEvents}
                  journalEntries={journalEntries}
                  onAddLifeEvent={handleAddLifeEvent}
                  onDeleteLifeEvent={handleDeleteLifeEvent}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
                  observationDate={observationDate}
                  onChangeObservationDate={setObservationDate}
                  onInspectDateInChart={(d) => {
                    setObservationDate(d);
                    navigate('chart');
                  }}
                />
              )}

              {activeRoom === 'convergence' && (
                <ConvergenceView profile={activeProfile} settings={settings} />
              )}

              {activeRoom === 'codex' && (
                <CodexView profile={activeProfile} settings={settings} />
              )}

              {activeRoom === 'glossary' && <GlossaryView initialTermId={glossaryTermId} />}

              {activeRoom === 'design-system' && <DesignSystemView />}

              {activeRoom === 'settings' && (
                <SettingsView
                  settings={settings}
                  profiles={profiles}
                  activeProfileId={activeProfile.id}
                  cloudUser={cloudUser}
                  syncStatus={syncStatus}
                  lastSyncedAt={lastSyncedAt}
                  onUpdateSettings={handleUpdateSettings}
                  onSelectProfile={handleSelectProfile}
                  onDeleteProfile={handleDeleteProfile}
                  onOpenNewProfileCeremony={() => setShowCeremony(true)}
                  onExportJson={handleExportJson}
                  onImportJson={handleImportJson}
                  onOpenCloudModal={() => setCloudModalOpen(true)}
                  onManualSync={handleManualSync}
                  onClearLocalData={handleClearLocalData}
                />
              )}
              </Suspense>
            </div>
          </main>
        </div>
      </div>

      {/* True Full-Viewport Immersive Chart Mode Overlay (outside transformed ancestors) */}
      {activeRoom === 'chart' && density === 'immersive' && ziweiChart && westernChart && (
        <div className="immersive-overlay" role="dialog" aria-modal="true" aria-label="全螢幕沉浸命盤模式">
          <div className="immersive-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="eyebrow">沉浸式全螢幕命盤</span>
              <strong className="font-serif-zh" style={{ fontSize: 16, color: 'var(--ink-ivory)' }}>
                {activeProfile.name}
              </strong>
              <span className="tag font-mono-num">
                {formatZhDateTime(
                  activeProfile.birthDate,
                  activeProfile.birthTime,
                  activeProfile.timeUnknown
                )}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div className="segmented" role="group" aria-label="沉浸模式視圖切換">
                <button
                  type="button"
                  className={`segmented-btn ${chartMode === 'ziwei' ? 'is-active' : ''}`}
                  onClick={() => setChartMode('ziwei')}
                >
                  紫微斗數
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${chartMode === 'western' ? 'is-active' : ''}`}
                  onClick={() => setChartMode('western')}
                >
                  西洋占星
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${chartMode === 'split' ? 'is-active' : ''}`}
                  onClick={() => setChartMode('split')}
                >
                  東西並排
                </button>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  exportObservatoryChartCardPng(activeProfile, ziweiChart, westernChart)
                }
                title="匯出 1400×1840 高解析度典藏命盤圖卡 (PNG)"
              >
                <Download size={14} /> 匯出圖卡
              </button>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setInspectorCollapsed((v) => !v)}
              >
                <PanelRightOpen size={14} />
                {inspectorCollapsed ? '展開解讀' : '收合解讀'}
              </button>

              <button
                type="button"
                id="exit-immersive-btn"
                className="btn btn-ceremony btn-sm"
                onClick={toggleImmersiveChart}
              >
                <Minimize2 size={14} /> 離開沉浸模式 (Esc)
              </button>
            </div>
          </div>

          <div
            className={`immersive-body ${inspectorCollapsed || chartMode === 'split' ? 'is-inspector-collapsed' : ''}`}
          >
            {chartMode === 'split' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div className="split-charts-row">
                  <ZiWeiChart
                    chart={ziweiChart}
                    density="immersive"
                    horoscopeYear={horoscopeYear}
                    onHoroscopeYearChange={handleHoroscopeYearChange}
                    selectedPalaceIndex={selectedZiWeiPalaceIdx}
                    selectedStarName={selectedZiWeiStarName}
                    onSelectPalace={handleSelectZiWeiPalace}
                    onSelectStar={handleSelectZiWeiStar}
                    onSelectMutagen={handleSelectZiWeiMutagen}
                    onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    isImmersive
                    onToggleImmersive={toggleImmersiveChart}
                  />
                  <WesternChart
                    chart={westernChart}
                    density="immersive"
                    selectedPlanetId={selectedWesternPlanetId}
                    selectedAspectId={selectedWesternAspectId}
                    selectedHouseNum={selectedWesternHouseNum}
                    onSelectPlanet={handleSelectWesternPlanet}
                    onSelectHouse={handleSelectWesternHouse}
                    onSelectAspect={handleSelectWesternAspect}
                    onSelectSign={handleSelectWesternSign}
                    onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    isImmersive
                    onToggleImmersive={toggleImmersiveChart}
                    transitPlanets={transitPlanets}
                    observationLabel={formatZhDate(dateToIsoDate(observationDate))}
                  />
                </div>
                {!inspectorCollapsed && (
                  <InspectorPanel
                    target={inspection}
                    profileId={activeProfile.id}
                    customNotes={constellation.customNotes}
                    onSaveCustomNote={handleSaveCustomNote}
                    onSelectZiWeiPalace={(palace) => {
                      const sf = getSanFangSiZhengIndices(palace.index).all.map(
                        (i) => ziweiChart.palaces[i]
                      );
                      handleSelectZiWeiPalace(palace, sf);
                    }}
                    onSelectZiWeiStar={handleSelectZiWeiStar}
                    onSelectWesternAspect={handleSelectWesternAspect}
                    onSelectWesternPlanet={(p) =>
                      handleSelectWesternPlanet(
                        p,
                        westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                      )
                    }
                    onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    onCollapse={() => setInspectorCollapsed(true)}
                  />
                )}
              </div>
            ) : (
              <>
                <div>
                  {chartMode === 'ziwei' ? (
                    <ZiWeiChart
                      chart={ziweiChart}
                      density="immersive"
                      horoscopeYear={horoscopeYear}
                      onHoroscopeYearChange={handleHoroscopeYearChange}
                      selectedPalaceIndex={selectedZiWeiPalaceIdx}
                      selectedStarName={selectedZiWeiStarName}
                      onSelectPalace={handleSelectZiWeiPalace}
                      onSelectStar={handleSelectZiWeiStar}
                      onSelectMutagen={handleSelectZiWeiMutagen}
                      onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      isImmersive
                      onToggleImmersive={toggleImmersiveChart}
                    />
                  ) : (
                    <WesternChart
                      chart={westernChart}
                      density="immersive"
                      selectedPlanetId={selectedWesternPlanetId}
                      selectedAspectId={selectedWesternAspectId}
                      selectedHouseNum={selectedWesternHouseNum}
                      onSelectPlanet={handleSelectWesternPlanet}
                      onSelectHouse={handleSelectWesternHouse}
                      onSelectAspect={handleSelectWesternAspect}
                      onSelectSign={handleSelectWesternSign}
                      onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      isImmersive
                      onToggleImmersive={toggleImmersiveChart}
                      transitPlanets={transitPlanets}
                      observationLabel={formatZhDate(dateToIsoDate(observationDate))}
                    />
                  )}
                </div>
                {!inspectorCollapsed && (
                  <InspectorPanel
                    target={inspection}
                    profileId={activeProfile.id}
                    customNotes={constellation.customNotes}
                    onSaveCustomNote={handleSaveCustomNote}
                    onSelectZiWeiPalace={(palace) => {
                      const sf = getSanFangSiZhengIndices(palace.index).all.map(
                        (i) => ziweiChart.palaces[i]
                      );
                      handleSelectZiWeiPalace(palace, sf);
                    }}
                    onSelectZiWeiStar={handleSelectZiWeiStar}
                    onSelectWesternAspect={handleSelectWesternAspect}
                    onSelectWesternPlanet={(p) =>
                      handleSelectWesternPlanet(
                        p,
                        westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                      )
                    }
                    onOpenGlossaryTerm={handleOpenGlossaryTerm}
                    onCollapse={() => setInspectorCollapsed(true)}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default App;

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BookOpen,
  Clock,
  Cloud,
  CloudOff,
  Compass,
  Eye,
  GitCompare,
  GraduationCap,
  Layers,
  Menu,
  Moon,
  Palette,
  Plus,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ArmillarySphere } from './components/ArmillarySphere';
import { CloudAccountModal, MigrationModal, type SyncStatus } from './components/CloudAccountModal';
import { InspectorPanel, type InspectionTarget } from './components/InspectorPanel';
import { OnboardingCeremony } from './components/OnboardingCeremony';
import { StarfieldCanvas } from './components/StarfieldCanvas';
import { WesternChart } from './components/WesternChart';
import { ZiWeiChart } from './components/ZiWeiChart';
import { formatCoordinates } from './engines/timezone';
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
  const [density, setDensity] = useState<ReadingDensity>('complete');
  const [horoscopeYear, setHoroscopeYear] = useState<number>(() => new Date().getFullYear());
  const [stargazing, setStargazing] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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

  const currentSky = useMemo(() => computeCurrentSky(new Date()), []);

  const horoscopeDate = useMemo(() => {
    const now = new Date();
    return new Date(horoscopeYear, now.getMonth(), now.getDate());
  }, [horoscopeYear]);

  const ziweiChart = useMemo(() => {
    if (!activeProfile) return null;
    return computeZiWeiChart(activeProfile, settings.ziwei, horoscopeDate);
  }, [activeProfile, settings.ziwei, horoscopeDate]);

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
        <StarfieldCanvas />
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
  };

  return (
    <>
      <StarfieldCanvas stargazingMode={stargazing} />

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

      {/* Centered floating Armillary Sphere during Stargazing Mode */}
      {stargazing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <ArmillarySphere />
          <div style={{ textAlign: 'center', marginTop: -8 }}>
            <div className="eyebrow">STARGAZING MODE · 觀星靜謐模式</div>
            <div className="font-serif-zh" style={{ color: 'var(--gold-bright)', marginTop: 4, letterSpacing: '0.14em' }}>
              今日天象 · ☉ {currentSky.sunSign.name} {currentSky.sunDegree} · {currentSky.moonPhaseName}
            </div>
          </div>
        </div>
      )}

      {stargazing && (
        <div className="stargaze-exit-pill">
          <span>正在靜觀星空</span>
          <button
            type="button"
            id="exit-stargazing-btn"
            className="btn btn-sm"
            onClick={() => setStargazing(false)}
          >
            返回命盤介面
          </button>
        </div>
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
              id="enter-stargazing-btn"
              className="btn btn-ghost btn-sm"
              onClick={() => setStargazing(true)}
              title="隱藏介面，純粹欣賞天球與星空"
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
        <div className="observatory-body observatory-chrome">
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
                  >
                    <span className="nav-item-main">
                      <Icon size={15} /> {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <hr className="hairline-divider" />

            <div>
              <div className="nav-section-title">典藏與設定</div>
              <div className="nav-list">
                {(
                  [
                    ['codex', '星曜圖鑑', BookOpen],
                    ['glossary', '星象小學堂', GraduationCap],
                    ['design-system', '視覺規範', Palette],
                    ['settings', '排盤與檔案', Settings],
                  ] as const
                ).map(([room, label, Icon]) => (
                  <button
                    key={room}
                    type="button"
                    id={`nav-${room}`}
                    className={`nav-item ${activeRoom === room ? 'is-active' : ''}`}
                    onClick={() => navigate(room)}
                  >
                    <span className="nav-item-main">
                      <Icon size={15} /> {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: 'auto', paddingTop: 12 }}>
              <div
                style={{
                  padding: '10px 11px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--brass-hairline)',
                  background: 'rgba(11, 17, 31, 0.55)',
                  fontSize: 11,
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
            <Suspense fallback={<RoomLoadingFallback />}>
              {activeRoom === 'today' && (
                <TodayView
                  profile={activeProfile}
                  settings={settings}
                  journalEntries={journalEntries}
                  onSaveJournalEntry={handleSaveJournalEntry}
                  onDeleteJournalEntry={handleDeleteJournalEntry}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
                />
              )}

              {activeRoom === 'chart' && ziweiChart && westernChart && (
                <div className="animate-enter">
                  {/* Workspace Header */}
                  <div className="workspace-header">
                    <div className="workspace-subject">
                      <div className="eyebrow">個人雙重命盤</div>
                      <div className="workspace-title-row">
                        <h1 className="workspace-h1">{activeProfile.name} 的本命星籍</h1>
                        <span className="tag font-mono-num">
                          {activeProfile.birthDate}{' '}
                          {activeProfile.timeUnknown ? '時辰不明' : activeProfile.birthTime}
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

                    {/* View Mode & Reading Density Controls */}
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
                          id="density-simple"
                          className={`segmented-btn ${density === 'simple' ? 'is-active' : ''}`}
                          onClick={() => setDensity('simple')}
                        >
                          簡易模式
                        </button>
                        <button
                          type="button"
                          id="density-complete"
                          className={`segmented-btn ${density === 'complete' ? 'is-active' : ''}`}
                          onClick={() => setDensity('complete')}
                        >
                          完整模式
                        </button>
                        <button
                          type="button"
                          id="density-explore"
                          className={`segmented-btn ${density === 'explore' ? 'is-active' : ''}`}
                          onClick={() => setDensity('explore')}
                        >
                          探索模式
                        </button>
                      </div>
                    </div>
                  </div>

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
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => navigate('settings')}
                    >
                      調整流派與宮位制 →
                    </button>
                  </div>

                  {/* Chart Stage + Archival Inspector */}
                  {chartMode === 'split' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                      <div className="split-charts-row">
                        <ZiWeiChart
                          chart={ziweiChart}
                          density={density}
                          horoscopeYear={horoscopeYear}
                          onHoroscopeYearChange={setHoroscopeYear}
                          selectedPalaceIndex={selectedZiWeiPalaceIdx}
                          selectedStarName={selectedZiWeiStarName}
                          onSelectPalace={handleSelectZiWeiPalace}
                          onSelectStar={handleSelectZiWeiStar}
                          onSelectMutagen={handleSelectZiWeiMutagen}
                          onOpenGlossaryTerm={handleOpenGlossaryTerm}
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
                        />
                      </div>
                      <InspectorPanel
                        target={inspection}
                        onSelectZiWeiStar={handleSelectZiWeiStar}
                        onSelectWesternAspect={handleSelectWesternAspect}
                        onSelectWesternPlanet={(p) =>
                          handleSelectWesternPlanet(
                            p,
                            westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                          )
                        }
                        onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      />
                    </div>
                  ) : (
                    <div className="workspace-grid">
                      <div>
                        {chartMode === 'ziwei' ? (
                          <ZiWeiChart
                            chart={ziweiChart}
                            density={density}
                            horoscopeYear={horoscopeYear}
                            onHoroscopeYearChange={setHoroscopeYear}
                            selectedPalaceIndex={selectedZiWeiPalaceIdx}
                            selectedStarName={selectedZiWeiStarName}
                            onSelectPalace={handleSelectZiWeiPalace}
                            onSelectStar={handleSelectZiWeiStar}
                            onSelectMutagen={handleSelectZiWeiMutagen}
                            onOpenGlossaryTerm={handleOpenGlossaryTerm}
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
                          />
                        )}
                      </div>
                      <InspectorPanel
                        target={inspection}
                        onSelectZiWeiStar={handleSelectZiWeiStar}
                        onSelectWesternAspect={handleSelectWesternAspect}
                        onSelectWesternPlanet={(p) =>
                          handleSelectWesternPlanet(
                            p,
                            westernChart.aspects.filter((a) => a.planetA === p.id || a.planetB === p.id)
                          )
                        }
                        onOpenGlossaryTerm={handleOpenGlossaryTerm}
                      />
                    </div>
                  )}
                </div>
              )}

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
                />
              )}

              {activeRoom === 'timeline' && (
                <TimelineView
                  profile={activeProfile}
                  settings={settings}
                  lifeEvents={lifeEvents}
                  onAddLifeEvent={handleAddLifeEvent}
                  onDeleteLifeEvent={handleDeleteLifeEvent}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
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
          </main>
        </div>
      </div>
    </>
  );
}

export default App;

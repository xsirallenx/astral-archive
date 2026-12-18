import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BirthPlace,
  BirthProfile,
  CalculationSettings,
  ConstellationLink,
  ConstellationState,
  Gender,
  JournalAlignment,
  JournalEntry,
  LifeEvent,
  LifeEventCategory,
  SavedSynastry,
} from '../types/archive';
import {
  DEFAULT_CALCULATION_SETTINGS,
  EMPTY_CONSTELLATION,
  type ArchiveSnapshot,
} from './archiveStorage';

export interface CloudPullResult {
  snapshot: ArchiveSnapshot;
  hasCloudData: boolean;
}

interface ProfileRow {
  user_id: string;
  id: string;
  name: string;
  birth_date: string;
  birth_time: string;
  time_unknown: boolean;
  gender: Gender;
  birth_place: BirthPlace;
  avatar_tint: string;
  relation_tag: string | null;
  custom_group: string | null;
  groups: string[] | null;
  is_favorite: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface SynastryRow {
  user_id: string;
  id: string;
  profile_a_id: string;
  profile_b_id: string;
  label: string;
  met_date: string | null;
  notes: string | null;
  events: SavedSynastry['events'];
  created_at: string;
  updated_at: string;
}

interface LifeEventRow {
  user_id: string;
  id: string;
  profile_id: string;
  event_date: string;
  title: string;
  category: LifeEventCategory;
  mood: string | null;
  decision: string | null;
  notes: string | null;
  created_at: string;
}

interface JournalRow {
  user_id: string;
  id: string;
  profile_id: string;
  entry_date: string;
  mood: string;
  summary: string;
  alignment: JournalAlignment;
  created_at: string;
  updated_at: string;
}

/**
 * Pulls the full authenticated user's private archive from Supabase (enforced by PostgreSQL RLS).
 */
export async function pullCloudArchive(
  client: SupabaseClient,
  userId: string
): Promise<CloudPullResult> {
  const [prefsRes, profilesRes, constRes, synRes, eventsRes, journalRes] = await Promise.all([
    client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    client.from('birth_profiles').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
    client.from('constellation_states').select('*').eq('user_id', userId).maybeSingle(),
    client.from('saved_synastries').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
    client.from('life_events').select('*').eq('user_id', userId).order('event_date', { ascending: false }),
    client.from('journal_entries').select('*').eq('user_id', userId).order('entry_date', { ascending: false }),
  ]);

  const firstError =
    prefsRes.error ||
    profilesRes.error ||
    constRes.error ||
    synRes.error ||
    eventsRes.error ||
    journalRes.error;

  if (firstError) {
    throw new Error(`讀取雲端星籍失敗：${firstError.message}`);
  }

  const profiles: BirthProfile[] = ((profilesRes.data ?? []) as ProfileRow[]).map((r) => ({
    id: r.id,
    name: r.name,
    birthDate: r.birth_date,
    birthTime: r.birth_time,
    timeUnknown: Boolean(r.time_unknown),
    gender: r.gender,
    birthPlace: r.birth_place,
    avatarTint: r.avatar_tint || '#DFC48D',
    relationTag: r.relation_tag ?? undefined,
    customGroup: r.custom_group ?? undefined,
    isFavorite: Boolean(r.is_favorite),
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const savedSynastries: SavedSynastry[] = ((synRes.data ?? []) as SynastryRow[]).map((r) => ({
    id: r.id,
    profileAId: r.profile_a_id,
    profileBId: r.profile_b_id,
    label: r.label,
    metDate: r.met_date ?? undefined,
    notes: r.notes ?? undefined,
    events: Array.isArray(r.events) ? r.events : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const lifeEvents: LifeEvent[] = ((eventsRes.data ?? []) as LifeEventRow[]).map((r) => ({
    id: r.id,
    profileId: r.profile_id,
    date: r.event_date,
    title: r.title,
    category: r.category,
    mood: r.mood ?? undefined,
    decision: r.decision ?? undefined,
    notes: r.notes ?? undefined,
    createdAt: r.created_at,
  }));

  const journalEntries: JournalEntry[] = ((journalRes.data ?? []) as JournalRow[]).map((r) => ({
    id: r.id,
    profileId: r.profile_id,
    date: r.entry_date,
    mood: r.mood,
    summary: r.summary,
    alignment: r.alignment,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const rawSettings = prefsRes.data?.settings as
    | (Partial<CalculationSettings> & {
        _customGroups?: string[];
        _customNotes?: Record<string, string>;
      })
    | undefined;
  const settings: CalculationSettings = {
    ziwei: { ...DEFAULT_CALCULATION_SETTINGS.ziwei, ...(rawSettings?.ziwei ?? {}) },
    western: { ...DEFAULT_CALCULATION_SETTINGS.western, ...(rawSettings?.western ?? {}) },
  };

  const constellation: ConstellationState = constRes.data
    ? {
        positions: (constRes.data.positions as ConstellationState['positions']) ?? {},
        links: Array.isArray(constRes.data.links) ? (constRes.data.links as ConstellationLink[]) : [],
        customGroups: Array.isArray(rawSettings?._customGroups) ? rawSettings._customGroups : undefined,
        customNotes:
          rawSettings?._customNotes && typeof rawSettings._customNotes === 'object'
            ? rawSettings._customNotes
            : undefined,
      }
    : {
        ...EMPTY_CONSTELLATION,
        customGroups: Array.isArray(rawSettings?._customGroups) ? rawSettings._customGroups : undefined,
        customNotes:
          rawSettings?._customNotes && typeof rawSettings._customNotes === 'object'
            ? rawSettings._customNotes
            : undefined,
      };

  const prefActiveId = (prefsRes.data?.active_profile_id as string | null) ?? null;
  const activeProfileId =
    prefActiveId && profiles.some((p) => p.id === prefActiveId)
      ? prefActiveId
      : profiles[0]?.id ?? null;

  const hasCloudData =
    profiles.length > 0 ||
    lifeEvents.length > 0 ||
    journalEntries.length > 0 ||
    savedSynastries.length > 0;

  return {
    snapshot: {
      profiles,
      activeProfileId,
      settings,
      journalEntries,
      lifeEvents,
      savedSynastries,
      constellation,
    },
    hasCloudData,
  };
}

/**
 * Upserts a complete ArchiveSnapshot to Supabase for the authenticated user.
 */
export async function pushCloudArchive(
  client: SupabaseClient,
  userId: string,
  snapshot: ArchiveSnapshot
): Promise<void> {
  const now = new Date().toISOString();

  const tasks: PromiseLike<{ error: { message: string } | null }>[] = [
    client.from('user_preferences').upsert(
      {
        user_id: userId,
        active_profile_id: snapshot.activeProfileId,
        settings: {
          ...snapshot.settings,
          _customGroups: snapshot.constellation.customGroups ?? [],
          _customNotes: snapshot.constellation.customNotes ?? {},
        },
        updated_at: now,
      },
      { onConflict: 'user_id' }
    ),
    client.from('constellation_states').upsert(
      {
        user_id: userId,
        positions: snapshot.constellation.positions,
        links: snapshot.constellation.links,
        updated_at: now,
      },
      { onConflict: 'user_id' }
    ),
  ];

  if (snapshot.profiles.length > 0) {
    tasks.push(
      client.from('birth_profiles').upsert(
        snapshot.profiles.map((p) => ({
          user_id: userId,
          id: p.id,
          name: p.name,
          birth_date: p.birthDate,
          birth_time: p.birthTime,
          time_unknown: p.timeUnknown,
          gender: p.gender,
          birth_place: p.birthPlace,
          avatar_tint: p.avatarTint,
          relation_tag: p.relationTag ?? null,
          custom_group: p.customGroup ?? null,
          groups: p.customGroup ? [p.customGroup] : [],
          is_favorite: Boolean(p.isFavorite),
          notes: p.notes ?? null,
          created_at: p.createdAt || now,
          updated_at: p.updatedAt || now,
        })),
        { onConflict: 'user_id,id' }
      )
    );
  }

  if (snapshot.savedSynastries.length > 0) {
    tasks.push(
      client.from('saved_synastries').upsert(
        snapshot.savedSynastries.map((s) => ({
          user_id: userId,
          id: s.id,
          profile_a_id: s.profileAId,
          profile_b_id: s.profileBId,
          label: s.label,
          met_date: s.metDate ?? null,
          notes: s.notes ?? null,
          events: s.events,
          created_at: s.createdAt || now,
          updated_at: s.updatedAt || now,
        })),
        { onConflict: 'user_id,id' }
      )
    );
  }

  if (snapshot.lifeEvents.length > 0) {
    tasks.push(
      client.from('life_events').upsert(
        snapshot.lifeEvents.map((ev) => ({
          user_id: userId,
          id: ev.id,
          profile_id: ev.profileId,
          event_date: ev.date,
          title: ev.title,
          category: ev.category,
          mood: ev.mood ?? null,
          decision: ev.decision ?? null,
          notes: ev.notes ?? null,
          created_at: ev.createdAt || now,
        })),
        { onConflict: 'user_id,id' }
      )
    );
  }

  if (snapshot.journalEntries.length > 0) {
    tasks.push(
      client.from('journal_entries').upsert(
        snapshot.journalEntries.map((j) => ({
          user_id: userId,
          id: j.id,
          profile_id: j.profileId,
          entry_date: j.date,
          mood: j.mood,
          summary: j.summary,
          alignment: j.alignment,
          created_at: j.createdAt || now,
          updated_at: j.updatedAt || now,
        })),
        { onConflict: 'user_id,id' }
      )
    );
  }

  const results = await Promise.all(tasks);
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    throw new Error(`雲端同步寫入失敗：${failed.error.message}`);
  }
}

export async function deleteCloudRow(
  client: SupabaseClient,
  userId: string,
  table: 'birth_profiles' | 'saved_synastries' | 'life_events' | 'journal_entries',
  id: string
): Promise<void> {
  const { error } = await client.from(table).delete().eq('user_id', userId).eq('id', id);
  if (error) {
    throw new Error(`刪除雲端資料失敗：${error.message}`);
  }
}

/**
 * Deletes all cloud archive records belonging to the current authenticated user.
 */
export async function purgeAllCloudArchive(
  client: SupabaseClient,
  userId: string
): Promise<void> {
  const tables = [
    'journal_entries',
    'life_events',
    'saved_synastries',
    'constellation_states',
    'birth_profiles',
    'custom_notes',
    'user_preferences',
  ] as const;

  for (const t of tables) {
    const { error } = await client.from(t).delete().eq('user_id', userId);
    if (error) {
      throw new Error(`清除雲端資料（${t}）失敗：${error.message}`);
    }
  }
}

/**
 * Non-destructively merges local guest archive with cloud archive by ID,
 * keeping the newer updatedAt entry whenever both sides contain the same record.
 */
export function mergeArchiveSnapshots(
  local: ArchiveSnapshot,
  cloud: ArchiveSnapshot
): ArchiveSnapshot {
  const mergeById = <T extends { id: string; updatedAt?: string; createdAt?: string }>(
    a: T[],
    b: T[]
  ): T[] => {
    const map = new Map<string, T>();
    for (const item of b) map.set(item.id, item);
    for (const item of a) {
      const existing = map.get(item.id);
      if (!existing) {
        map.set(item.id, item);
      } else {
        const tLocal = item.updatedAt || item.createdAt || '';
        const tCloud = existing.updatedAt || existing.createdAt || '';
        if (tLocal > tCloud) map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  };

  const profiles = mergeById(local.profiles, cloud.profiles);
  const journalEntries = mergeById(local.journalEntries, cloud.journalEntries);
  const lifeEvents = mergeById(local.lifeEvents, cloud.lifeEvents);
  const savedSynastries = mergeById(local.savedSynastries, cloud.savedSynastries);

  const linkMap = new Map<string, ConstellationLink>();
  cloud.constellation.links.forEach((l) => linkMap.set(l.id, l));
  local.constellation.links.forEach((l) => linkMap.set(l.id, l));

  const mergedGroups = Array.from(
    new Set([
      ...(cloud.constellation.customGroups ?? []),
      ...(local.constellation.customGroups ?? []),
    ])
  );
  const mergedNotes: Record<string, string> = {
    ...(cloud.constellation.customNotes ?? {}),
    ...(local.constellation.customNotes ?? {}),
  };

  const constellation: ConstellationState = {
    positions: {
      ...cloud.constellation.positions,
      ...local.constellation.positions,
    },
    links: Array.from(linkMap.values()),
    customGroups: mergedGroups.length > 0 ? mergedGroups : undefined,
    customNotes: Object.keys(mergedNotes).length > 0 ? mergedNotes : undefined,
  };

  const preferredActive = cloud.activeProfileId || local.activeProfileId;
  const activeProfileId =
    preferredActive && profiles.some((p) => p.id === preferredActive)
      ? preferredActive
      : profiles[0]?.id ?? null;

  return {
    profiles,
    activeProfileId,
    settings: cloud.profiles.length > 0 ? cloud.settings : local.settings,
    journalEntries,
    lifeEvents,
    savedSynastries,
    constellation,
  };
}

export function hasLocalArchiveData(snapshot: ArchiveSnapshot): boolean {
  return (
    snapshot.profiles.length > 0 ||
    snapshot.lifeEvents.length > 0 ||
    snapshot.journalEntries.length > 0 ||
    snapshot.savedSynastries.length > 0
  );
}

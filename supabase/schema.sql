-- ============================================================================
-- 《星籍 Astral Archive》Supabase PostgreSQL Schema & Row Level Security (RLS)
--
-- 隱私與安全設計原則：
-- 1. 所有資料表皆強制啟用 Row Level Security (RLS)。
-- 2. 每一筆紀錄皆綁定 user_id (auth.users.id)，僅限該帳號本人讀寫與刪除。
-- 3. 真實人生事件 (life_events)、每日日誌 (journal_entries) 與排盤偏好設定分離儲存。
-- 4. 未經使用者主動分享，任何人物資料與命盤皆預設完全私有。
-- ============================================================================

-- 1. 使用者偏好與排盤流派設定
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active_profile_id text,
  settings jsonb not null default '{}'::jsonb,
  ui_preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop policy if exists "user_preferences_owner_all" on public.user_preferences;
create policy "user_preferences_owner_all"
  on public.user_preferences
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. 群星名冊人物出生資料（支援多星群 groups[]）
create table if not exists public.birth_profiles (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  birth_date text not null,
  birth_time text not null default '12:00',
  time_unknown boolean not null default false,
  gender text not null check (gender in ('male', 'female')),
  birth_place jsonb not null,
  avatar_tint text not null default '#DFC48D',
  relation_tag text,
  custom_group text,
  groups jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.birth_profiles enable row level security;

drop policy if exists "birth_profiles_owner_all" on public.birth_profiles;
create policy "birth_profiles_owner_all"
  on public.birth_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. 星空關係網座標與自訂關係連線
create table if not exists public.constellation_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  positions jsonb not null default '{}'::jsonb,
  links jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.constellation_states enable row level security;

drop policy if exists "constellation_states_owner_all" on public.constellation_states;
create policy "constellation_states_owner_all"
  on public.constellation_states
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. 已收藏雙星交會合盤與關係時間軸
create table if not exists public.saved_synastries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  profile_a_id text not null,
  profile_b_id text not null,
  label text not null,
  met_date text,
  notes text,
  events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.saved_synastries enable row level security;

drop policy if exists "saved_synastries_owner_all" on public.saved_synastries;
create policy "saved_synastries_owner_all"
  on public.saved_synastries
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. 人生長廊：真實人生事件（獨立於命理推演）
create table if not exists public.life_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  profile_id text not null,
  event_date text not null,
  title text not null,
  category text not null,
  mood text,
  decision text,
  related_profile_ids jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.life_events enable row level security;

drop policy if exists "life_events_owner_all" on public.life_events;
create policy "life_events_owner_all"
  on public.life_events
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 6. 每日命理觀測日誌
create table if not exists public.journal_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  profile_id text not null,
  entry_date text not null,
  mood text not null,
  summary text not null default '',
  alignment text not null default 'partial',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.journal_entries enable row level security;

drop policy if exists "journal_entries_owner_all" on public.journal_entries;
create policy "journal_entries_owner_all"
  on public.journal_entries
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 7. 預留：對特定星曜、宮位或人物的自訂私人筆記（Stage 5 延伸用）
create table if not exists public.custom_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  target_type text not null,
  target_key text not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.custom_notes enable row level security;

drop policy if exists "custom_notes_owner_all" on public.custom_notes;
create policy "custom_notes_owner_all"
  on public.custom_notes
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 效能索引（依 user_id 與日期排序）
create index if not exists idx_birth_profiles_user on public.birth_profiles (user_id, updated_at desc);
create index if not exists idx_life_events_user_date on public.life_events (user_id, profile_id, event_date desc);
create index if not exists idx_journal_entries_user_date on public.journal_entries (user_id, profile_id, entry_date desc);
create index if not exists idx_saved_synastries_user on public.saved_synastries (user_id, updated_at desc);

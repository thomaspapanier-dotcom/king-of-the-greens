-- King of the Greens: future seasons, season results, House Wars and career peaks.
-- Run after accounts.sql (and cards.sql): Supabase → SQL Editor → New query → paste → Run. Safe to run again.
-- NOT RUN YET: prepared for later. Running it turns nothing on. The Founding Period (the first year after launch)
-- has no seasons; seasons start only when an administrator adds one here AND turns seasons on in js/ranked.js
-- (see docs/SEASONS.md).
--
-- Who can do what:
--   * Signed-in players can READ everything here (seasons, results, House Wars, championships).
--   * Nobody can WRITE from the app. Only the server (the service role, used by the K.O.G. administrator and the
--     server's own functions) adds seasons, records results and scores House Wars. There are no insert, update
--     or delete policies, so row-level security refuses those for every app user.

-- ---------- Seasons (added by the administrator) ----------
create table if not exists public.kog_seasons (
  id            text primary key,                  -- 'season-1'
  name          text not null,                     -- 'Season 1'
  starts_on     date not null,
  ends_on       date not null,
  reset_rule    text,                              -- a rule from RESET_RULES in js/ranked.js; null = no rank reset
  reset_approved boolean not null default false,   -- the administrator's approval of that rule
  rewards       jsonb not null default '[]'::jsonb, -- seasonal rewards, decided per season
  house_wars    boolean not null default false,    -- does this season have House Wars?
  created_at    timestamptz not null default now(),
  check (ends_on > starts_on),
  check (ends_on - starts_on between 100 and 200), -- about 4 to 6 months
  check (reset_rule is null or reset_approved)     -- no unapproved reset can be attached to a season
);
-- Seasons can't overlap.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'kog_seasons_no_overlap') then
    alter table public.kog_seasons add constraint kog_seasons_no_overlap
      exclude using gist (daterange(starts_on, ends_on, '[]') with &&);
  end if;
end $$;

-- ---------- Each player's finish in a season (written when the season ends) ----------
create table if not exists public.kog_season_results (
  season_id     text not null references public.kog_seasons (id) on delete restrict,
  player_id     uuid not null references public.profiles (id) on delete cascade,
  finish        integer,                           -- place on the season's leaderboard (null if unplaced)
  rank_index    integer,                           -- rank at the season's end
  peak_rank_index integer,                         -- highest rank during the season
  final_mmr     integer,
  matches       integer not null default 0,
  wins          integer not null default 0,
  champion      boolean not null default false,    -- a seasonal championship, if the season awards one
  primary key (season_id, player_id)
);

-- ---------- House Wars: each player's contribution to their House in a season ----------
-- How contributions are scored is decided separately (HOUSE_WARS in js/ranked.js has no formula yet). Points
-- belong to the House the player was in when they earned them, so switching House mid-season carries nothing.
create table if not exists public.kog_house_wars_contributions (
  season_id     text not null references public.kog_seasons (id) on delete restrict,
  player_id     uuid not null references public.profiles (id) on delete cascade,
  house         text not null check (house in ('spades', 'hearts', 'clubs', 'diamonds')),
  points        numeric not null default 0,
  matches       integer not null default 0,
  primary key (season_id, player_id, house)
);

-- ---------- The champion House of each season: permanent history ----------
create table if not exists public.kog_house_championships (
  season_id     text primary key references public.kog_seasons (id) on delete restrict,
  house         text not null check (house in ('spades', 'hearts', 'clubs', 'diamonds')),
  score         numeric,
  standings     jsonb not null default '[]'::jsonb, -- all four Houses, in order, with their scores
  top_contributors jsonb not null default '[]'::jsonb, -- the players named for the win
  decided_at    timestamptz not null default now()
);

-- ---------- Career peaks on the profile (never lowered by a season reset) ----------
alter table public.profiles add column if not exists ranked_peak_mmr integer;
alter table public.profiles add column if not exists ranked_peak_rank_index integer;

-- Players can't write their own peaks: only the server does (alongside ranked_mmr). A separate trigger, so it
-- doesn't depend on which version of kog_lock_profile_fields (accounts.sql / cards.sql) ran last.
create or replace function public.kog_lock_peak_fields() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.ranked_peak_mmr := null;
      new.ranked_peak_rank_index := null;
    else
      new.ranked_peak_mmr := old.ranked_peak_mmr;
      new.ranked_peak_rank_index := old.ranked_peak_rank_index;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists kog_lock_peak_fields on public.profiles;
create trigger kog_lock_peak_fields before insert or update on public.profiles
  for each row execute function public.kog_lock_peak_fields();

-- ---------- Read-only for players ----------
alter table public.kog_seasons enable row level security;
alter table public.kog_season_results enable row level security;
alter table public.kog_house_wars_contributions enable row level security;
alter table public.kog_house_championships enable row level security;

drop policy if exists "seasons readable" on public.kog_seasons;
create policy "seasons readable" on public.kog_seasons for select to authenticated using (true);
drop policy if exists "season results readable" on public.kog_season_results;
create policy "season results readable" on public.kog_season_results for select to authenticated using (true);
drop policy if exists "house wars readable" on public.kog_house_wars_contributions;
create policy "house wars readable" on public.kog_house_wars_contributions for select to authenticated using (true);
drop policy if exists "house championships readable" on public.kog_house_championships;
create policy "house championships readable" on public.kog_house_championships for select to authenticated using (true);

revoke insert, update, delete on public.kog_seasons, public.kog_season_results,
  public.kog_house_wars_contributions, public.kog_house_championships from anon, authenticated;

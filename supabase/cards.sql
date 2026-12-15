-- King of the Greens: Cards Collected on the server (deck switching, the 7-day wait, one card per opponent).
-- Run after accounts.sql: Supabase → SQL Editor → New query → paste → Run. Safe to run again.
-- NOT RUN YET: waiting for Tommy's approval.
--
-- The rules (the same as js/cards.js, which the app and its tests use):
--   * A card is a Ruler, a House and a deck: 'king-hearts-white'. The Ruler is chosen once and never changes.
--   * Players change deck (and House) whenever they like. The server notes the time with its own clock, never the
--     phone's: a changed card becomes collectible by others only after 7 days in a row.
--   * One card per opponent account, ever, by account id (not gamertag, deck or House).
--   * An encounter that gives nothing (card too new, or one you already own) doesn't use up that opponent.
--   * Cards are awarded only here, by the server, when a ranked match is confirmed. Players can read their cards
--     but can never add, change or remove one.
--
-- Ranked matches aren't on the server yet. The two kog_ranked_match tables below are the smallest version the card
-- awards need; the ranked feature (both players confirm, disputes void the match) will fill them and set a match to
-- 'confirmed'. Nothing here lets a player confirm a match on their own.

-- ---------- 1. Each player's card on their profile ----------
alter table public.profiles add column if not exists ruler text check (ruler in ('king', 'queen'));
alter table public.profiles add column if not exists card_house text check (card_house in ('spades', 'hearts', 'clubs', 'diamonds'));
alter table public.profiles add column if not exists card_deck text check (card_deck in ('white', 'brown', 'black', 'eastasian'));
alter table public.profiles add column if not exists card_since timestamptz; -- server time this card was picked

-- A new profile starts with no card; kog_set_card picks one.
drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and phone_verified = false and id_verified = false
              and ranked_games = 0 and ranked_wins = 0 and overall_games = 0 and overall_wins = 0
              and ranked_mmr is null and ranked_rank_index is null
              and card_house is null and card_deck is null and card_since is null);

-- Same lock as accounts.sql, plus: the Ruler can be set once, and the card only through kog_set_card.
create or replace function public.kog_lock_profile_fields() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.gamertag is distinct from old.gamertag then
      raise exception 'Gamertags can''t be changed yet';
    end if;
    new.phone_verified := old.phone_verified;
    new.id_verified := old.id_verified;
    -- Ratings and records are only ever written by the server, never by the player.
    new.ranked_mmr := old.ranked_mmr;
    new.ranked_rank_index := old.ranked_rank_index;
    new.ranked_games := old.ranked_games;
    new.ranked_wins := old.ranked_wins;
    new.overall_games := old.overall_games;
    new.overall_wins := old.overall_wins;
    -- King or Queen: chosen once, then permanent.
    if old.ruler is not null then new.ruler := old.ruler; end if;
    -- The card and its clock change only through kog_set_card (which runs as the server).
    new.card_house := old.card_house;
    new.card_deck := old.card_deck;
    new.card_since := old.card_since;
  end if;
  return new;
end;
$$;

-- Play as this deck and House. Restarts the 7 days only if the card really changed. Returns when it was picked.
create or replace function public.kog_set_card(p_deck text, p_house text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  if p_deck is null or p_deck not in ('white', 'brown', 'black', 'eastasian') then
    raise exception 'Unknown deck';
  end if;
  if p_house is null or p_house not in ('spades', 'hearts', 'clubs', 'diamonds') then
    raise exception 'Unknown House';
  end if;
  update public.profiles p
     set card_since = case when p.card_deck is distinct from p_deck or p.card_house is distinct from p_house
                           then now() else p.card_since end,
         card_deck = p_deck,
         card_house = p_house
   where p.id = auth.uid()
  returning p.card_since into v_since;
  if not found then
    raise exception 'Make your profile first';
  end if;
  return v_since;
end;
$$;
revoke all on function public.kog_set_card(text, text) from public;
grant execute on function public.kog_set_card(text, text) to authenticated;

-- ---------- 2. Ranked matches (the part the card awards read) ----------
create table if not exists public.kog_ranked_matches (
  id           uuid primary key default gen_random_uuid(),
  mode         text not null check (mode in ('h2h', '3p', 'duos')),
  status       text not null default 'playing' check (status in ('playing', 'confirmed', 'disputed', 'void')),
  created_at   timestamptz not null default now(),
  confirmed_at timestamptz
);

-- Who played, on which side (opponents are on different sides; Duos partners share one), and the card each played
-- as. The card is copied from their profile by the server when they join, so changing deck mid-match changes nothing.
create table if not exists public.kog_ranked_match_players (
  match_id   uuid not null references public.kog_ranked_matches (id) on delete cascade,
  player_id  uuid not null references public.profiles (id) on delete cascade,
  side       text not null,
  card_ruler text,
  card_house text,
  card_deck  text,
  card_since timestamptz,
  verified   boolean not null default false,
  joined_at  timestamptz not null default now(),
  primary key (match_id, player_id)
);

alter table public.kog_ranked_matches enable row level security;
alter table public.kog_ranked_match_players enable row level security;
revoke all on public.kog_ranked_matches from anon, authenticated;
revoke all on public.kog_ranked_match_players from anon, authenticated;

-- The card snapshot always comes from the profile, whatever the insert says.
create or replace function public.kog_snapshot_match_card() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p public.profiles%rowtype;
begin
  select * into p from public.profiles where id = new.player_id;
  new.card_ruler := p.ruler;
  new.card_house := p.card_house;
  new.card_deck := p.card_deck;
  new.card_since := p.card_since;
  new.verified := coalesce(p.phone_verified, false);
  new.joined_at := now();
  return new;
end;
$$;
drop trigger if exists kog_snapshot_match_card on public.kog_ranked_match_players;
create trigger kog_snapshot_match_card before insert on public.kog_ranked_match_players
  for each row execute function public.kog_snapshot_match_card();
-- A player's snapshot can't be edited afterwards.
create or replace function public.kog_freeze_match_player() returns trigger
language plpgsql as $$
begin
  raise exception 'Match players can''t be changed once they join';
end;
$$;
drop trigger if exists kog_freeze_match_player on public.kog_ranked_match_players;
create trigger kog_freeze_match_player before update on public.kog_ranked_match_players
  for each row execute function public.kog_freeze_match_player();

-- A confirmed or voided match is final; confirming stamps the time.
create or replace function public.kog_match_status_rules() returns trigger
language plpgsql as $$
begin
  if old.status in ('confirmed', 'void') and new.status is distinct from old.status then
    raise exception 'This match is final';
  end if;
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    new.confirmed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists kog_match_status_rules on public.kog_ranked_matches;
create trigger kog_match_status_rules before update on public.kog_ranked_matches
  for each row execute function public.kog_match_status_rules();

-- ---------- 3. Cards collected ----------
create table if not exists public.kog_cards (
  player_id   uuid not null references public.profiles (id) on delete cascade,
  card_id     text not null check (card_id ~ '^(king|queen)-(spades|hearts|clubs|diamonds)-[a-z]+$'),
  source      text not null check (source in ('opponent', 'own')),
  opponent_id uuid references public.profiles (id) on delete set null, -- who gave it ('opponent' cards)
  match_id    uuid references public.kog_ranked_matches (id) on delete set null,
  awarded_at  timestamptz not null default now(),
  primary key (player_id, card_id) -- a card is owned once
);
-- One card per opponent, ever.
create unique index if not exists kog_cards_one_per_opponent on public.kog_cards (player_id, opponent_id)
  where opponent_id is not null;

alter table public.kog_cards enable row level security;
revoke all on public.kog_cards from anon, authenticated;
grant select on public.kog_cards to authenticated;
drop policy if exists "read own cards" on public.kog_cards;
create policy "read own cards" on public.kog_cards for select to authenticated using (player_id = auth.uid());
-- No insert, update or delete policy: cards are added only by kog_award_cards and never taken away.

-- Award the cards a confirmed match earns. Safe to call more than once for the same match: the table's two unique
-- rules (a card once, an opponent once) mean a repeat adds nothing. A card the collector already owns is skipped
-- without using up that opponent.
create or replace function public.kog_award_cards(p_match uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.kog_cards (player_id, card_id, source, opponent_id, match_id)
  select c.player_id, o.card_ruler || '-' || o.card_house || '-' || o.card_deck, 'opponent', o.player_id, m.id
    from public.kog_ranked_matches m
    join public.kog_ranked_match_players c on c.match_id = m.id
    join public.kog_ranked_match_players o on o.match_id = m.id and o.side <> c.side
    join public.profiles pc on pc.id = c.player_id
    join public.profiles po on po.id = o.player_id
   where m.id = p_match
     and m.status = 'confirmed'
     and c.verified and o.verified and pc.phone_verified and po.phone_verified -- both accounts verified
     and o.card_ruler is not null and o.card_house is not null and o.card_deck is not null
     and o.card_since is not null and o.card_since <= o.joined_at - interval '7 days' -- held 7 days before the match
     and not exists (select 1 from public.kog_cards k where k.player_id = c.player_id and k.opponent_id = o.player_id)
   order by c.player_id, o.joined_at, o.player_id
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.kog_award_cards(uuid) from public; -- the server only: no player can call it

create or replace function public.kog_award_on_confirm() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    perform public.kog_award_cards(new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists kog_award_on_confirm on public.kog_ranked_matches;
create trigger kog_award_on_confirm after update of status on public.kog_ranked_matches
  for each row execute function public.kog_award_on_confirm();

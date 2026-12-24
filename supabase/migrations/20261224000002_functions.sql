-- Tinselby: every way to change something, plus the two read functions.
-- SECURITY DEFINER functions check the caller themselves. get_view is SECURITY
-- INVOKER on purpose, so row level security filters everything it returns.

/* ---------- Helpers ---------- */

create function private.beat(p_exchange uuid) returns void language sql security definer set search_path = '' as $$
  insert into public.pulses (exchange_id, beat) values (p_exchange, 1) on conflict (exchange_id) do update set beat = public.pulses.beat + 1
$$;

create function private.uid() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'You need to be signed in for that. Try refreshing the page.'; end if;
  return auth.uid();
end $$;

-- Locks the exchange, so two people can never change it at the same instant.
create function private.enter(p_exchange uuid, p_host boolean default false) returns public.exchanges
language plpgsql security definer set search_path = '' as $$
declare x public.exchanges;
begin
  perform private.uid();
  select * into x from public.exchanges where id = p_exchange for update;
  if x.id is null or private.me(p_exchange) is null then raise exception 'You’re not part of this exchange, or it no longer exists.'; end if;
  if p_host and not private.is_host(p_exchange) then raise exception 'Only the host can do that.'; end if;
  return x;
end $$;

-- 8 characters from a 32-letter alphabet with no lookalikes: 40 random bits.
create function private.new_code() returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea; c text;
begin
  loop
    b := uuid_send(gen_random_uuid());
    -- bytes 6 and 8 of a v4 uuid carry fixed bits, so take the last eight but skip byte 8
    select string_agg(substr(letters, 1 + get_byte(b, i) % 32, 1), '' order by i) into c from unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) i;
    c := substr(c, 1, 4) || '-' || substr(c, 5);
    exit when not exists (select 1 from public.exchanges where code = c);
  end loop;
  return c;
end $$;

create function private.clean_code(p text) returns text language sql immutable set search_path = '' as $$
  select substr(c, 1, 4) || '-' || substr(c, 5) from (select upper(regexp_replace(coalesce(p, ''), '[^A-Za-z0-9]', '', 'g')) c) s
$$;

create function private.clean_words(p jsonb, p_max int, p_len int default 60) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(v order by n), '[]') from (
    select left(btrim(e), p_len) v, n from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]' end) with ordinality t(e, n)
    where btrim(e) <> '' order by n limit p_max) s
$$;

create function private.clean_rules(p_kind text, p jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare r jsonb := coalesce(p, '{}'); n int;
begin
  n := coalesce((r ->> 'max_players')::int, 20);
  if n not between 2 and (case p_kind when 'santa' then 60 else 30 end) then raise exception 'That’s an odd number of guests. Try something smaller.'; end if;
  if p_kind = 'santa' then return jsonb_build_object('max_players', n); end if;
  if coalesce((r ->> 'max_steals')::int, 3) not between 1 and 6 then raise exception 'Gifts can take between 1 and 6 steals.'; end if;
  return jsonb_build_object('max_players', n, 'max_steals', coalesce((r ->> 'max_steals')::int, 3),
    'freeze', coalesce((r ->> 'freeze')::boolean, true), 'steal_backs', coalesce((r ->> 'steal_backs')::boolean, false),
    'final_turn', coalesce((r ->> 'final_turn')::boolean, true), 'wrapped', coalesce((r ->> 'wrapped')::boolean, true),
    'host_assist', coalesce((r ->> 'host_assist')::boolean, true));
end $$;

create function private.check_details(p_name text, p_event timestamptz, p_by timestamptz, p_min numeric, p_max numeric) returns void language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(btrim(p_name), '') = '' then raise exception 'Every invitation needs a title.'; end if;
  if p_event is null or p_by is null then raise exception 'Pick a day for the exchange and a day for replies.'; end if;
  if p_by > p_event then raise exception 'Replies should close before the exchange itself.'; end if;
  if p_min < 0 or p_max < 0 then raise exception 'Budgets can’t be negative.'; end if;
  if p_min > p_max then raise exception 'The minimum is higher than the maximum.'; end if;
end $$;

create function private.add_participant(p_exchange uuid, p jsonb, p_host boolean, p_playing boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_name text := btrim(coalesce(p ->> 'name', ''));
begin
  if v_name = '' then raise exception 'The postmaster needs something to call you.'; end if;
  if exists (select 1 from public.participants where exchange_id = p_exchange and lower(name) = lower(left(v_name, 40))) then
    raise exception 'There’s already a % here. Add an initial so nobody gets confused.', v_name; end if;
  insert into public.participants (exchange_id, name, blurb, villager, scarf, is_host, playing)
    values (p_exchange, left(v_name, 40), left(btrim(coalesce(p ->> 'blurb', '')), 140), p ->> 'villager', p ->> 'scarf', p_host, p_playing) returning id into v_id;
  insert into public.participant_devices (participant_id, exchange_id, user_id) values (v_id, p_exchange, auth.uid());
  if btrim(coalesce(p ->> 'email', '')) <> '' then insert into public.participant_emails values (v_id, left(btrim(p ->> 'email'), 200)); end if;
  return v_id;
end $$;

/* ---------- Creating and joining ---------- */

create function public.create_exchange(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; u uuid := private.uid();
begin
  if (select count(*) from public.exchanges where created_by = u and created_at > now() - interval '1 day') >= 10 then
    raise exception 'That’s a lot of invitations for one day. Come back tomorrow.'; end if;
  perform private.check_details(p ->> 'name', (p ->> 'event_at')::timestamptz, (p ->> 'register_by')::timestamptz, (p ->> 'budget_min')::numeric, (p ->> 'budget_max')::numeric);
  if (p ->> 'register_by')::timestamptz < now() then raise exception 'Guests need some time to reply.'; end if;
  insert into public.exchanges (kind, name, description, theme, host_name, code, event_at, register_by, budget_min, budget_max, currency, rules, created_by)
    values (p ->> 'kind', left(btrim(p ->> 'name'), 60), left(btrim(coalesce(p ->> 'description', '')), 500), left(btrim(coalesce(p ->> 'theme', '')), 80),
      left(btrim(p -> 'host' ->> 'name'), 40), private.new_code(), (p ->> 'event_at')::timestamptz, (p ->> 'register_by')::timestamptz,
      (p ->> 'budget_min')::numeric, (p ->> 'budget_max')::numeric, coalesce(p ->> 'currency', 'USD'), private.clean_rules(p ->> 'kind', p -> 'rules'), u)
    returning id into v_id;
  perform private.add_participant(v_id, p -> 'host', true, coalesce((p ->> 'host_plays')::boolean, true));
  perform private.beat(v_id);
  return v_id;
end $$;

create function public.edit_exchange(p_exchange uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true); r jsonb;
begin
  if p ? 'name' then x.name := left(btrim(p ->> 'name'), 60); end if;
  if p ? 'description' then x.description := left(btrim(p ->> 'description'), 500); end if;
  if p ? 'theme' then x.theme := left(btrim(p ->> 'theme'), 80); end if;
  if p ? 'event_at' then x.event_at := (p ->> 'event_at')::timestamptz; end if;
  if p ? 'register_by' then x.register_by := (p ->> 'register_by')::timestamptz; end if;
  if p ? 'budget_min' then x.budget_min := (p ->> 'budget_min')::numeric; end if;
  if p ? 'budget_max' then x.budget_max := (p ->> 'budget_max')::numeric; end if;
  if p ? 'currency' then x.currency := p ->> 'currency'; end if;
  perform private.check_details(x.name, x.event_at, x.register_by, x.budget_min, x.budget_max);
  if p ? 'rules' then
    r := private.clean_rules(x.kind, p -> 'rules');
    if (r ->> 'max_players')::int < (select count(*) from public.participants where exchange_id = x.id) then raise exception 'You already have more guests than that.'; end if;
    if x.status in ('playing', 'finished') and r - 'max_players' <> x.rules - 'max_players' then raise exception 'The rules can’t change mid-game.'; end if;
    -- Gifts described in secret stay secret.
    if x.kind = 'elephant' and (x.rules ->> 'wrapped')::boolean and not (r ->> 'wrapped')::boolean and exists (select 1 from public.gifts where exchange_id = x.id) then
      raise exception 'People have already added gifts believing they’d stay wrapped, so that can’t change now.'; end if;
    x.rules := r;
  end if;
  update public.exchanges set name = x.name, description = x.description, theme = x.theme, event_at = x.event_at, register_by = x.register_by,
    budget_min = x.budget_min, budget_max = x.budget_max, currency = x.currency, rules = x.rules where id = x.id;
  perform private.beat(x.id);
end $$;

create function public.lookup_invitation(p_code text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x public.exchanges; n int;
begin
  perform private.uid();
  select * into x from public.exchanges where code = private.clean_code(p_code);
  if x.id is null then raise exception 'No exchange has that code. Check it with whoever invited you.'; end if;
  select count(*) into n from public.participants where exchange_id = x.id;
  return jsonb_build_object('id', x.id, 'kind', x.kind, 'name', x.name, 'description', x.description, 'theme', x.theme, 'host_name', x.host_name, 'event_at', x.event_at,
    'register_by', x.register_by, 'budget_min', x.budget_min, 'budget_max', x.budget_max, 'currency', x.currency, 'status', x.status, 'people', n,
    'max_players', (x.rules ->> 'max_players')::int, 'already_in', private.me(x.id) is not null,
    'closed', x.status <> 'open' or x.register_by < now() or n >= (x.rules ->> 'max_players')::int);
end $$;

create function public.join_exchange(p_code text, p_profile jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare x public.exchanges;
begin
  perform private.uid();
  select * into x from public.exchanges where code = private.clean_code(p_code) for update;
  if x.id is null then raise exception 'No exchange has that code. Check it with whoever invited you.'; end if;
  if private.me(x.id) is not null then return x.id; end if;
  if x.status <> 'open' then raise exception 'This exchange has already started, so it can’t take new guests.'; end if;
  if x.register_by < now() then raise exception 'Replies closed before you got here. Ask % to extend the date.', x.host_name; end if;
  if (select count(*) from public.participants where exchange_id = x.id) >= (x.rules ->> 'max_players')::int then raise exception 'The room is full. Ask % to make space.', x.host_name; end if;
  perform private.add_participant(x.id, p_profile, false, true);
  perform private.beat(x.id);
  return x.id;
end $$;

create function public.save_profile(p_exchange uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange); m uuid := private.me(p_exchange); v_name text := left(btrim(coalesce(p ->> 'name', '')), 40);
begin
  if v_name = '' then raise exception 'The postmaster needs something to call you.'; end if;
  if exists (select 1 from public.participants where exchange_id = x.id and lower(name) = lower(v_name) and id <> m) then raise exception 'There’s already a % here. Add an initial so nobody gets confused.', v_name; end if;
  update public.participants set name = v_name, blurb = left(btrim(coalesce(p ->> 'blurb', '')), 140), villager = p ->> 'villager', scarf = p ->> 'scarf' where id = m;
  if private.is_host(x.id) then update public.exchanges set host_name = v_name where id = x.id; end if;
  delete from public.participant_emails where participant_id = m;
  if btrim(coalesce(p ->> 'email', '')) <> '' then insert into public.participant_emails values (m, left(btrim(p ->> 'email'), 200)); end if;
  perform private.beat(x.id);
end $$;

create function public.remove_participant(p_exchange uuid, p_participant uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange); t public.participants;
begin
  select * into t from public.participants where id = p_participant and exchange_id = x.id;
  if t.id is null then raise exception 'They’ve already gone.'; end if;
  if t.id <> private.me(x.id) and not private.is_host(x.id) then raise exception 'Only the host can do that.'; end if;
  if t.is_host then raise exception 'The host can’t leave their own party. Delete the exchange instead.'; end if;
  if not (x.status = 'open' or (x.status = 'drawn' and private.is_host(x.id))) then raise exception 'It’s too late to leave. Things are already under way.'; end if;
  delete from public.gifts where id in (select gift_id from public.gift_details where brought_by = t.id);
  delete from public.participants where id = t.id;
  if x.status = 'drawn' then
    delete from public.assignments where exchange_id = x.id;
    update public.exchanges set status = 'open' where id = x.id;
  end if;
  perform private.beat(x.id);
end $$;

create function public.rotate_code(p_exchange uuid) returns text language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true); c text := private.new_code();
begin
  update public.exchanges set code = c where id = x.id; perform private.beat(x.id); return c;
end $$;

create function public.delete_exchange(p_exchange uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true);
begin delete from public.exchanges where id = x.id; end $$;

create function public.create_return_key(p_exchange uuid) returns text language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange); k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into public.return_keys (participant_id, hash) values (private.me(x.id), sha256(convert_to(k, 'UTF8')))
    on conflict (participant_id) do update set hash = excluded.hash, created_at = now();
  return k;
end $$;

create function public.redeem_return_key(p_key text) returns uuid language plpgsql security definer set search_path = '' as $$
declare m uuid; x uuid; u uuid := private.uid();
begin
  delete from public.return_keys where hash = sha256(convert_to(coalesce(p_key, ''), 'UTF8')) and created_at > now() - interval '30 days' returning participant_id into m;
  if m is null then raise exception 'That key has already been used, replaced, or never fitted. Make a new one on your first device.'; end if;
  x := private.exchange_of(m);
  if private.me(x) = m then return x; end if;
  if private.me(x) is not null then raise exception 'This browser is already in that exchange as someone else.'; end if;
  insert into public.participant_devices (participant_id, exchange_id, user_id) values (m, x, u);
  return x;
end $$;

/* ---------- Wishlists ---------- */

create function public.save_section(p_exchange uuid, p_section text, p_data jsonb, p_visibility text, p_from timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange); m uuid := private.me(p_exchange); d jsonb;
begin
  if (x.kind = 'santa' and p_visibility = 'me') or (x.kind = 'elephant' and p_visibility = 'santa') then raise exception 'That privacy setting doesn’t apply to this kind of exchange.'; end if;
  if p_visibility = 'date' and p_from is null then raise exception 'Pick the day your list should be unsealed.'; end if;
  if p_section = 'tastes' then
    d := jsonb_build_object(
      'categories', (select coalesce(jsonb_agg(c order by n), '[]') from (select e c, min(o) n from jsonb_array_elements_text(coalesce(p_data -> 'categories', '[]')) with ordinality t(e, o)
          where e in ('tech', 'books', 'clothing', 'food', 'coffee', 'gaming', 'art', 'home', 'experiences', 'sports', 'beauty', 'misc') group by e) s),
      'interests', private.clean_words(p_data -> 'interests', 12), 'colors', private.clean_words(p_data -> 'colors', 12), 'brands', private.clean_words(p_data -> 'brands', 12));
  elsif p_section = 'limits' then
    d := jsonb_build_object('dislikes', private.clean_words(p_data -> 'dislikes', 12), 'owned', private.clean_words(p_data -> 'owned', 12));
  elsif p_section = 'wishes' then
    select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_build_object('title', left(btrim(e ->> 'title'), 120), 'note', left(btrim(coalesce(e ->> 'note', '')), 160),
        'link', case when e ->> 'link' ~* '^https?://' then left(e ->> 'link', 500) else '' end) order by n), '[]')) into d
      from (select * from jsonb_array_elements(coalesce(p_data -> 'items', '[]')) with ordinality t(e, n) where btrim(coalesce(e ->> 'title', '')) <> '' order by n limit 20) s;
  else raise exception 'Unknown list section.'; end if;
  insert into public.preferences (participant_id, section, visibility, visible_from, data) values (m, p_section, p_visibility, case when p_visibility = 'date' then p_from end, d)
    on conflict (participant_id, section) do update set visibility = excluded.visibility, visible_from = excluded.visible_from, data = excluded.data, updated_at = now();
  update public.participants set has_list = exists (select 1 from public.preferences p, jsonb_each(p.data) e where p.participant_id = m and jsonb_array_length(e.value) > 0) where id = m;
  perform private.beat(x.id);
end $$;

/* ---------- Secret Santa ---------- */

create function public.set_exclusion(p_exchange uuid, p_a uuid, p_b uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true);
begin
  if x.status <> 'open' then raise exception 'The names are already drawn. Go back to gathering first.'; end if;
  if p_a = p_b then raise exception 'Nobody can draw themselves anyway.'; end if;
  if p_on then insert into public.exclusions values (x.id, least(p_a, p_b), greatest(p_a, p_b)) on conflict do nothing;
  else delete from public.exclusions where exchange_id = x.id and a = least(p_a, p_b) and b = greatest(p_a, p_b); end if;
  perform private.beat(x.id);
end $$;

-- Pairs everyone up. First by shuffling whole lists until one is legal, which
-- makes every legal draw equally likely. If exclusions are so tight that luck
-- doesn't find one, augmenting paths will, or prove that none exists.
create function private.pair_up(p_exchange uuid) returns uuid[] language plpgsql volatile security definer set search_path = '' as $$
declare
  g uuid[]; r uuid[]; n int; ok boolean; bad boolean[]; giver_of int[]; queue int[]; came_from int[]; i int; j int; k int; found int; nxt int; ord int[];
begin
  select array_agg(id order by gen_random_uuid()) into g from public.participants where exchange_id = p_exchange and playing;
  n := coalesce(array_length(g, 1), 0);
  for attempt in 1..150 loop
    select array_agg(id order by gen_random_uuid()) into r from unnest(g) id;
    select not exists (select 1 from unnest(g, r) t(a, b) where a = b or exists (select 1 from public.exclusions e where e.exchange_id = p_exchange and e.a = least(t.a, t.b) and e.b = greatest(t.a, t.b))) into ok;
    if ok then return r || g; end if;
  end loop;

  -- bad[(i-1)*n+j]: may i not give to j?
  select array_agg(a.id = b.id or exists (select 1 from public.exclusions e where e.exchange_id = p_exchange and e.a = least(a.id, b.id) and e.b = greatest(a.id, b.id)) order by a.o, b.o)
    into bad from unnest(g) with ordinality a(id, o), unnest(g) with ordinality b(id, o);
  giver_of := array_fill(0, array[n]);
  for i in 1..n loop
    queue := array[i]; came_from := array_fill(0, array[n]); found := 0; k := 1;
    while k <= array_length(queue, 1) and found = 0 loop
      select array_agg(s order by gen_random_uuid()) into ord from generate_series(1, n) s;
      foreach j in array ord loop
        continue when bad[(queue[k] - 1) * n + j] or came_from[j] <> 0;
        came_from[j] := queue[k];
        if giver_of[j] = 0 then found := j; exit; end if;
        queue := queue || giver_of[j];
      end loop;
      k := k + 1;
    end loop;
    if found = 0 then raise exception 'The keep-apart list leaves someone with nobody to draw. Remove a pair and try again.'; end if;
    while found <> 0 loop
      nxt := coalesce(array_position(giver_of, came_from[found]), 0);
      giver_of[found] := came_from[found];
      if giver_of[found] = i then nxt := 0; end if;
      found := nxt;
    end loop;
  end loop;
  select array_agg(g[jj] order by giver_of[jj]) into r from generate_series(1, n) jj;
  return r || g;
end $$;

create function public.draw_names(p_exchange uuid, p_confirm text default null) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true); drawn uuid[]; n int;
begin
  if x.kind <> 'santa' then raise exception 'There are no names to draw in a White Elephant.'; end if;
  if x.status = 'revealed' and p_confirm is distinct from x.name then raise exception 'The presents are already out. Type the exchange name to confirm you want to start over.'; end if;
  select count(*) into n from public.participants where exchange_id = x.id and playing;
  if n < 3 then raise exception 'You need at least three people, or it isn’t much of a secret.'; end if;
  drawn := private.pair_up(x.id);
  delete from public.assignments where exchange_id = x.id;
  delete from public.gift_costs where participant_id in (select id from public.participants where exchange_id = x.id);
  insert into public.assignments (exchange_id, giver_id, recipient_id) select x.id, drawn[n + i], drawn[i] from generate_series(1, n) i;
  -- Check the finished draw before keeping it. A failure here undoes everything.
  if (select count(*) from public.assignments where exchange_id = x.id) <> n
    or exists (select 1 from public.assignments s join public.exclusions e on e.exchange_id = x.id and e.a = least(s.giver_id, s.recipient_id) and e.b = greatest(s.giver_id, s.recipient_id) where s.exchange_id = x.id) then
    raise exception 'The draw didn’t add up, so nothing was saved. Please try again.'; end if;
  update public.exchanges set status = 'drawn' where id = x.id;
  perform private.beat(x.id);
end $$;

create function public.reveal_names(p_exchange uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true);
begin
  if x.status <> 'drawn' then raise exception 'Draw the names first.'; end if;
  update public.exchanges set status = 'revealed' where id = x.id; perform private.beat(x.id);
end $$;

create function public.open_present(p_exchange uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange);
begin
  if x.status <> 'revealed' then raise exception 'It’s not time to open that yet.'; end if;
  update public.assignments set opened_at = coalesce(opened_at, now()) where giver_id = private.me(x.id);
  perform private.beat(x.id);
end $$;

create function public.save_cost(p_exchange uuid, p_amount numeric, p_stage text) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange);
begin
  if x.kind <> 'santa' or x.status <> 'revealed' then raise exception 'Open your present first.'; end if;
  insert into public.gift_costs values (private.me(x.id), p_amount, p_stage) on conflict (participant_id) do update set amount = excluded.amount, stage = excluded.stage;
  perform private.beat(x.id);
end $$;

/* ---------- White Elephant ---------- */

create function public.save_gift(p_exchange uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange); m uuid := private.me(p_exchange); v_gift uuid;
begin
  if x.kind <> 'elephant' then raise exception 'Secret Santa gifts stay secret. No need to list yours.'; end if;
  if x.status <> 'open' then raise exception 'The game has started, so gifts are sealed.'; end if;
  if not (select playing from public.participants where id = m) then raise exception 'You’re hosting without playing, so there’s nothing to bring.'; end if;
  if btrim(coalesce(p ->> 'name', '')) = '' then raise exception 'It needs a name, even a silly one.'; end if;
  select gift_id into v_gift from public.gift_details where brought_by = m;
  if v_gift is null then insert into public.gifts (exchange_id, wrap) values (x.id, 0) returning id into v_gift; end if;
  update public.gifts set wrap = (p ->> 'wrap')::smallint, hint = left(btrim(coalesce(p ->> 'hint', '')), 60) where id = v_gift;
  insert into public.gift_details (gift_id, brought_by, name, description, category, value, vibe, image)
    values (v_gift, m, left(btrim(p ->> 'name'), 80), left(btrim(coalesce(p ->> 'description', '')), 300), p ->> 'category', (p ->> 'value')::numeric, p ->> 'vibe', p ->> 'image')
    on conflict (gift_id) do update set name = excluded.name, description = excluded.description, category = excluded.category, value = excluded.value, vibe = excluded.vibe, image = excluded.image;
  update public.participants set has_gift = true where id = m;
  perform private.beat(x.id);
end $$;

create function public.start_game(p_exchange uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true); o uuid[];
begin
  if x.kind <> 'elephant' or x.status <> 'open' then raise exception 'This game has already started.'; end if;
  if exists (select 1 from public.participants where exchange_id = x.id and playing and not has_gift) then raise exception 'Some players haven’t added a gift yet.'; end if;
  select array_agg(id order by gen_random_uuid()) into o from public.participants where exchange_id = x.id and playing;
  if coalesce(array_length(o, 1), 0) < 2 then raise exception 'You need at least two players.'; end if;
  insert into public.games (exchange_id, turn_order, active_id) values (x.id, o, o[1]);
  update public.exchanges set status = 'playing' where id = x.id;
  perform private.beat(x.id);
end $$;

-- One move. Locks the game, checks the caller saw its latest state, then checks
-- the rules. Two people tapping at once means one move and one polite refusal.
create function public.elephant_move(p_exchange uuid, p_kind text, p_gift uuid, p_version int) returns void language plpgsql security definer set search_path = '' as $$
declare
  x public.exchanges := private.enter(p_exchange); g public.games; t public.gifts; m uuid := private.me(p_exchange); host boolean := private.is_host(p_exchange);
  actor uuid; victim uuid; own uuid; n int; helping boolean; over boolean := false;
begin
  select * into g from public.games where exchange_id = x.id for update;
  if g.exchange_id is null or x.status <> 'playing' then raise exception 'There’s no game on at the moment.'; end if;
  if g.version is distinct from p_version then raise exception 'Someone moved just before you. Have another look at the table.'; end if;
  actor := g.active_id; n := array_length(g.turn_order, 1); helping := actor <> m;
  if helping and not (host and (p_kind = 'skip' or (x.rules ->> 'host_assist')::boolean)) then raise exception 'It isn’t your turn yet.'; end if;

  if p_kind in ('open', 'steal', 'swap') then
    select * into t from public.gifts where id = p_gift and exchange_id = x.id for update;
    if t.id is null then raise exception 'That gift isn’t on this table.'; end if;
    victim := t.holder_id;
  end if;
  if p_kind in ('steal', 'swap') then
    if victim is null then raise exception 'Nobody has that one yet. Open it instead.'; end if;
    if victim = actor then raise exception 'You can’t steal from yourself.'; end if;
    if (x.rules ->> 'freeze')::boolean and t.steals >= (x.rules ->> 'max_steals')::int then raise exception 'That gift is frozen. It stays where it is.'; end if;
  end if;

  if p_kind = 'open' then
    if g.phase <> 'turns' then raise exception 'Only swaps are left now.'; end if;
    if victim is not null then raise exception 'Someone already has that one.'; end if;
    update public.gifts set holder_id = actor, opened = true where id = t.id;
    g.turn := g.turn + 1; g.hot := '{}';
    if g.turn < n then g.active_id := g.turn_order[g.turn + 1];
    elsif (x.rules ->> 'final_turn')::boolean then g.phase := 'final'; g.active_id := g.turn_order[1]; g.turn := n - 1;
    else over := true; end if;
  elsif p_kind = 'steal' then
    if g.phase <> 'turns' then raise exception 'Only swaps are left now.'; end if;
    if not (x.rules ->> 'steal_backs')::boolean and t.id = any (g.hot) then raise exception 'That was only just stolen. It’s safe until the next turn.'; end if;
    update public.gifts set holder_id = actor, steals = steals + 1 where id = t.id;
    g.hot := g.hot || t.id; g.active_id := victim;
  elsif p_kind = 'swap' then
    if g.phase <> 'final' then raise exception 'Swaps are only for the very last turn.'; end if;
    select id into own from public.gifts where holder_id = actor;
    update public.gifts set holder_id = null where id = own;
    update public.gifts set holder_id = actor, steals = steals + 1 where id = t.id;
    update public.gifts set holder_id = victim where id = own;
    over := true;
  elsif p_kind = 'keep' then
    if g.phase <> 'final' then raise exception 'You need to open or steal something first.'; end if;
    over := true;
  elsif p_kind = 'skip' then
    if not host then raise exception 'Only the host can do that.'; end if;
    if g.phase <> 'turns' or actor <> g.turn_order[g.turn + 1] or g.turn >= n - 1 then raise exception 'They can’t be moved back right now.'; end if;
    g.turn_order := array_remove(g.turn_order, actor) || actor; g.active_id := g.turn_order[g.turn + 1];
  else raise exception 'That isn’t a move.'; end if;

  if over then g.phase := 'done'; g.active_id := null; update public.exchanges set status = 'finished' where id = x.id; end if;
  update public.games set version = g.version + 1, turn_order = g.turn_order, turn = g.turn, active_id = g.active_id, phase = g.phase, hot = g.hot where exchange_id = x.id;
  insert into public.moves (exchange_id, turn, kind, actor_id, gift_id, from_id, by_host) values (x.id, g.turn, p_kind, actor, t.id, victim, helping);
  perform private.beat(x.id);
end $$;

create function public.reset_exchange(p_exchange uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.exchanges := private.enter(p_exchange, true);
begin
  if x.kind = 'santa' then
    if x.status <> 'drawn' then raise exception 'You can only go back before the presents are handed out.'; end if;
    delete from public.assignments where exchange_id = x.id;
  else
    delete from public.games where exchange_id = x.id; delete from public.moves where exchange_id = x.id;
    update public.gifts set holder_id = null, steals = 0, opened = false where exchange_id = x.id;
  end if;
  update public.exchanges set status = 'open' where id = x.id; perform private.beat(x.id);
end $$;

/* ---------- Reading ---------- */

-- Totals for the host. Never says who, and stays quiet until three people have answered.
create function private.desk(p_exchange uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare x public.exchanges; r jsonb;
begin
  if not private.is_host(p_exchange) then return null; end if;
  select * into x from public.exchanges where id = p_exchange;
  with costs as (
    select c.amount, c.stage from public.gift_costs c join public.participants p on p.id = c.participant_id where p.exchange_id = x.id
    union all select d.value, 'wrapped' from public.gift_details d join public.gifts g on g.id = d.gift_id where g.exchange_id = x.id
  ), s as (select count(amount) n, avg(amount) a, min(amount) lo, max(amount) hi, count(*) filter (where amount >= coalesce(x.budget_min, 0) and amount <= coalesce(x.budget_max, amount)) inside,
      count(*) filter (where stage = 'wrapped') wrapped from costs)
  select jsonb_build_object('count', n, 'avg', case when n >= 3 then a end, 'low', case when n >= 3 then lo end, 'high', case when n >= 3 then hi end,
    'inside', case when n >= 3 then inside else 0 end, 'wrapped', wrapped) into r from s;
  return jsonb_build_object('spending', r,
    'drawn', (select count(*) from public.assignments where exchange_id = x.id), 'opened', (select count(opened_at) from public.assignments where exchange_id = x.id));
end $$;

create function public.get_view(p_exchange uuid) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare m uuid := private.me(p_exchange); v jsonb; h boolean := private.is_host(p_exchange);
begin
  if m is null then raise exception 'You’re not part of this exchange, or it no longer exists. If you joined on another device, use your return key.'; end if;
  select jsonb_build_object(
    'exchange', to_jsonb(x) - 'created_by' - 'created_at', 'me', m, 'is_host', h,
    'people', (select jsonb_agg(to_jsonb(p) - 'exchange_id' - 'joined_at' order by p.joined_at, p.id) from public.participants p where p.exchange_id = x.id),
    'sections', (select coalesce(jsonb_agg(to_jsonb(s) - 'updated_at'), '[]') from public.preferences s join public.participants p on p.id = s.participant_id where p.exchange_id = x.id),
    'emails', (select coalesce(jsonb_agg(to_jsonb(e)), '[]') from public.participant_emails e join public.participants p on p.id = e.participant_id where p.exchange_id = x.id),
    'assignment', (select jsonb_build_object('recipient_id', a.recipient_id, 'opened_at', a.opened_at) from public.assignments a where a.exchange_id = x.id),
    'cost', (select jsonb_build_object('amount', c.amount, 'stage', c.stage) from public.gift_costs c where c.participant_id = m),
    'desk', case when h then private.desk(x.id) || jsonb_build_object('exclusions', (select coalesce(jsonb_agg(jsonb_build_array(e.a, e.b)), '[]') from public.exclusions e where e.exchange_id = x.id)) end,
    'gifts', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'wrap', g.wrap, 'hint', g.hint, 'holder_id', g.holder_id, 'steals', g.steals, 'opened', g.opened,
        'mine', coalesce(d.brought_by = m, false), 'detail', case when d.gift_id is not null then to_jsonb(d) - 'gift_id' end) order by g.id), '[]')
      from public.gifts g left join public.gift_details d on d.gift_id = g.id where g.exchange_id = x.id),
    'game', (select jsonb_build_object('version', g.version, 'order', g.turn_order, 'turn', g.turn, 'active_id', g.active_id, 'phase', g.phase, 'hot', g.hot) from public.games g where g.exchange_id = x.id),
    'moves', (select coalesce(jsonb_agg(to_jsonb(k) - 'exchange_id' order by k.id), '[]') from public.moves k where k.exchange_id = x.id)
  ) into v from public.exchanges x where x.id = p_exchange;
  return v;
end $$;

create function public.my_exchanges() returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'name', x.name, 'status', x.status, 'event_at', x.event_at, 'is_host', private.is_host(x.id),
    'people', (select count(*) from public.participants p where p.exchange_id = x.id)) order by x.event_at), '[]')
  from public.exchanges x where x.id in (select exchange_id from public.participant_devices where user_id = (select auth.uid()))
$$;

/* ---------- Doors ---------- */

revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.me(uuid), private.is_host(uuid), private.exchange_of(uuid), private.can_read_section(uuid, text, timestamptz),
  private.can_read_gift(uuid, uuid), private.revealed(uuid), private.desk(uuid) to authenticated;
grant execute on function public.create_exchange(jsonb), public.edit_exchange(uuid, jsonb), public.lookup_invitation(text), public.join_exchange(text, jsonb),
  public.save_profile(uuid, jsonb), public.remove_participant(uuid, uuid), public.rotate_code(uuid), public.delete_exchange(uuid), public.create_return_key(uuid),
  public.redeem_return_key(text), public.save_section(uuid, text, jsonb, text, timestamptz), public.set_exclusion(uuid, uuid, uuid, boolean),
  public.draw_names(uuid, text), public.reveal_names(uuid), public.open_present(uuid), public.save_cost(uuid, numeric, text), public.save_gift(uuid, jsonb),
  public.start_game(uuid), public.elephant_move(uuid, text, uuid, int), public.reset_exchange(uuid), public.get_view(uuid), public.my_exchanges() to authenticated;

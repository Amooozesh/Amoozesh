-- پشتیبانی + اعلان گوشی. یک‌بار در SQL Editor اجرا شود؛ تکرارش بی‌خطر است و داده‌ای پاک نمی‌کند.
create extension if not exists pg_net with schema extensions;

create table if not exists public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
grant select, insert on public.app_secrets to service_role;
insert into public.app_secrets values ('push_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict do nothing;

create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) between 20 and 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null, auth text not null, user_agent text, created_at timestamptz not null default now());
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to service_role;

create or replace function public.push_save_subscription(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'ورود لازم است.'; end if;
  insert into push_subscriptions(endpoint, user_id, p256dh, auth, user_agent)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(p_ua, 300))
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create or replace function public.push_remove_subscription(p_endpoint text)
returns void language sql security definer set search_path = public
as $$ delete from push_subscriptions where endpoint = p_endpoint and user_id = auth.uid() $$;

create or replace function public.notify_user(p_user uuid, p_title text, p_body text, p_url text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from push_subscriptions where user_id = p_user) then return; end if;
  perform net.http_post(
    url := 'https://rykwbhdxdxsojthrskre.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-push-secret', (select value from app_secrets where key = 'push_secret')),
    body := jsonb_build_object('user_id', p_user, 'title', p_title, 'body', p_body, 'url', p_url));
exception when others then null;
end $$;

create table if not exists public.support_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null default '',
  status text not null default 'open' check (status in ('open','closed')),
  user_unread boolean not null default false,
  admin_unread boolean not null default true,
  updated_at timestamptz not null default now());
create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  from_admin boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now());
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_tickets, public.support_messages from anon, authenticated;

create or replace function public.support_create(p_subject text, p_body text)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_body text := btrim(coalesce(p_body,'')); a record;
begin
  if auth.uid() is null then raise exception 'پشتیبانی: ورود لازم است.'; end if;
  if (select count(*) from support_tickets where user_id = auth.uid() and status = 'open') >= 5 then
    raise exception 'پشتیبانی: ۵ پیام باز داری؛ اول یکی را ببند.'; end if;
  insert into support_tickets(user_id, subject) values (auth.uid(), left(btrim(coalesce(p_subject,'')), 80)) returning id into v_id;
  insert into support_messages(ticket_id, body) values (v_id, v_body);
  for a in select id from profiles where role = 'admin' loop
    perform notify_user(a.id, 'پیام پشتیبانی', left(v_body, 80), '#support');
  end loop;
  return v_id;
end $$;

create or replace function public.support_reply(p_ticket_id bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare t support_tickets%rowtype; v_admin boolean := is_owner(); v_body text := btrim(coalesce(p_body,'')); a record;
begin
  select * into t from support_tickets where id = p_ticket_id for update;
  if auth.uid() is null or not found or (not v_admin and t.user_id <> auth.uid()) then
    raise exception 'پشتیبانی: پیام پیدا نشد.'; end if;
  insert into support_messages(ticket_id, from_admin, body) values (t.id, v_admin, v_body);
  update support_tickets set status = 'open', updated_at = now(), user_unread = v_admin, admin_unread = not v_admin where id = t.id;
  if v_admin then
    perform notify_user(t.user_id, 'پاسخ پشتیبانی', left(v_body, 80), '#support');
  else
    for a in select id from profiles where role = 'admin' loop
      perform notify_user(a.id, 'پاسخ کاربر', left(v_body, 80), '#support');
    end loop;
  end if;
end $$;

create or replace function public.support_close(p_ticket_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update support_tickets set status = 'closed', admin_unread = false, updated_at = now()
   where id = p_ticket_id and (user_id = auth.uid() or is_owner());
  if not found then raise exception 'پشتیبانی: پیام پیدا نشد.'; end if;
end $$;

create or replace function public.support_my_list()
returns table (id bigint, subject text, status text, unread boolean, updated_at timestamptz, last_body text, last_from_admin boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.subject, t.status, t.user_unread, t.updated_at, m.body, m.from_admin
  from support_tickets t
  left join lateral (select s.body, s.from_admin from support_messages s where s.ticket_id = t.id order by s.id desc limit 1) m on true
  where t.user_id = auth.uid() order by t.updated_at desc limit 50 $$;

create or replace function public.support_admin_list(p_status text default 'open')
returns table (id bigint, user_id uuid, full_name text, email text, subject text, status text, unread boolean, updated_at timestamptz, last_body text, last_from_admin boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.user_id, mb.full_name, u.email::text, t.subject, t.status, t.admin_unread, t.updated_at, m.body, m.from_admin
  from support_tickets t
  join auth.users u on u.id = t.user_id
  left join members mb on mb.user_id = t.user_id
  left join lateral (select s.body, s.from_admin from support_messages s where s.ticket_id = t.id order by s.id desc limit 1) m on true
  where is_owner() and t.status = p_status order by t.admin_unread desc, t.updated_at desc limit 100 $$;

create or replace function public.support_thread(p_ticket_id bigint)
returns table (id bigint, from_admin boolean, body text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare t support_tickets%rowtype; v_admin boolean := is_owner();
begin
  select * into t from support_tickets s where s.id = p_ticket_id;
  if auth.uid() is null or not found or (not v_admin and t.user_id <> auth.uid()) then
    raise exception 'پشتیبانی: پیام پیدا نشد.'; end if;
  if v_admin then update support_tickets s set admin_unread = false where s.id = t.id;
  else update support_tickets s set user_unread = false where s.id = t.id; end if;
  return query select m.id, m.from_admin, m.body, m.created_at from support_messages m where m.ticket_id = t.id order by m.id;
end $$;

create or replace function public.support_unread_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from support_tickets
  where case when is_owner() then admin_unread and status = 'open' else user_id = auth.uid() and user_unread end $$;

revoke all on function public.notify_user(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.push_save_subscription(text,text,text,text), public.push_remove_subscription(text),
  public.support_create(text,text), public.support_reply(bigint,text), public.support_close(bigint), public.support_my_list(),
  public.support_admin_list(text), public.support_thread(bigint), public.support_unread_count() from public, anon;
grant execute on function public.push_save_subscription(text,text,text,text), public.push_remove_subscription(text),
  public.support_create(text,text), public.support_reply(bigint,text), public.support_close(bigint), public.support_my_list(),
  public.support_admin_list(text), public.support_thread(bigint), public.support_unread_count() to authenticated;

-- اعلان «یادآوری» آزمون برای فروشنده‌های همان شرکت
create or replace function public.news_reminder_push() returns trigger language plpgsql security definer set search_path = public as $$
declare a record;
begin
  if new.body like 'یادآوری:%' then
    for a in select user_id from members where company_id = new.company_id and active and role = 'seller' loop
      perform notify_user(a.user_id, 'آموزش فروش', new.body, '#home');
    end loop;
  end if;
  return new;
end $$;
revoke all on function public.news_reminder_push() from public, anon, authenticated;
drop trigger if exists news_reminder_push on public.news;
create trigger news_reminder_push after insert on public.news for each row execute function public.news_reminder_push();

notify pgrst, 'reload schema';

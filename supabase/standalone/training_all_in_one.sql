-- پروژه‌ی جدید آموزش. هشدار: داده‌های آزمایشی قبلی پاک می‌شوند (کاربرها می‌مانند)
drop table if exists public.votes, public.experiences, public.attempts, public.questions, public.quizzes,
  public.practice_answers, public.products, public.news, public.members, public.profiles, public.companies cascade;
drop policy if exists media_read on storage.objects;
drop policy if exists media_write on storage.objects;
drop function if exists public.my_company(), public.is_manager(), public.add_member(text,text,text,text) cascade;

-- پروفایل و اشتراک (همان ستون‌هایی که اپ اصلی می‌خواند)
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '', role text not null default 'user', plan_name text not null default 'trial',
  plan_status text not null default 'active', plan_expires_at timestamptz, company_name text not null default '');
alter table public.profiles enable row level security;
create policy profile_own on public.profiles for select to authenticated using (id = auth.uid());
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into profiles(id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name','')) on conflict do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.companies (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id),
  full_name text not null,
  role text not null default 'seller' check (role in ('manager','seller')),
  active boolean not null default true);
create table public.news (id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id), body text not null, created_at timestamptz not null default now());

alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.news enable row level security;

create function public.my_company() returns uuid language sql stable security definer set search_path = public
as $$ select company_id from members where user_id = auth.uid() and active $$;

create policy own_company on public.companies for select to authenticated using (id = public.my_company());
create policy own_row on public.members for select to authenticated using (user_id = auth.uid());
create policy company_news on public.news for select to authenticated using (company_id = public.my_company());

-- فقط از SQL Editor اجرا می‌شود
create function public.add_member(p_username text, p_name text, p_role text, p_company text) returns void
language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_company uuid;
begin
  select id into v_user from auth.users where email = lower(p_username) || '@sales-train.app';
  if v_user is null then raise exception 'اول این کاربر را در Authentication بسازید'; end if;
  insert into companies(name) values (p_company) on conflict (name) do nothing;
  select id into v_company from companies where name = p_company;
  insert into members(user_id, company_id, full_name, role) values (v_user, v_company, p_name, p_role);
end $$;
revoke all on function public.add_member(text,text,text,text) from public, anon, authenticated;
grant select on public.companies, public.members, public.news to authenticated;

-- مرحله ۲: محصولات و فایل‌ها
create table public.products (id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  name text not null check (name <> ''), brand text not null default '', category text not null default '',
  sizes text not null default '', suited text not null default '', why_diff text not null default '',
  why_choice text not null default '', offer text not null default '', usage text not null default '',
  qa text not null default '', objections text not null default '', photo_path text, voice_path text);
alter table public.products enable row level security;
create function public.is_manager() returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from members where user_id = auth.uid() and active and role = 'manager') $$;
create policy products_read on public.products for select to authenticated using (company_id = public.my_company());
create policy products_write on public.products for all to authenticated
  using (company_id = public.my_company() and public.is_manager())
  with check (company_id = public.my_company() and public.is_manager());
grant select, insert, update, delete on public.products to authenticated;

insert into storage.buckets (id, name, public, file_size_limit) values ('media','media',false,3145728) on conflict (id) do nothing;
create policy media_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = public.my_company()::text);
create policy media_write on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = public.my_company()::text and public.is_manager())
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = public.my_company()::text and public.is_manager());

-- مرحله ۳: تمرین فروش (فقط متن؛ صدا ذخیره نمی‌شود)
create table public.practice_answers (id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id),
  user_id uuid not null references public.members(user_id) on delete cascade,
  product_name text not null, sentence text not null,
  answer text not null check (char_length(answer) between 1 and 1000),
  feedback text not null default '', created_at timestamptz not null default now());
alter table public.practice_answers enable row level security;
create policy company_members on public.members for select to authenticated using (company_id = public.my_company() and public.is_manager());
create policy answers_read on public.practice_answers for select to authenticated
  using (company_id = public.my_company() and (user_id = auth.uid() or public.is_manager()));
create policy answers_add on public.practice_answers for insert to authenticated
  with check (company_id = public.my_company() and user_id = auth.uid() and feedback = '');
create policy answers_feedback on public.practice_answers for update to authenticated
  using (company_id = public.my_company() and public.is_manager())
  with check (company_id = public.my_company() and public.is_manager());
revoke all on public.practice_answers from anon, authenticated;
grant select, insert on public.practice_answers to authenticated;
grant update (feedback) on public.practice_answers to authenticated;

-- مرحله ۴: آزمون
create table public.quizzes (id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id), title text not null, published boolean not null default false);
create table public.questions (id bigint generated always as identity primary key,
  quiz_id bigint not null references public.quizzes(id) on delete cascade,
  company_id uuid not null references public.companies(id), body text not null,
  options text[] not null, correct int not null);
create table public.attempts (quiz_id bigint not null references public.quizzes(id) on delete cascade,
  user_id uuid not null references public.members(user_id) on delete cascade,
  company_id uuid not null references public.companies(id), answers jsonb not null default '{}',
  done boolean not null default false, score int not null default 0, total int not null default 0,
  primary key (quiz_id, user_id));
alter table public.quizzes enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
create policy quizzes_read on public.quizzes for select to authenticated
  using (company_id = public.my_company() and (published or public.is_manager()));
create policy quizzes_write on public.quizzes for all to authenticated
  using (company_id = public.my_company() and public.is_manager()) with check (company_id = public.my_company() and public.is_manager());
create policy questions_read on public.questions for select to authenticated
  using (company_id = public.my_company() and exists (select 1 from public.quizzes z where z.id = quiz_id));
create policy questions_write on public.questions for all to authenticated
  using (company_id = public.my_company() and public.is_manager())
  with check (company_id = public.my_company() and public.is_manager() and exists (select 1 from public.quizzes z where z.id = quiz_id));
create policy attempts_read on public.attempts for select to authenticated
  using (company_id = public.my_company() and (user_id = auth.uid() or public.is_manager()));
create policy attempts_own on public.attempts for all to authenticated
  using (company_id = public.my_company() and user_id = auth.uid())
  with check (company_id = public.my_company() and user_id = auth.uid() and exists (select 1 from public.quizzes z where z.id = quiz_id));
grant select, insert, update, delete on public.quizzes, public.questions, public.attempts to authenticated;

-- مرحله ۵: تجربه ماه
create table public.experiences (id bigint generated always as identity primary key,
  company_id uuid not null references public.companies(id),
  user_id uuid not null references public.members(user_id) on delete cascade,
  month text not null check (month ~ '^1[34][0-9]{2}-(0[1-9]|1[0-2])$'),
  product_name text not null, sentence text not null, action text not null check (char_length(action) between 1 and 1000),
  approved boolean not null default false);
create table public.votes (user_id uuid not null references public.members(user_id) on delete cascade,
  month text not null, experience_id bigint not null references public.experiences(id) on delete cascade,
  company_id uuid not null references public.companies(id), primary key (user_id, month));
alter table public.experiences enable row level security;
alter table public.votes enable row level security;
-- نام نویسنده‌ها برای همه‌ی همکاران دیده شود
drop policy company_members on public.members;
create policy company_members on public.members for select to authenticated using (company_id = public.my_company());
create policy exp_read on public.experiences for select to authenticated
  using (company_id = public.my_company() and (approved or user_id = auth.uid() or public.is_manager()));
create policy exp_add on public.experiences for insert to authenticated
  with check (company_id = public.my_company() and user_id = auth.uid() and not approved);
create policy exp_approve on public.experiences for update to authenticated
  using (company_id = public.my_company() and public.is_manager()) with check (company_id = public.my_company() and public.is_manager());
create policy exp_delete on public.experiences for delete to authenticated using (company_id = public.my_company() and public.is_manager());
create policy votes_read on public.votes for select to authenticated using (company_id = public.my_company());
create policy votes_own on public.votes for all to authenticated
  using (company_id = public.my_company() and user_id = auth.uid())
  with check (company_id = public.my_company() and user_id = auth.uid() and exists (
    select 1 from public.experiences e where e.id = experience_id and e.approved and e.user_id <> auth.uid() and e.month = votes.month));
grant select, insert, update, delete on public.experiences, public.votes to authenticated;

-- مرحله ۶: خبرها و مدیریت فروشنده‌ها
create policy news_write on public.news for all to authenticated
  using (company_id = public.my_company() and public.is_manager()) with check (company_id = public.my_company() and public.is_manager());
grant insert, delete on public.news to authenticated;
grant usage on schema public to service_role;
grant select, insert, update on public.members to service_role;

-- حساب مدیر موجود
insert into public.profiles(id, full_name) select id, '' from auth.users on conflict do nothing;
select public.add_member('ali','علی','manager','AliKhazaei');
update public.profiles set role = 'admin', full_name = 'علی'
  where id = (select id from auth.users where email = 'ali@sales-train.app');

-- کد شرکت و اشتراک
alter table public.companies add column code text unique, add column expires_at timestamptz;
create or replace function public.my_company() returns uuid language sql stable security definer set search_path = public
as $$ select m.company_id from members m join companies c on c.id = m.company_id
  where m.user_id = auth.uid() and m.active and (c.expires_at is null or c.expires_at > now()) $$;
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create or replace function public.claim_company(p_code text, p_name text) returns void language plpgsql security definer set search_path = public
as $$ declare v uuid; begin
  if auth.uid() is null or coalesce(p_name,'') = '' then raise exception 'نام خود را بنویسید'; end if;
  select id into v from companies where code = p_code for update;
  if v is null or exists(select 1 from members where company_id = v and role = 'manager') then raise exception 'کد شرکت معتبر نیست'; end if;
  insert into members(user_id, company_id, full_name, role) values (auth.uid(), v, p_name, 'manager');
end $$;
create or replace function public.owner_companies() returns setof public.companies language plpgsql security definer set search_path = public
as $$ begin if not is_owner() then raise exception 'دسترسی ندارید'; end if; return query select * from companies order by name; end $$;
create or replace function public.owner_add_company(p_name text, p_code text) returns void language plpgsql security definer set search_path = public
as $$ begin if not is_owner() then raise exception 'دسترسی ندارید'; end if;
  if coalesce(p_name,'') = '' or char_length(coalesce(p_code,'')) < 6 then raise exception 'نام و کد ۶ حرفی لازم است'; end if;
  insert into companies(name, code, expires_at) values (p_name, p_code, now() + interval '14 days'); end $$;
create or replace function public.owner_extend(p_id uuid, p_days int) returns void language plpgsql security definer set search_path = public
as $$ begin if not is_owner() then raise exception 'دسترسی ندارید'; end if;
  update companies set expires_at = case when p_days <= 0 then now() else greatest(coalesce(expires_at, now()), now()) + make_interval(days => p_days) end where id = p_id; end $$;
revoke all on function public.claim_company(text,text), public.owner_companies(), public.owner_add_company(text,text), public.owner_extend(uuid,int) from public, anon;
grant execute on function public.claim_company(text,text), public.owner_companies(), public.owner_add_company(text,text), public.owner_extend(uuid,int) to authenticated;

-- رتبه‌ی خود فروشنده در شرکتش (فقط عدد رتبه برمی‌گردد). چیزی حذف یا تغییر نمی‌کند.
create or replace function public.my_rank() returns int
language sql stable security definer set search_path = public as $$
  with s as (
    select m.user_id, avg(case when a.done and a.total > 0 and q.published then a.score::numeric / a.total end) as v
    from members m
    left join attempts a on a.user_id = m.user_id and a.company_id = m.company_id
    left join quizzes q on q.id = a.quiz_id
    where m.company_id = public.my_company() and m.role = 'seller' and m.active
    group by m.user_id),
  r as (select user_id, v, rank() over (order by v desc nulls last) as n from s)
  select n::int from r where user_id = auth.uid() and v is not null
$$;
revoke all on function public.my_rank() from public, anon;
grant execute on function public.my_rank() to authenticated;
notify pgrst, 'reload schema';
select 'my_rank ok' as result;

-- ============================================================
-- AIRI-16 · Supabase 一键建表与安全统计函数
-- 用法：登录 Supabase -> 左侧 SQL Editor -> New query -> 全部粘贴并点 Run
-- ============================================================

-- 1. 创建匿名测试结果表（不收集任何个人身份信息）
create table if not exists public.airi16_submissions (
  id uuid primary key default gen_random_uuid(),
  client_token text unique not null,
  core_code text not null check (
    core_code in (
      'OCGA','OCGT','OCIA','OCIT',
      'OMGA','OMGT','OMIA','OMIT',
      'RMGA','RMGT','RMIA','RMIT',
      'RCGA','RCGT','RCIA','RCIT'
    )
  ),
  family text not null check (family in ('OC','OM','RM','RC')),
  su_code text not null check (su_code in ('S','U','X')),
  lc_code text not null check (lc_code in ('L','C','X')),
  full_code text not null,
  has_mixed boolean not null default false,
  or_pct smallint not null check (or_pct between 0 and 100),
  mc_pct smallint not null check (mc_pct between 0 and 100),
  gi_pct smallint not null check (gi_pct between 0 and 100),
  at_pct smallint not null check (at_pct between 0 and 100),
  su_pct smallint not null check (su_pct between 0 and 100),
  lc_pct smallint not null check (lc_pct between 0 and 100),
  tags text[] not null default '{}',
  philosophy_title text,
  trolley_choices jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_airi16_core_code on public.airi16_submissions (core_code);
create index if not exists idx_airi16_family on public.airi16_submissions (family);
create index if not exists idx_airi16_created_at on public.airi16_submissions (created_at desc);

-- 2. 开启行级安全 (RLS)：只允许匿名提交，禁止匿名读取/修改/删除原始单条记录
grant usage on schema public to anon, authenticated;
grant insert on table public.airi16_submissions to anon, authenticated;

alter table public.airi16_submissions enable row level security;

drop policy if exists "Allow anonymous insert" on public.airi16_submissions;
create policy "Allow anonymous insert"
  on public.airi16_submissions
  for insert
  to anon, authenticated
  with check (true);

-- 3. 创建聚合统计 RPC 函数（前端一次请求即可拉取全站分布，不暴露单条数据）
create or replace function public.get_airi16_stats()
returns jsonb
language sql
security definer
set search_path = public
as $$
  with base as (
    select core_code, family, su_code, lc_code, philosophy_title
    from public.airi16_submissions
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'by_core', coalesce((
      select jsonb_object_agg(core_code, cnt)
      from (select core_code, count(*) as cnt from base group by core_code) t
    ), '{}'::jsonb),
    'by_family', coalesce((
      select jsonb_object_agg(family, cnt)
      from (select family, count(*) as cnt from base group by family) t
    ), '{}'::jsonb),
    'by_su', coalesce((
      select jsonb_object_agg(su_code, cnt)
      from (select su_code, count(*) as cnt from base group by su_code) t
    ), '{}'::jsonb),
    'by_lc', coalesce((
      select jsonb_object_agg(lc_code, cnt)
      from (select lc_code, count(*) as cnt from base group by lc_code) t
    ), '{}'::jsonb),
    'by_philosophy', coalesce((
      select jsonb_object_agg(philosophy_title, cnt)
      from (
        select philosophy_title, count(*) as cnt
        from base
        where philosophy_title is not null and philosophy_title <> ''
        group by philosophy_title
      ) t
    ), '{}'::jsonb)
  );
$$;

grant execute on function public.get_airi16_stats() to anon, authenticated;

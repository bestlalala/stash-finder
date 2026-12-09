-- AI 태그 사용량. 서버(/api/tag)가 서비스 롤로만 읽고 써요. 앱은 직접 못 건드려요.

create table public.ai_usage (
  user_id uuid not null,
  month   text not null, -- 'YYYY-MM' (Asia/Seoul 기준, 서버가 정해서 넘겨요)
  count   int  not null default 0,
  primary key (user_id, month)
);

-- 전체 호출 상한용. 익명 계정을 마구 만들어 한도를 우회해도 하루 요금은 여기서 막혀요.
create table public.ai_daily (
  day   date primary key,
  count int  not null default 0
);

-- 플러스 상태. 결제(RevenueCat) 웹훅이 채울 자리예요. 지금은 비어 있어서 모두 무료로 봐요.
create table public.entitlements (
  user_id    uuid primary key,
  plus_until timestamptz
);

alter table public.ai_usage     enable row level security;
alter table public.ai_daily     enable row level security;
alter table public.entitlements enable row level security;

-- 한도 미만이면 1 늘려서 새 값을 돌려주고, 한도에 닿았으면 null. p_limit이 null이면 한도 없음(플러스).
-- UPDATE 한 문장이라 동시에 여러 번 불러도 한도를 넘지 않아요.
create function public.consume_ai_tag(p_user uuid, p_month text, p_limit int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v int;
begin
  insert into ai_usage (user_id, month, count) values (p_user, p_month, 0)
  on conflict (user_id, month) do nothing;

  update ai_usage
     set count = count + 1
   where user_id = p_user
     and month = p_month
     and (p_limit is null or count < p_limit)
  returning count into v;

  return v;
end;
$$;

create function public.refund_ai_tag(p_user uuid, p_month text)
returns void
language sql
security definer
set search_path = public
as $$
  update ai_usage set count = greatest(count - 1, 0) where user_id = p_user and month = p_month;
$$;

create function public.consume_ai_daily(p_day date, p_cap int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v int;
begin
  insert into ai_daily (day, count) values (p_day, 0) on conflict (day) do nothing;

  update ai_daily set count = count + 1 where day = p_day and count < p_cap returning count into v;

  return v;
end;
$$;

create function public.refund_ai_daily(p_day date)
returns void
language sql
security definer
set search_path = public
as $$
  update ai_daily set count = greatest(count - 1, 0) where day = p_day;
$$;

create function public.is_plus(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select plus_until > now() from entitlements where user_id = p_user), false);
$$;

-- 앱(anon·로그인 사용자)이 RPC로 직접 부르지 못하게 하고, 서버(service_role)만 허용해요.
revoke all on function public.consume_ai_tag(uuid, text, int) from public, anon, authenticated;
revoke all on function public.refund_ai_tag(uuid, text) from public, anon, authenticated;
revoke all on function public.consume_ai_daily(date, int) from public, anon, authenticated;
revoke all on function public.refund_ai_daily(date) from public, anon, authenticated;
revoke all on function public.is_plus(uuid) from public, anon, authenticated;

grant execute on function public.consume_ai_tag(uuid, text, int) to service_role;
grant execute on function public.refund_ai_tag(uuid, text) to service_role;
grant execute on function public.consume_ai_daily(date, int) to service_role;
grant execute on function public.refund_ai_daily(date) to service_role;
grant execute on function public.is_plus(uuid) to service_role;

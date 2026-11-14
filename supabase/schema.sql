-- Eliza · esquema Fase 1
-- Pegar completo en el SQL Editor de Supabase. Es idempotente en lo posible.
-- Montos en centavos (bigint). Fechas civiles en `date`. Todo lleva user_id y space_id.
-- Convención de signo: activos positivos, pasivos negativos. Deuda = -saldo.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- utilidades
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- tablas
-- ---------------------------------------------------------------------------
create table if not exists public.spaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('personal', 'business')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  name text not null,
  type text not null check (type in ('checking', 'savings', 'cash', 'credit_card', 'loan')),
  institution text,
  opening_balance_cents bigint not null default 0,
  verified_balance_cents bigint,
  verified_at date,
  credit_limit_cents bigint,
  apr_bps integer check (apr_bps is null or apr_bps >= 0),
  min_payment_cents bigint,
  due_day smallint check (due_day is null or due_day between 1 and 31),
  -- día del mes en que cierra el estado de cuenta (tarjetas)
  statement_day smallint check (statement_day is null or statement_day between 1 and 31),
  closed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- bases creadas antes de la sección Crédito
alter table public.accounts
  add column if not exists statement_day smallint check (statement_day is null or statement_day between 1 and 31);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('income', 'expense')),
  is_fixed boolean not null default false,
  -- nivel del reparto: 1 vivienda/servicios, 2 deudas, 3 gasto semanal; null = no aplica
  tier smallint check (tier is null or tier between 1 and 3),
  sort integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id, name, kind)
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  amount_cents bigint not null check (amount_cents > 0),
  frequency text not null check (frequency in ('weekly', 'biweekly', 'monthly', 'yearly', 'once')),
  next_due date,
  pay_from_account_id uuid references public.accounts(id) on delete set null,
  -- si está, la factura es el pago mínimo de esa tarjeta o préstamo
  liability_account_id uuid references public.accounts(id) on delete cascade,
  autopay boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.envelopes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('bill', 'spending', 'savings')),
  bill_id uuid unique references public.bills(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  weekly_target_cents bigint check (weekly_target_cents is null or weekly_target_cents >= 0),
  savings_pct_bps integer check (savings_pct_bps is null or savings_pct_bps between 0 and 10000),
  sort integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'bill' or bill_id is not null)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  date date not null,
  amount_cents bigint not null check (amount_cents <> 0),
  payee text,
  memo text,
  category_id uuid references public.categories(id) on delete set null,
  envelope_id uuid references public.envelopes(id) on delete set null,
  -- las dos patas de una transferencia comparten transfer_id y no llevan categoría
  transfer_id uuid,
  source text not null default 'manual' check (source in ('manual', 'assistant', 'voice', 'csv', 'system')),
  import_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (transfer_id is null or category_id is null)
);

create table if not exists public.bill_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  bill_id uuid not null references public.bills(id) on delete cascade,
  due_date date not null,
  -- fecha de pago planeada cuando el pago se mueve; el vencimiento real sigue en due_date
  pay_by date,
  amount_cents bigint not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  transaction_id uuid references public.transactions(id) on delete set null,
  paid_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bill_id, due_date)
);

-- pago movido: la columna para bases creadas antes de que existiera, y su regla
alter table public.bill_occurrences add column if not exists pay_by date;
alter table public.bill_occurrences drop constraint if exists bill_occurrences_pay_by_after_due;
alter table public.bill_occurrences
  add constraint bill_occurrences_pay_by_after_due check (pay_by is null or pay_by > due_date);

create table if not exists public.allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  income_transaction_id uuid not null references public.transactions(id) on delete cascade,
  envelope_id uuid not null references public.envelopes(id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- historial de puntaje de crédito, anotado a mano
create table if not exists public.credit_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete cascade,
  date date not null,
  score smallint not null check (score between 300 and 850),
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  table_name text not null,
  row_id uuid,
  action text not null,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

create index if not exists transactions_space_date_idx on public.transactions (space_id, date desc);
create index if not exists transactions_account_idx on public.transactions (account_id);
create index if not exists transactions_envelope_idx on public.transactions (envelope_id);
create index if not exists transactions_transfer_idx on public.transactions (transfer_id);
create index if not exists allocations_envelope_idx on public.allocations (envelope_id);
create index if not exists bill_occurrences_space_status_due_idx on public.bill_occurrences (space_id, status, due_date);
create unique index if not exists transactions_import_hash_idx on public.transactions (space_id, import_hash) where import_hash is not null;

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['spaces','accounts','categories','bills','envelopes','transactions','bill_occurrences','allocations','credit_scores']
  loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- auditoría de cambios financieros
-- ---------------------------------------------------------------------------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := coalesce(auth.uid(), (to_jsonb(coalesce(new, old))->>'user_id')::uuid);
begin
  insert into public.audit_log (user_id, table_name, row_id, action, before, after)
  values (
    v_user,
    tg_table_name,
    coalesce((to_jsonb(new)->>'id')::uuid, (to_jsonb(old)->>'id')::uuid),
    tg_op,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['accounts','bills','transactions','allocations','bill_occurrences']
  loop
    execute format('drop trigger if exists %I_audit on public.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RLS: cada fila pertenece a un usuario y solo él la ve
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['spaces','accounts','categories','bills','envelopes','transactions','bill_occurrences','allocations','credit_scores']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_owner on public.%I', t, t);
    execute format(
      'create policy %I_owner on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
      t, t);
  end loop;
end $$;

alter table public.audit_log enable row level security;
drop policy if exists audit_log_owner_read on public.audit_log;
create policy audit_log_owner_read on public.audit_log for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- vistas (security_invoker: respetan RLS del que consulta)
-- ---------------------------------------------------------------------------
create or replace view public.account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.space_id,
  a.user_id,
  a.opening_balance_cents + coalesce(sum(t.amount_cents), 0) as balance_cents
from public.accounts a
left join public.transactions t on t.account_id = a.id
group by a.id;

create or replace view public.envelope_funds with (security_invoker = true) as
select
  e.id as envelope_id,
  e.space_id,
  e.user_id,
  coalesce((select sum(al.amount_cents) from public.allocations al where al.envelope_id = e.id), 0)
  - coalesce((select sum(-t.amount_cents) from public.transactions t where t.envelope_id = e.id and t.amount_cents < 0), 0)
  as funds_cents
from public.envelopes e;

-- ---------------------------------------------------------------------------
-- operaciones atómicas (security invoker: RLS sigue aplicando)
-- ---------------------------------------------------------------------------

-- Espacio nuevo con categorías y sobres por defecto.
create or replace function public.create_space_with_defaults(p_name text, p_kind text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_space uuid;
  v_alim uuid;
  v_trans uuid;
begin
  insert into spaces (name, kind) values (p_name, p_kind) returning id into v_space;

  insert into categories (space_id, name, kind, is_fixed, tier, sort) values
    (v_space, 'Vivienda', 'expense', true, 1, 10),
    (v_space, 'Servicios', 'expense', true, 1, 20),
    (v_space, 'Seguros', 'expense', true, 1, 30),
    (v_space, 'Tarjetas de crédito', 'expense', true, 2, 40),
    (v_space, 'Préstamos', 'expense', true, 2, 50),
    (v_space, 'Alimentación', 'expense', false, 3, 60),
    (v_space, 'Transporte', 'expense', false, 3, 70),
    (v_space, 'Salud', 'expense', false, null, 80),
    (v_space, 'Educación', 'expense', false, null, 90),
    (v_space, 'Entretenimiento', 'expense', false, null, 100),
    (v_space, 'Otros', 'expense', false, null, 110),
    (v_space, 'Trabajo', 'income', false, null, 10),
    (v_space, 'Negocio', 'income', false, null, 20),
    (v_space, 'Otro ingreso', 'income', false, null, 30);

  select id into v_alim from categories where space_id = v_space and name = 'Alimentación' and kind = 'expense';
  select id into v_trans from categories where space_id = v_space and name = 'Transporte' and kind = 'expense';

  insert into envelopes (space_id, name, kind, category_id, weekly_target_cents, sort) values
    (v_space, 'Alimentación', 'spending', v_alim, 0, 10),
    (v_space, 'Transporte', 'spending', v_trans, 0, 20);
  insert into envelopes (space_id, name, kind, savings_pct_bps, sort) values
    (v_space, 'Ahorro', 'savings', 1000, 30);

  return v_space;
end $$;

-- Factura nueva: fila en bills, su sobre y la primera ocurrencia.
create or replace function public.create_bill(
  p_space uuid, p_name text, p_category uuid, p_amount bigint, p_frequency text,
  p_next_due date, p_pay_from uuid, p_liability uuid, p_autopay boolean
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_bill uuid;
begin
  insert into bills (space_id, name, category_id, amount_cents, frequency, next_due, pay_from_account_id, liability_account_id, autopay)
  values (p_space, p_name, p_category, p_amount, p_frequency, p_next_due, p_pay_from, p_liability, p_autopay)
  returning id into v_bill;

  insert into envelopes (space_id, name, kind, bill_id, category_id, sort)
  values (p_space, p_name, 'bill', v_bill, p_category, 1000);

  insert into bill_occurrences (space_id, bill_id, due_date, amount_cents)
  values (p_space, v_bill, p_next_due, p_amount);

  return v_bill;
end $$;

-- Cobro confirmado: el ingreso y todas sus asignaciones en una sola transacción.
-- p_allocations: [{"envelope_id": uuid, "amount_cents": int}, ...]
create or replace function public.confirm_income(
  p_id uuid, p_space uuid, p_account uuid, p_date date, p_amount bigint,
  p_payee text, p_memo text, p_category uuid, p_source text, p_allocations jsonb
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_total bigint;
begin
  if p_amount <= 0 then
    raise exception 'El ingreso debe ser mayor que cero';
  end if;

  select coalesce(sum((a->>'amount_cents')::bigint), 0) into v_total
  from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) a;

  if v_total > p_amount then
    raise exception 'Las reservas (%) superan el ingreso (%)', v_total, p_amount;
  end if;

  insert into transactions (id, space_id, account_id, date, amount_cents, payee, memo, category_id, source)
  values (p_id, p_space, p_account, p_date, p_amount, p_payee, p_memo, p_category, coalesce(p_source, 'manual'));

  insert into allocations (space_id, income_transaction_id, envelope_id, amount_cents)
  select p_space, p_id, (a->>'envelope_id')::uuid, (a->>'amount_cents')::bigint
  from jsonb_array_elements(coalesce(p_allocations, '[]'::jsonb)) a
  where (a->>'amount_cents')::bigint > 0;

  return p_id;
end $$;

-- Transferencia entre cuentas propias: dos patas, mismo transfer_id, sin categoría.
-- El sobre (si lo hay) se carga en la pata que sale.
create or replace function public.create_transfer(
  p_space uuid, p_from uuid, p_to uuid, p_date date, p_amount bigint, p_memo text, p_envelope uuid
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_transfer uuid := gen_random_uuid();
begin
  if p_amount <= 0 then
    raise exception 'La transferencia debe ser mayor que cero';
  end if;
  if p_from = p_to then
    raise exception 'Origen y destino no pueden ser la misma cuenta';
  end if;

  insert into transactions (space_id, account_id, date, amount_cents, memo, envelope_id, transfer_id)
  values (p_space, p_from, p_date, -p_amount, p_memo, p_envelope, v_transfer);
  insert into transactions (space_id, account_id, date, amount_cents, memo, transfer_id)
  values (p_space, p_to, p_date, p_amount, p_memo, v_transfer);

  return v_transfer;
end $$;

-- Pagar una ocurrencia: crea el movimiento (gasto, o transferencia si es deuda),
-- la marca pagada y genera la siguiente ocurrencia según la frecuencia.
create or replace function public.pay_occurrence(
  p_occurrence uuid, p_account uuid, p_date date, p_amount bigint, p_memo text
) returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_occ bill_occurrences%rowtype;
  v_bill bills%rowtype;
  v_envelope uuid;
  v_tx uuid;
  v_transfer uuid;
  v_next date;
begin
  select * into v_occ from bill_occurrences where id = p_occurrence for update;
  if not found then
    raise exception 'Ocurrencia no encontrada';
  end if;
  if v_occ.status = 'paid' then
    raise exception 'Esta ocurrencia ya está pagada';
  end if;
  if p_amount <= 0 then
    raise exception 'El pago debe ser mayor que cero';
  end if;

  select * into v_bill from bills where id = v_occ.bill_id;
  select id into v_envelope from envelopes where bill_id = v_bill.id;

  if v_bill.liability_account_id is not null then
    v_transfer := create_transfer(v_bill.space_id, p_account, v_bill.liability_account_id, p_date, p_amount, coalesce(p_memo, v_bill.name), v_envelope);
    select id into v_tx from transactions where transfer_id = v_transfer and amount_cents < 0;
  else
    insert into transactions (space_id, account_id, date, amount_cents, payee, memo, category_id, envelope_id)
    values (v_bill.space_id, p_account, p_date, -p_amount, v_bill.name, p_memo, v_bill.category_id, v_envelope)
    returning id into v_tx;
  end if;

  update bill_occurrences
  set status = 'paid', transaction_id = v_tx, paid_at = p_date, amount_cents = p_amount
  where id = p_occurrence;

  v_next := case v_bill.frequency
    when 'weekly' then v_occ.due_date + interval '7 days'
    when 'biweekly' then v_occ.due_date + interval '14 days'
    when 'monthly' then v_occ.due_date + interval '1 month'
    when 'yearly' then v_occ.due_date + interval '1 year'
    else null
  end;

  if v_next is not null then
    insert into bill_occurrences (space_id, bill_id, due_date, amount_cents)
    values (v_bill.space_id, v_bill.id, v_next, v_bill.amount_cents)
    on conflict (bill_id, due_date) do nothing;
    update bills set next_due = v_next where id = v_bill.id;
  else
    update bills set next_due = null, active = false where id = v_bill.id;
  end if;

  return v_tx;
end $$;

-- Borrar un movimiento. Si es transferencia se van las dos patas; si pagaba una
-- factura, la ocurrencia vuelve a pendiente. Las asignaciones de un ingreso caen en cascada.
create or replace function public.delete_transaction(p_id uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare
  v_transfer uuid;
begin
  select transfer_id into v_transfer from transactions where id = p_id;
  if not found then
    return;
  end if;

  update bill_occurrences set status = 'pending', transaction_id = null, paid_at = null
  where transaction_id = p_id
     or (v_transfer is not null and transaction_id in (select id from transactions where transfer_id = v_transfer));

  if v_transfer is not null then
    delete from transactions where transfer_id = v_transfer;
  else
    delete from transactions where id = p_id;
  end if;
end $$;

-- Borrar todo lo mío (Ajustes → eliminar datos). Las demás tablas caen en cascada.
-- security definer solo para poder vaciar audit_log, que no tiene política de borrado.
create or replace function public.delete_all_my_data()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sin sesión';
  end if;
  delete from spaces where user_id = v_user;
  delete from audit_log where user_id = v_user;
end $$;

revoke all on function public.audit_row() from public;
grant execute on function public.create_space_with_defaults(text, text) to authenticated;
grant execute on function public.create_bill(uuid, text, uuid, bigint, text, date, uuid, uuid, boolean) to authenticated;
grant execute on function public.confirm_income(uuid, uuid, uuid, date, bigint, text, text, uuid, text, jsonb) to authenticated;
grant execute on function public.create_transfer(uuid, uuid, uuid, date, bigint, text, uuid) to authenticated;
grant execute on function public.pay_occurrence(uuid, uuid, date, bigint, text) to authenticated;
grant execute on function public.delete_transaction(uuid) to authenticated;
grant execute on function public.delete_all_my_data() to authenticated;

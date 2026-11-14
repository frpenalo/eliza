-- Eliza · datos de DEMOSTRACIÓN (no son registros reales).
-- Crea un espacio llamado "DEMO · Personal" para el usuario indicado, con cuentas,
-- facturas y movimientos inventados. Se identifica por el prefijo DEMO en el nombre
-- del espacio y por source = 'system' en todos los movimientos.
-- Para quitarlo: delete from spaces where name = 'DEMO · Personal';
--
-- Antes de correrlo, reemplaza el correo de la línea siguiente por el del usuario.

do $$
declare
  v_user uuid := (select id from auth.users where email = 'CAMBIAR@correo.com');
  v_space uuid;
  v_checking uuid;
  v_savings uuid;
  v_card uuid;
  v_cat_vivienda uuid;
  v_cat_servicios uuid;
  v_cat_tarjetas uuid;
  v_cat_alim uuid;
  v_cat_trans uuid;
  v_cat_trabajo uuid;
  v_env_alim uuid;
  v_env_trans uuid;
  v_env_ahorro uuid;
  v_env_renta uuid;
  v_env_luz uuid;
  v_env_card uuid;
  v_bill_renta uuid;
  v_bill_luz uuid;
  v_bill_card uuid;
  v_income uuid := gen_random_uuid();
begin
  if v_user is null then
    raise exception 'Usuario no encontrado: edita el correo al inicio del archivo';
  end if;

  -- El seed corre como postgres, así que fijamos user_id explícitamente.
  insert into spaces (user_id, name, kind) values (v_user, 'DEMO · Personal', 'personal') returning id into v_space;

  insert into categories (user_id, space_id, name, kind, is_fixed, tier, sort) values
    (v_user, v_space, 'Vivienda', 'expense', true, 1, 10),
    (v_user, v_space, 'Servicios', 'expense', true, 1, 20),
    (v_user, v_space, 'Tarjetas de crédito', 'expense', true, 2, 40),
    (v_user, v_space, 'Alimentación', 'expense', false, 3, 60),
    (v_user, v_space, 'Transporte', 'expense', false, 3, 70),
    (v_user, v_space, 'Otros', 'expense', false, null, 110),
    (v_user, v_space, 'Trabajo', 'income', false, null, 10);

  select id into v_cat_vivienda from categories where space_id = v_space and name = 'Vivienda';
  select id into v_cat_servicios from categories where space_id = v_space and name = 'Servicios';
  select id into v_cat_tarjetas from categories where space_id = v_space and name = 'Tarjetas de crédito';
  select id into v_cat_alim from categories where space_id = v_space and name = 'Alimentación';
  select id into v_cat_trans from categories where space_id = v_space and name = 'Transporte';
  select id into v_cat_trabajo from categories where space_id = v_space and name = 'Trabajo';

  insert into accounts (user_id, space_id, name, type, institution, opening_balance_cents)
  values (v_user, v_space, 'DEMO Cheques', 'checking', 'Banco Demo', 42_000) returning id into v_checking;
  insert into accounts (user_id, space_id, name, type, institution, opening_balance_cents)
  values (v_user, v_space, 'DEMO Ahorros', 'savings', 'Banco Demo', 120_000) returning id into v_savings;
  insert into accounts (user_id, space_id, name, type, institution, opening_balance_cents, credit_limit_cents, apr_bps, min_payment_cents, due_day)
  values (v_user, v_space, 'DEMO Tarjeta', 'credit_card', 'Tarjeta Demo', -185_000, 500_000, 2499, 7_500, 25) returning id into v_card;

  insert into envelopes (user_id, space_id, name, kind, category_id, weekly_target_cents, sort)
  values (v_user, v_space, 'Alimentación', 'spending', v_cat_alim, 20_000, 10) returning id into v_env_alim;
  insert into envelopes (user_id, space_id, name, kind, category_id, weekly_target_cents, sort)
  values (v_user, v_space, 'Transporte', 'spending', v_cat_trans, 8_000, 20) returning id into v_env_trans;
  insert into envelopes (user_id, space_id, name, kind, savings_pct_bps, sort)
  values (v_user, v_space, 'Ahorro', 'savings', 1000, 30) returning id into v_env_ahorro;

  insert into bills (user_id, space_id, name, category_id, amount_cents, frequency, next_due, pay_from_account_id)
  values (v_user, v_space, 'Renta', v_cat_vivienda, 150_000, 'monthly', date_trunc('month', current_date)::date + interval '1 month', v_checking) returning id into v_bill_renta;
  insert into bills (user_id, space_id, name, category_id, amount_cents, frequency, next_due, pay_from_account_id)
  values (v_user, v_space, 'Luz', v_cat_servicios, 12_000, 'monthly', current_date + 14, v_checking) returning id into v_bill_luz;
  insert into bills (user_id, space_id, name, category_id, amount_cents, frequency, next_due, pay_from_account_id, liability_account_id)
  values (v_user, v_space, 'Mínimo DEMO Tarjeta', v_cat_tarjetas, 7_500, 'monthly', current_date + 19, v_checking, v_card) returning id into v_bill_card;

  insert into envelopes (user_id, space_id, name, kind, bill_id, category_id, sort)
  values (v_user, v_space, 'Renta', 'bill', v_bill_renta, v_cat_vivienda, 1000) returning id into v_env_renta;
  insert into envelopes (user_id, space_id, name, kind, bill_id, category_id, sort)
  values (v_user, v_space, 'Luz', 'bill', v_bill_luz, v_cat_servicios, 1000) returning id into v_env_luz;
  insert into envelopes (user_id, space_id, name, kind, bill_id, category_id, sort)
  values (v_user, v_space, 'Mínimo DEMO Tarjeta', 'bill', v_bill_card, v_cat_tarjetas, 1000) returning id into v_env_card;

  insert into bill_occurrences (user_id, space_id, bill_id, due_date, amount_cents)
  select v_user, v_space, id, next_due, amount_cents from bills where space_id = v_space;

  -- Un cobro ya repartido (viernes pasado) y algunos gastos de la semana.
  insert into transactions (id, user_id, space_id, account_id, date, amount_cents, payee, category_id, source)
  values (v_income, v_user, v_space, v_checking, current_date - 3, 175_000, 'DEMO Nómina', v_cat_trabajo, 'system');

  insert into allocations (user_id, space_id, income_transaction_id, envelope_id, amount_cents) values
    (v_user, v_space, v_income, v_env_renta, 37_500),
    (v_user, v_space, v_income, v_env_luz, 6_000),
    (v_user, v_space, v_income, v_env_card, 2_500),
    (v_user, v_space, v_income, v_env_alim, 20_000),
    (v_user, v_space, v_income, v_env_trans, 8_000),
    (v_user, v_space, v_income, v_env_ahorro, 17_500);

  insert into transactions (user_id, space_id, account_id, date, amount_cents, payee, category_id, envelope_id, source) values
    (v_user, v_space, v_checking, current_date - 2, -8_540, 'DEMO Supermercado', v_cat_alim, v_env_alim, 'system'),
    (v_user, v_space, v_checking, current_date - 1, -4_500, 'DEMO Gasolina', v_cat_trans, v_env_trans, 'system'),
    (v_user, v_space, v_card, current_date - 1, -3_299, 'DEMO Farmacia', (select id from categories where space_id = v_space and name = 'Otros'), null, 'system');
end $$;

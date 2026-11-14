# Eliza · asistente financiero personal

Aplicación web privada, de un solo usuario, para saber cada semana cuánto dinero hay, cuánto se debe,
qué vence y cuánto se puede gastar sin poner en riesgo la renta.

- Diseño y decisiones: [SPEC.md](SPEC.md)
- Requerimientos completos (Fases 2 y 3): [docs/prompt-original.md](docs/prompt-original.md)

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind 4 · Supabase (Postgres, Auth, RLS) · Zod · Vitest.
Sin Firebase, sin Cloud Functions, sin librerías de UI de terceros.

## Primera vez

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com). Verifica en qué organización lo creas.
2. **Authentication → Providers → Email**: deja Email activado y desactiva *Allow new users to sign up*.
   Eliza es de un solo usuario; el registro público queda cerrado.
3. **Authentication → Users → Add user**: crea tu usuario con correo y contraseña (marca *Auto confirm*).
4. **SQL Editor → New query**: pega el contenido completo de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo.
   Crea tablas, políticas RLS, vistas, triggers de auditoría y las funciones atómicas.
5. (Opcional) Datos de demostración: edita el correo al inicio de [`supabase/seed_demo.sql`](supabase/seed_demo.sql)
   y ejecútalo. Crea un espacio llamado **DEMO · Personal** con cuentas, facturas y movimientos inventados.
   Para quitarlo: `delete from spaces where name = 'DEMO · Personal';`

### 2. Variables de entorno

```bash
cp .env.example .env.local
```

Rellena con los valores de **Project Settings → API**:

| Variable | Qué es |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clave `anon` / publishable |
| `ELIZA_ALLOWED_EMAIL` | opcional; si está, cualquier otro correo es expulsado al entrar |

### 3. Correr en local

```bash
npm install
```

```bash
npm run dev
```

Abre http://localhost:3000, entra con tu usuario y sigue el asistente de configuración
(espacio → cuentas → facturas → sobres).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | servidor de desarrollo |
| `npm run build` | build de producción |
| `npm test` | pruebas del motor de reparto, fechas, libro mayor y crédito |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

## Cómo funciona (resumen)

- **Cuentas**: cheques, ahorros y efectivo son activos; tarjetas y préstamos son pasivos con saldo negativo.
- **Movimientos**: ingreso, gasto o transferencia (dos patas con el mismo `transfer_id`, sin categoría).
  Pagar una tarjeta es una transferencia: baja la deuda y no cuenta como gasto.
- **Sobres**: dinero ya reservado. Uno por factura, uno por gasto semanal (alimentación, transporte) y uno de ahorro.
  Libre = En cuentas − Reservado.
- **Cobré**: al registrar un ingreso, la regla de reparto (SPEC §3, `src/lib/engine/allocate.ts`) propone cuánto va a cada
  sobre: parejo entre los cobros que faltan antes de cada vencimiento, por niveles (vivienda y servicios → deudas → gasto
  semanal → ahorro → libre). La propuesta se edita y se confirma en una sola transacción SQL.
- **Facturas**: ocurrencias pendientes, vencidas y pagadas. Pagar una genera el movimiento, la marca pagada y crea la siguiente.
  Un pago se puede mover a una fecha posterior sin cambiar el vencimiento real.
- **Crédito** (ícono de medidor arriba a la derecha): utilización por tarjeta y total, cuánto pagar antes del corte,
  días de atraso frente a la línea de los 30 días e historial de puntaje. Detalle en SPEC §10.

## Seguridad

- Registro público deshabilitado; un solo usuario creado a mano.
- RLS en todas las tablas (`user_id = auth.uid()`); vistas con `security_invoker`.
- `src/proxy.ts` protege todas las rutas salvo `/login` y aplica el candado de correo opcional.
- Validación con Zod en el servidor; montos en centavos enteros.
- Ids generados en el cliente para que un reintento no duplique un movimiento.
- Registro de cambios en `audit_log` (cuentas, facturas, movimientos, asignaciones, ocurrencias).
- Exportar todo en CSV y borrar todos los datos desde Ajustes.

## Despliegue

Vercel: importa el repositorio, define las tres variables de entorno y despliega. No hay cron ni servicios externos
en la Fase 1. Decide antes en qué cuenta de Vercel vive el proyecto.

## Estructura

```
src/
  app/
    (auth)/login/        entrada
    setup/               asistente de configuración inicial
    (app)/               pantallas con barra inferior
      inicio/ cobre/ movimientos/ facturas/ cuentas/ ajustes/
    api/export/          CSV de movimientos
  components/            UI base, hojas de captura, barra inferior
  lib/
    engine/allocate.ts   regla de reparto (pura, probada)
    dates.ts money.ts    semana viernes–jueves, centavos
    ledger.ts            derivaciones puras (saldos, totales, fondos de sobres)
    queries.ts           lecturas (server-only)
    actions/             server actions con Zod
    supabase/            clientes server y proxy
    dal.ts               requireUser / requireSpace
supabase/
  schema.sql             esquema completo + RLS + RPCs
  seed_demo.sql          datos de demostración (marcados DEMO)
```

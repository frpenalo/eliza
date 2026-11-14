# Eliza · Asistente financiero personal

Aplicación web privada, de un solo usuario (Francisco), para saber cada semana cuánto dinero hay,
cuánto se debe, qué vence y cuánto se puede gastar sin poner en riesgo la renta.

Requerimientos completos: [docs/prompt-original.md](docs/prompt-original.md). Este documento fija las
decisiones que ese prompt dejaba abiertas y recorta la Fase 1 a lo que se usa cada semana.

## 1. Decisiones tomadas (6-nov-2026)

| Tema | Decisión |
|---|---|
| Stack | Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind 4 + Supabase (Postgres, Auth, RLS) + Vitest. Sin Firebase ni Cloud Functions. |
| Modelo contable | Cuentas y sobres (estilo YNAB). Las tarjetas y préstamos son cuentas de pasivo. Pagar una tarjeta es una transferencia, no un gasto. |
| Semana financiera | Viernes a jueves. El cobro llega los viernes. |
| Regla de reparto | Parejo: cada factura se reparte en partes iguales entre los cobros que quedan antes de su vencimiento. |
| Orden de sacrificio | 1 vivienda y servicios · 2 mínimos de deuda · 3 alimentación y transporte · 4 ahorro · 5 libre. |
| Ingresos futuros | Nunca cuentan como dinero disponible. Solo se reparte el cobro recibido. |
| Multi-espacio | `space_id` en todas las tablas desde el día uno. En Fase 1 la interfaz solo muestra Personal. |
| Cuentas y facturas | Se crean dentro de la app en un asistente de configuración inicial, editable después en Ajustes. |
| IA | Fase 2. Proveedor por decidir (Claude o OpenAI); la clave vive solo en el servidor. |
| Resumen semanal | Se genera al abrir la app el domingo. Sin cron en Fase 1. |
| Despliegue | Local primero. Cuenta de Vercel por decidir (hay tres). Nada público sin autorización. |

## 2. Conceptos

**Cuenta.** Dónde está el dinero o la deuda. Tipos: `checking`, `savings`, `cash` (activos) y
`credit_card`, `loan` (pasivos). Saldo registrado = saldo inicial + suma de movimientos. Convención
de signo: activos positivos, pasivos negativos. Deuda total = suma de pasivos con el signo cambiado.

**Saldo verificado.** Lo que el banco muestra, tecleado por el usuario con fecha. La app enseña la
diferencia con el saldo registrado y nunca presenta el registrado como si fuera el del banco.

**Movimiento.** Un cambio en una cuenta con fecha, monto en centavos, categoría, beneficiario y nota.
Tres formas:
- Ingreso: monto positivo en una cuenta de activo, categoría de ingreso (fuente).
- Gasto: monto negativo en una cuenta de activo (pagado con débito o efectivo) o en una tarjeta
  (la deuda sube). Lleva categoría de gasto.
- Transferencia: dos movimientos enlazados por `transfer_id`, sin categoría. Cubre cheques a
  ahorros, cheques a tarjeta (pago de deuda) y Personal a Negocio. No es ingreso ni gasto.

**Sobre.** Dinero ya reservado para algo. Tipos:
- `bill`: uno por factura (renta, luz, mínimo de cada tarjeta). Meta = monto de la próxima ocurrencia.
- `spending`: gasto variable con meta semanal (alimentación, transporte).
- `savings`: ahorro, con meta semanal fija o porcentaje del cobro.

Fondos del sobre = asignaciones recibidas menos gastos y pagos cargados a él. Lo que sobra se queda
en el sobre (no se pierde al cambiar de semana). Un sobre `spending` en negativo se come del libre y se
muestra en rojo.

**Factura.** Compromiso con monto esperado, frecuencia y próximo vencimiento. Genera ocurrencias
(pendiente, pagada, vencida). Se marca pagada al enlazarla con el movimiento que la pagó. Los pagos
mínimos de tarjetas y préstamos son facturas enlazadas a su cuenta de pasivo.

**Pago movido.** Una ocurrencia pendiente puede llevar una fecha de pago planeada (`pay_by`), posterior
a su vencimiento, para cuando se decide pagar unos días después. El vencimiento real no se cambia y
siempre se muestra junto a la fecha planeada. Vale solo para esa ocurrencia: la siguiente nace con su
fecha normal y se calcula desde el vencimiento real. Eliza no conoce los días de gracia ni los recargos
de cada acreedor; la fecha la decide el usuario.

**Las tres cifras del inicio.**
- En cuentas = suma de saldos registrados de activos.
- Reservado = suma de fondos de todos los sobres.
- Libre = En cuentas menos Reservado. Si da negativo, se muestra en rojo con la causa.

## 3. Regla de reparto (el producto)

Se ejecuta cuando se registra un ingreso de monto `I` en fecha `D`. Es una función pura, probada con
Vitest, que devuelve una propuesta editable; nada se guarda hasta que el usuario confirma.

1. **Pedidos de facturas.** Para cada ocurrencia pendiente (también las vencidas):
   `faltante = meta - fondos del sobre`. Si `faltante <= 0`, no pide nada.
   `V` es la fecha de pago planeada si el pago se movió; si no, el vencimiento.
   `n = 1 + viernes estrictamente entre D y V`. El cobro del propio día `V` no cuenta
   porque puede llegar después de pagar. Una factura vencida tiene `n = 1`. `pedido = ceil(faltante / n)`.
2. **Pedidos de sobres semanales.** Cada sobre `spending` pide `max(0, meta semanal - fondos)`.
3. **Pedido de ahorro.** Monto fijo semanal o porcentaje de `I`, según configuración.
4. **Asignación por niveles**, en este orden, hasta agotar `I`:
   - Nivel 1: facturas cuya categoría es de nivel 1 (Vivienda, Servicios, Seguros), por vencimiento más cercano primero.
   - Nivel 2: mínimos de tarjetas y préstamos, y cualquier otra factura no esencial (suscripciones), por vencimiento.
   - Nivel 3: sobres `spending` (alimentación, transporte).
   - Nivel 4: ahorro.
   - Nivel 5: lo que queda es Libre.
   Dentro de un nivel, si el dinero no alcanza para todos, se llena por orden de vencimiento y el
   resto queda como déficit.
5. **Déficit.** Todo pedido no cubierto se lista con nombre, fecha y monto faltante. Una factura de
   nivel 1 o 2 cuya fecha `V` cae antes del próximo cobro y no quedó cubierta se marca "en riesgo".
   Mover el pago a después del próximo cobro la saca de riesgo y reparte su faltante en más cobros.
   Mover un pago no toca lo ya asignado en cobros confirmados.
6. **Confirmar** escribe el ingreso y todas las asignaciones en una sola transacción SQL.

Modo agresivo (opción B del diseño original) queda fuera de Fase 1. Se activa después, por factura,
cuando una factura esté en riesgo.

**Ejemplo** (es el caso de prueba de `src/lib/engine/allocate.test.ts`). Cobro de $1,750 el viernes 6-nov-2026.

| Pedido | Cálculo | Monto |
|---|---|---|
| Renta $1,500, vence martes 1-dic, fondos 0 | este cobro + viernes 13, 20, 27 → n=4 | $375 |
| Luz $120, vence 20-nov | este cobro + viernes 13 → n=2 | $60 |
| Mínimo tarjeta $75, vence 25-nov | este cobro + viernes 13, 20 → n=3 | $25 |
| Alimentación, meta semanal $200, fondos $30 | 200 − 30 | $170 |
| Transporte, meta semanal $80, fondos 0 | | $80 |
| Ahorro 10 % | 0.10 × 1,750 | $175 |
| **Libre** | 1,750 − 885 | **$865** |

## 4. Modelo de datos (Supabase)

Todas las tablas llevan `id uuid`, `user_id`, `space_id`, `created_at`, `updated_at`. Montos en
`bigint` centavos. Fechas de movimientos y vencimientos en `date` (sin hora), zona America/New_York.

| Tabla | Campos principales |
|---|---|
| `spaces` | name, kind (`personal`/`business`) |
| `accounts` | name, type, institution, opening_balance_cents, verified_balance_cents, verified_at, credit_limit_cents, apr_bps, min_payment_cents, due_day, statement_day (día de corte), closed_at |
| `categories` | name, kind (`income`/`expense`), is_fixed, tier (1–3 para el reparto, null si no aplica), sort, archived |
| `transactions` | account_id, date, amount_cents (con signo), payee, memo, category_id, envelope_id, transfer_id, source (`manual`/`assistant`/`voice`/`csv`), import_hash |
| `bills` | name, category_id, amount_cents, frequency (`weekly`/`biweekly`/`monthly`/`yearly`/`once`), next_due, pay_from_account_id, liability_account_id, autopay, active |
| `bill_occurrences` | bill_id, due_date, pay_by (fecha de pago planeada, opcional), amount_cents, status (`pending`/`paid`), transaction_id, paid_at |
| `envelopes` | name, kind (`bill`/`spending`/`savings`), bill_id, category_id, weekly_target_cents, savings_pct_bps, sort |
| `allocations` | income_transaction_id, envelope_id, amount_cents |
| `credit_scores` | date, score (300 a 850), source |
| `audit_log` | table_name, row_id, action, before, after, at (trigger en transactions, allocations, accounts, bills) |

Fase 2 añade `assistant_conversations`, `weekly_summaries` e índice único `(space_id, import_hash)`
para CSV. Fase 3 añade metas de ahorro (sobres `savings` con meta total) y reportes.

Vistas calculadas (SQL, no almacenadas): saldo por cuenta, fondos por sobre, las tres cifras del
inicio, gastos por categoría y semana.

Protección contra duplicados: el cliente genera el `id` del movimiento antes de enviarlo, así un
reintento no inserta dos veces.

## 5. Seguridad

- Supabase Auth con registro público deshabilitado. El único usuario se crea desde el panel.
- RLS en todas las tablas: `user_id = auth.uid()`. Sin excepciones ni roles de servicio en el cliente.
- Middleware de Next.js protege todas las rutas salvo `/login`.
- Validación con Zod en el servidor (server actions) y en el formulario.
- Claves de IA (Fase 2) solo en variables de servidor. Al modelo nunca se envían números de cuenta.
- El asistente solo propone movimientos; nunca mueve dinero real.
- Exportar todo en CSV y borrar todos los datos desde Ajustes.

## 6. Fase 1 · lo que se construye primero

Pantallas (móvil primero, barra inferior, modo claro y oscuro):

1. **Configuración inicial** (primer ingreso): crear espacio Personal → cuentas (tipo, nombre, saldo
   inicial; tarjetas y préstamos con límite, tasa, mínimo y día de vencimiento) → facturas fijas →
   sobres semanales (alimentación, transporte, ahorro). Todo editable después en Ajustes.
2. **Inicio**: En cuentas, Reservado, Libre, Deuda total; próximos vencimientos a 14 días; alerta de
   vencidos y de sobres en negativo. Sin gráficas todavía.
3. **Cobré**: registrar ingreso → propuesta de reparto editable → confirmar.
4. **Movimientos**: lista por semana, buscar por texto, monto y categoría; alta rápida de gasto y de
   transferencia; pago de factura desde su ocurrencia.
5. **Facturas**: vencidas, próximas, pagadas; crear y editar facturas.
6. **Cuentas**: saldos registrados, verificar saldo del banco, editar.
7. **Ajustes**: categorías, sobres, exportar CSV, borrar datos, tema.

Pruebas (Vitest): regla de reparto con casos de déficit y de sobres parcialmente fondeados; conteo de
viernes; saldos derivados; una transferencia no altera ingresos ni gastos; pago de tarjeta reduce la
deuda sin generar gasto.

Entregables: `.env.example`, `supabase/schema.sql` con RLS y triggers, README con instalación y
despliegue, datos de demostración separados en `supabase/seed_demo.sql` y marcados como demo.

## 7. Fases siguientes (del prompt original)

- **Fase 2**: chat con IA que lee los datos reales y propone movimientos para confirmar; dictado con
  reconocimiento del navegador; importación CSV con mapeo de columnas, duplicados y detección de
  transferencias; resumen de los domingos; gráficas del dashboard (Recharts) una vez haya datos.
- **Fase 3**: estrategias Snowball y Avalanche con estimación de fechas; metas de ahorro; fondo de
  emergencia en meses cubiertos; indicador de salud financiera con metodología visible; espacios de
  negocio con consolidado sin mezclar; modo agresivo de reparto; Plaid.

## 8. Pendientes de Francisco

- Crear el proyecto de Supabase (decidir la organización), correr `supabase/schema.sql`, crear el usuario
  y cerrar el registro público. Pasos en el README.
- En qué cuenta de Vercel vive Eliza (NXTUP global, SOFTMEDIA o FORJA).
- Proveedor de IA para la Fase 2.
- Abrir un chat propio para Eliza en `C:\Users\frami\Proyectos\eliza`.

## 9. Estado (14-nov-2026)

Fase 1 probada contra Supabase real y con su commit hecho. Etapa 1 de Crédito construida (§10), sin
alertas todavía. Typecheck, lint, build de producción y 58 pruebas en verde.

Pendiente de probar en pantalla con datos reales: mover un pago, un gasto, un pago de factura, un pago
de tarjeta y la pantalla Crédito.

Limitaciones conocidas:
- Al avanzar una factura mensual del día 31 a un mes corto, la fecha se queda en el último día del mes
  siguiente y no vuelve al 31 (Postgres `+ interval '1 month'`).
- Al borrar el movimiento que pagó una factura, la ocurrencia vuelve a pendiente pero la siguiente
  ocurrencia que ya se había generado se conserva; hay que borrarla a mano si sobra.
- Las facturas no esenciales (suscripciones) se reparten en el nivel 2 junto con los mínimos de deuda.
- Si Supabase no responde, la app lo trata como sesión cerrada y manda a la pantalla de entrada; lo que
  estuviera a medio guardar se pierde.
- No hay forma de pasar dinero ya reservado de un sobre a otro; para redistribuir un cobro hay que
  borrarlo y registrarlo de nuevo.

## 10. Crédito (decidido 14-nov-2026)

Sección para cuidar y mejorar el puntaje de crédito con los datos que Eliza ya tiene. No es un módulo
de deudas aparte: lee las mismas cuentas, facturas y ocurrencias. Se construye en tres etapas.

**Etapa 1 · Pagos a tiempo y utilización (sin IA). Construida, salvo las alertas.**
- Utilización = lo que se debe hoy entre el límite, por tarjeta y en total. Solo entran las tarjetas de
  crédito con límite conocido; los préstamos no cuentan. Bandas: menos de 30 % bien, de 30 % a menos de
  50 % atención, 50 % o más mal. La app usa el saldo de hoy; el buró ve el saldo del día de corte, y la
  pantalla lo dice.
- Día de corte (`accounts.statement_day`) por tarjeta. Con él se muestra cuánto pagar antes del próximo
  corte para reportar 29 % o menos.
- Dinero extra: se propone pagar primero la tarjeta de mayor utilización, lo necesario para llegar a la
  meta, y seguir con la siguiente, hasta agotar el dinero libre. Es el orden que más baja la
  utilización, no el que más ahorra en intereses (eso es Avalanche, Fase 3).
- Línea de los 30 días: un atraso puede reportarse al buró cuando llega a 30 días después del
  vencimiento real. Antes de eso puede haber recargo, pero no reporte. Las facturas de tarjetas y
  préstamos muestran los días de atraso, y Mover pago avisa, sin bloquear, si la fecha elegida cruza
  esa línea.
- Historial de puntaje (`credit_scores`): el usuario anota fecha, puntaje y fuente.
- Alertas diarias por Telegram, enviadas desde Supabase (pg_cron y pg_net) para que lleguen sin
  desplegar la app. Pendiente: Francisco crea el bot.

La lógica vive en `src/lib/credit.ts`, pura y probada en `src/lib/credit.test.ts`.

**Etapa 2 · Reportes en PDF (con IA). Sin construir.** El usuario sube el PDF de un buró; la IA extrae
cuentas, saldos, límites, pagos tardíos, colecciones y consultas; Eliza los cruza con sus propias
cuentas y lista hallazgos con la página del reporte. Antes de construirla se reescribe §5:
- El PDF se lee y no se guarda.
- Nunca se almacenan SSN, fecha de nacimiento ni números de cuenta completos; solo los últimos cuatro
  dígitos.
- El reporte sí viaja al proveedor de IA para ser leído. Proveedor recomendado: Claude. Lo confirma
  Francisco, junto con la API key.

**Etapa 3 · Cartas de disputa y seguimiento. Sin construir.** Una carta por hallazgo, desde plantillas
fijas con su cita legal: disputa al buró (FCRA §611), disputa directa al acreedor (§623), validación de
deuda a un cobrador (FDCPA §809), dato de más de siete años (§605) y carta de buena voluntad. La IA
redacta los hechos del caso; las citas legales nunca las genera el modelo. Se registra fecha de envío,
plazo y respuesta.

Reglas de toda la sección:
- Solo se disputa lo inexacto, incompleto o no verificable. Eliza no genera disputas en masa de datos
  correctos; para una tardanza real existe la carta de buena voluntad.
- Es información, no asesoría legal.
- Ningún servicio de pago se crea sin autorización de Francisco.

# Prompt original (ChatGPT, 6-nov-2026)

Fuente de requerimientos para las Fases 2 y 3. Las decisiones que lo modifican están en `../SPEC.md`
(Supabase en vez de Firebase, modelo de cuentas y sobres, Fase 1 reducida).

---

Actúa como un Senior Full-Stack Developer, Software Architect, UI/UX Designer y especialista en aplicaciones financieras personales.
Quiero desarrollar una aplicación web privada de administración financiera personal, con un asistente de inteligencia artificial integrado.
La aplicación será exclusivamente para mi uso personal, no para comercializarla.
El objetivo principal es ayudarme a controlar mis ingresos, gastos, deudas, compromisos financieros y ahorros, permitiéndome tomar mejores decisiones sobre mi dinero.
Quiero una aplicación moderna, intuitiva, visualmente atractiva y optimizada principalmente para dispositivos móviles.

## 1. Stack tecnológico
Utiliza:
* Next.js con TypeScript.
* Tailwind CSS.
* Firebase Authentication.
* Firebase Firestore.
* Firebase Cloud Functions cuando sean necesarias.
* Recharts para las gráficas.
* OpenAI API para el asistente financiero.
* Vercel o Firebase Hosting para el despliegue.

Prioriza una arquitectura sencilla, económica, segura y fácil de mantener.
No introduzcas dependencias innecesarias.

## 2. Diseño de la aplicación
Quiero una interfaz premium, limpia y minimalista.
Características:
* Diseño Mobile First.
* Compatible con computadoras.
* Modo oscuro y claro.
* Navegación inferior en móviles.
* Dashboard con tarjetas financieras.
* Gráficas interactivas.
* Indicadores visuales fáciles de entender.
* Formularios rápidos.
* Animaciones discretas.

La aplicación debe sentirse como un producto financiero profesional, no como una hoja de cálculo.

## 3. Dashboard principal
El panel debe mostrar:
Resumen financiero:
* Dinero disponible.
* Ingresos de la semana.
* Ingresos del mes.
* Gastos de la semana.
* Gastos del mes.
* Total de deudas.
* Ahorros.
* Dinero reservado para pagos futuros.

Gráficas:
* Ingresos versus gastos.
* Gastos por categoría.
* Evolución de deudas.
* Evolución de ahorros.
* Flujo de efectivo mensual.

Incluir filtros por semana, mes, trimestre y año.
Distinguir claramente el saldo registrado del saldo bancario verificado. No presentar saldos estimados como saldos reales.

## 4. Registro de ingresos
Mis ingresos principales son semanales, pero el monto varía.
La aplicación debe permitir:
* Registrar ingresos manualmente.
* Registrar ingresos mediante el asistente.
* Clasificar ingresos por fuente.
* Consultar el historial.
* Calcular promedios semanales y mensuales.
* Identificar tendencias.

No asumir que recibo la misma cantidad todas las semanas.

## 5. Control de gastos
Permitir registrar gastos con:
* Fecha.
* Monto.
* Categoría.
* Descripción.
* Método de pago.
* Cuenta asociada.
* Tipo: fijo o variable.

Categorías iniciales:
* Vivienda.
* Alimentación.
* Transporte.
* Servicios.
* Seguros.
* Tarjetas de crédito.
* Préstamos.
* Salud.
* Educación.
* Entretenimiento.
* Otros.

Permitir crear categorías personalizadas.

## 6. Gestión de deudas
Crear un módulo especializado para controlar:
* Tarjetas de crédito.
* Préstamos personales.
* Préstamos de vehículos.
* Otras obligaciones.

Cada deuda debe incluir:
* Institución financiera.
* Saldo pendiente.
* Límite de crédito, cuando corresponda.
* Tasa de interés.
* Pago mínimo.
* Fecha de vencimiento.
* Historial de pagos.

Incluir dos estrategias de pago:
Debt Snowball: priorizar las deudas con saldos más pequeños.
Debt Avalanche: priorizar las deudas con intereses más altos.
Mostrar estimaciones del tiempo necesario para eliminar las deudas, basadas en los datos disponibles.
No inventar tasas de interés ni fechas de vencimiento.
Los pagos de tarjetas deben reducir la deuda sin contabilizarse nuevamente como gastos cuando las compras originales ya fueron registradas.

## 7. Presupuesto inteligente
Esta es una de las funciones más importantes.
Como mis ingresos semanales son variables, quiero que la aplicación me ayude a distribuir correctamente cada pago.
Cuando registre un ingreso, debe calcular:
1. Cuánto reservar para la renta.
2. Cuánto reservar para servicios.
3. Cuánto reservar para alimentación.
4. Cuánto reservar para transporte.
5. Cuánto destinar a pagos mínimos de deudas.
6. Cuánto destinar a ahorros.
7. Cuánto queda disponible para gastar.

El cálculo debe considerar las fechas de vencimiento, las reservas existentes y los próximos ingresos esperados.
La aplicación debe evitar contar dos veces el dinero reservado.
Si no hay suficiente dinero para cubrir las obligaciones, mostrar claramente el déficit y recomendar prioridades.
No asumir ingresos futuros como dinero disponible.

## 8. Calendario financiero
Crear un calendario con:
* Facturas.
* Pagos recurrentes.
* Vencimientos de tarjetas.
* Préstamos.
* Otros compromisos.

Mostrar pagos pendientes, próximos y vencidos.
Permitir configurar recordatorios.
Para la primera versión, implementar alertas dentro de la aplicación. Preparar la arquitectura para notificaciones por correo electrónico posteriormente.

## 9. Asistente financiero con IA
Incorporar un chat dentro de la aplicación.
El asistente responderá inicialmente solo por escrito.
Debe comprender instrucciones en español, como:
* "Hoy cobré 1,750 dólares".
* "Gasté 45 dólares en gasolina".
* "Pagué 200 dólares a Capital One".
* "¿Cuánto he gastado esta semana?".
* "¿Qué facturas tengo que pagar?".
* "¿Cuánto dinero puedo gastar sin afectar la renta?".
* "¿Qué deuda me conviene pagar primero?".
* "Hazme un resumen del mes".

El asistente debe consultar los registros reales de la aplicación antes de responder sobre mis finanzas.
Nunca debe inventar cantidades.
Para operaciones ambiguas, debe solicitar confirmación.
Antes de guardar movimientos detectados por IA, mostrar un resumen editable para que el usuario pueda confirmarlos.
La API de OpenAI debe ejecutarse exclusivamente desde el backend. Nunca exponer su clave en el navegador.
No enviar números completos de cuentas bancarias, credenciales ni información financiera innecesaria al modelo.

## 10. Registro mediante voz
Quiero poder dictar movimientos financieros utilizando el micrófono de mi teléfono.
Ejemplo: "Hice una compra de 85 dólares en Walmart".
El sistema debe convertir el audio a texto y presentar el movimiento para confirmación.
Utilizar reconocimiento de voz del navegador cuando esté disponible.
Si el navegador no lo soporta, permitir escribir normalmente.
No implementar todavía respuestas habladas del asistente.

## 11. Importación de movimientos bancarios
Para la primera versión NO integrar Plaid.
Implementar importación de archivos CSV descargados manualmente de bancos estadounidenses.
El sistema debe:
* Permitir subir archivos CSV.
* Mostrar una vista previa.
* Reconocer fechas, descripciones y cantidades.
* Permitir asignar columnas manualmente.
* Clasificar movimientos.
* Detectar posibles duplicados.
* Solicitar confirmación antes de importar.
* Identificar posibles transferencias entre cuentas propias.

Las transferencias internas no deben contarse como ingresos o gastos nuevos.
Preparar la arquitectura para integrar Plaid en el futuro sin tener que reconstruir el sistema.

## 12. Finanzas personales y negocios
La aplicación debe permitir administrar diferentes espacios financieros.
Inicialmente: Personal, Negocio 1, Negocio 2, Otros negocios.
Cada espacio debe mantener registros independientes.
En el futuro quiero incorporar mis diferentes emprendimientos.
El dashboard principal podrá mostrar un resumen consolidado, pero sin mezclar ingresos, gastos ni saldos.
Registrar las transferencias entre finanzas personales y negocios correctamente.

## 13. Resumen financiero semanal
Crear una función que genere un resumen cada domingo.
Incluir:
* Total ingresado.
* Total gastado.
* Principales categorías de gastos.
* Pagos realizados.
* Deudas pendientes.
* Próximas obligaciones.
* Dinero disponible.
* Recomendaciones para la próxima semana.

El resumen debe poder consultarse dentro de la aplicación.
No implementar servicios externos de notificación en la primera versión.

## 14. Seguridad
La aplicación contendrá información financiera privada.
Implementar:
* Firebase Authentication.
* Acceso restringido a un único usuario autorizado.
* Reglas de seguridad estrictas en Firestore.
* Validación de datos en frontend y backend.
* Protección de rutas.
* Manejo seguro de variables de entorno.
* Protección contra operaciones duplicadas.
* Registro de cambios financieros.
* Opciones para exportar y eliminar mis datos.

No utilizar únicamente restricciones visuales para proteger información.
Las reglas de Firestore deben impedir el acceso a otros usuarios.
El asistente no debe poder realizar pagos, transferencias bancarias ni movimientos reales de dinero.

## 15. Modelo de datos
Diseñar una estructura clara para: Users, FinancialSpaces, Accounts, Transactions, Categories, Debts, DebtPayments, Budgets, Bills, SavingsGoals, FinancialReserves, AssistantConversations, WeeklySummaries.
Utilizar identificadores únicos, fechas consistentes y cantidades monetarias almacenadas en centavos enteros para evitar errores de precisión.
Incluir operaciones atómicas cuando un movimiento afecte varias entidades.
No duplicar información financiera innecesariamente.

## 16. Funciones adicionales importantes
* Objetivos de ahorro: permitir establecer metas y consultar el progreso.
* Fondo de emergencia: mostrar cuántos meses de gastos esenciales están cubiertos.
* Indicador de salud financiera: metodología transparente basada en flujo de efectivo, deudas, reservas y ahorro.
* Búsqueda de movimientos: filtrar por fecha, categoría, monto y descripción.
* Exportación: descargar movimientos y reportes en CSV.

## 17. Desarrollo por fases
Fase 1 (MVP funcional): configuración, auth, base de datos, dashboard, registro manual de ingresos y gastos, categorías, control de deudas, presupuesto semanal, calendario de pagos básico.
Fase 2 (automatización): chat con IA, dictado, importación CSV, clasificación inteligente, resúmenes semanales.
Fase 3 (avanzado): planes de eliminación de deudas, metas de ahorro, salud financiera, espacios para negocios, reportes avanzados.

## 18. Instrucciones de implementación
Antes de escribir código: analizar requerimientos, proponer arquitectura, estructura de carpetas, modelo de datos, riesgos, orden de implementación. Después desarrollar la Fase 1.
Código real, funcional y mantenible. Datos de demostración claramente identificados y separados.
Incluir: `.env.example`, instrucciones de instalación, configuración, reglas de seguridad, validaciones, manejo de errores, pruebas básicas de operaciones financieras, README.
No instalar servicios de pago ni desplegar públicamente sin autorización.

Objetivo final: saber cuánto dinero tengo, cuánto debo, cuáles son mis próximos compromisos y qué decisiones debo tomar para mejorar mi situación financiera.

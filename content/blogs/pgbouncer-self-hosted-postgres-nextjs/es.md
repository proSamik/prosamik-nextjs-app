---
title: Cómo usar PgBouncer con Postgres self-hosted y Next.js
seoTitle: PgBouncer con Postgres self-hosted y Next.js
description: Pon PgBouncer delante de tu Postgres self-hosted en una app Next.js: pool por transacción, config mínima, migraciones por URL directa y sus límites.
category: Bases de datos
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer postgres self-hosted, pool de conexiones postgres nextjs, pgbouncer transaction pooling, pgbouncer docker]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar un clip limpio de un cambio de tamaño del pool y de los contadores de conexiones resultantes para tu runbook.
rankizzBlurb: Rankizz sigue cómo posiciona y cómo la citan las búsquedas con IA una guía como esta, para que veas si el contenido sobre bases de datos llega a sus lectores.
---

PgBouncer es un pooler de conexiones que se coloca entre tu app y Postgres. Muchas conexiones de la app comparten un conjunto pequeño de conexiones reales a Postgres, así que una app Next.js con varias instancias, o una ráfaga de peticiones, no deja al servidor sin conexiones. Esta guía cubre cuándo lo necesitas, una configuración mínima, cómo apuntar una app Next.js hacia él y qué deja de funcionar con el pool por transacción.

Mi propia configuración es un sitio Next.js en Coolify con Postgres como recurso aparte de Coolify, y hablo con Postgres directamente. Todo lo que cuento de PgBouncer sale de la documentación oficial de PgBouncer, Prisma, node-postgres y Coolify, no de un despliegue de PgBouncer en producción que yo tenga. Donde no pude verificar algo, lo digo.

![Diagrama: las instancias 1 y 2 de Next.js, cada una con pool max 5, y un worker o cron con su propio pool se conectan por MY_DB_URL a PgBouncer en el puerto 6432, con pool_mode = transaction, default_pool_size 20 y max_client_conn 200. PgBouncer abre pocas conexiones de servidor a Postgres en 5432. Las migraciones como Prisma Migrate se saltan el pooler con MY_DIRECT_DB_URL. SET, LISTEN, los advisory locks y PREPARE fallan en modo transaction.](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## Respuesta rápida

Ejecuta PgBouncer como su propio contenedor junto a Postgres, pon `pool_mode = transaction` y dale a tu app la URL de PgBouncer (puerto 6432) para las consultas en runtime. Guarda una segunda URL directa a Postgres para las migraciones, porque las herramientas de migración mantienen estado de sesión. Evita las funciones de sesión en el código de la app: `SET`, `LISTEN`, los advisory locks de sesión y `PREPARE` a nivel SQL.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

La variable de runtime `MY_DB_URL` apunta a PgBouncer. Una segunda variable, como `MY_DIRECT_DB_URL`, apunta a Postgres y se usa solo para las migraciones.

## Entorno

| Elemento | Valor |
| --- | --- |
| Next.js | 16.x, App Router, route handlers en Node.js |
| Postgres | Self-hosted, por ejemplo un recurso PostgreSQL de Coolify |
| PgBouncer | Cualquier versión actual; un contenedor junto a Postgres |
| Driver | `pg` (node-postgres), o Prisma con un driver adapter |
| Variables | `MY_DB_URL` (con pool), `MY_DIRECT_DB_URL` (directa), ambas secretos de runtime |

## ¿Necesitas PgBouncer?

Lo necesitas cuando el número de conexiones a Postgres que abre tu app se acerca al límite del servidor. Con una sola instancia de Next.js y un único pool de `pg`, normalmente no.

node-postgres documenta `max` como 10 por defecto en un `Pool`, e `idleTimeoutMillis` como 10 segundos. Una instancia, por tanto, mantiene como mucho diez conexiones. El problema aparece al multiplicar: varias instancias de la app, copias de preview o staging, un proceso worker, un cron y una ejecución de migraciones. Cada uno tiene su propio pool. Suma todo y compáralo con el `max_connections` de Postgres.

Mira los números actuales antes de añadir un componente:

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

Si el recuento se queda muy por debajo del límite, sáltate PgBouncer. Si ves muchas conexiones `idle` de varias apps, un pooler lo arregla. La documentación de self-hosting de Plunk describe la misma separación: un `DATABASE_URL` con pool, "typically through PgBouncer", para el runtime y un `DIRECT_DATABASE_URL` que "must bypass any connection pooler" para las migraciones de Prisma.

## Paso 1: elige el modo de pool

PgBouncer tiene tres modos de pool, y la elección decide qué puede hacer tu app. Según la referencia de configuración de PgBouncer:

| Modo | Cuándo se libera la conexión al servidor | Notas |
| --- | --- | --- |
| `session` | Cuando el cliente se desconecta | El de por defecto. El que menos sorprende y el que menos ahorra. |
| `transaction` | Cuando termina la transacción | El que mejor reparte. Las funciones de sesión se rompen. |
| `statement` | Tras cada consulta | No se permiten transacciones de varias sentencias. |

Para una app Next.js que lanza consultas cortas por petición, `transaction` es lo habitual. El `pool_mode` por defecto es `session`, así que tienes que ponerlo tú.

## Paso 2: escribe la configuración

Crea `pgbouncer.ini`. La sección `[databases]` asigna el nombre que piden los clientes a un destino real de Postgres. Las claves `host`, `port` y `dbname` están documentadas; `port` vale 5432 por defecto y `dbname` toma por defecto el nombre del lado del cliente.

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

Qué significan los ajustes clave, con sus valores por defecto documentados:

| Ajuste | Por defecto | Qué hace |
| --- | --- | --- |
| `listen_port` | 6432 | Puerto al que se conectan los clientes. |
| `default_pool_size` | 20 | Máximo de conexiones al servidor por cada par usuario y base de datos. |
| `max_client_conn` | 100 | Máximo de conexiones de cliente que acepta PgBouncer. Al subirlo puede hacer falta aumentar el límite de descriptores de archivo del sistema operativo. |
| `auth_type` | md5 | Usa `scram-sha-256` si tus roles de Postgres usan SCRAM. |
| `max_prepared_statements` | 200 | Controla las prepared statements a nivel de protocolo en modo transaction. `0` desactiva el soporte. |

`max_client_conn` puede ser mucho mayor que `default_pool_size`. De eso se trata: cientos de conexiones de cliente comparten veinte conexiones al servidor. Mantén `default_pool_size` por debajo del `max_connections` de Postgres y recuerda que el límite es por cada par usuario y base de datos.

El `auth_file` lista los usuarios, uno por línea, con el nombre y la contraseña o el hash entre comillas dobles:

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

Puedes usar una contraseña en claro o un hash MD5 según el `auth_type`, pero lo mejor es el secreto SCRAM de Postgres, porque así no queda ninguna contraseña en texto plano en el archivo. La documentación de PgBouncer también describe `auth_query`, que busca los usuarios en Postgres, y recomienda una función `SECURITY DEFINER` en lugar de acceder directamente a `pg_authid`. Elijas lo que elijas, monta el archivo como secreto y no lo metas en el repositorio.

## Paso 3: ejecútalo junto a Postgres

Ejecuta PgBouncer en la misma red de Docker que la base de datos, para que la app llegue a ambos por nombre de contenedor y nada quede público. En Coolify, la documentación de PostgreSQL dice que el puerto 5432 es interno por defecto y que un puerto público es opcional. La página de PostgreSQL de Coolify no menciona PgBouncer ni ningún pooler, así que no puedo decirte que Coolify lo traiga integrado. No afirmo que lo tenga.

El camino genérico que seguiría yo: añadir PgBouncer como contenedor aparte, o como recurso basado en compose, en la misma red de destino que Postgres, montar `pgbouncer.ini` y el archivo de autenticación, y exponer solo el puerto 6432 de forma interna. No he verificado los pasos exactos para una imagen concreta de PgBouncer en Coolify, así que sigue la documentación de esa imagen para saber de dónde lee su configuración.

No publiques el 6432 en internet a menos que un cliente externo de verdad lo necesite.

## Paso 4: apunta la app Next.js hacia él

Para las consultas en runtime usa el host y el puerto de PgBouncer. Con `pg`:

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

Dos decisiones aquí. `max: 5` mantiene pequeña cada instancia de la app, porque del reparto se encarga PgBouncer; el valor por defecto de node-postgres es 10. Y `connectionTimeoutMillis` está puesto porque su valor por defecto es `0`, que significa sin timeout, así que un pool saturado puede dejar una petición colgada.

Crea el pool una sola vez a nivel de módulo, no dentro de un handler de petición, y libera siempre los clientes que saques con `pool.connect()`. node-postgres avisa de que los clientes sin liberar dejan el pool seco.

Define `MY_DB_URL` como variable de runtime en Coolify. Lleva una contraseña, así que no la marques como disponible en build, a menos que tu build consulte de verdad la base de datos.

## Paso 5: deja las migraciones en la URL directa

Las herramientas de migración usan estado de sesión y suelen querer una única conexión estable. La documentación de Prisma dice que Prisma Migrate está "designed to use a single connection" y que no admite el pooling de PgBouncer, y que ejecutar migraciones a través de PgBouncer puede fallar con `prepared statement "s0" already exists`. Su configuración usa dos variables: un `DATABASE_URL` con pool para el cliente y un `DIRECT_URL` para los comandos de la CLI.

Haz lo mismo con nombres genéricos:

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

Ejecuta tu comando de migración (por ejemplo `npm run db:migrate`) con `MY_DIRECT_DB_URL` y la app con `MY_DB_URL`. En un build con Dockerfile donde las migraciones corren durante el build, este necesita la URL directa como build argument. Trátala como un secreto y mira la nota sobre variables de build en [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Prisma también documenta `pgbouncer=true` en la URL para versiones antiguas de PgBouncer, y dice que recomienda no ponerlo con PgBouncer 1.21.0 o posterior. Comprueba tu versión antes de añadirlo.

## Paso 6: verifica

Conéctate a la consola de administración a través de la base de datos reservada `pgbouncer`. Solo pueden hacerlo los usuarios de `admin_users` o `stats_users`; la documentación dice que los stats users se limitan a comandos `SHOW`.

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

Deberías ver una fila de tu base de datos con los recuentos de conexiones de cliente y de servidor. Bajo carga, los clientes suben mientras las conexiones al servidor se quedan cerca de `default_pool_size`. Luego, desde Postgres directamente, `SELECT count(*) FROM pg_stat_activity;` debería seguir siendo pequeño. La página de configuración de PgBouncer no documenta `SHOW POOLS` por su nombre, así que confirma el formato de las columnas en la documentación de la consola de tu versión.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| `SET` o `RESET` en el código de la app | No se admite con pool por transacción | Usa `SET LOCAL` dentro de una transacción, o evítalo. |
| Listeners de `LISTEN` / `NOTIFY` | No funcionan a través de un pool por transacción | Usa una conexión directa para el listener. |
| Advisory locks de sesión | No se admiten | Usa advisory locks a nivel de transacción. |
| SQL `PREPARE` / `EXECUTE` | Se reenvía directamente, sin seguimiento | Usa prepared statements a nivel de protocolo (lo que hacen la mayoría de drivers). |
| Tablas temporales con `PRESERVE ROWS` | No se admiten | Créalas y úsalas dentro de una sola transacción. |
| `search_path` fijado con `SET` | Puede filtrarse a otros clientes antes de PostgreSQL 18 | Fíjalo en el rol o usa nombres con esquema. |
| `server_reset_query` | No se ejecuta por defecto en modo transaction | No cuentes con él para limpiar el estado. |

La lista de funciones no admitidas sale de la página de funcionalidades de PgBouncer. Escribe tu código de modo que cada transacción sea autosuficiente.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `prepared statement "s0" already exists` | Las migraciones o un cliente pasaron por PgBouncer | Ejecuta las migraciones con la URL directa. |
| El cliente espera y luego da timeout | Pool agotado, o se alcanzó `max_client_conn` | Sube `max_client_conn`, baja el `max` de cada instancia, libera los clientes. |
| Fallo de autenticación con un usuario válido | `auth_type` no coincide con el secreto guardado, o el usuario no está en `auth_file` | Haz coincidir `auth_type` con el formato del secreto; vuelve a exportar la entrada. |
| `no more connections allowed (max_client_conn)` | El número de clientes superó `max_client_conn` | Súbelo, y aumenta el límite de descriptores de archivo si hace falta. |
| Ajustes que se pierden entre consultas | Estado de sesión en modo transaction | Pasa el `SET` a la transacción o al rol. |
| Parámetro de inicio rechazado | Un driver envía un parámetro que PgBouncer no acepta | Añádelo a `ignore_startup_parameters` si es seguro ignorarlo. |

## Seguridad

- Mantén PgBouncer en la red privada de Docker. Expón el 6432 solo cuando un cliente externo lo necesite, y entonces restríngelo con el firewall.
- Usa SCRAM y mantén el archivo de autenticación fuera de Git y de las capas de la imagen. Móntalo como secreto.
- Usa un rol de administración aparte para la consola y no lo metas en las variables de la app.
- Dale al rol de la app solo los privilegios que necesita.
- Siempre que puedas, deja la URL directa de las migraciones fuera del contenedor de runtime, para que la app en ejecución no pueda cambiar el esquema.

## Si usas un agente de IA para esto

Un agente puede redactar la config y el código del pool, con estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca cadenas de conexión ni el archivo de autenticación en el chat, y no dejes que el agente los imprima. Usa `<YOUR_DB_URL>` en todo lo que compartas.
- Haz que te muestre los comandos destructivos, como borrar bases de datos, eliminar volúmenes, editar DNS o forzar deploys, y que espere tu aprobación.
- Dale los permisos mínimos: un rol de base de datos acotado y, primero, una base de datos de staging.

## Preguntas frecuentes

### ¿Necesito PgBouncer para Next.js?
Solo cuando tus instancias, juntas, abren más conexiones de las que permite Postgres. Una instancia con un pool de `pg` por defecto mantiene hasta diez conexiones, así que un sitio pequeño rara vez lo necesita.

### ¿Qué modo de pool debo usar?
Usa `transaction` para consultas cortas de tipo petición. Es el que mejor reparte las conexiones al servidor, pero `SET`, `LISTEN`, los advisory locks de sesión y `PREPARE` a nivel SQL no funcionan en él. El de por defecto es `session`.

### ¿Puedo ejecutar migraciones de Prisma a través de PgBouncer?
No. Prisma documenta que Migrate usa una sola conexión y no admite PgBouncer. Usa una URL directa para los comandos de la CLI y la URL con pool para el cliente.

### ¿Coolify incluye PgBouncer?
Su documentación de PostgreSQL no menciona ningún pooler, así que no puedo confirmar que lo traiga integrado. Ejecuta PgBouncer como un contenedor aparte en la misma red.

### ¿Qué valor debe tener `default_pool_size`?
Por defecto es 20 por cada par usuario y base de datos. Mantenlo por debajo del `max_connections` de Postgres, dejando margen para las conexiones de administración y de migración, y ajústalo según lo que te muestre `SHOW POOLS`.

## Próximos pasos

- Protege los datos que estás poniendo en el pool: [Backups de Postgres en Coolify](/blogs/postgres-backups-coolify).
- Prepara antes la plataforma: [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).
- Haz que los deploys sean seguros: [Healthcheck de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack).

Si quieres seguir cómo posiciona una guía como esta o cómo la citan las búsquedas con IA, [Rankizz](rankizz:inline-guide-tracking) es un espacio de trabajo para eso.

---
title: Cómo hacer backup de Postgres en Coolify y probar la restauración
seoTitle: Backup de Postgres en Coolify y prueba de restauración
description: Programa backups de Postgres en Coolify, define la retención y restaura un dump en una base desechable con pg_restore para comprobar que funciona.
category: Bases de datos
publishedAt: 2026-11-18T21:52:05+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 38
readTime: 10 min
primaryKeyword: backup postgres coolify
keywords: [backup postgres coolify, backup base de datos coolify, pg_dump restore, probar pg_restore, backup programado coolify]
related: [coolify-backups-s3-r2, pgbouncer-self-hosted-postgres-nextjs, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que un simulacro de restauración puede convertirse en un clip corto que tu equipo siga paso a paso.
rankizzBlurb: Rankizz mide cómo posicionan y cómo las citan los buscadores con IA tus páginas publicadas, con una API para reportar sobre el runbook de backups que publiques.
---

Una base de datos Postgres en Coolify no tiene backup hasta que programas uno, envías una copia fuera del servidor y la restauras al menos una vez. Coolify trae backups programados para PostgreSQL. Esta guía te muestra cómo activarlos, qué retención poner y cómo comprobar con `pg_restore` que el dump se restaura.

Mi setup es un sitio Next.js en Coolify con Postgres como recurso aparte. Lo que cuento de Coolify sale de su documentación oficial de backups, y los comandos de restauración, de la documentación de PostgreSQL. No publico cifras de tamaños ni tiempos de mis propios backups, porque no tengo datos verificados que compartir.

![Diagrama: con + Add schedule se añade una programación (cron, daily, hourly o weekly) al recurso Postgres en Coolify, que escribe un dump programado en /data/coolify/backups en el mismo servidor, donde defines la retención. Una subida deja una copia fuera del servidor en S3, SFTP, FTPS o WebDAV. pg_restore -O la carga en restore_test, una base de datos desechable, y compruebas los datos con \dt, count(*) y una app de staging.](https://cdn.prosamik.com/blogs/postgres-backups-coolify/coolify-postgres-backup-restore-diagram-20261214.webp)

## Respuesta rápida

Abre el recurso de Postgres en Coolify, entra en **Backups**, pulsa **+ Add**, escribe una expresión cron o una frecuencia con nombre como `daily` y pulsa **Add schedule**. Define la retención, añade un destino fuera del servidor y restaura una copia en una base desechable para revisar las tablas de tu app. Un backup que nunca has restaurado es solo un archivo.

```bash
# restore drill, in a disposable database
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Plataforma | Coolify (self-hosted), Postgres como recurso de base de datos |
| Herramienta de backup | Backups programados de Coolify |
| Herramientas de restauración | `pg_restore` y `psql` de PostgreSQL |
| Copia fuera del servidor | Almacenamiento compatible con S3 (mira la guía complementaria) |
| Nombres usados | `my-backup.dump`, `restore_test`, `my-app` (marcadores de posición) |

## Qué respalda Coolify

La función de backups de Coolify soporta PostgreSQL, MySQL, MariaDB, MongoDB, ClickHouse y SQLite. No soporta Redis, Dragonfly ni KeyDB. Los backups se ejecutan en el servidor de la base de datos y solo mientras la base está en marcha.

En un recurso Postgres puedes respaldar todas las bases o elegir algunas. Los archivos se guardan en el servidor, en `/data/coolify/backups`. Esa ruta está en la misma máquina que la base de datos, y es lo primero que hay que arreglar: una copia en el mismo disco no sobrevive a la pérdida del servidor.

## Paso 1: crea la programación

En Coolify, abre tu proyecto y luego el recurso PostgreSQL. Después:

1. Entra en **Backups**.
2. Pulsa **+ Add**.
3. Indica una frecuencia. Puedes escribir una expresión cron o usar una opción con nombre: `hourly`, `daily`, `weekly`, `monthly` o `yearly`.
4. Pulsa **Add schedule**.

Funciona un cron estándar de cinco campos. `0 3 * * *` es a diario a las 03:00 en la zona horaria del servidor; revisa esa zona antes de fiarte de una hora. El timeout por defecto del job en la documentación es de 3600 segundos.

Elige la frecuencia según cuántos datos puedes permitirte perder. Con una copia diaria puedes perder hasta un día. Si es demasiado, programa más a menudo, o añade recuperación a un punto en el tiempo con archivado de WAL, algo que los backups programados de Coolify no ofrecen (son dumps lógicos).

## Paso 2: define la retención

Coolify permite limitar los backups locales por cantidad, por antigüedad y por tamaño de almacenamiento, y `0` significa sin límite. Pon al menos un límite de cantidad o de antigüedad; si no, la carpeta de backups crece hasta llenar el disco. Y un disco lleno rompe justo la base de datos que querías proteger.

Un buen punto de partida son unos pocos días de copias locales y un historial más largo en almacenamiento de objetos. Los números dependen del tamaño de tu base y de tu disco, así que calcúlalos con tus propios datos.

## Paso 3: añade un destino fuera del servidor

Coolify puede subir a almacenamiento S3, SFTP, FTPS o WebDAV. Según la documentación, los archivos locales se borran solo cuando todos los destinos elegidos han tenido éxito, así que una subida fallida no elimina tu única copia. La guía complementaria explica la configuración completa de S3 y Cloudflare R2: [Backups de Coolify a S3 o Cloudflare R2](/blogs/coolify-backups-s3-r2).

## Paso 4: ejecuta uno ahora y revisa el archivo

Cuando añadas la programación, lanza un backup en vez de esperar al reloj. Luego revisa el resultado en el servidor:

```bash
ls -lh /data/coolify/backups
```

Deberías ver un archivo dump con un tamaño razonable y una fecha reciente. Un archivo de cero bytes o diminuto significa que el job falló o que la base está vacía. Coolify avisa al equipo en el primer fallo y después como máximo una vez al día, y nunca desactiva las programaciones por su cuenta, así que una programación rota seguirá fallando hasta que la arregles. Activa un canal de notificaciones en Coolify para enterarte de verdad.

## Paso 5: restaura en una base desechable

La documentación de Coolify dice que un backup exitoso solo demuestra que se creó un archivo, y recomienda restaurar una copia en una base desechable y confirmar que tu app puede leerla. En la documentación que leí no aparece una restauración con un clic en la interfaz, así que restauro a mano con las herramientas estándar de PostgreSQL.

Primero, averigua el formato del dump. `pg_restore` lee archivos creados por `pg_dump` en formato custom, directory o tar. Un dump SQL plano no lo procesa `pg_restore`; para eso usa `psql -f`. Lista la tabla de contenidos del archivo para saber cuál tienes:

```bash
pg_restore -l my-backup.dump | head
```

Si imprime una tabla de contenidos, restáuralo en una base nueva y vacía. Hazlo en un Postgres de pruebas, no en tu recurso de producción.

```bash
createdb -T template0 restore_test
pg_restore -O -d restore_test my-backup.dump
```

`-d` restaura directamente en la base indicada, y `-O` (`--no-owner`) omite las sentencias de propietario, de modo que cualquier rol puede ejecutar la restauración y será el dueño de los objetos. Extras útiles de la documentación de `pg_restore`: `-e` se detiene en el primer error, `-j n` restaura con `n` sesiones en paralelo para los formatos custom y directory, y `-1` envuelve todo en una sola transacción (no se combina con `-j`).

Si el comando da error en algunos objetos, lee los mensajes en vez de ignorarlos. Lo habitual es que falten extensiones o roles.

Después revisa los datos:

```bash
psql -d restore_test -c "\dt"
psql -d restore_test -c "SELECT count(*) FROM <your_table>;"
```

Compara el número de filas con producción. Por último, apunta una copia de staging de tu app a `restore_test` y carga unas cuantas páginas. Cuando termines, borra la base de pruebas:

```bash
dropdb restore_test
```

## Haz también un dump manual

Antes de un cambio arriesgado, como una migración grande, haz tu propio dump desde el contenedor de la base de datos. Cambia el nombre del contenedor por el tuyo; usa `docker ps` para encontrarlo.

```bash
docker exec <your-postgres-container> pg_dump -U <db-user> -Fc <db-name> > pre-migration.dump
```

`-Fc` escribe el formato custom que entiende `pg_restore`, con compresión y restauración selectiva. Guarda el archivo en un sitio distinto al servidor de la base de datos y no lo subas a Git, porque contiene tus datos.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| La base de datos está detenida | Los backups programados solo corren mientras está en marcha | Mantenla en marcha y monitoriza el recurso. |
| El disco se llena de backups | La retención era `0` (sin límite) | Pon límites de cantidad o de antigüedad. |
| Borras la base de datos en Coolify | Los archivos de backup se conservan por defecto | Elige la opción de borrar backups solo cuando de verdad quieras. |
| El archivo de backup existe pero está mal | Solo se confirma que se creó | Haz pruebas de restauración de forma periódica. |
| Base de datos de un servicio (stack compose) | Las credenciales vienen del entorno del contenedor, como `POSTGRES_PASSWORD` | Comprueba que esas variables existen. |
| Redis en el mismo proyecto | Los backups de Coolify no lo cubren | Respáldalo de otra forma o trátalo como caché. |
| Dump de un Postgres más nuevo que el destino | La restauración puede fallar por funciones nuevas | Restaura con la misma versión mayor o una más nueva. |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| No aparece ningún archivo de backup | La base no está en marcha o la programación no se guardó | Arranca la base, revisa **Backups** y lanza uno ahora. |
| El job falla en una base de datos de servicio | Falta una variable necesaria; la documentación avisa de que la falta de la variable con el nombre de la base en MySQL o MariaDB puede detener el job | Añade la variable que la documentación indica para tu motor. |
| `pg_restore: error: input file appears to be a text format dump` | El archivo es un dump SQL plano | Restaura con `psql -d restore_test -f file.sql`. |
| `pg_restore: error: ... already exists` | Estás restaurando en una base que no está vacía | Restaura en una base nueva o usa `--clean --if-exists`. |
| Errores de restauración con `role ... does not exist` | El dump hace referencia a roles que no existen en el destino | Usa `-O` o crea antes los roles. |
| Falló la subida al almacenamiento | Credenciales, bucket o endpoint incorrectos | Mira la guía de S3 y valida el almacenamiento. |
| El enlace de descarga dejó de funcionar | Los enlaces de descarga de S3 caducan a los 15 minutos | Genera uno nuevo. |

## Seguridad

- Los backups contienen toda tu base de datos, incluidos datos personales. Trátalos como secretos.
- Usa un bucket privado y un token limitado solo a ese bucket.
- Descargar desde Coolify exige el rol Admin u Owner; mantén ese grupo pequeño.
- No pongas dumps en Git, en un bucket público ni en un chat.
- Restaura solo en una base de pruebas que no sea accesible desde internet.
- Rota las claves de almacenamiento si se filtran.

## Si usas un agente de IA para esto

Un agente puede redactar el plan de programación y el simulacro de restauración, siguiendo estas reglas.

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- No pegues nunca cadenas de conexión ni claves de almacenamiento en el chat, y no dejes que el agente las imprima. Usa `<YOUR_DB_URL>` en todo lo que compartas.
- Haz que te muestre los comandos destructivos, como `dropdb`, `pg_restore --clean` o borrar volúmenes o buckets, y que espere tu aprobación.
- Dale los permisos mínimos: un token limitado y una base de staging para el simulacro de restauración.

## Preguntas frecuentes

### ¿Coolify hace backup de Postgres automáticamente?
Solo después de añadir una programación. Abre la base de datos, entra en **Backups**, pulsa **+ Add**, elige una frecuencia y pulsa **Add schedule**.

### ¿Dónde guarda Coolify los backups de la base de datos?
En el servidor, en `/data/coolify/backups`, y opcionalmente en almacenamiento S3, SFTP, FTPS o WebDAV. Guarda siempre una copia fuera del servidor.

### ¿Cómo restauro un backup de Postgres de Coolify?
Consigue el archivo dump, crea una base de datos vacía y ejecuta `pg_restore -O -d <db> <file>` para dumps en formato custom o `psql -f` para SQL plano. Pruébalo antes en una base de pruebas.

### ¿Cada cuánto debería hacer backup?
Según cuántos datos puedas permitirte perder. Diario es lo habitual en apps pequeñas. Para perder menos, programa más a menudo o usa archivado de WAL, que los dumps programados de Coolify no hacen.

### ¿Basta con que el job de backup salga bien?
No. Solo demuestra que se creó un archivo. Restáuralo y revisa tus datos.

## Siguientes pasos

- Envía copias fuera del servidor: [Backups de Coolify a S3 o Cloudflare R2](/blogs/coolify-backups-s3-r2).
- Agrupa las conexiones a la misma base de datos: [PgBouncer con Postgres self-hosted y Next.js](/blogs/pgbouncer-self-hosted-postgres-nextjs).
- La configuración de la plataforma: [Mover una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si documentas tu simulacro de restauración como runbook, [Subclip](subclip:inline-restore-drill) puede grabar la sesión de terminal y su editor con IA recorta la toma.

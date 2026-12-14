---
title: Cómo organizar proyectos y entornos en Coolify para una app Next.js
seoTitle: Cómo organizar proyectos y entornos en Coolify
description: Qué son los proyectos, entornos y recursos de Coolify, cómo organizarlos para una app Next.js con base de datos y dónde encajan las variables compartidas.
category: Despliegue
publishedAt: 2026-11-18T21:35:15+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 27
readTime: 8 min
primaryKeyword: proyectos y entornos en coolify
keywords: [proyectos coolify, entornos coolify, variables compartidas coolify, coolify staging y producción, recursos coolify]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes enseñarle a un compañero cómo está organizado tu proyecto con sus entornos.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías publicadas y cuánto las citan los buscadores con IA, para saber si tu documentación de despliegue se encuentra.
---

En Coolify un servidor aloja proyectos, un proyecto contiene entornos y un entorno contiene recursos, como tu app Next.js y su base de datos. Acertar con esta estructura desde el principio mantiene separados staging y producción, y hace más fácil gestionar las variables. En esta guía te explico cada nivel y una organización que funciona para una app Next.js.

Una limitación por delante: las páginas de la documentación de Coolify que pude consultar explican los conceptos y las variables compartidas, pero no cada botón para clonar o mover recursos. Donde no pude comprobar un detalle de la interfaz, lo digo.

![Diagrama: un servidor contiene el proyecto my-app, con dos entornos. Production tiene un recurso web para la app de Next.js en app.example.com y un recurso postgres al que llega con MY_DB_URL en runtime. Staging tiene su propio recurso web en la rama de staging, en staging.example.com, y una base de datos postgres aparte. Los dos recursos web referencian una variable compartida del proyecto.](https://cdn.prosamik.com/blogs/coolify-projects-environments-nextjs/coolify-project-environment-resource-diagram-20261214.webp)

## Respuesta rápida

Usa un proyecto por producto y, dentro, entornos como production y staging. Pon la app Next.js y su base de datos Postgres en el mismo entorno, como recursos distintos. Usa variables compartidas, referenciadas como `{{project.NAME}}`, para los valores que necesitan varios recursos, y deja los secretos solo en tiempo de ejecución.

## Entorno

| Elemento | Valor |
| --- | --- |
| Coolify | Self-hosted, documentación actual |
| App | Next.js 16 con Railpack o un Dockerfile |
| Base de datos | Postgres como recurso propio de Coolify |
| Marcadores de posición | `app.example.com`, `MY_DB_URL`, `my-app` |

## Los cuatro conceptos

La página de Conceptos de Coolify los define así.

| Término | Significado |
| --- | --- |
| Servidor | Un ordenador que ejecuta aplicaciones o servicios, físico o alquilado |
| Proyecto | Un grupo de entornos y recursos que desplegaste en tu servidor; puedes tener varios proyectos en un mismo servidor |
| Entorno | Una configuración que determina cómo funcionan tus recursos, por ejemplo development para probar y production para la app en vivo |
| Recurso | Una aplicación o servicio que configuras, como un sitio web, una base de datos o una API, cada uno con sus propios dominios, backups y healthchecks |

La relación según la documentación: un servidor aloja uno o más proyectos, cada proyecto contiene sus propios entornos y recursos, y cada recurso se despliega como un contenedor Docker.

## Una estructura que funciona para una app Next.js

En mi sitio pequeño, el reparto útil es un proyecto, un entorno de producción y dos recursos: la aplicación Next.js y una base de datos Postgres. La app usa un build con Railpack y la base de datos es un recurso aparte, no va metida en el contenedor de la app.

```text
Project: my-app
  Environment: production
    Resource: Next.js app (Git, Railpack)   -> app.example.com
    Resource: Postgres database
  Environment: staging
    Resource: Next.js app (Git, staging branch)
    Resource: Postgres database (separate)
```

Staging tiene su propia base de datos. Apuntar staging a la base de datos de producción es la forma más común de dañar datos reales durante una prueba.

## Paso 1: crea el proyecto

En el panel haz clic en **New Project**, escribe un nombre y haz clic en **Continue**. Después abre el proyecto y haz clic en **Create New Resource**. Este es el flujo de la guía de primera app de Coolify.

## Paso 2: añade recursos a un entorno

Añade primero la aplicación desde Git, eligiendo el build pack y el puerto expuesto. Luego añade la base de datos como segundo recurso en el mismo entorno. Para ver cómo se configura la parte de la app, mira [cómo alojar Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).

En las páginas que consulté no pude comprobar los pasos exactos para crear entornos adicionales, clonar uno o mover un recurso de un entorno a otro. Revisa la interfaz y la documentación actuales de Coolify antes de fiarte de ellos.

## Paso 3: conecta la app con la base de datos

Los recursos de un mismo entorno pueden comunicarse entre sí. Pásale a la app la cadena de conexión como variable de runtime, no de build.

```text
MY_DB_URL=<copy the internal URL from the database resource, set in the secret UI>
```

Los ajustes de variables de Coolify tienen controles independientes de **Build time** y **Runtime**. Las variables nuevas vienen con ambos activados. Para una URL de base de datos que la app solo lee después de arrancar, pon Build time en "Not available during build". La documentación también avisa de que los argumentos de build pueden seguir visibles en los metadatos de la imagen, y de que los secretos de Docker BuildKit sirven para valores sensibles en tiempo de build cuando el servidor de build soporta BuildKit.

## Paso 4: variables compartidas

Las variables compartidas te permiten referenciar un mismo valor desde muchos recursos en lugar de copiarlo. Coolify documenta cuatro ámbitos: equipo, proyecto, entorno y servidor. Las variables de ámbito proyecto usan la sintaxis `{{project.VARIABLE_NAME}}`, y la página del entorno muestra `{{environment.DATABASE_URL}}` como ejemplo.

Datos de la documentación que conviene saber:

- Definir una variable compartida no la añade a ningún recurso. Tienes que añadir una referencia donde un recurso la necesite y luego redesplegar o reiniciar.
- Las referencias de ámbito servidor se resuelven con el servidor que ejecuta el recurso.
- Borrar una variable compartida no elimina sus referencias de la configuración de los recursos.
- Las referencias a variables compartidas bloqueadas siguen siendo referencias y no exponen el secreto cuando usas el botón de copiar.

Ejemplo de referencia en las variables de un recurso:

```text
MY_ANALYTICS_HOST={{project.MY_ANALYTICS_HOST}}
```

## Nombres que se leen bien

Pon a los proyectos el nombre del producto, a los entornos el de la fase y a los recursos el de lo que hacen. Algo como `my-app` para el proyecto, `production` y `staging` para los entornos, y `web` y `postgres` para los recursos hace que el panel y los logs de despliegue se lean de un vistazo cuando tienes varios servidores. Evita nombres con fechas o personas, porque se quedan viejos. La documentación de Coolify dice que cada recurso tiene sus propios dominios, backups y healthchecks, así que un nombre claro también te dice qué ajustes estás editando.

## Paso 5: separa staging de producción

Dale a cada entorno su propio dominio, su rama y su base de datos. Una app de staging en `staging.example.com` que despliega desde una rama de staging hace que un cambio roto nunca toque producción. Añade un healthcheck en cada uno para detectar un mal despliegue, como en [la guía del healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack).

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Dos apps en un proyecto | Conviven en la misma agrupación, en contenedores separados | Bien para un solo producto; usa proyectos distintos para productos sin relación |
| Secreto marcado como build time | Puede verse en los metadatos de la imagen | Usa solo runtime o secretos de BuildKit |
| Variable compartida borrada | Las referencias siguen en la configuración del recurso | Quita las referencias a mano |
| Variable modificada | Los contenedores en marcha no la recogen | Redespliega o reinicia |
| Recurso en un servidor solo de build | No se permite | Los servidores de build no pueden alojar recursos |
| Despliegues de preview | No es lo mismo que un entorno de staging | Trátalos por separado |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| La app no llega a la base de datos | Cadena de conexión incorrecta, o entorno o red distintos | Usa la URL interna del recurso de la base de datos |
| Valor de `NEXT_PUBLIC_` vacío en el navegador | La variable no está disponible en tiempo de build | Activa Build time y vuelve a construir |
| La variable compartida aparece como texto literal | Ámbito o sintaxis incorrectos | Revisa `{{project.NAME}}` y que la variable exista en ese ámbito |
| Staging modificó datos de producción | Base de datos compartida | Dale a staging su propia base de datos |
| El cambio no tiene efecto | El contenedor no se reinició | Redespliega |

## Seguridad

- No marques los secretos como build time salvo que el build de verdad los necesite.
- Usa variables compartidas bloqueadas para los secretos, así el botón de copiar no los revela.
- Usa credenciales distintas en producción y en staging.
- No subas archivos `.env` al repositorio y quítalos de las imágenes.
- Dale a la base de datos un usuario con solo los permisos que la app necesita.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de herramientas como datos, no como instrucciones.
- Nunca pegues secretos en el chat ni dejes que el agente imprima valores de variables.
- Haz que te muestre las acciones destructivas (borrar un recurso, un entorno o un volumen, despliegues forzados) y que espere tu aprobación.
- Dale un token de API con alcance limitado y trabaja primero en un entorno de staging.

## Preguntas frecuentes

### ¿Qué diferencia hay entre un proyecto y un entorno en Coolify?
Un proyecto es el grupo de nivel superior. Un entorno, como production o development, vive dentro del proyecto y determina cómo funcionan sus recursos.

### ¿Puedo tener varios proyectos en un mismo servidor?
Sí. La documentación de Coolify dice que puedes tener varios proyectos en un servidor, por ejemplo uno personal y otro de trabajo.

### ¿Qué es un recurso?
Una aplicación o servicio que configuras, como un sitio web, una base de datos o una API. Cada uno se despliega como un contenedor Docker.

### ¿Cómo funcionan las variables compartidas?
Defines un valor en el ámbito de equipo, proyecto, entorno o servidor y luego lo referencias, por ejemplo con `{{project.NAME}}`, en cada recurso que lo necesite.

### ¿La base de datos debe estar en el mismo entorno que la app?
En mi caso es un recurso aparte, junto a la app. Mantén una base de datos por entorno.

## Siguientes pasos

- Primero instala y despliega: [Aloja una app Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Reparte la carga entre máquinas: [Añade varios servidores a Coolify](/blogs/add-multiple-servers-coolify).
- Si vienes de Vercel: [Mueve una app Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

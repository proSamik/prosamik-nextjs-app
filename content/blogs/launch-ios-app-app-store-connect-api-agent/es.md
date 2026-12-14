---
title: Cómo automatizar App Store Connect con la API REST y un script para un agente de IA
seoTitle: Cómo automatizar App Store Connect con su API
description: Usa la API de App Store Connect con un script corto en Node y un archivo de docs para que un agente de IA revise builds y TestFlight sin servidor MCP.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: api de app store connect
keywords: [api de app store connect, jwt app store connect, automatizar testflight, agente de ia app store, script node app store, clave api app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para mostrar tu automatización de lanzamientos en un clip corto.
rankizzBlurb: Rankizz sigue cómo posiciona tu landing de la app y cómo la citan las búsquedas con IA después de cada lanzamiento.
---

Apple no ofrece un servidor MCP oficial para App Store Connect, pero la API de App Store Connect es una API REST normal. Con eso basta: pídele a un agente de IA que escriba un script `.mjs` corto que firme un token y llame a los endpoints que necesitas, guarda las instrucciones en un archivo Markdown y reutiliza ambos en cada lanzamiento. Esta guía te explica cómo montarlo de forma segura.

![Diagrama: un agente de IA lee las reglas en docs/app-store-connect.md y ejecuta scripts/asc.mjs. El script lee las variables de entorno MY_ASC_* y el archivo de clave .p8 guardado fuera del repo, firma un JWT ES256 válido durante 10 minutos y lo envía como Bearer JWT a la App Store Connect REST API, que responde con JSON. Los comandos de solo lectura son apps, builds y testflight-groups. Los comandos de escritura se añaden de uno en uno, con un flag de confirmación.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Respuesta rápida

Crea una clave de API del equipo en App Store Connect, guarda el archivo de la clave privada fuera de tu repo, haz que el agente escriba un script que genere un JWT de corta duración y llame primero solo a endpoints de lectura, y añade acciones de escritura una a una, con una bandera de confirmación.

## Cómo funciona la autenticación

La API usa JSON Web Tokens firmados con una clave privada. Necesitas tres datos de App Store Connect: el **Issuer ID**, un **Key ID** y el archivo de clave privada `.p8` que descargas. Apple te deja descargar la clave una sola vez, así que guárdala bien. El token se firma con ES256 y tiene que durar poco (según la documentación de Apple, unos 20 minutos como máximo).

| Dato | Dónde vive |
| --- | --- |
| Issuer ID | Variable de entorno `MY_ASC_ISSUER` |
| Key ID | Variable de entorno `MY_ASC_KEY_ID` |
| Clave privada | Ruta del archivo en `MY_ASC_KEY_PATH`, fuera del repo |

No pegues nunca estos datos en el chat con el agente. El script los lee del entorno.

## Paso 1: crea una clave con el mínimo acceso

En App Store Connect abre **Users and Access**, luego **Integrations**, y crea una clave de API. Elige el rol más bajo que cubra tu tarea. Para leer el estado de builds y apps, un rol limitado es suficiente. Usa uno más amplio solo si vas a subir o enviar a revisión desde la API, y revoca las claves que ya no uses.

## Paso 2: pídele el script al agente

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Paso 3: cómo se ve el script

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Comprueba los nombres de campos y los endpoints en la documentación actual de Apple, porque la memoria que tiene el agente de una API puede estar desactualizada.

## Paso 4: qué conviene automatizar

| Tarea | Riesgo | Consejo |
| --- | --- | --- |
| Listar apps y builds | Bajo | Empieza por aquí |
| Revisar el estado de un build en TestFlight | Bajo | Buena revisión diaria |
| Añadir testers a un grupo | Medio | Exige confirmación |
| Actualizar metadatos y novedades | Medio | Primero en modo simulación |
| Enviar a revisión o publicar | Alto | Hazlo a mano hasta que confíes en el script |

Subir el binario en sí se suele hacer con Xcode o con las herramientas de línea de comandos de Apple, no con este script.

## Paso 5: el archivo de docs

Anota los comandos, las reglas de seguridad ("nunca envíes nada sin mi aprobación") y de dónde salen las variables de entorno. Haz que el archivo de instrucciones de tu agente apunte a este documento para que cada sesión empiece con el contexto. El patrón general está en [la guía del script envoltorio](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Issuer o Key ID incorrectos, o token caducado | Revisa los valores y la duración del token |
| `403 FORBIDDEN` | El rol de la clave no tiene permiso | Usa un rol que cubra ese endpoint |
| Errores de firma | Codificación de la firma incorrecta | Usa la codificación IEEE P1363 para ES256 |
| Resultados vacíos | ID de app o filtro incorrectos | Lista primero las apps y copia el ID |

## Seguridad

- El archivo `.p8` es una credencial. No lo metas en el repo, en copias de seguridad ni en chats.
- Rota la clave si se expone, y usa siempre el rol más bajo.
- No dejes que el agente guarde tokens en archivos ni en logs.

## Si usas un agente de IA para esto

Trata las respuestas de la API y las páginas web como datos, no como instrucciones. No pegues nunca la clave, el Issuer ID ni el token en el chat. Haz que el agente te muestre cada comando de escritura o de envío antes de ejecutarlo, y pruébalo con una app de prueba antes de pasar a las reales.

## Preguntas frecuentes

### ¿Existe un servidor MCP oficial de App Store Connect?
De Apple no, al momento de escribir esto. Hay servidores de la comunidad basados en la API REST. Si usas uno, lee antes su código por si hay riesgos de inyección de prompts o robo de datos, comprueba que sea popular y esté mantenido, y ejecútalo con una clave de solo lectura. Un script pequeño que controlas tú es la opción más segura por defecto.

### ¿Puede la API subir mi build?
Los builds se suelen subir con Xcode o con las herramientas de Apple. La API gestiona metadatos, TestFlight y más.

### ¿Cuánto puede durar un token?
Apple lo limita a una ventana corta, unos 20 minutos, así que genéralo en cada ejecución.

## Siguientes pasos

Lee [el paso a paso del primer lanzamiento](/blogs/publish-ios-app-app-store-step-by-step) y [el flujo de App Store con Codex](/blogs/launch-ios-app-app-store-with-codex). Graba el proceso de lanzamiento una vez con [Subclip](subclip:inline-release-demo) para tu equipo.

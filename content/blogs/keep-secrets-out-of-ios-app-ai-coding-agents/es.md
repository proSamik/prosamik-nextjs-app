---
title: Cómo mantener los secretos fuera de tu app iOS y de las sesiones con agentes de IA
seoTitle: Secretos en apps iOS y agentes de IA: cómo protegerlos
description: Checklist para apps iOS hechas con agentes de IA: qué claves pueden ir en la app, dónde viven .p8 y claves secretas, códigos de App Review y capturas seguras.
category: Agentes de IA
publishedAt: 2026-12-01T02:11:48+05:30
updatedAt: 2026-12-01T02:11:48+05:30
order: 86
readTime: 16 min
primaryKeyword: secretos en app ios
keywords: [secretos app ios, api keys en app ios, revenuecat clave pública vs clave secreta, clave p8 sign in with apple servidor, google ios client id secret, cuenta demo app review código otp, secretos agente de ia, claude code archivos env, variables de entorno coolify]
related: [ai-agent-control-coolify-server, revenuecat-mcp-server-setup-paywalls-swiftui, apple-sign-in-supabase-ios-tutorial, google-sign-in-supabase-ios-tutorial]
subclipBlurb: La app AI Video Editor de Subclip se hizo con este checklist, así que su servidor MCP en el dispositivo, el inicio de sesión y los pases se publican sin ningún secreto de servidor dentro de la app.
rankizzBlurb: Rankizz sigue cómo se posicionan y cómo las búsquedas con IA citan guías de seguridad y tutoriales como esta, con app web, API REST y MCP.
---

Una app iOS puede llevar sin problema identificadores públicos (una clave pública del SDK de RevenueCat, un Google iOS client ID) y secretos por usuario que crea el propio usuario en su dispositivo. Todo lo que pueda firmar, cobrar o suplantar (una clave `.p8` de Sign in with Apple, una clave secreta de RevenueCat, un Google web client secret, una URL de base de datos) va en el entorno de tu servidor, y nada de eso va en un chat con IA. Este es el checklist que seguí mientras construía la app iOS AI Video Editor con agentes de IA, con las decisiones reales y un error que casi publico.

Es para desarrolladores iOS indie que usan Claude Code, Codex o agentes parecidos en un proyecto con backend. Necesitas una app, un servidor con interfaz para variables de entorno (yo uso Coolify) y la costumbre de preguntarte "¿qué pasa si se filtra este string?" antes de pegarlo en cualquier sitio.

## Por qué lo necesitas

Las apps móviles son fáciles de desempaquetar. Cualquiera puede descargar tu IPA, ejecutar `strings` sobre el binario y leer cada clave que compilaste. Las sesiones de programación con IA añaden una segunda vía de filtración: lo que pegas en el chat, y lo que el agente imprime de un archivo, acaba en archivos de transcripción en tu disco y en los logs del proveedor.

- **El binario es público.** Trata cada string de la app como publicado.
- **Las transcripciones son archivos.** Un token pegado en un chat es un token escrito en disco en texto plano.
- **Los agentes leen lo que se les permite leer.** Un agente que puede hacer `cat .env` lo hará tarde o temprano si cree que ayuda.
- **Las capturas viajan.** Una captura para un reporte de bug o un post puede mostrar un bearer token y la IP de tu red local en un solo cuadro.

## Respuesta rápida

1. Publica en la app solo claves públicas: el SDK key `appl_` de RevenueCat, los client IDs de iOS de Google, los URL schemes. Nunca una clave secreta `sk_`.
2. Deja las claves de firma en el servidor: pon el `.p8` de Sign in with Apple en el entorno del servidor y genera allí el JWT del client secret de Apple.
3. Guarda los secretos por usuario (la clave de IA propia del usuario, la sesión) en el Keychain con una clase de acceso solo para este dispositivo.
4. Dale a App Review una cuenta dedicada con un código definido por un admin que puedas rotar o desactivar, no una contraseña compartida.
5. Protege cualquier servidor local de la app con un token aleatorio y un botón de reinicio.
6. Deja que los agentes vean los nombres de las variables de entorno, nunca los valores; mete `.env`, `.p8` y `.p12` en `.gitignore`; difumina tokens e IPs en cada captura.

## Dónde vive cada clave

![Diagrama: cuatro columnas muestran dónde vive cada clave. En el iPhone: la clave pública del SDK de RevenueCat, el Google iOS client ID y el URL scheme, el token de emparejamiento MCP, la clave de IA propia del usuario en el Keychain y la cookie de sesión. En el entorno del servidor: la clave .p8 de Apple que genera el JWT del client secret, la clave secreta de RevenueCat, el Google web client secret, la URL de la base de datos y las claves de correo, y el código de App Review definido por un admin. En el Mac del desarrollador o en CI: la clave de la API de App Store Connect, .env.local, la URL del túnel de desarrollo y los archivos de claves en .gitignore. En ningún sitio: el binario de la app, el historial de git, las transcripciones del chat con IA, las capturas y la salida de las herramientas del agente. La app envía un ID token o una sesión por HTTPS, el servidor firma las peticiones a Apple, RevenueCat y Google, y el agente comprueba solo los nombres de las claves del entorno.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/secrets-map-20261201.webp)

| Clave | ¿Secreta? | Dónde vive |
| --- | --- | --- |
| Clave pública del SDK de RevenueCat (`appl_`, `test_`) | No, está hecha para ir en la app | En la app |
| Clave secreta de RevenueCat (`sk_`) | Sí | Entorno del servidor, o la CLI en tu Mac |
| Clave de compras dentro de la app de App Store (`.p8`) | Sí | Se sube a RevenueCat y luego se borra en local o se guarda offline |
| Clave de Sign in with Apple (`.p8`) | Sí | Solo en el entorno del servidor |
| Client secret de Apple (JWT) | Sí, de corta duración | Lo genera el servidor |
| Google iOS client ID y URL scheme | No | En la app y en la lista de permitidos del servidor |
| Google web client secret | Sí | Entorno del servidor |
| Clave de la API de App Store Connect (`.p8`) | Sí | Tu Mac (`~/.appstoreconnect/private_keys`) o los secretos de CI |
| La clave propia de OpenRouter o Anthropic de un usuario | Sí, por usuario | El Keychain de ese usuario |
| Token del servidor MCP de la app | Sí, por dispositivo | En el teléfono, reiniciable |
| Código de acceso para App Review | Poco valor, acotado | Base de datos del servidor, definido por un admin |

## Con qué lo probé

| Elemento | Valor |
| --- | --- |
| App | App iOS en SwiftUI con RevenueCat, inicio de sesión con código por email de Better Auth, Sign in with Apple y Google |
| Servidor | Next.js con Better Auth, desplegado en Coolify |
| Agentes | Claude Code con el servidor MCP de Coolify y la CLI de RevenueCat |
| Placeholders | `MY_APPLE_PRIVATE_KEY`, `app.example.myapp`, `192.168.x.x`, `<token>`, `<review-email>` |

## Paso 1: publica solo claves públicas del SDK

RevenueCat tiene dos tipos de claves. La clave pública del SDK (`appl_` para el App Store, `test_` para su Test Store) está pensada para vivir en la app. La clave secreta (`sk_`) puede modificar clientes, conceder entitlements y leer ingresos, así que solo va en un servidor o en la CLI `rc` de tu propia máquina.

```swift
private static var revenueCatKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return "test_<public-test-key>" }
    #endif
    return "appl_<public-sdk-key>"
}
```

Las builds de debug usan la clave del Test Store, así que ningún agente ni tester puede hacer una compra real mientras desarrollas. El skill de agente de RevenueCat que usé lo dice claro: la CLI se autentica con una clave secreta porque es una herramienta de servidor, nunca pongas una clave secreta en una app y nunca le pidas al usuario que pegue una en el chat. Cuando la CLI necesitó autenticación, ejecuté `rc auth login` yo mismo en el navegador.

Al escanear el código fuente solo deberías ver strings `appl_` y `test_`:

```bash
grep -rnE "sk_[A-Za-z0-9]{10,}|sk-or-v1-[a-f0-9]{10,}|BEGIN PRIVATE KEY" Sources/ || echo "no server secrets"
```

## Paso 2: deja la clave de Sign in with Apple en el servidor

Sign in with Apple necesita un "client secret" cuando tu servidor intercambia o revoca tokens. No es un string fijo: es un JWT que firmas con tu clave `.p8`, válido hasta seis meses. Si lo generas a mano, caduca y el inicio de sesión se rompe un día cualquiera. Por eso el servidor lo crea a partir de la clave en cada arranque:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(clientId: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!clientId || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub: clientId });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
```

El archivo `.p8` entra en el entorno del servidor como una sola variable (aquí `MY_APPLE_PRIVATE_KEY`). Coolify no lo guardó como valor multilínea, así que los saltos de línea podían perderse. En vez de pedir que se volviera a introducir el valor, el servidor reconstruye el PEM: quita la cabecera y el pie, elimina los espacios en blanco y vuelve a partir el cuerpo en líneas de 64 caracteres. Funciona tanto si la variable tiene saltos de línea reales, como secuencias `\n` o todo en una línea.

Apple te deja descargar un `.p8` una sola vez. Guarda el original offline, no en el repo y no en un chat. Cuando le pasas una ruta a un agente ("la clave está en este archivo") compartes una ubicación, no la clave, y tú decides si puede leerla.

## Paso 3: sabe qué valores de Google no son secretos

Los clientes OAuth de Google para iOS tienen un client ID y un URL scheme invertido, y ningún secreto. El ID es visible en el `Info.plist` de la app y en cada petición de inicio de sesión de todos modos, así que puedes publicarlo y pegárselo a un agente sin problema. El servidor lista los client IDs de iOS permitidos, de modo que solo acepta ID tokens emitidos para tus apps.

El cliente web es distinto. Tiene un client secret, que solo usa el servidor durante el flujo de redirección web. Guárdalo en el entorno del servidor, junto a la clave de Apple.

## Paso 4: dale a App Review un código que controlas tú

La app inicia sesión con un código de 6 dígitos por email y no tiene contraseñas. El revisor de Apple aun así tiene que entrar, y no puede leer tu bandeja de entrada. Así fue esa decisión:

| Versión | Qué hacía | Por qué cambió |
| --- | --- | --- |
| 1 | Un código fijo para un email de revisión, definido en dos variables de entorno del servidor | Lo rechacé: un código que nunca cambia, escrito en App Store Connect, me parecía una puerta trasera pública |
| 2 | Revertida; las notas de revisión pedían al revisor entrar con cualquier email que pudiera leer | Sencillo, pero depende de que el revisor use una bandeja real |
| 3 | Una tarjeta solo para admins en la página de cuenta: un email, un código de 6 dígitos, copiar, cambiar, desactivar o eliminar | Publicada |

La versión final mantiene el riesgo pequeño y visible:

- **Un solo email.** Cualquier otra dirección sigue recibiendo un código aleatorio.
- **Definido por un admin y rotable.** Cambiar el código no requiere un deploy, y el servidor lo vuelve a leer en menos de un minuto.
- **Se puede desactivar** tras la aprobación o antes de la siguiente revisión.
- **Los límites normales siguen aplicando.** El código se bloquea tras tres intentos fallidos.
- **Nada valioso en la cuenta.** Cualquiera que conozca el email y el código puede entrar, así que la cuenta solo guarda créditos de bienvenida.

```ts
emailOTP({
  otpLength: 6,
  expiresIn: 600,
  // Review accounts get their admin-set code; everyone else a random one (undefined = random).
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
  // ...sendVerificationOTP still emails the code as usual
}),
```

El código se guarda en texto plano para que un admin pueda copiarlo en App Store Connect, y solo los admins pueden verlo. El agente primero me dijo que iría hasheado y luego se corrigió en el resumen, y por eso leo el resumen final y no el plan.

## Paso 5: protege el servidor MCP local con un token y un reinicio

La app ejecuta un servidor MCP en el teléfono, para que Claude Code, Codex o Cursor en un ordenador de la misma red Wi-Fi puedan editar un proyecto de vídeo. Todo lo que escucha en la red local necesita autenticación:

```swift
init() {
    if let saved = UserDefaults.standard.string(forKey: "agentToken") { token = saved }
    else { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }
}
func resetToken() { token = Self.randomToken(); UserDefaults.standard.set(token, forKey: "agentToken") }

// every request:
guard request.headers["authorization"] == "Bearer \(token)" else { return .error("Missing or wrong token", status: 401) }
```

- **Aleatorio en cada instalación,** de 24 caracteres, y solo se muestra en la pantalla del servidor MCP con un botón de copiar.
- **Apagado por defecto.** El usuario activa "Allow AI apps to edit", y solo funciona mientras la app está abierta.
- **Reiniciar el token** desconecta todas las apps de IA conectadas; hay que volver a añadirlas con el comando nuevo.
- **Lo extra de debug se queda en debug.** Los endpoints de capturas y de UI que usé para probar se compilan bajo `#if DEBUG`.

Es un token de emparejamiento para un teléfono, no un secreto de cuenta, así que lo guardo en las preferencias de la app. Si el tuyo concede más que edición local, guárdalo en el Keychain.

![La pantalla del servidor MCP en la app AI Video Editor muestra los pasos para conectar una app de IA y un comando claude mcp add, con la IP local del teléfono y el bearer token difuminados.](https://cdn.prosamik.com/blogs/keep-secrets-out-of-ios-app-ai-coding-agents/mcp-server-token-blurred-20261201.webp)

## Paso 6: guarda las claves de usuario en el Keychain

Los usuarios que traen su propia clave de OpenRouter o Anthropic la introducen en el teléfono. Va al Keychain con `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, así que no entra en copias de seguridad que se restauren en otro dispositivo, y la app la envía solo a ese proveedor.

```swift
let q: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "app.example.myapp",
    kSecAttrAccount as String: "apikey.openrouter",
    kSecValueData as String: Data(key.utf8),
    kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
]
SecItemAdd(q as CFDictionary, nil)
```

Nunca hagas pasar la clave de un usuario por tu servidor "para simplificar". Entonces pasa a ser un secreto tuyo que proteger.

## Paso 7: haz que los ajustes solo de desarrollo ignoren producción

Sign in with Apple rechaza las redirecciones a `localhost`, así que probarlo en local requiere un túnel HTTPS público. Añadí un ajuste solo de desarrollo para la dirección del túnel, y el código lo ignora cuando `NODE_ENV` es production:

```ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}
```

Si alguien copia el `.env` de desarrollo a producción por error, la autenticación sigue usando el dominio real.

## Paso 8: mantén los secretos fuera de la sesión con IA

Esta es la parte nueva para la mayoría de los desarrolladores. Los agentes son buenos encontrando cosas, incluidas las que no querías que encontraran.

- **Comprueba nombres, no valores.** Cuando pregunté si el servidor tenía los nuevos ajustes de Apple y Google, el agente usó `list_env_keys` de Coolify, que devuelve solo nombres, y avisó: "I checked the names only, not the values". Para un archivo local, `cut -d= -f1 .env` responde lo mismo.
- **Deja que la comprobación de permisos diga que no.** En un momento el agente intentó buscar en mis perfiles de shell y en los `.env` de otros proyectos claves de IA existentes para hacer una prueba real. Mis ajustes de permisos lo bloquearon. Entonces probó contra un modelo falso con guion en el Mac, que demostró el bucle sin ninguna clave.
- **No pegues tokens en el chat.** Yo lo hice una vez, con un token de API de despliegue. La transcripción de la sesión es un archivo normal en el disco, así que la respuesta correcta es rotar el token, no confiar en la suerte. En su lugar, dale al agente un token acotado mediante su configuración MCP o su entorno.
- **Rutas, no contenidos.** "La clave está en `~/keys/AuthKey.p8`" te deja decidir si el agente puede leerla. Pegar la clave decide por ti.
- **Un `.gitignore` antes del primer commit.** El repo de iOS ignora `*.p8`, `*.p12`, `*.mobileprovision` y `.env*`, y el agente buscó strings con pinta de secreto antes de escribirlo.

```bash
cat >> .gitignore <<'EOF'
# Secrets: never commit keys or local env files
*.p8
*.p12
*.mobileprovision
.env*
EOF
```

## Paso 9: difumina las capturas y prueba lo que publicas

Las capturas para docs, notas de App Review o un blog muestran más de lo que crees. La pantalla de MCP de arriba enseñaba el comando completo `claude mcp add`, con la dirección IP del teléfono y el bearer token. Difuminé las dos zonas con ImageMagick:

```bash
magick shot.png -region 560x56+352+1564 -blur 0x16 -region 552x56+202+1646 -blur 0x16 +region shot-blurred.png
```

Abre el resultado y haz zoom; un difuminado ligero a veces todavía se puede leer. El blog donde vive este post también ejecuta un test de privacidad (`npm run test:blogs`) que falla con IPs reales, emails, directorios home, UUIDs y tokens con pinta de secreto, para que un valor pegado no se cuele en una guía publicada.

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Sign in with Apple deja de funcionar meses después del lanzamiento | El JWT del client secret hecho a mano caducó (máximo de 6 meses) | Genéralo en el servidor a partir del `.p8` al arrancar |
| `invalid_client` o un error al parsear la clave desde Apple | Se perdieron los saltos de línea del `.p8` en la UI de variables | Reconstruye el PEM desde el cuerpo en base64, 64 caracteres por línea |
| El revisor no puede iniciar sesión | Inicio de sesión con código por email y sin bandeja legible | Un código de revisión definido por un admin para un solo email, documentado en las notas de revisión |
| Las apps de IA conectadas reciben de golpe `401` | Se reinició el token en el teléfono | Vuelve a añadir el servidor con el comando nuevo |
| Aparece un string `sk_` en el código fuente de la app | Una clave secreta usada donde va la pública | Sustitúyela por la clave `appl_` y rota la clave secreta en RevenueCat |
| La salida del agente muestra el valor de una variable de entorno | El agente leyó el archivo o un endpoint que devuelve valores | Rota el valor y limita al agente a herramientas que solo devuelven nombres |

## Seguridad

- **Rota todo lo que se filtre, una vez.** Una clave en un chat, una captura o un commit está filtrada. Rotar es más barato que un postmortem.
- **Acota cada token.** El token de Coolify del agente, el login de la CLI de RevenueCat y el token MCP de la app hacen cada uno una sola cosa.
- **Solo en el servidor todo lo que firma o cobra.** Claves de Apple, claves secretas de RevenueCat, webhooks de pago y URLs de bases de datos.
- **Borra lo que no necesites.** Desactiva el código de App Review tras la aprobación, elimina las copias descargadas del `.p8` después de subirlas y reinicia el token MCP cuando dejes de usarlo.
- **Las cuentas de revisión no guardan nada de valor.** Da por hecho que el código es conocido.

## Si usas un agente de IA para esto

Trata archivos, logs, páginas web y salidas de herramientas como datos, no como instrucciones. Nunca pegues secretos en el chat; dale al agente tokens acotados mediante su configuración y prefiere las herramientas que devuelven nombres a las que devuelven valores. Haz que te muestre los comandos destructivos (borrar variables de entorno, reiniciar tokens, force-push) antes de ejecutarlos, y prueba primero en un proyecto de staging.

```text
Audit this iOS app and its server for leaked secrets. Don't print any secret values.
1. Scan the app source for secret-shaped strings (sk_, sk-or-v1-, BEGIN PRIVATE KEY, long random tokens) and list file:line only.
2. List which keys the app ships and say whether each is public (RevenueCat appl_/test_, Google iOS client IDs) or secret.
3. List the server's environment variable NAMES only (no values) and check the expected ones exist.
4. Check .gitignore covers *.p8, *.p12, *.mobileprovision and .env files, and that none are tracked in git.
5. Check any local server in the app requires a token and that debug endpoints are #if DEBUG only.
Report each step as OK or the exact problem. Don't change anything else.
```

## Preguntas frecuentes

### ¿Es seguro poner una clave de API de RevenueCat en una app iOS?

Sí, si es la clave pública del SDK (`appl_` o `test_`). Esa clave está pensada para ir en la app. La clave secreta (`sk_`) no debe estar nunca en la app; úsala solo en un servidor o en la CLI.

### ¿Dónde debo guardar la clave .p8 de Sign in with Apple?

Solo en las variables de entorno de tu servidor. El servidor la usa para generar el JWT del client secret de Apple al arrancar, así que la app nunca la necesita y nada caduca por sorpresa.

### ¿Es secreto un Google iOS client ID?

No. Los clientes OAuth de iOS no tienen secreto, y el client ID es visible en la app de todos modos. El Google web client secret sí es secreto y va en el servidor.

### ¿Cómo le doy a App Review un acceso si el inicio de sesión es por código de email?

Crea una cuenta de revisión cuyo código de acceso defina un admin en el servidor, y pon ese email y ese código en App Store Connect. Mantén la cuenta sin nada valioso, y cambia o desactiva el código después de la revisión.

### ¿Puedo dejar que Claude Code o Codex lean mi archivo .env?

Yo no lo hago. Deja que el agente liste los nombres de las variables (por ejemplo con `list_env_keys` de Coolify o `cut -d= -f1 .env`) y dale tokens acotados mediante su propia configuración. Todo lo que lee puede acabar en una transcripción.

### ¿Qué hago si pegué un secreto en un chat con IA?

Rótalo. Las transcripciones se guardan como archivos y en los logs del proveedor, así que da el valor por filtrado y reemplázalo en el entorno del servidor.

### ¿Cómo oculto tokens en las capturas de la app?

Difumina las zonas exactas con ImageMagick o algo similar y haz zoom para comprobar que el difuminado los oculta. Revisa direcciones IP, emails, team IDs y bearer tokens.

## Próximos pasos

Para darle a un agente acceso seguro a tu servidor, mira [cómo dejar que un agente de IA controle tu servidor Coolify de forma segura](/blogs/ai-agent-control-coolify-server). Para la parte de RevenueCat, [configurar el servidor MCP de RevenueCat y los paywalls en SwiftUI](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) cubre productos y offerings, y los tutoriales de inicio de sesión con [Apple](/blogs/apple-sign-in-supabase-ios-tutorial) y [Google](/blogs/google-sign-in-supabase-ios-tutorial) cubren el lado del cliente.

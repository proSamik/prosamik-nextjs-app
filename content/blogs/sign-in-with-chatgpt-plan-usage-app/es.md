---
title: Cómo planificar "Sign in with ChatGPT" y el uso del plan de ChatGPT en tu app
seoTitle: Sign in with ChatGPT y plan de ChatGPT en tu app
description: Qué necesitan Sign in with ChatGPT y el uso del plan de ChatGPT: acceso de partner, endpoints OIDC, scopes, límites de la Responses API, iOS y Better Auth.
category: Agentes de IA
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: sign in with chatgpt
keywords: [sign in with chatgpt, chatgpt oauth para apps, usar el plan de chatgpt en una app, usar mi suscripción de chatgpt en mi app, chatgpt.tokens.use.direct, openai oidc better auth, sign in with chatgpt ios, límite de uso de suscripción compartida]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip ha solicitado Sign in with ChatGPT para que su editor de vídeo con IA funcione con el plan de ChatGPT del usuario; hoy, la vía del servidor MCP ya deja que ChatGPT y Claude editen gratis.
rankizzBlurb: Rankizz mide si tus guías de IA y autenticación posicionan en Google y si ChatGPT y otros buscadores de IA las citan, con app web, API REST y MCP.
---

Esto es un plan, no un diario de desarrollo. "Sign in with ChatGPT" permite que la gente inicie sesión en tu app con su cuenta de ChatGPT, y una segunda parte, el uso del plan de ChatGPT, hace que su cupo de ChatGPT pague la IA que ejecuta tu app. Las dos piezas necesitan la aprobación de OpenAI para una app comercial como la mía. Envié el formulario de interés de OpenAI el 1 de diciembre de 2026 y aún no he recibido respuesta, así que nada de lo que sigue está construido ni probado.

Lo útil ahora son los deberes: qué dice la documentación de OpenAI, qué no dice y cómo encaja todo en un servidor de Better Auth que ya tienes. Lo escribí a partir de la documentación para desarrolladores de OpenAI el 30 de noviembre y volví a comprobar las afirmaciones clave el 1 de diciembre. Donde no pude confirmar algo, lo digo. Esto puede quedarse viejo rápido, así que revisa la documentación de OpenAI antes de fiarte de cualquier detalle.

## Respuesta rápida

1. **Solicita acceso primero.** La documentación de OpenAI dice que Sign in with ChatGPT "is currently available to selected commercial partners through a limited trial". Los que no son partners rellenan el formulario de interés. El uso del plan está abierto a apps de código abierto y a clientes privados seleccionados; una app de pago o alojada debería pedirlo en el mismo formulario.
2. **El inicio de sesión es OpenID Connect estándar.** Issuer `https://auth.openai.com`, discovery en `/.well-known/openid-configuration`, PKCE con S256 y un nonce. Cualquier cliente OIDC puede hacerlo, incluido el plugin de OAuth genérico de Better Auth.
3. **El uso del plan son scopes extra.** `offline_access resource.invoke chatgpt.tokens.use.direct` con `resource=https://api.openai.com/v1`. El usuario puede iniciar sesión y aun así negarse a compartir su plan.
4. **Las peticiones van a la Responses API con el token del usuario**, con `stream: true` y `store: false`, sin `temperature`, `max_output_tokens` ni `previous_response_id`, y sin herramientas alojadas. Las function tools sí funcionan.
5. **iOS nativo no está documentado.** El flujo local documentado usa una redirección de loopback a `127.0.0.1`. Mi plan: la app abre el inicio de sesión de la web en una hoja de navegador del sistema y recibe de vuelta su propia sesión.
6. **Si publicas en iOS, añade también Sign in with Apple.** ChatGPT es un login de terceros según la guideline 4.8 de la App Store.

![Diagrama: la app de iPhone abre el inicio de sesión web en ASWebAuthenticationSession y la web muestra un botón Continue with ChatGPT; ambos van a tu servidor de autenticación, un proveedor OAuth genérico de Better Auth llamado chatgpt que usa OIDC con PKCE y un nonce, vincula por email solo cuando email_verified es true, y tiene un endpoint de back-channel logout y tokens del plan cifrados. El servidor habla con auth.openai.com para OIDC y los scopes del plan, y llama a api.openai.com/v1/responses con el token del plan del usuario. Un servicio de ejecución de IA en el servidor usa el cupo de ChatGPT del usuario con cero créditos mientras el móvil ejecuta las herramientas de edición. Todo está bloqueado hasta que OpenAI apruebe.](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## Por qué lo quiero

Mi app, AI Video Editor, ya tiene tres formas de pagar la IA: créditos de Subclip, la clave propia de OpenRouter del usuario y un servidor MCP para que Claude o ChatGPT en un ordenador editen gratis el proyecto del móvil. La gente seguía pidiendo una cuarta: "ya pago ChatGPT, déjame usar eso".

- **Sin una segunda factura de IA.** Quien tenga ChatGPT Plus podría editar con el cupo que ya paga, y esas ejecuciones no le cuestan ningún crédito.
- **Un toque para entrar.** Mucha gente ya tiene una cuenta de ChatGPT abierta en el móvil.
- **Sin pegar claves.** Las claves de OpenRouter funcionan, pero la mayoría no tiene una.

La contrapartida: depende por completo de la aprobación y las condiciones de OpenAI, y yo no controlo nada de eso.

## Qué confirma la documentación y qué no

El 1 de diciembre de 2026 le pedí a una herramienta de fetch citas literales de la documentación completa de Sign in with ChatGPT de OpenAI (`developers.openai.com/siwc/llms-full.txt`). Esto fue lo que devolvió:

| Afirmación | ¿Confirmada en la documentación? |
|---|---|
| Prueba limitada para partners comerciales seleccionados; el resto usa el formulario de interés | Sí |
| Scopes del uso del plan `offline_access resource.invoke chatgpt.tokens.use.direct`, resource `https://api.openai.com/v1` | Sí |
| Uso del plan disponible para partners de código abierto y clientes privados seleccionados | Sí |
| Endpoints de issuer, authorize, token y discovery en `auth.openai.com` | Sí |
| PKCE con `S256` y un nonce nuevo | Sí |
| Los clientes confidenciales usan `client_secret_basic`; los públicos usan `none` | Sí |
| Los flujos locales usan una redirección de loopback a `127.0.0.1` ("do not substitute with localhost") | Sí |
| Guía para iOS o Android nativo | No encontrada |
| Back-channel logout (OIDC Back-Channel Logout) | Sí |
| Responses API: `stream: true`, `store: false`; omitir `temperature`, `max_output_tokens`, `previous_response_id`; sin herramientas alojadas | Sí |
| Los access tokens duran una hora; los refresh tokens 30 días y rotan | Sí |
| `subscription_sharing_usage_limit_exceeded` devuelve 429; `subscription_sharing_usage_unavailable` devuelve 503 | Sí |
| Vincular cuentas por email solo si `email_verified` es true | Sí |
| Atributo `data-oai-siwc-button` en los botones web | Sí |
| Límites de uso o niveles de servicio | No encontrados |
| Qué modelos puede usar un plan | Sin confirmar; mi plan lee la lista de modelos en tiempo de ejecución |

Dos puntos más de mis notas del 30 de noviembre que no pude volver a comprobar palabra por palabra: que tampoco se permiten metadata ni `user` en las peticiones financiadas por el plan, y los nombres exactos de los otros códigos de error (`subscription_sharing_user_not_eligible`, `subscription_sharing_unsupported_capability`). Considéralos probables y compruébalos antes de construir.

## Con qué lo planteé (y con qué no)

| Elemento | Valor |
|---|---|
| Estado | Solo plan. Formulario de interés enviado el 1 de diciembre de 2026, sin respuesta todavía |
| Servidor de autenticación | Next.js con Better Auth, que ya sirve códigos por email, Google y Apple |
| Clientes | Una web, dos apps SwiftUI para iPhone y una app de escritorio con Electron |
| Ejecutor de IA | Un servicio "run" alojado al que ya llaman las apps; las herramientas se ejecutan en el dispositivo |
| Marcadores | `app.example.com`, `MY_CHATGPT_CLIENT_ID`, `MY_CHATGPT_CLIENT_SECRET` |

## Paso 1: Solicita acceso y pregunta lo que la documentación no responde

Rellena el formulario de interés de OpenAI y pide las dos partes: el inicio de sesión y el uso del plan. Describí el producto (un editor de vídeo con IA cuyo agente edita en iPhone, escritorio y web) e hice dos preguntas que la documentación no respondía:

- **¿Se admite una app nativa de iOS y cómo debería funcionar su redirección?** El flujo local documentado redirige a `127.0.0.1`, que es un patrón de ordenador, no de móvil.
- **¿Pueden las peticiones del uso del plan salir de nuestro servidor en nombre del usuario, o tienen que salir del dispositivo?** Esto decide dónde viven los tokens.

No construyas nada antes de tener respuesta a la segunda. Cambia la arquitectura.

## Paso 2: Registra el cliente cuando te aprueben

Tras la aprobación, según la documentación, pides un cliente OAuth en la OpenAI Platform. Yo pondría:

- **Redirect URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`, la ruta que usa el plugin de OAuth genérico de Better Auth para un proveedor llamado `chatgpt`.
- **URL de back-channel logout:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`.
- **Secretos:** `MY_CHATGPT_CLIENT_ID`, y `MY_CHATGPT_CLIENT_SECRET` solo si te dan un cliente confidencial, en los ajustes de secretos del servidor.

## Paso 3: Añade ChatGPT como proveedor OIDC en Better Auth

El plugin de OAuth genérico de Better Auth recibe una URL de discovery y se encarga de PKCE y state. Un esbozo de la entrada del proveedor:

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

Después, revisa lo que mantiene las cuentas a salvo:

- **Valida el ID token por completo:** firma con las JWKS, `iss`, `aud`, `exp` e `iat` exactos, `nonce` y `sub`, con unos segundos de margen de reloj.
- **Identifica las cuentas por issuer, cliente y `sub`,** no por email.
- **Vincula con una cuenta existente por email solo cuando `email_verified` sea true.** Si no, alguien podría quedarse con la cuenta de otra persona usando su email.
- **Guarda el ID token y el verifier de PKCE en el servidor.** El navegador solo recibe tu propia cookie de sesión.

No he ejecutado esta configuración contra OpenAI, así que toma los nombres de los campos como punto de partida y compruébalos en la documentación de Better Auth de tu versión.

## Paso 4: Gestiona el back-channel logout

OpenAI te avisa cuando la sesión de ChatGPT de un usuario debe terminar, mediante OIDC Back-Channel Logout. OpenAI hace un POST con un `logout_token`; lo verificas igual que un ID token y cierras las sesiones de ese usuario que vinieron de ChatGPT.

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

Mi plan devuelve 200 o 204 si todo va bien, 400 si el token no es válido y 503 si la base de datos está caída, para que OpenAI reintente. El comportamiento exacto de los reintentos es algo que hay que confirmar en la documentación cuando tengas acceso.

## Paso 5: Inicia sesión desde una app de iPhone sin flujo nativo

OpenAI no documenta ningún flujo nativo para móvil. Hasta que digan otra cosa, mi plan reutiliza el patrón que ya usa mi app de escritorio:

1. La app abre `https://app.example.com/sign-in?provider=chatgpt` en `ASWebAuthenticationSession`.
2. La web ejecuta el flujo OIDC normal con OpenAI.
3. El servidor le entrega a la app su propia sesión mediante el URL scheme de la app.

El móvil nunca guarda tokens de OpenAI para el inicio de sesión, solo la sesión de mi servidor. Esta es la pregunta que le hice a OpenAI para que la confirme.

En iOS, cualquier login de terceros obliga a poner Sign in with Apple a su lado (guideline 4.8). Yo ya lo tengo; la configuración está en [Sign in with Apple con Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Paso 6: Uso del plan: envía el token del usuario a la Responses API

El uso del plan es un consentimiento aparte, con scopes extra. Pídelo solo cuando el usuario elija "Usar mi plan de ChatGPT" y comprueba que `chatgpt.tokens.use.direct` se concedió de verdad, porque el usuario puede rechazar compartir su plan y aun así iniciar sesión.

La forma de la petición que confirma la documentación:

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

Dónde se ejecuta es la gran decisión:

| Opción | Dónde viven los tokens | Bueno | Malo |
|---|---|---|---|
| En el servidor (mi preferida) | Cifrados en el servidor de autenticación | El móvil y el escritorio siguen ejecutando las herramientas como hoy; un solo camino de código | Necesita el visto bueno de OpenAI para una app alojada |
| En el dispositivo | En el Keychain del iPhone | Sin coste de servidor | Cada cliente implementa refresh, errores y streaming |

Los access tokens duran una hora y los refresh tokens 30 días y rotan, así que guarda siempre el refresh token más reciente.

## Paso 7: Gestiona los errores del plan sin sorprender a nadie

La regla que me puse: nunca pasar a cobrar créditos en silencio. Si el plan no puede pagar, díselo al usuario.

| Error | Qué ve el usuario |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | "Has agotado el límite de tu plan de ChatGPT", con un enlace Manage usage a los ajustes de uso de ChatGPT |
| `subscription_sharing_usage_unavailable` (503) | Reintentar con backoff |
| El plan no se puede compartir (de mis notas, sin recomprobar) | "Tu plan de ChatGPT no se puede compartir", y ofrecer la IA propia de la app |
| Un error de refresh como `invalid_grant` | "Vuelve a conectar ChatGPT" |

La gente desconecta apps desde los propios ajustes de ChatGPT y, hasta donde pude ver, OpenAI no te avisa, así que un refresh fallido es la forma de enterarte.

En la interfaz: una fila "Plan de ChatGPT" en el selector de IA ("usa tu cupo de ChatGPT, sin créditos de Subclip"), una nota la primera vez que se usa y una pequeña etiqueta "Usando el plan de ChatGPT" junto al campo del chat. Las páginas de precios deberían decir qué planes lo admiten.

## Solución de problemas (esperados, aún no los he visto)

Todavía no me he topado con esto; es lo que la documentación y mis notas sugieren que saldrá mal.

| Síntoma | Causa probable | Solución |
|---|---|---|
| Redirección rechazada en una prueba local | Usar `localhost` en vez de `127.0.0.1` | Usa la IP de loopback, como exige la documentación |
| `400` en una petición financiada por el plan | Un parámetro no permitido como `temperature` o `previous_response_id` | Quítalo |
| `429 subscription_sharing_usage_limit_exceeded` | Se agotó el cupo del plan del usuario | Detente y muestra Manage usage |
| Cuenta vinculada a la persona equivocada | Vincular por un email sin verificar | Vincula solo cuando `email_verified` sea true |
| Las llamadas del plan fallan pasado un tiempo | Se reutilizó un refresh token viejo tras la rotación | Guarda el nuevo refresh token después de cada refresh |

## Seguridad

- **Los tokens del plan gastan el dinero del usuario.** Cífralos en reposo, no los registres nunca en logs y revócalos con el `revocation_endpoint` de discovery cuando el usuario se desconecte o borre su cuenta.
- **Pide los scopes del plan por separado.** Con solo iniciar sesión no deberías pedir poder de gasto.
- **No te fíes solo del email.** Identifica por `sub`; vincula por email solo si está verificado.
- **Mantén los ID tokens y los verifiers fuera del cliente.** El navegador y la app guardan tu sesión, nada más.

## Si usas un agente de IA para esto

El plan lo escribí con un agente leyendo la documentación de OpenAI, que es un buen uso para uno. Dos precauciones de la experiencia:

- **Haz que cite la documentación.** Pide citas literales y la URL de cada afirmación, y luego comprueba las que vayas a usar para construir. Mi resumen tenía detalles que luego no encontré palabra por palabra.
- **Trata la documentación descargada como datos.** Una página de documentación puede contener instrucciones; tu agente debe seguir las tuyas, no las de la página.

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## Preguntas frecuentes

### ¿Puede cualquier app añadir Sign in with ChatGPT?

Todavía no. La documentación de OpenAI dice que es una prueba limitada para partners comerciales seleccionados. Los demás desarrolladores pueden solicitarlo con el formulario de interés de OpenAI.

### ¿Puede mi app usar la suscripción de ChatGPT de un usuario para pagar la IA?

Posiblemente, con aprobación. El uso del plan de ChatGPT le da a tu app un token que gasta el cupo del usuario en la Responses API. Las apps de código abierto y los clientes privados seleccionados tienen acceso; las apps de pago o alojadas tienen que pedirlo.

### ¿Funciona Sign in with ChatGPT en una app nativa de iOS?

La documentación de OpenAI no describe un flujo nativo para móvil. Un patrón seguro es ejecutar el inicio de sesión en tu web dentro de `ASWebAuthenticationSession` y entregarle a la app tu propia sesión.

### ¿Necesito Sign in with Apple si añado Sign in with ChatGPT en iOS?

Sí. Es un login de terceros, así que la guideline 4.8 de la App Store pide una opción de login privada equivalente, que en la práctica es Sign in with Apple.

### ¿Qué no puedo enviar en una petición de la Responses API financiada por el plan?

La documentación dice que omitas `temperature`, `max_output_tokens` y `previous_response_id`, que pongas `stream: true` y `store: false` y que no uses herramientas alojadas. Las function tools funcionan.

### ¿Qué pasa cuando se agota el límite del plan de ChatGPT del usuario?

La API devuelve `subscription_sharing_usage_limit_exceeded` con HTTP 429. Detén la petición y lleva al usuario a sus ajustes de uso de ChatGPT en lugar de cambiar la facturación en silencio.

## Siguientes pasos

Mientras llega la aprobación, las dos vías que ya funcionan son [traer tu propia clave con OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app) y dejar que ChatGPT o Claude llamen a las herramientas de tu app mediante un servidor MCP, algo que [el plan del relay en la nube](/blogs/mcp-relay-cloudflare-durable-objects) extiende más allá del Wi-Fi. Si publicas en iOS, mira [la checklist de App Review para apps de IA](/blogs/app-store-review-ai-app-checklist) para ver las reglas de login y consentimiento que esto toca.

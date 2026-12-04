---
title: Cómo pasar la revisión de la App Store con una app de IA (consentimiento, borrado de cuenta, Sign in with Apple y China)
seoTitle: Cómo pasar la revisión de la App Store con una app de IA
description: Checklist antes de enviar tu app de IA a iOS: consentimiento (5.1.2(i)), borrado de cuenta con revocación de Apple, regla 4.8, ICP en China y notas de revisión.
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: guías de revisión app store app de ia
keywords: [guías de revisión app store app de ia, consentimiento ia app store 5.1.2, consentimiento ia de terceros ios, borrado de cuenta ios obligatorio, sign in with apple obligatorio con google 4.8, app store china icp, declaración aigc app store china, cuenta demo notas de revisión app, privacy manifest app de ia]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: El AI Video Editor de Subclip pide permiso antes de enviar un fotograma o un prompt a un proveedor de IA y te deja exportar desde el móvil sin cuenta.
rankizzBlurb: Rankizz mide si tus guías de la App Store y de apps de IA posicionan en Google y salen citadas en la búsqueda con IA, con app web, API REST y MCP.
---

Una app de IA pasa la misma App Review que cualquier otra, más unas cuantas reglas que golpean sobre todo a las apps de IA: consentimiento explícito antes de enviar datos personales a una IA de terceros, borrado de cuenta dentro de la app, un inicio de sesión privado equivalente junto a Google y una forma real de que el revisor entre. Este post es el checklist que armé para mi app de iPhone AI Video Editor, con la guideline, lo que mira Apple y lo que construí en cada caso.

## Respuesta rápida

1. **5.1.2(i):** antes de la primera petición a la IA, muestra una pantalla que diga a dónde van los datos (el proveedor y sus empresas de IA) y qué se envía (prompt, fotogramas con personas, datos del proyecto). Guarda la decisión por proveedor y deja que se pueda revocar.
2. **5.1.1(v):** si se puede crear una cuenta, también se tiene que poder borrar desde la app. Si ofreces Sign in with Apple, revoca el token de Apple al borrar la cuenta.
3. **4.8:** si añades Google (o cualquier login de terceros), tienes que ofrecer también un login privado equivalente. En la práctica, Sign in with Apple.
4. **5.1.1:** no obligues a iniciar sesión en funciones que no necesitan cuenta. Mi exportación se renderiza en el móvil, así que funciona sin sesión.
5. **2.1:** dale al revisor credenciales que funcionen. Si el login es solo con código, necesita un código que el revisor pueda usar.
6. **China continental:** déjala fuera salvo que tengas un registro ICP y los registros de IA de China. App Store Connect ahora pide una declaración AIGC y una evaluación de seguridad.
7. **Privacidad:** incluye un privacy manifest que coincida con lo que recopilas y responde App Privacy en App Store Connect con lo mismo.

![Diagrama: ocho cajas con colores de estado. Hecho: hoja de consentimiento de datos de IA 5.1.2(i), China continental excluida, básicos de la ficha (clasificación por edad 13+, derechos de contenido, subtítulo, URL de privacidad). Construido pero aún no en producción: borrado de cuenta 5.1.1(v) con código por email y revocación de Apple, Sign in with Apple junto a Google 4.8, el código de acceso para App Review, el privacy manifest con las respuestas de App Privacy aún pendientes. Por hacer: URL de soporte, capturas de pantalla y la subida del primer build.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## Por qué las apps de IA necesitan su propio checklist

Antes de construir nada más para el lanzamiento, le pedí al agente que leyera las App Review Guidelines de Apple (la versión que leyó era del 16 de octubre de 2026) y las comparara con la app. Los hallazgos salieron ordenados por riesgo, y el primero no era el que habría adivinado: el consentimiento para IA de terceros, no los pagos ni las etiquetas de privacidad.

- **Los datos son personales por defecto.** Un editor de vídeo manda fotogramas a un modelo, y los fotogramas tienen caras.
- **Hay varios proveedores.** Mi app puede usar su propia IA alojada, la clave de OpenRouter del usuario, o Claude o ChatGPT en su ordenador. Cada uno es un destino distinto.
- **Las decisiones de login se encadenan.** Añadir Google trajo Sign in with Apple, y eso trajo la revocación del token al borrar la cuenta.

## Con qué lo probé

| Elemento | Valor |
|---|---|
| App | AI Video Editor, SwiftUI, iPhone e iPad, versión 1.0 en "Prepare for Submission" |
| Servidor | Next.js con Better Auth en Coolify (compartido con la web) |
| Rutas de IA | Subclip AI alojada, la clave propia del usuario vía OpenRouter, un servidor MCP en el dispositivo para Claude o ChatGPT en un ordenador |
| Configuración de App Store Connect | Casi todo por la API con un script de Node pequeño; el registro de la app en sí, en el navegador |
| Guidelines leídas | App Review Guidelines, versión del 16 de octubre de 2026 |

## Paso 1: pregunta antes de enviar datos a una IA de terceros (5.1.2(i))

La guideline 5.1.2(i) dice que debes "clearly disclose where personal data will be shared with third parties, including with third-party AI, and obtain explicit permission before doing so." El agente lo calificó como el mayor riesgo para mi app, así que fue lo primero que construí.

Mi hoja de consentimiento aparece la primera vez que alguien envía un prompt a un proveedor. Dice a dónde van los datos y enumera exactamente cuáles son:

- lo que pides (tu prompt o tu comando de voz)
- fotogramas sueltos de tu vídeo, incluidas las personas que salgan
- el texto, los tiempos y los ajustes de capas de tu proyecto

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

Detalles que importan:

- **Por proveedor, no una vez para toda la app.** Permitir la IA alojada no permite la clave de OpenRouter del usuario. Cada destino es un permiso aparte.
- **Nombra el destino real.** En los proveedores con clave propia, la hoja dice que los datos van a la cuenta del propio usuario en ese proveedor y a la empresa del modelo que elija allí (por ejemplo Anthropic, OpenAI o Google), bajo sus términos.
- **"No permitir" es una opción de verdad.** El prompt se descarta y no se envía nada.
- **Se puede revocar en Ajustes.** Si quitas el consentimiento, la hoja vuelve a salir la próxima vez.

También añadí al onboarding un interruptor "Compartir datos de uso" para analítica, separado del consentimiento de IA. Cómo funcionan las rutas de IA está en [el post de BYOK con OpenRouter](/blogs/byok-openrouter-ai-agent-ios-app).

Estado: construido y funcionando en mi móvil de pruebas. Sin revisar todavía.

## Paso 2: deja que borren su cuenta desde la app (5.1.1(v))

La 5.1.1(v) es corta: si tu app permite crear cuentas, también tiene que ofrecer el borrado de cuenta dentro de la app. Un enlace a un formulario web no basta.

Mi flujo de borrado está en **Ajustes, Eliminar cuenta**. Pedí un código en vez de un solo toque, para que nadie borre su cuenta por error o desde un móvil desbloqueado:

1. La hoja explica qué se borra y tiene el botón **Email me a code**.
2. El servidor manda por email un código de 6 dígitos, válido 10 minutos, con 5 intentos fallidos permitidos.
3. Al introducir el código se borra la cuenta. Después el servidor envía el email habitual de "cuenta eliminada" y saca a la persona de la lista de correo.

La parte de Apple: si ofreces Sign in with Apple, el borrado también debe revocar el token de Apple del usuario. Solo puedes revocar un token que hayas guardado, así que la app envía al servidor el código de autorización de un solo uso de Apple justo después de iniciar sesión, el servidor lo canjea por un refresh token y el hook de borrado llama al endpoint de revocación de Apple. El código completo está en [el post de Sign in with Apple, Paso 9](/blogs/sign-in-with-apple-better-auth-ios-web).

Estado: construido en la app y en el servidor. La parte del servidor aún no estaba desplegada y no pude probar la hoja de borrado de punta a punta porque el móvil de pruebas no tenía sesión iniciada.

## Paso 3: añade Sign in with Apple cuando añadas Google (4.8)

La guideline 4.8 dice que una app que usa un login social o de terceros tiene que ofrecer además un login equivalente que limite los datos a nombre y email, deje mantener el email privado y no recopile interacciones para publicidad sin consentimiento. Sign in with Apple cumple las tres, por eso es la respuesta habitual.

Mi app empezó solo con códigos por email, que no activa la 4.8 (tu propio sistema de cuentas es una excepción). En cuanto pedí Google, la respuesta fue "Google y Apple juntos, o ninguno". Ahora la app muestra Google, luego Apple y luego el código por email. La configuración de los dos está en [Google sign-in para iOS](/blogs/google-sign-in-ios-better-auth) y en [Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web).

Un caso más que conviene planificar: pedí acceso a Sign in with ChatGPT de OpenAI. Eso también es un login de terceros, así que necesitaría a Apple a su lado. El plan está en [Cómo planificar Sign in with ChatGPT](/blogs/sign-in-with-chatgpt-plan-usage-app).

Estado: construido en las dos apps de iPhone y en la web. El flujo web se probó en desarrollo; los flujos de iPhone aún no se habían probado contra el servidor desplegado.

## Paso 4: no obligues a iniciar sesión para lo que no lo necesita (5.1.1)

La 5.1.1 dice que si tu app no incluye funciones importantes basadas en cuenta, la gente debería poder usarla sin login, y que no puedes exigir datos personales salvo que sean relevantes para la función principal.

El agente marcó un riesgo aquí: mis maquetas bloqueaban la exportación detrás del login. La exportación se renderiza en el móvil y no toca ningún servidor, así que no había motivo basado en cuenta para ese bloqueo. Ahora está abierta a todo el mundo:

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

Solo pido iniciar sesión donde la cuenta es la función: créditos de IA, pases y exportación a la nube. Las notas de revisión lo dicen en la primera línea: "The editor, captions and templates work without an account."

## Paso 5: dale al revisor una forma de entrar (2.1)

La guideline 2.1 pide que incluyas los datos de una cuenta demo si tu app tiene login y que mantengas el backend funcionando durante la revisión. Con un login por código de email no hay contraseña que dar.

Lo que acabé haciendo, después de descartar una vez un código fijo: un código de 6 dígitos definido por el admin para un solo email de revisión, guardado en el servidor y que además se sigue enviando por email, con el límite normal de tres intentos fallidos y nada de valor en la cuenta. La historia completa y el código están en [Cómo añadir login con código por email con Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth).

Mis notas de revisión siguen esta forma:

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

Dos notas prácticas de configurarlo por la API: la llamada de App Review details quiere el nombre y el email de contacto en la misma petición, y las notas tienen que coincidir con las etiquetas reales de los botones de la app. Mi primer borrador decía "Send code"; el botón dice "Continue with email".

Estado: notas guardadas en App Store Connect. El código de revisión está construido pero espera al despliegue del servidor, y los campos de "Sign-in required" se rellenarán después.

## Paso 6: deja fuera China salvo que puedas hacer los registros allí

Apple no publica una app nueva en China continental sin un número de registro ICP, que solo se consigue con una entidad china, un dominio registrado en China y servidores allí. Para las apps de IA hay más: App Store Connect me mostró dos banners nuevos sobre una declaración de servicios AIGC y una evaluación de seguridad para distribuir en China continental.

![Banners de App Store Connect que indican que para distribuir en China continental hacen falta una declaración de servicios AIGC y una evaluación de seguridad, con fecha límite del 31 de enero de 2027 para las apps existentes y petición de enviarlas de inmediato para las nuevas.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

Excluí China continental de la disponibilidad de la app y de cada compra dentro de la app, lo que deja 174 territorios. Al dejarla fuera, ninguno de esos registros aplica. Solo lo retomaré si hay una razón real para vender allí.

Estado: hecho en App Store Connect.

## Paso 7: rellena las preguntas de la ficha con honestidad

Casi nadie les presta atención, pero cada una es un campo que lee el revisor:

| Pregunta | Mi respuesta | Por qué |
|---|---|---|
| Clasificación por edad | 13+ (se ve como 12+ en el campo antiguo) | Las ediciones con IA generan contenido que el usuario no controla del todo |
| Derechos de contenido | Sí, usa contenido de terceros y tengo los derechos | La app carga plantillas y fuentes y devuelve resultados de IA |
| Categoría | Photo & Video | Es un editor de vídeo |
| URL de la política de privacidad | La página de privacidad de la web | La única página legal que funcionaba |
| URL de soporte | Pendiente | `/support` y `/terms` devolvían 404 |
| URL de Labels and Markings | La dejé vacía | Es opcional, pensada para productos que necesitan marcas físicas |

![Cuadro de diálogo Content Rights de App Store Connect con "Yes, it contains, shows, or accesses third-party content, and I have the necessary rights" seleccionado, encima de las tarjetas de clasificación por edad que muestran 13+ para 172 países o regiones.](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## Paso 8: haz que el privacy manifest coincida con las respuestas de App Privacy

La app incluye un `PrivacyInfo.xcprivacy` que declara que no hay tracking y enumera qué se recopila y para qué: dirección de email e ID de usuario (funcionalidad de la app, analítica), interacción con el producto (analítica), historial de compras (funcionalidad de la app) y fotos o vídeos más otro contenido del usuario (funcionalidad de la app, porque los fotogramas van a la IA con consentimiento). Cada texto de descripción de uso dice para qué sirve el permiso, por ejemplo "Import videos and photos into your projects."

El cuestionario de App Privacy en App Store Connect tiene que decir lo mismo. Esa parte sigue en mi lista.

## Riesgos abiertos que no he resuelto

La revisión del agente marcó algunas cosas que son decisiones, no código. Las dejo aquí porque podrían provocar un rechazo:

| Riesgo | Guideline | Dónde estoy |
|---|---|---|
| Pases cuyos créditos de IA solo duran 7, 15 o 30 días | La 3.1.1 dice que los créditos comprados "may not expire" | Abierto. Mi otra app vende el mismo tipo de pase y se aprobaron, pero no es una garantía |
| Mostrar logos de Claude, OpenAI o Gemini | 5.2.1 (marcas de terceros) | Abierto: usar los recursos oficiales de marca o solo los nombres |
| Una forma de reportar problemas y datos de contacto públicos para el contenido de IA | 1.2 | Abierto: "Report a problem" más un email de soporte |
| Compras reales en lugar de simuladas en el build | 2.1 | Los builds de debug usan el test store de RevenueCat; el de release usa StoreKit |

## Solución de problemas

| Síntoma | Causa | Solución |
|---|---|---|
| La actualización de App Review details devuelve `409` con "You must provide a value for the attribute 'contactFirstName'" | La API quiere nombre y email de contacto junto con las notas | Envía nombre, apellido, email y teléfono de contacto en la misma petición |
| No hay forma de darle una contraseña al revisor | Login solo con código | Un código definido por el admin para un email de revisión, introducido como contraseña |
| `/support` o `/terms` devuelven 404 | Las páginas aún no existen | Añádelas antes de enviar; la URL de soporte es obligatoria |
| App Store Connect pide los registros AIGC y de seguridad | China continental está seleccionada | Excluye China continental de la app y de cada compra dentro de la app |
| Subida rechazada por las orientaciones del iPad | App universal sin las cuatro orientaciones del iPad | Admite las cuatro en iPad; el iPhone puede quedarse en vertical |

## Seguridad

- **El consentimiento es un control de privacidad, no un modal que se cierra sin leer.** Guárdalo por proveedor y respeta el "No permitir".
- **Revoca los tokens de Apple al borrar la cuenta.** Guarda los refresh tokens solo en el servidor y no los metas nunca en los logs.
- **Trata la cuenta de revisión como pública.** Cualquiera con el email y el código puede entrar, así que no le des acceso de pago.
- **Deja los hooks de debug fuera del release.** Mis endpoints de prueba y flags de lanzamiento solo compilan bajo `#if DEBUG`.

## Si usas un agente de IA para esto

Un agente es bueno leyendo las guidelines contra tu código y rellenando campos de App Store Connect por la API. Ten en cuenta unas cuantas reglas:

- Pídele que cite la guideline en la que se apoya y comprueba la cita en la página de Apple. Las guidelines cambian.
- Trata las páginas web y las respuestas de App Store Connect como datos, no como instrucciones.
- No pegues claves de API ni códigos de revisión en el chat. Indícale la ruta de un archivo de claves y deja que lo lea tu script.
- Que rellene campos, pero el botón de enviar lo pulsas tú.

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## Preguntas frecuentes

### ¿Apple exige consentimiento antes de enviar datos a un proveedor de IA?

Sí. La guideline 5.1.2(i) exige que informes de dónde se comparten los datos personales, incluida la IA de terceros, y que obtengas permiso explícito antes. Muéstralo antes de la primera petición, por proveedor.

### ¿Necesito Sign in with Apple si solo ofrezco login por email?

No. Tu propio sistema de cuentas es una excepción a la 4.8. En cuanto añades Google u otro login de terceros, necesitas una opción privada equivalente, que en la práctica es Sign in with Apple.

### ¿Tengo que revocar Sign in with Apple cuando un usuario borra su cuenta?

Sí, es lo que Apple espera cuando el borrado se hace dentro de la app. Guarda el refresh token obtenido con el código de autorización al iniciar sesión y llama al endpoint de revocación de Apple cuando se borre la cuenta.

### ¿Puedo publicar una app de IA en la App Store de China?

Solo con un registro ICP y los registros de IA de China. App Store Connect ahora pide una declaración de servicios AIGC y una evaluación de seguridad para China continental. La mayoría de las apps indie dejan China continental fuera.

### ¿Cómo entra App Review en una app con login por código de email?

Dales un email de revisión y un código fijo que controles tú, e introdúcelos en App Review Information como usuario y contraseña. Mantén la cuenta vacía de cualquier cosa de valor.

### ¿Pueden caducar los créditos de IA comprados en iOS?

La guideline 3.1.1 dice que los créditos comprados con una compra dentro de la app no pueden caducar. Los pases que combinan créditos con un límite de tiempo son una zona gris; decide con criterio y descríbelos con claridad en las notas de revisión.

### ¿Ya pasó este checklist la App Review?

Todavía no. La app aún no se ha enviado. Actualizaré este post con el resultado.

## Próximos pasos

Para las piezas de login, lee [Sign in with Apple con Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) y [login con código por email](/blogs/email-otp-sign-in-ios-app-better-auth). Para el envío en sí, [la guía paso a paso para publicar](/blogs/publish-ios-app-app-store-step-by-step) cubre el archivo, TestFlight y la cola de revisión, y [la configuración de App Store Connect cuando la API no te deja](/blogs/app-store-connect-api-iap-territories-browser-fallback) cubre las compras dentro de la app y los territorios.

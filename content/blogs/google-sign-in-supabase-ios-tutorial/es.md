---
title: "Google Sign-in con Supabase: tutorial para iOS"
seoTitle: "Google Sign-In con Supabase en SwiftUI: tutorial iOS"
description: Añade el inicio de sesión con Google a tu app SwiftUI con el SDK GoogleSignIn y signInWithIdToken de Supabase, con los client ID y el URL scheme.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: google sign in supabase ios
keywords: [google sign in supabase, iniciar sesión con google swiftui, supabase auth ios, client id oauth google cloud ios, signInWithIdToken google, tutorial login ios]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para mostrar el flujo de login con Google en un clip corto.
rankizzBlurb: Rankizz te muestra cómo posiciona la web de tu app y cuánto la citan las búsquedas con IA cuando ya tienes login y empiezas a promocionarla.
---

El inicio de sesión con Google es el otro login que casi todas las apps ofrecen junto a Sign in with Apple. En una app iOS nativa usas el SDK de Google para mostrar el selector de cuentas, obtienes un ID token y se lo pasas a Supabase, que lo verifica y abre la sesión. Casi toda la configuración está en Google Cloud, así que ahí es donde se cometen la mayoría de los errores. Los nombres de la consola cambian con el tiempo, así que tómalo como el orden de trabajo y revisa la documentación actual de Google y Supabase para los nombres exactos.

::youtube[8QGghYtaX04] Google Sign-in con Supabase: tutorial para iOS

![Diagrama: la app de iOS usa el SDK GoogleSignIn para abrir el selector de cuentas de Google, recibe un ID token y se lo pasa a Supabase Auth con signInWithIdToken, que lo verifica y devuelve una sesión. Abajo, un proyecto de Google Cloud con la pantalla de consentimiento OAuth crea un iOS client ID, configurado en Xcode con el URL scheme invertido, y un web client ID con su secret para el proveedor de Google en Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Respuesta rápida

1. En Google Cloud, configura la pantalla de consentimiento de OAuth y crea un client ID de tipo **iOS** y otro de tipo **Web**.
2. Añade el paquete GoogleSignIn en Xcode y configura el client ID y el URL scheme con el client ID invertido.
3. En Supabase, activa el proveedor de Google con el client ID y el secret **web**.
4. En la app, inicia sesión con el SDK y pasa el ID token a `signInWithIdToken`.
5. Prueba en un dispositivo y gestiona el cierre de sesión.

## Paso 1: Google Cloud

Crea un proyecto, configura la **pantalla de consentimiento de OAuth** (nombre de la app, correo de soporte, tu dominio) y crea dos clientes OAuth:

| Cliente | Para qué sirve |
| --- | --- |
| iOS | El SDK de tu app, vinculado a tu bundle ID |
| Web | La audiencia contra la que Supabase verifica los tokens |

Rellena la pantalla de consentimiento con datos reales y completos. Si solo pides los permisos básicos de inicio de sesión, la verificación es sencilla, pero las apps sin verificar muestran una pantalla de advertencia y tienen un límite de usuarios.

## Paso 2: añade el SDK y los ajustes en Xcode

Añade el paquete Swift GoogleSignIn-iOS. En la pestaña **Info** de tu target añade un URL type cuyo scheme sea el client ID de iOS invertido, y añade el client ID de iOS y el client ID web (el de servidor) a los ajustes de Info tal como indica la documentación del SDK.

## Paso 3: el proveedor en Supabase

En **Authentication, Providers** activa **Google** e introduce el client ID y el secret web. Supabase necesita el cliente web porque la audiencia del ID token se define a partir de él.

## Paso 4: inicia sesión e intercambia el token

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

El manejo del nonce cambia entre versiones del SDK. Si Supabase te avisa de un problema con el nonce, sigue la guía actual de Supabase para el login nativo con Google en vez de desactivar las comprobaciones a ciegas.

## Paso 5: cierra sesión

Llama a `GIDSignIn.sharedInstance.signOut()` y a `client.auth.signOut()` para que en el siguiente inicio de sesión vuelva a aparecer el selector de cuentas.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La app se cierra al iniciar sesión | Falta el URL scheme | Añade el client ID de iOS invertido como URL type |
| Supabase rechaza el token | Client ID web incorrecto en Supabase | Usa el client ID y el secret web |
| El selector de cuentas no aparece | El controlador que presenta es nil | Preséntalo desde la window scene activa |
| Los usuarios ven una pantalla de advertencia | La pantalla de consentimiento no está verificada | Completa la pantalla de consentimiento y la verificación |

## Seguridad

Guarda el client secret de Google solo en Supabase, nunca en la app. La app solo lleva los client ID públicos. No registres los tokens en los logs.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Deja que el agente escriba el código Swift, pero nunca pegues client secrets ni claves en el chat.

## Preguntas frecuentes

### ¿Necesito un client ID de iOS y otro Web?
Sí, para este flujo: el cliente de iOS alimenta el SDK y el cliente web es la audiencia que Supabase verifica.

### ¿Puedo usar Google y Apple sign-in a la vez?
Sí, y las reglas de Apple suelen exigir Sign in with Apple cuando ofreces Google. Mira [el tutorial de Apple](/blogs/apple-sign-in-supabase-ios-tutorial).

### ¿Funciona en el simulador?
Con Google suele funcionar, pero prueba en un dispositivo real antes de publicar.

## Siguientes pasos

Combínalo con [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) y sigue [la guía para publicar en la App Store](/blogs/publish-ios-app-app-store-step-by-step). Usa [Rankizz](rankizz:inline-signin-site) para ver cómo posiciona la web de tu app una vez que esté en producción.

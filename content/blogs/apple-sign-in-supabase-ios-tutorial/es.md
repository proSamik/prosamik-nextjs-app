---
title: "Inicio de sesión con Apple y Supabase en iOS: tutorial"
seoTitle: "Sign in with Apple con Supabase en iOS (SwiftUI)"
description: Añade Sign in with Apple a una app SwiftUI y verifica al usuario en Supabase con signInWithIdToken: nonce, capability y configuración en Apple Developer.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: sign in with apple supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, tutorial autenticación ios, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para mostrar el flujo de inicio de sesión en una vista previa de la App Store o en un tutorial.
rankizzBlurb: Rankizz sigue cómo posiciona la landing de tu app y cuándo la citan las búsquedas con IA, una vez que tu inicio de sesión está en producción y empiezas a promocionarla.
---

Sign in with Apple permite crear una cuenta con un toque y sin contraseña, y Apple espera que las apps que ofrecen otros logins sociales lo ofrezcan también. Con Supabase no necesitas una redirección web: la hoja nativa de Apple te devuelve un identity token, tú se lo pasas a Supabase y él lo verifica y crea la sesión. En este tutorial recorro todo el camino para una app SwiftUI. Los nombres de los menús cambian entre versiones de Xcode, así que sigue el orden de los pasos y consulta la documentación actual de Supabase y de Apple para ver las etiquetas exactas.

::youtube[E1j70_Up6aU] Sign in with Apple con Supabase en iOS: tutorial

![Diagrama: la app genera un nonce original y lo guarda, mientras la hoja de Apple recibe su hash SHA-256. Apple devuelve un identity token, y el nombre solo en el primer inicio de sesión. La app llama a signInWithIdToken con el token y el nonce original, el proveedor de Apple en Supabase comprueba el bundle ID y que el hash coincida, y se crea la sesión. Guarda credential.fullName enseguida.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## La respuesta corta

1. Activa la capability **Sign in with Apple** en el App ID y en Xcode.
2. En Supabase, activa el proveedor Apple y añade el bundle ID de tu app como client ID permitido.
3. En la app, pide una credencial de Apple con un nonce hasheado.
4. Pasa el identity token que te devuelve, junto con el nonce sin hashear, a `signInWithIdToken` del SDK de Supabase para Swift.
5. Prueba en un dispositivo real, porque el simulador no es fiable para este flujo.

## Paso 1: Apple Developer y Xcode

Entra en tu cuenta de Apple Developer, abre **Identifiers**, elige el App ID de tu app y activa **Sign in with Apple**. En Xcode abre el target, ve a **Signing and Capabilities**, pulsa **+ Capability** y añade **Sign in with Apple**. El bundle ID tiene que coincidir exactamente con el del App ID.

## Paso 2: el proveedor en Supabase

En el panel de Supabase abre **Authentication**, luego **Providers**, y activa **Apple**. En una app nativa, lo que importa es la lista de client IDs: añade tu bundle ID, por ejemplo `com.example.myapp`. Un flujo web con redirección necesita un services ID y una clave de firma, pero el flujo nativo con token no.

## Paso 3: pide la credencial con un nonce

El nonce evita que alguien reutilice un token robado. Genera una cadena aleatoria, envía su hash SHA-256 a Apple y guarda el valor original para Supabase.

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## Paso 4: guarda el nombre en el primer inicio de sesión

Apple solo devuelve el nombre y el email del usuario la primera vez que autoriza tu app. Si necesitas el nombre, lee `credential.fullName` en ese momento y guárdalo en tu tabla de perfiles. En los siguientes inicios de sesión llegará vacío.

## Paso 5: prueba

Ejecuta la app en un dispositivo real con la sesión de un Apple ID iniciada. En **Authentication, Users** comprueba que aparece un usuario nuevo con el proveedor Apple. Cierra sesión y vuelve a entrar para confirmar que vuelve el mismo usuario.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| La hoja falla con un error de autorización | Falta la capability o el bundle ID no coincide | Revisa el App ID y la capability de Xcode |
| Supabase dice que la audiencia no es válida | El bundle ID no está en la lista de client IDs | Añádelo en los ajustes del proveedor Apple |
| Error de nonce no coincidente | Enviaste a Supabase el nonce hasheado, o generaste un nonce nuevo | Envía a Supabase el nonce sin hashear y usa uno por intento |
| El nombre llega vacío | No es la primera autorización | Guarda el nombre en el primer inicio de sesión |

## Seguridad

Nunca pongas la service role key de Supabase dentro de la app. La app solo usa la anon key pública, y es el row level security el que protege tus datos. No registres los identity tokens en los logs.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Deja que el agente escriba el código Swift, pero mantén las claves y los archivos de firma fuera del chat, y revisa cualquier cambio en tus reglas de autenticación antes de que se ejecute.

## Preguntas frecuentes

### ¿Es obligatorio ofrecer Sign in with Apple?
Las guías de Apple suelen exigirlo cuando tu app ofrece otros logins sociales de terceros, con algunas excepciones. Revisa las App Store Review Guidelines vigentes para ver tu caso.

### ¿Necesito un services ID y una clave?
No para el flujo nativo de este tutorial. Eso es para el inicio de sesión web o con redirección.

### ¿Por qué el simulador se comporta raro?
Sign in with Apple depende del estado del Apple ID del dispositivo. Usa un dispositivo real para probar con fiabilidad.

### ¿Cómo añado también el inicio de sesión con Google?
Sigue [el tutorial de inicio de sesión con Google](/blogs/google-sign-in-supabase-ios-tutorial), que usa la misma idea de `signInWithIdToken`.

## Próximos pasos

Añade el login con Google con [el siguiente tutorial](/blogs/google-sign-in-supabase-ios-tutorial), luego [añade pagos con RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) y publica con [la guía de publicación](/blogs/publish-ios-app-app-store-step-by-step). Graba el flujo de inicio de sesión para tu ficha con [Subclip](subclip:inline-signin-demo).

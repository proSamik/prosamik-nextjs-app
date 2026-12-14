---
title: "Cómo probar apps de iOS en un iPhone real (configuración completa para principiantes)"
seoTitle: "Cómo probar apps de iOS en un iPhone real (guía básica)"
description: Ejecuta tu app de Xcode en un iPhone real: inicia sesión con tu Apple ID, activa el modo desarrollador, confía en el Mac y arregla los errores de firma.
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: probar app ios en iphone real
keywords: [probar app ios en iphone real, xcode ejecutar en dispositivo, modo desarrollador iphone, firma de código xcode, depuración inalámbrica xcode, configuración ios para principiantes]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para capturar tu app funcionando en un dispositivo real.
rankizzBlurb: Rankizz sigue cómo posiciona y cómo citan las búsquedas con IA la landing de tu app cuando ya esté lista para compartir.
---

El simulador es rápido, pero no te enseña el rendimiento real, la cámara, las notificaciones push, el comportamiento de Sign in with Apple ni las compras dentro de la app. Ejecutar en un iPhone real es gratis con un Apple ID normal y solo hay que configurarlo una vez, en unos minutos. Esta guía repasa la primera configuración en orden. Los nombres de los ajustes cambian entre versiones de iOS y Xcode, así que sigue la secuencia y, si alguna etiqueta no coincide, mira la documentación de Apple.

::youtube[uhiy6nbmLgU] Cómo probar apps de iOS en un iPhone real (configuración completa para principiantes)

![Diagrama: seis pasos en orden. Añade tu Apple ID en Xcode Accounts y elige el equipo, conecta el cable y toca Trust This Computer, activa Developer Mode y reinicia, elige el iPhone como destino y pulsa Run, confía en tu perfil en VPN and Device Management si hace falta y, si quieres, conecta por red. Un Apple ID gratis tiene límites; para compartir builds usa TestFlight.](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## Respuesta rápida

1. Añade tu Apple ID a Xcode y elígelo como equipo de firma.
2. Conecta el iPhone con un cable y toca **Trust** en el teléfono.
3. Activa **Developer Mode** en el iPhone y reinícialo.
4. Selecciona el iPhone como destino de ejecución y pulsa Run.
5. Si te lo pide, confía en el certificado de desarrollador en el teléfono.

## Paso 1: inicia sesión en Xcode

Abre **Xcode, Settings, Accounts**, haz clic en **+** y añade tu Apple ID. En la pestaña **Signing and Capabilities** de tu proyecto activa **Automatically manage signing** y elige tu equipo personal. Usa un bundle ID único, como `com.yourname.myapp`.

## Paso 2: conecta y confía

Enchufa el iPhone al Mac, desbloquéalo y acepta **Trust This Computer**. El dispositivo debería aparecer en el menú de destinos de Xcode.

## Paso 3: activa el modo desarrollador

En el iPhone abre **Settings, Privacy and Security**, baja hasta el final, activa **Developer Mode** y reinicia cuando te lo pida. La opción solo aparece después de conectar el dispositivo a Xcode.

## Paso 4: ejecuta

Elige tu iPhone como destino y pulsa **Run**. La primera instalación puede tardar un rato. Si iOS dice que el desarrollador no es de confianza, abre **Settings, General, VPN and Device Management** y confía en tu perfil.

## Paso 5: ve sin cables (opcional)

Con el teléfono todavía conectado, abre **Window, Devices and Simulators**, selecciónalo y activa **Connect via network**. Después, Xcode puede ejecutar la app en el teléfono por la misma red Wi-Fi.

## Límites de una cuenta gratuita

Las apps firmadas con un equipo personal gratuito caducan al cabo de poco tiempo y hay que volver a compilarlas, y algunas capacidades, como las notificaciones push y las compras dentro de la app, requieren el Apple Developer Program de pago. Cuando quieras compartir builds con otras personas, usa TestFlight, que explico en [cómo usar TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Error de firma por el equipo | No hay equipo seleccionado | Elige el equipo de tu Apple ID |
| Bundle ID no disponible | Alguien ya lo usa | Cámbialo por un ID único |
| No aparece Developer Mode | El dispositivo nunca se conectó a Xcode | Conéctalo y vuelve a mirar en Privacy and Security |
| La app se cierra al abrirla | Perfil sin confianza o fallo de la app | Confía en el perfil y revisa la consola de Xcode |
| El dispositivo no aparece | Problema de cable o de confianza | Desbloquéalo, vuelve a conectarlo y acepta Trust |

## Seguridad

No compartas la contraseña de tu Apple ID ni tus archivos de firma con nadie, tampoco con agentes de IA. Mantén las cuentas de prueba separadas de los datos de usuarios reales.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Un agente puede explicarte los errores de Xcode, pero nunca pegues credenciales en el chat.

## Preguntas frecuentes

### ¿Tengo que pagar para probar en mi propio iPhone?
No. Un Apple ID gratuito basta para probar en dispositivo, con límites en las capacidades y en cuánto tiempo funciona la build.

### ¿Por qué no aparece Developer Mode?
Aparece cuando el dispositivo ya se ha conectado a un Mac con Xcode. Conéctalo, desbloquéalo y vuelve a mirar.

### ¿Puedo probar sin cable?
Sí. Después de una configuración con cable, puedes activar la conexión por red en Devices and Simulators.

## Siguientes pasos

Cuando funcione, compártela con testers mediante [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) y sigue [la guía completa de publicación](/blogs/publish-ios-app-app-store-step-by-step). Graba una demo en el dispositivo con [Subclip](subclip:inline-device-demo).

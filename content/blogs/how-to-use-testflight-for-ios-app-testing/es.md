---
title: Cómo usar TestFlight para probar apps de iOS (guía completa)
seoTitle: Cómo usar TestFlight para probar apps de iOS
description: Sube un build, añade testers internos y externos, comparte un enlace público, recoge feedback y arregla los crashes que solo salen en TestFlight.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: probar app ios con testflight
keywords: [testflight, beta testing ios, testers externos testflight, enlace público testflight, testers app store connect, crash en testflight]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip graba y edita demos de pantalla, muy útil para un clip corto que enseñe a tus testers cómo instalar tu beta.
rankizzBlurb: Rankizz te muestra cómo posiciona la landing de tu app y cuánto la citan los buscadores con IA mientras tu beta se convierte en lanzamiento.
---

TestFlight es la herramienta de Apple para distribuir builds beta. Subes un build a App Store Connect, añades testers y ellos lo instalan desde la app TestFlight. Es la forma más segura de cazar crashes y flujos rotos antes de que los vea App Review. Los nombres de las opciones en App Store Connect cambian con el tiempo, así que usa esta guía como la secuencia y comprueba la documentación actual de Apple para ver el texto exacto.

::youtube[NDiRMxNdEX8] Cómo usar TestFlight para probar apps de iOS (guía completa)

![Diagrama: Xcode sube el build a App Store Connect, que lo procesa, y luego respondes la export compliance. El build va a testers internos de tu equipo sin revisión, o pasa por Beta App Review (primer build) hacia testers externos por email o enlace público. Todos lo instalan en la app TestFlight, envían feedback y crashes, y tú corriges y subes un número de build mayor.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## La respuesta corta

1. Sube un build desde Xcode a App Store Connect y espera a que se procese.
2. Responde la pregunta de cumplimiento de exportación del build.
3. Añádete como tester interno e instala desde la app TestFlight.
4. Añade testers externos o un enlace público para una beta más amplia.
5. Lee el feedback y los informes de crash, corrige y sube un número de build nuevo.

## Paso 1: sube y procesa el build

Haz el archive en Xcode y distribúyelo a App Store Connect. Tras el procesamiento, que suele tardar unos minutos, el build aparece en **TestFlight**. Cada subida necesita un número de build más alto que la anterior. Si falla la subida desde Xcode, mira [4 formas de subir apps de iOS a App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ).

## Paso 2: testers internos

Los testers internos son personas de tu equipo en App Store Connect, hasta un límite que documenta Apple. Reciben los builds rápido y sin revisión. Añádete tú primero, instala la app TestFlight en tu iPhone y prueba el flujo real.

## Paso 3: testers externos

Los testers externos pueden ser cualquiera que tenga un correo o un enlace público. El primer build para pruebas externas pasa por una breve revisión beta de Apple, y los siguientes puede que no necesiten una completa. Puedes invitar a los testers por correo o crear un enlace público con un límite de testers.

| Tipo | Quién | Revisión |
| --- | --- | --- |
| Interno | Tu equipo en App Store Connect | Ninguna |
| Externo | Quien tú invites | Beta App Review para el primer build |
| Enlace público | Cualquiera con el enlace, hasta tu límite | La misma que el externo |

## Paso 4: dile a los testers qué probar

Escribe notas en **What to Test** para cada build, con los cambios y los flujos que quieres que revisen. Los testers pueden mandar feedback y capturas desde la app TestFlight, y los crashes los ves en App Store Connect.

## Paso 5: caducidad del build

Los builds caducan pasado un periodo fijo, que documenta Apple (ahora mismo 90 días), así que ten siempre un build reciente disponible para los testers activos.

## Si la app solo se cierra en TestFlight

Casi siempre apunta a diferencias que solo existen en release: la optimización, entitlements que faltan, una API key equivocada en la configuración de producción o código que depende de ajustes de debug. Mira [por qué tu app de iOS se cierra en TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk) y prueba antes un build Release en un dispositivo.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| El build se queda procesando | Retraso normal o binario inválido | Espera y luego revisa el correo de Apple |
| No sale la pregunta de cumplimiento | Aún sin responder | Responde el cumplimiento de exportación del build |
| Un tester no puede instalar | No está invitado o su iOS es demasiado antiguo | Revisa la invitación y la versión mínima de iOS |
| El build desapareció | Caducó | Sube un build nuevo |

## Seguridad

No metas secretos de producción en un build beta que compartas con mucha gente, y usa cuentas de prueba para las compras dentro de la app.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Para comprobar el estado del build con scripts mira [la guía de la API de App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) y no pegues tus claves de Apple en el chat.

## Preguntas frecuentes

### ¿Cuántos testers puedo tener?
Apple fija los límites de testers internos y externos y puede cambiarlos, así que consulta la documentación de App Store Connect.

### ¿Tengo que pagar?
Sí, distribuir con TestFlight requiere el Apple Developer Program.

### ¿TestFlight reemplaza a App Review?
No. Sirve para probar. Los lanzamientos a producción siguen pasando por revisión.

## Próximos pasos

Completa la configuración con [probar en un iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone) y sigue [la guía completa de publicación](/blogs/publish-ios-app-app-store-step-by-step). Enséñales a tus testers cómo instalar con un clip de [Subclip](subclip:inline-testflight-demo).

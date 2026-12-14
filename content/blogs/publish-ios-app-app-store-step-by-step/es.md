---
title: Cómo publicar una app de iOS en la App Store: Xcode y App Store Connect, paso a paso
seoTitle: Cómo publicar una app de iOS en la App Store paso a paso
description: Guía para publicar tu primera app de iOS: cuenta de desarrollador, bundle ID, App Store Connect, archivo en Xcode, TestFlight, ficha, revisión y lanzamiento.
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: publicar app ios app store
keywords: [publicar app ios, app store connect, archivar en xcode, testflight, subir app a la app store, apple developer program]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para los vídeos de vista previa y los tutoriales que usan las fichas de la App Store.
rankizzBlurb: Rankizz mide cómo posiciona la landing de tu app y cuánto la citan los buscadores con IA después del lanzamiento.
---

Publicar una app de iOS significa unirte al Apple Developer Program, crear un registro de la app en App Store Connect, subir un build desde Xcode, completar la ficha y enviarla a revisión. Esta guía recorre todo el camino en orden para una primera versión. Las pantallas y los nombres de los menús cambian entre versiones de Xcode, así que úsala como secuencia y consulta la documentación actual de Apple para ver las etiquetas exactas.

::youtube[xAXPj7uLaQA] Enviando mi primera app de iOS (tutorial en directo)

![Diagrama: Los pasos para publicar, en orden. 1, unirse al Apple Developer Program. 2, crear el bundle ID y la ficha de la app en App Store Connect. 3, en Xcode configurar la firma, la versión y el build, y luego Product, Archive. 4, subirla y probarla en TestFlight. 5, completar la ficha con capturas, privacidad, clasificación por edad y precio. 6, enviarla a revisión. Si la aprueban, publicas a mano o automáticamente. Si la rechazan, corriges el problema indicado en Resolution Center y la vuelves a enviar.](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## Respuesta rápida

1. Únete al Apple Developer Program.
2. Crea un App ID (bundle identifier) y un registro de la app en App Store Connect.
3. En Xcode define el bundle ID, la versión y el número de build, firma con tu equipo y archiva.
4. Sube el archivo y pruébalo en TestFlight.
5. Completa la ficha: capturas, descripción, respuestas de privacidad, clasificación por edad y precio.
6. Envía a revisión y luego publica de forma manual o automática.

¿Prefieres verlo primero? [Enviando mi primera app de iOS (tutorial en directo)](https://www.youtube.com/watch?v=xAXPj7uLaQA) muestra todo el proceso en pantalla, y [la checklist de envío en 8 minutos](https://www.youtube.com/watch?v=EcPdP5dnBa8) explica qué debes preparar. Los dos están en [mi canal de YouTube](https://www.youtube.com/@prosamik).

## Qué necesitas

| Elemento | Notas |
| --- | --- |
| Membresía del Apple Developer Program | Se paga cada año |
| Un Mac con una versión reciente de Xcode | Imprescindible para compilar y firmar apps de iOS |
| Una app que funcione | Corre en un dispositivo real sin cierres inesperados |
| URL de la política de privacidad | Obligatoria en la mayoría de las apps |
| URL de soporte y contacto | Se muestran en la ficha |

## Paso 1: únete al programa

Inscríbete en el sitio de desarrolladores de Apple con tu Apple ID. Como particular, el alta es rápida; una organización necesita una entidad legal y un número D-U-N-S, y eso puede tardar más. Activa la autenticación en dos pasos, porque Apple la exige.

## Paso 2: bundle ID y registro de la app

En App Store Connect abre **Apps**, elige **New App** y define plataforma, nombre, idioma, bundle ID y SKU. El bundle ID, como `com.example.myapp`, tiene que coincidir exactamente con el de Xcode y no se puede cambiar después. El nombre debe ser único en la tienda y tiene un límite de longitud.

## Paso 3: configura Xcode

1. Abre el proyecto y selecciona el target de la app.
2. En **Signing and Capabilities** elige tu equipo y activa la firma automática.
3. Define **Bundle Identifier**, **Version** (por ejemplo 1.0.0) y **Build** (súbelo en cada envío).
4. Añade las capacidades que necesites, por ejemplo notificaciones push o compras dentro de la app.
5. Elige **Any iOS Device** como destino y luego **Product, Archive**.

## Paso 4: sube el build y pruébalo

En la ventana Organizer selecciona el archivo y elige **Distribute App** para subirlo a App Store Connect. El procesamiento tarda unos minutos. Si falla la subida desde Xcode, [4 formas de subir apps de iOS a App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ) te da alternativas. Después usa TestFlight: añádete como tester interno e instala el build en un dispositivo real ([cómo usar TestFlight](https://www.youtube.com/watch?v=NDiRMxNdEX8)). Arregla los cierres inesperados antes de que los vea el equipo de revisión, y si la app solo se cae en TestFlight, mira [por qué tu app de iOS se cierra en TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk).

## Paso 5: completa la ficha

| Sección | Qué preparar |
| --- | --- |
| Capturas de pantalla | Los tamaños obligatorios para las clases de dispositivo que soportes |
| Descripción y palabras clave | Honestas y concretas, sin nombres de la competencia |
| App Privacy | Declara los datos que recogen tu app y sus SDK |
| Clasificación por edad | Responde el cuestionario |
| Precio y disponibilidad | Nivel de precio y países |
| Información para la revisión | Datos de contacto y una cuenta de prueba si hay inicio de sesión |

Comprueba que la cuenta de prueba, si la hay, funcione el día de la revisión. Para las capturas, [cómo crear capturas de la App Store rápido con Figma](https://www.youtube.com/watch?v=RDbkDFaxaq4) te lleva por el proceso.

## Paso 6: envía y publica

Elige el build, responde las preguntas de cumplimiento de exportación y de contenido, y pulsa **Submit for Review**. La revisión suele tardar uno o dos días, pero puede variar. Si te rechazan, lee el mensaje en Resolution Center, corrige el problema que citan y vuelve a enviar. Elige la publicación manual si quieres controlar el momento del lanzamiento.

## Motivos de rechazo más comunes

El vídeo [App Store Review Guidelines: errores comunes](https://www.youtube.com/watch?v=c9HLIGu8TLo) repasa los más frecuentes.

| Motivo | Solución |
| --- | --- |
| Cierres inesperados o funciones rotas | Prueba en dispositivos reales y con el último iOS |
| Información de privacidad ausente o incorrecta | Haz que lo declarado coincida con el uso real de datos |
| Cuenta de prueba incompleta | Da credenciales que funcionen |
| Pagos fuera del sistema de Apple por bienes digitales | Usa compras dentro de la app, salvo que se aplique una excepción |
| Contenido de relleno | Cambia todo el lorem ipsum y los datos de prueba |

## Seguridad

Mantén en privado los certificados de firma y las claves de App Store Connect. No los subas al repositorio ni los pegues en chats. Si automatizas las subidas, usa el rol de API con los permisos mínimos.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. No le des al agente la contraseña de tu Apple ID ni tus claves privadas, haz que te muestre cualquier envío o publicación antes de ejecutarla y pasa por TestFlight antes de producción. Para flujos con scripts, mira [la guía de la API de App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent).

## Preguntas frecuentes

### ¿Cuánto cuesta publicar?
El Apple Developer Program tiene una cuota anual. Consulta el sitio de Apple para ver el precio actual.

### ¿Cuánto tarda la revisión?
Normalmente uno o dos días, pero varía.

### ¿Puedo publicar sin un Mac?
No, compilar y firmar apps de iOS requiere Xcode en un Mac.

### ¿Necesito TestFlight?
No es obligatorio, pero te lo recomiendo mucho para detectar problemas antes.

## Tutoriales en vídeo

Todos están en [@prosamik](https://www.youtube.com/@prosamik):

- [Enviando mi primera app de iOS (tutorial en directo)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Checklist completa para enviar a la App Store en 8 minutos](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 formas de subir apps de iOS a App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [Cómo usar TestFlight para probar apps de iOS](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: evita estos errores comunes](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [Éxito en la App Store: 5 cosas que ojalá hubiera sabido](https://www.youtube.com/watch?v=yRTt41xykEM)

## Próximos pasos

Prueba en un dispositivo con [la guía del iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone), haz beta testing con [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing), diseña la ficha con [capturas en Figma](/blogs/how-to-create-app-store-screenshots-figma), lee [el flujo de la App Store con Codex](/blogs/launch-ios-app-app-store-with-codex), añade pagos con [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) y promociona el lanzamiento con una demo corta hecha en [Subclip](subclip:inline-app-preview).

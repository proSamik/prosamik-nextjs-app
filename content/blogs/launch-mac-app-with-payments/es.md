---
title: Cómo lanzar una app de Mac con pagos: Mac App Store o venta directa
seoTitle: Lanzar una app de Mac con pagos: tienda o venta directa
description: Compara vender tu app de Mac en la Mac App Store con compras dentro de la app o por tu cuenta, con notarización y un proveedor de pagos.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: lanzar app de mac con pagos
keywords: [mac app store, vender app de mac, notarización, compras dentro de la app mac, distribución directa mac, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: Subclip es una app de escritorio, y su grabación de pantalla y edición te dan una idea de cómo puede verse el vídeo demo de una app de Mac.
rankizzBlurb: Rankizz sigue cómo posiciona y cómo citan los buscadores con IA la landing de tu app de Mac.
---

Hay dos formas principales de vender una app de Mac: a través de la Mac App Store, con las compras dentro de la app y el sistema de pagos de Apple, o directamente desde tu web, con una app notarizada y tu propio proveedor de pagos. La decisión cambia tus comisiones, las reglas del sandbox, cómo actualizas y tu relación con los clientes. En esta guía comparo las dos y listo los pasos de cada una.

::youtube[GL1Q9ZC_7tQ] Convierte una app de iOS a macOS con SwiftUI

![Diagrama: Tu app para Mac se divide en dos caminos. El camino A, la Mac App Store, da visibilidad en la tienda y pagos integrados: App Sandbox, compras dentro de la app con StoreKit o RevenueCat, revisión de Apple en cada versión y actualizaciones desde la tienda. El camino B, venta directa con Developer ID, da control y los emails de tus clientes: certificado Developer ID y Hardened Runtime, notarizar y grapar el ticket, un .dmg o .zip firmado, un proveedor de pagos o merchant of record, y una clave de licencia con un actualizador como Sparkle.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## Respuesta rápida

Elige la Mac App Store si quieres descubrimiento fácil, pagos integrados y actualizaciones automáticas, y aceptas la comisión y las reglas de sandbox de Apple. Elige la distribución directa si quieres más control y otras comisiones, y aceptas encargarte tú de licencias, pagos, actualizaciones y notarización. Mucha gente hace las dos.

## Comparación

| Tema | Mac App Store | Directa (Developer ID) |
| --- | --- | --- |
| Descubrimiento | Búsqueda y destacados de la tienda | Tu web, SEO y enlaces |
| Pagos | Compras dentro de la app de Apple | Tu proveedor, como Stripe o un merchant of record |
| Comisión | La de Apple, mira las tarifas actuales | Las del proveedor de pagos |
| Sandbox | Obligatorio | Opcional, pero el hardened runtime es obligatorio |
| Revisión | Apple revisa cada versión | Sin revisión, pero hay que notarizar |
| Actualizaciones | Las gestiona la tienda | Añades un actualizador como Sparkle |
| Clientes | Apple tiene la relación | Tú tienes los emails y el control |

## Opción A: Mac App Store con pagos

1. Únete al Apple Developer Program y acepta el Paid Apps Agreement.
2. Crea el registro de la app para macOS y sus compras dentro de la app o suscripciones, como en [la guía de pagos](/blogs/launch-mobile-app-with-payments-revenuecat).
3. Activa **App Sandbox** y pide solo los entitlements que necesites.
4. Integra las compras dentro de la app con StoreKit o RevenueCat, que también funciona en macOS.
5. Archiva, sube y envía a revisión, y prueba con una cuenta de sandbox.

El sandbox limita el acceso a archivos y a la red, así que comprueba pronto que tus funciones siguen funcionando.

## Opción B: distribución directa

1. Firma con un certificado **Developer ID Application** y activa el **Hardened Runtime**.
2. **Notariza** la build con el servicio de notarización de Apple para que Gatekeeper la abra sin avisos, y adjunta el ticket (staple).
3. Empaquétala como un `.dmg` o `.zip` firmado.
4. Véndela con un proveedor de pagos. Un merchant of record puede encargarse del impuesto sobre ventas y del IVA por ti, lo que ahorra mucho papeleo. Compara tú mismo las condiciones de cada proveedor.
5. Entrega una clave de licencia o un login de cuenta y verifícalo dentro de la app.
6. Añade un actualizador para que los usuarios reciban las versiones nuevas.

Nunca envíes a tus clientes builds sin firmar o sin notarizar: macOS las avisa o las bloquea.

## Lo básico de las licencias

Mantén las comprobaciones de licencia sencillas y respetuosas. Verifica en un servidor siempre que puedas, permite un margen sin conexión y no metas nunca claves privadas ni secretos del proveedor dentro de la app, porque cualquiera puede inspeccionar un binario.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| La app necesita acceso total al disco o de accesibilidad | El sandbox lo limita | Valora la distribución directa |
| Los clientes quieren el flujo de compra de Apple | La venta directa les resulta poco familiar | Ofrece también la versión de la tienda |
| Vendes a clientes de la UE | Se aplican reglas adicionales | Mira [el post sobre las reglas de la UE](/blogs/eu-app-store-rules-for-developers) |
| Caída del proveedor | Los clientes no pueden comprar | Ten una página de estado y una opción de licencia manual |

## Seguridad

Protege tus identidades de firma y tus credenciales de notarización como si fueran contraseñas. Usa contraseñas específicas de app o claves de API guardadas en un gestor de secretos, nunca en el repo ni en un chat.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. No le des al agente claves de firma ni secretos del proveedor de pagos. Haz que te muestre antes cada acción de publicación o de precios, y prueba en modo sandbox o de prueba.

## Preguntas frecuentes

### ¿Puedo vender la misma app en los dos sitios?
Sí, pero respeta las reglas de cada canal y ten cuidado con cómo mencionas opciones de compra externas dentro de la build de la tienda.

### ¿Necesito notarización para la App Store?
No, la revisión de la tienda la sustituye. La notarización es para la distribución directa.

### ¿Cuál es mejor para un desarrollador independiente?
La tienda es más sencilla para empezar. La venta directa te da control cuando creces.

## Siguientes pasos

Mira [el paso a paso para enviar una app de iOS](/blogs/publish-ios-app-app-store-step-by-step) y [las reglas de la UE](/blogs/eu-app-store-rules-for-developers). Enseña tu app en acción con una demo grabada con [Subclip](subclip:inline-mac-demo).

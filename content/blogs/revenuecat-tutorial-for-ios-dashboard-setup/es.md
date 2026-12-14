---
title: "Tutorial de RevenueCat para iOS: configuración completa del panel (2026)"
seoTitle: "Tutorial de RevenueCat para iOS: configura el panel"
description: Configura RevenueCat en una app de iOS: proyecto, productos, entitlements, offerings, packages, clave pública del SDK y prueba en sandbox, en el orden correcto.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: tutorial revenuecat ios
keywords: [tutorial revenuecat, configurar panel de revenuecat, entitlements offerings packages, revenuecat ios, configurar paywall, suscripciones in-app ios]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para un tutorial corto de la configuración de tu panel de RevenueCat.
rankizzBlurb: Rankizz sigue cómo posiciona la landing de tu app y cuánto la citan los buscadores con IA mientras tu app de suscripciones crece.
---

El panel de RevenueCat tiene varios objetos que dependen unos de otros, y el orden en que los creas importa. En este tutorial los recorremos para una app de iOS: proyecto, app, productos, entitlements, offerings y packages. Los nombres de los menús cambian entre versiones, así que usa esto como la secuencia a seguir y confirma las etiquetas en la documentación actual de RevenueCat.

::youtube[X6xesg7YrU0] Tutorial de RevenueCat para iOS: configuración completa del panel (2026)

![Diagrama: crea los objetos de RevenueCat en este orden. 1. Proyecto. 2. App de iOS conectada a App Store Connect. 3. Productos añadidos por su ID de la tienda: monthly_pro, annual y un lifetime opcional, todos vinculados a 4. el entitlement pro. 5. La offering actual default contiene los packages $rc_monthly, $rc_annual y $rc_lifetime, y cada package apunta a un producto. 6. Tu app usa la SDK key pública, comprueba el entitlement pro y lee la offering actual.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## La respuesta corta

1. Crea un proyecto y añade tu app de iOS (mira [cómo conectar con App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Añade productos que coincidan con tus identificadores de App Store Connect.
3. Crea un entitlement, por ejemplo `pro`, y asócialo a los productos.
4. Crea un offering con packages que apunten cada uno a un producto.
5. Copia la clave pública del SDK, añade el SDK a tu app y prueba en el sandbox.

## El modelo en una tabla

| Objeto | Qué es | Ejemplo |
| --- | --- | --- |
| Producto | Un identificador de producto de la tienda | `monthly_pro` |
| Entitlement | Lo que desbloquea el usuario | `pro` |
| Offering | Un conjunto de packages que muestras | `default` |
| Package | Un producto colocado dentro de un offering | `$rc_monthly` |

Tu app comprueba entitlements, no productos. Así tu código no se rompe cuando cambias precios o añades planes.

## Paso 1: productos

Añade cada producto de la tienda con su identificador exacto o impórtalo desde App Store Connect. Un punto de partida típico: suscripción mensual y anual y, si quieres, una compra de por vida.

## Paso 2: entitlements

Crea un entitlement por cada cosa que quieras bloquear, normalmente solo `pro`. Asócialo a todos los productos que lo desbloquean, de modo que el mensual, el anual y el de por vida den acceso a `pro`.

## Paso 3: offerings y packages

Crea un offering, márcalo como actual y añade packages con los identificadores estándar de RevenueCat: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Cada package apunta a un solo producto. Tu paywall lee el offering actual, así que puedes cambiar lo que se muestra sin publicar una actualización.

## Paso 4: la clave pública del SDK

Copia la clave **pública** del SDK de iOS desde los ajustes de la app. Está pensada para ir dentro de la app. Nunca metas una clave secreta de API en el cliente.

## Paso 5: paywall

Crea un paywall en el editor de paywalls de RevenueCat o en SwiftUI con los packages del offering. La parte de Swift está en [RevenueCat con Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Paso 6: prueba en sandbox

Usa un tester de sandbox en un dispositivo real, compra un package y comprueba que el entitlement pasa a activo en la vista de clientes del panel. Prueba también a restaurar compras.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Los offerings salen vacíos | No hay un offering actual o los productos no están listos | Marca un offering como actual y revisa el estado en la tienda |
| El entitlement no se activa tras la compra | El producto no está asociado | Asocia el producto al entitlement |
| Precios incorrectos | El precio de la tienda es distinto | Cambia los precios en App Store Connect |

## Seguridad

En la app solo va la clave pública del SDK. Guarda las claves secretas de API en el servidor y fuera de los chats.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. Puedes ahorrarte los clics por el panel si dejas que un agente lo haga con [el servidor MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), después de leer cada cambio que planea.

## Preguntas frecuentes

### ¿Qué diferencia hay entre un producto y un entitlement?
Un producto es lo que vendes. Un entitlement es el acceso que recibe el usuario. Varios productos pueden dar un mismo entitlement.

### ¿Necesito un offering?
Sí, si quieres mostrar un paywall de RevenueCat o leer packages dentro de la app.

### ¿Qué clave va en la app?
La clave pública del SDK de la plataforma.

## Próximos pasos

Escribe el código con [la guía de Swift](/blogs/revenuecat-swift-in-app-subscriptions), automatiza la configuración con [la guía del servidor MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) y graba un tutorial con [Subclip](subclip:inline-dashboard-demo).

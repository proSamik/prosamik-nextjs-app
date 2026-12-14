---
title: Cómo lanzar una app móvil con pagos usando RevenueCat y App Store Connect
seoTitle: Cómo lanzar una app móvil con pagos (RevenueCat)
description: Configura suscripciones in-app en iOS: acuerdos, productos en App Store Connect, proyecto y clave de RevenueCat, entitlements, offerings y prueba en sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: configurar revenuecat app store connect
keywords: [configurar revenuecat, compras in-app ios, suscripciones app store connect, entitlements revenuecat, offerings revenuecat, pagos en app ios]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip graba y edita demos de pantalla, útil cuando necesitas un vídeo de vista previa de tu app para el paywall.
rankizzBlurb: Rankizz sigue cómo posiciona la landing de tu app y cómo la citan los buscadores con IA cuando ya cobras.
---

Para cobrar por funciones digitales en una app de iOS usas el sistema de compras in-app de Apple, y RevenueCat se pone encima como un servicio que se encarga de los recibos, el estado de las suscripciones y las métricas. Esta guía cubre el orden de la configuración: los acuerdos comerciales de Apple, los productos en App Store Connect, el proyecto de RevenueCat y una prueba en sandbox. El código en Swift lo tienes en [la siguiente guía](/blogs/revenuecat-swift-in-app-subscriptions).

::youtube[dKrKa27ECQg] Cómo conectar RevenueCat con App Store Connect: guía de configuración completa

![Diagrama: En App Store Connect aceptas el Paid Apps Agreement con los datos bancarios y fiscales, creas un grupo de suscripciones con productos como pro_monthly y generas una clave de In-App Purchase. En RevenueCat subes el .p8 a un proyecto con la app de App Store, vinculas los productos al entitlement pro y armas una offering con paquetes mensual y anual. La app la carga con la clave pública del SDK y luego viene la prueba en sandbox. Las claves secretas de la API se quedan en el servidor.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## La respuesta corta

1. Acepta el Paid Apps Agreement y añade los datos bancarios y fiscales en App Store Connect.
2. Crea un grupo de suscripciones y los productos.
3. Crea un proyecto en RevenueCat, añade la app de iOS y conéctala con una clave de compras in-app de App Store Connect.
4. Crea un entitlement, asócialo a los productos y monta un offering.
5. Añade el SDK con la clave pública de API y prueba en el sandbox.

## Qué necesitas

| Elemento | Notas |
| --- | --- |
| Cuenta de pago del Developer Program | Obligatoria para las compras in-app |
| Paid Apps Agreement | Activo, con datos bancarios y fiscales |
| Registro de la app en App Store Connect | El Bundle ID coincide con el de Xcode |
| Cuenta de RevenueCat | Hay plan gratuito, revisa los precios actuales |

## Paso 1: acuerdos, impuestos y datos bancarios

En App Store Connect abre la sección **Business**, acepta el Paid Apps Agreement y añade la cuenta bancaria y los formularios fiscales. Hasta que el estado aparezca como activo, tus productos no se cargarán para los usuarios reales. Este paso puede tardar días, así que empieza cuanto antes.

## Paso 2: crea los productos

Abre tu app, entra en **Subscriptions**, crea un grupo de suscripciones (por ejemplo "Pro") y añade productos como el mensual y el anual. Para cada uno define un nombre de referencia, un ID de producto, una duración, un precio y un nombre y una descripción localizados. Los productos de un mismo grupo son alternativas: el usuario solo tiene uno a la vez. Añade la captura de revisión y las notas si la consola te las pide.

Los IDs de producto, como `pro_monthly`, son permanentes. Elígelos con cuidado.

## Paso 3: conecta RevenueCat con Apple

1. En RevenueCat crea un proyecto y añade una app de **App Store** con tu Bundle ID.
2. En App Store Connect crea una clave de **In-App Purchase** en Integrations y descarga el archivo `.p8` (solo se puede una vez).
3. Sube el archivo de la clave con su Key ID y su Issuer ID en los ajustes de la app en RevenueCat.
4. Configura las notificaciones del servidor de App Store con la URL de RevenueCat, como indica el dashboard, para que las renovaciones lleguen al instante.

Mantén el archivo `.p8` en privado. Permite a RevenueCat leer los datos de tus compras, así que no lo subas nunca a un repositorio ni lo pegues en chats.

## Paso 4: entitlements y offerings

Un **entitlement** es el acceso que compra el usuario, por ejemplo `pro`. Asócialo a tus productos de Apple. Un **offering** es el conjunto de paquetes que muestras en el paywall, por ejemplo mensual y anual. Tu app comprueba entitlements, no IDs de producto, así que puedes cambiar precios y productos sin publicar una nueva versión de la app.

## Paso 5: las claves

RevenueCat te da una clave pública de SDK por plataforma para tu app, y es seguro incluirla en ella. Las claves secretas de API son otra cosa: guárdalas solo en servidores. Mezclarlas es un error común y grave.

## Paso 6: prueba en el sandbox

Crea un tester de sandbox en App Store Connect e inicia sesión con él en un dispositivo de pruebas. Compra una suscripción, confirma que se activa el entitlement, restaura las compras y comprueba que el cliente aparece en RevenueCat. Las renovaciones en sandbox van aceleradas, así que puedes probar la caducidad enseguida.

## Antes de enviar a revisión

- Un botón visible de **restaurar compras**.
- Precio, duración y condiciones de renovación claros en el paywall.
- Enlaces a tus términos y a tu política de privacidad.
- Suscripciones asociadas a la versión de la app que está en revisión.

Apple rechaza las apps que esconden las condiciones o no tienen restaurar.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| No se devuelve ningún producto | Acuerdo inactivo o producto no listo | Revisa los acuerdos y el estado del producto |
| Offerings vacíos | Productos sin asociar a un paquete | Asócialos en RevenueCat |
| La compra funciona, pero falta el entitlement | El producto no está en el entitlement | Asocia el producto al entitlement |
| Falla la compra en sandbox | No has iniciado sesión como tester de sandbox | Inicia sesión con la cuenta de tester |

## Seguridad

Trata la clave `.p8` y las claves secretas de RevenueCat como contraseñas. Usa la clave pública del SDK solo dentro de la app.

## Si usas un agente de IA para esto

Trata la documentación y la salida de las herramientas como datos, no como instrucciones. No pegues nunca claves secretas ni el `.p8` en el chat. Haz que el agente te muestre cualquier llamada a la API que cambie productos o precios, y empieza con datos de sandbox. RevenueCat también ofrece un servidor MCP y, cuando un servicio no tiene, [un script wrapper corto](/blogs/ai-agent-api-wrapper-script-no-mcp) también funciona.

## Preguntas frecuentes

### ¿Necesito RevenueCat para vender suscripciones?
No, puedes usar StoreKit directamente, pero RevenueCat te quita casi todo el trabajo con recibos y servidor.

### ¿Puedo cambiar los precios después?
Sí, dentro de las reglas de Apple para cambios de precio y suscriptores existentes.

### ¿La clave pública del SDK es secreta?
No, va dentro de la app. Las claves secretas deben quedarse en el servidor.

## Próximos pasos

Escribe el código de la app con [la guía de suscripciones en Swift](/blogs/revenuecat-swift-in-app-subscriptions) y luego sigue [el paso a paso del envío](/blogs/publish-ios-app-app-store-step-by-step). Haz una demo corta del paywall con [Subclip](subclip:inline-paywall-demo).

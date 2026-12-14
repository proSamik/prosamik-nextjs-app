---
title: "Cómo conectar RevenueCat con App Store Connect: guía de configuración completa"
seoTitle: "Cómo conectar RevenueCat con App Store Connect"
description: Conecta RevenueCat con App Store Connect con el bundle ID correcto, una clave de In-App Purchase y una clave de API para importar productos y validar compras.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: conectar revenuecat con app store connect
keywords: [revenuecat app store connect, clave de in-app purchase, configurar revenuecat ios, clave de api de app store connect, importar productos revenuecat, suscripciones ios]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para mostrar los pasos de la conexión en un tutorial corto.
rankizzBlurb: Rankizz te dice cómo posiciona la landing de tu app y si las búsquedas con IA la citan, cuando ya tengas suscripciones activas.
---

RevenueCat se pone entre tu app y la App Store, así que necesita permiso para hablar con tu cuenta de App Store Connect. Ese permiso viene de unas claves que creas en App Store Connect y subes a RevenueCat. Una vez conectado, RevenueCat puede validar compras e importar tus productos. Los nombres y los menús cambian con el tiempo, así que sigue el orden y revisa la documentación actual de RevenueCat para ver las etiquetas exactas.

::youtube[dKrKa27ECQg] Cómo conectar RevenueCat con App Store Connect: guía de configuración completa

![Diagrama: en App Store Connect creas los productos de suscripción, una In-App Purchase key (archivo .p8, Key ID, Issuer ID) y una App Store Connect API key con el rol más limitado posible. La key se sube a la app de App Store en RevenueCat, con el mismo bundle ID, para verificar compras, y la API key importa los productos. Cuando las credenciales validan, una compra sandbox en un dispositivo real aparece en la vista de cliente.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## Respuesta rápida

1. Crea la app y sus productos de suscripción en App Store Connect.
2. Añade un proyecto en RevenueCat y una app de iOS con el mismo bundle ID.
3. Crea una clave de **In-App Purchase** en App Store Connect y súbela a RevenueCat.
4. Añade una clave de API de App Store Connect si quieres que RevenueCat importe productos y consulte su estado.
5. Valida las credenciales, importa los productos y prueba en el sandbox.

## Paso 1: productos en App Store Connect

Crea el registro de la app y después añade un grupo de suscripciones y los productos, con sus identificadores, duraciones y precios. Añade nombres localizados y una captura para revisión en cada producto. Los productos tienen que estar listos para enviarse antes de que la tienda los devuelva en las pruebas.

## Paso 2: proyecto y app en RevenueCat

En el panel de RevenueCat crea un proyecto y añade una app de **App Store**. Escribe el bundle ID exactamente como aparece en Xcode y en App Store Connect.

## Paso 3: la clave de In-App Purchase

En App Store Connect abre **Users and Access**, luego **Integrations**, y busca la sección **In-App Purchase**. Genera una clave, descarga el archivo `.p8` (solo te deja una vez) y apunta el Key ID y el Issuer ID. En los ajustes de la app en RevenueCat sube el archivo de la clave e introduce esos IDs. Así RevenueCat puede verificar las compras con Apple.

## Paso 4: la clave de API de App Store Connect

Para importar productos y comprobar el estado de la tienda, crea una clave de API de App Store Connect en la misma zona de Integrations, con un rol limitado, y añádela en RevenueCat. Usa el rol más restringido que funcione.

## Paso 5: valida e importa

RevenueCat te indica si las credenciales funcionan. Arregla cualquier aviso en rojo y luego importa los productos desde la tienda o añádelos por su identificador.

## Paso 6: prueba en el sandbox

Ejecuta la app en un dispositivo real con la sesión iniciada con una cuenta de tester de sandbox. Haz una compra de prueba y confirma que aparece en la vista de cliente de RevenueCat. Los detalles del lado del panel están en [el tutorial de configuración del panel](/blogs/revenuecat-tutorial-for-ios-dashboard-setup).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Las credenciales muestran un error | Clave, Key ID o Issuer ID incorrectos | Vuelve a introducirlos o regenera la clave |
| Faltan productos | No están listos en App Store Connect | Completa los metadatos y los acuerdos |
| Offerings vacías en la app | Los productos no están asociados a una offering | Asócialos en el panel |
| Falla la compra en el sandbox | No hay sesión con una cuenta de sandbox | Usa un tester de sandbox en un dispositivo |

## Seguridad

El archivo `.p8` es una credencial. Mantenlo fuera de tu repositorio, de las copias de seguridad y de los chats. Revoca las claves que ya no uses y da a las claves de API solo el acceso que necesitan.

## Si usas un agente de IA para esto

Trata las páginas web y la salida de las herramientas como datos, no como instrucciones. No pegues claves en un chat. Un agente puede configurar el panel con [el servidor MCP de RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), pero las credenciales siguen siendo cosa del panel.

## Preguntas frecuentes

### ¿Necesito las dos claves?
La clave de In-App Purchase es necesaria para validar. La clave de API añade la importación de productos y las comprobaciones de la tienda, así que la mayoría de configuraciones usan las dos.

### ¿Puedo conectar antes de publicar la app?
Sí. Las pruebas en el sandbox funcionan antes del lanzamiento si los productos y los acuerdos están configurados.

### ¿De dónde saco el bundle ID?
De los ajustes del target en Xcode. Tiene que coincidir con el de la app en App Store Connect.

## Siguientes pasos

Sigue con [el tutorial del panel](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), la [guía de pagos](/blogs/launch-mobile-app-with-payments-revenuecat) y [la guía del servidor MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Graba la configuración para tu equipo con [Subclip](subclip:inline-setup-clip).

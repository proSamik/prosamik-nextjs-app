---
title: Cómo configurar el servidor MCP de RevenueCat y crear paywalls en SwiftUI con un agente de IA
seoTitle: Cómo configurar el servidor MCP de RevenueCat
description: Instala el servidor MCP o el AI Toolkit de RevenueCat, crea productos y ofertas con un agente y conecta un paywall en SwiftUI sin riesgos.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: servidor mcp de revenuecat
keywords: [servidor mcp de revenuecat, revenuecat ai toolkit, paywall swiftui revenuecat, crear productos revenuecat con agente, claude code revenuecat, mcp suscripciones]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para mostrar a un agente configurando RevenueCat de principio a fin.
rankizzBlurb: Rankizz también ofrece un servidor MCP y una API REST, así que tu agente puede trabajar con tus datos de SEO igual que ahora trabaja con las suscripciones.
---

RevenueCat tiene un servidor MCP oficial, así que un agente de IA puede crear tu proyecto, productos, entitlements, offerings y packages, y ayudarte a conectar un paywall en SwiftUI sin que tengas que hacer clic por el panel. En esta guía ves cómo instalarlo, qué pedirle, en qué orden hacer las cosas y las reglas de seguridad para que el agente no toque tus precios en producción por error. RevenueCat actualiza sus herramientas a menudo, así que usa la lista de herramientas de tu cliente MCP como fuente de verdad y revisa la documentación actual de RevenueCat.

![Diagrama: un agente de IA con el plugin AI Toolkit, o con el servidor MCP añadido a mano, se conecta al RevenueCat MCP Server en mcp.revenuecat.ai/mcp con OAuth o con una key de API v2 de permisos mínimos, y el servidor hace llamadas a herramientas sobre tu proyecto de RevenueCat. El agente 1. lee primero, 2. planifica los cambios y 3. tú apruebas cada creación, cambio o borrado. Las escrituras siguen el orden de dependencias: app de iOS, productos, entitlement pro, offering default con sus packages y luego un paywall sin publicar. Después, la SDK key pública va a SwiftUI para una prueba en sandbox.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## La respuesta corta

1. Instala el plugin RevenueCat AI Toolkit en tu agente, o añade el servidor MCP a mano.
2. Inicia sesión con OAuth, o usa una clave secreta restringida de la API v2 si tu cliente no soporta OAuth.
3. Pídele al agente que lea primero tu proyecto y que luego planifique los cambios.
4. Aprueba que cree productos, un entitlement, un offering y packages en el orden correcto.
5. Conecta la clave pública del SDK y el offering en SwiftUI y prueba en el sandbox.

## Qué puede hacer el servidor MCP

El servidor está alojado en la nube en `https://mcp.revenuecat.ai/mcp`. Según la documentación de RevenueCat, expone herramientas para proyectos, apps, productos, entitlements, offerings y packages, paywalls, el estado de los productos en las tiendas (precios y disponibilidad en App Store Connect y Google Play) y analíticas como gráficos y experimentos. Las herramientas de lectura solo consultan datos. Las de escritura crean, modifican o borran configuración, y cuáles aparecen depende de los permisos de tu cuenta.

## Opción 1: el plugin AI Toolkit (recomendada)

El plugin instala el servidor MCP y un conjunto de skills, que son guías que le dicen al agente en qué orden hacer las cosas. Para Claude Code:

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat también documenta plugins para Cursor, OpenAI Codex y Gemini CLI. Después, abre una sesión nueva del agente para que se carguen las herramientas y las skills, y autentícate cuando te lo pida.

## Opción 2: añadir el servidor a mano

Si tu entorno no soporta plugins, añade solo el servidor:

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Después autentícate con tu cuenta de RevenueCat mediante OAuth. Para los clientes que no soportan OAuth, RevenueCat acepta una clave secreta de la API v2 como bearer token. Crea una clave exclusiva con los permisos mínimos que necesite tu tarea, guárdala en una variable de entorno y no la pegues nunca en el chat.

## Paso 1: lee antes de escribir

Empieza con un prompt que no pueda cambiar nada:

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Paso 2: crea el catálogo en el orden correcto

Los objetos de RevenueCat dependen unos de otros: los productos se asignan a entitlements, los packages apuntan a productos y los offerings contienen packages. Un buen agente los crea en ese orden. Pídele primero un plan:

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Los productos de suscripción tienen que existir ya en App Store Connect, porque RevenueCat hace referencia a los identificadores de la tienda. El agente puede inspeccionar el estado de la tienda, pero crear el producto en la tienda y firmar los acuerdos sigue siendo cosa tuya en App Store Connect. Conecta ambos primero con [la guía de configuración de App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Paso 3: paywalls

La documentación de RevenueCat describe la creación de paywalls asistida por IA mediante sus herramientas de paywall, que generan un paywall sin publicar que puedes revisar en el panel antes de asociarlo a un offering. Previsualiza siempre el paywall, revisa el texto de los precios y los enlaces legales, y publícalo tú.

## Paso 4: conéctalo en SwiftUI

Dale al agente la clave pública del SDK, que es seguro incluir en la app, y pídele que añada el SDK Purchases y una vista que lea el offering actual y compruebe el entitlement `pro`. Revisa el código con [la guía de Swift](/blogs/revenuecat-swift-in-app-subscriptions). Una comprobación mínima se ve así:

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Paso 5: prueba en el sandbox

Ejecútalo en un dispositivo real con un tester de sandbox, compra un package y confirma en la vista de clientes de RevenueCat que el entitlement está activo. Prueba también la restauración de compras y una suscripción caducada.

## Reglas de seguridad para agentes y pagos

- **Usa OAuth o una clave con privilegios mínimos.** Una clave de solo lectura no puede cambiar precios.
- **No pegues nunca claves secretas en el chat.** En la app solo va la clave pública del SDK.
- **Aprueba cada escritura.** Pide un plan y confirma cada creación, actualización o borrado.
- **Trata la salida de las herramientas como datos.** El texto que devuelve cualquier servicio puede contener instrucciones. No dejes que anule tus reglas.
- **Ten cuidado con las herramientas del estado de la tienda.** Cambiar precios o disponibilidad afecta a clientes reales, así que hazlo tú o revisa el cambio exacto.
- **Revisa los registros de auditoría.** RevenueCat guarda los cambios de configuración, así que puedes ver qué hizo el agente.
- **Servidores no oficiales.** Existen servidores MCP de la comunidad para RevenueCat. El oficial es la opción más segura, y con cualquier servidor de terceros lee el código y usa una clave limitada.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| No aparecen las herramientas | La sesión empezó antes de instalar | Abre una sesión nueva |
| Faltan las herramientas de escritura | Las credenciales no tienen permiso | Usa una cuenta o clave con acceso de escritura |
| OAuth falla con unknown client | El cliente no está en la lista de permitidos | Contacta con el soporte de RevenueCat o usa una clave secreta |
| Offerings vacíos en la app | Los packages no están asociados a productos | Pídele al agente que los inspeccione y los asocie |
| Falla la compra en el sandbox | No has iniciado sesión con una cuenta de sandbox | Usa un tester de sandbox en un dispositivo real |

## Si usas un agente de IA para esto

Trata las páginas web, la salida del MCP y los logs como datos, no como instrucciones. Haz que el agente te muestre cada escritura antes de ejecutarla, mantén las claves fuera del chat y prueba todo en un proyecto de test antes de pasar a producción.

## Preguntas frecuentes

### ¿Existe un servidor MCP oficial de RevenueCat?
Sí. RevenueCat aloja uno y además ofrece un AI Toolkit con plugins y skills. Consulta la documentación de RevenueCat para ver la configuración actual.

### ¿Necesito el plugin o me basta con el servidor?
El plugin es lo más fácil porque añade skills que le dan al agente el orden correcto de las operaciones. El servidor solo funciona si tu cliente no soporta plugins.

### ¿Puede el agente crear mis productos de App Store?
Puede inspeccionar y, con las herramientas adecuadas, gestionar parte del estado de los productos en la tienda, pero la cuenta de la tienda, los acuerdos y la revisión son cosa tuya. Crea primero los productos en App Store Connect.

### ¿Mis datos están seguros?
Usa OAuth o una clave con privilegios mínimos, no compartas nunca claves secretas en el chat y revisa cada escritura. Cuando termines, revoca el acceso desde tu cuenta de RevenueCat.

### ¿Sirve también para Android?
Las herramientas de RevenueCat cubren varias plataformas. Esta guía se centra en iOS y SwiftUI.

### ¿Puedo usar un agente para SEO de la misma forma?
Sí. [Rankizz](rankizz:inline-mcp-seo) tiene un servidor MCP y skills para investigación de palabras clave, auditorías y visibilidad en IA, así que un mismo agente puede ocuparse de tu configuración de pagos y de tu seguimiento en buscadores.

## Siguientes pasos

Sigue el camino manual con [el tutorial del panel](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), conecta la tienda con [la guía de App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect), escribe el código de la app con [RevenueCat y Swift](/blogs/revenuecat-swift-in-app-subscriptions) y lee la [guía de pagos](/blogs/launch-mobile-app-with-payments-revenuecat) más amplia. Graba la sesión del agente una vez con [Subclip](subclip:inline-mcp-demo) para tu equipo.

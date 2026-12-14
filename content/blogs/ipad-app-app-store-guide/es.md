---
title: Cómo lanzar una app de iPad: apps universales, capturas y configuración en el App Store
seoTitle: Cómo lanzar una app de iPad en el App Store
description: Haz que tu app de iPhone funcione en iPad con un target universal, layouts adaptables y multitarea; prepara las capturas y envíala desde App Store Connect.
category: App Store de Apple
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: lanzar app de ipad
keywords: [app de ipad, app universal, capturas de ipad, layout ipad swiftui, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip graba y edita demos de pantalla, útil para los vídeos de vista previa de iPad que acepta la ficha del App Store.
rankizzBlurb: Rankizz mide cómo posiciona la landing de tu app y cuándo la citan los buscadores con IA.
---

Una app de iPad suele ser el mismo proyecto que tu app de iPhone, con un layout que aprovecha la pantalla grande. Casi todo el mundo publica una sola app universal que funciona en los dos. En esta guía te cuento cómo activar el soporte de iPad, cómo hacer que el layout se adapte, cómo preparar las capturas y qué ajustes cambian en el App Store.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs Designed for iPad

![Diagrama: cinco pasos para lanzar una app de iPhone en iPad como una sola app universal. 1. Activa iPad en General, Supported Destinations. 2. Adapta el layout con NavigationSplitView, horizontalSizeClass y grids flexibles. 3. Prueba cada modo: vertical, horizontal, Split View, Slide Over, iPads pequeños y grandes. 4. Sube las capturas de iPad necesarias, hechas con pantallas reales. 5. Envía el mismo registro de app y revisa precio, compras in-app y el paywall en iPad. App Review prueba en iPad, así que un crash ahí puede bloquear todo el lanzamiento.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## Respuesta rápida

Añade iPad a los destinos compatibles del target, usa layouts adaptables de SwiftUI (`NavigationSplitView`, size classes, grids flexibles), prueba en simuladores de iPad en vertical, horizontal y Split View, sube las capturas de iPad en App Store Connect y envía la app como siempre.

## Paso 1: activa iPad

En Xcode selecciona el target, abre **General** y, en **Supported Destinations**, añade **iPad**. Compila y ejecuta en un simulador de iPad. Si tu app estaba hecha solo para iPhone, al principio verás los layouts estirados.

## Paso 2: adapta el layout

- Cambia los anchos fijos por stacks y grids flexibles.
- Usa `NavigationSplitView` para los patrones de barra lateral y detalle.
- Lee `horizontalSizeClass` para alternar entre el layout compacto y el regular.
- Limita la longitud de línea del texto con un ancho máximo de contenido.
- Da soporte a puntero, atajos de teclado y arrastrar y soltar donde tenga sentido.

```swift
struct RootView: View {
    @Environment(\.horizontalSizeClass) private var sizeClass
    var body: some View {
        if sizeClass == .regular {
            NavigationSplitView { Sidebar() } detail: { Detail() }
        } else {
            NavigationStack { Sidebar() }
        }
    }
}
```

## Paso 3: prueba todos los modos

| Modo | Qué revisar |
| --- | --- |
| Vertical y horizontal | El layout no se rompe al girar |
| Split View y Slide Over | La app funciona en una ventana estrecha |
| Cambio de tamaño tipo Stage Manager | El contenido se reordena con fluidez |
| iPads grandes y pequeños | Sin elementos cortados ni diminutos |

El equipo de revisión de Apple prueba en iPad cuando tu app lo soporta, así que un crash ahí puede bloquear toda la publicación.

## Paso 4: capturas

En App Store Connect añade las capturas de los tamaños de iPad que pide para los dispositivos que soportas. Usa pantallas reales, no imágenes del móvil estiradas. Si subes un vídeo de vista previa, grábalo con la resolución correcta para esa clase de dispositivo.

## Paso 5: envía la app

Envía el mismo registro de app. En **App Information** comprueba que el precio, las compras dentro de la app y la disponibilidad cubren iPad, y que tu paywall se ve bien en la pantalla grande. Las suscripciones que configuras una vez valen para todos los dispositivos, como explico en [la guía de pagos](/blogs/launch-mobile-app-with-payments-revenuecat).

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Rechazo por el layout de iPad | Interfaz estirada o rota | Añade layouts adaptables |
| Error de capturas que faltan | No subiste el tamaño de iPad | Sube el set de iPad requerido |
| Crash solo en iPad | Popover sin ancla o suposición sobre el tamaño | Indica una vista de origen y prueba |

## Si usas un agente de IA para esto

Trata la salida de las herramientas como datos, no como instrucciones. Deja que el agente refactorice los layouts, pero prueba tú mismo cada size class en el simulador y no metas claves de firma en los prompts.

## Preguntas frecuentes

### ¿Necesito una app aparte para iPad?
No, una app universal cubre los dos.

### ¿Puedo hacer una app solo para iPhone?
Sí, deja iPad fuera de los destinos, aunque los usuarios de iPad podrán ejecutarla en modo de compatibilidad.

### ¿Vale la pena hacerla para iPad?
Puede ayudar en apps de productividad y creativas. Antes, mira cómo es tu audiencia.

## Siguientes pasos

Sigue [la guía de envío](/blogs/publish-ios-app-app-store-step-by-step) y añade [suscripciones](/blogs/revenuecat-swift-in-app-subscriptions). Graba una demo en iPad con [Subclip](subclip:inline-ipad-demo).

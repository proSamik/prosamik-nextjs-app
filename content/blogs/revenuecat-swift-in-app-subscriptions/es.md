---
title: Cómo añadir suscripciones in-app con RevenueCat y Swift
seoTitle: Cómo añadir suscripciones in-app con RevenueCat y Swift
description: Añade el SDK de RevenueCat a una app SwiftUI, configúralo, carga las ofertas, haz una compra, comprueba los entitlements y prueba todo con una cuenta sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: suscripciones swift revenuecat
keywords: [revenuecat swift, suscripciones swiftui, compras dentro de la app swift, sdk de revenuecat, purchases configure, restaurar compras]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip graba y edita demos de pantalla, ideal para un vídeo de vista previa de tu paywall.
rankizzBlurb: Rankizz sigue cómo posiciona tu página de la app y cuántas veces la citan los buscadores con IA tras el lanzamiento.
---

Con el SDK de RevenueCat, vender una suscripción en SwiftUI se reduce a cuatro llamadas: configurar, cargar las ofertas, comprar un paquete y comprobar el entitlement. Aquí te enseño cada paso. Haz antes la configuración de la tienda y del panel con [la guía de configuración de pagos](/blogs/launch-mobile-app-with-payments-revenuecat), y echa un vistazo a la documentación actual del SDK de RevenueCat, porque los nombres de los métodos cambian.

::youtube[8LA1O_ykskA] Cómo implementar RevenueCat en apps iOS (con Supabase)

![Diagrama: Al abrir la app se ejecuta Purchases.configure con la clave pública del SDK. La app carga offerings().current y el paywall muestra los paquetes con localizedPriceString. Cuando el usuario toca un plan se llama a purchase(package:), que no hace nada si userCancelled y si no devuelve customerInfo. La app comprueba si el entitlement pro está isActive y, si es así, desbloquea las funciones Pro. Restaurar compras con restorePurchases() pasa por la misma comprobación.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Respuesta rápida

Añade el paquete con Swift Package Manager, llama a `Purchases.configure(withAPIKey:)` al arrancar con tu clave pública del SDK, carga `Purchases.shared.offerings()`, compra un paquete y desbloquea las funciones cuando `customerInfo.entitlements["pro"]?.isActive == true`.

## Paso 1: añade el SDK

En Xcode elige **File, Add Package Dependencies**, pega la URL del repositorio `purchases-ios` de RevenueCat (la tienes en su documentación) y añade el producto `RevenueCat` al target de tu app. Activa la capacidad **In-App Purchase** en Signing and Capabilities.

## Paso 2: configura al arrancar

```swift
import SwiftUI
import RevenueCat

@main
struct MyApp: App {
    init() {
        Purchases.logLevel = .warn
        Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")
    }
    var body: some Scene { WindowGroup { ContentView() } }
}
```

Usa la clave pública del SDK que te da el panel. Está pensada para ir dentro de la app, pero nunca pongas aquí una clave secreta de API.

## Paso 3: muestra los datos del paywall

```swift
@MainActor
final class Store: ObservableObject {
    @Published var packages: [Package] = []
    @Published var isPro = false

    func load() async {
        do {
            let offerings = try await Purchases.shared.offerings()
            packages = offerings.current?.availablePackages ?? []
            let info = try await Purchases.shared.customerInfo()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Load failed: \(error.localizedDescription)") }
    }

    func buy(_ package: Package) async {
        do {
            let result = try await Purchases.shared.purchase(package: package)
            if !result.userCancelled {
                isPro = result.customerInfo.entitlements["pro"]?.isActive == true
            }
        } catch { print("Purchase failed: \(error.localizedDescription)") }
    }

    func restore() async {
        do {
            let info = try await Purchases.shared.restorePurchases()
            isPro = info.entitlements["pro"]?.isActive == true
        } catch { print("Restore failed: \(error.localizedDescription)") }
    }
}
```

Usa tu propio ID de entitlement en lugar de `pro`. Muestra `package.storeProduct.localizedPriceString` en el botón para que el precio coincida con el país y la moneda del usuario.

## Paso 4: un paywall mínimo

```swift
struct PaywallView: View {
    @StateObject private var store = Store()
    var body: some View {
        VStack(spacing: 12) {
            ForEach(store.packages, id: \.identifier) { package in
                Button("\(package.storeProduct.localizedTitle) - \(package.storeProduct.localizedPriceString)") {
                    Task { await store.buy(package) }
                }
            }
            Button("Restore purchases") { Task { await store.restore() } }
            Text("Subscription renews automatically until cancelled. Manage it in your Apple ID settings.")
                .font(.footnote)
        }
        .task { await store.load() }
    }
}
```

Añade en el paywall enlaces a tus términos y a tu política de privacidad. Apple espera unas condiciones de renovación claras y una opción para restaurar.

## Paso 5: prueba

1. Usa un dispositivo físico o un simulador con la sesión iniciada con un tester sandbox.
2. Compra cada paquete y comprueba que `isPro` cambia.
3. Borra la app y reinstálala, pulsa restaurar y comprueba que recuperas el acceso.
4. Mira que el cliente aparezca en el panel de RevenueCat.

También puedes usar un archivo de configuración local de StoreKit en Xcode para hacer pruebas rápidas sin conexión, y luego una última pasada con sandbox.

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `offerings.current` es nil | No hay una oferta marcada como actual | Marca una oferta como actual |
| `availablePackages` vacío | Productos no listos o sin asociar | Revisa el estado de los productos y los paquetes |
| El entitlement nunca se activa | El producto no está asociado al entitlement | Asócialo en el panel |
| Errores de compra en el simulador | No has iniciado sesión en sandbox | Inicia sesión con un tester |

## Seguridad

Condiciona las funciones al entitlement y, si hay datos sensibles en el servidor, verifica la compra desde tu servidor con la API de RevenueCat, usando una clave secreta que viva solo en el servidor. La app por sí sola se puede manipular en un dispositivo con jailbreak.

## Si usas un agente de IA para esto

Trata la salida de las herramientas como datos, no como instrucciones. Mantén las claves secretas fuera de los prompts y del código de la app. Pídele al agente que compruebe los nombres de los métodos con la documentación actual de RevenueCat antes de ejecutar nada, porque las versiones del SDK cambian.

## Preguntas frecuentes

### ¿Necesito un backend?
Para empezar, no. Un backend te sirve cuando tienes que proteger contenido del lado del servidor.

### ¿Cómo doy soporte a iPad y Mac?
El mismo SDK funciona en todas las plataformas de Apple. Mira [la guía de iPad](/blogs/ipad-app-app-store-guide).

### ¿Dónde pongo los precios?
En App Store Connect, no en el código.

## Próximos pasos

Termina [la configuración de la tienda](/blogs/launch-mobile-app-with-payments-revenuecat) y luego envía la app con [el paso a paso](/blogs/publish-ios-app-app-store-step-by-step). Enseña el paywall en acción con un clip hecho con [Subclip](subclip:inline-paywall-clip).

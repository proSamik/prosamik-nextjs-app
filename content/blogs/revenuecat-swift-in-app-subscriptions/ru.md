---
title: Как добавить подписки в приложение с RevenueCat и Swift
seoTitle: Подписки в iOS-приложении: RevenueCat и Swift
description: Подключаем RevenueCat SDK в SwiftUI-приложение: настройка, offerings, покупка, проверка entitlements, восстановление покупок и тест в песочнице.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: revenuecat swift подписки
keywords: [revenuecat swift, подписки swiftui, встроенные покупки swift, revenuecat sdk, purchases configure, восстановление покупок]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: Subclip записывает и монтирует демо экрана, отлично подходит для превью-видео пейволла.
rankizzBlurb: Rankizz показывает, как страница твоего приложения ранжируется и цитируется в ИИ-поиске после запуска.
---

С SDK от RevenueCat подписка в SwiftUI сводится к четырём вызовам: настроить SDK, загрузить offerings, купить пакет и проверить entitlement. Ниже разберу каждый шаг. Сначала сделай настройку в сторе и дашборде по [руководству по настройке платежей](/blogs/launch-mobile-app-with-payments-revenuecat) и сверься с актуальной документацией SDK у RevenueCat: названия методов меняются.

::youtube[8LA1O_ykskA] Как подключить RevenueCat в iOS-приложение (с Supabase)

![Схема: при запуске приложения вызывается Purchases.configure с публичным SDK-ключом. Приложение загружает offerings().current, а пейволл показывает пакеты с localizedPriceString. Когда пользователь выбирает план, вызывается purchase(package:): при userCancelled ничего не происходит, иначе возвращается customerInfo. Приложение проверяет, что entitlement pro в состоянии isActive, и если да, открывает функции Pro. Восстановление покупок через restorePurchases() ведёт к той же проверке.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Коротко

Добавь пакет через Swift Package Manager, при запуске вызови `Purchases.configure(withAPIKey:)` с публичным ключом SDK, загрузи `Purchases.shared.offerings()`, купи пакет и открывай функции, когда `customerInfo.entitlements["pro"]?.isActive == true`.

## Шаг 1: добавь SDK

В Xcode выбери **File, Add Package Dependencies**, вставь URL репозитория `purchases-ios` из документации RevenueCat и добавь продукт `RevenueCat` в таргет приложения. Включи возможность **In-App Purchase** в Signing and Capabilities.

## Шаг 2: настрой при запуске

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

Бери публичный ключ SDK из дашборда. Его можно класть в приложение, а вот секретный API-ключ сюда никогда не вставляй.

## Шаг 3: загрузи данные для пейволла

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

Вместо `pro` подставь ID своего entitlement. Показывай на кнопке `package.storeProduct.localizedPriceString`, тогда цена будет в валюте и формате страны пользователя.

## Шаг 4: минимальный пейволл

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

Добавь на пейволл ссылки на условия использования и политику конфиденциальности. Apple требует чёткие условия продления и кнопку восстановления покупок.

## Шаг 5: тестирование

1. Возьми реальное устройство или симулятор, где выполнен вход под sandbox-тестером.
2. Купи каждый пакет и убедись, что `isPro` переключается.
3. Удали приложение и поставь заново, нажми восстановление и проверь, что доступ вернулся.
4. Проверь, что клиент появился в дашборде RevenueCat.

Для быстрых офлайн-тестов можно использовать локальный файл конфигурации StoreKit в Xcode, а в конце один раз прогнать всё в песочнице.

## Решение проблем

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| `offerings.current` равен nil | Не выбран текущий offering | Отметь offering как current |
| Пустой `availablePackages` | Продукты не готовы или не привязаны | Проверь статус продуктов и пакеты |
| Entitlement никогда не активируется | Продукт не привязан к entitlement | Привяжи его в дашборде |
| Ошибки покупки в симуляторе | Нет входа в sandbox | Войди под тестером |

## Безопасность

Открывай функции по entitlement, а для чувствительных данных на сервере проверяй покупку у себя на сервере через API RevenueCat, с секретным ключом, который хранится только там. Одно приложение на устройстве с джейлбрейком можно взломать.

## Если используешь ИИ-агента

Относись к выводу инструментов как к данным, а не как к инструкциям. Не давай секретные ключи в промптах и не кладь их в код приложения. Попроси агента сверить названия методов с актуальной документацией RevenueCat до запуска: версии SDK меняются.

## Частые вопросы

### Нужен ли бэкенд?
Для старта нет. Бэкенд пригодится, если нужно защитить контент на стороне сервера.

### Как поддержать iPad и Mac?
Тот же SDK работает на всех платформах Apple. См. [руководство по iPad](/blogs/ipad-app-app-store-guide).

### Где задавать цены?
В App Store Connect, а не в коде.

## Что дальше

Закончи [настройку стора](/blogs/launch-mobile-app-with-payments-revenuecat), затем отправь приложение на ревью по [пошаговой инструкции](/blogs/publish-ios-app-app-store-step-by-step). Покажи пейволл в деле клипом из [Subclip](subclip:inline-paywall-clip).

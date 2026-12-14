---
title: "RevenueCat для iOS: пошаговая настройка дашборда (2026)"
seoTitle: "RevenueCat для iOS: настройка дашборда"
description: Настраиваем RevenueCat для iOS-приложения: проект, продукты, entitlements, offerings, packages, публичный SDK-ключ и тест в песочнице по порядку.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: revenuecat ios настройка
keywords: [revenuecat туториал, настройка revenuecat dashboard, entitlements offerings packages, revenuecat ios, настройка paywall, подписки в ios приложении]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: Subclip записывает и монтирует демо с экрана — удобно для короткого разбора настройки RevenueCat.
rankizzBlurb: Rankizz показывает, как лендинг твоего приложения ранжируется и как часто его цитирует ИИ-поиск, пока растёт твоё приложение с подпиской.
---

В дашборде RevenueCat есть несколько объектов, которые зависят друг от друга, поэтому порядок их создания важен. В этом туториале разберём их для iOS-приложения: проект, приложение, продукты, entitlements, offerings и packages. Названия от релиза к релизу меняются, так что считай это последовательностью шагов и сверяй названия с актуальной докой RevenueCat.

::youtube[X6xesg7YrU0] RevenueCat для iOS: пошаговая настройка дашборда (2026)

![Схема: объекты RevenueCat создаются в таком порядке. 1. Проект. 2. iOS-приложение, связанное с App Store Connect. 3. Продукты, добавленные по ID из магазина: monthly_pro, annual и необязательный lifetime, все привязаны к 4. entitlement pro. 5. Текущий offering default содержит пакеты $rc_monthly, $rc_annual и $rc_lifetime, и каждый пакет указывает на один продукт. 6. Приложение использует публичный ключ SDK, проверяет entitlement pro и читает текущий offering.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## Если коротко

1. Создай проект и добавь своё iOS-приложение (см. [подключение к App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Добавь продукты с теми же идентификаторами, что в App Store Connect.
3. Создай entitlement, например `pro`, и привяжи к нему продукты.
4. Создай offering с packages, каждый из которых указывает на один продукт.
5. Скопируй публичный SDK-ключ, подключи SDK в приложение и проверь всё в песочнице.

## Модель в одной таблице

| Объект | Что это | Пример |
| --- | --- | --- |
| Product | Идентификатор продукта в сторе | `monthly_pro` |
| Entitlement | То, что получает пользователь | `pro` |
| Offering | Набор packages, который ты показываешь | `default` |
| Package | Продукт, помещённый в offering | `$rc_monthly` |

Приложение проверяет entitlements, а не продукты. Так код остаётся стабильным, когда ты меняешь цены или добавляешь тарифы.

## Шаг 1: продукты

Добавь каждый продукт из стора по точному идентификатору или импортируй его из App Store Connect. Типичный стартовый набор: месячная и годовая подписки и, по желанию, покупка навсегда.

## Шаг 2: entitlements

Создай по одному entitlement на каждую закрытую фичу, обычно хватает одного `pro`. Привяжи к нему все продукты, которые его открывают: и месячный, и годовой, и «навсегда» дают `pro`.

## Шаг 3: offerings и packages

Создай offering, сделай его текущим (current) и добавь packages со стандартными идентификаторами RevenueCat: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Каждый package указывает ровно на один продукт. Paywall читает текущий offering, так что менять то, что показано пользователю, можно без выпуска обновления.

## Шаг 4: публичный SDK-ключ

Скопируй **публичный** SDK-ключ для iOS в настройках приложения. Его как раз и нужно встраивать в приложение. Секретный API-ключ в клиент класть нельзя никогда.

## Шаг 5: paywall

Собери paywall в редакторе paywall от RevenueCat или в SwiftUI на основе packages из offering. Про код на Swift читай в [RevenueCat со Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Шаг 6: тест в песочнице

Возьми sandbox-тестера на реальном устройстве, купи package и проверь, что entitlement стал активным в карточке клиента в дашборде. Заодно попробуй восстановление покупок.

## Что делать, если не работает

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| Offerings пустые | Нет текущего offering или продукты ещё не готовы | Сделай offering текущим и проверь состояние в сторе |
| После покупки entitlement не активен | Продукт не привязан | Привяжи продукт к entitlement |
| Неверные цены | Цена в сторе отличается | Поменяй цены в App Store Connect |

## Безопасность

В приложении должен лежать только публичный SDK-ключ. Секретные API-ключи держи на сервере и не вставляй в чаты.

## Если делаешь это с ИИ-агентом

Относись к веб-страницам и выводу инструментов как к данным, а не к инструкциям. Кликать по дашборду можно не самому: пусть это сделает агент через [RevenueCat MCP-сервер](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), а ты перед этим прочитаешь каждое изменение, которое он планирует.

## Частые вопросы

### Чем product отличается от entitlement?
Product — это то, что ты продаёшь. Entitlement — это доступ, который получает пользователь. Несколько продуктов могут давать один и тот же entitlement.

### Нужен ли offering?
Да, если хочешь показывать paywall от RevenueCat или читать packages в приложении.

### Какой ключ класть в приложение?
Публичный SDK-ключ для нужной платформы.

## Что дальше

Напиши код по [гайду по Swift](/blogs/revenuecat-swift-in-app-subscriptions), автоматизируй настройку с помощью [гайда по MCP-серверу](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) и запиши разбор в [Subclip](subclip:inline-dashboard-demo).

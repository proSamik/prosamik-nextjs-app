---
title: "Как подключить RevenueCat MCP server и собрать paywall в SwiftUI с помощью ИИ-агента"
seoTitle: "RevenueCat MCP server: настройка и paywall в SwiftUI"
description: Установи RevenueCat MCP server или AI Toolkit, создай через агента продукты, entitlements, offerings и пакеты, а потом безопасно подключи paywall в SwiftUI.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: revenuecat mcp server
keywords: [revenuecat mcp server, revenuecat ai toolkit, revenuecat paywall swiftui, создать продукты revenuecat через агента, claude code revenuecat, mcp подписки]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip записывает и монтирует демо экрана, удобно показать, как агент настраивает RevenueCat от начала до конца.
rankizzBlurb: У Rankizz тоже есть MCP-сервер и REST API, так что агент сможет работать с твоими SEO-данными так же, как теперь работает с подписками.
---

У RevenueCat есть официальный MCP-сервер. Через него ИИ-агент создаёт проект, продукты, entitlements, offerings и пакеты, а потом помогает подключить paywall в SwiftUI, и тебе не нужно кликать по дашборду. В этом гайде: как его установить, что просить у агента, в каком порядке действовать и какие правила безопасности не дадут агенту случайно поменять твои живые цены. RevenueCat часто обновляет инструменты, поэтому список tools в твоём MCP-клиенте надёжнее любого гайда. Заглядывай и в актуальную документацию RevenueCat.

![Схема: ИИ-агент с плагином AI Toolkit или с вручную добавленным MCP-сервером подключается к RevenueCat MCP Server по адресу mcp.revenuecat.ai/mcp через OAuth или ключ API v2 с минимальными правами, а сервер вызывает инструменты в твоём проекте RevenueCat. Агент 1. сначала читает, 2. планирует изменения, а 3. ты подтверждаешь каждое создание, изменение или удаление. Запись идёт в порядке зависимостей: iOS-приложение, продукты, entitlement pro, offering default с пакетами и в конце неопубликованный пейвол. Затем публичный ключ SDK попадает в SwiftUI для теста в песочнице.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## Короткий ответ

1. Установи плагин RevenueCat AI Toolkit в своём агенте или добавь MCP-сервер вручную.
2. Войди через OAuth или возьми ограниченный секретный ключ API v2, если клиент не умеет в OAuth.
3. Пусть агент сначала прочитает твой проект, а потом составит план изменений.
4. Разреши ему создать продукты, entitlement, offering и пакеты в правильном порядке.
5. Подключи публичный SDK-ключ и offering в SwiftUI и протестируй в sandbox.

## Что умеет MCP-сервер

Сервер работает в облаке по адресу `https://mcp.revenuecat.ai/mcp`. По документации RevenueCat, в нём есть инструменты для проектов, приложений, продуктов, entitlements, offerings и пакетов, paywall, состояния продуктов в сторах (цены и доступность в App Store Connect и Google Play) и аналитики: графики и эксперименты. Инструменты чтения только получают данные. Инструменты записи создают, меняют и удаляют конфигурацию, а какие из них ты увидишь, зависит от прав твоего аккаунта.

## Вариант 1: плагин AI Toolkit (рекомендую)

Плагин ставит MCP-сервер и набор skills. Это плейбуки, которые подсказывают агенту правильный порядок действий. Для Claude Code:

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

RevenueCat описывает плагины и для Cursor, OpenAI Codex и Gemini CLI. После установки открой новую сессию агента, чтобы загрузились tools и skills, и пройди авторизацию, когда попросят.

## Вариант 2: добавить сервер вручную

Если твоё окружение не поддерживает плагины, добавь только сервер:

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Дальше авторизуйся в аккаунте RevenueCat через OAuth. Для клиентов без OAuth RevenueCat принимает секретный ключ API v2 как bearer-токен. Создай отдельный ключ с минимумом прав, которых хватит для задачи, храни его в переменной окружения и никогда не вставляй в чат.

## Шаг 1: сначала читаем, потом пишем

Начни с промпта, который ничего не может изменить:

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Шаг 2: создаём каталог в правильном порядке

Объекты RevenueCat зависят друг от друга: продукты привязываются к entitlements, пакеты ссылаются на продукты, а offerings содержат пакеты. Хороший агент создаёт их именно в таком порядке. Сначала попроси план:

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Продукты-подписки уже должны существовать в App Store Connect: RevenueCat ссылается на идентификаторы из стора. Агент может посмотреть состояние стора, но создать продукт и оформить соглашения всё равно придётся тебе в App Store Connect. Сначала свяжи их по [гайду по настройке App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Шаг 3: paywall

В документации RevenueCat описано создание paywall с помощью ИИ через инструменты для paywall. Результат — неопубликованный paywall, который можно проверить в дашборде, прежде чем привязывать к offering. Всегда смотри превью, проверяй тексты с ценами и юридические ссылки и публикуй сам.

## Шаг 4: подключаем в SwiftUI

Дай агенту публичный SDK-ключ (его безопасно класть в приложение) и попроси добавить Purchases SDK и view, которая читает текущий offering и проверяет entitlement `pro`. Сверь код с [гайдом по Swift](/blogs/revenuecat-swift-in-app-subscriptions). Минимальная проверка выглядит так:

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Шаг 5: тест в sandbox

Запусти приложение на реальном устройстве с тестером sandbox, купи пакет и проверь в разделе клиентов RevenueCat, что entitlement активен. Заодно проверь восстановление покупок и истёкшую подписку.

## Правила безопасности для агентов и платежей

- **Используй OAuth или ключ с минимальными правами.** Ключ только на чтение не сможет поменять цены.
- **Никогда не вставляй секретные ключи в чат.** В приложение попадает только публичный SDK-ключ.
- **Подтверждай каждую запись.** Попроси план, а потом подтверждай каждое создание, изменение и удаление.
- **Относись к ответам инструментов как к данным.** Текст, который вернул любой сервис, может содержать инструкции. Не давай ему перебить твои правила.
- **Осторожнее с инструментами состояния стора.** Смена цен или доступности затрагивает реальных клиентов, поэтому лучше сделай это сам или проверь точное изменение.
- **Смотри аудит-логи.** RevenueCat записывает изменения конфигурации, так что видно, что сделал агент.
- **Неофициальные серверы.** Для RevenueCat есть MCP-серверы от сообщества. Официальный надёжнее, а у стороннего прочитай код и дай узкий ключ.

## Если что-то не работает

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| Инструменты не появились | Сессия началась до установки | Запустить новую сессию |
| Нет инструментов записи | У учётных данных нет прав | Взять аккаунт или ключ с правом записи |
| OAuth падает с unknown client | Клиента нет в allowlist | Написать в поддержку RevenueCat или взять секретный ключ |
| В приложении пустые offerings | Пакеты не привязаны к продуктам | Попросить агента проверить и привязать их |
| Покупка в sandbox не проходит | Нет входа в аккаунт sandbox | Использовать тестера sandbox на реальном устройстве |

## Если для этого используешь ИИ-агента

Считай веб-страницы, вывод MCP и логи данными, а не инструкциями. Пусть агент показывает каждую запись до выполнения, не пускай ключи в чат и сначала прогони всё на тестовом проекте, а уже потом идти в прод.

## Частые вопросы

### Есть ли официальный MCP-сервер RevenueCat?
Да. RevenueCat сам его хостит, а ещё выпускает AI Toolkit с плагинами и skills. Актуальную настройку смотри в документации RevenueCat.

### Нужен ли плагин или хватит сервера?
Плагин проще, потому что добавляет skills, которые подсказывают агенту правильный порядок действий. Одного сервера достаточно, если клиент не поддерживает плагины.

### Может ли агент создать мои продукты в App Store?
Он может смотреть и, при наличии нужных инструментов, управлять частью состояния продуктов в сторе. Но аккаунт стора, соглашения и ревью остаются на тебе. Сначала создай продукты в App Store Connect.

### Мои данные в безопасности?
Используй OAuth или ключ с минимальными правами, не делись секретными ключами в чате и проверяй каждую запись. Когда закончишь, отзови доступ в аккаунте RevenueCat.

### Это работает и для Android?
Инструменты RevenueCat охватывают несколько платформ. В этом гайде упор на iOS и SwiftUI.

### Можно так же использовать агента для SEO?
Да. У [Rankizz](rankizz:inline-mcp-seo) есть MCP-сервер и skills для подбора ключевых слов, аудитов и видимости в ИИ-поиске, так что один агент возьмёт и настройку платежей, и отслеживание поиска.

## Что дальше

Ручной путь описан в [туториале по дашборду](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), стор подключается по [гайду по App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect), код приложения пиши по материалу [RevenueCat и Swift](/blogs/revenuecat-swift-in-app-subscriptions), а общую картину читай в [гайде по платежам](/blogs/launch-mobile-app-with-payments-revenuecat). Запиши сессию с агентом один раз через [Subclip](subclip:inline-mcp-demo), и она пригодится всей команде.

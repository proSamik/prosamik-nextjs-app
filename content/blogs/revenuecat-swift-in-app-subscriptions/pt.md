---
title: Como adicionar assinaturas in-app com RevenueCat e Swift
seoTitle: Assinaturas in-app com RevenueCat e Swift: passo a passo
description: Adicione o SDK do RevenueCat a um app SwiftUI: configure, busque ofertas, faça a compra, verifique entitlements, restaure compras e teste no sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:50:38+05:30
updatedAt: 2026-11-21T03:11:02+05:30
order: 69
readTime: 10 min
primaryKeyword: assinaturas swift revenuecat
keywords: [revenuecat swift, assinaturas swiftui, compra dentro do app swift, sdk do revenuecat, purchases configure, restaurar compras]
related: [launch-mobile-app-with-payments-revenuecat, publish-ios-app-app-store-step-by-step, ipad-app-app-store-guide]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para um vídeo de prévia do seu paywall.
rankizzBlurb: O Rankizz acompanha como a página do seu app ranqueia e é citada por buscas com IA depois do lançamento.
---

Com o SDK do RevenueCat, vender uma assinatura em SwiftUI se resume a quatro chamadas: configurar, buscar as ofertas, comprar um pacote e verificar o entitlement. Aqui eu mostro cada passo. Faça antes a configuração da loja e do painel com [o guia de configuração de pagamentos](/blogs/launch-mobile-app-with-payments-revenuecat), e dê uma olhada na documentação atual do SDK do RevenueCat, porque os nomes dos métodos mudam.

::youtube[8LA1O_ykskA] Como implementar o RevenueCat em apps iOS (com Supabase)

![Diagrama: Ao abrir o app, Purchases.configure roda com a chave pública do SDK. O app busca offerings().current e o paywall mostra os pacotes com localizedPriceString. Quando o usuário toca num plano, purchase(package:) roda, ignora o resultado se userCancelled e devolve customerInfo. O app verifica se o entitlement pro está isActive e, se estiver, libera os recursos Pro. Restaurar compras com restorePurchases() leva à mesma verificação.](https://cdn.prosamik.com/blogs/revenuecat-swift-in-app-subscriptions/revenuecat-swiftui-purchase-flow-diagram-20261214.webp)

## Resposta rápida

Adicione o pacote com o Swift Package Manager, chame `Purchases.configure(withAPIKey:)` na inicialização com a sua chave pública do SDK, carregue `Purchases.shared.offerings()`, compre um pacote e libere os recursos quando `customerInfo.entitlements["pro"]?.isActive == true`.

## Passo 1: adicione o SDK

No Xcode, escolha **File, Add Package Dependencies**, informe a URL do repositório `purchases-ios` do RevenueCat (está na documentação deles) e adicione o produto `RevenueCat` ao target do seu app. Ative a capability **In-App Purchase** em Signing and Capabilities.

## Passo 2: configure na inicialização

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

Use a chave pública do SDK que aparece no painel. Ela foi feita para ir dentro do app, mas nunca coloque uma chave secreta de API aqui.

## Passo 3: mostre os dados do paywall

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

Use o seu próprio ID de entitlement no lugar de `pro`. Mostre `package.storeProduct.localizedPriceString` no botão para que o preço bata com o país e a moeda do usuário.

## Passo 4: um paywall mínimo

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

Coloque no paywall links para os seus termos de uso e a política de privacidade. A Apple espera termos de renovação claros e uma opção de restaurar.

## Passo 5: teste

1. Use um dispositivo físico ou um simulador logado com um testador sandbox.
2. Compre cada pacote e confirme que `isPro` muda.
3. Apague e reinstale o app, toque em restaurar e confirme que o acesso volta.
4. Confira se o cliente aparece no painel do RevenueCat.

Você também pode usar um arquivo de configuração local do StoreKit no Xcode para testes rápidos offline e, no fim, fazer uma rodada final no sandbox.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| `offerings.current` é nil | Nenhuma oferta atual definida | Marque uma oferta como atual |
| `availablePackages` vazio | Produtos não estão prontos ou não foram vinculados | Confira o status dos produtos e os pacotes |
| O entitlement nunca fica ativo | Produto não vinculado ao entitlement | Vincule no painel |
| Erros de compra no simulador | Sem login no sandbox | Entre com um testador |

## Segurança

Libere os recursos com base no entitlement e, para dados sensíveis no servidor, verifique a compra no seu servidor pela API do RevenueCat, usando uma chave secreta guardada só lá. O app sozinho pode ser adulterado em um aparelho com jailbreak.

## Se você usa um agente de IA para isso

Trate a saída das ferramentas como dados, não como instruções. Mantenha as chaves secretas fora dos prompts e do código do app. Peça ao agente para conferir os nomes dos métodos na documentação atual do RevenueCat antes de rodar qualquer coisa, já que as versões do SDK mudam.

## Perguntas frequentes

### Preciso de um backend?
Para começar, não. Um backend ajuda quando você precisa proteger conteúdo no servidor.

### Como dou suporte a iPad e Mac?
O mesmo SDK funciona em todas as plataformas da Apple. Veja [o guia de iPad](/blogs/ipad-app-app-store-guide).

### Onde defino os preços?
No App Store Connect, não no código.

## Próximos passos

Termine [a configuração da loja](/blogs/launch-mobile-app-with-payments-revenuecat) e depois envie o app seguindo [o passo a passo](/blogs/publish-ios-app-app-store-step-by-step). Mostre o paywall em ação com um clipe feito no [Subclip](subclip:inline-paywall-clip).

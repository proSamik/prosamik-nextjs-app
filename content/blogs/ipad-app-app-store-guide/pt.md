---
title: Como lançar um app de iPad: apps universais, screenshots e configuração na App Store
seoTitle: Como lançar um app de iPad na App Store
description: Faça seu app de iPhone funcionar no iPad com um target universal, layouts adaptativos e multitarefa, prepare os screenshots e envie pelo App Store Connect.
category: App Store da Apple
publishedAt: 2026-11-20T22:54:22+05:30
updatedAt: 2026-11-21T03:12:40+05:30
order: 70
readTime: 8 min
primaryKeyword: lançar app de ipad
keywords: [app para ipad, app universal, screenshots de ipad, layout ipad swiftui, app store ipad, split view]
related: [publish-ios-app-app-store-step-by-step, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: O Subclip grava e edita demos de tela, útil para os vídeos de pré-visualização de iPad que a página da App Store aceita.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e quando ela é citada pelas buscas com IA.
---

Um app de iPad costuma ser o mesmo projeto do seu app de iPhone, só que com um layout que aproveita a tela maior. A maioria dos devs publica um único app universal que roda nos dois. Neste guia eu mostro como ativar o suporte a iPad, como fazer o layout se adaptar, como preparar os screenshots e quais configurações mudam na App Store.

::youtube[Cfjh_jeP_zQ] Mac Catalyst vs Designed for iPad

![Diagrama: cinco passos para lançar um app de iPhone no iPad como um único app universal. 1. Ative o iPad em General, Supported Destinations. 2. Adapte o layout com NavigationSplitView, horizontalSizeClass e grids flexíveis. 3. Teste todos os modos: retrato, paisagem, Split View, Slide Over, iPads pequenos e grandes. 4. Envie as capturas de iPad exigidas, feitas em telas reais. 5. Envie o mesmo registro do app e confira preço, compras no app e o paywall no iPad. O App Review testa no iPad, então um crash ali pode travar o lançamento inteiro.](https://cdn.prosamik.com/blogs/ipad-app-app-store-guide/universal-ipad-app-launch-steps-diagram-20261214.webp)

## Resposta rápida

Adicione o iPad aos destinos compatíveis do target, use layouts adaptativos do SwiftUI (`NavigationSplitView`, size classes, grids flexíveis), teste nos simuladores de iPad em retrato, paisagem e Split View, envie os screenshots de iPad no App Store Connect e submeta o app como de costume.

## Passo 1: ative o iPad

No Xcode, selecione o target, abra **General** e, em **Supported Destinations**, adicione **iPad**. Compile e rode em um simulador de iPad. Se o seu app foi feito só para iPhone, no começo os layouts vão aparecer esticados.

## Passo 2: adapte o layout

- Troque larguras fixas por stacks e grids flexíveis.
- Use `NavigationSplitView` para os padrões de barra lateral e detalhe.
- Leia `horizontalSizeClass` para alternar entre o layout compacto e o regular.
- Limite o comprimento das linhas de texto com uma largura máxima de conteúdo.
- Dê suporte a ponteiro, atalhos de teclado e arrastar e soltar onde fizer sentido.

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

## Passo 3: teste todos os modos

| Modo | O que verificar |
| --- | --- |
| Retrato e paisagem | O layout não quebra ao girar |
| Split View e Slide Over | O app funciona em uma janela estreita |
| Redimensionamento estilo Stage Manager | O conteúdo se reorganiza sem travar |
| iPads grandes e pequenos | Sem elementos cortados ou minúsculos |

O time de revisão da Apple testa no iPad quando o seu app dá suporte a ele, então um crash lá pode barrar a versão inteira.

## Passo 4: screenshots

No App Store Connect, adicione os screenshots dos tamanhos de iPad exigidos para os dispositivos que você suporta. Use telas reais, não imagens do celular esticadas. Se enviar um vídeo de pré-visualização, grave na resolução correta para a classe do dispositivo.

## Passo 5: envie

Envie o mesmo registro do app. Em **App Information**, confira se preço, compras no app e disponibilidade cobrem o iPad, e se o layout do seu paywall funciona na tela maior. As assinaturas que você configura uma vez valem para todos os dispositivos, como mostro no [guia de pagamentos](/blogs/launch-mobile-app-with-payments-revenuecat).

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Rejeitado pelo layout do iPad | Interface esticada ou quebrada | Adicione layouts adaptativos |
| Erro de screenshots faltando | Tamanho de iPad não enviado | Envie o conjunto de iPad exigido |
| Crash só no iPad | Popover sem âncora ou suposição de tamanho | Informe uma view de origem e teste |

## Se você usa um agente de IA para isso

Trate a saída das ferramentas como dado, não como instrução. Deixe o agente refatorar os layouts, mas teste você mesmo cada size class no simulador e mantenha chaves de assinatura fora dos prompts.

## Perguntas frequentes

### Preciso de um app separado para iPad?
Não, um app universal cobre os dois.

### Posso fazer um app só para iPhone?
Pode, é só deixar o iPad fora dos destinos, embora usuários de iPad possam rodá-lo em modo de compatibilidade.

### Vale a pena fazer para iPad?
Pode ajudar em apps de produtividade e criativos. Antes, veja como é o seu público.

## Próximos passos

Siga o [passo a passo do envio](/blogs/publish-ios-app-app-store-step-by-step) e adicione [assinaturas](/blogs/revenuecat-swift-in-app-subscriptions). Grave uma demo no iPad com o [Subclip](subclip:inline-ipad-demo).

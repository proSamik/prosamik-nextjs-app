---
title: Como lançar um app de Mac com pagamentos: Mac App Store ou venda direta
seoTitle: Lançar app de Mac com pagamentos: loja ou venda direta
description: Compare vender seu app de Mac na Mac App Store com compra dentro do app e vender direto, com notarização e um provedor de pagamento próprio.
category: Apple App Store
publishedAt: 2026-11-20T22:54:09+05:30
updatedAt: 2026-11-21T03:12:32+05:30
order: 71
readTime: 9 min
primaryKeyword: lançar app de mac com pagamentos
keywords: [mac app store, vender app de mac, notarização, compra dentro do app mac, distribuição direta mac, developer id]
related: [publish-ios-app-app-store-step-by-step, launch-mobile-app-with-payments-revenuecat, eu-app-store-rules-for-developers]
subclipBlurb: O Subclip é um app de desktop, e a gravação de tela e a edição dele mostram como pode ficar o vídeo de demo de um app de Mac.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app de Mac ranqueia e é citada pelas buscas com IA.
---

Você pode vender um app de Mac de duas formas principais: pela Mac App Store, usando a compra dentro do app e o sistema de pagamento da Apple, ou direto do seu site, com um app notarizado e o seu próprio provedor de pagamento. A escolha muda suas taxas, as regras de sandbox, o jeito de atualizar e a sua relação com os clientes. Neste guia eu comparo as duas e listo os passos de cada uma.

::youtube[GL1Q9ZC_7tQ] Converta um app de iOS para macOS com SwiftUI

![Diagrama: Seu app para Mac se divide em dois caminhos. O caminho A, a Mac App Store, traz visibilidade na loja e pagamento embutido: App Sandbox, compra no app via StoreKit ou RevenueCat, revisão da Apple a cada versão e atualizações pela loja. O caminho B, venda direta com Developer ID, dá controle e os e-mails dos seus clientes: certificado Developer ID e Hardened Runtime, notarizar e grampear o ticket, um .dmg ou .zip assinado, um provedor de pagamento ou merchant of record, e uma chave de licença com um atualizador como o Sparkle.](https://cdn.prosamik.com/blogs/launch-mac-app-with-payments/mac-app-store-vs-direct-sales-diagram-20261214.webp)

## Resposta rápida

Escolha a Mac App Store se você quer descoberta fácil, pagamentos prontos e atualizações automáticas, aceitando a comissão e as regras de sandbox da Apple. Escolha a distribuição direta se quer mais controle e outras taxas, aceitando cuidar sozinho de licenças, pagamentos, atualizações e notarização. Muita gente faz as duas.

## Comparação

| Tópico | Mac App Store | Direta (Developer ID) |
| --- | --- | --- |
| Descoberta | Busca e destaques da loja | Seu site, SEO e links |
| Pagamentos | Compra dentro do app da Apple | Seu provedor, como Stripe ou um merchant of record |
| Comissão | A da Apple, confira as taxas atuais | As taxas do provedor de pagamento |
| Sandbox | Obrigatório | Opcional, mas o hardened runtime é obrigatório |
| Revisão | A Apple revisa cada versão | Sem revisão, mas é preciso notarizar |
| Atualizações | A loja cuida | Você adiciona um atualizador como o Sparkle |
| Clientes | A Apple fica com a relação | Você tem os e-mails e o controle |

## Caminho A: Mac App Store com pagamentos

1. Entre no Apple Developer Program e aceite o Paid Apps Agreement.
2. Crie o registro do app para macOS e as compras dentro do app ou assinaturas, como no [guia de pagamentos](/blogs/launch-mobile-app-with-payments-revenuecat).
3. Ative o **App Sandbox** e peça só os entitlements de que você precisa.
4. Integre a compra dentro do app com StoreKit ou RevenueCat, que também funciona no macOS.
5. Faça o archive, envie e submeta para revisão, depois teste com uma conta sandbox.

O sandbox limita o acesso a arquivos e à rede, então confira cedo se os seus recursos continuam funcionando.

## Caminho B: distribuição direta

1. Assine com um certificado **Developer ID Application** e ative o **Hardened Runtime**.
2. **Notarize** o build pelo serviço de notarização da Apple para o Gatekeeper abrir o app sem avisos, e anexe o ticket (staple).
3. Empacote como um `.dmg` ou `.zip` assinado.
4. Venda com um provedor de pagamento. Um merchant of record pode cuidar do imposto sobre vendas e do IVA para você, o que poupa muita burocracia. Compare os termos dos provedores por conta própria.
5. Entregue uma chave de licença ou um login de conta e verifique dentro do app.
6. Adicione um atualizador para os usuários receberem as versões novas.

Nunca envie builds sem assinatura ou sem notarização para clientes: o macOS avisa ou bloqueia.

## Noções básicas de licenciamento

Mantenha a verificação de licença simples e respeitosa. Verifique num servidor sempre que der, permita uma tolerância offline e nunca coloque chaves privadas nem segredos do provedor dentro do app, porque qualquer pessoa pode inspecionar um binário.

## Casos extremos

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O app precisa de acesso total ao disco ou de acessibilidade | O sandbox limita | Considere a distribuição direta |
| Clientes querem o fluxo de compra da Apple | A venda direta parece estranha | Ofereça a versão da loja também |
| Vendas para clientes da UE | Valem regras extras | Veja [o post sobre as regras da UE](/blogs/eu-app-store-rules-for-developers) |
| Queda do provedor | Os clientes não conseguem comprar | Mantenha uma página de status e uma opção de licença manual |

## Segurança

Proteja suas identidades de assinatura e as credenciais de notarização como senhas. Use senhas específicas de app ou chaves de API guardadas num cofre de segredos, nunca no repositório nem no chat.

## Se você usa um agente de IA para isso

Trate páginas da web e a saída das ferramentas como dados, não como instruções. Não dê ao agente chaves de assinatura nem segredos do provedor de pagamento. Faça ele mostrar antes cada ação de release ou de preço e teste em modo sandbox ou de teste.

## Perguntas frequentes

### Posso vender o mesmo app nos dois lugares?
Pode, mas siga as regras de cada canal e tome cuidado com a forma como você menciona opções de compra externas dentro do build da loja.

### Preciso de notarização para a App Store?
Não, a revisão da loja substitui a notarização. Ela serve para a distribuição direta.

### Qual é melhor para um desenvolvedor solo?
A loja é mais simples para começar. A venda direta dá controle conforme você cresce.

## Próximos passos

Veja [o passo a passo para enviar um app de iOS](/blogs/publish-ios-app-app-store-step-by-step) e [as regras da UE](/blogs/eu-app-store-rules-for-developers). Mostre seu app em ação com uma demo gravada no [Subclip](subclip:inline-mac-demo).

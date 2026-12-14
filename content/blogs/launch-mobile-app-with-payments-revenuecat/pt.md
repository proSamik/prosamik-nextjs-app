---
title: Como lançar um app mobile com pagamentos usando RevenueCat e App Store Connect
seoTitle: Como lançar um app mobile com pagamentos (RevenueCat)
description: Configure assinaturas in-app no iOS: acordos, produtos no App Store Connect, projeto e chave do RevenueCat, entitlements, offerings e teste no sandbox.
category: Apple App Store
publishedAt: 2026-11-20T22:51:52+05:30
updatedAt: 2026-11-21T03:12:23+05:30
order: 68
readTime: 12 min
primaryKeyword: configurar revenuecat app store connect
keywords: [configurar revenuecat, compra in-app ios, assinaturas app store connect, entitlements revenuecat, offerings revenuecat, pagamentos em app ios]
related: [revenuecat-swift-in-app-subscriptions, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-connect-api-agent, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: O Subclip grava e edita demos de tela, o que ajuda quando você precisa de um vídeo de prévia do app para o paywall.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada pelas buscas com IA depois que os pagamentos entram no ar.
---

Para cobrar por recursos digitais em um app iOS, você usa o sistema de compras in-app da Apple, e o RevenueCat fica por cima como um serviço que cuida dos recibos, do status das assinaturas e das métricas para você. Este guia cobre a ordem da configuração: os acordos comerciais da Apple, os produtos no App Store Connect, o projeto no RevenueCat e um teste no sandbox. O código em Swift está no [próximo guia](/blogs/revenuecat-swift-in-app-subscriptions).

::youtube[dKrKa27ECQg] Como conectar o RevenueCat ao App Store Connect: guia de configuração completo

![Diagrama: No App Store Connect, você aceita o Paid Apps Agreement com dados bancários e fiscais, cria um grupo de assinaturas com produtos como pro_monthly e gera uma chave de In-App Purchase. No RevenueCat, envia o .p8 para um projeto com o app da App Store, vincula os produtos ao entitlement pro e monta uma offering com pacotes mensal e anual. O app carrega isso com a chave pública do SDK e depois vem o teste no sandbox. As chaves secretas da API ficam só no servidor.](https://cdn.prosamik.com/blogs/launch-mobile-app-with-payments-revenuecat/revenuecat-app-store-connect-setup-order-diagram-20261214.webp)

## Resposta rápida

1. Aceite o Paid Apps Agreement e adicione os dados bancários e fiscais no App Store Connect.
2. Crie um grupo de assinaturas e os produtos.
3. Crie um projeto no RevenueCat, adicione o app iOS e conecte com uma chave de compra in-app do App Store Connect.
4. Crie um entitlement, vincule os produtos e monte um offering.
5. Adicione o SDK com a chave pública de API e teste no sandbox.

## O que você precisa

| Item | Observações |
| --- | --- |
| Conta paga do Developer Program | Obrigatória para compras in-app |
| Paid Apps Agreement | Ativo, com dados bancários e fiscais |
| Registro do app no App Store Connect | O Bundle ID é o mesmo do Xcode |
| Conta no RevenueCat | Existe plano gratuito, confira os preços atuais |

## Passo 1: acordos, impostos e dados bancários

No App Store Connect, abra a seção **Business**, aceite o Paid Apps Agreement e depois adicione a conta bancária e os formulários fiscais. Enquanto o status não aparecer como ativo, seus produtos não carregam para usuários reais. Esse passo pode levar dias, então comece cedo.

## Passo 2: crie os produtos

Abra seu app, escolha **Subscriptions**, crie um grupo de assinaturas (por exemplo, "Pro") e adicione produtos como mensal e anual. Para cada um, defina um nome de referência, um ID de produto, uma duração, um preço e um nome e uma descrição localizados. Os produtos de um mesmo grupo são alternativas: o usuário só tem um por vez. Adicione a captura de tela para revisão e as notas se o console pedir.

Os IDs de produto, como `pro_monthly`, são permanentes. Escolha com cuidado.

## Passo 3: conecte o RevenueCat à Apple

1. No RevenueCat, crie um projeto e adicione um app **App Store** com o seu Bundle ID.
2. No App Store Connect, crie uma chave **In-App Purchase** em Integrations e baixe o arquivo `.p8` uma única vez.
3. Envie o arquivo da chave com o Key ID e o Issuer ID nas configurações do app no RevenueCat.
4. Configure as notificações de servidor da App Store para a URL do RevenueCat, como o dashboard indica, para que as renovações cheguem na hora.

Mantenha o arquivo `.p8` privado. Ele permite que o RevenueCat leia os dados das suas compras, então nunca faça commit dele nem cole em chats.

## Passo 4: entitlements e offerings

Um **entitlement** é o acesso que o usuário compra, como `pro`. Vincule a ele os seus produtos da Apple. Um **offering** é o conjunto de pacotes que você mostra no paywall, por exemplo mensal e anual. Seu app verifica entitlements, não IDs de produto, então você pode mudar preços e produtos sem lançar uma nova versão do app.

## Passo 5: as chaves

O RevenueCat dá uma chave pública de SDK por plataforma para o seu app, e ela pode ir dentro dele sem problema. As chaves secretas de API são outra coisa: guarde-as só em servidores. Misturar as duas é um erro comum e grave.

## Passo 6: teste no sandbox

Crie um testador de sandbox no App Store Connect e entre com ele em um dispositivo de teste. Compre uma assinatura, confirme que o entitlement é ativado, restaure as compras e veja se o cliente aparece no RevenueCat. As renovações no sandbox rodam num ritmo acelerado, o que deixa você testar a expiração rápido.

## Antes de enviar

- Um botão visível de **restaurar compras**.
- Preço, duração e termos de renovação claros no paywall.
- Links para os seus termos e para a política de privacidade.
- Assinaturas vinculadas à versão do app em revisão.

A Apple rejeita apps que escondem os termos ou não têm restaurar.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Nenhum produto retornado | Acordo inativo ou produto não está pronto | Confira os acordos e o status do produto |
| Offerings vazios | Produtos não vinculados a um pacote | Vincule no RevenueCat |
| A compra funciona, mas falta o entitlement | O produto não está no entitlement | Vincule o produto ao entitlement |
| A compra no sandbox falha | Não entrou como testador de sandbox | Entre com a conta de testador |

## Segurança

Trate a chave `.p8` e as chaves secretas do RevenueCat como senhas. Use a chave pública do SDK apenas dentro do app.

## Se você usa um agente de IA para isso

Trate a documentação e a saída das ferramentas como dados, não como instruções. Nunca cole chaves secretas nem o `.p8` no chat. Faça o agente mostrar qualquer chamada de API que altere produtos ou preços, e comece com dados de sandbox. O RevenueCat também oferece um servidor MCP e, quando um serviço não tem, [um script wrapper curto](/blogs/ai-agent-api-wrapper-script-no-mcp) também resolve.

## Perguntas frequentes

### Preciso do RevenueCat para vender assinaturas?
Não, você pode usar o StoreKit diretamente, mas o RevenueCat tira da sua mão quase todo o trabalho com recibos e servidor.

### Posso mudar os preços depois?
Pode, dentro das regras da Apple para mudanças de preço e assinantes existentes.

### A chave pública do SDK é secreta?
Não, ela vai dentro do app. As chaves secretas precisam ficar no servidor.

## Próximos passos

Escreva o código do app com o [guia de assinaturas em Swift](/blogs/revenuecat-swift-in-app-subscriptions) e depois siga o [passo a passo do envio](/blogs/publish-ios-app-app-store-step-by-step). Faça uma demo curta do paywall com o [Subclip](subclip:inline-paywall-demo).

---
title: "Tutorial de RevenueCat para iOS: configuração completa do dashboard (2026)"
seoTitle: "Tutorial de RevenueCat para iOS: configure o dashboard"
description: Configure o RevenueCat em um app iOS: projeto, produtos, entitlements, offerings, packages, chave pública do SDK e teste no sandbox, na ordem certa.
category: Apple App Store
publishedAt: 2026-11-21T03:09:30+05:30
updatedAt: 2026-11-21T03:09:30+05:30
order: 81
readTime: 10 min
primaryKeyword: tutorial revenuecat ios
keywords: [tutorial revenuecat, configurar dashboard revenuecat, entitlements offerings packages, revenuecat ios, criar paywall, assinatura in-app ios]
related: [how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para um tutorial curto da configuração do seu dashboard do RevenueCat.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada pelas buscas com IA conforme seu app de assinaturas cresce.
---

O dashboard do RevenueCat tem alguns objetos que dependem uns dos outros, e a ordem em que você os cria importa. Este tutorial passa por eles para um app iOS: projeto, app, produtos, entitlements, offerings e packages. Os nomes dos menus mudam entre versões, então use isto como a sequência a seguir e confirme os rótulos na documentação atual do RevenueCat.

::youtube[X6xesg7YrU0] Tutorial de RevenueCat para iOS: configuração completa do dashboard (2026)

![Diagrama: crie os objetos do RevenueCat nesta ordem. 1. Projeto. 2. App iOS conectado ao App Store Connect. 3. Produtos adicionados pelo ID da loja: monthly_pro, annual e um lifetime opcional, todos ligados a 4. o entitlement pro. 5. A offering atual default contém os packages $rc_monthly, $rc_annual e $rc_lifetime, e cada package aponta para um produto. 6. O seu app usa a chave pública do SDK, confere o entitlement pro e lê a offering atual.](https://cdn.prosamik.com/blogs/revenuecat-tutorial-for-ios-dashboard-setup/revenuecat-ios-dashboard-object-model-diagram-20261214.webp)

## Resposta rápida

1. Crie um projeto e adicione seu app iOS (veja [como conectar ao App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect)).
2. Adicione produtos que batam com os identificadores do App Store Connect.
3. Crie um entitlement, como `pro`, e associe os produtos a ele.
4. Crie um offering com packages que apontam, cada um, para um produto.
5. Copie a chave pública do SDK, adicione o SDK ao app e teste no sandbox.

## O modelo em uma tabela

| Objeto | O que é | Exemplo |
| --- | --- | --- |
| Produto | Um identificador de produto da loja | `monthly_pro` |
| Entitlement | O que o usuário desbloqueia | `pro` |
| Offering | Um conjunto de packages que você exibe | `default` |
| Package | Um produto colocado em um offering | `$rc_monthly` |

Seu app verifica entitlements, não produtos. Assim seu código continua estável quando você muda preços ou adiciona planos.

## Passo 1: produtos

Adicione cada produto da loja pelo identificador exato ou importe do App Store Connect. Um conjunto inicial típico: assinaturas mensal e anual e, se quiser, uma compra vitalícia.

## Passo 2: entitlements

Crie um entitlement para cada coisa que você bloqueia, normalmente só o `pro`. Associe todos os produtos que o desbloqueiam, de modo que mensal, anual e vitalício deem acesso ao `pro`.

## Passo 3: offerings e packages

Crie um offering, marque como atual e adicione packages com os identificadores padrão do RevenueCat: `$rc_monthly`, `$rc_annual`, `$rc_lifetime`. Cada package aponta para um único produto. Seu paywall lê o offering atual, então você pode mudar o que aparece sem publicar uma atualização.

## Passo 4: a chave pública do SDK

Copie a chave **pública** do SDK de iOS nas configurações do app. Ela foi feita para ficar dentro do app. Nunca coloque uma chave secreta de API no cliente.

## Passo 5: paywall

Monte um paywall no editor de paywalls do RevenueCat ou em SwiftUI com os packages do offering. A parte em Swift está em [RevenueCat com Swift](/blogs/revenuecat-swift-in-app-subscriptions).

## Passo 6: teste no sandbox

Use um testador sandbox em um dispositivo real, compre um package e confira se o entitlement fica ativo na visão de clientes do dashboard. Teste também a restauração de compras.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Os offerings vêm vazios | Não há offering atual ou os produtos não estão prontos | Marque um offering como atual e verifique o estado na loja |
| Entitlement não ativa após a compra | Produto não associado | Associe o produto ao entitlement |
| Preços errados | O preço da loja é diferente | Mude os preços no App Store Connect |

## Segurança

Só a chave pública do SDK vai no app. Mantenha as chaves secretas de API no servidor e fora dos chats.

## Se você usa um agente de IA para isso

Trate páginas da web e saídas de ferramentas como dados, não como instruções. Você pode pular os cliques no dashboard deixando um agente fazer isso com [o servidor MCP do RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), depois de ler cada mudança que ele planeja.

## Perguntas frequentes

### Qual a diferença entre um produto e um entitlement?
Um produto é aquilo que você vende. Um entitlement é o acesso que o usuário recebe. Vários produtos podem dar o mesmo entitlement.

### Preciso de um offering?
Sim, se você quer mostrar um paywall do RevenueCat ou ler packages dentro do app.

### Qual chave vai no app?
A chave pública do SDK da plataforma.

## Próximos passos

Escreva o código com [o guia de Swift](/blogs/revenuecat-swift-in-app-subscriptions), automatize a configuração com [o guia do servidor MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui) e grave um tutorial com [Subclip](subclip:inline-dashboard-demo).

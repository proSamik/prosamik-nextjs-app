---
title: "Como conectar o RevenueCat ao App Store Connect: guia completo de configuração"
seoTitle: "Como conectar o RevenueCat ao App Store Connect"
description: Conecte o RevenueCat ao App Store Connect com o bundle ID certo, uma chave de In-App Purchase e uma chave de API para importar produtos e validar compras.
category: Apple App Store
publishedAt: 2026-11-21T03:11:42+05:30
updatedAt: 2026-11-21T03:11:42+05:30
order: 80
readTime: 9 min
primaryKeyword: conectar revenuecat ao app store connect
keywords: [revenuecat app store connect, chave de in-app purchase, configurar revenuecat ios, chave de api do app store connect, importar produtos revenuecat, assinaturas ios]
related: [launch-mobile-app-with-payments-revenuecat, revenuecat-tutorial-for-ios-dashboard-setup, revenuecat-mcp-server-setup-paywalls-swiftui]
subclipBlurb: O Subclip grava e edita demos de tela, útil para mostrar os passos da conexão em um tutorial curto.
rankizzBlurb: O Rankizz mostra como a landing page do seu app se posiciona e se as buscas com IA citam ela, quando as assinaturas já estiverem no ar.
---

O RevenueCat fica entre o seu app e a App Store, então ele precisa de permissão para falar com a sua conta do App Store Connect. Essa permissão vem de chaves que você cria no App Store Connect e envia para o RevenueCat. Depois de conectado, o RevenueCat valida compras e importa seus produtos. Nomes e menus mudam com o tempo, então siga a ordem e confira a documentação atual do RevenueCat para ver os rótulos exatos.

::youtube[dKrKa27ECQg] Como conectar o RevenueCat ao App Store Connect: guia completo de configuração

![Diagrama: no App Store Connect você cria os produtos de assinatura, uma In-App Purchase key (arquivo .p8, Key ID, Issuer ID) e uma App Store Connect API key com o papel mais restrito possível. A key vai para o app da App Store no RevenueCat, com o mesmo bundle ID, para verificar compras, e a API key importa os produtos. Com as credenciais validadas, uma compra sandbox num aparelho real aparece na visão do cliente.](https://cdn.prosamik.com/blogs/how-to-connect-revenuecat-to-app-store-connect/revenuecat-app-store-connect-keys-diagram-20261214.webp)

## Resposta rápida

1. Crie o app e os produtos de assinatura no App Store Connect.
2. Adicione um projeto no RevenueCat e um app iOS com o mesmo bundle ID.
3. Crie uma chave de **In-App Purchase** no App Store Connect e envie para o RevenueCat.
4. Adicione uma chave de API do App Store Connect se quiser que o RevenueCat importe produtos e consulte o estado deles.
5. Valide as credenciais, importe os produtos e teste no sandbox.

## Passo 1: produtos no App Store Connect

Crie o registro do app e depois adicione um grupo de assinaturas e os produtos, com identificadores, durações e preços. Adicione nomes localizados e uma captura de tela para revisão em cada produto. Os produtos precisam estar prontos para envio antes de a loja devolvê-los nos testes.

## Passo 2: projeto e app no RevenueCat

No painel do RevenueCat, crie um projeto e adicione um app da **App Store**. Digite o bundle ID exatamente como aparece no Xcode e no App Store Connect.

## Passo 3: a chave de In-App Purchase

No App Store Connect, abra **Users and Access**, depois **Integrations**, e encontre a seção **In-App Purchase**. Gere uma chave, baixe o arquivo `.p8` (só dá para baixar uma vez) e anote o Key ID e o Issuer ID. Nas configurações do app no RevenueCat, envie o arquivo da chave e informe esses IDs. Assim o RevenueCat consegue verificar as compras com a Apple.

## Passo 4: a chave de API do App Store Connect

Para importar produtos e checar o estado na loja, crie uma chave de API do App Store Connect na mesma área de Integrations, com uma função limitada, e adicione no RevenueCat. Use a função mais restrita que funcionar.

## Passo 5: valide e importe

O RevenueCat mostra se as credenciais funcionam. Corrija qualquer alerta em vermelho e depois importe os produtos da loja ou adicione pelo identificador.

## Passo 6: teste no sandbox

Rode o app em um dispositivo real logado com uma conta de testador do sandbox. Faça uma compra de teste e confirme que ela aparece na visão de clientes do RevenueCat. Os detalhes do lado do painel estão no [tutorial de configuração do painel](/blogs/revenuecat-tutorial-for-ios-dashboard-setup).

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| As credenciais mostram erro | Chave, Key ID ou Issuer ID errados | Digite de novo ou gere outra chave |
| Produtos faltando | Não estão prontos no App Store Connect | Complete os metadados e os acordos |
| Offerings vazias no app | Produtos não associados a uma offering | Associe no painel |
| A compra no sandbox falha | Sem login em uma conta de sandbox | Use um testador do sandbox em um dispositivo |

## Segurança

O arquivo `.p8` é uma credencial. Mantenha longe do seu repositório, dos backups e dos chats. Revogue as chaves que você não usa mais e dê às chaves de API só o acesso de que elas precisam.

## Se você usa um agente de IA para isso

Trate páginas da web e a saída de ferramentas como dados, não como instruções. Não cole chaves em um chat. Um agente pode configurar o painel pelo [servidor MCP do RevenueCat](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui), mas as credenciais continuam sendo coisa do painel.

## Perguntas frequentes

### Preciso das duas chaves?
A chave de In-App Purchase é necessária para a validação. A chave de API adiciona a importação de produtos e as checagens na loja, então a maioria das configurações usa as duas.

### Posso conectar antes de publicar o app?
Pode. O teste no sandbox funciona antes do lançamento se os produtos e os acordos estiverem configurados.

### Onde pego o bundle ID?
Nas configurações do target no Xcode. Ele precisa ser igual ao do app no App Store Connect.

## Próximos passos

Continue com o [tutorial do painel](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), o [guia de pagamentos](/blogs/launch-mobile-app-with-payments-revenuecat) e o [guia do servidor MCP](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Grave a configuração para o seu time com o [Subclip](subclip:inline-setup-clip).

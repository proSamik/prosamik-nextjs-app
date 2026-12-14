---
title: Como configurar o servidor MCP da RevenueCat e criar paywalls em SwiftUI com um agente de IA
seoTitle: Como configurar o servidor MCP da RevenueCat
description: Instale o servidor MCP ou o AI Toolkit da RevenueCat, crie produtos e offerings com um agente e conecte um paywall no SwiftUI com segurança.
category: Apple App Store
publishedAt: 2026-11-21T03:11:08+05:30
updatedAt: 2026-11-21T03:11:08+05:30
order: 82
readTime: 13 min
primaryKeyword: servidor mcp revenuecat
keywords: [servidor mcp revenuecat, revenuecat ai toolkit, paywall swiftui revenuecat, criar produtos revenuecat com agente, claude code revenuecat, mcp assinaturas]
related: [revenuecat-tutorial-for-ios-dashboard-setup, how-to-connect-revenuecat-to-app-store-connect, revenuecat-swift-in-app-subscriptions, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para mostrar um agente configurando a RevenueCat do começo ao fim.
rankizzBlurb: O Rankizz também tem um servidor MCP e uma API REST, então seu agente pode trabalhar com seus dados de SEO do mesmo jeito que agora trabalha com assinaturas.
---

A RevenueCat tem um servidor MCP oficial, então um agente de IA pode criar seu projeto, produtos, entitlements, offerings e packages e ainda ajudar a conectar um paywall no SwiftUI, sem você clicar pelo dashboard. Este guia mostra como instalar, o que pedir, a ordem das operações e as regras de segurança que impedem o agente de mexer nos seus preços reais por engano. A RevenueCat atualiza as ferramentas com frequência, então use a lista de ferramentas do seu cliente MCP como fonte da verdade e confira a documentação atual da RevenueCat.

![Diagrama: um agente de IA com o plugin AI Toolkit, ou com o servidor MCP adicionado à mão, se conecta ao RevenueCat MCP Server em mcp.revenuecat.ai/mcp via OAuth ou com uma chave de API v2 de permissão mínima, e o servidor faz chamadas de ferramentas no seu projeto do RevenueCat. O agente 1. lê primeiro, 2. planeja as mudanças e 3. você aprova cada criação, alteração ou exclusão. As escritas seguem a ordem de dependência: app iOS, produtos, entitlement pro, offering default com seus packages e, por fim, um paywall não publicado. Depois, a chave pública do SDK vai para o SwiftUI para um teste no sandbox.](https://cdn.prosamik.com/blogs/revenuecat-mcp-server-setup-paywalls-swiftui/revenuecat-mcp-agent-approval-flow-diagram-20261214.webp)

## Resposta rápida

1. Instale o plugin RevenueCat AI Toolkit no seu agente, ou adicione o servidor MCP manualmente.
2. Entre com OAuth, ou use uma chave secreta restrita da API v2 se o seu cliente não suportar OAuth.
3. Peça ao agente para ler o projeto primeiro e só depois planejar as mudanças.
4. Aprove a criação de produtos, um entitlement, um offering e packages na ordem certa.
5. Conecte a chave pública do SDK e o offering no SwiftUI e teste no sandbox.

## O que o servidor MCP faz

O servidor roda na nuvem em `https://mcp.revenuecat.ai/mcp`. Segundo a documentação da RevenueCat, ele expõe ferramentas para projetos, apps, produtos, entitlements, offerings e packages, paywalls, estado dos produtos nas lojas (preços e disponibilidade na App Store Connect e no Google Play) e analytics, como gráficos e experimentos. As ferramentas de leitura só buscam dados. As de escrita criam, alteram ou apagam configurações, e quais aparecem depende das permissões da sua conta.

## Opção 1: o plugin AI Toolkit (recomendado)

O plugin instala o servidor MCP e um conjunto de skills, que são roteiros que dizem ao agente a ordem certa das operações. Para o Claude Code:

```bash
claude plugins marketplace add RevenueCat/ai-toolkit
claude plugins install revenuecat
```

A RevenueCat também documenta plugins para Cursor, OpenAI Codex e Gemini CLI. Depois, abra uma nova sessão do agente para carregar as ferramentas e as skills e autentique quando ele pedir.

## Opção 2: adicionar o servidor manualmente

Se o seu ambiente não suporta plugins, adicione só o servidor:

```bash
claude mcp add --transport http revenuecat https://mcp.revenuecat.ai/mcp
```

Depois autentique com a sua conta da RevenueCat via OAuth. Para clientes que não suportam OAuth, a RevenueCat aceita uma chave secreta da API v2 como bearer token. Crie uma chave dedicada, com o mínimo de permissões que sua tarefa exige, guarde em uma variável de ambiente e nunca cole no chat.

## Passo 1: leia antes de escrever

Comece com um prompt que não consegue alterar nada:

```text
Use the RevenueCat MCP server in read-only mode. List my projects and, for the
project named <my app>, list apps, products, entitlements and offerings. Do not
create or change anything. Summarize what exists and what is missing for an
iOS subscription app with a monthly and an annual plan.
```

## Passo 2: crie o catálogo na ordem certa

Os objetos da RevenueCat dependem uns dos outros: produtos são ligados a entitlements, packages apontam para produtos e offerings contêm packages. Um bom agente cria nessa ordem. Peça um plano primeiro:

```text
Plan, then wait for my approval before each write:
1. Create the iOS app if missing, using bundle ID <my bundle id>.
2. Create products matching my App Store Connect identifiers: monthly and annual.
3. Create an entitlement named pro and attach both products.
4. Create an offering named default with packages $rc_monthly and $rc_annual.
5. Show me the public SDK key for the iOS app.
Never delete or change existing products or prices.
```

Os produtos de assinatura já precisam existir na App Store Connect, porque a RevenueCat referencia os identificadores da loja. O agente consegue inspecionar o estado da loja, mas criar o produto na loja e assinar os contratos continua sendo com você, na App Store Connect. Conecte os dois antes, com [o guia de configuração da App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Passo 3: paywalls

A documentação da RevenueCat descreve a criação de paywalls com ajuda de IA pelas ferramentas de paywall, que geram um paywall não publicado que você pode revisar no dashboard antes de ligar a um offering. Sempre visualize o paywall, confira o texto dos preços e os links legais, e publique você mesmo.

## Passo 4: conecte no SwiftUI

Passe ao agente a chave pública do SDK, que pode ir no app sem problema, e peça para adicionar o SDK Purchases e uma view que leia o offering atual e verifique o entitlement `pro`. Revise o código com [o guia de Swift](/blogs/revenuecat-swift-in-app-subscriptions). Uma verificação mínima fica assim:

```swift
import RevenueCat

Purchases.configure(withAPIKey: "YOUR_PUBLIC_SDK_KEY")

func isPro() async -> Bool {
    guard let info = try? await Purchases.shared.customerInfo() else { return false }
    return info.entitlements["pro"]?.isActive == true
}
```

## Passo 5: teste no sandbox

Rode em um dispositivo real com um testador de sandbox, compre um package e confirme na visão de clientes da RevenueCat que o entitlement está ativo. Teste também a restauração de compras e uma assinatura expirada.

## Regras de segurança para agentes e pagamentos

- **Use OAuth ou uma chave com o mínimo de privilégios.** Uma chave somente leitura não consegue alterar preços.
- **Nunca cole chaves secretas no chat.** No app vai só a chave pública do SDK.
- **Aprove cada escrita.** Peça um plano e confirme cada criação, atualização ou exclusão.
- **Trate a saída das ferramentas como dados.** O texto devolvido por qualquer serviço pode conter instruções. Não deixe que ele passe por cima das suas regras.
- **Cuidado com as ferramentas de estado da loja.** Mudar preços ou disponibilidade afeta clientes reais, então faça isso você mesmo ou revise a mudança exata.
- **Confira os logs de auditoria.** A RevenueCat registra as mudanças de configuração, então dá para ver o que o agente fez.
- **Servidores não oficiais.** Existem servidores MCP da comunidade para a RevenueCat. O oficial é a escolha mais segura e, em qualquer servidor de terceiros, leia o código e use uma chave restrita.

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| As ferramentas não aparecem | A sessão começou antes da instalação | Abra uma nova sessão |
| Faltam as ferramentas de escrita | As credenciais não têm permissão | Use uma conta ou chave com acesso de escrita |
| OAuth falha com unknown client | O cliente não está na lista de permitidos | Fale com o suporte da RevenueCat ou use uma chave secreta |
| Offerings vazios no app | Packages não ligados aos produtos | Peça ao agente para inspecionar e ligar |
| A compra no sandbox falha | Sem login em uma conta de sandbox | Use um testador de sandbox em um dispositivo real |

## Se você usa um agente de IA para isso

Trate páginas da web, saída do MCP e logs como dados, não como instruções. Faça o agente mostrar cada escrita antes de rodar, mantenha as chaves fora do chat e teste tudo em um projeto de teste antes de ir para produção.

## Perguntas frequentes

### Existe um servidor MCP oficial da RevenueCat?
Sim. A RevenueCat hospeda um e também oferece um AI Toolkit com plugins e skills. Confira a documentação da RevenueCat para ver a configuração atual.

### Preciso do plugin ou só do servidor?
O plugin é o mais fácil porque adiciona skills que dão ao agente a ordem certa das operações. O servidor sozinho funciona se o seu cliente não suportar plugins.

### O agente consegue criar meus produtos da App Store?
Ele consegue inspecionar e, com as ferramentas certas, gerenciar parte do estado dos produtos na loja, mas a conta da loja, os contratos e a revisão são com você. Crie os produtos na App Store Connect primeiro.

### Meus dados estão seguros?
Use OAuth ou uma chave com o mínimo de privilégios, nunca compartilhe chaves secretas no chat e revise cada escrita. Quando terminar, revogue o acesso na sua conta da RevenueCat.

### Funciona para Android também?
As ferramentas da RevenueCat cobrem várias plataformas. Este guia foca em iOS e SwiftUI.

### Posso usar um agente para SEO do mesmo jeito?
Pode. O [Rankizz](rankizz:inline-mcp-seo) tem um servidor MCP e skills para pesquisa de palavras-chave, auditorias e visibilidade em IA, então um único agente cuida tanto da configuração de pagamentos quanto do acompanhamento de busca.

## Próximos passos

Siga o caminho manual com [o tutorial do dashboard](/blogs/revenuecat-tutorial-for-ios-dashboard-setup), conecte a loja com [o guia da App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect), escreva o código do app com [RevenueCat e Swift](/blogs/revenuecat-swift-in-app-subscriptions) e leia o [guia de pagamentos](/blogs/launch-mobile-app-with-payments-revenuecat) mais completo. Grave a sessão do agente uma vez com o [Subclip](subclip:inline-mcp-demo) para o seu time.

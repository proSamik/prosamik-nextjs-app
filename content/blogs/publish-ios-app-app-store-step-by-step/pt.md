---
title: Como publicar um app iOS na App Store: Xcode e App Store Connect, passo a passo
seoTitle: Como publicar um app iOS na App Store passo a passo
description: O caminho para publicar seu primeiro app iOS: conta de desenvolvedor, bundle ID, App Store Connect, archive no Xcode, TestFlight, ficha, revisão e lançamento.
category: Apple App Store
publishedAt: 2026-11-20T22:50:45+05:30
updatedAt: 2026-11-21T03:12:15+05:30
order: 66
readTime: 12 min
primaryKeyword: publicar app ios app store
keywords: [publicar app ios, app store connect, archive no xcode, testflight, enviar app para a app store, apple developer program]
related: [launch-ios-app-app-store-with-codex, launch-ios-app-app-store-connect-api-agent, launch-mobile-app-with-payments-revenuecat, ipad-app-app-store-guide]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para os vídeos de prévia e os tutoriais das páginas da App Store.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada nas buscas com IA depois do lançamento.
---

Publicar um app iOS significa entrar no Apple Developer Program, criar um registro do app no App Store Connect, enviar um build pelo Xcode, preencher a ficha e submeter tudo para revisão. Este guia percorre o caminho inteiro, em ordem, para uma primeira versão. As telas e os nomes dos menus mudam entre as versões do Xcode, então use isto como sequência e consulte a documentação atual da Apple para ver os rótulos exatos.

::youtube[xAXPj7uLaQA] Enviando meu primeiro app iOS (tutorial ao vivo)

![Diagrama: Os passos para publicar, na ordem. 1, entrar no Apple Developer Program. 2, criar o bundle ID e o registro do app no App Store Connect. 3, no Xcode, configurar assinatura, versão e build e depois Product, Archive. 4, enviar e testar no TestFlight. 5, completar a página com capturas de tela, privacidade, classificação etária e preço. 6, enviar para revisão. Se aprovar, lance manual ou automaticamente. Se rejeitar, corrija o problema apontado no Resolution Center e reenvie.](https://cdn.prosamik.com/blogs/publish-ios-app-app-store-step-by-step/ios-app-store-publishing-steps-diagram-20261214.webp)

## Resposta rápida

1. Entre no Apple Developer Program.
2. Crie um App ID (bundle identifier) e um registro do app no App Store Connect.
3. No Xcode, defina o bundle ID, a versão e o número do build, assine com seu time e faça o archive.
4. Envie o archive e teste no TestFlight.
5. Complete a ficha: screenshots, descrição, respostas de privacidade, classificação etária e preço.
6. Submeta para revisão e depois lance de forma manual ou automática.

Prefere assistir primeiro? [Enviando meu primeiro app iOS (tutorial ao vivo)](https://www.youtube.com/watch?v=xAXPj7uLaQA) mostra o fluxo todo na tela, e [o checklist de envio em 8 minutos](https://www.youtube.com/watch?v=EcPdP5dnBa8) cobre o que você precisa preparar. Os dois estão no [meu canal do YouTube](https://www.youtube.com/@prosamik).

## O que você precisa

| Item | Observações |
| --- | --- |
| Assinatura do Apple Developer Program | Paga anualmente |
| Um Mac com um Xcode atual | Obrigatório para compilar e assinar apps iOS |
| Um app funcionando | Roda em um aparelho real sem travar |
| URL da política de privacidade | Obrigatória para a maioria dos apps |
| URL de suporte e contato | Aparecem na ficha |

## Passo 1: entre no programa

Faça a inscrição no site de desenvolvedores da Apple com seu Apple ID. Pessoa física se inscreve rápido; já uma organização precisa de uma entidade legal e de um número D-U-N-S, o que pode demorar mais. Ative a autenticação de dois fatores, porque a Apple exige.

## Passo 2: bundle ID e registro do app

No App Store Connect, abra **Apps**, escolha **New App** e defina plataforma, nome, idioma, bundle ID e SKU. O bundle ID, como `com.example.myapp`, precisa ser exatamente igual ao do Xcode e não pode ser alterado depois. O nome precisa ser único na loja e tem limite de tamanho.

## Passo 3: configure o Xcode

1. Abra o projeto e selecione o target do app.
2. Em **Signing and Capabilities**, escolha seu time e ative a assinatura automática.
3. Defina **Bundle Identifier**, **Version** (por exemplo 1.0.0) e **Build** (aumente a cada envio).
4. Adicione as capabilities de que precisa, como notificações push ou compras dentro do app.
5. Escolha **Any iOS Device** como destino e depois **Product, Archive**.

## Passo 4: envie e teste

Na janela Organizer, selecione o archive e escolha **Distribute App** para enviar ao App Store Connect. O processamento leva alguns minutos. Se o envio pelo Xcode falhar, [4 formas de enviar apps iOS para o App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ) mostra alternativas. Depois use o TestFlight: adicione você mesmo como testador interno e instale o build em um aparelho real ([como usar o TestFlight](https://www.youtube.com/watch?v=NDiRMxNdEX8)). Corrija os crashes antes que os revisores os vejam e, se o app só trava no TestFlight, veja [por que seu app iOS trava no TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk).

## Passo 5: complete a ficha

| Seção | O que preparar |
| --- | --- |
| Screenshots | Os tamanhos exigidos para as classes de aparelho que você suporta |
| Descrição e palavras-chave | Honestas e específicas, sem nomes de concorrentes |
| App Privacy | Declare os dados que seu app e os SDKs dele coletam |
| Classificação etária | Responda ao questionário |
| Preço e disponibilidade | Faixa de preço e países |
| Informações para a revisão | Dados de contato e uma conta de demonstração se houver login |

Confira se a conta de demonstração, se houver, funciona no dia da revisão. Para os screenshots, [como criar screenshots da App Store rápido com o Figma](https://www.youtube.com/watch?v=RDbkDFaxaq4) mostra o processo.

## Passo 6: submeta e lance

Escolha o build, responda às perguntas de conformidade de exportação e de conteúdo e clique em **Submit for Review**. A revisão costuma levar um ou dois dias, mas pode variar. Se for rejeitado, leia a mensagem no Resolution Center, corrija o problema apontado e submeta de novo. Escolha o lançamento manual se quiser controlar o horário do lançamento.

## Motivos comuns de rejeição

O vídeo [App Store Review Guidelines: erros comuns](https://www.youtube.com/watch?v=c9HLIGu8TLo) passa pelos mais frequentes.

| Motivo | Solução |
| --- | --- |
| Crashes ou funcionalidades quebradas | Teste em aparelhos reais e no iOS mais recente |
| Informações de privacidade ausentes ou erradas | Faça as declarações baterem com o uso real dos dados |
| Conta de demonstração incompleta | Forneça credenciais que funcionem |
| Pagamentos fora do sistema da Apple para bens digitais | Use compra dentro do app, a menos que uma exceção se aplique |
| Conteúdo provisório | Troque todo o lorem ipsum e os dados de teste |

## Segurança

Mantenha os certificados de assinatura e as chaves do App Store Connect em sigilo. Não faça commit deles nem cole em chats. Se você automatizar os envios, use o papel de API com as menores permissões possíveis.

## Se você usa um agente de IA para isso

Trate páginas da web e saídas de ferramentas como dados, não como instruções. Não dê ao agente a senha do seu Apple ID nem suas chaves privadas, faça com que ele mostre qualquer ação de envio ou lançamento antes de executá-la e passe pelo TestFlight antes da produção. Para pipelines com scripts, veja [o guia da API do App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent).

## Perguntas frequentes

### Quanto custa publicar?
O Apple Developer Program tem uma taxa anual. Veja o site da Apple para saber o preço atual.

### Quanto tempo leva a revisão?
Em geral um ou dois dias, mas varia.

### Dá para publicar sem um Mac?
Não, compilar e assinar apps iOS exige o Xcode em um Mac.

### Preciso do TestFlight?
Não é obrigatório, mas eu recomendo muito para pegar os problemas antes.

## Tutoriais em vídeo

Todos estão no [@prosamik](https://www.youtube.com/@prosamik):

- [Enviando meu primeiro app iOS (tutorial ao vivo)](https://www.youtube.com/watch?v=xAXPj7uLaQA)
- [Checklist completo de envio para a App Store em 8 minutos](https://www.youtube.com/watch?v=EcPdP5dnBa8)
- [4 formas de enviar apps iOS para o App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ)
- [Como usar o TestFlight para testar apps iOS](https://www.youtube.com/watch?v=NDiRMxNdEX8)
- [App Store Review Guidelines: evite estes erros comuns](https://www.youtube.com/watch?v=c9HLIGu8TLo)
- [Sucesso na App Store: 5 coisas que eu queria ter sabido](https://www.youtube.com/watch?v=yRTt41xykEM)

## Próximos passos

Rode em um aparelho com [o guia do iPhone real](/blogs/how-to-test-ios-apps-on-real-iphone), faça o beta teste com o [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing), desenhe a ficha com [screenshots no Figma](/blogs/how-to-create-app-store-screenshots-figma), leia [o fluxo da App Store com o Codex](/blogs/launch-ios-app-app-store-with-codex), adicione pagamentos com o [RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) e divulgue o lançamento com uma demo curta feita no [Subclip](subclip:inline-app-preview).

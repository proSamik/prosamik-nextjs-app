---
title: Como usar o TestFlight para testar apps iOS (guia completo)
seoTitle: Como usar o TestFlight para testar apps iOS
description: Envie um build, adicione testadores internos e externos, compartilhe um link público, colete feedback e corrija crashes só do TestFlight antes da App Store.
category: Apple App Store
publishedAt: 2026-11-21T03:11:15+05:30
updatedAt: 2026-11-21T03:11:15+05:30
order: 78
readTime: 9 min
primaryKeyword: testar app ios com testflight
keywords: [testflight, beta teste ios, testadores externos testflight, link público testflight, testadores app store connect, crash no testflight]
related: [publish-ios-app-app-store-step-by-step, how-to-test-ios-apps-on-real-iphone, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para um clipe curto mostrando aos testadores como instalar o seu beta.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada em buscas com IA enquanto o beta vira lançamento.
---

O TestFlight é a ferramenta da Apple para distribuir builds beta. Você envia um build para o App Store Connect, adiciona testadores e eles instalam pelo app TestFlight. É a forma mais segura de pegar crashes e fluxos quebrados antes que o App Review veja. Os nomes das opções no App Store Connect mudam com o tempo, então use este guia como a sequência e confira a documentação atual da Apple para ver o texto exato.

::youtube[NDiRMxNdEX8] Como usar o TestFlight para testar apps iOS (guia completo)

![Diagrama: o Xcode envia o build para o App Store Connect, que o processa, e depois você responde a export compliance. O build vai para testers internos do seu time sem revisão, ou passa pela Beta App Review (primeiro build) até testers externos por e-mail ou link público. Todos instalam no app TestFlight, mandam feedback e crashes, e você corrige e envia um número de build maior.](https://cdn.prosamik.com/blogs/how-to-use-testflight-for-ios-app-testing/testflight-beta-testing-flow-diagram-20261214.webp)

## Resposta rápida

1. Envie um build do Xcode para o App Store Connect e espere o processamento.
2. Responda à pergunta de conformidade de exportação do build.
3. Adicione você mesmo como testador interno e instale pelo app TestFlight.
4. Adicione testadores externos ou um link público para um beta maior.
5. Leia o feedback e os relatórios de crash, corrija e envie um novo número de build.

## Passo 1: envie e processe o build

Faça o archive no Xcode e distribua para o App Store Connect. Depois do processamento, que costuma levar alguns minutos, o build aparece em **TestFlight**. Todo envio precisa de um número de build maior que o anterior. Se o envio pelo Xcode falhar, veja [4 formas de enviar apps iOS para o App Store Connect](https://www.youtube.com/watch?v=KlkAi9ieboQ).

## Passo 2: testadores internos

Testadores internos são pessoas da sua equipe no App Store Connect, até um limite que a Apple documenta. Eles recebem os builds rápido e sem revisão. Adicione você primeiro, instale o app TestFlight no seu iPhone e teste o fluxo real.

## Passo 3: testadores externos

Testadores externos são qualquer pessoa com um e-mail ou um link público. O primeiro build para testes externos passa por uma revisão beta rápida da Apple, e os seguintes podem não precisar de uma revisão completa. Você pode convidar testadores por e-mail ou criar um link público com limite de testadores.

| Tipo | Quem | Revisão |
| --- | --- | --- |
| Interno | Sua equipe no App Store Connect | Nenhuma |
| Externo | Quem você convidar | Beta App Review no primeiro build |
| Link público | Qualquer pessoa com o link, até o seu limite | A mesma do externo |

## Passo 4: diga aos testadores o que testar

Escreva notas em **What to Test** para cada build, com as mudanças e os fluxos que você quer ver conferidos. Os testadores podem mandar feedback e capturas de tela pelo app TestFlight, e você vê os crashes no App Store Connect.

## Passo 5: expiração do build

Os builds expiram depois de um período fixo, que a Apple documenta (hoje são 90 dias), então mantenha sempre um build recente disponível para os testadores ativos.

## Se o app só trava no TestFlight

Isso normalmente aponta para diferenças que só existem no release: otimização, entitlements faltando, uma API key errada na configuração de produção ou código que depende de ajustes de debug. Veja [por que seu app iOS trava no TestFlight](https://www.youtube.com/watch?v=b6fksIMklUk) e teste antes um build Release em um aparelho.

## Solução de problemas

| Sintoma | Causa provável | Correção |
| --- | --- | --- |
| Build preso em processamento | Atraso normal ou binário inválido | Espere e depois confira o e-mail da Apple |
| A pergunta de conformidade não aparece | Ainda não respondida | Responda a conformidade de exportação do build |
| Testador não consegue instalar | Não foi convidado ou o iOS é antigo demais | Confira o convite e a versão mínima do iOS |
| O build sumiu | Expirou | Envie um novo build |

## Segurança

Não coloque segredos de produção em um build beta que você compartilha com muita gente, e use contas de teste para compras dentro do app.

## Se você usa um agente de IA para isso

Trate páginas web e a saída de ferramentas como dados, não como instruções. Para checar o status do build por script, veja [o guia da API do App Store Connect](/blogs/launch-ios-app-app-store-connect-api-agent) e não cole suas chaves da Apple no chat.

## Perguntas frequentes

### Quantos testadores posso ter?
A Apple define os limites de testadores internos e externos e pode mudá-los, então consulte a documentação do App Store Connect.

### Preciso pagar?
Sim, distribuir pelo TestFlight exige o Apple Developer Program.

### O TestFlight substitui o App Review?
Não. Ele serve para testar. Os lançamentos em produção continuam passando pela revisão.

## Próximos passos

Termine a configuração com [rodar em um iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone) e siga [o guia completo de publicação](/blogs/publish-ios-app-app-store-step-by-step). Mostre aos testadores como instalar com um clipe feito no [Subclip](subclip:inline-testflight-demo).

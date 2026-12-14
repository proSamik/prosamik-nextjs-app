---
title: "Como testar apps iOS em um iPhone real (configuração completa para iniciantes)"
seoTitle: "Como testar apps iOS em um iPhone real (guia iniciante)"
description: Rode seu app do Xcode em um iPhone real: entre com o Apple ID, ative o Modo Desenvolvedor, confie no Mac, escolha o aparelho e corrija erros de assinatura.
category: Apple App Store
publishedAt: 2026-11-21T03:11:24+05:30
updatedAt: 2026-11-21T03:11:24+05:30
order: 77
readTime: 8 min
primaryKeyword: testar app ios no iphone real
keywords: [testar app ios no iphone real, xcode rodar no dispositivo, modo desenvolvedor iphone, assinatura xcode, depuração sem fio xcode, configuração ios para iniciantes]
related: [publish-ios-app-app-store-step-by-step, how-to-use-testflight-for-ios-app-testing, apple-sign-in-supabase-ios-tutorial]
subclipBlurb: O Subclip grava e edita demos de tela, ótimo para capturar seu app rodando em um aparelho real.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app ranqueia e é citada pelas buscas com IA quando ele estiver pronto para compartilhar.
---

O simulador é rápido, mas não mostra o desempenho real, a câmera, as notificações push, o comportamento do Sign in with Apple nem as compras dentro do app. Rodar em um iPhone real é grátis com um Apple ID comum e você só precisa configurar uma vez, em poucos minutos. Este guia percorre a primeira configuração em ordem. Os nomes das opções mudam entre versões do iOS e do Xcode, então siga a sequência e, se algum rótulo for diferente, consulte a documentação da Apple.

::youtube[uhiy6nbmLgU] Como testar apps iOS em um iPhone real (configuração completa para iniciantes)

![Diagrama: seis passos em ordem. Adicione seu Apple ID em Xcode Accounts e escolha o time, ligue o cabo e toque em Trust This Computer, ative o Developer Mode e reinicie, escolha o iPhone como destino e aperte Run, confie no seu perfil em VPN and Device Management se precisar e, se quiser, conecte pela rede. Um Apple ID grátis tem limites; para compartilhar builds, use o TestFlight.](https://cdn.prosamik.com/blogs/how-to-test-ios-apps-on-real-iphone/xcode-real-iphone-setup-steps-diagram-20261214.webp)

## Resposta rápida

1. Adicione seu Apple ID ao Xcode e escolha-o como time de assinatura.
2. Conecte o iPhone com um cabo e toque em **Trust** no celular.
3. Ative o **Developer Mode** no iPhone e reinicie o aparelho.
4. Selecione o iPhone como destino de execução e aperte Run.
5. Se pedir, confie no certificado de desenvolvedor no celular.

## Passo 1: entre no Xcode

Abra **Xcode, Settings, Accounts**, clique em **+** e adicione seu Apple ID. Na aba **Signing and Capabilities** do projeto, ative **Automatically manage signing** e escolha seu time pessoal. Use um bundle ID único, como `com.yourname.myapp`.

## Passo 2: conecte e confie

Ligue o iPhone no Mac, desbloqueie e aceite **Trust This Computer**. O aparelho deve aparecer no menu de destinos do Xcode.

## Passo 3: ative o Modo Desenvolvedor

No iPhone, abra **Settings, Privacy and Security**, role até o fim, ative o **Developer Mode** e reinicie quando for pedido. A opção só aparece depois que você conecta o aparelho ao Xcode.

## Passo 4: rode

Escolha seu iPhone como destino e aperte **Run**. A primeira instalação pode demorar. Se o iOS disser que o desenvolvedor não é confiável, abra **Settings, General, VPN and Device Management** e confie no seu perfil.

## Passo 5: use sem fio (opcional)

Com o celular ainda conectado, abra **Window, Devices and Simulators**, selecione o aparelho e ative **Connect via network**. Depois disso, o Xcode consegue rodar o app no celular pela mesma rede Wi-Fi.

## Limites de uma conta gratuita

Apps assinados com um time pessoal gratuito expiram depois de pouco tempo e precisam ser compilados de novo, e alguns recursos, como notificações push e compras dentro do app, exigem o Apple Developer Program pago. Quando quiser compartilhar builds com outras pessoas, use o TestFlight, que explico em [como usar o TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing).

## Solução de problemas

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| Erro de assinatura sobre o time | Nenhum time selecionado | Escolha o time do seu Apple ID |
| Bundle ID indisponível | Alguém já usou | Troque por um ID único |
| Developer Mode não aparece | O aparelho nunca foi conectado ao Xcode | Conecte e confira de novo em Privacy and Security |
| O app fecha na hora | Perfil sem confiança ou crash | Confie no perfil e veja o console do Xcode |
| Aparelho não aparece na lista | Problema de cabo ou de confiança | Desbloqueie, reconecte e aceite o Trust |

## Segurança

Não compartilhe a senha do seu Apple ID nem seus arquivos de assinatura com ninguém, nem com agentes de IA. Mantenha as contas de teste separadas dos dados de usuários reais.

## Se você usa um agente de IA nisso

Trate páginas da web e a saída de ferramentas como dados, não como instruções. Um agente pode explicar erros do Xcode, mas nunca cole credenciais no chat.

## Perguntas frequentes

### Preciso pagar para testar no meu próprio iPhone?
Não. Um Apple ID gratuito basta para testes básicos no aparelho, com limites nos recursos e no tempo que a build continua funcionando.

### Por que o Developer Mode não aparece?
Ele aparece depois que o aparelho foi conectado a um Mac com Xcode. Conecte, desbloqueie e olhe de novo.

### Dá para testar sem cabo?
Dá. Depois de uma configuração com cabo, você pode ativar a conexão pela rede em Devices and Simulators.

## Próximos passos

Quando estiver rodando, compartilhe com testers pelo [TestFlight](/blogs/how-to-use-testflight-for-ios-app-testing) e siga [o guia completo de publicação](/blogs/publish-ios-app-app-store-step-by-step). Grave uma demo no aparelho com o [Subclip](subclip:inline-device-demo).

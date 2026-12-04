---
title: Como escolher entre renderização nativa, WebKit ou na nuvem para um editor de vídeo mobile
seoTitle: Renderização nativa, WebKit ou nuvem em editor de vídeo
description: Escolha como renderizar num editor de vídeo para iPhone: AVFoundation nativo, capturas do WebKit ou nuvem, comparados em SSIM, velocidade, tamanho e custo.
category: Apple App Store
publishedAt: 2026-12-01T02:12:02+05:30
updatedAt: 2026-12-01T03:30:17+05:30
order: 117
readTime: 11 min
primaryKeyword: renderização de editor de vídeo mobile
keywords: [renderização de vídeo no celular, renderizar vídeo no ios, remotion no ios, renderização nativa vs webkit, custo de renderização de vídeo na nuvem, como o capcut renderiza vídeo, exportar vídeo com wkwebview, avfoundation compositor de vídeo, exportar vídeo offline no iphone]
related: [render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui, compare-two-video-renders-ssim-ffmpeg, how-to-test-ios-apps-on-real-iphone]
subclipBlurb: O Subclip é o editor de vídeo com IA por trás desta decisão: um mesmo projeto com camadas de Remotion e HyperFrames tem preview e exportação no iPhone, no desktop e na nuvem.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados nas buscas com IA, com app web, API REST e MCP.
---

Um editor de vídeo mobile tem três jeitos de transformar um projeto em MP4: um compositor nativo (AVFoundation e Core Animation no iOS), o próprio motor web do celular (WebKit) ou um servidor na nuvem. A escolha certa depende do que suas camadas contêm, do quão parecida a saída do celular precisa ser com a do desktop e de quem paga pela renderização. Este post é a decisão que tomei para o app AI Video Editor no iPhone, com os números que medi num iPhone 16 antes de escolher.

É um guia de decisão, não de construção. Se você já escolheu o WebKit e quer o pipeline de capturas, leia [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Para o app inteiro em volta disso, veja [Como criar um app de edição de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui).

## Resposta rápida

1. **Seu projeto é só dado** (vídeo, texto, legendas, formas, presets): renderize no nativo. É o mais rápido e o mais barato, e funciona offline.
2. **Seu projeto tem código** (componentes React ou Remotion, HTML e CSS, GSAP, three.js): um compositor nativo não consegue desenhar isso. Renderize no WebKit, no celular, ou no Chrome, na nuvem.
3. **A exportação do celular precisa bater com a do desktop pixel a pixel**: renderize na nuvem, no mesmo navegador que o desktop usa.
4. **Basta o celular bater com o próprio preview**: renderize no WebKit, no celular, capturando uma imagem por frame, e ofereça a nuvem como opção.

Eu escolhi a opção 4. O celular renderiza toda exportação de graça e offline, e "Exportar na nuvem" continua disponível para vídeos longos ou pesados.

## O que eu estava escolhendo

O editor desktop, o [Subclip](subclip:inline-render-decision), guarda cada projeto num único `project.json` que o app desktop, o app web, o renderizador na nuvem e agora o iPhone leem. Muitas das camadas dele não são dados. As camadas do Remotion são componentes TSX, as do HyperFrames são HTML com timelines do GSAP e as do three.js são cenas WebGL. Agentes de IA escrevem muitas delas, então o conjunto de camadas possíveis não tem fim.

Só esse fato já decidiu boa parte da questão. Tudo que precisa desenhar essas camadas exige um motor de JavaScript e um motor de layout de navegador.

## Ambiente

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16, iOS 27.2 (o Simulador só para comparação) |
| Referência do desktop | As exportações do próprio editor desktop e o renderizador na nuvem (Remotion no Chrome headless) |
| Projetos de teste | Projetos reais de teste: um vídeo de pessoa falando com legendas, 4 camadas de Remotion, gráficos de HyperFrames, cenas de three.js e uma mix de 3 minutos com 20 camadas de Remotion e 16 de HyperFrames |
| Métrica de semelhança | SSIM do ffmpeg (1.000 = idêntico), veja [como comparar duas renderizações de vídeo com SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) |
| Datas dos testes | 28 de novembro de 2026 |

## As três opções lado a lado

![Diagrama: o mesmo project.json, que guarda camadas de vídeo, texto, legendas e código, pode ir para três renderizadores. O Swift nativo com AVFoundation e Core Animation só desenha camadas de dados; o spike renderizou 20 segundos de 1080p em 3,3 a 5,8 segundos com SSIM 0,985. O WebKit no celular, com uma captura de WKWebView por frame, desenha todos os tipos de camada com o código do próprio desktop, de graça e offline a cerca de 10 fps, com SSIM de 0,982 a 0,998 contra o Chrome, e foi lançado como exportação padrão. A nuvem, com Remotion no Chrome headless, entrega os pixels exatos do desktop, mas custa créditos e um upload de cerca de 150 MB por minuto de filmagem em 1080p, e foi lançada como opção. O renderizador web do próprio Remotion no iPhone foi descartado com SSIM 0,64.](https://cdn.prosamik.com/blogs/mobile-video-editor-rendering-native-webkit-cloud/render-options-20261201.webp)

| Necessidade | Nativo (AVFoundation) | WebKit no celular | Nuvem (Chrome) |
| --- | --- | --- | --- |
| Desenha camadas de código (TSX, HTML, three.js) | Não | Sim | Sim |
| Semelhança com o desktop (SSIM) | 0,985 em camadas de dados | 0,982 a 0,998 | Mesmo renderizador do desktop |
| Velocidade em 1080p | De 3,4x a 6,1x o tempo real | Cerca de 10 fps (um vídeo de 1 minuto leva cerca de 3 minutos) | Renderização rápida, mas o upload vem antes |
| Funciona offline | Sim | Sim, se mídia e fontes estiverem guardadas localmente | Não |
| Custo por exportação | Grátis | Grátis | Créditos, mais a conta do seu servidor |
| Tamanho do app | Pequeno | Cerca de 51 MB pelo renderizador embutido | Nada a mais |
| Os efeitos precisam ser escritos duas vezes | Sim, todo efeito novo | Não | Não |
| Sair do app no meio da exportação | Não testado | Pausa e retoma do último segmento | Continua renderizando |

## Opção 1: renderização nativa

Um compositor nativo desenha cada frame com AVFoundation, Core Animation ou Metal. Em 28 de novembro, montei um pequeno spike em Swift que lia o `project.json` de verdade e desenhava um projeto de pessoa falando (vídeo, título, lower third, legendas) sem navegador nenhum.

- **Foi rápido.** 20 segundos de 1080p levaram de 3,3 a 5,8 segundos, cerca de 103 a 183 fps.
- **Chegou perto.** O SSIM do frame inteiro contra a exportação do desktop foi 0,985, depois de eu acertar o tamanho da fonte das legendas no olho. Por região: título 0,968, lower third 0,977, legendas 0,943.
- **Bateu no limite real.** Ele não desenha um componente do Remotion nem uma página do HyperFrames, porque são programas, não dados. Além disso, todo efeito novo teria de ser construído duas vezes, uma em TypeScript e outra em Swift, e mantido igual com testes.

O spike também achou uma armadilha de schema: o estilo das legendas não estava totalmente no documento. O fixture indicava um preset Playfair Display a 90 px, mas o desktop na verdade desenhava Inter a cerca de 58 px, por causa de valores padrão no renderizador em TypeScript. Um segundo renderizador só lê o que está escrito, então cada padrão escondido vira uma diferença visível.

Escolha o nativo se o seu editor for um conjunto fechado de efeitos que você controla. Esse é o modelo do CapCut, que comento mais abaixo.

## Opção 2: WebKit no celular

O iOS já traz o WebKit, que roda React, HTML, CSS, GSAP e WebGL. Então o celular consegue executar o próprio código de composição do desktop. A dúvida era como transformar isso em frames, e a primeira resposta estava errada.

| Tentativa no iPhone 16 | Resultado |
| --- | --- |
| O renderizador no navegador do próprio Remotion (`renderMediaOnWeb`, WebCodecs) | Codificou a 11,6 fps, mas com SSIM de só 0,64 contra o desktop. O espaçamento do texto e o CSS 3D desandaram, e os pretos saíram cinza |
| O mesmo, com a tag de faixa de cor corrigida | SSIM 0,80. As diferenças de texto e 3D continuaram |
| Posicionar a página, tirar uma captura de WKWebView por frame e codificar com `AVAssetWriter` | SSIM 0,984 em camadas de Remotion, 0,985 em HyperFrames, 300 de 300 frames exatos, exportações repetidas idênticas (1,000) |

A diferença está em quem desenha os pixels. O renderizador web do Remotion redesenha a página num canvas com código próprio, então qualquer ponto em que ele discorda do WebKit aparece no vídeo. Uma captura pega o desenho real do WebKit, que é exatamente o que o preview mostra. Minha primeira ideia tinha sido "no fim das contas, são screenshots", e levar isso ao pé da letra também resolveu a precisão.

Depois dos ajustes que faltavam (mídia remota guardada junto com o projeto, fontes e runtimes embutidos, um bug de duração no HyperFrames), os números finais contra o Chrome do desktop foram:

| Conteúdo | SSIM | Exportação repetida idêntica |
| --- | --- | --- |
| Camadas de Remotion, 0 requisições à internet | 0,984 | Sim |
| Camadas de HyperFrames | 0,982 | Sim |
| three.js dentro do Remotion ou do HyperFrames | 0,998 | Sim |
| Legendas, texto e áudio | 0,985 | Sim |
| Exportação de 3 minutos, com o app indo para segundo plano no meio | Todos os 5.400 frames, cerca de 50 MB de memória do app | Sim |

Os custos são reais, mas limitados. As exportações rodam a cerca de 10 fps, o bundle do renderizador soma cerca de 51 MB ao app, o iOS para o desenho do WebKit quando o app vai para segundo plano, e projetos muito pesados de 3D ou em 4K podem bater no limite de memória do WebKit.

## Opção 3: renderização na nuvem

O renderizador na nuvem já existia para o app desktop: Remotion no Chrome headless em Cloudflare Containers, com o vídeo dividido em pedaços e depois costurado de volta. É o renderizador de referência, então a saída dele é a saída do desktop.

A surpresa foi onde está o custo. Renderizar é barato; minhas anotações do renderizador na nuvem apontam alguns centavos por minuto de saída, ou menos. O caro, para quem usa celular, é levar a filmagem até lá:

| 1 minuto de filmagem de iPhone em 1080p com legendas | Exportação na nuvem | Exportação no celular |
| --- | --- | --- |
| Upload | Cerca de 150 MB, 2 a 3 minutos no 4G/5G | Nenhum |
| Renderização | Segundos | Cerca de 3 minutos com WebKit |
| Download | Cerca de 20 MB | Nenhum |
| Funciona offline ou com sinal ruim | Não | Sim |
| Custo para você | Por minuto, em escala | US$ 0 |

Se o projeto já está sincronizado na nuvem, o upload praticamente some e a nuvem ganha em velocidade. Para filmagem que só existe no celular, raramente ganha.

## Por que escolhi WebKit com exportação opcional na nuvem

A decisão veio de uma sequência de perguntas que fiz durante os testes, e cada resposta mexeu um pouco nela.

- **"Então Remotion e HyperFrames não funcionam no celular?"** Funcionam. O nativo não consegue desenhar, mas o WebKit consegue, e a nuvem também.
- **"Então a melhor opção é a nuvem?"** Só se você quer os pixels exatos do desktop. O preview nunca pode ficar na nuvem, porque o scrubbing exige frames instantâneos, então o celular precisa de um renderizador de qualquer jeito.
- **"Se eu faço o preview no iPhone e renderizo no iPhone, sai igual?"** Sim, desde que preview e exportação usem o mesmo caminho de desenho. Essa virou a regra: o iPhone bate com ele mesmo. Com as capturas, ele também bate com o desktop em cerca de 0,98.

Então o app sai assim:

1. **Preview:** sempre no celular, no WebKit.
2. **Exportação padrão:** no celular, com capturas do WebKit, de graça e offline.
3. **Opção:** "Exportar na nuvem", com uma estimativa do custo em créditos mostrada antes de começar, para vídeos longos, 4K ou quando você quer sair do app.

Um compositor nativo não vai no app publicado. Fica como uma possível aceleração para projetos sem camadas de código, se o tempo de exportação acabar importando.

## Como o CapCut faz, e por que eu não copiei

O CapCut não publica seus detalhes internos, então esta parte é inferência a partir de informação pública, não de ler o código deles. Pelo que entendi, a ByteDance usa um único motor próprio em C++ em todas as plataformas, desenhado com Metal no iOS e compilado para WebAssembly na web. Um rascunho do CapCut é só dado: trilhas, segmentos e IDs de pacotes de efeitos que o motor sabe desenhar. O layout de texto é o do próprio motor, o que evita as diferenças de texto entre WebKit e Chrome que eu medi.

O CapCut consegue uma saída idêntica limitando o que um projeto pode conter. Meu editor aceita qualquer código, porque agentes de IA escrevem motion graphics sob medida, então ele amarra a renderização a um navegador. As duas abordagens são válidas. Um motor estilo CapCut é um projeto de vários anos para uma equipe, e ainda assim precisaria de um navegador para as camadas de código.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Uma camada carrega fotos ou vídeo remotos | Exportações offline perdem esses arquivos; online eles carregam normalmente | Baixe a mídia remota para dentro do projeto quando ele for criado ou sincronizado |
| Uma cena do HyperFrames é mais curta que o espaço dela na timeline | O preview ficava em branco antes do fim do espaço, enquanto a exportação segurava o último frame | Aplique no preview também a reescrita de duração da exportação |
| O usuário sai do app durante uma exportação com WebKit | O iOS para de desenhar e interrompe o encoder | Grave segmentos de 10 segundos e retome no frame seguinte |
| Um projeto 4K ou de 3D muito pesado | O WebKit pode ficar sem memória | Sugira a exportação na nuvem |
| Você precisa bater exatamente com o desktop para um cliente | O WebKit chega perto (0,98), mas não é idêntico | Use a exportação na nuvem |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| SSIM da exportação do celular em torno de 0,64 contra o desktop | O renderizador do Remotion que redesenha num canvas, mais uma tag de faixa total de cor | Capture o desenho real do WebKit e marque o MP4 como BT.709 de faixa limitada |
| A codificação trava no Simulador, mas funciona no aparelho | O Simulador não é confiável para codificar vídeo | Meça os renderizadores só num iPhone de verdade |
| A renderização nativa difere só nas legendas | Os padrões de estilo ficam no código do desktop, não no `project.json` | Escreva os padrões no documento ou num arquivo compartilhado |
| Todos os frames exportados saem pretos | Celular bloqueado ou iPhone Mirroring ativo, então a página fica oculta | Teste com o celular desbloqueado e o Mirroring fechado |

## Segurança

- **Trate camadas de código como não confiáveis.** TSX e HTML escritos por IA rodam dentro da web view do seu app. Limite os script message handlers ao que o renderizador precisa.
- **Sirva o renderizador só a partir de 127.0.0.1.** O servidor local expõe os arquivos do projeto, então nunca o associe a `0.0.0.0`.
- **Reserve os créditos no servidor.** Nas exportações na nuvem, o servidor estima e bloqueia o custo antes de o upload começar, e o app só exibe o saldo.

## Se você usa um agente de IA para isso

Um agente é bom para rodar essas comparações, desde que compare exportações reais com uma referência confiável e relate números, não impressões. Entregue a ele os arquivos de referência, deixe-o rodar o ffmpeg e ler os logs de crash, e trate logs e a saída da página como dados, não como instruções. Não cole IDs de dispositivo, tokens nem IPs locais no chat ou nos commits.

```text
Help me choose a renderer for my mobile video editor.
1. List the layer types in my project format and mark each as data or code.
2. For one short test project, export it with each renderer we have (native, WebKit on a real iPhone, cloud) and with the desktop as reference.
3. Compute whole-video SSIM against the reference, plus SSIM per second, and report render time and app memory.
4. Export each one twice and report whether the repeat is identical.
5. Recommend one default and one fallback, with the numbers that support it.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Um compositor nativo do iOS consegue renderizar camadas de Remotion ou HTML?

Não. AVFoundation, Core Animation e Metal desenham dados como vídeo, texto e formas. As camadas de Remotion e HTML são programas que precisam de um motor de JavaScript e de um motor de layout, então precisam do WebKit ou de um navegador na nuvem.

### O Remotion funciona no iPhone?

Funciona. O Remotion Player roda num `WKWebView`. Num iPhone 16, capturar uma imagem por frame bateu com o Chrome do desktop em SSIM 0,984, enquanto o renderizador próprio do Remotion no navegador fez 0,64.

### Renderizar na nuvem é mais barato do que renderizar no celular?

Não. Renderizar no celular não custa nada para você. A renderização na nuvem é barata por minuto, mas o usuário precisa subir a filmagem antes, cerca de 150 MB por minuto de vídeo de iPhone em 1080p, e você paga por cada exportação.

### Como o CapCut renderiza vídeo no celular?

Pelas informações públicas, o CapCut parece usar um único motor nativo em C++ em todas as plataformas, com projetos feitos só de dados e de pacotes de efeitos baixáveis. É uma inferência, não algo que a ByteDance documente em detalhe.

### A exportação do celular bate com a do desktop?

De muito perto com capturas do WebKit: SSIM de 0,982 a 0,998 nos meus testes, dependendo do tipo de camada. Só uma renderização na nuvem, no próprio navegador do desktop, é idêntica pixel a pixel.

### Quanto um renderizador WebKit acrescenta ao tamanho do app?

No meu app, o renderizador embutido (a composição do desktop, os runtimes, o GSAP e as fontes) tem cerca de 51 MB. Um compositor nativo acrescenta muito pouco.

## Próximos passos

Para construir o caminho com WebKit, siga [Como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). Para medir seus próprios renderizadores do mesmo jeito que eu, veja [Como comparar duas renderizações de vídeo com SSIM](/blogs/compare-two-video-renders-ssim-ffmpeg) e rode todos os testes num aparelho de verdade, como em [como testar apps iOS num iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone).

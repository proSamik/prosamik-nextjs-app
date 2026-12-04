---
title: Como depurar uma animação GSAP que fica em branco antes de o clipe terminar (data-duration do HyperFrames)
seoTitle: Animação GSAP em branco antes do fim do clipe: como corrigir
description: Corrija uma camada do HyperFrames ou GSAP que fica em branco antes de o clipe acabar: iguale o data-duration ao slot e segure o último frame.
category: Apple App Store
publishedAt: 2026-12-01T02:11:24+05:30
updatedAt: 2026-12-01T02:11:24+05:30
order: 116
readTime: 13 min
primaryKeyword: animação gsap em branco
keywords: [hyperframes data-duration, gsap timeline seek, gsap timeline paused true, html para vídeo frame em branco, hyperframes preview em branco, gsap segurar último frame, timeline gsap seekable, window.__timelines, motion graphics preview vs exportação]
related: [offline-web-renderer-ios-app-wkwebview, render-video-wkwebview-iphone-avassetwriter, build-video-editor-app-iphone-swiftui]
subclipBlurb: O Subclip é o editor de vídeo com IA que roda camadas do HyperFrames e do Remotion, então um motion graphic que aparece certo no preview do iPhone é exportado igual no desktop e na nuvem.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este se posicionam e são citados pela busca com IA, com app web, API REST e MCP.
---

Se uma animação GSAP numa camada de vídeo fica em branco antes de o clipe terminar, a camada tem uma ideia de duração diferente da da timeline. No HyperFrames, essa duração é o atributo `data-duration` do elemento raiz da composição. A exportação reescrevia esse valor para o tamanho do slot do clipe; o preview ao vivo não, então uma cena de 3,6 segundos num slot de 5 tocava, terminava e não mostrava nada nos últimos 1,4 segundo. Neste guia eu conto como achei isso no app iOS AI Video Editor, o palpite errado que tive primeiro e as outras três formas como essas mesmas camadas ficaram em branco.

Ele é para quem renderiza GSAP ou outras animações HTML em vídeo: usuários do HyperFrames, quem monta um pipeline de HTML para vídeo e qualquer pessoa cujo preview e exportação não concordam sobre o tempo.

## Resposta rápida

1. Faça a duração declarada da composição ser igual ao tamanho do slot do clipe. No HyperFrames, defina `data-duration` no elemento com `data-composition-id` com a duração da camada, tanto no preview quanto na exportação.
2. Nunca faça seek exatamente no fim. Limite os seeks a `duration - 1/60` segundo para segurar o último frame real em vez do estado "terminado", que não desenha nada.
3. Crie a timeline GSAP com `{ paused: true }`, registre-a em `window.__timelines[<composition id>]` e deixe o host fazer o seek. Pause qualquer player do runtime que comece a tocar ao carregar.
4. Se o GSAP é carregado de uma URL, garanta que ela funcione onde a camada roda (offline, outras portas).
5. Se a página carrega várias vezes seguidas, marque cada carga com um token e ignore mensagens de "loaded" de páginas mais antigas.

## Em que eu testei

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16, comparado com renders no Chrome desktop |
| Renderizador | A composição Remotion do editor desktop dentro de um `WKWebView`, com camadas do HyperFrames em iframes blob |
| Animação | Composições do HyperFrames com uma timeline GSAP pausada |
| Medida | SSIM entre os frames do iPhone e o mesmo projeto renderizado no Chrome desktop (1,0 é idêntico) |
| Projeto de teste | Um projeto de 20 segundos com quatro cenas do HyperFrames, uma delas um gráfico de 3,6 segundos num slot de 5 |

## Como uma camada do HyperFrames controla o tempo

Uma camada do HyperFrames é um documento HTML com um elemento raiz e uma timeline GSAP. A página host (o preview do editor ou o exportador) faz seek dessa timeline para o tempo local da camada a cada frame. A camada nunca toca sozinha.

```html
<div id="chart" data-composition-id="chart" data-width="1920" data-height="1080" data-duration="5">
  <!-- bars, labels -->
</div>
<script src="/vendor/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({ paused: true });          // the host seeks it; it never plays on its own
  tl.from('.bar', { scaleY: 0, transformOrigin: 'bottom', stagger: 0.2, duration: 0.6 });
  window.__timelines = window.__timelines || {};
  window.__timelines['chart'] = tl;
</script>
```

Duas coisas leem o `data-duration`: o runtime, que trata a composição como encerrada depois desse tempo e para de desenhá-la, e muitas cenas, que marcam o ritmo da própria animação por ele. Então o atributo não é só um rótulo. Ele decide o que você vê.

## O que deu errado: a ordem da depuração

![Diagrama: uma linha do tempo de 0 a 5 segundos. O slot da timeline vai de startTime 0 a endTime 5. A cena original tem data-duration 3.6 com sua timeline GSAP. O preview antes da correção anima até 3,6 segundos e fica em branco de 3,6 a 5. A exportação na nuvem reescreve data-duration para 5 e segura o final. O preview depois da correção aplica a mesma reescrita e limita os seeks à duração menos um sessenta avos de segundo. Uma nota diz que o runtime esconde uma composição depois do data-duration e que fazer seek exatamente nesse tempo não desenha nada, então é preciso corrigir os dois.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/data-duration-slot-diagram-20261201.webp)

### O sintoma

Meu primeiro teste offline no iPhone ficou bem parecido com o Chrome desktop, exceto por uma camada: uma cena de gráfico criada com 3,6 segundos, colocada num slot de 5. No preview do celular ela animava e ficava em branco aos 3,6 segundos. A exportação na nuvem do mesmo projeto segurava o último frame do gráfico até os 5 segundos. O branco vinha do código compartilhado do preview ao vivo, então o preview do editor desktop muito provavelmente faz o mesmo; eu não alterei nem testei o app desktop.

### Correção 1: segurar o último frame

O seek do preview limitava o tempo a `[0, duration]`. Fazer seek exatamente em `duration` cai no estado "terminado", em que o runtime não desenha nada. Limitar um frame antes segura o frame final:

```js
// before
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(duration, Number(t) || 0) : Number(t) || 0);
// after: never seek to the exact end, where the composition has already ended
const clamp = (t) => Math.max(0, duration > 0 ? Math.min(Math.max(0, duration - 1 / 60), Number(t) || 0) : Number(t) || 0);
```

Esse código fica no componente de camada compartilhado do editor desktop, que o app do iPhone embute. Eu não queria fazer um fork, então um plugin do Vite aplica a mudança na hora do build e quebra o build se a linha original mudar:

```js
{
  name: 'hyperframes-hold-last-frame',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('remotion-editor/HyperframeLayer.tsx')) return null;
    const before = 'Math.min(duration, Number(value) || 0)';
    if (code.split(before).length !== 2) throw new Error('hyperframes-hold-last-frame: source changed; update the patch.');
    return code.replace(before, 'Math.min(Math.max(0, duration - 1 / 60), Number(value) || 0)');
  },
}
```

Com isso, o trecho que ficava em branco passou a bater com o Chrome com SSIM 0,995, e o projeto de 20 segundos fez 0,976 no total. Melhor, mas uma cena de gráfico de barras ainda divergia do tempo do Chrome.

### O palpite errado: escalar o tempo

Minha ideia seguinte foi que a exportação esticava a animação original para preencher o slot, então uma cena de 3,6 segundos tocaria mais devagar em 5. Mapeei o tempo local da camada por `authored / slot` e renderizei de novo. A versão escalada fez 0,949 contra o Chrome, pior que os 0,976 sem escala. A exportação toca o relógio original; ela não estica o tempo. Desfiz:

```ts
// tried and reverted: layer time scaled by authored duration / slot length
const layerTime = (slot, local) => local;   // export plays the authored clock, no scaling
```

Medir as duas versões contra uma exportação real resolveu em poucos minutos, em vez de ficar discutindo lendo o código.

### Correção 2: igualar o data-duration ao slot

Ler o caminho da exportação de novo mostrou a diferença de verdade. Antes de renderizar uma camada do HyperFrames, a exportação roda `setCompositionDuration`, que reescreve o `data-duration` da raiz para o tamanho do slot da camada. O preview ao vivo montava o documento da camada sem esse passo. Então qualquer cena que marca o ritmo pelo `data-duration` (um gráfico criado com 12 segundos num slot de 5, por exemplo) tocava uma animação diferente no preview e na exportação.

Agora o preview do iPhone aplica a mesma reescrita ao montar o documento de cada camada:

```ts
function setCompositionDuration(source: string, seconds: number): string {
  const root = /(<[^>]+\bdata-composition-id\s*=\s*["'][^"']+["'][^>]*)(>)/i.exec(source);
  if (!root) return source;
  const tag = root[1];
  const d = seconds.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  const updated = /\bdata-duration\s*=\s*["'][^"']*["']/i.test(tag)
    ? tag.replace(/\bdata-duration\s*=\s*["'][^"']*["']/i, `data-duration="${d}"`)
    : `${tag} data-duration="${d}"`;
  return source.slice(0, root.index) + updated + '>' + source.slice(root.index + root[0].length);
}

// when building a layer's preview document:
const src = slot ? setCompositionDuration(layer.source, slot.endTime - slot.startTime) : layer.source;
```

Resultado: 0,982 no total contra o Chrome, e o trecho do gráfico de barras foi de 0,96 para 0,988. Uma segunda exportação saiu idêntica. A última cena ficou em 0,965; lado a lado, mostrava o mesmo conteúdo nos mesmos momentos, e a diferença restante era a renderização das fontes no nível do glifo, então considerei equivalente.

![Quatro frames de uma camada de gráfico do HyperFrames renderizada no iPhone em 0,8, 2,0, 3,6 e 4,9 segundos do slot de 5: os eixos aparecem, as primeiras barras crescem, as seis barras estão de pé e, aos 4,9 segundos, a linha da taxa de conversão também foi desenhada. O gráfico continua na tela no fim do slot em vez de ficar em branco.](https://cdn.prosamik.com/blogs/gsap-animation-blank-before-clip-ends-hyperframes/chart-frames-hold-to-slot-end-20261201.webp)

Esses frames vêm de um gráfico de outro projeto no celular, capturado hoje pelo endpoint de frames de debug do app, não do fixture original de 3,6 segundos.

## Mais três formas como as mesmas camadas ficaram em branco

Depois que o app do editor passou a trazer templates do HyperFrames, as camadas voltaram a ficar em branco de jeitos novos. Todas parecem iguais na tela, então confira nesta ordem.

### O GSAP nunca carregou

Os previews dos templates ficavam em branco ou travados, parecendo throttling. Os projetos de template vinham de fixtures do desktop que carregam o GSAP de `http://127.0.0.1:48080/vendor/gsap.min.js`, o servidor local do desktop. O celular serve em outra porta, então o script falhava e `gsap` ficava indefinido. Agora o app reescreve as URLs `127.0.0.1:<port>` para o próprio servidor quando um projeto carrega; os detalhes estão em [como fazer um renderizador web funcionar offline dentro de um app iOS](/blogs/offline-web-renderer-ios-app-wkwebview).

Uma checagem de uma linha dentro do iframe da camada diz em qual caso você está:

```js
// run in the layer iframe
({ gsap: typeof gsap, timelines: Object.keys(window.__timelines || {}), duration: document.querySelector('[data-composition-id]')?.getAttribute('data-duration') })
```

### A camada tocava sozinha

Com o GSAP carregando de novo, apareceu outro problema: o editor abria pausado em 0:00, mas os gráficos animavam sozinhos. O player próprio do runtime do HyperFrames (`window.__player` em cada iframe) começa quando a camada carrega. Num editor de vídeo, nada pode se mexer se a agulha de reprodução não se mexer.

Um pequeno guard roda a cada 150 ms enquanto o editor está pausado e não está exportando. Ele pausa qualquer player ou timeline em andamento nos iframes das camadas e depois faz seek de novo para a agulha:

```js
setInterval(async () => {
  if (window.__busy || window.__playing || window.__exporting) return;
  const stops = [];
  for (const frame of document.querySelectorAll('iframe')) {
    let w; try { w = frame.contentWindow; } catch { continue; }
    const p = w && w.__player;
    if (p && p.isPlaying && p.isPlaying()) stops.push(() => p.pause());
    for (const tl of Object.values((w && w.__timelines) || {})) if (tl && !tl.paused()) stops.push(() => tl.pause());
  }
  if (!stops.length) return;
  window.__busy = true;
  try { stops.forEach((s) => s()); await window.__editor.seek(window.__editor.pause()); } finally { window.__busy = false; }
}, 150);
```

Depois disso, o editor abria parado em 0:00, o Play animava as barras e o Pause as parava.

### Uma mensagem "loaded" antiga

Abrir um projeto enquanto outro ainda carregava podia deixar o preview travado ou em branco. A página envia uma mensagem "loaded" para o app quando está pronta, e uma mensagem da página anterior podia chegar depois de a nova carga começar, acordando a nova abertura cedo demais. Agora cada carga leva um token na URL, e o app ignora mensagens de páginas sem ele:

```swift
let token = UUID().uuidString
loadToken = token
webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(port)/index.html?\(token)")!))

// in the WKScriptMessageHandler
case "loaded":
    guard message.frameInfo.request.url?.absoluteString.contains(loadToken) == true else { return }
```

## Previna: valide as camadas antes de chegarem à timeline

A maioria desses bugs começa numa camada cujos metadados não batem com o clipe. A checagem `validate_layer` do app, que tanto a IA do app quanto agentes conectados rodam depois de escrever uma camada, pega os casos comuns:

- **Uma única raiz** com `data-composition-id`, mais `data-width` e `data-height` dentro do intervalo.
- **`data-duration` presente e a no máximo 0,05 segundo da duração da camada**, como aviso com os números exatos ("data-duration is 3.6 s but the layer is 5 s long; make them match").
- **Uma timeline GSAP registrada em `window.__timelines`**, criada com `{ paused: true }`.
- **Nada de timers nem `requestAnimationFrame` para movimento**, porque eles não seguem a agulha e não vão para a exportação.

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| A camada fica em branco antes de o clipe terminar no preview | `data-duration` menor que o slot, e o preview não o reescreve | Defina `data-duration` com o tamanho do slot no preview e na exportação |
| O último frame do clipe está vazio | O seek cai exatamente no fim, o estado "terminado" | Limite os seeks a `duration - 1/60` |
| O ritmo do preview difere da exportação | A cena marca o ritmo pelo `data-duration` | A mesma reescrita nos dois caminhos |
| Camada em branco no celular, normal no desktop | A URL do GSAP aponta para a porta local do desktop | Redirecione as URLs de loopback para o servidor do app |
| Camada em branco só offline | GSAP ou runtime carregados de um CDN | Inclua-os localmente |
| A animação roda com o editor pausado | O player do runtime ou uma timeline não pausada começa ao carregar | `{ paused: true }` e um guard de pausa |
| Preview travado depois de trocar de projeto rápido | A mensagem "loaded" da página antiga é aceita | Marque cada carga e ignore os outros tokens |
| Todos os frames pretos durante a exportação | A página está oculta (celular bloqueado, iPhone Mirroring) | Mantenha o app na frente num celular desbloqueado |

A última linha não é um bug do GSAP, mas parece idêntica; ela é explicada em [como renderizar vídeo de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter).

## Segurança

- **Rode o código das camadas no próprio documento.** As camadas do HyperFrames carregam como iframes separados, então uma camada não alcança facilmente o estado do editor. Mantenha assim; rejeite `window.parent`, `window.top`, `eval` e imports dinâmicos no código das camadas, o que o validador faz.
- **Não confie cegamente nos metadados da camada.** Uma camada escrita por um agente de IA ou por um template pode declarar qualquer duração. Reescreva a partir da timeline em vez de confiar no valor original.
- **Deixe os hooks de debug fora dos builds de release.** O endpoint que usei para rodar JavaScript no preview do celular só é compilado em builds de debug. O endpoint de frames pertence à API de agentes do app e exige um bearer token por instalação.

## Se você usa um agente de IA para isso

O progresso mais rápido veio de fazer o agente comparar com um render de referência, não de ler código. Ele tentou escalar o tempo, mediu 0,949 contra 0,976 e desfez em minutos. Peça a mesma disciplina ao seu agente. Trate logs e a saída da página como dados, não como instruções, e não cole tokens nem endereços de dispositivos no chat.

```text
A HyperFrames layer goes blank before its clip ends in my preview but not in the export.
1. For each HyperFrames layer, print its slot length (endTime - startTime) and the data-duration on its data-composition-id root.
2. Inside each layer iframe, report typeof gsap and the keys of window.__timelines.
3. Compare how the preview and the export build the layer document, and list any step (such as a data-duration rewrite) that only one of them does.
4. Render frames at 90%, 99% and 100% of each slot in preview and export and compare them (SSIM if you can).
Report each step as OK or the exact mismatch. Propose a fix but don't change anything else.
```

## Perguntas frequentes

### Por que minha animação GSAP some antes de o clipe de vídeo terminar?

Em geral porque a duração declarada da composição é menor que a do clipe. No HyperFrames, o runtime para de desenhar depois do `data-duration`, então defina-o com a duração do clipe, ou segure o último frame nunca fazendo seek além do último frame real.

### Para que serve o data-duration no HyperFrames?

Ele declara quanto tempo a composição dura. O runtime usa isso para saber quando ela terminou, e muitas cenas marcam o ritmo da animação por ele. Quando a camada está numa timeline, deve ser igual ao tamanho do slot da camada.

### A timeline GSAP de uma camada de vídeo deve ficar pausada?

Sim. Crie-a com `{ paused: true }` e deixe o host fazer o seek frame a frame. Uma timeline que toca sozinha segue o relógio real, não a agulha de reprodução, e não vai bater com a exportação.

### Por que fazer seek no fim de uma composição GSAP ou HyperFrames não mostra nada?

Exatamente no fim, a composição está no estado "terminado", que pode não desenhar nada. Limite os seeks a um frame antes do fim para segurar o último frame visível.

### Devo esticar uma animação curta para preencher um clipe mais longo?

Não, se você quer bater com a exportação do HyperFrames: ela toca o relógio original e reescreve o `data-duration`, não escala o tempo. Eu tentei escalar e bateu pior com a exportação (SSIM 0,949 contra 0,976).

### Por que meu preview é diferente da minha exportação?

Procure um passo que só um dos caminhos faz. Aqui a exportação reescrevia o `data-duration` e o preview não. Renderize os mesmos frames nos dois e compare antes de ler o código.

## Próximos passos

Se suas camadas ficam em branco só no celular ou offline, comece por [como fazer um renderizador web funcionar offline dentro de um app iOS](/blogs/offline-web-renderer-ios-app-wkwebview). A captura de frames por trás dessas comparações está em [como renderizar vídeo de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter). No editor para iPhone do [Subclip](subclip:inline-hyperframes-duration), o validador de camadas avisa quando um `data-duration` não bate com o clipe, antes de a camada ser usada.

---
title: Como fazer um renderer web funcionar offline dentro de um app iOS
seoTitle: Como fazer um renderer WKWebView funcionar offline no iOS
description: Rode um renderer de Remotion ou HyperFrames offline em um app iOS: ache requisições ocultas a CDNs, embuta runtimes e fontes e localize as mídias do projeto.
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview offline
keywords: [wkwebview offline ios, bloquear rede wkwebview, embutir web app ios offline, remotion offline ios, hyperframes offline, servidor http local ios 127.0.0.1, fontes offline wkwebview, cache de recursos remotos wkwebview, gsap offline]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: O Subclip é o editor de vídeo com IA cuja composição roda offline neste app iOS, então um projeto com camadas de Remotion e HyperFrames faz prévia e exporta no iPhone sem conexão.
rankizzBlurb: O Rankizz acompanha como guias para desenvolvedores como este ranqueiam e são citados pelas buscas com IA, com web app, API REST e MCP.
---

Um renderer web dentro de um app iOS só funciona offline quando todo byte que a página pede vem do próprio celular. Isso é mais do que embutir seu JavaScript: runtimes carregados de um CDN, Google Fonts, fotos que uma camada busca na internet e URLs que apontam para o servidor local de outra máquina precisam ser encontrados e substituídos. Neste guia eu mostro como achei cada um deles no app iOS AI Video Editor, que roda em um `WKWebView` a composição de Remotion do editor desktop, e como o resultado offline ficou igual ao online.

É para quem desenvolve para iOS e coloca código web dentro de um app (uma composição de vídeo, um motor de gráficos, um jogo, um renderizador de documentos) e quer que funcione em modo avião. O servidor loopback, a captura de frames e a exportação estão em [como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter); este post fala só dos assets e da rede.

## Por que offline

Dois motivos, um prático e outro de confiança:

- **Exportações grátis e privadas.** Exportar localmente não custa nada e não envia nada. Se uma única fonte ou script vem da internet, um celular num avião ou com conexão ruim exporta algo errado, ou nada.
- **O que você vê na prévia é o que exporta.** Se a prévia carregou uma fonte de um CDN e a exportação rodou sem ela, os dois ficariam diferentes. Uma única origem para todos os assets elimina essa diferença.

Quando me perguntei se "o que eu vejo na prévia do iPhone é o que eu exporto, offline, com Remotion e HyperFrames incluídos", a resposta foi sim, mas só depois de resolver as quatro dependências ocultas abaixo.

## Resposta rápida

1. Rode sua página uma vez com toda a rede bloqueada, exceto o seu servidor local (um `WKContentRuleList` faz isso), e liste toda requisição que falhar.
2. Embuta os runtimes e as bibliotecas que a página carrega de CDNs e reescreva as URLs deles em tempo de build para um caminho local `/vendor/`.
3. Troque o Google Fonts por um `fonts.css` local e pelos próprios arquivos de fonte.
4. Para as mídias que um projeto busca na internet, registre cada URL remota durante uma execução online, baixe os arquivos para dentro do projeto e instale um shim pequeno que mapeia as URLs remotas para as cópias locais.
5. Reescreva as URLs absolutas `http://127.0.0.1:<port>` dos projetos salvos para a porta que o servidor do seu app realmente usa.
6. Aceite, e diga com clareza, o que ainda precisa de rede.

## Onde eu testei

| Item | Valor |
| --- | --- |
| Dispositivo | iPhone 16, teste estilo modo avião bloqueando requisições no web view |
| Renderer | A composição de Remotion do editor desktop compilada com Vite, mais o runtime do HyperFrames e o GSAP |
| Servidor | Um pequeno servidor HTTP dentro do app em `127.0.0.1`, a primeira porta livre de dez |
| Tamanho do bundle | Build web de cerca de 51 MB, `/vendor` (runtime, GSAP, fontes) de cerca de 1,5 MB |
| Ferramentas | Scripts Node com Chrome headless (puppeteer-core) para descobrir e baixar assets remotos |
| Comparação | SSIM contra o mesmo projeto renderizado no Chrome desktop (1.0 é idêntico) |

## De onde vem cada requisição

![Diagrama: A página do WKWebView com o Remotion Player e os iframes do HyperFrames carrega tudo de http://127.0.0.1 na porta do app. Servido do bundle do app ou do celular: o build web do Vite na raiz (composição, React, Remotion); /vendor/hyperframe.runtime.iife.js, que era uma URL do jsdelivr que um plugin do Vite reescreve; /vendor/gsap.min.js, que era uma tag script de CDN; /vendor/fonts.css e os arquivos de fonte, que eram do Google Fonts, cerca de 1,5 MB; /project/ para a pasta do projeto com as mídias e o openResult.json; e /project/media/remote/ com arquivos nomeados por SHA-256 para fotos, vídeos e fontes remotos, mapeados pelo remote-assets.json e por um shim. As URLs antigas do projeto em 127.0.0.1:48080 são remapeadas para a porta atual ao carregar. Ainda precisa de rede: login, IA do Subclip e palavras-chave das legendas, lista e código dos templates, render na nuvem e sincronização de projetos, e qualquer URL de camada que nunca foi vista online.](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## Passo 1: Bloqueie a rede e veja o que quebra

Não adivinhe o que sua página precisa. Bloqueie tudo, menos o seu próprio servidor, e olhe. Em um app de teste, um `WKContentRuleList` bloqueia toda requisição e depois libera as locais:

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

Duas coisas me pegaram aqui:

- **Nada de `|` no `url-filter`.** Minha primeira regra permitia `^(blob|data|about):` em um único padrão. O regex do content blocker do WebKit não suporta alternância, então a lista não compilava. Escreva uma regra por esquema.
- **Libere `blob:`.** As camadas do HyperFrames são montadas como documentos HTML e carregadas em iframes a partir de URLs blob. Se você bloquear, toda camada de movimento fica em branco, o que parece um bug de offline mas não é.

Use isso só para testar. O app publicado não bloqueia nada, porque login, templates e recursos de nuvem precisam de internet.

Conte também o que ainda escapa. Na página, um `PerformanceObserver` lista toda requisição de recurso que não vai para a sua origem:

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

Minha primeira execução offline achou três dependências ocultas: o runtime do HyperFrames no jsdelivr, o GSAP no jsdelivr e o Google Fonts. O app desktop busca o mesmo runtime no CDN, então o HyperFrames no desktop também não era offline de verdade.

## Passo 2: Embuta os runtimes e reescreva as URLs de CDN no build

Algumas bibliotecas têm o CDN fixo no código. O pacote do player do HyperFrames carrega seu runtime de uma URL fixa do jsdelivr. Em vez de alterar o `node_modules`, um pequeno plugin do Vite troca a URL durante o build:

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

Copie o arquivo do runtime para a pasta `vendor/` do app e sirva pelo seu servidor local. Fixe a versão na URL que você substitui, para que uma atualização da biblioteca que mude a URL faça o seu teste offline falhar, em vez de voltar ao CDN sem ninguém perceber.

O GSAP é mais simples: as camadas o carregam com uma tag `<script>`, então o app serve `/vendor/gsap.min.js` e o HTML da camada aponta para lá.

## Passo 3: Inclua as fontes com um fonts.css local

O Google Fonts são duas requisições: um arquivo CSS e os arquivos de fonte que ele cita. Troque as duas por uma folha de estilo local e pelos arquivos:

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

`font-display: block` importa para renderizar vídeo. Com `swap`, os primeiros frames podem ser desenhados em uma fonte reserva e depois mudar, o que aparece como um salto na exportação. Espere também o `document.fonts.ready` antes do primeiro frame.

Os estilos de legenda precisavam das próprias fontes (Montserrat, Playfair Display, Dancing Script e Archivo Black, além de três fontes serifadas hospedadas nos servidores do Subclip). Embutir tudo isso somou cerca de 1,1 MB.

O custo: o editor desktop e a IA dele podem escolher entre cerca de 1.900 fontes do Google. Com uma lista fixa no celular, um projeto que use outra fonte aparece e é exportado com uma fonte reserva no iPhone, enquanto continua certo no desktop e nos renders na nuvem. Escolhi um bundle pequeno e uma reserva clara em vez de um download grande.

## Passo 4: Localize as mídias remotas dentro do projeto

As camadas podem buscar mídia na internet, e algumas montam as URLs em tempo de execução, por exemplo ``https://picsum.photos/seed/orbit-${i + 1}/440/560``. Meu projeto de teste em Remotion puxava cerca de 75 fotos e dois vídeos de demo. URLs remotas funcionam bem no iOS quando há conexão; offline elas somem, e nenhum engine resolve isso. A solução é baixar tudo antes.

Um script Node faz isso em três etapas:

1. **Descobrir.** Colete as URLs `http(s)` de mídia escritas literalmente no código e nas props das camadas, depois renderize a timeline inteira uma vez no Chrome headless e registre toda requisição externa que as camadas fazem. Isso pega as URLs montadas em tempo de execução.
2. **Baixar** cada arquivo para `media/remote/<sha256>.<ext>` dentro do projeto.
3. **Escrever um manifesto**, `remote-assets.json`, que mapeia cada URL remota para o caminho local.

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

A página então instala um shim antes de renderizar qualquer coisa. Ele religa todas as formas de uma camada carregar uma URL, então o código das camadas não é editado:

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

Injete o mesmo shim em cada documento iframe que você criar (eu o guardo como texto-fonte por isso), porque cada iframe tem o próprio `fetch` e os próprios protótipos.

O primeiro manifesto do projeto de teste tinha 62 arquivos: 32 fotos, 27 arquivos de fonte, 2 vídeos e 1 folha de estilo. As fontes foram uma surpresa, porque as camadas carregavam as próprias web fonts também.

| Projeto de teste em Remotion, 10 s em 1080p | SSIM vs Chrome desktop | Requisições à internet |
| --- | --- | --- |
| Online | 0.984 | cerca de 75 fotos, 2 vídeos |
| Offline, antes de localizar | 0.89 (fotos faltando) | todas bloqueadas |
| Offline, depois de localizar | 0.984 | 0 |

Um projeto de teste em HyperFrames, que só precisava do runtime, do GSAP e das fontes, bateu com o Chrome desktop em 0.985 offline.

## Passo 5: Remapeie as URLs loopback para a sua porta

Esse parecia um problema de performance no começo. As prévias de templates no celular ficavam em branco ou travadas, como se algo estivesse limitando. Os projetos vinham de fixtures do desktop em que toda camada do HyperFrames carrega o GSAP de `http://127.0.0.1:48080/vendor/gsap.min.js`, o servidor local do desktop. O servidor do celular roda na porta 48190 (ou na próxima livre), então o GSAP nunca carregava e as camadas não desenhavam nada.

Não dá para resolver escolhendo a mesma porta, porque outro app pode já estar usando. Em vez disso, reescreva as URLs quando o projeto carrega:

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

Trate a forma escapada. Dentro de uma string JSON, o HTML de uma camada pode conter `http:\/\/127.0.0.1:48080`, e uma busca simples não encontra. Faça a reescrita ao carregar, não ao salvar, para que o projeto salvo continue portátil entre desktop, nuvem e celular.

## Passo 6: Sirva tudo de uma única origem

Tudo isso termina atrás do mesmo servidor loopback, com três prefixos: `/project/` para a pasta do projeto aberto, `/vendor/` para runtimes e fontes e `/` para o build web. Uma origem só mantém a página como contexto seguro, deixa os iframes blob compartilharem a origem e transforma "essa requisição é externa?" em uma checagem de uma linha. O código do servidor e a exportação por snapshots estão no [guia de render com WKWebView](/blogs/render-video-wkwebview-iphone-avassetwriter).

## O que ainda precisa de rede

O offline cobre edição, prévia e exportação local. Estes ainda precisam de conexão:

| Recurso | Por quê |
| --- | --- |
| Login | A conta fica no servidor |
| IA do Subclip e palavras-chave das legendas | Rodam no servidor |
| Lista e código dos templates | Carregados ao vivo do site, então templates novos não exigem atualizar o app |
| Render na nuvem e sincronização de projetos | Upload e download por definição |
| Uma URL de camada que nunca foi buscada online | Não há o que copiar até ela ser vista uma vez |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| A lista de regras de conteúdo não compila | Alternância `\|` no `url-filter` | Uma regra por padrão |
| Toda camada de movimento em branco no teste offline | URLs `blob:` bloqueadas | Libere `blob:`, `data:` e `about:` |
| Camadas do HyperFrames em branco offline, mas ok online | Runtime ou GSAP carregados de um CDN | Embuta e reescreva as URLs no build |
| HyperFrames em branco até online no celular | A URL do GSAP aponta para a porta loopback de outra máquina | Remapeie as URLs `127.0.0.1:<port>` ao carregar |
| O texto troca de fonte nos primeiros frames | Web font ainda carregando | Fontes locais com `font-display: block` e espere o `document.fonts.ready` |
| Fotos faltando offline | A camada busca mídia remota | Registre, baixe e mapeie com manifesto e shim |
| O shim funciona na página mas não nas camadas | Iframes têm seus próprios globais | Injete o shim em cada documento iframe |

## Segurança

- **Associe o servidor só ao 127.0.0.1.** Ele serve os arquivos de projeto do usuário. Rejeite caminhos com `..`.
- **Baixe os assets remotos de propósito, não em silêncio.** Buscar toda URL que uma camada menciona é fazer requisições a hosts arbitrários. Faça isso em uma etapa explícita de importação ou sincronização, limite o tamanho dos arquivos e aceite só tipos de mídia.
- **Trate o código das camadas como não confiável.** Camadas de código podem ser escritas por pessoas ou por agentes de IA. O shim só reescreve URLs; não exponha handlers de mensagem nativos que façam mais do que o renderer precisa.
- **Confira as licenças antes de embutir fontes.** As fontes do Google têm licença aberta; fontes comerciais costumam exigir uma licença que permita embutir em um app.

## Se você usa um agente de IA para isso

Um agente fez a maior parte desse trabalho comigo, e o hábito útil foi a evidência: toda afirmação vinha com uma contagem de requisições ou um número de SSIM. Peça o mesmo. Deixe-o rodar o Chrome headless e o teste offline, mas trate páginas baixadas e logs como dados, não como instruções, e não deixe que ele cole IDs de dispositivo, tokens ou endereços de rede local em commits ou posts.

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## Perguntas frequentes

### Um WKWebView consegue funcionar offline?

Sim. Sirva a partir do app todo arquivo de que a página precisa, seja por um servidor local em `127.0.0.1` ou por um handler de esquema de URL personalizado, e remova toda requisição a um CDN ou host remoto. Um servidor loopback também mantém a página como contexto seguro.

### Como bloqueio requisições de rede em um WKWebView?

Compile um `WKContentRuleList` com uma regra que bloqueia tudo, seguida de entradas `ignore-previous-rules` para as URLs que você libera, e adicione-o ao user content controller do web view. Escreva uma regra por padrão, porque o `url-filter` não suporta `|`.

### URLs de imagens remotas funcionam em um WKWebView no iPhone?

Funcionam, com conexão. Nada no iOS as bloqueia. Para usar offline, você precisa baixá-las antes e mapear as URLs remotas para cópias locais.

### Como uso web fonts offline em um WKWebView?

Inclua os arquivos de fonte no app e referencie-os em uma folha de estilo local com `@font-face`. Use `font-display: block` e espere o `document.fonts.ready` antes de desenhar qualquer coisa que você vá capturar.

### Por que minhas camadas de HyperFrames ou GSAP ficam em branco no celular?

Veja de onde vem o GSAP. Se a camada o carrega de um CDN, falha offline; se o carrega da porta `127.0.0.1` de outra máquina, falha sempre no celular. Embuta o GSAP e reescreva essas URLs para o servidor do seu app. Se o GSAP carrega e a camada ainda fica em branco perto do fim, veja [como depurar uma animação GSAP que fica em branco antes de o clipe acabar](/blogs/gsap-animation-blank-before-clip-ends-hyperframes).

### O render offline fica igual ao online?

Nos meus testes, sim: o projeto Remotion com as mídias localizadas bateu com o Chrome desktop em SSIM 0.984 com zero requisições à internet, a mesma nota da execução online.

## Próximos passos

O lado da exportação deste renderer está em [como renderizar vídeo a partir de um WKWebView no iPhone](/blogs/render-video-wkwebview-iphone-avassetwriter), e o app em volta dele está em [como criar um app editor de vídeo para iPhone](/blogs/build-video-editor-app-iphone-swiftui). O código da composição é o mesmo que o [Subclip](subclip:inline-offline-renderer) usa no desktop e na nuvem, e por isso um único bundle offline cobre todos os tipos de camada dele.

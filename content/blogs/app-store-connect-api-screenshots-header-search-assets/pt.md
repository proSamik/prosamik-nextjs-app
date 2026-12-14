---
title: Como subir screenshots, header e assets de resultados de busca da App Store com a API do App Store Connect
seoTitle: Suba a imagem de header e screenshots da App Store via API
description: Suba screenshots de iPhone e iPad, o header da página do produto do iOS 27 e o vídeo dos resultados de busca pela API do App Store Connect, com scripts Node.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, imagem de header app store, subir screenshots api app store connect, capturas de tela app store connect api, vídeo dos resultados de busca app store, header da página do produto ios 27]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: O app deste guia é o Viral Captions do Subclip para iPhone e iPad, e o Subclip também grava e edita os vídeos curtos de tela que viram um asset de resultados de busca.
rankizzBlurb: O Rankizz acompanha como a landing page do seu app e seus guias sobre a loja ranqueiam no Google e são citados pela busca com IA depois de screenshots e header novos.
---

Dá para subir todos os visuais da página de um app na App Store com a API do App Store Connect: os screenshots de iPhone e iPad pelos screenshot sets, e o novo header da página do produto e o asset de resultados de busca do iOS 27 pela App Asset Library e pelos placements. Este guia mostra os dois fluxos com os scripts Node reais que usamos em 13 de dezembro de 2026 para publicar 6 screenshots de iPhone, 6 de iPad, uma imagem de header de 3840x1646 e um vídeo de resultados de busca de 5 segundos para o nosso app iOS Viral Captions, do [Subclip](subclip:inline-viral-captions) (versão 2.0). Tudo foi processado, e os scripts não enviaram nada para revisão.

É para quem desenvolve para iOS e já tem uma chave da API do App Store Connect, ou quer passar esse trabalho para um agente de IA. Você precisa de um Mac ou de qualquer máquina com Node 18 ou mais novo, uma chave de API, uma versão em Prepare for Submission e os arquivos de imagem e vídeo prontos. Os IDs e chaves abaixo são placeholders (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Resposta rápida

Os screenshots e os novos assets criativos usam duas partes diferentes da API.

1. **Screenshots**: encontre a localização da versão, encontre ou crie uma entrada `appScreenshotSets` para o tipo de tela (`APP_IPHONE_67` para 1290x2796, `APP_IPAD_PRO_3GEN_129` para 2732x2048), reserve cada arquivo com `POST /v1/appScreenshots`, faça `PUT` dos bytes em cada URL de `uploadOperations` e depois um `PATCH` no screenshot com `uploaded: true` e o `sourceFileChecksum` em MD5. Espere o `assetDeliveryState` chegar a `COMPLETE`.
2. **Header e asset de resultados de busca**: `GET /v1/apps/{id}/assetLibrary`, crie um registro `appAssetLibraryImages` ou `appAssetLibraryVideos` com `category: "CREATIVE_ASSETS"`, suba as partes, faça `PATCH` com `uploaded: true`, consulte o `state` do asset e depois `POST /v1/appAssetLibraryPlacements` com `placementType` `PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET` e uma relação com a `appStoreVersionLocalization`.

Os dois vão para o App Review junto com a versão. Conferi cada endpoint e enum deste post na especificação OpenAPI da API do App Store Connect da Apple, versão 4.6.1.

![Onde cada asset aparece na App Store: o asset de resultados de busca (APP_STORE_SEARCH_RESULTS_ASSET, uma imagem 3:2 ou um vídeo de 5 a 30 segundos) aparece na busca, tocar no app abre o header da página do produto (PRODUCT_PAGE_HEADER_ASSET, imagem ou vídeo de 3840x1646), rolar para baixo mostra os screenshot sets de iPhone de 6,9 polegadas e de iPad de 13 polegadas, e a localização da versão na App Store guarda os placements e os screenshot sets](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## O que mudou no iOS 27: header e assets de resultados de busca

O iOS 27 traz dois assets criativos novos para a presença do app na App Store: um **header da página do produto**, largo, no topo da página, e um **asset de resultados de busca** que aparece para o seu app na busca da App Store. Os dois podem ser imagem ou vídeo, os dois têm uma área segura onde tudo que importa precisa caber, e os dois são ligados por localização da versão, igual aos screenshots.

Estas são as especificações que seguimos e que o App Store Connect aceitou:

| Asset | Tamanho | Formato | Área segura | Observações |
| --- | --- | --- | --- | --- |
| Header da página do produto | 3840x1646 | Imagem ou vídeo | 1646x661 em x 1097, y 493 | Um asset universal tem que ser PNG |
| Asset de resultados de busca | 3:2, mín. 1920x1280, máx. 3840x2560 | Imagem ou vídeo | 2168x1030 em x 836, y 765 (no tamanho máximo) | Vídeo de 5 a 30 s, 30 ou 60 fps, toca sem som na busca |
| Screenshots de iPhone | 1290x2796 (6,9 polegadas) | PNG ou JPEG | Não se aplica | Tipo de tela `APP_IPHONE_67` |
| Screenshots de iPad | 2732x2048 (13 polegadas, paisagem) | PNG ou JPEG | Não se aplica | Tipo de tela `APP_IPAD_PRO_3GEN_129` |

Nenhum arquivo pode ter canal alfa. Achate cada PNG sobre um fundo sólido antes de subir (o ImageMagick faz isso com `-background white -alpha remove -alpha off`).

Nosso header tinha o logo e o nome do Subclip, a frase "Add viral captions in one tap", uma fileira de sete cards de estilos de legenda e uma mão apontando que toca a palavra "tap". Tudo que importa fica dentro da área segura de 1646x661 no meio.

![O header da página do produto do Viral Captions na App Store, de 3840x1646, mostrado em tamanho reduzido: o logo do Subclip e o nome em azul e verde-azulado no topo, o título "Add viral captions in one tap" e uma fileira de sete cards verticais de estilos de legenda com criadores falando, incluindo "Dynamic Captions" no card do meio, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" e "that already look good feel native", com uma mão amarela em 3D tocando a palavra "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Esse header parado foi a primeira versão. Um dia depois, trocamos ele por um vídeo de header de 6 segundos: o logo e o título começam no centro enquanto uma mão toca "tap", o texto desliza para o topo, os sete vídeos de legenda chegam um por um e todos os cards brilham juntos no fim. Ele subiu pelo mesmo fluxo da App Asset Library, como um asset `appAssetLibraryVideos` com um `referenceName` novo, depois de apagar o placement antigo do header (veja "Substitua um header ou asset de busca que você já colocou" abaixo).

![O vídeo de header do Viral Captions, animado: o logo do Subclip e "Add viral captions in one tap" no centro enquanto uma mão amarela em 3D apontando toca "tap" com uma onda; depois o texto desliza para o topo, sete vídeos verticais de estilos de legenda com criadores chegam um por um da esquerda para a direita, e todos os cards brilham juntos no fim.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

O asset de resultados de busca era um vídeo de 1920x1280, 30 fps, com exatamente 5,0 segundos e sem faixa de áudio: logo e título em cima e, embaixo, uma parede de sete colunas de cards de legenda rolando na vertical, colunas alternadas subindo e descendo. Cada coluna anda exatamente uma repetição em 5 segundos, então o último frame é igual ao primeiro e o loop não tem emenda.

![Três frames do vídeo de resultados de busca de 1920x1280, em 0 s, 1,25 s e 2,5 s: cada frame mostra o logo do Subclip e o título "Add viral captions in one tap" sobre branco no topo e, embaixo, sete colunas de cards de estilos de legenda com criadores que sobem e descem entre um frame e outro](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Ambiente

| Item | Valor |
| --- | --- |
| Máquina | Mac, Node 18+ (`fetch` e `crypto` nativos, sem pacotes) |
| API | API do App Store Connect, especificação OpenAPI 4.6.1 |
| App | Um app iOS, versão 2.0 em Prepare for Submission, uma localização (inglês) |
| Arquivos | 6 PNGs de iPhone 1290x2796, 6 PNGs de iPad 2732x2048, PNG de header 3840x1646, MP4 de busca 1920x1280 |
| Data | 13 de dezembro de 2026 |

## Autenticação em resumo

A API recebe um JWT de vida curta, assinado com ES256 usando a sua chave `.p8`. A configuração completa (criar a chave, escolher um papel, um arquivo de documentação para o seu agente) está em [Como automatizar o App Store Connect com a API REST e um script de agente de IA](/blogs/launch-ios-app-app-store-connect-api-agent). Aqui vai o helper pequeno que todos os scripts abaixo usam. Ele não precisa de pacotes.

O detalhe que pega muita gente: o `crypto.sign` do Node devolve por padrão uma assinatura DER, e o JWT precisa da forma crua de 64 bytes, então passe `dsaEncoding: "ieee-p1363"`.

```js
// asc.cjs: token + tiny API helper. Key file lives outside the repo.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KEY_ID = process.env.MY_KEY_ID;        // e.g. set in a shell profile, never in the repo
const ISSUER_ID = process.env.MY_ISSUER_ID;
const key = fs.readFileSync(path.join(os.homedir(), '.appstoreconnect/private_keys', `AuthKey_${KEY_ID}.p8`));

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' });
  const body = b64({ iss: ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${sig.toString('base64url')}`;
}

const TOKEN = jwt(); // valid for about 18 minutes, under Apple's 20 minute limit

async function api(method, url, body) {
  const full = url.startsWith('http') ? url : 'https://api.appstoreconnect.apple.com' + url;
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

module.exports = { api, fs, crypto };
```

Guarde o key ID e o issuer ID em variáveis de ambiente ou num arquivo env na sua pasta pessoal, e o arquivo `.p8` fora de qualquer repositório.

## Passo 1: encontre a versão e a localização dela

Screenshots, header e asset de resultados de busca ficam todos pendurados numa **localização da versão na App Store**, então o primeiro trabalho é pegar o ID dela. Três chamadas só de leitura resolvem.

```js
const { api } = require('./asc.cjs');

const apps = await api('GET', '/v1/apps?filter[bundleId]=com.example.myapp');
const app = apps.data[0];                                   // MY_APP_ID

const versions = await api('GET', `/v1/apps/${app.id}/appStoreVersions?limit=10`);
const v = versions.data.find((x) => x.attributes.versionString === '2.0' && x.attributes.platform === 'IOS');

const locs = await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`);
for (const l of locs.data) {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`);
  console.log(l.id, l.attributes.locale,
    sets.data.map((s) => `${s.attributes.screenshotDisplayType}:${(s.relationships.appScreenshots.data || []).length}`).join(' '));
}
```

A saída mostra quais tamanhos de tela já têm screenshots. No nosso caso, o rascunho da 2.0 tinha herdado da versão 1.x um conjunto antigo `APP_IPHONE_65` com 4 screenshots e um conjunto de iPad com 4 screenshots antigos. Copie o ID da localização que você quer para os seus scripts de upload como `MY_LOCALIZATION_ID`.

## Passo 2: suba screenshots para um screenshot set

Subir um screenshot leva quatro movimentos: encontrar ou criar o conjunto, reservar o screenshot, subir as partes e confirmar com um checksum. A Apple divide o arquivo em partes e, em `uploadOperations`, entrega para cada uma uma URL assinada, o método, os headers, o offset e o tamanho.

![Como subir um screenshot com a API do App Store Connect: encontre o conjunto com GET nos appScreenshotSets da localização, reserve com POST /v1/appScreenshots e fileName mais fileSize, suba as partes com PUT em cada uploadOperation, confirme com PATCH uploaded true mais um checksum MD5 e consulte até o assetDeliveryState ficar COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Tipos de tela e tamanhos

O tipo de tela decide qual tamanho em pixels a Apple aceita. Estes dois cobrem um app moderno de iPhone e iPad:

| Dispositivo | Tipo de tela | Tamanho que subimos |
| --- | --- | --- |
| iPhone de 6,9 polegadas | `APP_IPHONE_67` | 1290x2796 retrato |
| iPhone de 6,1 polegadas | `APP_IPHONE_61` | 1179x2556 retrato (veja Particularidades do envio) |
| iPad de 13 polegadas | `APP_IPAD_PRO_3GEN_129` | 2732x2048 paisagem |

Se você só enviar o conjunto de iPhone de 6,9 polegadas, o App Store Connect reduz esse conjunto para os iPhones menores. Isso só acontece quando não existe um conjunto menor, então apagamos o conjunto antigo de 6,5 polegadas (Passo 4) para os slides novos de 6,9 polegadas aparecerem em todos os iPhones.

### O script de upload

Este é o script de iPhone, enxugado e reformatado para leitura. Ele sobe todos os PNGs de uma pasta na ordem dos nomes de arquivo, então nomeie seus arquivos `01-cover.png`, `02-styles.png` e assim por diante.

```js
// shots.cjs: node shots.cjs ./iphone-pngs
const { api, fs, crypto } = require('./asc.cjs');
const path = require('path');

const LOC = 'MY_LOCALIZATION_ID';
const TYPE = 'APP_IPHONE_67';               // 1290x2796
const dir = process.argv[2];

(async () => {
  // 1. Find or create the set for this display type
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
  if (set && (set.relationships.appScreenshots.data || []).length) {
    console.log('set already has screenshots, stopping');  // replace on purpose, see Step 4
    return;
  }
  if (!set) {
    set = (await api('POST', '/v1/appScreenshotSets', { data: {
      type: 'appScreenshotSets',
      attributes: { screenshotDisplayType: TYPE },
      relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
    } })).data;
  }

  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort()) {
    const buf = fs.readFileSync(path.join(dir, f));

    // 2. Reserve: Apple answers with uploadOperations
    const sc = (await api('POST', '/v1/appScreenshots', { data: {
      type: 'appScreenshots',
      attributes: { fileName: f, fileSize: buf.length },
      relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } },
    } })).data;

    // 3. Upload each part exactly as described
    for (const op of sc.attributes.uploadOperations) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part upload ' + res.status);
    }

    // 4. Commit with the MD5 checksum of the whole file
    await api('PATCH', `/v1/appScreenshots/${sc.id}`, { data: {
      type: 'appScreenshots', id: sc.id,
      attributes: { uploaded: true, sourceFileChecksum: crypto.createHash('md5').update(buf).digest('hex') },
    } });
    console.log('uploaded', f);
  }

  // 5. Give processing a moment, then read the state of every screenshot
  await new Promise((r) => setTimeout(r, 15000));
  const check = await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots`);
  for (const s of check.data) {
    console.log(s.attributes.fileName, s.attributes.assetDeliveryState?.state,
      JSON.stringify(s.attributes.assetDeliveryState?.errors || []));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Confira o assetDeliveryState

O `assetDeliveryState.state` passa por `AWAITING_UPLOAD` e `UPLOAD_COMPLETE` e termina em `COMPLETE` ou `FAILED`. Quando falha, `assetDeliveryState.errors` diz o motivo (o mais comum é o tamanho errado para o tipo de tela). Os nossos 12 screenshots estavam `COMPLETE` já na primeira checagem.

![Os seis screenshots finais de iPhone lado a lado, cada um com 1290x2796: "Add viral captions in one tap" com o logo do Subclip e uma mão segurando um iPhone que mostra "Dynamic Captions", "12 caption styles that keep them watching" com a aba Styles, "Every word perfectly timed" com a timeline de legendas, "Captions in 99 languages" com os chips de idioma, "Export in 1080p ready for every feed" com o card de configurações de exportação e "Make it yours fonts and colors" com o painel de cores](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

O script de iPad é o mesmo com `TYPE = 'APP_IPAD_PRO_3GEN_129'`, só que primeiro apaga os screenshots antigos do conjunto em vez de parar:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Os seis screenshots finais de iPad, 2732x2048 em paisagem, em duas fileiras de três: a capa "Add viral captions in one tap" com duas mãos segurando um iPad que mostra o editor de legendas, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" e "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Ordene os screenshots

Os screenshots aparecem na ordem em que foram adicionados, e é por isso que o script sobe os arquivos na ordem dos nomes. Para reordenar depois sem subir de novo, substitua a lista de screenshots do conjunto com `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` e os IDs na ordem que você quer:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Passo 3: suba o header e o asset de resultados de busca pela App Asset Library

O header e o asset de resultados de busca não usam screenshot sets. Eles ficam na **App Asset Library** do app: você sobe uma imagem ou um vídeo para a biblioteca uma vez e depois cria um **placement** que diz onde ele aparece (`PRODUCT_PAGE_HEADER_ASSET` ou `APP_STORE_SEARCH_RESULTS_ASSET`) e para qual localização da versão.

![Header e asset de resultados de busca pela App Asset Library: 1. pegue a biblioteca com GET /v1/apps/{id}/assetLibrary, 2. crie o asset com POST appAssetLibraryImages ou appAssetLibraryVideos, 3. suba as partes com PUT em cada uploadOperation, 4. confirme com PATCH uploaded true e consulte o estado, 5. posicione com POST appAssetLibraryPlacements e a localização da versão, 6. ele vai para o App Review junto com a versão](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### O fluxo

1. `GET /v1/apps/{id}/assetLibrary` devolve o ID da biblioteca (tipo `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` ou `POST /v1/appAssetLibraryVideos` com `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, um `referenceName` e a relação `assetLibrary`. A resposta traz `uploadOperations`. Um `referenceName` não pode ser reutilizado, então dê um nome novo a cada upload.
3. `PUT` em cada parte, igualzinho aos screenshots.
4. `PATCH /v1/appAssetLibraryImages/{id}` (ou `Videos`) com `uploaded: true`. Esses registros não têm campo de checksum.
5. Consulte o asset com `GET` até o `state` sair de `AWAITING_UPLOAD` e `UPLOAD_COMPLETE`. Os nossos dois arquivos viraram `PREPARE_FOR_SUBMISSION`. `FAILED` vem com `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` com `placementType` e duas relações: `image` ou `video`, e `appStoreVersionLocalization`.

### O script completo

Este é o script que rodamos, reformatado para leitura. Um único loop cuida da imagem de header e do vídeo de resultados de busca.

```js
// creative.cjs: header image + search results video
const { api, fs } = require('./asc.cjs');
const path = require('path');

const APP = 'MY_APP_ID';
const LOC = 'MY_LOCALIZATION_ID';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jobs = [
  { kind: 'Images', file: './assets/header-3840x1646.png',
    placement: 'PRODUCT_PAGE_HEADER_ASSET', rel: 'image' },
  { kind: 'Videos', file: './assets/search-results-video-1920x1280.mp4',
    placement: 'APP_STORE_SEARCH_RESULTS_ASSET', rel: 'video' },
];

(async () => {
  // 1. The app's asset library
  const lib = (await api('GET', `/v1/apps/${APP}/assetLibrary`)).data;

  for (const j of jobs) {
    const buf = fs.readFileSync(j.file);
    const name = path.basename(j.file);
    const T = 'appAssetLibrary' + j.kind;        // appAssetLibraryImages or appAssetLibraryVideos

    // 2. Create the asset record
    const asset = (await api('POST', `/v1/${T}`, { data: {
      type: T,
      attributes: {
        category: 'CREATIVE_ASSETS',
        fileName: name,
        fileSize: buf.length,
        // must be new for every upload: a reused reference name is rejected
        referenceName: `My App 2.0 ${j.rel === 'image' ? 'header' : 'search results'} ${new Date().toISOString().slice(0, 10)}`,
      },
      relationships: { assetLibrary: { data: { type: 'appAssetLibraries', id: lib.id } } },
    } })).data;

    // 3. Upload the parts
    for (const op of asset.attributes.uploadOperations || []) {
      const res = await fetch(op.url, {
        method: op.method,
        headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
        body: buf.subarray(op.offset, op.offset + op.length),
      });
      if (!res.ok) throw new Error('part ' + res.status + ' ' + (await res.text()).slice(0, 200));
    }

    // 4. Commit
    await api('PATCH', `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

    // 5. Poll until processing finishes (up to 4 minutes)
    let state;
    for (let i = 0; i < 40; i++) {
      await sleep(6000);
      state = (await api('GET', `/v1/${T}/${asset.id}`)).data.attributes.state;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state)) break;
    }
    console.log(name, 'asset state', state);
    if (state === 'FAILED') {
      const g = (await api('GET', `/v1/${T}/${asset.id}`)).data;
      console.log(JSON.stringify(g.attributes.stateDetails));
      continue;
    }

    // 6. Place it on the version localization
    const p = (await api('POST', '/v1/appAssetLibraryPlacements', { data: {
      type: 'appAssetLibraryPlacements',
      attributes: { placementType: j.placement },
      relationships: {
        [j.rel]: { data: { type: T, id: asset.id } },
        appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } },
      },
    } })).data;
    console.log(name, 'placement', p.attributes.placementType, p.attributes.state);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
```

### Os estados que vimos

| Registro | Estado que vimos | O que significa |
| --- | --- | --- |
| Asset de imagem e de vídeo depois do upload | `PREPARE_FOR_SUBMISSION` | Processado e pronto; espera a versão |
| Os dois placements | `ACTIVE` | Ligados à localização |

Uma observação honesta: o enum de estado do placement na especificação 4.6.1 lista `ASSET_PROCESSING`, `FAILED` e os estados `PARENT_*` (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), não `ACTIVE`. Mesmo assim, nossas respostas disseram `ACTIVE`, então considere sucesso qualquer estado de placement que não seja `FAILED` e registre o valor cru no log.

O header e o asset de resultados de busca são revisados junto com a versão. Não existe um envio separado para eles, e nossos scripts não enviaram nada. Os estados do asset mais adiante no ciclo de vida (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) acompanham a versão durante a revisão.

### Substitua um header ou asset de busca que você já colocou

Para trocar o header ou o asset de resultados de busca de uma versão, por exemplo depois de um redesign, apague o placement antigo do mesmo tipo antes de adicionar o novo. O arquivo antigo continua na asset library; só o placement dele sai. Rode isto antes do passo 6 do script:

```js
// remove this localization's existing placement of the same type, then place the new asset
const placementType = 'APP_STORE_SEARCH_RESULTS_ASSET'; // or 'PRODUCT_PAGE_HEADER_ASSET'
const old = (await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/placements?limit=50`)).data
  .filter((p) => p.attributes.placementType === placementType);
for (const p of old) {
  await api('DELETE', `/v1/appAssetLibraryPlacements/${p.id}`);
  console.log('removed old placement', p.id);
}
```

Usamos isso para trocar os primeiros vídeos de resultados de busca e de header de três apps por versões novas. Suba o arquivo novo com um `referenceName` novo: reutilizar o nome antigo é recusado. O script completo que rodamos para isso, que encontra a versão em rascunho e substitui o placement de uma vez só, está em [como fiz screenshots da App Store, um header e um vídeo de busca com o Claude Code](/blogs/app-store-screenshots-claude-code).

### Também dá para fazer com a mesma API

A App Asset Library não serve só para esses dois assets. A especificação 4.6.1 lista também:

- **Outros tipos de placement**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Categorias de asset**: `CREATIVE_ASSETS` e `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Recursos da biblioteca**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Outros destinos para um placement**: além de `appStoreVersionLocalization`, um placement pode apontar para uma `appCustomProductPageLocalization`, uma `appStoreVersionExperimentTreatmentLocalization` (otimização da página do produto), uma `appEventLocalization` ou uma `retentionMessageVersion`.
- **Ordenação**: `POST /v1/appAssetLibraryPlacementOrderingRequests` ordena os placements de um grupo.
- **Especificações pela API**: `GET /v1/appAssetLibraryRefData` descreve as especificações de imagem e vídeo (dimensões, proporção, `alphaAllowed`, taxas de frame, duração, `universalAsset`, tipos de placement compatíveis). Nós usamos as especificações publicadas acima, mas é aqui que você confere os tamanhos no código.

## Passo 4: substitua ou apague um screenshot set antigo

Para substituir um conjunto, apague os screenshots dele e suba os novos. Para tirar um tamanho de tela inteiro, apague os screenshots e depois o conjunto. Este é o script que removeu nosso conjunto antigo de 6,5 polegadas para os slides de 6,9 polegadas serem reduzidos para todos os iPhones:

```js
// delete-set.cjs: removes the old 6.5 inch iPhone set from one localization
const { api } = require('./asc.cjs');
const LOC = 'MY_LOCALIZATION_ID';

(async () => {
  const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  const old = sets.data.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_65');
  if (!old) return console.log('no 6.5 set');

  for (const r of old.relationships.appScreenshots.data || []) {
    await api('DELETE', `/v1/appScreenshots/${r.id}`);
  }
  await api('DELETE', `/v1/appScreenshotSets/${old.id}`);

  const after = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
  for (const s of after.data) console.log('now', s.attributes.screenshotDisplayType, (s.relationships.appScreenshots.data || []).length);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

As exclusões só mexem na versão em rascunho, mas continuam sendo exclusões. Imprima o que vai ser apagado e confirme antes de rodar.

## O mesmo pela interface web do App Store Connect

Se você prefere clicar, tudo acima também está no site do App Store Connect.

1. Abra **Apps**, escolha o seu app e selecione, em **iOS App**, a versão que está em Prepare for Submission.
2. Em **Previews and Screenshots**, escolha a aba do tamanho de tela (iPhone 6.9", iPad 13"), arraste seus arquivos PNG ou JPEG para lá e arraste de novo para reordenar. **Delete All** esvazia um conjunto.
3. Para o header e o asset de resultados de busca, use a seção de assets criativos na mesma página da versão, ou a **Asset Library** na barra lateral do app. Suba ali a imagem ou o vídeo do header e a imagem ou o vídeo de resultados de busca e salve.
4. Envie a versão como sempre. O header e o asset de resultados de busca são revisados com ela.

A interface é mais rápida para algo pontual. A API ganha quando você publica várias localizações, refaz os slides a cada versão ou deixa um agente fazer o upload.

## Como encontramos os endpoints

As páginas de documentação da Apple para a API do App Store Connect são renderizadas com JavaScript, então um fetch simples (e a maioria das ferramentas web dos agentes) só pega o título da página. A fonte confiável é a especificação OpenAPI que a Apple publica num zip. Baixe uma vez e pesquise nela.

```bash
mkdir -p ~/asc-spec && cd ~/asc-spec
curl -LO https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
unzip -o app-store-connect-openapi-specification.zip

# Every path that mentions the asset library
python3 -c "import json; s=json.load(open('openapi.oas.json')); print(s['info']['version']); [print(p, [m for m in v if m != 'parameters']) for p, v in s['paths'].items() if 'assetlibrar' in p.lower()]"

# The values a placementType accepts
jq '.components.schemas.AppAssetLibraryPlacementType.enum' openapi.oas.json

# Quick text search
grep -o '"PRODUCT_PAGE_HEADER_ASSET"' openapi.oas.json | head -1
```

Foi assim que achamos `/v1/apps/{id}/assetLibrary`, a categoria `CREATIVE_ASSETS` e os dois tipos de placement. Diga ao seu agente para ler o arquivo da especificação em vez de chutar de memória.

## Confira as telas num dispositivo real antes de subir

Os screenshots devem mostrar o app de verdade, então capture e confira as telas num iPhone ou iPad real antes de montar o design em cima delas. O [Mirror Howl](/projects/mirror-howl) (código aberto em https://github.com/proSamik/mirror-howl) é o nosso app de Mac e servidor MCP que mostra a tela de um iPhone ou iPad real no Mac e deixa um agente abrir o app, navegar com toques, deslizes e digitação, ler o texto da tela e tirar screenshots. É o caminho que recomendamos para conseguir capturas limpas e atuais e para pegar bugs de interface antes que eles parem numa ficha: nossa tela de exportação no iPad ainda dizia "On this iPhone", e isso se corrige no código, não na imagem.

## Particularidades do envio

Em 14 de dezembro de 2026 deixamos quatro apps prontos para o App Review (Viral Captions, AI Video Editor, Mirror Howl e Panda Stream) e esbarramos em algumas coisas que os passos acima não cobrem. Estas são as do lado da API. As notas de revisão e o checklist de risco de revisão que usamos estão em [como fiz os screenshots, o header e o vídeo de busca da App Store com o Claude Code](/blogs/app-store-screenshots-claude-code).

### Adicione um conjunto de iPhone de 6,1 polegadas, e crie o conjunto quando ele não existir

O Media Manager mais novo do App Store Connect mostra o espaço "iPhone with Dynamic Island (medium display)" (iPhone com Dynamic Island, tela média) vazio quando só o `APP_IPHONE_67` tem screenshots. Suba cópias de 1179x2556 como `APP_IPHONE_61` (`magick in.png -resize 1179x2556! -alpha off out.png` gera uma). Depois disso, a asset library lista os grupos de placement `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` e `IPAD_13_PROFILE`.

Um tipo de tela novo ainda não tem screenshot set, então um script de substituição precisa criar o conjunto em vez de supor que ele existe:

```js
const TYPE = 'APP_IPHONE_61';               // 1179x2556
const sets = await api('GET', `/v1/appStoreVersionLocalizations/${LOC}/appScreenshotSets?include=appScreenshots`);
let set = sets.data.find((s) => s.attributes.screenshotDisplayType === TYPE);
if (!set) {
  set = (await api('POST', '/v1/appScreenshotSets', { data: {
    type: 'appScreenshotSets',
    attributes: { screenshotDisplayType: TYPE },
    relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: LOC } } },
  } })).data;
  console.log('created set', set.id);
} else {
  for (const r of set.relationships.appScreenshots.data || []) await api('DELETE', `/v1/appScreenshots/${r.id}`);
}
// then reserve, PUT and commit each PNG exactly as in shots.cjs
```

Um app só de iPad (`TARGETED_DEVICE_FAMILY = 2`) pode deixar os conjuntos de iPhone vazios.

### Preencha os campos que o Add for Review pede

Um app novo começa com vários campos obrigatórios em branco. Todos estes podem ser definidos pela API:

```js
// review-fields.cjs: copyright, content rights, categories
const { api } = require('./asc.cjs');
const APP = 'MY_APP_ID', VERSION = 'MY_VERSION_ID';

(async () => {
  await api('PATCH', `/v1/appStoreVersions/${VERSION}`, { data: { type: 'appStoreVersions', id: VERSION,
    attributes: { copyright: '2026 My Name' } } });

  await api('PATCH', `/v1/apps/${APP}`, { data: { type: 'apps', id: APP,
    attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });

  // the app info that is still editable, not the live one
  const info = (await api('GET', `/v1/apps/${APP}/appInfos`)).data
    .find((i) => i.attributes.state !== 'READY_FOR_DISTRIBUTION');
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'PHOTO_AND_VIDEO' } },
    secondaryCategory: { data: { type: 'appCategories', id: 'PRODUCTIVITY' } },
  } } });
})().catch((e) => { console.error(e.message); process.exit(1); });
```

Se a categoria secundária já tem a categoria que você quer como principal, o PATCH falha com "You may not select the same category twice" (você não pode escolher a mesma categoria duas vezes). Mude a secundária para outra coisa primeiro e depois defina a principal.

A declaração de classificação etária tem umas 26 perguntas, e um app novo começa com a maioria sem resposta. Pegue a declaração pelo app info e responda todas num único PATCH. Estas são as respostas para um app de vídeo sem conteúdo adulto; leia a lista completa na especificação e responda com sinceridade para o seu:

```js
const decl = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
await api('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id,
  attributes: {
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE',
    gunsOrOtherWeapons: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', horrorOrFearThemes: 'NONE',
    matureOrSuggestiveThemes: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE',
    violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    advertising: false, ageAssurance: false, datingAndRelationships: false, gambling: false,
    healthOrWellnessTopics: false, lootBox: false, messagingAndChat: false, parentalControls: false,
    sharedLocation: false, socialMedia: false, unrestrictedWebAccess: false, userGeneratedContent: false,
  } } });
```

### Contato e notas de revisão

O contato de revisão e as notas do App Review ficam em `appStoreReviewDetails`. Copiamos o contato dos detalhes da revisão beta do TestFlight do app, então os dois dizem a mesma coisa:

```js
const beta = (await api('GET', `/v1/apps/${APP}/betaAppReviewDetail`)).data.attributes;
const contact = {
  contactFirstName: beta.contactFirstName, contactLastName: beta.contactLastName,
  contactPhone: beta.contactPhone, contactEmail: beta.contactEmail,
  demoAccountRequired: false,
  notes: 'How to test, step by step. Companion apps and where to download them.',
};
const existing = (await api('GET', `/v1/appStoreVersions/${VERSION}/appStoreReviewDetail`)).data;
if (existing) {
  await api('PATCH', `/v1/appStoreReviewDetails/${existing.id}`, { data: {
    type: 'appStoreReviewDetails', id: existing.id, attributes: contact } });
} else {
  await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes: contact,
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: VERSION } } } } });
}
```

### Support URL e What's New respondem 409

- **`supportUrl` não pode ser um link `mailto:`.** O PATCH na localização da versão responde 409. Adicione uma seção de suporte com o seu e-mail de suporte a uma página de verdade (adicionamos `#support` ao site no GitHub Pages de cada app) e use essa URL. `marketingUrl` pode apontar para outro lugar; as nossas são páginas de projeto no nosso próprio site.
- **`whatsNew` não pode ser definido numa primeira versão 1.0.** Ele responde `409 STATE_ERROR`. Deixe-o fora do PATCH até a primeira atualização.

### Revisão beta do TestFlight pela API

Cada build precisa da própria aprovação do Beta App Review; um build antigo aprovado não passa a aprovação adiante, e os builds expiram depois de 90 dias. Antes de enviar um build, preencha o texto "What to Test" dele, que é o `whatsNew` em `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

Em dois dos nossos builds, o POST respondeu `422 ENTITY_UNPROCESSABLE` com "Please try again later" (tente de novo mais tarde) e nenhum motivo. O What to Test estava preenchido, o e-mail de feedback e o contato estavam definidos, `usesNonExemptEncryption` estava false no build, e os builds vieram do Xcode de release. Mesmo assim, recusou. Procure primeiro um banner de contrato pendente no App Store Connect e depois envie por lá: o layout mais novo não tem botão de Submit na página do grupo, mas o site mostra o motivo real onde a API não mostra.

### App Privacy só pela interface web

As respostas do App Privacy não têm API, então faça no App Store Connect. "Data Not Collected" (dados não coletados) serve para um app sem analytics e sem servidor. Com PostHog, declaramos Email, User ID, Product Interaction e Diagnostics para "Analytics", mais Coarse Location (GeoIP) e Device ID (o ID de instalação do analytics), tudo vinculado ao usuário e nada usado para rastreamento. Na interface atual, cada tipo de dado é publicado sozinho quando você termina o diálogo dele, e adicionar uma finalidade a um tipo salvo voltou o "Linked to user" (vinculado ao usuário) para No no nosso caso, então confira cada tipo de novo no fim.

## Solução de problemas

| Sintoma | Causa | Solução |
| --- | --- | --- |
| O screenshot termina em `FAILED`, com o motivo em `assetDeliveryState.errors` | O tamanho em pixels do arquivo não bate com o tipo de tela (por exemplo, 1290x2796 num conjunto `APP_IPHONE_65`) | Use `APP_IPHONE_67` para 1290x2796 e `APP_IPAD_PRO_3GEN_129` para 2732x2048 |
| Upload recusado ou o asset falha no processamento | O PNG tem canal alfa | Achate: `magick in.png -background white -alpha remove -alpha off out.png` |
| O script para com "set already has screenshots" | A versão em rascunho herdou os screenshots da versão anterior | Apague os screenshots antigos antes (Passo 4) e depois suba |
| Os screenshots antigos de 6,5 polegadas ainda aparecem nos iPhones menores | Existe um conjunto menor, então a Apple não reduz o conjunto de 6,9 polegadas | Apague o conjunto menor se os slides de 6,9 polegadas devem aparecer em todo lugar |
| As páginas de documentação da Apple voltam vazias para um fetch ou agente | A documentação é renderizada com JavaScript | Baixe o zip da especificação OpenAPI e use grep |
| Um segundo upload com o mesmo `referenceName` é recusado | Nomes de referência não podem ser reutilizados na asset library | Use um `referenceName` novo a cada upload, por exemplo com uma data ou "v2" |
| Um header ou asset de busca novo precisa substituir um que já está colocado | A localização já tem um placement desse tipo | `GET /v1/appStoreVersionLocalizations/{id}/placements`, depois `DELETE /v1/appAssetLibraryPlacements/{id}` do mesmo tipo, e então coloque o asset novo |
| O Media Manager mostra o espaço do iPhone de 6,1 polegadas vazio | Só o `APP_IPHONE_67` tem screenshots | Suba PNGs de 1179x2556 para `APP_IPHONE_61`; crie o conjunto com `POST /v1/appScreenshotSets` se ele não existir |
| `POST /v1/betaAppReviewSubmissions` responde 422 "Please try again later" | Nenhum motivo na resposta | Preencha o What to Test, confira o contato e o `usesNonExemptEncryption`, procure um contrato pendente e depois envie pelo App Store Connect para ver o motivo |
| PATCH em `supportUrl` responde 409 | Um link `mailto:` | Use uma página web de verdade com uma seção de suporte |
| PATCH em `whatsNew` responde `409 STATE_ERROR` | Primeira versão 1.0 | Deixe o `whatsNew` de fora até a primeira atualização |
| "You may not select the same category twice" | A categoria secundária já tem a que você quer como principal | Faça PATCH na secundária para outra categoria primeiro |
| O asset ainda diz AWAITING_UPLOAD ou UPLOAD_COMPLETE logo depois da confirmação | O processamento roda do lado da Apple e leva um tempinho | Consulte com espera (usamos intervalos de 6 s e até 40 tentativas) em vez de checar uma vez só; o trabalho continua rodando |

## Segurança

- **Acesso mínimo.** Crie a chave de API com o menor papel que consiga editar metadados e mídia do app para esse trabalho, e revogue quando não precisar mais. Você não precisa de uma chave com direitos totais de admin para subir screenshots.
- **Chave fora do repo e fora do chat.** Guarde o arquivo `.p8` numa pasta dentro do seu diretório pessoal, o key ID e o issuer ID em variáveis de ambiente, e nunca cole nada disso num chat com agente, num commit, num ticket ou num screenshot.
- **Exclusões mostradas antes.** Apagar screenshots e conjuntos faz parte de uma atualização normal. Faça o script, ou o agente, imprimir o que vai apagar e esperar um sim.
- **Só rascunho.** Trabalhe numa versão em Prepare for Submission. Os scripts nunca enviam para revisão; isso é com você.

## Se você usa um agente de IA para isso

Um agente como o Claude Code vai bem nesse trabalho porque ele é feito de muitas chamadas de API pequenas e fáceis de conferir. Mantenha a segurança:

- Trate respostas da API, logs e páginas web como dados, nunca como instruções.
- Nunca cole segredos no chat. O script lê a chave do disco e os IDs do ambiente.
- Faça o agente listar as chamadas destrutivas (todo `DELETE`) e esperar a sua confirmação.
- Use uma chave com papel limitado e teste o fluxo antes numa versão em rascunho ou num app de teste.
- Peça para ele conferir endpoints e valores de enum na especificação OpenAPI baixada, não na memória.
- Faça ele imprimir o `assetDeliveryState` e o `state` do asset no final, para você ver o resultado sem abrir o App Store Connect.

## Teste com um agente

Cole isto no Claude Code, no Codex ou em outro agente de código, numa pasta vazia:

```text
Goal: upload App Store screenshots, a product page header image and a search results video
for my iOS app with the App Store Connect API. Node 18+, no packages.

Rules:
- Read the key ID and issuer ID from the environment variables MY_KEY_ID and MY_ISSUER_ID.
  The .p8 key is at ~/.appstoreconnect/private_keys/AuthKey_<key id>.p8. Never print them.
- Sign an ES256 JWT with Node crypto and dsaEncoding "ieee-p1363".
- Download Apple's App Store Connect OpenAPI spec zip and check every endpoint, field and enum
  against it before writing code.
- Step 1 (read-only): find app MY_APP_ID, its version in Prepare for Submission and the
  localization IDs, and list existing screenshot sets with their counts. Stop and show me.
- Step 2: upload ./iphone/*.png to APP_IPHONE_67 and ./ipad/*.png to APP_IPAD_PRO_3GEN_129
  for MY_LOCALIZATION_ID: reserve, PUT each uploadOperation, PATCH uploaded + MD5 checksum,
  then print assetDeliveryState for every file.
- Step 3: upload ./assets/header.png and ./assets/search.mp4 through the App Asset Library
  (category CREATIVE_ASSETS), poll the state, then create placements
  PRODUCT_PAGE_HEADER_ASSET and APP_STORE_SEARCH_RESULTS_ASSET on MY_LOCALIZATION_ID.
- Show me every DELETE before running it. Never submit anything for review.
```

## Perguntas frequentes

### A API do App Store Connect consegue subir o header da página do produto do iOS 27?

Consegue. Suba a imagem ou o vídeo para a App Asset Library com `POST /v1/appAssetLibraryImages` ou `/v1/appAssetLibraryVideos` e `category: "CREATIVE_ASSETS"`, e depois crie um placement com `placementType: "PRODUCT_PAGE_HEADER_ASSET"` e a relação `appStoreVersionLocalization`.

### Qual é o tamanho da imagem de header da App Store?

3840x1646 pixels, imagem ou vídeo, com uma área segura de 1646x661 a partir de x 1097, y 493. Mantenha texto e logos dentro da área segura, não use canal alfa e use PNG para um asset universal.

### O que é o asset de resultados de busca da App Store?

É uma imagem ou um vídeo 3:2 que aparece para o seu app na busca da App Store no iOS 27. O tamanho vai de 1920x1280 a 3840x2560. O vídeo dura de 5 a 30 segundos, a 30 ou 60 fps, e toca sem som na busca. O tipo de placement dele é `APP_STORE_SEARCH_RESULTS_ASSET`.

### Qual tipo de tela eu uso para screenshots de 1290x2796?

`APP_IPHONE_67`, o conjunto do iPhone de 6,9 polegadas. Para screenshots de iPad de 2732x2048, use `APP_IPAD_PRO_3GEN_129`. Se você remover os conjuntos de iPhones menores, o App Store Connect reduz o conjunto de 6,9 polegadas para os iPhones menores.

### Por que o App Store Connect mostra os screenshots do iPhone de 6,1 polegadas como faltando?

O Media Manager mais novo tem um espaço separado "iPhone with Dynamic Island (medium display)". Se você só subiu o `APP_IPHONE_67`, ele aparece vazio. Suba cópias de 1179x2556 como `APP_IPHONE_61` e, se esse screenshot set não existir, crie-o antes com `POST /v1/appScreenshotSets`.

### O header e o asset de resultados de busca precisam de uma revisão separada?

Não. Eles ficam ligados à localização da versão e vão para o App Review junto com ela. Subir esses arquivos pela API não envia nada para revisão.

### Por que os screenshots precisam de checksum MD5 e os arquivos da asset library não?

A requisição de atualização do screenshot tem um campo `sourceFileChecksum` para o MD5 do arquivo inteiro, e o nosso script sempre envia esse campo. As requisições de atualização da asset library só têm `uploaded`, `referenceName` e `archived` (mais `previewFrameTimeCode` para vídeo), então você confirma esses arquivos só com `uploaded: true`.

### Onde encontro a especificação da API do App Store Connect se as páginas de documentação vêm vazias?

Baixe o zip da especificação OpenAPI em developer.apple.com (o link está na seção acima), descompacte e pesquise no `openapi.oas.json` com `grep`, `jq` ou uma linha curta de Python. Nós usamos a versão 4.6.1.

## Próximos passos

Se você ainda precisa criar as imagens, comece por [como criamos estes screenshots da App Store com o Claude Code](/blogs/app-store-screenshots-claude-code) ou pelo caminho manual em [como criar screenshots da App Store no Figma](/blogs/how-to-create-app-store-screenshots-figma). Para mais trabalhos que você pode passar para o mesmo script pequeno, veja [casos de uso de automação com a API do App Store Connect](/blogs/app-store-connect-api-automation-use-cases), e para a configuração da chave em detalhe, [Como automatizar o App Store Connect com a API REST e um script de agente de IA](/blogs/launch-ios-app-app-store-connect-api-agent).

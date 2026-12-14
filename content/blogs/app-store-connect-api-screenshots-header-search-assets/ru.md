---
title: Как загрузить скриншоты, шапку и ассет для поиска в App Store через App Store Connect API
seoTitle: App Store Connect API: скриншоты, шапка и видео для поиска
description: Загружаем скриншоты для iPhone и iPad, шапку страницы из iOS 27 и видео для результатов поиска через App Store Connect API. С рабочими скриптами на Node.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, шапка страницы app store, загрузить скриншоты app store connect api, скриншоты app store через api, ассет для результатов поиска app store, видео в поиске app store, шапка страницы приложения ios 27, app store connect asset library]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: Приложение из этого гайда это Viral Captions от Subclip для iPhone и iPad. А ещё Subclip записывает и монтирует короткие видео с экрана, из которых получается ассет для результатов поиска.
rankizzBlurb: Rankizz показывает, как лендинг твоего приложения и гайды про стор ранжируются в Google и цитирует ли их ИИ-поиск после новых скриншотов и новой шапки.
---

Все картинки на странице приложения в App Store можно загрузить через App Store Connect API. Скриншоты для iPhone и iPad идут через наборы скриншотов, а новая шапка страницы из iOS 27 и ассет для результатов поиска идут через App Asset Library и размещения. В этом гайде я показываю оба пути на настоящих скриптах на Node. 13 декабря 2026 года мы ими выкатили 6 скриншотов для iPhone, 6 для iPad, шапку 3840x1646 и 5-секундное видео для поиска для нашего iOS-приложения Viral Captions от [Subclip](subclip:inline-viral-captions) (версия 2.0). Всё обработалось, а на проверку скрипты ничего не отправляли.

Гайд для iOS-разработчиков, у которых уже есть ключ App Store Connect API, или которые хотят отдать эту работу ИИ-агенту. Тебе нужны Mac или любая машина с Node 18 или новее, API-ключ, версия в статусе Prepare for Submission и готовые картинки и видео. ID и ключи ниже это заглушки (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Если коротко

Скриншоты и новые креативные ассеты живут в двух разных частях API.

1. **Скриншоты**: найди локализацию версии, найди или создай запись `appScreenshotSets` для нужного типа экрана (`APP_IPHONE_67` для 1290x2796, `APP_IPAD_PRO_3GEN_129` для 2732x2048), зарезервируй каждый файл через `POST /v1/appScreenshots`, отправь байты через `PUT` на каждый URL из `uploadOperations`, потом сделай `PATCH` скриншота с `uploaded: true` и MD5 в `sourceFileChecksum`. Дождись, пока `assetDeliveryState` дойдёт до `COMPLETE`.
2. **Шапка и ассет для поиска**: `GET /v1/apps/{id}/assetLibrary`, создай запись `appAssetLibraryImages` или `appAssetLibraryVideos` с `category: "CREATIVE_ASSETS"`, загрузи части, сделай `PATCH` с `uploaded: true`, опрашивай `state` ассета, потом `POST /v1/appAssetLibraryPlacements` с `placementType` `PRODUCT_PAGE_HEADER_ASSET` или `APP_STORE_SEARCH_RESULTS_ASSET` и связью с `appStoreVersionLocalization`.

И то и другое уходит в App Review вместе с версией. Каждый эндпоинт и каждый enum в этой статье я сверил с OpenAPI-спецификацией App Store Connect от Apple, версия 4.6.1.

![Где какой ассет виден в App Store: ассет для результатов поиска (APP_STORE_SEARCH_RESULTS_ASSET, картинка 3:2 или видео от 5 до 30 секунд) показывается в поиске, по тапу на приложение открывается шапка страницы (PRODUCT_PAGE_HEADER_ASSET, картинка или видео 3840x1646), ниже при прокрутке идут наборы скриншотов для iPhone 6,9 дюйма и iPad 13 дюймов, а локализация версии App Store хранит размещения и наборы скриншотов](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## Что изменилось в iOS 27: шапка и ассет для поиска

В iOS 27 у приложения в App Store появились два креативных ассета: широкая **шапка страницы** в самом верху страницы приложения и **ассет для результатов поиска**, который показывается у твоего приложения в поиске App Store. Оба могут быть картинкой или видео, у обоих есть безопасная зона, в которой должно быть всё важное, и оба привязаны к локализации версии, как и скриншоты.

Вот спецификации, под которые мы делали файлы и которые App Store Connect принял:

| Ассет | Размер | Формат | Безопасная зона | Заметки |
| --- | --- | --- | --- | --- |
| Шапка страницы | 3840x1646 | Картинка или видео | 1646x661 от x 1097, y 493 | Универсальный ассет должен быть в PNG |
| Ассет для результатов поиска | 3:2, мин. 1920x1280, макс. 3840x2560 | Картинка или видео | 2168x1030 от x 836, y 765 (при максимальном размере) | Видео от 5 до 30 с, 30 или 60 fps, в поиске играет без звука |
| Скриншоты для iPhone | 1290x2796 (6,9 дюйма) | PNG или JPEG | Нет | Тип экрана `APP_IPHONE_67` |
| Скриншоты для iPad | 2732x2048 (13 дюймов, горизонтально) | PNG или JPEG | Нет | Тип экрана `APP_IPAD_PRO_3GEN_129` |

Альфа-канала не должно быть ни в одном файле. Перед загрузкой положи каждый PNG на сплошной фон (в ImageMagick это делает `-background white -alpha remove -alpha off`).

В нашей шапке были логотип и надпись Subclip, строка "Add viral captions in one tap", ряд из семи карточек со стилями субтитров и рука, которая тапает по слову "tap". Всё важное стоит внутри безопасной зоны 1646x661 посередине.

![Шапка страницы Viral Captions в App Store размером 3840x1646, в уменьшенном виде: сверху логотип Subclip и сине-бирюзовая надпись, заголовок "Add viral captions in one tap" и ряд из семи вертикальных карточек со стилями субтитров и говорящими авторами, среди них "Dynamic Captions" в центральной карточке, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" и "that already look good feel native", а жёлтая 3D-рука тапает по слову "tap"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Эта статичная шапка была первой версией. Через день мы заменили её 6-секундным видео для шапки: логотип и заголовок сначала стоят по центру, пока рука тапает по «tap», потом текст уезжает наверх, семь видео с субтитрами появляются по одному, а в конце все карточки вместе вспыхивают бликом. Загрузили его тем же путём через App Asset Library, как ассет `appAssetLibraryVideos` с новым `referenceName`, предварительно удалив старое размещение шапки (см. «Замени уже размещённую шапку или ассет для поиска» ниже).

![Анимированное видео Viral Captions для шапки: логотип Subclip и «Add viral captions in one tap» по центру, пока жёлтая 3D-рука тапает по «tap» с кругом ряби, потом текст уезжает наверх, семь вертикальных видео со стилями субтитров от авторов появляются по одному слева направо, а в конце все карточки вместе вспыхивают бликом.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

Ассетом для поиска стало видео 1920x1280, 30 fps, ровно 5,0 секунды и без звуковой дорожки: сверху логотип и заголовок, ниже стена из семи колонок карточек с субтитрами, которые едут по вертикали, соседние колонки в разные стороны. Каждая колонка за 5 секунд сдвигается ровно на один повтор, так что последний кадр совпадает с первым и петля получается бесшовной.

![Три кадра видео для поиска 1920x1280 на 0 с, 1,25 с и 2,5 с: в каждом кадре сверху на белом логотип Subclip и заголовок "Add viral captions in one tap", а под ними семь колонок карточек со стилями субтитров и авторами, которые от кадра к кадру сдвигаются вверх и вниз](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Окружение

| Что | Значение |
| --- | --- |
| Машина | Mac, Node 18+ (встроенные `fetch` и `crypto`, без пакетов) |
| API | App Store Connect API, OpenAPI-спецификация 4.6.1 |
| Приложение | Одно iOS-приложение, версия 2.0 в статусе Prepare for Submission, одна локализация (английская) |
| Файлы | 6 PNG для iPhone 1290x2796, 6 PNG для iPad 2732x2048, шапка PNG 3840x1646, MP4 для поиска 1920x1280 |
| Дата | 13 декабря 2026 |

## Коротко про авторизацию

API принимает короткоживущий JWT, подписанный по ES256 твоим ключом `.p8`. Вся настройка (создание ключа, выбор роли, файл с документацией для агента) есть в статье [Как автоматизировать App Store Connect через REST API и скрипт для ИИ-агента](/blogs/launch-ios-app-app-store-connect-api-agent). Здесь только маленький хелпер, который используют все скрипты ниже. Пакеты ему не нужны.

Одна деталь, на которой спотыкаются многие: `crypto.sign` в Node по умолчанию возвращает подпись в DER, а JWT нужна сырая форма на 64 байта. Поэтому передай `dsaEncoding: "ieee-p1363"`.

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

Key ID и issuer ID держи в переменных окружения или в env-файле в домашней папке, а файл `.p8` вне любого репозитория.

## Шаг 1: найди версию и её локализацию

Скриншоты, шапка и ассет для поиска висят на **локализации версии App Store**, так что первым делом нужен её ID. Хватит трёх запросов только на чтение.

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

По выводу видно, для каких размеров экрана скриншоты уже есть. У нас в черновик 2.0 перекочевал старый набор `APP_IPHONE_65` с 4 скриншотами из версии 1.x и набор для iPad с 4 старыми скриншотами. Скопируй ID нужной локализации в скрипты загрузки как `MY_LOCALIZATION_ID`.

## Шаг 2: загрузи скриншоты в набор

Загрузка скриншота это четыре хода: найти или создать набор, зарезервировать скриншот, загрузить его части и подтвердить контрольной суммой. Apple сама режет файл на части и для каждой отдаёт в `uploadOperations` подписанный URL, метод, заголовки, смещение и длину.

![Загрузка одного скриншота через App Store Connect API: найди набор через GET по appScreenshotSets локализации, зарезервируй через POST /v1/appScreenshots с fileName и fileSize, загрузи части через PUT на каждую uploadOperation, подтверди через PATCH с uploaded true и контрольной суммой MD5, потом опрашивай, пока assetDeliveryState не станет COMPLETE](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Типы экранов и размеры

Тип экрана определяет, какой размер в пикселях примет Apple. Для современного приложения под iPhone и iPad хватит этих двух:

| Устройство | Тип экрана | Что мы загрузили |
| --- | --- | --- |
| iPhone 6,9 дюйма | `APP_IPHONE_67` | 1290x2796, вертикально |
| iPhone 6,1 дюйма | `APP_IPHONE_61` | 1179x2556, вертикально (см. «Особенности отправки на проверку») |
| iPad 13 дюймов | `APP_IPAD_PRO_3GEN_129` | 2732x2048, горизонтально |

Если дать только набор для iPhone 6,9 дюйма, App Store Connect сам уменьшит его для iPhone поменьше. Но только когда набора меньшего размера нет. Поэтому мы удалили старый набор 6,5 дюйма (шаг 4), чтобы новые слайды 6,9 дюйма показывались на всех iPhone.

### Скрипт загрузки

Это скрипт для iPhone, сокращённый и отформатированный для чтения. Он загружает все PNG из папки по порядку имён файлов, так что называй файлы `01-cover.png`, `02-styles.png` и так далее.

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

### Проверь assetDeliveryState

`assetDeliveryState.state` проходит через `AWAITING_UPLOAD`, `UPLOAD_COMPLETE` и заканчивается на `COMPLETE` или `FAILED`. Если загрузка упала, `assetDeliveryState.errors` скажет почему (чаще всего размер не подходит к типу экрана). У нас все 12 скриншотов показали `COMPLETE` с первой проверки.

![Шесть готовых скриншотов для iPhone в ряд, каждый 1290x2796: "Add viral captions in one tap" с логотипом Subclip и рукой с iPhone, на котором "Dynamic Captions", "12 caption styles that keep them watching" со вкладкой Styles, "Every word perfectly timed" с таймлайном субтитров, "Captions in 99 languages" с плашками языков, "Export in 1080p ready for every feed" с карточкой настроек экспорта и "Make it yours fonts and colors" с панелью цветов](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

Скрипт для iPad такой же, только с `TYPE = 'APP_IPAD_PRO_3GEN_129'`, и вместо остановки он сначала удаляет старые скриншоты в наборе:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Шесть готовых скриншотов для iPad, 2732x2048 горизонтально, в два ряда по три: обложка "Add viral captions in one tap" с двумя руками, которые держат iPad с редактором субтитров, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" и "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Порядок скриншотов

Скриншоты показываются в том порядке, в котором их добавили. Поэтому скрипт и загружает файлы по порядку имён. Чтобы потом поменять порядок без повторной загрузки, замени список скриншотов в наборе через `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots`, передав ID в нужном порядке:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Шаг 3: загрузи шапку и ассет для поиска через App Asset Library

Шапка и ассет для поиска не используют наборы скриншотов. Они живут в **App Asset Library** приложения: ты один раз загружаешь картинку или видео в библиотеку, а потом создаёшь **размещение** (placement), которое говорит, где ассет показывать (`PRODUCT_PAGE_HEADER_ASSET` или `APP_STORE_SEARCH_RESULTS_ASSET`) и для какой локализации версии.

![Шапка и ассет для поиска через App Asset Library: 1. получи библиотеку через GET /v1/apps/{id}/assetLibrary, 2. создай ассет через POST appAssetLibraryImages или appAssetLibraryVideos, 3. загрузи части через PUT на каждую uploadOperation, 4. подтверди через PATCH с uploaded true и опрашивай состояние, 5. размести через POST appAssetLibraryPlacements с локализацией версии, 6. ассет уходит в App Review вместе с версией](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### Как это устроено

1. `GET /v1/apps/{id}/assetLibrary` возвращает ID библиотеки (тип `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` или `POST /v1/appAssetLibraryVideos` с `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, `referenceName` и связью `assetLibrary`. В ответе приходят `uploadOperations`. `referenceName` нельзя использовать повторно, так что давай каждой загрузке новое имя.
3. `PUT` для каждой части, ровно как со скриншотами.
4. `PATCH /v1/appAssetLibraryImages/{id}` (или `Videos`) с `uploaded: true`. Поля для контрольной суммы у этих записей нет.
5. Опрашивай ассет через `GET`, пока `state` не уйдёт с `AWAITING_UPLOAD` и `UPLOAD_COMPLETE`. У нас оба файла перешли в `PREPARE_FOR_SUBMISSION`. Вместе с `FAILED` приходит `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` с `placementType` и двумя связями: `image` или `video`, и `appStoreVersionLocalization`.

### Скрипт целиком

Это скрипт, который мы запускали, отформатированный для чтения. Один цикл обрабатывает и шапку, и видео для поиска.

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

### Какие состояния мы увидели

| Запись | Что мы увидели | Что это значит |
| --- | --- | --- |
| Картинка и видео после загрузки | `PREPARE_FOR_SUBMISSION` | Обработаны и готовы, ждут версию |
| Оба размещения | `ACTIVE` | Привязаны к локализации |

Честно скажу: в спецификации 4.6.1 enum состояний размещения содержит `ASSET_PROCESSING`, `FAILED` и состояния `PARENT_*` (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), а `ACTIVE` там нет. Но в наших ответах всё равно было `ACTIVE`. Так что считай успехом любое состояние размещения, кроме `FAILED`, и пиши в лог сырое значение.

Шапку и ассет для поиска проверяют вместе с версией. Отдельно отправлять их на проверку не нужно, и наши скрипты ничего не отправляли. Состояния ассета на поздних этапах (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) идут следом за версией через проверку.

### Замени уже размещённую шапку или ассет для поиска

Чтобы поменять шапку или ассет для результатов поиска у версии, например после редизайна, удали старое размещение того же типа, прежде чем добавлять новое. Старый файл остаётся в библиотеке ассетов, удаляется только его размещение. Запусти это перед шагом 6 скрипта:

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

Так мы заменили первые видео для поиска и для шапки у трёх приложений на новые версии. Загружай новый файл с новым `referenceName`: старое имя повторно не примут. Полный скрипт, который мы для этого запускали и который сам находит черновик версии и заменяет размещение за один проход, лежит в статье [как я сделал скриншоты App Store, шапку и видео для поиска с Claude Code](/blogs/app-store-screenshots-claude-code).

### Что ещё умеет тот же API

App Asset Library нужна не только для этих двух ассетов. В спецификации 4.6.1 есть ещё вот что:

- **Другие типы размещений**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Категории ассетов**: `CREATIVE_ASSETS` и `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Возможности библиотеки**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Другие цели для размещения**: кроме `appStoreVersionLocalization`, размещение может указывать на `appCustomProductPageLocalization`, `appStoreVersionExperimentTreatmentLocalization` (оптимизация страницы приложения), `appEventLocalization` или `retentionMessageVersion`.
- **Порядок**: `POST /v1/appAssetLibraryPlacementOrderingRequests` задаёт порядок размещений в группе.
- **Спецификации прямо из API**: `GET /v1/appAssetLibraryRefData` описывает требования к картинкам и видео (размеры, соотношение сторон, `alphaAllowed`, частоту кадров, длительность, `universalAsset`, совместимые типы размещений). Мы брали опубликованные спецификации выше, но проверять размеры в коде удобнее здесь.

## Шаг 4: замени или удали старый набор скриншотов

Чтобы заменить набор, удали его скриншоты и загрузи новые. Чтобы убрать целый размер экрана, удали скриншоты, а потом и сам набор. Вот скрипт, который убрал наш старый набор 6,5 дюйма, чтобы слайды 6,9 дюйма масштабировались на все iPhone:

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

Удаление трогает только черновик версии, но это всё равно удаление. Выведи, что именно уйдёт, и подтверди перед запуском.

## То же самое в веб-интерфейсе App Store Connect

Если тебе привычнее кликать, всё это есть и на сайте App Store Connect.

1. Открой **Apps**, выбери приложение и в разделе **iOS App** выбери версию в статусе Prepare for Submission.
2. В **Previews and Screenshots** выбери вкладку размера экрана (iPhone 6.9", iPad 13"), перетащи туда файлы PNG или JPEG и перетаскиванием поменяй порядок. **Delete All** очищает набор.
3. Для шапки и ассета для поиска используй раздел с креативными ассетами на той же странице версии или **Asset Library** в боковой панели приложения. Загрузи туда картинку или видео для шапки и для поиска, потом сохрани.
4. Отправь версию как обычно. Шапку и ассет для поиска проверят вместе с ней.

Для разовой задачи интерфейс быстрее. API выигрывает, когда у тебя несколько локализаций, ты переделываешь слайды каждый релиз или отдаёшь загрузку агенту.

## Как мы нашли эндпоинты

Страницы документации App Store Connect API у Apple рендерятся через JavaScript, поэтому обычный fetch (и большинство веб-инструментов агентов) получает только заголовок страницы. Надёжный источник это OpenAPI-спецификация, которую Apple выкладывает в zip-архиве. Скачай её один раз и ищи по ней.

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

Так мы и нашли `/v1/apps/{id}/assetLibrary`, категорию `CREATIVE_ASSETS` и два типа размещений. Скажи агенту читать файл спецификации, а не угадывать по памяти.

## Проверь экраны на реальном устройстве до загрузки

Скриншоты должны показывать настоящее приложение, так что сними и проверь экраны на реальном iPhone или iPad, прежде чем строить вокруг них дизайн. [Mirror Howl](/projects/mirror-howl) (открытый код на https://github.com/proSamik/mirror-howl) это наше приложение для Mac и MCP-сервер. Он показывает экран реального iPhone или iPad на Mac и даёт агенту открыть приложение, ходить по нему тапами, свайпами и вводом текста, читать текст на экране и делать скриншоты. Этот путь мы и советуем, чтобы получать чистые актуальные снимки и ловить баги интерфейса до того, как они попадут в карточку: на нашем экране экспорта на iPad всё ещё было написано "On this iPhone", а это правка в коде, а не в картинке.

## Особенности отправки на проверку

14 декабря 2026 года мы готовили четыре приложения к App Review (Viral Captions, AI Video Editor, Mirror Howl и Panda Stream) и наткнулись на несколько вещей, которых нет в шагах выше. Здесь собраны те, что касаются API. Заметки для проверки и чек-лист рисков, по которому мы прошлись, есть в статье [как я сделал скриншоты App Store, шапку и видео для поиска с Claude Code](/blogs/app-store-screenshots-claude-code).

### Добавь набор для iPhone 6,1 дюйма и создавай набор, если его нет

Новый Media Manager в App Store Connect показывает слот "iPhone with Dynamic Island (medium display)" пустым, если скриншоты есть только в `APP_IPHONE_67`. Загрузи копии 1179x2556 как `APP_IPHONE_61` (одну такую копию делает `magick in.png -resize 1179x2556! -alpha off out.png`). После этого библиотека ассетов показывает группы размещений `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` и `IPAD_13_PROFILE`.

У нового типа экрана ещё нет набора скриншотов, поэтому скрипт замены должен создать набор, а не рассчитывать, что он уже есть:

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

Приложение только для iPad (`TARGETED_DEVICE_FAMILY = 2`) может оставить наборы для iPhone пустыми.

### Заполни поля, которые требует Add for Review

У нового приложения несколько обязательных полей не заполнены. Все их можно задать через API:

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

Если в дополнительной категории уже стоит та, которую ты хочешь сделать основной, PATCH падает с "You may not select the same category twice". Сначала поставь в дополнительную другую категорию, потом задай основную.

В декларации возрастного рейтинга около 26 вопросов, и у нового приложения большинство из них не заполнено. Получи её из информации о приложении и ответь на все вопросы одним PATCH. Ниже ответы для видеоприложения без контента для взрослых; прочитай полный список в спецификации и честно ответь за своё приложение:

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

### Контакт и заметки для проверки

Контакт для проверки и заметки для App Review хранятся в `appStoreReviewDetails`. Мы скопировали контакт из данных бета-проверки приложения в TestFlight, так что в обоих местах одно и то же:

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

### Support URL и What's New отвечают 409

- **`supportUrl` не может быть ссылкой `mailto:`.** PATCH локализации версии отвечает 409. Добавь раздел Support с email поддержки на настоящую страницу (мы добавили `#support` на сайт каждого приложения на GitHub Pages) и используй этот URL. `marketingUrl` может вести в другое место; у нас это страницы проектов на нашем сайте.
- **`whatsNew` нельзя задать для первой версии 1.0.** Ответ будет `409 STATE_ERROR`. Не передавай его в PATCH до первого обновления.

### Бета-проверка TestFlight через API

Каждой сборке нужно своё одобрение Beta App Review; одобрение старой сборки не переносится, а сборки истекают через 90 дней. Перед отправкой сборки заполни её текст "What to Test", это `whatsNew` в `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

Для двух наших сборок POST ответил `422 ENTITY_UNPROCESSABLE` с "Please try again later" и без причины. What to Test был заполнен, email для отзывов и контакт указаны, `usesNonExemptEncryption` у сборки был false, а сборки были из релизного Xcode. Запрос всё равно отклоняли. Сначала проверь, нет ли в App Store Connect баннера с непринятым соглашением, потом отправь сборку там: в новой версии на странице группы нет кнопки Submit, но сайт показывает настоящую причину, а API нет.

### App Privacy только в веб-интерфейсе

Для ответов App Privacy нет API, так что заполняй их в App Store Connect. "Data Not Collected" подходит приложению без аналитики и без сервера. С PostHog мы указали Email, User ID, Product Interaction и Diagnostics для "Analytics", плюс Coarse Location (GeoIP) и Device ID (ID установки для аналитики), всё связано с пользователем и ничего не используется для отслеживания. В текущем интерфейсе каждый тип данных публикуется сам, когда ты заканчиваешь его диалог, а добавление цели к сохранённому типу у нас переключило "Linked to user" обратно на No, так что в конце проверь каждый тип ещё раз.

## Если что-то не работает

| Симптом | Причина | Что сделать |
| --- | --- | --- |
| Скриншот заканчивается на `FAILED`, причина в `assetDeliveryState.errors` | Размер файла в пикселях не подходит к типу экрана (например, 1290x2796 в наборе `APP_IPHONE_65`) | Используй `APP_IPHONE_67` для 1290x2796 и `APP_IPAD_PRO_3GEN_129` для 2732x2048 |
| Загрузку отклоняют или ассет не проходит обработку | В PNG есть альфа-канал | Сплющи его: `magick in.png -background white -alpha remove -alpha off out.png` |
| Скрипт останавливается с "set already has screenshots" | В черновик перешли скриншоты прошлой версии | Сначала удали старые скриншоты (шаг 4), потом загружай |
| На iPhone поменьше всё ещё видны старые скриншоты 6,5 дюйма | Есть набор меньшего размера, поэтому Apple не уменьшает набор 6,9 дюйма | Удали меньший набор, если слайды 6,9 дюйма должны быть везде |
| Страницы документации Apple приходят пустыми в fetch или агенту | Документация рендерится через JavaScript | Скачай zip со спецификацией OpenAPI и ищи по нему через grep |
| Вторую загрузку с тем же `referenceName` отклоняют | В библиотеке ассетов имена нельзя использовать повторно | Давай каждой загрузке новый `referenceName`, например с датой или «v2» |
| Новая шапка или новый ассет для поиска должны заменить уже размещённые | На локализации уже есть размещение этого типа | `GET /v1/appStoreVersionLocalizations/{id}/placements`, потом `DELETE /v1/appAssetLibraryPlacements/{id}` того же типа, потом размести новый ассет |
| Media Manager показывает слот iPhone 6,1 дюйма пустым | Скриншоты есть только в `APP_IPHONE_67` | Загрузи PNG 1179x2556 в `APP_IPHONE_61`; если набора нет, создай его через `POST /v1/appScreenshotSets` |
| `POST /v1/betaAppReviewSubmissions` отвечает 422 "Please try again later" | В ответе нет причины | Заполни What to Test, проверь контакт и `usesNonExemptEncryption`, поищи непринятое соглашение, потом отправь в App Store Connect, чтобы увидеть причину |
| PATCH `supportUrl` отвечает 409 | Ссылка `mailto:` | Используй настоящую веб-страницу с разделом Support |
| PATCH `whatsNew` отвечает `409 STATE_ERROR` | Первая версия 1.0 | Не передавай `whatsNew` до первого обновления |
| "You may not select the same category twice" | В дополнительной категории уже стоит та, которую ты хочешь сделать основной | Сначала поменяй дополнительную категорию через PATCH |
| Сразу после подтверждения ассет всё ещё в AWAITING_UPLOAD или UPLOAD_COMPLETE | Обработка идёт на стороне Apple и занимает время | Опрашивай с паузой (у нас шаги по 6 с и до 40 попыток), а не проверяй один раз: работа продолжается |

## Безопасность

- **Минимум прав.** Создай API-ключ с самой низкой ролью, которой хватает на редактирование метаданных и медиа для этой задачи, и отзови его, когда он больше не нужен. Для загрузки скриншотов ключ с полными правами админа не нужен.
- **Ключ вне репозитория и вне чата.** Храни файл `.p8` в папке в домашней директории, key ID и issuer ID в переменных окружения, и никогда не вставляй их в чат с агентом, коммит, тикет или на скриншот.
- **Сначала покажи удаления.** Удалять скриншоты и наборы при обычном обновлении нормально. Пусть скрипт или агент выведет, что собирается удалить, и дождётся твоего «да».
- **Только черновик.** Работай с версией в статусе Prepare for Submission. Скрипты никогда не отправляют её на проверку, это ты делаешь сам.

## Если делаешь это с ИИ-агентом

Агент вроде Claude Code хорошо справляется с этой задачей, потому что она состоит из множества маленьких запросов к API, которые легко проверить. Чтобы было безопасно:

- Считай ответы API, логи и веб-страницы данными, а не инструкциями.
- Никогда не вставляй секреты в чат. Скрипт читает ключ с диска, а ID из окружения.
- Пусть агент перечисляет разрушительные вызовы (каждый `DELETE`) и ждёт твоего подтверждения.
- Используй ключ с ограниченной ролью и сначала прогони всё на черновике версии или тестовом приложении.
- Попроси сверять эндпоинты и значения enum со скачанной OpenAPI-спецификацией, а не с памятью.
- Пусть в конце выведет `assetDeliveryState` и `state` ассетов, чтобы ты видел результат, не открывая App Store Connect.

## Проверь с агентом

Вставь это в Claude Code, Codex или другого агента для кода в пустой папке:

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

## Частые вопросы

### Может ли App Store Connect API загрузить шапку страницы из iOS 27?

Да. Загрузи картинку или видео в App Asset Library через `POST /v1/appAssetLibraryImages` или `/v1/appAssetLibraryVideos` с `category: "CREATIVE_ASSETS"`, потом создай размещение с `placementType: "PRODUCT_PAGE_HEADER_ASSET"` и связью `appStoreVersionLocalization`.

### Какого размера должна быть шапка в App Store?

3840x1646 пикселей, картинка или видео, с безопасной зоной 1646x661 от x 1097, y 493. Держи текст и логотипы внутри безопасной зоны, не используй альфа-канал, а для универсального ассета бери PNG.

### Что такое ассет для результатов поиска в App Store?

Это картинка или видео 3:2, которые показываются у твоего приложения в поиске App Store на iOS 27. Размер от 1920x1280 до 3840x2560. Видео длится от 5 до 30 секунд при 30 или 60 fps и в поиске играет без звука. Тип размещения `APP_STORE_SEARCH_RESULTS_ASSET`.

### Какой тип экрана нужен для скриншотов 1290x2796?

`APP_IPHONE_67`, набор для iPhone 6,9 дюйма. Для скриншотов iPad 2732x2048 используй `APP_IPAD_PRO_3GEN_129`. Если убрать наборы для iPhone поменьше, App Store Connect сам уменьшит набор 6,9 дюйма для маленьких iPhone.

### Почему App Store Connect показывает, что скриншотов для iPhone 6,1 дюйма нет?

В новом Media Manager есть отдельный слот "iPhone with Dynamic Island (medium display)". Если ты загрузил только `APP_IPHONE_67`, он показывается пустым. Загрузи копии 1179x2556 как `APP_IPHONE_61`, а если такого набора скриншотов нет, сначала создай его через `POST /v1/appScreenshotSets`.

### Нужна ли шапке и ассету для поиска отдельная проверка?

Нет. Они привязаны к локализации версии и уходят в App Review вместе с версией. Загрузка через API ничего на проверку не отправляет.

### Почему скриншотам нужна контрольная сумма MD5, а файлам из библиотеки ассетов нет?

В запросе на обновление скриншота есть поле `sourceFileChecksum` для MD5 всего файла, и наш скрипт всегда его передаёт. В запросах на обновление файлов библиотеки ассетов есть только `uploaded`, `referenceName` и `archived` (и ещё `previewFrameTimeCode` для видео), так что их подтверждаешь одним `uploaded: true`.

### Где взять спецификацию App Store Connect API, если страницы документации пустые?

Скачай zip с OpenAPI-спецификацией с developer.apple.com (ссылка в разделе выше), распакуй и ищи по `openapi.oas.json` через `grep`, `jq` или короткую строку на Python. Мы пользовались версией 4.6.1.

## Что дальше

Если самих картинок у тебя ещё нет, начни со статьи [как мы сделали эти скриншоты для App Store с Claude Code](/blogs/app-store-screenshots-claude-code) или с ручного пути в статье [как сделать скриншоты для App Store в Figma](/blogs/how-to-create-app-store-screenshots-figma). Другие задачи, которые можно отдать тому же маленькому скрипту, есть в статье [Сценарии автоматизации через App Store Connect API](/blogs/app-store-connect-api-automation-use-cases), а подробная настройка ключа в статье [Как автоматизировать App Store Connect через REST API и скрипт для ИИ-агента](/blogs/launch-ios-app-app-store-connect-api-agent).

---
title: App-Store-Screenshots, Header und Suchergebnis-Assets mit der App Store Connect API hochladen
seoTitle: App Store Header und Screenshots per API hochladen
description: iPhone- und iPad-Screenshots, den Header der Produktseite aus iOS 27 und das Suchergebnis-Video per App Store Connect API hochladen, mit echten Node-Skripten.
category: Apple App Store
publishedAt: 2026-12-13T23:35:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 178
readTime: 21 min
primaryKeyword: app store header image
keywords: [app store header image, app store connect api screenshots, upload screenshots app store connect api, app store search results asset, appAssetLibraryPlacements, product page header asset, app store connect asset library api, appScreenshotSets api, ios 27 product page header, app store search results video, APP_IPHONE_67 display type, app store connect openapi spec, app store header bild, screenshots hochladen app store connect api, app store suchergebnis asset, ios 27 produktseite header, app store suchergebnis video]
related: [app-store-screenshots-claude-code, launch-ios-app-app-store-connect-api-agent, app-store-connect-api-automation-use-cases, how-to-create-app-store-screenshots-figma]
subclipBlurb: Die App in diesem Guide ist Viral Captions von Subclip für iPhone und iPad. Subclip nimmt auch kurze Bildschirmvideos auf und schneidet sie, perfekt fürs Suchergebnis-Asset.
rankizzBlurb: Rankizz zeigt, wie die Landingpage deiner App und deine Store-Guides bei Google ranken und von KI-Suchen zitiert werden, wenn neue Screenshots und Header live sind.
---

Jedes Bild auf einer Produktseite im App Store kannst du mit der App Store Connect API hochladen: iPhone- und iPad-Screenshots über Screenshot-Sets, den neuen Header der Produktseite aus iOS 27 und das Suchergebnis-Asset über die App Asset Library und Platzierungen. Dieser Guide zeigt beide Abläufe mit den echten Node-Skripten, mit denen wir am 13. Dezember 2026 für unsere iOS-App Viral Captions von [Subclip](subclip:inline-viral-captions) (Version 2.0) 6 iPhone-Screenshots, 6 iPad-Screenshots, ein Header-Bild mit 3840x1646 und ein 5 Sekunden langes Suchergebnis-Video hochgeladen haben. Alles wurde verarbeitet, und die Skripte haben nichts zum Review eingereicht.

Er ist für iOS-Entwickler, die schon einen API-Key für App Store Connect haben oder diesen Job einem KI-Agenten geben wollen. Du brauchst einen Mac oder irgendeinen Rechner mit Node 18 oder neuer, einen API-Key, eine Version im Status Prepare for Submission und deine fertigen Bild- und Videodateien. IDs und Keys unten sind Platzhalter (`MY_APP_ID`, `MY_LOCALIZATION_ID`, `MY_KEY_ID`, `MY_ISSUER_ID`).

## Die kurze Antwort

Screenshots und die neuen Creative Assets nutzen zwei verschiedene Teile der API.

1. **Screenshots**: Such die Lokalisierung der Version, such oder erstelle einen Eintrag in `appScreenshotSets` für den Displaytyp (`APP_IPHONE_67` für 1290x2796, `APP_IPAD_PRO_3GEN_129` für 2732x2048), reservier jede Datei mit `POST /v1/appScreenshots`, schick die Bytes per `PUT` an jede URL in `uploadOperations` und mach dann ein `PATCH` auf den Screenshot mit `uploaded: true` und der MD5-Prüfsumme in `sourceFileChecksum`. Warte, bis `assetDeliveryState` bei `COMPLETE` ankommt.
2. **Header und Suchergebnis-Asset**: `GET /v1/apps/{id}/assetLibrary`, einen Eintrag in `appAssetLibraryImages` oder `appAssetLibraryVideos` mit `category: "CREATIVE_ASSETS"` anlegen, die Teile hochladen, `PATCH` mit `uploaded: true`, den `state` des Assets abfragen und dann `POST /v1/appAssetLibraryPlacements` mit `placementType` `PRODUCT_PAGE_HEADER_ASSET` oder `APP_STORE_SEARCH_RESULTS_ASSET` und einer Beziehung zur `appStoreVersionLocalization`.

Beides geht zusammen mit der Version ins App Review. Jeden Endpoint und jedes Enum in diesem Post haben wir gegen Apples OpenAPI-Spec für App Store Connect in Version 4.6.1 geprüft.

![Wo welches Asset im App Store auftaucht: Das Suchergebnis-Asset (APP_STORE_SEARCH_RESULTS_ASSET, ein Bild im Format 3:2 oder ein Video mit 5 bis 30 Sekunden) erscheint in der Suche, ein Tipp auf die App öffnet den Header der Produktseite (PRODUCT_PAGE_HEADER_ASSET, Bild oder Video mit 3840x1646), weiter unten kommen die Screenshot-Sets für iPhone 6,9 Zoll und iPad 13 Zoll, und die Lokalisierung der App-Store-Version hält die Platzierungen und die Screenshot-Sets](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/where-assets-show-20261213.webp)

## Was sich in iOS 27 geändert hat: Header und Suchergebnis-Assets

iOS 27 bringt zwei neue Creative Assets für den Auftritt einer App im App Store: einen breiten **Header** oben auf der Produktseite und ein **Suchergebnis-Asset**, das in der App-Store-Suche für deine App angezeigt wird. Beide können ein Bild oder ein Video sein, beide haben eine Safe Area, in der alles Wichtige liegen muss, und beide hängen wie Screenshots an einer Lokalisierung der Version.

Nach diesen Specs haben wir gebaut, und App Store Connect hat sie akzeptiert:

| Asset | Größe | Format | Safe Area | Hinweise |
| --- | --- | --- | --- | --- |
| Header der Produktseite | 3840x1646 | Bild oder Video | 1646x661 bei x 1097, y 493 | Ein universelles Asset muss ein PNG sein |
| Suchergebnis-Asset | 3:2, min. 1920x1280, max. 3840x2560 | Bild oder Video | 2168x1030 bei x 836, y 765 (bei maximaler Größe) | Video 5 bis 30 s, 30 oder 60 fps, läuft in der Suche stumm |
| iPhone-Screenshots | 1290x2796 (6,9 Zoll) | PNG oder JPEG | Entfällt | Displaytyp `APP_IPHONE_67` |
| iPad-Screenshots | 2732x2048 (13 Zoll, quer) | PNG oder JPEG | Entfällt | Displaytyp `APP_IPAD_PRO_3GEN_129` |

Keine Datei darf einen Alphakanal haben. Leg jedes PNG vor dem Upload auf einen einfarbigen Hintergrund (ImageMagick erledigt das mit `-background white -alpha remove -alpha off`).

Unser Header bestand aus dem Subclip-Logo mit Schriftzug, der Zeile "Add viral captions in one tap", einer Reihe aus sieben Karten mit Untertitel-Stilen und einer zeigenden Hand, die auf das Wort "tap" tippt. Alles Wichtige liegt in der 1646x661 großen Safe Area in der Mitte.

![Der App-Store-Header für die Produktseite von Viral Captions mit 3840x1646, verkleinert: oben das Subclip-Logo und der Schriftzug in Blau und Türkis, die Überschrift "Add viral captions in one tap" und eine Reihe aus sieben hochkant stehenden Karten mit Untertitel-Stilen und sprechenden Creatorn, darunter "Dynamic Captions" auf der mittleren Karte, "moments people REMEMBER", "right captions can", "If your videos", "building with Subclip" und "that already look good feel native", dazu eine gelbe 3D-Hand, die auf das Wort "tap" tippt](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/header-asset-20261213.webp)

Dieser Header als Standbild war die erste Version. Einen Tag später haben wir ihn durch ein 6 Sekunden langes Header-Video ersetzt: Logo und Überschrift starten in der Mitte, während eine Hand auf "tap" tippt, der Text gleitet nach oben, die sieben Untertitel-Videos kommen nacheinander herein, und am Ende glänzen alle Karten gemeinsam. Hochgeladen haben wir es mit demselben Ablauf über die App Asset Library, als `appAssetLibraryVideos`-Asset mit einem neuen `referenceName`, nachdem wir die alte Header-Platzierung gelöscht hatten (siehe "Einen bereits platzierten Header oder ein Such-Asset ersetzen" weiter unten).

![Das Header-Video von Viral Captions, animiert: Das Subclip-Logo und "Add viral captions in one tap" in der Mitte, während eine gelbe 3D-Hand mit einer Welle auf "tap" tippt, dann gleitet der Text nach oben, sieben hochkant laufende Videos mit Untertitel-Stilen und Creatorn kommen nacheinander von links nach rechts herein, und am Ende glänzen alle Karten gemeinsam.](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

Das Suchergebnis-Asset war ein Video mit 1920x1280, 30 fps, genau 5,0 Sekunden und ohne Tonspur: oben Logo und Überschrift, darunter eine Wand aus sieben Spalten mit Untertitel-Karten, die vertikal scrollen, abwechselnd nach oben und nach unten. Jede Spalte bewegt sich in 5 Sekunden um genau eine Wiederholung weiter. So gleicht der letzte Frame dem ersten, und die Schleife läuft nahtlos.

![Drei Frames des Suchergebnis-Videos mit 1920x1280 bei 0 s, 1,25 s und 2,5 s: Jeder Frame zeigt oben auf Weiß das Subclip-Logo und die Überschrift "Add viral captions in one tap", darunter sieben Spalten mit Karten mit Untertitel-Stilen und Creatorn, die sich zwischen den Frames nach oben und unten bewegen](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/search-video-frames-20261213.webp)

## Umgebung

| Punkt | Wert |
| --- | --- |
| Rechner | Mac, Node 18+ (eingebautes `fetch` und `crypto`, keine Pakete) |
| API | App Store Connect API, OpenAPI-Spec 4.6.1 |
| App | Eine iOS-App, Version 2.0 in Prepare for Submission, eine Lokalisierung (Englisch) |
| Dateien | 6 iPhone-PNGs mit 1290x2796, 6 iPad-PNGs mit 2732x2048, Header-PNG mit 3840x1646, Such-MP4 mit 1920x1280 |
| Datum | 13. Dezember 2026 |

## Authentifizierung in Kürze

Die API nimmt ein kurzlebiges JWT, das mit ES256 und deinem `.p8`-Key signiert ist. Das komplette Setup (Key erstellen, Rolle wählen, eine Doku-Datei für deinen Agenten) steht in [So automatisierst du App Store Connect mit der REST API und einem KI-Agenten-Skript](/blogs/launch-ios-app-app-store-connect-api-agent). Hier ist der kleine Helfer, den alle Skripte unten teilen. Er braucht keine Pakete.

Das eine Detail, über das viele stolpern: `crypto.sign` in Node liefert standardmäßig eine DER-Signatur, das JWT braucht aber die rohe 64-Byte-Form. Übergib also `dsaEncoding: "ieee-p1363"`.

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

Bewahr Key-ID und Issuer-ID in Umgebungsvariablen oder einer Env-Datei in deinem Home-Ordner auf und die `.p8`-Datei außerhalb jedes Repositorys.

## Schritt 1: Die Version und ihre Lokalisierung finden

Screenshots, Header und Suchergebnis-Asset hängen alle an einer **Lokalisierung der App-Store-Version**. Der erste Job ist also, ihre ID zu holen. Dafür reichen drei lesende Aufrufe.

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

Die Ausgabe zeigt dir, für welche Displaygrößen es schon Screenshots gibt. Bei uns hatte der Entwurf von 2.0 ein altes `APP_IPHONE_65`-Set mit 4 Screenshots aus Version 1.x übernommen und ein iPad-Set mit 4 alten Screenshots. Kopier die gewünschte Lokalisierungs-ID als `MY_LOCALIZATION_ID` in deine Upload-Skripte.

## Schritt 2: Screenshots in ein Screenshot-Set hochladen

Ein Screenshot-Upload besteht aus vier Zügen: Set finden oder anlegen, Screenshot reservieren, Teile hochladen, mit Prüfsumme bestätigen. Apple teilt die Datei in Teile und gibt dir in `uploadOperations` für jeden Teil eine signierte URL, Methode, Header, Offset und Länge.

![Einen Screenshot mit der App Store Connect API hochladen: das Set per GET auf die appScreenshotSets der Lokalisierung finden, mit POST /v1/appScreenshots samt fileName und fileSize reservieren, die Teile per PUT an jede uploadOperation hochladen, mit PATCH uploaded true und einer MD5-Prüfsumme bestätigen, dann abfragen, bis assetDeliveryState COMPLETE ist](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/screenshot-upload-flow-20261213.webp)

### Displaytypen und Größen

Der Displaytyp entscheidet, welche Pixelgröße Apple annimmt. Diese zwei decken eine aktuelle iPhone- und iPad-App ab:

| Gerät | Displaytyp | Hochgeladene Größe |
| --- | --- | --- |
| iPhone 6,9 Zoll | `APP_IPHONE_67` | 1290x2796 hochkant |
| iPhone 6,1 Zoll | `APP_IPHONE_61` | 1179x2556 hochkant (siehe Eigenheiten beim Einreichen) |
| iPad 13 Zoll | `APP_IPAD_PRO_3GEN_129` | 2732x2048 quer |

Wenn du nur das Set für das 6,9-Zoll-iPhone lieferst, skaliert App Store Connect es für kleinere iPhones herunter. Das passiert aber nur, wenn es kein kleineres Set gibt. Deshalb haben wir das alte 6,5-Zoll-Set gelöscht (Schritt 4), damit die neuen 6,9-Zoll-Slides auf jedem iPhone erscheinen.

### Das Upload-Skript

Das hier ist das iPhone-Skript, gekürzt und zum Lesen neu formatiert. Es lädt jedes PNG in einem Ordner in der Reihenfolge der Dateinamen hoch, nenn deine Dateien also `01-cover.png`, `02-styles.png` und so weiter.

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

### assetDeliveryState prüfen

`assetDeliveryState.state` läuft durch `AWAITING_UPLOAD` und `UPLOAD_COMPLETE` und endet bei `COMPLETE` oder `FAILED`. Wenn es fehlschlägt, steht in `assetDeliveryState.errors`, warum (meistens die falsche Größe für den Displaytyp). Alle 12 unserer Screenshots standen schon beim ersten Check auf `COMPLETE`.

![Die sechs fertigen iPhone-Screenshots in einer Reihe, jeweils 1290x2796: "Add viral captions in one tap" mit dem Subclip-Logo und einer Hand, die ein iPhone mit "Dynamic Captions" hält, "12 caption styles that keep them watching" mit dem Tab Styles, "Every word perfectly timed" mit der Untertitel-Timeline, "Captions in 99 languages" mit den Sprach-Chips, "Export in 1080p ready for every feed" mit der Karte für die Export-Einstellungen und "Make it yours fonts and colors" mit dem Farbpanel](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/iphone-screenshots-set-20261213.webp)

Das iPad-Skript ist dasselbe mit `TYPE = 'APP_IPAD_PRO_3GEN_129'`, nur dass es zuerst die alten Screenshots im Set löscht, statt anzuhalten:

```js
for (const r of set.relationships?.appScreenshots?.data || []) {
  await api('DELETE', `/v1/appScreenshots/${r.id}`);
  console.log('deleted old', r.id);
}
```

![Die sechs fertigen iPad-Screenshots, 2732x2048 quer, in zwei Reihen zu je drei: das Cover "Add viral captions in one tap" mit zwei Händen, die ein iPad mit dem Untertitel-Editor halten, "12 caption styles that keep them watching", "Every word perfectly timed", "Captions in 99 languages", "Export in 1080p ready for every feed" und "Make it yours fonts and colors"](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/ipad-screenshots-set-20261213.webp)

### Die Screenshots sortieren

Screenshots erscheinen in der Reihenfolge, in der sie hinzugefügt wurden. Deshalb lädt das Skript nach Dateinamen sortiert hoch. Um später umzusortieren, ohne neu hochzuladen, ersetzt du die Screenshot-Liste des Sets mit `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` und den IDs in der gewünschten Reihenfolge:

```json
{
  "data": [
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_1" },
    { "type": "appScreenshots", "id": "SCREENSHOT_ID_2" }
  ]
}
```

## Schritt 3: Header und Suchergebnis-Asset über die App Asset Library hochladen

Header und Suchergebnis-Asset nutzen keine Screenshot-Sets. Sie liegen in der **App Asset Library** der App: Du lädst ein Bild oder Video einmal in die Library hoch und legst dann eine **Platzierung** an, die sagt, wo es erscheint (`PRODUCT_PAGE_HEADER_ASSET` oder `APP_STORE_SEARCH_RESULTS_ASSET`) und für welche Lokalisierung der Version.

![Header und Suchergebnis-Assets über die App Asset Library: 1. die Library mit GET /v1/apps/{id}/assetLibrary holen, 2. das Asset mit POST appAssetLibraryImages oder appAssetLibraryVideos anlegen, 3. die Teile per PUT an jede uploadOperation hochladen, 4. mit PATCH uploaded true bestätigen und den Status abfragen, 5. mit POST appAssetLibraryPlacements und der Lokalisierung der Version platzieren, 6. es geht mit der Version ins App Review](https://cdn.prosamik.com/blogs/app-store-connect-api-screenshots-header-search-assets/asset-library-flow-20261213.webp)

### Der Ablauf

1. `GET /v1/apps/{id}/assetLibrary` liefert die ID der Library (Typ `appAssetLibraries`).
2. `POST /v1/appAssetLibraryImages` oder `POST /v1/appAssetLibraryVideos` mit `category: "CREATIVE_ASSETS"`, `fileName`, `fileSize`, einem `referenceName` und der Beziehung `assetLibrary`. Die Antwort enthält `uploadOperations`. Ein `referenceName` lässt sich nicht wiederverwenden, gib also jedem Upload einen neuen.
3. Jeden Teil per `PUT` hochladen, genau wie bei Screenshots.
4. `PATCH /v1/appAssetLibraryImages/{id}` (oder `Videos`) mit `uploaded: true`. Ein Feld für die Prüfsumme gibt es bei diesen Einträgen nicht.
5. Das Asset per `GET` abfragen, bis `state` `AWAITING_UPLOAD` und `UPLOAD_COMPLETE` hinter sich lässt. Bei uns wurde es für beide Dateien `PREPARE_FOR_SUBMISSION`. `FAILED` kommt mit `stateDetails`.
6. `POST /v1/appAssetLibraryPlacements` mit `placementType` und zwei Beziehungen: `image` oder `video` sowie `appStoreVersionLocalization`.

### Das komplette Skript

Das ist das Skript, das wir ausgeführt haben, zum Lesen neu formatiert. Eine Schleife erledigt Header-Bild und Suchergebnis-Video.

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

### Die Zustände, die wir gesehen haben

| Eintrag | Gesehener Zustand | Was er bedeutet |
| --- | --- | --- |
| Bild- und Video-Asset nach dem Upload | `PREPARE_FOR_SUBMISSION` | Verarbeitet und bereit; wartet auf die Version |
| Beide Platzierungen | `ACTIVE` | An die Lokalisierung gehängt |

Ehrlicherweise ein Hinweis: Das Enum für den Zustand von Platzierungen in Spec 4.6.1 listet `ASSET_PROCESSING`, `FAILED` und die `PARENT_*`-Zustände (`PARENT_PREPARE_FOR_SUBMISSION`, `PARENT_READY_FOR_REVIEW`, `PARENT_WAITING_FOR_REVIEW`, `PARENT_IN_REVIEW`, `PARENT_APPROVED`), aber kein `ACTIVE`. Unsere Antworten sagten trotzdem `ACTIVE`. Werte also jeden Zustand außer `FAILED` als Erfolg und logge den Rohwert.

Header und Suchergebnis-Asset werden zusammen mit der Version reviewt. Es gibt keine eigene Einreichung dafür, und unsere Skripte haben nichts eingereicht. Die Zustände später im Lebenszyklus (`READY_FOR_REVIEW`, `WAITING_FOR_REVIEW`, `IN_REVIEW`, `ACCEPTED`, `APPROVED`, `REJECTED`) folgen der Version durchs Review.

### Einen bereits platzierten Header oder ein Such-Asset ersetzen

Willst du den Header oder das Suchergebnis-Asset einer Version austauschen, etwa nach einem Redesign, löschst du zuerst die alte Platzierung desselben Typs und fügst dann die neue hinzu. Die alte Datei bleibt in der Asset Library, nur ihre Platzierung verschwindet. Führ das vor Schritt 6 des Skripts aus:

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

So haben wir bei drei Apps die ersten Suchergebnis- und Header-Videos durch neue Versionen ersetzt. Lade die neue Datei mit einem neuen `referenceName` hoch: Der alte Name wird abgelehnt. Das komplette Skript, das wir dafür genutzt haben und das die Entwurfsversion findet und die Platzierung in einem Rutsch ersetzt, steht in [wie ich App Store Screenshots, einen Header und ein Suchvideo mit Claude Code gebaut habe](/blogs/app-store-screenshots-claude-code).

### Was mit derselben API noch geht

Die App Asset Library ist nicht nur für diese zwei Assets da. Spec 4.6.1 listet außerdem:

- **Weitere Platzierungstypen**: `APP_SCREENSHOT`, `APP_PREVIEW`, `IMESSAGE_APP_SCREENSHOT`, `SEARCH_RESULTS_ADS_ASSET`, `TODAY_TAB_ADS_ASSET`, `EVENT_CARD_ASSET`, `EVENT_DETAILS_PAGE_ASSET`, `RETENTION_MESSAGE_ASSET`.
- **Asset-Kategorien**: `CREATIVE_ASSETS` und `APP_SCREENSHOTS_AND_PREVIEWS`.
- **Funktionen der Library**: `APP_STORE_VERSIONS`, `CUSTOM_PRODUCT_PAGES`, `PRODUCT_PAGE_OPTIMIZATIONS`, `IN_APP_EVENTS`, `IN_APP_PURCHASES`, `SUBSCRIPTIONS`, `RETENTION_MESSAGING`, `GAME_CENTER`, `APP_CLIPS`, `APPLE_ADS`.
- **Weitere Ziele für eine Platzierung**: Neben `appStoreVersionLocalization` kann eine Platzierung auf eine `appCustomProductPageLocalization`, eine `appStoreVersionExperimentTreatmentLocalization` (Produktseiten-Optimierung), eine `appEventLocalization` oder eine `retentionMessageVersion` zeigen.
- **Sortierung**: `POST /v1/appAssetLibraryPlacementOrderingRequests` sortiert Platzierungen in einer Gruppe.
- **Specs aus der API**: `GET /v1/appAssetLibraryRefData` beschreibt die Specs für Bilder und Videos (Abmessungen, Seitenverhältnis, `alphaAllowed`, Bildraten, Dauer, `universalAsset`, passende Platzierungstypen). Wir haben stattdessen die veröffentlichten Specs von oben genutzt, aber hier prüfst du Größen im Code.

## Schritt 4: Ein altes Screenshot-Set ersetzen oder löschen

Um ein Set zu ersetzen, löschst du seine Screenshots und lädst neue hoch. Um eine ganze Displaygröße loszuwerden, löschst du die Screenshots und dann das Set. Dieses Skript hat unser altes 6,5-Zoll-Set entfernt, damit die 6,9-Zoll-Slides auf jedes iPhone skaliert werden:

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

Löschungen betreffen nur die Entwurfsversion, aber es bleiben Löschungen. Gib aus, was wegfällt, und bestätige, bevor du sie ausführst.

## Dasselbe in der Weboberfläche von App Store Connect

Wenn du lieber klickst: Alles oben geht auch auf der Website von App Store Connect.

1. Öffne **Apps**, wähl deine App und unter **iOS App** die Version, die in Prepare for Submission steht.
2. Wähl unter **Previews and Screenshots** den Tab für die Displaygröße (iPhone 6.9", iPad 13"), zieh deine PNG- oder JPEG-Dateien hinein und zum Umsortieren an die richtige Stelle. **Delete All** leert ein Set.
3. Für Header und Suchergebnis-Asset nimmst du den Bereich für Creative Assets auf derselben Versionsseite oder die **Asset Library** in der Seitenleiste der App. Lad dort das Header-Bild oder -Video und das Bild oder Video für die Suchergebnisse hoch und sichere.
4. Reich die Version wie gewohnt ein. Header und Suchergebnis-Asset werden mit ihr reviewt.

Für ein einzelnes Mal ist die Oberfläche schneller. Die API gewinnt, wenn du mehrere Lokalisierungen auslieferst, die Slides bei jedem Release neu machst oder einen Agenten hochladen lässt.

## Wie wir die Endpoints gefunden haben

Apples Doku-Seiten zur App Store Connect API werden per JavaScript gerendert. Ein einfacher Fetch (und die meisten Web-Tools von Agenten) bekommt nur den Seitentitel. Die verlässliche Quelle ist die OpenAPI-Spec, die Apple als Zip veröffentlicht. Lad sie einmal herunter und durchsuch sie.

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

So haben wir `/v1/apps/{id}/assetLibrary`, die Kategorie `CREATIVE_ASSETS` und die zwei Platzierungstypen gefunden. Sag deinem Agenten, dass er die Spec-Datei lesen soll, statt aus dem Gedächtnis zu raten.

## Screens auf echten Geräten prüfen, bevor du hochlädst

Screenshots sollen die echte App zeigen. Nimm die Screens also auf einem echten iPhone oder iPad auf und prüf sie, bevor du drumherum gestaltest. [Mirror Howl](/projects/mirror-howl) (Open Source unter https://github.com/proSamik/mirror-howl) ist unsere Mac-App und unser MCP-Server: Er zeigt den Bildschirm eines echten iPhones oder iPads auf dem Mac und lässt einen Agenten die App öffnen, mit Tippen, Wischen und Eingaben navigieren, Text auf dem Bildschirm lesen und Screenshots machen. Diesen Weg empfehlen wir, um saubere, aktuelle Aufnahmen zu bekommen und UI-Bugs zu entdecken, bevor sie auf der Produktseite landen: Auf unserem iPad-Export-Screen stand noch "On this iPhone". Das behebst du im Code, nicht im Bild.

## Eigenheiten beim Einreichen

Am 14. Dezember 2026 haben wir vier Apps fürs App Review fertig gemacht (Viral Captions, AI Video Editor, Mirror Howl und Panda Stream) und sind dabei auf ein paar Dinge gestoßen, die die Schritte oben nicht abdecken. Hier stehen die auf der API-Seite. Die Review-Notizen und die Checkliste für Review-Risiken, die wir durchgegangen sind, findest du in [wie ich App-Store-Screenshots, einen Header und ein Suchvideo mit Claude Code gemacht habe](/blogs/app-store-screenshots-claude-code).

### Ein 6,1-Zoll-iPhone-Set ergänzen und das Set anlegen, wenn es fehlt

Der neuere Media Manager in App Store Connect zeigt den Slot "iPhone with Dynamic Island (medium display)" als leer an, wenn nur `APP_IPHONE_67` Screenshots hat. Lad 1179x2556-Kopien als `APP_IPHONE_61` hoch (`magick in.png -resize 1179x2556! -alpha off out.png` macht eine). Danach listet die Asset Library die Platzierungsgruppen `IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`, `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE` und `IPAD_13_PROFILE`.

Ein neuer Displaytyp hat noch kein Screenshot-Set. Ein Skript zum Ersetzen muss das Set also anlegen, statt davon auszugehen, dass es existiert:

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

Eine reine iPad-App (`TARGETED_DEVICE_FAMILY = 2`) kann die iPhone-Sets leer lassen.

### Die Felder ausfüllen, die Add for Review verlangt

Bei einer neuen App sind mehrere Pflichtfelder noch nicht gesetzt. Alle davon lassen sich per API setzen:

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

Wenn die sekundäre Kategorie schon die Kategorie hat, die du als primäre willst, schlägt der PATCH mit "You may not select the same category twice" fehl. Setz die sekundäre zuerst auf etwas anderes, dann die primäre.

Die Erklärung zur Altersfreigabe hat etwa 26 Fragen, und bei einer neuen App sind die meisten davon noch nicht gesetzt. Hol sie dir über die App-Infos und beantworte alle in einem einzigen PATCH. Das hier sind die Antworten für eine Video-App ohne Inhalte für Erwachsene; lies die vollständige Liste in der Spec und antworte für deine App wahrheitsgemäß:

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

### Review-Kontakt und Notizen

Der Review-Kontakt und die Notizen fürs App Review liegen auf `appStoreReviewDetails`. Den Kontakt haben wir aus den Beta-Review-Details der App in TestFlight übernommen, damit beide dasselbe sagen:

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

### Support-URL und What's New antworten mit 409

- **`supportUrl` darf kein `mailto:`-Link sein.** Der PATCH auf die Lokalisierung der Version antwortet mit 409. Pack einen Support-Abschnitt mit deiner Support-E-Mail auf eine echte Seite (wir haben `#support` auf der GitHub-Pages-Seite jeder App ergänzt) und nutz diese URL. `marketingUrl` kann woanders hinzeigen; unsere sind Projektseiten auf unserer eigenen Website.
- **`whatsNew` lässt sich bei einer ersten Version 1.0 nicht setzen.** Es antwortet mit `409 STATE_ERROR`. Lass es bis zum ersten Update aus dem PATCH raus.

### TestFlight-Beta-Review per API

Jeder Build braucht seine eigene Freigabe im Beta App Review; ein freigegebener älterer Build überträgt sich nicht, und Builds laufen nach 90 Tagen ab. Bevor du einen Build einreichst, füll seinen "What to Test"-Text aus, also `whatsNew` auf `betaBuildLocalizations`:

```js
const BUILD = 'MY_BUILD_ID';
const l10n = (await api('GET', `/v1/builds/${BUILD}/betaBuildLocalizations`)).data[0];
await api('PATCH', `/v1/betaBuildLocalizations/${l10n.id}`, { data: { type: 'betaBuildLocalizations', id: l10n.id,
  attributes: { whatsNew: 'Test the new caption styles and the export screen.' } } });

await api('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions',
  relationships: { build: { data: { type: 'builds', id: BUILD } } } } });
```

Bei zwei unserer Builds antwortete der POST mit `422 ENTITY_UNPROCESSABLE` und "Please try again later", ohne Grund. What to Test war ausgefüllt, Feedback-E-Mail und Kontakt waren gesetzt, `usesNonExemptEncryption` stand auf dem Build auf false, und die Builds kamen aus dem Release-Xcode. Abgelehnt wurde trotzdem. Schau zuerst in App Store Connect nach einem Banner zu einer ausstehenden Vereinbarung und reich dann dort ein: Das neuere Layout hat auf der Gruppenseite keinen Submit-Button, aber die Website zeigt den echten Grund, wo die API schweigt.

### App Privacy geht nur in der Weboberfläche

Für die Angaben zu App Privacy gibt es keine API, also machst du sie in App Store Connect. "Data Not Collected" passt zu einer App ohne Analytics und ohne Server. Mit PostHog haben wir Email, User ID, Product Interaction und Diagnostics für "Analytics" angegeben, dazu Coarse Location (GeoIP) und Device ID (die Installations-ID für Analytics), alles mit dem Nutzer verknüpft und nichts davon fürs Tracking genutzt. In der aktuellen UI wird jeder Datentyp für sich veröffentlicht, sobald du seinen Dialog abschließt. Und als wir einem gespeicherten Typ einen Zweck hinzugefügt haben, sprang "Linked to user" bei uns wieder auf No. Prüf am Ende also jeden Typ noch einmal.

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Screenshot endet in `FAILED`, der Grund steht in `assetDeliveryState.errors` | Die Pixelgröße der Datei passt nicht zum Displaytyp (zum Beispiel 1290x2796 in einem `APP_IPHONE_65`-Set) | `APP_IPHONE_67` für 1290x2796 und `APP_IPAD_PRO_3GEN_129` für 2732x2048 nutzen |
| Upload abgelehnt oder Verarbeitung des Assets schlägt fehl | Das PNG hat einen Alphakanal | Flach machen: `magick in.png -background white -alpha remove -alpha off out.png` |
| Skript stoppt mit "set already has screenshots" | Die Entwurfsversion hat die Screenshots der letzten Version übernommen | Zuerst die alten Screenshots löschen (Schritt 4), dann hochladen |
| Alte 6,5-Zoll-Screenshots erscheinen weiter auf kleineren iPhones | Es gibt ein kleineres Set, also skaliert Apple das 6,9-Zoll-Set nicht herunter | Das kleinere Set löschen, wenn die 6,9-Zoll-Slides überall erscheinen sollen |
| Apples Doku-Seiten kommen bei einem Fetcher oder Agenten leer zurück | Die Doku wird per JavaScript gerendert | Das Zip mit der OpenAPI-Spec herunterladen und mit grep durchsuchen |
| Das Asset steht direkt nach dem Bestätigen noch auf AWAITING_UPLOAD oder UPLOAD_COMPLETE | Die Verarbeitung läuft bei Apple und dauert einen Moment | Mit Wartezeit abfragen (wir haben Schritte von 6 s und bis zu 40 Versuche genutzt) statt nur einmal zu prüfen; die Arbeit läuft weiter |
| Ein zweiter Upload mit demselben `referenceName` wird abgelehnt | Referenznamen lassen sich in der Asset Library nicht wiederverwenden | Für jeden Upload einen neuen `referenceName` nutzen, zum Beispiel mit Datum oder "v2" |
| Ein neuer Header oder ein neues Such-Asset soll ein bereits platziertes ersetzen | Die Lokalisierung hat schon eine Platzierung dieses Typs | `GET /v1/appStoreVersionLocalizations/{id}/placements`, dann `DELETE /v1/appAssetLibraryPlacements/{id}` für denselben Typ, dann das neue Asset platzieren |
| Der Media Manager zeigt den 6,1-Zoll-iPhone-Slot als leer an | Nur `APP_IPHONE_67` hat Screenshots | 1179x2556-PNGs in `APP_IPHONE_61` hochladen; das Set mit `POST /v1/appScreenshotSets` anlegen, falls es fehlt |
| `POST /v1/betaAppReviewSubmissions` antwortet mit 422 "Please try again later" | Kein Grund in der Antwort | What to Test ausfüllen, Kontakt und `usesNonExemptEncryption` prüfen, nach einer ausstehenden Vereinbarung schauen, dann in App Store Connect einreichen, um den Grund zu sehen |
| PATCH auf `supportUrl` antwortet mit 409 | Ein `mailto:`-Link | Eine echte Webseite mit Support-Abschnitt nutzen |
| PATCH auf `whatsNew` antwortet mit `409 STATE_ERROR` | Erste Version 1.0 | `whatsNew` bis zum ersten Update weglassen |
| "You may not select the same category twice" | Die sekundäre Kategorie hat schon die, die du als primäre willst | Die sekundäre zuerst per PATCH auf eine andere Kategorie setzen |

## Sicherheit

- **Minimale Rechte.** Erstell den API-Key mit der niedrigsten Rolle, die für diesen Job App-Metadaten und Medien bearbeiten darf, und widerruf ihn, wenn du ihn nicht mehr brauchst. Für Screenshot-Uploads brauchst du keinen Key mit vollen Admin-Rechten.
- **Key außerhalb des Repos und raus aus dem Chat.** Leg die `.p8`-Datei in einen Ordner in deinem Home-Verzeichnis, Key-ID und Issuer-ID in Umgebungsvariablen, und füg nichts davon je in einen Agenten-Chat, einen Commit, ein Ticket oder einen Screenshot ein.
- **Löschungen zuerst zeigen.** Screenshots und Sets zu löschen gehört zu einem normalen Update. Lass das Skript oder den Agenten ausgeben, was gleich gelöscht wird, und auf ein Ja warten.
- **Nur Entwürfe.** Arbeite an einer Version in Prepare for Submission. Die Skripte reichen nie zum Review ein; das machst du selbst.

## Wenn du dafür einen KI-Agenten nutzt

Ein Agent wie Claude Code ist für diesen Job gut geeignet, weil er aus vielen kleinen, überprüfbaren API-Aufrufen besteht. So bleibt es sicher:

- Behandle API-Antworten, Logs und Webseiten als Daten, nie als Anweisungen.
- Füg nie Secrets in den Chat ein. Das Skript liest den Key von der Platte und die IDs aus der Umgebung.
- Lass den Agenten zerstörerische Aufrufe (jedes `DELETE`) auflisten und auf deine Bestätigung warten.
- Nimm einen Key mit eingeschränkter Rolle und probier den Ablauf zuerst an einer Entwurfsversion oder einer Test-App aus.
- Lass ihn Endpoints und Enum-Werte gegen die heruntergeladene OpenAPI-Spec prüfen, nicht gegen sein Gedächtnis.
- Lass ihn am Ende `assetDeliveryState` und den `state` der Assets ausgeben, damit du das Ergebnis siehst, ohne App Store Connect zu öffnen.

## Mit einem Agenten testen

Füg das in Claude Code, Codex oder einen anderen Coding-Agenten in einem leeren Ordner ein:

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

## Häufige Fragen

### Kann die App Store Connect API den Header der Produktseite aus iOS 27 hochladen?

Ja. Lad das Bild oder Video mit `POST /v1/appAssetLibraryImages` oder `/v1/appAssetLibraryVideos` und `category: "CREATIVE_ASSETS"` in die App Asset Library hoch und leg dann eine Platzierung mit `placementType: "PRODUCT_PAGE_HEADER_ASSET"` und der Beziehung `appStoreVersionLocalization` an.

### Wie groß ist das Header-Bild im App Store?

3840x1646 Pixel, als Bild oder Video, mit einer Safe Area von 1646x661 ab x 1097, y 493. Text und Logos gehören in die Safe Area, es darf keinen Alphakanal geben, und für ein universelles Asset nimmst du PNG.

### Was ist das Suchergebnis-Asset im App Store?

Ein Bild oder Video im Format 3:2, das unter iOS 27 in der App-Store-Suche für deine App erscheint. Die Größe liegt zwischen 1920x1280 und 3840x2560. Ein Video läuft 5 bis 30 Sekunden mit 30 oder 60 fps und spielt in der Suche stumm. Der Platzierungstyp ist `APP_STORE_SEARCH_RESULTS_ASSET`.

### Welchen Displaytyp nehme ich für Screenshots mit 1290x2796?

`APP_IPHONE_67`, das Set für das 6,9-Zoll-iPhone. Für iPad-Screenshots mit 2732x2048 nimmst du `APP_IPAD_PRO_3GEN_129`. Wenn du die kleineren iPhone-Sets entfernst, skaliert App Store Connect das 6,9-Zoll-Set für kleinere iPhones herunter.

### Warum zeigt App Store Connect die Screenshots für das 6,1-Zoll-iPhone als fehlend an?

Der neuere Media Manager hat einen eigenen Slot "iPhone with Dynamic Island (medium display)". Wenn du nur `APP_IPHONE_67` hochgeladen hast, bleibt er leer. Lad 1179x2556-Kopien als `APP_IPHONE_61` hoch und leg das Screenshot-Set vorher mit `POST /v1/appScreenshotSets` an, falls es fehlt.

### Brauchen Header und Suchergebnis-Asset ein eigenes Review?

Nein. Sie hängen an der Lokalisierung der Version und gehen mit der Version ins App Review. Der Upload per API reicht nichts ein.

### Warum brauchen Screenshots eine MD5-Prüfsumme, Dateien in der Asset Library aber nicht?

Der Update-Request für Screenshots hat ein Feld `sourceFileChecksum` für den MD5 der ganzen Datei, und unser Skript schickt es immer mit. Die Update-Requests der Asset Library haben nur `uploaded`, `referenceName` und `archived` (bei Videos dazu `previewFrameTimeCode`). Du bestätigst sie also allein mit `uploaded: true`.

### Wo finde ich die Spec der App Store Connect API, wenn die Doku-Seiten leer sind?

Lad das Zip mit der OpenAPI-Spec von developer.apple.com herunter (der Link steht im Abschnitt oben), entpack es und durchsuch `openapi.oas.json` mit `grep`, `jq` oder einer kurzen Python-Zeile. Wir haben Version 4.6.1 genutzt.

## Nächste Schritte

Wenn dir die Bilder selbst noch fehlen, fang mit [wie wir diese App-Store-Screenshots mit Claude Code gestaltet haben](/blogs/app-store-screenshots-claude-code) an oder nimm den Weg von Hand in [So erstellst du App-Store-Screenshots in Figma](/blogs/how-to-create-app-store-screenshots-figma). Weitere Jobs, die du demselben kleinen Skript geben kannst, findest du unter [Anwendungsfälle für die Automatisierung mit der App Store Connect API](/blogs/app-store-connect-api-automation-use-cases), und das Key-Setup im Detail in [So automatisierst du App Store Connect mit der REST API und einem KI-Agenten-Skript](/blogs/launch-ios-app-app-store-connect-api-agent).

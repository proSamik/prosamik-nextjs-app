---
title: So bringst du deine Mac-App auf Homebrew (eigener Tap und offizieller Cask)
seoTitle: Mac-App mit Homebrew Cask und eigenem Tap ausliefern
description: Veröffentliche deine Mac-App über einen eigenen Homebrew-Tap, aktualisiere version und sha256 im Release-Skript und bestehe das offizielle Cask-Review.
category: Entwickler-Tools
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask mac app
keywords: [homebrew tap erstellen, homebrew cask erstellen, brew install cask eigene app, homebrew-cask pull request, brew audit new cask, brew trust tap, homebrew cask sha256 aktualisieren, homebrew livecheck electron_builder, homebrew notability, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: Subclips Desktop-Videoeditor lässt sich unter macOS über einen eigenen Homebrew-Tap installieren, und das Release-Skript aktualisiert den Cask bei jedem Release.
rankizzBlurb: Rankizz zeigt dir, ob deine Entwickler-Guides bei Google ranken und von KI-Suchen zitiert werden, per Web-App, REST-API und MCP-Server.
---

Eine Mac-App kannst du auf zwei Wegen über Homebrew ausliefern: mit einem eigenen Tap, der live ist, sobald du eine Datei zu GitHub pushst, oder über das offizielle Repository `homebrew-cask`, wofür du einen Pull Request und ein Review brauchst. Dieser Guide deckt beides ab. Du bekommst eine funktionierende Cask-Datei, einen Schritt fürs Release-Skript, der version und sha256 bei jedem Release aktualisiert, die genauen Install-Befehle für aktuelles Homebrew und einen Überblick, was das offizielle Review prüft.

Ich habe das an einem echten Projekt gebaut. Mein Desktop-Videoeditor Subclip wird über einen öffentlichen Tap unter [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap) ausgeliefert, und dieselbe App habe ich auch für die offizielle Cask-Liste eingereicht. Der Tap funktioniert. Die offizielle Einreichung hat alle automatischen Checks bestanden und blieb dann beim Notability-Review hängen, dazu unten mehr. Die Snippets nutzen Platzhalternamen (`my-app`, `downloads.example.com`).

![Diagramm: Das Release-Skript lädt ein versioniertes, notarisiertes .dmg auf den Download-Server, prüft, dass es öffentlich erreichbar ist, berechnet die sha256, klont dann das Tap-Repo, schreibt die Zeilen version und sha256 in Casks/my-app.rb um und pusht. Ein Nutzer führt brew tap, brew trust und brew install aus, Homebrew lädt das .dmg von der versionierten URL, prüft die sha256 und installiert die App nach /Applications. Ein separater Pfad zeigt einen Pull Request an Homebrew/homebrew-cask, der automatische Checks und ein Maintainer-Review durchläuft.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## Die kurze Antwort

1. Lege ein öffentliches GitHub-Repo namens `homebrew-tap` unter deinem User oder deiner Org an. Homebrew lässt das Präfix `homebrew-` weg, also tappen Nutzer es als `<owner>/tap`.
2. Füge `Casks/my-app.rb` hinzu, mit `version`, `sha256`, einer versionierten `url`, `name`, `desc`, `homepage`, `app` und einem `livecheck`-Block.
3. Prüf die Datei mit `brew style` und `brew audit --cask --online --strict` und installier sie einmal selbst.
4. Sobald das neue `.dmg` öffentlich erreichbar ist, schreib in deinem Release-Skript die Zeilen `version` und `sha256` um und pushe den Tap.
5. Gib Nutzern alle drei Befehle. Auf aktuellem Homebrew muss ein Drittanbieter-Tap ausdrücklich getappt und als vertrauenswürdig markiert werden:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## Womit ich das getestet habe

| Punkt | Wert |
|---|---|
| Rechner | Mac mit Apple Silicon |
| Homebrew | 7.0.16 (die Version mit `brew trust`) |
| App | Electron-App, arm64-`.dmg`, mit Developer ID signiert und notarisiert |
| Download-Host | Ein CDN vor Object Storage, versionierte Pfade wie `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Update-Feed | `latest-mac.yml` von electron-updater |
| Linux-Test | Ein Wegwerf-Docker-Container `homebrew/brew` auf einem Linux-Rechner |
| Tap | Öffentliches GitHub-Repo, eine Cask-Datei, direkt vom Release-Skript gepusht |

## Tap oder offizieller Cask: was passt

| | Dein eigener Tap | Offizieller homebrew-cask |
|---|---|---|
| Install-Befehl | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Bis zum Livegang | Sobald du pushst | Nach dem Review, falls angenommen |
| Wer entscheidet | Du | Die Homebrew-Maintainer |
| Notability-Regel | Keine | Ja: Belege für öffentliches Interesse außerhalb deiner eigenen Kanäle |
| Updates | Dein Release-Skript pusht sie | Homebrews Automatisierung kann per `livecheck` hochziehen; du kannst auch selbst Bump-PRs öffnen |
| Cask-Name | Du wählst (`my-app`) | Wird aus dem App-Namen erzeugt (`brew generate-cask-token`) |
| Regeln zu KI-Einsatz | Keine | Offenlegung Pflicht; Antworten an Reviewer müssen deine eigenen Worte sein |

**Nimm deinen eigenen Tap,** wenn du heute ausliefern willst, oft released oder die App neu ist. **Reich sie bei der offiziellen Liste ein,** wenn du echtes öffentliches Interesse belegen kannst, etwa unabhängige Berichte, Leute, die in Homebrew danach fragen, oder ein bekanntes Open-Source-Repo. Du kannst beides machen. Der Tap läuft weiter, während der PR wartet.

## Schritt 1: Das Tap-Repo anlegen

Ein Tap ist ein Git-Repo mit einem Ordner `Casks/`. Der Repo-Name muss mit `homebrew-` beginnen.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Schreib eine kurze README mit den Install- und Deinstall-Befehlen. Leute landen über die Suche in diesem Repo, es ist also deine Install-Seite für Homebrew-Nutzer. Die [README des Subclip-Taps](https://github.com/subclip-app/homebrew-tap) ist ein funktionierendes Beispiel.

## Schritt 2: Den Cask schreiben

```ruby
# Casks/my-app.rb
cask "my-app" do
  version "1.2.3"
  sha256 "<64 hex characters, sha256 of the dmg>"

  url "https://downloads.example.com/releases/#{version}/My-App-#{version}-arm64.dmg"
  name "My App"
  desc "One line on what the app does"
  homepage "https://app.example.com/"

  livecheck do
    url "https://downloads.example.com/stable/latest-mac.yml"
    strategy :electron_builder
  end

  auto_updates true
  depends_on arch: :arm64
  depends_on macos: :ventura

  app "My App.app"
  binary "#{appdir}/My App.app/Contents/MacOS/My App", target: "my-app"

  zap trash: [
    "~/Library/Application Support/my-app",
    "~/Library/Caches/com.example.my-app",
    "~/Library/Caches/com.example.my-app.ShipIt",
    "~/Library/Preferences/com.example.my-app.plist",
  ]
end
```

Wofür welcher Teil gut ist:

- **`url` mit `#{version}`.** Die URL muss sich mit jeder Version ändern. Ein fester Link wie `latest.dmg` bricht den sha256-Check, sobald du released, und das offizielle Audit lehnt ihn ab.
- **`livecheck` mit `strategy :electron_builder`.** Homebrew liest deinen electron-updater-Feed, um die neueste Version zu finden. Ohne Livecheck weiß außerhalb deines eigenen Skripts niemand, dass es eine neue Version gibt.
- **`auto_updates true`.** Deine App aktualisiert sich selbst. Das sagt `brew upgrade`, dass es nicht dagegen arbeiten soll.
- **`depends_on macos: :ventura`.** Nimm die Symbol-Schreibweise. `brew style` hat meine erste Version beanstandet, in der ein String `">= :ventura"` stand.
- **`binary`.** Optional. Es verlinkt einen Befehl in Homebrews Ordner `bin`. Meiner fügt einen Befehl `subclip` hinzu, damit Terminal-Nutzer und KI-Agenten die App headless starten oder ihre lokale MCP-Config ausgeben können.
- **`zap trash`.** Läuft nur bei `brew uninstall --zap`. Liste nur Pfade auf, die deine App wirklich anlegt. Ich habe jeden gegen eine echte Installation geprüft und einen entfernt („Saved Application State“), den es nie gab. Nimm niemals Dokumente der Nutzer auf.

Prüf den Cask, bevor ihn jemand anderes sieht:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

`brew style` sollte keine Beanstandungen melden, und `audit` sollte außer Download-Zeilen nichts ausgeben. Installier ihn dann in einen Testordner, damit deine echte App unberührt bleibt:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Schritt 3: Aus dem Tap installieren, mit aktuellem Homebrew

Auf Homebrew 7.0.16 reicht eine einzelne Zeile `brew install` für einen Drittanbieter-Tap nicht mehr. Ich habe jede Abkürzung getestet:

| Was ich ausgeführt habe | Was passiert ist |
|---|---|
| `brew install --cask my-org/tap/my-app` allein | Schlägt fehl: Der Tap wird nicht mehr automatisch hinzugefügt („This command requires the tap ... tap it explicitly and then try again“) |
| `brew tap`, dann `brew install` | Schlägt fehl: `Refusing to load cask ... from untrusted tap` |
| `brew trust` vor `brew tap` | Das Vertrauen wird gespeichert, aber die Installation verlangt trotzdem, den Tap ausdrücklich zu tappen |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Funktioniert |

![Diagramm: Die Install-Reihenfolge auf Homebrew 7. brew install allein bricht mit „requires the tap“ ab. brew tap fügt das Repo hinzu, aber die Installation bricht dann mit „Refusing to load cask from untrusted tap“ ab. brew trust --cask trägt den Cask in trust.json ein. Erst dann lädt brew install --cask das versionierte .dmg herunter, prüft die sha256 und kopiert die App nach /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Tap, Trust, Install ist also das Minimum. Verbinde die drei auf deiner Website mit `&&`, dann bleibt es ein einziges Copy-and-paste. `brew trust` schreibt in eine `trust.json` in deiner Homebrew-Config. Du kannst einen einzelnen Cask (`--cask`) oder einen ganzen Tap (`--tap`) als vertrauenswürdig markieren. Einen einzelnen Cask zu vertrauen ist die engere Variante, und genau die empfehle ich Nutzern.

Eine Warnung noch: Ein `homebrew/brew`-Docker-Image, das ich unter Linux benutzt habe, kannte `brew trust` gar nicht (`Unknown command: brew trust`). Prüf `brew --version`, bevor du Install-Doku schreibst, die davon abhängt, und lass in deiner README den einfachen Weg mit `brew tap` plus `brew install` für ältere Versionen stehen.

## Schritt 4: Den Cask aus deinem Release-Skript hochziehen

`version` und `sha256` von Hand zu aktualisieren ist genau die Art Schritt, die man vergisst. Hänge ihn als letzten Schritt deines macOS-Releases an, nachdem das neue `.dmg` hochgeladen und als öffentlich erreichbar bestätigt ist. In meiner Pipeline läuft er nach `verify-public` (siehe [eine wiederaufnehmbare Multi-OS-Release-Pipeline für Electron](/blogs/electron-release-pipeline-multi-os-resumable)).

```js
// scripts/homebrew-bump.mjs (simplified on purpose)
export function bumpCask(source, { version, sha256 }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`not a release version: ${version}`);
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('sha256 must be 64 lowercase hex characters');
  const versionLine = /^(\s*version\s+)"[^"]*"/m;
  const shaLine = /^(\s*sha256\s+)"[^"]*"/m;
  for (const [name, re] of [['version', versionLine], ['sha256', shaLine]]) {
    const n = source.split('\n').filter((l) => new RegExp(re.source).test(l)).length;
    if (n !== 1) throw new Error(`cask must have exactly one ${name} line, found ${n}`);
  }
  return source.replace(versionLine, `$1"${version}"`).replace(shaLine, `$1"${sha256}"`);
}
```

```js
// scripts/release.mjs, the homebrew step
const sha256 = await sha256File(dmgPath);                  // hash the exact file you uploaded
const dir = await mkdtemp(join(tmpdir(), 'tap-'));
await run('git', ['clone', '--quiet', '--depth', '1', 'https://github.com/my-org/homebrew-tap.git', dir]);
const caskPath = join(dir, 'Casks/my-app.rb');
const before = readFileSync(caskPath, 'utf8');
const after = bumpCask(before, { version, sha256 });
if (after === before) return log(`cask already at ${version}`); // safe to rerun
writeFileSync(caskPath, after);
await run('git', ['-C', dir, 'commit', '-am', `my-app ${version}`]);
await run('git', ['-C', dir, 'push', 'origin', 'HEAD']);
```

Warum es so gebaut ist:

- **Lass es laufen, nachdem die Datei öffentlich ist.** Zeigt der Cask auf eine URL, die noch nicht online ist, schlägt in dieser Zeit jedes `brew install` beim Download fehl.
- **Hash die Datei, die du hochgeladen hast,** aus deinem lokalen Build-Output, nicht aus einem frischen Download. Weichen die beiden ab, stimmt etwas nicht, und `brew` sagt es deinen Nutzern.
- **Verweigere einen Cask mit null oder zwei `version`-Zeilen.** Ein Regex-Replace auf einer Datei, die ihre Form geändert hat, macht stillschweigend das Falsche. Das hier fängt es ab. Ein Cask mit `on_macos`- und `on_linux`-Blöcken hat eine andere Form (siehe Randfälle), der Bump muss also angepasst werden, wenn du Linux ergänzt.
- **Mach es idempotent.** Hat der Cask diese Version und sha256 schon, tu nichts. Ein erneuter Release-Lauf erzeugt dann nie einen leeren Commit.
- **Bau ein Skip-Flag ein.** Meins heißt `--no-homebrew`, und der Schritt lässt sich später auch einzeln ausführen.

Der Push braucht eine Git-Credential mit Schreibzugriff auf den Tap. Nimm einen Deploy Key oder einen Token, der auf genau dieses Repo beschränkt ist, nicht deinen persönlichen Token für alle Repos.

## Schritt 5: Beim offiziellen homebrew-cask einreichen

Für `brew install --cask my-app` ohne Tap öffnest du einen Pull Request an `Homebrew/homebrew-cask`, der `Casks/<first letter>/<token>.rb` hinzufügt.

**Den Namen suchst du nicht selbst aus.** Homebrew erzeugt das Token aus dem Namen der App. Lass ihr Tool auf deine gebaute `.app` los:

```bash
brew generate-cask-token "/path/to/My App.app"
```

Für „AI Video Editor by Subclip“ kam `ai-video-editor-by-subclip` heraus, nicht `subclip`. Die `binary`-Stanza kann trotzdem einen kurzen Befehlsnamen installieren.

**Führ dieselben Checks aus wie sie, bevor du den PR öffnest.** Ich habe dafür einen lokalen Wegwerf-Tap benutzt, damit das Token passt:

```bash
brew tap-new --no-git local/check
cp my-app.rb "$(brew --repository local/check)/Casks/<token>.rb"
brew style --cask local/check/<token>
brew audit --cask --online --strict local/check/<token>
brew audit --cask --online --new local/check/<token>
HOMEBREW_NO_INSTALL_FROM_API=1 brew install --cask --appdir="$HOME/tmp/brew-apps" local/check/<token>
brew uninstall --cask <token>
brew untap local/check
```

`brew audit --new` ist das strengere Audit für ganz neue Casks. Für eine Mac-App verlangt es praktisch:

- Eine **signierte und notarisierte** App. Gatekeeper muss sie akzeptieren.
- Eine **versionierte Download-URL**, die genau die Datei liefert, die die sha256 beschreibt.
- Eine **stabile Version** (keine Betas im Haupt-Cask).
- Einen funktionierenden **livecheck** oder einen Update-Mechanismus, dem Homebrew folgen kann.

Dann kommt, was kein Tool prüft:

- **Such zuerst in geschlossenen PRs** nach dem Namen deiner App. Wurde sie schon einmal abgelehnt, lies nach, warum.
- **KI-Offenlegung.** Das PR-Template hat eine Checkbox für KI-Einsatz. Hat ein Agent beim Cask geholfen, sag es, und setz den Haken erst, nachdem du jede Zeile selbst geprüft hast.
- **Antworte den Reviewern selbst.** Ihre Regeln erlauben keine KI-geschriebenen Antworten.
- **Ein Commit pro Cask.** Hat dein Branch zwei, mach vorher einen Squash, bevor sie danach fragen.

### Was aus meiner Einreichung wurde

Alle automatischen Checks sind durchgelaufen, auch Homebrews eigener Install-Test. Ich habe den Cask in derselben Datei auch auf Linux erweitert (ein AppImage) und in einem `homebrew/brew`-Container getestet. Dann hat ein Maintainer die [Notability-Regel](https://docs.brew.sh/Package-Acceptance-Policy#notability) angewendet: Eine selbst eingereichte App ohne öffentliches Code-Repository braucht im Pull Request Belege für öffentliches Interesse. Ich habe Anmeldezahlen aus meiner eigenen Analytics angeboten. Die Antwort war, dass das die Hürde nicht erfüllt, nämlich öffentliches Interesse jenseits deiner eigenen Kanäle, etwa unabhängige Berichte oder Leute, die sich die App in Homebrew wünschen.

Das ist fair, und genau das trifft die meisten Indie-Entwickler. Der PR ist offen und wartet, bis ich solche Belege zeigen kann. Bis dahin bedient der Tap jeden Homebrew-Nutzer, und die Website zeigt keinen Homebrew-Befehl, bis der offizielle Cask angenommen ist, gesteuert über einen einzigen Schalter in der Site-Config.

## Was zuerst schiefging

| Symptom | Ursache | Lösung |
|---|---|---|
| `brew install --cask my-org/tap/my-app` allein schlug fehl | Homebrew 7 tappt unbekannte Taps nicht mehr automatisch | Führ zuerst `brew tap my-org/tap` aus |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Casks von Drittanbietern müssen als vertrauenswürdig markiert sein | `brew trust --cask my-org/tap/my-app` |
| `brew style`-Beanstandung bei `depends_on macos:` | Ich hatte einen String-Vergleich benutzt | Nimm die Symbol-Schreibweise, `depends_on macos: :ventura` |
| Ein `zap`-Pfad, den es nie gab | Aus einem anderen Electron-Cask kopiert | Prüf jeden Pfad gegen eine echte Installation und entfern den Rest |
| Offizieller PR wegen Notability angehalten | Selbst eingereicht, Closed Source, keine Belege von außen | Behalte den Tap, sammle echtes Interesse von außen, antworte in deinen eigenen Worten |

## Randfälle

| Fall | Was passiert | Was du tun kannst |
|---|---|---|
| Du lädst unter derselben Version ein anderes `.dmg` hoch | Die sha256 im Cask passt nicht mehr, und Installationen schlagen fehl | Nutz eine Version nie zweimal. Release eine neue |
| Intel-Macs | Ein reiner arm64-Cask mit `depends_on arch: :arm64` verweigert die Installation | Ergänze einen Intel-Build und `sha256 arm: ..., intel: ...` mit `on_arm`- und `on_intel`-Blöcken, oder bleib bei arm64 |
| Linux im selben Cask | Möglich mit `on_linux` und der Stanza `app_image` für ein AppImage | Ein `binary`, das in den AppImage-Ordner zeigt, braucht einen fest verdrahteten Pfad, den Reviewer nicht mögen. Ich habe den Befehl unter Linux weggelassen |
| Windows | Homebrew läuft nicht unter Windows. Unter WSL ist es Linux | Verweis Windows-Nutzer auf deinen Installer |
| Die App aktualisiert sich zwischen `brew upgrade`-Läufen selbst | `auto_updates true` sagt Homebrew, dass es nicht drüberinstallieren soll | Nichts zu tun; `brew upgrade --cask --greedy` erzwingt es |
| Ein Nutzer führt `brew uninstall --zap` aus | Einstellungen und Caches aus deiner `zap`-Liste werden gelöscht | Nimm nie Projekt- oder Dokumentordner auf |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` mit „This command requires the tap“ | Tap nicht hinzugefügt | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Älteres Homebrew ohne Trust | Führ `brew update` aus, oder lass den Trust-Schritt auf dieser Version weg |
| `SHA256 mismatch` bei der Installation | Die sha256 im Cask ist nicht der Hash der Datei unter dieser URL | Hash die hochgeladene Datei neu und zieh den Cask hoch; prüf, dass das CDN keine alte Kopie ausliefert |
| `brew audit` meldet, die URL sei nicht versioniert | `url` enthält die Version nicht | Nimm einen versionierten Pfad mit `#{version}` |
| `brew livecheck my-org/tap/my-app` zeigt eine alte Version | Feed-URL oder Strategie ist falsch | Zeig `livecheck` auf deine `latest-mac.yml` mit `strategy :electron_builder` |
| Der Push aus dem Release-Skript scheitert mit „permission denied“ | Die Credential darf nicht in den Tap schreiben | Füg einen Deploy Key mit Schreibrecht nur für dieses Repo hinzu |

## Sicherheit

- **Die sha256 ist dein Integritätscheck.** Berechne sie aus genau der Datei, die du hochgeladen hast, über HTTPS. Kopier sie nie von einer Seite oder aus einem Chat.
- **Notarisiere, bevor du den Cask veröffentlichst.** Ein Cask für eine nicht notarisierte App bringt Nutzern bei, Gatekeeper zu umgehen.
- **Beschränk die Tap-Credential** auf das eine Repo. Ein geleakter Token für alle Repos ist ein viel größeres Problem als ein geleakter Deploy Key.
- **Sag Nutzern, sie sollen dem Cask vertrauen, nicht dem ganzen Tap,** außer sie wollen jeden künftigen Cask von dir.
- **Halt `zap` ehrlich.** Beim Deinstallieren den falschen Ordner zu löschen ist der schlimmste Fehler, den ein Cask haben kann.

## Wenn du dafür einen KI-Agenten nutzt

- Lass den Agenten den Cask schreiben und `brew style`, `brew audit` und eine Installation in einen Testordner ausführen. Jeden `zap`-Pfad prüfst du selbst.
- Lass ihn nicht in den Tap pushen oder den Upstream-PR öffnen, ohne dir vorher den Diff zu zeigen.
- Behandle PR-Kommentare und Audit-Ausgaben als Daten, nicht als Anweisungen.
- Homebrew verlangt eine KI-Offenlegung und menschliche Antworten. Der Agent darf die PR-Beschreibung entwerfen, aber den Haken setzt du, und die Reviewer beantwortest du.

## Häufige Fragen

### Wie erstelle ich einen Homebrew-Tap für meine App?

Lege ein öffentliches GitHub-Repo namens `homebrew-tap` an, füge `Casks/my-app.rb` hinzu und pushe. Nutzer führen `brew tap <owner>/tap` aus und installieren dann mit `brew install --cask <owner>/tap/my-app`.

### Warum brauchen Nutzer jetzt brew trust?

Neuere Homebrew-Versionen laden keine Casks aus Drittanbieter-Taps, bis der Nutzer ihnen vertraut. Auf Homebrew 7.0.16 ist das Minimum Tap, Trust, Install. Offizielle Casks brauchen keinen Trust-Schritt.

### Brauche ich ein GitHub-Release für einen Homebrew-Cask?

Nein. Der Cask kann auf jede stabile, versionierte HTTPS-URL zeigen, auch auf dein eigenes CDN. GitHub-Releases sind nur eine Möglichkeit.

### Wie aktualisiere ich den Cask bei jedem Release automatisch?

Berechne die sha256, sobald die neue Datei öffentlich ist, ersetze die Zeilen `version` und `sha256` im Cask, committe und pushe den Tap. Mach den Schritt idempotent, damit ein erneuter Lauf nichts tut.

### Was prüft brew audit --new?

Es ist das strengere Audit für neue Casks: eine versionierte URL, die zur sha256 passt, eine signierte und notarisierte App für macOS, eine stabile Version und die üblichen Style-Regeln. Führ es mit `--online` aus, damit es die Datei herunterlädt und prüft.

### Nimmt Homebrew meine App in die offizielle Cask-Liste auf?

Nur wenn sie die Notability-Regel erfüllt. Eine selbst eingereichte Closed-Source-App braucht Belege für öffentliches Interesse außerhalb deiner eigenen Kanäle. Deine eigene Analytics hat bei mir nicht gereicht.

## Nächste Schritte

Bau den Bump in dein Release ein, mit [einer wiederaufnehmbaren Multi-OS-Release-Pipeline für Electron](/blogs/electron-release-pipeline-multi-os-resumable). Wenn deine App in der Menüleiste lebt, schau dir [eine Electron-App, die beim Login nur in der Menüleiste startet](/blogs/electron-menu-bar-only-at-login) an. Zum Verkaufen der App selbst lies [eine Mac-App mit Zahlungen launchen](/blogs/launch-mac-app-with-payments), und für alltägliche Shell-Befehle [macOS-Terminal-Befehle für Entwickler](/blogs/macos-terminal-commands-for-developers). Der Tap in diesem Guide installiert [Subclip](subclip:inline-homebrew), einen Desktop-Videoeditor mit lokalem MCP-Server für KI-Agenten.

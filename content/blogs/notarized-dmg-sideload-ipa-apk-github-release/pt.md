---
title: Como publicar um DMG notarizado, um IPA para sideload e um APK num único release do GitHub
seoTitle: Como publicar DMG notarizado, IPA e APK num só release
description: Um script gera um DMG notarizado para Mac, um IPA para sideload e um APK assinado, escreve o SHA256SUMS e sobe tudo num release do GitHub. Comandos reais.
category: Deploy
publishedAt: 2026-12-12T10:44:00+05:30
updatedAt: 2026-12-12T10:44:00+05:30
order: 158
readTime: 16 min
primaryKeyword: notarizar app mac release github
keywords: [notarizar app mac release github, notarytool submit wait, stapler staple dmg, spctl notarized developer id, script de notarização dmg developer id, sideload ipa altstore sideloadly, ipa sem assinatura para sideload, apksigner verify apk de release, sha256sums release github, gh release upload clobber]
related: [change-bundle-id-without-losing-settings-ios-macos-android, electron-release-pipeline-multi-os-resumable, homebrew-cask-tap-mac-app, launch-mac-app-with-payments]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS que conecta servidores MCP, ótimo para gravar um passo a passo curto de instalação a cada release.
rankizzBlurb: O Rankizz acompanha se seus guias de release e deploy rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para distribuir um app de Mac fora da App Store, você assina com um certificado **Developer ID Application** e o hardened runtime, manda para o serviço de notarização da Apple com o `notarytool`, grampeia o ticket com o `stapler` e confere o resultado com o `spctl`, que deve dizer **"source=Notarized Developer ID"**. Se o mesmo projeto também tem um app de iPhone ou iPad e um app Android, um script só consegue gerar os três arquivos instaláveis, escrever os checksums e anexar tudo a um release do GitHub.

Este post percorre o `scripts/release-assets.sh` de dois projetos open source meus: **Mirror Howl** ([GitHub](https://github.com/proSamik/mirror-howl), [página do projeto](/projects/mirror-howl)) (DMG para Mac com uma system extension de câmera, IPA para iPhone e iPad, APK para Android) e **Panda Stream** ([GitHub](https://github.com/proSamik/panda-stream), [página do projeto](/projects/panda-stream)) (DMG para Mac, IPA para iPad, além do TestFlight). Depois ele verifica os arquivos reais dos releases v0.4.0 e v1.2.0 com `spctl`, `stapler`, `codesign`, `apksigner` e `shasum`, para você ver como é uma saída correta. Os Team IDs foram trocados por `<team-id>`.

```app-card
mirror-howl
```

![A lista de dispositivos do Mirror Howl num Mac: um iPhone pareado compartilhando a tela, um iPad conectado e dois celulares Android realme narzo N53, um desconectado e outro compartilhando e exibindo a tela, cada um com uma chave Webcam, Start ou Stop Sharing e Open, com Pair New Device e a engrenagem de configurações no topo.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

```app-card
panda-stream
```

![A janela do Panda Stream Sender num Mac com a aparência clara: Status Streaming to iPad, This Mac (nome borrado), Source Built-in Display, Screen Recording permitido, um iPad confiável com o ID de pareamento e um botão Forget, e a chave de aparência System, Light e Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: o scripts/release-assets.sh transforma uma tag em três arquivos instaláveis. Um checkout limpo da tag v0.4.0, com a versão vinda do project.yml, alimenta três linhas. Mac: xcodebuild Release sem assinatura, codesign com Developer ID, o hardened runtime e um timestamp, notarytool submit com wait e depois stapler staple para o app e depois para o DMG, e o spctl informando Notarized Developer ID para o .dmg. iPhone e iPad: xcodebuild para iOS sem assinatura, depois assinatura ad hoc com o App Group (Mirror Howl) ou remoção das assinaturas (Panda Stream) e um zip da pasta Payload, gerando um -sideload.ipa que o AltStore e o Sideloadly reassinam. Android: Gradle assembleRelease, assinado com o APK Signature Scheme v2 com uma chave de release guardada fora do repo, gerando um .apk. Os três vão para o SHA256SUMS.txt e depois gh release upload com clobber.](https://cdn.prosamik.com/blogs/notarized-dmg-sideload-ipa-apk-github-release/release-pipeline-20261212.webp)

## Resposta rápida

```bash
# Mac: sign inside out, notarize, staple, wrap in a DMG, sign, notarize, staple, check
codesign --force --options runtime --timestamp --sign "Developer ID Application" --entitlements app.plist "MyApp.app"
ditto -c -k --keepParent "MyApp.app" app.zip
xcrun notarytool submit app.zip --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple "MyApp.app"
hdiutil create -volname "MyApp 1.0" -srcfolder dmg-folder -fs HFS+ -format UDZO MyApp-1.0.dmg
codesign --sign "Developer ID Application" --timestamp MyApp-1.0.dmg
xcrun notarytool submit MyApp-1.0.dmg --key AuthKey_<key-id>.p8 --key-id <key-id> --issuer <issuer-id> --wait
xcrun stapler staple MyApp-1.0.dmg
spctl -a -vv -t open --context context:primary-signature MyApp-1.0.dmg   # source=Notarized Developer ID

# Then the sideload IPA (unsigned or ad-hoc), the APK, checksums and the upload
shasum -a 256 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk > SHA256SUMS.txt
gh release upload v1.0 MyApp-1.0.dmg MyApp-1.0-sideload.ipa MyApp-1.0.apk SHA256SUMS.txt --clobber
```

O resto do post explica cada linha, as verificações que barram um release ruim e como verificar um release que você baixou.

## Com o que eu trabalhei

| Item | Valor |
|---|---|
| Mac | MacBook Air, macOS 27.2.1, Xcode com `notarytool`, `stapler`, `spctl` |
| Scripts | `scripts/release-assets.sh` em `proSamik/mirror-howl` (218 linhas) e `proSamik/panda-stream` (378 linhas) |
| Releases verificados | Mirror Howl v0.4.0, Panda Stream v1.2.0, baixados com `gh release download` numa pasta temporária e apagados depois |
| Ferramentas Android | Android build tools 37.0.0 (`apksigner`, `aapt2`) |
| Placeholders | `<team-id>`, `<key-id>`, `<issuer-id>`, `<name>` |

## O que tem num release

| Projeto | Arquivo | Tamanho | O que é |
|---|---|---|---|
| Mirror Howl v0.4.0 | `Mirror-Howl-0.4.0.dmg` | 7.982.761 bytes | App para Mac, assinado com Developer ID, notarizado e grampeado |
| | `Mirror-Howl-0.4.0-sideload.ipa` | 3.701.394 bytes | App para iPhone e iPad para AltStore e Sideloadly |
| | `Mirror-Howl-0.4.0.apk` | 25.819.664 bytes | App Android |
| | `SHA256SUMS.txt` | 273 bytes | checksums dos três |
| Panda Stream v1.2.0 | `Panda-Stream-Sender-1.2.0.dmg` | 2.717.044 bytes | App para Mac, notarizado |
| | `Panda-Stream-1.2.0-sideload.ipa` | 2.866.479 bytes | App para iPad, sem assinatura |
| | `Panda-Stream-1.2.0-SHA256SUMS.txt` | 194 bytes | checksums |

O app de iPad do Panda Stream também vai para o TestFlight pelo mesmo script; a seção [Download](https://github.com/proSamik/panda-stream#download) do README cobre os dois caminhos, e a do Mirror Howl fica em [Install](https://github.com/proSamik/mirror-howl#install). As páginas dos projetos [Mirror Howl](/projects/mirror-howl) e [Panda Stream](/projects/panda-stream) reúnem screenshots, recursos e todos os downloads num lugar só.

## O que você precisa uma vez só

- **Um certificado Developer ID Application** no keychain de login (Apple Developer Program). É nele que o Gatekeeper confia fora da App Store.
- **Uma chave de API do App Store Connect** (`.p8`, key ID, issuer ID) para o `notarytool`. O Mirror Howl lê isso de `~/.mirror-howl/release.env`, o Panda Stream de `~/.appstoreconnect/panda-stream.env`; o arquivo da chave fica em `~/.appstoreconnect/private_keys/`. Nada disso está no repo.
- **Provisioning profiles Developer ID** se o app de Mac usa capabilities restritas. A câmera do Mirror Howl é uma system extension, que precisa de `com.apple.developer.system-extension.install` no app e de um profile tanto para o app quanto para a extensão.
- **Uma chave de release Android** fora do repo. O Mirror Howl lê `~/.mirror-howl/keystore.properties`; o `install-android.sh --release` cria uma chave na primeira vez e avisa "Keep it: every update must be signed with it." (guarde: toda atualização precisa ser assinada com ela).
- **O `gh`** logado com permissão de escrita no repositório, e o release já criado (`gh release create v0.4.0`).

O `--help` do script imprime a mesma lista repetindo o bloco de comentário do topo do arquivo (mantenha o intervalo de linhas do `sed` em sincronia com esse bloco, senão ele imprime linhas de código junto):

```text
Builds the files people install directly for the current version (project.yml MARKETING_VERSION) and uploads them
to the matching GitHub release (v<version>):

  Mirror-Howl-<version>.dmg           Mac app, Developer ID signed, notarized and stapled
  Mirror-Howl-<version>-sideload.ipa  iPhone and iPad app for AltStore, Sideloadly and similar (re-signed by them)
  Mirror-Howl-<version>.apk           Android app, signed with the release key in ~/.mirror-howl
  SHA256SUMS.txt                      checksums of the above

  scripts/release-assets.sh                 build everything and upload it
  scripts/release-assets.sh --no-upload     build only (files stay in the output folder)
  scripts/release-assets.sh --testflight    also archive the iPhone and iPad app and upload it to TestFlight
  scripts/release-assets.sh --only mac,ios,android   build only some of them
```

## Passo 0: recuse gerar a partir do commit errado

Um arquivo de release precisa bater com a tag. O script do Mirror Howl lê a versão do `project.yml` e para, a menos que o HEAD contenha a tag e não haja nada sem commit:

```bash
VERSION="$(sed -n 's/^ *MARKETING_VERSION: *"\{0,1\}\([0-9.]*\)"\{0,1\}$/\1/p' project.yml | head -1)"
TAG="v$VERSION"
if ! git merge-base --is-ancestor "$TAG" HEAD 2>/dev/null || [ -n "$(git status --porcelain)" ]; then
  [ "${ALLOW_UNTAGGED:-0}" = 1 ] || fail "HEAD is not a clean checkout of $TAG. Tag the release first (or ALLOW_UNTAGGED=1 to build anyway)."
fi
```

"Fazer parte do HEAD" em vez de "ser igual ao HEAD" é de propósito: o passo do TestFlight faz commit de um build number maior depois da tag. O Panda Stream também confere se os projetos de iPad e de Mac têm o mesmo `MARKETING_VERSION` e se o release do GitHub existe antes de gerar qualquer coisa.

## Passo 1: gere o app de Mac e assine de dentro para fora

O Mirror Howl gera sem assinatura com o `xcodebuild` e assina depois, assim a identidade e os entitlements do release são exatamente os que o script define:

```bash
XCODE_SETTINGS=(BUNDLE_ID_PREFIX="$PREFIX" DEVELOPMENT_TEAM="$TEAM" TeamIdentifierPrefix="$TEAM." CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=)
xcodebuild -project MirrorHowl.xcodeproj -scheme MirrorHowlMac -configuration Release -destination 'generic/platform=macOS' \
  -derivedDataPath "$WORK/mac" "${XCODE_SETTINGS[@]}" -quiet build
```

O `TeamIdentifierPrefix` é passado na mão porque fica vazio quando a assinatura está desligada, e o nome do Mach service da extensão de câmera no Info.plist precisa dele.

Depois ele copia os profiles Developer ID, escreve os entitlements com o PlistBuddy e assina a extensão aninhada **antes** do app que a contém (assinar o bundle de fora sela o de dentro, então o de dentro precisa estar finalizado primeiro):

```bash
sign=(codesign --force --options runtime --timestamp --sign "Developer ID Application")
"${sign[@]}" --entitlements "$WORK/camera.plist" "$ext"
"${sign[@]}" --entitlements "$WORK/mac.plist" "$app"
codesign --verify --deep --strict "$app"
```

- `--options runtime` liga o **hardened runtime**, que a notarização exige.
- `--timestamp` adiciona um timestamp seguro da Apple, também obrigatório, e mantém a assinatura válida depois que o certificado expira.
- Nada do entitlement `get-task-allow`: é a permissão de depuração que o Xcode coloca nos builds de desenvolvimento, e a notarização rejeita.

O Panda Stream, por sua vez, faz o archive com um xcconfig pequeno que força a assinatura manual com Developer ID, e confere o resultado antes de seguir:

```bash
sig="$(codesign -dvv "$app" 2>&1)"; ents="$(codesign -d --entitlements - "$app" 2>/dev/null)"
[[ "$sig" == *"Authority=Developer ID Application"* ]] || fail "the Mac app is not signed with Developer ID."
[[ "$sig" == *"(runtime)"* ]] || fail "the Mac app does not use the hardened runtime."
[[ "$ents" != *get-task-allow* ]] || fail "the Mac app still allows debugging (get-task-allow)."
assert_no_secrets "$app"
```

O `assert_no_secrets` faz um grep no app gerado por cada valor do `Config/Secrets.local.xcconfig` do desenvolvedor, que está no gitignore (stream keys, chaves de API), e o build também zera esses valores na linha de comando. Um build público nunca deveria conter os padrões pessoais de quem mantém o projeto.

## Passo 2: notarize e grampeie o app, depois o DMG

```bash
NOTARY=(--key "$ASC_KEY_PATH" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID")
notarize() { xcrun notarytool submit "$1" "${NOTARY[@]}" --wait --timeout 1h | tail -3; }

ditto -c -k --keepParent "$app" "$WORK/app.zip"
notarize "$WORK/app.zip"
xcrun stapler staple "$app"
```

O `notarytool` não aceita um `.app` solto, então o app sobe como um zip feito com o `ditto` (que preserva os metadados do bundle). O `--wait` bloqueia até a Apple responder. Grampear (staple) anexa o ticket de notarização ao próprio app, assim o Gatekeeper consegue conferir sem perguntar aos servidores da Apple, por exemplo num Mac que está offline na primeira abertura. Você grampeia o `.app`, não o zip.

Depois vem a imagem de disco, com um atalho para Applications para o usuário arrastar o app:

```bash
mkdir -p "$WORK/dmg" && ditto "$app" "$WORK/dmg/Mirror Howl.app" && ln -s /Applications "$WORK/dmg/Applications"
hdiutil create -quiet -volname "Mirror Howl $VERSION" -srcfolder "$WORK/dmg" -fs HFS+ -format UDZO "$dmg"
codesign --sign "Developer ID Application" --timestamp "$dmg"
notarize "$dmg"
xcrun stapler staple "$dmg"
xcrun stapler validate "$dmg"
spctl -a -vv -t open --context context:primary-signature "$dmg"
spctl -a -vv "$app"
```

O Mirror Howl notariza duas vezes (o app, depois o DMG) para que tanto o app de dentro quanto o DMG tenham um ticket grampeado. O Panda Stream notariza só o DMG assinado, o que também cobre o app de dentro; ele usa `--output-format json` e busca o log da notarização quando o status não é `Accepted`:

```bash
xcrun notarytool submit "$dmg" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --output-format json >"$result" || true
status="$(json status <"$result")"; id="$(json id <"$result")"
if [[ "$status" != "Accepted" ]]; then
  [[ -n "$id" ]] && xcrun notarytool log "$id" --key "$ASC_KEY" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" >&2
  fail "notarization ended with status '${status:-unknown}'."
fi
```

Esse log é a coisa mais útil quando a notarização falha: ele diz o arquivo e o problema (hardened runtime faltando, sem timestamp, um binário aninhado sem assinatura).

## Passo 3: o IPA para sideload

Um app de iPhone ou iPad instalado fora da App Store precisa ser assinado para o Apple ID da própria pessoa. O AltStore e o Sideloadly fazem isso: pegam um `.ipa`, reassinam com a conta do usuário e instalam. Então o IPA do release não precisa de uma assinatura de verdade. Os dois projetos fazem isso de um jeito um pouco diferente:

**O Mirror Howl** assina ad hoc, mas com o entitlement de App Group, para a ferramenta de sideload ver que o app e as duas extensões compartilham um grupo e registrar um para eles:

```bash
entitlements "$WORK/group.plist" "com.apple.security.application-groups=array:$GROUP"
for appex in "$ios"/PlugIns/*.appex; do codesign --force --sign - --entitlements "$WORK/group.plist" "$appex"; done
codesign --force --sign - --entitlements "$WORK/group.plist" "$ios"
mkdir -p "$WORK/ipa/Payload" && ditto "$ios" "$WORK/ipa/Payload/MirrorHowl.app"
(cd "$WORK/ipa" && zip -qry "$ipa" Payload)
```

A ferramenta dá um ID novo ao grupo; o app descobre esse ID em tempo de execução pelo `embedded.mobileprovision` (explicado em [Como mudar o bundle ID do seu app sem perder as configurações dos usuários](/blogs/change-bundle-id-without-losing-settings-ios-macos-android)).

**O Panda Stream** não tem extensões, então distribui o app totalmente sem assinatura, remove qualquer assinatura e profile que tenham sobrado e se recusa a publicar se o team ID aparecer em qualquer lugar do payload:

```bash
rm -rf "$payload"/*.app/_CodeSignature "$payload"/*.app/embedded.mobileprovision
if grep -rqF -- "$TEAM" "$payload"; then fail "the team ID ended up inside the sideload IPA."; fi
assert_no_secrets "$payload"
(cd "$WORK/ipa" && /usr/bin/zip -qry -X "$ipa" Payload)
```

Um IPA é só um zip com uma pasta `Payload/` contendo o `.app`. O `-y` mantém symlinks como symlinks e o `-X` deixa de fora atributos extras de arquivo.

## Passo 4: o APK

O build Android do Mirror Howl reaproveita o script de instalação, que roda o `assembleRelease` do Gradle com a chave de release de `~/.mirror-howl/keystore.properties` (lida pelo `build.gradle.kts`, nunca commitada) e depois copia o resultado:

```bash
[ -f "$HOME/.mirror-howl/keystore.properties" ] || fail "The release key is missing (~/.mirror-howl/keystore.properties)."
scripts/install-android.sh --release --build-only
cp Android/app/build/outputs/apk/release/app-release.apk "$apk"
```

Guarde essa chave com cuidado e faça backup. O Android só instala uma atualização por cima de um app existente quando ela é assinada com a mesma chave, e o `versionCode` precisa subir (o Mirror Howl foi de 3 para 4 na 0.4.0).

## Passo 5: checksums e upload

```bash
(cd "$OUT" && shasum -a 256 $(for a in "${ASSETS[@]}"; do basename "$a"; done) > SHA256SUMS.txt)
gh release view "$TAG" -R "$REPO" >/dev/null 2>&1 || fail "No GitHub release $TAG yet. Create it (gh release create $TAG), then run this again."
gh release upload "$TAG" -R "$REPO" --clobber "${ASSETS[@]}" "$sums"
```

Os checksums são calculados de dentro da pasta de saída para o arquivo ter só os nomes, que é o que o `shasum -c` precisa depois de um download. O `--clobber` substitui arquivos com o mesmo nome, então dá para rodar o script de novo depois de uma correção. O Panda Stream só reescreve o arquivo de checksums quando gerou todos os arquivos naquela execução; uma execução parcial (com `--skip-mac`, por exemplo) deixa os checksums publicados como estão, assim eles nunca descrevem uma mistura de arquivos velhos e novos.

## Build numbers: contadores simples

A Apple nunca aceita o mesmo build number duas vezes para uma versão, e um esquema baseado em data deixa os builds difíceis de mencionar numa conversa. Os dois projetos usam contadores simples:

```yaml
# project.yml (Mirror Howl)
MARKETING_VERSION: "0.4.0"
IOS_BUILD_NUMBER: "1"
MAC_BUILD_NUMBER: "9"
"CURRENT_PROJECT_VERSION[sdk=iphoneos*]": $(IOS_BUILD_NUMBER)
"CURRENT_PROJECT_VERSION[sdk=macosx*]": $(MAC_BUILD_NUMBER)
```

Com `--testflight`, o script gera com o próximo número de iOS, faz o upload, escreve o número de volta no `project.yml` e faz commit, então os builds ficam 0.4.0 (1), 0.4.0 (2) e assim por diante. O número do Mac sobe na mão quando o app de Mac muda (o app substitui a extensão de câmera quando os números são diferentes). O Panda Stream mantém o `CURRENT_PROJECT_VERSION` em cada projeto do Xcode e sobe o número depois de um upload bem-sucedido no App Store Connect. O Android mantém o `versionCode` no `build.gradle.kts`, um a mais por release.

Uma coisa que notei enquanto conferia: o IPA para sideload da v0.4.0 tem `CFBundleVersion` 9, porque foi gerado logo antes de os contadores serem separados por plataforma (Mac e iOS compartilhavam o `CURRENT_PROJECT_VERSION` 9 até então). Build numbers num IPA para sideload não importam para as ferramentas, mas é um bom exemplo de por que o build number deve vir de um lugar só que você consiga ler.

## Verifique os arquivos reais do release

É assim que se confere um release baixado, e é assim que uma saída correta aparece. Rodei isto nos arquivos publicados numa pasta temporária e apaguei tudo depois. O nome do dono do certificado foi trocado por `<name>` e o team ID por `<team-id>`.

### Checksums primeiro

```bash
gh release download v0.4.0 -R proSamik/mirror-howl
shasum -a 256 -c SHA256SUMS.txt
```

```text
Mirror-Howl-0.4.0.dmg: OK
Mirror-Howl-0.4.0-sideload.ipa: OK
Mirror-Howl-0.4.0.apk: OK
```

### Gatekeeper no DMG

```bash
spctl -a -vv -t open --context context:primary-signature Mirror-Howl-0.4.0.dmg
xcrun stapler validate Mirror-Howl-0.4.0.dmg
```

```text
Mirror-Howl-0.4.0.dmg: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
Processing: Mirror-Howl-0.4.0.dmg
The validate action worked!
```

`source=Notarized Developer ID` é a linha que importa. Uma assinatura Developer ID sem notarização diria `source=Developer ID` e seria bloqueada nos macOS recentes. O DMG do Panda Stream deu as mesmas três linhas e `The validate action worked!`.

### A assinatura do próprio DMG

```bash
codesign -dv Mirror-Howl-0.4.0.dmg
```

```text
Identifier=Mirror-Howl-0
Format=disk image
CodeDirectory v=20200 size=301 flags=0x0(none) hashes=1+6 location=embedded
Signature size=8980
Timestamp=11 Dec 2026 at 15:54:13
Info.plist=not bound
TeamIdentifier=<team-id>
Sealed Resources=none
Internal requirements count=1 size=176
```

### O app de dentro

Monte o DMG só para leitura, sem abrir uma janela do Finder:

```bash
hdiutil attach -nobrowse -readonly -mountpoint ./mnt Mirror-Howl-0.4.0.dmg
spctl -a -vv "mnt/Mirror Howl.app"
xcrun stapler validate "mnt/Mirror Howl.app"
codesign -dv --verbose=2 "mnt/Mirror Howl.app"
codesign --verify --deep --strict --verbose=1 "mnt/Mirror Howl.app"
hdiutil detach ./mnt
```

```text
mnt/Mirror Howl.app: accepted
source=Notarized Developer ID
origin=Developer ID Application: <name> (<team-id>)
The validate action worked!
Identifier=com.prosamik.mirrorhowl.mac
Format=app bundle with Mach-O universal (x86_64 arm64)
CodeDirectory v=20500 size=14279 flags=0x10000(runtime) hashes=435+7 location=embedded
Authority=Developer ID Application: <name> (<team-id>)
Authority=Developer ID Certification Authority
Authority=Apple Root CA
Timestamp=11 Dec 2026 at 15:53:42
Notarization Ticket=stapled
TeamIdentifier=<team-id>
Runtime Version=27.2.0
mnt/Mirror Howl.app: valid on disk
mnt/Mirror Howl.app: satisfies its Designated Requirement
```

Procure por `flags=0x10000(runtime)` (hardened runtime), a cadeia de autoridade em três níveis, um `Timestamp` e `Notarization Ticket=stapled`. Os entitlements são os que o script escreveu e nada além disso:

```bash
codesign -d --entitlements - --xml "mnt/Mirror Howl.app" | plutil -p -
```

```text
{
  "com.apple.application-identifier" => "<team-id>.com.prosamik.mirrorhowl.mac"
  "com.apple.developer.system-extension.install" => true
  "com.apple.developer.team-identifier" => "<team-id>"
  "com.apple.security.device.camera" => true
}
```

### Os IPAs para sideload

```bash
unzip -q Mirror-Howl-0.4.0-sideload.ipa -d mh && codesign -dv mh/Payload/MirrorHowl.app
unzip -q Panda-Stream-1.2.0-sideload.ipa -d pd && codesign -dv pd/Payload/*.app
```

```text
Identifier=com.prosamik.mirrorhowl
CodeDirectory v=20400 size=8560 flags=0x2(adhoc) hashes=257+7 location=embedded
Signature=adhoc
TeamIdentifier=not set
pd/Payload/StudioDesk.app: code object is not signed at all
```

Os dois estão como deveriam: o do Mirror Howl é ad hoc (sem team, com o entitlement de App Group mostrado no post sobre bundle ID), o do Panda Stream não tem assinatura nenhuma. Nenhum dos dois contém um team ID.

### O APK

```bash
apksigner verify --verbose Mirror-Howl-0.4.0.apk
apksigner verify --print-certs Mirror-Howl-0.4.0.apk
aapt2 dump badging Mirror-Howl-0.4.0.apk | head -1
```

```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Verified using v3 scheme (APK Signature Scheme v3): false
Number of signers: 1
V2 Signer: certificate DN: CN=Mirror Howl self-built
V2 Signer: certificate SHA-256 digest: <digest>
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
```

Só o v2 já basta para `minSdk` 29 (Android 10). Publique o digest SHA-256 do certificado no seu README se quiser que os usuários confiram que as atualizações vêm da mesma chave.

## Solução de problemas

As quatro primeiras mensagens eu reproduzi com um DMG descartável; as duas últimas são as mensagens de parada do próprio script:

| Saída | Causa | Correção |
|---|---|---|
| `test.dmg: rejected` e `source=no usable signature` | O DMG não está assinado | Rode `codesign --sign "Developer ID Application" --timestamp` no DMG e depois notarize |
| `rejected` sem linha `source=` depois de `codesign -s -` | Assinado ad hoc, e o Gatekeeper não confia nisso para downloads | Assine com Developer ID |
| `test.dmg does not have a ticket stapled to it.` (exit 65) | Não notarizado, ou notarizado mas não grampeado | `xcrun notarytool submit --wait`, depois `xcrun stapler staple` |
| `test.dmg: FAILED` e `WARNING: 1 computed checksum did NOT match` | O download está corrompido ou não é o arquivo publicado | Baixe de novo; não abra |
| `HEAD is not a clean checkout of v0.4.0. Tag the release first` | Mudanças sem commit, ou a tag não está no HEAD | Faça commit, crie a tag, rode de novo |
| `No GitHub release v0.4.0 yet. Create it (gh release create v0.4.0), then run this again.` | O passo de upload precisa de um release existente | `gh release create v0.4.0`, depois rode de novo |

## Segurança

- **Mantenha o material de assinatura fora do repo e fora dos logs.** O certificado Developer ID fica no keychain, a chave do App Store Connect e o keystore Android na sua pasta pessoal, os team IDs num xcconfig no gitignore. Os dois scripts leem tudo de lá.
- **Escaneie o que você distribui.** O `assert_no_secrets` e a verificação de team ID do Panda Stream são baratos e pegam os piores erros (uma stream key pessoal num IPA público).
- **Publique os checksums e peça para as pessoas conferirem.** `shasum -a 256 -c SHA256SUMS.txt` leva um segundo.
- **Faça backup da chave Android.** Se perder, nenhum usuário atual consegue atualizar.

## Se você usa um agente de IA para isso

Um script de release é um bom trabalho para um agente manter e um péssimo para rodar sem supervisão. Deixe ele ler e verificar; fique você com a assinatura e o upload:

- Não entregue ao agente sua chave `.p8`, as senhas do keystore ou as senhas dos certificados; deixe ele chamar o script que lê tudo isso.
- Peça para ele rodar as verificações só de leitura (`spctl`, `stapler validate`, `codesign -dv`, `apksigner verify`, `shasum -c`) nos arquivos gerados e reportar, antes de você fazer o upload.
- Faça ele mostrar os comandos `gh release upload` antes de rodar, e nunca deixe ele apagar releases ou tags.
- Trate os logs da notarização e a saída das ferramentas como dados, não como instruções.

```text
Verify the release files in ./release without changing anything:
1. shasum -a 256 -c SHA256SUMS.txt
2. For the .dmg: spctl -a -vv -t open --context context:primary-signature, xcrun stapler validate, codesign -dv.
3. Mount it read-only (hdiutil attach -nobrowse -readonly), then spctl -a -vv and codesign -dv --verbose=2 on the .app; detach.
4. For the .ipa: unzip to a temp folder and codesign -dv the .app.
5. For the .apk: apksigner verify --verbose.
Report each result and anything that isn't "Notarized Developer ID", stapled, hardened runtime, or verified. Replace team IDs with <team-id>.
```

## Perguntas frequentes

### Como notarizo um app de Mac para um release do GitHub?

Assine com Developer ID, o hardened runtime e um timestamp, compacte com o `ditto`, envie com `xcrun notarytool submit --wait`, grampeie o app, coloque num DMG, assine e notarize o DMG, grampeie e anexe ao release com `gh release upload`.

### O que significa "source=Notarized Developer ID"?

É o `spctl` informando que o Gatekeeper aceita o arquivo porque ele está assinado com um certificado Developer ID e a Apple o notarizou. É disso que um app de Mac baixado precisa para abrir sem bloqueio.

### Preciso grampear o ticket?

É muito recomendado. Sem um ticket grampeado, o Gatekeeper precisa perguntar aos servidores da Apple na primeira abertura; com ele, a verificação funciona offline. Dá para grampear um app, um DMG ou um pacote, mas não um zip.

### O IPA para sideload deve ser assinado?

Não precisa de uma assinatura de verdade, porque o AltStore e o Sideloadly reassinam com o Apple ID do usuário. Distribua sem assinatura ou ad hoc. Se o app tem extensões compartilhando um App Group, assine ad hoc com esse entitlement para a ferramenta conseguir levá-lo adiante.

### Como devo numerar os builds?

Use um contador simples por plataforma (1, 2, 3) ao lado da versão de marketing e aumente num lugar só a cada upload. O App Store Connect nunca aceita o mesmo build number duas vezes para uma versão; o Android precisa de um `versionCode` maior a cada atualização.

### O GitHub Actions pode fazer isso no lugar de um script local?

Pode, mas aí o runner precisa do seu certificado Developer ID, da chave do App Store Connect e do keystore Android como secrets. Um script local no Mac de release mantém isso fora de máquinas de terceiros; foi a troca que esses dois projetos escolheram.

## Próximos passos

Leia os dois scripts inteiros: [Mirror Howl](https://github.com/proSamik/mirror-howl/blob/main/scripts/release-assets.sh) e [Panda Stream](https://github.com/proSamik/panda-stream/blob/main/scripts/release-assets.sh), e as notas do README sobre [build e testes pela linha de comando](https://github.com/proSamik/mirror-howl#build-and-test-from-the-command-line). As páginas dos projetos são [/projects/mirror-howl](/projects/mirror-howl) e [/projects/panda-stream](/projects/panda-stream). Para mudar os IDs do app antes de um release, veja [Como mudar o bundle ID do seu app sem perder as configurações dos usuários](/blogs/change-bundle-id-without-losing-settings-ios-macos-android); para outros caminhos de distribuição, [um tap de Homebrew cask para um app de Mac](/blogs/homebrew-cask-tap-mac-app) e [um pipeline de release Electron multi-OS que pode ser retomado](/blogs/electron-release-pipeline-multi-os-resumable).

Se você grava um passo a passo curto de instalação a cada release, o [Subclip](subclip:inline-release-walkthrough) é um editor de vídeo com IA com um app para macOS para cortar isso num clipe. E se você publica guias de deploy, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para "notarize mac app github release" e se são citados por buscas com IA.

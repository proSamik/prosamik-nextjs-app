---
title: Como mudar o bundle ID do seu app sem perder as configurações dos usuários (iOS, macOS, Android)
seoTitle: Como mudar o bundle ID sem perder as configurações
description: Um bundle ID novo cria um app novo. Como o Mirror Howl 0.4.0 manteve as configurações no Mac, achou o App Group em runtime e corrigiu um bug de applicationId.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T10:43:00+05:30
updatedAt: 2026-12-12T10:43:00+05:30
order: 157
readTime: 15 min
primaryKeyword: mudar bundle id ios
keywords: [mudar bundle id ios, mudar bundle identifier xcode, mudar bundle id macos sem perder configurações, migrar userdefaults para novo bundle id, app group sideload reassinado, embedded.mobileprovision app group, android applicationid vs namespace, mudar applicationid android, activity class does not exist, mudar bundle id de system extension]
related: [notarized-dmg-sideload-ipa-apk-github-release, best-ways-mirror-control-android-phone-from-mac, publish-ios-app-app-store-step-by-step, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS que conecta servidores MCP, bom para gravar um passo a passo de atualização como este para seus usuários.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Para o sistema operacional, um bundle ID novo é um app novo. No iOS e no macOS o novo ID ganha as próprias preferências, o próprio contêiner, o próprio acesso ao Keychain e as próprias permissões de privacidade; no Android, um `applicationId` novo é instalado ao lado do app antigo em vez de atualizá-lo, e o App Store Connect e o Google Play o tratam como outro produto. Nada passa de um para o outro, a não ser que você leve.

Este post mostra o que eu fiz quando tirei dois dos meus apps open source de um prefixo antigo em dezembro de 2026: o **Mirror Howl** 0.4.0 (Mac, iPhone e iPad, Android) e o **Panda Stream** 1.2.0 (iPad e Mac). O app do Mac manteve todas as configurações, os dispositivos pareados e o token que as ferramentas de IA usam. Os apps de iPhone e iPad aprenderam a achar o App Group em runtime, o que também corrigiu as cópias instaladas por sideload. E a mudança no Android saiu com um bugzinho que vale conhecer: a diferença entre `applicationId` e `namespace`. Todo o código é real e vem dos dois repositórios. As páginas de projeto do [Mirror Howl](/projects/mirror-howl) ([GitHub](https://github.com/proSamik/mirror-howl)) e do [Panda Stream](/projects/panda-stream) ([GitHub](https://github.com/proSamik/panda-stream)) têm capturas de tela, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![O painel Settings, Devices do Mirror Howl num Mac: o iPhone pareado conectado em Direct (peer-to-peer), o iPad conectado pelo roteador Wi-Fi e dois celulares realme narzo N53, um não conectado e outro conectado pelo roteador Wi-Fi, cada um com Forget, depois Pair New Device, Appearance em Light e Connection em Direct (recommended).](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/mirror-howl-mac-paired-devices-20261212.webp)

```app-card
panda-stream
```

![A janela do Panda Stream Sender num Mac com aparência clara: Status Streaming to iPad, This Mac (nome borrado), Source Built-in Display, Screen Recording permitido, um iPad confiável com o ID de pareamento e um botão Forget, e a chave de aparência System, Light e Dark.](https://cdn.prosamik.com/portfolio/projects/panda-stream/mac-sender.webp)

![Diagrama: o que mudou de lugar com os novos bundle IDs do Mirror Howl 0.4.0. No alto, o Mac: o app antigo app.subclip.mirrorhowl.mac, com dispositivos pareados, o token MCP, a identidade do Mac e as configurações, passa pelo copyOldDefaults do LegacyMigration, executado uma vez antes de qualquer leitura e mantendo as chaves já definidas, para o app novo com.prosamik.mirrorhowl.mac, com os mesmos dispositivos e token; uma segunda etapa, retireOldCamera, envia um pedido de desativação para a extensão de câmera antiga. Embaixo, iPhone e iPad acham o App Group em runtime: primeiro o MirrorAppGroup do Info.plist, group.prefix.mirrorhowl, depois os application-groups do embedded.mobileprovision para cópias reassinadas, depois o primeiro grupo que tem contêiner, que vira a suíte de UserDefaults compartilhada pelo app e suas extensões.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/bundle-id-migration-20261212.webp)

## Resposta rápida

1. **Deixe o prefixo num lugar só.** O Mirror Howl e o Panda Stream montam todos os IDs a partir de `BUNDLE_ID_PREFIX` (um valor de xcconfig), então a mudança é uma linha mais os sufixos.
2. **macOS (sem sandbox):** no primeiro launch, antes de qualquer coisa ler `UserDefaults`, copie o domínio de preferências antigo com `CFPreferencesCopyKeyList` e `CFPreferencesCopyMultiple`, uma vez, sem sobrescrever chaves que o app novo já tem. Peça ao macOS para desativar as system extensions antigas.
3. **iOS e iPadOS:** você não consegue ler os dados do app antigo; é outra sandbox. Diga aos usuários para parear ou fazer login de novo e depois apagar o app antigo. Procure o App Group em runtime em vez de deixá-lo fixo no código.
4. **Android:** mude o `applicationId`, mantenha o `namespace` (o pacote do seu código) como está e lembre que nomes de classe relativos (`.ui.MainActivity`) são resolvidos a partir do application ID no `am start`. Os usuários precisam desinstalar o app antigo por conta própria.
5. **Em todo lugar:** permissões de privacidade (gravação de tela, câmera), itens do Keychain e registros nas lojas ficam com o ID antigo. Diga isso nas notas da versão.

## Onde eu trabalhei

| Item | Valor |
|---|---|
| Repositórios | `proSamik/mirror-howl` (tag v0.4.0), `proSamik/panda-stream` (tag v1.2.0) |
| Mac | MacBook Air, macOS 27.2.1, Mirror Howl 0.4.0 (build 9) instalado por cima do 0.3.3 |
| Android | realme narzo N53, Android 15, Mirror Howl 0.4.0 (versionCode 4) |
| Ferramentas | Xcode com XcodeGen, Gradle com as Android build tools 37, adb, `systemextensionsctl` |
| Placeholders | `<team-id>`, `<prefix>` |

## O que mudou em cada app

| Target | Antes | Depois |
|---|---|---|
| Mirror Howl para Mac | `app.subclip.mirrorhowl.mac` | `com.prosamik.mirrorhowl.mac` |
| Mirror Howl Camera (system extension) | `app.subclip.mirrorhowl.mac.camera` | `com.prosamik.mirrorhowl.mac.camera` |
| Mirror Howl para iPhone e iPad | `app.subclip.mirrorhowl` | `com.prosamik.mirrorhowl` (+ `.broadcast`, `.share`) |
| App Group do Mirror Howl | `group.app.subclip.mirrorhowl` | `group.com.prosamik.mirrorhowl` |
| Mirror Howl para Android | `io.github.prosamik.mirrorhowl` | `com.prosamik.mirrorhowl` |
| Panda Stream para iPad | `app.subclip.PandaStream` | `com.prosamik.pandastream` |
| Panda Stream Sender para Mac | `app.subclip.PandaStream` (compartilhado com o app do iPad) | `com.prosamik.pandastream.sender` |

Nos dois projetos o prefixo fica em `Config/Signing.local.xcconfig` (ignorado pelo git; o arquivo de exemplo é commitado), então quem contribui faz o build com o próprio prefixo. O `project.yml` do Mirror Howl (XcodeGen) monta todos os IDs a partir dele:

```yaml
# project.yml (Mirror Howl), trimmed
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl            # iPhone and iPad app
MirrorAppGroup: group.$(BUNDLE_ID_PREFIX).mirrorhowl                 # Info.plist key, read at run time
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.broadcast  # screen broadcast extension
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac.camera # camera system extension
PRODUCT_NAME: $(PRODUCT_BUNDLE_IDENTIFIER)                           # macOS finds a system extension by this name
PRODUCT_BUNDLE_IDENTIFIER: $(BUNDLE_ID_PREFIX).mirrorhowl.mac        # Mac app
```

A mudança do Panda Stream foi literalmente uma linha no commit `e1f16d8`:

```diff
-BUNDLE_ID_PREFIX = app.subclip
+BUNDLE_ID_PREFIX = com.prosamik
```

mais os sufixos (`.PandaStream` para `.pandastream`, e um `.pandastream.sender` separado para o app do Mac) nos projetos do Xcode.

## macOS: copie o domínio de preferências antigo uma vez

Um app de Mac sem sandbox consegue ler as preferências de outro app com o Core Foundation. O app do Mirror Howl para Mac guarda os dispositivos pareados, a identidade do Mac, o token MCP e todas as configurações em `UserDefaults`, então copiar o domínio antigo basta para a atualização parecer uma atualização. Este é o `Apps/MirrorHowlMac/LegacyMigration.swift` (commit `908c0b0`), resumido:

```swift
enum LegacyMigration {
    static let oldAppIDs = ["app.subclip.mirrorhowl.mac"]
    private static let doneKey = "migratedFromLegacyBundleID"

    /// Copies the old preferences domain into this app's, once, before anything reads UserDefaults.
    /// Keys this app already has are kept.
    static func copyOldDefaults() {
        let defaults = UserDefaults.standard
        guard defaults.object(forKey: doneKey) == nil else { return }
        for old in oldAppIDs where old != Bundle.main.bundleIdentifier {
            let user = kCFPreferencesCurrentUser, host = kCFPreferencesAnyHost
            guard let keys = CFPreferencesCopyKeyList(old as CFString, user, host) as? [String], !keys.isEmpty,
                  let values = CFPreferencesCopyMultiple(keys as CFArray, old as CFString, user, host) as? [String: Any]
            else { continue }
            var copied = 0
            for (key, value) in values where defaults.object(forKey: key) == nil {
                defaults.set(value, forKey: key)
                copied += 1
            }
            migrationLog.info("copied \(copied) settings from \(old, privacy: .public)")
            defaults.set(old, forKey: doneKey)
            return
        }
        defaults.set("", forKey: doneKey)
    }
}
```

Três detalhes importam:

- **Rode primeiro.** O commit `147cde8` chama a função no inicializador do app, antes da primeira leitura de `UserDefaults` e antes de o model do app ser criado. Se algo ler antes, guarda o valor padrão em cache e grava ele de volta.
- **Rode uma vez.** A `doneKey` registra de qual domínio a cópia veio (ou uma string vazia quando não havia nada), então um usuário que muda uma configuração depois nunca a vê sobrescrita pelo valor antigo.
- **Nunca sobrescreva.** `where defaults.object(forKey: key) == nil` mantém tudo o que o app novo já tem, para quem testou o build novo antes de atualizar.

No meu Mac, depois de instalar o 0.4.0 por cima do 0.3.3:

```bash
defaults read com.prosamik.mirrorhowl.mac migratedFromLegacyBundleID
```

```text
app.subclip.mirrorhowl.mac
```

O iPhone e o iPad pareados continuavam na lista, e a conexão MCP do Claude Code com `127.0.0.1:48300` seguiu funcionando porque o token veio junto.

**Se o seu app de Mac roda em sandbox**, ele não consegue ler as preferências de outro app desse jeito. Lance uma última atualização do app antigo que exporte as configurações para um App Group compartilhado ou para um arquivo que o app novo possa ler, ou peça aos usuários para exportar e importar.

### A parte que não dá para migrar: system extensions

Uma system extension do macOS é identificada pelo bundle ID, e só o app que a instalou pode removê-la. A extensão de câmera do Mirror Howl foi de `app.subclip.mirrorhowl.mac.camera` para `com.prosamik.mirrorhowl.mac.camera`, então depois da atualização o macOS tem duas câmeras chamadas "Mirror Howl Camera" até a antiga sumir. O app novo pede uma vez (commit `3edb70e`, só quando roda a partir de `/Applications`):

```swift
@MainActor static func retireOldCamera() {
    let doneKey = "retiredLegacyCamera"
    guard !UserDefaults.standard.bool(forKey: doneKey) else { return }
    UserDefaults.standard.set(true, forKey: doneKey)
    for old in oldAppIDs {
        let id = old + ".camera"
        guard id != CameraExtensionInstaller.extensionID else { continue }
        let request = OSSystemExtensionRequest.deactivationRequest(forExtensionWithIdentifier: id, queue: .main)
        request.delegate = RetireDelegate.shared
        OSSystemExtensionManager.shared.submitRequest(request)
    }
}
```

O macOS pode recusar, porque a extensão pertence a outro app, então a seção [Install](https://github.com/proSamik/mirror-howl#install) do README diz aos usuários para clicar em **Uninstall** em Settings, Mac Camera do app antigo antes de atualizar. É assim que a lista de extensões fica num Mac que passou por muitos builds (team ID substituído):

```bash
systemextensionsctl list | grep -i camera
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.2/7)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.mirrorhowl.mac.camera (0.3.3/8)	Mirror Howl Camera	[terminated waiting to uninstall on reboot]
		<team-id>	app.subclip.devicemirroring.MirrorMac.Camera (0.1.0/4)	Device Mirroring Camera	[terminated waiting to uninstall on reboot]
```

As antigas já estão desativadas e somem no próximo reinício. (A lista real tinha onze linhas antigas, incluindo o primeiro nome do projeto, "Device Mirroring".)

## iPhone e iPad: ache o App Group em runtime

Um app de iOS não consegue ler o contêiner de outro app, então não existe etapa de cópia: o novo Mirror Howl é instalado como um app novo, e os usuários pareiam uma vez e apagam o antigo. O que eu mudei foi como o app e as extensões dele encontram o armazenamento compartilhado.

O Mirror Howl tem três targets que compartilham dados: o app, a extensão de transmissão de tela e a extensão de compartilhamento (Share). Eles compartilham o token de pareamento por um App Group. O código antigo lia o ID do grupo do Info.plist (`MirrorAppGroup`). Isso quebra em cópias instaladas por sideload: o AltStore e o Sideloadly reassinam o app com o seu Apple ID e dão ao app, às extensões e ao App Group **IDs novos**, que o Info.plist não conhece. Aí o compartilhamento de tela não consegue ler o pareamento.

A correção (commit `17295a7`, `Apps/MirrorHowlShared/SharedSettings.swift`) tenta primeiro o Info.plist, depois os grupos com que o app foi de fato assinado, e usa o primeiro para o qual o iOS tem um contêiner:

```swift
static let appGroup: String? = {
    let fromInfo = Bundle.main.object(forInfoDictionaryKey: "MirrorAppGroup") as? String
    let candidates = (fromInfo.map { [$0] } ?? []) + provisionedAppGroups().filter { $0 != fromInfo }
    let usable = candidates.first { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) != nil }
    return usable ?? fromInfo
}()

/// App Groups listed in this bundle's embedded.mobileprovision (none in App Store and TestFlight builds).
static func provisionedAppGroups() -> [String] {
    guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
          let data = try? Data(contentsOf: url),
          let start = data.range(of: Data("<?xml".utf8)),
          let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
          let plist = try? PropertyListSerialization.propertyList(from: data[start.lowerBound..<end.upperBound], format: nil),
          let entitlements = (plist as? [String: Any])?["Entitlements"] as? [String: Any],
          let groups = entitlements["com.apple.security.application-groups"] as? [String] else { return [] }
    return groups.filter { !$0.contains("*") }
}
```

Por que funciona:

- O `embedded.mobileprovision` é um blob CMS assinado com uma property list XML simples dentro, então cortar de `<?xml` até `</plist>` basta para lê-lo sem um parser de CMS.
- Toda cópia reassinada carrega o perfil que a ferramenta de sideload criou, com o grupo que ela registrou. Cada target (app e extensões) lê o próprio perfil e chega ao mesmo grupo.
- `containerURL(forSecurityApplicationGroupIdentifier:)` devolve nil para um grupo ao qual o app não tem direito, então um valor desatualizado no Info.plist é pulado com segurança.
- Builds da App Store e do TestFlight não têm `embedded.mobileprovision`, então usam o Info.plist como antes.

O README diz que foi "tested with a re-signed copy using a different App Group" (testado com uma cópia reassinada usando outro App Group). As Darwin notifications entre o app e a extensão usam o mesmo grupo como prefixo, então também acompanham.

Para o IPA de release, o script de build assina o app e as extensões ad hoc **com** o entitlement de App Group, para que as ferramentas de sideload saibam que os targets compartilham um grupo (veja [Como publicar um DMG notarizado, um IPA para sideload e um APK num único release do GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release)):

```bash
codesign -d --entitlements - --xml Payload/MirrorHowl.app | plutil -p -
```

```text
{
  "com.apple.security.application-groups" => [
    0 => "group.com.prosamik.mirrorhowl"
  ]
}
```

## Android: o applicationId mudou, o namespace não

![Diagrama: o applicationId do Android mudou e o namespace não. O build.gradle.kts tem namespace io.github.prosamik.mirrorhowl e applicationId com.prosamik.mirrorhowl. O applicationId vira o pacote no celular, usado para instalar, atualizar e desinstalar; o namespace é onde ficam o código e a classe R, então a activity é io.github.prosamik.mirrorhowl.ui.MainActivity. O am start com $PACKAGE/.ui.MainActivity resolve para com.prosamik.mirrorhowl.ui.MainActivity, uma classe que não existe; o am start com o nome completo da classe, io.github.prosamik.mirrorhowl.ui.MainActivity, funciona, a correção do commit 77001f5.](https://cdn.prosamik.com/blogs/change-bundle-id-without-losing-settings-ios-macos-android/android-applicationid-namespace-20261212.webp)

O Android tem dois nomes parecidos. A página [Configure the app module](https://developer.android.com/build/configure-app-module) do Google explica assim: o application ID "uniquely identifies your app on the device and in the Google Play Store" (identifica o seu app de forma única no dispositivo e na Google Play Store), enquanto o namespace "is used as the Kotlin or Java package name for its generated R and BuildConfig classes" (é usado como nome do pacote Kotlin ou Java das classes R e BuildConfig geradas). Ela também avisa: "Once you publish your app, you should never change the application ID" (depois de publicar o app, você nunca deve mudar o application ID), porque a loja o trata como outro app.

O app do Mirror Howl para Android não está no Google Play (ele sai como APK no GitHub), então mudar o ID era aceitável, ao custo de os usuários instalarem o app novo e desinstalarem o antigo. O commit `6d6975b` mudou só o ID e a versão:

```diff
 android {
     namespace = "io.github.prosamik.mirrorhowl"
     defaultConfig {
-        applicationId = "io.github.prosamik.mirrorhowl"
+        applicationId = "com.prosamik.mirrorhowl"
-        versionCode = 3
-        versionName = "0.3.2"
+        versionCode = 4
+        versionName = "0.4.0"
```

Manter o `namespace` significa nenhum arquivo Kotlin movido e nenhum import alterado. O APK gerado confirma a separação: o pacote é o ID novo, a activity mantém o nome de pacote antigo:

```bash
aapt2 dump badging Mirror-Howl-0.4.0.apk | grep -E "^package|launchable-activity"
```

```text
package: name='com.prosamik.mirrorhowl' versionCode='4' versionName='0.4.0' platformBuildVersionName='17' platformBuildVersionCode='37' compileSdkVersion='37' compileSdkVersionCodename='17'
launchable-activity: name='io.github.prosamik.mirrorhowl.ui.MainActivity'  label='' icon=''
```

### O bug: um nome de activity relativo

O `scripts/install-android.sh` faz o build, instala e abre o app. O commit `4a712b8` atualizou o nome do pacote, mas a linha de launch ainda usava um nome de classe relativo:

```bash
PACKAGE="com.prosamik.mirrorhowl"
"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
```

No `am start -n`, uma classe que começa com `.` é resolvida a partir do pacote, que agora é o application ID, então o Android procura `com.prosamik.mirrorhowl.ui.MainActivity`. Essa classe não existe. No celular:

```bash
adb shell am start -n com.prosamik.mirrorhowl/.ui.MainActivity
```

```text
Starting: Intent { cmp=com.prosamik.mirrorhowl/.ui.MainActivity }
Error type 3
Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.
```

O script mandava a saída para `/dev/null`, então a instalação parecia correta e o app simplesmente não abria. O commit `77001f5` usa o nome completo da classe:

```diff
-"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/.ui.MainActivity" >/dev/null
+"$ADB" -s "$DEVICE" shell am start -n "$PACKAGE/io.github.prosamik.mirrorhowl.ui.MainActivity" >/dev/null
```

Um jeito ainda mais robusto é pedir ao Android a activity de launcher em vez de deixá-la fixa no código:

```bash
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER com.prosamik.mirrorhowl
```

```text
priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

Dentro do `AndroidManifest.xml`, nomes relativos como `.ui.MainActivity` são resolvidos a partir do **namespace**, então o manifest estava certo. Só as ferramentas de fora que usam o pacote (adb, deep links com componentes explícitos, intents de outros apps) precisam do nome completo.

**Por que os usuários do Android precisam desinstalar o app antigo:** um application ID diferente é um app diferente, então o APK novo é instalado ao lado do antigo; ele não consegue atualizá-lo nem ler os dados dele.

## Panda Stream: quando não dá para migrar, diga isso

O Panda Stream 1.2.0 mudou os IDs dos dois apps e não migrou nada, de propósito:

- **iPad:** as stream keys, a chave de identidade do dispositivo e os dispositivos confiáveis ficam no Keychain (`KeychainStore` em `StudioSecurity/SecureStore.swift`). Os itens do Keychain pertencem ao access group do app, que vem do time e do bundle ID, então o app novo não consegue vê-los.
- **Mac:** o Panda Stream Sender precisa da permissão de gravação de tela, que o macOS concede por app. Um ID novo pede de novo.
- **Login no YouTube:** os clientes OAuth do Google para iOS ficam presos a um bundle ID, então a 1.2.0 passou o login para um cliente que o próprio usuário cria para o bundle ID que ele roda.

Por isso a seção [Download](https://github.com/proSamik/panda-stream#download) do README diz sem rodeios: "from 1.2.0 the apps have new bundle IDs (`com.prosamik.pandastream` on the iPad, `com.prosamik.pandastream.sender` on the Mac), so they install as new apps. Allow Screen Recording again, pair the iPad with the Mac again once, enter your stream key again, and then delete the old copies." (a partir da 1.2.0 os apps têm bundle IDs novos e são instalados como apps novos: permita a gravação de tela de novo, pareie o iPad com o Mac mais uma vez, digite a stream key de novo e depois apague as cópias antigas). Passos de atualização claros são melhores que uma migração que funciona pela metade. A página do projeto está em [/projects/panda-stream](/projects/panda-stream).

## Um checklist para a sua própria mudança de bundle ID

1. **Faça um inventário do que depende do ID:** preferências, contêineres, App Groups, access groups do Keychain, contêineres do iCloud, tópicos de push, URL schemes e universal links, system extensions, permissões de privacidade, clientes OAuth, registros nas lojas, projetos de crash e de analytics.
2. **Coloque o prefixo numa variável só** e derive dela todos os targets e grupos.
3. **Mac, sem sandbox:** copie o domínio de preferências antigo uma vez, logo de cara, sem sobrescrever. Registre no log quantas chaves você copiou.
4. **System extensions do Mac:** peça para desativar as antigas e diga aos usuários para desinstalá-las primeiro pelo app antigo.
5. **iOS:** resolva os App Groups em runtime; planeje um novo pareamento ou um novo login; considere uma última atualização do app antigo que avise os usuários para migrar.
6. **Android:** mude o `applicationId`, mantenha o `namespace`, faça um grep nos seus scripts atrás de nomes de activity com `/.` e aumente o `versionCode`.
7. **Suba a versão** (o Mirror Howl foi de 0.3.3 para 0.4.0, o Panda Stream de 1.1.1 para 1.2.0) e escreva os passos de atualização nas notas da versão e no README.

## Solução de problemas

| Erro ou sintoma | Causa | Correção |
|---|---|---|
| `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | Nome de classe relativo resolvido a partir do novo application ID | Use o nome completo da classe, ou `cmd package resolve-activity` |
| O script de instalação do Android dá certo, mas o app não abre | O erro do `am start` foi para `/dev/null` | Não silencie; confira a saída |
| Dois dispositivos "Mirror Howl Camera" depois de atualizar | A system extension do app antigo ainda está instalada | Desinstale pelo app antigo e depois instale pelo novo |
| `[terminated waiting to uninstall on reboot]` no `systemextensionsctl list` | Versões antigas da extensão já desativadas | Reinicie o Mac |
| O compartilhamento de tela num IPA instalado por sideload não consegue ler o pareamento | ID de App Group fixo no código, que a ferramenta de reassinatura mudou | Resolva o grupo a partir do `embedded.mobileprovision` em runtime |

## Se você usa um agente de IA para isso

Agentes são ótimos para renomear identificadores em todo o projeto e péssimos para perceber o que a renomeação quebrou fora dele. Faça ele conferir:

- Peça uma lista de todos os lugares onde um ID aparece (`grep -rn "old.prefix"` em código, scripts, docs, CI), não só o projeto do Xcode.
- Faça ele rodar os scripts de instalação num dispositivo real e ler a saída; não deixe ele silenciar erros.
- Nunca deixe ele commitar arquivos de assinatura, perfis ou valores do `Signing.local.xcconfig`. Mantenha team IDs e chaves fora do chat.

```text
We are changing the bundle ID prefix from <old-prefix> to <new-prefix>.
1. List every file and line that contains <old-prefix> (code, project files, scripts, docs, CI), grouped by platform.
2. For Android, show applicationId and namespace and every `am start` or component name in scripts.
3. Propose the changes, but do not edit signing files, profiles or local xcconfig files.
4. Write the user-facing upgrade steps: what carries over and what users must redo.
```

## Perguntas frequentes

### Posso mudar o bundle ID de um app que já está na App Store?

Não no mesmo registro de app. Um bundle ID diferente é um app diferente no App Store Connect, então os usuários teriam que instalá-lo separado. Mudar faz sentido antes do primeiro lançamento na loja, ou para apps distribuídos fora dela.

### Os usuários perdem as configurações se eu mudar o bundle ID?

Sim, a não ser que você as migre. Um app de Mac sem sandbox pode copiar o domínio de preferências antigo no primeiro launch. Apps de iOS não conseguem ler os dados do app antigo, então planeje que os usuários façam login ou pareiem de novo.

### Qual é a diferença entre applicationId e namespace no Android?

O application ID identifica o app no dispositivo e no Google Play. O namespace é o pacote do seu código e das classes R e BuildConfig geradas. Você pode mudar o ID e manter o namespace, como o Mirror Howl fez.

### Por que o am start diz "Activity class does not exist" depois que mudei o applicationId?

Um nome de classe que começa com ponto é resolvido a partir do application ID. Se o seu código ainda está no pacote antigo, passe o nome completo da classe ou peça ao Android a activity de launcher com `cmd package resolve-activity`.

### Como apps de iOS instalados por sideload continuam funcionando quando o App Group muda?

Leia o App Group do `embedded.mobileprovision` do app em runtime e use o primeiro grupo que tiver contêiner, em vez de um ID fixo do Info.plist.

### Preciso subir a versão quando mudo o bundle ID?

O sistema não exige, mas os usuários e as suas notas da versão sim. Trate como uma breaking change e use uma nova versão minor ou major.

## Próximos passos

Leia as notas de atualização completas na seção [Install](https://github.com/proSamik/mirror-howl#install) do Mirror Howl e na seção [Download](https://github.com/proSamik/panda-stream#download) do Panda Stream, e o código no [repositório do Mirror Howl](https://github.com/proSamik/mirror-howl). O lado do release (assinatura, notarização, o IPA para sideload e o APK) está em [Como publicar um DMG notarizado, um IPA para sideload e um APK num único release do GitHub](/blogs/notarized-dmg-sideload-ipa-apk-github-release). Se você vai publicar na App Store, veja [Como publicar um app de iOS na App Store](/blogs/publish-ios-app-app-store-step-by-step).

Se você grava um passo a passo de atualização para os seus usuários, o [Subclip](subclip:inline-update-walkthrough) é um editor de vídeo com IA com um app para macOS que transforma a gravação num clipe curto. E se você escreve guias para desenvolvedores como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se eles rankeiam para "change bundle id ios" e são citados por buscas com IA.

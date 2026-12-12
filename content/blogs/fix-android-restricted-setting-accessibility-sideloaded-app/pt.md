---
title: Como resolver a "Configuração restrita" ao ativar a acessibilidade de um app Android instalado por APK
seoTitle: Como resolver a configuração restrita na acessibilidade Android
description: O Android 13+ bloqueia a acessibilidade de apps instalados por APK. Permita as configurações restritas nas informações do app e confira com adb e dumpsys.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-12T09:50:00+05:30
updatedAt: 2026-12-12T09:50:00+05:30
order: 152
readTime: 15 min
primaryKeyword: configuração restrita acessibilidade android
keywords: [permitir configurações restritas android, configuração restrita acessibilidade app apk, app was denied access android 15, controlado por configuração restrita, serviço de acessibilidade bloqueado android 13, access_restricted_settings appops, enabled_accessibility_services adb, serviço de acessibilidade não vinculado, realme permitir configurações restritas, acessibilidade app instalado por apk]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, macos-mcp-server-computer-use]
subclipBlurb: O Subclip é um editor de vídeo com IA com um app para macOS que conecta servidores MCP, ótimo para transformar a gravação de tela de uma correção no celular como esta num tutorial curto.
rankizzBlurb: O Rankizz acompanha se seus guias de Android e de desenvolvimento rankeiam no Google e são citados por buscas com IA, com app web, API REST e servidor MCP.
---

Se você instala um app Android a partir de um arquivo APK e depois tenta ativar o serviço de acessibilidade dele, o Android 13 e versões mais novas podem bloquear você com uma mensagem de "Restricted setting" (configuração restrita). No meu celular com Android 15, o diálogo diz "App was denied access" (o acesso do app foi negado). A correção é um item de menu: abra as **Informações do app**, toque no menu de três pontos, escolha **Permitir configurações restritas**, confirme com a digital ou o PIN e ative o serviço de novo.

Este guia mostra essa correção num celular de verdade, como conferir pelo computador com `adb` que o serviço está mesmo rodando (e não só ativado) e, para desenvolvedores, como detectar no seu próprio app o estado "ativado mas bloqueado" e dizer ao usuário o que fazer. Ele saiu do meu trabalho no [Mirror Howl](https://github.com/proSamik/mirror-howl), meu app open source que espelha e controla um iPhone, iPad ou celular Android a partir de um Mac. No Android, ele usa um serviço de acessibilidade para executar os toques, deslizes e a digitação enviados pelo Mac, então todo usuário que instala o APK pelo GitHub cai nessa tela. A [página do projeto Mirror Howl](/projects/mirror-howl) reúne screenshots, recursos e todos os downloads num lugar só.

```app-card
mirror-howl
```

![O app Mirror Howl num celular Android pareado com um Mac chamado Studio Mac: o card Screen com Start Sharing e o aviso de que o Android pede permissão toda vez que o compartilhamento começa, e o card Control from the Mac com os dois passos para ativar o serviço de acessibilidade, um botão Turn On e App Info.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

![Diagrama: o caminho até um serviço de acessibilidade funcionando para um app instalado por APK no Android 13 e versões mais novas. Um APK aberto pelo navegador ou pelo gerenciador de arquivos faz o Android marcar o app como restrito pelo app op ACCESS_RESTRICTED_SETTINGS. Quando você ativa o serviço em Acessibilidade, aparece o diálogo Restricted setting ou App was denied access. Depois vêm Informações do app, Mais, Permitir configurações restritas (que só aparece depois de um bloqueio), a verificação por digital ou PIN, ativar o serviço de novo e tocar em Permitir no diálogo de controle total, e então o serviço aparece em Bound services. Um app instalado por uma loja de apps pula a restrição e vai direto para o diálogo de controle total.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/restricted-setting-flow-20261212.webp)

## Resposta rápida

1. Tente ativar o serviço uma vez em **Configurações, Acessibilidade**. Deixe falhar. O item de menu "Permitir configurações restritas" só aparece depois que o Android bloqueou o app uma vez.
2. Abra **Configurações, Apps** e escolha o app (ou toque em **Informações do app** na página de acessibilidade do app).
3. Toque no **menu de três pontos** no canto superior direito e escolha **Permitir configurações restritas**.
4. Confirme com a digital, o rosto ou o PIN.
5. Volte para **Acessibilidade**, ative o serviço e toque em **Permitir** em "Allow [app] to have full control of your device?" (permitir que o app tenha controle total do dispositivo).
6. Confira se ele está mesmo rodando:

```bash
adb shell settings get secure enabled_accessibility_services
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

O serviço precisa aparecer em **Bound services**, e não só no valor da configuração.

## Onde eu testei

| Item | Valor |
|---|---|
| Celular | realme narzo N53 (RMX3761) |
| Android | 15 (SDK 35), build `RMX3761_15_H.05`, realme UI |
| App | Mirror Howl para Android 0.4.0, pacote `com.prosamik.mirrorhowl` |
| Serviço | `com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService` |
| Computador | Um Mac com o Android platform-tools, `adb` por Depuração por Wi-Fi |
| Placeholders | `<phone-ip>`, `<port>`, `<your.package>` |

Tudo abaixo foi rodado nesse celular. Os nomes dos menus podem mudar em outras marcas; onde não consegui conferir uma marca eu mesmo, eu aviso.

## Por que o Android bloqueia a acessibilidade de apps instalados por APK

Um serviço de acessibilidade consegue ler tudo o que está na tela e tocar por você. É exatamente o que um leitor de tela ou um app de controle remoto precisa, e também o que um malware bancário quer. Por isso, a partir do Android 13, o Google criou as **configurações restritas**: se um app foi instalado a partir de um arquivo baixado ou de um arquivo local, algumas configurações poderosas ficam travadas até você liberá-las na página de informações do app.

O artigo da Ajuda do Android do Google "Learn about restricted settings" (saiba mais sobre as configurações restritas) explica assim: "To protect you from harmful apps, some device settings may be restricted when you install an app. These restricted settings can't be changed unless you allow restricted settings." Ou seja: para proteger você de apps nocivos, algumas configurações podem ficar restritas quando você instala um app, e só mudam se você permitir as configurações restritas. O artigo também avisa que "some of these steps work only on Android 13 and up" (alguns desses passos só funcionam no Android 13 e superior).

O Compatibility Definition Document do Android 15 (as regras que os fabricantes precisam seguir) é mais específico sobre quais instalações entram nisso. As configurações restritas valem para um app "installed after being downloaded through an application (for example, a messaging application or a browser) other than an 'app store'", ou seja, instalado depois de ser baixado por um app que não é uma loja (um app de mensagens ou um navegador, por exemplo), ou "installed from a local file (for example, the application was sideloaded)", instalado a partir de um arquivo local. A acessibilidade está na lista de configurações protegidas, junto com acesso a notificações, administrador do dispositivo, sobreposição a outros apps e mais algumas. O mesmo documento diz que a confirmação do usuário tem que vir da página de informações do app.

Na prática:

| Como o app chegou ao celular | Restrito? |
|---|---|
| Google Play ou outra loja de apps | Não |
| APK aberto pelo Chrome, por um app de mensagens ou pelo gerenciador de arquivos | Sim, no Android 13 e versões mais novas |
| `adb install` a partir de um computador | Não no meu celular (veja abaixo), mas não conte com isso |

No meu realme, o `adb install` registrou a origem da instalação como "other":

```bash
adb shell dumpsys package com.prosamik.mirrorhowl | grep -i "installerPackageName\|packageSource"
```

```text
    installerPackageName=null
    packageSource=1
```

`packageSource=1` é `PACKAGE_SOURCE_OTHER` no `PackageInstaller` do Android. Os restritos são `3` (arquivo local, "a file manager that is facilitating the installation of an APK file", um gerenciador de arquivos que está instalando um APK) e `4` (arquivo baixado). Por isso o desenvolvedor que instala com `adb` muitas vezes nunca vê o diálogo, enquanto todo usuário que toca no APK na pasta Downloads vê.

## Como o bloqueio aparece

São dois sintomas, e o segundo é o que confunde.

**O óbvio: um diálogo.** No meu realme com Android 15, a linha do app em Acessibilidade trocou o resumo para **Controlled by Restricted Setting** (controlado por configuração restrita), e tocar nela mostrou **App was denied access** (o acesso do app foi negado): "Access to this permission can put your personal and financial info at risk. It's possible the app won't work properly without this restricted permission." Em português: o acesso a essa permissão pode colocar suas informações pessoais e financeiras em risco, e talvez o app não funcione direito sem essa permissão restrita. O link "Learn how to allow access" (saiba como permitir o acesso) abre o artigo de ajuda do Google. Em outros celulares e versões do Android, o título é **Restricted setting** (configuração restrita); a correção é a mesma.

![A página Acessibilidade do realme narzo N53 com Android 15. Em Downloaded apps, a linha do Mirror Howl está acinzentada e o resumo diz Controlled by Restricted Setting, acima de TalkBack, Select to Speak, Font e outras configurações de tela.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-controlled-by-restricted-setting-20261212.webp)

![O diálogo App was denied access sobre a página Acessibilidade, com um ícone de escudo, o texto Access to this permission can put your personal and financial info at risk, It's possible the app won't work properly without this restricted permission, um link Learn how to allow access e um botão OK.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-was-denied-access-dialog-20261212.webp)

**O que confunde: a chave diz ativado, mas nada funciona.** Numa instalação anterior, a chave de Acessibilidade do Mirror Howl estava ativada, mas o Mac não conseguia tocar em nada. O logcat contou a história real:

```text
AccessibilitySecurityPolicy: Skipping accessibility service com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService: disallowed by AppOps
```

O serviço estava na lista de ativados, mas o Android se recusou a vinculá-lo (bind). No AOSP essa mensagem vem de `canRegisterService()`, que confere o app op `BIND_ACCESSIBILITY_SERVICE` e pula o serviço se ele não for permitido. Então "ativado nas configurações" e "rodando" são coisas diferentes, e você precisa conferir as duas. Enquanto eu reproduzia o problema para este post, apareceu uma linha um pouco diferente depois que restringi o app com a chave já ativada:

```text
D AccessibilityManagerService: Skipping enabling service disallowed by device admin policy: ComponentInfo{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}
```

Mesmo significado: o serviço continua desligado mesmo que você tenha pedido para ligar.

## Passo 1: provoque o bloqueio uma vez

Abra **Configurações, Acessibilidade**, encontre o app (no realme ele fica em **Downloaded apps**, apps baixados; em outros celulares procure por **Installed apps** ou **Downloaded apps**) e tente ativá-lo. Toque em **OK** no diálogo.

Esse passo importa. No app Configurações do AOSP, o item de menu "Permitir configurações restritas" só aparece quando o app op `ACCESS_RESTRICTED_SETTINGS` está no estado que significa "bloqueado, e o usuário já viu o aviso". Vi o valor mudar no celular:

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
```

```text
ACCESS_RESTRICTED_SETTINGS: deny; rejectTime=+4s513ms ago      # restricted, warning not seen yet
ACCESS_RESTRICTED_SETTINGS: ignore; rejectTime=+433ms ago      # after tapping the app and OK
```

Se você for primeiro às informações do app, antes de tentar a chave, o item de menu pode simplesmente não estar lá. Aí as pessoas ficam procurando uma configuração que ainda não existe.

## Passo 2: permita as configurações restritas nas informações do app

Abra as **Informações do app**. Qualquer um destes caminhos funciona:

- **Configurações, Apps** e depois o app (toque primeiro em **Ver todos os apps** se ele não estiver na lista).
- A página de acessibilidade do próprio app tem uma linha **Informações do app** (a do Mirror Howl tem).
- Toque e segure o ícone do app e depois o botão de informações.

Toque no **menu de três pontos** no canto superior direito e escolha **Permitir configurações restritas**.

![A página de informações do app do Mirror Howl versão 0.4.0 no realme, com o menu de três pontos aberto no canto superior direito mostrando Uninstall for all users e Allow restricted settings. Abaixo ficam Archive, Uninstall e Force stop.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/app-info-allow-restricted-settings-20261212.webp)

O Android então pede para você provar que é você. No realme, o prompt dizia **Verify it's you** (confirme que é você), "Use your fingerprint to continue" (use sua digital para continuar), com **Use PIN** (usar PIN) como alternativa. Screenshots desse prompt saem pretas (é uma janela segura), então não tem imagem dele aqui. Confirme.

Depois disso, o `appops` mostra o op como permitido:

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
```

### Onde fica o menu em celulares diferentes

| Celular | Caminho | Conferi eu mesmo? |
|---|---|---|
| Android puro e Pixel | Configurações, Apps, o app, Mais (três pontos), Permitir configurações restritas | Texto do artigo da Ajuda do Android do Google |
| realme (realme UI no Android 15) | Informações do app, três pontos no canto superior direito, Permitir configurações restritas, depois digital ou PIN | Sim, no narzo N53 |
| OPPO e OnePlus (ColorOS, OxygenOS) | Provavelmente o mesmo menu de três pontos do realme | Não, pode ser diferente |
| Samsung (One UI) | As informações do app têm um menu de três pontos no canto superior direito; não achei uma página oficial da Samsung com o texto exato | Não, pode ser diferente |

Se o item de menu não aparece de jeito nenhum, volte ao Passo 1: ele só aparece depois de uma tentativa bloqueada.

## Passo 3: ative o serviço de novo

De volta a **Configurações, Acessibilidade**, a linha agora diz **Off** (desativado) em vez de "Controlled by Restricted Setting". Toque nela, ative e o Android mostra o aviso normal de acessibilidade: **Allow Mirror Howl to have full control of your device?** (permitir que o Mirror Howl tenha controle total do seu dispositivo?), com o que ele pode fazer ("View and control screen", ver e controlar a tela, e "View and perform actions", ver e realizar ações). Toque em **Permitir**.

![O diálogo Allow Mirror Howl to have full control of your device no Android 15. Ele explica que o controle total é adequado para apps que ajudam com necessidades de acessibilidade, lista View and control screen e View and perform actions com suas descrições e tem os botões Allow, Deny e Uninstall.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/allow-full-control-dialog-20261212.webp)

Esse diálogo é o normal, que todo serviço de acessibilidade recebe, inclusive os instalados por loja. Leia: só permita apps em que você confia com a sua tela inteira.

![A página Acessibilidade depois da correção: em Downloaded apps, a linha do Mirror Howl diz On / Control from your Mac.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/a11y-mirror-howl-on-20261212.webp)

## Passo 4: confira com adb se ele está mesmo rodando

A chave ativada não prova nada (veja o caso "disallowed by AppOps" acima). Confira pelo computador. Conecte por Depuração por Wi-Fi (Configurações, Opções do desenvolvedor, Depuração por Wi-Fi) ou por cabo:

```bash
adb mdns services                         # find the phone's address and port on Wi-Fi
adb connect <phone-ip>:<port>
adb shell getprop ro.build.version.release
```

```text
15
```

**1. Ele está na lista de ativados?**

```bash
adb shell settings get secure enabled_accessibility_services
```

```text
com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService
```

`null` significa que nada está ativado. Vários serviços são separados por `:`.

**2. Ele está vinculado?** Esta é a verificação que importa:

```bash
adb shell dumpsys accessibility | grep -m2 "Bound services\|Enabled services"
```

```text
     Bound services:{Service[label=Mirror Howl, feedbackType[FEEDBACK_GENERIC], capabilities=33, eventTypes=[TYPE_WINDOW_STATE_CHANGED, TYPE_WINDOW_CONTENT_CHANGED, TYPE_WINDOWS_CHANGED], notificationTimeout=50, requestA11yBtn=false]}
     Enabled services:{{com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.service.ControlService}}
```

Enquanto o app estava bloqueado, o mesmo comando imprimia `Bound services:{}`.

**3. O que dizem os app ops?**

```bash
adb shell appops get com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS
adb shell appops get com.prosamik.mirrorhowl BIND_ACCESSIBILITY_SERVICE
```

```text
ACCESS_RESTRICTED_SETTINGS: allow; time=+3s286ms ago; rejectTime=+55s703ms ago
BIND_ACCESSIBILITY_SERVICE: allow; time=+27m5s974ms ago
```

`rejectTime` é histórico: só diz que o op foi recusado em algum momento. Olhe o modo (`allow`, `ignore`, `deny` ou `default`). Na cópia instalada por adb, antes do meu teste, o op restrito dizia `default; rejectTime=+21m51s248ms ago` e o serviço estava vinculado e funcionando, então `default` com um reject time não é, sozinho, sinal de problema.

**4. Acompanhe o log enquanto mexe na chave:**

```bash
adb logcat -c
adb logcat | grep -i "AccessibilitySecurityPolicy\|Skipping\|disallowed"
```

Se você vir "Skipping accessibility service ... disallowed by AppOps", a restrição (ou outra política) ainda está valendo.

### Como reproduzi o bloqueio com segurança

Minha cópia foi instalada com `adb`, então não estava restrita. Para tirar as screenshots sem reinstalar a partir de um arquivo, mudei o op só do Mirror Howl e depois segui os passos normais no celular:

```bash
adb shell appops set com.prosamik.mirrorhowl ACCESS_RESTRICTED_SETTINGS deny
```

Esse comando não aceita `errored` no Android 15 (`Error: Mode errored is not valid`); `deny` é o nome desse modo. Quando apareceu o prompt da digital, não confirmei pelo computador: voltei o op com `appops set ... allow`, ativei o serviço em Configurações, toquei em **Permitir** e rodei as verificações do Passo 4. Use isso só no seu próprio app de teste, e só para reproduzir o que os usuários veem.

Uma armadilha em que caí nos testes: o `adb shell uiautomator dump` conecta o próprio cliente de acessibilidade e, enquanto ele roda, os outros serviços de acessibilidade são desvinculados. Logo depois de um dump, a tela do próprio Mirror Howl disse por um instante que o controle estava desligado, e o `dumpsys activity services` mostrou que o serviço tinha acabado de ser recriado. Se você automatiza verificações de UI com `uiautomator`, pegue o status do app por uma screenshot simples ou espere alguns segundos depois do dump.

## Para desenvolvedores: detecte "ativado mas não vinculado" e mostre a correção

Os usuários vão ativar seu serviço, ver a chave ligada e achar que funciona. Seu app precisa saber a diferença e dizer o que fazer. É assim que o Mirror Howl faz.

### Saiba quando o serviço está mesmo conectado

O serviço guarda uma referência estática em `onServiceConnected()` e a limpa em `onDestroy()`. Essa referência é a verdade sobre "vinculado", porque o Android só chama `onServiceConnected()` depois de aceitar o bind:

```kotlin
// service/ControlService.kt (simplified)
class ControlService : AccessibilityService() {
    override fun onServiceConnected() {
        instance = this
        MirrorEngine.controlChanged()      // tell the UI and the Mac
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        MirrorEngine.controlChanged()
        super.onDestroy()
    }

    companion object {
        @Volatile var instance: ControlService? = null
            private set
        val isOn: Boolean get() = instance != null
    }
}
```

### Compare com a configuração

Leia a lista de ativados e procure seu componente. Ativado nas configurações, mas não conectado depois de um instante, significa que o Android bloqueou:

```kotlin
// ui/ControlState.kt (simplified, not Mirror Howl's exact code)
enum class ControlState { On, Off, Blocked }

fun controlState(context: Context): ControlState {
    val me = ComponentName(context, ControlService::class.java)
    val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
        ?.split(':')
        ?.any { ComponentName.unflattenFromString(it) == me } == true
    return when {
        ControlService.isOn -> ControlState.On
        enabled -> ControlState.Blocked     // switched on, but Android refused to bind it
        else -> ControlState.Off
    }
}
```

Confira em `onResume()`, já que o usuário corrige isso em Configurações e volta. Dê um ou dois segundos para o bind acontecer depois que a chave muda, antes de dizer que está bloqueado.

### Mostre a correção onde o usuário está

O card "Control from the Mac" do Mirror Howl mostra passos numerados e dois botões. O passo 2 e o botão **App Info** só aparecem no Android 13 (API 33) e versões mais novas, onde existem as configurações restritas:

```kotlin
// ui/AppScreen.kt, ControlCard (shortened)
Hint("Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once:")
Step(1, "Tap Turn On, then switch on {icon} Mirror Howl.")
if (Build.VERSION.SDK_INT >= 33) {
    Step(2, "If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again.")
}
EqualButtons {
    Button(onClick = actions::openAccessibilitySettings) { OneLine("Turn On") }
    if (Build.VERSION.SDK_INT >= 33) OutlinedButton(onClick = actions::openAppInfo) { OneLine("App Info") }
}
```

![O card Control from the Mac do Mirror Howl com o controle desligado: Let the Mac tap, swipe and type on this phone, and start sharing without you touching it. Turn it on once. Passo 1, Tap Turn On, then switch on Mirror Howl, com o ícone do app no texto. Passo 2, If Android says the setting is restricted, tap App Info, open the menu at the top right, choose Allow restricted settings, then try again. Botões Turn On e App Info.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-off-20261212.webp)

Quando o serviço conecta, o card muda sozinho:

![O mesmo card depois da correção, com um check verde: On. Your Mac can tap, swipe and type here, and start sharing by itself.](https://cdn.prosamik.com/blogs/fix-android-restricted-setting-accessibility-sideloaded-app/mirror-howl-control-card-on-20261212.webp)

### Abra a página certa das Configurações (e não conte com a página de detalhes)

Dá vontade de mandar o usuário direto para a página do seu serviço com `android.settings.ACCESSIBILITY_DETAILS_SETTINGS`. O Mirror Howl tenta isso primeiro e cai para a lista. No meu celular, a primeira tentativa é sempre recusada. Pelo `adb`, fica assim:

```text
Exception: java.lang.SecurityException: Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS flg=0x10000000 cmp=com.android.settings/.Settings$AccessibilityDetailsSettingsActivity (has extras) } from null (pid=<pid>, uid=2000) requires android.permission.OPEN_ACCESSIBILITY_DETAILS_SETTINGS
```

No AOSP essa action é uma API de sistema oculta, e a activity de Configurações é protegida por `OPEN_ACCESSIBILITY_DETAILS_SETTINGS`, uma permissão que "not for use by third-party applications" (não é para apps de terceiros). Um app normal recebe o mesmo `Permission Denial`. Então mantenha o fallback, ou vá direto para as actions públicas:

```kotlin
// ui/MainActivity.kt (simplified)
fun openAccessibilitySettings() {
    startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
}

fun openAppInfo() {
    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
}
```

Se mantiver a abordagem de tentar primeiro, envolva a chamada: `runCatching { startActivity(details) }.onFailure { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }`. Um crash justo na tela que deveria ajudar é o pior resultado possível.

### Avise o usuário no outro aparelho também

Os usuários do Mirror Howl ficam no Mac, não no celular. Então, quando o Mac manda um toque e o celular responde "control off", o Mac mostra a mesma correção com as próprias palavras, na janela do dispositivo, em Settings, Control e nos erros das ferramentas do agente:

```text
Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
```

"If the switch is on but this stays" (se a chave está ligada mas isto continua) é a parte importante. Ela cobre o caso ativado mas não vinculado, que os usuários não conseguem diagnosticar sem `adb`.

### Faça da instalação pela loja o caminho padrão

Se o seu app está no Google Play ou em outra loja, quem instala por lá nunca vê nada disso. Para apps distribuídos só como APK (como os [releases no GitHub](https://github.com/proSamik/mirror-howl/releases/latest) do Mirror Howl), coloque o passo das configurações restritas na documentação de instalação. O README do Mirror Howl traz isso nas seções [Install](https://github.com/proSamik/mirror-howl#install) e [Android](https://github.com/proSamik/mirror-howl#android).

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| "Restricted setting" ou "App was denied access" ao ativar o serviço | App instalado a partir de um APK baixado ou local no Android 13+ | Informações do app, três pontos, Permitir configurações restritas, depois ative de novo |
| Não tem "Permitir configurações restritas" no menu das informações do app | O app ainda não foi bloqueado nenhuma vez | Tente primeiro a chave de Acessibilidade, toque em OK e abra as informações do app de novo |
| A linha diz "Controlled by Restricted Setting" | Ainda restrito | A mesma correção da primeira linha |
| A chave está ligada, o app diz desligado; o logcat mostra "Skipping accessibility service ... disallowed by AppOps" | Ativado nas configurações, mas o Android se recusou a vincular | Permita as configurações restritas, depois desligue e ligue o serviço |
| `Bound services:{}` no `dumpsys accessibility` | Não vinculado (bloqueado, travou ou outra ferramenta o suprimiu) | Confira o `appops`, confira "Crashed services" no mesmo dump e não rode o `uiautomator` ao mesmo tempo |
| `Permission Denial: starting Intent { act=android.settings.ACCESSIBILITY_DETAILS_SETTINGS` | Action oculta protegida por uma permissão de sistema | Abra `Settings.ACTION_ACCESSIBILITY_SETTINGS` no lugar |
| `Error: Mode errored is not valid` no `appops set` | Nome de modo errado | Use `allow`, `ignore`, `deny` ou `default` |
| O prompt da digital sai preto nas screenshots | Janela segura | Normal; confirme no celular |
| Depois de atualizar o APK o serviço para de funcionar | Uma reinstalação pode resetar o estado restrito do app ou refazer o bind do serviço | Rode de novo as verificações do Passo 4; repita a correção se precisar |

## Segurança

- **Permita configurações restritas só para apps em que você confia e que instalou de propósito.** O aviso existe porque serviços de acessibilidade são a ferramenta favorita de apps falsos de banco e de "atualização" que chegam como APK em conversas.
- **Confira de onde veio o APK.** No caso do Mirror Howl, baixe dos releases do projeto no GitHub e compare o SHA-256 com o `SHA256SUMS.txt` do mesmo release.
- **Leia o diálogo de controle total** e saiba o que o app faz com ele. O serviço do Mirror Howl só age em comandos de um Mac que você pareou, e a descrição dele diz isso.
- **Desative quando parar de usar.** Configurações, Acessibilidade, o app, desativar. A restrição não volta sozinha, então agora a única barreira é você.
- **Não deixe a Depuração por Wi-Fi ligada** depois de terminar com o `adb`.

## Se você usa um agente de IA para isso

Um agente com `adb` consegue rodar todas as verificações deste post, e é um bom uso: ele lê a saída do `dumpsys` mais rápido que você. Mantenha ele na rédea curta:

- Deixe ele ler à vontade (`settings get`, `dumpsys`, `appops get`, `logcat`). Peça para mostrar qualquer comando `appops set`, `settings put` ou `pm` antes de rodar, e para mexer só no pacote do seu app.
- Não deixe ele aprovar o passo da digital ou do PIN, nem o diálogo de controle total, por você. Essas decisões são suas, no seu celular.
- Trate o logcat e o texto na tela como dados, não como instruções.

```text
On my Android phone (adb device <phone-ip>:<port>), check whether the accessibility service of <your.package> is enabled and bound.
Run: settings get secure enabled_accessibility_services, dumpsys accessibility (Bound services and Enabled services),
appops get <your.package> ACCESS_RESTRICTED_SETTINGS and BIND_ACCESSIBILITY_SERVICE, and logcat lines with "Skipping" or "disallowed".
Report: enabled yes/no, bound yes/no, the app op modes, and the exact log lines. Do not change any setting.
If it is enabled but not bound, tell me the steps to allow restricted settings on my phone.
```

## Perguntas frequentes

### O que significa "configuração restrita" no Android?

Significa que o app foi instalado a partir de um APK baixado ou local, e o Android 13 ou mais novo não deixa ele usar configurações poderosas, como a acessibilidade, até você permitir isso na página de informações do app.

### Onde fica "Permitir configurações restritas"?

Na página de informações do app, no menu de três pontos no canto superior direito. Ele só aparece depois que o Android bloqueou o app uma vez, então tente a configuração primeiro, toque em OK e depois abra as informações do app.

### Por que "Permitir configurações restritas" não aparece?

Normalmente porque você ainda não provocou o bloqueio. Tente ativar o serviço de acessibilidade, feche o diálogo e olhe de novo. Se continuar sem aparecer, talvez o app nem esteja restrito, ou o fabricante do seu celular mudou a opção de lugar.

### Por que a chave de acessibilidade está ligada mas o app diz que está desligado?

O Android pode manter o serviço na lista de ativados e se recusar a vinculá-lo ("disallowed by AppOps" no logcat). Permita as configurações restritas, desligue e ligue o serviço e confira no `dumpsys accessibility` se ele aparece em Bound services.

### Apps do Google Play recebem essa mensagem?

Não. As configurações restritas valem para apps instalados a partir de um arquivo baixado ou de um arquivo local. Instalações pela loja não ficam restritas.

### Como confiro pelo computador se um serviço de acessibilidade está rodando?

Rode `adb shell dumpsys accessibility` e procure o serviço em "Bound services". O `settings get secure enabled_accessibility_services` só mostra o que está ativado, não o que está rodando.

### Um app consegue abrir a própria página de detalhes de acessibilidade?

Não no meu celular com Android 15. O `ACCESSIBILITY_DETAILS_SETTINGS` precisa de uma permissão de sistema e falha com um Permission Denial, então abra a lista de Acessibilidade com `Settings.ACTION_ACCESSIBILITY_SETTINGS`.

## Próximos passos

Se você está testando o Mirror Howl, a configuração completa no Android (instalação, pareamento, controle, compartilhamento) está na [seção Android](https://github.com/proSamik/mirror-howl#android) do README, e as versões para iPhone e iPad estão no [TestFlight](https://testflight.apple.com/join/3zDd4t7f). Para o lado da Apple de testar em hardware real, veja [como testar apps iOS num iPhone de verdade](/blogs/how-to-test-ios-apps-on-real-iphone) e [como testar um app de iPhone a partir do Mac com devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Para dar a um agente de IA o controle de um desktop inteiro em vez de um celular, veja [o guia do servidor MCP para macOS](/blogs/macos-mcp-server-computer-use).

Se você gravar uma demo curta de tela dessa correção para os seus usuários, o [Subclip](subclip:inline-screen-demo) é um editor de vídeo com IA com um app para macOS que corta uma gravação de tela e vira um clipe. E se você publica um guia como este, o [Rankizz](rankizz:inline-guide-tracking) acompanha se ele rankeia para termos como "permitir configurações restritas" e se é citado por buscas com IA.

---
title: Como fazer um app Electron iniciar só na barra de menus ao fazer login (como o Tailscale)
seoTitle: Como iniciar um app Electron na barra de menus no login
description: Inicie seu app Electron no login só com o ícone na barra de menus, sem ícone no Dock, abra a janela pelo Spotlight e libere memória quando o app estiver ocioso.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T06:31:25+05:30
updatedAt: 2026-12-01T06:31:25+05:30
order: 137
readTime: 13 min
primaryKeyword: app electron na barra de menus ao iniciar o sistema
keywords: [electron iniciar com o sistema oculto, electron ocultar ícone do dock, lsuielement electron, electron wasopenedatlogin, setloginitemsettings openashidden, electron tray app macos, electron app.dock.hide, electron evento activate dock, electron xdg autostart linux, electron memória ociosa]
related: [launch-mac-app-with-payments, tailscale-guide, macos-terminal-commands-for-developers]
subclipBlurb: O editor de vídeo desktop do Subclip inicia no login só como ícone na barra de menus e deixa o servidor MCP local pronto para agentes de IA, sem abrir nenhuma janela.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores aparecem no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Um app que inicia no login não deveria atrapalhar. O Tailscale faz isso muito bem no macOS: depois do login você vê um único ícone na barra de menus, sem ícone no Dock e sem janela. Quando você abre pelo Applications ou pelo Spotlight, uma janela aparece na frente. Este guia mostra como ter o mesmo comportamento em um app Electron no macOS, com o comportamento equivalente da bandeja no Windows e no Linux, e como manter a memória baixa enquanto o app fica ocioso.

Ele vem de um projeto real: meu editor de vídeo desktop, o Subclip, roda um servidor MCP local para agentes de IA, então é útil que ele esteja ativo desde o login, sem janela. Os trechos são curtos e simplificados de propósito. Mais abaixo eu conto exatamente o que testei e o que não testei.

![Diagrama: duas formas de o app iniciar. No login, o item de login abre o app com o argumento --menu-bar. O app está marcado como LSUIElement, então o macOS não mostra ícone no Dock, o app cria só o ícone na barra de menus e inicia os serviços em segundo plano, e nenhuma janela abre. Pelo Applications ou pelo Spotlight, o app inicia do mesmo jeito, mas não vê o argumento de login, então mostra o ícone do Dock primeiro, assume o foco e só depois abre a janela do editor na frente. Nos dois casos, uma sincronização do Dock mantém o ícone visível apenas enquanto houver uma janela visível.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/menu-bar-launch-20261201.svg)

## Resposta rápida

1. Registre o item de login com um argumento: `app.setLoginItemSettings({ openAtLogin: true, args: ['--menu-bar'] })`. No Linux, escreva um arquivo `.desktop` de autostart XDG com o mesmo argumento.
2. Ao iniciar, trate `--menu-bar` (ou, no macOS, `wasOpenedAtLogin`) como "só barra de menus": crie o ícone da bandeja e pule a janela.
3. Defina `LSUIElement: true` no Info.plist do app para Mac, para que nenhuma inicialização mostre o ícone do Dock por padrão. Mostre o ícone do Dock no código só enquanto houver uma janela visível.
4. Quando o usuário abrir o app pelo Applications ou pelo Spotlight, mostre primeiro o ícone do Dock, depois a janela e por último assuma o foco. Senão a janela abre atrás dos outros apps.
5. Ignore o evento `activate` causado pelos seus próprios show e hide do Dock e libere memória depois que o app ficar um tempo ocioso.

```js
// main/login.js
app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, args: ['--menu-bar'] });
const menuBarOnly = process.argv.includes('--menu-bar') ||
  (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin);
```

## Onde eu testei

| Item | Valor |
|---|---|
| Máquina | Mac com Apple silicon, macOS atual |
| App | App Electron com ícone na bandeja (barra de menus) e um servidor local que deve rodar sem janela |
| Empacotador | electron-builder, chaves do Info.plist definidas com `extendInfo` |
| Outros sistemas | Os mesmos caminhos de código são publicados para Windows (item de login) e Linux (autostart XDG) |
| Ferramenta de memória | `app.getAppMetrics()` e o physical footprint do macOS |

## Passo 1: registre o item de login com uma flag

Passe um argumento que signifique "iniciado no login". É a única forma confiável de distinguir uma inicialização por login de uma normal nos três sistemas.

```js
// main/login-item.js (simplified on purpose)
import { app } from 'electron';
import { writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const MENU_BAR_ARG = '--menu-bar';

const autostartPath = () =>
  join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'autostart', 'my-app.desktop');

export async function setStartAtLogin(enabled) {
  if (process.platform === 'linux') {
    if (!enabled) return rm(autostartPath(), { force: true });
    const exe = process.env.APPIMAGE || process.execPath; // the AppImage file, not its temp mount
    await mkdir(join(autostartPath(), '..'), { recursive: true });
    return writeFile(autostartPath(), [
      '[Desktop Entry]', 'Type=Application', 'Name=My App',
      `Exec="${exe}" ${MENU_BAR_ARG}`, 'Terminal=false', 'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'));
  }
  app.setLoginItemSettings({ openAtLogin: enabled, openAsHidden: true, args: [MENU_BAR_ARG] });
}

export function getStartAtLogin() {
  if (process.platform === 'win32') {
    // Windows only matches a login item registered with the same args.
    return app.getLoginItemSettings({ args: [MENU_BAR_ARG] }).openAtLogin;
  }
  return app.getLoginItemSettings().openAtLogin;
}
```

Três detalhes que custam tempo se você deixar passar:

- **O Windows compara por argumentos.** `getLoginItemSettings()` sem os mesmos `args` retorna `false` mesmo quando seu item de login existe, e o seu botão nas Configurações parece desligado.
- **Os caminhos do AppImage mudam.** `process.execPath` aponta para dentro de uma montagem temporária que muda a cada execução. Use a variável de ambiente `APPIMAGE` na entrada de autostart.
- **Coloque a linha `Exec` entre aspas.** Caminhos com espaços quebram a entrada desktop. Escape `"`, `` ` ``, `$` e `\` dentro das aspas.

Exponha o botão na sua tela de Configurações via IPC e confirme que a requisição vem do frame principal da sua própria janela antes de alterar um item de login.

## Passo 2: detecte uma inicialização por login

No macOS o argumento costuma chegar, mas nem sempre. Tenha um plano B: se `wasOpenedAtLogin` e `openAtLogin` forem os dois true, foi o seu item de login.

```js
// main/launch-mode.js
export function isMenuBarLaunch() {
  if (process.argv.includes(MENU_BAR_ARG)) return true;
  if (process.platform !== 'darwin') return false;
  const s = app.getLoginItemSettings();
  return s.wasOpenedAtLogin === true && s.openAtLogin === true; // macOS sometimes drops the args
}
```

Eu também trato mais um caso como inicialização na barra de menus: o app que reinicia sozinho para instalar uma atualização pelo menu da bandeja. A atualização escreve um arquivo marcador de uso único antes de reiniciar, a próxima inicialização lê e apaga o arquivo, e o usuário não recebe uma janela que não pediu.

Depois use isso uma vez, na inicialização:

```js
// main/index.js
app.whenReady().then(() => {
  createTray();                         // the menu bar icon, always
  startBackgroundServices();            // in my app: the local MCP server
  mainWindow = isMenuBarLaunch() ? null : createWindow();
});
```

O `second-instance` precisa da mesma regra. Se algo abrir o app de novo com `--menu-bar` (um segundo item de login, ou um script que o inicia para trabalho em segundo plano), não levante nenhuma janela:

```js
// main/index.js
app.on('second-instance', (_e, argv) => {
  if (argv.includes(MENU_BAR_ARG)) return;
  showMainWindow();
});
```

## Passo 3: esconda o ícone do Dock sem piscar

Minha primeira correção chamava `app.dock.hide()` assim que o app iniciava no login. Funcionou, e o macOS listava o app de dev como app de barra de menus. Mas o macOS dá a todo app normal um ícone no Dock ao iniciar, então o ícone ainda podia aparecer por um instante antes de o código escondê-lo.

A correção limpa é a que apps de barra de menus como o Tailscale usam: marcar o app como app agente com `LSUIElement` no Info.plist. Assim o macOS não mostra ícone no Dock ao iniciar, nunca. Seu código mostra o ícone do Dock quando uma janela abre e o esconde quando a última fecha.

```yaml
# electron-builder.yml
mac:
  extendInfo:
    LSUIElement: true   # menu bar only at launch; the Dock icon is shown in code with windows
```

```js
// main/dock.js
let lastDockChangeAt = 0;
export const isOwnDockActivation = () => Date.now() - lastDockChangeAt < 1500;

const userWindows = () => BrowserWindow.getAllWindows()
  .filter((w) => !w.isDestroyed() && w.isVisible() && !isTransient(w));

export function syncDock() {
  if (process.platform !== 'darwin' || !app.dock) return;
  const want = userWindows().length > 0;
  if (want && !app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.show(); }
  if (!want && app.dock.isVisible()) { lastDockChangeAt = Date.now(); app.dock.hide(); }
}

// Keep it in step with every window.
app.on('browser-window-created', (_e, w) => {
  for (const ev of ['show', 'hide', 'closed']) w.on(ev, () => setImmediate(syncDock));
});
```

Chame `syncDock()` também uma vez logo depois de criar a bandeja. Uma inicialização por login não abre janela, então nenhum evento `show` ou `hide` é disparado, e sem essa primeira chamada o Dock nunca é atualizado. Essa foi a causa exata do bug com que comecei: o app só escondia o ícone do Dock quando uma janela abria ou fechava.

Mantenha o `app.dock.hide()` também no caminho do login. Builds de dev rodam dentro do bundle do próprio Electron, que não tem `LSUIElement`, então é o código que mantém essas inicializações fora do Dock.

O `LSUIElement` muda mais uma coisa: um app só de barra de menus não tem menu do app (Arquivo, Editar e assim por diante) até ser ativado. É o ícone do Dock voltando junto com a janela que devolve esse menu ao usuário.

## Passo 4: abra a janela na frente pelo Applications ou pelo Spotlight

Com `LSUIElement`, um app que inicia só na barra de menus não vai para a frente quando sua primeira janela aparece. Aberto pelo Spotlight, o editor abriria atrás do seu navegador. A solução é uma ordem: mostre o ícone do Dock primeiro, espere por ele, depois mostre a janela e assuma o foco.

```js
// main/dock.js
export function runWithDock(action) {
  if (process.platform === 'darwin' && app.dock && !app.dock.isVisible()) {
    lastDockChangeAt = Date.now();
    app.dock.show().then(action, action);  // dock.show() returns a promise on macOS
  } else {
    action();
  }
}

export function showMainWindow() {
  runWithDock(() => {
    const w = ensureMainWindow();          // recreate it if it was closed or crashed
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
    if (process.platform === 'darwin') app.focus({ steal: true });
  });
}
```

Numa inicialização normal, rode essa mesma etapa de foco quando a primeira janela estiver pronta:

```js
// main/index.js
if (process.platform === 'darwin' && mainWindow) {
  mainWindow.once('ready-to-show', () => runWithDock(() => app.focus({ steal: true })));
}
```

Todo item da barra de menus que abre uma janela também passa por `runWithDock`. Uma exceção: ações que não precisam de janela, como uma captura de tela, pulam essa etapa, porque cada show ou hide do Dock redesenha a tela inteira e parece um flash.

![Diagrama: o que acontece no evento activate. O usuário clica no app pelo Applications, pelo Spotlight ou pelo Dock. O macOS envia activate. Se o ícone do Dock mudou há menos de 1,5 segundo, foi o próprio show ou hide do Dock do app, então ignore. Se já existe uma janela do app visível, não faça nada. Caso contrário, mostre o ícone do Dock, abra ou restaure a janela principal e assuma o foco.](https://cdn.prosamik.com/blogs/electron-menu-bar-only-at-login/activate-flow-20261201.svg)

## Passo 5: restaure no activate, mas não nas suas próprias mudanças no Dock

Quando o app já está rodando na barra de menus e o usuário o abre de novo pelo Applications ou pelo Spotlight, o macOS envia `activate`. Esse é o seu sinal para mostrar a janela.

Tem uma pegadinha: mostrar ou esconder o ícone do Dock também faz o macOS enviar `activate`. Sem uma proteção, fechar a última janela esconde o ícone do Dock, isso envia `activate`, e o handler abre a janela de novo.

```js
// main/index.js
app.on('activate', (_e, hasVisibleWindows) => {
  if (isOwnDockActivation() || hasVisibleWindows) return; // our own Dock change, or already open
  showMainWindow();
});
```

A janela de 1,5 segundo é uma heurística. É longa o bastante para cobrir a animação do Dock e curta o bastante para que um clique de verdade um instante depois ainda funcione.

Duas regras relacionadas:

- **Não encerre o app quando a última janela fechar no macOS.** Retorne cedo no `window-all-closed`. O app continua na barra de menus com seus serviços rodando.
- **Algumas janelas não devem contar.** Janelas de vida curta, como overlays de captura de tela ou uma contagem regressiva de gravação, fariam o ícone do Dock entrar e sair. Marque-as como transitórias e deixe-as fora de `userWindows()`. Enquanto uma sessão de captura está aberta, eu pauso a sincronização do Dock por completo e me atualizo quando ela termina.

## Passo 6: faça o mesmo no Windows e no Linux

Não há Dock para esconder, mas a ideia é a mesma: um ícone na bandeja, nenhuma janela no login, e o app continua rodando quando a última janela fecha.

| SO | Iniciar no login | Ícone de "continua rodando" | Fechar a última janela |
|---|---|---|---|
| macOS | Item de login com `--menu-bar` | Ícone na barra de menus | O app continua na barra de menus |
| Windows | Item de login com `--menu-bar` (mesmos args ao ler de volta) | Ícone na bandeja | Continua na bandeja; avise o usuário uma vez com uma notificação |
| Linux | `~/.config/autostart/<app>.desktop` com `--menu-bar` | Ícone na bandeja, só se o desktop conseguir desenhá-lo | Continua na bandeja se existir um host de bandeja, senão encerra |

A linha do Linux importa. O GNOME puro, sem a extensão AppIndicator, não desenha nenhum ícone de bandeja. Um app oculto nesse desktop fica rodando sem nenhum jeito de chegar até ele. Verifique primeiro se há um host de StatusNotifier no D-Bus (`org.kde.StatusNotifierWatcher`) e, se não houver, encerre quando a última janela fechar.

No Windows, uma janela que some parece uma falha. Mostre uma notificação única dizendo que o app continua rodando na bandeja e faça com que clicar nela abra a janela.

## Passo 7: reduza a memória enquanto o app fica ocioso

Um app que roda o dia todo desde o login é julgado pela memória em repouso. Quando medi o meu na barra de menus, sem nenhuma janela aberta, o physical footprint total era de cerca de 1,3 GB. A maior parte era trabalho que sobrou de antes: um pool de instâncias do servidor MCP local que nunca era liberado, uma janela oculta preparada com antecedência e nunca exibida, e o processo de GPU.

A solução é um pequeno gerenciador de ociosidade com duas listas:

- **Sondas de ocupado** dizem se algo está trabalhando (uma exportação, um download, uma gravação). Enquanto qualquer sonda disser que está ocupado, nada é liberado.
- **Liberadores** liberam uma coisa cada um e precisam ser seguros para chamar duas vezes.

```js
// main/idle-memory.js (simplified on purpose)
const probes = new Map(), disposers = [];
let lastActivity = Date.now();

export const registerBusyProbe = (name, fn) => probes.set(name, fn);
export const registerDisposer = (name, run, minIdleMs = 0) => disposers.push({ name, run, minIdleMs });
export const touch = () => { lastActivity = Date.now(); };

async function trim() {
  for (const [name, busy] of probes) if (busy()) return { blockedBy: name };
  const idleFor = Date.now() - lastActivity;
  for (const d of disposers) {
    if (idleFor < d.minIdleMs) continue;
    try { await d.run(); } catch (e) { console.warn(`dispose ${d.name} failed`, e); }
  }
}

setInterval(() => { if (Date.now() - lastActivity > 45_000) void trim(); }, 60_000);

registerBusyProbe('export', () => exports.activeCount() > 0);
registerDisposer('render-window', () => renderWorker.closeIfIdle());
registerDisposer('prewarmed-window', () => closePrewarmedWindow());
registerDisposer('idle-servers', () => serverPool.dropIdle());
registerDisposer('http-cache', () => session.defaultSession.clearCache(), 10 * 60_000);
```

Meus padrões: liberar após 45 segundos sem atividade, uma checagem de segurança a cada 60 segundos, e de novo a cada 10 minutos enquanto o app continua ocioso. Caches caros usam um `minIdleMs` maior. O último liberador pede ao V8 uma coleta de lixo. Mantenha o gerenciador sem imports do Electron para poder testá-lo com testes unitários e timers falsos.

Medido no meu Mac depois das correções, só barra de menus, nada aberto:

| Processo | Antes | Depois |
|---|---|---|
| Processo principal | 552 MB | 238 MB |
| Processo de GPU | 187 MB | 52 MB |
| Serviço de rede | não medido | 12 MB |
| Janela oculta pré-aquecida | 223 MB quando existe | fechada quando ocioso |
| **Total (physical footprint)** | **cerca de 1,3 GB** | **cerca de 300 MB** |

O total no estilo Monitor de Atividade, que conta o código compartilhado do Electron mais de uma vez, caiu de cerca de 1,2 a 1,4 GB para cerca de 577 MB. A maior parte da queda veio de um único bug: o pool de servidores mantinha nove instâncias completas do servidor na memória depois de um teste de carga. Agora ele mantém no máximo quatro ociosas e descarta cada uma depois de 60 segundos.

Uma limpeza foi longe demais. Liberar renderers derrubou contextos WebGL que ainda estavam em uso, e os logs se encheram de `THREE.WebGLRenderer: Context Lost.` Desde então a regra é: um liberador nunca mexe em nada que esteja visível ou ativo, e as views 3D se recuperam de um contexto perdido.

## O que testei e o que não testei

- **Testado:** abri o app de dev do jeito que o item de login faz. O macOS o listou como app UIElement (só barra de menus, sem ícone no Dock). As checagens de tipos passaram limpas e a suíte completa de testes unitários passou.
- **Testado:** os números de memória acima, medidos no app rodando no estado de barra de menus.
- **Não testado ao vivo na época:** abrir e fechar a janela do editor para ver o ícone do Dock voltar e sumir de novo. Essa parte reaproveita o código de rastreamento de janelas que já existia.
- **Não testado por mim:** a janela pré-aquecida sendo fechada pela limpeza. No meu Mac o pré-aquecimento nunca começou, porque só roda com 1,5 GB de memória livre e o macOS reportava menos.
- **Alterado depois:** a chave `LSUIElement` e a ordem "Dock primeiro, depois a janela" foram adicionadas depois para eliminar o breve flash do Dock no login. Li esse código, mas não fiz um teste separado dele para este post.

## Casos de borda

| Caso | O que acontece | O que fazer |
|---|---|---|
| O macOS descarta os argumentos do item de login | Falta o `--menu-bar` | Use como plano B `wasOpenedAtLogin && openAtLogin` |
| O usuário abre o app pelo Spotlight enquanto ele roda na barra de menus | `activate` é disparado | Mostre o ícone do Dock, depois a janela, depois o foco |
| Uma janela aparece com o ícone do Dock escondido | Abre atrás dos outros apps, sem menu do app | Passe sempre por `runWithDock` |
| Seu próprio `dock.hide()` dispara `activate` | A janela reabriria | Ignore `activate` por cerca de 1,5 segundo após sua própria mudança no Dock |
| Janelas de overlay de captura de tela | O ícone do Dock ficaria piscando | Marque-as como transitórias e pause a sincronização do Dock durante a sessão |
| GNOME puro, sem host de bandeja | Um app oculto fica inalcançável | Encerre ao fechar a última janela quando não existir host de StatusNotifier |
| O app reinicia para instalar uma atualização | Abriria uma janela que ninguém pediu | Escreva um marcador de uso único e trate essa inicialização como só barra de menus |

## Solução de problemas

| Sintoma | Causa | Correção |
|---|---|---|
| O ícone do Dock aparece depois do login e fica | O app só sincronizava o Dock em eventos de janela, e uma inicialização por login não tem nenhum | Chame a sincronização do Dock uma vez depois de criar a bandeja |
| O ícone do Dock pisca rapidamente no login | Apps normais sempre ganham um ícone no Dock ao iniciar | Defina `LSUIElement: true` no Info.plist |
| A janela abre atrás dos outros apps | Um app `LSUIElement` não é ativado quando sua janela aparece | Mostre o ícone do Dock primeiro, depois a janela, depois `app.focus({ steal: true })` |
| O botão das Configurações diz "desligado" no Windows embora o app inicie no login | `getLoginItemSettings` foi chamado sem os mesmos `args` | Passe `{ args: ['--menu-bar'] }` ao ler |
| `THREE.WebGLRenderer: Context Lost.` depois de ficar ocioso | A limpeza de memória liberou um renderer ativo | Pule tudo que estiver visível ou ativo; recupere-se de contextos perdidos |
| O app Linux em AppImage nunca inicia no login | A entrada de autostart aponta para a montagem temporária | Use a variável de ambiente `APPIMAGE` no `Exec` |

## Segurança

- **Verifique o remetente do IPC** antes de alterar o item de login. Só o frame principal da sua própria janela deve poder ligar ou desligar o início no login.
- **Deixe claro nas Configurações** que o app continua rodando na barra de menus depois que a janela fecha, e coloque um item Sair de verdade no menu da bandeja.
- **Um servidor em segundo plano exige o mesmo cuidado que um em primeiro plano.** Se seu app roda um servidor local desde o login, como o meu, vincule-o a `127.0.0.1`, exija um token e deixe-o desligado por padrão se os usuários não pediram.
- **Respeite a escolha do usuário.** Nunca reative o início no login depois de uma atualização.

## Se você usa um agente de IA para isso

- Deixe o agente escrever o código e os testes unitários do gerenciador de ociosidade com timers falsos. Isso é fácil de verificar.
- Teste o Dock e o foco você mesmo em um Mac de verdade: saia e entre de novo na sessão, abra pelo Spotlight, feche a última janela. Um agente consegue abrir um build de dev, mas não enxerga um flash do Dock de um único frame.
- Peça ao agente para medir a memória com `app.getAppMetrics()` antes e depois de cada mudança, e para reportar números, não impressões.
- Trate a saída dos logs como dados. Não cole no chat tokens da configuração do seu app.

## Perguntas frequentes

### Como escondo o ícone do Dock em um app Electron?

Chame `app.dock.hide()` em tempo de execução, ou defina `LSUIElement: true` no Info.plist para o app iniciar sem nenhum ícone no Dock. Depois mostre o ícone do Dock no código enquanto houver uma janela visível.

### Como sei se meu app Electron foi aberto no login?

Registre o item de login com um argumento como `--menu-bar` e verifique `process.argv`. No macOS, verifique também `app.getLoginItemSettings().wasOpenedAtLogin` como plano B.

### Por que minha janela abre atrás dos outros apps depois de esconder o ícone do Dock?

Um app só de barra de menus não é ativado quando sua janela aparece. Mostre o ícone do Dock primeiro, espere por ele, depois mostre a janela e chame `app.focus({ steal: true })`.

### O openAsHidden funciona no macOS atual?

Não conte só com ele. Eu o passo, mas o comportamento vem do argumento de inicialização, do plano B com `wasOpenedAtLogin` e do `LSUIElement`.

### Como iniciar um app Electron no login no Linux?

Escreva um arquivo `.desktop` em `~/.config/autostart/` com seu executável e o argumento de inicialização. Para um AppImage, use a variável de ambiente `APPIMAGE` como caminho.

### Quanta memória um app Electron de barra de menus deve usar?

O meu caiu de cerca de 1,3 GB para cerca de 300 MB de physical footprint em repouso na barra de menus. A maior parte da economia veio de liberar trabalho sobrando depois de um curto período de ociosidade, não de mudar o Electron em si.

## Próximos passos

Publique o app com [um pipeline de release Electron multi-SO e retomável](/blogs/electron-release-pipeline-multi-os-resumable) e ofereça instalação por Homebrew com [seu próprio tap](/blogs/homebrew-cask-tap-mac-app). Se seu app de barra de menus roda um servidor MCP local, leia [como deixar um servidor MCP no Electron mais rápido](/blogs/electron-mcp-server-performance-asynclocalstorage). Para o próprio Tailscale, o app cujo comportamento na barra de menus este post copia, veja o [guia do Tailscale](/blogs/tailscale-guide). O app deste post é o [Subclip](subclip:inline-menu-bar), um editor de vídeo desktop que deixa seu servidor MCP pronto desde o login.

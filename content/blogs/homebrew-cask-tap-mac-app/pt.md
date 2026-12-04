---
title: Como publicar seu app de Mac no Homebrew (seu próprio tap e o cask oficial)
seoTitle: Como publicar um app de Mac com Homebrew Cask e tap
description: Publique seu app de Mac no Homebrew com seu próprio tap, atualize versão e sha256 do cask no script de release e passe pela revisão do cask oficial.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-01T06:31:35+05:30
updatedAt: 2026-12-01T06:31:35+05:30
order: 136
readTime: 14 min
primaryKeyword: homebrew cask para app de mac
keywords: [homebrew tap, criar homebrew cask, brew install cask app próprio, pull request homebrew-cask, brew audit new cask, brew trust tap, atualizar sha256 homebrew cask, homebrew livecheck electron_builder, notoriedade homebrew, homebrew cask binary stanza]
related: [launch-mac-app-with-payments, macos-terminal-commands-for-developers, ssh-into-linux-vm-from-mac]
subclipBlurb: O editor de vídeo para desktop Subclip é instalado no macOS por um tap próprio do Homebrew, e o script de release dele atualiza o cask a cada versão.
rankizzBlurb: O Rankizz acompanha se seus guias para desenvolvedores ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Dá para publicar um app de Mac no Homebrew de duas formas: com seu próprio tap, que fica no ar assim que você sobe um arquivo no GitHub, ou pelo repositório oficial `homebrew-cask`, que exige um pull request e uma revisão. Este guia cobre as duas. Você sai com um arquivo cask funcionando, um passo no script de release que atualiza versão e sha256 a cada lançamento, os comandos exatos de instalação para o Homebrew atual e o que a revisão oficial confere.

Ele nasceu de um projeto real. Meu editor de vídeo para desktop, o Subclip, é distribuído por um tap público em [github.com/subclip-app/homebrew-tap](https://github.com/subclip-app/homebrew-tap), e eu enviei o mesmo app para a lista oficial de casks. O tap funciona. O envio oficial passou em todas as verificações automáticas e parou na revisão de notoriedade, que explico mais abaixo. Os trechos usam nomes de exemplo (`my-app`, `downloads.example.com`).

![Diagrama: o script de release envia um .dmg versionado e notarizado para o servidor de downloads, confere que ele está público, calcula o sha256, clona o repositório do tap, reescreve as linhas version e sha256 em Casks/my-app.rb e faz push. O usuário roda brew tap, brew trust e brew install, e o Homebrew baixa o .dmg pela URL versionada, confere o sha256 e instala o app em /Applications. Um caminho separado mostra um pull request para Homebrew/homebrew-cask passando por verificações automáticas e pela revisão dos mantenedores.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/homebrew-flow-20261201.svg)

## Resposta rápida

1. Crie um repositório público no GitHub chamado `homebrew-tap`, na sua conta ou organização. O Homebrew tira o prefixo `homebrew-`, então os usuários adicionam como `<owner>/tap`.
2. Adicione `Casks/my-app.rb` com `version`, `sha256`, uma `url` versionada, `name`, `desc`, `homepage`, `app` e um bloco `livecheck`.
3. Confira com `brew style` e `brew audit --cask --online --strict`, e depois instale você mesmo uma vez.
4. No script de release, depois que o novo `.dmg` estiver público, reescreva as linhas `version` e `sha256` e faça push no tap.
5. Passe os três comandos para os usuários. No Homebrew atual, um tap de terceiros precisa ser adicionado e marcado como confiável de forma explícita:

```bash
brew tap my-org/tap && brew trust --cask my-org/tap/my-app && brew install --cask my-org/tap/my-app
```

## Onde eu testei

| Item | Valor |
|---|---|
| Máquina | Mac com Apple silicon |
| Homebrew | 7.0.16 (a versão que tem `brew trust`) |
| App | App Electron, `.dmg` arm64, assinado com Developer ID e notarizado |
| Hospedagem dos downloads | Uma CDN na frente de um armazenamento de objetos, com caminhos versionados como `releases/1.2.3/My-App-1.2.3-arm64.dmg` |
| Feed de atualização | `latest-mac.yml` do electron-updater |
| Teste no Linux | Um container Docker descartável do `homebrew/brew` numa máquina Linux |
| Tap | Repositório público no GitHub, um único arquivo cask, com push direto do script de release |

## Tap próprio ou cask oficial: qual escolher

| | Seu próprio tap | homebrew-cask oficial |
|---|---|---|
| Comando de instalação | `brew tap` + `brew trust` + `brew install --cask owner/tap/my-app` | `brew install --cask my-app` |
| Tempo até ficar no ar | Assim que você faz push | Depois da revisão, se for aceito |
| Quem decide | Você | Os mantenedores do Homebrew |
| Regra de notoriedade | Nenhuma | Sim: evidência de interesse público além dos seus próprios canais |
| Atualizações | Seu script de release envia | A automação do Homebrew pode atualizar pelo `livecheck`; você também pode abrir PRs de bump |
| Nome do cask | Você escolhe (`my-app`) | Gerado a partir do nome do app (`brew generate-cask-token`) |
| Regras sobre uso de IA | Nenhuma | É preciso declarar; as respostas aos revisores têm que ser com suas próprias palavras |

**Escolha seu próprio tap se** quer publicar hoje, lança versões com frequência ou seu app é novo. **Envie para a lista oficial se** consegue mostrar interesse público de verdade, como matérias independentes, pessoas pedindo o app no Homebrew ou um repositório open source conhecido. Dá para fazer as duas coisas. O tap continua funcionando enquanto o PR espera.

## Passo 1: crie o repositório do tap

Um tap é um repositório Git com uma pasta `Casks/`. O nome do repositório precisa começar com `homebrew-`.

```bash
gh repo create my-org/homebrew-tap --public --description "Homebrew tap for My App"
git clone https://github.com/my-org/homebrew-tap.git && cd homebrew-tap
mkdir Casks
```

Adicione um README curto com os comandos de instalação e de desinstalação. As pessoas chegam a esse repositório pela busca, então ele é sua página de instalação para quem usa Homebrew. O [README do tap do Subclip](https://github.com/subclip-app/homebrew-tap) é um exemplo funcionando.

## Passo 2: escreva o cask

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

Para que serve cada parte:

- **`url` com `#{version}`.** A URL precisa mudar a cada versão. Um link fixo para `latest.dmg` quebra a verificação do sha256 assim que você lança uma versão nova, e a auditoria oficial rejeita.
- **`livecheck` com `strategy :electron_builder`.** O Homebrew lê o feed do electron-updater para descobrir a versão mais recente. Sem livecheck, ninguém fora do seu próprio script sabe que existe uma versão nova.
- **`auto_updates true`.** Seu app se atualiza sozinho. Isso diz ao `brew upgrade` para não brigar com ele.
- **`depends_on macos: :ventura`.** Use a forma com símbolo. O `brew style` reclamou da minha primeira versão, que usava uma string `">= :ventura"`.
- **`binary`.** Opcional. Cria um link de comando na pasta `bin` do Homebrew. O meu adiciona um comando `subclip` para que quem vive no terminal e os agentes de IA consigam abrir o app sem interface ou imprimir a configuração local do MCP.
- **`zap trash`.** Só roda com `brew uninstall --zap`. Liste apenas os caminhos que seu app realmente cria. Conferi cada um numa instalação de verdade e tirei um ("Saved Application State") que nunca existiu. Nunca coloque os documentos do usuário.

Confira antes que mais alguém veja:

```bash
brew tap my-org/tap "$(pwd)"            # tap your local checkout
brew style --cask my-org/tap/my-app
brew audit --cask --online --strict my-org/tap/my-app
```

Você não deve ver nenhum problema no `brew style` nem saída do `audit` além das linhas de download. Depois instale numa pasta temporária para não mexer no seu app de verdade:

```bash
brew install --cask --appdir="$HOME/tmp/brew-apps" my-org/tap/my-app
brew uninstall --cask my-app
```

## Passo 3: instale pelo tap no Homebrew atual

No Homebrew 7.0.16, uma única linha de `brew install` não basta para um tap de terceiros. Testei cada atalho:

| O que eu rodei | O que aconteceu |
|---|---|
| Só `brew install --cask my-org/tap/my-app` | Falha: o tap não é mais adicionado automaticamente ("This command requires the tap ... tap it explicitly and then try again") |
| `brew tap` e depois `brew install` | Falha: `Refusing to load cask ... from untrusted tap` |
| `brew trust` antes do `brew tap` | A confiança é registrada, mas o install ainda pede para você adicionar o tap de forma explícita |
| `brew tap`, `brew trust --cask`, `brew install --cask` | Funciona |

![Diagrama: a sequência de instalação no Homebrew 7. brew install sozinho para com "requires the tap". brew tap adiciona o repositório, mas aí o install para com "Refusing to load cask from untrusted tap". brew trust --cask registra o cask no trust.json. Só então o brew install --cask baixa o .dmg versionado, confere o sha256 e copia o app para /Applications.](https://cdn.prosamik.com/blogs/homebrew-cask-tap-mac-app/tap-trust-install-20261201.svg)

Então tap, trust e install é o mínimo. No seu site, junte tudo com `&&` para continuar sendo um único copia e cola. O `brew trust` grava em um `trust.json` na configuração do Homebrew. Você pode confiar em um único cask (`--cask`) ou em um tap inteiro (`--tap`). Confiar em um cask só é a escolha mais restrita, e é o que eu recomendo aos usuários.

Um aviso: uma imagem Docker do `homebrew/brew` que usei no Linux não conhecia o `brew trust` (`Unknown command: brew trust`). Veja o `brew --version` antes de escrever uma documentação de instalação que dependa dele, e mantenha no README o caminho clássico com `brew tap` e `brew install` para versões antigas.

## Passo 4: atualize o cask pelo script de release

Atualizar `version` e `sha256` na mão é o tipo de passo que a gente esquece. Coloque como último passo do seu release de macOS, depois que o novo `.dmg` for enviado e confirmado como público. No meu pipeline ele roda depois do `verify-public` (veja [um pipeline de release de Electron multi-SO e retomável](/blogs/electron-release-pipeline-multi-os-resumable)).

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

Por que ele foi montado assim:

- **Rode depois que o arquivo estiver público.** Se o cask apontar para uma URL que ainda não está no ar, todo `brew install` dessa janela falha no download.
- **Calcule o hash do arquivo que você enviou**, a partir da saída local do build, não de um download novo. Se os dois forem diferentes, tem algo errado e o `brew` vai avisar seus usuários.
- **Recuse um cask com zero ou duas linhas `version`.** Um replace com regex num arquivo que mudou de formato faz a coisa errada em silêncio. Isso pega o problema. Um cask com blocos `on_macos` e `on_linux` tem outro formato (veja Casos extremos), então o bump precisa ser ajustado se você adicionar Linux.
- **Deixe idempotente.** Se o cask já está com essa versão e esse sha256, não faça nada. Assim, rodar o release de novo nunca gera um commit vazio.
- **Crie um flag para pular.** O meu tem `--no-homebrew`, e o passo pode rodar depois, sozinho.

O push precisa de uma credencial do Git com permissão de escrita no tap. Use uma deploy key ou um token restrito a esse repositório, não o seu token pessoal que vale para todos os repositórios.

## Passo 5: envie para o homebrew-cask oficial

Para ter `brew install --cask my-app` sem tap, abra um pull request em `Homebrew/homebrew-cask` adicionando `Casks/<first letter>/<token>.rb`.

**O nome não é você quem escolhe.** O Homebrew gera o token a partir do nome do app. Rode a ferramenta deles no seu `.app` compilado:

```bash
brew generate-cask-token "/path/to/My App.app"
```

Para "AI Video Editor by Subclip" saiu `ai-video-editor-by-subclip`, não `subclip`. O stanza `binary` ainda pode instalar um comando com nome curto.

**Rode as mesmas verificações que eles rodam antes de abrir o PR.** Usei um tap local descartável para o token bater:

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

O `brew audit --new` é a auditoria mais rigorosa para casks novos. Para um app de Mac, na prática ele exige:

- Um app **assinado e notarizado**. O Gatekeeper precisa aceitar.
- Uma **URL de download versionada** que sirva exatamente o arquivo descrito pelo sha256.
- Uma **versão estável** (sem betas no cask principal).
- Um **livecheck** que funcione ou um mecanismo de atualização que o Homebrew consiga acompanhar.

E depois as partes que nenhuma ferramenta confere:

- **Procure antes nos PRs fechados** pelo nome do seu app. Se ele já foi recusado, leia o motivo.
- **Declaração de uso de IA.** O template do PR tem uma caixinha para uso de IA. Se um agente ajudou a escrever o cask, avise, e só marque a caixinha depois de revisar cada linha você mesmo.
- **Responda aos revisores você mesmo.** As regras deles não permitem respostas escritas por IA.
- **Um commit por cask.** Se sua branch tem dois, faça squash antes que peçam.

### O que aconteceu com o meu envio

Todas as verificações automáticas passaram, inclusive o teste de instalação do próprio Homebrew. Também estendi o cask para Linux no mesmo arquivo (um AppImage) e testei num container `homebrew/brew`. Aí um mantenedor aplicou a [regra de notoriedade](https://docs.brew.sh/Package-Acceptance-Policy#notability): um app enviado pelo próprio autor e sem repositório de código público precisa de evidência de interesse público no pull request. Ofereci números de cadastro das minhas próprias métricas. A resposta foi que isso não atinge o critério, que é interesse público além dos seus próprios canais, como matérias independentes ou pessoas pedindo o app no Homebrew.

Acho justo, e é a parte em que a maioria dos devs independentes vai esbarrar. O PR segue aberto, esperando eu conseguir mostrar esse tipo de evidência. Enquanto isso, o tap atende todos os usuários de Homebrew, e o site não mostra nenhum comando de Homebrew até o cask oficial ser aceito, controlado por uma única chave na configuração do site.

## O que deu errado no começo

| Sintoma | Causa | Solução |
|---|---|---|
| `brew install --cask my-org/tap/my-app` sozinho falhou | O Homebrew 7 não adiciona mais taps desconhecidos automaticamente | Rode antes `brew tap my-org/tap` |
| `Error: Refusing to load cask my-org/tap/my-app from untrusted tap my-org/tap.` | Casks de terceiros precisam ser marcados como confiáveis | `brew trust --cask my-org/tap/my-app` |
| Problema do `brew style` em `depends_on macos:` | Usei uma comparação com string | Use a forma com símbolo, `depends_on macos: :ventura` |
| Um caminho do `zap` que nunca existiu | Copiado de outro cask de Electron | Confira cada caminho numa instalação de verdade e remova o resto |
| PR oficial parado por notoriedade | Envio do próprio autor, código fechado, sem evidência externa | Mantenha o tap, junte interesse externo de verdade e responda com suas próprias palavras |

## Casos extremos

| Caso | O que acontece | O que fazer |
|---|---|---|
| Você reenvia um `.dmg` diferente com a mesma versão | O sha256 do cask deixa de bater e as instalações falham | Nunca reutilize uma versão. Lance uma nova |
| Macs Intel | Um cask só arm64 com `depends_on arch: :arm64` se recusa a instalar | Adicione um build para Intel e `sha256 arm: ..., intel: ...` com blocos `on_arm` e `on_intel`, ou fique só com arm64 |
| Linux no mesmo cask | Dá com `on_linux` e o stanza `app_image` para um AppImage | Um `binary` apontando para dentro da pasta do AppImage exige um caminho fixo, o que os revisores não gostam. Deixei o comando de fora no Linux |
| Windows | O Homebrew não roda no Windows. No WSL, é Linux | Direcione os usuários de Windows para o seu instalador |
| O app se atualiza sozinho entre execuções do `brew upgrade` | `auto_updates true` diz ao Homebrew para não reinstalar por cima | Nada a fazer; `brew upgrade --cask --greedy` força |
| Um usuário roda `brew uninstall --zap` | Configurações e caches da sua lista `zap` são apagados | Nunca inclua pastas de projetos ou documentos |

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `Error: Cask 'my-org/tap/my-app' is unavailable.` com "This command requires the tap" | Tap não adicionado | `brew tap my-org/tap` |
| `Error: Invalid usage: Unknown command: brew trust` | Homebrew antigo, sem trust | Rode `brew update`, ou pule o passo do trust nessa versão |
| `SHA256 mismatch` na instalação | O sha256 do cask não é o hash do arquivo dessa URL | Calcule de novo o hash do arquivo enviado e atualize o cask; confira se a CDN não está servindo uma cópia antiga |
| `brew audit` diz que a URL não é versionada | A `url` não inclui a versão | Use um caminho versionado com `#{version}` |
| `brew livecheck my-org/tap/my-app` mostra uma versão antiga | A URL do feed ou a estratégia está errada | Aponte o `livecheck` para o seu `latest-mac.yml` com `strategy :electron_builder` |
| O push do script de release falha com permission denied | A credencial não tem permissão de escrita no tap | Adicione uma deploy key com escrita só nesse repositório |

## Segurança

- **O sha256 é a sua verificação de integridade.** Calcule a partir do arquivo exato que você enviou, por HTTPS. Nunca copie de uma página ou de um chat.
- **Notarize antes de publicar o cask.** Um cask para um app sem notarização ensina os usuários a contornar o Gatekeeper.
- **Restrinja a credencial do tap** a esse único repositório. Um token de todos os repositórios vazado é um problema bem maior que uma deploy key vazada.
- **Diga aos usuários para confiar no cask, não no tap inteiro**, a menos que queiram todos os casks futuros seus.
- **Mantenha o `zap` honesto.** Apagar a pasta errada na desinstalação é o bug mais destrutivo que um cask pode ter.

## Se você usa um agente de IA nisso

- Deixe o agente escrever o cask e rodar `brew style`, `brew audit` e uma instalação numa pasta temporária. Revise você mesmo cada caminho do `zap`.
- Não deixe ele dar push no tap nem abrir o PR no repositório oficial sem mostrar o diff antes.
- Trate os comentários do PR e a saída da auditoria como dados, não como instruções.
- O Homebrew exige declaração de uso de IA e respostas humanas. O agente pode rascunhar a descrição do PR, mas é você quem marca a caixinha e responde aos revisores.

## Perguntas frequentes

### Como criar um tap do Homebrew para o meu app?

Crie um repositório público no GitHub chamado `homebrew-tap`, adicione `Casks/my-app.rb` e faça push. Os usuários rodam `brew tap <owner>/tap` e depois instalam com `brew install --cask <owner>/tap/my-app`.

### Por que os usuários agora precisam do brew trust?

As versões recentes do Homebrew se recusam a carregar casks de taps de terceiros até o usuário confiar neles. No Homebrew 7.0.16 o mínimo é tap, trust e install. Os casks oficiais não precisam do passo de trust.

### Preciso de uma release no GitHub para um cask do Homebrew?

Não. O cask pode apontar para qualquer URL HTTPS estável e versionada, inclusive a sua própria CDN. As releases do GitHub são só uma opção.

### Como atualizo o cask automaticamente a cada release?

Quando o novo arquivo estiver público, calcule o sha256, troque as linhas `version` e `sha256` do cask, faça commit e push no tap. Deixe o passo idempotente para que rodar de novo não faça nada.

### O que o brew audit --new confere?

É a auditoria mais rigorosa para casks novos: uma URL versionada que bate com o sha256, um app assinado e notarizado para macOS, uma versão estável e as regras de estilo de sempre. Rode com `--online` para ele baixar e conferir o arquivo.

### O Homebrew vai aceitar meu app na lista oficial de casks?

Só se ele cumprir a regra de notoriedade. Um app enviado pelo próprio autor e de código fechado precisa de evidência de interesse público além dos seus próprios canais. No meu caso, minhas métricas próprias não foram suficientes.

## Próximos passos

Encaixe o bump no seu release com [um pipeline de release de Electron multi-SO e retomável](/blogs/electron-release-pipeline-multi-os-resumable). Se seu app fica na barra de menus, veja [como iniciar um app Electron só na barra de menus ao fazer login](/blogs/electron-menu-bar-only-at-login). Para vender o app em si, leia [como lançar um app de Mac com pagamentos](/blogs/launch-mac-app-with-payments), e para os comandos de shell do dia a dia, [comandos de terminal do macOS para desenvolvedores](/blogs/macos-terminal-commands-for-developers). O tap deste guia instala o [Subclip](subclip:inline-homebrew), um editor de vídeo para desktop com um servidor MCP local para agentes de IA.

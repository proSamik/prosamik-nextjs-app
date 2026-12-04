---
title: Como automatizar formulários do navegador no Mac com AppleScript e JavaScript (Chrome, Comet, Brave)
seoTitle: Automatizar formulários web no Mac com AppleScript
description: Controle formulários web de vários passos na sua aba logada do Chrome ou do Comet, direto do terminal: AppleScript, JavaScript e um loop em Python.
category: Ferramentas para desenvolvedores
publishedAt: 2026-12-04T08:37:01+05:30
updatedAt: 2026-12-04T11:40:00+05:30
order: 147
readTime: 19 min
primaryKeyword: automatizar formulários navegador mac applescript
keywords: [applescript executar javascript chrome, automatizar formulários web mac, automação de navegador comet, applescript aba chrome, permitir javascript de eventos da apple, preencher formulário de vários passos com script, agente de ia automação navegador mac, osascript chrome javascript]
related: [ai-agent-api-wrapper-script-no-mcp, app-store-connect-api-iap-territories-browser-fallback, codex-daily-email-automation]
subclipBlurb: O Subclip grava sua tela com zoom automático, então dá para capturar uma automação como esta rodando e transformar em uma demo curta.
rankizzBlurb: O Rankizz acompanha se guias para desenvolvedores como este ranqueiam no Google e são citados pelas buscas com IA, com app web, API REST e servidor MCP.
---

Você consegue controlar um formulário web de vários passos no seu próprio navegador, na aba em que já está logado, direto de um terminal no macOS. Os navegadores Chromium no Mac (Chrome, Comet, Brave, Edge, Arc) aceitam comandos de AppleScript que abrem uma URL em uma aba, leem o título dela e executam JavaScript lá dentro. Junte um loop curto em Python e você tem um script que clica em Continue e Submit em cada passo, confere a página de confirmação e para assim que algo parece errado.

Este guia é para desenvolvedores que repetem o mesmo formulário muitas vezes: por exemplo, se candidatar a várias vagas no mesmo site de carreiras, abrir o mesmo chamado de suporte para uma lista de itens ou enviar um formulário interno para cada registro. Ele vem de uma execução real: pedi a um agente de código com IA que enviasse um lote de candidaturas em um site de carreiras, a partir do meu próprio navegador Comet. O código abaixo é uma versão limpa e genérica desse script. Usa URLs e rótulos de exemplo, nunca dados reais de conta.

![Diagrama: na linha de cima, um terminal rodando form_driver.py envia comandos via osascript com execute javascript para a sua aba logada no Chrome, Comet ou Brave. Na linha de baixo, o loop para cada item: 1, abrir a URL do formulário. 2, ler o título da aba para saber em que passo você está. 3, clicar em Continue ou Submit. 4, conferir o texto da página. Se o texto de confirmação aparece, o item é marcado como SUBMITTED. Se aparece um erro ou passam 12 passos, é marcado como STUCK. Caso contrário, o loop volta a ler o título para o próximo passo.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/form-loop-20261204.svg)

## Resposta rápida

1. Ative **View > Developer > Allow JavaScript from Apple Events** no seu navegador Chromium.
2. Encontre a aba pela URL com AppleScript, para nunca digitar na aba errada.
3. Rode JavaScript nessa aba com `execute ... javascript` e leia `document.title` para saber em que passo você está.
4. Clique no botão visível e habilitado com o rótulo exato (Continue, Submit) e espere.
5. Leia o texto da página depois de cada clique. Pare diante de uma mensagem de erro e só registre sucesso quando vir o texto de confirmação.

```bash
# test it: prints the title of the first tab in the front window
osascript -e 'tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"'
```

## Onde eu rodei isso

| Item | Valor |
| --- | --- |
| Máquina | MacBook, macOS 27 |
| Navegador | Comet (baseado em Chromium). Os mesmos comandos funcionam no Google Chrome, no Brave e no Microsoft Edge |
| Linguagem | Python 3 (só a biblioteca padrão) mais `osascript` |
| Formulário | Um site de carreiras com 4 a 5 passos: adicionar currículo, perfil, declaração opcional, perguntas, revisão e envio |
| Quem conduziu | Um agente de código com IA no terminal que escreveu e rodou o script |

## Como o loop funciona

Tudo é um loop em volta de cinco funções pequenas:

| Função | O que faz |
| --- | --- |
| `osa(script)` | Roda um AppleScript e devolve a saída |
| `find_tab()` | Acha a aba cuja URL é do domínio do seu formulário |
| `js(code)` | Roda JavaScript nessa aba e devolve o resultado como texto |
| `click(label)` | Clica no último botão visível e habilitado com esse texto exato |
| `run(item)` | Abre o formulário de um item, passa por todos os passos e informa SUBMITTED ou STUCK |

Você não precisa de Selenium, Playwright nem de extensão de navegador. Também não precisa fazer login pelo script: ele usa a sessão que você já tem no navegador.

## Passo 1: Ative o JavaScript a partir de Apple Events

Os navegadores Chromium bloqueiam o AppleScript de rodar JavaScript, a menos que você permita. No Chrome, Comet, Brave e Edge, a chave fica na barra de menus:

**View > Developer > Allow JavaScript from Apple Events**

Depois teste no terminal. Troque o nome do app pelo do seu (`Comet`, `Brave Browser`, `Microsoft Edge`):

```bash
# terminal
osascript -e 'tell application "Comet" to execute active tab of front window javascript "document.title"'
```

Você deve ver o título da aba atual. Se aparecer `Executing JavaScript through AppleScript is turned off`, a chave do menu ainda está desligada. Na primeira vez, o macOS também pergunta se o seu terminal pode controlar o navegador. Clique em Permitir, ou ative depois em **System Settings > Privacy & Security > Automation**.

## Passo 2: Ache a aba certa pela URL

Nunca use "a aba ativa". Você vai trocar de aba enquanto o script roda e o próximo clique cai na página errada. Procure a aba pela URL:

```python
# form_driver.py (simplified on purpose)
import subprocess

APP = "Comet"                      # or "Google Chrome", "Brave Browser"
DOMAIN = "forms.example.com"       # the site your form lives on

def osa(script: str) -> str:
    r = subprocess.run(["osascript", "-e", script], capture_output=True, text=True)
    return (r.stdout or r.stderr).strip()

def find_tab() -> str:
    windows = int(osa(f'tell application "{APP}" to count windows'))
    for w in range(1, windows + 1):
        tabs = int(osa(f'tell application "{APP}" to count tabs of window {w}'))
        for t in range(tabs, 0, -1):
            url = osa(f'tell application "{APP}" to get URL of tab {t} of window {w}')
            if DOMAIN in url:
                return f"tab {t} of window {w}"
    raise SystemExit(f"Open a tab on {DOMAIN} first")

TAB = find_tab()
```

Agora `TAB` é uma referência como `tab 8 of window 1`. Todos os comandos seguintes miram essa aba, mesmo que ela esteja em segundo plano.

## Passo 3: Rode JavaScript e leia o passo atual

As strings do AppleScript precisam de barras invertidas e aspas duplas escapadas. Escreva seu JavaScript com aspas simples e deixe uma função auxiliar cuidar do escape:

```python
# form_driver.py (continued)
def js(code: str) -> str:
    code = code.replace("\\", "\\\\").replace('"', '\\"')
    return osa(f'tell application "{APP}" to execute {TAB} javascript "{code}"')

def title() -> str:
    return osa(f'tell application "{APP}" to get title of {TAB}')

def page_text(limit: int = 2000) -> str:
    return js(f"document.body.innerText.slice(0, {limit})")

def open_url(url: str) -> None:
    osa(f'tell application "{APP}" to set URL of {TAB} to "{url}"')
```

A maioria dos formulários de vários passos coloca o nome do passo no título da página, por exemplo `Questions - Step 3 of 4`. É a forma mais barata de saber onde você está. Se o seu não faz isso, leia um título com `document.querySelector('h1').innerText`.

## Passo 4: Clique nos botões pelo rótulo visível

Busque o texto exato do botão, ignore botões ocultos ou desabilitados e fique com a última ocorrência. A última costuma ser a ação principal no fim do formulário, não uma cópia em um cabeçalho fixo:

```python
# form_driver.py (continued)
def click(label: str) -> bool:
    result = js(f"""(() => {{
      const buttons = [...document.querySelectorAll('button')]
        .filter(b => b.innerText.trim() === '{label}' && !b.disabled && b.offsetParent);
      if (!buttons.length) return 'none';
      buttons[buttons.length - 1].click();
      return 'clicked';
    }})()""")
    return result == "clicked"
```

`element.click()` dispara um evento de clique normal, então formulários em React e Vue reagem do mesmo jeito que reagem ao seu mouse. Confira se o rótulo é exato: "Submit" e "Submit CV" são botões diferentes.

## Passo 5: Percorra o formulário e confirme

Agora o loop. Para cada item: abra a URL do formulário, olhe o título, clique no botão daquele passo e confira a página depois de cada clique.

```python
# form_driver.py (continued)
import json, sys, time

FORM_URL = "https://forms.example.com/apply/{item}"
SUBMIT_STEPS = ("Review",)              # titles where the button should be Submit
SUCCESS_TEXT = ("has been submitted", "Thank you")

def errors() -> str:
    return js("""[...document.querySelectorAll('[role=alert], [class*=error]')]
      .map(e => e.innerText.trim()).filter(Boolean).slice(0, 3).join(' | ')""")

def run(item: str) -> dict:
    open_url(FORM_URL.format(item=item))
    log = []
    for _ in range(12):                       # hard cap so it can never loop forever
        time.sleep(4)
        text = page_text()
        if any(s in text for s in SUCCESS_TEXT):
            return {"item": item, "result": "SUBMITTED", "log": log}
        step = title()
        label = "Submit" if any(s in step for s in SUBMIT_STEPS) else "Continue"
        clicked = click(label)
        log.append(f"{step[:40]} -> {label if clicked else 'no button'}")
        time.sleep(2)
        if err := errors():
            return {"item": item, "result": "STUCK", "error": err, "log": log}
    return {"item": item, "result": "STUCK", "log": log}

if __name__ == "__main__":
    for item in sys.argv[1:]:
        print(json.dumps(run(item)), flush=True)
```

Rode com uma lista de itens e guarde os resultados:

```bash
# terminal
python3 form_driver.py 1001 1002 1003 | tee results.jsonl
```

Você deve ver uma linha por item:

```json
{"item": "1001", "result": "SUBMITTED", "log": ["Add CV - Step 1 of 4 -> Submit", "Profile - Step 2 of 4 -> Continue", "Questions - Step 3 of 4 -> Continue", "Review - Step 4 of 4 -> Submit"]}
```

Tudo que ficar como `STUCK` precisa de um olhar humano. O script nunca chuta uma resposta que não tem.

## Passo 6: Preencha o primeiro à mão e automatize o resto

![Diagrama: quatro caixas da esquerda para a direita. Formulário 1 à mão, em que você envia o arquivo e responde todas as perguntas. Depois o site salva seu perfil, seu arquivo e suas respostas. Depois o script roda os formulários 2 a N, que chegam pré-preenchidos, então ele só clica. Por fim, o results.jsonl ganha uma linha por item.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/first-by-hand-20261204.svg)

Esta é a parte que deixa a abordagem toda simples. Muitos sites salvam seu perfil, os arquivos enviados e as respostas padrão depois do primeiro envio e preenchem tudo de novo na vez seguinte. Então:

1. Faça o primeiro formulário você mesmo (ou com um agente acompanhando), incluindo o envio de arquivos e todas as perguntas.
2. Confira a página de confirmação.
3. Rode o script para o resto. Cada formulário chega pré-preenchido e o script só precisa clicar.

Se um formulário posterior tiver uma pergunta obrigatória nova, a verificação de erros do Passo 5 pega e marca aquele item como `STUCK` em vez de enviar algo pela metade.

## Passo 7: Deixe um agente preencher o primeiro formulário e salve os trechos dele como scripts

O Passo 6 diz para preencher o primeiro formulário à mão. Você também pode entregar esse primeiro formulário a um agente de IA no terminal (Claude Code, Codex) e ficar do lado dele. O agente usa o mesmo caminho do `osascript`: lê o formulário, preenche cada campo com um trecho curto de JavaScript e para antes do Submit. Cada trecho que funciona vira um arquivo de script, e aí o formulário 2 em diante roda como um loop, não como uma conversa.

![Diagrama: da esquerda para a direita. O agente lê os campos do formulário 1 com um trecho de JavaScript. Preenche campos de texto, listas suspensas, tags e seções repetíveis. Uma pessoa anexa o arquivo e confirma o Submit. Os trechos que funcionaram são salvos como js.sh, fill.js e pick.sh. Depois os scripts rodam os formulários 2 a N em loop.](https://cdn.prosamik.com/blogs/automate-browser-forms-mac-applescript-javascript/agent-first-form-20261204.svg)

### 7.1 Um executor que mira a aba pela URL

Agentes trabalham melhor com um comando pequeno que dá para chamar várias vezes. Este executor lê um arquivo JavaScript e roda na aba cuja URL contém o domínio do seu formulário, então nunca cai na aba errada:

```bash
# js.sh  (usage: ./js.sh snippet.js)
osascript - "$1" <<'AS'
on run argv
  set js to read POSIX file (item 1 of argv) as «class utf8»
  tell application "Comet"
    repeat with w in windows
      repeat with t in tabs of w
        if URL of t contains "forms.example.com" then return (execute t javascript js)
      end repeat
    end repeat
  end tell
end run
AS
```

Com o JavaScript em um arquivo, não há escape de aspas nenhum. Deixe-o executável com `chmod +x js.sh`.

### 7.2 Leia os campos do formulário primeiro

Antes de preencher qualquer coisa, liste todos os campos com id, tipo e se são obrigatórios. Muitos construtores de formulário colocam a chave do campo em um `id` ou em um atributo `formelement`:

```javascript
// list-fields.js
(() => [...document.querySelectorAll('input, textarea, [formelement]')]
  .map(e => [
    e.tagName,
    e.type || '',
    e.id || e.getAttribute('formelement') || e.name || '',
    e.required || e.classList.contains('required') ? 'REQ' : '',
  ].join(' | '))
  .join('\n'))()
```

```bash
./js.sh list-fields.js
```

Você deve ver uma linha por campo, por exemplo `INPUT | text | /candidate/firstName | REQ`. Essa lista é o plano para o resto do formulário. Listas suspensas personalizadas aparecem como elementos sem `input`, então anote os ids delas à parte.

### 7.3 Preencha campos de texto de um jeito que o framework perceba

Fazer `input.value = 'x'` muda o que você vê, mas formulários em Angular, React e Vue costumam guardar a própria cópia do valor e nunca ficam sabendo. Use o setter nativo de value e dispare os eventos `input` e `change`, como uma tecla digitada faria:

```javascript
// fill.js
(() => {
  const values = {
    'first-name': 'Alex',
    'last-name': 'Example',
    'city': 'Sample City',
  };
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  return Object.entries(values).map(([id, value]) => {
    const el = document.getElementById(id);
    el.focus();
    setValue.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
    return `${id}=${el.value}`;
  }).join('\n');
})()
```

Para um `textarea`, use `HTMLTextAreaElement.prototype`. Se um campo continuar dizendo que está vazio depois disso, provavelmente é uma caixa de autocompletar que quer teclas de verdade. Veja [O que deu errado no começo](#what-went-wrong-first).

### 7.4 Escolha uma opção em uma lista suspensa personalizada

Listas suspensas modernas não são elementos `select`. São um botão que abre uma camada com uma caixa de busca e uma lista. O padrão é sempre o mesmo, em três movimentos: clicar no gatilho, digitar na caixa de busca da camada e clicar na opção com o texto exato. Divida em três chamadas com uma pausa curta, porque a camada precisa de um instante para renderizar:

```bash
# pick.sh  (usage: ./pick.sh <dropdown id> "<option text>")
ID="$1"; TEXT="$2"
printf '(() => { document.getElementById("%s").click(); return "open"; })()' "$ID" > /tmp/open.js
./js.sh /tmp/open.js; sleep 0.8

printf '(() => {
  const box = document.querySelector(".cdk-overlay-pane input[type=search]");
  if (!box) return "no search";
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  set.call(box, "%s");
  box.dispatchEvent(new Event("input", { bubbles: true }));
  return "typed";
})()' "$TEXT" > /tmp/search.js
./js.sh /tmp/search.js; sleep 0.8

printf '(() => {
  const options = [...document.querySelectorAll("[role=option], [role=treeitem]")];
  const match = options.find(o => o.innerText.trim() === "%s");
  if (!match) return "NO MATCH: " + options.map(o => o.innerText.trim()).join(" | ");
  match.click();
  return "picked";
})()' "$TEXT" > /tmp/pick.js
./js.sh /tmp/pick.js
```

```bash
./pick.sh country "Sample Country"
```

Você deve ver `picked`. Se aparecer `NO MATCH`, a saída lista as opções reais, então dá para tentar de novo com o texto exato. O seletor `.cdk-overlay-pane` serve para camadas no estilo Angular Material. Para outras bibliotecas, abra a lista uma vez e inspecione a página para achar a classe da camada.

### 7.5 Adicione tags com Enter

Campos de habilidades ou palavras-chave costumam ser chips: você digita uma palavra e aperta Enter para virar tag. Um keydown de Enter sintético basta para a maioria:

```javascript
// tags.js
(() => {
  const el = document.getElementById('skills');
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  for (const tag of ['TypeScript', 'Python', 'SQL']) {
    set.call(el, tag);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, bubbles: true }));
  }
  return el.closest('[formelement], form').innerText;
})()
```

Leia o texto devolvido para confirmar que todas as tags aparecem.

### 7.6 Preencha seções repetíveis: Add, preencher, Save, verificar

Formação, experiência profissional e idiomas costumam ser listas. Cada entrada segue o mesmo loop pequeno:

1. Clique no botão **Add** daquela seção.
2. Liste os campos novos com `list-fields.js`. Eles só aparecem depois do Add.
3. Preencha com `fill.js` e `pick.sh`.
4. Clique em **Save** para essa entrada.
5. Leia o texto da seção para conferir se a entrada está lá.

Datas são a armadilha de sempre. Leia primeiro o `placeholder` do campo (por exemplo `mm/dd/yyyy`) e digite a data exatamente nesse formato. Se a visão em lista esconder um valor, por exemplo a data de início de um emprego atual, abra a entrada com Edit e releia os campos antes de confiar.

### 7.7 Confira todos os campos obrigatórios antes do Submit

A maioria das bibliotecas de formulário marca os campos com `ng-invalid`, `aria-invalid="true"` ou uma classe de erro. Liste os inválidos:

```javascript
// check.js
(() => [...document.querySelectorAll('.ng-invalid, [aria-invalid=true]')]
  .map(e => e.id || e.getAttribute('formelement') || e.name)
  .filter(Boolean)
  .join('\n') || 'all valid')()
```

O que você quer ver é `all valid`. Às vezes elementos de envolvimento aparecem mesmo com o input interno certo, então confira esses à mão uma vez.

### 7.8 O que o agente não consegue fazer por você

- **Anexar o arquivo.** Navegadores só abrem o seletor de arquivos com um gesto real do usuário. Um `click()` de JavaScript em um input de arquivo não faz nada, e é de propósito. Ou você anexa o arquivo uma vez, ou deixa o agente mandar um clique de mouse real, o que exige permissão de Acessibilidade para o seu terminal.
- **Contar com a Acessibilidade sempre ligada.** O macOS pode desligar a permissão de Acessibilidade do terminal, por exemplo depois de uma atualização. Aí os cliques reais não fazem nada, em silêncio, e o System Settings pode abrir sozinho. O caminho do JavaScript continua funcionando, porque usa Automation, não Acessibilidade.
- **Apertar o Submit final sem você.** Enviar costuma ser definitivo. Peça ao agente que pare com o formulário completo, olhe você mesmo e só então diga "submit". Um bom agente se recusa a enviar sozinho de qualquer forma.

### 7.9 De uma conversa para um loop

Quando o primeiro formulário está pronto, você tem `js.sh`, `fill.js`, `pick.sh`, `tags.js` e `check.js`, todos testados no formulário real. Para cada formulário seguinte, o trabalho vira um script curto: rode `list-fields.js`, rode `fill.js` com os valores daquele formulário, rode `pick.sh` para cada lista suspensa, rode `check.js` e pare para a sua revisão. Se o site salvou seu perfil, a maioria desses campos já vem preenchida e o loop do Passo 5 só clica.

## O que deu errado no começo

Eu não comecei com este script. A primeira tentativa usou automação por acessibilidade: ler a árvore de acessibilidade da janela e apertar elementos um a um. Funcionou para links e botões simples, e foi um sofrimento para o resto.

- **O seletor de arquivos não abria.** Navegadores só abrem o seletor de arquivos com um gesto real do usuário. Toques sintéticos de acessibilidade e o `click()` de JavaScript em um `input type=file` são ignorados de propósito. A solução para o primeiro envio foi um clique de mouse real, seguido de `Cmd+Shift+G` no painel de abrir do macOS para digitar o caminho do arquivo.
- **Caixas de autocompletar rejeitavam valores colados.** Definir o valor de um campo de texto direto mostrava o texto, mas o formulário dizia "Please enter an employer" ao clicar em Continue. Esses campos só aceitam teclas de verdade, porque o framework escuta eventos de entrada. Digitar o valor com eventos de teclado reais resolveu.
- **Um item de menu casou com a coisa errada.** Procurei uma opção de lista chamada "2024" no app inteiro. Ela casou com uma entrada do menu History do navegador, que carregou um artigo antigo na aba do formulário e jogou fora o formulário preenchido pela metade. Lição: sempre limite as buscas à página, ou trabalhe pelo DOM, nunca no app inteiro.
- **O usuário trocou de aba no meio da execução.** A primeira versão mirava "a aba ativa da janela da frente". Funcionou até eu mudar para outra aba. Achar a aba pela URL (Passo 2) resolveu de vez.

Quando o primeiro formulário foi feito à mão e o site salvou o perfil, o caminho do JavaScript levava cada formulário restante do início até a confirmação em menos de um minuto.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| O formulário pede upload de arquivo toda vez | `click()` não consegue abrir o seletor de arquivos | Envie uma vez à mão. A maioria dos sites mantém o arquivo no seu perfil para os formulários seguintes |
| A sessão expira no meio do lote | O título muda para uma página de login e nenhum botão casa | Entre de novo no navegador e rode só os itens `STUCK` |
| O texto do botão muda de página para página | `click()` devolve `none` e o loop trava | Passe uma lista de rótulos, ou compare com `startsWith` |
| O formulário abre em uma aba nova | `TAB` ainda aponta para a antiga | Abra a URL do formulário direto com `set URL`, como o script faz |
| Várias abas no mesmo domínio | `find_tab()` pega a última que vê | Feche as extras, ou compare com um prefixo de URL mais completo |
| Você muda de ideia no meio do lote | Os itens continuam em ordem | Mate o script, edite a lista e rode de novo. Os itens concluídos já estão em `results.jsonl` |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| `Executing JavaScript through AppleScript is turned off` | A chave de Developer está desligada | View > Developer > Allow JavaScript from Apple Events |
| `Not authorized to send Apple events to Comet` | O terminal não tem permissão de Automation | System Settings > Privacy & Security > Automation, e permita o seu terminal |
| O JavaScript não devolve nada | O código devolveu `undefined`, ou a página ainda estava carregando | Devolva uma string explicitamente e espere mais depois de abrir uma URL |
| `Expected end of line` do osascript | Uma aspa dupla ou barra invertida sem escape | Use aspas simples no JS e a função `js()` |
| Os cliques funcionam, mas o formulário diz que um campo está vazio | O campo ignora valores definidos por código | Digite esse campo uma vez com teclas reais, ou preencha à mão no primeiro formulário |
| O script clicou na aba errada | Mirou a aba ativa | Use `find_tab()` pela URL |
| Os cliques reais não fazem nada e o System Settings abre | O terminal perdeu a permissão de Acessibilidade | Ative de novo em Privacy & Security > Accessibility, ou anexe o arquivo você mesmo |
| `NO MATCH` do `pick.sh` | O texto da opção é diferente do que você digitou | Copie o texto exato das opções listadas |

## Segurança

- **Desligue a chave quando terminar.** "Allow JavaScript from Apple Events" deixa qualquer app do seu Mac que consiga enviar Apple events rodar código nas suas abas logadas. Deixe ligada só enquanto precisar.
- **Mantenha dados pessoais fora do script.** Deixe o perfil salvo no site guardar seu telefone, endereço e respostas. O script deve só clicar em botões, não carregar seus dados por aí.
- **Confirme antes do primeiro envio.** Enviar um formulário costuma ser definitivo. Revise o primeiro você mesmo e só então deixe o lote rodar.
- **Coloque um limite em todo loop.** O script para depois de 12 passos por item e em qualquer erro visível. Um loop fora de controle em um botão de envio é como você manda a mesma coisa dez vezes.
- **Respeite os termos do site.** Automatizar seus próprios envios repetitivos em velocidade humana é bem diferente de scraping ou envio em massa. Mantenha o ritmo lento e a lista pequena.

## Se você usa um agente de IA para isso

Um agente no seu terminal (Claude Code, Codex, Cursor) pode escrever e rodar este script para você. Passe os limites logo de início:

```text
I am signed in to forms.example.com in Comet. Write a Python script that uses osascript to:
find the tab on that domain by URL, run JavaScript in it with "execute ... javascript",
read document.title to know the step, click the visible button labelled Continue or Submit,
and record SUBMITTED only when the page says "has been submitted". Stop and report STUCK on any
error text. Cap each item at 12 steps. Do not type any personal data. Show me the first
review page before you submit anything, then run the rest from this list: <items>.
```

Duas coisas importam mais quando um agente roda isso. Primeiro, diga a ele para nunca buscar em menus do app inteiro, só na página. Segundo, rode o lote em segundo plano e peça que ele leia o `results.jsonl` quando você quiser saber do andamento, em vez de ficar olhando a tela.

## Perguntas frequentes

### O AppleScript consegue rodar JavaScript no Google Chrome?

Consegue. `tell application "Google Chrome" to execute tab 1 of window 1 javascript "document.title"` funciona assim que você ativa View > Developer > Allow JavaScript from Apple Events. O mesmo comando funciona no Comet, no Brave e no Microsoft Edge.

### Isso funciona no Safari?

O Safari tem o próprio comando, `do JavaScript "..." in document 1`, e precisa de Develop > Allow JavaScript from Apple Events. A busca de aba e o loop deste guia se adaptam com pequenas mudanças.

### Por que não usar Playwright ou Selenium?

Eles abrem um perfil de navegador separado, então você precisa fazer login de novo e pode esbarrar em verificações anti-bot. O AppleScript controla o navegador que você já usa, com a sua sessão de sempre, o que é mais simples para um lote pessoal curto.

### Um agente de IA consegue preencher um formulário pela primeira vez?

Consegue, campo por campo. Ele lista os campos com um trecho de JavaScript, preenche os de texto com o setter nativo e eventos de input, escolhe as opções das listas suspensas pela camada e para antes do Submit. Você anexa os arquivos e confirma o envio.

### O script consegue enviar arquivos?

Sozinho, não. Navegadores só abrem o seletor de arquivos com um gesto real do usuário. Envie o arquivo uma vez à mão, ou use um clique de mouse real e digite o caminho no painel de abrir.

### É seguro deixar "Allow JavaScript from Apple Events" ligado?

É mais seguro desligado. Enquanto está ligado, qualquer app que consiga enviar Apple events pode rodar JavaScript nas suas abas logadas. Ligue para o lote e desligue depois.

### Como sei que um envio realmente foi concluído?

Procure o texto de confirmação do site depois do último clique e depois confira a página de "meus envios" do próprio site. O script só registra SUBMITTED quando o texto de confirmação aparece.

## Próximos passos

- Se você quer que um agente chame um serviço sem navegador nenhum, veja [como dar a um agente de IA um script wrapper de API em vez de MCP](/blogs/ai-agent-api-wrapper-script-no-mcp).
- Para um caso real em que a API não tinha um recurso e um plano B no navegador cobriu a lacuna, leia [o plano B no navegador para o App Store Connect](/blogs/app-store-connect-api-iap-territories-browser-fallback).
- Para rodar uma tarefa repetitiva em horário agendado em vez de à mão, veja [a automação de e-mails diários com o Codex](/blogs/codex-daily-email-automation).

Se você quer mostrar esse tipo de automação para alguém, o [Subclip](subclip:inline-record-automation) consegue gravar a execução com zoom automático em cada clique.

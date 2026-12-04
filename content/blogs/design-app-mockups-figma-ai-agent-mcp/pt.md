---
title: Como criar mockups de app no Figma com um agente de IA (Talk to Figma MCP)
seoTitle: Mockups de app no Figma com um agente de IA (MCP)
description: Deixe o Claude Code criar mockups de iPhone no Figma com o Talk to Figma MCP: canais, seções, imagens, exports de checagem, subagentes e limites do plugin.
category: Servidores MCP
publishedAt: 2026-12-01T02:10:46+05:30
updatedAt: 2026-12-01T06:18:44+05:30
order: 110
readTime: 17 min
primaryKeyword: figma mcp claude code
keywords: [figma mcp claude code, talk to figma mcp, gerar mockups no figma com ia, design com figma mcp, claude code figma, figma mcp set_image_fill, figma mcp exportar imagem, mockup de onboarding de app com ia, limitações do figma mcp, agente de ia para design de ui no figma]
related: [figma-mcp-server-linux-vps-headless, how-to-create-app-store-screenshots-figma, claude-mcp-add-claude-code-scopes, generate-app-icon-codex-cli-figma]
subclipBlurb: O Subclip é o editor de vídeo com IA para o qual esses mockups foram criados, e o app de iPhone e o Viral Captions usam as telas que um agente montou no Figma.
rankizzBlurb: O Rankizz mostra se seus guias de Figma e de design com IA ranqueiam no Google e são citados pela busca com IA, com app web, API REST e servidor MCP.
---

Um agente de IA consegue desenhar telas de app de verdade no Figma: frames, textos, imagens e fluxos que você pode abrir, editar e passar para um desenvolvedor. Depois deste guia, você vai saber montar isso com o Claude Code e o servidor gratuito Talk to Figma MCP, como impedir que o agente bagunce um arquivo compartilhado, como ele confere o próprio trabalho e onde o plugin deixa de ajudar.

Escrevo a partir de dois trabalhos de design no arquivo do Figma dos meus apps de iPhone. O Claude Code montou o onboarding do AI Video Editor by Subclip e, depois, um subagente desenhou 16 telas do Viral Captions v2. Os dois passaram por várias rodadas de correções minhas, e essas correções foram a parte mais útil, então deixei todas aqui embaixo.

![A seção Viral Captions v2 no Figma, montada por um agente de IA: oito telas de onboarding na fileira de cima (boas-vindas, onde você posta, estilo de legenda, idioma falado, seu visual, login, paywall, pedido de acesso às Fotos) e o app principal na fileira de baixo (início, importar, editor de legendas, exportar no iPhone, render na nuvem e pronto), cada uma com uma legenda de uma linha em cima.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/viral-captions-v2-figma-section-20261201b.webp)

## Por que desenhar com um agente

- **Velocidade no trabalho chato.** Doze frames de iPhone consistentes, com texto, preços e estados reais, saíram de uma única execução de subagente, e não de um dia empurrando retângulos.
- **O design continua editável.** Diferente de um gerador de imagens, o resultado são camadas do Figma. Eu mesmo posso corrigir uma palavra ou trocar uma foto.
- **O agente conhece o código.** Ele leu os arquivos SwiftUI do app e a lista de preços antes de desenhar, então os mockups batiam com o que o app realmente fazia.
- **A revisão acontece onde eu já trabalho.** Cada opção, fluxo e rodada de ícones foi para o mesmo arquivo do Figma, e eu aprovava ou recusava ali antes de mexer no código.

O porém: o gosto do agente é genérico até você corrigir, e o plugin tem limites reais (fontes, efeitos, gerenciamento de arquivos). Conte com rodadas de revisão.

## Resposta rápida

1. Instale o servidor Talk to Figma MCP e o plugin do Figma ([meu fork gratuito](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin)), adicione o servidor ao Claude Code com `claude mcp add -s user` e rode o plugin num arquivo de design leve.
2. Passe ao agente o nome do canal do plugin e peça que ele faça `join_channel` primeiro.
3. Diga exatamente onde ele deve trabalhar: uma seção nova numa posição fixa, e quais seções existentes ele nunca pode mexer.
4. Deixe que ele monte os frames com `create_frame`, `create_text` e `set_image_fill` (que aceita um caminho de arquivo local), usando os assets reais que você indicar.
5. Faça com que ele exporte cada frame com `export_node_as_image` e olhe o PNG antes de reportar.
6. Revise no Figma, anote suas correções como regras e rode a próxima rodada.

## Onde rodei isso

| Item | Valor |
|---|---|
| Agente | Claude Code no macOS, mais subagentes para os trabalhos longos de design |
| Servidor MCP | Talk to Figma ([meu fork gratuito](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin) do [cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp), rodando com Bun), stdio, escopo de usuário |
| Figma | App desktop do Figma com o plugin rodando no arquivo |
| Arquivo | Um arquivo de design com uma seção por projeto, com cerca de 20.000 px de altura no fim |
| Frames | iPhone 393 x 852 |
| Assets | Logos de apps, miniaturas reais dos estilos de legenda, ícones de marcas renderizados em PNG |

## Passo 1: conecte o agente ao Figma

A configuração do Talk to Figma tem três partes: um servidor MCP que o agente inicia, um pequeno relay WebSocket e um plugin do Figma que executa os comandos dentro do arquivo aberto. O plugin mostra um nome de canal ao conectar, e o agente precisa entrar nesse canal antes de qualquer outra chamada.

```bash
claude mcp add -s user TalkToFigma -- bun run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
```

Depois, na sessão do agente:

```text
Join the Figma channel <channel-name>, then call get_document_info and tell me the
page name and the top-level sections. Don't change anything yet.
```

O nome do canal muda toda vez que você reabre o plugin. Se as chamadas começarem a falhar com `Request to Figma timed out` depois de reabrir o plugin, o agente ainda está no canal antigo. Passe o novo. Para os escopos e para conferir se o servidor carregou, veja [como adicionar um servidor MCP ao Claude Code](/blogs/claude-mcp-add-claude-code-scopes). Para rodar o Figma e o plugin num servidor 24 horas por dia, veja [a configuração headless do Figma MCP](/blogs/figma-mcp-server-linux-vps-headless).

## Passo 2: comece num arquivo leve, não num monte de templates

Minha primeira tentativa foi numa cópia de um arquivo da comunidade com mais de 500 templates de screenshots da App Store. O agente pediu os detalhes de um frame de template enorme com `get_node_info`, e o plugin travou. Depois disso até o `get_pages` dava timeout, e entrar de novo no canal não resolveu.

A solução foi um arquivo de design novo e vazio e reabrir o plugin. Daí em diante tudo ficou rápido. Duas lições:

- **Mantenha o arquivo de trabalho leve.** Instâncias aninhadas pesadas deixam as leituras tão lentas que o plugin trava. Copie só os frames de que você precisa.
- **Nunca deixe o agente ler nós grandes às cegas.** Peça `get_document_info` primeiro e depois `get_node_info` em nós pequenos e específicos.

O plugin também não cria nem renomeia arquivos. O agente abriu um arquivo novo controlando o app do Figma no meu Mac e, mais tarde, me pediu para renomear o arquivo na mão.

## Passo 3: dê ao agente uma seção e uma lista de proibidos

Num board compartilhado, a instrução mais importante é onde não mexer. Todo brief que passei depois do primeiro dia começava assim:

```text
Existing top-level content: do not edit or move any of it. NEVER move section
4:766 "App icon options". Put everything you make inside ONE new section named
"6 Viral Captions v2: onboarding and core flow", at about x=0, y=15400, below
everything else. Size it to fit. Coordinates inside the section are relative.
```

Essa regra veio de um incidente real. Um agente adicionou uma fileira de ícones à seção "App icon options", a seção cresceu por cima de outros frames e ele a moveu por código para abrir espaço. Depois eu a arrastei na mão para onde eu realmente queria e pedi ao Claude que lembrasse disso, o que virou uma regra salva na memória: **adicione fileiras dentro de uma seção que o usuário posicionou e só aumente a altura dela, nunca chame `move_node` nela**. Os agentes seguintes leram essa regra e redimensionaram a seção em vez de movê-la.

## Passo 4: monte com assets reais

O plugin cria frames, retângulos, textos e seções, define preenchimentos, contornos, raio de borda, auto layout e padding, e preenche um nó com uma imagem. Esse último ponto é o que faz os mockups parecerem de verdade. O `set_image_fill` aceita um caminho de arquivo local, então o agente pode colocar qualquer PNG ou JPG do disco:

```json
{ "nodeId": "<frame-id>", "imagePath": "/path/to/assets/preset-bold-clean.jpg" }
```

O subagente que desenhou o Viral Captions v2 montou cada tela assim:

1. `create_frame` para a tela de 393 x 852 dentro da seção.
2. `create_frame` ou `create_rectangle` filhos com `parentId`, para cards, botões e espaços de imagem.
3. `create_text` para cada rótulo, com texto real.
4. `set_image_fill` para fotos, logos e ícones.
5. `clone_node` numa tela pronta como ponto de partida da próxima, para manter margens e escala tipográfica consistentes.

**Ícones precisam ser imagens.** Não existe SF Symbols no Figma e o plugin não importa SVG. O subagente pegou logos de marcas no simple-icons e ícones de interface no Lucide (os dois com licença aberta), renderizou em PNG com Chrome headless e preencheu frames pequenos com eles. O G do Google e o logo da Apple nos botões de login foram feitos do mesmo jeito.

![Três telas de onboarding do Viral Captions v2 no arquivo do Figma: a tela de boas-vindas com três cards de estilos de legenda em 9:16, o logo do Subclip e o título "Captions people stop for."; a tela "Where do you post?" com uma grade compacta de duas colunas com os logos reais de TikTok, Instagram, Shorts, YouTube, LinkedIn, X, Facebook e Snapchat; e a tela "Pick your caption style" com seis miniaturas reais de estilos como Bold Clean, Spotlight e Kinetic Yellow.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/vc2-onboarding-screens-20261201.webp)

## Passo 5: faça o agente conferir os próprios frames

O resultado das ferramentas só diz que um nó foi criado. Não diz se ele ficou certo. Todo brief meu termina com esta regra:

```text
After building, export each frame with export_node_as_image (scale about 0.5),
look at the PNG, and fix overlaps, cut-off text and spacing before you report.
```

Isso pegou problemas reais. Na primeira tela do editor, o export mostrou os rótulos da bandeja de ferramentas colados no indicador de início e uma faixa de texto queimado no pé do frame do vídeo. Em outra passada, uma tela tinha perdido em silêncio os filhos da barra de chips e do teclado, e só o export mostrou os contêineres vazios. O agente refez tudo.

Uma esquisitice do Figma que vale conhecer: depois de um novo `set_image_fill` no mesmo nó, o Figma continuou renderizando a imagem antiga, embora o plugin informasse um hash de imagem novo. Outro nó com o mesmo hash mostrava a nova. O que resolveu foi preencher um retângulo novo, colocá-lo no mesmo índice de camada e apagar o velho.

## Passo 6: desenhe os fluxos como um board com ramificações

Para o onboarding, uma fileira de telas não basta. Eu queria ver o que acontece depois de cada escolha. Conectores de verdade só existem no FigJam, então o `set_default_connector` falhou com "No connector found in the current page". O agente desenhou as setas como frames finos de 4 px com rótulos de texto para cada escolha ("Subclip AI", "Claude / ChatGPT", "Own API key", "Not now").

![Diagrama no Figma do onboarding do AI Video Editor como um fluxo com ramificações: boas-vindas, o que você vai criar, permissões e "How should AI edit for you?" numa fileira, e depois três ramos com rótulo. Subclip AI vai direto para a tela inicial; Claude ou ChatGPT vai para uma tela de conexão, a tela do pass, o login e um código por e-mail; a chave de API própria vai para uma tela de chave e depois para o início. O campo de e-mail está desfocado.](https://cdn.prosamik.com/blogs/design-app-mockups-figma-ai-agent-mcp/onboarding-branching-flow-20261201b.webp)

A primeira versão tinha a palavra "arrow" flutuando em cima de cada linha. O Figma mostra o nome do frame no canvas, e todo frame de seta se chamava "arrow". Deixar esses nomes em branco limpou o board.

O board também mudou o produto. Vendo os ramos, percebi que o login não devia vir logo depois das permissões, e que escolher o Subclip AI devia levar direto para o editor, com as telas do pass e do e-mail só no primeiro envio de prompt. É uma decisão que eu não teria tomado olhando uma lista de telas.

## Camadas editáveis ou telas renderizadas

Numa hora pedi 24 telas nos temas escuro e claro. Montar umas 2.000 camadas por chamadas do plugin não era viável, então o agente construiu as telas num kit HTML, renderizou em PNG com Chrome headless e colocou como preenchimento de imagem. Foi rápido, mas os frames eram imagens chapadas.

| Abordagem | Boa para | Fraca em |
|---|---|---|
| Camadas editáveis pelo plugin | Telas finais que você vai ajustar no Figma, handoff | Lenta para dezenas de telas complexas; fontes e efeitos limitados |
| Kit HTML renderizado em PNG e colocado no Figma | Muitas telas, dois temas a partir de um token de cor, exploração rápida | Não dá para editar uma palavra no Figma; você muda o HTML e renderiza de novo |

Minha regra hoje: exploro com telas renderizadas e depois monto a direção escolhida em camadas editáveis.

## Minhas correções, viradas regras

Estas são as correções que passei nos dois trabalhos. Hoje elas estão em todo brief de design que escrevo, porque os agentes repetem esses erros.

| O que o agente fez | O que eu disse | A regra |
|---|---|---|
| Usou frames de mim no vídeo de teste como "criador" em todos os frames | Não use minha imagem | Nada de fotos pessoais. Use assets reais do produto ou pessoas com licença clara ou geradas |
| Trocou por fotos de banco de imagens genéricas e depois por avatares gerados | Use as miniaturas reais dos nossos estilos de legenda | Dê preferência aos assets do próprio produto; eles mostram o recurso de verdade |
| Desenhou os logos das plataformas como glifos simples | Os logos estão errados, design ruim | Use marcas reais renderizadas como imagem |
| Escreveu rótulos do tipo "Subclip AI · Claude · Own key" | Tire os pontos entre as palavras, parece gerado por IA | Sem separador de ponto médio; use quebras de linha, vírgulas ou chips separados |
| Espalhou o seletor de plataformas numa lista comprida | Deixe compacto no geral | Grades de duas colunas e espaçamento curto nos seletores |
| Mostrou um selo do pass já na primeira tela | Não mostre o pass na porta de entrada | Nada de paywall nem login antes de o usuário ter feito alguma coisa |
| Usou um logo provisório | Use o logo certo do Subclip | Só arquivos de logo reais |

O subagente aplicou o último lote varrendo os 176 nós de texto atrás de pontos médios, trocando todo preenchimento de imagem que usava fotos minhas e reexportando cada frame. Ele também reportou as próprias decisões de julgamento ("Recommended" no Pass de 30 dias, números de exemplo inventados como "260 credits"), o que acelerou a revisão.

## Limites do plugin

| Limite | O que acontece | Como contornar |
|---|---|---|
| Fontes | Tudo saiu em Inter; o plugin não conseguiu escolher outra família | Mostrar fontes especiais por imagens (as miniaturas dos estilos traziam as serifadas) |
| Gradientes, blur, rotação | Não estão disponíveis nas ferramentas | Preenchimentos chapados, ou renderizar o efeito em PNG |
| Raio por canto | Não é suportado nesta versão do plugin | Raio uniforme; deixar um frame pai recortar os cantos |
| Conectores | Só no FigJam | Frames finos como linhas, rótulos de texto, nomes de frame em branco |
| Arquivos | Não cria nem renomeia arquivos | Fazer na mão, ou controlar o app do Figma |
| Arquivos pesados | Leituras grandes com `get_node_info` podem travar o plugin | Trabalhar num arquivo leve; reabrir o plugin e entrar de novo |
| Importar SVG | Não | Renderizar o SVG em PNG e usar `set_image_fill` |

## Use um subagente para trabalhos longos de design

O design do Viral Captions v2 rodou num subagente enquanto eu trabalhava no código de login na sessão principal. Assim, centenas de chamadas ao Figma ficaram fora do meu contexto principal. As correções chegavam no meio da execução como mensagens, e ele as aplicava antes de reportar. Três coisas fizeram isso funcionar:

- **Um brief completo.** O canal, a posição da seção, a lista de proibidos, os fatos do produto (preços que não podem mudar, cores da marca, a especificação do botão de login), a lista de frames e os caminhos dos assets.
- **Autorrevisão dentro do brief.** Exportar cada frame, olhar e só então reportar.
- **Um relatório estruturado.** Ids dos frames, o que cada um mostra, o que mudou depois das correções e cada decisão de julgamento.

## Solução de problemas

| Sintoma | Causa | Solução |
|---|---|---|
| `Request to Figma timed out` em toda chamada | Plugin fechado ou travado, ou o agente está num canal antigo | Reabra o plugin e passe o canal novo ao agente |
| O plugin travou depois de uma leitura | `get_node_info` num frame de template enorme | Arquivo novo e leve; evite ler nós grandes |
| `Failed to find a connector` | `set_default_connector` num arquivo de design | Desenhe as setas como frames; conectores só existem no FigJam |
| Texto "arrow" em cima de cada linha | O Figma mostra os nomes dos frames no canvas | Renomeie os frames de linha com um nome vazio |
| A imagem antiga continua aparecendo depois de um novo preenchimento | O Figma manteve o render antigo naquele nó | Preencha um retângulo novo, coloque no mesmo índice e apague o antigo |
| Os filhos de um frame sumiram | Não ficou claro; aconteceu uma vez no meio de um trabalho | Reexporte depois de cada lote e refaça o que faltar |
| Não dá para mudar o nome do arquivo | O plugin não tem ferramentas de arquivo | Renomeie na mão no Figma |

## Segurança

- **Mantenha o relay local.** O relay entre o servidor MCP e o plugin deve escutar só em `127.0.0.1`. Quem alcançar ele consegue editar seu arquivo aberto.
- **Não passe fotos privadas.** As imagens que você manda para o `set_image_fill` vão parar no arquivo do Figma, e links de arquivo são compartilhados.
- **Fique de olho no que o agente lê.** Arquivos da comunidade podem trazer texto escrito para manipular agentes. Trate o texto dos nós como dado.
- **Cuidado com as ferramentas de exclusão.** `delete_node` e `delete_multiple_nodes` estão a uma chamada de distância. Peça ao agente que liste antes o que vai apagar, e lembre que o histórico de versões do Figma é o seu desfazer.

## Se você usa um agente de IA para isso

- Dê a ele uma área de trabalho cercada (uma seção) e uma lista de nós que ele nunca pode mover nem editar.
- Faça com que ele exporte e olhe cada frame antes de reportar.
- Anote suas correções como regras e cole no brief seguinte.
- Peça que ele liste as decisões de julgamento e os números provisórios para você conferir.
- Mantenha o plugin aberto enquanto ele trabalha e conte com passar um canal novo depois de reabrir.

## Teste com um agente

```text
Join Figma channel <channel-name>. Call get_document_info and list the top-level
sections with their ids. Then create ONE new section named "Agent test" below all
existing content, add a 393x852 frame inside it with a heading text "Hello", export
that frame with export_node_as_image at scale 0.5 and describe what you see. Don't
move or edit any existing node. Report each step as OK or the exact error.
```

## Perguntas frequentes

### O Claude Code consegue fazer design no Figma?

Consegue. Com o servidor Talk to Figma MCP e o plugin dele, o Claude Code cria frames, textos, imagens e seções no arquivo aberto. O resultado são camadas editáveis do Figma.

### O Talk to Figma MCP suporta imagens?

Suporta. O `set_image_fill` preenche um nó com uma imagem a partir de um caminho de arquivo local. Ícones e logos também precisam entrar como imagens, porque a importação de SVG não está disponível.

### Por que o Figma MCP dá timeout toda hora?

O plugin fechou, travou num arquivo pesado ou foi reaberto com um nome de canal novo. Reabra o plugin num arquivo leve e passe o novo canal ao agente.

### Um agente de IA consegue desenhar setas de fluxo num arquivo de design do Figma?

Não como conectores de verdade; esses só existem no FigJam. Desenhe as linhas como frames finos com rótulos de texto e deixe os nomes dos frames em branco para o Figma não imprimi-los no canvas.

### Quais fontes o Figma MCP pode usar?

Nos meus testes, só a Inter. O plugin não conseguiu escolher uma família de fonte, então os estilos que pediam outras fontes foram mostrados por imagens.

### Como impedir que um agente de IA mova o layout do meu Figma?

Dê a ele uma única seção nova para trabalhar e liste os nós que ele nunca pode mover. Peça que ele aumente a altura de uma seção em vez de reposicioná-la.

## Próximos passos

Para o lado dos ícones do mesmo arquivo do Figma, leia [como gerar opções de ícone de app com o Codex CLI e revisar no Figma](/blogs/generate-app-icon-codex-cli-figma). Para rodar o Figma para agentes num servidor, veja [o guia do servidor Figma MCP headless](/blogs/figma-mcp-server-linux-vps-headless), e para as imagens da loja, [criar screenshots da App Store no Figma](/blogs/how-to-create-app-store-screenshots-figma). As telas daqui são para os apps de iPhone do [Subclip](subclip:inline-figma-mockups).

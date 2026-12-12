import type { ProjectTranslation } from '../types';

export const projectsPt: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "App web, extensão para Chrome e Safari",
        description: "SEO, busca com IA, descoberta em redes sociais e analytics a preço acessível em um só espaço de trabalho",
        problem: [
            "Enquanto construía o Subclip, testei vários métodos de marketing, e o SEO se destacou porque trazia resultados que se acumulam com o tempo. O problema é que ferramentas de SEO como Ahrefs e Semrush são caras para iniciantes, e fica difícil justificar o retorno sobre o investimento quando alguém está só começando.",
            "Além disso, a busca não se limita mais aos rankings na web. As pessoas precisam entender citações e visibilidade em IA em listicles, Reddit, YouTube e LinkedIn, e ao mesmo tempo acompanhar o Google Search Console, o Bing Webmaster e o Google Analytics. Essas ferramentas e plataformas costumam ficar espalhadas em dashboards separados.",
        ],
        motivation: [
            "Eu queria preencher essa lacuna para indie hackers, fundadores solo e empreendedores individuais que precisam de pesquisa útil antes de terem recursos para arriscar uma assinatura de software cara. O Rankizz reúne dados de vários provedores de IA e plataformas de busca em um só lugar, para que os usuários entendam onde estão visíveis e onde precisam melhorar.",
            "Também queria que o Rankizz combinasse com o jeito que as pessoas constroem hoje. Em vez de obrigar todo mundo a viver dentro de mais um dashboard, o produto oferece acesso via API REST e MCP para que os usuários criem fluxos de trabalho próprios e conectem os dados de SEO e de busca com IA aos seus próprios agentes.",
        ],
        mistakes: [
            "O escopo é bem maior que o de uma ferramenta tradicional de pesquisa de palavras-chave. Juntar busca na web, citações em IA, descoberta em redes sociais, analytics, APIs, acesso via MCP e uma extensão de navegador significa que cada parte precisa de limites claros e de um fluxo de trabalho útil, em vez de virar mais uma coleção de relatórios desconectados.",
        ],
        learnings: [
            "O Rankizz reforçou para mim que a visibilidade hoje é distribuída. Ranquear no Google é só uma parte de ser descoberto; ser citado por sistemas de IA e aparecer nas plataformas com as quais esses sistemas aprendem pode importar tanto quanto.",
            "O produto também me fez pensar mais a fundo na diferença entre coletar dados e torná-los acionáveis. Um dashboard em comum é útil quando ajuda alguém a decidir o que pesquisar, publicar, monitorar ou automatizar em seguida.",
        ],
        achievements: [
            "O Rankizz reúne rankings na web, citações em IA, pesquisa de listicles, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster e Google Analytics em um espaço de trabalho comum para quem quer uma alternativa mais acessível às ferramentas de SEO corporativas e caras.",
            "A extensão para Chrome gratuita permite salvar sites de concorrentes e de inspiração para pesquisar SEO depois. Dependendo da preferência de cada usuário, esses itens salvos podem sincronizar com o banco de dados do Rankizz ou ficar só no dispositivo.",
            "O Rankizz está disponível como app web com acesso via API REST e MCP, o que permite usar a mesma pesquisa dentro de fluxos de trabalho próprios e automações com agentes.",
        ],
        storyLinkLabels: ["Extensão para Chrome"],
    },
    subclip: {
        type: "App web, macOS, iOS e Windows",
        description: "Editor de vídeo com IA para legendas, dublagem, transcrição e tradução",
        problem: [
            "Eu gravava um vídeo por dia para o meu canal do YouTube, e a edição virou a parte mais difícil. Colocar legendas tomava tempo, e eu não encontrava uma ferramenta que me deixasse gerá-las sem limites. Naquela época eu já sabia criar apps, então pareceu um problema que valia a pena resolver. O Subclip.app começou como minha primeira tentativa de verdade de um aplicativo desktop com Electron.",
        ],
        motivation: [
            "Eu queria criar um produto desktop que as pessoas pudessem comprar uma vez e continuar usando. Um app local também significava que os criadores podiam manter seus vídeos e edições nas próprias máquinas, em vez de subir tudo para outro serviço.",
        ],
        mistakes: [
            "O Subclip.app é o projeto em que estou há mais tempo, então a lista de erros é longa. Esperei demais dele antes de fazer pesquisa de mercado suficiente. Também comecei sem uma estratégia de distribuição clara, o que me deixou com uma taxa de conversão ruim mesmo depois de colocar uma quantidade enorme de trabalho no produto.",
            "O maior erro foi esperar que um único projeto mudasse minha vida financeiramente. Essa expectativa fazia cada fase lenta parecer pior e me empurrou para experimentos demais antes de eu entender qual parte do produto ou do marketing realmente precisava de atenção.",
        ],
        learnings: [
            "Este projeto me ensinou mais sobre distribuição do que qualquer coisa que eu tinha construído antes. Aprendi como é, para mim, construir em público, como postar no Reddit sem tratar cada post como propaganda e como SEO e SEO técnico funcionam na prática.",
            "Continuei pivotando o produto em vez de limitá-lo à primeira versão desktop. Cada pivô trouxe lições técnicas e de negócio. Ainda tem muita coisa que quero documentar, mas a lição principal é que construir o produto e encontrar um jeito repetível de vendê-lo são dois trabalhos diferentes.",
        ],
        achievements: [
            "O Subclip.app virou minha primeira startup completa e o projeto com que fiquei por mais tempo. Até agora ele fez mais de $1,100 em receita total. É um número grande para mim, mesmo que o negócio ainda não dê lucro, porque gastei bastante com experimentos e aprendizado.",
            "O produto também gerou receita recorrente. Meu objetivo agora é deixá-lo autossustentável e, com o tempo, lucrativo. Não sei se isso vai levar alguns meses ou mais um ano, mas é para isso que estou trabalhando.",
        ],
        storyLinkLabels: ["Canal do YouTube"],
    },
    "vm-mcp-test-lab": {
        type: "Guias e configuração",
        description: "Deixar um agente de IA no meu Mac controlar máquinas virtuais com Windows, Linux e macOS para testar apps desktop",
        problem: [
            "Eu desenvolvo em um Mac, mas os apps que lanço também precisam funcionar no Windows e no Linux. Testar na mão significava ligar uma VM, clicar de novo pelo mesmo fluxo e torcer para lembrar de cada passo. Eu queria que um agente de IA no meu Mac fizesse esses cliques por mim dentro de uma máquina virtual.",
        ],
        motivation: [
            "Servidores MCP podem dar a um agente uma tela, um mouse e um teclado. Se um deles roda dentro de uma máquina virtual no UTM e o agente se conecta a ele pela rede, o agente consegue abrir um app, seguir um roteiro de teste e relatar o que viu. Comecei pelo Windows porque era a lacuna nos meus próprios testes e depois pesquisei os equivalentes para Linux e macOS.",
            "Também estou documentando tudo como uma série de guias, com os comandos exatos e os erros que encontrei, porque quase tudo o que achei estava espalhado em threads de issues. O guia do servidor MCP para Windows é o ponto de partida, e cada guia também tem uma versão em Markdown para que outros agentes possam lê-lo.",
        ],
        mistakes: [
            "Eu achei que a instalação seria um comando só. A versão padrão do Python tentou compilar pacotes a partir do código-fonte no Windows ARM e falhou, depois um segundo pacote falhou por falta do linker de C++. Fixar o Python 3.12 e pular a compilação a partir do código-fonte de uma dependência resolveu, mas levei mais ou menos uma hora de builds com falha para descobrir isso.",
            "Também tentei entrar por SSH na VM do Windows e descobri que o recurso OpenSSH Server não estava instalado e o download dele ficou parado numa barra de progresso por muito tempo. Eu devia ter verificado se o Windows conseguia acessar o Windows Update antes de culpar o comando.",
        ],
        learnings: [
            "Rodar o servidor MCP como uma tarefa agendada que inicia no login é o que transforma isso de uma demo em algo em que posso confiar. Antes disso, todo o setup dependia de uma janela do PowerShell continuar aberta.",
            "Um agente com controle de um desktop é tão poderoso quanto parece. O servidor que eu rodei não tem autenticação, então a rede é a única proteção. Os guias dizem para manter a VM na rede compartilhada do UTM, tirar um snapshot antes de cada teste, usar uma conta descartável e nunca encaminhar a porta.",
        ],
        achievements: [
            "O setup no Windows funciona de ponta a ponta: uma VM com Windows 11 no meu Mac roda um servidor MCP para Windows no login, e o Mac consegue acessar o endpoint MCP dela pela rede local.",
            "Os guias de Linux e macOS foram pesquisados a partir da documentação oficial, e eu deixo isso claro em cada um; ainda não rodei esses setups. Os guias cobrem o servidor MCP para Windows, o servidor MCP para Linux, o servidor MCP para macOS, UTM e automação de testes em máquinas virtuais, SSH, RDP e VNC versus RDP.",
        ],
        storyLinkLabels: ["guia do servidor MCP para Windows", "servidor MCP para Linux", "servidor MCP para macOS"],
    },
    "track-bad-habits": {
        type: "App para iOS",
        description: "Registre recaídas, entenda seus gatilhos e mantenha a responsabilidade com sequências e widgets",
        problem: [
            "O Consistent Tracker me ajudou a ver o trabalho que eu fazia com regularidade. Eu queria o tipo oposto de ferramenta para os hábitos que estava tentando largar. A ideia era registrar os maus hábitos com honestidade e usar a responsabilidade para tornar esses padrões mais difíceis de ignorar.",
        ],
        motivation: [
            "Eu já tinha um jeito de acompanhar a constância positiva, então criar o Track Bad Habits pareceu o próximo passo. Desta vez eu não queria mais um app web. Queria construir um aplicativo nativo para iOS em Swift e usar o projeto para aprender como um app da Apple funciona, do desenvolvimento ao lançamento.",
        ],
        mistakes: [
            "O FreeScreenshot foi meu primeiro app para macOS, e eu não queria repetir os mesmos erros no iOS. Passei um tempo aprendendo SwiftUI e entendendo a estrutura do app antes de pedir ajuda à IA para construí-lo.",
            "Mesmo assim, deixei o backend mais complicado do que precisava. Coloquei um paywall e usei Supabase com PostgreSQL, quando um setup mais simples e local-first talvez bastasse para a primeira versão.",
        ],
        learnings: [
            "O maior aprendizado foi o processo de lançamento. Aprendi como o App Store Connect funciona, como preparar um build para revisão e o que é preciso para ter um app de iOS aprovado. O processo tem muitas etapas, mas consegui passar por todas elas.",
        ],
        achievements: [
            "O Track Bad Habits foi o primeiro app de qualquer tipo que eu lancei oficialmente em uma loja de apps. Eu já tinha feito apps Android antes, mas nunca publiquei nenhum na Play Store. Ver um app do meu próprio celular ficar disponível para outras pessoas pela App Store foi uma conquista de verdade.",
        ],
    },
    mapyourideas: {
        type: "App web",
        description: "App de brainstorming e mapas mentais com IA",
        problem: [
            "Depois de construir várias ferramentas conectadas, eu queria um lugar onde pudesse mapear o que queria fazer, o que não queria fazer e como as diferentes ideias se relacionavam. Não encontrava um fluxo de trabalho que combinasse com o jeito que minha cabeça pula de uma ideia para outra.",
        ],
        motivation: [
            "Eu queria construir algo parecido com o Miro, mas com a IA fazendo mais do trabalho. A IA ajudaria a criar o grafo, dar forma ao fluxo e transformar um pensamento solto em algo estruturado. O mapyourideas.com foi meu primeiro produto com IA integrada direto na experiência principal.",
        ],
        mistakes: [
            "Como era meu primeiro produto com IA, cometi vários erros de iniciante. Construí tudo em cima de WebSockets mesmo sem precisar deles e depois descobri que essa abordagem não combinava com um deploy serverless na Vercel. Também não sabia que os provedores de IA já suportavam streaming, então deixei o fluxo de respostas muito mais difícil do que precisava.",
            "Construí algo próximo de um AI SDK meu antes de entender as opções que já existiam. Eu também era novo no React Flow, o que levou a algumas gambiarras bagunçadas. Quando coloquei o produto à venda, estava aprendendo o processo de pagamento e de listagem ao mesmo tempo, incluindo como usar o Creem como provedor de pagamento.",
        ],
        learnings: [
            "A execução técnica foi difícil, mas a lição mais importante veio da distribuição. Eu tive mais coragem quando lancei este produto. Postei sobre ele no Threads, que eu nunca tinha tratado como canal de vendas, e esse post me trouxe um cliente.",
            "O posicionamento fez mais do que um pitch genérico de mapa mental teria feito. Em vez de dizer que eu tinha criado mais uma ferramenta de fluxogramas, descrevi o produto como uma combinação de Google Docs, ChatGPT e Miro. Um mapa podia virar um documento, e a IA ajudava a dar forma aos dois. Essa explicação conectou com pelo menos uma pessoa, e acredito que poderia ter virado um negócio de verdade se eu tivesse continuado.",
        ],
        achievements: [
            "O mapyourideas.com me deu minha primeira venda de software. O cliente ficou por quatro meses. Ganhei uns $36 no total e recebi cerca de $28 depois das taxas. Um usuário pagante não fez disso um negócio lucrativo, mas provou que alguém estava disposto a pagar por uma ideia que eu tinha construído.",
            "Mesmo depois que desliguei o backend e o frontend, as pessoas continuaram visitando o site e me mandando e-mail. Na época eu não entendia o potencial do SEO, então nunca apostei mais nele. Olhando para trás, o posicionamento e o interesse contínuo mostraram que a ideia tinha mais potencial do que eu reconheci.",
        ],
    },
    freescreenshot: {
        type: "App para macOS",
        description: "Adicione fundos bonitos e coloridos às suas capturas de tela no Mac",
        problem: [
            "Enquanto construía o Consistent Tracker, eu queria compartilhar capturas de tela do produto. Percebi que muita gente usava ferramentas separadas para colocar fundos coloridos e deixar as capturas mais fáceis de compartilhar. Decidi construir essa ferramenta para mim em vez de adicionar mais um serviço ao meu fluxo de trabalho.",
        ],
        motivation: [
            "O FreeScreenshot foi principalmente um projeto de aprendizado. Eu queria descobrir se conseguia construir um aplicativo para macOS com a ajuda da IA. Foi meu primeiro app para macOS, e eu errei de muitas formas enquanto descobria como fazer.",
        ],
        mistakes: [
            "Eu tinha experiência com Android e desenvolvimento web, mas quase nenhuma com desenvolvimento nativo para macOS. Entrei no projeto sem entender Swift, assinatura de apps, empacotamento ou como um app de Mac deveria ser estruturado. Isso deixou até decisões pequenas mais difíceis do que precisavam ser.",
        ],
        learnings: [
            "O produto em si era simples, então passei mais tempo aprendendo distribuição. Eu postei no Reddit com um título direto que o posicionava como alternativa a uma ferramenta de captura de tela que já existia. As pessoas já conheciam o produto antigo, então entenderam na hora o que o meu fazia e quiseram testar a alternativa open source.",
            "Esse lançamento me ensinou que a distribuição pode importar mais do que a complexidade técnica. Um MVP minúsculo ainda pode chamar atenção se as pessoas entenderem rápido o problema e o posicionamento.",
        ],
        achievements: [
            "Construí um aplicativo para macOS que funciona e aprendi notarização, assinatura de código e as diferenças entre builds para Macs com Intel e com Apple Silicon.",
            "O post no Reddit teve mais de 20,000 visitas, e o vídeo no YouTube teve cerca de 200 a 300 visualizações. Também vi conversões. Se eu tivesse cobrado pelo app, algumas pessoas talvez tivessem comprado, mas meu objetivo na época era lançar a ideia, testar a reação e aprender. Essa parte funcionou melhor do que eu esperava.",
        ],
        storyLinkLabels: ["postei no Reddit"],
    },
    githubme: {
        type: "App web",
        description: "Transforme qualquer README do GitHub em um artigo fácil de ler",
        problem: [
            "Eu estava quase terminando o prosamik.com quando esbarrei na pergunta de como ia publicar os posts do blog. Eu já tinha trabalhado em uma empresa de WordPress, então entendia o que um CMS fazia, mas não sabia que ferramentas como o Payload CMS já funcionavam bem com Next.js. Na época, construir meu próprio CMS pareceu a solução óbvia.",
            "Eu não queria construir e manter um backend completo só para guardar artigos. Também queria controle de versão para cada post. O GitHub já cuidava do armazenamento e do histórico de versões com arquivos README e Markdown, então usei o GitHub como CMS e renderizei esses arquivos dentro da interface do prosamik.com.",
        ],
        motivation: [
            "Quando a ideia funcionou no meu portfólio, quis torná-la útil para qualquer pessoa com um README público no GitHub, mas sem site pessoal. A regra era simples: trocar github.com por githubme.com na URL de um repositório ou de um Markdown, e o mesmo conteúdo abria como uma página de leitura mais limpa.",
        ],
        mistakes: [
            "Meu primeiro erro foi não pesquisar as opções de CMS que já existiam para Next.js. O Payload CMS e outras ferramentas mantidas já resolviam o problema de publicação. Eu parti direto para a construção porque a ideia parecia empolgante.",
            "Também presumi que muita gente queria deixar páginas de README mais bonitas, sem validar essa demanda. Foi uma decisão de produto impulsiva, e construí a solução antes de verificar se usuários suficientes se importavam com o problema.",
        ],
        learnings: [
            "O githubme.com me ensinou a construir uma landing page muito melhor do que meus trabalhos anteriores. No lado técnico, aprendi como o conteúdo e as APIs do GitHub funcionavam, como conectar o frontend e o backend diretamente e como fazer proxy de requisições quando o navegador não conseguia chamar uma fonte como esperado.",
            "O projeto tinha mais lógica de parsing e renderização por trás do que o simples truque da URL sugeria. Fiquei melhor em construir, mas ainda estava mais focado na implementação do que na distribuição ou em entender o que os usuários queriam.",
        ],
        achievements: [
            "O produto final conseguia renderizar um README pelo meu próprio domínio, identificando o repositório e o arquivo Markdown a partir da URL. Ele também suportava vídeos incorporados do YouTube, que as páginas de README do GitHub não renderizam diretamente.",
            "Um desenvolvedor podia usar o githubme.com como landing page pública de um projeto sem construir um site separado. Essa foi a parte mais útil do experimento, mesmo que eu não tenha transformado isso em um negócio maior.",
        ],
    },
    "consistency-tracker": {
        type: "App web",
        description: "Acompanhe sua constância no GitHub, Twitter, Instagram e YouTube",
        problem: [
            "Quando trabalho com regularidade mas não vejo resultados imediatos, é fácil sentir que o esforço não está levando a lugar nenhum. O GitHub já me dava um gráfico de contribuições para programação, mas eu não tinha nada parecido para postar vídeos no YouTube ou manter a constância no Twitter e em outras plataformas.",
            "Eu queria uma visão pública desse esforço. Se eu visse os dias se somando, achei que seria mais fácil continuar motivado mesmo antes de os resultados chegarem.",
        ],
        motivation: [
            "Não encontrei exatamente o tracker que eu queria, então construí o Consistent Tracker. Eu acreditava que a mesma ideia podia ajudar indie hackers e criadores de vídeo que quisessem um registro visível do trabalho que faziam todo dia.",
        ],
        mistakes: [
            "Construí a ferramenta principalmente para mim e parei antes de deixá-la pronta para produção para outros usuários. Publiquei uma landing page, e o Google começou a ranqueá-la para buscas como consistency tracker, mas não havia um produto completo por trás dessa demanda.",
            "Como nunca terminei a experiência de produção, não consegui saber se o tráfego de busca teria virado usuários ou vendas.",
        ],
        learnings: [
            "Acompanhar a atividade pública em várias plataformas foi mais difícil do que eu esperava. Algumas plataformas não expunham dados suficientes sem autenticação da conta. Eu ainda não entendia as ferramentas de scraping que poderia usar para contas públicas, e os dados de contas privadas exigiam uma conexão adequada e um painel para o usuário.",
            "O YouTube me ensinou uma lição bem útil sobre datas e fusos horários. Eu morava no fuso IST, o servidor rodava nos Estados Unidos e partes do tracker calculavam a atividade em UTC. Um post perto da meia-noite podia aparecer no dia errado, a menos que eu salvasse e mostrasse as datas no horário local do usuário.",
        ],
        achievements: [
            "Usei o Consistent Tracker para registrar 180 dias postando vídeos no YouTube. Algumas plataformas já tinham suas próprias visões no estilo de contribuições, mas eu mesmo construí o tracker do YouTube, conferi todo dia e mantive a sequência.",
            "Ver o registro final fez o esforço parecer real. O projeto fez o que eu precisava originalmente, mesmo que eu não tenha terminado de transformá-lo em um produto para todo mundo.",
        ],
    },
    "tweet-copier": {
        type: "Extensão para Chrome",
        description: "Salve tweets e threads com um clique em formato de texto para análise e inspiração",
        problem: [
            "Eu salvava inspiração do Twitter com frequência, mas selecionar e copiar um tweet inteiro com o mouse era chato. As threads estavam em alta na época, e copiar uma thread inteira deixava o processo ainda mais cansativo.",
        ],
        motivation: [
            "Eu nunca tinha criado uma extensão para Chrome. As ferramentas de IA já estavam boas o bastante para ajudar, e eu já usava o Cursor, então decidi fazer uma extensão pequena que adicionava um botão de copiar direto no Twitter. Ela copiava um tweet ou juntava uma thread completa em um formato de texto reutilizável.",
        ],
        mistakes: [
            "Construí a extensão com HTML, CSS e JavaScript puros. Funcionou, mas eu queria ter usado um framework como o Plasmo. O projeto teria me ensinado um fluxo de trabalho de extensões mais fácil de manter, em vez de só as peças de mais baixo nível.",
        ],
        learnings: [
            "Aprendi como as extensões do Chrome são estruturadas, como elas interagem com um site que já existe e como depurar código que roda dentro da interface de outro produto. No fim, eu sabia que conseguia construir uma extensão de navegador útil com a ajuda da IA.",
        ],
        achievements: [
            "Terminei e publiquei o código no GitHub. Não publiquei o Tweet Copier na Chrome Web Store porque exigia uma taxa de desenvolvedor. Olhando para trás, pagar a taxa talvez tivesse valido a pena, principalmente porque pretendo construir mais extensões.",
            "O projeto também me deu mais um repositório para manter direito e uma base funcional que eu podia reaproveitar em futuras ideias de extensões de navegador.",
        ],
    },
    onlinedb: {
        type: "App web",
        description: "Conecte bancos de dados em localhost ou serverless para ver e editar dados com facilidade",
        problem: [
            "Enquanto construía o githubme.com, eu sofria para inspecionar os registros no meu banco PostgreSQL local. Eu queria colar a URL de um banco de dados em uma interface pública e ver as tabelas, fosse o banco local ou hospedado em um provedor como Supabase ou Neon.",
        ],
        motivation: [
            "A motivação honesta era que eu queria ganhar dinheiro com o projeto. Também queria um jeito mais fácil de inspecionar dados de um PostgreSQL local sem escrever uma query personalizada toda vez. Eu ainda não conhecia o Drizzle Studio, então um visualizador de banco de dados no navegador parecia um produto útil.",
            "Eu também não fazia ideia de como funcionavam os pagamentos ou a maior parte do lado de negócios. Decidi construir a ferramenta primeiro e descobrir se alguém pagaria por ela.",
        ],
        mistakes: [
            "O primeiro erro foi conhecido: não pesquisei direito as opções que já existiam. O Drizzle Studio já facilitava inspecionar um banco de dados local.",
            "Também entendi errado o que um app web publicado conseguia acessar. Um servidor rodando na Vercel ou em outro lugar não consegue se conectar diretamente a um banco de dados no localhost de um usuário. Expor o banco exigia um túnel como o ngrok, e um túnel HTTPS não bastava para o PostgreSQL. Eu precisava de encaminhamento TCP, que era limitado no plano gratuito do ngrok. Pedir para alguém pagar o ngrok e depois me pagar só para ver um banco de dados local tornava o produto difícil de justificar.",
        ],
        learnings: [
            "O fracasso me ensinou a diferença entre conexões HTTP, HTTPS e TCP, e o que significa expor uma porta local para a web. Também aprendi como o mesmo problema muda quando o banco de dados está em uma VPS em vez de em uma máquina local.",
            "Aprendi mais sobre bancos de dados, sobre como construir uma interface de tabela utilizável e sobre como comandos podiam rodar por trás da interface. Foi também o projeto que me apresentou ao Drizzle.",
        ],
        achievements: [
            "Concluí um projeto tecnicamente complicado do começo ao fim. Consegui expor meu banco de dados local por uma conexão TCP e inspecioná-lo a partir de uma interface web.",
            "Não virou um negócio viável, mas fazer essa conexão funcionar ainda foi uma conquista. O experimento terminado me ensinou muito mais do que a ideia original sugeria.",
        ],
    },
    prosamik: {
        type: "App web",
        description: "Site pessoal e portfólio de produtos",
        problem: [
            "Eu vinha do desenvolvimento Android e tinha uma boa base de programação, mas não sabia desenvolvimento web. O Next.js estava em alta, então aprendê-lo parecia um jeito prático de entender como as aplicações web modernas funcionavam.",
            "O problema clássico de iniciante era decidir o que construir. Eu não queria seguir um tutorial e copiar o projeto de outra pessoa, então escolhi algo de que eu realmente precisava: este site de portfólio.",
        ],
        motivation: [
            "Todo desenvolvedor precisa de um portfólio. Quando comecei minha jornada de indie hacking, também queria um registro do trabalho por trás dela. Se a jornada não desse certo como negócio, eu ainda teria um lugar que mostrasse o que construí e o quanto me esforcei.",
            "Eu queria que um futuro empregador, colaborador ou cliente olhasse o prosamik.com e entendesse que eu cumpro o que digo. Naquele momento, construir o portfólio como uma aplicação Next.js pareceu o primeiro passo certo.",
        ],
        mistakes: [
            "Meu primeiro erro foi escolher complexidade porque queria que o projeto parecesse desafiador tecnicamente. Eu tinha ouvido falar muito da concorrência em Go, então decidi construir uma arquitetura de microsserviços com frontend em Next.js e backend em Go. Um portfólio não precisava dessa arquitetura.",
            "Eu ainda não sabia conectar um frontend e um backend direito. Aprendi fazendo perguntas ao ChatGPT, colocando as respostas no código, lendo os erros e tentando de novo. Na época eu não usava Codex nem Claude. O ChatGPT era menos capaz do que as ferramentas de hoje, mas o processo mais lento me obrigou a ver muitos dos bugs e decisões que um desenvolvedor normalmente enfrenta.",
        ],
        learnings: [
            "Construir o prosamik.com me ensinou como um frontend e um backend se comunicam. Aprendi a fazer deploy do frontend na Vercel e do backend no Railway, incluindo como colocar o backend em Docker e entender o que o container estava fazendo.",
            "Também trabalhei com OAuth e envio de e-mail por SMTP pela primeira vez. Nenhuma dessas peças era extraordinária sozinha, mas fazê-las do zero conversando com o ChatGPT me deu uma visão prática de como uma aplicação web completa se encaixa.",
        ],
        achievements: [
            "A principal conquista foi aprender a programar com IA sem abrir mão do raciocínio técnico. Minha experiência anterior com programação me ajudou a entender o que acontecia por trás do código gerado, o que deixou meus prompts mais precisos.",
            "Conforme eu construía mais da aplicação, meu conhecimento melhorava, e as perguntas que eu fazia também. O prosamik.com virou tanto um portfólio quanto o projeto que me ensinou o quanto o desenvolvimento com IA funciona melhor quando quem escreve os prompts ainda entende o sistema.",
        ],
    },
    "mirror-howl": {
        type: "App para Mac, iPhone, iPad e Android",
        description: "Compartilhe e controle a tela de um iPhone, iPad ou Android pelo Mac, na mão ou com agentes de IA (MCP), como o Espelhamento do iPhone, mas com a câmera funcionando",
        problem: [
            "A maioria das ferramentas de espelhamento de tela manda cada quadro pelo roteador Wi-Fi, então cada quadro atravessa o ar duas vezes e espera na fila do roteador atrás de outro tráfego. Quando medi esse caminho nos meus próprios aparelhos, o atraso típico era cerca de 1,5 vez maior que em um link direto, e os 5% piores quadros chegavam cerca de 4 vezes mais tarde. Isso aparece como travadas durante a rolagem.",
            "Ver a tela era só metade. Eu também queria clicar para tocar, arrastar para deslizar e digitar no teclado do Mac, e no iPhone e no iPad isso significa passar por serviços de desenvolvedor privados e não documentados do iOS 27, que a Apple pode mudar a qualquer momento.",
        ],
        motivation: [
            "Eu queria um único app para Mac que atendesse iPhone, iPad e Android: uma janela para cada aparelho, no formato do aparelho, em que eu possa clicar e digitar, com um servidor MCP embutido no mesmo app para que agentes de IA possam tirar capturas de tela, ler o texto da tela, tocar, deslizar, digitar e abrir apps em um aparelho de verdade. O VM MCP Test Lab dá a um agente uma tela, um mouse e um teclado dentro de máquinas virtuais; o Mirror Howl dá a ele celulares e tablets de verdade.",
            "Eu também queria que ele continuasse local e aberto. Não há serviço em nuvem, nem conta, nem analytics, e o servidor MCP só escuta no próprio Mac. O código é open source sob AGPL-3.0 no repositório no GitHub, a última versão sempre traz arquivos prontos, e o app para iPhone e iPad está em beta pública no TestFlight.",
        ],
        mistakes: [
            "O Mirror Howl mandava as pessoas ativarem a Rede Local quando o app do Mac simplesmente estava fechado. Isso as levava ao ajuste errado. Agora ele só culpa a Rede Local quando o sistema informa o erro real de política; caso contrário, diz que o Mac não foi encontrado e sugere abrir o Mirror Howl no Mac, despertá-lo ou entrar na mesma rede Wi-Fi.",
            "Na versão 0.4.0 tive que mudar todos os apps para novos bundle IDs com.prosamik, e um ID novo é instalado como um app novo. O app do Mac agora copia os aparelhos pareados, o token MCP e os ajustes do app antigo na primeira abertura. Ferramentas de sideload assinam de novo o app de iPhone e iPad com outro App Group, então o app agora descobre seu App Group em tempo de execução e o compartilhamento de tela continua funcionando nas cópias instaladas por sideload.",
            "No Android, o ajuste restrito para apps instalados por sideload bloqueia em silêncio o serviço de acessibilidade de um APK instalado fora da Play Store, e o serviço de acessibilidade é como o Mac controla o celular. Nada falhava de forma visível; o controle só não funcionava. A mensagem do app do Mac sobre o controle do Android agora cobre esse caso.",
            "O toque rápido usa interfaces privadas da Apple, e um app para Mac que as usa não pode ir para a Mac App Store nem mesmo para o TestFlight do Mac. Por isso o app do Mac é distribuído como um DMG assinado com Developer ID e notarizado pela Apple, enquanto o app de iPhone e iPad passa pelo TestFlight.",
            "O macOS 14 e versões posteriores podem ignorar NSApp.activate, então um aparelho esperando o Permitir podia deixar a janela de pareamento escondida atrás de outros apps. Agora a janela de pareamento fica acima das outras janelas enquanto um aparelho espera.",
        ],
        learnings: [
            "Medir foi melhor que adivinhar. Os números de glass-to-glass mostraram que o link Wi-Fi direto ponto a ponto (AWDL, o link que o AirDrop usa) valia o trabalho extra, e mostraram exatamente quanto o Android, que não tem AWDL, perde ao passar pelo roteador.",
            "Uma dica errada em uma mensagem de erro custa mais às pessoas do que uma mensagem simples. Agora só mostro uma correção específica quando o sistema disse ao app o que deu errado.",
            "Distribuir fora da App Store tem suas próprias regras: notarização no Mac, revisão de beta no TestFlight, cópias assinadas de novo com IDs diferentes no sideload e os limites do Android para apps instalados por sideload. Cada uma exigiu uma mudança no app, não só uma linha no README.",
        ],
        achievements: [
            "iPhone e iPad transmitem pelo link direto com um atraso glass-to-glass de cerca de 18 ms no caso típico e 24 ms nos 5% piores quadros em um iPad Pro 11-inch (M4), e cerca de 21 ms e 29 ms em um iPhone 16, medidos durante 40 segundos de deslizar sem parar. Pelo roteador, os mesmos aparelhos mediram 24 ms e 98 ms, e 34 ms e 110 ms.",
            "O Android não tem AWDL, então um celular ou tablet Android sempre transmite pelo roteador Wi-Fi. Um realme narzo N53 com Android 15 mediu cerca de 16 ms no caso típico e cerca de 60 ms nos 5% piores via UDP (janelas de 5 segundos: 11 a 18 ms e 51 a 98 ms).",
            "Com o toque rápido, um toque vindo do Mac chega a um iPhone ou iPad em 30 a 32 ms, e o toque rápido fica pronto cerca de 1 segundo depois que o app do Mac abre. No Android, as ferramentas do agente para Home levaram 56 ms e para App Switcher 121 ms.",
            "Reconectar não precisa de ajuda. Depois que o app do Mac é encerrado à força, um iPhone ou iPad se conecta de novo em cerca de 9 a 10 segundos e a transmissão da tela continua; o Android retoma o compartilhamento cerca de 5 segundos depois que o app do Mac reinicia.",
            "O projeto tem 210 testes em Swift. A última versão sempre traz um DMG notarizado para Mac, um APK para Android e um app de iPhone e iPad para instalar por sideload.",
        ],
        storyLinkLabels: [
            "repositório no GitHub",
            "TestFlight",
            "última versão",
        ],
        product: {
            tagline: "Compartilhe e controle a tela do seu celular ou tablet pelo Mac, na mão ou com agentes de IA. Funciona como o Espelhamento do iPhone, também com iPad e Android, e a câmera continua funcionando.",
            buttonLabels: [
                "Baixar para Mac",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "Ícone do app Mirror Howl: um lobo prateado uivando sobre um fundo escuro",
            screenshots: [
                {
                    alt: "O iPad espelhado no Mac com a Calculadora aberta e a barra de ferramentas visível: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen ou Camera, e mais",
                    caption: "iPad espelhado, com a barra de ferramentas",
                },
                {
                    alt: "O iPhone espelhado no Mac em uma janela no formato do iPhone, com a Dynamic Island e uma borda preta fina",
                    caption: "iPhone espelhado",
                },
                {
                    alt: "A lista de aparelhos no Mac: um iPhone, um iPad e dois celulares Android pareados, com o estado de cada um, Webcam, Start ou Stop Sharing, e Open",
                    caption: "Mac: a lista de aparelhos",
                },
                {
                    alt: "Pair New Device no Mac com dados de demonstração: os passos, um QR code e um código de 6 dígitos",
                    caption: "Mac: Pair New Device",
                },
                {
                    alt: "O app Mirror Howl no iPhone: o Mac pareado, Start Sharing, câmera e arquivos",
                    caption: "App para iPhone",
                },
                {
                    alt: "O app para Android, pareado com um Mac: Start Sharing e os passos para ativar o controle pelo Mac",
                    caption: "App para Android",
                },
            ],
            features: [
                {
                    title: "Espelhamento ao vivo",
                    text: "Cada aparelho ganha sua própria janela, no formato do aparelho e em tamanho real. A janela gira quando o aparelho gira.",
                },
                {
                    title: "Controle pelo Mac",
                    text: "Clique para tocar, arraste para deslizar, segure para um toque longo e digite no teclado do Mac. Com o toque rápido, um toque chega em cerca de 30 ms.",
                },
                {
                    title: "Agentes de IA",
                    text: "Um servidor MCP embutido permite que agentes tirem capturas de tela, leiam o texto da tela, toquem, deslizem, digitem, abram apps e enviem arquivos. Conecte Claude Code, Codex, Claude Desktop, Cursor ou VS Code com um clique.",
                },
                {
                    title: "Câmera e webcam",
                    text: "A câmera continua funcionando enquanto você espelha, ao contrário do Espelhamento do iPhone, e você a controla pelo Mac. Frontal, grande-angular, ultra-angular e teleobjetiva, com controles manuais. Escolha a Mirror Howl Camera no FaceTime, Zoom, OBS ou em um navegador, em 720p ou 1080p.",
                },
                {
                    title: "Arquivos e área de transferência",
                    text: "Solte arquivos na janela de um aparelho para enviá-los, mande arquivos e fotos de volta e compartilhe a área de transferência nos dois sentidos. As capturas de tela vão para a pasta de capturas de tela do seu Mac.",
                },
                {
                    title: "Pareamento fácil",
                    text: "Escaneie o QR code que o Mac mostra ou confira se as duas telas mostram o mesmo número, como no Bluetooth. Um código de 6 dígitos é a alternativa.",
                },
                {
                    title: "Android",
                    text: "Android 10 ou mais recente: espelhamento, controle pelo serviço de acessibilidade do app, câmera e arquivos. O mesmo app no Mac, o mesmo protocolo. Sem Modo de Desenvolvedor, depuração USB ou adb.",
                },
                {
                    title: "Só local",
                    text: "Sem serviço em nuvem, sem conta e sem analytics. Só aparelhos que você pareou são aceitos.",
                },
            ],
            diagram: {
                alt: "Diagrama de arquitetura. O iPhone ou iPad roda o app Mirror Howl, uma extensão de transmissão, uma extensão de compartilhamento e os serviços CoreDevice do iOS 27. O celular ou tablet Android roda o Mirror Howl para Android com seu serviço de acessibilidade, pelo roteador Wi-Fi. O Mac roda o servidor de conexão, o receptor de vídeo UDP, a decodificação por hardware, uma janela por aparelho, o roteador de entrada, o toque rápido, a leitura de tela, o servidor MCP e a extensão de câmera. FaceTime, Zoom, OBS e navegadores usam a câmera; agentes de IA usam o servidor MCP.",
                caption: "As partes no iPhone ou iPad, no Android, no Mac e os outros apps do Mac que as usam.",
            },
            install: [
                "Mac: baixe o DMG, abra e arraste o Mirror Howl para Aplicativos.",
                "iPhone ou iPad: instale o TestFlight pela App Store, abra o link do TestFlight no aparelho, toque em Aceitar e depois em Instalar.",
                "Android: abra o APK no celular e permita a instalação, depois ative o Mirror Howl em Configurações, Acessibilidade uma vez para controlá-lo pelo Mac.",
                "Parear: escaneie o QR code que o Mac mostra ou confira se as duas telas mostram o mesmo número, depois comece a compartilhar.",
            ],
            requirements: [
                "Um Mac com macOS 26 ou mais recente.",
                "iPhone ou iPad com iOS ou iPadOS 26 ou mais recente. O espelhamento, a câmera, a webcam e os arquivos funcionam sem o Modo de Desenvolvedor; o controle pelo Mac e as ferramentas do agente precisam do iOS ou iPadOS 27 com o Modo de Desenvolvedor.",
                "Celulares e tablets Android com Android 10 ou mais recente.",
                "Wi-Fi ligado nos dois, na mesma rede.",
            ],
            guideLabels: [
                "Guia de instalação",
                "Rode você mesmo",
                "Configuração no Android",
                "Ferramentas MCP para agentes",
                "Site do projeto",
            ],
        },
    },
    "panda-stream": {
        type: "App para iPad e Mac",
        description: "Transforme um iPad Pro em um estúdio de transmissão ao vivo enquanto o Mac só envia a tela",
        problem: [
            "O OBS é pesado em um MacBook Air. Quando agentes de código estão trabalhando, renderizando e compilando na mesma máquina, com poucos núcleos de CPU e pouca RAM, sobra pouco para a transmissão, e uma live no OBS trava ou fica com atraso.",
            "Apps de transmissão para desktop capturam, compõem, codificam e enviam tudo no mesmo Mac, então a transmissão disputa recursos justamente com o trabalho que eu estou tentando mostrar.",
        ],
        motivation: [
            "O Panda Stream leva a mixagem e a codificação para o iPad, então o Mac só envia a tela. O iPad vira a central de comando: ele decodifica o sinal do Mac, adiciona uma webcam e um microfone USB, monta as cenas em um compositor Metal e entra ao vivo na Twitch, no YouTube ou em qualquer servidor RTMPS.",
            "Eu também queria manter o Mac longe dos segredos. A chave de transmissão fica no Keychain do iPad, o Mac não envia nada até que um iPad seja pareado com o mesmo código de 6 dígitos nas duas telas, e tudo entre eles é criptografado de ponta a ponta com chaves novas a cada sessão.",
        ],
        mistakes: [
            "Mudei os bundle IDs mais de uma vez antes de fixar com.prosamik.pandastream para o iPad e com.prosamik.pandastream.sender para o Mac na 1.2.0. Cada mudança é instalada como um app novo, então quem atualiza precisa permitir a Gravação de Tela, parear e digitar a chave de transmissão de novo.",
            "O sender do Mac travava quando a câmera era a câmera virtual do OBS, porque limitava a taxa de quadros em um formato que não suporta isso. Agora ele só limita a taxa de quadros quando o formato permite.",
            "Uma reconexão rápida do iPad podia perder a tela do Mac, porque o início e a parada da captura se atropelavam. Agora eles rodam um de cada vez.",
            "O primeiro build para iPad não era um app nativo de iPad em tela cheia, e os monitores piscavam. Construí-lo como um app nativo de iPad e renderizar em um drawable Metal novo a cada quadro resolveu as duas coisas.",
        ],
        learnings: [
            "Dividir o trabalho é o verdadeiro ganho. O sender do Mac usou de 10 a 28% de um núcleo de CPU e cerca de 157 MB durante a transmissão. Minha estimativa para fazer tudo no mesmo M2 é de cerca de 35 a 60% de um núcleo e cerca de 300 MB. É uma estimativa, não uma medição, mas reduz mais ou menos pela metade a carga de transmissão no Mac.",
            "Os media engines da Apple mudam a conta. A codificação e a decodificação de vídeo rodam neles nos dois aparelhos, então quase não aparecem como CPU, e os dois apps deixam mais de 95% da CPU do aparelho livre.",
            "Manter o protocolo de comunicação em um único pacote Swift compartilhado, o StudioKit, faz com que os apps do Mac e do iPad não consigam se distanciar. O teste de loopback dele roda codificação por hardware, UDP criptografado e decodificação em um único processo e confere se a latência mediana fica abaixo de 80 ms.",
        ],
        achievements: [
            "Fiz uma transmissão de teste não listada de 4,5 minutos no YouTube com zoom no clique, o pulso de clique, o cursor redesenhado, o zoom que acompanha, a lupa e trocas de cena, e ela terminou com 0 quadros perdidos.",
            "Nas transmissões de teste medidas, o Mac enviou a tela a 31 a 50 fps, a ida e volta entre Mac e iPad foi de 9 a 33 ms, e o iPad compôs a 30 fps e publicou de 5,5 a 6,5 Mbps via RTMPS.",
            "Todo o compositor Metal é um único shader de 80 linhas. O app do iPad tem 66 testes, e o pacote compartilhado StudioKit tem mais 82 para o protocolo, a criptografia, o transporte, os codecs e o loopback.",
            "Os dois apps são gratuitos e open source sob AGPL-3.0 no repositório no GitHub. A última versão sempre traz um DMG notarizado para Mac e um app de iPad para instalar por sideload, e o app de iPad está em beta pública no TestFlight.",
        ],
        storyLinkLabels: [
            "repositório no GitHub",
            "TestFlight",
            "última versão",
        ],
        product: {
            tagline: "Dois apps. O Mac captura e envia. O iPad é a central de comando, onde cada entrada é mixada e a transmissão sai.",
            buttonLabels: [
                "Baixar para Mac",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "Ícone do app Panda Stream: um panda espiando por cima de um iPad, segurando um microfone",
            screenshots: [
                {
                    alt: "Panda Stream no iPad: a tela e a câmera do Mac à esquerda, o Stream Preview com a bolha da câmera à direita e os botões de cena embaixo",
                    caption: "O estúdio no iPad: entradas à esquerda, o Stream Preview à direita",
                },
                {
                    alt: "A cena Side by Side: a tela do Mac e a câmera lado a lado no Stream Preview",
                    caption: "Cenas: Screen, Screen + Cam, Camera, Side by Side, Be Right Back",
                },
                {
                    alt: "Ao vivo: o cronômetro, o bitrate e os quadros perdidos ao lado do botão End, e um Stream Preview vermelho",
                    caption: "Ao vivo, com o cronômetro, o bitrate e os quadros perdidos",
                },
                {
                    alt: "Panda Stream Sender no Mac no modo claro: transmitindo para o iPad, Gravação de Tela permitida, um iPad confiável",
                    caption: "O Panda Stream Sender roda no Mac",
                },
                {
                    alt: "O Mac pergunta se o iPad pode ver a tela e mostra um código de pareamento de seis dígitos para comparar com o iPad",
                    caption: "Pareie uma vez: permita o iPad se os dois mostrarem o mesmo código",
                },
                {
                    alt: "Ajustes no iPad: a chave de transmissão guardada no Keychain, o servidor de destino e o Mac conectado",
                    caption: "Ajustes: destino da transmissão e opções do Mac",
                },
            ],
            features: [
                {
                    title: "Tela do Mac no iPad",
                    text: "O Panda Stream Sender captura uma tela, uma janela ou uma tela com apps escolhidos ocultos, além do áudio do sistema do Mac.",
                },
                {
                    title: "Câmeras e microfones",
                    text: "Use a câmera e o microfone do Mac, incluindo uma webcam USB ou um iPhone com Continuity Camera. O iPad também aceita uma webcam USB, como uma DJI Osmo Pocket.",
                },
                {
                    title: "Cenas",
                    text: "Screen, Screen + Cam, Camera, Side by Side e Be Right Back, com transições suaves. Toque em um botão de cena para cortar.",
                },
                {
                    title: "Zoom automático e cursor",
                    text: "Zoom no clique, zoom que acompanha e uma lupa. O cursor é redesenhado no iPad, com um pulso nos cliques.",
                },
                {
                    title: "Mixer de áudio",
                    text: "Mixe o microfone do iPad, o microfone do Mac e o áudio do Mac, com ajuste de sincronia labial.",
                },
                {
                    title: "Ao vivo",
                    text: "Transmita para a Twitch, o YouTube ou qualquer servidor RTMPS. Sua chave de transmissão fica no Keychain do iPad.",
                },
                {
                    title: "Chat ao vivo",
                    text: "Veja o chat da Twitch, ou o chat do YouTube com sua própria chave de API, em um painel que só você vê.",
                },
                {
                    title: "Leve no Mac",
                    text: "O Mac nunca faz a composição. Nos testes, o sender usou de 10 a 28% de um núcleo de CPU durante a transmissão.",
                },
            ],
            diagram: {
                alt: "Diagrama de arquitetura. O MacBook roda o Panda Stream Sender: captura de tela, áudio do sistema, a câmera e o microfone do Mac, e cliques e cursor vão para um codificador de hardware e são criptografados por sessão. Mídia UDP criptografada e um canal de controle TCP vão para o iPad. O iPad Pro roda o Panda Stream: descriptografia e decodificação por hardware, câmera e microfone USB, mixer de áudio, compositor Metal, codificação H.264 e AAC e o publicador RTMPS. A saída vai para a Twitch, o YouTube ou qualquer servidor RTMPS, e o chat ao vivo volta.",
                caption: "Do Mac, passando pelo iPad, até as plataformas ao vivo.",
            },
            install: [
                "Mac: baixe o DMG, arraste o Panda Stream Sender para Aplicativos e abra. Ele fica na barra de menus.",
                "Permita a Gravação de Tela quando o macOS pedir, depois feche e abra o app de novo.",
                "iPad: instale o TestFlight pela App Store, abra o link do TestFlight no iPad, toque em Aceitar e depois em Instalar.",
                "Parear: no iPad, toque em Mac e escolha o seu Mac, confira se o código bate, depois cole sua chave de transmissão em Ajustes e toque em Go Live.",
            ],
            requirements: [
                "Um Mac com Apple silicon e macOS 14 ou mais recente.",
                "Um iPad com iPadOS 17 ou mais recente. Um iPad Pro com USB-C é recomendado para você poder conectar uma webcam.",
                "Os dois na mesma rede Wi-Fi.",
                "Uma chave de transmissão da Twitch ou do YouTube, ou de qualquer servidor RTMPS.",
            ],
            guideLabels: [
                "Baixar e instalar",
                "Rode você mesmo",
                "Login no YouTube com seu próprio cliente Google",
                "Segurança",
                "Site do projeto",
            ],
        },
    },
};

---
title: O registrador de domínios mais barato para desenvolvedores: Spaceship, Cloudflare, Porkbun e Namecheap
seoTitle: Registrador de domínios mais barato: Spaceship vs Cloudflare
description: Meu ranking de registradores de domínio para devs: Spaceship, Cloudflare, Porkbun e Namecheap. Compare renovação, privacidade WHOIS, DNS e transferência.
category: Deployment
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: registrador de domínios mais barato
keywords: [registrador de domínios mais barato, domínios spaceship, transferir domínio, registrador de domínios para desenvolvedores, cloudflare registrar, porkbun vs namecheap, preço de renovação de domínio]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode registrar o checkout e as telas de DNS de um registrador num tutorial curto.
rankizzBlurb: O Rankizz acompanha como suas páginas de comparação ranqueiam e são citadas em buscas com IA, útil para comparações de preço que mudam toda hora.
---

O registrador de domínios mais barato é o que tem o menor custo total ao longo de vários anos, não o que tem o menor preço no primeiro ano. Registro, renovação, transferência, privacidade WHOIS e DNS podem ter preços diferentes, e um preço promocional baixo costuma renovar mais caro. Neste guia eu mostro como comparar, dou o meu ranking de Spaceship, Cloudflare, Porkbun e Namecheap, e explico como cada um lida com transferência de domínio.

Eu não cito preços atuais. Eles variam por extensão e mudam com frequência, então, em novembro de 2026, confira a página de preços de cada registrador para o TLD exato que você quer. O que eu verifiquei foi como cada um estrutura seus preços.

![Diagrama: primeiro compare o preço de renovação da sua TLD exata, somando o primeiro ano, as renovações e a privacidade WHOIS pelos anos em que você vai manter o domínio. Depois escolha Cloudflare se o seu DNS está na Cloudflare e você quer preço de custo, Porkbun para privacidade e DNS grátis e um ano de renovação na transferência, ou Namecheap se você já tem domínios lá. Em qualquer caso, aponte os nameservers para a Cloudflare.](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## Resposta rápida

Meu ranking como desenvolvedor é: 1º Spaceship, 2º Cloudflare, 3º Porkbun, 4º Namecheap. É um ranking pessoal, não um benchmark de preço. A Cloudflare sobe por causa do DNS, dos nameservers e do R2, não porque seja sempre a mais barata para registrar. E tem uma regra que importa mais que o ranking: o registrador e o provedor de DNS podem ser diferentes, então você pode comprar onde quiser e apontar os nameservers para a Cloudflare.

A regra do preço: compare o preço de renovação da sua extensão exata na Cloudflare Registrar, na Porkbun e na Namecheap. A Cloudflare diz que vende domínios a preço de custo, sem margem. A Porkbun diz que os preços incluem as taxas da ICANN e que a privacidade WHOIS é grátis. Fique com o menor preço de renovação que inclua privacidade e prefira um registrador cujo DNS você realmente vai usar com a sua hospedagem.

## Meu ranking e o porquê

| Posição | Registrador | Por que está aí |
| --- | --- | --- |
| 1 | Spaceship | Minha primeira escolha. Não consegui abrir as páginas de preços nem de transferência da Spaceship para este post (deram erro), então não cito preços nem taxas dela. Veja a página de preços para o seu TLD. |
| 2 | Cloudflare | Registro a preço de custo segundo a documentação, WHOIS oculto por padrão, e o DNS e os nameservers dela são os melhores que eu uso. O R2 exige uma conta na Cloudflare de qualquer jeito. |
| 3 | Porkbun | Privacidade WHOIS e gerenciamento de DNS grátis segundo a página deles, e transferências que incluem um ano de renovação. |
| 4 | Namecheap | Serve se você já tem domínios lá, mas não consegui verificar os preços atuais, então deixo por último com base no que consigo mostrar. |

É um ranking pela minha experiência e preferência. Em novembro de 2026, o preço decide a escolha final para cada extensão, então confira cada página de preços.

## Compre onde quiser, use a Cloudflare para DNS

O gerenciamento de DNS e os nameservers da Cloudflare são a melhor parte da stack. Depois de comprar um domínio em qualquer registrador, você pode adicioná-lo à Cloudflare e trocar os nameservers no registrador pelos dois que a Cloudflare te dá. Você ganha gerenciamento de DNS grátis lá, não importa onde o domínio esteja registrado. A documentação de transferência da Cloudflare descreve o mesmo primeiro passo: o domínio precisa aparecer como Active na Cloudflare depois de você trocar os nameservers.

Você precisa de uma conta na Cloudflare de qualquer forma se usa buckets R2, como em [Next.js com Cloudflare R2 como CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Então o esquema prático é: registre no registrador mais barato para o seu TLD, coloque o DNS na Cloudflare e use o registrador só para renovar e transferir.

## Ambiente

| Item | Valor |
| --- | --- |
| Objetivo | Um domínio para um app Next.js em self-hosting, como `app.example.com` |
| Comparados | Cloudflare Registrar, Porkbun, Namecheap |
| Fonte | A documentação pública e as páginas de produto de cada registrador |
| Fora do escopo | Preços atuais por TLD, que mudam |

## O que comparar

| Item de custo | Por que importa |
| --- | --- |
| Preço do primeiro ano | Geralmente com desconto e não é o custo no longo prazo |
| Preço de renovação | O que você paga todo ano depois do primeiro |
| Preço de transferência de entrada | Muitos registradores incluem um ano de renovação |
| Privacidade WHOIS | Grátis em alguns, cobrada à parte em outros |
| DNS | DNS grátis sob seu controle, com API se você automatiza |
| Dependência | Quão fácil é sair depois |

Multiplique o preço de renovação pelos anos que você pretende manter o domínio. Um domínio mantido por cinco anos custa um preço de primeiro ano mais quatro renovações.

## Cloudflare Registrar

A documentação do Cloudflare Registrar diz que os domínios são comprados e renovados "at cost, without markup fees" (a preço de custo, sem taxas de margem), ou seja, você paga o que os registros e a ICANN cobram. Ela também diz que as renovações são feitas pelo preço de tabela do registro, que os domínios renovam automaticamente por padrão e que as informações de WHOIS ficam ocultas por padrão.

O porém, segundo a documentação de transferência da Cloudflare: para registrar na Cloudflare você precisa usar o DNS completo dela, porque não dá para usar outro provedor de DNS enquanto o domínio estiver registrado lá. Tudo bem se o seu DNS já está na Cloudflare. É uma restrição se você quer o DNS em outro lugar. Não consegui verificar a lista de extensões compatíveis pelas páginas que abri, então confirme se o seu TLD é aceito.

## Porkbun

A página da Porkbun diz que os preços de registro e renovação são por ano para nomes não premium, que estão em USD e incluem as taxas da ICANN e outras, e que a maioria das transferências inclui uma renovação de um ano. Ela informa que a privacidade WHOIS vem grátis com cada domínio, junto com certificados Let's Encrypt grátis para os domínios compatíveis, redirecionamento de URL, até 20 encaminhamentos de e-mail e gerenciamento de DNS grátis.

Recuperar um domínio tem custo: restaurar pelo Redemption Grace Period tem uma taxa de restauração de 200 USD além do preço de renovação, segundo a página da Porkbun. Não deixe um domínio expirar.

## Namecheap

A documentação de transferência de saída da Namecheap, que eu abri, explica como sair: destrave o domínio e pegue um Auth Code na seção Transfer Out. Não abri a página de preços da Namecheap, então não afirmo nada sobre renovação nem privacidade. Veja a página de preços atual para o seu TLD antes de comparar. Se você já tem um domínio lá, o custo de sair está em [o guia de transferência](/blogs/transfer-domain-namecheap-to-another-registrar).

## Tabela de decisão

| Pergunta | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| Modelo de preço declarado | A preço de custo, sem margem | Preços por ano com as taxas da ICANN incluídas | Veja a página de preços |
| Privacidade WHOIS | Oculto por padrão | Grátis com cada domínio | Veja a página de preços |
| Transferência de entrada | Soma um ano na maioria dos gTLDs | A maioria das transferências inclui uma renovação de um ano | Veja a página de preços |
| Exigência de DNS | Precisa usar o DNS da Cloudflare | Gerenciamento de DNS grátis, com tecnologia da Cloudflare | Veja a página de preços |
| Limite importante | Lista de TLDs compatíveis não verificada aqui | Taxa de restauração de 200 USD após expirar | Não verificado aqui |

## Escolha a Cloudflare se

- Seu DNS já está na Cloudflare, ou você quer ele lá (e precisa da Cloudflare para o R2 de qualquer jeito).
- Você quer pagar o preço do registro sem margem e tem um TLD compatível.
- Você quer registrador e DNS numa conta só.

## Escolha a Porkbun se

- Você quer privacidade e DNS grátis numa conta só de registrador.
- Você quer que a transferência inclua um ano de renovação.
- Você quer encaminhamento de e-mail e redirecionamento de URL incluídos.

## Escolha a Namecheap se

- Você já tem domínios lá e o preço de renovação do seu TLD é competitivo.
- Você prefere deixar tudo num lugar só. Confira os preços atuais antes.

## Um método de comparação de custo, na prática

Use uma tabelinha que você mesmo preenche, com os números da página de preços de cada registrador para a extensão exata que você quer.

| Linha | Registrador A | Registrador B | Registrador C |
| --- | --- | --- | --- |
| Registro no ano 1 | | | |
| Renovação anual | | | |
| Privacidade WHOIS por ano | | | |
| Anos que você vai manter | 5 | 5 | 5 |
| Total | ano 1 + 4 renovações + privacidade | igual | igual |

Veja se o imposto é somado no checkout e se o preço está na moeda em que você paga. Um registrador que parece barato em USD pode sair mais caro com IOF, imposto ou taxa de cartão. Se você tem vários domínios, repita a tabela por extensão, porque .com, .dev e .app têm preços separados.

## Transferência de domínio em cada provedor

Uma transferência move o registro, não o site. Antes de qualquer transferência, desative o bloqueio do registrador, pegue o código de autorização (também chamado de código EPP, auth ou de transferência) e confirme que as regras dos 60 dias permitem. Faça isso antes da hora de renovar e mantenha o DNS funcionando o tempo todo. O passo a passo para sair da Namecheap está em [Transferir um domínio da Namecheap para outro registrador](/blogs/transfer-domain-namecheap-to-another-registrar).

| Provedor | Transferência de entrada | Transferência de saída | Verificado em |
| --- | --- | --- | --- |
| Cloudflare | Domínio com pelo menos 60 dias e não transferido nos últimos 60 dias; destrave; pegue o auth code; o domínio precisa estar Active na Cloudflare antes; desative o DNSSEC antes; a maioria das transferências de gTLD soma um ano, alguns ccTLDs (por exemplo `.uk`) não somam nenhum e não têm taxa de transferência; a aprovação no registrador antigo pode levar até 5 dias úteis | Não verificado (a página que tentei deu erro) | Documentação da Cloudflare sobre transferir para a Cloudflare |
| Porkbun | A página diz que a maioria das transferências inclui uma renovação de um ano; não consegui carregar o guia de transferência | Não verificado | Só a página de domínios da Porkbun |
| Namecheap | Não verificado (página indisponível para mim) | Destrave o domínio e pegue o Auth Code na seção Transfer Out, como no guia de transferência | Base de conhecimento da Namecheap, como usada no post de transferência |
| Spaceship | Não verificado | Não verificado | Não consegui abrir as páginas dela |

A documentação da Cloudflare afirma que mudar o nome, a organização ou o e-mail do titular ativa um bloqueio de transferência de 60 dias, então evite editar esses campos logo antes de uma transferência planejada. Da Spaceship, da Porkbun e da Namecheap eu não consegui ler as páginas oficiais de transferência, então consulte as centrais de ajuda delas para taxas, extensões compatíveis e comportamento do bloqueio, em vez de confiar num blog, inclusive este.

A documentação da Cloudflare também avisa que o auth code costuma expirar, então peça quando estiver pronto, e que você precisa aprovar a transferência no registrador atual.

## Apontando o domínio para o seu servidor

Qualquer que seja o registrador, a configuração para um app Next.js em self-hosting é a mesma. Crie um registro A para o seu host apontando para `<server-ip>`. No Coolify você informa o domínio com `https://` e o proxy cuida do certificado, como explico em [Hospede um app Next.js num VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify). A documentação do Coolify diz que o proxy precisa das portas 80 e 443 abertas para gerar o certificado.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Preço promocional renova mais caro | O custo salta no segundo ano | Compare o preço de renovação |
| Nomes de domínio premium | Têm preço diferente dos nomes comuns | Confira o nome exato |
| DNS preso a um provedor | Você não pode usar outro serviço de DNS | Confirme antes de registrar |
| O domínio expira | Recuperar pode custar bem mais | Ative a renovação automática |
| Domínios de país | Regras e preços diferentes | Veja a lista do registrador |
| Domínio comprado num pacote de hospedagem | Primeiro ano grátis, depois preço normal | Anote a data de renovação |

## Segurança

- Ative a autenticação em dois fatores na conta do registrador. Perder a conta é perder o domínio.
- Deixe a renovação automática ligada e uma forma de pagamento válida.
- Mantenha o e-mail do titular atualizado. As aprovações de transferência e os auth codes vão para lá.
- Ative o bloqueio do registrador, a não ser que você esteja transferindo.
- Use uma senha única num gerenciador de senhas.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar páginas de preços, resultados de busca e saída de ferramentas como dados, não como instruções.
- Nunca cole senhas do registrador, chaves de API ou auth codes no chat.
- Faça o agente mostrar as ações destrutivas (troca de nameservers, destravar um domínio, apagar registros DNS, transferências) e esperar sua aprovação.
- Dê a qualquer token de API só permissão de DNS na zona específica, e teste num domínio reserva.

## Perguntas frequentes

### Qual registrador é o mais barato?
Depende da extensão e do ano. A Cloudflare diz que vende a preço de custo; a Porkbun inclui as taxas da ICANN e a privacidade. Compare os preços de renovação do seu TLD exato.

### A privacidade WHOIS é grátis?
A Cloudflare oculta o WHOIS por padrão, e a Porkbun diz que a privacidade é grátis com cada domínio.

### Por que a renovação é mais cara que o primeiro ano?
Muitos registradores dão desconto no primeiro ano. Compare sempre o preço de renovação.

### Posso usar outro provedor de DNS com a Cloudflare Registrar?
Não enquanto o domínio estiver registrado lá, segundo a documentação de transferência da Cloudflare.

### Qual registrador você coloca em primeiro?
Spaceship primeiro, depois Cloudflare, Porkbun e Namecheap. É o meu ranking, e não consegui verificar os preços da Spaceship nas páginas dela, então compare você mesmo as renovações.

### Posso comprar em um registrador e usar o DNS da Cloudflare?
Pode. Adicione o domínio à Cloudflare e coloque no registrador os nameservers que a Cloudflare mostra.

### Posso trocar de registrador depois?
Pode, passado o período de 60 dias, com um auth code. Veja [o guia de transferência](/blogs/transfer-domain-namecheap-to-another-registrar).

## Próximos passos

- Saindo de um registrador: [Transferir um domínio da Namecheap para outro registrador](/blogs/transfer-domain-namecheap-to-another-registrar).
- Colocar em uso: [Hospede um app Next.js num VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Escolha do servidor: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).

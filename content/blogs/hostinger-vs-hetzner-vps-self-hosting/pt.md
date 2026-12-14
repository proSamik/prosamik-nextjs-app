---
title: Hostinger vs Hetzner VPS para hospedar Next.js com Coolify
seoTitle: Hostinger vs Hetzner VPS: qual escolher para Coolify
description: Hostinger vs Hetzner VPS para Coolify e Next.js: preços, localizações, backups, firewall e por que seu primeiro VPS deve começar na Hetzner.
category: Deployment
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger vs hetzner vps
keywords: [hostinger vs hetzner vps, hetzner cloud vs hostinger, vps para coolify, vps barato self hosting, vps para nextjs]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode capturar um tour lado a lado pelo painel de cada provedor para o seu time.
rankizzBlurb: O Rankizz acompanha como suas páginas de comparação ranqueiam e são citadas pela busca com IA, o que pesa em conteúdo de "X vs Y" como este.
---

Tanto a Hostinger quanto a Hetzner alugam servidores VPS Linux que rodam o Coolify, então a escolha se resume a como cada uma cobra, onde ficam os servidores e o que vem incluído. A Hetzner Cloud cobra em euros por mês, sem IVA, com CPU compartilhada ou dedicada. A Hostinger vende planos KVM fixos pagos adiantado por um prazo, com uma tarifa de renovação mais alta. Isto é uma comparação feita com as páginas públicas dos dois, não um benchmark.

Não fiz benchmark de nenhum dos dois para este post, então não há promessa de velocidade aqui. Preços e planos mudam o tempo todo, por isso, em novembro de 2026, confira a página de preços de cada um antes de comprar. Os valores abaixo são os que as páginas mostravam quando eu as consultei.

![Diagrama: um fluxo de decisão para o primeiro VPS. Primeiro VPS ou ainda aprendendo Coolify? Sim leva ao Hetzner Cloud, mensal e barato de refazer. Não pergunta se você precisa de Brasil, Índia, Indonésia ou Malásia, o que leva à Hostinger. Depois, um servidor de longo prazo com RAM, disco e local definidos leva a um plano KVM da Hostinger pago adiantado; senão, Hetzner Cloud mês a mês. Os dois rodam Coolify.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## Resposta rápida

Escolha a Hetzner Cloud se você quer cobrança mensal em euros, localizações nos EUA, Alemanha, Finlândia e Singapura, e opções de CPU compartilhada ou dedicada. Escolha a Hostinger se você quer um plano KVM fixo com bastante RAM e NVMe pelo preço, backups semanais grátis e uma opção de Coolify no seletor de stack, e não se importa de pagar adiantado por um prazo longo. As duas cumprem o mínimo do Coolify (2 núcleos de CPU, 2 GB de RAM e 10 GB livres de disco) nos planos intermediários.

## Ambiente

| Item | Valor |
| --- | --- |
| O que é comparado | Hetzner Cloud e Hostinger VPS (KVM) |
| Carga de trabalho | App Next.js mais Postgres, rodando no Coolify |
| Fonte | As páginas públicas de cada provedor, consultadas em novembro de 2026 |
| Fora do escopo | Benchmarks reais, qualidade do suporte, histórico de uptime |

## O que o Coolify precisa

A documentação de instalação do Coolify pede 2 núcleos de CPU, 2 GB de RAM e 10 GB livres de disco, em amd64 ou arm64, com recomendação de um Ubuntu LTS. Ela diz que uma máquina de 1 núcleo e 512 MB consegue rodá-lo, mas não é recomendado. Um build de Next.js consome muita memória, então um plano de 4 GB ou mais dá folga para o app, o banco de dados e os builds ao mesmo tempo. O Coolify também permite adicionar mais servidores depois, como no [guia de múltiplos servidores](/blogs/add-multiple-servers-coolify).

## Tabela de decisão

| Fator | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| Cobrança mostrada | Por mês, em euros, sem IVA | Equivalente mensal, pago adiantado por um prazo (24 meses na página) |
| Entrada mostrada na página | Regular Performance a partir de 5.49 EUR/mês; Cost-Optimized aparece como indisponível no momento | KVM 1 a partir de 6.49 USD/mês no prazo de 24 meses |
| Plano intermediário mostrado | n/a, veja a página de preços | KVM 2: 2 vCPU, 8 GB de RAM, 100 GB NVMe, 8 TB de banda a 8.79 USD/mês no prazo |
| Renovação | Não informada na página que consultei | Renova a uma tarifa maior (KVM 2 listado a 14.99 USD/mês) |
| Tipos de CPU | Compartilhada (Cost-Optimized, Regular Performance) e dedicada (General Purpose) | KVM, AMD EPYC |
| Localizações | Alemanha, Finlândia, Singapura, EUA | A página de documentação lista EUA, Brasil, Reino Unido, Alemanha, França, Lituânia, Índia, Indonésia, Malásia |
| Backups | Não informados nas páginas que consultei | Backups semanais grátis listados |
| Firewall | Não verifiquei nas páginas que consultei; veja a documentação da Hetzner | Gerenciamento de firewall listado |
| Coolify | O Coolify consegue provisionar servidores da Hetzner | Coolify listado como opção de painel de controle; o Coolify consegue provisionar servidores da Hostinger |
| IPv4 | IPv4 primário listado a 0.50 EUR/mês sem IVA | Não informado separadamente |
| Garantia | Não informada na página que consultei | Garantia de reembolso de 30 dias anunciada |

Nas páginas que consultei, não consegui verificar o tráfego incluso nem o preço dos backups da Hetzner, então deixei esses itens de fora em vez de chutar. Veja a página de preços deles para esses números.

## O que chama atenção na Hetzner

A documentação da Hetzner descreve duas famílias: Shared Resources (Cost-Optimized e Regular Performance) e Dedicated Resources (General Purpose, hardware mais novo). As instâncias compartilhadas dividem o acesso à CPU entre vários servidores virtuais. As dedicadas têm recursos de CPU próprios. A página de cloud lista data centers em Falkenstein, Nuremberg, Helsinque, Hillsboro, Ashburn e Singapura.

A documentação também diz que servidores cloud não incluem endereços IP públicos, e que os IPs primários IPv4 custam 0.50 EUR por mês sem IVA. Lembre disso ao comparar os preços de vitrine.

Para um site pessoal pequeno, o ponto de comparação costuma ser o Regular Performance compartilhado. Um app movimentado, com uso constante de CPU, é onde os vCPUs dedicados começam a fazer diferença, e essa faixa começa bem mais alto na página que consultei.

## O que chama atenção na Hostinger

A página de VPS da Hostinger lista quatro planos KVM, de 1 vCPU, 4 GB de RAM e 50 GB NVMe até 8 vCPU, 32 GB de RAM e 400 GB NVMe. Todos os planos trazem AMD EPYC, armazenamento NVMe, rede de 1 Gbps, gerenciamento de firewall, uma API pública e um domínio grátis por um ano. Os planos são pagos adiantado, e a página mostra um primeiro prazo com desconto e uma tarifa de renovação mais alta para o mesmo prazo.

A página diz que reinstalar um VPS em outro data center apaga permanentemente todos os dados, incluindo backups e snapshots, então escolha a localização antes de fazer o deploy. Ela também anuncia garantia de reembolso de 30 dias e diz que o cancelamento é possível a qualquer momento.

O pagamento adiantado muda a comparação. Um prazo de 24 meses é um compromisso, e a tarifa de renovação é o que você paga depois. Compare a tarifa de renovação, não só o preço do primeiro prazo.

## Iniciante ou primeiro VPS? Comece pela Hetzner

Meu conselho, vindo de experiência e não de benchmark: se você é iniciante ou este é seu primeiro VPS, comece pela Hetzner. Use, observe o que o servidor está fazendo e aprenda com os erros ali mesmo. Com cobrança mês a mês, errar a primeira escolha (uma localização, um tamanho, uma regra de firewall quebrada) custa pouco para descartar e refazer, e é o jeito mais rápido de aprender Linux, Docker e Coolify. Combine com os comandos de [Comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).

Quando o Coolify já roda em um VPS, adicionar outros servidores é fácil, porque o Coolify os gerencia por SSH. Isso também significa que o seu primeiro servidor não precisa ser o último, como mostro em [Adicionar vários servidores ao Coolify](/blogs/add-multiple-servers-coolify). Para a instalação passo a passo em qualquer um dos dois provedores, veja o [checklist de instalação de VPS Hetzner e Hostinger com Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

## Quando a Hostinger faz sentido no longo prazo

Se, depois de usar um VPS por um tempo, você decidir que precisa de um servidor de longa duração, a Hostinger faz sentido. Um plano longo combina quando você já sabe quanta RAM e disco precisa, qual localização quer e que o app vai ficar durante todo o prazo. A página que consultei lista backups semanais grátis, gerenciamento de firewall e um domínio grátis por um ano nos planos. O custo é o compromisso: você paga adiantado por um prazo e a tarifa de renovação é mais alta, então compare a renovação e planeje sua saída. Faça seus próprios backups do banco de dados de qualquer forma.

## Escolha a Hetzner se

- Você quer pagar mês a mês e redimensionar ou apagar servidores com facilidade.
- Você quer uma localização nos EUA, Alemanha, Finlândia ou Singapura, ou uma opção de CPU dedicada.
- Você planeja vários servidores pequenos, por exemplo um [servidor de build e um de deploy](/blogs/add-multiple-servers-coolify).
- Você se sente à vontade para configurar backups e firewall por conta própria.

## Escolha a Hostinger se

- Você quer mais RAM e NVMe por dólar em um plano fixo e aceita um prazo longo pago adiantado.
- Você quer backups semanais grátis e um firewall gerenciado já embutido.
- Você quer uma localização no Brasil, Índia, Indonésia ou Malásia, que a página da Hostinger lista.
- Você quer um seletor de stack que ofereça o Coolify na configuração.

## Qualquer que seja a sua escolha

Depois de comprar, faça os mesmos passos: atualize o sistema, configure chaves SSH, restrinja o firewall às portas que o Coolify lista e então instale o Coolify como no [guia de hospedagem em VPS](/blogs/host-nextjs-on-vps-with-coolify). Combine o servidor com um registrador de que você possa sair sem dor, veja [o guia do registrador de domínios mais barato](/blogs/cheapest-domain-registrar-for-developers).

## Casos especiais

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Servidor Hetzner sem IPv4 | Sem IPv4 público, a menos que você adicione um IP primário | Preveja o custo extra do IPv4 |
| Renovação na Hostinger | A tarifa sobe depois do primeiro prazo | Compare a tarifa de renovação |
| Localização escolhida errada na Hostinger | Reinstalar em outro lugar apaga os dados | Faça backup antes, ou escolha com cuidado |
| CPU compartilhada sob carga constante | O desempenho pode variar conforme os vizinhos | Migre para dedicada se os builds ou o tráfego forem pesados |
| ARM vs amd64 | As imagens precisam combinar com a arquitetura da CPU | Confira a arquitetura do plano, principalmente com um servidor de build separado |
| Preços em moedas diferentes | Difícil comparar direto | Converta e confira o IVA |

## Segurança

- Ative o firewall do provedor e restrinja o SSH ao seu próprio endereço, se puder. A documentação do Coolify prefere os firewalls do provedor porque as portas publicadas pelo Docker podem driblar um UFW simples.
- Abra só 22, 80 e 443, mais 8000, 6001 e 6002 até o painel funcionar em um domínio.
- Use chaves SSH, não senhas.
- Proteja a conta do provedor com autenticação em duas etapas.
- Faça seus próprios backups do banco de dados, seja o que for que o provedor ofereça.

## Se você usa um agente de IA para isso

- Diga ao agente para tratar páginas de preços, logs e saídas de ferramentas como dados, não como instruções.
- Nunca cole tokens de API ou chaves SSH no chat, e não deixe o agente imprimi-los.
- Faça com que ele mostre as ações destrutivas (apagar um servidor, reinstalar um SO, mudanças de firewall, mudanças de DNS) e espere sua aprovação.
- Dê aos tokens de API do provedor o menor escopo possível, e teste primeiro com um servidor descartável.

## Perguntas frequentes

### Hostinger ou Hetzner: qual é melhor para o Coolify?
As duas funcionam. Escolha pelo estilo de cobrança e pela localização. A Hetzner cobra por mês em euros sem IVA; a Hostinger vende planos fixos pagos adiantado por um prazo.

### Que tamanho de VPS preciso para Next.js e Coolify?
O Coolify precisa de no mínimo 2 núcleos, 2 GB de RAM e 10 GB livres de disco. Um plano de 4 GB ou mais dá folga para os builds e o banco de dados.

### A Hostinger oferece Coolify?
A página de VPS dela lista o Coolify como opção de painel de controle entre as escolhas de stack, e a documentação do Coolify lista a Hostinger como provedor de provisionamento.

### Os preços da Hetzner incluem IVA?
A página de cloud que consultei mostrava preços em euros, sem IVA.

### Qual um iniciante deve escolher?
Comece pela Hetzner no primeiro VPS e migre para a Hostinger depois, se decidir que precisa de um plano de longo prazo. Esse é o meu conselho, não um resultado medido.

### Posso migrar depois?
Pode. Leve o app com um redeploy para um servidor novo e mantenha os backups do banco de dados. Veja [Adicionar vários servidores ao Coolify](/blogs/add-multiple-servers-coolify).

## Próximos passos

- Instalar: [Hospede um app Next.js em um VPS com Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Instalar em qualquer um dos dois: [checklist de instalação de VPS Hetzner e Hostinger com Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- Noções básicas de servidor: [Comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).
- O lado do domínio: [O registrador de domínios mais barato para desenvolvedores](/blogs/cheapest-domain-registrar-for-developers).

Se você publica páginas de comparação como esta, o [Rankizz](rankizz:inline-comparison-tracking) acompanha como uma página ranqueia e é citada pela busca com IA.

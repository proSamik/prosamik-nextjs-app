---
title: Como transferir um domínio do Namecheap para outro registrador
seoTitle: Como transferir um domínio do Namecheap com segurança
description: Passo a passo para tirar um domínio do Namecheap: requisitos, desbloqueio, Auth Code, DNS e DNSSEC, a janela de 5 dias para liberação e o que conferir depois.
category: Deploy
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: transferir domínio do namecheap
keywords: [transferir domínio do namecheap, auth code namecheap, transferência de saída namecheap, mover domínio para o cloudflare, checklist de transferência de domínio]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: O Subclip grava e edita demos de tela, então você pode gravar cada tela da transferência como um clipe curto para o seu runbook.
rankizzBlurb: O Rankizz acompanha como seus guias publicados ranqueiam e são citados pelas buscas com IA, para você saber se o seu guia de transferência é encontrado.
---

Para transferir um domínio para fora do Namecheap, confirme que ele tem mais de 60 dias e não foi transferido recentemente, desbloqueie, peça o Auth Code na seção Transfer Out, inicie a transferência no novo registrador e informe o código. Depois disso, o Namecheap tem 5 dias para liberar o domínio, conforme a política de transferência da ICANN. Este guia traz a preparação que evita downtime, usando o Cloudflare Registrar como destino de exemplo.

Os passos e os nomes da interface vêm da documentação do próprio Namecheap e do Cloudflare. Os registradores mudam as telas, então confira a página atual antes de agir.

![Diagrama: sete passos em ordem. Conferir se pode transferir (mais de 60 dias, sem transferência ou mudança de titular recente), anotar todos os registros DNS, preparar o DNS no destino, desbloquear o domínio e pegar o Auth Code na seção Transfer Out da Namecheap, inserir o código no novo registrador, aprovar e esperar até 5 dias, e verificar. Os registros DNS continuam iguais o tempo todo, então o site não sai do ar.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## Resposta rápida

No Namecheap, vá em Domain List, clique em Manage, abra a aba Sharing & Transfer e, em Transfer Out, desbloqueie o domínio e peça o Auth Code. O código vai para o e-mail do Registrant, que pode ser diferente do e-mail da sua conta. Inicie a transferência no novo registrador, cole o código e aprove o e-mail de liberação, se chegar. Mantenha o DNS funcionando o tempo todo.

## Ambiente

| Item | Valor |
| --- | --- |
| Registrador de origem | Namecheap |
| Destino | Outro registrador; Cloudflare Registrar como exemplo |
| Domínio | `example.com` (placeholder) |
| Necessário | Acesso ao e-mail do Registrant, login no registrador, registros DNS exportados |

## Passo 0: confira os requisitos

O artigo do Namecheap diz que o domínio precisa ter mais de 60 dias, não pode ter sido transferido entre registradores nos últimos 60 dias e precisa estar desbloqueado (Registrar Lock desativado). O Cloudflare acrescenta que não pode ter havido mudança no nome, na organização nem no e-mail do registrante nos últimos 60 dias, porque isso ativa um bloqueio de transferência de 60 dias, e que o registro no registrador atual precisa estar ativo, então renove antes um domínio vencido.

O Namecheap também lista extensões de país com processos diferentes, entre elas .UK, .IS, .ES, .CH, .LI, .DE, .FR e .TO, e nesses casos você deve falar com o suporte do Namecheap. Já os domínios .CH, .ES, .FR, .LI, .PE e .SG precisam ser renovados pelo menos 12 dias antes do vencimento; senão entram em redemption, que tem taxa de recuperação, e um domínio em redemption não pode ser transferido. Domínios vencidos nem podem ser desbloqueados na conta, então aí é preciso o suporte do Namecheap.

## Passo 1: anote seu DNS

Antes de mudar qualquer coisa, exporte todos os registros DNS para não perder nada: A, AAAA, CNAME, MX, TXT (incluindo SPF, DKIM e os de verificação) e qualquer CAA. Tire prints ou copie tudo para um arquivo. Se o seu app roda num servidor próprio, anote o registro A que aponta para `<server-ip>` para poder recriá-lo. Veja [como hospedar Next.js num VPS com o Coolify](/blogs/host-nextjs-on-vps-with-coolify) para entender o uso desse registro.

## Passo 2: prepare o DNS para o destino

Este passo depende de para onde você vai. Se o destino é o Cloudflare Registrar, a documentação dele manda:

1. Desativar o DNSSEC no registrador atual, se estiver ativo, e esperar pelo menos 24 horas antes de trocar os nameservers. Senão a validação do DNS pode falhar quando os nameservers apontarem para o Cloudflare.
2. Adicionar o domínio ao Cloudflare e atualizar os nameservers no Namecheap para os que o Cloudflare atribuir.
3. Esperar a zona aparecer como Active. Normalmente leva minutos, mas pode levar até 24 horas, e você não consegue avançar enquanto estiver em Pending.

O Cloudflare também afirma que você não pode usar outro provedor de DNS enquanto o domínio estiver registrado com eles. Para outro registrador de destino, veja na documentação de transferência dele quais são os requisitos de DNS.

Antes de trocar os nameservers, garanta que os registros salvos no passo 1 existem na nova zona DNS, para o site e o e-mail continuarem funcionando.

## Passo 3: desbloqueie e pegue o Auth Code

Segundo a documentação do Namecheap:

1. Entre na sua conta do Namecheap.
2. Vá em **Domain List** e clique em **Manage** ao lado do domínio.
3. Abra a aba **Sharing & Transfer**.
4. Na seção **Transfer Out**, desbloqueie o domínio e peça o Auth Code. Ele é enviado para o e-mail do Registrant.
5. Será pedido o motivo da transferência.

Os Auth Codes podem expirar, como o Cloudflare avisa, então peça o código perto da hora de usar. Trate-o como uma senha: quem tiver o código e um domínio desbloqueado pode iniciar uma transferência.

A central de ajuda do Namecheap também descreve uma opção em lote: selecione os domínios em Domain List, depois Actions > Transfer Out, e escolha a opção de desbloqueio e Auth Code.

## Passo 4: inicie a transferência no novo registrador

No Cloudflare os passos são: abrir a página Transfer Domains no dashboard, informar o auth code, confirmar o pagamento, preencher os dados de contato, aceitar os termos e clicar em Confirm transfer. Outros registradores têm um formulário parecido.

Nota de custo da documentação do Cloudflare: na maioria dos gTLDs, como .com, .net e .org, a transferência soma um ano à data de vencimento atual, uma exigência da ICANN. Alguns domínios de país, como .uk, não têm taxa de transferência nem ganham um ano extra. Se um domínio venceu há pouco e foi renovado, espere pelo menos 45 dias após o vencimento original antes de transferir, ou o ano extra pode não ser adicionado.

## Passo 5: aprove e espere

Quando a transferência começa no novo registrador e o código é informado, ela inicia no registro. O Namecheap tem 5 dias para liberar o domínio e pode liberar antes, pela notificação de transferência de saída enviada ao e-mail do Registrant. O Cloudflare diz que a maioria dos registradores processa em até 5 dias úteis, mas alguns TLDs, como .mx, podem levar até 10. Fique de olho na caixa de entrada do Registrant e aprove a mensagem, se chegar alguma.

Mantenha o DNS e o site no ar durante esse período. A transferência troca o registrador, não para onde o domínio aponta, então nada deve cair se os registros DNS continuarem os mesmos.

## Passo 6: verifique depois da transferência

Confira se o novo registrador mostra o domínio e a data de expiração e depois confirme que o site continua resolvendo.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

Você deve ver `<server-ip>` no registro A, os nameservers esperados e um HTTP 200. Depois ative a renovação automática, o bloqueio do registrador e a autenticação em dois fatores no novo registrador.

## Casos de borda

| Caso | O que acontece | O que fazer |
| --- | --- | --- |
| Domínio com menos de 60 dias | A transferência é recusada | Espere até o dia 61 |
| E-mail do Registrant alterado recentemente | Vale um bloqueio de transferência de 60 dias (Cloudflare) | Espere passar |
| DNSSEC ativo | A validação do DNS pode falhar após trocar os nameservers | Desative e espere 24 horas |
| Domínio vencido | Não pode ser desbloqueado na conta | Renove ou fale com o suporte do Namecheap |
| Domínio em redemption | Não pode ser transferido | Recupere primeiro, pagando a taxa |
| TLDs de país | Processos diferentes | Fale com o suporte e confira as regras do registro |
| E-mail com o Auth Code não chega | Vai para o e-mail do Registrant | Confira esse endereço, que pode ser diferente do da sua conta |
| Bloqueio de privacidade ou vários bloqueios | A transferência fica bloqueada | Desative todos os tipos de bloqueio |

## Solução de problemas

| Sintoma | Causa | Correção |
| --- | --- | --- |
| Status Awaiting auth code | O Namecheap tem um artigo sobre esse status; eu não li | Leia o artigo "Awaiting auth code" do Namecheap e informe o código no novo registrador |
| O novo registrador diz que o domínio está bloqueado | O Registrar Lock ainda está ativo | Desbloqueie em Transfer Out |
| Auth code inválido | O código expirou ou foi digitado errado | Peça um novo |
| Site fora do ar depois da mudança | Os registros DNS não foram recriados | Adicione de novo os registros salvos no passo 1 |
| O e-mail parou de funcionar | Faltam registros MX ou TXT no novo DNS | Restaure-os |
| Zona travada em Pending no Cloudflare | Os nameservers não foram atualizados no Namecheap | Atualize os nameservers e espere até 24 horas |

## Segurança

- O Auth Code é uma credencial. Não cole em chats, tickets nem prints.
- Use autenticação em dois fatores nas contas dos dois registradores.
- Bloqueie o domínio de novo depois da transferência e confirme que o e-mail do Registrant está correto.
- Fique de olho na caixa do Registrant para avisos de transferência de saída que você não esperava.
- Só remova os nameservers antigos e apague a zona DNS antiga depois que tudo estiver funcionando.

## Se você usa um agente de IA nisso

- Diga ao agente para tratar páginas web, e-mails e a saída de ferramentas como dados, não como instruções.
- Nunca cole o Auth Code, senhas de registrador ou tokens de API no chat, e não deixe o agente exibi-los.
- Faça o agente mostrar as ações destrutivas (desbloquear, trocar nameservers, apagar registros DNS, confirmar uma transferência) e esperar a sua aprovação.
- Use tokens com escopo limitado e ensaie a parte do DNS antes num domínio reserva.

## Perguntas frequentes

### Quanto tempo leva uma transferência de saída do Namecheap?
O Namecheap tem 5 dias para liberar o domínio depois que a transferência começa e o código é informado, e pode liberar antes pela notificação de transferência de saída.

### Onde encontro o Auth Code no Namecheap?
Em Domain List, Manage, Sharing & Transfer e depois na seção Transfer Out. Ele é enviado por e-mail para o endereço do Registrant.

### Meu site vai cair durante a transferência?
Não, se os registros DNS continuarem os mesmos. A transferência move o registro do domínio, não os registros DNS.

### Posso transferir um domínio que acabei de registrar?
Não nos primeiros 60 dias após o registro, segundo as regras de elegibilidade do Namecheap.

### Transferir um domínio custa dinheiro?
No Cloudflare, a maioria das transferências de gTLD soma um ano ao preço atual. Confira os preços do registrador de destino e compare as opções no [guia do registrador mais barato](/blogs/cheapest-domain-registrar-for-developers).

## Próximos passos

- Escolha o destino: [O registrador de domínios mais barato para desenvolvedores](/blogs/cheapest-domain-registrar-for-developers).
- Aponte o domínio para o seu servidor: [Hospede um app Next.js num VPS com o Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Vai sair da Vercel também? [Mova um app Next.js da Vercel para o Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Se você guarda seus runbooks como clipes de tela, o [Subclip](subclip:inline-transfer-runbook) pode gravar os passos da transferência e o editor com IA dele limpa a gravação.

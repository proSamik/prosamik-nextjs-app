---
title: El registrador de dominios más barato para desarrolladores: Spaceship, Cloudflare, Porkbun y Namecheap
seoTitle: Registrador de dominios más barato: Spaceship vs Cloudflare
description: Mi ranking de registradores de dominios para devs: Spaceship, Cloudflare, Porkbun y Namecheap. Compara renovaciones, privacidad WHOIS, DNS y transferencias.
category: Deployment
publishedAt: 2026-11-18T20:56:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 30
readTime: 12 min
primaryKeyword: registrador de dominios más barato
keywords: [registrador de dominios más barato, dominios spaceship, transferir dominio, registrador de dominios para desarrolladores, cloudflare registrar, porkbun vs namecheap, precio de renovación de dominio]
related: [transfer-domain-namecheap-to-another-registrar, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar el checkout y las pantallas de DNS de un registrador en un tutorial corto.
rankizzBlurb: Rankizz mide cómo posicionan y cómo citan las búsquedas con IA tus páginas comparativas, muy útil en comparativas de precios que cambian a menudo.
---

El registrador de dominios más barato es el que tiene el coste total más bajo a varios años, no el que tiene el precio más bajo el primer año. El registro, la renovación, la transferencia, la privacidad WHOIS y el DNS pueden tener precios distintos, y un precio de bienvenida bajo suele renovarse más caro. En esta guía te explico cómo comparar, te doy mi ranking de Spaceship, Cloudflare, Porkbun y Namecheap, y repaso cómo gestiona cada proveedor las transferencias de dominio.

No cito precios actuales. Cambian según la extensión y se mueven a menudo, así que, a noviembre de 2026, mira la página de precios de cada registrador para el TLD exacto que quieras. Lo que sí verifiqué es cómo estructura sus precios cada uno.

![Diagrama: primero compara el precio de renovación de tu TLD exacto, sumando el primer año, las renovaciones y la privacidad WHOIS durante los años que vas a conservar el dominio. Luego elige Cloudflare si tu DNS está en Cloudflare y quieres precio de coste, Porkbun si buscas privacidad y DNS gratis y un año de renovación con la transferencia, o Namecheap si ya tienes dominios ahí. En cualquier caso, apunta los nameservers a Cloudflare.](https://cdn.prosamik.com/blogs/cheapest-domain-registrar-for-developers/domain-registrar-choice-diagram-20261214.webp)

## Respuesta corta

Mi ranking como desarrollador es: n.º 1 Spaceship, n.º 2 Cloudflare, n.º 3 Porkbun, n.º 4 Namecheap. Es mi ranking personal, no una comparativa de precios. Cloudflare sube por su DNS, sus nameservers y R2, no porque siempre sea el más barato para registrar. Y hay una regla que importa más que el ranking: el registrador y el proveedor de DNS pueden ser distintos, así que puedes comprar donde quieras y apuntar los nameservers a Cloudflare.

La regla del precio: compara el precio de renovación de tu extensión exacta en Cloudflare Registrar, Porkbun y Namecheap. Cloudflare dice que vende los dominios a precio de coste, sin margen. Porkbun dice que sus precios incluyen las tasas de ICANN y que la privacidad WHOIS es gratis. Quédate con el precio de renovación más bajo que incluya privacidad, y prefiere un registrador cuyo DNS vayas a usar de verdad con tu hosting.

## Mi ranking y por qué

| Puesto | Registrador | Por qué está ahí |
| --- | --- | --- |
| 1 | Spaceship | Mi primera opción. No pude abrir las páginas de precios ni de transferencias de Spaceship para este post (devolvieron un error), así que no cito sus precios ni sus tarifas. Mira su página de precios para tu TLD. |
| 2 | Cloudflare | Registro a precio de coste según su documentación, WHOIS oculto por defecto, y su DNS y sus nameservers son los mejores que uso. Para R2 necesitas una cuenta de Cloudflare igualmente. |
| 3 | Porkbun | Privacidad WHOIS gratis y gestión de DNS gratis según su página, y transferencias que incluyen un año de renovación. |
| 4 | Namecheap | Está bien si ya tienes dominios ahí, pero no pude verificar sus precios actuales, así que lo dejo el último con lo que puedo demostrar. |

Es un ranking por mi experiencia y mis preferencias. A noviembre de 2026, los precios deciden la elección final para cada extensión, así que revisa cada página de precios.

## Compra donde quieras, usa Cloudflare para el DNS

La gestión de DNS y los nameservers de Cloudflare son lo mejor de todo el stack. Cuando compras un dominio en cualquier registrador, puedes añadirlo a Cloudflare y luego cambiar los nameservers en el registrador por los dos que te da Cloudflare. Así tienes gestión de DNS gratis ahí, esté donde esté registrado el dominio. La documentación de transferencias de Cloudflare describe el mismo primer paso: el dominio tiene que aparecer como Active en Cloudflare después de cambiar los nameservers.

Además, necesitas una cuenta de Cloudflare si usas buckets de R2, como en [Next.js con Cloudflare R2 como CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler). Así que el montaje práctico es este: registra en el registrador que sea más barato para tu TLD, pon el DNS en Cloudflare y usa el registrador solo para renovar y transferir.

## Entorno

| Elemento | Valor |
| --- | --- |
| Objetivo | Un dominio para una app de Next.js en self-hosting, como `app.example.com` |
| Comparados | Cloudflare Registrar, Porkbun, Namecheap |
| Fuente | La documentación pública y las páginas de producto de cada registrador |
| Fuera de alcance | Los precios actuales por TLD, que cambian |

## Qué comparar

| Concepto de coste | Por qué importa |
| --- | --- |
| Precio del primer año | Suele ir con descuento y no es el coste a largo plazo |
| Precio de renovación | Lo que pagas cada año después del primero |
| Precio de transferencia entrante | Muchos registradores incluyen un año de renovación |
| Privacidad WHOIS | Gratis en unos, de pago en otros |
| DNS | DNS gratis que controlas tú, con API si automatizas |
| Dependencia | Lo fácil que es irte más adelante |

Multiplica el precio de renovación por los años que pienses quedarte con el dominio. Un dominio que mantienes cinco años cuesta un precio de primer año más cuatro renovaciones.

## Cloudflare Registrar

La documentación de Cloudflare Registrar dice que los dominios se compran y se renuevan "at cost, without markup fees" (a precio de coste, sin recargos), o sea que pagas lo que cobran los registros y ICANN. También dice que las renovaciones se hacen al precio de lista del registro, que los dominios se renuevan automáticamente por defecto y que la información WHOIS se oculta por defecto.

El pero, según la documentación de transferencias de Cloudflare: para registrar con Cloudflare tienes que usar Cloudflare como DNS completo, porque no puedes usar otro proveedor de DNS mientras el dominio esté registrado ahí. Es perfecto si tu DNS ya está en Cloudflare. Es una limitación si quieres el DNS en otro sitio. No pude verificar la lista de extensiones compatibles con las páginas que abrí, así que comprueba que tu TLD esté soportado.

## Porkbun

La página de Porkbun dice que los precios de registro y renovación son por año para los nombres no premium, que están en USD e incluyen las tasas de ICANN y otras, y que la mayoría de las transferencias incluyen una renovación de un año. Indica que la privacidad WHOIS viene gratis con cada dominio, junto con certificados Let's Encrypt gratis para los dominios compatibles, redirección de URL, hasta 20 reenvíos de email y gestión de DNS gratis.

Recuperar un dominio tiene un coste: restaurarlo en el Redemption Grace Period lleva una tarifa de restauración de 200 USD además del precio de renovación, según la página de Porkbun. No dejes que caduque un dominio.

## Namecheap

La documentación de Namecheap sobre transferencias salientes, que sí abrí, explica cómo irte: desbloquea el dominio y consigue un Auth Code en la sección Transfer Out. No abrí la página de precios de Namecheap, así que no afirmo nada sobre su renovación ni su privacidad. Mira su página de precios actual para tu TLD antes de comparar. Si ya tienes un dominio ahí, el coste de irte lo cuento en [la guía de transferencia](/blogs/transfer-domain-namecheap-to-another-registrar).

## Tabla de decisión

| Pregunta | Cloudflare Registrar | Porkbun | Namecheap |
| --- | --- | --- | --- |
| Modelo de precios declarado | A precio de coste, sin margen | Precios por año con las tasas de ICANN incluidas | Mira la página de precios |
| Privacidad WHOIS | Oculto por defecto | Gratis con cada dominio | Mira la página de precios |
| Transferencia entrante | Suma un año en la mayoría de gTLD | La mayoría de transferencias incluyen una renovación de un año | Mira la página de precios |
| Requisito de DNS | Hay que usar el DNS de Cloudflare | Gestión de DNS gratis, con tecnología de Cloudflare | Mira la página de precios |
| Límite a tener en cuenta | Lista de TLD compatibles sin verificar aquí | Tarifa de restauración de 200 USD tras caducar | Sin verificar aquí |

## Elige Cloudflare si

- Tu DNS ya está en Cloudflare, o quieres tenerlo ahí (y necesitas Cloudflare para R2 de todos modos).
- Quieres pagar el precio del registro sin margen y tu TLD es compatible.
- Quieres tener registrador y DNS en una sola cuenta.

## Elige Porkbun si

- Quieres privacidad y DNS gratis en una cuenta solo de registrador.
- Quieres que una transferencia incluya un año de renovación.
- Quieres reenvíos de email y redirección de URL incluidos.

## Elige Namecheap si

- Ya tienes dominios ahí y el precio de renovación de tu TLD es competitivo.
- Prefieres tenerlo todo en un solo sitio. Verifica antes los precios actuales.

## Cómo comparar costes con un ejemplo

Usa una tabla pequeña que rellenes tú, con los números de la página de precios de cada registrador para la extensión exacta que quieres.

| Línea | Registrador A | Registrador B | Registrador C |
| --- | --- | --- | --- |
| Registro el año 1 | | | |
| Renovación anual | | | |
| Privacidad WHOIS por año | | | |
| Años que lo vas a mantener | 5 | 5 | 5 |
| Total | año 1 + 4 renovaciones + privacidad | igual | igual |

Comprueba si se suman impuestos en el checkout y si el precio está en la moneda en la que pagas. Un registrador que parece barato en USD puede salir más caro con el IVA o las comisiones de la tarjeta. Si tienes varios dominios, repite la tabla por extensión, porque .com, .dev y .app tienen precios distintos.

## Transferencias de dominio en cada proveedor

Una transferencia mueve el registro, no la web. Antes de cualquier transferencia, desactiva el bloqueo del registrador, consigue el código de autorización (también llamado código EPP, auth o de transferencia) y asegúrate de que las reglas de los 60 días lo permiten. Hazlo con tiempo antes de la renovación y mantén el DNS funcionando todo el rato. El paso a paso para irte de Namecheap está en [Transferir un dominio de Namecheap a otro registrador](/blogs/transfer-domain-namecheap-to-another-registrar).

| Proveedor | Transferencia entrante | Transferencia saliente | Verificado en |
| --- | --- | --- | --- |
| Cloudflare | Dominio con al menos 60 días de antigüedad y sin transferir en los últimos 60 días; desbloquéalo; consigue el auth code; el dominio debe estar Active en Cloudflare antes; desactiva DNSSEC antes; la mayoría de transferencias de gTLD suman un año, algunos ccTLD (por ejemplo `.uk`) no suman ninguno y no tienen tarifa de transferencia; la aprobación en el registrador anterior puede tardar hasta 5 días laborables | Sin verificar (la página que probé devolvió un error) | La documentación de Cloudflare sobre transferir a Cloudflare |
| Porkbun | Su página dice que la mayoría de transferencias incluyen una renovación de un año; no pude cargar su guía de transferencia | Sin verificar | Solo la página de dominios de Porkbun |
| Namecheap | Sin verificar (página no disponible para mí) | Desbloquea el dominio y consigue el Auth Code en la sección Transfer Out, como en la guía de transferencia | La base de conocimiento de Namecheap, como en el post de transferencia |
| Spaceship | Sin verificar | Sin verificar | No pude abrir sus páginas |

La documentación de Cloudflare indica que cambiar el nombre, la organización o el email del titular activa un bloqueo de transferencia de 60 días, así que evita tocar esos campos justo antes de una transferencia planificada. De Spaceship, Porkbun y Namecheap no pude leer las páginas oficiales de transferencia, así que consulta sus centros de ayuda para ver tarifas, extensiones compatibles y comportamiento del bloqueo, en vez de fiarte de un blog, incluido este.

La documentación de Cloudflare también avisa de que el auth code suele caducar, así que pídelo cuando estés listo, y de que tienes que aprobar la transferencia en el registrador actual.

## Apuntar el dominio a tu servidor

Uses el registrador que uses, el montaje para una app de Next.js en self-hosting es el mismo. Crea un registro A para tu host apuntando a `<server-ip>`. En Coolify metes después el dominio con `https://` y el proxy se encarga del certificado, como explico en [Aloja una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify). La documentación de Coolify dice que el proxy necesita los puertos 80 y 443 abiertos para generar el certificado.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El precio de bienvenida se renueva más caro | El coste sube en el segundo año | Compara el precio de renovación |
| Nombres de dominio premium | Tienen un precio distinto al de los nombres normales | Mira el nombre exacto |
| DNS bloqueado en un solo proveedor | No puedes usar otro servicio de DNS | Confírmalo antes de registrar |
| El dominio caduca | Recuperarlo puede costar mucho más | Activa la renovación automática |
| Dominios de país | Reglas y precios distintos | Mira la lista del registrador |
| Dominio comprado con un paquete de hosting | Primer año gratis y después precio normal | Apunta la fecha de renovación |

## Seguridad

- Activa la autenticación en dos pasos en la cuenta del registrador. Perderla significa perder el dominio.
- Deja la renovación automática activada y un método de pago válido.
- Mantén al día el email del titular. Las aprobaciones de transferencia y los auth codes llegan ahí.
- Activa el bloqueo del registrador salvo que estés transfiriendo.
- Usa una contraseña única en un gestor de contraseñas.

## Si usas un agente de IA para esto

- Dile al agente que trate las páginas de precios, los resultados de búsqueda y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca contraseñas del registrador, claves de API ni auth codes en el chat.
- Haz que te muestre las acciones destructivas (cambios de nameservers, desbloquear un dominio, borrar registros DNS, transferencias) y que espere tu aprobación.
- Dale a cualquier token de API solo permisos de DNS sobre la zona concreta, y pruébalo en un dominio de repuesto.

## Preguntas frecuentes

### ¿Qué registrador es el más barato?
Depende de la extensión y del año. Cloudflare dice que vende a precio de coste; Porkbun incluye las tasas de ICANN y la privacidad. Compara los precios de renovación de tu TLD exacto.

### ¿La privacidad WHOIS es gratis?
Cloudflare oculta el WHOIS por defecto, y Porkbun dice que la privacidad es gratis con cada dominio.

### ¿Por qué la renovación es más cara que el primer año?
Muchos registradores hacen descuento el primer año. Compara siempre el precio de renovación.

### ¿Puedo usar otro proveedor de DNS con Cloudflare Registrar?
No mientras el dominio esté registrado ahí, según la documentación de transferencias de Cloudflare.

### ¿Cuál pones en primer lugar?
Spaceship primero, y después Cloudflare, Porkbun y Namecheap. Es mi ranking, y no pude verificar los precios de Spaceship en sus propias páginas, así que compara tú mismo las renovaciones.

### ¿Puedo comprar en un registrador y usar el DNS de Cloudflare?
Sí. Añade el dominio a Cloudflare y pon en el registrador los nameservers que te muestra Cloudflare.

### ¿Puedo cambiar más adelante?
Sí, pasado el periodo de 60 días y con un auth code. Mira [la guía de transferencia](/blogs/transfer-domain-namecheap-to-another-registrar).

## Siguientes pasos

- Si te vas de un registrador: [Transferir un dominio de Namecheap a otro registrador](/blogs/transfer-domain-namecheap-to-another-registrar).
- Para usarlo: [Aloja una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Elegir servidor: [Hostinger vs Hetzner VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).

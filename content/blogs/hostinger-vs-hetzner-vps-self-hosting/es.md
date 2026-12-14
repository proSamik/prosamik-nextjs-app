---
title: Hostinger vs Hetzner VPS para alojar Next.js con Coolify
seoTitle: Hostinger vs Hetzner VPS: cuál elegir para Coolify
description: Hostinger vs Hetzner VPS para Coolify y Next.js: precios, ubicaciones, backups, firewall y por qué tu primer VPS debería empezar en Hetzner.
category: Deployment
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: hostinger vs hetzner vps
keywords: [hostinger vs hetzner vps, hetzner cloud vs hostinger, vps para coolify, vps barato self hosting, vps para nextjs]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar un recorrido en paralelo por el panel de cada proveedor para tu equipo.
rankizzBlurb: Rankizz mide cómo posicionan tus páginas de comparativas y cuándo las cita la búsqueda con IA, algo clave en contenido de "X vs Y" como este.
---

Tanto Hostinger como Hetzner alquilan servidores VPS Linux donde corre Coolify, así que la decisión depende de cómo cobran, dónde están sus servidores y qué incluye cada proveedor. Hetzner Cloud cobra en euros por mes, sin IVA, con CPU compartida o dedicada. Hostinger vende planes KVM fijos que pagas por adelantado por un plazo, con una tarifa de renovación más alta. Esto es una comparativa hecha con las páginas públicas de ambos, no un benchmark.

No he medido el rendimiento de ninguno para este post, así que aquí no hay promesas de velocidad. Los precios y planes cambian a menudo, por eso, a noviembre de 2026, revisa la página de precios de cada uno antes de comprar. Las cifras de abajo son las que mostraban las páginas cuando las consulté.

![Diagrama: un flujo de decisión para tu primer VPS. ¿Primer VPS o todavía aprendes Coolify? Sí lleva a Hetzner Cloud, mensual y barato de rehacer. No pregunta si necesitas Brasil, India, Indonesia o Malasia, lo que lleva a Hostinger. Después, un servidor a largo plazo con RAM, disco y ubicación claros lleva a un plan KVM de Hostinger pagado por adelantado; si no, Hetzner Cloud mes a mes. Los dos corren Coolify.](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## Respuesta rápida

Elige Hetzner Cloud si quieres facturación mensual en euros, ubicaciones en EE. UU., Alemania, Finlandia y Singapur, y opciones de CPU compartida o dedicada. Elige Hostinger si quieres un plan KVM fijo con mucha RAM y NVMe por el precio, backups semanales gratis y una opción de Coolify en su selector de stack, y no te importa pagar por adelantado un plazo largo. Los dos cumplen el mínimo de Coolify (2 núcleos de CPU, 2 GB de RAM y 10 GB libres de disco) en sus planes intermedios.

## Entorno

| Elemento | Valor |
| --- | --- |
| Qué se compara | Hetzner Cloud y Hostinger VPS (KVM) |
| Carga de trabajo | App Next.js más Postgres, gestionados con Coolify |
| Fuente | Las páginas públicas de cada proveedor, consultadas en noviembre de 2026 |
| Fuera de alcance | Benchmarks reales, calidad del soporte, historial de uptime |

## Qué necesita Coolify

La documentación de instalación de Coolify pide 2 núcleos de CPU, 2 GB de RAM y 10 GB libres de disco, en amd64 o arm64, y recomienda un Ubuntu LTS. Dice que una máquina de 1 núcleo y 512 MB puede ejecutarlo, pero no lo recomienda. Un build de Next.js consume mucha memoria, así que un plan de 4 GB o más te da margen para la app, la base de datos y los builds a la vez. Además, Coolify permite añadir más servidores después, como en [la guía de múltiples servidores](/blogs/add-multiple-servers-coolify).

## Tabla de decisión

| Factor | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| Facturación mostrada | Por mes, en euros, sin IVA | Equivalente mensual, pagado por adelantado por un plazo (24 meses en la página) |
| Entrada mostrada en la página | Regular Performance desde 5.49 EUR/mes; Cost-Optimized aparece como no disponible por ahora | KVM 1 desde 6.49 USD/mes con plazo de 24 meses |
| Plan intermedio mostrado | n/a, mira la página de precios | KVM 2: 2 vCPU, 8 GB de RAM, 100 GB NVMe, 8 TB de ancho de banda a 8.79 USD/mes con el plazo |
| Renovación | No se indica en la página que consulté | Se renueva a una tarifa más alta (KVM 2 aparece a 14.99 USD/mes) |
| Tipos de CPU | Compartida (Cost-Optimized, Regular Performance) y dedicada (General Purpose) | KVM, AMD EPYC |
| Ubicaciones | Alemania, Finlandia, Singapur, EE. UU. | La página de documentación lista EE. UU., Brasil, Reino Unido, Alemania, Francia, Lituania, India, Indonesia, Malasia |
| Backups | No se indican en las páginas que consulté | Backups semanales gratis |
| Firewall | No lo verifiqué en las páginas que consulté; revisa la documentación de Hetzner | Gestión de firewall incluida |
| Coolify | Coolify puede aprovisionar servidores de Hetzner | Coolify aparece como opción de panel de control; Coolify puede aprovisionar servidores de Hostinger |
| IPv4 | IPv4 primaria a 0.50 EUR/mes sin IVA | No se indica por separado |
| Garantía | No se indica en la página que consulté | Anuncia garantía de devolución de 30 días |

De las páginas que consulté no pude verificar el tráfico incluido ni el precio de los backups de Hetzner, así que los dejé fuera en vez de adivinar. Mira su página de precios para esas cifras.

## Qué destaca de Hetzner

La documentación de Hetzner describe dos familias: Shared Resources (Cost-Optimized y Regular Performance) y Dedicated Resources (General Purpose, hardware más nuevo). Las instancias compartidas reparten el acceso a la CPU entre varios servidores virtuales. Las dedicadas tienen sus propios recursos de CPU. La página de cloud lista centros de datos en Falkenstein, Núremberg, Helsinki, Hillsboro, Ashburn y Singapur.

La documentación también dice que los servidores cloud no incluyen direcciones IP públicas, y que las IP primarias IPv4 cuestan 0.50 EUR al mes sin IVA. Tenlo en cuenta cuando compares los precios de portada.

Para un sitio personal pequeño, el punto de comparación suele ser Regular Performance compartido. Una app con mucho tráfico y uso constante de CPU es donde los vCPU dedicados empiezan a importar, y ese nivel arranca bastante más arriba en la página que consulté.

## Qué destaca de Hostinger

La página de VPS de Hostinger lista cuatro planes KVM, desde 1 vCPU, 4 GB de RAM y 50 GB NVMe hasta 8 vCPU, 32 GB de RAM y 400 GB NVMe. Todos los planes incluyen AMD EPYC, almacenamiento NVMe, red de 1 Gbps, gestión de firewall, una API pública y un dominio gratis durante un año. Los planes se pagan por adelantado, y la página muestra un primer plazo con descuento y una tarifa de renovación más alta para el mismo plazo.

La página dice que reinstalar un VPS en otro centro de datos borra de forma permanente todos los datos, incluidos backups y snapshots, así que elige bien la ubicación antes de desplegar. También anuncia una garantía de devolución de 30 días y dice que puedes cancelar en cualquier momento.

El pago por adelantado cambia la comparación. Un plazo de 24 meses es un compromiso, y la tarifa de renovación es lo que pagas después. Compara la tarifa de renovación, no solo el precio del primer plazo.

## ¿Eres principiante o es tu primer VPS? Empieza con Hetzner

Mi consejo, basado en la experiencia y no en un benchmark: si eres principiante o este es tu primer VPS, empieza con Hetzner. Úsalo, mira qué hace el servidor y aprende de tus errores ahí. Con facturación mes a mes, equivocarte en la primera elección (una ubicación, un tamaño, una regla de firewall rota) te cuesta poco tirar y rehacer, y es la forma más rápida de aprender Linux, Docker y Coolify. Combínalo con los comandos de [comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).

Cuando Coolify ya corre en un VPS, añadir otros servidores es fácil, porque Coolify los gestiona por SSH. Eso también significa que tu primer servidor no tiene que ser el último, como explico en [Añadir varios servidores a Coolify](/blogs/add-multiple-servers-coolify). Para la instalación paso a paso con cualquiera de los dos proveedores, mira la [checklist de instalación de VPS de Hetzner y Hostinger con Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).

## Cuándo tiene sentido Hostinger a largo plazo

Si, tras llevar un tiempo con un VPS, decides que necesitas un servidor de larga duración, Hostinger tiene sentido. Un plan a largo plazo encaja cuando ya sabes cuánta RAM y disco necesitas, qué ubicación quieres y que la app se quedará todo el plazo. La página que consulté lista backups semanales gratis, gestión de firewall y un dominio gratis durante un año en sus planes. El compromiso es el coste: pagas por adelantado un plazo y la tarifa de renovación es más alta, así que compárala y planifica tu salida. Haz tus propios backups de la base de datos en cualquier caso.

## Elige Hetzner si

- Quieres pagar mes a mes y cambiar el tamaño de los servidores o borrarlos con facilidad.
- Quieres una ubicación en EE. UU., Alemania, Finlandia o Singapur, o una opción de CPU dedicada.
- Piensas montar varios servidores pequeños, por ejemplo un [servidor de build y uno de despliegue](/blogs/add-multiple-servers-coolify).
- No te importa configurar tú mismo los backups y el firewall.

## Elige Hostinger si

- Quieres más RAM y NVMe por dólar en un plan fijo y aceptas un plazo largo pagado por adelantado.
- Quieres backups semanales gratis y un firewall gestionado ya incluido.
- Quieres una ubicación en Brasil, India, Indonesia o Malasia, que son las que lista la página de Hostinger.
- Quieres un selector de stack que ofrezca Coolify al configurar el servidor.

## Elijas el que elijas

Después de comprar, haz los mismos pasos: actualiza el sistema, configura claves SSH, limita el firewall a los puertos que indica Coolify y luego instala Coolify como en [la guía de hosting en VPS](/blogs/host-nextjs-on-vps-with-coolify). Combina el servidor con un registrador del que puedas irte sin problemas, mira [la guía del registrador de dominios más barato](/blogs/cheapest-domain-registrar-for-developers).

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Servidor de Hetzner sin IPv4 | No hay IPv4 pública a menos que añadas una IP primaria | Presupuesta el coste extra de la IPv4 |
| Renovación de Hostinger | La tarifa sube después del primer plazo | Compara la tarifa de renovación |
| Ubicación mal elegida en Hostinger | Reinstalar en otro sitio borra los datos | Haz backup antes, o elige con cuidado |
| CPU compartida con carga constante | El rendimiento puede variar según los vecinos | Pasa a dedicada si los builds o el tráfico son pesados |
| ARM vs amd64 | Las imágenes deben coincidir con la arquitectura de la CPU | Revisa la arquitectura del plan, sobre todo con un servidor de build aparte |
| Precios en distintas monedas | Difíciles de comparar directamente | Convierte y revisa el IVA |

## Seguridad

- Activa el firewall del proveedor y limita SSH a tu propia dirección si puedes. La documentación de Coolify prefiere los firewalls del proveedor porque los puertos publicados por Docker pueden saltarse un UFW simple.
- Abre solo 22, 80 y 443, más 8000, 6001 y 6002 hasta que el panel funcione con un dominio.
- Usa claves SSH, no contraseñas.
- Protege la cuenta del proveedor con autenticación en dos pasos.
- Haz tus propios backups de la base de datos, ofrezca lo que ofrezca el proveedor.

## Si usas un agente de IA para esto

- Dile al agente que trate las páginas de precios, los logs y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca tokens de API ni claves SSH en el chat, y no dejes que el agente los imprima.
- Haz que te muestre las acciones destructivas (borrar un servidor, reinstalar un sistema operativo, cambios de firewall, cambios de DNS) y espere tu aprobación.
- Dale a los tokens de API del proveedor el mínimo alcance, y prueba primero con un servidor desechable.

## Preguntas frecuentes

### ¿Es mejor Hostinger o Hetzner para Coolify?
Los dos funcionan. Decide según cómo cobran y la ubicación. Hetzner factura cada mes en euros sin IVA; Hostinger vende planes fijos que se pagan por adelantado por un plazo.

### ¿Qué tamaño de VPS necesito para Next.js y Coolify?
Coolify necesita como mínimo 2 núcleos, 2 GB de RAM y 10 GB libres de disco. Un plan de 4 GB o más da margen a los builds y a la base de datos.

### ¿Ofrece Hostinger Coolify?
Su página de VPS lista Coolify como opción de panel de control dentro de sus opciones de stack, y la documentación de Coolify incluye a Hostinger como proveedor de aprovisionamiento.

### ¿Los precios de Hetzner incluyen IVA?
La página de cloud que consulté mostraba los precios en euros y sin IVA.

### ¿Cuál debería elegir un principiante?
Empieza con Hetzner para un primer VPS y pásate a Hostinger más adelante si decides que necesitas un plan a largo plazo. Es mi consejo, no un resultado medido.

### ¿Puedo cambiar de proveedor después?
Sí. Mueve la app con un redeploy a un servidor nuevo y conserva los backups de la base de datos. Mira [Añadir varios servidores a Coolify](/blogs/add-multiple-servers-coolify).

## Próximos pasos

- Instalar: [Aloja una app Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Instalar con cualquiera de los dos proveedores: [checklist de instalación de VPS de Hetzner y Hostinger con Coolify](/blogs/hetzner-hostinger-vps-coolify-install-checklist).
- Lo básico del servidor: [Comandos básicos de Linux para VPS](/blogs/basic-linux-vps-commands-self-hosting).
- El lado del dominio: [El registrador de dominios más barato para desarrolladores](/blogs/cheapest-domain-registrar-for-developers).

Si publicas comparativas como esta, [Rankizz](rankizz:inline-comparison-tracking) mide cómo posiciona una página y cuándo la cita la búsqueda con IA.

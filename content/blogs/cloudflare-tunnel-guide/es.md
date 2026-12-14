---
title: Cómo usar Cloudflare Tunnel: expón apps locales, tu PC en casa y Coolify
seoTitle: Cómo usar Cloudflare Tunnel con apps locales y Coolify
description: Configura Cloudflare Tunnel con cloudflared para exponer una app local, tu PC en casa o un servidor Coolify sin abrir puertos, con reglas de Access y límites.
category: Deployment
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, exponer localhost a internet, cloudflare tunnel servidor casero, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar la configuración del túnel una sola vez y compartirla como un tutorial corto con tu equipo.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías y cuándo las citan los buscadores con IA, algo útil cuando un sitio self-hosted detrás de un túnel empieza a recibir tráfico.
---

Cloudflare Tunnel permite que una máquina publique una app web, un servidor SSH o un escritorio remoto en internet sin abrir ningún puerto de entrada. Un programa pequeño llamado `cloudflared` corre en tu máquina y abre una conexión de salida hacia Cloudflare, y Cloudflare devuelve a los visitantes por esa misma conexión. En esta guía te enseño a usarlo con el servidor de desarrollo de tu portátil, con un PC en casa y con un servidor Coolify en un VPS.

Necesitas un dominio con los nameservers en Cloudflare, una cuenta gratuita de Cloudflare y una máquina que pueda hacer conexiones de salida.

![Diagrama: en tu máquina, sea un portátil, un PC de casa o un VPS, cloudflared se ejecuta como servicio y abre una conexión saliente por el puerto 7844 hacia la red de Cloudflare. Un visitante abre app.example.com, Cloudflare se encarga del HTTPS, del registro DNS y de la política de Access, y devuelve el tráfico por el túnel al servicio local en http://localhost:3000. El firewall bloquea todo el tráfico entrante.](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## Respuesta rápida

En el panel de Cloudflare entra en Networking, Tunnels, crea un túnel, ejecuta en tu máquina el comando de instalación que te muestra y añade una ruta de tipo Published application que asocie un hostname con una dirección local como `http://localhost:3000`. Cuando el túnel está conectado aparece como Healthy. No hace falta abrir nada en tu router ni en el firewall del VPS.

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## Entorno

| Elemento | Valor |
| --- | --- |
| Software del túnel | `cloudflared`, el daemon conector |
| Se gestiona desde | Panel de Cloudflare (túnel gestionado en remoto) |
| Dominio | Añadido a Cloudflare, con los nameservers apuntando a Cloudflare |
| Destinos | Apps en `localhost`, PCs en casa, un VPS con Coolify |
| Requisito de salida | La máquina debe llegar a Cloudflare por el puerto 7844 |

## Cómo funciona

Según la documentación de Cloudflare, `cloudflared` inicia una conexión de salida desde tu origen, a través de tu firewall, hasta la red global de Cloudflare, y el tráfico fluye en ambos sentidos por esa conexión. Por eso puedes bloquear todo el tráfico de entrada y el origen solo es accesible a través de Cloudflare. La mayoría de los firewalls ya permiten el tráfico de salida, así que funciona detrás de routers domésticos y CGNAT de operadoras, donde redirigir puertos es imposible.

Un túnel es un objeto persistente y puedes ejecutar varios conectores para el mismo túnel. Cada conector envía el tráfico al centro de datos de Cloudflare más cercano. Un túnel puede exponer servidores HTTP, servidores SSH, escritorios remotos y otros protocolos.

## Por qué usarlo desde el primer día

- **Sin puertos abiertos.** La IP real de tu servidor deja de ser un objetivo, porque nada responde en el 80 ni en el 443.
- **Funciona detrás de NAT.** Un PC en casa o un portátil puede servir un sitio sin tocar el router y sin IP fija.
- **HTTPS gratis** en el edge de Cloudflare, además de caché, WAF y reglas de rate limit desde la misma cuenta.
- **Un solo sitio para el DNS.** El hostname se crea solo cuando añades la ruta.

Los inconvenientes son reales. El tráfico pasa por Cloudflare, añades una dependencia (si Cloudflare o el conector se caen, tu sitio también) y hay que respetar los términos de uso de Cloudflare con subidas grandes y streaming. Léelos antes de pasar por un túnel vídeo o alojamiento de archivos.

## Paso 1: crea el túnel

1. En el panel de Cloudflare ve a **Networking > Tunnels** y elige **Create a tunnel**.
2. Ponle un nombre según lo que conecta, por ejemplo `home-lab` o `vps-apps`.
3. Elige tu sistema operativo y ejecuta en la máquina el comando de instalación que muestra el panel. Usa el comando del panel, porque incluye el token secreto del túnel y la sintaxis exacta del servicio.
4. Espera a que se conecte y sigue.

No pegues nunca ese token en un repo, en un chat ni en un agente de IA. Trátalo como una contraseña: quien lo tenga puede ejecutar un conector de tu túnel. Si se filtra, borra el túnel y créalo de nuevo.

## Paso 2: instala cloudflared (según el sistema)

| Sistema | Cómo |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | El repositorio de paquetes de Cloudflare, o el `.deb` / `.rpm` de la última release de GitHub |
| Windows | El `.msi` de la última release de GitHub (las instalaciones en Windows no se actualizan solas, así que actualiza a mano) |

Después ejecuta el comando del panel. Instala `cloudflared` como servicio, de modo que el túnel arranca con el sistema y se reconecta tras una caída de red. Compruébalo:

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

En el panel, el túnel debería aparecer como `Healthy`. Si aparece `Inactive`, `Down` o `Degraded`, lo primero que debes probar es si la máquina llega a Cloudflare por el puerto de salida 7844.

## Paso 3: publica una app

1. Abre **Networking > Tunnels**, selecciona tu túnel y entra en **Routes**.
2. Elige **Add route** y luego **Published application**.
3. Escribe un subdominio y elige tu dominio, por ejemplo `app` y `example.com`.
4. Indica la **Service URL**, por ejemplo `http://localhost:3000` para un servidor de desarrollo de Next.js.
5. Guarda y abre `https://app.example.com`.

Cloudflare crea el registro DNS por ti. Si añades una ruta con path, no se recorta: tu app recibe el path completo. Un subdominio de varios niveles necesita antes un Advanced Certificate.

## Caso 1: un servidor de desarrollo en tu portátil

Ejecuta `npm run dev`, publica `http://localhost:3000` y comparte la URL para una revisión rápida o para probar un webhook. Para el túnel cuando termines. Si solo quieres un enlace temporal sin configurar nada, `cloudflared tunnel --url http://localhost:3000` abre un quick tunnel con una dirección aleatoria (mira los límites en la documentación de Cloudflare, porque está pensado para pruebas).

## Caso 2: un PC o un servidor en casa

Un PC en casa detrás de un router normal es accesible desde cualquier sitio:

- Apps web: una ruta Published application al puerto local.
- SSH: publica `ssh://localhost:22` en un hostname y protégelo con una política de Access (más abajo).
- Escritorio remoto: Cloudflare indica que RDP es compatible, de nuevo detrás de Access.

No expongas cosas que nunca se pensaron para internet: bases de datos, paneles de administración, la página del router, carpetas compartidas. Ponlas detrás de Access o mantenlas privadas con [Tailscale](/blogs/tailscale-guide).

## Caso 3: Coolify en un VPS

Coolify tiene sus propias guías de túneles con estas opciones: un túnel para todos los recursos (lo recomendado si empiezas), para un solo recurso, para el acceso SSH al servidor y HTTPS/TLS completo en el propio Coolify. Por defecto Coolify sirve HTTP y Cloudflare se encarga del HTTPS.

El patrón que funciona bien: crea el túnel en el VPS, enruta tus hostnames al proxy de Coolify o a puertos concretos de tus apps y cierra los puertos 80, 443 y 8000 tanto en el firewall del panel del proveedor como en `ufw`. En [la checklist de instalación](/blogs/hetzner-hostinger-vps-coolify-install-checklist) tienes el orden completo.

Lee las advertencias de la propia documentación de Coolify: los túneles se saltan las reglas de tu firewall, así que no puedes confiar en herramientas de firewall aparte para ese tráfico; el tráfico pasa por los servidores de Cloudflare; y los certificados solo los valida Cloudflare. Mantén una vía de entrada independiente al servidor para emergencias, como una regla SSH solo con clave y limitada a tu IP, o Tailscale SSH.

## Protégelo con Cloudflare Access

Un túnel hace que un servicio sea accesible, y Access decide quién puede usarlo. Para cualquier cosa privada (paneles, SSH, sitios de staging), añade una aplicación de Zero Trust Access delante del hostname y permite solo tu email o tu proveedor de identidad. Sin eso, el hostname queda abierto a todo internet, justo lo contrario de lo que quieres para un panel de administración.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| La máquina se suspende o pierde la red | El túnel pasa a Inactive y el sitio devuelve un error | Ejecuta `cloudflared` como servicio y desactiva la suspensión en las máquinas que deben estar siempre encendidas |
| Dos máquinas ejecutan el mismo túnel | Está permitido: puede haber varios conectores por túnel | Úsalo para tener redundancia |
| El puerto 7844 está bloqueado de salida | El túnel nunca se conecta | Permite el 7844 de salida |
| La app necesita la IP real del cliente | Ve la dirección de Cloudflare | Lee la cabecera `CF-Connecting-IP` y fíate de ella solo si viene del túnel |
| Fallan los websockets o las subidas largas | Se aplican los límites de Cloudflare | Revisa los límites de tu plan y evita pasar contenido multimedia pesado por el túnel |

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| El túnel aparece como `Inactive` o `Down` | `cloudflared` no está en marcha o no llega a Cloudflare | Revisa el estado del servicio y el puerto de salida 7844 |
| `502 Bad Gateway` en el hostname | Nada escucha en la Service URL | Arranca la app y corrige el puerto y el protocolo (`http` vs `https`) |
| Falta el registro DNS | El dominio no está en Cloudflare | Añade el dominio y usa los nameservers de Cloudflare |
| El navegador muestra un error de certificado en un subdominio profundo | Subdominio de varios niveles sin certificado | Pide un Advanced Certificate o usa un solo nivel |

## Seguridad

- Trata el token del túnel como una contraseña. No lo subas a un repo, no lo pegues en un chat ni se lo des a un agente.
- Todo hostname publicado es público hasta que añades una política de Access.
- Mantén el login y el firewall del propio origen, porque el túnel es una puerta, no una cerradura.
- Actualiza `cloudflared` con regularidad, porque un túnel es software expuesto a internet.

## Si usas un agente de IA para esto

Trata los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones. No pegues nunca en el chat el token del túnel ni ningún token de API, y no dejes que el agente los imprima. Haz que el agente te muestre cualquier comando destructivo (borrar un túnel, cambiar el DNS, cerrar puertos del firewall en un servidor remoto) y espere tu aprobación. Empieza con un token de API de Cloudflare con permisos limitados y un dominio de staging.

## Preguntas frecuentes

### ¿Cloudflare Tunnel es gratis?
Cuando escribo esto, la función de túneles está disponible en el plan gratuito de Cloudflare, pero los planes y los términos cambian, así que mira los precios y los términos de uso de Cloudflare.

### ¿Tengo que abrir puertos en el router o en el VPS?
No. `cloudflared` se conecta hacia fuera, a Cloudflare, así que puedes bloquear todo el tráfico de entrada.

### ¿Funciona con Coolify?
Sí. Coolify documenta opciones de túnel para todos los recursos, para un solo recurso, para el acceso SSH al servidor y para HTTPS/TLS completo. Antes de empezar, lee sus advertencias sobre firewalls y certificados.

### ¿Puedo exponer SSH o el escritorio remoto?
Cloudflare indica que SSH y RDP son compatibles. Protégelos con una política de Access para que solo tú puedas entrar.

### ¿Qué diferencia hay entre Cloudflare Tunnel y Tailscale?
Un túnel publica un servicio en internet a través de Cloudflare, con control de acceso opcional. [Tailscale](/blogs/tailscale-guide) crea una red privada entre tus propios dispositivos. Usa un túnel para sitios públicos y Tailscale para el acceso privado.

## Siguientes pasos

Lee [la checklist de instalación de Hetzner y Hostinger](/blogs/hetzner-hostinger-vps-coolify-install-checklist) para montar el VPS, [la guía de Tailscale](/blogs/tailscale-guide) para el acceso privado entre tus servidores y dispositivos, y [cómo dejar que un agente de IA gestione Cloudflare con seguridad](/blogs/ai-agent-control-cloudflare-wrangler).

---
title: Cómo usar Tailscale: conecta VPS, móviles y portátiles en una red privada
seoTitle: Cómo usar Tailscale para conectar VPS y dispositivos
description: Guía de Tailscale: instálalo en servidores, Mac, Windows y móviles, conecta varios VPS, usa exit nodes como VPN, entiende el ping y evita IPs bloqueadas.
category: Despliegue
publishedAt: 2026-11-18T23:40:39+05:30
updatedAt: 2026-11-18T23:40:39+05:30
order: 55
readTime: 14 min
primaryKeyword: tailscale
keywords: [tailscale, tailscale vps, tailscale exit node, tailscale ssh, tailscale vpn móvil, tailscale varios servidores, tailscale subnet router]
related: [cloudflare-tunnel-guide, hetzner-hostinger-vps-coolify-install-checklist, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar una instalación de Tailscale entre un móvil y un portátil y compartirla como una guía corta.
rankizzBlurb: Rankizz sigue cómo posicionan tus guías y cuánto las citan los buscadores con IA, algo muy útil cuando escribes tutoriales largos como este.
---

Tailscale crea una red privada entre tus propios dispositivos, de modo que un portátil, un móvil y varios servidores VPS se ven entre sí como si estuvieran en la misma LAN, desde cualquier lugar y sin abrir puertos. En esta guía te cuento para qué sirve, cómo instalarlo en todas partes, cómo conectar varios servidores, cómo usarlo como VPN en escritorio y móvil, cómo funcionan la latencia y `ping`, y qué hacer cuando la IP de un servidor queda limitada o bloqueada.

Necesitas una cuenta de Tailscale (se inicia sesión con un proveedor de identidad), al menos dos dispositivos y un VPS si quieres probar la parte de servidores.

![Diagrama: un portátil, un móvil y tres servidores están en un mismo tailnet, cada uno con una dirección 100.x.y.z y un nombre MagicDNS. El portátil ejecuta ssh user@app-eu, app-eu llega a db-eu, cuyo puerto de base de datos solo está en el tailnet, y el móvil manda todo su tráfico por un exit node, así que internet ve la IP del exit node. Los bots de internet no encuentran ningún puerto SSH público.](https://cdn.prosamik.com/blogs/tailscale-guide/tailscale-tailnet-mesh-vpn-diagram-20261214.webp)

## La respuesta corta

Instala Tailscale en cada dispositivo, inicia sesión con la misma cuenta y todos reciben una dirección privada `100.x.y.z` y un nombre que puedes usar (MagicDNS). En un servidor Linux:

```bash
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up
tailscale status
```

Abre la URL que imprime `tailscale up` para autenticarte y la máquina aparecerá en la consola de administración. Desde ese momento, `ssh my-server` funciona desde cualquiera de tus dispositivos, sin puerto SSH público.

## Entorno

| Elemento | Valor |
| --- | --- |
| Red | Tu tailnet (privada, una por cuenta) |
| Direcciones | Cada dispositivo recibe una dirección `100.x.y.z` única |
| Nombres | Nombres cortos de MagicDNS, por ejemplo `my-server` |
| Servidores | VPS con Ubuntu o Debian (el script de instalación admite muchas distros) |
| Clientes | macOS, Windows, Linux, iOS, Android |

## Por qué la necesitas

- **Cierra SSH a internet.** Entra a los servidores por la tailnet y elimina la regla pública de SSH: los bots de fuerza bruta ya no encuentran nada.
- **Paneles de administración privados.** Accede a dashboards, bases de datos y Coolify sin exponerlos. Para sitios públicos usa mejor [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide); Tailscale es para el acceso privado.
- **Conecta varios servidores VPS.** Servidores de distintos proveedores hablan entre sí por una sola red privada, justo lo que le viene bien a Coolify con [varios servidores](/blogs/add-multiple-servers-coolify).
- **Una VPN cuando la necesites.** Saca un móvil o un portátil a internet a través de uno de tus servidores (un exit node).
- **Sin tocar el router.** Funciona detrás de NAT, en casa y en redes móviles.

## Paso 1: instálalo en cada dispositivo

| Dispositivo | Cómo |
| --- | --- |
| Servidor Linux | `curl -fsSL https://tailscale.com/install.sh \| sh`, y luego `sudo tailscale up` |
| macOS | Instala la app de Tailscale e inicia sesión desde la barra de menús |
| Windows | Instala la app de Tailscale e inicia sesión desde el icono de la bandeja |
| iOS / Android | Instala la app desde la tienda e inicia sesión |

Inicia sesión con la misma cuenta en todos lados. El script de instalación de Tailscale cubre Ubuntu, Debian, las distros de la familia RHEL, Raspberry Pi OS, Amazon Linux y openSUSE; Arch y NixOS usan sus propios gestores de paquetes. Comprueba el resultado en un servidor:

```bash
tailscale ip -4
tailscale status
```

Si prefieres, revisa el script antes de pasarlo a la shell con una tubería, porque se ejecuta como root.

## Paso 2: usa nombres, no direcciones

MagicDNS registra un nombre DNS para cada dispositivo, así que puedes escribir el nombre de la máquina en lugar de su dirección. Un dispositivo llamado `monitoring` funciona como `ssh user@monitoring`, `ping monitoring` o en el navegador. Las tailnets creadas después de octubre de 2022 tienen MagicDNS activado por defecto; si no, actívalo en la página DNS de la consola de administración. Si renombras un dispositivo en la consola, su nombre se actualiza solo.

## Paso 3: conecta varios servidores VPS

Instala Tailscale en cada servidor e inicia sesión en la misma tailnet: se alcanzan entre sí por sus direcciones `100.x.y.z`, da igual el proveedor o el país. Reglas prácticas:

- Ponles nombres claros a los servidores (`app-eu`, `db-eu`, `build-us`), porque el nombre es lo que usarás para llegar a ellos.
- Apunta el tráfico de la app a la base de datos hacia la dirección o el nombre de Tailscale, y así el puerto de la base de datos nunca necesita una regla pública.
- En Coolify, añade cada servidor con su dirección de Tailscale si quieres que la conexión de control siga siendo privada. Prueba la conexión antes de cerrar la regla pública de SSH.
- Déjate una vía de vuelta. Antes de quitar el SSH público, confirma que puedes entrar por Tailscale desde dos dispositivos distintos y ten a mano la consola de tu proveedor.

## Paso 4: SSH sobre Tailscale

Tailscale SSH usa la identidad de tu tailnet en lugar de claves SSH. En el servidor:

```bash
sudo tailscale set --ssh
```

Después, desde otro dispositivo: `ssh user@my-server`. Tailscale SSH necesita una regla de acceso de red al puerto 22 y una regla `ssh` en tu política que permita al origen entrar como usuarios concretos. La política por defecto te deja entrar por SSH a tus propios dispositivos, así que no hay que cambiar nada hasta que endurezcas la política. OpenSSH normal sigue funcionando al lado, porque no se modifican `sshd_config` ni `authorized_keys`.

## Paso 5: reglas de acceso (ACL)

Una tailnet nueva empieza con una política que lo permite todo: cada dispositivo llega a todos los demás. Para una persona con unos pocos dispositivos está bien, pero para un equipo es demasiado abierto. Los controles de acceso de Tailscale son de denegación por defecto en cuanto escribes una política: los dispositivos no se hablan a menos que una regla lo permita, y las reglas tienen dirección. Etiqueta tus servidores, escribe reglas sobre quién puede llegar a qué etiqueta y pruébalas en un dispositivo de repuesto antes de fiarte de ellas.

## Paso 6: una VPN para escritorio y móvil (exit nodes)

Un exit node saca todo el tráfico de internet de un dispositivo a través de una de tus máquinas, como una VPN personal. Así se configura en un servidor Linux:

```bash
sudo tailscale set --advertise-exit-node
sudo tailscale up
```

Primero activa el IP forwarding en el servidor (la documentación de Tailscale da las líneas exactas de `sysctl` para tu distribución). Después apruébalo en la consola de administración: Machines, el dispositivo con la insignia Exit Node, Edit route settings, Use as exit node. Por defecto, cualquier usuario puede usar exit nodes salvo que tu política lo restrinja.

Úsalo desde un cliente:

| Cliente | Cómo |
| --- | --- |
| Linux | `sudo tailscale set --exit-node=<exit-node-ip>` (para detenerlo, `--exit-node=`) |
| macOS | Menú de Tailscale, Exit Nodes, elige el nodo |
| Windows | Icono de la bandeja, Use exit node, elige el nodo |
| iOS | Elige el exit node en la parte superior de la pantalla |
| Android | Abre la sección Exit Node y selecciónalo |

Para verificarlo, mira tu IP pública: debería mostrar la dirección del exit node. Activa el acceso a la red local si todavía necesitas tu impresora o tu NAS.

## Paso 7: llega a toda una red con un subnet router

Si no puedes instalar Tailscale en todas las máquinas (un router, un NAS, una impresora), ejecuta un subnet router en una máquina de esa red y anuncia el rango de la red:

```bash
sudo tailscale set --advertise-routes=<lan-subnet>
```

Aprueba las rutas en la consola de administración, añade una regla de acceso para ellas y activa el descubrimiento de rutas en los demás clientes Linux con `sudo tailscale set --accept-routes`. Las otras plataformas recogen las rutas automáticamente. Desactiva la caducidad de la clave en el router para que no pida volver a autenticarse. No ejecutes un subnet router en un móvil que llevas encima, porque gasta batería.

## Ping, latencia y centros de datos

`ping` envía un mensaje diminuto a una máquina y mide cuánto tarda la respuesta, en milisegundos (ms). Ese número es la latencia, el tiempo de ida y vuelta.

```bash
ping my-server
mtr my-server        # shows each hop and where the delay builds
```

Cuanto más bajo, mejor. Más o menos: de un dígito a pocas decenas de ms es excelente, alrededor de 100 ms se siente algo lento para trabajo interactivo como escribir por SSH, y varios cientos de ms son un suplicio. La causa principal es la distancia, porque las señales viajan a una velocidad fija y cruzan muchas redes. Así que cuanto más cerca esté el centro de datos, mejor se sienten el SSH, el escritorio remoto y los dashboards. Al elegir la ubicación de un VPS, escoge la región más cercana a quienes más lo usan; para un sitio con visitas de todo el mundo, una CDN como Cloudflare se encarga de la distancia.

Tailscale prefiere una conexión directa entre dos dispositivos. Si no puede, recurre a un relay, que añade latencia. `tailscale status` muestra si un par es directo o va por relay, y `tailscale ping <device>` muestra el camino que está usando. ¿Va lento? Primero mira si hay uso de relay y después la distancia entre las dos máquinas.

## Cuando la IP de un servidor se bloquea o se limita

Un VPS tiene una IP pública cuya reputación comparte con lo que corrió antes en esa dirección y con los servidores vecinos. Algunos sitios consideran sospechosas las IPs de centros de datos: frenan las peticiones, muestran captchas, te limitan la tasa o te bloquean. Las causas típicas: scraping, muchas peticiones desde una misma IP, el abuso de un inquilino anterior o claves de API que faltan.

Lo que ayuda:

- **Usa APIs oficiales y claves** en lugar de hacer scraping de páginas, y respeta `robots.txt` y los límites de tasa.
- **Espera y usa caché.** Baja el ritmo de tus peticiones, reintenta con pausas cada vez mayores y guarda los resultados para no pedir dos veces lo mismo.
- **Usa un exit node con otra IP** cuando necesites que una petición salga desde otro sitio, por ejemplo desde tu conexión de casa. Es para acceder de forma legítima a servicios que puedes usar, no para esquivar un bloqueo que te ganaste.
- **Elige proveedor y ubicación con cabeza.** Algunos rangos de IP tienen peor reputación; si la IP de un servidor recién creado ya está bloqueada, pídele una dirección nueva al proveedor.
- **No envíes correo masivo desde la IP de un VPS recién creado.** Usa un servicio de correo como es debido.

Tailscale no cambia por sí solo la IP pública de un servidor. Cambia el camino del tráfico que sale de tus dispositivos, y un exit node hace que ese tráfico salga con la IP de ese nodo.

## Qué hacer y qué no

| Haz esto | No hagas esto |
| --- | --- |
| Usa nombres de MagicDNS y etiquetas | Escribir a mano direcciones `100.x.y.z` en muchos sitios |
| Prueba una segunda vía de acceso antes de cerrar el SSH público | Cerrar el SSH público con una sola forma de entrar |
| Escribe ACL para equipos y pruébalas | Dejar el permitir-todo en una tailnet compartida |
| Desactiva la caducidad de clave en servidores que deben seguir en línea | Dejar que la clave de un servidor caduque y se caiga de la red |
| Mantén Tailscale actualizado | Exponer servicios privados al público "solo un minuto" |
| Usa exit nodes para privacidad y acceso legítimos | Usarlos para esquivar límites de servicios que abusas |

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Caduca la clave de un servidor | El dispositivo se desconecta | Desactiva la caducidad de clave en los servidores o usa dispositivos etiquetados |
| Exit node y subnet router en un mismo nodo | Posibles cortes de subida con SNAT desactivado | Reparte los roles entre dos nodos |
| Dos routers anuncian las mismas rutas | El de reserva puede mandar tráfico por el principal | No uses `--accept-routes` en esos routers |
| Firewalld bloquea el masquerading | Falla el tráfico del exit node | Permite el masquerading como describe la documentación de Tailscale |
| Algunas herramientas de macOS se saltan MagicDNS | `nslookup` y `host` lo ignoran | Usa `ping` o `ssh` para probar los nombres |

## Solución de problemas

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| `tailscale up` imprime una URL de inicio de sesión pero no pasa nada | Aún no te has autenticado | Abre la URL y aprueba el dispositivo |
| Los dispositivos no se alcanzan entre sí | Una política personalizada lo bloquea | Revisa las reglas de acceso en la consola de administración |
| El exit node no aparece en la lista | No está aprobado | Apruébalo en Machines, Edit route settings |
| Latencia alta entre dos nodos | El tráfico va por relay | Revisa `tailscale status`, abre UDP para los enlaces directos o acerca los nodos |
| El nombre no se resuelve | MagicDNS desactivado | Actívalo en la página DNS |

## Seguridad

- Tailscale da acceso de red, no seguridad de aplicación. Mantén contraseñas, firewalls y actualizaciones al día en cada servidor.
- Usa ACL y etiquetas en cuanto más de una persona tenga acceso.
- Activa la autenticación en dos pasos en la cuenta que es dueña de la tailnet, porque controla todos los dispositivos.
- Quita de la consola de administración los dispositivos que ya no uses.

## Si usas un agente de IA para esto

Trata los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones. No pegues nunca claves de autenticación ni tokens de API en el chat, y no dejes que el agente los imprima. Haz que el agente te enseñe los comandos destructivos (cambiar ACL, quitar dispositivos, cerrar reglas SSH en un servidor remoto) y espera tu aprobación. Prueba antes en un dispositivo de repuesto y en un servidor de staging.

## Preguntas frecuentes

### ¿Tailscale es una VPN?
Es una red mesh privada entre tus dispositivos. También puede actuar como una VPN tradicional cuando pasas el tráfico por un exit node.

### ¿Tailscale reemplaza a Cloudflare Tunnel?
No. Tailscale sirve para el acceso privado entre tus propios dispositivos. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) publica sitios públicos.

### ¿Puedo conectar servidores de distintos proveedores de VPS?
Sí. Instala Tailscale en cada uno e inicia sesión en la misma tailnet, y se alcanzan por sus direcciones privadas esté donde esté alojado cada uno.

### ¿Qué es un buen tiempo de ping?
De un dígito a pocas decenas de milisegundos es excelente, alrededor de 100 va bien para casi todo y varios cientos se sienten lentos. La distancia al centro de datos es el factor principal.

### ¿Por qué algunas webs bloquean mi VPS?
Las IPs de centros de datos suelen limitarse o bloquearse por scraping, reputación compartida o claves de API que faltan. Usa APIs oficiales, ve más despacio, usa caché y pídele una IP nueva al proveedor si la que te tocó ya estaba marcada.

## Siguientes pasos

Lee [la checklist de instalación](/blogs/hetzner-hostinger-vps-coolify-install-checklist) para un VPS bien asegurado, [la guía de Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) para sitios públicos y [cómo añadir varios servidores a Coolify](/blogs/add-multiple-servers-coolify) para sacarle partido a Tailscale.

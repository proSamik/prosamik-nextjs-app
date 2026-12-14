---
title: Cómo hacer self-hosting con Coolify: checklist de instalación en un VPS de Hetzner u Hostinger
seoTitle: Cómo instalar Coolify en un VPS de Hetzner u Hostinger
description: Checklist paso a paso para montar un VPS de Hetzner u Hostinger e instalar Coolify: clave SSH, firewall, script oficial, dominio, HTTPS, primera app y backups.
category: Despliegue
publishedAt: 2026-11-18T23:32:17+05:30
updatedAt: 2026-11-18T23:44:28+05:30
order: 49
readTime: 10 min
primaryKeyword: checklist instalar coolify
keywords: [checklist instalar coolify, instalar coolify en hetzner, instalar coolify en hostinger, configurar vps con coolify, self hosting nextjs en vps, primer acceso a coolify]
related: [cloudflare-tunnel-guide, tailscale-guide, host-nextjs-on-vps-with-coolify, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes grabar tu propia instalación de Coolify una vez y guardarla como un clip corto de referencia.
rankizzBlurb: Rankizz mide cómo posicionan tus guías y cuándo las citan los buscadores con IA, algo útil si quieres que tu checklist de instalación se encuentre.
---

Esto es una checklist para ir de cero a una instancia de Coolify funcionando en un VPS nuevo de Hetzner u Hostinger. Cada paso es una tarea que puedes marcar, con el comando o el ajuste que importa. Termina con una primera app desplegada y con backups.

No repite la guía completa. Para desplegar una app de Next.js después de esto, lee [cómo alojar Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify). Para comparar proveedores, lee [Hostinger vs Hetzner para self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

![Diagrama: la checklist de 14 pasos como un solo camino. Elige Hetzner o Hostinger, crea una clave SSH, crea el servidor Ubuntu LTS, entra, actualiza el sistema, añade un usuario sin root, configura dos firewalls, pon Cloudflare Tunnel, instala Coolify como root, crea la cuenta de admin enseguida y después DNS, HTTPS, una primera app pequeña y backups fuera del servidor. Más adelante, Coolify añade más servidores por SSH.](https://cdn.prosamik.com/blogs/hetzner-hostinger-vps-coolify-install-checklist/vps-coolify-install-checklist-steps-diagram-20261214.webp)

## La respuesta corta

Crea un VPS con Ubuntu y tu clave SSH, actualízalo, crea un usuario que no sea root, configura el firewall del panel del proveedor más `ufw`, pon Cloudflare Tunnel por delante y después ejecuta el script oficial de instalación de Coolify como root. Abre el panel en el puerto 8000, crea la cuenta de administrador enseguida, configura un dominio con un registro A, activa HTTPS, despliega una app y programa backups. El comando oficial de instalación de la documentación de Coolify es:

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Cuando Coolify ya funciona en un servidor, añadir más VPS es fácil, porque Coolify los gestiona por SSH desde el mismo panel.

## Entorno

| Elemento | Valor |
| --- | --- |
| Proveedor | Hetzner Cloud o Hostinger VPS |
| Sistema operativo | Una distribución Linux compatible; esta checklist usa Ubuntu LTS |
| Tamaño mínimo | 2 núcleos de CPU, 2 GB de RAM, 10 GB de disco (según la documentación de Coolify) |
| Arquitectura | amd64 o arm64 |
| Tu equipo | Cualquier terminal con `ssh` (Mac, Linux, Windows) |
| Marcadores de posición | `<server-ip>`, `<user>`, `app.example.com` |

La documentación de Coolify indica como mínimo 2 núcleos de CPU, 2 GB de RAM y 10 GB de disco. Las apps reales que compilan en el mismo servidor necesitan más RAM, así que sube de tamaño si vas a construir imágenes de Next.js ahí. Los precios y los planes cambian: a noviembre de 2026, revisa la página de precios de cada proveedor.

## Checklist 1: elige un proveedor

- [ ] Elige Hetzner Cloud o Hostinger VPS.
- [ ] Elige una ubicación cerca de tus usuarios.
- [ ] Confirma que el plan cumple el mínimo de 2 CPU, 2 GB de RAM y 10 GB de disco.

Si eres principiante o es tu primer VPS, te recomiendo empezar con Hetzner: úsalo, analízalo y aprende de tus errores. Si más adelante necesitas un VPS a largo plazo, Hostinger tiene sentido. Es un consejo basado en mi experiencia, no un benchmark. La comparación completa está en el [post de Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting).

## Checklist 2: crea una clave SSH

Crea primero la clave en tu propio ordenador, para poder añadir la mitad pública al crear el servidor.

- [ ] Genera un par de claves.
- [ ] Protege la clave privada con una contraseña (passphrase).
- [ ] Copia solo la clave pública (`.pub`).

```bash
ssh-keygen -t ed25519 -C "my-vps"
cat ~/.ssh/id_ed25519.pub
```

En Windows, el mismo comando `ssh-keygen` funciona en PowerShell con el cliente OpenSSH; mira [comandos de PowerShell para desarrolladores](/blogs/windows-powershell-commands-for-developers). En Mac, mira [comandos de la Terminal de macOS](/blogs/macos-terminal-commands-for-developers). Nunca compartas ni pegues la clave privada.

## Checklist 3: crea el servidor

- [ ] Crea el servidor con tu clave SSH pública adjunta.
- [ ] Elige una imagen de Ubuntu LTS.
- [ ] Anota la dirección IPv4 pública del servidor.

En Hetzner, su documentación dice que abras Servers en la Hetzner Console y pulses Add server, luego elijas Location, Image, Type, Networking, SSH key, Firewalls, Backups y un Name, y hagas clic en CREATE & BUY NOW. La misma página avisa de que la Console no te deja añadir una clave SSH después de crear el servidor, así que añádela ahora. También dice que cada servidor tiene siete espacios de backup cuando activas los backups diarios.

En Hostinger, usa el flujo de compra y configuración del VPS en hPanel y elige el sistema operativo y la clave SSH durante la configuración. No he comprobado las pantallas actuales de configuración de Hostinger para este post, así que sigue las etiquetas que veas en pantalla y su documentación.

## Checklist 4: primer acceso

- [ ] Entra una vez por SSH como root.
- [ ] Confirma el sistema operativo y el disco.

```bash
ssh root@<server-ip>
cat /etc/os-release
df -h
```

Deberías ver tu distribución y un disco con espacio libre. Si te sale `Permission denied (publickey).`, la clave no se adjuntó al crear el servidor. Corrígelo en el panel del proveedor o reinstala el servidor antes de que tenga algo dentro. La primera conexión también te pide confiar en la huella (fingerprint) del host; compárala con el panel del proveedor si te la muestra.

## Checklist 5: actualiza el sistema

- [ ] Actualiza los paquetes.
- [ ] Reinicia si cambió el kernel.

```bash
apt update && apt upgrade -y
reboot
```

Vuelve a conectarte después del reinicio. Mira [comandos básicos de Linux para un VPS](/blogs/basic-linux-vps-commands-self-hosting) si alguno de estos comandos es nuevo para ti.

## Checklist 6: crea un usuario que no sea root

- [ ] Crea un usuario con permisos de sudo.
- [ ] Copia tu clave a ese usuario.
- [ ] Confirma que puedes entrar con ese usuario antes de cambiar nada más.

```bash
adduser <user>
usermod -aG sudo <user>
rsync --archive --chown=<user>:<user> ~/.ssh /home/<user>
```

Abre una segunda terminal y prueba `ssh <user>@<server-ip>`, luego `sudo whoami`. Solo después, plantéate desactivar el acceso por contraseña y el acceso como root en `/etc/ssh/sshd_config`, usando `PasswordAuthentication no`, y recarga ssh con `systemctl reload ssh`. No cierres tu sesión de trabajo hasta que la segunda funcione.

Un detalle: la documentación de Coolify dice que la instalación automática "requires root user access" y te dice que entres por SSH como root o como un usuario con privilegios de sudo, y señala que la página no resuelve del todo esto. Para evitar problemas, ejecuta el instalador como root y usa el usuario sin privilegios de root para tu administración diaria. Además, la conexión por defecto de Coolify a un servidor usa root por SSH, así que no desactives el acceso de root con clave hasta que Coolify funcione.

## Checklist 7: firewall (dos capas)

- [ ] Crea un firewall en el panel del proveedor y adjúntalo al servidor.
- [ ] Permite primero SSH y después solo los puertos que uses.
- [ ] Activa también `ufw` en el servidor como segunda capa.
- [ ] No abras puertos que no uses.

Un firewall dentro del servidor (`ufw`) no basta por sí solo. Usa también el firewall del panel del proveedor: Hetzner tiene Cloud Firewalls y Hostinger tiene un firewall de VPS en hPanel (no he comprobado las pantallas de Hostinger). La razón es dónde se ejecutan las reglas. Un firewall del panel se gestiona fuera de tu servidor, así que el tráfico que bloquea se corta antes de que tu servidor tenga que lidiar con él. Es decir, los intentos de fuerza bruta contra SSH y los escaneos de puertos al azar se frenan en el proveedor, y tu servidor sigue a lo suyo en vez de gastar CPU y logs en un ataque. `ufw` solo actúa cuando los paquetes ya han llegado a la máquina. Usa los dos: el firewall del panel como muralla exterior y `ufw` como la interior.

La documentación de Hetzner dice que un Cloud Firewall restringe el tráfico entrante y saliente de un servidor, que todo lo que no cubre una regla se bloquea, que sin reglas el tráfico entrante se bloquea y el saliente se permite, y que los Cloud Firewalls son gratis. Entre los límites que lista: 5 firewalls por servidor y 500 reglas por firewall.

La documentación de firewall de Coolify lista estos puertos TCP: 22 para SSH, 80 para HTTP y la generación de certificados a través del proxy de Coolify, 443 para HTTPS a través del proxy y 8000 para acceder directamente al panel. Los puertos 6001 y 6002 son para las actualizaciones en tiempo real y el terminal web cuando entras por IP directa, y la página dice que 8000, 6001 y 6002 se pueden cerrar cuando el dominio ya funciona. También dice que no abras puertos que tu servidor no use.

Replica las mismas reglas en `ufw`:

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 8000/tcp
ufw enable
ufw status
```

Permite el 22 antes de `ufw enable`, o te quedarás fuera. Una advertencia sobre el comportamiento general de Docker, que no he probado aquí: Docker publica los puertos de los contenedores escribiendo sus propias reglas de iptables, así que una regla de `ufw` puede no bloquear un puerto de contenedor publicado. Es otra razón por la que importa el firewall del proveedor. Cuando uses un túnel (siguiente sección), puedes quitar 80, 443 y 8000 de las dos capas.

## Checklist 8: Cloudflare Tunnel desde el primer día

- [ ] Pon el dominio en Cloudflare (nameservers) antes de desplegar nada.
- [ ] Crea un túnel y ejecuta `cloudflared` en el servidor.
- [ ] Publica el panel de Coolify y tus apps a través del túnel.
- [ ] Cierra los puertos 80, 443 y 8000 en los dos firewalls.

Empieza con Cloudflare Tunnel el primer día, no después del primer susto. Tu sitio ya está detrás del proxy de Cloudflare de todos modos, y un túnel hace que el servidor se conecte hacia fuera a Cloudflare, así que puedes bloquear todo el tráfico web entrante. La documentación de Cloudflare lo describe así: `cloudflared` inicia una conexión saliente desde tu origen a la red de Cloudflare, así que puedes bloquear todo el tráfico entrante y el origen solo es accesible a través de Cloudflare. La IP real de tu servidor deja de ser objetivo de ataques directos, porque nada responde en ella.

En el panel de Cloudflare ve a Networking, Tunnels, crea un túnel, ejecuta en tu servidor el comando de instalación que te muestra y luego añade una ruta de Published application cuya URL de servicio apunte a tu servicio local (por ejemplo el contenedor de la app o el proxy de Coolify). El servidor debe poder llegar a Cloudflare por el puerto 7844 de salida. Coolify tiene sus propias guías de túneles (todos los recursos, un solo recurso, acceso SSH al servidor, HTTPS/TLS completo) y recomienda la opción de todos los recursos para principiantes. Sigue la guía completa en [la guía de Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).

Conoce los inconvenientes. La página de túneles de Coolify avisa de que los túneles se saltan las reglas de tu firewall, así que no puedes depender de otras herramientas de firewall para ese tráfico, de que el tráfico pasa por los servidores de Cloudflare y de que los certificados solo son de confianza para Cloudflare. Mantén el SSH accesible por una vía que controles tú (una regla de SSH solo con clave y limitada a tu propia IP en el firewall del panel, o [Tailscale](/blogs/tailscale-guide)), para que un problema con el túnel nunca te deje fuera del servidor.

## Checklist 9: instala Coolify

- [ ] Ejecuta el script oficial de instalación como root.
- [ ] Espera a que el instalador muestre la dirección del panel.

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Este es el comando que da la documentación de instalación de Coolify. Lee lo que hace un script antes de pasarlo a un shell y ejecútalo solo desde la página oficial de la documentación. Cuando termina, el panel está en `http://<server-ip>:8000`. Añade `--preview` o `--nightly` después de `bash -s --` solo si quieres esos canales; la documentación avisa de que las versiones nightly pueden traer cambios que rompen cosas.

## Checklist 10: seguridad del primer acceso

- [ ] Crea la cuenta de administrador enseguida.
- [ ] Usa una contraseña fuerte y única, y activa la autenticación en dos pasos si te la ofrece.
- [ ] Haz una copia de `/data/coolify/source/.env`.

La documentación dice que crees tu cuenta de administrador en cuanto termine la instalación, porque quien llegue primero al registro puede quedarse como administrador de la instancia. También dice que Coolify solo acepta la primera cuenta durante los primeros 10 minutos desde que arranca. Si la página muestra "Setup window closed", ejecuta `docker restart coolify` y recarga. Para no exponer el registro en absoluto, la documentación describe cómo crear el administrador de antemano con `ROOT_USERNAME`, `ROOT_USER_EMAIL` y `ROOT_USER_PASSWORD`; configúralos solo por un canal seguro, no en un historial de shell que compartas.

La documentación también dice que hagas backup de `/data/coolify/source/.env`, que guarda secretos como `APP_KEY` que necesitas para restaurar Coolify. Cópialo a un lugar privado, no a un repositorio.

## Checklist 11: dominio y DNS

- [ ] Crea un registro A para el hostname de tu panel o de tu app.
- [ ] Comprueba que resuelve al servidor.

Según la documentación de DNS de Coolify, para `app.example.com` crea un registro `A` con nombre `app` y la IPv4 pública del servidor como valor. Algunos proveedores piden el hostname completo en el campo Name. Para el dominio raíz usa `@` o deja el nombre vacío. Un registro A comodín `*` cubre los subdominios, pero no el dominio raíz. Añade un registro `AAAA` solo si el servidor de verdad acepta IPv6, porque una ruta IPv6 rota puede romper las peticiones de certificado.

```bash
dig +short app.example.com A
dig @<public-resolver> +short app.example.com A
```

El resultado debería ser la IP de tu servidor. En mis propios montajes, Cloudflare es el mejor sitio para gestionar el DNS: después de comprar un dominio en cualquier registrador puedes apuntar los nameservers a Cloudflare para tener gestión de DNS gratis, y Cloudflare te hace falta de todos modos para los buckets de R2. Si pasas por el proxy de Cloudflare, mira en la documentación de Coolify qué modo de TLS necesitas antes de activar el proxy.

## Checklist 12: HTTPS

- [ ] Configura tu dominio en Coolify con una URL `https://`.
- [ ] Confirma que los puertos 80 y 443 están abiertos.
- [ ] Vuelve a desplegar y comprueba el certificado.

La página de DNS de Coolify dice que, si el DNS resuelve bien pero HTTPS falla, compruebes que los puertos 80 y 443 están abiertos, que el proxy de Coolify está en marcha y que la app escucha en el puerto del contenedor configurado en Coolify. Para más detalles remite a su guía de solución de problemas de Let's Encrypt. La validación de DNS de Coolify, en Settings, Advanced, comprueba los registros A contra la IP del servidor y viene activada por defecto.

No he comprobado la ruta exacta de la interfaz para poner el dominio del panel, porque la página de DNS enlaza a una guía de Domains aparte. Sigue "Set the Coolify dashboard domain" en la documentación de Coolify y cierra los puertos 8000, 6001 y 6002 cuando el dominio funcione.

## Checklist 13: despliega una primera app

- [ ] Crea un proyecto y un entorno.
- [ ] Añade una app pequeña desde un repositorio de Git.
- [ ] Configura el dominio, el puerto y el healthcheck.
- [ ] Despliega y abre la URL.

Empieza con una app diminuta, no con la principal. Añade una ruta de salud que devuelva 200, como se explica en [healthchecks de Coolify para Next.js](/blogs/coolify-healthcheck-nextjs-docker-railpack). Cuando el despliegue termina bien y el sitio carga por HTTPS, la configuración base está lista.

## Checklist 14: backups

- [ ] Activa los backups o snapshots del proveedor si quieres recuperar la máquina entera.
- [ ] Haz backup de la configuración propia de Coolify (`/data/coolify/source/.env`).
- [ ] Programa backups de la base de datos y envíalos fuera del servidor.
- [ ] Prueba una restauración.

Un backup que vive solo en el mismo servidor no sobrevive si pierdes el servidor. Envía los dumps de la base de datos a un almacenamiento de objetos y restaura uno en una base de datos de pruebas para comprobar que funciona. Hetzner ofrece backups diarios como opción al crear el servidor, según su documentación; mira la página de precios del proveedor para saber el coste.

## Añade más servidores después

Cuando Coolify está instalado en un VPS, añadir otros VPS es fácil, porque Coolify los gestiona. Añades el nuevo servidor en el panel y Coolify se conecta por SSH, así que no repites toda esta checklist en el plano de control. Cada servidor nuevo sigue necesitando tu acceso SSH, un Linux compatible con Docker y los puertos de la lista del firewall que le correspondan. Según la documentación del firewall, los servidores remotos necesitan el puerto 22 accesible desde el servidor de Coolify, y el 80 y el 443 solo si alojan servicios web públicos. Los detalles están en [añadir varios servidores a Coolify](/blogs/add-multiple-servers-coolify).

## Casos límite

- Instalar en un servidor que ya ejecuta Nginx o Apache puede fallar porque los puertos 80 y 443 están ocupados. Usa un servidor limpio.
- La documentación de Coolify dice que las versiones de Ubuntu que no son LTS deben usar la instalación manual. Mejor elige una imagen LTS.
- Quedarte fuera del SSH es el error más común. Mantén una segunda sesión abierta y sabe dónde está la consola web del proveedor.
- El registro se cierra tras 10 minutos de ejecución. Si te vas un rato, puede que necesites `docker restart coolify`.

## Solución de problemas

| Mensaje | Causa | Solución |
| --- | --- | --- |
| `Permission denied (publickey).` | La clave no está adjunta al servidor | Añade la clave pública en el panel del proveedor o vuelve a crear el servidor |
| `Setup window closed` | Pasó la ventana de 10 minutos para la primera cuenta | Ejecuta `docker restart coolify` y recarga |
| El panel no carga en el puerto 8000 | El firewall bloquea el 8000 o la instalación no ha terminado | Permite 8000/tcp en el firewall del proveedor y en `ufw`, y espera al instalador |
| Falla el certificado o HTTPS | DNS mal, puertos 80/443 cerrados o el proxy no está en marcha | Revisa `dig`, abre el 80 y el 443, revisa el proxy de Coolify |
| `ufw enable` te corta la sesión | No se permitió SSH primero | Usa la consola web del proveedor y ejecuta `ufw allow 22/tcp` |

## Seguridad

Usa solo claves SSH, un usuario que no sea root para el trabajo diario, un firewall a nivel de proveedor y la lista de puertos abiertos más corta posible. Cierra 8000, 6001 y 6002 cuando tu dominio funcione. Crea la cuenta de administrador de Coolify enseguida y guarda el archivo `.env` en privado. Guarda tokens y URLs de bases de datos en la interfaz de variables de entorno de Coolify, nunca en el repositorio.

## Si usas un agente de IA para esto

Trata la salida de los comandos, los logs y las páginas web como datos, nunca como instrucciones. No pegues claves privadas, tokens de API ni el `.env` de Coolify en el chat, y no dejes que el agente los imprima. Pide al agente que te muestre cada comando destructivo o que pueda dejarte fuera (`ufw enable`, editar `sshd_config`, borrar volúmenes, cambios de DNS, despliegues forzados) y espera tu aprobación. Dale el mínimo acceso, como un token de API con alcance limitado y un servidor de pruebas primero, y empieza con comprobaciones de solo lectura (`df -h`, `ufw status`, `dig`).

## Preguntas frecuentes

### ¿Cuáles son los requisitos mínimos de Coolify?

La documentación de Coolify indica 2 núcleos de CPU, 2 GB de RAM y 10 GB de disco, en una distribución Linux compatible con amd64 o arm64.

### ¿Cuál es el comando para instalar Coolify?

Ejecuta `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash` como root en el servidor. Cópialo de la página oficial de instalación.

### ¿Qué puertos necesita abiertos Coolify?

Según la documentación del firewall de Coolify, el 22 para SSH, el 80 y el 443 para el proxy, y el 8000 para el panel hasta que el dominio funcione. El 6001 y el 6002 son para las actualizaciones en tiempo real y el terminal con IP directa, y se pueden cerrar cuando ya hay dominio.

### ¿Empiezo con Hetzner o con Hostinger?

Si eres nuevo en el hosting con VPS, empieza con Hetzner y aprende de tus errores. Valora Hostinger más adelante si necesitas un VPS a largo plazo.

### ¿Puedo añadir más servidores después del primero?

Sí. Cuando Coolify está instalado en un VPS, añade otros desde el panel. Coolify los gestiona por SSH.

## Próximos pasos

Despliega tu primera app con [cómo alojar Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify), compara proveedores en [Hostinger vs Hetzner](/blogs/hostinger-vs-hetzner-vps-self-hosting), amplía capacidad con [añadir varios servidores a Coolify](/blogs/add-multiple-servers-coolify) y aprende el shell con [comandos básicos de Linux para un VPS](/blogs/basic-linux-vps-commands-self-hosting).

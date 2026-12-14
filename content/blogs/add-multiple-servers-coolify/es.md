---
title: Cómo añadir varios servidores a Coolify (servidores remotos y de build)
seoTitle: Cómo añadir varios servidores a Coolify con Next.js
description: Conecta un segundo VPS a Coolify por SSH, valídalo, despliega una app Next.js y, si quieres, añade un servidor de build para no frenar producción.
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: añadir servidor a coolify
keywords: [añadir servidor a coolify, coolify varios servidores, coolify build server, coolify servidor remoto, coolify clave ssh]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes dejar el flujo de añadir y validar un servidor como un clip corto de consulta.
rankizzBlurb: Rankizz mide cómo posiciona y cómo citan las búsquedas con IA una guía de infraestructura publicada, para que sepas si encuentran tu documentación.
---

Coolify gestiona otros servidores por SSH. Para añadir uno remoto le das una clave SSH a Coolify, autorizas esa clave en la máquina y validas la conexión. Después puedes desplegar cualquier recurso en él y, si quieres, dedicar un servidor solo a construir imágenes. Esta guía sigue el flujo documentado por Coolify.

Necesitas una instancia de Coolify en marcha y un segundo servidor Linux al que llegues por SSH.

![Diagrama: el dashboard de Coolify en el servidor Localhost guarda una clave ED25519 y se conecta por SSH, con la clave en authorized_keys, a un servidor de deploy que corre apps, bases de datos y su propio proxy, y a un build server con el rol Builds only que no aloja nada. El build server sube la imagen a un container registry, con docker login en ambos servidores, y el servidor de deploy la descarga y la ejecuta. Apunta el DNS del dominio de la app al servidor de deploy. Validate connection revisa SSH y la host key, el sistema y las herramientas, Docker y Compose, y arranca el proxy.](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## Respuesta rápida

En Coolify, genera una clave ED25519 en Keys & Tokens, pega la clave pública en `~/.ssh/authorized_keys` del servidor nuevo, ve a Servers, New server, escribe la IP, el puerto, el usuario y la clave, y pulsa Validate connection. La validación comprueba SSH, el sistema operativo y las herramientas, instala o verifica Docker y Docker Compose, y arranca el proxy.

## Entorno

| Elemento | Valor |
| --- | --- |
| Coolify | Instancia self-hosted, ya instalada |
| Servidor nuevo | VPS Linux recién creado con SSH accesible |
| Usuario | `root` (el camino documentado; sin root hace falta configuración extra) |
| Tipo de clave | ED25519 generada dentro de Coolify, sin passphrase |

## Por qué añadir un segundo servidor

El servidor Localhost se crea solo en una instalación self-hosted. Según la documentación de Coolify, comparte recursos con el panel y no se puede eliminar, y para producción recomiendan un servidor remoto. Un segundo servidor también te da dónde mover el trabajo pesado: la documentación avisa de que construir y ejecutar en la misma máquina puede dejarla sin respuesta cuando el consumo se dispara.

Coolify describe tres roles.

| Rol | Qué hace |
| --- | --- |
| Localhost | Se crea solo, comparte recursos con el panel |
| Servidor de despliegue | Un servidor Linux tuyo o alquilado que ejecuta apps, bases de datos y servicios |
| Servidor de build | Opcional. Construye imágenes pero no puede alojar aplicaciones, bases de datos ni servicios |

## Paso 1: crea una clave SSH en Coolify

Ve a **Keys & Tokens > Private Keys**, pulsa **New private key** y luego **Generate ED25519**. Abre el icono Edit de la clave, ponle nombre y guarda. Copia la clave pública completa. No le pongas passphrase, porque Coolify tiene que usar la clave sin que nadie esté delante.

## Paso 2: autoriza la clave en el servidor nuevo

Entra al servidor nuevo como root y crea el directorio SSH con permisos estrictos.

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

Abre `~/.ssh/authorized_keys`, pega la clave pública en una línea nueva y guarda. Después ajusta los permisos del archivo.

```bash
chmod 600 ~/.ssh/authorized_keys
```

Si SSH no usa el puerto 22, añade `-p <port>` al comando ssh. La guía de OpenSSH de Coolify también dice que, si desactivas el acceso de root con contraseña, la clave ya tiene que estar en `/root/.ssh/authorized_keys`, la configuración necesita `PubkeyAuthentication yes` y `PermitRootLogin prohibit-password`, y conviene ejecutar `sshd -t` antes de reiniciar el servicio. Deja abierta tu sesión original hasta que una segunda terminal confirme que entras con la clave.

## Paso 3: añade el servidor en el panel

Elige **Servers** en la barra lateral, luego **New server** y después **IP address or domain**. Rellena:

| Campo | Valor |
| --- | --- |
| Name | Una etiqueta que reconozcas |
| IP address or domain | La dirección sin `http://` ni `https://` |
| Port | Normalmente 22 |
| User | `root` en esta guía |
| Private key | La clave que creaste |
| Server role | En Advanced settings: Deployments and builds, Deployments only o Builds only |

Pulsa **Continue**.

## Paso 4: valida

Pulsa **Validate connection**. Coolify prueba SSH y guarda la clave del host, comprueba el sistema operativo y las herramientas, instala o verifica Docker y Docker Compose, registra los datos del servidor y arranca el proxy. Puede tardar varios minutos. Espera a que la página General muestre el servidor como accesible y validado ("Server is reachable and validated").

La documentación avisa de que la validación puede instalar Docker y reiniciar el servicio de Docker, así que los contenedores que ya existan pueden quedar un momento sin servicio. Si puedes, usa un servidor limpio.

## Paso 5: despliega en el servidor nuevo

Al crear un recurso dentro de un proyecto, eliges en qué servidor se despliega. Un servidor validado aparece como destino. Apunta el DNS del dominio de tu app a la dirección del servidor nuevo, porque cada servidor ejecuta su propio proxy para las apps que tiene. Para la parte de proyectos, mira [proyectos y entornos en Coolify](/blogs/coolify-projects-environments-nextjs).

## Paso 6 (opcional): añade un servidor de build

Un servidor de build construye las imágenes de tus aplicaciones en otra máquina. Coolify sube la imagen terminada a un registro de contenedores, y el servidor de despliegue la descarga y la ejecuta. Añade uno cuando las builds se coman demasiada CPU, memoria o disco del servidor de despliegue.

Requisitos según la documentación:

- Un servidor remoto limpio que no ejecute aplicaciones, bases de datos ni servicios.
- Docker Engine instalado, o permiso para que Coolify lo instale.
- Un registro de contenedores al que Coolify pueda subir imágenes y un repositorio para la app (por ejemplo `ghcr.io/example/my-app`).
- La misma arquitectura de CPU que el servidor de despliegue.

Ejecuta `docker login <registry-domain>` en el servidor de build con el usuario SSH. Así se crea `~/.docker/config.json`, que Coolify necesita. Si el repositorio es privado, haz login también en el servidor de despliegue. También puedes configurar el login del registro en **Servers > [server] > Registries**.

Para crearlo, añade el servidor como antes, pero pon **Advanced settings > Server role > Builds only**. En la página General de la aplicación, los ajustes **Docker Image** y **Use a Build Server?** controlan el uso. Un servidor marcado como de build no puede ser destino de despliegue, y la opción de servidor de build no está disponible para aplicaciones Docker Compose.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| El servidor ya ejecuta contenedores | La validación puede reiniciar Docker | Usa un servidor limpio o programa una ventana de mantenimiento |
| Ya hay recursos en un servidor que quieres solo para builds | Coolify desactiva el ajuste de build | Mueve o borra antes los recursos |
| Varios servidores de build | Coolify elige el que tiene menos builds en curso y un hueco libre | Ajusta Concurrent builds |
| Ningún servidor de build utilizable | El fallback puede usar un servidor de despliegue | Desactiva el fallback si las builds no deben pasar por ahí |
| Otra arquitectura de CPU | La imagen del servidor de build no se ejecutará | Haz coincidir amd64 o arm64 |
| Puerto SSH distinto de 22 | La validación agota el tiempo | Pon el mismo Port en el formulario del servidor |

## Solución de problemas

| Error o síntoma | Causa | Solución |
| --- | --- | --- |
| `Permission denied (publickey)` | La clave privada elegida no coincide con ninguna clave pública de `authorized_keys` | Vuelve a pegar la clave pública y revisa los permisos de los archivos |
| Timeout en la validación | IP o puerto incorrectos, o un firewall bloquea SSH desde Coolify | Revisa la dirección, el puerto y el firewall |
| Connection refused | OpenSSH no está en marcha o usa otro puerto | Arráncalo y haz coincidir el puerto en Servers > tu servidor > General |
| El servidor no aparece como destino | No está validado o está marcado como solo builds | Valídalo o cambia el rol |
| Falla la descarga de la imagen al desplegar | Registro privado y sin login en el servidor de despliegue | Haz `docker login` también allí |

## Seguridad

- Usa una clave dedicada para Coolify y guarda su mitad privada solo en Coolify.
- Limita la regla de SSH a la IP del servidor de Coolify. Para un servidor remoto conectado a un Coolify self-hosted, la documentación indica `22/tcp` desde el servidor de Coolify, y `80/tcp` y `443/tcp` solo si el servidor recibe tráfico web público.
- Usa las dos capas de firewall: el del panel del proveedor (filtra el tráfico fuera del servidor, así que los ataques se paran antes de llegar) y `ufw`. Para los puertos de Docker publicados, prefiere el firewall del proveedor, porque pueden saltarse UFW. Para enlaces privados entre servidores, mira [Tailscale](/blogs/tailscale-guide).
- No expongas puertos de bases de datos a todas las direcciones.
- Mantén el servidor actualizado. Coolify tiene una página de parches del servidor para eso.

## Si usas un agente de IA para esto

- Dile al agente que trate los logs, las páginas web y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca claves privadas ni tokens en el chat, y no dejes que el agente los imprima. Comparte solo la clave pública.
- Haz que te muestre los comandos destructivos (cambios en la configuración de SSH, reglas de firewall, reinicios de Docker, borrado de servidores) y que espere tu aprobación.
- Dale los permisos mínimos y prueba el flujo antes en un servidor desechable.

## Preguntas frecuentes

### ¿Necesito root para añadir un servidor a Coolify?
El camino documentado usa `root`. Con otra cuenta, antes tienes que hacer la configuración de usuario no root que explica la documentación de Coolify.

### ¿Puede Coolify aprovisionar el servidor por mí?
Sí. La documentación describe un camino de aprovisionamiento para Hetzner, DigitalOcean, Vultr y Hostinger. Esta guía cubre el camino manual para un servidor que ya tienes.

### ¿Coolify instala Docker en el servidor nuevo?
La validación instala o verifica Docker Engine y Docker Compose.

### ¿Para qué sirve un servidor de build?
Construye las imágenes en otra máquina y las sube a un registro, así las builds no gastan CPU ni RAM del servidor donde corren tus apps.

### ¿Puede un servidor de build alojar también mi app?
No. Un servidor marcado como de build no se puede elegir como destino de despliegue.

## Siguientes pasos

- La instalación base: [Aloja una app Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- Organiza qué corre dónde: [Proyectos y entornos en Coolify](/blogs/coolify-projects-environments-nextjs).
- Lo básico de un servidor: [Comandos básicos de Linux para tu VPS](/blogs/basic-linux-vps-commands-self-hosting).
- Cómo elegir proveedor: [Hostinger vs Hetzner para VPS](/blogs/hostinger-vs-hetzner-vps-self-hosting).

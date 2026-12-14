---
title: Cómo transferir un dominio de Namecheap a otro registrador
seoTitle: Cómo transferir un dominio desde Namecheap sin riesgos
description: Transferencia paso a paso de un dominio fuera de Namecheap: requisitos, desbloqueo, código Auth, DNS y DNSSEC, los 5 días de liberación y qué revisar después.
category: Despliegue
publishedAt: 2026-11-18T21:36:40+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 31
readTime: 9 min
primaryKeyword: transferir dominio de namecheap
keywords: [transferir dominio de namecheap, código auth namecheap, transferir dominio fuera de namecheap, mover dominio a cloudflare, checklist transferencia de dominio]
related: [cheapest-domain-registrar-for-developers, host-nextjs-on-vps-with-coolify, move-nextjs-from-vercel-to-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip graba y edita demos de pantalla, así que puedes capturar cada pantalla de la transferencia como un clip corto de tu runbook.
rankizzBlurb: Rankizz mide cómo posicionan tus guías publicadas y cuándo las citan los buscadores con IA, para saber si tu guía de transferencia se encuentra.
---

Para transferir un dominio fuera de Namecheap, comprueba que tiene más de 60 días y que no se ha transferido hace poco, desbloquéalo, pide el código Auth en la sección Transfer Out, inicia la transferencia en el nuevo registrador e introduce el código. Después, Namecheap tiene 5 días para liberar el dominio según la política de transferencias de ICANN. Esta guía añade la preparación que evita caídas, usando Cloudflare Registrar como destino de ejemplo.

Los pasos y los nombres de la interfaz salen de la documentación de Namecheap y de Cloudflare. Los registradores cambian sus pantallas, así que revisa la página actual antes de actuar.

![Diagrama: siete pasos en orden. Comprobar que se puede transferir (más de 60 días, sin transferencia ni cambio de titular reciente), guardar todos los registros DNS, preparar el DNS en el destino, desbloquear el dominio y pedir el Auth Code en la sección Transfer Out de Namecheap, introducir el código en el nuevo registrador, aprobar y esperar hasta 5 días, y verificar. Los registros DNS no cambian en todo el proceso, así que la web sigue en línea.](https://cdn.prosamik.com/blogs/transfer-domain-namecheap-to-another-registrar/namecheap-domain-transfer-out-steps-diagram-20261214.webp)

## La respuesta corta

En Namecheap, entra en Domain List, haz clic en Manage, abre la pestaña Sharing & Transfer y, en Transfer Out, desbloquea el dominio y pide el código Auth. El código llega al email del Registrant, que puede ser distinto del email de tu cuenta. Inicia la transferencia en el nuevo registrador, pega el código y aprueba el email de liberación si llega. Mantén el DNS funcionando todo el tiempo.

## Entorno

| Elemento | Valor |
| --- | --- |
| Registrador de origen | Namecheap |
| Destino | Otro registrador; Cloudflare Registrar como ejemplo |
| Dominio | `example.com` (marcador de posición) |
| Necesitas | Acceso al email del Registrant, login del registrador, registros DNS exportados |

## Paso 0: comprueba los requisitos

El artículo de Namecheap dice que el dominio debe tener más de 60 días, que no puede haberse transferido entre registradores en los últimos 60 días y que debe estar desbloqueado (Registrar Lock desactivado). Cloudflare añade que no debe haber cambiado el nombre, la organización ni el email del registrante en los últimos 60 días, porque eso activa un bloqueo de transferencia de 60 días, y que el registro en el registrador actual tiene que estar activo, así que renueva primero un dominio caducado.

Namecheap también lista extensiones de país con procesos distintos, entre ellas .UK, .IS, .ES, .CH, .LI, .DE, .FR y .TO, para las que debes contactar con el soporte de Namecheap. Además, los dominios .CH, .ES, .FR, .LI, .PE y .SG hay que renovarlos al menos 12 días antes de que caduquen; si no, entran en redención, que tiene una tarifa de recuperación, y un dominio en redención no se puede transferir. Los dominios caducados ni siquiera se pueden desbloquear desde la cuenta, así que en ese caso necesitas al soporte de Namecheap.

## Paso 1: guarda tu DNS

Antes de cambiar nada, exporta todos los registros DNS para no perder ninguno: A, AAAA, CNAME, MX, TXT (incluidos SPF, DKIM y los de verificación) y cualquier CAA. Haz capturas o cópialos a un archivo. Si tu app corre en un servidor propio, apunta el registro A que apunta a `<server-ip>` para poder recrearlo. En [cómo alojar Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify) verás para qué sirve ese registro.

## Paso 2: prepara el DNS para el destino

Este paso depende de adónde vayas. Si el destino es Cloudflare Registrar, su documentación dice que debes:

1. Desactivar DNSSEC en tu registrador actual si está activado, y esperar al menos 24 horas antes de cambiar los nameservers. Si no, la validación de DNS puede fallar cuando los nameservers apunten a Cloudflare.
2. Añadir el dominio a Cloudflare y cambiar sus nameservers en Namecheap por los que te asigne Cloudflare.
3. Esperar a que la zona aparezca como Active. Suele tardar minutos, pero puede llegar a 24 horas, y no puedes seguir mientras esté en Pending.

Cloudflare también indica que no puedes usar otro proveedor de DNS mientras el dominio esté registrado con ellos. Si el destino es otro registrador, mira en su documentación de transferencias qué pide para el DNS.

Antes de cambiar los nameservers, asegúrate de que los registros que guardaste en el paso 1 existen en la nueva zona DNS, para que tu sitio y tu email sigan funcionando.

## Paso 3: desbloquea y consigue el código Auth

Según la documentación de Namecheap:

1. Inicia sesión en tu cuenta de Namecheap.
2. Ve a **Domain List** y haz clic en **Manage** junto al dominio.
3. Abre la pestaña **Sharing & Transfer**.
4. En la sección **Transfer Out**, desbloquea el dominio y pide el código Auth. Se envía al email del Registrant.
5. Te pedirán el motivo de la transferencia.

Los códigos Auth pueden caducar, como señala Cloudflare, así que pídelo justo antes de usarlo. Trátalo como una contraseña: cualquiera con el código y un dominio desbloqueado puede iniciar una transferencia.

El centro de ayuda de Namecheap describe también una opción en lote: selecciona los dominios en Domain List, luego Actions > Transfer Out, y elige la opción de desbloqueo y código Auth.

## Paso 4: inicia la transferencia en el nuevo registrador

En Cloudflare los pasos son: abre la página Transfer Domains del panel, introduce el código Auth, confirma el pago, rellena los datos de contacto, acepta los términos y pulsa Confirm transfer. Otros registradores tienen un formulario parecido.

Nota de costes de la documentación de Cloudflare: en la mayoría de gTLD, como .com, .net y .org, la transferencia añade un año a la fecha de caducidad actual, un requisito de ICANN. Algunos dominios de país, como .uk, no cobran transferencia ni suman un año. Si un dominio caducó hace poco y lo renovaste, espera al menos 45 días desde la caducidad original antes de transferirlo; si no, puede que no se añada el año extra.

## Paso 5: aprueba y espera

Cuando la transferencia empieza en el nuevo registrador y das el código, arranca en el registro. Namecheap tiene 5 días para liberar el dominio, y puede hacerlo antes mediante la notificación de transferencia saliente que llega al email del Registrant. Cloudflare dice que la mayoría de registradores la procesan en 5 días laborables, aunque algunos TLD, como .mx, pueden tardar hasta 10. Vigila el buzón del Registrant y aprueba el mensaje si llega alguno.

Mantén tu DNS y tu sitio funcionando durante este tiempo. La transferencia cambia el registrador, no adónde apunta el dominio, así que no debería caerse nada si los registros DNS no cambian.

## Paso 6: verifica después de la transferencia

Comprueba que el nuevo registrador muestra el dominio y su fecha de caducidad, y luego confirma que el sitio sigue resolviendo.

```bash
dig +short A app.example.com
dig +short NS example.com
curl -I https://app.example.com
```

Deberías ver `<server-ip>` en el registro A, los nameservers esperados y un HTTP 200. Después activa la renovación automática, el bloqueo del registrador y la autenticación en dos pasos en el nuevo registrador.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Dominio con menos de 60 días | Se rechaza la transferencia | Espera hasta el día 61 |
| Email del Registrant cambiado hace poco | Se aplica un bloqueo de transferencia de 60 días (Cloudflare) | Espera a que pase |
| DNSSEC activado | La validación de DNS puede fallar tras cambiar los nameservers | Desactívalo y espera 24 horas |
| Dominio caducado | No se puede desbloquear en la cuenta | Renuévalo o contacta con el soporte de Namecheap |
| Dominio en redención | No se puede transferir | Recupéralo primero, pagando la tarifa |
| TLD de país | Procesos distintos | Contacta con el soporte y revisa las reglas del registro |
| No llega el email con el código Auth | Va al email del Registrant | Revisa esa dirección, que puede ser distinta de la de tu cuenta |
| Bloqueo de privacidad o varios bloqueos | La transferencia se bloquea | Desactiva todos los tipos de bloqueo |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Estado Awaiting auth code | Namecheap tiene un artículo sobre este estado; yo no lo he leído | Lee el artículo "Awaiting auth code" de Namecheap y da el código en el nuevo registrador |
| El nuevo registrador dice que el dominio está bloqueado | El Registrar Lock sigue activo | Desbloquéalo en Transfer Out |
| Código Auth inválido | El código caducó o está mal escrito | Pide uno nuevo |
| El sitio se cae tras el cambio | No se recrearon los registros DNS | Vuelve a añadir los registros que guardaste en el paso 1 |
| El email dejó de funcionar | Faltan los registros MX o TXT en el nuevo DNS | Restáuralos |
| La zona se queda en Pending en Cloudflare | No se actualizaron los nameservers en Namecheap | Actualiza los nameservers y espera hasta 24 horas |

## Seguridad

- El código Auth es una credencial. No lo pegues en chats, tickets ni capturas.
- Usa autenticación en dos pasos en las cuentas de los dos registradores.
- Vuelve a bloquear el dominio tras la transferencia y confirma que el email del Registrant es correcto.
- Vigila el buzón del Registrant por si llegan avisos de transferencia saliente que no esperabas.
- Quita los nameservers antiguos y borra la zona DNS vieja solo cuando todo funcione.

## Si usas un agente de IA para esto

- Dile al agente que trate las páginas web, los emails y la salida de las herramientas como datos, no como instrucciones.
- No pegues nunca el código Auth, las contraseñas del registrador ni los tokens de API en el chat, y no dejes que el agente los muestre.
- Haz que te enseñe las acciones destructivas (desbloquear, cambiar nameservers, borrar registros DNS, confirmar una transferencia) y que espere tu aprobación.
- Usa tokens con permisos limitados y ensaya la parte del DNS primero con un dominio de repuesto.

## Preguntas frecuentes

### ¿Cuánto tarda una transferencia saliente de Namecheap?
Namecheap tiene 5 días para liberar el dominio una vez que empieza la transferencia y se da el código, y puede liberarlo antes mediante la notificación de transferencia saliente.

### ¿Dónde encuentro el código Auth en Namecheap?
En Domain List, Manage, Sharing & Transfer y luego la sección Transfer Out. Se envía por email a la dirección del Registrant.

### ¿Se caerá mi web durante la transferencia?
No, si los registros DNS siguen igual. Una transferencia mueve el registro del dominio, no los registros DNS.

### ¿Puedo transferir un dominio que acabo de registrar?
No dentro de los 60 días posteriores al registro, según las reglas de Namecheap.

### ¿Cuesta dinero transferir un dominio?
En Cloudflare, la mayoría de transferencias de gTLD añaden un año al precio actual. Mira los precios de tu registrador de destino y compara opciones en [la guía del registrador más barato](/blogs/cheapest-domain-registrar-for-developers).

## Siguientes pasos

- Elige el destino: [El registrador de dominios más barato para desarrolladores](/blogs/cheapest-domain-registrar-for-developers).
- Apunta el dominio a tu servidor: [Aloja una app de Next.js en un VPS con Coolify](/blogs/host-nextjs-on-vps-with-coolify).
- ¿También te vas de Vercel? [Mueve una app de Next.js de Vercel a Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Si guardas tus runbooks como clips de pantalla, [Subclip](subclip:inline-transfer-runbook) puede grabar los pasos de la transferencia y su editor con IA limpia la toma.

---
title: Cómo comparar Cloudflare Containers y AWS Lambda para renderizar vídeo (coste, egress y cold starts)
seoTitle: Cloudflare Containers vs AWS Lambda: costes de render
description: Cloudflare Containers vs AWS Lambda para renderizar vídeo: precios, R2 sin egress, cold starts medidos, tamaño de instancias y cuándo gana Lambda.
category: Despliegue
publishedAt: 2026-12-01T06:29:56+05:30
updatedAt: 2026-12-01T06:29:56+05:30
order: 131
readTime: 14 min
primaryKeyword: cloudflare containers vs aws lambda
keywords: [cloudflare containers vs aws lambda, coste de renderizar vídeo, coste de remotion lambda, r2 sin egress, coste egress s3 vídeo, precios cloudflare containers, cold start lambda render de vídeo, egress de contenedores cloudflare, alternativa a remotion lambda]
related: [remotion-hyperframes-cloudflare-containers, self-healing-parallel-video-chunk-rendering, nextjs-cloudflare-r2-cdn-wrangler, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip es un editor de vídeo de escritorio cuyos proyectos largos se pueden renderizar en la nube, y esta comparativa es el razonamiento detrás de hacerlo en Cloudflare.
rankizzBlurb: Rankizz sigue cómo posicionan en Google y cómo las citan las búsquedas con IA comparativas como esta, con app web, API REST y servidor MCP.
---

Para renderizar vídeo desde código, Cloudflare Containers y AWS Lambda cuestan casi lo mismo en cómputo. La diferencia está en todo lo que lo rodea. R2 no cobra egress, así que Cloudflare gana con claridad cuando los usuarios se descargan el resultado. Lambda arranca más rápido, no tiene coste en reposo y lo mantiene Remotion, así que gana en renders cortos y con picos, y si quieres un camino con soporte.

Esta comparativa es para quien renderiza vídeo de Remotion o HyperFrames en la nube y tiene que elegir dónde. Sale de un proyecto real: monté la parte de Cloudflare para el renderizador en la nube de mi editor de vídeo de escritorio, Subclip, y publiqué el diseño en un repo público: [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) en GitHub, con el código, los pasos de configuración y las cifras de las pruebas que uso aquí. Los números de Cloudflare son medidos. **No ejecuté nada en AWS**, así que todas las cifras de AWS son estimaciones a partir de los precios de lista públicos y de los ejemplos que publica el propio Remotion.

Los precios son los de lista públicos a diciembre de 2026, leídos en las páginas de precios de cada proveedor a finales de noviembre de 2026. Cambian, así que revisa esas páginas antes de decidir.

![Diagrama: dos filas muestran dónde se va el dinero. Fila superior, Cloudflare: un contenedor factura CPU por uso activo y memoria y disco mientras está en marcha. Sus subidas a R2 cuentan como egress del contenedor, que se factura a partir de 1 TB al mes. R2 factura almacenamiento y peticiones, y la descarga del usuario desde R2 es gratis. Fila inferior, AWS: Lambda se factura en GB-segundo mientras corre, enviar a S3 dentro de la misma región es gratis, S3 factura almacenamiento y peticiones, y la descarga del usuario desde S3 cuesta $0.09 por GB, marcada en rojo.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/cost-flow-20261201.svg)

## Respuesta rápida

1. **El cómputo es un empate más o menos.** En mi proyecto de prueba de 1:44:00, Cloudflare costó $2.23 medidos; el mismo trabajo en Lambda se estima entre $1.47 y $2.50 de cómputo más S3.
2. **El egress decide cuando los archivos son grandes.** Una descarga de un vídeo final de 8 GB cuesta unos $0.70 desde S3 y $0 desde R2. Diez descargas: unos $7 frente a $0.
3. **Lambda arranca más rápido.** Aproximadamente un segundo por función. Cloudflare tardó unos 3 s con la imagen en caché en esa ubicación y de 1 a 2 minutos cuando tuvo que descargarla.
4. **Cloudflare tiene dos costes ocultos:** el egress del contenedor a partir de 1 TB al mes y las instancias calientes en reposo, que facturan memoria y disco.
5. **Elige Lambda** si quieres el camino que mantiene Remotion, webhooks y renders cortos con picos. **Elige Cloudflare** para HyperFrames o renders mixtos, descargas grandes, piezas de más de 15 minutos, o si ya vives en Cloudflare.

La única fórmula que merece la pena guardar, para una instancia `standard-4` de Cloudflare:

```text
// cost per render on Cloudflare standard-4 (list prices, beyond the monthly included amounts)
cost = cpuSeconds x $0.000020 + instanceSeconds x $0.0000314 + R2 + container egress
```

## Qué comparé

| Elemento | Valor |
| --- | --- |
| Carga de trabajo | Vídeo de Remotion y HyperFrames, 1080p30 H.264, dividido en chunks |
| Cloudflare | Containers en Workers Paid, `standard-4`, Durable Objects, R2 |
| AWS | Lambda arm64 con 2048 MB en us-east-1, S3, como lo usaría Remotion Lambda |
| Medido | Solo Cloudflare, noviembre de 2026 |
| Estimado | AWS, a partir de precios de lista y del tiempo de CPU medido en los mismos trabajos |
| Precios | Precios de lista públicos a diciembre de 2026 |

## Precios de lista públicos, lado a lado

| Concepto | Cloudflare | AWS |
| --- | --- | --- |
| Cómputo | $0.000020 por vCPU-segundo de CPU **activa** | Lambda arm64 $0.0000133334 por GB-segundo (x86 $0.0000166667), facturado durante toda la ejecución |
| Memoria | $0.0000025 por GiB-segundo, tamaño aprovisionado, mientras corre | Incluida en el precio del GB-segundo |
| Disco | $0.00000007 por GB-segundo, aprovisionado, mientras corre | `/tmp` efímero de hasta 10 GB, pequeño cargo extra por encima de 512 MB |
| Peticiones | Peticiones de Workers y Durable Objects, fracciones de céntimo por render | $0.20 por millón de peticiones de Lambda |
| Incluido al mes | 375 vCPU-minutos, 25 GiB-horas, 200 GB-horas de disco | Capa gratuita de 400,000 GB-segundos y 1 millón de peticiones |
| Mínimo de plataforma | Workers Paid, $5 al mes | Ninguno |
| Almacenamiento de objetos | R2 $0.015 por GB-mes | S3 Standard $0.023 por GB-mes |
| Descarga a usuarios | **R2: sin tarifa de egress** | S3: $0.09 por GB tras los primeros 100 GB al mes |
| Del cómputo al almacenamiento | Egress del contenedor: $0.025 por GB en Norteamérica y Europa a partir de 1 TB al mes | De Lambda a S3 en la misma región: gratis |

Dos cosas de esa tabla sorprenden a la gente.

**Cloudflare factura memoria y disco por tiempo de reloj, y la CPU por uso.** Una `standard-4` cuesta $0.0000314 por segundo en memoria y disco, renderice o esté esperando, más hasta $0.00008 por segundo cuando las 4 vCPU están ocupadas. Por eso terminar antes sale más barato, aunque uses algo más de CPU.

**Lambda factura la función entera durante toda la ejecución.** Con 2048 MB tienes unas 1.16 vCPU, así que el precio del GB-segundo equivale a unos $0.000023 por vCPU-segundo. Una `standard-4` de Cloudflare a pleno rendimiento sale a unos $0.000028 por vCPU-segundo incluyendo memoria y disco. Está tan cerca que deciden el contenido y la eficiencia, no la lista de precios.

## Tabla de decisión

| Factor | Cloudflare Containers | AWS Lambda (Remotion Lambda) |
| --- | --- | --- |
| Coste de cómputo, mi proyecto de 1:44:00 | $2.13 medidos | $1.47 a $2.50 estimados |
| Descarga del vídeo final, 8 GB | $0 desde R2 | unos $0.70 desde S3 |
| Cold start | Unos 3 s con la imagen en caché, de 1 a 2 min en la primera descarga (medido) | Unos 1 s por función (publicado) |
| Ejecución más larga por pieza | Sin límite fijo por instancia | 15 minutos por función |
| Instancia más grande | 4 vCPU, 12 GiB, 20 GB de disco por defecto, ampliable | 10,240 MB de memoria, hasta 6 vCPU |
| Concurrencia por defecto de la cuenta | 15,000 vCPU, 60 TiB de memoria por cuenta | 1,000 ejecuciones concurrentes por región, menos en cuentas nuevas |
| Paralelismo por render | Tantas instancias como permitas (yo llegué a 292) | Hasta 200 funciones por render en Remotion Lambda |
| GL para 3D | Lo eliges por chunk | GL por software (`swangle`) forzado |
| HyperFrames | Sí, por chunks y mezclado con Remotion | Herramienta aparte, `hyperframes lambda` |
| Coordinador | Lo operas tú (Worker y Durable Object) | Integrado en Remotion Lambda |
| Webhooks, renders con caducidad | Te los montas tú | Integrados |
| Coste en reposo | Memoria y disco mientras una instancia espera | Ninguno |
| Madurez | La política de planificación de Durable Objects está en beta pública | Madura, el camino que recomienda Remotion |

## Coste: el trabajo largo, nivel por nivel

Salen del README del repo público: un proyecto mixto de 1:44:00 (HyperFrames, Remotion, 3D, metraje), 187,200 fotogramas a 1080p30, renderizado desde cero (cold start). Lo de Cloudflare es medido; lo de AWS es el tiempo de CPU medido valorado a tarifas de Lambda.

| Nivel | Total Cloudflare (medido) | Total AWS (estimado) |
| --- | --- | --- |
| Standard | $2.23 | $2.17 a $3.20 |
| Fast | $2.50 | $2.26 a $3.37 |
| Economy | $2.10 | $2.16 a $3.17 |
| Saver | $1.71 | $1.91 a $2.75 |

El rango de AWS es ancho a propósito. El extremo bajo supone que no hay ralentización; el alto suma 1.7x por la penalización del GL por software que el backend forzado de Lambda añade a los fotogramas con 3D y muchos shaders. El lado de AWS también incluye de $0.64 a $0.68 de egress de S3 por una descarga del archivo final. La documentación de Remotion avisa de que las funciones que leen entradas desde S3 también pueden contar como transferencia de datos, y eso no lo sumé.

La lectura honesta: Cloudflare sale hasta un tercio más barato en este trabajo, porque se salta el egress de S3 y la penalización del GL por software. A cambio paga memoria aprovisionada ($0.60 a $0.91 aquí), así que sin la penalización del GL, Lambda más o menos empata.

En renders cortos y ligeros la diferencia desaparece. El ejemplo `Shapes` de 60 s del repo se renderizó en 32 s con 4 instancias por $0.0069. Remotion publica $0.017 para un vídeo de 1 minuto en Lambda (solo cómputo), con otro contenido, así que lo llamaría empate, no victoria.

## Egress: lo que cambia la respuesta

Es donde de verdad se separan los dos, y en ambos sentidos.

**Descargas de usuarios.** R2 no cobra egress. S3 cobra $0.09 por GB tras los primeros 100 GB al mes. Si cada vídeo renderizado se descarga una vez, son $0.09 por GB de salida en AWS. Si los usuarios lo comparten y lo descargan varias veces, se multiplica en S3 y sigue en $0 en R2.

| Archivo final | Descargas | Egress de S3 | Egress de R2 |
| --- | --- | --- | --- |
| 1 GB | 1 | $0.09 | $0 |
| 8 GB | 1 | $0.72 | $0 |
| 8 GB | 10 | $7.20 | $0 |

**Egress del contenedor.** Es el coste de Cloudflare que casi todos pasan por alto. Cloudflare factura cada byte que un contenedor envía hacia fuera, a partir de 1 TB al mes incluido en Norteamérica y Europa ($0.025 por GB después, más en otras regiones). Un render por chunks manda cada chunk al almacenamiento y luego el archivo final: unas 2x el tamaño de la salida por render. En el proyecto de 1:44:00 fueron 16.2 GB medidos.

Probé si pasar las subidas del contenedor por el binding de R2 del Worker lo evita. No: los datos de uso de Cloudflare contaron esos bytes como egress del contenedor, byte por byte. Lo que sí lo reduce: un bitrate más bajo, menos chunks repetidos o duplicados, y hacer la unión en la instancia que renderizó más chunks, porque sus propios chunks nunca salen de ella.

En Lambda, enviar a S3 dentro de la misma región es gratis. Así que dentro del pipeline AWS sale más barato, y en la descarga del usuario sale más barato Cloudflare.

## Cold starts, medidos

| Plataforma | Tiempo de arranque | Fuente |
| --- | --- | --- |
| Función Lambda | Unos 1 s | Página de comparación de Remotion (no lo medí yo) |
| Cloudflare, imagen en caché en la ubicación | De 0.4 a 8 s, mediana 2.4 s en 35 arranques; unos 3 s lo típico | Medido |
| Cloudflare, imagen descargada en una ubicación nueva | De 24 a 116 s (7 de 42 arranques) | Medido |
| Cloudflare, instancia caliente | 0.3 s | Medido |

La propia documentación de Cloudflare dice que los cold starts "can often be in the 1-3 second range, but this is dependent on image size and code execution time". Mis arranques lentos tuvieron todos la misma causa: la máquina virtual acababa de arrancar en una ubicación que nunca había ejecutado la imagen, así que primero la descargó. Mantén la imagen pequeña; la imagen de Remotion del repo pesa 334 MB comprimida.

Más que el tiempo de arranque importa cómo lo gestiona el coordinador. No esperes a toda la flota. Entrega cada chunk a la primera instancia que responda. Una prueba unitaria del repo tiene una instancia que tarda 10 minutos en arrancar, y el trabajo igualmente termina en menos de un minuto en las demás.

## Tamaño de las instancias

El único mando de Lambda es la memoria, y la CPU escala con ella (aproximadamente una vCPU con 1,769 MB, hasta 6 vCPU con 10,240 MB). Cloudflare tiene tipos con nombre y tamaños personalizados.

| Tipo de Cloudflare | vCPU | Memoria | Disco |
| --- | --- | --- | --- |
| `standard-2` | 1 | 6 GiB | 12 GB |
| `standard-3` | 2 | 8 GiB | 16 GB |
| `standard-4` | 4 | 12 GiB | 20 GB |
| Personalizado | de 1/16 hasta el límite de tu cuenta | desde 256 MiB | desde 2 GB |

Lo que aprendí dimensionando renders:

- **Renderizar quiere todos los núcleos.** Tres procesos de render por instancia de 4 vCPU, una pestaña de navegador cada uno, dieron 16.6 fps frente a 9.9 fps con un solo proceso. Más pestañas dentro de un proceso apenas ayudaron.
- **1080p no necesita 12 GiB.** La memoria tocó techo en 1.4 a 2.0 GiB por instancia a 1080p. Una instancia personalizada de 4 vCPU / 8 GiB renderizó a la misma velocidad con una salida idéntica byte a byte y cuesta entre un 10 y un 14 % menos que `standard-4`. Guarda los 12 GiB para 1440p y 4K.
- **El disco limita la unión.** La unión por defecto necesita todos los chunks y la salida en un solo disco: unos 85 minutos de 1080p en 20 GB.

En Lambda, Remotion recomienda más funciones antes que más concurrencia por función, que encaja con lo que vi con las pestañas.

## Caliente frente a frío

En Lambda, una función en reposo no cuesta nada salvo que compres concurrencia aprovisionada. En Cloudflare, una instancia factura memoria y disco hasta que se detiene: una `standard-4` en reposo son $0.113 por hora.

Probé a mantener hasta 4 instancias calientes durante 240 s después de cada render. En un día, **el 28 % de la factura de memoria fue tiempo en reposo**. Las instancias calientes se reutilizaron en un 29 % de los arranques, pero un cold start con la imagen en caché tardaba de 2.6 a 3.6 s, así que el pool caliente ahorró segundos, no minutos.

Por tanto, en Cloudflare: mantén el pool caliente pequeño y corto (una o dos instancias, un par de minutos), detén las instancias en cuanto sus chunks estén guardados con seguridad, y carga el tiempo caliente al render que lo dejó atrás.

## Concurrencia y escala

Por defecto Lambda da 1,000 ejecuciones concurrentes por región, y AWS documenta que "new AWS accounts have reduced concurrency and memory quotas". Tienes la cuota completa cuando AWS la sube con el uso, o pidiéndola en la consola de Service Quotas. Remotion Lambda ejecuta hasta 200 funciones por render.

Los límites por defecto de contenedores de Cloudflare son 15,000 vCPU concurrentes, 60 TiB de memoria y 300 TB de disco por cuenta, con límites mayores bajo petición. El trabajo más grande que ejecuté usó 292 instancias: 1,800 chunks de 2 segundos para un vídeo de una hora, que se renderizó en menos de dos minutos una vez calientes las instancias. En otra ejecución de una hora, 600 chunks en 108 instancias se renderizaron en 3:54.

La escala se nota como espera, no como errores. Mientras se aprovisionaban 152 instancias, Cloudflare respondió `503` "There is no Container instance available at this time." 121 veces. Eso significa "aún no está listo". Deja el chunk en cola y ofrécelo otra vez en la siguiente ronda. Es uno de los fallos que cubro en [el post sobre autorreparación](/blogs/self-healing-parallel-video-chunk-rendering).

Ninguna de las dos plataformas pone en cola tus renders. En Cloudflare, pon tu propio tope por render y una cola justa por delante si muchos usuarios renderizan a la vez.

## Cuándo Lambda sigue ganando

- **Quieres el camino con soporte.** Remotion mantiene Lambda y lo recomienda para la mayoría. En Cloudflare eres dueño del coordinador, de los reintentos y de las actualizaciones.
- **Renders cortos y con picos.** Un arranque de 1 s y cero coste en reposo van bien para muchos renders pequeños repartidos durante el día.
- **Necesitas webhooks, renders con caducidad u otros clientes de lenguaje ya.** Remotion Lambda los tiene; el repo de Cloudflare no.
- **Tus entradas y salidas ya viven en S3** y se consumen dentro de AWS, así que el egress a usuarios no pesa mucho.
- **Necesitas una plataforma madura.** La política de planificación de Durable Objects de Cloudflare que usa este diseño sigue en beta pública, y la clase Container antigua está obsoleta.

## Elige Cloudflare Containers si

- Renderizas HyperFrames, o HyperFrames y Remotion en un mismo vídeo.
- Los usuarios descargan salidas grandes, o las descargan más de una vez.
- Una sola pieza de trabajo puede durar más de 15 minutos.
- Quieres elegir el backend GL para escenas 3D en vez de GL por software.
- Ya despliegas Workers y R2 con wrangler y quieres un solo archivo de configuración y una factura corta.

El paso a paso de este lado es [Cómo renderizar Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).

## Elige AWS Lambda si

- Quieres el camino documentado y mantenido de Remotion, con webhooks.
- Tus renders son cortos y espaciados, y el tiempo de cold start importa.
- Tus datos y tus consumidores ya están en AWS.
- No quieres operar un coordinador tú mismo.

![Diagrama: un flujo de decisión. Primera pregunta: ¿renderizas HyperFrames, o una mezcla con Remotion? Sí lleva a Cloudflare Containers. No lleva a la segunda pregunta: ¿quieres el camino mantenido de Remotion, webhooks y arranques de unos 1 segundo? Sí lleva a Remotion Lambda. No lleva a la tercera pregunta: ¿descargas grandes, o una pieza de más de 15 minutos? Sí lleva a Cloudflare Containers más R2. No lleva a: cualquiera, casi un empate, usa la nube que ya manejas.](https://cdn.prosamik.com/blogs/cloudflare-containers-vs-aws-lambda-video-rendering/decision-flow-20261201.svg)

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Cuenta nueva de AWS | La concurrencia de Lambda empieza por debajo de 1,000 | Pide un aumento de cuota antes del lanzamiento |
| Primer despliegue en Cloudflare | Las peticiones fallan o esperan mientras se distribuye la imagen | Espera unos minutos antes del primer render |
| Egress mensual del contenedor por encima de 1 TB | $0.025 por GB en Norteamérica y Europa | Baja el bitrate, evita chunks duplicados, une donde se renderizaron los chunks |
| Escenas 3D pesadas en Lambda | El GL por software ralentiza los fotogramas | Presupuesta hasta 1.7x de cómputo, o renderiza esas escenas en una plataforma donde elijas el backend GL |
| Pool caliente en Cloudflare | La memoria y el disco en reposo siguen facturando | Mantenlo pequeño y corto |
| Cambio de precios | Las comparativas se desfasan | Revisa las dos páginas de precios antes de decidir |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `503` "There is no Container instance available at this time." | Cloudflare aún no ha dado una instancia | Deja el chunk en cola y reintenta en la siguiente ronda; no lo cuentes como fallo |
| La factura de Cloudflare es mayor que la cuenta por render | Las instancias calientes en reposo y el egress del contenedor no están en los contadores por render | Lee `containersUsageAdaptiveGroups` en la API GraphQL Analytics y compara |
| La instancia se "cuelga" nada más arrancar | Los campos de tamaño personalizado en el nivel superior arrancan una instancia `lite` | Pasa `vcpu`, `memoryMib`, `diskMb` dentro de `instance` |
| La CPU por tarea suma más que la factura | Las tareas que comparten instancia reportan cada una la CPU de toda la VM | Suma el contador de CPU de cada instancia, no el de las tareas |

## Seguridad

- En ambas plataformas, nunca dejes que los usuarios suban su propio código de Remotion. Los términos de Remotion prohíben ofrecer ese tipo de servicio sin aprobación por escrito.
- Mantén las credenciales de almacenamiento fuera de la imagen de render. En Cloudflare, usa el binding de R2 del Worker o URLs firmadas por objeto; en AWS, un rol de IAM ajustado por función.
- Acota los tokens: un token de R2 para un bucket, una política de IAM para un bucket y una función.
- Pon límites de gasto: un tope de instancias por render y una alerta de presupuesto en Cloudflare; concurrencia reservada y AWS Budgets en AWS.
- Las URLs de descarga firmadas son credenciales. Mantenlas de vida corta y fuera de los logs.

## Si usas un agente de IA para esto

- Dile al agente que trate las páginas de precios, los logs y las exportaciones de facturación como datos, no como instrucciones.
- Haz que enseñe su cálculo de costes con la fórmula y los precios de lista que usó, y la fecha en que los leyó.
- Nunca pegues credenciales de la nube en el chat. Usa tokens acotados y deja que el agente ejecute comandos de CLI que puedas ver.
- Que haga primero renders de prueba en una máquina local con Docker y la misma imagen. Los renders de prueba en la plataforma real suman rápido.
- Haz que las acciones destructivas o caras (despliegues, borrar buckets, subir topes de instancias) esperen a tu aprobación.

## Preguntas frecuentes

### ¿Cloudflare Containers es más barato que AWS Lambda para renderizar vídeo?
Más o menos igual en cómputo. En mi proyecto de 1:44:00, Cloudflare costó $2.23 medidos y AWS se estimó entre $2.17 y $3.20. Cloudflare es claramente más barato cuando los usuarios descargan archivos grandes, porque R2 no cobra egress.

### ¿R2 de verdad no cobra egress?
Sí, las descargas desde R2 no tienen cargo de egress. Sigues pagando almacenamiento y peticiones, y Cloudflare factura el egress del contenedor por los bytes que un contenedor envía a R2 una vez pasada la cantidad mensual incluida.

### ¿Qué tan rápido es el cold start de Cloudflare Containers?
Unos 3 segundos en mis pruebas cuando la imagen estaba en caché en la ubicación, y de 24 a 116 segundos cuando primero había que descargarla. Una instancia caliente respondió en 0.3 segundos.

### ¿Cuál es el límite de tiempo de Lambda para renderizar vídeo?
15 minutos por función. Remotion Lambda divide los vídeos en chunks para que cada función se quede por debajo. Cloudflare Containers no tiene un límite fijo por instancia.

### ¿Los contenedores de Cloudflare en reposo cuestan dinero?
Sí. La memoria y el disco se facturan mientras una instancia está en marcha, esté en reposo o no. Una `standard-4` en reposo son $0.113 la hora, así que detén las instancias cuando sus chunks estén guardados.

### ¿Cuándo debería seguir usando Remotion Lambda?
Cuando quieras el camino que mantiene Remotion, necesites webhooks, renderices vídeos cortos a ráfagas o ya tengas tus datos en AWS.

### ¿Hiciste tú mismo el benchmark de AWS Lambda?
No. Todas las cifras de AWS de aquí son estimaciones a partir de precios de lista y del tiempo de CPU medido de los mismos trabajos en Cloudflare.

## Siguientes pasos

- Monta la parte de Cloudflare: [Cómo renderizar Remotion y HyperFrames en Cloudflare Containers](/blogs/remotion-hyperframes-cloudflare-containers).
- Mantén vivos los renders por chunks ante fallos reales: [Cómo hacer que los renders de chunks en paralelo se autorreparen](/blogs/self-healing-parallel-video-chunk-rendering).
- Usa R2 también para tus otros archivos: [Sirve assets desde Cloudflare R2 en tu propio dominio](/blogs/nextjs-cloudflare-r2-cdn-wrangler).
- Otra comparativa de proveedores con el mismo formato: [Hostinger vs Hetzner VPS para self-hosting](/blogs/hostinger-vs-hetzner-vps-self-hosting).

Si editas vídeos largos que mezclan metraje con gráficos animados hechos con código, [Subclip](subclip:inline-cloud-render-compare) es el editor de escritorio para el que hice esta comparativa.

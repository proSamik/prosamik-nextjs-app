import type { ProjectTranslation } from '../types';

export const projectsEs: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "App web, extensión para Chrome y Safari",
        description: "SEO, búsqueda con IA, descubrimiento en redes sociales y analítica asequibles en un solo espacio de trabajo",
        problem: [
            "Mientras construía Subclip, probé varios métodos de marketing y el SEO destacó porque daba resultados que se acumulan con el tiempo. El problema era que herramientas de SEO como Ahrefs y Semrush son caras para quien empieza, y el retorno de la inversión es difícil de justificar cuando alguien apenas está arrancando.",
            "Además, la búsqueda ya no se limita a los rankings web. La gente necesita entender las citas y la visibilidad en IA en listicles, Reddit, YouTube y LinkedIn, y al mismo tiempo revisar Google Search Console, Bing Webmaster y Google Analytics. Estas herramientas y plataformas suelen estar repartidas en paneles separados.",
        ],
        motivation: [
            "Quería cerrar esa brecha para indie hackers, fundadores en solitario y emprendedores individuales que necesitan una investigación útil antes de tener los recursos para arriesgarse con una suscripción de software grande. Rankizz reúne datos de varios proveedores de IA y plataformas de búsqueda en un solo lugar para que los usuarios entiendan dónde son visibles y dónde necesitan mejorar.",
            "También quería que Rankizz encajara con la forma en que la gente construye hoy. En lugar de obligar a todos a vivir dentro de otro panel, el producto ofrece acceso por REST API y MCP para que los usuarios puedan crear flujos de trabajo personalizados y conectar los datos de SEO y búsqueda con IA a sus propios agentes.",
        ],
        mistakes: [
            "El alcance es mucho mayor que el de una herramienta tradicional de investigación de palabras clave. Combinar búsqueda web, citas en IA, descubrimiento en redes sociales, analítica, APIs, acceso por MCP y una extensión de navegador significa que cada parte necesita límites claros y un flujo de trabajo útil, en lugar de convertirse en otra colección de informes desconectados.",
        ],
        learnings: [
            "Rankizz me ha confirmado que la visibilidad moderna está distribuida. Posicionar en Google es solo una parte de ser descubierto; que los sistemas de IA te mencionen y aparecer en las plataformas de las que esos sistemas aprenden puede importar igual.",
            "El producto también me ha hecho pensar más a fondo en la diferencia entre recopilar datos y hacerlos accionables. Un panel común es útil cuando ayuda a alguien a decidir qué investigar, publicar, monitorear o automatizar a continuación.",
        ],
        achievements: [
            "Rankizz reúne rankings web, citas en IA, investigación de listicles, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster y Google Analytics en un espacio de trabajo común para quienes buscan una alternativa más accesible a las costosas herramientas de SEO empresariales.",
            "La extensión gratuita para Chrome permite guardar sitios web de la competencia y de inspiración para investigarlos más tarde. Según la preferencia de cada usuario, esos guardados pueden sincronizarse con la base de datos de Rankizz o quedarse en local en el dispositivo.",
            "Rankizz está disponible como app web con acceso por REST API y MCP, lo que permite usar la misma investigación dentro de flujos de trabajo personalizados y automatizaciones con agentes.",
        ],
        storyLinkLabels: ["Extensión para Chrome"],
    },
    subclip: {
        type: "App web, macOS, iOS y Windows",
        description: "Editor de video con IA para subtítulos, doblaje, transcripción y traducción",
        problem: [
            "Grababa un video cada día para mi canal de YouTube, y la edición se convirtió en la parte que más me costaba. Añadir subtítulos llevaba tiempo, y no encontraba una herramienta que me permitiera generarlos sin límites. Para entonces ya sabía construir apps, así que me pareció un problema que valía la pena resolver. Subclip.app empezó como mi primer intento real de una aplicación de escritorio con Electron.",
        ],
        motivation: [
            "Quería crear un producto de escritorio que la gente pudiera comprar una vez y seguir usando. Una app local también significaba que los creadores podían mantener sus videos y ediciones en sus propias máquinas en lugar de subirlo todo a otro servicio.",
        ],
        mistakes: [
            "Subclip.app es mi proyecto más largo, así que la lista de errores también lo es. Esperé demasiado de él antes de hacer suficiente investigación de mercado. Además, empecé sin una estrategia de distribución clara, lo que me dejó con una tasa de conversión baja incluso después de dedicarle una enorme cantidad de trabajo al producto.",
            "El mayor error fue esperar que un solo proyecto me cambiara la vida en lo económico. Esa expectativa hacía que cada período lento se sintiera peor y me empujó a demasiados experimentos antes de entender qué parte del producto o del marketing necesitaba atención de verdad.",
        ],
        learnings: [
            "Este proyecto me enseñó más sobre distribución que cualquier cosa que hubiera construido antes. Aprendí qué se siente para mí construir en público, cómo publicar en Reddit sin tratar cada post como promoción y cómo funcionan en la práctica el SEO y el SEO técnico.",
            "Seguí pivotando el producto en lugar de limitarlo a la primera versión de escritorio. Cada pivote trajo lecciones técnicas y de negocio. Todavía hay mucho que quiero documentar, pero la lección principal es que construir el producto y encontrar una forma repetible de venderlo son dos trabajos distintos.",
        ],
        achievements: [
            "Subclip.app se convirtió en mi primera startup completa y en el proyecto con el que más tiempo me he quedado. Hasta ahora ha generado más de $1,100 en ingresos totales. Es una cifra grande para mí, aunque el negocio todavía no es rentable porque gasté mucho en experimentos y aprendizaje.",
            "El producto también ha generado ingresos recurrentes. Mi objetivo ahora es que se sostenga solo y, con el tiempo, que sea rentable. No sé si eso llevará unos meses u otro año, pero es hacia donde estoy trabajando.",
        ],
        storyLinkLabels: ["Canal de YouTube"],
    },
    "vm-mcp-test-lab": {
        type: "Guías y configuración",
        description: "Dejar que un agente de IA en mi Mac controle máquinas virtuales con Windows, Linux y macOS para probar apps de escritorio",
        problem: [
            "Desarrollo en un Mac, pero las apps que publico también tienen que funcionar en Windows y Linux. Probar a mano significaba arrancar una VM, repetir el mismo flujo con clics y esperar acordarme de cada paso. Quería que un agente de IA en mi Mac hiciera esos clics por mí dentro de una máquina virtual.",
        ],
        motivation: [
            "Los servidores MCP pueden darle a un agente una pantalla, un ratón y un teclado. Si uno se ejecuta dentro de una máquina virtual de UTM y el agente se conecta a él por la red, el agente puede abrir una app, seguir un guion de prueba y contar lo que vio. Empecé con Windows porque era el hueco en mis propias pruebas, y luego investigué los equivalentes para Linux y macOS.",
            "También estoy documentando todo como una serie de guías, con los comandos exactos y los errores que encontré, porque la mayor parte de lo que hallé estaba disperso en hilos de issues. La guía del servidor MCP para Windows es el punto de partida, y cada guía tiene además una versión en Markdown para que otros agentes puedan leerla.",
        ],
        mistakes: [
            "Supuse que la instalación sería un solo comando. La versión de Python por defecto intentó compilar paquetes desde el código fuente en Windows ARM y falló, y luego un segundo paquete falló por falta del enlazador de C++. Fijar Python 3.12 y evitar compilar desde el código fuente una de las dependencias lo resolvió, pero me costó cerca de una hora de compilaciones fallidas descubrirlo.",
            "También intenté conectarme por SSH a la VM de Windows y descubrí que la característica OpenSSH Server no estaba instalada y que su descarga se quedó mucho tiempo en una barra de progreso. Debí comprobar que Windows podía llegar a Windows Update antes de culpar al comando.",
        ],
        learnings: [
            "Ejecutar el servidor MCP como una tarea programada que arranca al iniciar sesión es lo que convierte esto de una demo en algo en lo que puedo confiar. Antes de eso, toda la configuración dependía de que una ventana de PowerShell siguiera abierta.",
            "Un agente con control de un escritorio es tan potente como suena. El servidor que usé no tiene autenticación, así que la red es la única protección. Las guías indican mantener la VM en la red compartida de UTM, tomar una instantánea antes de cada prueba, usar una cuenta desechable y nunca redirigir el puerto.",
        ],
        achievements: [
            "La configuración de Windows funciona de principio a fin: una VM con Windows 11 en mi Mac ejecuta un servidor MCP para Windows al iniciar sesión, y el Mac puede llegar a su endpoint MCP por la red local.",
            "Las guías de Linux y macOS están investigadas a partir de la documentación oficial y lo digo en cada una; todavía no he ejecutado esas configuraciones. Las guías cubren el servidor MCP para Windows, el servidor MCP para Linux, el servidor MCP para macOS, UTM y la automatización de pruebas en máquinas virtuales, SSH, RDP y VNC frente a RDP.",
        ],
        storyLinkLabels: ["Guía del servidor MCP para Windows", "Servidor MCP para Linux", "Servidor MCP para macOS"],
    },
    "track-bad-habits": {
        type: "App para iOS",
        description: "Registra tus recaídas, entiende tus detonantes y mantén la responsabilidad con rachas y widgets",
        problem: [
            "Consistent Tracker me ayudó a ver el trabajo que hacía con regularidad. Quería el tipo de herramienta opuesto para los hábitos que intentaba dejar. Mi idea era registrar los malos hábitos con honestidad y usar la responsabilidad para que esos patrones fueran más difíciles de ignorar.",
        ],
        motivation: [
            "Ya tenía una forma de seguir la constancia positiva, así que crear Track Bad Habits me pareció el siguiente paso. Esta vez no quería otra app web. Quería construir una aplicación nativa para iOS en Swift y usar el proyecto para aprender cómo funciona una app de Apple desde el desarrollo hasta el lanzamiento.",
        ],
        mistakes: [
            "FreeScreenshot fue mi primera app para macOS, y no quería repetir los mismos errores en iOS. Dediqué tiempo a aprender SwiftUI y a entender la estructura de la app antes de pedirle a la IA que me ayudara a construirla.",
            "Aun así, hice el backend más complicado de lo necesario. Añadí un paywall y usé Supabase con PostgreSQL cuando una configuración más simple, local primero, quizá habría bastado para la primera versión.",
        ],
        learnings: [
            "El mayor aprendizaje fue el proceso de publicación. Aprendí cómo funciona App Store Connect, cómo preparar una build para revisión y qué hace falta para que aprueben una app de iOS. El proceso tiene muchos pasos, pero pude completarlos todos.",
        ],
        achievements: [
            "Track Bad Habits fue la primera app de cualquier tipo que lancé oficialmente en una tienda de apps. Había creado apps para Android antes, pero nunca publiqué ninguna en Play Store. Ver una app de mi propio teléfono disponible para otras personas a través de la App Store se sintió como un logro de verdad.",
        ],
    },
    mapyourideas: {
        type: "App web",
        description: "App de lluvia de ideas y mapas mentales con IA",
        problem: [
            "Después de construir varias herramientas conectadas, quería un solo lugar donde pudiera mapear lo que quería hacer, lo que no quería hacer y cómo se relacionaban distintas ideas entre sí. No encontraba un flujo de trabajo que encajara con la forma en que mi mente saltaba de una idea a otra.",
        ],
        motivation: [
            "Quería construir algo parecido a Miro, pero con la IA haciendo más parte del trabajo. La IA ayudaría a crear el grafo, dar forma al flujo y convertir un pensamiento a medio hacer en algo estructurado. mapyourideas.com fue mi primer producto con IA integrada directamente en la experiencia principal.",
        ],
        mistakes: [
            "Como era mi primer producto con IA, cometí varios errores de principiante. Lo construí en torno a WebSockets aunque no los necesitaba, y luego descubrí que ese enfoque no encajaba con un despliegue serverless en Vercel. Tampoco sabía que los proveedores de IA ya soportaban streaming, así que hice el flujo de respuestas mucho más difícil de lo necesario.",
            "Construí algo parecido a mi propio AI SDK antes de entender las opciones que ya existían. También era nuevo con React Flow, lo que me llevó a algunos apaños desordenados. Cuando puse el producto a la venta, estaba aprendiendo al mismo tiempo el proceso de pagos y publicación, incluido cómo usar Creem como proveedor de pagos.",
        ],
        learnings: [
            "La ejecución técnica fue difícil, pero la lección más importante vino de la distribución. Tuve más valor cuando lancé este producto. Publiqué sobre él en Threads, que nunca había visto como un canal de ventas, y esa publicación me trajo un cliente.",
            "El posicionamiento funcionó mejor de lo que lo habría hecho una presentación genérica de mapas mentales. En lugar de decir que había creado otra herramienta de diagramas de flujo, lo describí como una combinación de Google Docs, ChatGPT y Miro. Un mapa podía convertirse en un documento, y la IA podía ayudar a dar forma a ambos. Esa explicación conectó con al menos una persona, y creo que podría haberse convertido en un negocio de verdad si hubiera continuado.",
        ],
        achievements: [
            "mapyourideas.com me dio mi primera venta de software. El cliente se quedó cuatro meses. Gané unos $36 en total y recibí aproximadamente $28 después de comisiones. Un solo usuario de pago no lo convirtió en un negocio rentable, pero demostró que alguien estaba dispuesto a pagar por una idea que yo había construido.",
            "Incluso después de apagar el backend y el frontend, la gente seguía visitando el sitio y escribiéndome por correo. En ese momento no entendía el potencial del SEO, así que nunca aposté fuerte por él. Mirando atrás, el posicionamiento y el interés continuo mostraron que la idea tenía más potencial del que le reconocí.",
        ],
    },
    freescreenshot: {
        type: "App para macOS",
        description: "Añade fondos bonitos y coloridos a tus capturas de pantalla en Mac",
        problem: [
            "Mientras construía Consistent Tracker, quería compartir capturas de pantalla del producto. Noté que mucha gente usaba herramientas aparte para añadir fondos coloridos y hacer que las capturas fueran más fáciles de compartir. Decidí construir esa herramienta para mí en lugar de sumar otro servicio a mi flujo de trabajo.",
        ],
        motivation: [
            "FreeScreenshot fue sobre todo un proyecto de aprendizaje. Quería averiguar si podía construir una aplicación para macOS con ayuda de la IA. Fue mi primera app para macOS, y fallé de muchas maneras mientras lo descubría.",
        ],
        mistakes: [
            "Tenía experiencia en desarrollo Android y web, pero casi ninguna en desarrollo nativo para macOS. Entré al proyecto sin entender Swift, la firma de apps, el empaquetado ni cómo debía estructurarse una app de Mac. Eso hizo que incluso las decisiones pequeñas fueran más difíciles de lo necesario.",
        ],
        learnings: [
            "El producto en sí era simple, así que dediqué más tiempo a aprender distribución. Lo publiqué en Reddit con un título directo que lo posicionaba como alternativa a una herramienta de capturas ya existente. La gente ya entendía el producto anterior, así que comprendió de inmediato qué hacía el mío y quiso probar la alternativa de código abierto.",
            "Ese lanzamiento me enseñó que la distribución puede importar más que la complejidad técnica. Un MVP diminuto puede llamar la atención si la gente entiende rápido el problema y el posicionamiento.",
        ],
        achievements: [
            "Construí una aplicación para macOS que funcionaba y aprendí sobre notarización, firma de código y las diferencias entre las builds para Macs con Intel y con Apple Silicon.",
            "La publicación en Reddit recibió más de 20,000 visitas, y el video de YouTube unas 200 a 300 visualizaciones. También vi conversiones. Si hubiera hecho la app de pago, quizá algunas personas la habrían comprado, pero mi objetivo en ese momento era lanzar la idea, probar la respuesta y aprender. Esa parte funcionó mejor de lo que esperaba.",
        ],
        storyLinkLabels: ["lo publiqué en Reddit"],
    },
    githubme: {
        type: "App web",
        description: "Convierte cualquier README de GitHub en un artículo fácil de leer",
        problem: [
            "Estaba a punto de terminar prosamik.com cuando me topé con la pregunta de cómo iba a publicar blogs. Había trabajado antes en una empresa de WordPress, así que entendía lo que hacía un CMS, pero no sabía que herramientas como Payload CMS ya funcionaban bien con Next.js. En ese momento, construir mi propio CMS me pareció la solución obvia.",
            "No quería construir y mantener un backend completo solo para guardar artículos. También quería control de versiones para cada publicación. GitHub ya se encargaba del almacenamiento y del historial de versiones mediante archivos README y Markdown, así que usé GitHub como CMS y mostré esos archivos dentro de la interfaz de prosamik.com.",
        ],
        motivation: [
            "Una vez que la idea funcionó para mi portafolio, quise que fuera útil para cualquiera con un README público en GitHub pero sin sitio web personal. La regla era simple: reemplazar github.com por githubme.com en la URL de un repositorio o de un archivo Markdown, y el mismo contenido se abriría como una página de lectura más limpia.",
        ],
        mistakes: [
            "Mi primer error fue no investigar las opciones de CMS que ya existían para Next.js. Payload CMS y otras herramientas mantenidas ya resolvían el problema de publicar. Me lancé directamente a construir porque la idea me entusiasmaba.",
            "También supuse que mucha gente quería embellecer páginas README sin validar esa demanda. Fue una decisión de producto impulsiva, y construí la solución antes de comprobar si a suficientes usuarios les importaba el problema.",
        ],
        learnings: [
            "githubme.com me enseñó a construir una landing page que se veía mucho mejor que mi trabajo anterior. En lo técnico, aprendí cómo funcionaban el contenido y las APIs de GitHub, cómo conectar directamente el frontend y el backend, y cómo hacer proxy de las peticiones cuando el navegador no podía llamar a una fuente como se esperaba.",
            "El proyecto tenía detrás más lógica de parseo y renderizado de lo que sugería el simple truco de la URL. Mejoré construyendo, pero todavía me centraba más en la implementación que en la distribución o en entender lo que querían los usuarios.",
        ],
        achievements: [
            "El producto final podía mostrar un README a través de mi propio dominio identificando el repositorio y el archivo Markdown a partir de la URL. También soportaba videos de YouTube incrustados, que las páginas README de GitHub no muestran directamente.",
            "Un desarrollador podía usar githubme.com como landing page pública de un proyecto sin construir un sitio aparte. Esa fue la parte más útil del experimento, aunque no lo convertí en un negocio más grande.",
        ],
    },
    "consistency-tracker": {
        type: "App web",
        description: "Sigue tu constancia en GitHub, Twitter, Instagram y YouTube",
        problem: [
            "Cuando trabajo de forma constante pero no veo resultados inmediatos, es fácil sentir que el esfuerzo no lleva a ninguna parte. GitHub ya me daba un gráfico de contribuciones para el código, pero no tenía nada parecido para publicar videos en YouTube o mantener la constancia en Twitter y otras plataformas.",
            "Quería una vista pública de ese esfuerzo. Pensaba que si podía ver cómo se iban sumando los días, sería más fácil mantener la motivación incluso antes de que llegaran los resultados.",
        ],
        motivation: [
            "No encontraba exactamente el tracker que quería, así que construí Consistent Tracker. Creía que la misma idea podía ayudar a indie hackers y creadores de video que quisieran un registro visible del trabajo que hacían cada día.",
        ],
        mistakes: [
            "Construí la herramienta principalmente para mí y me detuve antes de dejarla lista para producción para otros usuarios. Publiqué una landing page, y Google empezó a posicionarla para búsquedas como consistency tracker, pero no había un producto completo detrás de esa demanda.",
            "Como nunca terminé la experiencia de producción, no pude saber si el tráfico de búsqueda se habría convertido en usuarios o ventas.",
        ],
        learnings: [
            "Seguir la actividad pública en distintas plataformas fue más difícil de lo que esperaba. Algunas plataformas no exponían suficientes datos sin autenticar la cuenta. Todavía no entendía las herramientas de scraping que podía usar para cuentas públicas, mientras que los datos de cuentas privadas requerían una conexión adecuada y un panel de usuario.",
            "YouTube me dio una lección especialmente útil sobre fechas y zonas horarias. Yo vivía en IST, el servidor estaba en Estados Unidos y partes del tracker calculaban la actividad en UTC. Una publicación cerca de la medianoche podía aparecer en el día equivocado a menos que guardara y mostrara las fechas en la hora local del usuario.",
        ],
        achievements: [
            "Usé Consistent Tracker para registrar 180 días publicando videos en YouTube. Algunas plataformas ya tenían sus propias vistas tipo contribuciones, pero el tracker de YouTube lo construí yo, lo revisaba a diario y mantuve la racha.",
            "Ver el registro final hizo que el esfuerzo se sintiera real. El proyecto hizo lo que originalmente necesitaba, aunque no terminé de convertirlo en un producto para todos los demás.",
        ],
    },
    "tweet-copier": {
        type: "Extensión para Chrome",
        description: "Guarda tweets e hilos con un clic en formato de texto para análisis e inspiración",
        problem: [
            "A menudo guardaba inspiración de Twitter, pero seleccionar y copiar un tweet completo con el ratón era molesto. Los hilos eran populares en esa época, y copiar un hilo entero hacía el proceso todavía más tedioso.",
        ],
        motivation: [
            "Nunca había construido una extensión para Chrome. Las herramientas de IA ya eran lo bastante buenas para ayudar, y yo ya usaba Cursor, así que decidí hacer una pequeña extensión que añadiera un botón de copiar directamente en Twitter. Copiaría un tweet o reuniría un hilo completo en un formato de texto reutilizable.",
        ],
        mistakes: [
            "Construí la extensión con HTML, CSS y JavaScript puros. Funcionó, pero ojalá hubiera usado un framework como Plasmo. El proyecto me habría enseñado un flujo de trabajo para extensiones más mantenible, en lugar de solo las piezas de más bajo nivel.",
        ],
        learnings: [
            "Aprendí cómo se estructuran las extensiones de Chrome, cómo interactúan con un sitio web existente y cómo depurar código que se ejecuta dentro de la interfaz de otro producto. Al final, sabía que podía construir una extensión de navegador útil con ayuda de la IA.",
        ],
        achievements: [
            "Terminé y publiqué el código en GitHub. No publiqué Tweet Copier en la Chrome Web Store porque requería una tarifa de desarrollador. Mirando atrás, pagar esa tarifa quizá habría valido la pena, sobre todo porque planeo construir más extensiones.",
            "El proyecto también me dio otro repositorio que mantener como corresponde y una base funcional que podía reutilizar para futuras ideas de extensiones de navegador.",
        ],
    },
    onlinedb: {
        type: "App web",
        description: "Conecta bases de datos en localhost o serverless para ver y editar datos fácilmente",
        problem: [
            "Mientras construía githubme.com, me costaba inspeccionar registros en mi base de datos PostgreSQL local. Quería pegar la URL de una base de datos en una interfaz pública y ver sus tablas, tanto si la base de datos era local como si estaba alojada en un proveedor como Supabase o Neon.",
        ],
        motivation: [
            "Siendo honesto, la motivación era que quería ganar dinero con el proyecto. También quería una forma más fácil de inspeccionar datos de PostgreSQL en local sin escribir una consulta personalizada cada vez. Todavía no conocía Drizzle Studio, así que un visor de bases de datos en el navegador me pareció un producto útil.",
            "Además, no tenía ni idea de cómo funcionaban los pagos ni la mayor parte del lado del negocio. Decidí construir la herramienta primero y averiguar si alguien pagaría por ella.",
        ],
        mistakes: [
            "El primer error fue uno conocido: no investigué lo suficiente las opciones existentes. Drizzle Studio ya hacía fácil inspeccionar una base de datos local.",
            "También entendí mal a qué podía llegar una app web desplegada. Un servidor que corre en Vercel o en otro sitio no puede conectarse directamente a una base de datos en el localhost de un usuario. Exponerla requería un túnel como ngrok, y un túnel HTTPS no bastaba para PostgreSQL. Necesitaba reenvío TCP, que estaba limitado en el plan gratuito de ngrok. Pedirle a alguien que pagara ngrok y luego me pagara a mí solo para ver una base de datos local hacía que el producto fuera difícil de justificar.",
        ],
        learnings: [
            "El fracaso me enseñó la diferencia entre conexiones HTTP, HTTPS y TCP, y qué significa exponer un puerto local a la web. También aprendí cómo cambia el mismo problema cuando la base de datos está en un VPS en lugar de en una máquina local.",
            "Aprendí más sobre bases de datos, cómo construir una interfaz de tablas usable y cómo podían ejecutarse comandos detrás de la interfaz. Este fue también el proyecto que me presentó Drizzle.",
        ],
        achievements: [
            "Completé de principio a fin un proyecto técnicamente complicado. Logré exponer mi base de datos local a través de una conexión TCP e inspeccionarla desde una interfaz web.",
            "No se convirtió en un negocio viable, pero hacer que esa conexión funcionara fue igualmente un logro. El experimento terminado me enseñó mucho más de lo que sugería la idea original.",
        ],
    },
    prosamik: {
        type: "App web",
        description: "Sitio personal y portafolio de productos",
        problem: [
            "Venía del desarrollo Android y tenía una base sólida de programación, pero no sabía desarrollo web. Next.js era popular, así que aprenderlo parecía una forma práctica de entender cómo funcionaban las aplicaciones web modernas.",
            "El problema típico del principiante era decidir qué construir. No quería seguir un tutorial y copiar el proyecto de otra persona, así que elegí algo que de verdad necesitaba: este sitio web de portafolio.",
        ],
        motivation: [
            "Todo desarrollador necesita un portafolio. Cuando empecé mi camino como indie hacker, también quería un registro del trabajo detrás de él. Si el camino no salía bien como negocio, al menos tendría un lugar que mostrara lo que había construido y lo mucho que había trabajado.",
            "Quería que un futuro empleador, colaborador o cliente mirara prosamik.com y entendiera que yo podía cumplir lo que decía. En ese momento, construir el portafolio como una aplicación Next.js me pareció el primer paso correcto.",
        ],
        mistakes: [
            "Mi primer error fue elegir complejidad porque quería que el proyecto se sintiera técnicamente desafiante. Había oído mucho sobre la concurrencia en Go, así que decidí construir una arquitectura de microservicios con un frontend en Next.js y un backend en Go. Un portafolio no necesitaba esa arquitectura.",
            "Todavía no sabía cómo conectar bien un frontend y un backend. Aprendí haciéndole preguntas a ChatGPT, llevando las respuestas al código, leyendo los errores y volviendo a intentarlo. En ese momento no usaba Codex ni Claude. ChatGPT era menos capaz que las herramientas de hoy, pero el proceso más lento me obligó a ver muchos de los bugs y decisiones que un desarrollador maneja normalmente.",
        ],
        learnings: [
            "Construir prosamik.com me enseñó cómo se comunican un frontend y un backend. Aprendí a desplegar el frontend en Vercel y el backend en Railway, incluido cómo dockerizar el backend y entender lo que hacía el contenedor.",
            "También trabajé por primera vez con OAuth y el envío de correos por SMTP. Ninguna de esas piezas era extraordinaria por sí sola, pero hacerlas desde cero conversando con ChatGPT me dio una imagen práctica de cómo encaja una aplicación web completa.",
        ],
        achievements: [
            "El logro principal fue aprender a programar con IA sin renunciar al pensamiento técnico. Mi experiencia previa programando me ayudó a entender qué pasaba detrás del código generado, lo que hizo mis prompts más precisos.",
            "A medida que construía más de la aplicación, mis conocimientos mejoraron y también las preguntas que hacía. prosamik.com se convirtió a la vez en un portafolio y en el proyecto que me enseñó cuánto mejor funciona el desarrollo asistido por IA cuando quien escribe los prompts sigue entendiendo el sistema.",
        ],
    },
};

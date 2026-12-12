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
    "mirror-howl": {
        type: "App para Mac, iPhone, iPad y Android",
        description: "Comparte y controla la pantalla de un iPhone, iPad o Android desde tu Mac, a mano o con agentes de IA (MCP), como Duplicación del iPhone pero con la cámara funcionando",
        problem: [
            "La mayoría de las herramientas para duplicar la pantalla envían cada fotograma a través del router wifi, así que cada fotograma cruza el aire dos veces y espera en la cola del router detrás de otro tráfico. Cuando medí ese camino en mis propios dispositivos, el retraso típico era unas 1,5 veces mayor que con un enlace directo y el peor 5% de los fotogramas llegaba unas 4 veces más tarde. Eso se nota como tirones al hacer scroll.",
            "Ver la pantalla era solo la mitad. También quería hacer clic para tocar, arrastrar para deslizar y escribir con el teclado del Mac, y en iPhone y iPad eso significa pasar por servicios de desarrollador privados y sin documentar de iOS 27 que Apple puede cambiar en cualquier momento.",
        ],
        motivation: [
            "Quería una sola app de Mac para iPhone, iPad y Android: una ventana para cada dispositivo, con la forma del dispositivo, en la que pueda hacer clic y escribir, con un servidor MCP integrado en la misma app para que los agentes de IA puedan hacer capturas de pantalla, leer el texto de la pantalla, tocar, deslizar, escribir y abrir apps en un dispositivo real. VM MCP Test Lab le da a un agente una pantalla, un ratón y un teclado dentro de máquinas virtuales; Mirror Howl le da teléfonos y tablets reales.",
            "También quería que siguiera siendo local y abierta. No hay servicio en la nube, ni cuenta, ni analíticas, y el servidor MCP solo escucha en el propio Mac. El código es open source bajo AGPL-3.0 en el repositorio de GitHub, la última versión siempre trae archivos listos para usar, y la app de iPhone y iPad está en beta pública en TestFlight.",
        ],
        mistakes: [
            "Mirror Howl le decía a la gente que activara Red local cuando la app del Mac simplemente estaba cerrada. Eso los mandaba al ajuste equivocado. Ahora solo culpa a Red local cuando el sistema informa del error de política real; si no, dice que no encontró el Mac y sugiere abrir Mirror Howl en el Mac, despertarlo o conectarse a la misma red wifi.",
            "Para la versión 0.4.0 tuve que pasar todas las apps a nuevos bundle IDs com.prosamik, y un ID nuevo se instala como una app nueva. La app del Mac ahora copia los dispositivos emparejados, el token MCP y los ajustes de la app antigua en el primer arranque. Las herramientas de sideloading vuelven a firmar la app de iPhone y iPad con un App Group distinto, así que la app ahora busca su App Group en tiempo de ejecución y compartir pantalla sigue funcionando en las copias instaladas por sideloading.",
            "En Android, el ajuste restringido para apps instaladas por sideloading bloquea en silencio el servicio de accesibilidad de un APK instalado fuera de Play Store, y el servicio de accesibilidad es la forma en que el Mac controla el teléfono. Nada fallaba de forma visible; el control simplemente no funcionaba. El mensaje de la app del Mac sobre el control de Android ahora cubre ese caso.",
            "El toque rápido usa interfaces privadas de Apple, y una app de Mac que las usa no puede estar en la Mac App Store ni siquiera en TestFlight para Mac. Por eso la app del Mac se distribuye como un DMG firmado con Developer ID y notarizado por Apple, mientras que la app de iPhone y iPad pasa por TestFlight.",
            "macOS 14 y posteriores pueden ignorar NSApp.activate, así que un dispositivo esperando Allow podía dejar la ventana de emparejamiento oculta detrás de otras apps. Ahora la ventana de emparejamiento flota sobre las demás ventanas mientras un dispositivo espera.",
        ],
        learnings: [
            "Medir le ganó a adivinar. Las cifras glass-to-glass mostraron que el enlace wifi directo entre dispositivos (AWDL, el enlace que usa AirDrop) valía el trabajo extra, y mostraron exactamente lo que le cuesta a Android, que no tiene AWDL, pasar por el router.",
            "Una pista equivocada en un mensaje de error le cuesta más a la gente que un mensaje sencillo. Ahora solo muestro una solución concreta cuando el sistema le ha dicho a la app qué salió mal.",
            "Publicar fuera de la App Store tiene sus propias reglas: notarización para el Mac, revisión de beta para TestFlight, copias vueltas a firmar con otros IDs para el sideloading y los límites de Android para las apps instaladas por sideloading. Cada una necesitó un cambio en la app, no solo una línea en el README.",
        ],
        achievements: [
            "iPhone y iPad transmiten por el enlace directo con un retraso glass-to-glass de unos 18 ms típicos y 24 ms para el peor 5% de los fotogramas en un iPad Pro 11-inch (M4), y de unos 21 ms y 29 ms en un iPhone 16, medidos durante 40 segundos deslizando sin parar. A través del router, los mismos dispositivos midieron 24 ms y 98 ms, y 34 ms y 110 ms.",
            "Android no tiene AWDL, así que un teléfono o tablet Android siempre transmite a través del router wifi. Un realme narzo N53 con Android 15 midió unos 16 ms típicos y unos 60 ms en el peor 5% por UDP (ventanas de 5 segundos: de 11 a 18 ms y de 51 a 98 ms).",
            "Con el toque rápido, un toque desde el Mac llega a un iPhone o iPad en 30 a 32 ms, y el toque rápido está listo alrededor de 1 segundo después de que arranca la app del Mac. En Android, las herramientas del agente tardaron 56 ms para Home y 121 ms para App Switcher.",
            "Reconectar no necesita ayuda. Después de forzar el cierre de la app del Mac, un iPhone o iPad vuelve a conectarse en unos 9 a 10 segundos y la transmisión de pantalla continúa; Android retoma el uso compartido unos 5 segundos después de que la app del Mac se reinicia.",
            "El proyecto tiene 210 tests de Swift. La última versión siempre incluye un DMG notarizado para Mac, un APK de Android y una app de iPhone y iPad para instalar por sideloading.",
        ],
        storyLinkLabels: [
            "repositorio de GitHub",
            "TestFlight",
            "última versión",
        ],
        product: {
            tagline: "Comparte y controla la pantalla de tu teléfono o tablet desde el Mac, a mano o con agentes de IA. Funciona como Duplicación del iPhone, también con iPad y Android, y la cámara sigue funcionando.",
            buttonLabels: [
                "Descargar para Mac",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "Icono de la app Mirror Howl: un lobo plateado aullando sobre un fondo oscuro",
            screenshots: [
                {
                    alt: "El iPad duplicado en el Mac con Calculadora abierta y la barra de herramientas visible: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen o Camera, y más",
                    caption: "iPad duplicado, con la barra de herramientas",
                },
                {
                    alt: "El iPhone duplicado en el Mac en una ventana con la forma del iPhone, con la Dynamic Island y un marco negro fino",
                    caption: "iPhone duplicado",
                },
                {
                    alt: "La lista de dispositivos en el Mac: un iPhone, un iPad y dos teléfonos Android emparejados con su estado, Webcam, Start o Stop Sharing, y Open",
                    caption: "Mac: la lista de dispositivos",
                },
                {
                    alt: "Pair New Device en el Mac con datos de demostración: los pasos, un código QR y un código de 6 dígitos",
                    caption: "Mac: Pair New Device",
                },
                {
                    alt: "La app Mirror Howl en iPhone: el Mac emparejado, Start Sharing, la cámara y los archivos",
                    caption: "App de iPhone",
                },
                {
                    alt: "La app de Android, emparejada con un Mac: Start Sharing y los pasos para activar el control desde el Mac",
                    caption: "App de Android",
                },
            ],
            features: [
                {
                    title: "Duplicado en vivo",
                    text: "Cada dispositivo tiene su propia ventana, con la forma del dispositivo y a tamaño real. La ventana gira cuando gira el dispositivo.",
                },
                {
                    title: "Control desde el Mac",
                    text: "Haz clic para tocar, arrastra para deslizar, mantén pulsado para una pulsación larga y escribe con el teclado del Mac. Con el toque rápido, un toque llega en unos 30 ms.",
                },
                {
                    title: "Agentes de IA",
                    text: "Un servidor MCP integrado permite a los agentes hacer capturas de pantalla, leer el texto de la pantalla, tocar, deslizar, escribir, abrir apps y enviar archivos. Conecta Claude Code, Codex, Claude Desktop, Cursor o VS Code con un clic.",
                },
                {
                    title: "Cámara y webcam",
                    text: "La cámara sigue funcionando mientras duplicas, a diferencia de Duplicación del iPhone, y la controlas desde el Mac. Frontal, gran angular, ultra gran angular y teleobjetivo con controles manuales. Elige Mirror Howl Camera en FaceTime, Zoom, OBS o un navegador, a 720p o 1080p.",
                },
                {
                    title: "Archivos y portapapeles",
                    text: "Suelta archivos en la ventana de un dispositivo para enviarlos, envía archivos y fotos de vuelta y comparte el portapapeles en ambos sentidos. Las capturas de pantalla van a la carpeta de capturas de tu Mac.",
                },
                {
                    title: "Emparejamiento fácil",
                    text: "Escanea el código QR que muestra el Mac o comprueba que ambas pantallas muestran el mismo número, como con Bluetooth. Un código de 6 dígitos sirve de alternativa.",
                },
                {
                    title: "Android",
                    text: "Android 10 o posterior: duplicado, control mediante el servicio de accesibilidad de la app, cámara y archivos. La misma app de Mac, el mismo protocolo. Sin modo de desarrollador, depuración USB ni adb.",
                },
                {
                    title: "Solo local",
                    text: "Sin servicio en la nube, sin cuenta y sin analíticas. Solo se aceptan los dispositivos que emparejas.",
                },
            ],
            diagram: {
                alt: "Diagrama de arquitectura. El iPhone o iPad ejecuta la app Mirror Howl, una extensión de transmisión, una extensión para compartir y los servicios CoreDevice de iOS 27. El teléfono o tablet Android ejecuta Mirror Howl para Android con su servicio de accesibilidad, a través del router wifi. El Mac ejecuta el servidor de conexión, el receptor de vídeo UDP, la decodificación por hardware, una ventana por dispositivo, el enrutador de entrada, el toque rápido, la lectura de pantalla, el servidor MCP y la extensión de cámara. FaceTime, Zoom, OBS y los navegadores usan la cámara; los agentes de IA usan el servidor MCP.",
                caption: "Las partes en el iPhone o iPad, en Android y en el Mac, y las otras apps del Mac que las usan.",
            },
            install: [
                "Mac: descarga el DMG, ábrelo y arrastra Mirror Howl a Aplicaciones.",
                "iPhone o iPad: instala TestFlight desde la App Store, abre el enlace de TestFlight en el dispositivo, toca Aceptar y luego Instalar.",
                "Android: abre el APK en el teléfono y permite instalarlo; después activa Mirror Howl una vez en Ajustes, Accesibilidad para controlarlo desde el Mac.",
                "Emparejar: escanea el código QR que muestra el Mac o comprueba que ambas pantallas muestran el mismo número, y luego empieza a compartir.",
            ],
            requirements: [
                "Un Mac con macOS 26 o posterior.",
                "iPhone o iPad con iOS o iPadOS 26 o posterior. El duplicado, la cámara, la webcam y los archivos funcionan sin el modo de desarrollador; el control desde el Mac y las herramientas del agente necesitan iOS o iPadOS 27 con el modo de desarrollador.",
                "Teléfonos y tablets Android con Android 10 o posterior.",
                "Wifi activado en ambos, en la misma red.",
            ],
            guideLabels: [
                "Guía de instalación",
                "Ejecútalo tú mismo",
                "Configuración de Android",
                "Herramientas MCP para agentes",
                "Web del proyecto",
            ],
        },
    },
    "panda-stream": {
        type: "App para iPad y Mac",
        description: "Convierte un iPad Pro en un estudio de streaming en directo mientras el Mac solo envía su pantalla",
        problem: [
            "OBS pesa mucho en un MacBook Air. Cuando los agentes de programación están trabajando, renderizando y compilando en la misma máquina, con pocos núcleos de CPU y poca RAM no queda mucho para el stream, y un stream de OBS se cuelga o va con retraso.",
            "Las apps de streaming de escritorio capturan, componen, codifican y suben todo en el mismo Mac, así que el stream compite con el mismo trabajo que intento mostrar.",
        ],
        motivation: [
            "Panda Stream pasa la mezcla y la codificación al iPad, así que el Mac solo envía su pantalla. El iPad se convierte en el centro de mando: decodifica la señal del Mac, añade una webcam y un micrófono USB, monta las escenas en un compositor de Metal y emite en directo en Twitch, YouTube o cualquier servidor RTMPS.",
            "También quería que el Mac se mantuviera al margen de los secretos. La clave de transmisión vive en el llavero del iPad, el Mac no envía nada hasta que un iPad se empareja con el mismo código de 6 dígitos en ambas pantallas, y todo lo que pasa entre ellos va cifrado de extremo a extremo con claves nuevas en cada sesión.",
        ],
        mistakes: [
            "Cambié los bundle IDs más de una vez antes de quedarme con com.prosamik.pandastream para el iPad y com.prosamik.pandastream.sender para el Mac en la 1.2.0. Cada cambio se instala como una app nueva, así que quien actualiza tiene que volver a permitir Grabación de pantalla, emparejar e introducir la clave de transmisión.",
            "El emisor del Mac se cerraba cuando la cámara era la cámara virtual de OBS, porque limitaba la frecuencia de fotogramas en un formato que no lo admite. Ahora solo limita la frecuencia de fotogramas cuando el formato lo permite.",
            "Una reconexión rápida del iPad podía perder la pantalla del Mac, porque el inicio y la parada de la captura se pisaban. Ahora se ejecutan de uno en uno.",
            "La primera build para iPad no era una app nativa de iPad a pantalla completa, y los monitores parpadeaban. Compilarla como app nativa de iPad y renderizar en un drawable de Metal nuevo en cada fotograma arregló ambas cosas.",
        ],
        learnings: [
            "Repartir el trabajo es la verdadera ventaja. El emisor del Mac usó entre el 10 y el 28% de un núcleo de CPU y unos 157 MB mientras transmitía. Mi estimación para hacerlo todo en el mismo M2 es de un 35 a 60% de un núcleo y unos 300 MB. Es una estimación, no una medición, pero reduce más o menos a la mitad la carga de streaming del Mac.",
            "Los motores multimedia de Apple cambian las cuentas. La codificación y la decodificación de vídeo se hacen en ellos en ambos dispositivos, así que apenas aparecen como uso de CPU, y las dos apps dejan libre más del 95% de la CPU de su dispositivo.",
            "Mantener el protocolo de red en un único paquete de Swift compartido, StudioKit, hace que las apps del Mac y del iPad no puedan desincronizarse. Su test de loopback ejecuta codificación por hardware, UDP cifrado y decodificación en un solo proceso y comprueba que la latencia mediana se mantiene por debajo de 80 ms.",
        ],
        achievements: [
            "Hice un stream de prueba no listado de 4,5 minutos en YouTube con zoom al hacer clic, el pulso del clic, el cursor redibujado, el zoom de seguimiento, la lupa y cambios de escena, y terminó con 0 fotogramas perdidos.",
            "En los streams de prueba medidos, el Mac envió su pantalla a entre 31 y 50 fps, el viaje de ida y vuelta del Mac al iPad fue de 9 a 33 ms, y el iPad compuso a 30 fps y publicó de 5,5 a 6,5 Mbps por RTMPS.",
            "Todo el compositor de Metal es un único shader de 80 líneas. La app de iPad tiene 66 tests, y el paquete compartido StudioKit tiene 82 más para el protocolo, la criptografía, el transporte, los códecs y el loopback.",
            "Las dos apps son gratuitas y open source bajo AGPL-3.0 en el repositorio de GitHub. La última versión siempre incluye un DMG notarizado para Mac y una app de iPad para instalar por sideloading, y la app de iPad está en beta pública en TestFlight.",
        ],
        storyLinkLabels: [
            "repositorio de GitHub",
            "TestFlight",
            "última versión",
        ],
        product: {
            tagline: "Dos apps. El Mac captura y envía. El iPad es el centro de mando donde se mezclan todas las entradas y desde donde sale el stream.",
            buttonLabels: [
                "Descargar para Mac",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "Icono de la app Panda Stream: un panda asomándose por encima de un iPad, con un micrófono en la mano",
            screenshots: [
                {
                    alt: "Panda Stream en iPad: la pantalla y la cámara del Mac a la izquierda, la Stream Preview con la burbuja de la cámara a la derecha y los botones de escena debajo",
                    caption: "El estudio en el iPad: entradas a la izquierda, la Stream Preview a la derecha",
                },
                {
                    alt: "La escena Side by Side: la pantalla del Mac y la cámara una al lado de la otra en la Stream Preview",
                    caption: "Escenas: Screen, Screen + Cam, Camera, Side by Side, Be Right Back",
                },
                {
                    alt: "En directo: el temporizador, la tasa de bits y los fotogramas perdidos junto al botón End, y una Stream Preview en rojo",
                    caption: "En directo, con el temporizador, la tasa de bits y los fotogramas perdidos",
                },
                {
                    alt: "Panda Stream Sender en el Mac en modo claro: transmitiendo al iPad, Grabación de pantalla permitida, un iPad de confianza",
                    caption: "Panda Stream Sender se ejecuta en el Mac",
                },
                {
                    alt: "El Mac pregunta si el iPad puede ver la pantalla y muestra un código de emparejamiento de seis dígitos para compararlo con el del iPad",
                    caption: "Empareja una vez: permite el iPad si ambos muestran el mismo código",
                },
                {
                    alt: "Ajustes en el iPad: la clave de transmisión guardada en el llavero, el servidor de destino y el Mac conectado",
                    caption: "Ajustes: destino del stream y opciones del Mac",
                },
            ],
            features: [
                {
                    title: "Pantalla del Mac al iPad",
                    text: "Panda Stream Sender captura una pantalla, una sola ventana o una pantalla ocultando las apps que elijas, además del audio del sistema del Mac.",
                },
                {
                    title: "Cámaras y micrófonos",
                    text: "Usa la cámara y el micrófono del Mac, incluida una webcam USB o un iPhone con Continuity Camera. El iPad también admite una webcam USB como una DJI Osmo Pocket.",
                },
                {
                    title: "Escenas",
                    text: "Screen, Screen + Cam, Camera, Side by Side y Be Right Back, con fundidos encadenados. Toca un botón de escena para cambiar.",
                },
                {
                    title: "Zoom automático y cursor",
                    text: "Zoom al hacer clic, zoom de seguimiento y una lupa. El cursor se redibuja en el iPad, con un pulso en cada clic.",
                },
                {
                    title: "Mezclador de audio",
                    text: "Mezcla el micrófono del iPad, el micrófono del Mac y el audio del Mac, con un ajuste de sincronización labial.",
                },
                {
                    title: "Emite en directo",
                    text: "Transmite a Twitch, YouTube o cualquier servidor RTMPS. Tu clave de transmisión se queda en el llavero del iPad.",
                },
                {
                    title: "Chat en directo",
                    text: "Ve tu chat de Twitch, o tu chat de YouTube con tu propia clave de API, en un panel que solo ves tú.",
                },
                {
                    title: "Ligero para el Mac",
                    text: "El Mac nunca compone. En las pruebas, el emisor usó entre el 10 y el 28% de un núcleo de CPU mientras transmitía.",
                },
            ],
            diagram: {
                alt: "Diagrama de arquitectura. El MacBook ejecuta Panda Stream Sender: la captura de pantalla, el audio del sistema, la cámara y el micrófono del Mac, y los clics y el cursor van a un codificador por hardware y se cifran por sesión. Los medios UDP cifrados y un canal de control TCP van al iPad. El iPad Pro ejecuta Panda Stream: descifrado y decodificación por hardware, cámara y micrófono USB, mezclador de audio, compositor de Metal, codificación H.264 y AAC y el publicador RTMPS. La salida va a Twitch, YouTube o cualquier servidor RTMPS, y el chat en directo vuelve.",
                caption: "Del Mac, pasando por el iPad, a las plataformas en directo.",
            },
            install: [
                "Mac: descarga el DMG, arrastra Panda Stream Sender a Aplicaciones y ábrelo. Vive en la barra de menús.",
                "Permite Grabación de pantalla cuando macOS lo pida, luego cierra la app y vuelve a abrirla.",
                "iPad: instala TestFlight desde la App Store, abre el enlace de TestFlight en el iPad, toca Aceptar y luego Instalar.",
                "Emparejar: en el iPad toca Mac y elige tu Mac, comprueba que el código coincide, luego pega tu clave de transmisión en Ajustes y toca Go Live.",
            ],
            requirements: [
                "Un Mac con Apple silicon y macOS 14 o posterior.",
                "Un iPad con iPadOS 17 o posterior. Se recomienda un iPad Pro con USB-C para poder conectar una webcam.",
                "Ambos en la misma red wifi.",
                "Una clave de transmisión de Twitch o YouTube, o cualquier servidor RTMPS.",
            ],
            guideLabels: [
                "Descargar e instalar",
                "Ejecútalo tú mismo",
                "Inicio de sesión en YouTube con tu propio cliente de Google",
                "Seguridad",
                "Web del proyecto",
            ],
        },
    },
};

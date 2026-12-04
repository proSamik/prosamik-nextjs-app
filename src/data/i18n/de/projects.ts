import type { ProjectTranslation } from '../types';

export const projectsDe: Record<string, ProjectTranslation> = {
    rankizz: {
        type: "Web-App, Erweiterung für Chrome und Safari",
        description: "Bezahlbares SEO, KI-Suche, Social Discovery und Analytics in einem Workspace",
        problem: [
            "Während ich an Subclip gearbeitet habe, habe ich verschiedene Marketing-Methoden ausprobiert, und SEO stach heraus, weil sich die Ergebnisse mit der Zeit aufbauen. Das Problem: SEO-Tools wie Ahrefs und Semrush sind für Einsteiger teuer, und der Return on Investment lässt sich schwer rechtfertigen, wenn man gerade erst anfängt.",
            "Außerdem geht es bei der Suche längst nicht mehr nur um Web-Rankings. Man muss KI-Zitate und die Sichtbarkeit in Listicles, auf Reddit, YouTube und LinkedIn verstehen und gleichzeitig Google Search Console, Bing Webmaster und Google Analytics im Blick behalten. Diese Tools und Plattformen sind meist auf getrennte Dashboards verteilt.",
        ],
        motivation: [
            "Ich wollte diese Lücke für Indie-Hacker, Solo-Gründer und Solopreneure schließen, die brauchbare Recherche benötigen, bevor sie das Geld haben, um ein großes Software-Abo zu riskieren. Rankizz bringt Daten von mehreren KI-Anbietern und Suchplattformen an einen Ort, damit Nutzer verstehen, wo sie sichtbar sind und wo sie besser werden müssen.",
            "Außerdem sollte Rankizz zu der Art passen, wie heute gebaut wird. Statt alle in ein weiteres Dashboard zu zwingen, bietet das Produkt Zugriff per REST API und MCP, damit Nutzer eigene Workflows bauen und SEO- und KI-Suchdaten mit ihren eigenen Agenten verbinden können.",
        ],
        mistakes: [
            "Der Umfang ist viel größer als bei einem klassischen Keyword-Recherche-Tool. Websuche, KI-Zitate, Social Discovery, Analytics, APIs, MCP-Zugriff und eine Browser-Erweiterung zu kombinieren heißt, dass jeder Teil klare Grenzen und einen sinnvollen Workflow braucht, statt zu einer weiteren Sammlung unverbundener Reports zu werden.",
        ],
        learnings: [
            "Rankizz hat mir bestätigt, dass Sichtbarkeit heute verteilt ist. Bei Google zu ranken ist nur ein Teil davon, gefunden zu werden; von KI-Systemen erwähnt zu werden und auf den Plattformen aufzutauchen, von denen diese Systeme lernen, kann genauso wichtig sein.",
            "Das Produkt hat mich auch intensiver über den Unterschied zwischen Daten sammeln und Daten nutzbar machen nachdenken lassen. Ein gemeinsames Dashboard ist dann nützlich, wenn es jemandem hilft zu entscheiden, was als Nächstes recherchiert, veröffentlicht, beobachtet oder automatisiert werden soll.",
        ],
        achievements: [
            "Rankizz bringt Web-Rankings, KI-Zitate, Listicle-Recherche, Reddit, YouTube, LinkedIn, Search Console, Bing Webmaster und Google Analytics in einen gemeinsamen Workspace für alle, die eine zugänglichere Alternative zu teuren Enterprise-SEO-Tools suchen.",
            "Mit der kostenlosen Chrome-Erweiterung können Nutzer Websites von Konkurrenten und Inspirationsquellen für spätere SEO-Recherche speichern. Je nach Vorliebe werden diese Einträge mit der Rankizz-Datenbank synchronisiert oder bleiben lokal auf dem Gerät.",
            "Rankizz gibt es als Web-App mit Zugriff per REST API und MCP, sodass Nutzer dieselbe Recherche in eigenen Workflows und agentengestützter Automatisierung verwenden können.",
        ],
        storyLinkLabels: ["Chrome-Erweiterung"],
    },
    subclip: {
        type: "Web-, macOS-, iOS- und Windows-App",
        description: "KI-Videoeditor für Untertitel, Synchronisation, Transkription und Übersetzung",
        problem: [
            "Ich habe jeden Tag ein Video für meinen YouTube-Kanal aufgenommen, und der Schnitt wurde zu dem Teil, mit dem ich am meisten zu kämpfen hatte. Untertitel hinzuzufügen kostete Zeit, und ich fand kein Tool, mit dem ich sie ohne Limits erzeugen konnte. Apps bauen konnte ich damals schon, also schien mir das ein Problem, das sich zu lösen lohnt. Subclip.app begann als mein erster ernsthafter Versuch einer Electron-Desktop-App.",
        ],
        motivation: [
            "Ich wollte ein Desktop-Produkt bauen, das man einmal kauft und dann weiter nutzt. Eine lokale App bedeutete auch, dass Creator ihre Videos und Schnitte auf ihren eigenen Rechnern behalten können, statt alles zu einem weiteren Dienst hochzuladen.",
        ],
        mistakes: [
            "Subclip.app ist mein am längsten laufendes Projekt, also ist auch die Liste der Fehler lang. Ich habe zu viel davon erwartet, bevor ich genug Marktforschung gemacht hatte. Außerdem bin ich ohne klare Vertriebsstrategie gestartet, was mir eine schlechte Conversion-Rate eingebracht hat, obwohl ich enorm viel Arbeit in das Produkt gesteckt hatte.",
            "Der größte Fehler war, von einem einzigen Projekt lebensveränderndes Geld zu erwarten. Diese Erwartung hat jede ruhige Phase schlimmer wirken lassen und mich in zu viele Experimente getrieben, bevor ich verstanden hatte, welcher Teil des Produkts oder des Marketings wirklich Aufmerksamkeit brauchte.",
        ],
        learnings: [
            "Dieses Projekt hat mir mehr über Vertrieb beigebracht als alles, was ich davor gebaut hatte. Ich habe gelernt, wie sich Building in Public für mich anfühlt, wie man auf Reddit postet, ohne jeden Beitrag als Werbung zu behandeln, und wie SEO und technisches SEO in der Praxis funktionieren.",
            "Ich habe das Produkt immer wieder neu ausgerichtet, statt es auf die erste Desktop-Version zu beschränken. Jeder Pivot brachte technische und geschäftliche Lektionen mit sich. Es gibt noch viel, das ich dokumentieren will, aber die wichtigste Lektion ist: Das Produkt zu bauen und einen wiederholbaren Weg zu finden, es zu verkaufen, sind zwei verschiedene Jobs.",
        ],
        achievements: [
            "Subclip.app wurde mein erstes richtiges Startup und das Projekt, an dem ich am längsten drangeblieben bin. Bisher hat es insgesamt mehr als $1,100 Umsatz gemacht. Für mich ist das eine große Zahl, auch wenn das Geschäft noch nicht profitabel ist, weil ich viel für Experimente und Lernen ausgegeben habe.",
            "Das Produkt hat auch wiederkehrende Einnahmen erzielt. Mein Ziel ist jetzt, es selbsttragend und irgendwann profitabel zu machen. Ich weiß nicht, ob das ein paar Monate oder noch ein Jahr dauert, aber darauf arbeite ich hin.",
        ],
        storyLinkLabels: ["YouTube-Kanal"],
    },
    "vm-mcp-test-lab": {
        type: "Guides & Setup",
        description: "Ein KI-Agent auf meinem Mac steuert virtuelle Windows-, Linux- und macOS-Maschinen, um Desktop-Apps zu testen",
        problem: [
            "Ich entwickle auf einem Mac, aber die Apps, die ich veröffentliche, müssen auch unter Windows und Linux laufen. Von Hand testen hieß: VM hochfahren, denselben Ablauf noch einmal durchklicken und hoffen, dass ich mich an jeden Schritt erinnere. Ich wollte, dass ein KI-Agent auf meinem Mac dieses Klicken in einer virtuellen Maschine für mich übernimmt.",
        ],
        motivation: [
            "MCP-Server können einem Agenten einen Bildschirm, eine Maus und eine Tastatur geben. Läuft einer davon in einer UTM-VM und verbindet sich der Agent über das Netzwerk damit, kann der Agent eine App starten, einem Testskript folgen und berichten, was er gesehen hat. Ich habe mit Windows angefangen, weil dort die Lücke in meinen eigenen Tests war, und danach die Entsprechungen für Linux und macOS recherchiert.",
            "Ich schreibe das Ganze außerdem als Reihe von Guides auf, mit den genauen Befehlen und den Fehlern, auf die ich gestoßen bin, weil das meiste, was ich gefunden habe, über Issue-Threads verstreut war. Der Guide zum Windows-MCP-Server ist der Ausgangspunkt, und jeder Guide hat auch eine Markdown-Version, damit andere Agenten ihn lesen können.",
        ],
        mistakes: [
            "Ich dachte, die Installation wäre ein einziger Befehl. Die Standard-Python-Version versuchte unter Windows ARM, Pakete aus dem Quellcode zu bauen, und scheiterte, dann scheiterte ein zweites Paket, weil der C++-Linker fehlte. Python 3.12 festzulegen und den Source-Build einer Abhängigkeit zu überspringen hat es gelöst, aber bis ich das herausgefunden hatte, vergingen etwa eine Stunde und viele fehlgeschlagene Builds.",
            "Ich habe auch versucht, mich per SSH mit der Windows-VM zu verbinden, und festgestellt, dass das Feature OpenSSH Server nicht installiert war und sein Download ewig auf einem Fortschrittsbalken hing. Ich hätte prüfen sollen, ob Windows überhaupt Windows Update erreicht, bevor ich dem Befehl die Schuld gebe.",
        ],
        learnings: [
            "Erst dadurch, dass der MCP-Server als geplante Aufgabe beim Login startet, wird aus einer Demo etwas, auf das ich mich verlassen kann. Davor hing das ganze Setup davon ab, dass ein PowerShell-Fenster offen bleibt.",
            "Ein Agent, der einen Desktop steuert, ist so mächtig, wie es klingt. Der Server, den ich betrieben habe, hat keine Authentifizierung, also ist das Netzwerk der einzige Schutz. Die Guides raten, die VM im Shared Network von UTM zu lassen, vor einem Testlauf einen Snapshot zu machen, ein Wegwerf-Konto zu nutzen und den Port niemals weiterzuleiten.",
        ],
        achievements: [
            "Das Windows-Setup funktioniert von Anfang bis Ende: Eine Windows-11-VM auf meinem Mac startet beim Login einen Windows-MCP-Server, und der Mac erreicht dessen MCP-Endpunkt über das lokale Netzwerk.",
            "Die Guides für Linux und macOS basieren auf Recherche in der offiziellen Upstream-Dokumentation, und das sage ich in jedem einzelnen; diese Setups habe ich noch nicht selbst betrieben. Die Guides behandeln den Windows-MCP-Server, den Linux-MCP-Server, den macOS-MCP-Server, UTM und Testautomatisierung mit virtuellen Maschinen, SSH, RDP sowie VNC im Vergleich zu RDP.",
        ],
        storyLinkLabels: ["Guide zum Windows-MCP-Server", "Linux-MCP-Server", "macOS-MCP-Server"],
    },
    "track-bad-habits": {
        type: "iOS-App",
        description: "Rückfälle festhalten, Auslöser verstehen und mit Serien und Widgets dranbleiben",
        problem: [
            "Consistent Tracker hat mir geholfen, die Arbeit zu sehen, die ich regelmäßig gemacht habe. Für Gewohnheiten, die ich ablegen wollte, wollte ich das genaue Gegenteil. Meine Idee war, die schlechten Gewohnheiten ehrlich festzuhalten und mit Verantwortlichkeit dafür zu sorgen, dass sich diese Muster schwerer ignorieren lassen.",
        ],
        motivation: [
            "Ich hatte schon eine Möglichkeit, positive Konstanz zu tracken, also fühlte sich Track Bad Habits wie der nächste Schritt an. Diesmal wollte ich keine weitere Web-App. Ich wollte eine native iOS-App in Swift bauen und mit dem Projekt lernen, wie eine Apple-App von der Entwicklung bis zur Veröffentlichung funktioniert.",
        ],
        mistakes: [
            "FreeScreenshot war meine erste macOS-App, und ich wollte unter iOS nicht dieselben Fehler wiederholen. Ich habe mir Zeit genommen, SwiftUI zu lernen und die Struktur der App zu verstehen, bevor ich KI um Hilfe beim Bauen gebeten habe.",
            "Trotzdem habe ich das Backend komplizierter gemacht als nötig. Ich habe eine Paywall eingebaut und Supabase mit PostgreSQL verwendet, obwohl für die erste Version ein einfacheres Local-First-Setup vielleicht gereicht hätte.",
        ],
        learnings: [
            "Die größte Erkenntnis war der Veröffentlichungsprozess. Ich habe gelernt, wie App Store Connect funktioniert, wie man einen Build für die Prüfung vorbereitet und was nötig ist, damit eine iOS-App freigegeben wird. Der Prozess hat viele Schritte, aber ich habe mich durch alle durchgearbeitet.",
        ],
        achievements: [
            "Track Bad Habits war die erste App überhaupt, die ich offiziell in einem App Store veröffentlicht habe. Android-Apps hatte ich schon gebaut, aber nie eine im Play Store veröffentlicht. Zu sehen, wie eine App von meinem eigenen Handy über den App Store für andere Leute verfügbar wird, fühlte sich wie ein echter Erfolg an.",
        ],
    },
    mapyourideas: {
        type: "Web-App",
        description: "KI-gestützte App für Brainstorming und Mindmaps",
        problem: [
            "Nachdem ich mehrere zusammenhängende Tools gebaut hatte, wollte ich einen Ort, an dem ich festhalten konnte, was ich machen wollte, was ich nicht machen wollte und wie verschiedene Ideen zusammenhängen. Ich fand keinen Workflow, der dazu passte, wie mein Kopf zwischen Ideen hin und her springt.",
        ],
        motivation: [
            "Ich wollte so etwas wie Miro bauen, nur dass die KI mehr von der Arbeit übernimmt. Die KI sollte helfen, den Graphen zu erstellen, den Ablauf zu formen und aus einem groben Gedanken etwas Strukturiertes zu machen. mapyourideas.com war mein erstes Produkt, bei dem KI direkt im Kern der Nutzung steckte.",
        ],
        mistakes: [
            "Weil das mein erstes KI-Produkt war, habe ich einige Anfängerfehler gemacht. Ich habe alles um WebSockets herum gebaut, obwohl ich sie nicht brauchte, und dann festgestellt, dass der Ansatz nicht zu einem Serverless-Deployment auf Vercel passt. Ich wusste auch nicht, dass KI-Anbieter Streaming bereits unterstützen, also habe ich den Antwortfluss viel komplizierter gemacht als nötig.",
            "Ich habe etwas gebaut, das fast mein eigenes AI SDK war, bevor ich die vorhandenen Optionen verstanden hatte. Außerdem war React Flow neu für mich, was zu einigen chaotischen Workarounds geführt hat. Als ich das Produkt zum Verkauf angeboten habe, habe ich den Zahlungs- und Listing-Prozess gleichzeitig gelernt, einschließlich der Nutzung von Creem als Zahlungsanbieter.",
        ],
        learnings: [
            "Die technische Umsetzung war schwierig, aber die wichtigere Lektion kam vom Vertrieb. Bei diesem Launch war ich mutiger. Ich habe auf Threads darüber gepostet, das ich nie als Verkaufskanal betrachtet hatte, und dieser Post hat mir einen Kunden gebracht.",
            "Die Positionierung hat mehr geleistet, als es ein generischer Mindmap-Pitch getan hätte. Statt zu sagen, dass ich noch ein Flowchart-Tool gebaut hatte, habe ich es als Kombination aus Google Docs, ChatGPT und Miro beschrieben. Eine Map konnte zu einem Dokument werden, und die KI konnte bei beidem helfen. Diese Erklärung hat mindestens eine Person angesprochen, und ich glaube, daraus hätte ein richtiges Geschäft werden können, wenn ich weitergemacht hätte.",
        ],
        achievements: [
            "mapyourideas.com hat mir meinen ersten Softwareverkauf gebracht. Der Kunde blieb vier Monate. Insgesamt habe ich etwa $36 eingenommen und nach Gebühren ungefähr $28 bekommen. Ein zahlender Nutzer macht noch kein profitables Geschäft, aber es hat bewiesen, dass jemand bereit war, für eine Idee zu bezahlen, die ich gebaut hatte.",
            "Selbst nachdem ich Backend und Frontend abgeschaltet hatte, haben Leute die Seite noch besucht und mir E-Mails geschrieben. Damals habe ich das Potenzial von SEO nicht verstanden, also habe ich nie darauf gesetzt. Rückblickend zeigten die Positionierung und das anhaltende Interesse, dass die Idee mehr Potenzial hatte, als ich ihr zugetraut habe.",
        ],
    },
    freescreenshot: {
        type: "macOS-App",
        description: "Schöne, farbige Hintergründe für deine Mac-Screenshots",
        problem: [
            "Während ich an Consistent Tracker gearbeitet habe, wollte ich Screenshots des Produkts teilen. Mir fiel auf, dass viele Leute separate Tools nutzen, um farbige Hintergründe hinzuzufügen und Screenshots besser teilbar zu machen. Ich habe beschlossen, dieses Tool für mich selbst zu bauen, statt meinem Workflow noch einen Dienst hinzuzufügen.",
        ],
        motivation: [
            "FreeScreenshot war vor allem ein Lernprojekt. Ich wollte herausfinden, ob ich mit Hilfe von KI eine macOS-App bauen kann. Es war meine erste macOS-App, und ich bin auf dem Weg dahin auf viele Arten gescheitert.",
        ],
        mistakes: [
            "Ich hatte Erfahrung mit Android- und Webentwicklung, aber fast keine mit nativer macOS-Entwicklung. Ich bin in das Projekt gestartet, ohne Swift, App-Signierung, Packaging oder den Aufbau einer Mac-App zu verstehen. Dadurch wurden selbst kleine Entscheidungen schwerer als nötig.",
        ],
        learnings: [
            "Das Produkt selbst war einfach, also habe ich mehr Zeit damit verbracht, Vertrieb zu lernen. Ich habe es auf Reddit gepostet, mit einem direkten Titel, der es als Alternative zu einem bestehenden Screenshot-Tool positioniert hat. Die Leute kannten das alte Produkt schon, also verstanden sie sofort, was meins macht, und wollten die Open-Source-Alternative ausprobieren.",
            "Dieser Launch hat mir gezeigt, dass Vertrieb wichtiger sein kann als technische Komplexität. Auch ein winziges MVP kann Aufmerksamkeit bekommen, wenn die Leute das Problem und die Positionierung schnell verstehen.",
        ],
        achievements: [
            "Ich habe eine funktionierende macOS-App gebaut und Notarisierung, Code-Signierung und die Unterschiede zwischen Builds für Intel- und Apple-Silicon-Macs gelernt.",
            "Der Reddit-Post bekam mehr als 20,000 Besuche, und das YouTube-Video ungefähr 200 bis 300 Aufrufe. Ich habe auch Conversions gesehen. Hätte ich die App kostenpflichtig gemacht, hätten sie vielleicht einige gekauft, aber mein Ziel war damals, die Idee zu veröffentlichen, die Reaktion zu testen und zu lernen. Dieser Teil hat besser funktioniert als erwartet.",
        ],
        storyLinkLabels: ["auf Reddit gepostet"],
    },
    githubme: {
        type: "Web-App",
        description: "Verwandelt jede GitHub-README in ein gut lesbares Artikelformat",
        problem: [
            "Ich war mit prosamik.com fast fertig, als sich die Frage stellte, wie ich Blogbeiträge veröffentlichen würde. Ich hatte vorher bei einer WordPress-Firma gearbeitet und wusste daher, was ein CMS macht, aber mir war nicht klar, dass Tools wie Payload CMS schon gut mit Next.js funktionierten. Ein eigenes CMS zu bauen schien damals die naheliegende Lösung.",
            "Ich wollte kein komplettes Backend bauen und pflegen, nur um Artikel zu speichern. Außerdem wollte ich Versionskontrolle für jeden Beitrag. GitHub kümmerte sich über README- und Markdown-Dateien bereits um Speicherung und Versionsverlauf, also habe ich GitHub als CMS genutzt und diese Dateien in der Oberfläche von prosamik.com gerendert.",
        ],
        motivation: [
            "Als die Idee für mein Portfolio funktionierte, wollte ich sie für alle nützlich machen, die eine öffentliche GitHub-README, aber keine persönliche Website haben. Die Regel war einfach: github.com in einer Repository- oder Markdown-URL durch githubme.com ersetzen, und derselbe Inhalt öffnet sich als aufgeräumtere Leseseite.",
        ],
        mistakes: [
            "Mein erster Fehler war, die CMS-Optionen, die es für Next.js schon gab, nicht zu recherchieren. Payload CMS und andere gepflegte Tools lösten das Veröffentlichungsproblem bereits. Ich bin direkt ins Bauen gesprungen, weil sich die Idee spannend anfühlte.",
            "Ich habe auch angenommen, dass viele Leute README-Seiten verschönern wollen, ohne diese Nachfrage zu prüfen. Es war eine impulsive Produktentscheidung, und ich habe die Lösung gebaut, bevor ich geprüft hatte, ob sich genug Nutzer für das Problem interessieren.",
        ],
        learnings: [
            "Mit githubme.com habe ich gelernt, eine Landingpage zu bauen, die viel besser aussah als meine früheren Arbeiten. Technisch habe ich gelernt, wie GitHub-Inhalte und APIs funktionieren, wie man Frontend und Backend direkt verbindet und wie man Anfragen über einen Proxy leitet, wenn der Browser eine Quelle nicht wie erwartet aufrufen kann.",
            "Hinter dem Projekt steckte mehr Parsing- und Rendering-Logik, als der simple URL-Trick vermuten ließ. Ich wurde besser im Bauen, war aber immer noch mehr auf die Umsetzung fokussiert als auf Vertrieb oder darauf, zu verstehen, was Nutzer wollten.",
        ],
        achievements: [
            "Das fertige Produkt konnte eine README über meine eigene Domain rendern, indem es Repository und Markdown-Datei aus der URL erkannte. Es unterstützte auch YouTube-Embeds, die GitHub-README-Seiten nicht direkt darstellen.",
            "Entwickler konnten githubme.com als öffentliche Landingpage für ein Projekt nutzen, ohne eine eigene Website zu bauen. Das war der nützlichste Teil des Experiments, auch wenn ich daraus kein größeres Geschäft gemacht habe.",
        ],
    },
    "consistency-tracker": {
        type: "Web-App",
        description: "Tracke deine Konstanz auf GitHub, Twitter, Instagram und YouTube",
        problem: [
            "Wenn ich stetig arbeite, aber keine sofortigen Ergebnisse sehe, fühlt es sich schnell so an, als würde die Mühe ins Leere laufen. GitHub gab mir schon eine Beitragsgrafik fürs Programmieren, aber für YouTube-Videos oder Konstanz auf Twitter und anderen Plattformen hatte ich nichts Vergleichbares.",
            "Ich wollte eine öffentliche Ansicht dieser Arbeit. Wenn ich sehen könnte, wie sich die Tage summieren, dachte ich, würde es leichter fallen, motiviert zu bleiben, noch bevor die Ergebnisse kommen.",
        ],
        motivation: [
            "Ich fand nicht genau den Tracker, den ich wollte, also habe ich Consistent Tracker gebaut. Ich glaubte, dass dieselbe Idee Indie-Hackern und Video-Creatorn helfen könnte, die einen sichtbaren Nachweis der Arbeit wollten, die sie jeden Tag leisten.",
        ],
        mistakes: [
            "Ich habe das Tool vor allem für mich gebaut und aufgehört, bevor es für andere Nutzer produktionsreif war. Ich habe eine Landingpage veröffentlicht, und Google fing an, sie für Suchen wie consistency tracker zu ranken, aber hinter dieser Nachfrage stand kein fertiges Produkt.",
            "Weil ich die Produktionsversion nie fertiggestellt habe, konnte ich nicht herausfinden, ob aus dem Suchtraffic Nutzer oder Verkäufe geworden wären.",
        ],
        learnings: [
            "Öffentliche Aktivität plattformübergreifend zu tracken war schwieriger als erwartet. Manche Plattformen gaben ohne Kontoauthentifizierung nicht genug Daten heraus. Die Scraping-Tools, die ich für öffentliche Konten hätte nutzen können, verstand ich damals noch nicht, und für Daten privater Konten brauchte es eine richtige Verbindung und ein Nutzer-Dashboard.",
            "YouTube hat mir eine besonders nützliche Lektion über Datumsangaben und Zeitzonen erteilt. Ich lebte in IST, der Server lief in den USA, und Teile des Trackers berechneten Aktivität in UTC. Ein Post kurz vor Mitternacht konnte am falschen Tag landen, wenn ich Datumsangaben nicht in der lokalen Zeit des Nutzers speicherte und anzeigte.",
        ],
        achievements: [
            "Mit Consistent Tracker habe ich 180 Tage YouTube-Uploads festgehalten. Manche Plattformen hatten schon eigene Ansichten im Stil einer Beitragsgrafik, aber den YouTube-Tracker habe ich selbst gebaut, täglich geprüft und die Serie gehalten.",
            "Die fertige Aufzeichnung zu sehen, hat die Mühe greifbar gemacht. Das Projekt hat getan, wofür ich es ursprünglich brauchte, auch wenn ich es nicht zu einem Produkt für alle anderen ausgebaut habe.",
        ],
    },
    "tweet-copier": {
        type: "Chrome-Erweiterung",
        description: "Tweets und Threads mit einem Klick als Text speichern, für Analyse und Inspiration",
        problem: [
            "Ich habe oft Inspiration von Twitter gespeichert, aber einen ganzen Tweet mit der Maus zu markieren und zu kopieren war nervig. Threads waren damals beliebt, und einen kompletten Thread zu kopieren machte das Ganze noch mühsamer.",
        ],
        motivation: [
            "Ich hatte noch nie eine Chrome-Erweiterung gebaut. KI-Tools waren gut genug geworden, um zu helfen, und ich nutzte schon Cursor, also habe ich beschlossen, eine kleine Erweiterung zu bauen, die direkt auf Twitter einen Kopier-Button hinzufügt. Sie sollte einen einzelnen Tweet kopieren oder einen kompletten Thread in einem wiederverwendbaren Textformat sammeln.",
        ],
        mistakes: [
            "Ich habe die Erweiterung mit reinem HTML, CSS und JavaScript gebaut. Das hat funktioniert, aber ich wünschte, ich hätte ein Framework wie Plasmo verwendet. Das Projekt hätte mir einen wartbareren Workflow für Erweiterungen beigebracht, statt nur die untersten Bausteine.",
        ],
        learnings: [
            "Ich habe gelernt, wie Chrome-Erweiterungen aufgebaut sind, wie sie mit einer bestehenden Website interagieren und wie man Code debuggt, der in der Oberfläche eines anderen Produkts läuft. Am Ende wusste ich, dass ich mit Hilfe von KI eine nützliche Browser-Erweiterung bauen kann.",
        ],
        achievements: [
            "Ich habe den Code fertiggestellt und über GitHub veröffentlicht. Im Chrome Web Store habe ich Tweet Copier nicht veröffentlicht, weil dafür eine Entwicklergebühr fällig war. Rückblickend hätte sich die Gebühr vielleicht gelohnt, vor allem, weil ich vorhabe, weitere Erweiterungen zu bauen.",
            "Das Projekt hat mir außerdem ein weiteres Repository gegeben, das ich ordentlich pflegen konnte, und eine funktionierende Basis, die ich für zukünftige Ideen für Browser-Erweiterungen wiederverwenden kann.",
        ],
    },
    onlinedb: {
        type: "Web-App",
        description: "Verbinde localhost- oder Serverless-Datenbanken, um Daten einfach anzusehen und zu bearbeiten",
        problem: [
            "Während ich an githubme.com gearbeitet habe, hatte ich Mühe, Datensätze in meiner lokalen PostgreSQL-Datenbank anzusehen. Ich wollte eine Datenbank-URL in eine öffentlich erreichbare Oberfläche einfügen und ihre Tabellen sehen, egal ob die Datenbank lokal lief oder bei einem Anbieter wie Supabase oder Neon gehostet war.",
        ],
        motivation: [
            "Die ehrliche Motivation war, dass ich mit dem Projekt Geld verdienen wollte. Außerdem wollte ich lokale PostgreSQL-Daten einfacher ansehen können, ohne jedes Mal eine eigene Abfrage zu schreiben. Drizzle Studio kannte ich noch nicht, also schien ein browserbasierter Datenbank-Viewer ein nützliches Produkt zu sein.",
            "Ich hatte auch keine Ahnung, wie Zahlungen oder der Großteil der geschäftlichen Seite funktionieren. Ich habe beschlossen, erst das Tool zu bauen und dann herauszufinden, ob jemand dafür zahlen würde.",
        ],
        mistakes: [
            "Der erste Fehler war ein bekannter: Ich hatte die vorhandenen Optionen nicht gründlich genug recherchiert. Drizzle Studio machte es bereits leicht, eine lokale Datenbank anzusehen.",
            "Ich habe auch falsch eingeschätzt, was eine deployte Web-App erreichen kann. Ein Server auf Vercel oder anderswo kann sich nicht direkt mit einer Datenbank auf dem localhost eines Nutzers verbinden. Um sie freizugeben, brauchte es einen Tunnel wie ngrok, und ein HTTPS-Tunnel reichte für PostgreSQL nicht aus. Ich brauchte TCP-Weiterleitung, die im kostenlosen ngrok-Plan eingeschränkt war. Jemanden zu bitten, ngrok zu bezahlen und dann noch mich, nur um eine lokale Datenbank anzusehen, machte das Produkt schwer zu rechtfertigen.",
        ],
        learnings: [
            "Das Scheitern hat mir den Unterschied zwischen HTTP-, HTTPS- und TCP-Verbindungen beigebracht und was es bedeutet, einen lokalen Port ins Web freizugeben. Ich habe auch gelernt, wie sich dasselbe Problem verändert, wenn die Datenbank auf einem VPS statt auf einem lokalen Rechner liegt.",
            "Ich habe mehr über Datenbanken gelernt, darüber, wie man eine brauchbare Tabellenoberfläche baut und wie Befehle hinter der UI laufen können. Das war auch das Projekt, das mich zu Drizzle gebracht hat.",
        ],
        achievements: [
            "Ich habe ein technisch kompliziertes Projekt von Anfang bis Ende durchgezogen. Ich konnte meine lokale Datenbank über eine TCP-Verbindung freigeben und sie über eine Weboberfläche ansehen.",
            "Ein tragfähiges Geschäft ist daraus nicht geworden, aber diese Verbindung zum Laufen zu bringen, war trotzdem ein Erfolg. Das abgeschlossene Experiment hat mir viel mehr beigebracht, als die ursprüngliche Idee vermuten ließ.",
        ],
    },
    prosamik: {
        type: "Web-App",
        description: "Persönliche Website und Produktportfolio",
        problem: [
            "Ich kam aus der Android-Entwicklung und hatte eine solide Programmiergrundlage, aber von Webentwicklung hatte ich keine Ahnung. Next.js war beliebt, also schien es ein praktischer Weg, um zu verstehen, wie moderne Webanwendungen funktionieren.",
            "Das übliche Anfängerproblem war die Frage, was ich bauen sollte. Ich wollte keinem Tutorial folgen und das Projekt von jemand anderem nachbauen, also habe ich etwas gewählt, das ich wirklich brauchte: diese Portfolio-Website.",
        ],
        motivation: [
            "Jeder Entwickler braucht ein Portfolio. Als ich mit dem Indie-Hacking angefangen habe, wollte ich außerdem einen Nachweis der Arbeit dahinter. Falls der Weg als Geschäft nicht klappen sollte, hätte ich immer noch einen Ort, der zeigt, was ich gebaut habe und wie hart ich gearbeitet habe.",
            "Ich wollte, dass ein zukünftiger Arbeitgeber, Partner oder Kunde sich prosamik.com ansieht und versteht, dass ich umsetze, was ich sage. Damals fühlte sich das Portfolio als Next.js-Anwendung wie der richtige erste Schritt an.",
        ],
        mistakes: [
            "Mein erster Fehler war, mich für Komplexität zu entscheiden, weil sich das Projekt technisch herausfordernd anfühlen sollte. Ich hatte viel über Nebenläufigkeit in Go gehört, also habe ich beschlossen, eine Microservices-Architektur mit einem Next.js-Frontend und einem Go-Backend zu bauen. Ein Portfolio brauchte diese Architektur nicht.",
            "Ich wusste noch nicht, wie man Frontend und Backend richtig verbindet. Ich habe gelernt, indem ich ChatGPT Fragen gestellt, die Antworten in Code umgesetzt, die Fehler gelesen und es erneut versucht habe. Codex oder Claude habe ich damals nicht genutzt. ChatGPT war weniger leistungsfähig als die heutigen Tools, aber der langsamere Prozess hat mich gezwungen, viele der Bugs und Entscheidungen zu sehen, mit denen ein Entwickler normalerweise zu tun hat.",
        ],
        learnings: [
            "Beim Bau von prosamik.com habe ich gelernt, wie Frontend und Backend miteinander kommunizieren. Ich habe gelernt, das Frontend auf Vercel und das Backend auf Railway zu deployen, einschließlich wie man das Backend dockerisiert und versteht, was der Container macht.",
            "Ich habe mich auch zum ersten Mal durch OAuth und den E-Mail-Versand per SMTP gearbeitet. Keiner dieser Bausteine war für sich genommen außergewöhnlich, aber sie von Grund auf im Gespräch mit ChatGPT umzusetzen, hat mir ein funktionierendes Bild davon gegeben, wie eine komplette Webanwendung zusammenpasst.",
        ],
        achievements: [
            "Der wichtigste Erfolg war zu lernen, wie man mit KI programmiert, ohne das technische Denken aufzugeben. Meine bisherige Programmiererfahrung half mir zu verstehen, was hinter dem generierten Code passierte, wodurch meine Prompts präziser wurden.",
            "Je mehr ich von der Anwendung gebaut habe, desto mehr wuchs mein Wissen und desto besser wurden meine Fragen. prosamik.com wurde sowohl ein Portfolio als auch das Projekt, das mir gezeigt hat, wie viel besser KI-gestützte Entwicklung funktioniert, wenn die Person, die promptet, das System noch versteht.",
        ],
    },
};

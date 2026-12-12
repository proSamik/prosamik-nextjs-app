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
    "mirror-howl": {
        type: "Mac-, iPhone-, iPad- und Android-App",
        description: "Bildschirm von iPhone, iPad oder Android-Gerät am Mac teilen und steuern, per Hand oder über KI-Agenten (MCP), wie iPhone-Synchronisierung, aber mit Kamera",
        problem: [
            "Die meisten Tools zur Bildschirmspiegelung schicken jedes Bild über den WLAN-Router, also geht jedes Bild zweimal durch die Luft und wartet in der Warteschlange des Routers hinter anderem Verkehr. Als ich diesen Weg auf meinen eigenen Geräten gemessen habe, war die typische Verzögerung etwa 1,5-mal höher als bei einer direkten Verbindung, und die schlechtesten 5% der Bilder kamen etwa 4-mal später an. Das merkt man als Ruckeln beim Scrollen.",
            "Den Bildschirm zu sehen war nur die halbe Sache. Ich wollte auch klicken, um zu tippen, ziehen, um zu wischen, und auf der Mac-Tastatur schreiben, und auf iPhone und iPad heißt das, über private, undokumentierte Entwicklerdienste von iOS 27 zu gehen, die Apple jederzeit ändern kann.",
        ],
        motivation: [
            "Ich wollte eine einzige Mac-App für iPhone, iPad und Android: ein Fenster pro Gerät, geformt wie das Gerät, in das ich klicken und tippen kann, mit einem MCP-Server in derselben App, damit KI-Agenten auf einem echten Gerät Screenshots machen, den Text auf dem Bildschirm lesen, tippen, wischen, schreiben und Apps öffnen können. VM MCP Test Lab gibt einem Agenten einen Bildschirm, eine Maus und eine Tastatur in virtuellen Maschinen; Mirror Howl gibt ihm echte Handys und Tablets.",
            "Außerdem sollte alles lokal und offen bleiben. Es gibt keinen Cloud-Dienst, kein Konto und keine Analytics, und der MCP-Server lauscht nur auf dem Mac selbst. Der Code ist Open Source unter AGPL-3.0 im GitHub-Repo, das neueste Release enthält immer fertige Dateien, und die iPhone- und iPad-App ist in der öffentlichen Beta auf TestFlight.",
        ],
        mistakes: [
            "Mirror Howl hat Leuten gesagt, sie sollen Lokales Netzwerk einschalten, obwohl die Mac-App einfach nur geschlossen war. Das hat sie zur falschen Einstellung geschickt. Jetzt gibt die App Lokales Netzwerk nur noch die Schuld, wenn das System den echten Richtlinienfehler meldet; sonst sagt sie, dass der Mac nicht gefunden wurde, und schlägt vor, Mirror Howl auf dem Mac zu öffnen, ihn aufzuwecken oder demselben WLAN beizutreten.",
            "Für Version 0.4.0 musste ich alle Apps auf neue com.prosamik-Bundle-IDs umstellen, und eine neue ID wird als neue App installiert. Die Mac-App übernimmt jetzt beim ersten Start die gekoppelten Geräte, das MCP-Token und die Einstellungen der alten App. Sideloading-Tools signieren die iPhone- und iPad-App mit einer anderen App Group neu, deshalb sucht die App ihre App Group jetzt zur Laufzeit, und die Bildschirmfreigabe funktioniert auch in per Sideloading installierten Kopien weiter.",
            "Unter Android blockiert die eingeschränkte Einstellung für per Sideloading installierte Apps stillschweigend den Bedienungshilfen-Dienst einer APK, die außerhalb des Play Store installiert wurde, und über diesen Dienst steuert der Mac das Handy. Nichts ist sichtbar fehlgeschlagen; die Steuerung hat einfach nicht funktioniert. Die Meldung der Mac-App zur Android-Steuerung deckt diesen Fall jetzt ab.",
            "Schnelles Tippen nutzt private Apple-Schnittstellen, und eine Mac-App, die sie nutzt, darf weder in den Mac App Store noch auch nur in Mac-TestFlight. Deshalb wird die Mac-App als DMG ausgeliefert, signiert mit Developer ID und von Apple notarisiert, während die iPhone- und iPad-App über TestFlight läuft.",
            "macOS 14 und neuer ignorieren NSApp.activate unter Umständen, sodass ein Gerät, das auf Allow wartet, das Kopplungsfenster hinter anderen Apps versteckt lassen konnte. Das Kopplungsfenster schwebt jetzt über anderen Fenstern, solange ein Gerät wartet.",
        ],
        learnings: [
            "Messen schlägt Raten. Die Glass-to-Glass-Werte haben gezeigt, dass sich die direkte Peer-to-Peer-WLAN-Verbindung (AWDL, die Verbindung, die AirDrop nutzt) den Mehraufwand lohnt, und sie haben genau gezeigt, was es Android, das kein AWDL hat, kostet, über den Router zu gehen.",
            "Ein falscher Hinweis in einer Fehlermeldung kostet die Leute mehr als ein schlichter. Ich zeige jetzt nur dann eine konkrete Lösung an, wenn das System der App gesagt hat, was schiefgelaufen ist.",
            "Veröffentlichen außerhalb des App Store hat eigene Regeln: Notarisierung für den Mac, Beta-Prüfung für TestFlight, neu signierte Kopien mit anderen IDs beim Sideloading und die Einschränkungen von Android für per Sideloading installierte Apps. Jede davon brauchte eine Änderung in der App, nicht nur eine Zeile in der README.",
        ],
        achievements: [
            "iPhone und iPad streamen über die direkte Verbindung mit einer Glass-to-Glass-Verzögerung von typisch etwa 18 ms und 24 ms für die schlechtesten 5% der Bilder auf einem iPad Pro 11-inch (M4) und etwa 21 ms und 29 ms auf einem iPhone 16, gemessen über 40 Sekunden ununterbrochenes Wischen. Über den Router kamen dieselben Geräte auf 24 ms und 98 ms sowie 34 ms und 110 ms.",
            "Android hat kein AWDL, also streamt ein Android-Handy oder -Tablet immer über den WLAN-Router. Ein realme narzo N53 mit Android 15 kam per UDP auf typisch etwa 16 ms und etwa 60 ms für die schlechtesten 5% (5-Sekunden-Fenster: 11 bis 18 ms und 51 bis 98 ms).",
            "Mit schnellem Tippen erreicht ein Tipp vom Mac ein iPhone oder iPad in 30 bis 32 ms, und schnelles Tippen ist etwa 1 Sekunde nach dem Start der Mac-App bereit. Unter Android brauchten die Agent-Tools für Home 56 ms und für App Switcher 121 ms.",
            "Die Wiederverbindung braucht keine Hilfe. Nachdem die Mac-App zwangsweise beendet wurde, verbindet sich ein iPhone oder iPad in etwa 9 bis 10 Sekunden wieder und die Bildschirmübertragung läuft weiter; Android nimmt die Freigabe etwa 5 Sekunden nach dem Neustart der Mac-App wieder auf.",
            "Das Projekt hat 210 Swift-Tests. Das neueste Release enthält immer eine notarisierte Mac-DMG, eine Android-APK und eine iPhone- und iPad-App zum Sideloaden.",
        ],
        storyLinkLabels: [
            "GitHub-Repo",
            "TestFlight",
            "neueste Release",
        ],
        product: {
            tagline: "Teile und steuere den Bildschirm deines Handys oder Tablets am Mac, per Hand oder über KI-Agenten. Wie iPhone-Synchronisierung, auch für iPad und Android, und die Kamera funktioniert weiter.",
            buttonLabels: [
                "Für Mac herunterladen",
                "TestFlight",
                "Android APK",
                "GitHub",
            ],
            iconAlt: "App-Icon von Mirror Howl: ein silberner Wolf, der vor dunklem Hintergrund heult",
            screenshots: [
                {
                    alt: "Das iPad auf dem Mac gespiegelt, mit geöffnetem Rechner und eingeblendeter Symbolleiste: Home, App Switcher, Spotlight, Rotate, Screenshot, Screen oder Camera und mehr",
                    caption: "iPad gespiegelt, Symbolleiste eingeblendet",
                },
                {
                    alt: "Das iPhone auf dem Mac gespiegelt, in einem Fenster in iPhone-Form, mit Dynamic Island und schmalem schwarzem Rand",
                    caption: "iPhone gespiegelt",
                },
                {
                    alt: "Die Geräteliste auf dem Mac: ein gekoppeltes iPhone, iPad und zwei Android-Handys mit ihrem Status, Webcam, Start oder Stop Sharing und Open",
                    caption: "Mac: die Geräteliste",
                },
                {
                    alt: "Pair New Device auf dem Mac mit Demodaten: die Schritte, ein QR-Code und ein 6-stelliger Code",
                    caption: "Mac: Pair New Device",
                },
                {
                    alt: "Die Mirror Howl App auf dem iPhone: der gekoppelte Mac, Start Sharing, Kamera und Dateien",
                    caption: "iPhone-App",
                },
                {
                    alt: "Die Android-App, gekoppelt mit einem Mac: Start Sharing und die Schritte, um die Steuerung vom Mac aus einzuschalten",
                    caption: "Android-App",
                },
            ],
            features: [
                {
                    title: "Live-Spiegelung",
                    text: "Jedes Gerät bekommt ein eigenes Fenster, geformt wie das Gerät, in Originalgröße. Das Fenster dreht sich, wenn sich das Gerät dreht.",
                },
                {
                    title: "Steuerung vom Mac",
                    text: "Klicke zum Tippen, ziehe zum Wischen, halte gedrückt für langes Drücken und schreibe auf der Mac-Tastatur. Mit schnellem Tippen kommt ein Tipp in etwa 30 ms an.",
                },
                {
                    title: "KI-Agenten",
                    text: "Ein eingebauter MCP-Server lässt Agenten Screenshots machen, den Text auf dem Bildschirm lesen, tippen, wischen, schreiben, Apps öffnen und Dateien senden. Verbinde Claude Code, Codex, Claude Desktop, Cursor oder VS Code mit einem Klick.",
                },
                {
                    title: "Kamera und Webcam",
                    text: "Die Kamera funktioniert beim Spiegeln weiter, anders als bei der iPhone-Synchronisierung, und du steuerst sie vom Mac aus. Front-, Weitwinkel-, Ultraweitwinkel- und Telekamera mit manuellen Reglern. Wähle Mirror Howl Camera in FaceTime, Zoom, OBS oder einem Browser, in 720p oder 1080p.",
                },
                {
                    title: "Dateien und Zwischenablage",
                    text: "Zieh Dateien auf ein Gerätefenster, um sie zu senden, schick Dateien und Fotos zurück und teile die Zwischenablage in beide Richtungen. Screenshots landen im Screenshot-Ordner deines Macs.",
                },
                {
                    title: "Einfaches Koppeln",
                    text: "Scanne den QR-Code, den der Mac zeigt, oder prüfe, ob beide Bildschirme dieselbe Zahl zeigen, wie bei Bluetooth. Ein 6-stelliger Code ist die Alternative.",
                },
                {
                    title: "Android",
                    text: "Android 10 oder neuer: Spiegelung, Steuerung über den Bedienungshilfen-Dienst der App, Kamera und Dateien. Dieselbe Mac-App, dasselbe Protokoll. Kein Entwicklermodus, kein USB-Debugging und kein adb.",
                },
                {
                    title: "Nur lokal",
                    text: "Kein Cloud-Dienst, kein Konto und keine Analytics. Nur Geräte, die du koppelst, werden akzeptiert.",
                },
            ],
            diagram: {
                alt: "Architekturdiagramm. Auf dem iPhone oder iPad laufen die Mirror Howl App, eine Broadcast-Erweiterung, eine Teilen-Erweiterung und die CoreDevice-Dienste von iOS 27. Auf dem Android-Handy oder -Tablet läuft Mirror Howl für Android mit seinem Bedienungshilfen-Dienst, über den WLAN-Router. Auf dem Mac laufen der Verbindungsserver, der UDP-Videoempfänger, die Hardware-Dekodierung, ein Fenster pro Gerät, der Eingabe-Router, schnelles Tippen, das Auslesen des Bildschirms, der MCP-Server und die Kamera-Erweiterung. FaceTime, Zoom, OBS und Browser nutzen die Kamera; KI-Agenten nutzen den MCP-Server.",
                caption: "Die Teile auf dem iPhone oder iPad, auf Android, auf dem Mac und die anderen Mac-Apps, die sie nutzen.",
            },
            install: [
                "Mac: Lade die DMG, öffne sie und zieh Mirror Howl in den Ordner Programme.",
                "iPhone oder iPad: Installiere TestFlight aus dem App Store, öffne den TestFlight-Link auf dem Gerät, tippe auf Akzeptieren und dann auf Installieren.",
                "Android: Öffne die APK auf dem Handy und erlaube die Installation, dann schalte Mirror Howl einmal unter Einstellungen, Bedienungshilfen ein, um es vom Mac aus zu steuern.",
                "Koppeln: Scanne den QR-Code, den der Mac zeigt, oder prüfe, ob beide Bildschirme dieselbe Zahl zeigen, und starte dann die Freigabe.",
            ],
            requirements: [
                "Ein Mac mit macOS 26 oder neuer.",
                "iPhone oder iPad mit iOS oder iPadOS 26 oder neuer. Spiegeln, Kamera, Webcam und Dateien funktionieren ohne Entwicklermodus; die Steuerung vom Mac und die Agent-Tools brauchen iOS oder iPadOS 27 mit Entwicklermodus.",
                "Android-Handys und -Tablets mit Android 10 oder neuer.",
                "WLAN auf beiden an, im selben Netzwerk.",
            ],
            guideLabels: [
                "Installationsanleitung",
                "Selbst betreiben",
                "Android einrichten",
                "MCP-Tools für Agenten",
                "Projekt-Website",
            ],
        },
    },
    "panda-stream": {
        type: "iPad- und Mac-App",
        description: "Ein iPad Pro wird zum Livestreaming-Studio, während der Mac nur seinen Bildschirm sendet",
        problem: [
            "OBS ist auf einem MacBook Air schwer. Wenn Coding-Agenten auf derselben Maschine arbeiten, rendern und bauen, bleibt bei wenigen CPU-Kernen und wenig RAM nicht viel für den Stream übrig, und ein OBS-Stream stürzt ab oder ruckelt.",
            "Desktop-Streaming-Apps übernehmen Aufnahme, Compositing, Encoding und Upload alle auf demselben Mac, also konkurriert der Stream genau mit der Arbeit, die ich zeigen will.",
        ],
        motivation: [
            "Panda Stream verlagert das Mischen und Encoding auf das iPad, sodass der Mac nur seinen Bildschirm sendet. Das iPad wird zur Kommandozentrale: Es dekodiert das Mac-Signal, nimmt eine USB-Webcam und ein USB-Mikrofon dazu, baut die Szenen in einem Metal-Compositor und geht auf Twitch, YouTube oder einem beliebigen RTMPS-Server live.",
            "Außerdem sollte der Mac nichts mit den Geheimnissen zu tun haben. Der Stream-Schlüssel liegt im Schlüsselbund des iPad, der Mac sendet nichts, bis ein iPad mit demselben 6-stelligen Code auf beiden Bildschirmen gekoppelt ist, und alles zwischen ihnen ist Ende-zu-Ende-verschlüsselt, mit neuen Schlüsseln für jede Sitzung.",
        ],
        mistakes: [
            "Ich habe die Bundle-IDs mehr als einmal geändert, bevor ich mich in 1.2.0 auf com.prosamik.pandastream für das iPad und com.prosamik.pandastream.sender für den Mac festgelegt habe. Jede Änderung wird als neue App installiert, also muss jeder, der aktualisiert, Bildschirmaufnahme erneut erlauben, neu koppeln und den Stream-Schlüssel wieder eingeben.",
            "Der Mac-Sender ist abgestürzt, wenn die Kamera die virtuelle Kamera von OBS war, weil er die Bildrate bei einem Format begrenzt hat, das das nicht unterstützt. Jetzt begrenzt er die Bildrate nur, wenn das Format es zulässt.",
            "Ein schnelles Neuverbinden des iPad konnte den Mac-Bildschirm verlieren, weil sich Start und Stopp der Aufnahme überschnitten haben. Jetzt laufen sie nacheinander.",
            "Der erste iPad-Build war keine native Vollbild-iPad-App, und die Monitore flackerten. Ihn als native iPad-App zu bauen und jedes Bild in ein frisches Metal-Drawable zu rendern, hat beides behoben.",
        ],
        learnings: [
            "Die Arbeit aufzuteilen ist der eigentliche Gewinn. Der Mac-Sender hat beim Streamen 10 bis 28% eines CPU-Kerns und etwa 157 MB genutzt. Meine Schätzung, wenn alles auf demselben M2 läuft, liegt bei etwa 35 bis 60% eines Kerns und etwa 300 MB. Das ist eine Schätzung, keine Messung, aber sie halbiert ungefähr die Streaming-Last des Macs.",
            "Apples Media Engines verändern die Rechnung. Video-Encoding und -Decoding laufen auf beiden Geräten darauf, also tauchen sie kaum als CPU-Last auf, und beide Apps lassen mehr als 95% der CPU ihres Geräts frei.",
            "Weil das Übertragungsprotokoll in einem gemeinsamen Swift-Paket liegt, StudioKit, können die Mac- und die iPad-App nicht auseinanderdriften. Sein Loopback-Test führt Hardware-Encoding, verschlüsseltes UDP und Decoding in einem Prozess aus und prüft, dass die Median-Latenz unter 80 ms bleibt.",
        ],
        achievements: [
            "Ich habe einen 4,5-minütigen nicht gelisteten YouTube-Teststream mit Klick-Zoom, dem Klick-Puls, dem neu gezeichneten Cursor, Follow-Zoom, der Lupe und Szenenwechseln gemacht, und er endete mit 0 verlorenen Frames.",
            "In den gemessenen Teststreams hat der Mac seinen Bildschirm mit 31 bis 50 fps gesendet, die Umlaufzeit vom Mac zum iPad und zurück lag bei 9 bis 33 ms, und das iPad hat mit 30 fps komponiert und 5,5 bis 6,5 Mbps über RTMPS gesendet.",
            "Der gesamte Metal-Compositor ist ein einziger Shader mit 80 Zeilen. Die iPad-App hat 66 Tests, und das gemeinsame StudioKit-Paket hat 82 weitere für Protokoll, Krypto, Transport, Codecs und den Loopback.",
            "Beide Apps sind kostenlos und Open Source unter AGPL-3.0 im GitHub-Repo. Das neueste Release enthält immer eine notarisierte Mac-DMG und eine iPad-App zum Sideloaden, und die iPad-App ist in der öffentlichen Beta auf TestFlight.",
        ],
        storyLinkLabels: [
            "GitHub-Repo",
            "TestFlight",
            "neueste Release",
        ],
        product: {
            tagline: "Zwei Apps. Der Mac nimmt auf und sendet. Das iPad ist die Kommandozentrale, in der jeder Eingang gemischt wird und von der der Stream rausgeht.",
            buttonLabels: [
                "Für Mac herunterladen",
                "TestFlight",
                "GitHub",
            ],
            iconAlt: "App-Icon von Panda Stream: ein Panda, der über ein iPad schaut und ein Mikrofon hält",
            screenshots: [
                {
                    alt: "Panda Stream auf dem iPad: Mac-Bildschirm und Kamera links, die Stream Preview mit der Kamerablase rechts, Szenen-Buttons darunter",
                    caption: "Das iPad-Studio: Eingänge links, die Stream Preview rechts",
                },
                {
                    alt: "Die Szene Side by Side: der Mac-Bildschirm und die Kamera nebeneinander in der Stream Preview",
                    caption: "Szenen: Screen, Screen + Cam, Camera, Side by Side, Be Right Back",
                },
                {
                    alt: "Live: Timer, Bitrate und verlorene Frames neben dem End-Button, und eine rote Stream Preview",
                    caption: "Live, mit Timer, Bitrate und verlorenen Frames",
                },
                {
                    alt: "Panda Stream Sender auf dem Mac im hellen Modus: Stream zum iPad läuft, Bildschirmaufnahme erlaubt, ein vertrauenswürdiges iPad",
                    caption: "Panda Stream Sender läuft auf dem Mac",
                },
                {
                    alt: "Der Mac fragt, ob das iPad den Bildschirm sehen darf, und zeigt einen sechsstelligen Kopplungscode zum Vergleich mit dem iPad",
                    caption: "Einmal koppeln: Erlaube das iPad, wenn beide denselben Code zeigen",
                },
                {
                    alt: "Einstellungen auf dem iPad: Stream-Schlüssel im Schlüsselbund, der Zielserver und der verbundene Mac",
                    caption: "Einstellungen: Stream-Ziel und Mac-Optionen",
                },
            ],
            features: [
                {
                    title: "Mac-Bildschirm aufs iPad",
                    text: "Panda Stream Sender nimmt einen Bildschirm, ein einzelnes Fenster oder einen Bildschirm mit ausgewählten ausgeblendeten Apps auf, dazu den Systemton des Macs.",
                },
                {
                    title: "Kameras und Mikrofone",
                    text: "Nutze Kamera und Mikrofon des Macs, auch eine USB-Webcam oder ein iPhone mit Continuity Camera. Auch am iPad kannst du eine USB-Webcam wie eine DJI Osmo Pocket nutzen.",
                },
                {
                    title: "Szenen",
                    text: "Screen, Screen + Cam, Camera, Side by Side und Be Right Back, mit Überblendungen. Tippe auf einen Szenen-Button, um umzuschalten.",
                },
                {
                    title: "Auto-Zoom und Cursor",
                    text: "Klick-Zoom, Follow-Zoom und eine Lupe. Der Cursor wird auf dem iPad neu gezeichnet, mit einem Puls bei Klicks.",
                },
                {
                    title: "Audiomixer",
                    text: "Mische das iPad-Mikrofon, das Mac-Mikrofon und den Mac-Ton, mit einem Versatz für die Lippensynchronität.",
                },
                {
                    title: "Live gehen",
                    text: "Streame auf Twitch, YouTube oder einen beliebigen RTMPS-Server. Dein Stream-Schlüssel bleibt im Schlüsselbund des iPad.",
                },
                {
                    title: "Live-Chat",
                    text: "Sieh deinen Twitch-Chat, oder deinen YouTube-Chat mit deinem eigenen API-Schlüssel, in einem Panel, das nur du siehst.",
                },
                {
                    title: "Leicht für den Mac",
                    text: "Der Mac übernimmt nie das Compositing. In Tests hat der Sender beim Streamen 10 bis 28% eines CPU-Kerns genutzt.",
                },
            ],
            diagram: {
                alt: "Architekturdiagramm. Auf dem MacBook läuft Panda Stream Sender: Bildschirmaufnahme, Systemton, Kamera und Mikrofon des Macs sowie Klicks und Cursor gehen an einen Hardware-Encoder und werden pro Sitzung verschlüsselt. Verschlüsselte UDP-Medien und ein TCP-Steuerkanal gehen ans iPad. Auf dem iPad Pro läuft Panda Stream: Entschlüsselung und Hardware-Decoding, USB-Kamera und -Mikrofon, Audiomixer, Metal-Compositor, H.264- und AAC-Encoding und der RTMPS-Publisher. Die Ausgabe geht an Twitch, YouTube oder einen beliebigen RTMPS-Server, und der Live-Chat kommt zurück.",
                caption: "Vom Mac über das iPad zu den Live-Plattformen.",
            },
            install: [
                "Mac: Lade die DMG, zieh Panda Stream Sender in den Ordner Programme und öffne die App. Sie lebt in der Menüleiste.",
                "Erlaube Bildschirmaufnahme, wenn macOS fragt, dann beende die App und öffne sie erneut.",
                "iPad: Installiere TestFlight aus dem App Store, öffne den TestFlight-Link auf dem iPad, tippe auf Akzeptieren und dann auf Installieren.",
                "Koppeln: Tippe auf dem iPad auf Mac und wähle deinen Mac, prüfe, ob der Code übereinstimmt, füge dann deinen Stream-Schlüssel in den Einstellungen ein und tippe auf Go Live.",
            ],
            requirements: [
                "Ein Mac mit Apple silicon und macOS 14 oder neuer.",
                "Ein iPad mit iPadOS 17 oder neuer. Empfohlen ist ein iPad Pro mit USB-C, damit du eine Webcam anschließen kannst.",
                "Beide im selben WLAN.",
                "Ein Stream-Schlüssel für Twitch oder YouTube oder für einen beliebigen RTMPS-Server.",
            ],
            guideLabels: [
                "Herunterladen und installieren",
                "Selbst betreiben",
                "YouTube-Anmeldung mit deinem eigenen Google-Client",
                "Sicherheit",
                "Projekt-Website",
            ],
        },
    },
};

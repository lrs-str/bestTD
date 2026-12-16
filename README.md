# Technik-Turnier · AG Technischer Dienst

Ein Wettkampfspiel als Belohnung für die AG. Die Schüler:innen spielen auf ihren iPads gegeneinander, und zwar in vier Disziplinen:

1. **Verkabeln:** Mikrofone, Mischpult, Lautsprecher, Laptop, Beamer und Steckdosenleiste richtig verbinden (XLR, Klinke, HDMI, Strom).
2. **Pinnwände:** Mit dem vorgegebenen Material Pinnwände aufbauen. Eine Wand hängt zwischen zwei Beinen, nebeneinander stehende Wände teilen sich ein Bein. Es muss alles verbaut werden.
3. **Aufräumen:** Instrumente in den Musikraum, Kabel in den Medienraum, Stellwandteile in den Stellwandraum bringen.
4. **Finde den Hausmeister:** Alle steuern eine Figur durch dieselbe Schule (von oben gesehen). Vom Flur geht es in 6 Räume, in die man erst hineinsieht, wenn man drin ist. Wer den Hausmeister zuerst berührt, gewinnt die Runde. Es gibt 7 Runden. Steuerung: aufs Ziel tippen oder den Finger gedrückt halten und ziehen.

Jede Runde ist anders, aber innerhalb einer Runde bekommen alle **dieselbe** Aufgabe.

## Ablauf

1. **Leitung** (Laptop am Beamer oder Lehrer-iPad): Seite öffnen und auf **„Runde leiten“** tippen. Angezeigt werden ein 4-stelliger Code und ein QR-Code.
2. **Schüler:innen:** QR-Code scannen oder die Seite öffnen und auf **„Mitspielen“** tippen. Dann Code und Spitznamen eingeben.
3. Die Leitung startet Spiel 1. Nach dem Countdown spielen alle gleichzeitig.
4. Ein Spiel endet, wenn alle fertig sind, nach 3 Minuten oder wenn die Leitung auf „Spiel beenden“ tippt.
5. Nach jedem Spiel gibt es eine Zwischenwertung, nach Spiel 4 die Siegerehrung.

**Punkte pro Spiel:** Platz 1 bekommt 10 Punkte, dann 8, 6, 5, 4, 3, 2, ab Platz 8 je 1 Punkt. Wer nicht fertig wird, bekommt 0 Punkte. Gezählt wird die Zeit plus Strafsekunden für Fehler: 5 s beim Verkabeln und bei den Pinnwänden, 3 s beim Aufräumen. Bei Punktgleichheit gewinnt, wer insgesamt schneller war.

**Spiel 4 (Hausmeister):** Die Platzierung ergibt sich aus der Zahl der Rundensiege, bei Gleichstand gewinnt die schnellere Gesamtzeit der Siege. Wer keine Runde gewinnt, bekommt 0 Punkte. Findet ihn 60 Sekunden lang niemand, gibt es in dieser Runde keine Sieger:in. Am Beamer siehst du live die ganze Schule mit allen Figuren. Den Hausmeister zeigt der Beamer erst, wenn er gefunden ist.

**Gut zu wissen**
- Das Leitungsgerät muss während der ganzen Runde die Seite offen haben. Lädt die Seite aus Versehen neu, tippst du auf **„Runde … fortsetzen“**. Code und Punkte bleiben erhalten.
- Sperrt sich ein iPad oder lädt die Seite neu, verbindet sich das Spiel selbst wieder. Die Punkte bleiben erhalten.
- Über das ✕ neben einem Namen entfernst du jemanden aus der Runde. Zum Bestätigen zweimal tippen.
- Mit **„Allein üben“** (oder `…/?test`) kann man jedes Spiel ohne Wertung ausprobieren.
- Das iPad am besten quer halten.
- **Ohne Webserver testen:** `index.html` per Doppelklick öffnen. „Allein üben“ funktioniert dann sogar ganz ohne Internet. Eine Runde mit mehreren Personen braucht Internet. Du kannst sie am PC mit zwei Browserfenstern ausprobieren: In einem „Runde leiten“, im anderen „Mitspielen“ und den Code eintippen.

## Auf GitHub veröffentlichen

1. Auf github.com ein neues **öffentliches** Repository anlegen, zum Beispiel `technik-turnier`.
2. Mit **„Add file“ → „Upload files“** den kompletten Inhalt dieses Ordners hochladen, mit den Ordnern `css`, `js`, `vendor`, `fonts` und `icons`. Die Ordner `docs` und `tests` und die Datei `package.json` werden nicht gebraucht, stören aber auch nicht.
3. Unter **Settings → Pages** bei „Branch“ den Zweig `main` und den Ordner `/ (root)` wählen und speichern.
4. Nach ein bis zwei Minuten läuft das Spiel unter `https://DEIN-NAME.github.io/technik-turnier/`.

## Vorher in der Schule testen (wichtig!)

Die iPads verbinden sich direkt mit dem Leitungsgerät. Manche Schul-WLANs lassen das nicht zu. So testest du es mit zwei Geräten:

1. Gerät A: „Runde leiten“. Unten muss in Grün **„Bereit“** stehen.
2. Gerät B (iPad im Schul-WLAN): „Mitspielen“, Code eingeben.
3. Erscheint der Name auf Gerät A, funktioniert alles.

**Wenn es nicht klappt:**
- Steht auf Gerät A „Keine Verbindung zum Vermittlungsserver“, blockiert das Netz den Dienst `peerjs.com`. Dann muss die IT ihn freigeben, oder du nimmst einen Handy-Hotspot.
- Hängt Gerät B bei „Verbinde …“, blockiert das WLAN direkte Verbindungen zwischen den Geräten. Probier es dann mit einem Hotspot. Hilft auch das nicht, lässt sich das Spiel auf eine Online-Datenbank umstellen (Variante B).

## Datenschutz

- Gespielt wird nur mit Spitznamen. Es gibt keine Konten.
- Spitznamen und Punkte werden nur direkt zwischen den Geräten ausgetauscht und auf dem Leitungsgerät zwischengespeichert, damit man eine Runde fortsetzen kann.
- Für den Verbindungsaufbau nutzt das Spiel den kostenlosen Vermittlungsserver von PeerJS (`0.peerjs.com`) und einen STUN-Server von Google. Dabei werden technische Verbindungsdaten wie die IP-Adresse übertragen, aber keine Namen oder Punkte. Klappt keine direkte Verbindung, laufen die Spieldaten über einen Weiterleitungsserver von PeerJS.
- Alle Programmteile (PeerJS, QR-Code) liegen lokal im Ordner `vendor/`. Die Seite lädt nichts von fremden Servern nach.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `css/style.css` | Seite und Aussehen |
| `js/spiel.js` | **das ganze Programm in einer Datei** – diese Datei lädt die Seite. Sie wird aus den anderen `js`-Dateien erzeugt (`npm run build`). |
| `js/app.js` | Ablauf: Leitung, Mitspielen, Wertung |
| `js/room.js` | Spielerliste, Punkte, Spielende (Leitungsgerät) |
| `js/puzzles.js` | erzeugt die Aufgaben und prüft sie (Geräte, Material, Gegenstände) |
| `js/games/` | die vier Minispiele |
| `js/schoolmap.js` | Karte der Schule, Wege, Verstecke des Hausmeisters (Spiel 4) |
| `js/icons.js` | selbst gezeichnete Grafiken |
| `fonts/` | Comic-Schriften Bangers und Comic Neue (frei nutzbar, siehe `fonts/OFL.txt`) |
| `js/net.js`, `vendor/` | Verbindung zwischen den Geräten (PeerJS), QR-Code |
| `tests/` | automatische Tests (`npm test`) |
| `docs/` | Bauanleitung und Umsetzungsplan |

**Gegenstände ändern:** In `js/puzzles.js` stehen unter `ITEMS` alle Teile fürs Aufräumen, jeweils mit Name, Raum und Symbol.

## Eigene Grafiken (optional)

Die Grafiken sind im Moment selbst gezeichnet. Wenn du eigene erstellen möchtest, nutze für alle Bilder denselben Stil-Zusatz:

> *Stil:* Comic-Illustration, dicke schwarze Umrisslinien, kräftige flache Farben, etwas Rasterpunkte, freundlich, Frontansicht, mittig, transparenter Hintergrund, kein Text, keine Schatten, quadratisch 512 × 512 px, PNG

| Datei | Prompt (+ Stil) |
|---|---|
| `mikrofon.png` | Ein Handmikrofon für Bühnen, senkrecht stehend, Gitterkopf oben, schwarzer Griff, XLR-Anschluss unten |
| `mischpult.png` | Ein kleines Audio-Mischpult von vorne oben, dunkelgrau, vier Kanalzüge mit gelben Fadern und Drehreglern |
| `lautsprecher.png` | Eine schwarze PA-Lautsprecherbox von vorne, ein kleiner Hochtöner oben, ein großer Tieftöner unten |
| `laptop.png` | Ein aufgeklappter Laptop von vorne, hellblauer Bildschirm |
| `beamer.png` | Ein heller Beamer/Projektor von vorne, Objektiv links |
| `steckdosenleiste.png` | Eine weiße Steckdosenleiste mit sechs Steckdosen und rotem Schalter, waagerecht, Format 2:1 |
| `tuer-musik.png`, `tuer-medien.png`, `tuer-stellwand.png` | Eine geschlossene Klassenzimmertür mit kleinem Fenster, Farbe Orange (bzw. Blau, Grün), Format 4:5 |
| `pinnwand.png` | Eine Pinnwand aus Kork mit Holzrahmen und ein paar bunten Zetteln, Format 2:1 |
| `pinnwandbein.png` | Ein senkrechtes Metallbein für Stellwände, silbern, schmal, mit Fußplatte, Format 1:4 |
| Aufräum-Gegenstände | je ein Bild: Gitarre, Trommel, Keyboard, Geige, Trompete, Saxophon, Banjo, Akkordeon, aufgerolltes XLR-Kabel, aufgerolltes HDMI-Kabel, aufgerolltes Klinkenkabel, Verlängerungskabel, Kabeltrommel, Mehrfachsteckdose, Pinnwand, Pinnwandbein, Stellwandfuß, Verbindungsklemme |

Leg die fertigen Bilder in einen Ordner `grafiken/`. Claude baut sie dann ins Spiel ein.

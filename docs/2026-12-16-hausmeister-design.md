# Spiel 4: Finde den Hausmeister (Design)

Stand: 16.12.2026 · Ergänzung zu `2026-12-14-design.md`

## Wofür

Ein lebendiges Wettrennen als Abschluss. Alle steuern eine Figur durch **dieselbe** Schule (Draufsicht) und sehen sich gegenseitig. Wer den Hausmeister zuerst berührt, gewinnt die Runde. Es werden **7 Runden** gespielt.

## Ansätze (gewählt: A)

| | Ansatz | Abwägung |
|---|---|---|
| **A** ✅ | Jedes iPad bewegt die eigene Figur und meldet seine Position etwa 10-mal pro Sekunde. Die Leitung sammelt die Positionen und verteilt sie, die erste „gefunden“-Meldung gewinnt. | Steuerung reagiert sofort, wenig Netzlast. Bei Fast-Gleichstand entscheidet die Übertragungszeit. |
| B | Die Leitung berechnet alle Figuren | völlig gleich für alle, aber die eigene Figur reagiert verzögert und die Leitung muss viel rechnen |

## So funktioniert es

- **Karte:** Ein Flur in der Mitte, oben und unten je 3 Räume mit Tür zum Flur: Klassenraum, Musikraum, Medienraum, Stellwandraum, Lehrerzimmer, Sekretariat. Gezeichnet im Comic-Stil von oben, mit Möbeln als Deko.
- **Nebel:** In einen Raum sieht man erst hinein, wenn die eigene Figur drin ist. Fremde Figuren in anderen Räumen sieht man nicht, auf dem Flur sieht man alle.
- **Steuerung:** Auf ein Ziel tippen oder den Finger gedrückt halten und ziehen. Die Figur läuft automatisch durch die Türen.
- **Figuren:** ein Kreis in eigener Farbe mit Namen darüber. Figuren laufen durcheinander hindurch.
- **Hausmeister:** steht still an einer zufälligen Stelle in einem zufälligen Raum. Ort und Raum sind für alle gleich, und jede Runde ist anders.
- **Runde:** Alle starten links auf dem Flur. Wer zuerst den Hausmeister berührt, gewinnt die Runde, dann ist die Runde für alle vorbei. Es folgen 3 Sekunden Pause mit „🏆 Mia hat ihn gefunden!“ und dann die nächste Runde. Findet ihn 60 Sekunden lang niemand, gibt es in dieser Runde keine Sieger:in.
- **Wertung Spiel 4:** Die Reihenfolge richtet sich nach der Zahl der Rundensiege, bei Gleichstand gewinnt die schnellere Gesamtzeit der Siege. Daraus ergeben sich die üblichen Punkte 10, 8, 6 … Wer keine Runde gewinnt, bekommt 0 Punkte, so wie „nicht fertig“ bei den anderen Spielen.
- **Üben:** Allein gibt es eine Runde ohne Wertung.

## Vom Bauenden entschieden

- Rundenzeit maximal 60 s, Pause 3 s, Positionen 10-mal pro Sekunde.
- Spiel 4 kommt nach Aufräumen, die Siegerehrung nach Spiel 4.

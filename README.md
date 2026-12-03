# Duplexbefund

Desktop-App (macOS, Windows) für Befunde der Duplexsonographie der Gefäße – Schwesterprogramm von
[Echobefund](https://github.com/fmatsch/echobefund), [Abdomenbefund](https://github.com/fmatsch/abdomenbefund) und
[Ergobefund](https://github.com/fmatsch/ergobefund):
Messwerte eintragen und Befunde je Seite anklicken → **Befundtext, Zusammenfassung und Diagnosen entstehen automatisch** →
Zwischenablage, PDF, Druck oder per GDT direkt in die Kartei (z. B. MCW EOSWIN).

**Funktionen**
- Drei Untersuchungsgebiete, pro Befund ein- und ausblendbar:
  **Carotiden & Vertebralarterien** (IMT, Plaques, ICA-Stenosegrad, Zustand nach TEA/Stent, Vertebralisfluss),
  **Beinarterien** (Fontaine-Stadium, Knöchel-Arm-Index, Becken, A. femoralis, A. poplitea, Unterschenkel, Bypass, Flussprofil),
  **Beinvenen** (tiefe Venen mit Thrombose je Segment, Reflux, V. saphena magna/parva, Perforansvenen, Varikose, CEAP)
- Alles seitengetrennt (Links / Beidseits / Rechts); pro Gebiet „eingeschränkt beurteilbar“ / „nicht einsehbar“
- Berechnet automatisch: PSV-Ratio ICA/ACC und Knöchel-Arm-Index je Seite (höherer Armdruck als Bezug)
- Automatische Bewertung mit editierbaren Grenzwerten: ICA-Stenose (PSV, EDV, Ratio), IMT, ABI, Refluxzeiten
- **✓ Alles normal** füllt nur noch leere Felder; Vorlagen wie „Beinvenen unauffällig“
- Befundtext wird bei jeder Auswahl live aktualisiert; nach Änderungen von Hand bleibt der Text erhalten
- Zu jeder Auswahl zwei editierbare Bausteine: Satz im Befund und Kurzform für Zusammenfassung/Diagnosen
- Vorbefund-Vergleich, Empfehlungen, GDT-Anbindung mit Verbindungsampel, verschlüsseltes Archiv, gemeinsames Profil für mehrere Arbeitsplätze

**Webseite:** https://fmatsch.github.io/duplexbefund/

## Download

| System | Datei |
| --- | --- |
| macOS (Intel & Apple Silicon) | [Duplexbefund-mac-universal.zip](https://github.com/fmatsch/duplexbefund/releases/latest/download/Duplexbefund-mac-universal.zip) |
| Windows (64 Bit, ohne Installation) | [Duplexbefund-windows-portable.exe](https://github.com/fmatsch/duplexbefund/releases/latest/download/Duplexbefund-windows-portable.exe) |

Alle Versionen: [Releases](https://github.com/fmatsch/duplexbefund/releases)

> **Medizinischer Hinweis:** Die Grenzwerte (u. a. ICA-Stenosegrade nach den Geschwindigkeitskriterien der Society of Radiologists in Ultrasound, ABI-Klassen, Refluxgrenzen) sind gebräuchliche Richtwerte und größtenteils Vorschläge
> (in den Einstellungen gekennzeichnet). Grenzwerte und Textbausteine müssen vor dem klinischen Einsatz
> vom verantwortlichen Arzt geprüft werden. Die App ist kein Medizinprodukt.

## Entwicklung

```bash
npm install
npm start      # App starten
npm test       # Tests für Befundtext, Bewertung, Berechnungen, GDT und Archiv
```

## Programme bauen

```bash
npm run dist       # beides (auf dem Mac, kein Wine nötig)
npm run dist:mac   # dist/Duplexbefund-mac-universal.zip
npm run dist:win   # dist/Duplexbefund-windows-portable.exe
npm run icon       # build/icon.png aus build/icon.svg neu erzeugen (danach nach src/assets/ kopieren)
```

Die Programme sind nicht signiert:
- **macOS:** ZIP entpacken und `Duplexbefund.app` nach „Programme“ ziehen. Beim ersten Start meldet macOS,
  dass Apple die App nicht überprüfen konnte: auf „Fertig“ klicken, dann Systemeinstellungen →
  Datenschutz & Sicherheit → ganz unten „Dennoch öffnen“. (Rechtsklick → „Öffnen“ wirkt seit macOS 15 nicht mehr.)
  Erscheint der Knopf nicht oder wird „beschädigt“ gemeldet: `xattr -dr com.apple.quarantine /Applications/Duplexbefund.app`
- **Windows:** SmartScreen → „Weitere Informationen“ → „Trotzdem ausführen“.

## Anbindung an EOSWIN (GDT 2.1)

Die Einrichtung entspricht der von Echobefund (siehe https://fmatsch.github.io/echobefund/anleitung/) –
nur mit eigenen Kennungen, damit beide Programme denselben Austauschordner nutzen können:

1. **Duplexbefund:** Einstellungen → „Praxissoftware (GDT)“ → Anbindung aktivieren, Austauschordner wählen → „Testen“
2. **EOSWIN:** ein weiteres GDT-Gerät anlegen (z. B. „Duplexsonographie“) mit
   - demselben Austauschordner
   - Exportdatei (EOSWIN → Duplexbefund): `DUPLEOSW.GDT`
   - Importdatei (Duplexbefund → EOSWIN): `EOSWDUPL.GDT`
   - GDT-IDs: `DUPLEX` (Gerät) / `EOSWIN` (Praxissoftware)
   - Programmaufruf: Pfad zu `Duplexbefund-windows-portable.exe`
   - Satzart für den Aufruf: 6302 (Neue Untersuchung) oder 6301 (Stammdaten)
3. **Ablauf:** Gerät in der Kartei aufrufen → Patient erscheint → Befunde anklicken → „An EOSWIN senden“.

Die genauen Menüpunkte in EOSWIN können abweichen – im Zweifel den MCW-Support nach „GDT-Geräteanbindung“ fragen.

## Neue Version veröffentlichen

1. Version in `package.json` erhöhen, committen und pushen.
2. GitHub → **Actions** → **Release bauen und veröffentlichen** → **Run workflow**.
3. Tag eintragen (`v` + Version, z. B. `v0.2.0`) und kurz beschreiben, was neu ist.

Der Workflow führt die Tests aus, baut macOS-App und Windows-EXE, erzeugt `SHA256SUMS.txt` und veröffentlicht das Release.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/shared/schema.js` | Gefäßgebiete, Messwerte, Auswahlmöglichkeiten mit Standard-Textbausteinen |
| `src/shared/defaults.js` | Normwerte und Standard-Einstellungen |
| `src/shared/calc.js` | PSV-Ratio, Knöchel-Arm-Index, Alter |
| `src/shared/report.js` | Automatische Bewertung, Befundtext, Zusammenfassung, Diagnosen, Verlaufsvergleich |
| `src/main/gdt.js` | GDT 2.1: Zeichensätze, Sätze, Dateinamen, Verbindungsstatus |
| `src/main/archive-store.js` | Befundarchiv mit Verschlüsselung, Passwort und Wiederherstellungscode |
| `src/renderer/` | Oberfläche |

## Daten

- Einstellungen: `settings.json` im App-Datenordner
  (macOS `~/Library/Application Support/Duplexbefund`, Windows `%APPDATA%\Duplexbefund`).
- Archiv: ein JSON pro Befund in `archiv/` (optional AES-256-GCM-verschlüsselt, Einstellungen → Allgemein → Archiv).
- Nicht verschlüsselt: Einstellungen, PDFs, GDT-Austauschdateien. FileVault/BitLocker bleibt empfohlen (DSGVO).
- Keine Netzwerkzugriffe, keine automatische Update-Prüfung.

## Tastenkürzel

- `⌘/Strg + Enter`: Befundtext kopieren
- `⌘/Strg + S`: Befund speichern

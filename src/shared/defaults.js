// Standard-Einstellungen: Normwerte (Grenzwerte), Textbausteine, Vorlagen.
// Alles hier ist in der App unter "Einstellungen" editierbar.
//
// WICHTIG: Die Grenzwerte sind gebräuchliche Richtwerte der Duplexsonographie und größtenteils
// Vorschläge (siehe `note`). Sie hängen von Körperbau, Alter und Vorgeschichte ab und müssen
// vom verantwortlichen Arzt geprüft werden.
(function (root, factory) {
  const isNode = typeof module === 'object' && module.exports;
  const m = factory(isNode ? require('./schema') : root.DupSchema);
  if (isNode) module.exports = m;
  else root.DupDefaults = m;
})(typeof self !== 'undefined' ? self : this, function (Schema) {
  // Normwert-Regeln je Beurteilungsfeld.
  // mode: 'first' = erste Regel mit vorhandenem Messwert gilt; 'max' = schwerster Befund aller Regeln (Reihenfolge der Auswahlen).
  // rule.dir: 'high' = gilt ab Wert >= at; 'low' = gilt ab Wert <= at.
  // rule.levels: aufsteigend nach Schweregrad.
  // base: Wert, wenn ein Messwert vorliegt, aber keine Stufe erreicht ist.
  // Alle Felder sind Links/Rechts-Felder: Jede Seite wird mit ihrem eigenen Messwert bewertet.
  const NORMS = {
    caWand: {
      base: 'unauffällig', mode: 'first', note: 'Vorschlag: Intima-Media-Dicke der A. carotis communis ab 0,9 mm gilt als verdickt (altersabhängig, bei Älteren bitte manuell bewerten).',
      rules: [{ measure: 'imtCCA', dir: 'high', levels: [{ at: 0.9, value: 'IMT verdickt' }] }],
    },
    icaStenose: {
      base: 'keine Stenose', mode: 'max', note: 'Vorschlag nach dem Konsensus der Society of Radiologists in Ultrasound: 50–69 % bei PSV 125–230 cm/s, EDV 40–100 cm/s bzw. PSV-Ratio ICA/ACC 2–4; ab 70 % bei PSV über 230 cm/s, EDV über 100 cm/s bzw. Ratio über 4. Geringgradige Stenosen (Plaque ohne Beschleunigung) und Verschlüsse bitte manuell wählen.',
      rules: [
        { measure: 'psvICA', dir: 'high', levels: [{ at: 125, value: 'mittelgradig' }, { at: 231, value: 'hochgradig' }] },
        { measure: 'edvICA', dir: 'high', levels: [{ at: 40, value: 'mittelgradig' }, { at: 101, value: 'hochgradig' }] },
        { measure: 'icaRatio', dir: 'high', levels: [{ at: 2, value: 'mittelgradig' }, { at: 4.1, value: 'hochgradig' }] },
      ],
    },
    abiBefund: {
      base: 'normal', mode: 'max', note: 'Vorschlag: ABI ab 1,00 normal, 0,91–0,99 grenzwertig, 0,75–0,90 leichte, 0,50–0,74 mittelschwere, unter 0,50 schwere PAVK; ab 1,40 gilt der Index als nicht verwertbar (Mediasklerose).',
      rules: [
        { measure: 'abi', dir: 'low', levels: [{ at: 0.99, value: 'grenzwertig' }, { at: 0.9, value: 'leichte PAVK' }, { at: 0.74, value: 'mittelschwere PAVK' }, { at: 0.49, value: 'schwere PAVK' }] },
        { measure: 'abi', dir: 'high', levels: [{ at: 1.4, value: 'nicht komprimierbar' }] },
      ],
    },
    refluxTief: {
      base: 'kein Reflux', mode: 'first', note: 'Vorschlag: Refluxdauer im tiefen Venensystem ab 1,0 s gilt als pathologisch (Provokation durch Valsalva bzw. Kompressionsmanöver).',
      rules: [{ measure: 'refluxTiefZeit', dir: 'high', levels: [{ at: 1, value: 'Reflux' }] }],
    },
    vsm: {
      base: 'suffizient', mode: 'first', note: 'Vorschlag: Refluxdauer in oberflächlichen Venen ab 0,5 s gilt als pathologisch. Die Ausdehnung (Mündung, Stamm, komplett) bitte manuell wählen.',
      rules: [{ measure: 'vsmReflux', dir: 'high', levels: [{ at: 0.5, value: 'Stamminsuffizienz' }] }],
    },
    vsp: {
      base: 'suffizient', mode: 'first', note: 'Vorschlag: Refluxdauer ab 0,5 s gilt als pathologisch.',
      rules: [{ measure: 'vspReflux', dir: 'high', levels: [{ at: 0.5, value: 'insuffizient' }] }],
    },
  };

  // Felder, die nur als Einschub in andere Bausteine eingesetzt werden
  const FRAGMENT_FIELDS = Schema.allFields().filter((f) => f.fragment).map((f) => f.id);

  // Schnellvorlagen: setzen Beurteilungen mit einem Klick (automatische Bewertung hat weiterhin Vorrang)
  const both = (opt) => ({ [opt]: 'b' });
  const PRESETS = [
    {
      id: 'v-carotis-unauffaellig', name: 'Carotiden unauffällig', modules: { carotis: true },
      assess: { caWand: both('unauffällig'), caPlaque: both('keine'), icaStenose: both('keine Stenose'), vertebralis: both('antegrad') },
    },
    {
      id: 'v-arterien-unauffaellig', name: 'Beinarterien unauffällig', modules: { arterien: true },
      assess: {
        abiBefund: both('normal'), aBecken: both('unauffällig'), aFemoralis: both('unauffällig'), aSfa: both('unauffällig'),
        aPoplitea: both('unauffällig'), aUnterschenkel: both('unauffällig'), arterienFluss: both('triphasisch'),
      },
    },
    {
      id: 'v-venen-unauffaellig', name: 'Beinvenen unauffällig', modules: { venen: true },
      assess: { tvt: both('unauffällig'), refluxTief: both('kein Reflux'), vsm: both('suffizient'), vsp: both('suffizient'), perforans: both('keine') },
    },
  ];

  // Einstellungen, die bei Mehrplatzbetrieb im gemeinsamen Profil liegen (alle anderen bleiben lokal)
  const SHARED_KEYS = ['befundText', 'measuresMode', 'sectionHeadings', 'autoGrade', 'modules', 'practice', 'summary', 'diagnoses', 'comparison', 'norms', 'templates', 'diagTemplates', 'presets'];

  const SETTINGS = {
    version: 1,
    befundText: true,         // Befundtext je Gefäßgebiet
    measuresMode: 'text',     // 'text' = in Klammern im Text | 'liste' = Liste am Beginn | 'keine'
    sectionHeadings: true,
    autoGrade: true,
    modules: { carotis: true, arterien: false, venen: false }, // standardmäßig eingeblendete Untersuchungsgebiete
    summary: {
      enabled: true,
      title: 'Zusammenfassung',
      restText: 'Darüber hinaus unauffälliger duplexsonographischer Befund im untersuchten Gefäßgebiet.',
      normalText: 'Duplexsonographisch unauffälliger Befund im untersuchten Gefäßgebiet.',
    },
    diagnoses: { enabled: true, title: 'Diagnosen', asList: false },
    comparison: { enabled: true, inReport: true },
    practice: { name: '', address: '', footer: '' },
    archiveDir: '',           // leer = Standardordner im Benutzerverzeichnis der App
    profile: { path: '' },    // gemeinsames Profil für mehrere Arbeitsplätze (JSON-Datei)
    // Anbindung an die Praxissoftware (z. B. EOSWIN) über GDT 2.1
    gdt: {
      enabled: false,
      pvsName: 'EOSWIN',
      dir: '',                // Austauschordner, muss in der Praxissoftware identisch eingetragen sein
      ownId: 'DUPLEX',       // 8316 GDT-ID dieses Programms (max. 8 Zeichen)
      pvsId: 'EOSWIN',        // 8315 GDT-ID der Praxissoftware (max. 8 Zeichen)
      ownShort: 'DUPL',       // Dateikürzel dieses Programms (max. 4 Zeichen)
      pvsShort: 'EOSW',       // Dateikürzel der Praxissoftware (max. 4 Zeichen)
      fileMode: 'fixed',      // 'fixed' = .GDT | 'counter' = .001, .002, ...
      charset: 'auto',        // 'auto' = wie Anfrage | '1' 7 Bit | '2' CP437 | '3' CP1252
      testType: 'DUPLEX',     // 8402 Untersuchungsart
      textField: '6228',      // '6228' Ergebnistext formatiert | '6220' Befund
      lineWidth: 60,
      sendMeasures: false,    // Messwerte zusätzlich einzeln (8410/8420/8421)
      attachPdf: false,       // PDF ablegen und per 6305 verweisen
      pdfDir: '',             // leer = Austauschordner
      autoSave: true,         // nach dem Senden im Archiv speichern
      minimizeAfterSend: false,
      pickupWarnSeconds: 120, // Ampel gelb, wenn ein gesendeter Befund so lange nicht abgeholt wurde
    },
    norms: NORMS,
    templates: Schema.TEXTS,
    diagTemplates: Schema.DIAGNOSES,
    presets: PRESETS,
  };

  return { NORMS, FRAGMENT_FIELDS, PRESETS, SHARED_KEYS, SETTINGS };
});

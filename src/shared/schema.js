// Formular-Definition: Organe, Messwerte, Auswahlmöglichkeiten und Standard-Textbausteine.
// Wird im Renderer (als Global `DupSchema`) und in Node (require) verwendet.
//
// Jede Auswahl ist [Bezeichnung, Befundtext, Diagnose]:
// - Befundtext: Satz im organweisen Befund (leer = entfällt)
// - Diagnose: Kurzform für Zusammenfassung und Diagnosen (leer = unauffällig, erscheint dort nicht)
// Platzhalter: {m} Messwerte des Feldes | {m:ID} ein bestimmter Messwert | {seite} rechts/links/beidseits |
//   {Einzahl|Mehrzahl} je nachdem, ob eine Seite oder beide betroffen sind | {feld:ID} Einschub eines anderen Feldes
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.DupSchema = m;
})(typeof self !== 'undefined' ? self : this, function () {
  // Seitenangaben: 'r' rechts, 'l' links, 'b' beidseits
  const SIDE_LABEL = { r: 'rechts', l: 'links', b: 'beidseits' };

  // Untersuchungsgebiete, die pro Befund ein- und ausgeblendet werden können
  const MODULES = [
    { id: 'carotis', label: 'Carotiden & Vertebralarterien' },
    { id: 'arterien', label: 'Beinarterien' },
    { id: 'venen', label: 'Beinvenen' },
  ];

  // Messwerte. section: Karte | pair: Links/Rechts-Messung (IDs pair+'R' / pair+'L') | derived: berechnet (siehe calc.js)
  // abbr: Kürzel im Befundtext ('' = nur Zahl) | text: Bezeichnung in Messwertliste und Verlaufsvergleich
  const pairOf = (pair, section, label, abbr, text, unit, dec, derived) => ['r', 'l'].map((side) => ({
    id: pair + (side === 'r' ? 'R' : 'L'), pair, side, section, label, abbr,
    text: `${text} ${side === 'r' ? 'rechts' : 'links'}`, unit, dec, ...(derived ? { derived: true } : {}),
  }));
  const MEASURES = [
    ...pairOf('imtCCA', 'carotis', 'IMT A. carotis comm.', 'IMT', 'IMT A. carotis communis', 'mm', 2),
    ...pairOf('psvICA', 'carotis', 'PSV ICA', 'PSV ICA', 'PSV A. carotis interna', 'cm/s', 0),
    ...pairOf('edvICA', 'carotis', 'EDV ICA', 'EDV', 'EDV A. carotis interna', 'cm/s', 0),
    ...pairOf('psvCCA', 'carotis', 'PSV A. carotis comm.', 'PSV ACC', 'PSV A. carotis communis', 'cm/s', 0),
    ...pairOf('icaRatio', 'carotis', 'PSV-Ratio ICA/ACC', 'Ratio', 'PSV-Ratio ICA/ACC', '', 1, true),
    ...pairOf('armSys', 'arterien', 'RR Arm systolisch', 'RR Arm', 'Systolischer Armdruck', 'mmHg', 0),
    ...pairOf('knoechel', 'arterien', 'Knöchel (höchster Wert)', 'Knöchel', 'Systolischer Knöcheldruck', 'mmHg', 0),
    ...pairOf('abi', 'arterien', 'Knöchel-Arm-Index', 'ABI', 'Knöchel-Arm-Index', '', 2, true),
    ...pairOf('refluxTiefZeit', 'venen', 'Reflux tiefe Venen', 'Reflux', 'Refluxzeit tiefe Venen', 's', 1),
    ...pairOf('vsmReflux', 'venen', 'Reflux V. saphena magna', 'Reflux', 'Refluxzeit V. saphena magna', 's', 1),
    ...pairOf('vsmDm', 'venen', 'Ø V. saphena magna', 'Ø', 'Durchmesser V. saphena magna', 'mm', 0),
    ...pairOf('vspReflux', 'venen', 'Reflux V. saphena parva', 'Reflux', 'Refluxzeit V. saphena parva', 's', 1),
  ];

  // Zusammengesetzte Anzeige mehrerer Messwerte (hier nicht benötigt)
  const COMBOS = {};

  // Messwerte, die der Verlaufsvergleich gegenüberstellt
  const COMPARE_MEASURES = ['imtCCAR', 'imtCCAL', 'psvICAR', 'psvICAL', 'edvICAR', 'edvICAL', 'abiR', 'abiL',
    'vsmRefluxR', 'vsmRefluxL', 'vsmDmR', 'vsmDmL'];

  // Felder. type: 'radio' | 'multi' | 'sides' (Links/Beidseits/Rechts je Auswahl) | 'text'
  // single (sides): pro Seite nur eine Auswahl | exclusive: Auswahl hebt alle anderen auf (bzw. wird von ihnen aufgehoben)
  // normal: Auswahl für „Alles normal“ | auto: Normwert-Eintrag (defaults.js NORMS) | measures: Messwerte für {m}
  // showIf: { field, in: [...] } bzw. { field, notIn: [...] } | summary: false = nie in Zusammenfassung/Diagnosen
  // fragment: nur als Einschub {feld:ID} in anderen Bausteinen | wrap/satz: Hülle bzw. Satz für Mehrfachauswahl ({liste})
  // placement: 'end' = als eigener Absatz am Ende des Befunds
  // Abschnitte: module = Untersuchungsgebiet | heading = Überschrift im Befundtext (sonst title) | sicht = Name für „eingeschränkt beurteilbar“

  // Arteriensegment mit den üblichen Befunden (Stenosegrade nach duplexsonographischen Kriterien)
  const segment = (id, label, noun, name, extra = []) => ({
    id, label, type: 'sides', normal: 'unauffällig', exclusive: ['unauffällig'], opts: [
      ['unauffällig', `${noun} {seite} ohne Stenose mit triphasischem Flussprofil.`, ''],
      ['Plaques', `Wandplaques ohne hämodynamische Relevanz ${name} {seite}.`, `Arteriosklerotische Wandplaques ${name} {seite}`],
      ['Stenose <50 %', `Geringgradige Stenose (<50 %) ${name} {seite}.`, `Geringgradige Stenose ${name} {seite}`],
      ['Stenose 50–69 %', `Mittelgradige Stenose (50–69 %) ${name} {seite}.`, `Mittelgradige Stenose ${name} {seite}`],
      ['Stenose ≥70 %', `Hochgradige Stenose (≥70 %) ${name} {seite}.`, `Hochgradige Stenose ${name} {seite}`],
      ['Verschluss', `Verschluss ${name} {seite}.`, `Verschluss ${name} {seite}`],
      ['St.p. PTA/Stent', `Zustand nach PTA bzw. Stentimplantation ${name} {seite}.`, `St.p. PTA/Stent ${name} {seite}`],
      ...extra,
    ],
  });

  const SECTIONS = [
    {
      id: 'allgemein', title: 'Untersuchung', fields: [
        { id: 'bedingungen', label: 'Einschränkungen', type: 'multi', summary: false, satz: 'Eingeschränkte Untersuchungsbedingungen bei {liste}.', opts: [
          ['Adipositas', 'Adipositas', ''],
          ['Ödem', 'ausgeprägten Beinödemen', ''],
          ['Verkalkungen', 'Gefäßverkalkungen mit Schallschatten', ''],
          ['Darmgas', 'Darmgasüberlagerung', ''],
          ['eingeschränkte Mitarbeit', 'eingeschränkter Mitarbeit', ''],
        ] },
      ],
    },
    {
      id: 'carotis', title: 'Carotiden & Vertebralarterien', heading: 'Carotiden', module: 'carotis', sicht: 'Carotiden', fields: [
        { id: 'caWand', label: 'A. carotis communis', type: 'sides', single: true, normal: 'unauffällig', auto: 'caWand', measures: ['imtCCA'], opts: [
          ['unauffällig', 'Zarte Gefäßwand der A. carotis communis {seite}{m}.', ''],
          ['IMT verdickt', 'Verdickte Intima-Media der A. carotis communis {seite}{m}.', 'Intima-Media-Verdickung der A. carotis communis {seite}'],
        ] },
        { id: 'caPlaque', label: 'Plaques', type: 'sides', normal: 'keine', exclusive: ['keine'], opts: [
          ['keine', 'Keine Plaques im Bulbus und in der A. carotis interna {seite}.', ''],
          ['echoarme Plaque', 'Echoarme Plaque im Bulbus bzw. in der A. carotis interna {seite}.', 'Echoarme Plaque der Karotisgabel {seite}'],
          ['echoreiche Plaque', 'Echoreiche Plaque im Bulbus bzw. in der A. carotis interna {seite}.', 'Plaque der Karotisgabel {seite}'],
          ['gemischte Plaque', 'Gemischt echogene Plaque im Bulbus bzw. in der A. carotis interna {seite}.', 'Plaque der Karotisgabel {seite}'],
          ['verkalkte Plaque', 'Verkalkte Plaque mit dorsalem Schallschatten im Bulbus bzw. in der A. carotis interna {seite}.', 'Verkalkte Plaque der Karotisgabel {seite}'],
          ['multiple Plaques', 'Multiple Plaques im Bulbus und in der A. carotis interna {seite}.', 'Plaques der Karotisgabel {seite}'],
          ['V.a. Ulzeration', 'Plaque mit unregelmäßiger Oberfläche, verdächtig auf Ulzeration {seite}.', 'Plaque der Karotisgabel {seite}, V.a. Ulzeration'],
        ] },
        { id: 'icaStenose', label: 'A. carotis interna', type: 'sides', single: true, normal: 'keine Stenose', auto: 'icaStenose', measures: ['psvICA', 'edvICA', 'icaRatio'], opts: [
          ['keine Stenose', 'Keine hämodynamisch relevante Stenose der A. carotis interna {seite}{m}.', ''],
          ['geringgradig', 'Geringgradige Stenose (<50 %) der A. carotis interna {seite}{m}.', 'Geringgradige ICA-Stenose (<50 %) {seite}'],
          ['mittelgradig', 'Mittelgradige Stenose (50–69 %) der A. carotis interna {seite}{m}.', 'Mittelgradige ICA-Stenose (50–69 %) {seite}'],
          ['hochgradig', 'Hochgradige Stenose (70–99 %) der A. carotis interna {seite}{m}.', 'Hochgradige ICA-Stenose (70–99 %) {seite}'],
          ['Verschluss', 'Verschluss der A. carotis interna {seite}.', 'Verschluss der A. carotis interna {seite}'],
        ] },
        { id: 'caOp', label: 'Zustand nach Intervention', type: 'sides', single: true, opts: [
          ['St.p. TEA', 'Zustand nach Carotis-Endarteriektomie {seite}.', 'St.p. Carotis-TEA {seite}'],
          ['St.p. Stent', 'Zustand nach Carotisstent {seite}.', 'St.p. Carotisstent {seite}'],
          ['Restenose', 'Restenose nach Carotis-Revaskularisation {seite}.', 'Carotis-Restenose {seite}'],
        ] },
        { id: 'vertebralis', label: 'A. vertebralis', type: 'sides', single: true, normal: 'antegrad', opts: [
          ['antegrad', 'Antegrader Fluss in der A. vertebralis {seite}.', ''],
          ['hypoplastisch', 'Hypoplastische A. vertebralis {seite}.', 'Hypoplastische A. vertebralis {seite}'],
          ['Abgangsstenose', 'Abgangsstenose der A. vertebralis {seite}.', 'Abgangsstenose der A. vertebralis {seite}'],
          ['Subclavian-Steal', 'Retrograder Fluss in der A. vertebralis {seite}, vereinbar mit einem Subclavian-Steal-Phänomen.', 'Subclavian-Steal-Phänomen {seite}'],
          ['Verschluss', 'Verschluss der A. vertebralis {seite}.', 'Verschluss der A. vertebralis {seite}'],
          ['nicht darstellbar', 'A. vertebralis {seite} nicht darstellbar.', ''],
        ] },
      ],
    },
    {
      id: 'arterien', title: 'Beinarterien', module: 'arterien', sicht: 'Beinarterien', fields: [
        { id: 'fontaine', label: 'Klinik (Fontaine)', type: 'radio', opts: [
          ['I', 'Klinisch Stadium Fontaine I.', ''],
          ['IIa', 'Klinisch Stadium Fontaine IIa (Gehstrecke über 200 m).', 'PAVK im Stadium Fontaine IIa'],
          ['IIb', 'Klinisch Stadium Fontaine IIb (Gehstrecke unter 200 m).', 'PAVK im Stadium Fontaine IIb'],
          ['III', 'Klinisch Stadium Fontaine III (Ruheschmerz).', 'PAVK im Stadium Fontaine III'],
          ['IV', 'Klinisch Stadium Fontaine IV (Gewebsdefekt).', 'PAVK im Stadium Fontaine IV'],
        ] },
        { id: 'abiBefund', label: 'Knöchel-Arm-Index', type: 'sides', single: true, normal: 'normal', auto: 'abiBefund', measures: ['abi'], opts: [
          ['normal', 'Normaler Knöchel-Arm-Index {seite}{m}.', ''],
          ['grenzwertig', 'Grenzwertiger Knöchel-Arm-Index {seite}{m}.', 'Grenzwertiger Knöchel-Arm-Index {seite}'],
          ['leichte PAVK', 'Knöchel-Arm-Index im Bereich einer leichtgradigen PAVK {seite}{m}.', 'Leichtgradige PAVK {seite}'],
          ['mittelschwere PAVK', 'Knöchel-Arm-Index im Bereich einer mittelgradigen PAVK {seite}{m}.', 'Mittelgradige PAVK {seite}'],
          ['schwere PAVK', 'Knöchel-Arm-Index im Bereich einer hochgradigen PAVK {seite}{m}.', 'Hochgradige PAVK {seite}'],
          ['nicht komprimierbar', 'Nicht komprimierbare Knöchelarterien {seite} (Mediasklerose), Knöchel-Arm-Index nicht verwertbar.', 'Mediasklerose der Unterschenkelarterien {seite}'],
        ] },
        segment('aBecken', 'Beckenarterien', 'Beckenarterien', 'der Beckenarterien'),
        segment('aFemoralis', 'A. femoralis communis & profunda', 'A. femoralis communis und profunda', 'der A. femoralis communis bzw. profunda', [
          ['Aneurysma', 'Aneurysma der A. femoralis {seite}.', 'Aneurysma der A. femoralis {seite}'],
        ]),
        segment('aSfa', 'A. femoralis superficialis', 'A. femoralis superficialis', 'der A. femoralis superficialis', [
          ['Bypass offen', 'Offener femoropoplitealer Bypass {seite}.', 'Offener femoropoplitealer Bypass {seite}'],
          ['Bypass verschlossen', 'Verschluss des femoropoplitealen Bypasses {seite}.', 'Verschluss des femoropoplitealen Bypasses {seite}'],
        ]),
        segment('aPoplitea', 'A. poplitea', 'A. poplitea', 'der A. poplitea', [
          ['Aneurysma', 'Aneurysma der A. poplitea {seite}.', 'Popliteaaneurysma {seite}'],
          ['Bypass offen', 'Offener Bypass mit Anastomose in der A. poplitea {seite}.', 'Offener Bypass zur A. poplitea {seite}'],
          ['Bypass verschlossen', 'Verschluss des Bypasses zur A. poplitea {seite}.', 'Bypassverschluss zur A. poplitea {seite}'],
        ]),
        { id: 'aUnterschenkel', label: 'Unterschenkelarterien', type: 'sides', normal: 'unauffällig', exclusive: ['unauffällig'], opts: [
          ['unauffällig', 'Unterschenkelarterien {seite} ohne Stenose mit triphasischem Flussprofil.', ''],
          ['Plaques', 'Wandplaques der Unterschenkelarterien {seite}.', 'Arteriosklerotische Wandplaques der Unterschenkelarterien {seite}'],
          ['Stenosen', 'Stenosen der Unterschenkelarterien {seite}.', 'Stenosen der Unterschenkelarterien {seite}'],
          ['Verschluss einer Arterie', 'Verschluss einer Unterschenkelarterie {seite}.', 'Ein-Gefäß-Verschluss der Unterschenkelarterien {seite}'],
          ['Verschluss mehrerer Arterien', 'Verschluss mehrerer Unterschenkelarterien {seite}.', 'Mehretagenverschluss der Unterschenkelarterien {seite}'],
        ] },
        { id: 'arterienFluss', label: 'Flussprofil Fußarterien', type: 'sides', single: true, normal: 'triphasisch', opts: [
          ['triphasisch', 'Triphasische Flusssignale an den Fußarterien {seite}.', ''],
          ['biphasisch', 'Biphasische Flusssignale an den Fußarterien {seite}.', ''],
          ['monophasisch', 'Monophasisch gedämpfte (poststenotische) Flusssignale an den Fußarterien {seite}.', 'Poststenotisch gedämpfte Flusssignale der Fußarterien {seite}'],
          ['kein Fluss', 'Kein Flusssignal an den Fußarterien {seite} nachweisbar.', 'Fehlendes Flusssignal an den Fußarterien {seite}'],
        ] },
      ],
    },
    {
      id: 'venen', title: 'Beinvenen', module: 'venen', sicht: 'Beinvenen', fields: [
        { id: 'tvt', label: 'Tiefes Venensystem', type: 'sides', normal: 'unauffällig', exclusive: ['unauffällig'], opts: [
          ['unauffällig', 'Tiefes Venensystem {seite} komprimierbar und durchgängig mit regelrechten, atemmodulierten Flusssignalen.', ''],
          ['Beckenvenenthrombose', 'Thrombose der Beckenvenen {seite}.', 'Beckenvenenthrombose {seite}'],
          ['Thrombose V. femoralis', 'Nicht komprimierbare V. femoralis mit thrombotischem Material {seite}.', 'Thrombose der V. femoralis {seite}'],
          ['Thrombose V. poplitea', 'Nicht komprimierbare V. poplitea mit thrombotischem Material {seite}.', 'Thrombose der V. poplitea {seite}'],
          ['Unterschenkelvenenthrombose', 'Thrombose der Unterschenkelvenen {seite}.', 'Unterschenkelvenenthrombose {seite}'],
          ['Muskelvenenthrombose', 'Thrombose von Muskelvenen {seite}.', 'Muskelvenenthrombose {seite}'],
          ['postthrombotisch', 'Postthrombotische Veränderungen des tiefen Venensystems {seite} mit wandadhärenten Thrombusresten.', 'Postthrombotische Veränderungen {seite}'],
        ] },
        { id: 'refluxTief', label: 'Klappenfunktion tief', type: 'sides', single: true, normal: 'kein Reflux', auto: 'refluxTief', measures: ['refluxTiefZeit'], opts: [
          ['kein Reflux', 'Kein pathologischer Reflux im tiefen Venensystem {seite}{m}.', ''],
          ['Reflux', 'Pathologischer Reflux im tiefen Venensystem {seite}{m}.', 'Tiefe Venenklappeninsuffizienz {seite}'],
        ] },
        { id: 'vsm', label: 'V. saphena magna', type: 'sides', single: true, normal: 'suffizient', auto: 'vsm', measures: ['vsmDm', 'vsmReflux'], opts: [
          ['suffizient', 'Suffiziente V. saphena magna {seite}{m}.', ''],
          ['Mündungsinsuffizienz', 'Insuffizienz der Mündungsklappe der V. saphena magna {seite}{m}.', 'Mündungsinsuffizienz der V. saphena magna {seite}'],
          ['Stamminsuffizienz', 'Stamminsuffizienz der V. saphena magna {seite}{m}.', 'Stamminsuffizienz der V. saphena magna {seite}'],
          ['komplette Stamminsuffizienz', 'Komplette Stamminsuffizienz der V. saphena magna {seite}{m}.', 'Komplette Stamminsuffizienz der V. saphena magna {seite}'],
          ['St.p. Operation', 'Zustand nach Stripping bzw. endovenöser Ablation der V. saphena magna {seite}.', 'St.p. Operation der V. saphena magna {seite}'],
        ] },
        { id: 'vsp', label: 'V. saphena parva', type: 'sides', single: true, normal: 'suffizient', auto: 'vsp', measures: ['vspReflux'], opts: [
          ['suffizient', 'Suffiziente V. saphena parva {seite}{m}.', ''],
          ['insuffizient', 'Insuffizienz der V. saphena parva {seite}{m}.', 'Insuffizienz der V. saphena parva {seite}'],
          ['St.p. Operation', 'Zustand nach Operation bzw. Ablation der V. saphena parva {seite}.', 'St.p. Operation der V. saphena parva {seite}'],
        ] },
        { id: 'perforans', label: 'Perforansvenen', type: 'sides', single: true, normal: 'keine', opts: [
          ['keine', 'Keine insuffizienten Perforansvenen {seite}.', ''],
          ['insuffizient', 'Insuffiziente Perforansvenen {seite}.', 'Perforansinsuffizienz {seite}'],
        ] },
        { id: 'oberflaechlich', label: 'Oberflächliche Venen', type: 'sides', opts: [
          ['Varikose', 'Seitenastvarikose {seite}.', 'Seitenastvarikose {seite}'],
          ['Thrombophlebitis', 'Oberflächliche Thrombophlebitis {seite}.', 'Oberflächliche Thrombophlebitis {seite}'],
          ['Thrombose V. saphena', 'Thrombose der V. saphena {seite} mit Ausdehnung in den Stammbereich.', 'Thrombose der V. saphena {seite}'],
          ['St.p. Thrombophlebitis', 'Zustand nach oberflächlicher Thrombophlebitis {seite}.', 'St.p. oberflächlicher Thrombophlebitis {seite}'],
        ] },
        { id: 'ceap', label: 'Klinik (CEAP)', type: 'sides', single: true, summary: false, opts: [
          ['C0', 'Klinisch CEAP C0 {seite}.', ''],
          ['C1', 'Klinisch CEAP C1 {seite}.', ''],
          ['C2', 'Klinisch CEAP C2 {seite}.', ''],
          ['C3', 'Klinisch CEAP C3 {seite}.', ''],
          ['C4', 'Klinisch CEAP C4 {seite}.', ''],
          ['C5', 'Klinisch CEAP C5 {seite}.', ''],
          ['C6', 'Klinisch CEAP C6 {seite}.', ''],
        ] },
      ],
    },
    {
      id: 'sonstiges', title: 'Sonstiges', fields: [
        { id: 'freitext', label: 'Ergänzungen', type: 'text' },
        { id: 'empfehlung', label: 'Empfehlung', type: 'multi', placement: 'end', summary: false, satz: 'Empfehlung: {liste}.', opts: [
          ['Kontrolle 6 Monate', 'duplexsonographische Kontrolle in 6 Monaten', ''],
          ['Kontrolle 12 Monate', 'duplexsonographische Kontrolle in 12 Monaten', ''],
          ['Angiographie', 'weitere Abklärung mittels CT- bzw. MR-Angiographie', ''],
          ['Neurologie', 'neurologische Vorstellung', ''],
          ['Gefäßchirurgie', 'gefäßchirurgische Vorstellung', ''],
          ['Gehtraining', 'strukturiertes Gehtraining', ''],
          ['Risikofaktoren', 'konsequente Behandlung der kardiovaskulären Risikofaktoren', ''],
          ['Kompression', 'Kompressionstherapie', ''],
          ['Antikoagulation', 'therapeutische Antikoagulation', ''],
          ['Phlebologie', 'phlebologische Vorstellung', ''],
          ['D-Dimer', 'Bestimmung der D-Dimere', ''],
        ] },
      ],
    },
  ];

  const SICHT_OPTIONS = ['eingeschränkt beurteilbar', 'nicht einsehbar'];
  const sichtId = (sectionId) => `${sectionId}Sicht`;

  // Standard-Textbausteine (Befundtext und Diagnose) je Feld und Auswahl
  const TEXTS = {};
  const DIAGNOSES = {};
  const FIELDS = [];

  for (const section of SECTIONS) {
    if (section.sicht) {
      // „Beurteilbarkeit“ steht in der Kopfzeile der Organkarte
      section.fields.unshift({
        id: sichtId(section.id), label: 'Beurteilbarkeit', type: 'radio', role: 'sicht', opts: [
          [SICHT_OPTIONS[0], `${section.sicht} eingeschränkt beurteilbar.`, ''],
          [SICHT_OPTIONS[1], `${section.sicht} nicht einsehbar.`, ''],
        ],
      });
    }
    for (const field of section.fields) {
      field.section = section.id;
      if (field.opts) {
        field.options = field.opts.map(([label]) => label);
        TEXTS[field.id] = Object.fromEntries(field.opts.map(([label, text]) => [label, text]));
        DIAGNOSES[field.id] = Object.fromEntries(field.opts.map(([label, , diag]) => [label, diag]));
        if (field.wrap !== undefined) TEXTS[field.id]._wrap = field.wrap;
        if (field.satz !== undefined) TEXTS[field.id]._satz = field.satz;
        delete field.opts;
      }
      FIELDS.push(field);
    }
  }

  const SECTION_BY_ID = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));

  // Links/Rechts-Messungen: pair-ID → { r, l, abbr, unit, dec }
  const PAIRS = {};
  for (const m of MEASURES) {
    if (!m.pair) continue;
    PAIRS[m.pair] ||= { abbr: m.abbr, unit: m.unit, dec: m.dec, label: m.label };
    PAIRS[m.pair][m.side] = m.id;
  }

  const allFields = () => FIELDS;

  function isVisible(field, assess) {
    const cond = field.showIf;
    if (!cond) return true;
    const v = assess[cond.field] || '';
    if (cond.in) return cond.in.includes(v);
    if (cond.notIn) return !cond.notIn.includes(v);
    return true;
  }

  // Abschnitt aktiv? modules: eingeblendete Zusatzmodule, sex: 'm' | 'w' | '' (unbekannt = beide)
  function sectionActive(section, modules, sex) {
    if (section.module && !(modules && modules[section.module])) return false;
    if (section.sex && (sex === 'm' || sex === 'w') && sex !== section.sex) return false;
    return true;
  }

  // Feld wird ausgegeben? Berücksichtigt Modul, Geschlecht, showIf und „nicht einsehbar“.
  function fieldActive(field, assess, modules, sex) {
    const section = SECTION_BY_ID[field.section];
    if (!sectionActive(section, modules, sex) || !isVisible(field, assess)) return false;
    if (section.sicht && field.role !== 'sicht' && assess[sichtId(section.id)] === 'nicht einsehbar') return false;
    return true;
  }

  // ---------- Seitenangaben ----------
  const hasSide = (cur, s) => cur === s || cur === 'b';
  function addSide(cur, s) {
    if (s === 'b' || (cur && cur !== s)) return 'b';
    return s;
  }
  function removeSide(cur, s) {
    if (!cur || s === 'b') return undefined;
    if (cur === 'b') return s === 'r' ? 'l' : 'r';
    return cur === s ? undefined : cur;
  }

  // Wert für „Alles normal“; bei vorhandenem Wert nur leere Seiten ergänzen (oder undefined = nichts zu tun)
  function normalValue(field, current) {
    if (!field.normal) return undefined;
    const empty = current === undefined || current === '' || (Array.isArray(current) && !current.length);
    if (field.type === 'radio') return empty ? field.normal : undefined;
    if (field.type === 'multi') return empty ? [field.normal] : undefined;
    if (field.type === 'sides') {
      const value = { ...(current || {}) };
      const covered = { r: false, l: false };
      for (const s of Object.values(value)) for (const side of ['r', 'l']) if (hasSide(s, side)) covered[side] = true;
      const missing = ['r', 'l'].filter((side) => !covered[side]);
      if (!missing.length) return undefined;
      value[field.normal] = missing.reduce((cur, side) => addSide(cur, side), value[field.normal]);
      return value;
    }
    return undefined;
  }

  return {
    SIDE_LABEL, MODULES, MEASURES, COMBOS, COMPARE_MEASURES, SECTIONS, SECTION_BY_ID, PAIRS, TEXTS, DIAGNOSES, SICHT_OPTIONS,
    sichtId, allFields, isVisible, sectionActive, fieldActive, hasSide, addSide, removeSide, normalValue,
  };
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { autoGradeAll, comparisonText, generate, makeCtx, findings, measureList } = require('../src/shared/report');
const { SETTINGS, NORMS } = require('../src/shared/defaults');
const Schema = require('../src/shared/schema');
const Calc = require('../src/shared/calc');

const blocks = (text) => text.split('\n\n');
const settings = (modules) => ({ ...SETTINGS, modules: { carotis: false, arterien: false, venen: false, ...modules } });

test('Abgeleitete Werte: PSV-Ratio und Knöchel-Arm-Index je Seite', () => {
  const v = Calc.compute({ psvICAR: 240, psvCCAR: 60, psvICAL: 80, psvCCAL: 0, armSysR: 130, armSysL: 140, knoechelR: 91, knoechelL: 154 });
  assert.equal(v.icaRatioR, 4);
  assert.equal(v.icaRatioL, undefined); // Division durch 0 wird nicht berechnet
  assert.equal(v.abiR.toFixed(2), '0.65'); // höherer Armdruck (140) ist Bezugsgröße
  assert.equal(v.abiL.toFixed(2), '1.10');
  assert.equal(Calc.compute({ knoechelR: 100 }).abiR, undefined);
  assert.equal(Calc.ageYears('1960-12-24', '2026-10-10'), 65);
});

test('Automatische Bewertung der ICA-Stenose je Seite', () => {
  const grade = (values) => autoGradeAll(NORMS, Calc.compute(values), '').icaStenose;
  assert.deepEqual(grade({ psvICAR: 90, psvICAL: 150 }), { 'keine Stenose': 'r', mittelgradig: 'l' });
  assert.deepEqual(grade({ psvICAR: 300, psvICAL: 110, edvICAL: 105 }), { hochgradig: 'b' });
  assert.deepEqual(grade({ psvICAR: 130, psvCCAR: 30 }), { hochgradig: 'r' }); // Ratio 4,3
  assert.equal(grade({}), undefined);
});

test('Automatische Bewertung: IMT, ABI, Reflux', () => {
  const a = autoGradeAll(NORMS, Calc.compute({
    imtCCAR: 0.7, imtCCAL: 1.1, armSysR: 140, armSysL: 130, knoechelR: 150, knoechelL: 98,
    refluxTiefZeitR: 0.4, refluxTiefZeitL: 1.6, vsmRefluxR: 0.8, vspRefluxL: 0.2,
  }), '');
  assert.deepEqual(a.caWand, { unauffällig: 'r', 'IMT verdickt': 'l' });
  assert.deepEqual(a.abiBefund, { normal: 'r', 'mittelschwere PAVK': 'l' }); // 98/140 = 0,70
  assert.deepEqual(a.refluxTief, { 'kein Reflux': 'r', Reflux: 'l' });
  assert.deepEqual(a.vsm, { Stamminsuffizienz: 'r' });
  assert.deepEqual(a.vsp, { suffizient: 'l' });
  assert.equal(autoGradeAll(NORMS, Calc.compute({ armSysR: 120, knoechelR: 190 }), '').abiBefund.r, undefined);
  assert.deepEqual(autoGradeAll(NORMS, Calc.compute({ armSysR: 120, knoechelR: 190 }), '').abiBefund, { 'nicht komprimierbar': 'r' });
  assert.deepEqual(autoGradeAll(NORMS, Calc.compute({ armSysR: 120, knoechelR: 50 }), '').abiBefund, { 'schwere PAVK': 'r' });
});

test('Carotis: Befund mit Messwerten, Seitenangaben und Diagnosen', () => {
  const values = Calc.compute({ psvICAR: 310, edvICAR: 120, psvCCAR: 70, psvICAL: 85, edvICAL: 20, imtCCAR: 0.95, imtCCAL: 0.8 });
  const assess = {
    caWand: { 'IMT verdickt': 'r', unauffällig: 'l' },
    caPlaque: { 'verkalkte Plaque': 'r', keine: 'l' },
    icaStenose: { hochgradig: 'r', 'keine Stenose': 'l' },
    vertebralis: { antegrad: 'b' },
  };
  const text = generate({ values, assess, settings: settings({ carotis: true }) });
  assert.match(text, /^Carotiden: Zarte Gefäßwand der A\. carotis communis links \(IMT 0,80 mm\)\. Verdickte Intima-Media der A\. carotis communis rechts \(IMT 0,95 mm\)\./);
  assert.match(text, /Hochgradige Stenose \(70–99 %\) der A\. carotis interna rechts \(PSV ICA 310 cm\/s; EDV 120 cm\/s; Ratio 4,4\)\./);
  assert.match(text, /Keine hämodynamisch relevante Stenose der A\. carotis interna links \(PSV ICA 85 cm\/s; EDV 20 cm\/s\)\./);
  assert.match(text, /Antegrader Fluss in der A\. vertebralis beidseits\./);
  assert.match(text, /Zusammenfassung: Intima-Media-Verdickung der A\. carotis communis rechts\. Verkalkte Plaque der Karotisgabel rechts\. Hochgradige ICA-Stenose \(70–99 %\) rechts\. Darüber hinaus unauffälliger duplexsonographischer Befund/);
  assert.match(text, /Diagnosen: Intima-Media-Verdickung der A\. carotis communis rechts\. Verkalkte Plaque der Karotisgabel rechts\. Hochgradige ICA-Stenose \(70–99 %\) rechts\./);
});

test('Module steuern die Ausgabe: nicht eingeblendete Gebiete erscheinen nicht', () => {
  const assess = { icaStenose: { Verschluss: 'l' }, tvt: { Beckenvenenthrombose: 'r' }, aSfa: { Verschluss: 'r' } };
  const only = (modules) => generate({ values: {}, assess, settings: settings(modules) });
  assert.match(only({ carotis: true }), /Verschluss der A\. carotis interna links/);
  assert.doesNotMatch(only({ carotis: true }), /Beckenvenen|femoralis/);
  assert.match(only({ venen: true }), /Thrombose der Beckenvenen rechts/);
  assert.doesNotMatch(only({ venen: true }), /Carotis|carotis|femoralis/);
  assert.match(only({ arterien: true }), /Verschluss der A\. femoralis superficialis rechts/);
  assert.equal(only({}), '');
});

test('Beinarterien: ABI, Segmente und Bypass', () => {
  const values = Calc.compute({ armSysR: 140, armSysL: 130, knoechelR: 56, knoechelL: 140 });
  const assess = {
    fontaine: 'IIb', abiBefund: { 'schwere PAVK': 'r', normal: 'l' },
    aBecken: { unauffällig: 'b' }, aSfa: { Verschluss: 'r', unauffällig: 'l' }, aPoplitea: { 'Bypass offen': 'r', unauffällig: 'l' },
    arterienFluss: { monophasisch: 'r', triphasisch: 'l' },
  };
  const text = generate({ values, assess, settings: settings({ arterien: true }) });
  assert.match(text, /Beinarterien: Klinisch Stadium Fontaine IIb \(Gehstrecke unter 200 m\)\. Normaler Knöchel-Arm-Index links \(ABI 1,00\)\. Knöchel-Arm-Index im Bereich einer hochgradigen PAVK rechts \(ABI 0,40\)\./);
  assert.match(text, /Beckenarterien beidseits ohne Stenose mit triphasischem Flussprofil\./);
  assert.match(text, /Verschluss der A\. femoralis superficialis rechts\./);
  assert.match(text, /A\. femoralis superficialis links ohne Stenose mit triphasischem Flussprofil\./);
  assert.match(text, /Diagnosen: PAVK im Stadium Fontaine IIb\. Hochgradige PAVK rechts\. Verschluss der A\. femoralis superficialis rechts\. Offener Bypass zur A\. poplitea rechts\. Poststenotisch gedämpfte Flusssignale der Fußarterien rechts\./);
});

test('Beinvenen: Thrombose, Insuffizienz und beidseitige Angaben', () => {
  const values = Calc.compute({ vsmRefluxR: 1.2, vsmDmR: 9, vsmRefluxL: 0.2 });
  const assess = {
    tvt: { unauffällig: 'l', 'Thrombose V. poplitea': 'r' }, vsm: { 'komplette Stamminsuffizienz': 'r', suffizient: 'l' },
    perforans: { keine: 'b' }, oberflaechlich: { Varikose: 'r' }, ceap: { C3: 'r' },
  };
  const text = generate({ values, assess, settings: settings({ venen: true }) });
  assert.match(text, /Tiefes Venensystem links komprimierbar und durchgängig/);
  assert.match(text, /Nicht komprimierbare V\. poplitea mit thrombotischem Material rechts\./);
  assert.match(text, /Komplette Stamminsuffizienz der V\. saphena magna rechts \(Ø 9 mm; Reflux 1,2 s\)\./);
  assert.match(text, /Diagnosen: Thrombose der V\. poplitea rechts\. Komplette Stamminsuffizienz der V\. saphena magna rechts\. Seitenastvarikose rechts\./);
  assert.match(text, /Suffiziente V\. saphena magna links \(Reflux 0,2 s\)\./);
  assert.doesNotMatch(text.split('Diagnosen:')[1], /CEAP/); // CEAP steht im Befund, aber nicht in den Diagnosen
  assert.match(text, /Klinisch CEAP C3 rechts\./);
});

test('Nicht einsehbare Gebiete erscheinen in der Zusammenfassung', () => {
  const text = generate({ values: {}, assess: { carotisSicht: 'eingeschränkt beurteilbar', icaStenose: { 'keine Stenose': 'b' } }, settings: settings({ carotis: true }) });
  assert.match(text, /Carotiden: Carotiden eingeschränkt beurteilbar\./);
  assert.match(text, /Zusammenfassung: Carotiden eingeschränkt beurteilbar\. Darüber hinaus/);
  const hidden = generate({ values: {}, assess: { arterienSicht: 'nicht einsehbar', aSfa: { Verschluss: 'r' } }, settings: settings({ arterien: true }) });
  assert.doesNotMatch(hidden, /femoralis/);
  assert.match(hidden, /Beinarterien nicht einsehbar/);
});

test('Messwertliste statt Klammern und Empfehlung am Ende', () => {
  const values = Calc.compute({ psvICAR: 90, psvICAL: 100, edvICAR: 20 });
  const text = generate({ values, assess: { icaStenose: { 'keine Stenose': 'b' }, empfehlung: ['Kontrolle 12 Monate', 'Risikofaktoren'] }, settings: { ...settings({ carotis: true }), measuresMode: 'liste' } });
  assert.match(text, /^Messwerte:\nCarotiden & Vertebralarterien: PSV ICA re\. 90 cm\/s, li\. 100 cm\/s, EDV ICA re\. 20 cm\/s/);
  assert.equal(blocks(text).at(-1), 'Empfehlung: duplexsonographische Kontrolle in 12 Monaten und konsequente Behandlung der kardiovaskulären Risikofaktoren.');
});

test('Verlaufsvergleich: Messwerte je Seite und Diagnosen', () => {
  const ctx = makeCtx({ settings: settings({ carotis: true }) });
  const text = comparisonText(
    { values: { psvICAR: 310, psvICAL: 85 }, assess: { icaStenose: { hochgradig: 'r' } } },
    { datum: '2025-03-12', values: { psvICAR: 150, psvICAL: 85 }, assess: { icaStenose: { mittelgradig: 'r' } } },
    ctx,
  );
  assert.equal(text, 'Im Vergleich zur Voruntersuchung vom 12.03.2025: PSV A. carotis interna rechts 310 cm/s (zuvor 150 cm/s); neu: Hochgradige ICA-Stenose (70–99 %) rechts; nicht mehr beschrieben: Mittelgradige ICA-Stenose (50–69 %) rechts.');
});

test('„Alles normal“ setzt fehlende Seiten, die Gesamtlage bleibt erhalten', () => {
  const byId = Object.fromEntries(Schema.allFields().map((f) => [f.id, f]));
  assert.deepEqual(Schema.normalValue(byId.icaStenose, undefined), { 'keine Stenose': 'b' });
  assert.deepEqual(Schema.normalValue(byId.icaStenose, { hochgradig: 'r' }), { hochgradig: 'r', 'keine Stenose': 'l' });
  assert.deepEqual(Schema.normalValue(byId.aSfa, { Verschluss: 'b' }), undefined);
  assert.equal(Schema.normalValue(byId.fontaine, undefined), undefined);
  assert.equal(findings(makeCtx({ assess: { bedingungen: ['Adipositas'] }, settings: SETTINGS })).assessed, 0);
});

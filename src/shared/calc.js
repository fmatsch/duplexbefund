// Abgeleitete Messwerte (PSV-Ratio, Knöchel-Arm-Index, Alter).
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.DupCalc = m;
})(typeof self !== 'undefined' ? self : this, function () {
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

  // Alter in vollen Jahren am Untersuchungstag (Datumsangaben als JJJJ-MM-TT)
  function ageYears(birthIso, examIso) {
    const b = String(birthIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const e = String(examIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!b || !e) return undefined;
    let age = Number(e[1]) - Number(b[1]);
    if (e[2] + e[3] < b[2] + b[3]) age -= 1;
    return age >= 0 && age < 130 ? age : undefined;
  }

  // values: eingegebene Messwerte (Zahlen); Links/Rechts-Messungen tragen die Endung L bzw. R
  function compute(values) {
    const v = { ...values };
    const out = {};
    const put = (k, x) => { if (num(x) !== undefined && Number.isFinite(x)) out[k] = x; };

    // Höherer der beiden Armdrücke ist die Bezugsgröße des Knöchel-Arm-Index
    const arms = [v.armSysR, v.armSysL].filter((x) => num(x) !== undefined && x > 0);
    const arm = arms.length ? Math.max(...arms) : undefined;

    for (const side of ['R', 'L']) {
      const psvICA = num(v[`psvICA${side}`]);
      const psvCCA = num(v[`psvCCA${side}`]);
      if (psvICA !== undefined && psvCCA > 0) put(`icaRatio${side}`, psvICA / psvCCA);
      const ankle = num(v[`knoechel${side}`]);
      if (ankle !== undefined && arm !== undefined) put(`abi${side}`, ankle / arm);
    }
    return { ...v, ...out };
  }

  return { ageYears, compute };
});

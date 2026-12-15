/* Moteur de calcul d'échantillonnage — ENSETP
 * Reprend fidèlement les formules du document « Travaux d'échantillonnage » (ENSETP 2025-2026) :
 *   n0 = z²·p·q / e²            n = n0 / [1 + (n0 − 1)/N]
 *   Ph = ΠP(modalités)          Nh = N·Ph          nh = Nh·(n/N)   (arrondi : plus forts restes)
 *   Pst = Σ (Nh/N)·p̂h          V(Pst) = Σ (Nh/N)²·[(Nh−nh)/(Nh−1)]·[p̂h·q̂h/nh]
 * Fonctionne dans le navigateur (window.Engine) et sous Node (module.exports).
 */
(function (root) {
  'use strict';

  /* ---------- Niveau de confiance -> z ---------- */
  const Z_TABLE = { 80: 1.2816, 85: 1.4395, 90: 1.645, 95: 1.96, 98: 2.3263, 99: 2.576, 99.5: 2.807, 99.9: 3.291 };

  function zFromConfidence(conf) {
    if (Z_TABLE[conf] !== undefined) return Z_TABLE[conf];
    // inverse de la loi normale (Acklam) pour un niveau de confiance quelconque
    const pr = 1 - (1 - conf / 100) / 2;
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const pl = 0.02425;
    let q, r;
    if (pr < pl) { q = Math.sqrt(-2 * Math.log(pr)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    if (pr > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - pr)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
    q = pr - 0.5; r = q * q;
    return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
  }

  /* ---------- Étape 4 : taille de l'échantillon (Cochran + population finie) ---------- */
  function sampleSize({ N, z, p, e }) {
    const q = 1 - p;
    const n0 = (z * z * p * q) / (e * e);
    const finite = N && isFinite(N) && N > 0;
    const nRaw = finite ? n0 / (1 + (n0 - 1) / N) : n0;
    let n = Math.ceil(nRaw - 1e-9);
    if (finite && n > N) n = N;
    return { z, p, q, e, n0, n0Ceil: Math.ceil(n0 - 1e-9), correction: finite ? 1 + (n0 - 1) / N : 1, nRaw, n, f: finite ? n / N : null };
  }

  /* ---------- Arrondi : plus forts restes (Hamilton) ---------- */
  function hamilton(values, total, caps) {
    const out = values.map(v => Math.floor(v + 1e-9));
    let rem = total - out.reduce((a, b) => a + b, 0);
    const order = values.map((v, i) => i).sort((i, j) => (values[j] - out[j]) - (values[i] - out[i]) || values[j] - values[i] || i - j);
    let guard = 0;
    while (rem > 0 && guard++ < 1e6) {
      let moved = false;
      for (const i of order) {
        if (rem <= 0) break;
        if (caps && out[i] >= caps[i]) continue;
        out[i]++; rem--; moved = true;
      }
      if (!moved) break;
    }
    return out;
  }

  /* ---------- Variables / strates ---------- */
  // vars = [{name, levels:[{label, count}]}]   (count = effectif dans la population)
  function marginalTable(variable, N, n) {
    const tot = variable.levels.reduce((a, l) => a + l.count, 0) || 1;
    const theo = variable.levels.map(l => l.count / tot * n);
    const kept = hamilton(theo, n, variable.levels.map(l => l.count));
    return variable.levels.map((l, i) => ({ label: l.label, N: l.count, part: l.count / tot, theo: theo[i], kept: kept[i] }));
  }

  // Strates par indépendance proportionnelle : Ph = ΠP(modalités)
  function strataFromIndependence(vars, N) {
    let strata = [{ levels: [], part: 1 }];
    for (const v of vars) {
      const tot = v.levels.reduce((a, l) => a + l.count, 0) || 1;
      const next = [];
      for (const s of strata) for (const l of v.levels) next.push({ levels: s.levels.concat(l.label), part: s.part * l.count / tot });
      strata = next;
    }
    return strata.map((s, i) => ({ id: 'S' + String(i + 1).padStart(2, '0'), levels: s.levels, part: s.part, N: s.part * N }));
  }

  // Strates à partir d'effectifs réels (import) : rows = [{levels:[...], N}]
  function strataFromCounts(rows) {
    const tot = rows.reduce((a, r) => a + r.N, 0) || 1;
    return rows.map((r, i) => ({ id: r.id || 'S' + String(i + 1).padStart(2, '0'), levels: r.levels, N: r.N, part: r.N / tot }));
  }

  /* Allocation proportionnelle :
   *  mode 'hamilton'  : plus forts restes directement sur les strates
   *  mode 'marges'    : plus forts restes + correction pour que chaque variable respecte
   *                     son arrondi marginal (esprit du document : « préserver les sous-totaux marginaux »)
   */
  function allocate(strata, vars, n, mode) {
    const Ntot = strata.reduce((a, s) => a + s.N, 0);
    const theo = strata.map(s => s.N * n / Ntot);
    const caps = strata.map(s => Math.max(0, Math.ceil(s.N - 1e-6)));
    const capsOk = caps.some((c, i) => c < theo[i]) ? caps : null; // plafond Nh uniquement si Nh entiers
    let kept = hamilton(theo, n, capsOk);
    let balanced = null;

    if (mode === 'marges') {
      // cibles marginales (Hamilton par variable)
      const targets = vars.map((v, vi) => {
        const tot = v.levels.map((l, li) => strata.reduce((a, s) => a + (s.levels[vi] === l.label ? s.N : 0), 0));
        const T = tot.reduce((a, b) => a + b, 0) || 1;
        const th = tot.map(x => x / T * n);
        return hamilton(th, n);
      });
      const lvIdx = strata.map(s => s.levels.map((lab, vi) => vars[vi].levels.findIndex(l => l.label === lab)));
      const cur = vars.map((v, vi) => v.levels.map((_, li) => kept.reduce((a, k, h) => a + (lvIdx[h][vi] === li ? k : 0), 0)));
      const dev = () => vars.reduce((a, v, vi) => a + cur[vi].reduce((b, c, li) => b + Math.abs(c - targets[vi][li]), 0), 0);
      const apply = (h, d) => { kept[h] += d; lvIdx[h].forEach((li, vi) => { cur[vi][li] += d; }); };
      let guard = 0;
      while (dev() > 0 && guard++ < 5000) {
        // meilleure paire (donneur h1, receveur h2) : réduit l'écart marginal, puis l'écart aux valeurs théoriques
        let best = null, bestScore = Infinity;
        const d0 = dev();
        for (let a = 0; a < kept.length; a++) {
          if (kept[a] <= 0) continue;
          for (let b = 0; b < kept.length; b++) {
            if (a === b || (capsOk && kept[b] >= caps[b])) continue;
            apply(a, -1); apply(b, +1);
            const d1 = dev();
            apply(a, +1); apply(b, -1);
            if (d1 < d0) {
              const cost = ((kept[a] - 1 - theo[a]) ** 2 + (kept[b] + 1 - theo[b]) ** 2) - ((kept[a] - theo[a]) ** 2 + (kept[b] - theo[b]) ** 2);
              const score = d1 * 1000 + cost;
              if (score < bestScore) { bestScore = score; best = [a, b]; }
            }
          }
        }
        if (!best) break;
        apply(best[0], -1); apply(best[1], +1);
      }
      balanced = dev() === 0;
    }
    return { theo, kept, balanced };
  }

  /* ---------- Contrôles ---------- */
  function sumMarginals(strata, vars, kept) {
    return vars.map((v, vi) => v.levels.map(l => {
      let Nh = 0, nh = 0;
      strata.forEach((s, h) => { if (s.levels[vi] === l.label) { Nh += s.N; nh += kept[h]; } });
      return { label: l.label, N: Nh, n: nh };
    }));
  }

  /* ---------- Étape 6 : tirage aléatoire simple sans remise par strate ---------- */
  function hashSeed(str) {
    let h = 1779033703 ^ String(str).length;
    for (let i = 0; i < String(str).length; i++) { h = Math.imul(h ^ String(str).charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function rng(seed) { // mulberry32
    let a = hashSeed(seed);
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function drawSample(strata, kept, reserve, records, vars, seed) {
    // records : [{...champs, __levels:[...]}] ; renvoie titulaires + réserve par strate
    const R = rng(seed);
    const key = lv => lv.join('\u0001');
    const groups = new Map();
    records.forEach((r, i) => { const k = key(r.__levels); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
    const titulaires = [], suppleants = [], missing = [];
    strata.forEach((s, h) => {
      const idx = (groups.get(key(s.levels)) || []).slice();
      const need = kept[h], extra = Math.min(reserve, Math.max(0, idx.length - need));
      if (idx.length < need) missing.push({ id: s.id, need, have: idx.length });
      const take = Math.min(need + extra, idx.length);
      for (let i = 0; i < take; i++) { const j = i + Math.floor(R() * (idx.length - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      idx.slice(0, Math.min(need, take)).forEach((ri, rank) => titulaires.push({ strate: s.id, rang: rank + 1, rec: ri }));
      idx.slice(need, take).forEach((ri, rank) => suppleants.push({ strate: s.id, rang: rank + 1, rec: ri }));
    });
    return { titulaires, suppleants, missing };
  }

  /* ---------- Étape 7 : estimateur stratifié ---------- */
  function stratifiedEstimate(rows, z) {
    // rows : [{Nh, nh, p}]  (p en proportion 0..1). Strates avec nh=0 ou p manquant : écartées (poids renormalisés)
    const used = rows.filter(r => r.nh > 0 && r.p !== null && !isNaN(r.p));
    const Nu = used.reduce((a, r) => a + r.Nh, 0);
    if (!used.length) return null;
    let P = 0, V = 0;
    for (const r of used) {
      const w = r.Nh / Nu, q = 1 - r.p;
      P += w * r.p;
      const fpc = r.Nh > 1 ? (r.Nh - r.nh) / (r.Nh - 1) : 0;
      V += w * w * fpc * (r.p * q) / r.nh;
    }
    const se = Math.sqrt(V);
    return { P, V, se, low: Math.max(0, P - z * se), high: Math.min(1, P + z * se), z, used: used.length, dropped: rows.length - used.length };
  }

  const Engine = { Z_TABLE, zFromConfidence, sampleSize, hamilton, marginalTable, strataFromIndependence, strataFromCounts, allocate, sumMarginals, drawSample, stratifiedEstimate, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);

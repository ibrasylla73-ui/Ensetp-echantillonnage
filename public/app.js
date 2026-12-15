(function () {
  'use strict';
  const E = window.Engine, IO = window.IO;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (x, d = 2) => Number.isFinite(x) ? x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  const pct = (x, d = 2) => Number.isFinite(x) ? fmt(x * 100, d) + ' %' : '—';
  const parseNum = v => { const x = parseFloat(String(v).replace(/\s| /g, '').replace('%', '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  const MAX_STRATA = 5000, MAX_BALANCE = 250;

  /* ---------- État ---------- */
  const KEY = 'ensetp-echantillonnage-v1', KEY2 = 'ensetp-reglages-v1', KEY3 = 'ensetp-modeles-v1';
  let CFG = Object.assign({ org: 'ENSETP', subtitle: 'plan de sondage stratifié proportionnel', defaults: { conf: 95, p: 50, e: 5, reserve: 2 } }, window.CONFIG || {});
  let MODELS = [];
  function loadCfg() { try { const j = localStorage.getItem(KEY2); if (j) { const c = JSON.parse(j); CFG = Object.assign(CFG, c, { defaults: Object.assign({}, CFG.defaults, c.defaults) }); } const m = localStorage.getItem(KEY3); if (m) MODELS = JSON.parse(m); } catch (e) {} }
  function saveCfg() { try { localStorage.setItem(KEY2, JSON.stringify({ org: CFG.org, subtitle: CFG.subtitle, defaults: CFG.defaults })); localStorage.setItem(KEY3, JSON.stringify(MODELS)); } catch (e) {} }
  function blank() {
    return {
      name: 'Nouveau projet', N: 1000, conf: CFG.defaults.conf, zc: null, p: CFG.defaults.p, e: CFG.defaults.e, nFixed: null,
      vars: [{ name: 'Sexe', levels: [{ label: 'Homme', count: 500 }, { label: 'Femme', count: 500 }] }],
      mode: 'indep', imported: null, alloc: 'hamilton', manual: {}, reference: null,
      seed: CFG.org + '-' + new Date().getFullYear(), reserve: CFG.defaults.reserve, est: {}, presetId: 'new'
    };
  }
  function fromPreset(P) {
    return Object.assign(blank(), {
      name: P.name, N: P.N, conf: P.conf, p: P.p, e: P.e, presetId: P.id,
      vars: JSON.parse(JSON.stringify(P.vars)), mode: 'import',
      imported: P.strata.map(r => ({ id: r.id, levels: r.levels, N: r.N })),
      reference: Object.fromEntries(P.strata.map(r => [r.id, r.doc])), alloc: 'hamilton', seed: 'ENSETP-2025-2026'
    });
  }
  let S = blank(), tab = 'params';
  let T = { reg: null, map: {}, draw: null, msg: '' };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function load() { try { const j = localStorage.getItem(KEY); if (j) S = Object.assign(blank(), JSON.parse(j)); else S = fromPreset(window.PRESETS[0]); } catch (e) { S = fromPreset(window.PRESETS[0]); } }

  /* ---------- Calcul ---------- */
  function compute() {
    const z = S.zc || E.zFromConfidence(S.conf);
    const size = E.sampleSize({ N: S.N, z, p: S.p / 100, e: S.e / 100 });
    const n = S.nFixed ? Math.min(Math.round(S.nFixed), Math.round(S.N)) : size.n;
    const nStrata = S.mode === 'import' && S.imported ? S.imported.length : S.vars.reduce((a, v) => a * Math.max(1, v.levels.length), 1);
    const C = { z, size, n, nStrata, tooMany: nStrata > MAX_STRATA, issues: [] };
    if (C.tooMany) return C;
    C.strata = S.mode === 'import' && S.imported ? E.strataFromCounts(S.imported) : E.strataFromIndependence(S.vars, S.N);
    const useMarges = S.alloc === 'marges' && C.strata.length <= MAX_BALANCE;
    if (S.alloc === 'marges' && !useMarges) C.issues.push('Plus de ' + MAX_BALANCE + ' strates : allocation par plus forts restes simple utilisée.');
    C.al = E.allocate(C.strata, S.vars, n, useMarges ? 'marges' : 'hamilton');
    C.kept = C.strata.map((s, i) => S.manual[s.id] != null ? S.manual[s.id] : C.al.kept[i]);
    C.manualCount = C.strata.filter(s => S.manual[s.id] != null).length;
    C.keptTotal = C.kept.reduce((a, b) => a + b, 0);
    C.Ntot = C.strata.reduce((a, s) => a + s.N, 0);
    C.marg = S.vars.map(v => E.marginalTable(v, C.Ntot, n));
    C.cross = E.sumMarginals(C.strata, S.vars, C.kept);
    C.varSums = S.vars.map(v => v.levels.reduce((a, l) => a + l.count, 0));
    return C;
  }

  /* ---------- Rendu ---------- */
  const TABS = [['params', '1 · Taille de l\'échantillon'], ['pop', '2 · Population'], ['strata', '3 · Strates et allocation'], ['draw', '4 · Tirage'], ['est', '5 · Estimation'], ['export', '6 · Export'], ['settings', '⚙ Réglages']];
  let C = null;

  function render() {
    const a = document.activeElement, id = a && a.id, ss = a && a.selectionStart;
    C = compute();
    $('#preset').innerHTML = window.PRESETS.map(p => `<option value="${p.id}" ${S.presetId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('') + MODELS.map((m, i) => `<option value="m:${i}" ${S.presetId === 'm:' + i ? 'selected' : ''}>Modèle : ${esc(m.name)}</option>`).join('') + `<option value="new" ${S.presetId === 'new' ? 'selected' : ''}>Nouveau projet vide</option>`;
    $('#summary').innerHTML = C.tooMany ? '' :
      `<div class="stat"><span>N</span><b>${fmt(Math.round(C.Ntot ?? S.N), 0)}</b></div><div class="stat"><span>n</span><b>${fmt(C.n, 0)}</b></div><div class="stat"><span>f = n/N</span><b>${pct(C.n / (C.Ntot || S.N))}</b></div><div class="stat"><span>Strates</span><b>${C.nStrata}</b></div><div class="stat"><span>z</span><b>${fmt(C.z, 3)}</b></div>`;
    $('#tabs').innerHTML = TABS.map(([k, l]) => `<button role="tab" data-act="tab" data-k="${k}" aria-selected="${tab === k}">${l}</button>`).join('');
    $('#panel').innerHTML = ({ params: rParams, pop: rPop, strata: rStrata, draw: rDraw, est: rEst, export: rExport, settings: rSettings }[tab])();
    $('#brand-mark').textContent = (CFG.org || '?').trim().charAt(0).toUpperCase(); $('#brand-sub').textContent = CFG.org + ' · ' + CFG.subtitle; document.title = 'Échantillonnage ' + CFG.org;
    if (id) { const el = document.getElementById(id); if (el) { el.focus(); try { if (ss != null) el.setSelectionRange(ss, ss); } catch (e) {} } }
    save();
  }

  function rParams() {
    const s = C.size, N = S.N;
    const confs = [90, 95, 98, 99];
    return `<h2>Taille de l'échantillon</h2>
<p class="lead">Formule de Cochran avec correction pour population finie : n₀ = z²·p·q / e², puis n = n₀ / [1 + (n₀ − 1) / N].</p>
<div class="grid2"><div class="card">
 <h3>Paramètres</h3>
 <div class="fields">
  <label class="f">Nom du projet<input type="text" id="f-name" data-f="name" value="${esc(S.name)}"></label>
  <label class="f">Population N<input type="text" inputmode="decimal" id="f-N" data-f="N" value="${S.N}"></label>
  <label class="f">Niveau de confiance<select id="f-conf" data-f="conf">${confs.map(c => `<option value="${c}" ${!S.zc && S.conf === c ? 'selected' : ''}>${c} %  (z = ${E.Z_TABLE[c]})</option>`).join('')}<option value="custom" ${S.zc ? 'selected' : ''}>Autre (saisir z)</option></select></label>
  ${S.zc ? `<label class="f">Valeur de z<input type="text" inputmode="decimal" id="f-zc" data-f="zc" value="${S.zc}"></label>` : ''}
  <label class="f">Proportion attendue p (%)<input type="text" inputmode="decimal" id="f-p" data-f="p" value="${S.p}"><small>50 % = cas le plus défavorable</small></label>
  <label class="f">Marge d'erreur e (%)<input type="text" inputmode="decimal" id="f-e" data-f="e" value="${S.e}"></label>
  <label class="f">Taille imposée (facultatif)<input type="text" inputmode="numeric" id="f-nFixed" data-f="nFixed" value="${S.nFixed ?? ''}" placeholder="vide = calcul"><small>Ex. 240 pour un taux de 50 %</small></label>
 </div></div>
 <div class="card">
  <h3>Calcul détaillé</h3>
  <div class="calc">
   n₀ = (${fmt(s.z, 4).replace(/0+$/, '').replace(/,$/, '')}² × ${fmt(s.p, 2)} × ${fmt(s.q, 2)}) / ${fmt(s.e, 2)}² = <span class="res">${fmt(s.n0)}</span> → ${fmt(s.n0Ceil, 0)}<br>
   n = ${fmt(s.n0)} / [1 + (${fmt(s.n0)} − 1) / ${fmt(N, 0)}] = ${fmt(s.n0)} / ${fmt(s.correction, 5)} = <span class="res">${fmt(s.nRaw)}</span><br>
   Arrondi à l'entier supérieur : <span class="res">n = ${fmt(s.n, 0)}</span>${S.nFixed ? `<br>Taille imposée retenue : <span class="res">n = ${fmt(C.n, 0)}</span>` : ''}<br>
   f = n / N = ${fmt(C.n, 0)} / ${fmt(N, 0)} = <span class="res">${fmt(C.n / N, 5)}</span> (${pct(C.n / N)})<br>
   Pas de sondage 1/f = ${fmt(N / C.n, 3)}
  </div>
  <div class="big mt">n = ${fmt(C.n, 0)}</div>
  ${s.n >= N ? '<div class="note">L\'échantillon couvre toute la population : un recensement est préférable.</div>' : ''}
 </div></div>`;
  }

  function rPop() {
    const imp = S.mode === 'import';
    return `<h2>Population et variables de stratification</h2>
<p class="lead">Définissez autant de variables et de modalités que nécessaire. Saisissez l'effectif ou la part (%) : l'autre valeur se calcule avec N = ${fmt(S.N, 0)}.</p>
${imp ? `<div class="note">Les effectifs viennent d'un fichier de strates (${S.imported.length} lignes). Ils ne sont plus modifiables ici. <button class="b sm" data-act="to-indep">Revenir à la saisie manuelle</button></div>` : ''}
<div class="vars">${S.vars.map((v, vi) => {
      const sum = C.varSums ? C.varSums[vi] : 0, ok = Math.abs(sum - S.N) < 0.5;
      return `<div class="var"><div class="row" style="justify-content:space-between;margin-bottom:8px"><input type="text" id="vn-${vi}" class="wide" style="font-weight:600" data-f="vname" data-vi="${vi}" value="${esc(v.name)}" ${imp ? 'disabled' : ''}>${imp ? '' : `<button class="b sm ghost" data-act="delvar" data-vi="${vi}" title="Supprimer la variable">Supprimer</button>`}</div>
<table><thead><tr><th>Modalité</th><th class="n">Effectif</th><th class="n">Part %</th>${imp ? '' : '<th></th>'}</tr></thead><tbody>${v.levels.map((l, li) => `<tr><td><input type="text" class="wide" style="width:130px" id="ll-${vi}-${li}" data-f="llabel" data-vi="${vi}" data-li="${li}" value="${esc(l.label)}" ${imp ? 'disabled' : ''}></td>
<td class="n"><input type="text" inputmode="decimal" id="lc-${vi}-${li}" data-f="lcount" data-vi="${vi}" data-li="${li}" value="${l.count}" ${imp ? 'disabled' : ''}></td>
<td class="n"><input type="text" inputmode="decimal" id="lp-${vi}-${li}" data-f="lpct" data-vi="${vi}" data-li="${li}" value="${fmt(l.count / (S.N || 1) * 100).replace(/\s| /g, '').replace(',', '.')}" ${imp ? 'disabled' : ''}></td>
${imp ? '' : `<td><button class="b sm ghost" data-act="dellevel" data-vi="${vi}" data-li="${li}" aria-label="Supprimer la modalité">×</button></td>`}</tr>`).join('')}
<tr class="total"><td>Total</td><td class="n">${fmt(sum, sum % 1 ? 2 : 0)}</td><td class="n">${fmt(sum / (S.N || 1) * 100)}</td>${imp ? '' : '<td></td>'}</tr></tbody></table>
<div class="row mt"><span class="chip ${ok ? 'ok' : 'bad'}">${ok ? 'Total = N' : 'Total ≠ N (' + fmt(sum - S.N) + ')'}</span>${imp ? '' : `<button class="b sm" data-act="addlevel" data-vi="${vi}">+ Modalité</button>`}</div></div>`;
    }).join('')}</div>
${imp ? '' : `<div class="row mt"><button class="b" data-act="addvar">+ Ajouter une variable</button><span class="muted">Strates théoriques : ${C.nStrata}${C.tooMany ? ' (trop nombreuses, maximum ' + MAX_STRATA + ')' : ''}</span></div>`}
<div class="card mt"><h3>Importer des effectifs réels par strate (facultatif)</h3>
<p class="muted" style="margin-top:0">Par défaut, la part d'une strate est le produit des parts de ses modalités (indépendance). Si vous disposez des effectifs réels du registre, importez un fichier CSV ou XLSX : une colonne par variable, plus une colonne « Effectif » (ou « N »). Les variables et leurs modalités sont déduites du fichier.</p>
<div class="row"><input type="file" id="file-strata" accept=".csv,.xlsx,.txt"><button class="b sm" data-act="tpl-strata">Télécharger un modèle CSV</button></div>${T.msg ? `<div class="note ${T.msgOk ? 'ok' : ''}">${esc(T.msg)}</div>` : ''}</div>`;
  }

  function rStrata() {
    if (C.tooMany) return '<div class="note bad">Trop de strates. Réduisez le nombre de variables ou de modalités.</div>';
    const ref = S.reference, V = S.vars;
    let diffs = 0;
    const rows = C.strata.map((s, i) => {
      const k = C.kept[i], r = ref ? ref[s.id] : null, d = r != null && r !== k; if (d) diffs++;
      return `<tr class="${k === 0 ? 'zero' : ''}"><td>${s.id}</td>${s.levels.map(l => `<td>${esc(l)}</td>`).join('')}<td class="n">${fmt(s.part * 100, 3)}</td><td class="n">${fmt(s.N)}</td><td class="n">${fmt(C.al.theo[i])}</td><td class="n"><input type="text" inputmode="numeric" id="nh-${s.id}" data-f="manual" data-id="${s.id}" value="${k}" ${S.manual[s.id] != null ? 'style="border-color:var(--accent)"' : ''}></td>${ref ? `<td class="n ${d ? 'diff' : ''}">${r ?? ''}</td>` : ''}</tr>`;
    }).join('');
    const okTot = C.keptTotal === C.n;
    return `<h2>Strates et allocation proportionnelle</h2>
<p class="lead">nₕ théorique = Nₕ × n / N. Les valeurs entières sont obtenues par la méthode des plus forts restes (Hamilton). Vous pouvez corriger un quota à la main : il est alors surligné et le total est contrôlé.</p>
<div class="card"><div class="fields">
 <label class="f">Mode de calcul des strates<select id="f-mode" data-f="mode"><option value="indep" ${S.mode === 'indep' ? 'selected' : ''}>Produit des parts (indépendance)</option><option value="import" ${S.mode === 'import' ? 'selected' : ''} ${S.imported ? '' : 'disabled'}>Effectifs importés${S.imported ? '' : ' (aucun fichier)'}</option></select></label>
 <label class="f">Arrondi<select id="f-alloc" data-f="alloc"><option value="hamilton" ${S.alloc === 'hamilton' ? 'selected' : ''}>Plus forts restes sur les strates</option><option value="marges" ${S.alloc === 'marges' ? 'selected' : ''}>Plus forts restes + respect des marges</option></select><small>« Respect des marges » ajuste pour que chaque variable retrouve son arrondi propre (tableau 4).</small></label>
</div>
<div class="row mt"><span class="chip ${okTot ? 'ok' : 'bad'}">Σ nₕ = ${fmt(C.keptTotal, 0)} ${okTot ? '= n' : '≠ n = ' + C.n}</span>
${C.al.balanced === true ? '<span class="chip ok">Marges respectées</span>' : ''}${C.al.balanced === false ? '<span class="chip warn">Marges non atteignables</span>' : ''}
${C.manualCount ? `<span class="chip warn">${C.manualCount} quota(s) modifié(s)</span><button class="b sm" data-act="reset-manual">Rétablir le calcul</button>` : ''}
${ref ? `<button class="b sm" data-act="apply-ref">Appliquer les quotas du document</button><span class="chip ${diffs ? 'warn' : 'ok'}">${diffs ? diffs + ' écart(s) avec le document' : 'Identique au document'}</span>` : ''}</div>
${C.issues.map(x => `<div class="note">${esc(x)}</div>`).join('')}</div>
<div class="tablewrap mt" style="max-height:520px;overflow:auto"><table><thead><tr><th>Strate</th>${V.map(v => `<th>${esc(v.name)}</th>`).join('')}<th class="n">Part %</th><th class="n">Pop. Nₕ</th><th class="n">Éch. théor.</th><th class="n">Éch. retenu nₕ</th>${ref ? '<th class="n">Réf. document</th>' : ''}</tr></thead><tbody>${rows}
<tr class="total"><td>Total</td>${V.map(() => '<td></td>').join('')}<td class="n">100</td><td class="n">${fmt(C.Ntot)}</td><td class="n">${fmt(C.n)}</td><td class="n">${fmt(C.keptTotal, 0)}</td>${ref ? `<td class="n">${fmt(Object.values(ref).reduce((a, b) => a + b, 0), 0)}</td>` : ''}</tr></tbody></table></div>
<h2 class="mt">Ventilation par variable</h2>
<p class="lead">Colonne « Éch. retenu » : plus forts restes appliqués à la variable seule (tableau 4 du document). Colonnes « croisé » : somme des quotas de strates ci-dessus.</p>
${S.vars.map((v, vi) => {
      const first = S.vars[0];
      return `<div class="tablewrap mt"><table><thead><tr><th>${esc(v.name)}</th><th class="n">Pop. Nₖ</th><th class="n">Part</th><th class="n">Éch. théor.</th><th class="n">Éch. retenu</th><th class="n">Σ croisé</th>${vi > 0 ? first.levels.map(l => `<th class="n">${esc(l.label)}</th>`).join('') : ''}<th>Contrôle</th></tr></thead><tbody>${C.marg[vi].map((m, li) => {
        const cr = C.cross[vi][li].n, okm = cr === m.kept;
        const byFirst = vi > 0 ? first.levels.map(fl => C.strata.reduce((a, s, h) => a + (s.levels[vi] === m.label && s.levels[0] === fl.label ? C.kept[h] : 0), 0)) : [];
        return `<tr><td>${esc(m.label)}</td><td class="n">${fmt(m.N, m.N % 1 ? 2 : 0)}</td><td class="n">${pct(m.part)}</td><td class="n">${fmt(m.theo)}</td><td class="n">${m.kept}</td><td class="n">${cr}</td>${byFirst.map(x => `<td class="n">${x}</td>`).join('')}<td><span class="chip ${okm ? 'ok' : 'warn'}">${okm ? 'OK' : 'écart ' + (cr - m.kept > 0 ? '+' : '') + (cr - m.kept)}</span></td></tr>`;
      }).join('')}</tbody></table></div>`;
    }).join('')}`;
  }

  /* ---------- Tirage ---------- */
  function autoMap() {
    T.map = {};
    if (!T.reg) return;
    const H = T.reg.headers.map(h => String(h).trim().toLowerCase());
    S.vars.forEach(v => { const i = H.indexOf(v.name.trim().toLowerCase()); T.map[v.name] = i >= 0 ? T.reg.headers[i] : ''; });
    T.idCol = T.reg.headers[0];
  }
  function rDraw() {
    const reg = T.reg, d = T.draw;
    return `<h2>Tirage aléatoire dans chaque strate</h2>
<p class="lead">Tirage aléatoire simple sans remise de nₕ unités dans chaque strate, avec une graine reproductible : la même graine et la même liste redonnent le même échantillon. Des suppléants ordonnés sont tirés dans la même strate.</p>
<div class="card"><h3>Liste nominative (base de sondage)</h3>
<div class="row"><input type="file" id="file-reg" accept=".csv,.xlsx,.txt"><button class="b sm" data-act="tpl-reg">Télécharger un modèle CSV</button></div>
${reg ? `<p class="muted">${fmt(reg.rows.length, 0)} lignes lues. Associez chaque variable de stratification à une colonne :</p>
<div class="fields">${S.vars.map((v, i) => `<label class="f">${esc(v.name)}<select id="map-${i}" data-f="map" data-v="${esc(v.name)}"><option value="">— colonne —</option>${reg.headers.map(h => `<option ${T.map[v.name] === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label>`).join('')}
<label class="f">Colonne d'identifiant<select id="idcol" data-f="idcol">${reg.headers.map(h => `<option ${T.idCol === h ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label></div>` : '<p class="muted">Chargez un fichier CSV ou XLSX avec une ligne par individu et une colonne par variable de stratification.</p>'}
<div class="fields mt"><label class="f">Graine aléatoire<input type="text" id="f-seed" data-f="seed" value="${esc(S.seed)}"></label>
<label class="f">Suppléants par strate<select id="f-reserve" data-f="reserve">${[0, 1, 2, 3].map(k => `<option ${S.reserve === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
<div class="row mt"><button class="b pri" data-act="draw" ${reg ? '' : 'disabled'}>Tirer l'échantillon</button></div>
${T.drawErr ? `<div class="note bad">${esc(T.drawErr)}</div>` : ''}</div>
${d ? `<div class="card"><h3>Résultat</h3><div class="row"><span class="chip ok">${d.titulaires.length} titulaires</span><span class="chip ok">${d.suppleants.length} suppléants</span>${d.excluded ? `<span class="chip warn">${d.excluded} ligne(s) hors strates ignorée(s)</span>` : ''}</div>
${d.missing.length ? `<div class="note bad">Strates avec trop peu d'individus dans la liste : ${d.missing.map(m => `${m.id} (${m.have}/${m.need})`).join(', ')}</div>` : ''}
<div class="tablewrap mt" style="max-height:420px;overflow:auto"><table><thead><tr><th>Strate</th><th class="n">Rang</th><th>Identifiant</th>${S.vars.map(v => `<th>${esc(v.name)}</th>`).join('')}</tr></thead><tbody>${d.titulaires.slice(0, 300).map(t => { const r = d.records[t.rec]; return `<tr><td>${t.strate}</td><td class="n">${t.rang}</td><td>${esc(r.__id)}</td>${r.__levels.map(l => `<td>${esc(l)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
${d.titulaires.length > 300 ? '<p class="muted">Aperçu des 300 premières lignes. Le fichier exporté contient tout.</p>' : ''}</div>` : ''}`;
  }
  function doDraw() {
    T.drawErr = ''; T.draw = null;
    const { headers, rows } = T.reg;
    const miss = S.vars.filter(v => !T.map[v.name]);
    if (miss.length) { T.drawErr = 'Associez une colonne à : ' + miss.map(v => v.name).join(', '); return; }
    const norm = s => String(s).trim().toLowerCase();
    const lookup = S.vars.map(v => new Map(v.levels.map(l => [norm(l.label), l.label])));
    const hi = S.vars.map(v => headers.indexOf(T.map[v.name])), ii = headers.indexOf(T.idCol);
    const records = []; let excluded = 0;
    rows.forEach((r, k) => {
      const lv = hi.map((h, vi) => lookup[vi].get(norm(r[h] ?? '')));
      if (lv.some(x => x === undefined)) { excluded++; return; }
      records.push({ __levels: lv, __id: ii >= 0 && r[ii] !== '' ? r[ii] : 'ligne ' + (k + 2) });
    });
    const out = E.drawSample(C.strata, C.kept, S.reserve, records, S.vars, S.seed);
    T.draw = Object.assign(out, { records, excluded });
  }

  /* ---------- Estimation ---------- */
  function estRows() { return C.strata.map((s, i) => ({ id: s.id, levels: s.levels, Nh: s.N, nh: C.kept[i], y: S.est[s.id] })).filter(r => r.nh > 0); }
  function estCompute() {
    const rows = estRows().map(r => ({ Nh: r.Nh, nh: r.nh, p: r.y === undefined || r.y === '' ? null : Math.min(1, r.y / r.nh) }));
    return E.stratifiedEstimate(rows, C.z);
  }
  function rEst() {
    if (C.tooMany) return '';
    const rows = estRows(), est = estCompute();
    return `<h2>Estimation à partir des réponses</h2>
<p class="lead">Après la collecte, saisissez pour chaque strate le nombre de réponses positives yₕ (par exemple « satisfaits »). L'application calcule P̂st = Σ (Nₕ/N)·p̂ₕ, sa variance et l'intervalle de confiance P̂st ± z·√V.</p>
${est ? `<div class="card"><div class="row"><div><div class="muted">Proportion estimée P̂st</div><div class="big">${pct(est.P)}</div></div><div><div class="muted">Intervalle à ${S.zc ? 'z = ' + S.zc : S.conf + ' %'}</div><div class="big" style="font-size:22px">${pct(est.low)} à ${pct(est.high)}</div></div><div><div class="muted">Erreur type</div><div class="mono">${fmt(est.se * 100, 3)} points</div></div></div>
${est.dropped ? `<div class="note">${est.dropped} strate(s) sans réponse saisie sont écartées : les poids sont recalculés sur les strates renseignées.</div>` : ''}</div>` : '<div class="note">Saisissez au moins une valeur yₕ pour obtenir l\'estimation.</div>'}
<div class="tablewrap mt" style="max-height:520px;overflow:auto"><table><thead><tr><th>Strate</th>${S.vars.map(v => `<th>${esc(v.name)}</th>`).join('')}<th class="n">Nₕ</th><th class="n">nₕ</th><th class="n">yₕ (positifs)</th><th class="n">p̂ₕ</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.id}</td>${r.levels.map(l => `<td>${esc(l)}</td>`).join('')}<td class="n">${fmt(r.Nh)}</td><td class="n">${r.nh}</td><td class="n"><input type="text" inputmode="numeric" id="y-${r.id}" data-f="est" data-id="${r.id}" value="${r.y ?? ''}"></td><td class="n">${r.y === undefined || r.y === '' ? '—' : pct(Math.min(1, r.y / r.nh), 1)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  /* ---------- Export ---------- */
  function rExport() {
    return `<h2>Export et sauvegarde</h2>
<p class="lead">Le classeur Excel contient les paramètres, les strates, les ventilations et, si le tirage a été fait, la liste des titulaires et des suppléants.</p>
<div class="card"><div class="row"><button class="b pri" data-act="xlsx">Télécharger le classeur Excel</button><button class="b" data-act="csv">Strates en CSV</button></div></div>
<div class="card"><h3>Projet</h3><p class="muted" style="margin-top:0">Enregistrez les paramètres dans un fichier pour les partager avec l'équipe, puis rouvrez-les ici.</p><div class="row"><button class="b" data-act="savejson">Enregistrer le projet (.json)</button><input type="file" id="file-proj" accept=".json"></div></div>`;
  }
  function rSettings() {
    const D = CFG.defaults;
    return `<h2>Réglages</h2>
<p class="lead">Ces réglages se modifient ici, sans toucher aux fichiers ni redéployer le site. Ils sont conservés dans ce navigateur. Pour les donner à un collègue, exportez-les, puis qu'il les importe.</p>
<div class="grid2"><div class="card"><h3>Identité de l'application</h3><div class="fields">
 <label class="f">Sigle de l'organisation<input type="text" id="cfg-org" data-f="cfg-org" value="${esc(CFG.org)}"></label>
 <label class="f">Sous-titre<input type="text" id="cfg-sub" data-f="cfg-sub" value="${esc(CFG.subtitle)}"></label></div>
<h3 class="mt">Valeurs par défaut d'un nouveau projet</h3><div class="fields">
 <label class="f">Niveau de confiance<select id="cfg-conf" data-f="cfg-conf">${[90, 95, 98, 99].map(c => `<option value="${c}" ${D.conf === c ? 'selected' : ''}>${c} %</option>`).join('')}</select></label>
 <label class="f">Proportion p (%)<input type="text" inputmode="decimal" id="cfg-p" data-f="cfg-p" value="${D.p}"></label>
 <label class="f">Marge d'erreur e (%)<input type="text" inputmode="decimal" id="cfg-e" data-f="cfg-e" value="${D.e}"></label>
 <label class="f">Suppléants par strate<select id="cfg-res" data-f="cfg-res">${[0, 1, 2, 3].map(k => `<option ${D.reserve === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
<div class="row mt"><button class="b" data-act="export-cfg">Exporter les réglages</button><input type="file" id="file-cfg" accept=".json"></div></div>
<div class="card"><h3>Modèles de projet</h3><p class="muted" style="margin-top:0">Enregistrez le projet en cours (population, variables, strates) pour le retrouver dans la liste en haut de page.</p>
<div class="row"><input type="text" id="model-name" data-f="model-name" placeholder="${esc(S.name)}" style="flex:1"><button class="b pri" data-act="save-model">Enregistrer comme modèle</button></div>
${MODELS.length ? `<div class="tablewrap mt"><table><tbody>${MODELS.map((m, i) => `<tr><td>${esc(m.name)}</td><td class="n"><button class="b sm ghost" data-act="del-model" data-i="${i}">Supprimer</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Aucun modèle enregistré.</p>'}</div></div>`;
  }
  const slug = () => S.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'projet';
  function exportXLSX() {
    const z = C.z, s = C.size;
    const params = [['Paramètre', 'Valeur'], ['Projet', S.name], ['Population N', C.Ntot], ['Niveau de confiance (z)', { v: z, fmt: 'dec' }], ['Proportion p', S.p / 100], ['Marge d\'erreur e', S.e / 100], ['n0 = z²pq/e²', { v: s.n0, fmt: 'dec' }], ['n = n0 / [1+(n0−1)/N] (brut)', { v: s.nRaw, fmt: 'dec' }], ['Taille retenue n', C.n], ['Taux de sondage f = n/N', { v: C.n / C.Ntot, fmt: 'pct' }], ['Graine du tirage', S.seed], ['Suppléants par strate', S.reserve]];
    const V = S.vars.map(v => v.name);
    const strata = [['Strate', ...V, 'Part', 'Pop. Nh', 'Éch. théorique', 'Éch. retenu nh']];
    C.strata.forEach((st, i) => strata.push([st.id, ...st.levels, { v: st.part, fmt: 'pct' }, { v: st.N, fmt: 'dec' }, { v: C.al.theo[i], fmt: 'dec' }, C.kept[i]]));
    strata.push(['Total', ...V.map(() => ''), { v: 1, fmt: 'pct' }, { v: C.Ntot, fmt: 'dec' }, { v: C.n, fmt: 'dec' }, C.keptTotal]);
    const marg = [['Variable', 'Modalité', 'Pop. Nk', 'Part', 'Éch. théorique', 'Éch. retenu', 'Σ croisé']];
    S.vars.forEach((v, vi) => C.marg[vi].forEach((m, li) => marg.push([v.name, m.label, { v: m.N, fmt: 'dec' }, { v: m.part, fmt: 'pct' }, { v: m.theo, fmt: 'dec' }, m.kept, C.cross[vi][li].n])));
    const sheets = [{ name: 'Paramètres', rows: params, widths: [34, 30] }, { name: 'Strates', rows: strata, widths: [9, ...V.map(() => 16), 10, 10, 14, 14] }, { name: 'Ventilation', rows: marg, widths: [18, 18, 10, 10, 14, 12, 10] }];
    if (T.draw) {
      const head = ['Strate', 'Rang', 'Identifiant', ...V];
      const rowsOf = list => [head, ...list.map(t => { const r = T.draw.records[t.rec]; return [t.strate, t.rang, r.__id, ...r.__levels]; })];
      sheets.push({ name: 'Titulaires', rows: rowsOf(T.draw.titulaires), widths: [9, 7, 20, ...V.map(() => 16)] }, { name: 'Suppléants', rows: rowsOf(T.draw.suppleants), widths: [9, 7, 20, ...V.map(() => 16)] });
    }
    const est = estCompute();
    if (est) sheets.push({ name: 'Estimation', rows: [['Indicateur', 'Valeur'], ['P̂st', { v: est.P, fmt: 'pct' }], ['Erreur type', { v: est.se, fmt: 'pct' }], ['Borne basse', { v: est.low, fmt: 'pct' }], ['Borne haute', { v: est.high, fmt: 'pct' }]], widths: [20, 14] });
    IO.download(IO.buildXLSX(sheets), 'echantillon_' + slug() + '.xlsx');
  }

  /* ---------- Importation de strates ---------- */
  function importStrataTable(rows) {
    if (rows.length < 2) throw new Error('Le fichier est vide.');
    const head = rows[0].map(h => String(h).trim());
    let ci = head.findIndex(h => /^(effectif|effectifs|n|nh|pop|population)$/i.test(h));
    if (ci < 0) ci = head.length - 1;
    const vcols = head.map((h, i) => i).filter(i => i !== ci && head[i] !== '' && !/^(strate|id|part)/i.test(head[i]));
    if (!vcols.length) throw new Error('Aucune colonne de variable trouvée.');
    const data = [];
    rows.slice(1).forEach(r => { const N = parseNum(r[ci]); if (N === null) return; data.push({ levels: vcols.map(i => String(r[i] ?? '').trim()), N }); });
    if (!data.length) throw new Error('Aucun effectif numérique trouvé dans la colonne « ' + head[ci] + ' ».');
    const vars = vcols.map((ic, vi) => { const m = new Map(); data.forEach(d => m.set(d.levels[vi], (m.get(d.levels[vi]) || 0) + d.N)); return { name: head[ic], levels: [...m].map(([label, count]) => ({ label, count: Math.round(count * 100) / 100 })) }; });
    S.vars = vars; S.imported = data.map((d, i) => ({ id: 'S' + String(i + 1).padStart(2, '0'), levels: d.levels, N: d.N }));
    S.N = Math.round(data.reduce((a, d) => a + d.N, 0) * 100) / 100; S.mode = 'import'; S.manual = {}; S.reference = null; S.est = {}; S.presetId = 'custom';
    T.draw = null; autoMap();
    return data.length;
  }

  /* ---------- Événements ---------- */
  document.addEventListener('input', ev => {
    const t = ev.target, f = t.dataset && t.dataset.f; if (!f) return;
    const vi = +t.dataset.vi, li = +t.dataset.li;
    switch (f) {
      case 'name': S.name = t.value; save(); return;
      case 'N': { const x = parseNum(t.value); if (x > 0) { S.N = x; } break; }
      case 'conf': if (t.value === 'custom') { S.zc = S.zc || 1.96; } else { S.zc = null; S.conf = +t.value; } break;
      case 'zc': { const x = parseNum(t.value); if (x > 0) S.zc = x; break; }
      case 'p': { const x = parseNum(t.value); if (x > 0 && x < 100) S.p = x; break; }
      case 'e': { const x = parseNum(t.value); if (x > 0 && x < 100) S.e = x; break; }
      case 'nFixed': { const x = parseNum(t.value); S.nFixed = x && x > 0 ? x : null; break; }
      case 'vname': S.vars[vi].name = t.value; T.draw = null; break;
      case 'llabel': S.vars[vi].levels[li].label = t.value; T.draw = null; break;
      case 'lcount': { const x = parseNum(t.value); S.vars[vi].levels[li].count = x === null ? 0 : x; break; }
      case 'lpct': { const x = parseNum(t.value); S.vars[vi].levels[li].count = x === null ? 0 : Math.round(x * S.N) / 100; break; }
      case 'mode': S.mode = t.value; S.manual = {}; break;
      case 'alloc': S.alloc = t.value; S.manual = {}; break;
      case 'manual': { const x = parseNum(t.value); if (t.value.trim() === '') delete S.manual[t.dataset.id]; else if (x !== null && x >= 0) S.manual[t.dataset.id] = Math.round(x); break; }
      case 'seed': S.seed = t.value; save(); return;
      case 'reserve': S.reserve = +t.value; break;
      case 'map': T.map[t.dataset.v] = t.value; return;
      case 'idcol': T.idCol = t.value; return;
      case 'est': { const x = parseNum(t.value); if (t.value.trim() === '' || x === null) delete S.est[t.dataset.id]; else S.est[t.dataset.id] = Math.max(0, x); break; }
      case 'cfg-org': CFG.org = t.value; saveCfg(); break;
      case 'cfg-sub': CFG.subtitle = t.value; saveCfg(); break;
      case 'cfg-conf': CFG.defaults.conf = +t.value; saveCfg(); return;
      case 'cfg-p': { const x = parseNum(t.value); if (x > 0 && x < 100) { CFG.defaults.p = x; saveCfg(); } return; }
      case 'cfg-e': { const x = parseNum(t.value); if (x > 0 && x < 100) { CFG.defaults.e = x; saveCfg(); } return; }
      case 'cfg-res': CFG.defaults.reserve = +t.value; saveCfg(); return;
      case 'model-name': T.modelName = t.value; return;
      default: return;
    }
    if (['N', 'conf', 'vname', 'llabel', 'lcount', 'lpct', 'mode'].includes(f)) { if (f !== 'mode' && S.mode !== 'import') S.manual = {}; }
    if (f === 'N' && S.mode === 'import') { /* N vient du fichier */ }
    render();
  });
  document.addEventListener('change', async ev => {
    const t = ev.target;
    if (t.id === 'preset') {
      const p = window.PRESETS.find(x => x.id === t.value);
      if (t.value.startsWith('m:') && MODELS[+t.value.slice(2)]) { S = Object.assign(blank(), JSON.parse(JSON.stringify(MODELS[+t.value.slice(2)].state)), { presetId: t.value }); } else
      S = p ? fromPreset(p) : blank(); T = { reg: null, map: {}, draw: null, msg: '' }; render(); return;
    }
    try {
      if (t.id === 'file-strata' && t.files[0]) {
        const n = importStrataTable(await IO.readTableFile(t.files[0])); T.msg = n + ' strates importées. Variables déduites : ' + S.vars.map(v => v.name).join(', ') + '.'; T.msgOk = true; render();
      } else if (t.id === 'file-reg' && t.files[0]) {
        const rows = await IO.readTableFile(t.files[0]);
        T.reg = { headers: rows[0].map(h => String(h).trim()), rows: rows.slice(1) }; T.draw = null; autoMap(); render();
      } else if (t.id === 'file-cfg' && t.files[0]) {
        const c = JSON.parse(await t.files[0].text()); CFG = Object.assign(CFG, { org: c.org || CFG.org, subtitle: c.subtitle || CFG.subtitle, defaults: Object.assign({}, CFG.defaults, c.defaults) }); if (Array.isArray(c.models)) MODELS = c.models; saveCfg(); render();
      } else if (t.id === 'file-proj' && t.files[0]) {
        S = Object.assign(blank(), JSON.parse(await t.files[0].text())); T.draw = null; render();
      }
    } catch (e) { T.msg = 'Erreur : ' + e.message; T.msgOk = false; T.drawErr = tab === 'draw' ? e.message : ''; render(); }
  });
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act, vi = +b.dataset.vi, li = +b.dataset.li;
    switch (act) {
      case 'tab': tab = b.dataset.k; break;
      case 'addvar': S.vars.push({ name: 'Variable ' + (S.vars.length + 1), levels: [{ label: 'Modalité 1', count: S.N / 2 }, { label: 'Modalité 2', count: S.N / 2 }] }); S.manual = {}; break;
      case 'delvar': if (S.vars.length > 1) { S.vars.splice(vi, 1); S.manual = {}; } break;
      case 'addlevel': S.vars[vi].levels.push({ label: 'Modalité ' + (S.vars[vi].levels.length + 1), count: 0 }); break;
      case 'dellevel': if (S.vars[vi].levels.length > 1) { S.vars[vi].levels.splice(li, 1); S.manual = {}; } break;
      case 'to-indep': S.mode = 'indep'; S.manual = {}; S.reference = null; break;
      case 'reset-manual': S.manual = {}; break;
      case 'apply-ref': S.manual = Object.assign({}, S.reference); break;
      case 'draw': doDraw(); break;
      case 'save-model': { const nm = (T.modelName || S.name || 'Modèle').trim(); const st = JSON.parse(JSON.stringify(S)); delete st.presetId; MODELS = MODELS.filter(m => m.name !== nm); MODELS.push({ name: nm, state: st }); saveCfg(); T.modelName = ''; break; }
      case 'del-model': MODELS.splice(+b.dataset.i, 1); saveCfg(); break;
      case 'export-cfg': IO.download(JSON.stringify({ org: CFG.org, subtitle: CFG.subtitle, defaults: CFG.defaults, models: MODELS }, null, 1), 'reglages_' + slug() + '.json', 'application/json'); return;
      case 'xlsx': exportXLSX(); return;
      case 'csv': { const rows = [['Strate', ...S.vars.map(v => v.name), 'Part', 'Nh', 'nh theorique', 'nh retenu']]; C.strata.forEach((s, i) => rows.push([s.id, ...s.levels, fmt(s.part * 100, 4), fmt(s.N), fmt(C.al.theo[i]), C.kept[i]])); IO.download(IO.toCSV(rows), 'strates_' + slug() + '.csv', 'text/csv;charset=utf-8'); return; }
      case 'savejson': IO.download(JSON.stringify(S, null, 1), 'projet_' + slug() + '.json', 'application/json'); return;
      case 'tpl-strata': IO.download(IO.toCSV([[...S.vars.map(v => v.name), 'Effectif'], ...S.vars[0].levels.map(l => [l.label, ...S.vars.slice(1).map(v => v.levels[0].label), 0])]), 'modele_strates.csv', 'text/csv;charset=utf-8'); return;
      case 'tpl-reg': IO.download(IO.toCSV([['Matricule', ...S.vars.map(v => v.name)], ['E0001', ...S.vars.map(v => v.levels[0].label)], ['E0002', ...S.vars.map(v => v.levels[v.levels.length - 1].label)]]), 'modele_liste_nominative.csv', 'text/csv;charset=utf-8'); return;
    }
    render();
  });

  loadCfg(); load(); render();
  window.__app = { get S() { return S; }, get C() { return C; }, render, importStrataTable };
})();

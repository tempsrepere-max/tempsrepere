/* Calculateurs TempsRepère : tout se passe dans le navigateur, aucune donnée n'est envoyée ni enregistrée. */
(function (root) {
  'use strict';
  var JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  function err(m) { return { etat: 'erreur', titre: 'Vérifiez votre saisie', lignes: [m] }; }
  function vide(v) { return v == null || String(v).trim() === ''; }
  function hm(v) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(v == null ? '' : v).trim());
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  }
  function nombre(v) {
    var s = String(v == null ? '' : v).trim().replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
  }
  /* "7", "7,5", "7h30", "7:30" -> minutes ; null si illisible */
  function duree(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase().replace(/\s/g, '').replace(',', '.');
    var m = /^(\d{1,3})(?:h|:)(\d{1,2})?$/.exec(s);
    if (m) { var mn = m[2] ? +m[2] : 0; return mn > 59 ? null : +m[1] * 60 + mn; }
    return /^\d{1,3}(\.\d+)?$/.test(s) ? Math.round(Number(s) * 60) : null;
  }
  function f(min) {
    min = Math.round(min);
    var s = min < 0 ? '-' : ''; min = Math.abs(min);
    var h = Math.floor(min / 60), m = min % 60;
    return s + h + ' h' + (m ? ' ' + (m < 10 ? '0' : '') + m : '');
  }
  function virgule(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
  function j(n) { return virgule(n) + (Math.abs(n) >= 2 ? ' jours' : ' jour'); }
  function borne(v, nom, min, max) {
    var n = nombre(v);
    if (n === null) return { e: nom + ' : indiquez un nombre.' };
    if (n < min || n > max) return { e: nom + ' : la valeur doit être comprise entre ' + virgule(min) + ' et ' + virgule(max) + '.' };
    return { n: n };
  }
  function heure(t) {
    var jour = Math.floor(t / 1440); t = ((t % 1440) + 1440) % 1440;
    var h = Math.floor(t / 60), m = t % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + (jour > 0 ? ' le lendemain' : '');
  }

  function reposQuotidien(d) {
    var a = hm(d.fin), b = hm(d.debut);
    if (a === null) return err('Indiquez l’heure de fin de la veille (par exemple 17:30).');
    if (b === null) return err('Indiquez l’heure de début du jour (par exemple 08:00).');
    var mn = borne(d.min, 'Minimum de repos', 0.5, 24); if (mn.e) return err(mn.e);
    if (!d.apresMinuit && a === 0) return err('Vous avez fini à minuit pile : cochez « J’ai fini à minuit ou après ».');
    if (d.apresMinuit && b <= a) return err('L’heure de début doit être après l’heure de fin. Si vous avez fini avant minuit, décochez « J’ai fini à minuit ou après ».');
    var r = d.apresMinuit ? b - a : 1440 - a + b, m = mn.n * 60;
    if (r >= m) return { etat: 'ok', titre: 'Repos respecté : ' + f(r), lignes: ['Le minimum choisi est de ' + f(m) + '. ' + (r === m ? 'Vous avez exactement ce minimum.' : 'Vous avez ' + f(r - m) + ' de plus.')], valeur: r };
    return { etat: 'non', titre: 'Repos insuffisant : ' + f(r), lignes: ['Le minimum choisi est de ' + f(m) + '. Il manque ' + f(m - r) + '.', 'Pour l’atteindre, la reprise ne pouvait pas avoir lieu avant ' + heure((d.apresMinuit ? a : a - 1440) + m) + '.'], valeur: r };
  }

  function reposHebdo(d) {
    var mn = borne(d.min, 'Minimum de repos', 1, 168); if (mn.e) return err(mn.e);
    var s = [], i, x, a, b, k;
    for (i = 0; i < 7; i++) {
      x = d.jours[i] || {};
      if (!x.travaille) continue;
      a = hm(x.debut); b = hm(x.fin);
      if (a === null || b === null) return err('Le ' + JOURS[i] + ' est coché : indiquez son heure de début et son heure de fin, ou décochez-le.');
      if (a === b) return err('Le ' + JOURS[i] + ' : l’heure de début et l’heure de fin sont identiques.');
      s.push({ i: i, a: i * 1440 + a, b: i * 1440 + b + (b < a ? 1440 : 0) });
    }
    var av = vide(d.finAvant) ? null : hm(d.finAvant), ap = vide(d.debutApres) ? null : hm(d.debutApres);
    if (!vide(d.finAvant) && av === null) return err('La fin de service du dimanche précédent est illisible.');
    if (!vide(d.debutApres) && ap === null) return err('La reprise du lundi suivant est illisible.');
    if (!s.length) return err('Cochez au moins un jour travaillé.');
    for (k = 1; k < s.length; k++) if (s[k].a < s[k - 1].b) return err('Les horaires du ' + JOURS[s[k - 1].i] + ' et du ' + JOURS[s[k].i] + ' se chevauchent.');
    var last = s[s.length - 1], debut = av === null ? 0 : av - 1440, fin = ap === null ? 10080 : 10080 + ap;
    if (ap !== null && fin < last.b) return err('La reprise du lundi suivant tombe avant la fin de votre dernière journée.');
    var g = [{ d: s[0].a - debut, c: av !== null, t: 'avant le ' + JOURS[s[0].i] }];
    for (k = 1; k < s.length; k++) g.push({ d: s[k].a - s[k - 1].b, c: true, t: 'entre le ' + JOURS[s[k - 1].i] + ' et le ' + JOURS[s[k].i] });
    g.push({ d: Math.max(0, fin - last.b), c: ap !== null, t: 'après le ' + JOURS[last.i] });
    var p = g.reduce(function (u, v) { return v.d > u.d ? v : u; }), m = mn.n * 60, l = [];
    l.push('Plus longue période de repos : ' + (p.c ? '' : 'au moins ') + f(p.d) + ' (' + p.t + '). Minimum choisi : ' + f(m) + '.');
    if (!p.c || (p.d < m && g.some(function (z) { return !z.c; }))) l.push('Un repos qui touche le bord de la semaine peut être plus long. Si vous travaillez le dimanche précédent ou le lundi suivant, indiquez ces heures pour un résultat exact.');
    if (s.some(function (z) { return z.i === 6; })) l.push('Vous travaillez le dimanche. En principe, le repos hebdomadaire est donné le dimanche, mais des dérogations existent.');
    if (s.length === 7) {
      l.unshift('7 jours travaillés : dans le secteur privé, il est interdit de faire travailler un même salarié plus de six jours par semaine, sauf dérogation.');
      return { etat: 'non', titre: 'À vérifier : 7 jours travaillés', lignes: l, valeur: p.d };
    }
    if (p.d >= m) return { etat: 'ok', titre: 'Repos hebdomadaire respecté : ' + (p.c ? '' : 'au moins ') + f(p.d), lignes: l, valeur: p.d };
    if (g.some(function (z) { return !z.c; })) return { etat: 'averif', titre: 'À vérifier : ' + f(p.d) + ' dans la semaine saisie', lignes: l, valeur: p.d };
    l.push('Il manque ' + f(m - p.d) + '.');
    return { etat: 'non', titre: 'Repos hebdomadaire insuffisant : ' + f(p.d), lignes: l, valeur: p.d };
  }

  function dureeJournee(d) {
    var a = hm(d.debut), b = hm(d.fin);
    if (a === null) return err('Indiquez l’heure de début (par exemple 08:00).');
    if (b === null) return err('Indiquez l’heure de fin (par exemple 17:00).');
    if (a === b) return err('L’heure de début et l’heure de fin sont identiques.');
    var mx = borne(d.max, 'Maximum par jour', 1, 24); if (mx.e) return err(mx.e);
    var se = borne(d.seuilPause, 'Seuil de la pause', 0, 24); if (se.e) return err(se.e);
    var mp = borne(d.minPause, 'Pause minimale', 0, 240); if (mp.e) return err(mp.e);
    var am = vide(d.amplitudeMax) ? null : borne(d.amplitudeMax, 'Amplitude maximale', 1, 24); if (am && am.e) return err(am.e);
    var amp = b - a + (b < a ? 1440 : 0), tot = 0, pmax = 0, k, p, l = [], etat = 'ok';
    for (k = 0; k < (d.pauses || []).length; k++) {
      if (vide(d.pauses[k])) continue;
      p = nombre(d.pauses[k]);
      if (p === null || p < 0) return err('Les pauses s’indiquent en minutes, avec un nombre positif (par exemple 45).');
      tot += p; if (p > pmax) pmax = p;
    }
    if (tot >= amp) return err('Le total des pauses (' + f(tot) + ') atteint ou dépasse la durée de la journée (' + f(amp) + ').');
    var eff = amp - (d.payees ? 0 : tot);
    l.push('Amplitude, du début à la fin : ' + f(amp) + (b < a ? ' (fin le lendemain)' : '') + '. Pauses : ' + f(tot) + (d.payees ? ', comptées comme du travail.' : ', déduites.'));
    if (eff > mx.n * 60) { etat = 'non'; l.push('Vous dépassez de ' + f(eff - mx.n * 60) + ' le maximum choisi de ' + f(mx.n * 60) + ' par jour.'); }
    if (eff >= se.n * 60 && pmax < mp.n) { etat = 'non'; l.push('Dès ' + f(se.n * 60) + ' de travail, une pause d’au moins ' + virgule(mp.n) + ' minutes d’affilée est prévue. Votre plus longue pause fait ' + virgule(pmax) + ' min.'); }
    if (am && amp > am.n * 60) { etat = 'non'; l.push('L’amplitude dépasse le maximum choisi de ' + f(am.n * 60) + '.'); }
    if (etat === 'ok') l.push('Les limites choisies sont respectées.');
    return { etat: etat, titre: 'Durée effective : ' + f(eff), lignes: l, valeur: eff };
  }

  function heuresSup(d) {
    var tot = 0, n = 0, i, v, l = [], etat = 'ok';
    for (i = 0; i < 7; i++) {
      if (vide(d.jours[i])) continue;
      v = duree(d.jours[i]);
      if (v === null) return err('Le ' + JOURS[i] + ' est illisible. Écrivez par exemple 7h30, 7:30 ou 7,5.');
      if (v > 1440) return err('Le ' + JOURS[i] + ' dépasse 24 heures.');
      tot += v; n++;
    }
    if (!n) return err('Indiquez vos heures pour au moins un jour.');
    var c = duree(d.contrat); if (c === null || c <= 0 || c > 4200) return err('Durée du contrat : indiquez un nombre d’heures par semaine, par exemple 35.');
    var s = duree(d.seuil); if (s === null || s <= 0 || s > 4200) return err('Durée légale : indiquez un nombre d’heures par semaine, par exemple 35.');
    var nb = borne(d.nb, 'Heures au premier taux', 0, 60); if (nb.e) return err(nb.e);
    var t1 = borne(d.t1, 'Premier taux', 0, 200); if (t1.e) return err(t1.e);
    var t2 = borne(d.t2, 'Second taux', 0, 200); if (t2.e) return err(t2.e);
    var mx = borne(d.max, 'Maximum par semaine', 1, 168); if (mx.e) return err(mx.e);
    var plus = Math.max(0, tot - c), sup = Math.max(0, tot - s), comp = c < s ? Math.max(0, Math.min(tot, s) - c) : 0;
    var b1 = Math.min(sup, nb.n * 60), b2 = sup - b1;
    l.push('Total de la semaine : ' + f(tot) + '. Contrat : ' + f(c) + '.');
    if (tot < c) l.push('Il reste ' + f(c - tot) + ' pour atteindre la durée du contrat.');
    if (comp) l.push('Entre votre contrat et ' + f(s) + ' : ' + f(comp) + ' (heures complémentaires en cas de temps partiel).');
    if (c < s && tot >= s) { etat = 'averif'; l.push('À temps partiel, les heures complémentaires ne peuvent pas porter la durée de travail à ' + f(s) + '. Vérifiez votre situation.'); }
    if (sup) {
      l.push('Au-delà de ' + f(s) + ' : ' + f(sup) + ', dont ' + f(b1) + ' au taux de ' + virgule(t1.n) + ' % et ' + f(b2) + ' au taux de ' + virgule(t2.n) + ' %.');
      if (c > s) l.push('Votre contrat dépasse déjà ' + f(s) + ' : ' + f(Math.min(tot, c) - s) + ' de ces heures y sont prévues.');
    }
    if (tot > mx.n * 60) { etat = 'non'; l.push('Vous dépassez le maximum choisi de ' + f(mx.n * 60) + ' sur la semaine.'); }
    return { etat: etat, titre: plus ? 'Heures au-delà du contrat : ' + f(plus) : 'Aucune heure au-delà du contrat', lignes: l, valeur: plus, sup: sup, b1: b1, b2: b2, comp: comp };
  }

  function conges(d) {
    function lire(v, nom, oblige) {
      if (vide(v)) return oblige ? { e: nom + ' : indiquez un nombre de jours.' } : { n: 0 };
      var n = nombre(v);
      if (n === null) return { e: nom + ' : indiquez un nombre de jours, par exemple 12' + (d.demi ? ' ou 12,5' : '') + '.' };
      if (n < 0 || n > 366) return { e: nom + ' : la valeur doit être comprise entre 0 et 366.' };
      if (d.demi ? n * 2 % 1 !== 0 : n % 1 !== 0) return { e: nom + (d.demi ? ' : utilisez des jours entiers ou des demi-journées (par exemple 2,5).' : ' : utilisez des jours entiers, ou cochez l’option demi-journées.') };
      return { n: n };
    }
    var a = lire(d.droits, 'Droits', true), r = lire(d.report, 'Report'), p = lire(d.pris, 'Jours pris'), q = lire(d.poses, 'Jours posés');
    var e = a.e || r.e || p.e || q.e; if (e) return err(e);
    var tot = a.n + r.n, s = tot - p.n - q.n;
    var l = ['Droits : ' + j(tot) + (r.n ? ', dont ' + j(r.n) + ' de report' : '') + '. Pris : ' + j(p.n) + '. Posés à venir : ' + j(q.n) + '.'];
    if (s < 0) { l.push('Vous avez compté ' + j(-s) + ' de plus que vos droits. Vérifiez vos chiffres avec votre employeur.'); return { etat: 'non', titre: 'Solde dépassé : ' + j(s), lignes: l, valeur: s }; }
    l.push(s === 0 ? 'Tous vos jours sont pris ou posés.' : 'Sans compter les jours posés à venir, il reste ' + j(tot - p.n) + '.');
    return { etat: 'ok', titre: 'Solde : ' + j(s), lignes: l, valeur: s };
  }

  function paques(an) {
    var a = an % 19, b = Math.floor(an / 100), c = an % 100, dd = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25);
    var h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 19 * l) / 433), mo = Math.floor((h + l - 7 * m + 90) / 25), jo = (h + l - 7 * m + 33 * mo + 19) % 32;
    return Date.UTC(an, mo - 1, jo);
  }
  function feries(an) {
    var p = paques(an), J = 86400000;
    return [Date.UTC(an, 0, 1), p + J, Date.UTC(an, 4, 1), Date.UTC(an, 4, 8), p + 39 * J, p + 50 * J, Date.UTC(an, 6, 14), Date.UTC(an, 7, 15), Date.UTC(an, 10, 1), Date.UTC(an, 10, 11), Date.UTC(an, 11, 25)];
  }
  function date(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), o = new Date(t);
    return +m[1] >= 2000 && +m[1] <= 2100 && o.getUTCMonth() === +m[2] - 1 && o.getUTCDate() === +m[3] ? t : null;
  }
  function absence(d) {
    var a = date(d.du), b = date(d.au);
    if (a === null) return err('Indiquez une première date valide.');
    if (b === null) return err('Indiquez une dernière date valide.');
    if (b < a) return err('La dernière date est avant la première.');
    if ((b - a) / 86400000 > 366) return err('La période dépasse un an.');
    var n = 0, fe = 0, t;
    function compte(x) {
      var w = new Date(x).getUTCDay();
      if (w === 0 || (d.mode === 'ouvres' && w === 6)) return 0;
      return d.feries && feries(new Date(x).getUTCFullYear()).indexOf(x) >= 0 ? -1 : 1;
    }
    for (t = a; t <= b; t += 86400000) { var c = compte(t); if (c > 0) n++; else if (c < 0) fe++; }
    if (d.demiDebut && compte(a) > 0) n -= 0.5;
    if (d.demiFin && compte(b) > 0) n -= 0.5;
    if (n <= 0) return err('Aucun jour à compter sur cette période.');
    return { etat: 'ok', titre: 'Cette absence compte pour ' + j(n), lignes: ['Décompte en jours ' + (d.mode === 'ouvres' ? 'ouvrés (du lundi au vendredi)' : 'ouvrables (du lundi au samedi)') + (d.feries ? ', sans les jours fériés (retirés : ' + fe + ')' : '') + '.'], valeur: n };
  }

  var api = { hm: hm, duree: duree, reposQuotidien: reposQuotidien, reposHebdo: reposHebdo, dureeJournee: dureeJournee, heuresSup: heuresSup, conges: conges, absence: absence, feries: feries };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  var $ = function (id) { return document.getElementById(id); };
  var val = function (id) { return $(id).value; }, chk = function (id) { return $(id).checked; };
  var lire = {
    reposQuotidien: function () { return { fin: val('fin'), debut: val('debut'), apresMinuit: chk('apres'), min: val('min') }; },
    reposHebdo: function () { return { min: val('min'), finAvant: val('finAvant'), debutApres: val('debutApres'), jours: JOURS.map(function (n) { return { travaille: chk('t-' + n), debut: val('d-' + n), fin: val('f-' + n) }; }) }; },
    dureeJournee: function () { return { debut: val('debut'), fin: val('fin'), pauses: [val('p1'), val('p2'), val('p3')], payees: chk('payees'), max: val('max'), seuilPause: val('seuilPause'), minPause: val('minPause'), amplitudeMax: val('amplitudeMax') }; },
    heuresSup: function () { return { jours: JOURS.map(function (n) { return val('h-' + n); }), contrat: val('contrat'), seuil: val('seuil'), nb: val('nb'), t1: val('t1'), t2: val('t2'), max: val('max') }; },
    conges: function () { return { droits: val('droits'), report: val('report'), pris: val('pris'), poses: val('poses'), demi: chk('demi') }; },
    absence: function () { return { du: val('du'), au: val('au'), mode: val('mode'), feries: chk('feries'), demiDebut: chk('demiDebut'), demiFin: chk('demiFin') }; }
  };
  var SIGNE = { ok: '✓ ', non: '✕ ', averif: '! ', erreur: '! ' };
  function montrer(zone, r) {
    zone.className = 'res ' + r.etat; zone.textContent = '';
    var h = document.createElement('p'); h.className = 'res-t'; h.textContent = SIGNE[r.etat] + r.titre; zone.appendChild(h);
    r.lignes.forEach(function (x) { var p = document.createElement('p'); p.textContent = x; zone.appendChild(p); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('form[data-calc]'), function (form) {
    var nom = form.getAttribute('data-calc'), zone = $(form.getAttribute('data-zone')), principal = form.hasAttribute('data-principal'), fait = false;
    function go() {
      var r; try { r = api[nom](lire[nom]()); } catch (e) { r = err('Le calcul n’a pas pu être fait avec ces valeurs.'); }
      montrer(zone, r);
      if (principal && $('cta')) $('cta').hidden = r.etat === 'erreur';
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); fait = true; go(); });
    form.addEventListener('input', function () { if (fait) go(); });
    form.addEventListener('reset', function () { fait = false; zone.className = 'res'; zone.textContent = ''; if (principal && $('cta')) $('cta').hidden = true; });
  });
})(this);

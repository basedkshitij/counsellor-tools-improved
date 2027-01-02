/* Ranking engine shared by showcase/ (learner page) and manager/ (rules).
   It holds no ranking rules itself: rules come from the manager dashboard
   (localStorage key cvRules) or, with none saved, a plain fallback:
   priority universities in hub order. Works in the browser (window.CVRank)
   and in node (module.exports) for tests. */
(function (root) {
  'use strict';
  var PROGS = ['MBA', 'BBA', 'BCA', 'MCA', 'BCom', 'MCom', 'BA', 'MA'];
  // Budget choices (total programme fee). Labels and limits only; which
  // universities go in each band is set on the manager dashboard.
  var BANDS = [
    { id: 'u1', label: 'Under Rs 1 lakh', max: 100000 },
    { id: '1', label: 'Around Rs 1 lakh', max: 115000 },
    { id: '1.5', label: 'Up to Rs 1.5 lakh', max: 150000 },
    { id: '2', label: 'Up to Rs 2 lakh', max: 200000 },
    { id: '2.5', label: 'Up to Rs 2.5 lakh', max: 250000 },
    { id: '3', label: 'Up to Rs 3 lakh', max: 300000 },
    { id: '4', label: 'Up to Rs 4 lakh', max: 400000 },
    { id: 'emi', label: 'Wants EMI', max: null, emi: true }
  ];

  function num(v) { return typeof v === 'number' && v > 0 ? v : 0; }

  // Find the hub fee row for a programme code, preferring the general row
  // ("MBA (all 16 specs)") over variants ("MBA Dual", "BBA + MBA").
  function feeRow(rec, prog) {
    var rows = (rec && rec.fees) || [];
    var re = new RegExp('^(online\\s+)?' + prog + '(?![a-z])', 'i');
    var hits = rows.filter(function (r) {
      return re.test(String(r.p || '')) && !/\+/.test(r.p) && (num(r.after) || num(r.list));
    });
    if (!hits.length) return null;
    var general = hits.filter(function (r) {
      var rest = String(r.p).replace(re, '').trim();
      return rest === '' || rest.charAt(0) === '(' || rest.charAt(0) === ',';
    });
    return (general[0] || hits[0]);
  }

  function emiFrom(text, total) {
    var t = String(text || ''), m, amount, months = null;
    m = t.match(/(\d{1,2})\s*x\s*Rs\s?([\d,]{4,})/i);
    if (m) { months = Number(m[1]); amount = Number(m[2].replace(/,/g, '')); }
    else {
      m = t.match(/EMI[^.;]{0,50}?Rs\s?([\d,]{4,})/i) || t.match(/Rs\s?([\d,]{4,})\s*(?:a month|\/\s*month|per month)/i);
      if (!m) return null;
      amount = Number(m[1].replace(/,/g, ''));
      var mm = t.match(/(\d{1,2})(?:\/\d{1,2})*[- ]months?/i);
      if (mm) months = Number(mm[1]);
    }
    // A figure that large is a plan total, not a monthly instalment.
    if (total && amount > total / 4) return null;
    return { amount: amount, months: months };
  }

  function feeFor(rec, prog) {
    var row = feeRow(rec, prog);
    if (!row) return null;
    var list = num(row.list), after = num(row.after);
    return {
      row: row,
      label: row.p,
      list: list || after,
      total: after || list,
      sem: num(row.sem),
      year: num(row.year),
      emi: emiFrom(row.alt, after || list),
      pct: row.pct || ''
    };
  }

  function offers(rec, prog) { return !!feeFor(rec, prog); }

  function fitOf(total, max, stretch) {
    if (!max) return 'fits';
    if (total <= max) return 'fits';
    if (total <= max * (1 + (stretch || 0))) return 'stretch';
    return 'over';
  }

  // rank(records, rules, {band, prog}) -> [{rec, fee, fit, pinned}]
  function rank(recs, rules, opt) {
    opt = opt || {};
    var prog = opt.prog || 'MBA';
    var byId = {};
    recs.forEach(function (r) { byId[r.id] = r; });
    var band = null;
    var bands = (rules && rules.bands) || BANDS;
    band = bands.filter(function (b) { return b.id === opt.band; })[0] || null;
    var max = band ? band.max : (opt.max || null);
    var stretch = rules && typeof rules.stretch === 'number' ? rules.stretch : 0.1;
    var order;
    if (band && band.order && band.order.length) {
      order = band.order.slice();
    } else {
      order = recs.filter(function (r) { return r.priority; })
        .sort(function (a, b) { return (a.order || 99) - (b.order || 99); })
        .map(function (r) { return r.id; });
    }
    var pins = (rules && rules.pin) || [];
    var out = [], seen = {};
    order.forEach(function (id) {
      var rec = byId[id];
      if (!rec || seen[id]) return;
      var fee = feeFor(rec, prog);
      if (!fee) return;
      seen[id] = 1;
      out.push({ rec: rec, fee: fee, fit: fitOf(fee.total, max, stretch), pinned: pins.indexOf(id) >= 0 });
    });
    var hideOver = !rules || rules.hideOver !== false;
    // With no saved band order, budget decides: what fits first, in hub order.
    if (!(band && band.order && band.order.length)) {
      var w = { fits: 0, stretch: 1, over: 2 };
      out.sort(function (a, b) { return w[a.fit] - w[b.fit]; });
    }
    if (band && band.emi && !(band.order && band.order.length)) {
      out.sort(function (a, b) { return (b.fee.emi ? 1 : 0) - (a.fee.emi ? 1 : 0); });
    }
    if (hideOver) out = out.filter(function (x) { return x.fit !== 'over' || x.pinned; });
    pins.forEach(function (id) {
      if (seen[id] || !byId[id]) return;
      var fee = feeFor(byId[id], prog);
      if (!fee) return;
      seen[id] = 1;
      out.push({ rec: byId[id], fee: fee, fit: fitOf(fee.total, max, stretch), pinned: true });
    });
    // A pinned university that is over budget goes last, as the premium option.
    var pinsOver = out.filter(function (x) { return x.pinned && x.fit === 'over'; });
    out = out.filter(function (x) { return !(x.pinned && x.fit === 'over'); });
    var limit = (rules && rules.showMax) || opt.limit || 4;
    out = out.slice(0, Math.max(1, limit - pinsOver.length)).concat(pinsOver);
    return out;
  }

  // EMI usually starts on the 5th of the month after admission (not confirmed).
  function emiStart(now) {
    var d = now ? new Date(now) : new Date();
    return new Date(d.getFullYear(), d.getMonth() + 1, 5);
  }

  function inr(n) {
    if (!n && n !== 0) return '';
    var s = String(Math.round(n)), last = s.slice(-3), rest = s.slice(0, -3);
    if (rest) last = ',' + last;
    return 'Rs ' + rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + last;
  }
  function lakh(n) {
    if (!n) return '';
    var l = n / 100000;
    return 'Rs ' + (Math.round(l * 100) / 100).toString() + ' lakh';
  }

  // Build plain-language evidence for a learner-facing option. Keep facts in
  // the university record and keep assumptions explicit.
  function verdictValue(rec, key) {
    var verdict = rec && rec.verdict;
    if (!Array.isArray(verdict)) return '';
    var found = verdict.filter(function (v) { return v && v.k === key; })[0];
    return found && found.v ? String(found.v) : '';
  }

  function updatedLabel(rec, now) {
    if (!rec || !rec.updated) return 'research date not recorded';
    var checked = new Date(rec.updated + 'T00:00:00');
    var date = now ? new Date(now) : new Date();
    if (!isFinite(checked.getTime())) return 'research date not confirmed';
    var age = Math.round((date.getTime() - checked.getTime()) / 864e5);
    if (age < 0) return 'research updated ' + rec.updated;
    if (age <= 90) return 'research updated ' + rec.updated;
    return 'research last updated ' + rec.updated + ' - confirm current details';
  }

  function decision(rec, fee, opt) {
    opt = opt || {};
    var max = opt.max || null;
    var fit = fee ? fitOf(fee.total, max, opt.stretch || 0.1) : 'unknown';
    var budget = !max ? 'Budget limit not set'
      : fit === 'fits' ? 'Inside the learner budget'
      : fit === 'stretch' ? 'Close to the learner budget'
      : 'Above the learner budget';

    var reasons = [], priorityReasons = [];
    if (fee) {
      reasons.push(inr(fee.total) + ' total fee');
      if (fee.sem) reasons.push(inr(fee.sem) + ' per semester');
      if (fee.emi) reasons.push(inr(fee.emi.amount) + ' EMI' + (fee.emi.months ? ' for ' + fee.emi.months + ' months' : ''));
    }
    if (rec && rec.naac) reasons.push('NAAC ' + rec.naac);
    if (rec && /^\d+$/.test(String(rec.nirf || '').trim())) reasons.push('NIRF #' + rec.nirf);
    var priorityFit = '';
    if (opt.priority === 'fees') priorityFit = budget;
    if (opt.priority === 'brand') {
      priorityFit = [rec && rec.naac ? 'NAAC ' + rec.naac : '', rec && /^\d+$/.test(String(rec.nirf || '').trim()) ? 'NIRF #' + rec.nirf : '']
        .filter(Boolean).join(' · ') || 'Recognition and ranking details not confirmed';
      var pitch = verdictValue(rec, 'Best pitch for');
      if (pitch) priorityReasons.push(pitch);
    }
    if (opt.priority === 'specialisations') {
      var specialisations = rec && rec.sheet && rec.sheet.specialisation;
      var label = fee && fee.label || '';
      var spec = String(opt.spec || '').trim();
      if (!spec) priorityFit = 'No specialisation entered';
      else if (label.toLowerCase().indexOf(spec.toLowerCase()) >= 0 || String(specialisations || '').toLowerCase().indexOf(spec.toLowerCase()) >= 0) {
        priorityFit = 'Possible match: ' + spec + ' appears in the programme information';
      } else {
        priorityFit = 'Not confirmed: check whether ' + spec + ' is offered in this programme';
      }
      if (specialisations) priorityReasons.push(specialisations);
    }
    if (opt.priority === 'flexibility') {
      var learning = [opt.study, opt.exams].filter(Boolean).join(' ');
      priorityFit = learning ? 'Study and exam details available to review' : 'Study and exam format not confirmed';
    }
    if (opt.priority === 'support') {
      var weakness = verdictValue(rec, 'Weakest point');
      priorityFit = weakness ? 'Review support concern below' : 'Learner support evidence not confirmed';
    }
    if (priorityFit) {
      if (opt.priority === 'brand') priorityReasons.push(priorityFit);
      else priorityReasons.unshift(priorityFit);
    }

    var watch = verdictValue(rec, 'Watch out') || verdictValue(rec, 'Weakest point');
    var pitch = verdictValue(rec, 'Best pitch for');
    return {
      fit: fit,
      budget: budget,
      priorityFit: priorityFit || 'No priority selected',
      reasons: priorityReasons.concat(reasons).filter(function (reason, index, list) { return list.indexOf(reason) === index; }).slice(0, 4),
      best: pitch,
      watch: watch,
      freshness: updatedLabel(rec, opt.now)
    };
  }

  var api = { PROGS: PROGS, BANDS: BANDS, feeRow: feeRow, feeFor: feeFor, emiFrom: emiFrom, offers: offers, fitOf: fitOf, rank: rank, emiStart: emiStart, inr: inr, lakh: lakh, decision: decision };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CVRank = api;
})(this);

// Tests for shared/rank.js. Run: node shared/rank.test.js
const assert = require('assert');
const R = require('./rank.js');
const U = require('../hub/data/universities.json');
let n = 0; const t = (name, fn) => { fn(); n++; };
const amity = U.find(u => u.id === 'amity-university');
t('general MBA row, not dual or BBA+MBA', () => { const f = R.feeFor(amity, 'MBA'); assert.strictEqual(f.total, 207000); assert.ok(!/Dual|\+/.test(f.label)); });
t('EMI is the monthly figure, not the plan total', () => { const f = R.feeFor(amity, 'MBA'); assert.deepStrictEqual(f.emi, { amount: 8906, months: 24 }); });
t('emiFrom ignores totals', () => { assert.strictEqual(R.emiFrom('Annual or EMI route Rs 2,13,750', 207000), null); });
t('emiFrom reads month ranges', () => { assert.deepStrictEqual(R.emiFrom('EMI from Rs 6,517 a month (18/12/6 months)', 156400), { amount: 6517, months: 18 }); });
t('BA does not match MA or BBA', () => { const f = R.feeFor(U.find(u => u.id === 'lovely-professional-university'), 'BA'); assert.ok(/^BA\b/.test(f.label)); });
t('programme a university lacks', () => { assert.strictEqual(R.feeFor(U.find(u => u.id === 'alliance-university'), 'MCA'), null); });
t('fit levels', () => { assert.strictEqual(R.fitOf(100, 100, 0.1), 'fits'); assert.strictEqual(R.fitOf(109, 100, 0.1), 'stretch'); assert.strictEqual(R.fitOf(120, 100, 0.1), 'over'); assert.strictEqual(R.fitOf(999, null, 0.1), 'fits'); });
const rules = { stretch: 0.1, showMax: 3, pin: ['amity-university'], bands: [{ id: 'x', label: 'x', max: 150000, order: ['parul-university', 'uttaranchal-university', 'shoolini-university', 'lovely-professional-university'] }] };
t('band order kept, pinned premium last, limit respected', () => {
  const ids = R.rank(U, rules, { prog: 'MBA', band: 'x' }).map(x => x.rec.id);
  assert.deepStrictEqual(ids, ['parul-university', 'uttaranchal-university', 'amity-university']);
});
t('no rules: priority universities, fits first', () => {
  const r = R.rank(U, null, { prog: 'MBA', band: '1.5', limit: 4 });
  assert.ok(r.length && r.every(x => x.rec.priority));
  assert.strictEqual(r[0].fit, 'fits');
});
t('inr formatting', () => { assert.strictEqual(R.inr(225000), 'Rs 2,25,000'); assert.strictEqual(R.inr(8906), 'Rs 8,906'); assert.strictEqual(R.inr(12345678), 'Rs 1,23,45,678'); });
t('EMI start is the 5th of next month', () => { const d = R.emiStart('2026-12-28T10:00:00'); assert.strictEqual(d.getDate(), 5); assert.strictEqual(d.getMonth(), 0); assert.strictEqual(d.getFullYear(), 2027); });
t('decision separates budget evidence, watch-outs and freshness', () => {
  const amity = U.find(u => u.id === 'amity-university');
  const f = R.feeFor(amity, 'MBA');
  const d = R.decision(amity, f, { max: 200000, now: '2027-01-02', priority: 'brand' });
  assert.strictEqual(d.fit, 'stretch');
  assert.strictEqual(d.budget, 'Close to the learner budget');
  assert.ok(d.reasons.some(x => /NAAC/.test(x)));
  assert.ok(d.reasons[0].startsWith('Learners who want the biggest brand'));
  assert.ok(d.watch);
  assert.strictEqual(d.freshness, 'research updated 2026-12-28');
});
t('decision reports unverified specialisation, flexibility and support rather than guessing', () => {
  const amity = U.find(u => u.id === 'amity-university');
  const f = R.feeFor(amity, 'MBA');
  assert.match(R.decision(amity, f, { priority: 'specialisations', spec: 'Human Resources' }).priorityFit, /^Not confirmed:/);
  assert.ok(R.decision(amity, f, { priority: 'specialisations', spec: 'Human Resources' }).reasons[0].startsWith('Not confirmed:'));
  assert.strictEqual(R.decision(amity, f, { priority: 'flexibility' }).priorityFit, 'Study and exam format not confirmed');
  assert.strictEqual(R.decision({}, f, { priority: 'support' }).priorityFit, 'Learner support evidence not confirmed');
});
console.log('rank.js: ' + n + ' tests passed');

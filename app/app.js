'use strict';
/* My Gym: everything is stored on this phone in localStorage. Weights are kept in kg and lengths in cm. */

// ---------- Exercise library ----------
// kind: bb = barbell (shows plates), w = other weight, bw = bodyweight, time = seconds
const LIB = {
  Chest: ['Bench press|bb', 'Incline bench press|bb', 'Incline Smith machine press', 'Flat dumbbell bench press', 'Incline dumbbell press', 'Machine chest press', 'High to low cable fly', 'Low to high cable fly', 'Cable fly', 'Pec deck', 'Push-up|bw', 'Dip|bw'],
  Back: ['Deadlift|bb', 'Barbell row|bb', 'Pull-up|bw', 'Chin-up|bw', 'Lat pulldown', 'Neutral grip lat pulldown', 'Chest supported row', 'Seated cable row', 'Wide grip seated cable row', 'Dumbbell row', 'T-bar row', 'Back extension|bw'],
  Shoulders: ['Overhead press|bb', 'Shoulder press', 'Dumbbell shoulder press', 'Cable side raise', 'Dumbbell side raise', 'Lateral raise', 'Reverse cable fly', 'Archer pull', 'Front raise', 'Rear delt fly', 'Face pull', 'Shrug'],
  Arms: ['Barbell curl|bb', 'Dumbbell curl', 'Bayesian cable curl', 'Incline dumbbell curl', 'Dumbbell preacher curl', 'Hammer curl', 'Preacher curl', 'Cable curl', 'Wrist curl', 'Reverse wrist curl', 'Cable pushdown', 'Overhead cable extension', 'Cable skull crusher', 'Triceps pushdown', 'Overhead triceps extension', 'Skull crusher', 'Close-grip bench press|bb'],
  Legs: ['Squat|bb', 'Front squat|bb', 'Romanian deadlift|bb', 'Leg press', 'Hack squat', 'Bulgarian split squat', 'Walking lunge', 'Leg extension', 'Lying leg curl', 'Seated leg curl', 'Leg curl', 'Hip thrust|bb', 'Standing calf raise', 'Seated calf raise'],
  Core: ['Plank|time', 'Hanging knee raise|bw', 'Hanging leg raise|bw', 'Rope crunch', 'Woodchopper', 'Cable crunch', 'Crunch|bw', 'Russian twist', 'Ab wheel|bw'],
};
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const BUILTIN = Object.entries(LIB).flatMap(([group, xs]) => xs.map(x => {
  const [name, kind = 'w'] = x.split('|'); return { id: slug(name), name, group, kind };
}));
// [exercise id, sets, 'low-high' reps or 'max', optional extras: note, ss (superset id)]
const plan = (name, hue, ...xs) => ({ id: uid(), name, hue, items: xs.map(([ex, sets, reps, extra]) => ({ ex, sets, ...parseReps(reps), ...extra })) });
function parseReps(t) { // '6-10' is a range, '12' a single target, 'max' as many as possible; undefined while half typed
  const m = String(t).trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if (!m) return /^(max)?$/i.test(String(t).trim()) ? { reps: null, min: null } : undefined;
  return m[2] ? (+m[1] > 0 && +m[1] < +m[2] ? { reps: +m[2], min: +m[1] } : undefined) : +m[1] ? { reps: +m[1], min: null } : undefined;
}
const repText = i => i.reps ? (i.min ? i.min + '-' : '') + i.reps : 'max';

// ---------- State ----------
const KEY = 'my-gym';
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
// Monday to Sunday: Push, Pull, Legs, Push, Pull, Legs, rest. Matched by name so it also fits data saved before schedules existed.
function defaultSchedule(routines) {
  const find = names => names.map(n => routines.find(r => String(r.name).trim().toLowerCase() === n)?.id).filter(Boolean);
  const six = find(['push a', 'pull a', 'legs a', 'push b', 'pull b', 'legs b']), three = find(['push', 'pull', 'legs']);
  const order = six.length === 6 ? six : three;
  return { mode: 'week', order, days: six.length === 6 ? [...six, null] : three.length === 3 ? [...three, ...three, null] : Array(7).fill(null) };
}
// The 7 week cycle starts on the coming Monday (or today, if today is Monday).
function nextMonday() { const d = new Date(); d.setDate(d.getDate() + (8 - (d.getDay() || 7)) % 7); return dkey(d); }
const blank = () => withSchedule({
  v: 1, settings: { unit: 'kg', rest: 90, kcal: null, protein: null, lastBackup: null },
  custom: [], workouts: [], active: null, timer: null, body: [], food: {}, cycle: nextMonday(),
  routines: [
    plan('Push A', 0, ['incline-smith-machine-press', 3, '6-10'], ['overhead-cable-extension', 3, '10-12'], ['high-to-low-cable-fly', 3, '10-14'], ['cable-side-raise', 4, '8-12']),
    plan('Pull A', 1, ['neutral-grip-lat-pulldown', 4, '8-10'], ['bayesian-cable-curl', 3, '10-12'], ['chest-supported-row', 3, '10-12'], ['reverse-cable-fly', 3, '12-15'], ['dumbbell-preacher-curl', 3, '10-12']),
    plan('Legs A', 2, ['shoulder-press', 2, '6-10'], ['hack-squat', 3, '8-10'], ['romanian-deadlift', 2, '10-12'], ['lying-leg-curl', 2, '10-12'], ['leg-extension', 3, '10-14'], ['seated-calf-raise', 3, '10-14'], ['hanging-knee-raise', 3, 'max'], ['woodchopper', 2, '10-12', { note: 'per side' }]),
    plan('Push B', 0, ['flat-dumbbell-bench-press', 3, '6-10'], ['cable-pushdown', 3, '10-12'], ['cable-skull-crusher', 3, '10-12'], ['low-to-high-cable-fly', 3, '12-14'], ['dumbbell-side-raise', 4, '10-14']),
    plan('Pull B', 1, ['lat-pulldown', 3, '10-12'], ['incline-dumbbell-curl', 3, '8-12'], ['wide-grip-seated-cable-row', 3, '10-12'], ['hammer-curl', 2, '10-12'], ['archer-pull', 3, '12-15'], ['wrist-curl', 2, '14-16', { ss: 'a' }], ['reverse-wrist-curl', 2, '14-16', { ss: 'a' }]),
    plan('Legs B', 2, ['shoulder-press', 2, '6-10'], ['seated-leg-curl', 4, '10-12'], ['bulgarian-split-squat', 2, '8-10', { note: 'per leg' }], ['leg-extension', 2, '10-12'], ['standing-calf-raise', 3, '12-14'], ['rope-crunch', 3, '10-12'], ['woodchopper', 2, '10-12', { note: 'per side' }]),
  ],
});
// Each routine keeps its own plate colour, so deleting one never recolours the others.
const freeHue = rs => { const used = rs.map(r => r.hue); return [0, 1, 2, 3, 4].find(h => !used.includes(h)) ?? rs.length % 5; };
function withSchedule(d) {
  d.routines.forEach(r => { if (!Number.isInteger(r.hue) || r.hue < 0) r.hue = freeHue(d.routines); });
  const c = d.schedule, ok = c && ['week', 'rotate'].includes(c.mode) && Array.isArray(c.order) && Array.isArray(c.days) && c.days.length === 7;
  return ok ? d : { ...d, schedule: defaultSchedule(d.routines) };
}
function normalise(d) {
  const b = blank(), arr = x => Array.isArray(x);
  if (!d || typeof d !== 'object' || !arr(d.workouts) || !arr(d.routines)) throw new Error('not a My Gym backup');
  const okItems = w => w && arr(w.items) && w.items.every(i => i && typeof i.ex === 'string');
  const okLog = w => okItems(w) && w.items.every(i => arr(i.sets));
  if (!d.workouts.every(okLog) || !d.routines.every(okItems) || (d.active && !okLog(d.active))) throw new Error('damaged backup');
  return withSchedule({
    ...b, schedule: null, cycle: null, ...d, settings: { ...b.settings, ...d.settings },
    custom: arr(d.custom) ? d.custom : [], body: arr(d.body) ? d.body : [],
    food: d.food && typeof d.food === 'object' && Object.values(d.food).every(arr) ? d.food : {},
  });
}
let S, loadFailed = false;
function load() {
  const raw = localStorage.getItem(KEY);
  try { S = raw ? normalise(JSON.parse(raw)) : blank(); }
  catch { localStorage.setItem(KEY + '-damaged', raw); loadFailed = true; S = blank(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { toast('Could not save: phone storage is full. Export a backup now.'); }
}
load();
let ui = { tab: 'train', prog: 'dash', range: 30, month: today().slice(0, 7), day: null, open: null, ex: null, metric: 'top', body: 'w', date: today(), editing: null };

// ---------- Helpers ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const exOf = id => S.custom.find(e => e.id === id) || BUILTIN.find(e => e.id === id) || { id, name: 'Deleted exercise', group: '', kind: 'w' };
const allEx = () => [...S.custom, ...BUILTIN];
function dkey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function today() { return dkey(new Date()); }
const fromKey = k => new Date(k + 'T12:00');
const fdate = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString(undefined, o);
const longDate = t => fdate(t, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const LB = 0.45359237, isLb = () => S.settings.unit === 'lb';
const round = (n, p = 2) => +n.toFixed(p);
const wOut = kg => kg == null ? '' : round(isLb() ? kg / LB : kg);
const wIn = v => v == null ? null : isLb() ? v * LB : v;
const lOut = cm => cm == null ? '' : round(isLb() ? cm / 2.54 : cm, 1);
const lIn = v => v == null ? null : isLb() ? v * 2.54 : v;
const lUnit = () => isLb() ? 'in' : 'cm';
// Accepts "62,5" as well as "62.5". Returns null for anything that is not a number of 0 or more.
function num(v) { const t = String(v).trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) && n >= 0 ? n : null; }
const int = v => { const n = num(v); return n == null ? null : Math.round(n); };
const nfmt = n => Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
const clock = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const repsWord = k => k === 'time' ? 'sec' : 'reps';
const setText = (s, kind) => kind === 'time' ? `${s.r} sec` + (s.w ? ` +${wOut(s.w)}` : '') : kind === 'bw' ? `${s.r}` + (s.w ? ` +${wOut(s.w)}` : '') : `${wOut(s.w || 0)}×${s.r}`;
const e1rm = s => s.w && s.r > 0 && s.r <= 12 ? (s.r === 1 ? s.w : s.w * (1 + s.r / 30)) : 0;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sorted = () => [...S.workouts].sort((a, b) => b.start - a.start);

// ---------- Progressive overload ----------
// One score per set, so more weight or more reps both count as progress (Epley formula).
const score = (s, kind) => kind === 'time' || !s.w ? s.r : s.r === 1 ? s.w : s.w * (1 + s.r / 30);
const bestSet = (sets, kind) => sets.reduce((b, s) => !b || (s.w > 0) > (b.w > 0) || ((s.w > 0) === (b.w > 0) && score(s, kind) > score(b, kind)) ? s : b, null);
// Percent change between two best sets, or null when they cannot be compared (one with weight, one without).
function change(a, b, kind) {
  if (!a || !b || (kind !== 'time' && (a.w > 0) !== (b.w > 0))) return null;
  const x = score(a, kind); return x ? (score(b, kind) / x - 1) * 100 : null;
}
const pct = c => c == null ? '' : Math.abs(c) < .05 ? '<span class="chg dim">= Same</span>' : `<span class="chg ${c > 0 ? 'good' : 'bad'}">${c > 0 ? '▲ +' : '▼ −'}${nfmt(Math.abs(c))}%</span>`;
const setFull = (s, kind) => kind === 'time' ? setText(s, kind) : kind === 'bw' ? `${s.r} reps` + (s.w ? ` +${nfmt(wOut(s.w))} ${S.settings.unit}` : '') : `${nfmt(wOut(s.w || 0))} ${S.settings.unit} × ${s.r}`;

// ---------- Schedule ----------
const rById = id => S.routines.find(r => r.id === id) || null;
const rName = r => r ? r.name || 'Untitled routine' : 'Rest';
const routineOf = w => rById(w.routine) || S.routines.find(r => r.name && r.name === w.name) || null;
const dayName = w => w.routine ? `${w.name} day` : w.name;
const onDay = k => S.workouts.filter(w => dkey(new Date(w.start)) === k).sort((a, b) => a.start - b.start);
const nextInOrder = () => {
  const order = S.schedule.order.filter(rById); if (!order.length) return null;
  const last = sorted().map(routineOf).find(r => r && order.includes(r.id));
  return rById(order[last ? (order.indexOf(last.id) + 1) % order.length : 0]);
};
const HUES = [['#993556', '#fff'], ['#534ab7', '#fff'], ['#0f6e56', '#fff'], ['#854f0b', '#fff'], ['#185fa5', '#fff']];
const paint = r => { const [a, b] = r ? HUES[r.hue % 5] : ['#625c9c', '#fff']; return `style="--day:${a};--on:${b}"`; };
const kg = v => `${nfmt(Math.round(Number(wOut(v))))} ${S.settings.unit}`;
const lastLike = (r, before = Infinity) => r && sorted().find(w => w.start < before && routineOf(w)?.id === r.id);
const monday = (t = new Date()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const weekDays = () => [...Array(7)].map((_, i) => { const d = monday(); d.setDate(d.getDate() + i); return d; });
// Which week of the 7 week cycle a day falls in; week 7 is the deload. Null before the start date or when the cycle is off.
function cycleWeek(t = new Date()) {
  if (!/^\d{4}-\d\d-\d\d$/.test(S.cycle || '')) return null;
  const n = Math.round((monday(t) - monday(fromKey(S.cycle))) / (7 * 864e5)); return n < 0 ? null : n % 7 + 1;
}
const isDeload = () => cycleWeek() === 7;
const planned = () => S.schedule.mode === 'week' ? S.schedule.days.filter(rById).length : 0;
// Weeks in a row with at least three training days (or fewer if the schedule has fewer). The current week only adds, it never ends the run early.
function streak() {
  const goal = Math.min(3, planned() || 3), hits = {}, keys = [...new Set(S.workouts.map(w => dkey(new Date(w.start))))].sort(), now = dkey(monday());
  for (const k of keys) { const m = dkey(monday(fromKey(k))); hits[m] = (hits[m] || 0) + 1; }
  let n = 0, best = 0;
  if (keys.length) for (const d = monday(fromKey(keys[0])); dkey(d) <= now; d.setDate(d.getDate() + 7)) { const k = dkey(d); n = hits[k] >= goal ? n + 1 : k === now ? n : 0; best = Math.max(best, n); }
  return { n, best, goal };
}
function weekBar(fresh) {
  const now = today();
  return `<div class="wkb">${weekDays().map(d => {
    const k = dkey(d), ws = onDay(k), w = ws[ws.length - 1], p = planFor(d), day = d.toLocaleDateString(undefined, { weekday: 'short' }), l = w ? w.name : p ? rName(p) : 'Rest';
    return `<div class="${w ? 'on' : p ? '' : 'rest'} ${k === now ? 'now' : ''} ${fresh && w && k === now ? 'new' : ''}" ${paint(w ? routineOf(w) : p)}><span>${day}</span><div class="dot" role="img" aria-label="${w ? 'done' : p ? (k < now ? 'missed' : 'to do') : 'nothing planned'}">${w ? I('tick') : p ? '' : I('moon')}</div><span>${esc(l)}</span></div>`;
  }).join('')}</div>`;
}

// ---------- XP, levels and badges ----------
// All worked out from the training log, so correcting or deleting a workout corrects the XP too.
const XP_SET = 10, XP_BEAT = 50, XP_MAX_SETS = 30;
function xpFor(items, prevOf) {
  const by = new Map(); for (const i of items) by.set(i.ex, [...(by.get(i.ex) || []), ...i.sets]);
  let sets = 0; const beats = [];
  for (const [ex, now] of by) { sets += now.length; const old = prevOf(ex), k = exOf(ex).kind; if (now.length && old?.length && change(bestSet(old, k), bestSet(now, k), k) > .05) beats.push(ex); }
  return { sets, beats, xp: Math.min(sets, XP_MAX_SETS) * XP_SET + beats.length * XP_BEAT };
}
function xpLog() {
  const last = {}, by = {}; let total = 0;
  for (const w of sorted().reverse()) { const r = by[w.id] = xpFor(w.items, ex => w.deload ? null : last[ex]); total += r.xp; if (!w.deload) for (const i of w.items) last[i.ex] = i.sets; }
  return { total, by };
}
const liveXp = () => xpFor(S.active.items.map(i => ({ ex: i.ex, sets: i.sets.filter(x => x.done) })), S.active.deload ? () => null : lastSets);
function levelOf(total) { let level = 1, need = 250; while (total >= need) { total -= need; level++; need = Math.min(1000, level * 250); } return { level, have: total, need }; }
const xpBar = (l, id = '') => `<div class="row sm"><span class="grow num">${l.have.toLocaleString()} / ${l.need.toLocaleString()} XP</span><span>Level ${l.level + 1}</span></div><div class="xp"><i ${id} style="width:${l.have / l.need * 100}%"></i></div>`;
function badges() { // grouped in families; each family runs from easiest to hardest
  const n = S.workouts.length, st = streak().best, u = S.settings.unit, fam = (icon, steps, have, name, unit) => steps.map(x => ({ icon, name: name(x), got: have >= x - 1e-6, part: Math.min(1, have / x), left: `${nfmt(round(x - have))} ${unit(round(x - have))} to go` }));
  const ids = [...new Set(S.workouts.filter(w => !w.deload).flatMap(w => w.items.map(i => i.ex)))].filter(isMain);
  return [fam('star', [1, 10, 25, 50, 100, 200, 365], n, x => x === 1 ? 'First workout' : `${x} workouts`, x => x === 1 ? 'workout' : 'workouts'), fam('flame', [2, 4, 8, 12, 26, 52], st, x => `${x} week streak`, x => x === 1 ? 'week' : 'weeks'),
    ...ids.map(ex => fam('trophy', steps(ex), Number(wOut(Math.max(...sessions(ex).flatMap(x => x.sets).map(x => x.w || 0)))), x => `${x} ${u} ${exOf(ex).name.toLowerCase()}`, () => u))];
}
const badgeCard = b => `<div class="badge ${b.got ? 'got' : ''}"><div class="med">${I(b.icon)}</div><b>${esc(b.name)}</b>${b.got ? '<span class="dim">Earned</span>' : `<span class="dim">${b.left}</span><div class="meter"><i style="width:${b.part * 100}%"></i></div>`}</div>`;
function viewBadges() {
  const all = badges(), got = all.flatMap((f, i) => i < 2 ? f.filter(b => b.got) : f.filter(b => b.got).slice(-1)), next = all.map(f => f.find(b => !b.got)).filter(Boolean).sort((a, b) => b.part - a.part);
  return `<h2 style="margin-top:14px">Next up</h2><div class="badges">${next.map(badgeCard).join('')}</div>${got.length ? `<h2>Earned</h2><div class="badges">${got.map(badgeCard).join('')}</div>` : ''}`;
}
const confetti = () => `<div class="conf" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${['#fac775', '#f0997b', '#9fe1cb', '#cecbf6', '#ed93b1'][i % 5]};animation-delay:${(i * 7 % 10) / 14}s"></i>`).join('')}</div>`;
const MILES = { kg: [40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300], lb: [95, 135, 185, 225, 275, 315, 365, 405, 455, 495, 545, 585, 635] };
// Machine, cable and dumbbell lifts that also earn weight badges, with smaller steps than a barbell.
const MAIN = new Set(['incline-smith-machine-press', 'flat-dumbbell-bench-press', 'incline-dumbbell-press', 'shoulder-press', 'neutral-grip-lat-pulldown', 'lat-pulldown', 'chest-supported-row', 'hack-squat', 'leg-press']);
const STEPS = { kg: [10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 80, 100, 120, 140, 160, 180, 200, 250, 300], lb: [25, 35, 45, 55, 65, 75, 90, 110, 135, 155, 185, 225, 275, 315, 365, 405, 455, 545, 635] };
const isMain = ex => exOf(ex).kind === 'bb' || MAIN.has(ex);
const steps = ex => (exOf(ex).kind === 'bb' ? MILES : STEPS)[S.settings.unit];
function milestones() { // main lifts, nearest to their next big number first
  const ids = [...new Set(S.workouts.filter(w => !w.deload).flatMap(w => w.items.map(i => i.ex)))].filter(isMain);
  return ids.flatMap(ex => {
    const top = Number(wOut(Math.max(...sessions(ex).flatMap(x => x.sets).map(x => x.w || 0)))), ms = steps(ex), i = ms.findIndex(m => m > top + 1e-6);
    if (!top || i < 0) return []; const from = ms[i - 1] || 0;
    return [{ name: exOf(ex).name, top, goal: ms[i], left: round(ms[i] - top), part: (top - from) / (ms[i] - from) }];
  }).sort((a, b) => a.left / a.goal - b.left / b.goal);
}
const mileRow = m => `<div><div class="row"><span class="grow"><span class="lift">${esc(m.name)}</span><br><span class="sm dim num">Best ${nfmt(m.top)} ${S.settings.unit}</span></span><span class="fig goalnum">${nfmt(m.goal)} ${S.settings.unit}</span></div><div class="meter"><i style="width:${m.part * 100}%"></i></div><p class="sm" style="margin-top:6px">${nfmt(m.left)} ${S.settings.unit} to go</p></div>`;
const planFor = d => S.schedule.mode === 'week' ? rById(S.schedule.days[(d.getDay() + 6) % 7]) : dkey(d) === today() ? nextInOrder() : null;

const P = {
  dumb: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12', chart: 'M4 19h16M5 15l4-5 4 3 6-8', food: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 21V3c-3 1-4 5-4 9h4',
  body: 'M5 4h14v16H5zM9 9a4 4 0 0 1 6 0zM12 9l1-2', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', tick: 'M5 12l5 5 9-10',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3 2-4 1 1 1.5 2 2 2 1-3 0-6 2-9z', trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4M12 14v5M8 20h8', target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01', star: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.200L12 16.9 6.4 20l1.3-6.200L3 9.500l6.3-.7z', moon: 'M19 14A8 8 0 0 1 10 5a8 8 0 1 0 9 9z',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', dots: 'M5 12h.01M12 12h.01M19 12h.01', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
};
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const iconBtn = (icon, label, action, data = '') => `<button class="icon" aria-label="${esc(label)}" data-a="${action}" ${data}>${I(icon)}</button>`;

let toastT, undoFn;
function toast(msg, undo) {
  const t = $('#toast'); undoFn = undo;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-a="undo">Undo</button>' : ''}`;
  // A modal dialog covers the page, so the toast has to live inside whichever one is open.
  ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(t);
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 6000 : 3500);
}
const rescueToast = d => { if (d.contains($('#toast'))) document.body.append($('#toast')); };
function sheet(html, id = 'sheet', cls = '') {
  const d = $('#' + id); d.className = cls; rescueToast(d); d.innerHTML = html;
  if (!d.open) { d.showModal(); d.scrollTop = 0; }

}
const closeSheet = (id = 'sheet') => $('#' + id).close();
let confirmFn;
function ask(title, body, yes, fn, danger) {
  confirmFn = fn;
  sheet(`<div class="stack"><h3>${esc(title)}</h3><p class="dim">${esc(body)}</p><div class="grid2"><button data-a="close" data-id="confirm">Cancel</button><button class="${danger ? 'bad' : 'pri'}" data-a="yes">${esc(yes)}</button></div></div>`, 'confirm');
}
const sheetHead = (title, id = 'sheet') => `<div class="row top"><h1 class="grow">${esc(title)}</h1>${iconBtn('x', 'Close', 'close', `data-id="${id}"`)}</div>`;
const header = (title, sub = '') => `<div class="row top"><div class="grow"><h1>${esc(title)}</h1>${sub ? `<p class="dim">${esc(sub)}</p>` : ''}</div>${iconBtn('gear', 'Settings', 'settings')}</div>`;
const seg = (items, cur, action) => `<div class="seg">${items.map(([k, l]) => `<button data-a="${action}" data-k="${k}" aria-pressed="${k === cur}">${esc(l)}</button>`).join('')}</div>`;

// ---------- Render ----------
function render() {
  const tabs = [['train', 'Train', 'dumb'], ['progress', 'Progress', 'chart'], ['food', 'Food', 'food'], ['body', 'Body', 'body']];
  $('#nav').innerHTML = tabs.map(([k, l, i]) => `<button data-a="tab" data-k="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${I(i)}${l}</button>`).join('');
  $('#main').innerHTML = { train: S.active ? viewActive : viewHome, progress: viewProgress, food: viewFood, body: viewBody }[ui.tab]();
  const hero = $('#main .hero'), color = getComputedStyle(hero || document.body);
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = color.backgroundColor);
  tick(); wake();
}
const commit = () => { save(); render(); };

function viewHome() {
  const now = new Date(), done = onDay(today()), week = S.schedule.mode === 'week', r = week || !done.length ? planFor(now) : null;
  const tom = new Date(now); tom.setDate(now.getDate() + 1);
  const next = week ? planFor(tom) : nextInOrder(), day = x => x ? `${rName(x)} day` : 'rest day', nextLine = week ? `Tomorrow: ${day(next)}` : next ? `Next up: ${day(next)}` : '';
  const stale = S.workouts.length >= 5 && (!S.settings.lastBackup || Date.now() - S.settings.lastBackup > 30 * 864e5);
  const finished = done.length && (!r || done.some(w => routineOf(w)?.id === r.id)), last = done[done.length - 1];
  const xp = xpLog(), lv = levelOf(xp.total), st = streak();
  const mission = (small, big, text) => `<section class="mission"><span class="sm">${small}</span><h1>${esc(big)}</h1><p>${esc(text)}</p></section>`;
  const quest = (icon, color, title, text, plus) => `<div class="card quest"><span style="color:${color}">${I(icon)}</span><div class="grow"><b>${esc(title)}</b><br>${esc(text)}</div>${plus ? `<span class="plus">${plus}</span>` : ''}</div>`;
  let main, list = '';
  if (finished) main = mission('Mission complete', `${dayName(last)} done`, `You earned ${done.reduce((t, w) => t + xp.by[w.id].xp, 0)} XP today. ${nextLine}`);
  else if (r) {
    const sets = Math.min(XP_MAX_SETS, r.items.reduce((t, i) => t + setCount(i.sets), 0)), tg = r.items.map(i => ({ e: exOf(i.ex), b: bestSet(lastSets(i.ex), exOf(i.ex).kind) })).filter(x => x.b && !isDeload());
    main = mission(`Today's mission${cycleWeek() ? `, week ${cycleWeek()} of 7` : ''}`, `${rName(r)} day`, `${plural(r.items.length, 'exercise')}, ${sets * XP_SET} XP${isDeload() ? '. Deload week: half the sets, 50-60% weight' : tg.length ? ' plus bonuses' : ''}`) + (tg.length ? quest('target', 'var(--cor)', `Beat ${setFull(tg[0].b, tg[0].e.kind)}`, `on ${tg[0].e.name}`, `+${XP_BEAT} XP`) : '');
    if (tg.length > 1) list = `<h2>More bonus targets</h2><div class="card list">${tg.slice(1).map(x => `<div class="item"><span class="grow">${esc(x.e.name)}<br><b class="num">Beat ${setFull(x.b, x.e.kind)}</b></span><span class="plus">+${XP_BEAT} XP</span></div>`).join('')}</div>`;
  } else main = week && planned() ? mission('No mission today', 'Rest day', `Your muscles recover today. ${nextLine}`) : mission('No missions yet', 'Plan your week', 'Choose which days you train.');
  const near = badges().map(f => f.find(b => !b.got)).filter(Boolean).sort((a, b) => b.part - a.part)[0];
  return `<div class="row"><span class="streak grow"><span class="flame">${I('flame')}</span>${plural(st.n, 'week')}</span><button class="lvl" data-a="levels">Level ${lv.level}</button>${iconBtn('gear', 'Settings', 'settings')}</div>
  ${xpBar(lv)}${main}${near ? quest(near.icon, 'var(--amb)', `${near.name} badge`, near.left) : ''}
  ${finished ? `<button class="cta" data-a="openWorkout" data-id="${esc(last.id)}">See today's workout</button>` : r ? `<button class="cta" data-a="start" data-id="${esc(r.id)}">Start mission</button>` : week && planned() ? '' : '<button class="cta" data-a="schedule">Choose training days</button>'}
  <h2>This week</h2><div class="card">${weekBar()}</div>
  ${list}
  ${stale ? `<div class="card row"><p class="grow sm">Your data only exists on this phone. Save a backup file.</p><button data-a="export">Back up</button></div>` : ''}
  <div class="row" style="margin:26px 0 10px"><h2 class="grow" style="margin:0">All routines</h2><button class="txt" style="padding:0" data-a="schedule">Edit schedule</button></div>
  ${S.routines.length ? `<div class="card list">${S.routines.map(r => `<div class="item" ${paint(r)}><span class="sw"></span><span class="grow"><b>${esc(rName(r))}</b><br><span class="sm dim">${plural(r.items.length, 'exercise')}</span></span><button data-a="start" data-id="${esc(r.id)}" aria-label="Start ${esc(rName(r))}">Start</button>${iconBtn('dots', 'Edit ' + rName(r), 'editRoutine', `data-id="${esc(r.id)}"`)}</div>`).join('')}</div>` : '<p class="dim" style="margin-bottom:12px">Create a routine to start it with one tap.</p>'}
  <div class="grid2"><button data-a="newRoutine">New routine</button><button data-a="start">Empty workout</button></div>`;
}
function levelSheet() {
  const xp = xpLog(), lv = levelOf(xp.total);
  sheet(sheetHead(`Level ${lv.level}`) + `<div class="card">${xpBar(lv)}<p class="sm dim" style="margin-top:8px">${xp.total.toLocaleString()} XP earned in total</p></div>
  <h2>How to earn XP</h2><div class="card list"><div class="item"><span class="grow">Finish a set</span><span class="plus">+${XP_SET} XP</span></div><div class="item"><span class="grow">Beat your last session on an exercise, with more weight or more reps</span><span class="plus">+${XP_BEAT} XP</span></div></div>
  <p class="sm dim">Sets earn XP up to ${XP_MAX_SETS} per workout. Your flame counts weeks in a row with ${streak().goal} or more workouts, so rest days never break it.</p>`);
}
function scheduleSheet() {
  const c = S.schedule, order = c.order.filter(rById), names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  sheet(sheetHead('Schedule') + seg([['week', 'Fixed weekdays'], ['rotate', 'Rotation']], c.mode, 'schedMode') + (c.mode === 'week'
    ? `<div class="card stack">${names.map((n, i) => `<label class="row"><span class="grow">${n}</span><select style="width:60%;margin:0" data-c="schedDay" data-i="${i}"><option value="">Rest</option>${S.routines.map(r => `<option value="${esc(r.id)}" ${c.days[i] === r.id ? 'selected' : ''}>${esc(rName(r))}</option>`).join('')}</select></label>`).join('')}</div>`
    : `<p class="dim" style="margin-bottom:12px">Always shows the routine after the last one you did, so a missed day never skips a workout.</p><div class="card list">${order.map((id, i) => `<div class="item"><span class="grow">${i + 1}. ${esc(rName(rById(id)))}</span>${i ? iconBtn('up', 'Move up', 'schedUp', `data-i="${i}"`) : ''}${iconBtn('x', 'Remove from rotation', 'schedDel', `data-i="${i}"`)}</div>`).join('') || '<p class="dim">Add a routine below.</p>'}</div>
      ${S.routines.some(r => !order.includes(r.id)) ? `<label style="margin-bottom:12px">Add to rotation<select data-c="schedAdd"><option value="">Choose a routine</option>${S.routines.filter(r => !order.includes(r.id)).map(r => `<option value="${esc(r.id)}">${esc(rName(r))}</option>`).join('')}</select></label>` : ''}`)
    + `<div class="card"><label>7 week cycle: week 1 starts<input type="date" data-c="cycle" value="${esc(S.cycle || '')}"></label><p class="sm dim" style="margin-top:8px">${cycleWeek() ? `This is week ${cycleWeek()} of 7. ` : ''}Week 7 is a deload with half the sets and 50-60% weight, then the cycle starts again. Clear the date to turn this off.</p></div>`
    + '<button class="pri wide" data-a="close" data-id="sheet">Done</button>');
}

const lastSets = ex => { for (const w of sorted()) { const i = !w.deload && w.items.find(i => i.ex === ex); if (i) return i.sets; } return []; };
const setCount = n => isDeload() ? Math.ceil((n || 0) / 2) : n || 0;
const newSets = (n, reps) => Array.from({ length: Math.max(1, n || 3) }, () => ({ w: null, r: null, target: reps || null, done: false }));

// One exercise is open at a time: the one you tapped, else the first with sets left. -1 means all closed.
function openIndex() {
  const its = S.active.items; if (ui.open === -1 || its[ui.open]) return ui.open;
  return its.findIndex(i => i.sets.some(x => !x.done));
}
function viewActive() {
  const a = S.active, r = rById(a.routine), all = a.items.flatMap(i => i.sets), n = all.filter(x => x.done).length, open = openIndex();
  return `<div ${paint(r)}><section class="hero live"><div class="row"><div class="grow"><h1>${esc(dayName(a))}</h1><span class="sm num" id="elapsed"></span></div><b class="num" style="font-size:20px">+${liveXp().xp} XP</b><button class="pri" data-a="finish">Finish</button></div>
  <div class="xp" role="img" aria-label="${n} of ${plural(all.length, 'set')} done"><i style="width:${all.length ? n / all.length * 100 : 0}%"></i></div></section>
  ${a.items.map((it, i) => {
    const e = exOf(it.ex), prev = lastSets(it.ex), extra = e.kind === 'bw' || e.kind === 'time', k = it.sets.filter(x => x.done).length, fin = k === it.sets.length, isOpen = i === open, cur = it.sets.findIndex(x => !x.done);
    const b = bestSet(prev, e.kind), d = fin && !a.deload && change(b, bestSet(it.sets, e.kind), e.kind);
    return `<section class="ex ${fin ? 'fin' : ''}" data-i="${i}"><div class="row"><button class="exh grow" data-a="exOpen" data-i="${i}" aria-expanded="${isOpen}"><span class="grow"><h3>${esc(e.name)}</h3><span class="sm dim num">${fin ? 'Best today ' + setFull(bestSet(it.sets, e.kind), e.kind) : b && !a.deload ? 'Beat ' + setFull(b, e.kind) : `${plural(it.sets.length, 'set')}, ${aim(it)}`}</span></span>${fin ? (typeof d === 'number' ? pct(d) : I('tick')) : `<span class="count num">${k}/${it.sets.length}</span>`}</button>${isOpen ? iconBtn('dots', 'Options for ' + e.name, 'exMenu', `data-i="${i}"`) : ''}</div>
    ${isOpen ? `<div class="exb">${overloadHint(it, prev, e)}<div class="sets head"><span></span><span>Last</span><span>${extra ? '+' : ''}${S.settings.unit}</span><span>${repsWord(e.kind)}</span><span></span></div>
    ${it.sets.map((s, j) => {
      const g = guess(it, j), c = s.done && !a.deload && prev[j] ? change(prev[j], s, e.kind) : null;
      return `<div class="sets num ${s.done ? 'done' : j === cur ? 'cur' : ''}"><span class="dim">${j + 1}</span><span class="dim sm">${prev[j] ? setText(prev[j], e.kind) : '–'}${c == null ? '' : '<br>' + pct(c)}</span>
      <input inputmode="decimal" autocomplete="off" aria-label="Set ${j + 1} weight" data-f="w" data-i="${i}" data-j="${j}" value="${wOut(s.w)}" placeholder="${g.w == null ? (extra ? 0 : '') : wOut(g.w)}">
      <input inputmode="numeric" autocomplete="off" aria-label="Set ${j + 1} ${repsWord(e.kind)}" data-f="r" data-i="${i}" data-j="${j}" value="${s.r ?? ''}" placeholder="${g.r ?? ''}">
      <button class="tick" aria-label="Set ${j + 1} done" aria-pressed="${s.done}" data-a="done" data-i="${i}" data-j="${j}">${I('tick')}</button></div>`;
    }).join('')}
    <div class="plates" data-i="${i}">${plates(it)}</div>
    <div class="row" style="margin-top:12px"><button class="grow" data-a="addSet" data-i="${i}">Add set</button>${it.sets.length > 1 ? `<button class="grow" data-a="delSet" data-i="${i}">Remove set</button>` : ''}</div></div>` : ''}</section>`;
  }).join('') || '<p class="dim" style="margin:16px 0">Add your first exercise to begin.</p>'}
  <button class="wide" style="margin-top:18px" data-a="addEx">Add exercise</button>
  <button class="wide txt" style="margin-top:10px" data-a="discard">Discard workout</button></div>`;
}
const aim = it => { const t = it.sets[0].target; return (t ? `${it.min ? it.min + '-' : ''}${t} ${repsWord(exOf(it.ex).kind)}` : 'as many reps as you can') + (it.note ? ' ' + it.note : ''); };
const partner = i => { const it = S.active.items[i]; return it.ss ? S.active.items.findIndex((x, k) => k !== i && x.ss === it.ss) : -1; };
// Double progression: add weight only once every set reaches the top of the rep range.
function overloadHint(it, prev, e) {
  const target = it.sets[0].target, p = partner(S.active.items.indexOf(it)), note = p >= 0 ? `<p class="sm"><b>Superset with ${esc(exOf(S.active.items[p].ex).name)}.</b> Rest after both.</p>` : '';
  if (!target && !it.planned) return note;
  const line = (t, good) => `${note}<p class="sm ${good ? 'good' : 'dim'}">${esc(t)}</p>`;
  if (S.active.deload) return line(`Deload week: 50-60% of your usual weight, ${aim(it)}.`);
  if (!target) return line(`Do ${aim(it)}.`);
  if (prev.length >= it.sets.length && prev.every(s => s.r >= target)) return line(`You hit ${target} ${repsWord(e.kind)} on every set last time. ${e.kind === 'time' ? 'Try holding longer.' : e.kind === 'bw' ? 'Try more reps or added weight.' : 'Add weight today.'}`, true);
  return line(`Aim for ${aim(it)}. ${prev.length ? `Add ${e.kind === 'time' ? 'time' : 'weight'} once every set reaches ${target}.` : 'Pick a weight that leaves 1-2 reps in the tank.'}`);
}
// What an empty box will be filled with when the set is ticked: the set above, else last time, else the routine target.
function guess(it, j) {
  const prev = lastSets(it.ex), p = prev[j] || prev[prev.length - 1], above = it.sets.slice(0, j).reverse().find(s => s.w != null);
  let w = above ? above.w : p ? p.w : null; const step = isLb() ? 5 : 2.5;
  if (S.active.deload && !above && w) w = wIn(Math.max(step, Math.round(wOut(w) * .55 / step) * step));
  return { w, r: S.active.deload ? it.min || it.sets[j].target : it.min ? (p ? p.r : it.min) : it.sets[j].target ?? (p ? p.r : null) };
}
const PLATES = {
  kg: [[25, '#d23c3c', 46], [20, '#2f6be0', 46], [15, '#e0b020', 40], [10, '#2c9a5b', 34], [5, '#eceff3', 26], [2.5, '#d23c3c', 22], [1.25, '#98a3b0', 18]],
  lb: [[45, '#2f6be0', 46], [35, '#e0b020', 42], [25, '#2c9a5b', 38], [10, '#eceff3', 28], [5, '#d23c3c', 22], [2.5, '#98a3b0', 18]],
};
function plates(it) {
  if (exOf(it.ex).kind !== 'bb') return '';
  const j = it.sets.findIndex(s => !s.done); if (j < 0) return '';
  const total = Number(wOut(it.sets[j].w ?? guess(it, j).w)), bar = isLb() ? 45 : 20;
  if (!total || total < bar) return '';
  let left = (total - bar) / 2; const on = [];
  for (const [w, c, h] of PLATES[S.settings.unit]) while (left >= w - 1e-6 && on.length < 14) { on.push([w, c, h]); left -= w; }
  const over = left > 0.02 ? `. ${round(left * 2)} ${S.settings.unit} short with standard plates` : '';
  return `<div class="bar" aria-hidden="true">${on.map(([, c, h]) => `<i style="background:${c};height:${h}px"></i>`).join('')}</div>
  <p class="sm dim">Set ${j + 1}: ${on.length ? on.map(p => p[0]).join(' + ') + ' per side' : 'empty bar'}, ${bar} ${S.settings.unit} bar${over}</p>`;
}

// ---------- Progress ----------
function sessions(ex) { // oldest first
  return sorted().reverse().filter(w => !w.deload).flatMap(w => { const sets = w.items.filter(i => i.ex === ex).flatMap(i => i.sets); return sets.length ? [{ t: w.start, sets }] : []; });
}
const METRICS = {
  top: ['Heaviest', ss => Math.max(...ss.map(s => s.w || 0))], e1: ['Est. 1RM', ss => Math.max(...ss.map(e1rm))],
  vol: ['Volume', ss => ss.reduce((a, s) => a + (s.w || 0) * s.r, 0)], reps: ['Most reps', ss => Math.max(...ss.map(s => s.r))],
};
function viewProgress() {
  const top = header('Progress') + seg([['dash', 'Dashboard'], ['exercises', 'Exercises'], ['history', 'Log'], ['badges', 'Badges']], ui.prog, 'prog');
  if (!S.workouts.length) return top + '<p class="dim">Finish a workout and your dashboard, charts and training log appear here.</p>';
  if (ui.prog === 'history') return top + viewLog();
  if (ui.prog === 'dash') return top + viewDash();
  if (ui.prog === 'badges') return top + viewBadges();
  const used = [...new Set(sorted().filter(w => !w.deload).flatMap(w => w.items.map(i => i.ex)))];
  if (!used.includes(ui.ex)) ui.ex = used[0];
  if (!ui.ex) return top + '<p class="dim">No exercises logged yet.</p>';
  const e = exOf(ui.ex), ss = sessions(ui.ex), all = ss.flatMap(s => s.sets), u = S.settings.unit;
  const weighted = all.some(s => s.w), timed = e.kind === 'time';
  const opts = weighted && !timed ? ['top', 'e1', 'vol', 'reps'] : ['reps'];
  const m = opts.includes(ui.metric) ? ui.metric : opts[0], label = k => k === 'reps' && timed ? 'Longest' : METRICS[k][0];
  const best = k => METRICS[k][1](all), isW = m !== 'reps', unit = isW ? u : timed ? 'sec' : 'reps';
  const pts = ss.map(s => ({ t: s.t, v: METRICS[m][1](s.sets) })).filter(p => p.v > 0).map(p => ({ t: p.t, v: isW ? Number(wOut(p.v)) : p.v }));
  return top + `<label style="margin-bottom:14px">Exercise<select data-c="pickEx">${used.map(x => [x, exOf(x).name]).sort((a, b) => a[1].localeCompare(b[1])).map(([x, n]) => `<option value="${esc(x)}" ${x === ui.ex ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
  <div class="card stats">${weighted && !timed ? `<div><span class="sm dim">Heaviest</span><b>${nfmt(wOut(best('top')))} ${u}</b></div><div><span class="sm dim">Est. 1RM</span><b>${best('e1') ? nfmt(wOut(best('e1'))) + ' ' + u : '–'}</b></div>` : ''}<div><span class="sm dim">${timed ? 'Longest' : 'Most reps'}</span><b>${best('reps')}${timed ? ' sec' : ''}</b></div></div>
  <div class="card">${opts.length > 1 ? seg(opts.map(k => [k, label(k)]), m, 'metric') : ''}${chart(pts, unit, label(m))}</div>
  ${m === 'e1' ? '<p class="sm dim">Estimated one-rep max, from sets of 12 reps or fewer.</p>' : ''}
  <h2>Month by month</h2><div class="card list">${byMonth(ss, e.kind)}</div>
  <h2>Every session</h2><div class="card list">${ss.map((s, i) => `<div class="item"><span class="grow"><span class="sm dim">${longDate(s.t)}</span><br><span class="num">${s.sets.map(x => setText(x, e.kind)).join(', ')}</span></span>${i ? pct(change(bestSet(ss[i - 1].sets, e.kind), bestSet(s.sets, e.kind), e.kind)) : ''}</div>`).reverse().join('')}</div>
  <p class="sm dim">Percentages compare your best set with the one before. More weight or more reps both count.</p>`;
}
function byMonth(ss, kind) {
  const m = new Map(); for (const s of ss) { const k = dkey(new Date(s.t)).slice(0, 7); m.set(k, [...(m.get(k) || []), ...s.sets]); }
  return [...m].map(([k, sets], i, all) => { const b = bestSet(sets, kind); return `<div class="item"><span class="grow">${fdate(fromKey(k + '-01'), { month: 'long', year: 'numeric' })}<br><span class="sm dim num">Best ${setFull(b, kind)}</span></span>${i ? pct(change(bestSet(all[i - 1][1], kind), b, kind)) : ''}</div>`; }).reverse().join('');
}

// ---------- Training log ----------
function prevSets(ex, before) { for (const w of sorted()) if (w.start < before && !w.deload) { const i = w.items.filter(i => i.ex === ex).flatMap(i => i.sets); if (i.length) return i; } return null; }
function workoutCard(w) {
  return `<div class="card"><div class="row" ${paint(routineOf(w))}><span class="sw"></span><div class="grow"><h3>${esc(w.name)}</h3><p class="sm dim">${longDate(w.start)}, ${Math.max(1, Math.round((w.end - w.start) / 60000))} min</p></div><button data-a="openWorkout" data-id="${esc(w.id)}">Edit</button></div>
  <div class="list" style="margin-top:8px">${w.items.map(it => { const e = exOf(it.ex), p = prevSets(it.ex, w.start); return `<div class="item"><span class="grow">${esc(e.name)}<br><span class="sm dim num">${it.sets.map(s => setText(s, e.kind)).join(', ')}</span></span>${w.deload ? '<span class="chg dim">Deload</span>' : p ? pct(change(bestSet(p, e.kind), bestSet(it.sets, e.kind), e.kind)) : '<span class="chg dim">First time</span>'}</div>`; }).join('')}</div></div>`;
}
function viewLog() {
  const first = fromKey(ui.month + '-01'), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const keys = [...Array(n)].map((_, i) => `${ui.month}-${String(i + 1).padStart(2, '0')}`), map = Object.fromEntries(keys.map(k => [k, onDay(k)]));
  const shown = ui.day ? map[ui.day] || [] : keys.flatMap(k => map[k]).reverse();
  return `<div class="card"><div class="row">${iconBtn('left', 'Previous month', 'month', 'data-n="-1"')}<b class="grow" style="text-align:center">${fdate(first, { month: 'long', year: 'numeric' })}</b>${ui.month < today().slice(0, 7) ? iconBtn('right', 'Next month', 'month', 'data-n="1"') : '<span style="width:44px"></span>'}</div>
  <div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="sm dim">${d}</span>`).join('')}${'<i></i>'.repeat(lead)}${keys.map((k, i) => { const ws = map[k]; return ws.length ? `<button class="hit" ${paint(routineOf(ws[ws.length - 1]))} data-a="day2" data-k="${k}" aria-pressed="${ui.day === k}" aria-label="${fdate(fromKey(k))}, ${esc(ws.map(w => w.name).join(', '))}">${i + 1}<small>${esc(ws[0].name)}</small></button>` : `<span class="${k === today() ? 'now' : ''}">${i + 1}</span>`; }).join('')}</div></div>
  <div class="row" style="margin:20px 0 10px"><h2 class="grow" style="margin:0">${ui.day ? longDate(fromKey(ui.day)) : plural(shown.length, 'workout') + ' this month'}</h2>${ui.day ? '<button class="txt" data-a="day2">Show month</button>' : ''}</div>
  ${shown.map(workoutCard).join('') || '<p class="dim">Nothing logged in this month.</p>'}`;
}

// ---------- Dashboard ----------
const volume = ws => ws.reduce((t, w) => t + w.items.reduce((a, i) => a + i.sets.reduce((b, s) => b + (s.w || 0) * s.r, 0), 0), 0);
// Each lift: best set this period against the previous period. A lift with no earlier period compares its first and latest session instead.
function liftChanges(from, before) {
  const ids = [...new Set(S.workouts.filter(w => w.start >= from && !w.deload).flatMap(w => w.items.map(i => i.ex)))];
  return ids.map(ex => {
    const e = exOf(ex), ss = sessions(ex), cur = ss.filter(s => s.t >= from), old = ss.filter(s => s.t >= before && s.t < from);
    const a = old.length ? bestSet(old.flatMap(s => s.sets), e.kind) : cur.length > 1 ? bestSet(cur[0].sets, e.kind) : null;
    const b = bestSet(old.length ? cur.flatMap(s => s.sets) : cur[cur.length - 1].sets, e.kind);
    return { ex, e, a, b, c: change(a, b, e.kind), since: old.length ? null : cur[0].t };
  }).sort((x, y) => (y.c ?? -1e9) - (x.c ?? -1e9));
}
function viewDash() {
  const n = ui.range, d0 = fromKey(today()); d0.setHours(0); const from = new Date(d0), before = new Date(d0); from.setDate(from.getDate() - n + 1); before.setDate(before.getDate() - 2 * n + 1);
  const cur = S.workouts.filter(w => w.start >= +from), old = S.workouts.filter(w => w.start >= +before && w.start < +from), u = S.settings.unit;
  const lifts = liftChanges(+from, +before), known = lifts.filter(l => l.c != null), avg = known.length ? known.reduce((t, l) => t + l.c, 0) / known.length : null;
  const up = known.filter(l => l.c >= .05).length, down = known.filter(l => l.c <= -.05).length;
  const vol = volume(cur), oldVol = volume(old), period = n === 365 ? 'year' : n + ' days';
  // Planned days are counted from the first workout ever, and today only counts once it is done.
  let planned = 0, kept = 0; const firstK = S.workouts.length ? dkey(new Date(Math.min(...S.workouts.map(w => w.start)))) : today();
  if (S.schedule.mode === 'week') for (const d = new Date(from); d <= d0; d.setDate(d.getDate() + 1)) { const k = dkey(d); if (k < firstK || !planFor(d)) continue; const h = onDay(k).length > 0; if (k === today() && !h) continue; planned++; kept += h; }
  const bw = S.body.filter(b => b.w != null && b.date >= dkey(from)).sort((a, b) => a.date.localeCompare(b.date)), bwd = bw.length > 1 ? wOut(bw[bw.length - 1].w) - wOut(bw[0].w) : null;
  const tile = (l, v, s) => `<div><span class="sm dim">${l}</span><span class="fig num">${v}</span><span class="sm dim">${s}</span></div>`;
  const sets = {}; for (const w of cur) for (const i of w.items) { const g = exOf(i.ex).group || 'Other'; sets[g] = (sets[g] || 0) + i.sets.length; }
  const groups = [...new Set([...Object.keys(LIB), ...Object.keys(sets)])].map(g => [g, sets[g] || 0]).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...groups.map(g => g[1]));
  return seg([['30', '30 days'], ['90', '90 days'], ['365', '1 year']], String(n), 'range') + `
  <div class="power"><span class="lift">Your strength</span><p class="fig num mega ${avg == null ? 'words' : ''}">${avg == null ? 'Not enough data yet' : Math.abs(avg) < .05 ? '0%' : `${avg > 0 ? '+' : '−'}${nfmt(Math.abs(avg))}<small>%</small>`}</p>
  <p class="sm dim">${avg == null ? 'Train the same exercise twice to see whether you are getting stronger.' : `Average across ${plural(known.length, 'lift')}: ${up} up, ${known.length - up - down} same, ${down} down`}</p></div>
  <div class="board">${tile('Workouts', cur.length, old.length ? `${old.length} in previous ${period}` : `Last ${period}`)}
  ${S.schedule.mode === 'week' && planned ? tile('Planned days trained', `${Math.round(kept / planned * 100)}%`, `${kept} of ${planned}`) : tile('Per week', nfmt(cur.length / Math.max(1, Math.min(n, (+d0 - +fromKey(firstK)) / 864e5 + 1) / 7)), 'Average workouts')}
  ${tile('Volume', `${nfmt(Math.round(Number(wOut(vol))))} ${u}`, oldVol ? pct((vol / oldVol - 1) * 100) + ' vs previous' : 'Weight × reps')}
  ${tile('Body weight', bw.length ? `${nfmt(wOut(bw[bw.length - 1].w))} ${u}` : '–', bwd == null ? (bw.length ? 'Latest entry' : 'Log it in Body') : `${bwd > 0 ? '+' : bwd < 0 ? '−' : ''}${nfmt(Math.abs(bwd))} ${u} in this period`)}</div>
  <h2>Strength by lift</h2><div class="card list">${lifts.map(l => `<button class="item" data-a="openEx" data-id="${esc(l.ex)}"><span class="grow"><span class="lift">${esc(l.e.name)}</span><br><span class="sm dim num">${l.a ? setFull(l.a, l.e.kind) + ' → ' : ''}${setFull(l.b, l.e.kind)}${l.a && l.since ? `, since ${fdate(l.since)}` : ''}</span></span>${l.c == null ? `<span class="chg dim">${l.a ? 'Changed type' : 'First time'}</span>` : pct(l.c)}${I('right')}</button>`).join('') || '<p class="dim">No workouts in this period.</p>'}</div>
  <p class="sm dim">Compares your best set with the previous ${period}, or with your first session when there is nothing earlier. Reps count as well as weight.</p>
  ${milestones().length ? `<h2>Next milestones</h2><div class="card stack">${milestones().slice(0, 4).map(mileRow).join('')}</div>` : ''}
  <h2>${n === 365 ? 'Monthly' : 'Weekly'} volume</h2><div class="card">${volumeBars(n)}</div>
  <h2>Sets by muscle group</h2><div class="card stack">${groups.map(([g, v]) => `<div><div class="row sm"><span class="grow">${esc(g)}</span><b class="num">${v}</b></div><div class="meter"><i style="width:${v / max * 100}%"></i></div></div>`).join('')}</div>`;
}
function volumeBars(n) {
  const now = fromKey(today()), count = n === 30 ? 5 : n === 90 ? 13 : 12, b = [];
  for (let i = count - 1; i >= 0; i--) {
    let a, z; if (n === 365) { a = new Date(now.getFullYear(), now.getMonth() - i, 1); z = new Date(now.getFullYear(), now.getMonth() - i + 1, 1); }
    else { a = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - i * 7); z = new Date(a); z.setDate(z.getDate() + 7); }
    b.push({ a, l: n === 365 ? fdate(a, { month: 'short', year: 'numeric' }) : i ? 'Week of ' + fdate(a) : 'This week', v: Number(wOut(volume(S.workouts.filter(w => w.start >= +a && w.start < +z)))) });
  }
  const top = Math.max(...b.map(x => x.v)); if (!top) return '<p class="dim">No weighted sets in this period.</p>';
  const W = Math.min(innerWidth, 640) - 64, H = 180, L = 40, T = 34, B = 24, mag = 10 ** Math.floor(Math.log10(top)), hi = [1, 2, 4, 5, 10].map(x => x * mag).find(x => x >= top), slot = (W - L) / count, bw = Math.min(24, slot - 4);
  const y = v => T + (1 - v / hi) * (H - T - B), short = v => v >= 1000 ? nfmt(v / 1000) + 'k' : nfmt(v), u = S.settings.unit;
  const pts = b.map((x, i) => ({ x: round(L + slot * (i + .5), 1), y: round(y(x.v), 1), l: `${x.l}: ${nfmt(Math.round(x.v))} ${u}` }));
  return `<p class="sm dim">Weight × reps (${u})</p><div class="chart" tabindex="0" role="img" aria-label="Volume. ${esc(pts.map(p => p.l).join('; '))}" data-pts="${esc(JSON.stringify(pts))}" data-w="${W}"><svg viewBox="0 0 ${W} ${H}">
  ${[0, hi / 2, hi].map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('')}
  ${pts.map((p, i) => { const h = H - B - p.y, r = Math.min(4, h), x = p.x - bw / 2; return b[i].v ? `<path d="M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z" fill="var(--series)"/>` : ''; }).join('')}
  <line class="cross" y1="${T}" y2="${H - B}" stroke="var(--dim)" visibility="hidden"/>
  <text x="${L}" y="${H - 5}">${fdate(b[0].a, n === 365 ? { month: 'short' } : undefined)}</text><text x="${W}" y="${H - 5}" text-anchor="end">${n === 365 ? 'This month' : 'This week'}</text></svg><div class="tip" hidden></div></div>`;
}

function chart(pts, unit, name) {
  if (!pts.length) return '<p class="dim">Nothing to chart yet.</p>';
  const W = Math.min(innerWidth, 640) - 64, H = 190, L = 40, R = 14, T = 34, B = 24;
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  const pad = (hi - lo) * .1 || Math.max(hi * .05, 1); lo = Math.max(0, lo - pad); hi += pad;
  const raw = (hi - lo) / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
  lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step;
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = t => t1 === t0 ? (L + W - R) / 2 : L + (t - t0) / (t1 - t0) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const xy = pts.map(p => ({ x: round(x(p.t), 1), y: round(y(p.v), 1), l: `${fdate(p.t)}: ${nfmt(p.v)} ${unit}` })), end = xy[xy.length - 1];
  let grid = ''; for (let v = lo; v <= hi + step / 2; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${nfmt(v)}</text>`;
  return `<p class="sm dim">${esc(name)} (${esc(unit)})</p><div class="chart" tabindex="0" role="img" aria-label="${esc(name)}, ${pts.length} entries, latest ${nfmt(pts[pts.length - 1].v)} ${esc(unit)}" data-pts="${esc(JSON.stringify(xy))}" data-w="${W}">
  <svg viewBox="0 0 ${W} ${H}">${grid}
  ${t1 === t0 ? `<text x="${end.x}" y="${H - 5}" text-anchor="middle">${fdate(t0)}</text>` : `<text x="${L}" y="${H - 5}">${fdate(t0)}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${fdate(t1)}</text>`}
  <line class="cross" y1="${T}" y2="${H - B}" stroke="var(--dim)" visibility="hidden"/>
  <polyline points="${xy.map(p => p.x + ',' + p.y).join(' ')}" fill="none" stroke="var(--series)" stroke-width="2" stroke-linejoin="round"/>
  <circle class="dot" cx="${end.x}" cy="${end.y}" r="5" fill="var(--series)" stroke="var(--card)" stroke-width="2"/>
  <text class="last" x="${Math.min(end.x, W - R)}" y="${end.y - 12}" text-anchor="${t1 === t0 ? 'middle' : 'end'}">${nfmt(pts[pts.length - 1].v)}</text></svg><div class="tip" hidden></div></div>`;
}
function chartAt(el, i) {
  const p = JSON.parse(el.dataset.pts)[i], tip = el.querySelector('.tip'), c = el.querySelector('.cross'), d = el.querySelector('.dot'), k = el.clientWidth / el.dataset.w;
  el.dataset.at = i; c.setAttribute('x1', p.x); c.setAttribute('x2', p.x); c.setAttribute('visibility', 'visible');
  d?.setAttribute('cx', p.x); d?.setAttribute('cy', p.y); tip.hidden = false; tip.textContent = p.l;
  const half = tip.offsetWidth / 2; tip.style.left = Math.max(half, Math.min(el.clientWidth - half, p.x * k)) + 'px';
}
const chartPoint = e => {
  const el = e.target.closest?.('.chart'); if (!el) return;
  const x = (e.clientX - el.getBoundingClientRect().left) * el.dataset.w / el.clientWidth, ps = JSON.parse(el.dataset.pts);
  chartAt(el, ps.reduce((b, p, i) => Math.abs(p.x - x) < Math.abs(ps[b].x - x) ? i : b, 0));
};
addEventListener('pointermove', chartPoint); addEventListener('pointerdown', chartPoint);
addEventListener('keydown', e => {
  if (!e.target.classList?.contains('chart') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault(); const n = JSON.parse(e.target.dataset.pts).length, at = +(e.target.dataset.at ?? n - 1);
  chartAt(e.target, Math.max(0, Math.min(n - 1, at + (e.key === 'ArrowLeft' ? -1 : 1))));
});

// ---------- Food ----------
function viewFood() {
  const items = S.food[ui.date] || [], sum = k => items.reduce((a, f) => a + (f[k] || 0), 0), st = S.settings;
  const meter = (label, v, goal, unit) => `<div><span class="sm dim">${label}</span><span class="fig num">${nfmt(goal ? Math.abs(goal - v) : v)}</span><span class="sm dim">${goal ? `${unit} ${v > goal ? 'over' : 'left'}, ${nfmt(v)} of ${nfmt(goal)} eaten` : unit + ' eaten'}</span>${goal ? `<div class="meter"><i style="width:${Math.min(100, v / goal * 100)}%"></i></div>` : ''}</div>`;
  const seen = new Set(), recent = [];
  for (const d of Object.keys(S.food).sort().reverse()) for (const f of [...S.food[d]].reverse()) { const k = f.name.toLowerCase(); if (!seen.has(k) && recent.length < 12) { seen.add(k); recent.push([d, f]); } }
  return header('Food') + `<div class="row" style="margin-bottom:12px">${iconBtn('left', 'Previous day', 'day', 'data-n="-1"')}<b class="grow" style="text-align:center">${ui.date === today() ? 'Today' : longDate(fromKey(ui.date))}</b>${ui.date < today() ? iconBtn('right', 'Next day', 'day', 'data-n="1"') : '<span style="width:44px"></span>'}</div>
  <div class="board foodb">${meter('Calories', sum('kcal'), st.kcal, 'kcal')}${meter('Protein', sum('p'), st.protein, 'g')}
  </div>${st.kcal || st.protein ? '<div style="height:28px"></div>' : '<button class="wide" style="margin:14px 0 28px" data-a="settings">Set daily goals</button>'}
  <form class="card stack" data-s="food"><label>Food<input name="name" autocomplete="off" maxlength="80" required></label><div class="grid2"><label>Calories<input name="kcal" inputmode="numeric" autocomplete="off"></label><label>Protein (g)<input name="p" inputmode="decimal" autocomplete="off"></label></div><button class="pri wide">Add food</button></form>
  ${recent.length ? `<h2>Add again</h2><div class="row wrap">${recent.map(([d, f]) => `<button data-a="refood" data-d="${esc(d)}" data-id="${esc(f.id)}">${esc(f.name)} <span class="dim num">${nfmt(f.kcal)}</span></button>`).join('')}</div>` : ''}
  ${items.length ? `<h2>Eaten</h2><div class="card list">${items.map(f => `<div class="item"><span class="grow">${esc(f.name)}<br><span class="sm dim num">${nfmt(f.kcal)} kcal, ${nfmt(f.p)} g protein</span></span>${iconBtn('x', 'Remove ' + f.name, 'delFood', `data-id="${esc(f.id)}"`)}</div>`).join('')}</div>` : ''}`;
}

// ---------- Body ----------
const BODY = [['w', 'Weight'], ['waist', 'Waist'], ['chest', 'Chest'], ['arm', 'Arm'], ['thigh', 'Thigh']];
const bOut = (k, v) => k === 'w' ? wOut(v) : lOut(v), bUnit = k => k === 'w' ? S.settings.unit : lUnit();
function viewBody() {
  const log = [...S.body].sort((a, b) => a.date.localeCompare(b.date)), now = log.find(b => b.date === today()) || {};
  const pts = log.filter(b => b[ui.body] != null).map(b => ({ t: fromKey(b.date).getTime(), v: Number(bOut(ui.body, b[ui.body])) }));
  const ws = log.filter(b => b.w != null), a = ws[0], z = ws[ws.length - 1], dw = a && Number(wOut(z.w)) - Number(wOut(a.w));
  return header('Body') + (z ? `<div class="power"><p class="fig num mega">${nfmt(wOut(z.w))}<small> ${S.settings.unit}</small></p><p class="dim">${ws.length > 1 ? `${dw > 0 ? '+' : dw < 0 ? '−' : ''}${nfmt(Math.abs(dw))} ${S.settings.unit} since ${fdate(fromKey(a.date))}` : 'Logged ' + fdate(fromKey(z.date))}</p></div>` : '') + `<form class="card stack" data-s="body"><label>Date<input type="date" name="date" value="${today()}" max="${today()}" required data-c="bodyDate"></label>
  <div class="grid2">${BODY.map(([k, l]) => `<label>${l} (${bUnit(k)})<input name="${k}" inputmode="decimal" autocomplete="off" value="${bOut(k, now[k])}"></label>`).join('')}</div>
  <button class="pri wide">Save measurements</button></form>
  <h2>Trend</h2><div class="card">${seg(BODY, ui.body, 'bodyMetric')}${chart(pts, bUnit(ui.body), BODY.find(b => b[0] === ui.body)[1])}</div>
  ${log.length ? `<h2>Entries</h2><div class="card list">${log.reverse().map(b => `<div class="item"><span class="grow">${longDate(fromKey(b.date))}<br><span class="sm dim num">${BODY.filter(([k]) => b[k] != null).map(([k, l]) => `${l} ${bOut(k, b[k])} ${bUnit(k)}`).join(', ')}</span></span>${iconBtn('x', 'Remove entry', 'delBody', `data-id="${esc(b.date)}"`)}</div>`).join('')}</div>` : ''}`;
}

// ---------- Sheets ----------
function routineSheet() {
  const r = S.routines.find(r => r.id === ui.editing); if (!r) return;
  sheet(sheetHead('Edit routine') + `<label style="margin-bottom:12px">Name<input data-r="name" maxlength="40" value="${esc(r.name)}" placeholder="Upper body" autocomplete="off"></label>
  ${r.items.map((it, i) => { const e = exOf(it.ex); return `<div class="card"><div class="row"><div class="grow"><h3>${esc(e.name)}</h3>${it.ss ? '<span class="sm dim">Superset</span>' : ''}</div>${i ? iconBtn('up', 'Move up', 'rUp', `data-i="${i}"`) : ''}${iconBtn('x', 'Remove ' + e.name, 'rDel', `data-i="${i}"`)}</div>
  <div class="grid2"><label>Sets<input data-r="sets" data-i="${i}" inputmode="numeric" value="${esc(it.sets)}"></label><label>${e.kind === 'time' ? 'Seconds' : 'Reps, like 6-10'}<input data-r="reps" data-i="${i}" autocomplete="off" value="${esc(repText(it))}"></label></div></div>`; }).join('')}
  <div class="stack"><button class="wide" data-a="rAdd">Add exercise</button><button class="pri wide" data-a="close" data-id="sheet">Done</button><button class="wide txt bad" data-a="rDelete">Delete routine</button></div>`);
}
let pickFn;
function pickExercise(fn) {
  pickFn = fn;
  sheet(sheetHead('Exercises', 'picker') + `<input type="search" id="q" placeholder="Search" aria-label="Search exercises" autocomplete="off" style="margin-bottom:12px"><div id="results"></div>`, 'picker');
  $('#picker').scrollTop = 0; results('');
}
function results(q) {
  const t = q.trim().toLowerCase(), hits = allEx().filter(e => (e.name + ' ' + e.group).toLowerCase().includes(t));
  const groups = [...new Set([...Object.keys(LIB), ...hits.map(e => e.group)])];
  $('#results').innerHTML = groups.map(g => { const xs = hits.filter(e => e.group === g); return xs.length ? `<h2>${esc(g)}</h2><div class="card list">${xs.map(e => `<button class="item" data-a="pick" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}</div>` : ''; }).join('') +
  `<h2>${hits.length ? 'Not listed?' : 'No match'}</h2><form class="card stack" data-s="custom"><label>New exercise<input name="name" maxlength="60" required value="${esc(q.trim())}" autocomplete="off"></label><div class="grid2"><label>Muscle group<select name="group">${Object.keys(LIB).map(g => `<option>${g}</option>`).join('')}</select></label><label>Type<select name="kind"><option value="w">Weight</option><option value="bb">Barbell</option><option value="bw">Bodyweight</option><option value="time">Timed</option></select></label></div><button class="pri wide">Create exercise</button></form>`;
}
function workoutSheet(id) {
  const w = S.workouts.find(w => w.id === id); if (!w) return;
  sheet(sheetHead(w.name) + `<p class="dim" style="margin-bottom:12px">${longDate(w.start)}. Tap a number to correct it.</p>
  ${w.items.map((it, i) => { const e = exOf(it.ex); return `<div class="card edit"><h3>${esc(e.name)}</h3><div class="sets head"><span>Set</span><span>${S.settings.unit}</span><span>${repsWord(e.kind)}</span></div>
  ${it.sets.map((s, j) => `<div class="sets num"><span class="dim">${j + 1}</span>${['w', 'r'].map(f => `<input inputmode="decimal" aria-label="Set ${j + 1} ${f === 'w' ? 'weight' : repsWord(e.kind)}" data-h="${f}" data-id="${esc(id)}" data-i="${i}" data-j="${j}" value="${f === 'w' ? wOut(s.w) : esc(s.r)}">`).join('')}</div>`).join('')}</div>`; }).join('')}
  <button class="wide txt bad" data-a="delWorkout" data-id="${esc(id)}">Delete workout</button>`);
}
async function settingsSheet() {
  const s = S.settings;
  sheet(sheetHead('Settings') + `<div class="card stack"><label>Units<select data-c="unit"><option value="kg" ${s.unit === 'kg' ? 'selected' : ''}>Kilograms, centimetres</option><option value="lb" ${s.unit === 'lb' ? 'selected' : ''}>Pounds, inches</option></select></label>
  <label>Rest timer<select data-c="rest">${[0, 45, 60, 90, 120, 150, 180, 240, 300].map(n => `<option value="${n}" ${s.rest === n ? 'selected' : ''}>${n ? clock(n) : 'Off'}</option>`).join('')}</select></label>
  <div class="grid2"><label>Daily calories goal<input data-c="kcal" inputmode="numeric" value="${s.kcal ?? ''}"></label><label>Daily protein goal (g)<input data-c="protein" inputmode="numeric" value="${s.protein ?? ''}"></label></div></div>
  <h2>Your data</h2><div class="card stack"><p class="sm dim">Everything stays on this phone. Clearing Chrome's site data or losing the phone erases it, so save a backup file and keep a copy somewhere else, such as Google Drive.</p>
  <p class="sm">${s.lastBackup ? 'Last backup: ' + longDate(s.lastBackup) : 'No backup saved yet'}<span id="persist"></span></p>
  <button class="pri wide" data-a="export">Save backup file</button><button class="wide" data-a="import">Restore from backup</button><button class="wide txt bad" data-a="erase">Erase everything</button></div>`);
  const ok = await navigator.storage?.persisted?.(), el = $('#persist');
  if (el) el.textContent = ok ? '. Chrome will not clear this data automatically.' : '. Install the app to your home screen for safer storage.';
}

// ---------- Rest timer, sound, screen lock ----------
let audio;
function beep() {
  navigator.vibrate?.([250, 120, 250]);
  if (!audio) return;
  [0, .25, .5].forEach(d => { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d; o.frequency.value = 880; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2); });
}
let timerShown = null;
function tick() {
  const el = $('#elapsed'); if (el && S.active) el.textContent = clock((Date.now() - S.active.start) / 1000);
  const box = $('#timer');
  if (!S.timer) { box.hidden = true; timerShown = null; return; }
  const left = Math.ceil((S.timer.end - Date.now()) / 1000);
  if (left <= 0) { const late = left < -5; S.timer = null; save(); box.hidden = true; timerShown = null; if (!late) { beep(); toast('Rest over'); } return; }
  if (timerShown !== S.timer) { timerShown = S.timer; box.hidden = false; box.innerHTML = '<span class="dim">Rest</span><b></b><button data-a="rest" data-n="-15" aria-label="15 seconds less">−15</button><button data-a="rest" data-n="15" aria-label="15 seconds more">+15</button><button data-a="rest" data-n="0">Skip</button>'; }
  box.querySelector('b').textContent = clock(left);
}
setInterval(tick, 500);
let lock, locking = false;
async function wake() {
  const want = !!S.active && document.visibilityState === 'visible';
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if ((lock && !lock.released) || locking || !navigator.wakeLock) return;
  locking = true; try { lock = await navigator.wakeLock.request('screen'); } catch { } locking = false;
}
document.addEventListener('visibilitychange', () => { tick(); wake(); });

// Full-screen moment when a set beats everything you have ever done on that lift.
let flashT;
function flash(name, set, old, kind) {
  const f = $('#flash');
  f.innerHTML = `${confetti()}<div class="medal">${I('trophy')}</div><h1>New best!</h1><h3>${esc(name)}</h3><p class="fig num">${setFull(set, kind)}</p><p>Previous best ${setFull(old, kind)}</p>`;
  f.classList.add('on'); navigator.vibrate?.([80, 60, 200]); clearTimeout(flashT); flashT = setTimeout(() => f.classList.remove('on'), 1900);
}

// ---------- Actions ----------
const setAt = d => S.active.items[d.i].sets[d.j];
const routine = () => S.routines.find(r => r.id === ui.editing);
const move = (arr, i, by) => { const [x] = arr.splice(i, 1); arr.splice(i + by, 0, x); };
function records(w) { // records this workout beat; a first-ever session is not a record
  return [...new Set(w.items.map(i => i.ex))].flatMap(ex => {
    const old = S.workouts.filter(o => o.id !== w.id).flatMap(o => o.items.filter(i => i.ex === ex).flatMap(i => i.sets)); if (!old.length) return [];
    const now = w.items.filter(i => i.ex === ex).flatMap(i => i.sets), e = exOf(ex), k = e.kind === 'time' || !now.some(s => s.w) ? ['reps'] : ['top', 'e1'];
    const m = k.find(k => METRICS[k][1](now) > METRICS[k][1](old) + 1e-6); if (!m) return [];
    const v = METRICS[m][1](now);
    return [`${e.name}: ${m === 'reps' ? `${v} ${repsWord(e.kind)}` : `${nfmt(wOut(v))} ${S.settings.unit}${m === 'e1' ? ' estimated 1RM' : ''}`}`];
  });
}
function finish() {
  const a = S.active, w = { id: uid(), name: a.name, routine: a.routine, ...(a.deload && { deload: true }), start: a.start, end: Date.now(), items: a.items.map(i => ({ ex: i.ex, sets: i.sets.filter(s => s.done).map(s => ({ w: s.w || 0, r: s.r })) })).filter(i => i.sets.length) };
  S.workouts.push(w); S.active = null; S.timer = null; commit(); scrollTo(0, 0);
  navigator.storage?.persist?.();
  const snap = () => ({ total: xpLog().total, got: badges().flat().filter(b => b.got) }), all = S.workouts;
  S.workouts = all.filter(x => x !== w); const was = snap(); S.workouts = all; const now = snap();
  const got = xpLog().by[w.id], l0 = levelOf(was.total), l1 = levelOf(now.total), up = l1.level > l0.level, fresh = now.got.filter(b => !was.got.some(x => x.name === b.name)), pr = records(w), vol = volume([w]), n = Math.min(got.sets, XP_MAX_SETS);
  sheet(`${confetti()}<div class="c"><div class="medal">${I(up ? 'star' : 'trophy')}</div><h1>${up ? `Level ${l1.level} reached!` : 'Mission complete!'}</h1><p class="dim" style="margin:4px 0 16px">${esc(dayName(w))}, ${clock((w.end - w.start) / 1000)}${vol ? `, ${kg(vol)} lifted` : ''}</p></div>
  <div class="card"><div class="list" style="margin-bottom:14px"><div class="item"><span class="grow">${plural(got.sets, 'set')}</span><span class="plus">+${n * XP_SET} XP</span></div>${got.beats.map(ex => `<div class="item"><span class="grow">Beat last time: ${esc(exOf(ex).name)}</span><span class="plus">+${XP_BEAT} XP</span></div>`).join('')}<div class="item"><b class="grow">Total</b><b>+${got.xp} XP</b></div></div>${xpBar(l1, 'id="xpnow"')}</div>
  ${fresh.length ? `<h2>${fresh.length === 1 ? 'New badge' : 'New badges'}</h2><div class="badges">${fresh.map(badgeCard).join('')}</div>` : ''}
  ${pr.length ? `<h2>${plural(pr.length, 'new record')}</h2><div class="card list">${pr.map(x => `<div class="item"><b>${esc(x)}</b></div>`).join('')}</div>` : ''}
  <h2>This week</h2><div class="card">${weekBar(true)}</div>
  <div class="stack">${a.routine ? '' : `<button class="wide" data-a="asRoutine" data-id="${esc(w.id)}">Save as routine</button>`}<button class="cta" data-a="close" data-id="sheet">Continue</button></div>`, 'sheet', 'win');
  const b = $('#xpnow'), to = b.style.width; b.style.width = up ? '0%' : l0.have / l0.need * 100 + '%'; setTimeout(() => b.style.width = to, 350);
}
const A = {
  tab: d => { ui.tab = d.k; ui.date = today(); render(); scrollTo(0, 0); },
  close: d => closeSheet(d.id), yes: () => { closeSheet('confirm'); confirmFn?.(); },
  undo: () => { $('#toast').classList.remove('on'); undoFn?.(); undoFn = null; },
  settings: settingsSheet,
  start: d => {
    const r = S.routines.find(r => r.id === d.id); ui.open = null;
    S.active = { name: r ? r.name || 'Routine' : 'Workout', routine: r?.id || null, start: Date.now(), items: r ? r.items.map(i => ({ ex: i.ex, min: i.min, note: i.note, ss: i.ss, planned: true, sets: newSets(setCount(i.sets), i.reps) })) : [], deload: !!r && isDeload() };
    commit(); scrollTo(0, 0); if (!r) A.addEx();
  },
  exOpen: d => { ui.open = openIndex() === +d.i ? -1 : +d.i; render(); },
  addEx: () => pickExercise(id => { ui.open = S.active.items.length; S.active.items.push({ ex: id, sets: newSets(lastSets(id).length || 3) }); commit(); $('.ex:last-of-type')?.scrollIntoView({ block: 'center' }); }),
  addSet: d => { const it = S.active.items[d.i]; it.sets.push(newSets(1, it.sets[it.sets.length - 1]?.target)[0]); commit(); },
  delSet: d => { const it = S.active.items[d.i], s = it.sets.pop(); commit(); if (s.done) toast('Set removed', () => { it.sets.push(s); commit(); }); },
  done: d => {
    const s = setAt(d), g = guess(S.active.items[d.i], +d.j), kind = exOf(S.active.items[d.i].ex).kind;
    if (s.done) { s.done = false; return commit(); }
    const w = s.w ?? g.w ?? (kind === 'bw' || kind === 'time' ? 0 : null), r = s.r ?? g.r;
    if (w == null || !r) { toast(w == null ? 'Enter the weight first' : `Enter the ${kind === 'time' ? 'seconds' : 'reps'} first`); document.querySelector(`[data-f=${w == null ? 'w' : 'r'}][data-i="${d.i}"][data-j="${d.j}"]`).focus(); return; }
    const it = S.active.items[d.i], past = S.workouts.flatMap(x => x.items.filter(y => y.ex === it.ex).flatMap(y => y.sets));
    const best = past.length ? bestSet([...past, ...it.sets.filter(x => x.done)], kind) : null;
    Object.assign(s, { w, r, done: true });
    const gain = change(best, s, kind); if (gain > .05) flash(exOf(it.ex).name, s, best, kind);
    const count = x => x.sets.filter(y => y.done).length, pi = partner(+d.i), other = S.active.items[pi], behind = other && count(other) < Math.min(count(it), other.sets.length);
    let moved = it.sets.every(x => x.done); if (moved) ui.open = null;
    if (other && count(other) < other.sets.length) { ui.open = pi; moved = true; } // a superset alternates between its two exercises
    if (behind) S.timer = null; else if (S.settings.rest) S.timer = { end: Date.now() + S.settings.rest * 1000 };
    commit(); if (moved) $('.ex [aria-expanded=true]')?.closest('.ex').scrollIntoView({ block: 'nearest' });
  },
  rest: d => { if (S.timer) S.timer = +d.n ? { end: S.timer.end + d.n * 1000 } : null; if (S.timer && S.timer.end <= Date.now()) S.timer = null; save(); tick(); },
  exMenu: d => { const i = +d.i, n = S.active.items.length; sheet(sheetHead(exOf(S.active.items[i].ex).name) + `<div class="stack">${i ? `<button class="wide" data-a="exMove" data-i="${i}" data-n="-1">Move up</button>` : ''}${i < n - 1 ? `<button class="wide" data-a="exMove" data-i="${i}" data-n="1">Move down</button>` : ''}<button class="wide" data-a="exSwap" data-i="${i}">Swap exercise</button><button class="wide bad" data-a="exDel" data-i="${i}">Remove exercise</button></div>`); },
  exMove: d => { move(S.active.items, +d.i, +d.n); ui.open = +d.i + +d.n; closeSheet(); commit(); },
  exSwap: d => { closeSheet(); pickExercise(id => { const it = S.active.items[d.i]; S.active.items[d.i] = { ...it, ex: id, sets: it.sets.map(s => ({ w: null, r: null, target: s.target, done: false })) }; commit(); }); },
  exDel: d => { const a = S.active, it = a.items[d.i]; a.items.splice(d.i, 1); ui.open = null; closeSheet(); commit(); toast('Exercise removed', () => { if (S.active === a) { a.items.splice(d.i, 0, it); commit(); } }); },
  finish: () => {
    const all = S.active.items.flatMap(i => i.sets), done = all.filter(s => s.done).length, typed = all.filter(s => !s.done && (s.w != null || s.r != null)).length;
    if (!done) return toast('Tick at least one set before finishing');
    if (typed) return ask('Finish workout?', `${plural(typed, 'set')} you typed in but did not tick will not be saved.`, 'Finish', finish);
    finish();
  },
  discard: () => ask('Discard this workout?', 'The sets you logged in it will be lost.', 'Discard', () => { S.active = null; S.timer = null; commit(); scrollTo(0, 0); }, true),
  asRoutine: d => { const w = S.workouts.find(w => w.id === d.id); S.routines.push({ id: ui.editing = uid(), hue: freeHue(S.routines), name: '', items: w.items.map(i => ({ ex: i.ex, sets: i.sets.length, reps: i.sets[0].r })) }); commit(); routineSheet(); },
  newRoutine: () => { S.routines.push({ id: ui.editing = uid(), hue: freeHue(S.routines), name: '', items: [] }); save(); routineSheet(); },
  editRoutine: d => { ui.editing = d.id; routineSheet(); },
  rUp: d => { move(routine().items, +d.i, -1); save(); routineSheet(); },
  rDel: d => { const r = routine(), [it] = r.items.splice(d.i, 1); save(); routineSheet(); toast('Exercise removed', () => { r.items.splice(d.i, 0, it); commit(); if ($('#sheet').open && ui.editing === r.id) routineSheet(); }); },
  rAdd: () => pickExercise(id => { routine().items.push({ ex: id, sets: 3, reps: exOf(id).kind === 'time' ? 45 : 10 }); save(); routineSheet(); }),
  rDelete: () => { const i = S.routines.findIndex(r => r.id === ui.editing), [r] = S.routines.splice(i, 1); closeSheet(); commit(); toast('Routine deleted', () => { S.routines.splice(i, 0, r); commit(); }); },
  pick: d => { closeSheet('picker'); pickFn(d.id); },
  prog: d => { ui.prog = d.k; render(); }, metric: d => { ui.metric = d.k; render(); }, bodyMetric: d => { ui.body = d.k; render(); },
  range: d => { ui.range = +d.k; render(); },
  openEx: d => { ui.ex = d.id; ui.prog = 'exercises'; render(); scrollTo(0, 0); },
  month: d => { const x = fromKey(ui.month + '-01'); x.setMonth(x.getMonth() + +d.n); ui.month = dkey(x).slice(0, 7); ui.day = null; render(); },
  day2: d => { ui.day = d.k && d.k !== ui.day ? d.k : null; render(); },
  schedule: scheduleSheet, levels: levelSheet,
  schedMode: d => { S.schedule.mode = d.k; save(); scheduleSheet(); },
  schedUp: d => { S.schedule.order = S.schedule.order.filter(rById); move(S.schedule.order, +d.i, -1); save(); scheduleSheet(); },
  schedDel: d => { S.schedule.order = S.schedule.order.filter(rById); S.schedule.order.splice(d.i, 1); save(); scheduleSheet(); },
  openWorkout: d => workoutSheet(d.id),
  delWorkout: d => ask('Delete this workout?', 'It will be removed from your history, charts and records.', 'Delete', () => { S.workouts = S.workouts.filter(w => w.id !== d.id); closeSheet(); commit(); }, true),
  day: d => { const x = fromKey(ui.date); x.setDate(x.getDate() + +d.n); ui.date = dkey(x); render(); },
  refood: d => { const f = S.food[d.d].find(f => f.id === d.id); (S.food[ui.date] ||= []).push({ ...f, id: uid() }); commit(); toast(`${f.name} added`); },
  delFood: d => { const k = ui.date, xs = S.food[k], i = xs.findIndex(f => f.id === d.id), [f] = xs.splice(i, 1); commit(); toast('Food removed', () => { xs.splice(i, 0, f); commit(); }); },
  delBody: d => { const i = S.body.findIndex(b => b.date === d.id), [b] = S.body.splice(i, 1); commit(); toast('Entry removed', () => { S.body.push(b); commit(); }); },
  export: () => {
    S.settings.lastBackup = Date.now(); save();
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `my-gym-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    render(); if ($('#sheet').open) settingsSheet(); toast('Backup sent to your Downloads folder');
  },
  import: () => {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
    f.onchange = async () => { let d; try { d = normalise(JSON.parse(await f.files[0].text())); } catch { return toast('That file is not a My Gym backup'); }
      ask('Restore this backup?', `It holds ${plural(d.workouts.length, 'workout')} and replaces everything in the app now.`, 'Restore', () => { S = d; closeSheet(); commit(); toast('Backup restored'); }); };
    f.click();
  },
  erase: () => ask('Erase everything?', 'All workouts, routines, food and measurements are deleted from this phone. Only a backup file can bring them back.', 'Erase', () => { S = blank(); closeSheet(); commit(); }, true),
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) { try { audio ||= new AudioContext(); audio.resume(); } catch { } A[b.dataset.a](b.dataset); }
  else if (e.target.tagName === 'DIALOG') { const r = e.target.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.f && S.active) { const s = setAt(d); s[d.f] = d.f === 'w' ? wIn(num(t.value)) : int(t.value); save(); const p = t.closest('.ex').querySelector('.plates'); p.innerHTML = plates(S.active.items[d.i]); }
  else if (t.id === 'q') results(t.value);
  else if (d.r === 'name') { routine().name = t.value.trim(); save(); }
  else if (d.r === 'reps') { const v = parseReps(t.value); if (v) { Object.assign(routine().items[d.i], v); save(); } }
  else if (d.r) { const n = int(t.value); if (n) { routine().items[d.i][d.r] = d.r === 'sets' ? Math.min(n, 20) : n; save(); } }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.f && S.active) { // a ticked set must keep real numbers; redraw so later sets suggest the new weight
    const s = setAt(d); if (s.done && (s.w == null || !s.r)) { s.done = false; }
    save(); const next = document.activeElement?.dataset, id = next?.f && `[data-f="${next.f}"][data-i="${next.i}"][data-j="${next.j}"]`;
    if (!id) setTimeout(() => { const n = document.activeElement?.dataset; if (!n?.f && S.active && ui.tab === 'train') refreshHints(); }, 0); else refreshHints();
  } else if (d.h) {
    const s = S.workouts.find(w => w.id === d.id).items[d.i].sets[d.j], n = d.h === 'w' ? num(t.value) : int(t.value);
    if (n == null || (d.h === 'r' && !n)) { t.value = d.h === 'w' ? wOut(s.w) : s.r; return toast('Enter a number'); }
    s[d.h] = d.h === 'w' ? wIn(n) : n; commit();
  } else if (d.c === 'pickEx') { ui.ex = t.value; render(); }
  else if (d.c === 'schedDay') { S.schedule.days[d.i] = t.value || null; commit(); }
  else if (d.c === 'cycle') { S.cycle = t.value || null; commit(); scheduleSheet(); }
  else if (d.c === 'schedAdd') { if (t.value) { S.schedule.order.push(t.value); save(); scheduleSheet(); } }
  else if (d.c === 'unit') { S.settings.unit = t.value; commit(); }
  else if (d.c === 'rest') { S.settings.rest = +t.value; save(); }
  else if (d.c === 'kcal' || d.c === 'protein') { S.settings[d.c] = int(t.value) || null; t.value = S.settings[d.c] ?? ''; commit(); }
  else if (d.c === 'bodyDate') { const b = S.body.find(b => b.date === t.value) || {}; BODY.forEach(([k]) => t.form.elements[k].value = bOut(k, b[k])); }
});
// Update suggestions and tick state in place, so the keyboard stays open.
function refreshHints() {
  document.querySelectorAll('[data-f]').forEach(el => { const it = S.active.items[el.dataset.i], g = guess(it, +el.dataset.j), bw = ['bw', 'time'].includes(exOf(it.ex).kind); el.placeholder = el.dataset.f === 'w' ? (g.w == null ? (bw ? 0 : '') : wOut(g.w)) : g.r ?? ''; });
  document.querySelectorAll('.tick').forEach(b => { const on = setAt(b.dataset).done; b.setAttribute('aria-pressed', on); b.parentElement.classList.toggle('done', on); });
  document.querySelectorAll('.plates').forEach(p => p.innerHTML = plates(S.active.items[p.dataset.i]));
}
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.s;
  if (kind === 'food') {
    const kcal = num(v.kcal || '0'), p = num(v.p || '0'), name = v.name.trim();
    if (!name) return toast('Enter a food name');
    if (kcal == null || p == null) return toast('Calories and protein must be numbers');
    (S.food[ui.date] ||= []).push({ id: uid(), name, kcal, p }); commit(); toast(`${name} added`);
  } else if (kind === 'body') {
    const entry = { date: v.date };
    for (const [k, l] of BODY) if (v[k].trim()) { const n = num(v[k]); if (!n) return toast(`${l} must be a number above 0`); entry[k] = k === 'w' ? wIn(n) : lIn(n); }
    if (Object.keys(entry).length < 2) return toast('Enter at least one measurement');
    S.body = S.body.filter(b => b.date !== v.date).concat(entry); commit(); toast('Measurements saved');
  } else if (kind === 'custom') {
    const name = v.name.trim(); if (!name) return toast('Enter an exercise name');
    const same = allEx().find(x => x.name.toLowerCase() === name.toLowerCase());
    const ex = same || { id: 'c-' + uid(), name, group: v.group, kind: v.kind };
    if (!same) { S.custom.push(ex); save(); }
    A.pick({ id: ex.id });
  }
});
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => {
  rescueToast(d);
  if (d.id !== 'sheet') return;
  S.routines = S.routines.filter(r => r.name || r.items.length); // drop a new routine left empty
  save(); render();
}));
let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; render(); } });
addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });

render();
if (loadFailed) toast('Your saved data could not be read. Restore it from a backup in Settings.');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

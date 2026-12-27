import { CONFIG, APP, VERSION } from '../config.js';
import * as S from './store.js';
import * as M from './model.js';
import * as G from './google.js';
import * as V from './views.js';
import { writeTitle, mergeText, MEAL } from './syntax.js';
import { BASE, BRAND, INK } from './brand.js';
import * as O from './org.js';
import { today, addDays, addMonths, isDate, parse, daysBetween, ymd, pad, weekStart } from './dates.js';

const app = document.getElementById('app'), dlg = document.getElementById('dlg'), toastEl = document.getElementById('toast');
const root = document.documentElement;
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('planner-' + k); localStorage.setItem('planner-' + k, v); } catch (_) {} return null; };
const st = { view: 'month', date: today(), on: '', tool: null, tray: false, side: pref('side') !== '0', plain: pref('plain') || '', cover: pref('cover') || V.COVERS[0][1], mode: '' };
let ctx = null; // 열려 있는 창이 다루는 것

// ---- 화면 크기: 종이 한 장이 화면에 꼭 맞게 글자까지 함께 키우고 줄인다 ----
const clamp = (lo, x, hi) => Math.min(hi, Math.max(lo, x));
function layout() {
  if (V.gated()) { root.style.fontSize = '100px'; root.style.setProperty('--cover', V.COVERS[0][1]); root.dataset.plain = ''; root.className = innerWidth <= 860 ? 'gated narrow' : 'gated'; return; }
  root.classList.remove('gated', 'narrow');
  const w = innerWidth, h = innerHeight, dh = 944, phone = w < 700 || h < 520, wide = w >= 1000 && w > h * 1.15;
  st.mode = phone ? 'phone' : wide ? 'spread' : 'one';
  const tall = st.mode === 'one' && st.view !== 'day' && w < h * 1.1;
  const u = phone ? 1 : st.view === 'day' ? wide ? clamp(.74, Math.min(w / 1262, h / dh), 1.6) : clamp(.85, Math.min(w / 680, h / dh), 1.5) : tall ? clamp(.8, Math.min(w / 848, h / 1000), 1.4) : st.side ? clamp(.62, Math.min(w / 1108, h / 706), 1.8) : clamp(.7, Math.min(w / 846, h / 706), 1.8);
  root.style.fontSize = (u * 100).toFixed(2) + 'px'; root.style.setProperty('--cover', st.cover); root.dataset.plain = st.plain ? '1' : '';
  root.classList.toggle('phone', phone); root.classList.toggle('tall', tall); root.classList.toggle('marking', marking()); root.classList.toggle('tool-on', st.tool !== null && st.view === 'day');
}

// ---- 주소 ----
// 새로 열면 늘 이번 달. 같은 탭에서 새로 고침하거나 앞뒤로 갈 때만 보던 곳을 이어 보여 준다
function route(start) {
  const m = /^#(month|week|day)-(\d{4}-\d\d-\d\d)$/.exec(location.hash);
  let back = !start; try { back ||= !!sessionStorage.getItem('planner-tab'); sessionStorage.setItem('planner-tab', 1); } catch (_) {}
  if (back && m && isDate(m[2])) { st.view = m[1]; st.date = m[2]; } else { st.view = 'month'; st.date = today(); if (m) try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {} }
}
function go(view, date, deeper) { // deeper: 한 단계 안으로 들어갈 때. 뒤로 가면 보던 달이나 주로 돌아온다
  st.view = view; st.date = date; st.on = st.evAll = '';
  const h = `#${view}-${date}`; if (location.hash !== h) { try { history[deeper ? 'pushState' : 'replaceState'](null, '', h); } catch (_) { location.hash = h; } }
  render(); G.lookAt(date);
}

// ---- 그리기 ----
const gate = { note: '', again: false }; // 첫 장에 보여 줄 말
let rendering = false, stale = false, closed = false;
const editing = () => { const e = document.activeElement; return e && app.contains(e) && /^(INPUT|TEXTAREA)$/.test(e.tagName) ? e : null; };
function render() {
  const a = document.activeElement, keep = a && app.contains(a) && a.id ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null, y = scrollY;
  const pens = app.querySelector('.tray')?.scrollLeft || 0;
  rendering = true; stale = false;
  layout(); closed = V.gated(); app.innerHTML = closed ? V.gateView(gate) : V.shell(st);
  if (pens) { const t = app.querySelector('.tray'); if (t) t.scrollLeft = pens; }
  if (keep) { const e = document.getElementById(keep.id); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(keep.s, keep.e); } catch (_) {} } }
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
  rendering = false;
}
function bar() { // 글을 쓰는 동안에는 화면을 다시 그리지 않고 위쪽 단추만 고친다
  const b = app.querySelector('.sync'), [c, t] = V.syncText(); if (!b) return;
  b.className = 'chipb sync ' + c; b.hidden = c !== 'bad'; b.textContent = t; app.querySelector('.gear').className = 'tb gear ' + c;
  for (const [n, on] of [['undo', S.canUndo()], ['redo', S.canRedo()]]) { const e = app.querySelector(`[data-act=${n}]`); if (e) e.disabled = !on; }
}
let typing = false;
S.onChange(why => {
  if (why === 'edit') G.soon();
  if (M.woke.t) { const t = M.woke.t; M.woke.t = ''; setTimeout(() => toast(`꺼 둔 ${t}을 다시 켰어요`), 0); }
  if (typing || why === 'save') return bar();
  if (why === 'merge' && (editing() || paint)) { stale = true; return bar(); }
  render();
});
let seenBoth = 0;
G.watch(s => { if (closed !== V.gated()) { if (closed) { gate.note = ''; gate.again = false; scrollTo(0, 0); } render(); } bar(); const news = s.clash ? '그 사이 구글에서 바뀐 일정이라 저장하지 않았어요. 다시 확인해 주세요' : s.denied ? '구글이 허용하지 않아 원래 일정으로 되돌렸어요' : s.missing ? '그 사이 구글에서 지워진 일정이에요' : s.norevive ? '되살리지 못했어요. 구글 캘린더 휴지통에서 되살려 주세요' : s.both ? '두 곳에서 함께 고친 글이 있어 둘 다 남겼어요' : ''; if (s.state === 'ok' && news && s.at !== seenBoth) { seenBoth = s.at; toast(news); } if (dlg.open && ctx?.kind === 'settings' && s.state !== 'busy') settings(); });

let tt = 0;
function toast(t, undo) {
  toastEl.innerHTML = `<span>${V.esc(t)}</span>${undo ? '<button data-act="undo">되돌리기</button>' : ''}`; toastEl.classList.add('on');
  clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), undo ? 6000 : 4000);
}
const LOCKED = '다른 캘린더의 일정이라 구글 캘린더에서 고쳐 주세요';

// ---- 창 ----
// 아이폰은 자판이 올라와도 화면 높이가 그대로라, 실제로 보이는 높이와 자리를 재서 창이 그 안에 들어가게 한다
const seen = globalThis.visualViewport;
function fit() { if (!seen || seen.scale > 1.01) return; root.style.setProperty('--vh', Math.round(seen.height) + 'px'); root.style.setProperty('--vt', Math.round(seen.offsetTop) + 'px'); }
if (seen) { for (const n of ['resize', 'scroll']) seen.addEventListener(n, fit); fit(); }
function open(html, c) { ctx = c || null; fit(); dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; if (document.activeElement?.matches('header .tb')) dlg.querySelector('h2')?.focus(); }
const close = () => { if (dlg.open) dlg.close(); };
dlg.addEventListener('close', () => { if (ctx?.r) G.refuse(); ctx = null; // 고르지 않고 닫으면 연결하지 않는다
  dlg.innerHTML = ''; if (stale) render(); });
dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
// 맞추기가 끝나 창을 다시 그려도 보던 자리와 펼친 목록, 누르던 단추는 그대로 둔다
const settings = note => {
  const was = dlg.open && ctx?.kind === 'settings', y = dlg.scrollTop, on = was && document.activeElement?.dataset?.id, more = was && !!dlg.querySelector('.cals details')?.open;
  open(V.settingsSheet(st, note, more), { kind: 'settings' }); if (was && !note) dlg.scrollTop = y; if (on) [...dlg.querySelectorAll('.cals [data-id]')].find(b => b.dataset.id === on)?.focus({ preventScroll: true });
};
const val = id => dlg.querySelector('#' + id)?.value.trim() || '';
const err = t => { const e = dlg.querySelector('.err'); if (e) e.textContent = t; };
function ask(title, fields, label, ok) { open(V.askSheet(title, fields, label), { ok }); setTimeout(() => dlg.querySelector('input,textarea')?.focus(), 30); }

let install = null; // 안드로이드 크롬이 건네준 설치 창
addEventListener('beforeinstallprompt', e => { if (V.device() !== 'android') return; e.preventDefault(); install = e; });
const act = () => st.on || st.date; // 두 쪽 가운데 마지막으로 만진 날
function find(refText) {
  const [d, type, key, line, t] = JSON.parse(refText);
  const pool = d ? M.day(d).items : [...M.undated(), ...M.month(st.date.slice(0, 7) + '-01', type)];
  // 그 사이 구글에서 줄이 더해져 자리가 밀렸을 수 있으므로 글자까지 맞는 것을 고른다
  const same = pool.filter(x => x.type === type && x.key === key && x.t === t);
  return same.find(x => x.line === line) || same[0];
}
// 일정 한 건을 넣거나 고치는 창. b: { key, all(종일), from, to(마지막 날), s, e('HH:MM'), k, t, auto, ro, repeat }
const hhmm = ms => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const newBlock = (d, s, e) => { const a = M.at(d, s), z = M.at(d, e); eventForm({ from: ymd(new Date(a)), to: ymd(new Date(z)), s: hhmm(a), e: hhmm(z), k: 0, t: '' }); };
function openEvent(key) {
  if (key.startsWith('org')) { const e = O.find(key); if (e) open(V.orgSheet(e), { e }); return; }
  const r = S.recs.get(key); if (!r || r.gone) return;
  const f = r.f, p = M.titleOf(r), all = typeof f.s === 'string', base = { key, k: p.k, t: p.t, auto: p.auto, repeat: !!r.repeat, desc: f.desc, link: r.link };
  if (r.src === 'main') { const lock = M.lockOf(r); Object.assign(base, { ro: !!lock, lock, mine: !!M.calOf(r)?.mine, cal: (n => !n || /캘린더$/.test(n) ? n : n + ' 캘린더')(M.calOf(r)?.name || '') }, !lock && { main: true, k: 0, auto: false, t: f.title.trim(), guests: r.guests, other: r.other, rich: r.rich }); }
  eventForm(all ? { ...base, all, from: f.s, to: f.e > f.s ? addDays(f.e, -1) : f.s } : { ...base, from: ymd(new Date(f.s)), to: ymd(new Date(f.e)), s: hhmm(f.s), e: hhmm(f.e) });
}
// 지금 펼쳐 둔 첫날과 마지막 날
const span = () => { const a = st.view === 'month' ? st.date.slice(0, 7) + '-01' : st.view === 'week' ? weekStart(st.date) : st.date; return [a, st.view === 'month' ? addDays(addMonths(a, 1), -1) : addDays(a, st.view === 'week' ? 6 : st.mode === 'spread' ? 1 : 0)]; };
const shows = (from, to = from) => { const [a, z] = span(); return from <= z && to >= a; };
function eventForm(b) {
  open(V.entrySheet(b), { b, ok() {
    if (ctx.b.kind === 'todo') return keepTodo();
    const all = dlg.querySelector('#b-all').checked, from = val('b-ds'), k = ctx.b.k, t = val('b-t') || (k ? M.catName(k) : '') || (b.key && !b.k ? b.t : ''); let to = val('b-de');
    if (!t && !ctx.b.main) return err('이름을 적거나 색을 골라 주세요');
    if (!isDate(from) || !isDate(to)) return err('시작과 끝 날짜를 골라 주세요');
    if (to < from) return err('끝나는 날이 시작하는 날보다 빨라요');
    let s = from, e = addDays(to, 1);
    if (!all) {
      const on = (d, v) => { const m = /^(\d\d):(\d\d)/.exec(v); return m ? M.at(d, m[1] * 60 + +m[2]) : NaN; };
      s = on(from, val('b-s')); e = on(to, val('b-e')); if (Number.isNaN(s + e)) return err('시작과 끝 시간을 넣어 주세요');
      if (e <= s && to === from) e = on(addDays(to, 1), val('b-e')); // 밤 11시부터 1시까지처럼 적으면 다음 날 끝나는 것으로 본다
      if (e <= s) return err('끝이 시작보다 빨라요');
    }
    if (ctx.b.main) { if (!M.saveMain(b.key, { s, e, t, desc: dlg.querySelector('#b-d')?.value.trim() })) return err('지금은 이 일정을 고칠 수 없어요. 구글 캘린더에서 고쳐 주세요.'); close(); toast(`${b.cal}의 일정을 고쳤어요`, true); if (!shows(from, to)) go(st.view, from); return; }
    M.saveEvent(b.key, { s, e, k, t, desc: dlg.querySelector('#b-d').value });
    close(); if (!shows(from, to)) go(st.view, from);
  } });
  if (!b.key && !b.ro && !globalThis.matchMedia?.('(pointer: coarse)').matches) setTimeout(() => dlg.querySelector('#b-t')?.focus(), 30);
}
// 할 일 창에서 저장. st를 주면(했어요, 조금, 내일로) 그 표시까지 함께 바꾼다
function keepTodo(mark) {
  const { b } = ctx, t = val('b-t'), box = dlg.querySelector('#k-on'), on = !box || box.checked, d = on ? val('k-d') : '';
  if (!t) return err('할 일을 적어 주세요'); if (on && !isDate(d)) return err('날짜를 골라 주세요');
  if (!b.x) { M.addTodo(d, t, b.k); close(); if (d && !shows(d)) go(st.view, d); else if (!d) toast('날짜 없는 할 일에 적었어요', true); return; }
  if (!M.saveTodo(b.x, b.was, { t, k: b.k, d, st: mark })) return err(LOCKED);
  const back = b.back; close(); if (mark === 'moved') toast('내일 할 일에 다시 적었어요', true); else if (d !== b.was) toast(d ? `${+d.slice(5, 7)}월 ${+d.slice(8)}일로 옮겼어요` : '날짜 없는 할 일로 옮겼어요', true); else if (back) showList(back);
}
const problems = {
  noid: '구글 로그인용 ID가 아직 들어 있지 않아요.', popup_failed_to_open: '구글 창이 열리지 않았어요. 팝업 차단을 풀고 다시 눌러 주세요.', popup_closed: '구글 창이 닫혀서 연결하지 않았어요.',
  access_denied: '구글에서 허용하지 않아 연결하지 않았어요.', offline: '인터넷 연결을 확인하고 다시 눌러 주세요.',
};
const tell = t => { if (V.gated()) { close(); gate.note = t; render(); } else if (dlg.open) settings(t); else toast(t); };
const joined = (n, first) => { if (first) go('month', today()); toast(n && first ? `연결했어요. 적어 둔 기록 ${n}건을 구글로 옮기고 있어요` : '구글 캘린더와 연결했어요'); };
async function connect(o = {}) {
  const x = V.inApp(); if (x) return tell(`${x.name} 안에서는 구글이 로그인을 막아요. 사파리나 크롬에서 이 주소를 열어 주세요.`);
  const n = S.waiting(), first = !G.linked();
  try {
    const r = await G.connect({ again: gate.again, ...o }); gate.again = false;
    if (r.ask === 'miss') return open(V.missSheet(r), { r });
    if (r.ask === 'other') return whose(r);
    joined(n, first); if (o.again && !first && S.meta.readOn && !S.meta.writeOn) toast('수정은 허용하지 않아서 지금처럼 보기만 해요'); if (dlg.open) V.gated() || first ? close() : settings();
  } catch (e) {
    if (e.message === 'scope') { gate.again = true; return tell(`${V.permNames(e.miss.filter(k => k === 'own' || k === 'list'))} 권한이 빠져서 ${first ? '플래너를 열 수 없어요' : '저장할 수 없어요'}. 다시 눌러 그 칸을 체크해 주세요.`); }
    if (gate.again) gate.again = first; tell(problems[e.message] || '구글과 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  }
}
function whose(r) { const n = S.waiting(); open(V.menuSheet('다른 구글 계정이에요', [['acc-merge', `지금 기록을 ${V.esc(r.email)}에도 저장`], ['acc-fresh', `이 기기를 비우고 새 계정 기록만 보기${n ? ` (아직 못 보낸 ${n}건은 사라져요)` : ''}`], ['acc-no', '연결하지 않기']]), { r }); }
function enter(fresh) { const { r } = ctx, n = S.waiting(), first = !G.linked(); ctx = null; close(); G.accept(r.email, fresh); joined(fresh ? 0 : n, first); }

// ---- 누르기 ----
const step = n => st.view === 'month' ? addMonths(st.date, n) : addDays(st.date, n * (st.view === 'week' ? 7 : st.mode === 'spread' ? 2 : 1));
const lists = { goal: () => M.month(st.date.slice(0, 7) + '-01', 'goal'), month: () => M.month(st.date.slice(0, 7) + '-01', 'month'), undated: () => M.allUndated(), tasks: () => M.tasks(...span()) };
const showList = what => open(V.listSheet(what, lists[what](), what === 'tasks' && `${st.view === 'month' ? `${+st.date.slice(5, 7)}월` : '이 주'}의 할 일`, ctx?.kind === 'list' && ctx.what === what && dlg.querySelector('.fold')?.open), { kind: 'list', what });
const URLS = /https?:\/\/[^\s<]+[^\s<.,)]/;
const acts = {
  view: b => go(b.dataset.view, st.date), today: () => go(st.view, today()), prev: () => go(st.view, step(-1)), next: () => go(st.view, step(1)),
  open(b) { // 달에서 누르면 그 주로, 주에서 누르면 그 날로
    const d = b.dataset.day, week = st.view === 'month'; go(week ? 'week' : 'day', d, true); scrollTo(0, 0);
    if (week && st.mode === 'phone' && d !== weekStart(d)) app.querySelector(`.wd[data-day="${d}"]`)?.scrollIntoView?.();
  }, views() { go(V.nextView(st.view), st.date); scrollTo(0, 0); }, // 누를 때마다 월간, 주간, 일간으로 돈다
  'pick-day': b => ask('어느 날을 펼칠까요?', [{ id: 'd', label: '날짜', type: 'date', value: b.dataset.day }], '펼치기', () => { if (!isDate(val('d'))) return err('날짜를 골라 주세요'); const d = val('d'); close(); go('day', d); }),
  side() { st.side = !st.side; pref('side', st.side ? 1 : 0); render(); }, tray() { st.tray = !st.tray; if (!st.tray) st.tool = null; render(); },
  tool(b) {
    const t = b.dataset.tool === 't' ? 't' : +b.dataset.tool; st.tool = st.tool === t ? null : t; render();
    if (st.tool !== null && !pref('hint-' + (t === 't' || t === MEAL || !t ? t : 'c'))) { pref('hint-' + (t === 't' || t === MEAL || !t ? t : 'c'), 1); toast(t === 't' ? '시간표를 끌어서 일정 이름을 적어요' : t === MEAL ? '시간표를 끌어서 식사 시간을 표시해요' : t ? '시간표를 끌거나 할 일을 눌러 칠해요. 펜을 다시 누르면 내려놓아요' : '시간표를 끌거나 할 일을 눌러 지워요'); }
  },
  'pen-color': () => open(V.penSheet(act()), { d: act() }), 'set-pen': b => { M.setPen(ctx.d, b.dataset.name); close(); },
  deco: () => open(V.decoSheet(act(), st), { d: act() }), 'set-stamp': b => { M.setStamp(ctx.d, b.dataset.t); close(); },
  'stamp-own'() { const { d } = ctx; ask('도장 글씨', [{ id: 't', label: '14자까지', value: '', ph: '반차', max: 14 }], '찍기', () => { if (!val('t')) return err('글씨를 적어 주세요'); M.setStamp(d, val('t')); close(); }); },
  cover: b => { st.cover = b.dataset.c; pref('cover', st.cover); const { d } = ctx; render(); open(V.decoSheet(d, st), { d }); },
  diary: b => { open(V.diarySheet(b.dataset.day)); dlg.querySelector('textarea').focus(); },
  'memo-all': b => open(V.memoSheet(b.dataset.day)),
  'memo-new'(b) { const d = b.dataset.day; ask('쪽지 붙이기', [{ id: 'm', label: '메모나 링크 주소', area: 3, value: '' }], '붙이기', () => { if (!val('m')) return err('내용을 적어 주세요'); M.addMark(d, 'memo', val('m')); close(); }); },
  all: b => showList(b.dataset.what),
  'week-events': () => open(V.agendaSheet(M.agenda(...span())), { kind: 'agenda' }),
  'list-add'(b) { const w = b.dataset.what; if (w === 'tasks') { const [a] = span(), d = shows(today()) ? today() : a; return eventForm({ kind: 'todo', day: d, all: true, from: d, to: d, k: 0, t: '' }); } ask('더하기', [{ id: 'm', label: '내용', value: '' }], '더하기', () => { if (!val('m')) return err('내용을 적어 주세요'); w === 'undated' ? M.addTodo('', val('m')) : M.addMark(st.date.slice(0, 7) + '-01', w, val('m')); showList(w); }); },
  undo() { if (S.undo()) toast('되돌렸어요'); }, redo() { if (S.redo()) toast('다시 했어요'); },
  // 북마크는 브라우저가 단추로 넣지 못하게 막아 방법을 알려 준다. 안드로이드는 설치 창을 띄울 수 있으면 띄운다
  async home() { if (install) { const e = install; install = null; try { e.prompt(); await e.userChoice; } catch (_) { open(V.homeSheet(true)); } } else open(V.homeSheet(V.device() === 'android')); },
  async cal(b) { // 누르면 바로 보이고 사라진다. 구글에 있는 일정과 설정은 바꾸지 않는다
    const c = M.calendars().find(x => x.id === b.dataset.id); if (!c) return; const on = !M.calOn(c); M.setCal(c, on); b.setAttribute('aria-checked', on); err('');
    if (!on || c.id === 'own' || c.id === 'task') return; if (c.id === 'org') return G.pullOrgNow();
    if (!await G.fetchCal(c.id) && ctx?.kind === 'settings') err('켰어요. 일정은 구글과 다시 이어지면 나와요.');
  },
  'org-take'() { const { e } = ctx; M.keepEvent({ title: e.t, desc: e.desc || '', s: e.s, e: e.e }); close(); toast('내 일정으로 담았어요', true); },
  'todo-add'(b) { st.adding = b.dataset.day; const x = document.getElementById('add-todo-' + b.dataset.day); x.closest('.row').classList.add('on'); app.querySelector('.tkl .row.none')?.remove(); x.focus(); x.scrollIntoView?.({ block: 'nearest' }); },
  'ev-all'(b) { st.evAll = b.dataset.day; render(); },
  settings: () => settings(), guide: () => open(V.guideSheet()),
  search() { open(V.searchSheet(''), { kind: 'search' }); dlg.querySelector('#q').focus(); }, hit: b => { const d = b.dataset.day; close(); d ? go('day', d) : go('month', st.date); },
  sync() { if (!G.linked()) settings(); else if (G.status.state === 'wait') connect(); else if (G.status.state === 'error') settings(); else G.sync(true); },
  connect() { if (G.linked() && G.status.state !== 'wait') G.sync(true); else connect(); },
  remake() { close(); G.remakeCalendar(); },
  async disconnect() { if (S.waiting()) { settings('못 보낸 기록을 구글에 보내는 중이에요.'); await S.flush(); await G.sendAll(); } close(); gate.note = '연결을 끊었어요. 구글에 저장된 기록은 그대로예요.'; G.disconnect(); },
  'acc-merge': () => enter(), 'acc-fresh': () => enter(true), 'acc-no': close,
  'perm-again'() { ctx = null; close(); connect({ again: true }); }, 'perm-ok'() { const { r } = ctx; if (r.other) whose(r); else enter(); },
  async 'gate-copy'() { const u = location.origin + location.pathname; try { await navigator.clipboard.writeText(u); toast('주소를 복사했어요. 사파리나 크롬에 붙여 넣어 주세요'); } catch (_) { ask('주소를 길게 눌러 복사해 주세요', [{ id: 'u', label: '주소', value: u }], '닫기', close); setTimeout(() => dlg.querySelector('#u')?.select(), 40); } },
  tick(b) { const x = find(b.dataset.ref); if (!x) return; if (!(x.type === 'todo' ? M.setTodo(x, { st: M.todoOf(x).st === 'done' ? '' : 'done' }) : M.setItem(x, { done: !x.done }))) return toast(LOCKED); if (ctx?.kind === 'list') showList(ctx.what); },
  status(b) { // 빈 칸은 바로 끝냄, 이미 표시가 있으면 무엇으로 바꿀지 고른다
    const x = find(b.dataset.ref); if (!x) return; if (x.ro) return toast(LOCKED); if (st.tool !== null && st.view === 'day' && brush(x)) return;
    if (!M.todoOf(x).st) M.setTodo(x, { st: 'done' }); else acts['todo-menu'](b);
  },
  'todo-menu'(b) { const x = find(b.dataset.ref); if (!x) return; if (x.ro) return toast(LOCKED); const d = JSON.parse(b.dataset.ref)[0], { t, k, st: s } = M.todoOf(x); eventForm({ kind: 'todo', x, was: d, day: d, hint: today(), t, k, st: s, back: ctx?.kind === 'list' ? ctx.what : '' }); },
  'set-st': b => keepTodo(b.dataset.st),
  kind(b) { // 적던 이름과 색, 날짜는 그대로 두고 칸만 바꾼다
    const n = ctx.b, v = b.dataset.v; if ((n.kind === 'todo') === (v === 'todo')) return;
    if (n.kind === 'todo') { const d = val('k-d'); if (isDate(d)) { n.to = addDays(d, Math.max(0, daysBetween(n.from, n.to))); n.from = d; } }
    else { n.all = dlg.querySelector('#b-all').checked; n.s = val('b-s') || n.s; n.e = val('b-e') || n.e; n.desc = dlg.querySelector('#b-d').value; if (isDate(val('b-de'))) n.to = val('b-de'); if (isDate(val('b-ds'))) n.from = val('b-ds'); n.day = n.from; }
    n.t = val('b-t'); n.kind = v; eventForm(n);
  },
  't-del'() { const { x, back } = ctx; M.dropItem(x); close(); if (back) showList(back); toast('지웠어요', true); },
  'item-menu'(b) { const x = find(b.dataset.ref); if (x) open(V.menuSheet(x.t, [['m-edit', '고치기'], ['t-del', '지우기', 'danger']]), { x, back: ctx?.kind === 'list' ? ctx.what : '' }); },
  'memo-menu'(b) { const x = find(b.dataset.ref); if (x) open(V.menuSheet(x.t, [...(URLS.test(x.t) ? [[URLS.exec(x.t)[0], '링크 열기']] : []), ['m-edit', '고치기'], ['t-del', '지우기', 'danger']]), { x }); },
  'm-edit'() { const { x, back } = ctx, n = { goal: '목표', dday: '디데이' }[x.type] || '메모'; ask(n + ' 고치기', [{ id: 'm', label: n, area: 3, value: x.t }], '저장', () => { if (val('m')) M.setItem(x, { t: val('m') }); else M.dropItem(x); close(); if (back) showList(back); }); },
  'dday-menu'(b) { const x = find(b.dataset.ref); if (x) open(V.menuSheet(x.t, [['m-edit', '고치기'], ['t-del', '지우기', 'danger']]), { x }); },
  'dday-new': () => ask('디데이 더하기', [{ id: 't', label: '이름', value: '', ph: '토익 시험' }, { id: 'd', label: '날짜', type: 'date', value: addDays(today(), 7) }], '더하기', () => { if (!val('t')) return err('이름을 적어 주세요'); if (!isDate(val('d'))) return err('날짜를 골라 주세요'); M.addDday(val('d'), val('t')); close(); }),
  habit(b) { if ('fine' in b.dataset && globalThis.matchMedia?.('(pointer: coarse)').matches) return toast('하루나 한 주 화면에서 표시할 수 있어요'); M.toggleHabit(b.dataset.day, b.dataset.name) || toast(LOCKED); },
  'habit-new': () => ask('습관 더하기', [{ id: 't', label: '이름', value: '', ph: '물 2L', max: 30 }], '더하기', () => { const t = val('t'), h = M.settings().habits; if (!t) return err('이름을 적어 주세요'); if (h.includes(t)) return err('이미 있는 습관이에요'); M.saveSettings({ habits: [...h, t] }); close(); }),
  'habit-del': b => { M.saveSettings({ habits: M.settings().habits.filter(h => h !== b.dataset.name) }); settings('습관 목록에서 뺐어요. 이미 한 날의 기록은 그대로 남아요.'); },
  bcolor: b => { ctx.b.k = +b.dataset.k; dlg.querySelectorAll('.pick button').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  'time-new'(b) { const n = new Date(), h = b.dataset.day === today() ? Math.min(23, Math.max(6, n.getHours())) : 9; newBlock(b.dataset.day, h * 60, h * 60 + 60); },
  'event-new'(b) { const t = today(), d = b?.dataset.day || st.view === 'day' ? act() : shows(t) ? t : st.view === 'week' ? weekStart(st.date) : st.date.slice(0, 7) + '-01'; eventForm({ all: true, from: d, to: d, k: 0, t: '' }); },
  'b-del'() { const { x, key, back } = ctx.b; x ? M.dropItem(x) : S.del(key); close(); if (back) showList(back); toast('지웠어요', true); },
  'main-del'() { const { b } = ctx; open(V.menuSheet(`${b.cal}에서 이 일정을 지울까요?`, [['main-yes', `${b.repeat ? '이 날 것만 지우기' : '지우기'}${b.guests ? ` (참석자 ${b.guests}명에게서도 사라질 수 있어요)` : ''}`, 'danger'], ['no', '그대로 두기']]), { b }); },
  'main-yes'() { const { b } = ctx, r = S.recs.get(b.key); close(); if (!r || M.lockOf(r)) return toast('지금은 이 일정을 지울 수 없어요'); S.del(b.key); toast(`${b.cal}에서 지웠어요`, true); },
  allow() { close(); connect({ again: true }); }, // 구글 창에서 수정 권한을 새로 고르게 한다
  'open-event': b => openEvent(b.dataset.key),
  ok: () => ctx?.ok?.(),
  font: b => { st.plain = b.dataset.v; pref('plain', st.plain); render(); settings(); },
  export: save, import: () => dlg.querySelector('#file').click(),
  wipe() { const n = G.linked() ? S.waiting() : 0; open(V.menuSheet('이 기기의 기록을 지울까요?', [['wipe-yes', G.linked() ? `이 기기에서만 지우기${n ? ` (아직 못 보낸 ${n}건은 사라져요)` : ''}` : '모두 지우기 (되돌릴 수 없어요)', 'danger'], ['no', '그대로 두기']])); },
  async 'wipe-yes'() { close(); const l = G.linked(); if (l) G.disconnect(); await S.wipe(); S.meta.seeded = 1; S.saveMeta(); toast(l ? '이 기기에서 지우고 연결을 끊었어요. 구글에 있는 기록은 그대로예요.' : '지웠어요'); }, no: close,
  async leave() {
    settings('구글에 보내는 중이에요. 창을 닫지 말아 주세요.'); await S.flush(); const n = await G.leave();
    if (n) return settings(`${n > 0 ? `아직 구글에 보내지 못한 기록이 ${n}건 있어` : '구글과 맞추지 못해'} 지우지 않았어요. 다시 연결한 뒤 눌러 주세요.`);
    S.meta.seeded = 1; S.saveMeta(); close(); render(); toast('구글에 모두 보내고 이 기기에서 지웠어요. 구글 계정도 로그아웃해 주세요');
  },
  async 'clear-sample'() { await S.wipe(); S.meta.seeded = 1; S.saveMeta(); render(); toast('비웠어요. 이제 직접 적어 보세요'); },
};
let down = false, late = [];
const runLate = () => { const l = late; late = []; l.forEach(f => f()); };
document.addEventListener('pointerdown', () => { down = true; }, true);
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { setTimeout(() => { down = false; runLate(); }, 350); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-act]'); down = false; runLate(); if (!b || b.matches('.wd') && e.target.matches('input')) return;
  const f = acts[b.dataset.act]; if (f) { e.preventDefault(); f(b); }
});

// ---- 쓰기 ----
// 형광펜을 들고 할 일을 누르면 분류를 붙이고 끝냄, 지우개면 색과 표시를 지운다
const brush = x => { const t = st.tool; if (t === 't' || t === MEAL) return false; if (x.ro) { toast(LOCKED); return true; } M.setTodo(x, t ? { k: t, st: 'done' } : { k: 0, st: '' }); return true; };
const onInput = e => {
  const x = e.target, d = x.dataset; if (!d.edit) return; const mir = x.previousElementSibling; if (mir?.classList.contains('mir')) mir.textContent = x.value;
  typing = true;
  try {
    if (d.edit === 'say' || d.edit === 'diary') {
      // 쓰는 동안 구글에서 온 글이 있으면 지우지 않고 합친다
      const now = M.day(d.day)[d.edit], was = x.was ?? x.defaultValue, v = now === was || now === was.trim() ? x.value : mergeText(was, x.value, now).text;
      d.edit === 'say' ? M.setSay(d.day, v) : M.setDiary(d.day, v); x.was = v;
      if (v !== x.value) { if (e.isComposing) x.late = v; else swap(x, v); }
    } else if (x.value.trim()) {
      const i = find(d.ref);
      if (!i) toast('다른 곳에서 바뀐 항목이에요. 아래에 새로 적어 주세요');
      else if (!(d.edit === 'todo' ? M.setTodo(i, { t: x.value }) : M.setItem(i, { t: x.value }))) toast(LOCKED);
      else { const r = JSON.parse(d.ref), n = (r[0] ? M.day(r[0]).items : [...M.undated(), ...M.month(st.date.slice(0, 7) + '-01', r[1])]).find(y => y.key === i.key && y.line === i.line); if (n) { r[3] = n.line; r[4] = n.t; d.ref = JSON.stringify(r); } }
    }
  } finally { typing = false; }
};
app.addEventListener('input', onInput); dlg.addEventListener('input', onInput);
function swap(x, v) { // 커서 앞의 글은 그대로 두고 바꿔 넣는다
  const at = x.selectionStart, tail = x.value.length - at, keep = v.startsWith(x.value.slice(0, at)); x.value = v; const p = keep ? at : Math.max(0, v.length - tail); x.setSelectionRange(p, p);
}
for (const box of [app, dlg]) box.addEventListener('compositionend', e => { const x = e.target; if (x.late !== undefined) { const v = x.late; delete x.late; setTimeout(() => { if (x.was === v) swap(x, v); }, 0); } });
function commit(x) {
  const v = x.value.trim(), [type, d] = x.dataset.add.split('|'); if (!v) return; x.value = '';
  if (type === 'todo') M.addTodo(d, v); else M.addMark(d, type, v);
}
app.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return; // 한글을 조합하는 중의 엔터는 넘긴다
  const x = e.target;
  if (x.dataset.add) { e.preventDefault(); commit(x); } else if (x.dataset.edit) x.blur();
});
dlg.addEventListener('focusout', e => { const x = e.target; if (x.dataset.edit === 'diary') setTimeout(() => M.sweep(x.dataset.day), 0); });
app.addEventListener('focusout', e => {
  const x = e.target; if (rendering) return;
  const f = () => {
    if (x.dataset.add) commit(x);
    if (x.dataset.edit === 'say') M.sweep(x.dataset.day);
    if ((x.dataset.edit === 'todo' || x.dataset.edit === 'goal') && !x.value.trim()) { const i = find(x.dataset.ref); if (i && M.dropItem(i)) toast('지웠어요', true); }
    if (stale && !editing()) render();
  };
  if (down) late.push(f); else setTimeout(f, 0); // 단추를 누르는 도중에 화면이 바뀌어 눌림이 사라지지 않게 한다
});
dlg.addEventListener('input', e => { if (e.target.id === 'q') dlg.querySelector('#hits').innerHTML = V.hits(e.target.value); });
dlg.addEventListener('change', e => {
  const x = e.target;
  if (x.dataset.cat) { const v = x.value.replace(/[\[\]=\n]/g, '').trim(); if (v) M.saveSettings({ cats: { ...M.settings().cats, [x.dataset.cat]: v } }); }
  if (x.id === 'k-on') dlg.querySelector('.ev').classList.toggle('nodate', !x.checked);
  if (x.id === 'b-all') dlg.querySelector('.ev').classList.toggle('allday', x.checked);
  if (x.id === 'b-ds' && isDate(x.value)) { const e = dlg.querySelector('#b-de'), was = x.dataset.was; if (isDate(e.value) && isDate(was)) e.value = addDays(x.value, Math.max(0, daysBetween(was, e.value))); x.dataset.was = x.value; } // 시작을 옮기면 며칠짜리인지는 그대로 둔다
  if (x.id === 'file' && x.files[0]) load(x.files[0]);
});
dlg.addEventListener('keydown', async e => {
  if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.target.tagName !== 'INPUT') return;
  e.preventDefault();
  if (e.target.id === 'q') { const q = e.target.value; await G.searchGoogle(q).catch(() => {}); if (ctx?.kind === 'search') dlg.querySelector('#hits').innerHTML = V.hits(q); } else ctx?.ok?.();
});
document.addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) || dlg.open || closed) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? S.redo() : S.undo(); }
  else if (e.key === 'Escape' && st.tool !== null) { st.tool = null; render(); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.altKey && !e.ctrlKey && !e.metaKey && e.target === document.body) go(st.view, step(e.key === 'ArrowLeft' ? -1 : 1));
  else if (e.key === '/' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); acts.search(); }
});

// ---- 시간표 칠하기 ----
let paint = null, swallow = false;
// 시간표에서 손을 떼며 창이 열릴 때, 같은 손짓의 누름이 창 안의 단추에 닿지 않게 한다
document.addEventListener('pointerdown', () => { swallow = false; }, true);
document.addEventListener('click', e => { if (swallow && e.detail) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
const minuteAt = (six, x) => { const r = six.getBoundingClientRect(); return six.dataset.h * 60 + Math.min(5, Math.max(0, Math.floor((x - r.left) / r.width * 6))) * 10; };
const marking = () => st.view === 'day' && st.tool !== null && st.tool !== 't' && st.tool !== MEAL;
app.addEventListener('pointerdown', e => {
  const page = e.target.closest?.('.page.day'); if (page && page.dataset.day !== act()) { st.on = page.dataset.day; const i = app.querySelector('.ink i'); if (i) i.style.background = M.penColor(st.on); }
  if (st.tool === null || e.button) return;
  const six = e.target.closest?.('.six'), box = six?.closest('.tt'); if (!box || box.classList.contains('mini')) return;
  document.activeElement?.blur?.(); e.preventDefault();
  const m = minuteAt(six, e.clientX); paint = { box, day: box.dataset.day, a: m, z: m, id: e.pointerId, key: e.target.closest('.seg')?.dataset.key };
  if (!paint.key) preview();
});
app.addEventListener('click', e => { // 펜을 들지 않았을 때: 일정을 누르면 고치고, 빈 칸을 누르면 그 시간에 새로 적는다
  const f = marking() && e.target.closest?.('.row .tx')?.querySelector('[data-edit=todo]'); if (f) { const x = find(f.dataset.ref); if (x) brush(x); return; }
  const six = e.target.closest?.('.tt:not(.mini) .six'); if (!six || st.tool !== null) return;
  const d = six.closest('.tt').dataset.day, key = e.target.closest('.seg')?.dataset.key;
  if (key) openEvent(key); else newBlock(d, six.dataset.h * 60, six.dataset.h * 60 + 60);
});
addEventListener('pointermove', e => {
  if (!paint || e.pointerId !== paint.id) return;
  const six = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.six'); if (!six || !paint.box.contains(six)) return;
  const m = minuteAt(six, e.clientX); if (m !== paint.z) { paint.z = m; paint.moved = true; preview(); }
});
addEventListener('pointerup', e => {
  if (!paint || e.pointerId !== paint.id) return; const p = paint; paint = null; clearPreview();
  if (p.key && !p.moved && st.tool) { swallow = true; return openEvent(p.key); }
  const s = Math.min(p.a, p.z); let z = Math.max(p.a, p.z) + 10;
  if (st.tool === 't') { swallow = true; if (z - s < 30) z = s + 60; newBlock(p.day, s, z); }
  else if (st.tool === MEAL) { if (!p.moved) z = Math.min(M.D1, s + 60); M.paint(p.day, s, z, MEAL, s < 600 ? '아침' : s < 960 ? '점심' : s < 1320 ? '저녁' : '야식'); }
  else if (st.tool) M.paint(p.day, s, z, st.tool); else M.erase(p.day, s, z);
  if (stale) render();
});
addEventListener('pointercancel', () => { paint = null; clearPreview(); });
const clearPreview = () => app.querySelectorAll('.pre-seg').forEach(x => x.remove());
function preview() {
  clearPreview(); const s = Math.min(paint.a, paint.z), z = Math.max(paint.a, paint.z) + 10;
  paint.box.querySelectorAll('.six').forEach(six => {
    const a = six.dataset.h * 60, l = Math.max(s, a), r = Math.min(z, a + 60); if (r <= l) return;
    const b = document.createElement('b'); b.className = 'pre-seg ' + (st.tool > 0 && st.tool < MEAL ? 'k' + st.tool : 'rubbing'); b.style.cssText = `left:${(l - a) / .6}%;width:${(r - l) / .6}%`; six.append(b);
  });
}

// ---- 파일로 내보내기, 가져오기 ----
async function save() {
  const data = JSON.stringify({ app: 'planner', format: 2, savedAt: new Date().toISOString(), recs: S.live().filter(r => r.src !== 'main').map(({ src, f }) => ({ src, f })) }, null, 1), name = `${APP.name} ${APP.edition}-${today()}.json`;
  if (globalThis.claude?.use) { const d = await claude.use('downloads').catch(() => null); if (d) { try { await d.save({ filename: name, data }); } catch (_) {} return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
export function restore(data) {
  if (data?.app !== 'planner' || !Array.isArray(data.recs)) throw new Error('format');
  let n = 0; const has = new Set(S.live().map(r => JSON.stringify([r.src, r.f.title, r.f.s ?? r.f.due, r.f.desc ?? ''])));
  S.batch(() => { for (const { src, f } of data.recs) {
    if (!f || typeof f !== 'object') continue; const s = v => typeof v === 'string' ? v : '';
    if (src === 'set') { if (!S.recs.has('settings')) S.create('set', { desc: s(f.desc) }, 'settings'); continue; }
    const day = isDate(s(f.s)) && isDate(s(f.e)), ms = Number.isFinite(f.s) && Number.isFinite(f.e);
    if (!(src === 'task' ? s(f.title) : src === 'cal' && (day || ms)) || has.has(JSON.stringify([src, f.title, f.s ?? f.due, f.desc ?? '']))) continue;
    S.create(src, src === 'task' ? { title: f.title, notes: s(f.notes), due: isDate(s(f.due)) ? f.due : '', done: !!f.done } : { title: s(f.title), desc: s(f.desc), s: f.s, e: f.e }); n++;
  } });
  return n;
}
async function load(file) {
  try { const n = restore(JSON.parse(await file.text())); close(); toast(n ? `${n}건을 가져왔어요` : '새로 가져올 기록이 없어요', n > 0); }
  catch (_) { settings(APP.name + '에서 내보낸 파일이 아니라서 가져오지 않았어요.'); }
}

// ---- 시작 ----
let rw = 0;
let size = innerWidth;
addEventListener('resize', () => { // 글자판이 올라와 높이만 줄었을 때는 종이 크기를 그대로 둔다
  if (innerWidth === size && editing()) return; size = innerWidth; clearTimeout(rw); rw = setTimeout(() => { const was = st.mode; layout(); if (st.mode !== was) render(); }, 60);
});
// 새 버전: 열어 둔 채로 두었다가 돌아와도 새 판으로 바뀐다. 쓰는 중이면 다음 기회로 미루고, 같은 버전으로는 한 번만 다시 연다
let asked = 0;
async function fresh() {
  if (CONFIG.sample || location.protocol !== 'https:' || Date.now() - asked < 6e4) return; asked = Date.now();
  try {
    const r = await fetch(BASE + 'config.js', { cache: 'no-cache' }), v = r.ok && /VERSION = '([\d.]+)'/.exec(await r.text())?.[1];
    if (!v || v === VERSION || sessionStorage.getItem('planner-new') === v) return;
    const mine = performance.getEntriesByType('resource').map(e => e.name).filter(u => u.startsWith(location.origin + '/') && /\.(js|css|webmanifest)$/.test(u));
    await Promise.all([location.href.split('#')[0], ...new Set(mine)].map(u => fetch(u, { cache: 'reload' })));
    if (editing() || paint || dlg.open || G.status.state === 'busy') { asked = 0; return; }
    await S.flush(); sessionStorage.setItem('planner-new', v); location.reload();
  } catch (_) {}
}
addEventListener('hashchange', () => { route(); render(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) S.flush(); else { if (!editing()) render(); G.soon(0, G.stale()); fresh(); } });
addEventListener('pagehide', () => S.flush()); addEventListener('online', () => G.soon(0, true));
let last = today();
setInterval(() => { if (document.hidden) return; if (today() !== last) { if (st.date === last) st.date = today(); last = today(); } if (!editing() && !paint && !dlg.open) render(); G.soon(0); }, 60e3);

if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover'); // 아이폰은 글자를 누를 때 화면이 커지는 것만 막히고, 손으로 키우기는 된다
// 아이폰의 홈 화면 앱에서는 구글 로그인 창이 돌아오지 않을 수 있어, 아이콘을 누르면 브라우저에서 열리게 한다
if (V.device() === 'ios' && !navigator.standalone) document.querySelectorAll('link[rel=manifest], meta[name=apple-mobile-web-app-capable]').forEach(e => e.remove());
await S.open(); route(true);
if (CONFIG.sample && !S.meta.seeded && !S.recs.size) { const { fill } = await import('./sample.js'); typing = true; fill(); typing = false; S.forgetUndo(); S.meta.seeded = S.meta.sample = 1; S.saveMeta(); }
render(); if (!closed && !G.linked() && !pref('hello')) { pref('hello', 1); open(V.helloSheet()); }
G.boot(); G.warm(); fresh(); G.lookAt(st.date);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !CONFIG.sample) navigator.serviceWorker.register(BASE + 'sw.js').then(() => BRAND && navigator.serviceWorker.ready.then(r => r.active.postMessage({ keep: [location.pathname, new URL(`${BASE}brands/${INK}`, location.href).pathname] }))).catch(() => {});

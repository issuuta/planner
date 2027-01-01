import * as S from './store.js';
import * as M from './model.js';
import * as G from './google.js';
import { COLORS, MEAL, PENS } from './syntax.js';
import { parse, today, addDays, weekStart, WEEK, dow, dday, monthDays, pad, daysBetween } from './dates.js';
import { APP, CONFIG, VERSION } from '../config.js';
import { BASE, BRAND, DOCS, LITE, logo, logoSize } from './brand.js';
import * as O from './org.js';
const TICK = '<svg viewBox="0 0 12 12"><path d="M2.800 6.300l2.200 2.200 4.300-4.800"/></svg>';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// 아이콘은 모두 직접 그린 선 그림
const P = {
  left: 'M14.5 5.5L8 12l6.5 6.5', right: 'M9.5 5.5L16 12l-6.5 6.5', search: 'M10.8 4.8a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15.2 15.2l4.3 4.3',
  undo: 'M8.5 6L5 9.5 8.5 13M5.5 9.5H14a5 5 0 0 1 0 10h-3.5', redo: 'M15.5 6L19 9.5 15.5 13M18.5 9.5H10a5 5 0 0 0 0 10h3.5',
  month: 'M5 6.5h14v13H5zM5 10.5h14M9 4.5v4M15 4.5v4M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01', week: 'M4.5 6h15v12h-15zM9.5 6v12M14.5 6v12', day: 'M7 4.5h7.5L18 8v11.5H7zM14 4.5V8.5h4M9.8 12h5.4M9.8 15.5h5.4',
  side: 'M4.5 6h15v12h-15zM14 6v12', x: 'M7 7l10 10M17 7L7 17', plus: 'M12 6v12M6 12h12', link: 'M10.2 13.8l3.6-3.6M9.4 10.6l-2 2a2.9 2.9 0 0 0 4.1 4.1l2-2M14.6 13.4l2-2a2.9 2.9 0 0 0-4.1-4.1l-2 2',
  mark: 'M7.5 4.5h9v15L12 15.800 7.500 19.500z', share: 'M12 14.500V3.800M8.300 7.300L12 3.600l3.700 3.700M8.500 10.500H6v9.500h12v-9.500h-2.500',
  text: 'M6 18.5h12M8.2 15.2l.7-2.8 6.8-6.8 2.1 2.1-6.8 6.8z', deco: 'M12 4.8l1.9 4.6 4.9.4-3.7 3.2 1.1 4.8-4.2-2.6-4.2 2.6 1.1-4.8-3.7-3.2 4.9-.4z', pens: 'M7 19.5l1-4L16.5 7l3 3L11 18.5zM14.5 9l3 3',
  set: 'M12 9.200a2.800 2.800 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600zM10.700 4.500h2.600l.5 2.100 1.700.7 1.900-1.100 1.800 1.800-1.100 1.900.7 1.700 2.100.5v2.600l-2.100.5-.7 1.700-.1-.1 1.200 2-1.800 1.800-1.900-1.100-1.700.7-.5 2.100h-2.600l-.5-2.100-1.700-.7-1.900 1.100-1.800-1.800 1.100-1.900-.7-1.700-2.100-.5v-2.600l2.100-.5.7-1.700-1.100-1.900 1.800-1.800 1.900 1.100 1.700-.7z', more: 'M6 12h.01M12 12h.01M18 12h.01',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const FORK = '<svg class="fork" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4"/><path d="M8 6.8v3.4a1.900 1.900 0 0 0 3.800 0V6.800M9.900 6.800V17.200M15.600 17.200V6.800q-2 1.400-2 5h2"/></svg>';
const MARK = { half: '<path d="M10 4.400l5.900 10.400H4.100z"/>', moved: '<path d="M3.800 10h12M11.400 5.600l4.500 4.400-4.500 4.400"/>', '': '' };
const mark = st => `<svg class="mk" viewBox="0 0 20 20" aria-hidden="true">${MARK[st] || ''}</svg>`;
// 할 일의 체크 칸. 월간, 주간, 일간이 모두 이것 하나를 쓴다: 끝내면 분홍 칸에 체크, 글자는 흐려지고 취소선
const sq = st => `<span class="sq ${st}">${st === 'done' ? TICK : st ? mark(st) : ''}</span>`;
const SAY = { done: '했어요', half: '조금 했어요', moved: '다른 날로 옮겼어요', '': '아직' };
const marker = k => `<svg class="mkr k${k}" viewBox="0 0 60 18" aria-hidden="true"><path class="c" d="M2.500 7.200L11 2h18v14H11l-8.500-5.200q-1.400-1.800 0-3.600z"/><path class="g" d="M13 5h13" /><path class="w" d="M29 1.400h25a4 4 0 0 1 4 4v7.200a4 4 0 0 1-4 4H29z"/><path class="c" d="M33 1.400h4v15.200h-4z"/></svg>`;
const hm = (m, big) => { const h = Math.floor(m / 60), r = m % 60, u = t => big ? `<small>${t}</small>` : t; return `${h ? h + u('H') : ''}${h && r && !big ? ' ' : ''}${r || !h ? r + u('M') : ''}`; };
const tone = d => M.day(d).holiday || dow(d) === 0 ? 'sun' : dow(d) === 6 ? 'sat' : '';
export const ref = (x, d) => esc(JSON.stringify([d || '', x.type, x.key, x.line, x.t]));
const URLRE = /https?:\/\/[^\s<]+[^\s<.,)]/;
const host = u => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').slice(0, 26);

// ---- 하루 한 쪽 ----
function row(x0, d) {
  const x = M.todoOf(x0), r = ref(x0, d);
  return `<li class="row ${x.st} ${x.k ? 'k' + x.k : ''}"><button class="cat ${x.k ? '' : 'nil'}" data-act="todo-menu" data-ref="${r}" aria-label="할 일 고치기${x.k ? `, 분류 ${esc(M.catName(x.k))}` : ''}">${x.k ? esc(M.catName(x.k)) : '분류'}</button><div class="tx"><input class="ln" id="t-${x.key}-${x.line}" data-edit="todo" data-ref="${r}" value="${esc(x.t)}" title="${esc(x.t)}" aria-label="할 일" autocomplete="off" ${x0.ro ? 'readonly' : ''}></div><button class="box" data-act="status" data-ref="${r}" aria-label="${esc(x.t)}: ${SAY[x.st]}">${sq(x.st)}</button></li>`;
}

// 그날의 할 일, 적는 줄, 그 아래 날짜 없는 할 일. [줄 수, 내용]
function taskRows(d, some, adding) {
  let out = M.of(d, 'todo').map(x => row(x, d)).join('');
  if (!out && !some.length) out = `<li class="row none"><button data-act="todo-add" data-day="${d}">할 일이 없어요. 눌러서 더하기</button></li>`; // 적는 줄은 제목의 +나 이 줄을 누를 때만 나온다
  out += `<li class="row add ${adding ? 'on' : ''}"><div class="tx"><input class="ln" id="add-todo-${d}" data-add="todo|${d}" placeholder="할 일 적기" aria-label="할 일 적기" enterkeyhint="done" autocomplete="off"></div><span class="box">${sq('')}</span></li>`;
  if (some.length) {
    const top = 3; out += '<li class="row sep"><button data-act="all" data-what="undated">날짜 없는 할 일</button></li>' + some.slice(0, top).map(x => row(x, '')).join('');
    if (some.length > top) out += `<li class="row"><button class="tx" data-act="all" data-what="undated"><span class="ln quiet">${some.length - top}개 더 보기</span></button></li>`;
  }
  return out;
}
// 그날의 일정: 종일과 여러 날, 그다음 시작 시간 순서
// 폰에서는 일정이 많아도 할 일이 너무 내려가지 않게 다섯 개까지만 펴 두고 나머지는 접는다. 모양은 주간의 일정 막대와 같다
function eventRows(d, fold) {
  const all = M.events(d), l = fold && all.length > 6 ? all.slice(0, 5) : all, hid = all.length - l.length;
  return l.map(b => [b, ...M.whenOf(b, d)]).map(([b, a, z]) => `<li class="row ev ${b.k ? 'k' + b.k : ''} ${b.org ? 'org' : ''}"><button class="tx" data-act="open-event" data-key="${b.key}" data-day="${d}" title="${esc(b.t)}"><span class="cat">${a}</span><span class="ln">${esc(b.t)}</span>${z ? `<em>${z}</em>` : ''}${b.org ? `<small>${esc(O.org.tag)}</small>` : ''}</button></li>`).join('') + (hid ? `<li class="row"><button class="tx" data-act="ev-all" data-day="${d}"><span class="ln quiet">일정 ${hid}개 더 보기</span></button></li>` : '') + (l.length ? '' : `<li class="row none"><button data-act="event-new" data-day="${d}">${M.calShown('own') ? '일정이 없어요. 눌러서 더하기' : '플래너 일정을 꺼 두었어요'}</button></li>`);
}
// 하루의 섹션 제목: 주간과 같은 빗금 제목표, 오른쪽 끝에 +
const sec = (t, k, cls, act, say, d, more = '') => `<div class="sec ${cls}">${tape(t, k)}${more}${act ? `<button class="plus" data-act="${act}" data-day="${d}" aria-label="${say}" title="${say}">${icon('plus')}</button>` : ''}</div>`;
export function timetable(d, mini) {
  const list = M.lanes(M.day(d).blocks), now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
  const nowAt = d === today() && nm >= M.D0 ? nm : d === addDays(today(), -1) && nm < M.D0 ? nm + 1440 : -1;
  let out = '';
  for (let h = 6; h < 30; h++) {
    const a = h * 60, z = a + 60;
    const segs = list.filter(b => b.s < z && b.e > a).map(b => {
      const s = Math.max(b.s, a), e = Math.min(b.e, z), first = b.s >= a || h === 6, end = b.e <= z, pos = `left:${(s - a) / .6}%;width:${(e - s) / .6}%;top:${b.lane * 100 / b.lanes}%;height:${100 / b.lanes}%`;
      if (b.meal) return `<b class="seg meal" data-key="${b.key}" style="${pos}" title="${esc(b.t)}">${mini ? '<i class="ln2"></i>' : `${first ? FORK : '<i class="turn"></i>'}<i class="ln2 ${end ? '' : 'down'}"></i>${end ? '<i class="tipp"></i>' : ''}`}</b>`;
      const show = !mini && !b.auto && (first && (e - s >= 20 || end) || (!first && a - b.s < 20 && Math.floor(b.s / 60) === h - 1));
      return `<b class="seg ${b.k ? 'k' + b.k : 'plain'} ${b.ro ? 'ro' : ''} ${b.lanes > 1 ? 'thin' : ''}" data-key="${b.key}" style="${pos}" title="${esc(b.t)}">${show ? `<span>${esc(b.t)}</span>` : ''}</b>`;
    }).join('');
    out += `<div class="hr"><span class="hn">${(h + 11) % 12 + 1}</span><div class="six" data-h="${h}">${segs}${nowAt >= a && nowAt < z ? `<em style="left:${(nowAt - a) / .6}%"></em>` : ''}</div></div>`;
  }
  return `<div class="tt ${mini ? 'mini' : ''}" data-day="${d}" ${mini ? '' : 'role="img" aria-label="시간표. 형광펜을 고르고 끌어서 칠해요"'}>${out}</div>`;
}
function slots(d) {
  const l = M.of(d, 'memo'), out = [];
  l.slice(0, l.length > 3 ? 2 : 3).forEach(x => { const u = URLRE.exec(x.t)?.[0], t = u ? x.t.replace(u, '').trim() : x.t; out.push(`<button class="note" data-act="memo-menu" data-ref="${ref(x, d)}"><span>${esc(t || host(u))}</span>${u && t ? `<small>${esc(host(u))}</small>` : ''}</button>`); });
  if (l.length > 3) out.push(`<button class="note more" data-act="memo-all" data-day="${d}"><span>+${l.length - 2}</span></button>`);
  return out.join('');
}
const HK = [3, 1, 5, 2, 6, 4];
const WM = `<span class="wm">${APP.mark.replace('uu', '<b>uu</b>')} <small>${APP.edition}</small></span>`;
const hk = i => HK[i % HK.length];
const chip = (h, i, d) => { const on = M.habitOn(d, h); return `<button class="hb k${hk(i)}" data-act="habit" data-day="${d}" data-name="${esc(h)}" aria-pressed="${on}"><i>${on ? '<svg viewBox="0 0 12 12"><path d="M2.800 6.300l2.200 2.200 4.300-4.800"/></svg>' : ''}</i>${esc(h)}</button>`; };
const stamp = o => o.stamps.length ? `<span class="stamp">${esc(o.stamps[0].t)}</span>` : '';

// ---- 한 달, 한 주, 하루: 위로 넘기는 한 장 ----
const tape = (t, k) => `<h3 class="tape k${k}"><span>${t}</span></h3>`;
const head = (d, sub) => { const m = parse(d); return `<header class="mh"><h2><span>${MONTH[m.getMonth()]}</span></h2><div><b><i>issue</i>${m.getMonth() + 1}</b><small>${sub || m.getFullYear()}</small></div></header>`; };
function stack(o) { // 하루에 쓴 시간을 색깔별로 이은 작은 막대
  const by = M.byColorAll(o.blocks), sum = M.total(o.blocks), all = Object.values(by).reduce((a, b) => a + b, 0);
  return all ? `<div class="stk"><span>${Object.entries(by).map(([k, m]) => `<i class="k${k}" style="width:${Math.min(100, m / 6.3)}%"></i>`).join('')}</span><small>${sum ? hm(sum) : ''}</small></div>` : '';
}
const line = (x, d) => `<span class="en ${x.ev || x.dd ? 'ev' : ''} ${x.org ? 'org' : ''} ${x.k ? 'k' + x.k : ''} ${x.st || ''}"><i></i><span>${esc(x.t)}</span>${x.todo ? sq(x.st) : ''}</span>`;
const entries = (o, d) => [...o.items.filter(x => x.type === 'dday').map(x => ({ t: x.t, dd: 1 })), ...M.events(d).filter(b => !(b.n > 1)).map(b => ({ t: b.t, k: b.k, ev: 1, org: b.org })), ...o.items.filter(x => x.type === 'todo').map(x => ({ ...M.todoOf(x), todo: 1 }))];
// 여러 날 일정: 날짜 칸 위에 끊기지 않는 막대로 그린다. 이름은 왼쪽 끝에 한 번
const bars = (w, row) => w.list.map(b => `<button class="mb ${b.k ? 'k' + b.k : ''} ${b.open ? 'a' : ''} ${b.shut ? 'z' : ''} ${b.org ? 'org' : b.ro ? 'ro' : ''} ${b.thin ? 'thin' : ''}" style="--c:${b.at};--w:${b.len};--l:${b.lane};--r:${row}" data-act="open-event" data-key="${b.key}" title="${esc(b.t)}" aria-label="${esc(b.t)}, ${md(b.from)}부터 ${md(b.to)}까지"><span>${esc(b.t)}</span></button>`).join('');
const checks = (l, kind, d, dotted) => l.map(x => `<li class="ck ${x.done ? 'done' : ''} ${dotted}"><button class="sq" data-act="tick" data-ref="${ref(x)}" role="checkbox" aria-checked="${!!x.done}" aria-label="${esc(x.t)}">${x.done ? TICK : ''}</button><input class="ln" id="g-${x.key}-${x.line}" data-edit="${kind}" data-ref="${ref(x)}" value="${esc(x.t)}" aria-label="목표" autocomplete="off"></li>`).join('');
const more = (what, n) => `<li class="ck"><button class="ghost" data-act="all" data-what="${what}">${n}개 더 보기</button></li>`;
const addLine = (id, what, ph, cls = '') => `<li class="ck ${cls}"><span class="sq off"></span><input class="ln" id="${id}" data-add="${what}" placeholder="${ph}" aria-label="${ph}" enterkeyhint="done" autocomplete="off"></li>`;

// 월간과 주간의 할 일 상자: 보는 달이나 주의 할 일 먼저, 가는 줄 아래에 날짜 없는 할 일. 오른쪽 날짜를 누르면 할 일 창이 열린다
const task = x0 => { const x = M.todoOf(x0), d = x0.on || '', r = ref(x0, d), on = x.st === 'done'; return `<li class="ck dash ${on ? 'done' : ''} ${x.k ? 'k' + x.k : ''}"><button class="sq" data-act="tick" data-ref="${r}" role="checkbox" aria-checked="${on}" aria-label="${esc(x.t)}">${on ? TICK : ''}</button><input class="ln" id="g-${x.key}-${x.line}" data-edit="todo" data-ref="${r}" value="${esc(x.t)}" aria-label="할 일" autocomplete="off" ${x0.ro ? 'readonly' : ''}><button class="when" data-act="todo-menu" data-ref="${r}" aria-label="${esc(x.t)}, ${d ? md(d) : '날짜 없음'}. 고치기">${d ? `${+d.slice(8)} ${WEEK[dow(d)]}` : '날짜'}</button></li>`; };
// 컴퓨터의 주간은 옆 칸이 좁아서 나머지 개수를 제목 옆에 적고, 날짜 없는 할 일은 한 줄로 줄인다
const rest = (n, act) => n > 0 ? `<button type="button" class="rest" ${act}>${n}개 더</button>` : '';
// 컴퓨터의 오른쪽 칸 제목: 끝에 +
const tt1 = (t, k, act, say) => `<div class="tt1">${tape(t, k)}${act ? `<button class="plus" data-act="${act}" aria-label="${say}" title="${say}">${icon('plus')}</button>` : ''}</div>`;
// 오른쪽 칸에 남은 높이에 몇 줄이 들어가는지
const fits = (left, line) => Math.max(1, Math.min(3, Math.floor(left / line)));
function taskBox(a, z, cap, less) {
  const l = M.tasks(a, z), u = M.someday(a, z), now = today() >= a && today() <= z, line = less ? '' : 1, pc = cap < 7, n = pc || l.length > cap + 1 ? cap : l.length;
  const none = l.length || now ? '' : '<li class="ck dash"><button class="ghost" data-act="list-add" data-what="tasks">할 일이 없어요. 눌러서 더하기</button></li>';
  const sep = '<li class="cksep"><button data-act="all" data-what="undated">날짜 없는 할 일</button></li>', add = M.tasksOn() ? addLine('add-undated', 'todo|', '날짜 없이 적기', 'dash') : '';
  const some = !now ? '' : line ? u.length ? `<li class="ck dash"><button class="ghost" data-act="all" data-what="undated">날짜 없는 할 일 ${u.length}개</button></li>` : add
    : !u.length && !add ? '' : sep + u.slice(0, less).map(task).join('') + (u.length > less ? more('undated', u.length - less) : '') + (cap < 7 && u.length > less ? '' : add);
  return `<section class="s-todo">${tape('TASKS', 3)}${pc ? rest(l.length - n, 'data-act="all" data-what="tasks"') : ''}${hid('task')}<ul class="${cap < 5 ? 'tight' : ''}">${l.slice(0, n).map(task).join('')}${!pc && l.length > n ? more('tasks', l.length - n) : ''}${none}${some}</ul></section>`;
}
// 주간의 일정 상자: 한 주의 일정을 날짜 순서로. 누르면 그 일정이 열린다
export const evLine = b => `<li><time>${b.on}</time><button type="button" class="en ev ${b.k ? 'k' + b.k : ''} ${b.org ? 'org' : ''}" data-act="open-event" data-key="${b.key}" title="${esc(b.t)}">${b.at ? `<time>${b.at}</time>` : ''}<span>${esc(b.t)}</span></button></li>`;
function evBox(a, z, cap) {
  const l = M.agenda(a, z), pc = cap < 5, n = l.length > cap + !pc ? cap : l.length;
  return `<section class="s-ev">${tape('EVENTS', 5)}${pc ? rest(l.length - n, 'data-act="week-events"') : ''}${hid('own')}<ul class="agd">${l.slice(0, n).map(evLine).join('')}${!pc && l.length > n ? `<li class="ck"><button class="ghost" data-act="week-events">${l.length - n}개 더 보기</button></li>` : ''}${l.length ? '' : `<li class="ck"><button class="ghost" data-act="event-new">이번 주 일정이 없어요. 눌러서 더하기</button></li>`}</ul></section>`;
}
export const agendaSheet = l => sheet('이 주의 일정', `<ul class="agd big">${l.map(evLine).join('')}</ul>`);
// 한 주의 하루 칸처럼 자리가 모자랄 때: 일정과 할 일이 어느 쪽도 다 밀려나지 않게 나눈다
export function share(a, b, room) { if (a + b <= room) return [a, b]; const n = Math.min(a, Math.max(Math.ceil(room / 2), room - b)); return [n, Math.min(b, room - n)]; }
// 월간 칸에서 막대가 몇 층일 때 내 것이 몇 줄 보이는지. alone이면 브랜드의 일정이 하나도 없을 때
const seen = (from, m, phone) => (i, top, alone) => { const d = addDays(from, i), o = M.day(d); if (d.slice(0, 7) !== m) return 0; const l = entries(o, d), n = l.filter(x => !x.org).length, room = Math.max(0, (phone ? 3 : 2) - top - (phone && o.stamps.length ? 1 : 0)); return (alone ? n : l.length) <= room + 1 ? n : Math.min(n, room); };
function viewMonth(st) {
  const m = st.date.slice(0, 7), one = m + '-01', a = weekStart(one), n = Math.ceil((daysBetween(a, one) + monthDays(one)) / 7), phone = st.mode === 'phone';
  let cells = '', over = '', w;
  for (let i = 0; i < n * 7; i++) {
    if (i % 7 === 0) { w = M.bars(addDays(a, i), 7, 2, seen(addDays(a, i), m, phone)); over += bars(w, i / 7); }
    const top = w.top[i % 7], room = (phone ? 3 : 2) - top; // 날짜 아래에 적을 수 있는 줄 수. 하나만 넘치면 '+1' 대신 그 줄을 적는다
    const d = addDays(a, i), o = M.day(d), out = d.slice(0, 7) !== m, l = out ? [] : entries(o, d), now = d === today();
    const badge = phone && !out ? stamp(o) : '', all = l.length + (out ? 0 : w.over[i % 7]), fit = Math.max(0, room - !!badge), left = all <= fit + 1 && !(out ? 0 : w.over[i % 7]) ? all : fit;
    cells += `<button class="mc ${out ? 'out' : ''} ${now ? 'now' : ''}" data-act="open" data-day="${d}" style="--pen:${M.penColor(d)}" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일이 든 주 펼치기, ${l.length + w.list.filter(b => b.at <= i % 7 && b.at + b.len > i % 7).length + w.over[i % 7]}건"><span class="dn ${tone(d)}"><span>${+d.slice(8)}</span></span>${out || phone ? '' : stamp(o)}${o.holiday && !out && !o.stamps.length ? `<small class="hol">${esc(o.holiday)}</small>` : ''}
      ${top ? `<i class="gap ${top > 1 ? 'two' : ''}" style="--l:${top}"></i>` : ''}${badge}${l.slice(0, left).map(x => line(x, d)).join('')}${all > left ? `<em>+${all - left}</em>` : ''}${out ? '' : stack(o)}</button>`;
  }
  const hs = M.habits(one), len = monthDays(one), td = today(), goals = M.month(one, 'goal'), memos = M.month(one, 'month'), dds = M.ddays(one > td ? one : td).slice(0, 3);
  const left = 5.03 - .32 - .22 * (Math.min(4, goals.length) + 2) - .22 * (1 + Math.max(1, dds.length)) - .33 - .19 * Math.min(5, hs.length) - (memos.length > 1 ? .97 : .72) - .22, some = left > 1.03 ? 1 : 0, cap = fits(left - (some ? .57 : .18), .183); // 자리가 되면 날짜 없는 할 일도 하나 편다
  return `<article class="page sheet month ${st.side ? '' : 'wide'}"><i class="wire"></i>${logo()}<div class="cal">${head(one)}<div class="wk">${[0, 1, 2, 3, 4, 5, 6].map(w => { return `<span class="${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}">${DAY[w]}</span>`; }).join('')}</div><div class="mg" style="--n:${n}">${cells}${over}</div></div>
  <aside>${taskBox(one, `${m}-${pad(len)}`, phone ? 7 : cap, phone ? 3 : some)}
  <section class="s-goal">${tape('MONTHLY GOALS', 6)}<ul class="tight">${checks(goals.slice(0, 4), 'goal', one, '')}${goals.length < 5 ? addLine('add-goal', `goal|${one}`, '목표 적기') : more('goal', goals.length - 4)}</ul></section>
  <section class="s-dday">${phone ? tape('D-DAY', 4) : tt1('D-DAY', 4, dds.length ? 'dday-new' : '', 'D-day 더하기')}<ul class="dds">${dds.map(x => `<li><button data-act="dday-menu" data-ref="${ref(x, x.day)}"><span>${esc(x.t)}</span><b>${dday(td, x.day)}</b></button></li>`).join('')}${dds.length < (phone ? 3 : 1) ? `<li><button class="ghost" data-act="dday-new">${dds.length ? '+ D-day' : '다가오는 D-day를 적어 두세요'}</button></li>` : ''}</ul></section>
  <section class="s-habit">${phone ? tape('HABIT TRACKER', 1) : tt1('HABIT TRACKER', 1, hs.length < 5 ? 'habit-new' : '', '습관 더하기')}<div class="ht" style="--len:${len}"><div class="hx"><span></span>${Array.from({ length: len }, (_, i) => `<small>${i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}</small>`).join('')}</div>${hs.slice(0, 5).map((h, k) => `<div class="hx k${hk(k)}"><button class="hn2" data-act="habit" data-day="${td}" data-name="${esc(h)}" title="오늘 했으면 누르세요">${esc(h)}</button>${Array.from({ length: len }, (_, i) => { const d = `${m}-${pad(i + 1)}`; return `<button class="dot ${M.habitOn(d, h) ? 'on' : ''} ${d === td ? 'td' : ''}" data-act="habit" data-fine data-day="${d}" data-name="${esc(h)}" aria-label="${esc(h)} ${i + 1}일" aria-pressed="${M.habitOn(d, h)}"></button>`; }).join('')}</div>`).join('')}</div>${hs.length < (phone ? 5 : 1) ? `<button class="ghost" data-act="habit-new">+ 습관</button>` : ''}</section>
  <section class="s-memo">${tape('MEMO', 5)}<ul class="mm">${memos.slice(0, 2).map(x => `<li><button data-act="memo-menu" data-ref="${ref(x)}">${esc(x.t)}</button></li>`).join('')}${memos.length > 2 ? `<li><button class="ghost" data-act="all" data-what="month">${memos.length - 2}개 더 보기</button></li>` : ''}<li ${memos.length > 2 ? 'hidden' : ''}><input class="ln" id="add-month" data-add="month|${one}" placeholder="이달의 메모" aria-label="이달의 메모" autocomplete="off"></li>${'<li></li>'.repeat(Math.max(0, (phone ? 2 : 1) - memos.length))}</ul></section></aside>${WM}</article>`;
}
function weekNo(d) { const x = parse(d); x.setDate(x.getDate() + 3 - (x.getDay() + 6) % 7); const y = new Date(x.getFullYear(), 0, 4); return 1 + Math.round(((x - y) / 864e5 - 3 + (y.getDay() + 6) % 7) / 7); }
function viewWeek(st) {
  const a = weekStart(st.date), days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(a, i)), phone = st.mode === 'phone', z = days[6], td = today();
  const wb = phone ? M.bars(a, 7, 4) : M.bars(a, 7, 3, (i, top) => Math.min(7 - top, M.of(days[i], 'todo').length + M.of(days[i], 'dday').length + M.events(days[i]).filter(b => !b.org && !(b.n > 1)).length)), sb = phone && wb.list.length ? wb : null; // 폰의 한 주는 날이 아래로 쌓이므로, 이어지는 일정은 맨 위에 한 주를 가로로 놓고 잇는다
  const cols = days.map((d, n) => {
    const o = M.day(d), l = o.items.filter(i => i.type === 'todo'), sum = M.total(o.blocks), top = phone ? 0 : wb.top[n], ev = [...o.items.filter(x => x.type === 'dday').map(x => ({ t: '! ' + x.t })), ...M.events(d).filter(b => !(b.n > 1) || phone && !b.org).map(b => ({ ...b, no: b.n > 1 ? M.whenOf(b, d)[1] : '' }))];
    const [ne, nt] = phone ? [ev.length > 6 ? 5 : ev.length, l.length] : share(ev.length, l.length, 7 - top), hid = l.length - nt + ev.length - ne + (phone ? 0 : wb.over[n]); // 일정 먼저, 그 아래 할 일
    const tasks = l.slice(0, nt).map(x0 => { const x = M.todoOf(x0); return `<div class="en ${x.k ? 'k' + x.k : ''} ${x.st}"><i></i><span>${esc(x.t)}</span><button data-act="status" data-ref="${ref(x0, d)}" aria-label="${esc(x.t)}: ${SAY[x.st]}">${sq(x.st)}</button></div>`; }).join('');
    const evs = ev.slice(0, ne).map(b => b.key ? `<button class="en ev ${b.k ? 'k' + b.k : ''} ${b.org ? 'org' : ''}" data-act="open-event" data-key="${b.key}">${b.at ? `<time>${b.at}</time>` : ''}<span>${esc(b.t)}</span>${b.no ? `<small>${b.no}</small>` : ''}</button>` : `<span class="en ev"><span>${esc(b.t)}</span></span>`).join('');
    return `<section class="wd ${d === td ? 'now' : ''}" data-act="open" data-day="${d}" style="--pen:${M.penColor(d)}"><button class="wn" data-act="open" data-day="${d}" aria-label="${+d.slice(5, 7)}월 ${+d.slice(8)}일 펼치기"><span class="dn ${tone(d)}">${+d.slice(8)}</span><small class="${tone(d)}">${DAY[dow(d)]}</small>${stamp(o)}</button>
      <p class="wc">${esc(o.say)}</p><div class="wl">${top ? `<i class="gap" style="--l:${top}"></i>` : ''}${evs}${phone && hid ? `<em>일정 ${hid}개 더 보기</em>` : ''}${tasks && evs ? '<i class="tw"></i>' : ''}${tasks}${!phone && hid ? `<em>+${hid}</em>` : ''}<input class="ln" id="add-week-${d}" data-add="todo|${d}" placeholder="${phone ? '+ 할 일' : '+'}" aria-label="${+d.slice(8)}일 할 일 적기" autocomplete="off"></div>
      <div class="ws">${sum ? hm(sum) : ''}</div>${phone ? stack(o) : `<button class="wt" data-act="open" data-day="${d}" aria-label="시간표 펼치기">${timetable(d, true)}</button>`}</section>`;
  }).join('');
  const hs = M.habits(st.date), cap = fits(5.2 - .78 - .2 * Math.min(4, Object.keys(M.byColor(days.map(d => M.day(d).blocks))).length) - .43 - .21 * Math.min(6, hs.length) - .22 * (1 + Math.max(1, Math.min(2, M.ddays(a).length))) - .62, .372);
  return `<article class="page sheet week ${st.side ? '' : 'wide'}"><i class="wire"></i>${logo()}<div class="cal">${head(a, `W${weekNo(addDays(a, 1))}  ${+a.slice(5, 7)}.${+a.slice(8)} - ${+z.slice(5, 7)}.${+z.slice(8)}`)}${sb ? `<div class="wst" style="--h:${Math.max(...sb.top)}">${days.map((d, i) => `<i class="${d === td ? 'now' : ''}" style="--c:${i}" data-act="open" data-day="${d}"></i>`).join('')}<div class="wsd">${days.map(d => `<button data-act="open" data-day="${d}" aria-label="${md(d)} 펼치기"><small class="${tone(d)}">${DAY[dow(d)]}</small><b class="${tone(d)}">${+d.slice(8)}</b></button>`).join('')}</div><div class="wsb">${bars(sb, 0)}</div></div>` : ''}<div class="ww">${cols}${phone ? '' : bars(wb, 0)}</div></div>
  <aside><section class="s-sum">${tape('TOTAL TIME', 6)}${totalBox(days.map(d => M.day(d).blocks), phone ? 9 : 4)}</section>
  <section>${tape('HABIT TRACKER', 1)}<div class="hw"><div><span></span>${days.map(d => `<small>${DAY[dow(d)][0]}</small>`).join('')}</div>${hs.slice(0, 6).map((h, k) => `<div class="k${hk(k)}"><span>${esc(h)}</span>${days.map(d => `<button class="dot ${M.habitOn(d, h) ? 'on' : ''} ${d === td ? 'td' : ''}" data-act="habit" data-day="${d}" data-name="${esc(h)}" aria-label="${esc(h)} ${+d.slice(8)}일" aria-pressed="${M.habitOn(d, h)}"></button>`).join('')}</div>`).join('')}</div></section>
  ${evBox(a, z, phone ? 7 : cap)}${taskBox(a, z, phone ? 7 : cap, phone ? 3 : 0)}
  <section>${phone ? tape('D-DAY', 4) : tt1('D-DAY', 4, 'dday-new', 'D-day 더하기')}<ul class="dds">${M.ddays(a).slice(0, phone ? 3 : 2).map(x => `<li><button data-act="dday-menu" data-ref="${ref(x, x.day)}"><span>${esc(x.t)}</span><b>${dday(td, x.day)}</b></button></li>`).join('')}${phone || !M.ddays(a).length ? '<li><button class="ghost" data-act="dday-new">+ D-day</button></li>' : ''}</ul></section></aside>${WM}</article>`;
}

// ---- 하루: 주간과 같은 판. 머리와 요일 줄, 왼쪽에 일정과 할 일, 가운데에 시간표, 오른쪽 칸에 나머지 ----
const totalBox = (blocks, cap) => { const by = Object.entries(M.byColor(blocks)).sort((x, y) => y[1] - x[1]), top = by[0]?.[1] || 1, all = by.reduce((s, x) => s + x[1], 0); return `<div class="total">${all ? hm(all, true) : '<i>0<small>H</small></i>'}</div><dl>${by.slice(0, cap).map(([k, m]) => `<div class="k${k}"><dt>${esc(M.catName(k))}</dt><dd><i style="width:${m / top * 100}%"></i></dd><dd>${hm(m)}</dd></div>`).join('')}</dl>`; };
function viewDay(st) {
  const d = st.date, phone = st.mode === 'phone', o = M.day(d), a = weekStart(d), td = today(), sum = M.total(o.blocks), dds = M.ddays(d), hs = M.habits(d), notes = M.of(d, 'memo').length;
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(a, i)), hab = `<div class="hbs">${hs.map((h, i) => chip(h, i, d)).join('')}</div>`;
  const top = `<header class="mh"><h2><button class="date" data-act="pick-day" data-day="${d}" aria-label="날짜 고르기"><span>${d.replaceAll('-', '.')} <b>${DAY[dow(d)]}</b></span></button></h2><div><b><i>issue</i>${+d.slice(5, 7)}</b><small>W${weekNo(addDays(a, 1))}</small></div></header>
    <div class="wst dw"><i class="now" style="--c:${dow(d)}"></i><div class="wsd">${days.map(x => `<button data-act="open" data-day="${x}" ${x === d ? 'aria-current="date"' : ''} class="${x === td ? 'td' : ''}" aria-label="${md(x)} 펼치기"><small class="${tone(x)}">${DAY[dow(x)]}</small><b class="${tone(x)}">${+x.slice(8)}</b></button>`).join('')}</div></div>
    <div class="cm">${o.holiday ? `<small class="sun">${esc(o.holiday)}</small>` : ''}<input class="say" id="say-${d}" data-edit="say" data-day="${d}" value="${esc(o.say)}" placeholder="오늘의 한마디" aria-label="오늘의 한마디" maxlength="200" autocomplete="off">${stamp(o)}</div>`;
  const evs = `<section class="s-evs">${sec('EVENTS', 5, 'evs', 'event-new', '일정 더하기', d, hid('own'))}<ul class="rows evl">${eventRows(d, phone && st.evAll !== d)}</ul></section>`;
  const tasks = `<section class="s-tks">${sec('TASKS', 3, 'tasks', 'todo-add', '할 일 더하기', d, hid('task'))}<ul class="rows tkl">${taskRows(d, M.someday(d, d), st.adding === d)}</ul></section>`;
  // 펜은 시간표 옆에 둔다. 폰에서는 제목 옆의 펜 단추로 꺼낸다
  const pen = phone ? `<button class="penb ${st.tray ? 'act' : ''}" data-act="tray" aria-pressed="${st.tray}" aria-label="펜 꺼내기">${icon('pens')}<span>펜</span></button>` : '';
  const time = `<section class="s-tt">${sec('TIMETABLE', 2, 'time', 'time-new', '시간표에 적기', d, pen)}${phone ? '' : `<div class="pens" role="group" aria-label="펜">${tools(st)}</div>`}${timetable(d)}</section>`;
  const dd = l => `<ul class="dds">${l.map(x => `<li><button class="dd" data-act="dday-menu" data-ref="${ref(x, x.day)}"><span>${esc(x.t)}</span><b>${dday(d, x.day)}</b></button></li>`).join('')}</ul>`;
  const lines = Math.max(3, Math.min(14, Math.floor((4.98 - .3 - .2 * Math.min(4, Object.keys(M.byColor([o.blocks])).length) - .22 * (1 + Math.max(1, Math.ceil(hs.reduce((n, h) => n + h.length * .1 + .3, 0) / 2.35))) - .22 * (1 + Math.max(1, Math.min(3, dds.length))) - (notes ? .87 : .42) - .7) / .186))); // 오른쪽 칸에 남은 만큼 편다
  const text = `<button class="dlyt" ${phone ? '' : `style="--cl:${lines}"`} data-act="diary" data-day="${d}" aria-label="데일리 적기"><span class="${o.diary ? '' : 'quiet'}">${o.diary ? esc(o.diary) : '오늘 있었던 일 적기'}</span></button>`;
  const links = `<section>${sec('LINKS', 7, 'links', 'memo-new', '링크나 쪽지 더하기', d)}${notes ? `<div class="slots">${slots(d)}</div>` : phone ? '' : `<button class="ghost" data-act="memo-new" data-day="${d}">링크나 쪽지 붙이기</button>`}</section>`;
  const daily = `<section class="s-dly">${sec('DAILY', 6, 'dly', '', '', d)}${text}</section>`, ddays = `<section>${sec('D-DAY', 4, 'ddl', 'dday-new', 'D-day 더하기', d)}${dd(dds.slice(0, 3))}${dds.length ? '' : '<button class="ghost" data-act="dday-new">다가오는 D-day 적기</button>'}</section>`;
  const habit = `<section>${sec('HABIT', 1, 'hab', hs.length < 6 ? 'habit-new' : '', '습관 더하기', d)}${hs.length ? hab : '<button class="ghost" data-act="habit-new">날마다 챙길 습관 적기</button>'}</section>`, total = `<section class="s-sum">${tape('TOTAL TIME', 6)}${totalBox([o.blocks], 4)}</section>`;
  const page = `<article class="page sheet day ${phone || st.side ? '' : 'wide'}" data-day="${d}" style="--pen:${M.penColor(d)};--penl:${M.penColor(d)}33"><i class="wire"></i>${logo()}`;
  if (!phone) return `${page}<div class="cal">${top}<div class="dg"><div class="dl">${evs}${tasks}</div>${time}</div></div><aside>${total}${habit}${ddays}${links}${daily}</aside>${WM}</article>`;
  // 폰에서는 비어 있는 섹션을 맨 아래 한 줄의 + 글자로 접는다
  const adds = [!notes && ['memo-new', '링크나 쪽지'], !o.diary && ['diary', '데일리'], !dds.length && ['dday-new', 'D-day'], !hs.length && ['habit-new', '습관']].filter(Boolean).map(([act, t]) => `<button data-act="${act}" data-day="${d}">+ ${t}</button>`).join('');
  return `${page}<div class="cal">${top}</div>${evs}${tasks}${notes ? links : ''}${o.diary ? daily : ''}${dds.length ? ddays : ''}${time}${sum ? total : ''}${hs.length ? habit : ''}${adds ? `<div class="adds">${adds}</div>` : ''}${WM}</article>`;
}

// ---- 오른쪽 도구 막대 (폰에서는 아래) ----
export function syncText() {
  const s = G.status, n = S.meta.account ? S.waiting() : 0;
  if (S.saveFailed) return ['bad', '이 기기에 저장하지 못했어요'];
  if (!G.linked()) return ['off', '이 기기에만 저장돼요'];
  if (s.state === 'busy') return ['ok', '구글과 맞추는 중'];
  if (s.state === 'wait') return ['bad', n ? `눌러서 구글에 ${n}건 보내기` : '눌러서 구글과 다시 연결'];
  if (s.state === 'offline') return ['off', n ? `인터넷이 되면 ${n}건 보내요` : '인터넷 연결 없음'];
  if (s.state === 'error') return ['bad', '구글에 보내지 못했어요'];
  return ['ok', n ? '곧 보내요' : '구글 캘린더에 저장됨'];
}
const VN = { month: '월간', week: '주간', day: '일간' };
export const nextView = v => ({ month: 'week', week: 'day', day: 'month' })[v];
const tb = (act, ic, label, cls = '', extra = '') => `<button class="tb ${cls}" data-act="${act}" aria-label="${label}" title="${label}" ${extra}>${icon(ic)}</button>`;
const tools = st => `<button class="tb ink" data-act="pen-color" aria-label="그날의 펜 색"><i style="background:${M.penColor(st.date)}"></i></button><hr>${COLORS.map(c => `<button class="mk0" data-act="tool" data-tool="${c.k}" aria-pressed="${st.tool === c.k}" aria-label="${c.name} 형광펜, ${esc(M.catName(c.k))}" title="${esc(M.catName(c.k))}">${marker(c.k)}</button>`).join('')}<hr><button class="tb rub" data-act="tool" data-tool="0" aria-pressed="${st.tool === 0}"><i></i><span>지우개</span></button><button class="tb" data-act="tool" data-tool="t" aria-pressed="${st.tool === 't'}">${icon('text')}<span>글씨</span></button><button class="tb" data-act="tool" data-tool="${MEAL}" aria-pressed="${st.tool === MEAL}">${FORK.replace(/<circle[^>]*>/, '')}<span>밥</span></button><hr><button class="tb" data-act="deco">${icon('deco')}<span>꾸미기</span></button>`;
// 도구 막대의 작은 달력: 펼쳐 둔 달, 주, 날을 보여 준다. 누르면 오늘로 간다
export function where(st) {
  const d = st.date, mo = x => +x.slice(5, 7), da = x => +x.slice(8), full = x => `${mo(x)}월 ${da(x)}일 ${WEEK[dow(x)]}요일`;
  if (st.view === 'month') return { n: `${mo(d)}월`, sub: `${d.slice(0, 4)}년`, say: `${d.slice(0, 4)}년 ${mo(d)}월` };
  const a = st.view === 'week' ? weekStart(d) : d, z = st.view === 'week' ? addDays(a, 6) : a, sub = mo(a) === mo(z) ? `${mo(a)}월` : `${mo(a)}-${mo(z)}월`;
  return a === z ? { n: da(d), sub: `${sub}(${WEEK[dow(d)]})`, say: full(d) } : { n: `${da(a)}-${da(z)}`, sub, say: `${full(a)}부터 ${full(z)}까지`, wide: 1 };
}
function bar(st) {
  const day = st.view === 'day', phone = st.mode === 'phone', at = where(st), [c] = syncText();
  const vb = v => `<button class="vw" data-act="view" data-view="${v}" ${st.view === v ? 'aria-current="page"' : ''}>${icon(v)}<span>${VN[v]}</span></button>`;
  const views = phone ? `<button class="vw sel" data-act="views" aria-label="${VN[st.view]}. 누르면 ${VN[nextView(st.view)]}으로 바뀌어요" title="누르면 ${VN[nextView(st.view)]}">${icon(st.view)}<span>${VN[st.view]}<svg class="ud" viewBox="0 0 12 12" aria-hidden="true"><path d="M9.6 4.4A4 4 0 1 0 10 6.800M10 2v2.600H7.400"/></svg></span></button>` : vb('month') + vb('week') + vb('day');
  const add = tb('event-new', 'plus', '일정이나 할 일 더하기', 'add');
  const cald = `<button class="cald ${at.wide ? 'wide' : ''}" data-act="today" aria-label="${at.say}. 누르면 오늘로 가요" title="${at.say}"><b>${at.n}</b><small>${at.sub}</small></button>`, prev = tb('prev', 'left', '이전'), next = tb('next', 'right', '다음');
  const nav = phone ? prev + cald + next : `<div class="dnav">${cald}<div class="dpn">${prev}${next}</div></div>`; // 컴퓨터는 날짜 아이콘 아래에 좌우로 나란히
  const end = `${tb('undo', 'undo', '되돌리기', '', S.canUndo() ? '' : 'disabled')}${phone ? '' : tb('redo', 'redo', '다시 하기', '', S.canRedo() ? '' : 'disabled')}`;
  const gear = `<button class="tb gear ${c}" data-act="settings" aria-label="설정" title="설정">${icon('set')}</button>`;
  if (phone) return `${day && st.tray ? `<nav class="tray" aria-label="펜">${tools(st)}<hr>${tb('tray', 'x', '펜 넣기')}</nav>` : ''}<nav class="bar" aria-label="도구">${views}${nav}${add}${tb('search', 'search', '찾기')}${end}${gear}</nav>`;
  return `<nav class="bar" aria-label="도구"><button class="bk" data-act="settings" aria-label="${APP.name} ${APP.edition}" title="${APP.name} ${APP.edition}"><i></i><small>${APP.edition}</small></button>${views}${nav}${add}${tb('search', 'search', '찾기')}<hr>${end}<hr>${gear}${tb('side', 'side', '오른쪽 칸 접기', st.side ? '' : 'act')}</nav>`;
}
export function shell(st) {
  const [c, t] = syncText();
  return `<main class="stage v-${st.view}">${st.view === 'day' ? viewDay(st) : st.view === 'week' ? viewWeek(st) : viewMonth(st)}</main>${bar(st)}
  <div class="chips ${st.tray && st.view === 'day' ? 'up' : ''}">${S.meta.sample ? '<button class="chipb" data-act="clear-sample">예시 내용이에요. 비우고 시작하기</button>' : ''}<button class="chipb sync ${c}" data-act="sync" ${c === 'bad' ? '' : 'hidden'}>${t}</button></div>`;
}

// ---- 북마크, 홈 화면에 추가 ----
// 홈 화면에서 연 앱이면 필요 없다. 앱 속 브라우저에서는 먼저 사파리나 크롬으로 열어야 한다
export const standalone = () => !!navigator.standalone || !!globalThis.matchMedia?.('(display-mode: standalone)').matches;
export const device = (ua = navigator.userAgent) => /iP(hone|ad|od)/.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/.test(ua)) ? 'ios' : /Android/i.test(ua) ? 'android' : 'pc';
export const homeWord = () => device() === 'pc' ? '북마크에 추가' : '홈 화면에 추가';
export function homeSheet(tried) { // tried: 안드로이드의 설치 창을 띄울 수 없었을 때
  const d = device(), mac = /Mac/.test(navigator.userAgent), chrome = /CriOS/.test(navigator.userAgent), step = l => `<ol class="how">${l.map(x => `<li>${x}</li>`).join('')}</ol>`;
  const name = BRAND ? esc(BRAND.name) : APP.name;
  if (d === 'pc') return sheet('북마크에 추가', `<p>키보드에서 <kbd>${mac ? '⌘' : 'Ctrl'}</kbd> <kbd>D</kbd> 를 함께 누른 뒤 완료를 누르세요.</p><p class="hint">지금 열린 ${name} 주소가 북마크에 담겨요. 브라우저가 막아 두어서 단추로 바로 넣을 수는 없어요.</p>`);
  if (d === 'android') return sheet('홈 화면에 추가', `${step(['브라우저의 메뉴(⋮ 또는 ≡)를 누르세요.', '<b>홈 화면에 추가</b>나 <b>앱 설치</b>를 고르세요.', '추가를 누르면 홈 화면에 아이콘이 생겨요.'])}${tried ? '<p class="hint">이미 추가했거나 이 브라우저가 설치 창을 열지 않으면 이렇게 하면 돼요.</p>' : ''}`);
  return sheet('홈 화면에 추가', `${step([`<b class="sh">공유 ${icon('share')}</b> 단추를 누르세요. ${chrome ? '화면 위 주소창 옆에 있어요.' : '화면 아래나 ⋯ 안에 있어요.'}`, '<b>홈 화면에 추가</b>를 고르세요. 안 보이면 <b>더 보기</b>를 누르세요.', '<b>웹 앱으로 열기</b>가 보이면 끄고 <b>추가</b>를 누르세요.'])}<p class="hint">웹 앱으로 열면 구글 로그인 창이 돌아오지 않을 수 있어요. 꺼 두면 지금처럼 브라우저에서 열려요.</p>`);
}

// ---- 창 ----
export const sheet = (h, body, cls = '') => `<form method="dialog" class="sheetf ${cls}"><header><h2 tabindex="-1"><span class="hl">${h}</span></h2><button class="tb" value="close" aria-label="닫기">${icon('x')}</button></header>${body}</form>`;
const swatches = (act, cur, none) => `<div class="pick" role="group" aria-label="형광펜">${[...(none ? [{ k: 0, name: '색 없음' }] : []), ...COLORS].map(c => `<button type="button" class="${c.k ? 'k' + c.k : 'nok'}" data-act="${act}" data-k="${c.k}" aria-pressed="${cur === c.k}"><i></i><span>${c.k ? esc(M.catName(c.k)) : '없음'}</span></button>`).join('')}</div>`;
export const menuSheet = (h, list) => sheet(esc(h), `<div class="menu">${list.map(([act, n, cls]) => /^https?:/.test(act) ? `<a href="${esc(act)}" target="_blank" rel="noopener noreferrer">${n}</a>` : `<button type="button" data-act="${act}" class="${cls || ''}">${n}</button>`).join('')}</div>`);
export const askSheet = (h, fields, ok, extra = '') => sheet(h, `<div class="ask">${fields.map(f => `<label>${f.label}${f.area ? `<textarea id="${f.id}" rows="${f.area}" maxlength="${f.max || 7000}">${esc(f.value)}</textarea>` : `<input id="${f.id}" type="${f.type || 'text'}" value="${esc(f.value)}" maxlength="${f.max || 500}" placeholder="${esc(f.ph)}" autocomplete="off">`}</label>`).join('')}${extra}<div class="foot"><p class="err" role="alert"></p><button type="button" class="go" data-act="ok">${ok}</button></div></div>`);
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// 일정과 할 일을 적고 고치는 창은 하나. 새로 적을 때만 맨 위에서 둘 가운데 고르고, 고른 것에 필요한 칸만 보인다
// 일정 b: { key, all, from, to, s, e, k, t, ... }  할 일 b: { kind: 'todo', x(고칠 것), day(날짜, 없으면 ''), k, t, st }
const LOCK = { cal: '보기만 할 수 있는 캘린더라 여기서 고칠 수 없어요.', invite: '초대받은 일정이라 여기서 고칠 수 없어요.', type: '구글이 따로 관리하는 일정이라 여기서 고칠 수 없어요.', perm: '구글에서 "모든 캘린더의 일정 보기 및 수정"을 허용하면 여기서 고칠 수 있어요.' };
export function entrySheet(b) {
  if (b.ro) { const when = b.all ? b.from === b.to ? `${md(b.from)} 하루 종일` : `${md(b.from)}부터 ${md(b.to)}까지` : b.from === b.to ? `${md(b.from)} ${b.s}부터 ${b.e}까지` : `${md(b.from)} ${b.s}부터 ${md(b.to)} ${b.e}까지`; return sheet(esc(b.t || '(제목 없음)'), `<p>${when}</p>${b.desc ? `<p class="pre">${esc(b.desc)}</p>` : ''}<p class="hint">${b.cal ? `${esc(b.cal)}의 일정이에요. ` : ''}${LOCK[b.lock]}</p>${b.lock === 'perm' ? '<button type="button" class="go" data-act="allow">일정 수정 허용하기</button>' : ''}${b.link ? `<a class="${b.lock === 'perm' ? 'lnk' : 'go'}" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">구글 캘린더에서 열기</a>` : ''}`); }
  const f = (id, type, value, label, x = '') => `<input id="${id}" type="${type}" value="${esc(value)}" aria-label="${label}" ${x}>`, todo = b.kind === 'todo', old = b.key || b.x;
  const kinds = old ? '' : `<div class="kind" role="group" aria-label="무엇을 적을까요">${[['event', '일정'], ['todo', '할 일']].map(([v, n]) => `<button type="button" data-act="kind" data-v="${v}" aria-pressed="${todo === (v === 'todo')}">${n}</button>`).join('')}</div>`;
  const name = `<label>이름<input id="b-t" type="text" value="${b.auto ? '' : esc(b.t)}" maxlength="500" placeholder="${b.main ? '제목 없음' : todo ? '무엇을 할까요' : '비워 두면 분류 이름으로 적어요'}" autocomplete="off"></label>`;
  const end = `<div class="foot"><p class="err" role="alert"></p><button type="button" class="go" data-act="ok">저장</button>${old ? `<button type="button" class="danger lnk" data-act="${b.main ? 'main-del' : 'b-del'}">지우기</button>` : ''}</div></div>`;
  const from = b.main ? `<p class="calof"><b>${esc(b.cal)}</b>의 일정${b.other ? '<small>다른 사람이 만든 일정이에요.</small>' : ''}</p>` : '';
  const notes = b.main ? [b.repeat && '되풀이되는 일정이에요. 여기서는 이 날 것만 바뀌고, 전체는 구글 캘린더에서 바꿀 수 있어요.', b.guests && `참석자 ${b.guests}명의 캘린더에도 바뀌어 보여요. 알림 메일은 보내지 않아요.`, !b.mine && !b.guests && '이 캘린더를 함께 쓰는 사람이 있으면 그 사람에게도 바뀌어 보여요.'].filter(Boolean).map(x => `<p class="hint">${x}</p>`).join('') + (b.link ? `<a class="lnk" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">구글 캘린더에서 열기</a>` : '') : '';
  if (todo) return sheet(old ? '할 일 고치기' : '새로 적기', `${kinds}<div class="ask ev ${b.day ? '' : 'nodate'}">${name}
    ${old ? `<div class="sts" role="group" aria-label="표시">${[['', '아직'], ['done', '했어요'], ['half', '조금 했어요'], ...(b.day ? [['moved', '내일로']] : [])].map(([s, n]) => `<button type="button" data-act="set-st" data-st="${s}" aria-pressed="${b.st === s}">${sq(s)}${n}</button>`).join('')}</div>` : ''}
    ${M.tasksOn() ? `<label class="sw"><input id="k-on" type="checkbox" ${b.day ? 'checked' : ''}><i></i>날짜 정하기</label>` : ''}<div class="wh"><span>날짜</span>${f('k-d', 'date', b.day || b.hint, '할 날')}</div>${swatches('bcolor', b.k, true)}${end}`);
  return sheet(old ? '일정 고치기' : '새로 적기', `${kinds}${from}<div class="ask ev ${b.all ? 'allday' : ''}">${name}
    <label class="sw"><input id="b-all" type="checkbox" ${b.all ? 'checked' : ''}><i></i>종일</label>
    <div class="wh"><span>시작</span>${f('b-ds', 'date', b.from, '시작하는 날', `data-was="${b.from}"`)}${f('b-s', 'time', b.s || '09:00', '시작 시간')}</div><div class="wh"><span>끝</span>${f('b-de', 'date', b.to, '끝나는 날')}${f('b-e', 'time', b.e || '10:00', '끝 시간')}</div>
    ${b.k === MEAL || b.main ? '' : swatches('bcolor', b.k, true)}${b.rich ? `<div class="rich"><span>자세히</span><p class="pre">${esc(b.desc)}</p><p class="hint">글꼴이나 링크가 들어 있는 설명은 구글 캘린더에서 고쳐 주세요.</p></div>` : `<label>자세히<textarea id="b-d" rows="2" maxlength="7000">${esc(b.desc)}</textarea></label>`}${notes}${b.repeat && !b.main ? '<p class="hint">되풀이되는 일정이에요. 고치면 이번 것만 바뀌어요.</p>' : ''}
    ${end}`);
}
// 브랜드의 공개 일정. 보기만 하고, 원하면 내 일정으로 담는다
export function orgSheet(e) {
  const all = typeof e.s === 'string', d = v => md(new Date(v).toLocaleDateString('sv')), t = v => new Date(v).toTimeString().slice(0, 5), z = all ? addDays(e.e, -1) : 0;
  const when = all ? e.s >= z ? `${md(e.s)} 하루 종일` : `${md(e.s)}부터 ${md(z)}까지` : `${d(e.s)} ${t(e.s)}부터 ${d(e.s) === d(e.e) ? '' : d(e.e) + ' '}${t(e.e)}까지`;
  return sheet(esc(e.t || '(제목 없음)'), `<p>${when}</p>${e.desc ? `<p class="pre">${esc(e.desc)}</p>` : ''}<p class="hint">${esc(BRAND.name)}의 ${esc(O.org.name)}이에요. 내 캘린더에는 적혀 있지 않아요.</p><button type="button" class="go" data-act="org-take">내 일정으로 담기</button><p class="fine">담으면 내 캘린더에 똑같이 적혀요. 나중에 대학 일정이 바뀌어도 담은 것은 그대로예요.</p>`);
}
// 캘린더마다 켜고 끄는 단추. 이름 앞 점은 화면에 보이는 그 색이다
const calRow = c => { const on = M.calOn(c), kind = c.id === 'own' || c.id === 'task' || c.id === 'org' ? c.id : c.holiday ? 'sun' : ''; return `<li><button type="button" role="switch" aria-checked="${on}" data-act="cal" data-id="${esc(c.id)}"><b class="${kind}"></b><span>${esc(c.name || c.key)}</span><i></i></button></li>`; };
function calPart(more) {
  const l = M.calendars(), out = l.filter(c => !c.base), z = out.length > 2 ? out : [], a = l.filter(c => !z.includes(c)), no = G.linked() && !S.meta.readOn && !LITE;
  return `<section class="cals"><h3>캘린더</h3><ul>${a.map(calRow).join('')}</ul>${z.length ? `<details ${more ? 'open' : ''}><summary>구글에서 꺼 둔 캘린더 ${z.length}개</summary><ul>${z.map(calRow).join('')}</ul></details>` : ''}
    <p class="hint">플래너에서만 감추고, 구글 캘린더는 그대로예요. 플래너 일정을 꺼도 데일리와 목표, 습관은 보여요.${no ? ' 다른 캘린더는 "모든 캘린더의 일정 보기 및 수정" 권한이 있어야 나와요. 연결을 끊고 다시 연결하며 네 칸을 모두 체크해 주세요.' : ''}${O.org && O.state().bad ? ` 지금은 ${esc(O.org.name)} 캘린더를 읽을 수 없어요.` : ''}</p><p class="hint err" role="status"></p>
    ${G.linked() && S.meta.readOn && !S.meta.writeOn ? '<p class="hint">지금은 다른 캘린더의 일정을 보기만 해요.</p><div class="menu"><button type="button" data-act="allow">일정 수정도 허용하기</button></div>' : ''}
    ${O.org ? `<div class="menu"><a href="${esc(O.subscribe())}" target="_blank" rel="noopener noreferrer">내 구글 캘린더에도 ${esc(O.org.name)} 구독하기</a></div><p class="hint">구독은 컴퓨터 브라우저에서 하면 가장 쉬워요. 한 번 하면 폰의 구글 캘린더에도 나와요.</p>` : ''}</section>`;
}
const hid = id => M.calShown(id) ? '' : '<button type="button" class="hid" data-act="settings">꺼 둠</button>';
// 구글을 연결해야 열리는 첫 장. 로그인용 ID가 들어 있을 때만 쓴다
export const gated = () => G.ready() && !G.linked() && !CONFIG.sample;
export const PERM = { own: '이슈타 고플래너 캘린더 만들기', list: '캘린더 목록 보기', edit: '모든 캘린더의 일정 보기 및 수정', tasks: '구글 할 일' };
export const permNames = miss => miss.map(k => `"${PERM[k]}"`).join(', ');
const IN = [[/KAKAOTALK/i, '카카오톡', 'kakao'], [/Instagram/i, '인스타그램'], [/Barcelona/i, '스레드'], [/FBAN|FBAV|FB_IAB/i, '페이스북'], [/NAVER\(inapp/i, '네이버'], [/ Line\//i, '라인'], [/DaumApps/i, '다음']];
export function inApp(ua = navigator.userAgent) { // 앱 속 브라우저에서는 구글이 로그인을 막는다
  const hit = IN.find(([re]) => re.test(ua)), android = /Android/i.test(ua), ios = /iP(hone|ad|od)/.test(ua);
  if (!hit && !(android && /; wv\)/.test(ua)) && !(ios && !/Safari\//.test(ua) && !navigator.standalone)) return null;
  return { name: hit?.[1] || '이 앱', kakao: hit?.[2] === 'kakao', android };
}
export function gateView(g) {
  const app = inApp(), here = location.origin + location.pathname, n = S.waiting(), copy = !n && S.live().length > 0;
  const out = app && (app.kakao ? ['kakaotalk://web/openExternal?url=' + encodeURIComponent(here), '사파리나 크롬으로 열기'] : app.android ? [`intent://${here.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here)};end`, '크롬으로 열기'] : null);
  return `<main class="gate"><div class="gbook"><i class="wire"></i>
  <section class="gp"><div class="gin0"><h1><span>${APP.name} ${APP.edition}</span></h1><p class="gsub">(${APP.sub}) <span class="beta">${APP.stage}</span></p>
    <p class="lead">내 구글 캘린더에 입히는 플래너 스킨.<br>기록은 내 구글 계정에, 이슈타에는 저장되지 않아요.</p>
    ${app ? `<div class="gin"><p><b>${app.name} 안에서는 구글이 로그인을 막아요.</b> 사파리나 크롬에서 열어 주세요.</p>${out ? `<a class="go" id="g-go" href="${esc(out[0])}">${out[1]}</a>` : ''}<p class="ghow">${out ? '열리지 않으면 ' : ''}화면 모서리의 메뉴(⋯)에서 외부 브라우저로 열기를 고르거나, 주소를 복사해 붙여 넣어 주세요.</p><button type="button" class="${out ? 'lnk' : 'go'}" data-act="gate-copy">주소 복사하기</button></div>`
    : `<button type="button" class="go" id="g-go" data-act="connect">${g.again ? '빠진 권한 허용하기' : '구글 캘린더 연결하기'}</button><p class="ghow">${LITE ? '구글 창이 열리면 두 칸을 모두 체크해 주세요. 이 플래너가 만든 캘린더에만 적고, 다른 캘린더의 일정과 구글 할 일은 읽지 않아요.' : '구글 창이 열리면 네 칸을 모두 체크해 주세요.'}${navigator.standalone ? ' 창이 돌아오지 않으면 사파리나 크롬에서 이 주소를 열어 주세요.' : ''}</p>${navigator.standalone ? '<button type="button" class="lnk" data-act="gate-copy">주소 복사하기</button>' : ''}`}
    <p class="gnote" role="alert">${g.note ? esc(g.note) : ''}</p>
    ${n || copy ? `<div class="gleft"><p>${n ? `이 브라우저에 적어 둔 기록이 ${n}건 있어요. 연결하면 구글로 옮겨져요.` : '이 브라우저에 지난 기록의 사본이 있어요. 연결하면 이어서 써요.'}</p><button type="button" class="lnk" data-act="export">파일로 받기</button><button type="button" class="lnk" data-act="wipe">지우기</button></div>` : ''}
    <p class="fine">인터넷 없이도 열리도록 이 브라우저에 사본이 남고, 설정에서 지울 수 있어요. 구글이 만든 앱이 아니에요. <a href="${DOCS}about.html">소개</a> <a href="${DOCS}privacy.html">개인정보 안내</a></p></div></section>
  <section class="gpic"><figure><i class="gtape"></i><picture><source media="(max-width: 860px)" srcset="${BASE}img/phone.webp" width="960" height="800"><img src="${BASE}img/spread.webp" width="1200" height="788" alt="플래너의 하루. 왼쪽에 일정과 할 일, 가운데에 형광펜으로 칠한 시간표, 오른쪽에 쓴 시간과 습관이 있다"></picture></figure></section>${logo()}</div></main>`;
}
export const missSheet = r => sheet('빠진 권한이 있어요', `<p>${permNames(r.miss)} 칸이 체크되지 않았어요.</p><ul class="mis">${r.miss.includes('tasks') ? '<li>할 일은 구글 할 일 대신 플래너 캘린더에 글로 남아요.</li>' : ''}${r.miss.includes('edit') ? `<li>다른 캘린더의 일정${r.view ? '은 보기만 하고 고칠 수 없어요' : '과 공휴일은 보이지 않아요'}.</li>` : ''}</ul><button type="button" class="go" data-act="perm-again">권한 마저 허용하기</button><div class="menu"><button type="button" data-act="perm-ok">이대로 쓰기</button></div>`);
// 로그인용 ID가 없을 때 처음 한 번: 무엇이고, 기록이 어디에 남는지
export const helloSheet = () => sheet(`${APP.name} ${APP.edition} <small>(${APP.sub})</small> <span class="beta">${APP.stage}</span>`, `<p class="lead">내 구글 캘린더에 입히는 플래너 스킨.<br>기록은 내 구글 계정에, 이슈타에는 저장되지 않아요.</p><button type="button" class="go" data-act="no">플래너 펼치기</button><p class="fine">구글 연결은 아직 켜지지 않았어요.<br>지금은 이 브라우저에만 저장되니, 중요한 기록은 아직 적지 마세요.</p><p class="fine">인터넷 없이도 열리도록 이 브라우저에 사본이 남고, 설정에서 지울 수 있어요. 구글이 만든 앱이 아니에요. <a href="${DOCS}privacy.html" target="_blank" rel="noopener">개인정보 안내</a></p>`, 'hi');
export const diarySheet = d => sheet(`${+d.slice(5, 7)}월 ${+d.slice(8)}일 데일리`, `<textarea class="diary" id="diary-${d}" data-edit="diary" data-day="${d}" maxlength="7000" aria-label="데일리" placeholder="오늘 있었던 일을 적어 보세요">${esc(M.day(d).diary)}</textarea>`, 'paper');
// 더 보기 창: 제목을 누르면 고치는 창이 열리고, 긴 제목은 줄을 바꾼다. 끝낸 것은 아래에 접어 둔다
export function listSheet(what, l, title, open) {
  const todo = what === 'undated' || what === 'tasks', done = x => todo ? M.todoOf(x).st === 'done' : !!x.done;
  const one = x => { const r = ref(x, x.on), t = esc(todo ? M.todoOf(x).t : x.t); if (what === 'month') return `<li><button type="button" data-act="memo-menu" data-ref="${r}">${t}</button></li>`; return `<li class="ck ${done(x) ? 'done' : ''}"><button type="button" class="sq" data-act="tick" data-ref="${r}" role="checkbox" aria-checked="${done(x)}" aria-label="${t}">${done(x) ? TICK : ''}</button><button type="button" class="t" data-act="${todo ? 'todo-menu' : 'item-menu'}" data-ref="${r}">${t}</button>${x.on ? `<small>${+x.on.slice(5, 7)}.${+x.on.slice(8)} ${WEEK[dow(x.on)]}</small>` : ''}</li>`; };
  const a = l.filter(x => !done(x)), z = l.filter(done), noun = what === 'goal' ? '이룬 목표' : '끝낸 일';
  return sheet(title || { goal: '이번 달 목표', undated: '날짜 없는 할 일', month: '이달의 메모' }[what], `${a.length ? `<ul class="ml2">${a.map(one).join('')}</ul>` : `<p class="hint">${z.length ? '남은 것이 없어요.' : '아직 적은 것이 없어요.'}</p>`}${z.length ? `<details class="fold" ${open ? 'open' : ''}><summary>${noun} ${z.length}개</summary><ul class="ml2">${z.map(one).join('')}</ul></details>` : ''}<div class="foot"><button type="button" class="go" data-act="list-add" data-what="${what}">더하기</button></div>`);
}
export const memoSheet = d => sheet('쪽지', `<ul class="ml2">${M.of(d, 'memo').map(x => `<li><button type="button" data-act="memo-menu" data-ref="${ref(x, d)}">${esc(x.t)}</button></li>`).join('')}</ul><div class="foot"><button type="button" class="go" data-act="memo-new" data-day="${d}">쪽지 더하기</button></div>`);
export const penSheet = d => sheet(`${+d.slice(5, 7)}월 ${+d.slice(8)}일의 펜 색`, `<div class="pick pens">${PENS.map(([n, c]) => `<button type="button" data-act="set-pen" data-name="${n}" aria-pressed="${M.penName(d) === n}" style="--c:${c}"><i></i><span>${n}</span></button>`).join('')}</div><p class="hint">날짜, 쓴 시간, 할 일 표시가 이 색으로 적혀요.</p>`);
export const STAMPS = ['DAY OFF', 'NO ISSUE', '휴가', '마감', '생일', '여행', '병원'];
export const COVERS = [['이슈타', '#A8502F'], ['초록', '#2F6B57'], ['남색', '#2F3D5C'], ['와인', '#6E2F3C'], ['먹색', '#34332F'], ['가죽', '#8A6542']];
export const decoSheet = (d, st) => sheet('꾸미기', `<section><h3>${+d.slice(5, 7)}월 ${+d.slice(8)}일 도장</h3><div class="stps">${STAMPS.map(s => `<button type="button" class="stamp" data-act="set-stamp" data-t="${s}" aria-pressed="${M.day(d).stamps[0]?.t === s}">${s}</button>`).join('')}<button type="button" class="lnk" data-act="stamp-own">직접 쓰기</button>${M.day(d).stamps.length ? '<button type="button" class="lnk danger" data-act="set-stamp" data-t="">도장 지우기</button>' : ''}</div></section><section><h3>표지</h3><div class="pick pens">${COVERS.map(([n, c]) => `<button type="button" data-act="cover" data-c="${c}" aria-pressed="${st.cover === c}" style="--c:${c}"><i></i><span>${n}</span></button>`).join('')}</div></section>`);
export const searchSheet = q => sheet('찾기', `<input id="q" type="search" value="${esc(q)}" placeholder="할 일, 데일리, 일정에서 찾기" aria-label="찾을 말" autocomplete="off"><div id="hits"></div>`);
export const hits = q => { const l = M.search(q); return !q.trim() ? '' : l.length ? `<ul class="hits">${l.slice(0, 80).map(h => { const i = Math.max(0, h.t.toLowerCase().indexOf(q.trim().toLowerCase()) - 16); return `<li><button type="button" data-act="hit" data-day="${h.day}"><small>${h.day ? `${h.day.slice(0, 4)}. ${+h.day.slice(5, 7)}. ${+h.day.slice(8)}.` : '날짜 없음'} ${h.what}</small>${esc(h.t.slice(i, i + 90))}</button></li>`; }).join('')}</ul>` : '<p class="hint">찾은 기록이 없어요. 엔터를 누르면 아직 펼쳐 보지 않은 달까지 구글 캘린더에서 찾아요.</p>'; };
const RULES = [
  ['[노랑] 기획안 초안', '시간 일정의 제목', '시간표에 형광펜으로 칠해져요. 민트, 살구, 하늘, 노랑, 보라, 분홍, 회색이 있어요.'], ['[밥] 점심', '시간 일정의 제목', '식사 표시가 돼요.'],
  ['기록: 잘 버틴 하루', '종일 일정의 제목', '그날의 한마디. "기록"만 적어도 돼요.'], ['# 책 두 권 읽기', '기록의 설명', '이번 달 목표. 이루면 x# 로 바뀌어요.'], ['@물 2L', '기록의 설명', '그날 한 습관.'], ['> 돌려줄 책', '기록의 설명', '쪽지. >> 로 적으면 이달의 메모.'],
  ['도장: DAY OFF', '기록의 설명', '날짜 옆에 도장이 찍혀요.'], ['펜: 파랑', '기록의 설명', '그날의 펜 색.'], ['! 토익 시험', '그날의 종일 일정 제목', 'D-day로 세어 줘요.'], ['표시 없는 글', '기록의 설명', '데일리가 돼요. --- 아래는 모두 데일리로 읽어요.'],
];
export const guideSheet = () => sheet('캘린더에 바로 적는 법', `<p>구글 캘린더 앱에서 <b>${esc(G.calName())}</b> 캘린더를 골라 아래처럼 적으면 여기에 그대로 나타나요.</p><dl class="rules">${RULES.map(([a, w, b]) => `<div><dt><code>${esc(a)}</code><small>${w}</small></dt><dd>${b}</dd></div>`).join('')}</dl><p>${LITE ? '할 일은 그날 기록의 설명에 <code>- 우유 사기</code>처럼 적어요. 끝낸 것은 <code>x 우유 사기</code>예요. 글 앞에' : '할 일은 구글 할 일에 적어요. 날짜를 정한 것은 그날에, 정하지 않은 것은 "날짜 없는 할 일"에 나와요. 제목 앞에'} <code>[분홍]</code>을 붙이면 분류가 되고, <code>△</code>는 조금 함, <code>→</code>는 다른 날로 옮김이에요.</p><p>표시를 잘못 적어도 글은 지워지지 않고 그대로 보여요.</p>`);
export function settingsSheet(st, note, more) {
  const { habits } = M.settings(), on = G.linked(), s = G.status;
  const why = { nocal: `${esc(G.calName())} 캘린더가 구글에서 지워졌어요. 이 기기의 기록으로 다시 만들 수 있어요.`, limit: '구글이 잠시 요청을 막았어요. 잠시 뒤 다시 보내요.', bad: '구글이 받지 않은 기록이 있어요. 아주 긴 글이면 나눠 적어 주세요. 이 기기에는 남아 있어요.', google: '구글이 응답하지 않아요. 잠시 뒤 다시 보내요.' }[s.state === 'error' ? s.msg : ''];
  return sheet('설정', `${standalone() ? '' : `<button type="button" class="hmg" data-act="home">${icon('mark')}${homeWord()}</button>`}${calPart(more)}<section><h3>내 구글 캘린더에 입히는 스킨</h3><p class="hint">기록은 내 구글 계정에 저장되고, 이슈타에는 저장되지 않아요. 이 브라우저에는 사본이 남아요.</p>${note ? `<p class="hint">${note}</p>` : ''}${why ? `<p class="hint">${why}</p>` : ''}
    ${on ? `<p>${esc(S.meta.account)}</p><p class="hint">시간표와 기록은 ${esc(G.calName())} 캘린더에, 할 일은 ${S.meta.tasksOn ? '구글 할 일에' : LITE ? '같은 캘린더의 그날 기록에' : '기록의 "- " 줄에'} 저장돼요.${s.at ? ` 마지막으로 맞춘 때는 ${new Date(s.at).toTimeString().slice(0, 5)}이에요.` : ''}</p><div class="menu"><button type="button" data-act="${s.msg === 'nocal' ? 'remake' : 'connect'}">${s.msg === 'nocal' ? `${APP.name} 캘린더 다시 만들기` : s.state === 'wait' ? '다시 연결하기' : '지금 맞추기'}</button><button type="button" data-act="disconnect">연결 끊기</button><button type="button" data-act="leave">공용 컴퓨터 쓰기 끝내기</button></div>`
    : G.ready() ? `<p>본인 구글 캘린더에 <b>${APP.name}</b> 캘린더를 만들어 기록을 담아요. ${LITE ? '다른 캘린더는 읽지 않아요.' : '다른 캘린더의 일정은 직접 고치거나 지울 때만 바뀌어요.'}</p><button type="button" class="go" data-act="connect">구글로 연결하기</button>` : '<button type="button" class="go" disabled>구글 연결은 아직 켜지지 않았어요</button><p class="hint">지금은 이 브라우저에만 저장되니, 중요한 기록은 아직 적지 마세요.</p>'}
    <div class="menu"><button type="button" data-act="guide">캘린더에 바로 적는 법</button></div></section>
  <section><h3>형광펜 분류</h3><div class="cats">${COLORS.map(c => `<label class="k${c.k}"><i></i><input data-cat="${c.k}" value="${esc(M.catName(c.k))}" maxlength="8" aria-label="${c.name} 형광펜 분류"></label>`).join('')}</div><p class="hint">회색과 식사는 쓴 시간에 더하지 않아요.</p></section>
  <section><h3>습관</h3><ul class="hs">${habits.map(h => `<li><span>${esc(h)}</span><button type="button" class="tb" data-act="habit-del" data-name="${esc(h)}" aria-label="${esc(h)} 빼기">${icon('x')}</button></li>`).join('')}</ul><div class="menu"><button type="button" data-act="habit-new">습관 더하기</button></div></section>
  <section><h3>보기</h3><div class="seg2" role="group" aria-label="글씨체"><button type="button" data-act="font" data-v="" aria-pressed="${!st.plain}">손글씨</button><button type="button" data-act="font" data-v="1" aria-pressed="${!!st.plain}">단정한 글씨</button></div></section>
  <section><h3>내 기록</h3><div class="menu"><button type="button" data-act="export">파일로 내보내기</button><button type="button" data-act="import">파일에서 가져오기</button><button type="button" class="danger" data-act="wipe">이 기기의 기록 지우기</button></div><input type="file" id="file" accept="application/json,.json" hidden></section>
  <p class="ver">${APP.name} ${APP.edition} ${APP.stage}, 버전 ${VERSION} <a href="${DOCS}privacy.html" target="_blank" rel="noopener">개인정보 안내</a></p>`);
}

// 캘린더에 글자로 적는 표시법. 읽고 쓰는 규칙은 모두 이 파일에만 있다.
//   제목:  [노랑] 기획안 초안        형광펜 색 (민트 살구 하늘 노랑 보라 분홍 회색)
//          [밥] 점심                 식사
//   할 일: △ [노랑] 초안 4장         조금 함      → [분홍] 선물 고르기   다른 날로 옮김
//   설명:  # 이번 달 목표   x# 이룬 목표   @물 2L   > 쪽지   >> 이달의 메모   ! 디데이
//          펜: 파랑   도장: DAY OFF   - 할 일   x 한 일
//   표시가 없는 줄과 --- 아래의 글은 데일리. 모르는 표시는 그대로 데일리 글로 둔다.
export const COLORS = [
  { k: 1, name: '민트', hex: '#A6DBD0', g: '2', cat: '집중', alt: ['민트색', '연두', '초록', 'mint', 'green'] },
  { k: 2, name: '살구', hex: '#EEB994', g: '6', cat: '미팅', alt: ['살구색', '주황', '주황색', 'peach', 'orange'] },
  { k: 3, name: '하늘', hex: '#B4D0F0', g: '7', cat: '소통', alt: ['하늘색', '파랑', '파란색', 'sky', 'blue'] },
  { k: 4, name: '노랑', hex: '#EEDC86', g: '5', cat: '기획', alt: ['노란색', '노랑색', 'yellow'] },
  { k: 5, name: '보라', hex: '#CABCEC', g: '1', cat: '학습', alt: ['보라색', '라벤더', 'lavender', 'purple'] },
  { k: 6, name: '분홍', hex: '#EDB3C6', g: '4', cat: '개인', alt: ['분홍색', '핑크', '장미', 'rose', 'pink'] },
  { k: 7, name: '회색', hex: '#CFD0D2', g: '8', cat: '이동', alt: ['회', '그레이', 'gray', 'grey'] },
];
export const REST = 7, MEAL = 8; // 회색과 밥은 쓴 시간에 더하지 않는다
// 구글 캘린더에서 색만 골라 둔 일정도 가까운 형광펜으로 보여 준다
const FROM_G = { 1: 5, 2: 1, 3: 5, 4: 6, 5: 4, 6: 2, 7: 3, 8: 7, 9: 3, 10: 1, 11: 6 };
const byName = new Map([...COLORS.flatMap(c => [c.name, ...c.alt].map(n => [n, c.k])), ['밥', MEAL], ['식사', MEAL], ['meal', MEAL]]);
export const PENS = [['빨강', '#C24A52'], ['파랑', '#3F78BE'], ['초록', '#3D9478'], ['남색', '#474272'], ['겨자', '#C2962B'], ['보라', '#7C64BC'], ['장미', '#BE6E8B']];

// 할 일 제목 앞의 표시: △ 조금 함, → 다른 날로 옮김
const HEAD = /^\s*(△|→|->)\s*/;
export function parseTitle(title = '', cats = {}, colorId) {
  const h = HEAD.exec(title), st = h ? h[1] === '△' ? 'half' : 'moved' : '', body = h ? title.slice(h[0].length) : title;
  const m = /^\s*\[([^\[\]]{1,20})\]\s*/.exec(body);
  if (m) {
    const n = m[1].trim(), k = byName.get(n) || byName.get(n.toLowerCase()) || COLORS.find(c => (cats[c.k] || c.cat) === n)?.k;
    if (k) return { k, tag: true, t: body.slice(m[0].length).trim(), st };
  }
  return { k: FROM_G[colorId] || 0, tag: false, t: body.trim(), st };
}
export const writeTitle = (k, t, st) => ((st === 'half' ? '△ ' : st === 'moved' ? '→ ' : '') + (k === MEAL ? '[밥] ' : COLORS[k - 1] ? `[${COLORS[k - 1].name}] ` : '') + t).trim();
export const googleColor = k => COLORS[k - 1]?.g || null;

const MARKS = [
  ['goal', /^(x)?#\s+(\S.*)$/i, (t, x) => `${x ? 'x' : ''}# ${t}`],
  ['month', /^()>>\s*(\S.*)$/, t => `>> ${t}`],
  ['memo', /^()>\s*(\S.*)$/, t => `> ${t}`],
  ['habit', /^()@\s*(\S.*)$/, t => `@${t}`],
  ['dday', /^()!\s+(\S.*)$/, t => `! ${t}`],
  ['pen', new RegExp(`^()펜\\s*:\\s*(${PENS.map(p => p[0]).join('|')})$`), t => `펜: ${t}`],
  ['stamp', /^()도장\s*:\s*(\S.{0,13})$/, t => `도장: ${t}`],
  ['todo', /^(x|-(?!>)|△|→|->)\s+(\S.*)$/i, (t, x) => `${{ done: 'x', half: '△', moved: '→' }[x] || '-'} ${t}`],
];
const ST = { x: 'done', X: 'done', '△': 'half', '→': 'moved', '->': 'moved' };
export function parseLine(line) {
  const s = line.trim();
  for (const [type, re] of MARKS) { const m = re.exec(s); if (m) return { type, done: /x/i.test(m[1] || ''), ...(type === 'todo' && { st: ST[m[1]] || '' }), t: m[2].trim() }; }
  return null;
}
export const writeLine = (type, t, done = false) => MARKS.find(m => m[0] === type)[2](t.replace(/\s*\n\s*/g, ' ').trim(), done);

const BAR = /^\s*-{3,}\s*$/;
export function parseRecord(text = '') {
  const lines = text.split('\n'), items = [], loose = [];
  let i = 0;
  for (; i < lines.length && !BAR.test(lines[i]); i++) {
    const p = parseLine(lines[i]);
    if (p) items.push({ ...p, line: i }); else loose.push(lines[i]);
  }
  const head = loose.join('\n').trim(), tail = lines.slice(i + 1).join('\n').trim();
  return { items, diary: head && tail ? head + '\n' + tail : head || tail };
}
export function setLine(text, i, line) {
  const l = text.split('\n'); if (line === null) l.splice(i, 1); else l[i] = line;
  return tidy(l.join('\n'));
}
export function addLine(text, line) {
  if (!text.trim()) return line;
  const l = text.split('\n'), bar = l.findIndex(x => BAR.test(x)), end = bar < 0 ? l.length : bar;
  let at = 0; for (let i = 0; i < end; i++) if (parseLine(l[i])) at = i + 1;
  l.splice(at, 0, line); return tidy(l.join('\n'));
}
export function setDiary(text, diary) {
  const l = text.split('\n'), bar = l.findIndex(x => BAR.test(x));
  const head = l.slice(0, bar < 0 ? l.length : bar).filter(parseLine);
  return diary.trim() ? [...head, '---', diary.replace(/\s+$/, '')].join('\n') : head.join('\n');
}
const tidy = s => s.replace(/\n?\s*-{3,}\s*$/, '').replace(/\s+$/, '');

// 하루 기록이 담기는 종일 일정의 제목: "기록" 또는 "기록: 오늘의 한마디"
export const RECORD = '기록';
export const recordSay = title => { const m = /^\s*기록\s*(?::\s*([\s\S]*))?$/.exec(title || ''); return m ? (m[1] || '').trim() : null; };
export const recordTitle = say => say.trim() ? `${RECORD}: ${say.trim()}` : RECORD;

// 구글 캘린더의 설명은 HTML일 수 있다. 읽을 때 글자로 풀고, 쓸 때는 글자 그대로 보이게 적는다.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function htmlToText(h = '') {
  if (!/[<&]/.test(h)) return h.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  const isHtml = /<(br|p|div|ul|ol|li|b|i|u|a|span|html-blob|strong|em)\b[^>]*>/i.test(h);
  let s = h.replace(/\r\n?/g, '\n');
  if (isHtml) s = s.replace(/<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, u, t) => { const x = t.replace(/<[^>]*>/g, ''); return !x || x === u || u.includes(x) || !/^https?:/i.test(u) ? x || u : `${x} (${u})`; })
    .replace(/<br\s*\/?>/gi, '\n').replace(/<li\b[^>]*>\s*(?:<p>)?/gi, '\n- ').replace(/<\/li>/gi, '').replace(/<(p|div|ul|ol)\b[^>]*>/gi, '\n').replace(/<\/(p|div|ul|ol)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '').replace(/\n{3,}/g, '\n\n').trim();
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, parseInt(e.slice(/x/i.test(e[1]) ? 2 : 1), /x/i.test(e[1]) ? 16 : 10) || 32)) : ENT[e.toLowerCase()] ?? m).replace(/\u00a0/g, ' ');
}
export const textToDesc = t => t.replace(/&(?=#?\w+;)/g, '&amp;').replace(/</g, '&lt;');

// 설정은 앱 캘린더의 설명에 적는다: "[노랑] = 기획", "@물 2L"
const CAL = /^\s*캘린더\s*(켬|끔)\s*:\s*(\S.*)$/; // 플래너에서 보거나 감출 캘린더. 한 줄에 하나씩 적는다
export function parseSettings(text = '') {
  const cats = {}, habits = [], cals = {};
  for (const line of text.split('\n')) {
    const m = /^\s*\[([^\]]+)\]\s*=\s*(\S.*)$/.exec(line), k = m && byName.get(m[1].trim());
    if (k) cats[k] = m[2].trim();
    const c = CAL.exec(line); if (c) { cals[c[2].trim()] = c[1] === '켬'; continue; }
    const p = parseLine(line); if (p?.type === 'habit' && !habits.includes(p.t)) habits.push(p.t);
  }
  return { cats, habits, cals };
}
export function writeSettings(text, { cats, habits, cals = {} }) {
  const keep = text.split('\n').filter(l => { const m = /^\s*\[([^\]]+)\]\s*=/.exec(l); return !(m && byName.has(m[1].trim())) && !CAL.test(l) && parseLine(l)?.type !== 'habit'; });
  return [...keep, ...COLORS.map(c => `[${c.name}] = ${cats[c.k] || c.cat}`), ...habits.map(h => writeLine('habit', h)), ...Object.entries(cals).map(([n, on]) => `캘린더 ${on ? '켬' : '끔'}: ${n}`)].join('\n').trim();
}

// ---- 양쪽에서 고친 글 합치기 ----
function lcs(a, b) {
  const m = a.length, n = b.length, T = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const map = new Map(); let i = 0, j = 0;
  while (i < m && j < n) if (a[i] === b[j]) map.set(i++, j++); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  return map;
}
const bare = l => l.trim().replace(/^(x#|x|->?|#|△|→)\s+/i, '').replace(/^(펜|도장)\s*:.*/, '$1');
// base에서 갈라진 두 글을 줄 단위로 합친다. 같은 자리를 다르게 고쳤으면 둘 다 남긴다.
export function mergeText(base, mine, theirs) {
  if (mine === theirs || theirs === base) return { text: mine, both: false };
  if (mine === base) return { text: theirs, both: false };
  const o = base === '' ? [] : base.split('\n'), a = mine === '' ? [] : mine.split('\n'), b = theirs === '' ? [] : theirs.split('\n');
  const A = lcs(o, a), B = lcs(o, b), out = []; let i = 0, x = 0, y = 0, both = false;
  const chunk = (oe, xe, ye) => {
    const O = o.slice(i, oe), P = a.slice(x, xe), Q = b.slice(y, ye), same = (u, v) => u.length === v.length && u.every((l, n) => l === v[n]);
    if (same(P, Q) || same(Q, O)) out.push(...P);
    else if (same(P, O)) out.push(...Q);
    else { // 둘 다 고친 자리
      const mineSet = new Set(P.map(bare)), old = new Set(O);
      out.push(...P, ...Q.filter(l => { const extra = l.trim() && !P.includes(l) && !old.has(l) && !mineSet.has(bare(l)); if (extra) both = true; return extra; }));
    }
  };
  for (let n = 0; n <= o.length; n++) {
    const last = n === o.length;
    if (last || (A.has(n) && B.has(n))) {
      chunk(n, last ? a.length : A.get(n), last ? b.length : B.get(n));
      if (!last) { out.push(o[n]); i = n + 1; x = A.get(n) + 1; y = B.get(n) + 1; }
    }
  }
  return { text: out.join('\n'), both };
}
// 하루 기록은 표시가 있는 윗부분과 --- 아래 데일리를 따로 합친다
export function mergeRecord(base, mine, theirs) {
  if (mine === theirs || theirs === base) return { text: mine, both: false };
  if (mine === base) return { text: theirs, both: false };
  const cut = t => { const l = t.split('\n'), i = l.findIndex(x => BAR.test(x)); return i < 0 ? [t, ''] : [l.slice(0, i).join('\n'), l.slice(i + 1).join('\n')]; };
  const [b, m, t] = [base, mine, theirs].map(cut), head = mergeText(b[0], m[0], t[0]), tail = mergeText(b[1], m[1], t[1]);
  return { text: [head.text, tail.text && '---\n' + tail.text].filter(Boolean).join('\n'), both: head.both || tail.both };
}
export function mergeTitle(base, mine, theirs) {
  if (mine === theirs || theirs === base) return { text: mine, both: false };
  if (mine === base) return { text: theirs, both: false };
  const sm = recordSay(mine), st = recordSay(theirs);
  if (sm !== null && st !== null) { const j = join(sm, st); return { text: recordTitle(j.text), both: j.both }; }
  const m = parseTitle(mine), t = parseTitle(theirs), o = parseTitle(base || '');
  const j = m.t === o.t ? { text: t.t, both: false } : t.t === o.t ? { text: m.t, both: false } : join(m.t, t.t);
  const mark = m.st !== o.st ? m.st : t.st;
  return { text: writeTitle(m.tag ? m.k : t.tag && !o.tag ? t.k : 0, j.text, mark), both: j.both };
}
const join = (m, t) => !t || m.includes(t) ? { text: m, both: false } : !m || t.includes(m) ? { text: t, both: false } : { text: `${m} / ${t}`, both: true };

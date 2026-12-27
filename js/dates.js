export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const addMonths = (s, n) => {
  const d = parse(s), day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return ymd(d);
};
export const today = () => ymd(new Date());
export const dow = s => parse(s).getDay();
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const daysBetween = (a, b) => Math.round((Date.UTC(...split(b)) - Date.UTC(...split(a))) / 864e5);
const split = s => { const [y, m, d] = s.split('-').map(Number); return [y, m - 1, d]; };
export const monthDays = s => { const d = parse(s); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
export const weekStart = (s, first) => addDays(s, -((dow(s) - first + 7) % 7));
// 주간 메모는 '일주일의 시작 요일' 설정이 바뀌어도 같은 자리에 남도록 그 주의 월요일로 묶는다.
export const weekKey = (s, first) => { const a = weekStart(s, first); return first === 1 ? a : addDays(a, 1); };
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parse(s)) === s;
export const dur = min => {
  const h = Math.floor(min / 60), m = min % 60;
  return h && m ? `${h}시간 ${m}분` : h ? `${h}시간` : `${m}분`;
};
export const dday = (from, to) => { const n = daysBetween(from, to); return n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`; };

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
export const weekStart = s => addDays(s, -dow(s)); // 한 주는 늘 일요일부터
// 주간 메모는 '일주일의 시작 요일' 설정이 바뀌어도 같은 자리에 남도록 그 주의 월요일로 묶는다.
export const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parse(s)) === s;
export const dur = min => {
  const h = Math.floor(min / 60), m = min % 60;
  return h && m ? `${h}시간 ${m}분` : h ? `${h}시간` : `${m}분`;
};
export const dday = (from, to) => { const n = daysBetween(from, to); return n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`; };

// 공유판은 구글의 휴일 캘린더를 읽지 않으므로 공휴일을 적어 둔다 (한국천문연구원 2027년 달력자료와 맞춰 봄)
export const HOLIDAYS = Object.fromEntries('2026-12-25 성탄절|2027-01-01 신정|2027-02-06 설날 연휴|2027-02-07 설날|2027-02-08 설날 연휴|2027-02-09 대체공휴일|2027-03-01 삼일절|2027-05-01 노동절|2027-05-03 대체공휴일|2027-05-05 어린이날|2027-05-13 부처님오신날|2027-06-06 현충일|2027-07-17 제헌절|2027-07-19 대체공휴일|2027-08-15 광복절|2027-08-16 대체공휴일|2027-09-14 추석 연휴|2027-09-15 추석|2027-09-16 추석 연휴|2027-10-03 개천절|2027-10-04 대체공휴일|2027-10-09 한글날|2027-10-11 대체공휴일|2027-12-25 성탄절|2027-12-27 대체공휴일'.split('|').map(x => [x.slice(0, 10), x.slice(11)]));

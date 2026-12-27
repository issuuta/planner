// 브랜드가 함께 보여 주는 공개 캘린더(예: 대학 주요 일정). 구글에서 읽기만 하고, 쓰는 사람의 기록과 섞지 않도록 따로 둔다
import { BRAND } from './brand.js';
import * as S from './store.js';
export const org = BRAND?.calendar || null;
const KEY = org && 'planner-org-' + org.id, OFF = 'planner-org-off', get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} };
let data = { at: 0, bad: '', list: [] };
if (org) try { const d = JSON.parse(get(KEY)); if (Array.isArray(d?.list)) data = d; } catch (_) {}
export const shown = () => !!org && get(OFF) !== '1';
export const state = () => data;
export const events = () => shown() ? data.list : [];
export const find = key => data.list.find(e => 'org' + e.id === key);
export const due = ms => shown() && Date.now() - data.at > ms;
export function show(on) { set(OFF, on ? null : '1'); S.emit('merge'); }
export function put(list) { // 달라졌으면 1. 더는 공개되지 않는 캘린더면 list 대신 null
  const was = JSON.stringify(data.list); data = { at: Date.now(), bad: list ? '' : 'closed', list: list || [] };
  set(KEY, JSON.stringify(data)); return was === JSON.stringify(data.list) ? 0 : 1;
}
// 구글 캘린더의 구독 화면. 누른 사람이 거기서 직접 더한다
export const subscribe = () => 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(org.id);

// 지금 열린 주소의 브랜드. 화면과 기록은 모두 같고 오른쪽 위 로고만 다르다
import { BRANDS } from '../brands.js';
const slug = globalThis.document?.documentElement.dataset.brand || '';
// 공유판(…/share/): 구글 심사가 필요 없는 권한만 받는다. 플래너가 만든 캘린더에만 읽고 쓰고, 다른 캘린더와 구글 할 일은 읽지 않는다
export const LITE = globalThis.document?.documentElement.dataset.share === '1';
export const BASE = slug || LITE ? '../' : ''; // 브랜드 주소와 공유판은 한 칸 안쪽에 있다
export const DOCS = LITE ? '' : BASE; // 공유판의 소개와 개인정보 안내는 따로 있다
export const BRAND = Object.hasOwn(BRANDS, slug) ? BRANDS[slug] : null;
// 넓은 로고와 네모난 로고가 비슷한 크기로 보이도록 넓이를 맞춘다
export function logoSize({ w, h }) { const r = w / h, high = .7 * Math.min(.32, Math.sqrt(.32 / r), 1.4 / r); return [high * r, high]; }
// 종이에 찍힌 듯한 한 가지 색으로 보인다. 그림 로고는 올릴 때 만들어 둔 -ink 파일을, SVG는 화면에서 색을 뺀 것을 쓴다
export const INK = BRAND && (/svg$/.test(BRAND.logo) ? BRAND.logo : BRAND.logo.replace(/\.\w+$/, '-ink.png'));
export function logo() {
  if (!BRAND) return '';
  const [w, h] = logoSize(BRAND), t = String(BRAND.name).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  return `<img class="blogo ${/svg$/.test(INK) ? 'gray' : ''}" src="${BASE}brands/${INK}" alt="${t}" width="${BRAND.w}" height="${BRAND.h}" style="--bw:${w.toFixed(3)};--bh:${h.toFixed(3)}">`;
}

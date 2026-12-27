// 지금 열린 주소의 브랜드. 화면과 기록은 모두 같고 오른쪽 위 로고만 다르다
import { BRANDS } from '../brands.js';
const slug = globalThis.document?.documentElement.dataset.brand || '';
export const BASE = slug ? '../' : ''; // 브랜드 주소는 한 칸 안쪽에 있다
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

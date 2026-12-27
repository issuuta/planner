// 없는 주소로 왔을 때: 대문자로 적은 브랜드 주소는 바로잡고, 나머지는 기본 플래너로 보낸다
import { BRANDS } from '../brands.js';
const root = new URL('../', import.meta.url).pathname, slug = location.pathname.slice(root.length).split('/')[0].toLowerCase();
location.replace(root + (Object.hasOwn(BRANDS, slug) ? slug + '/' : ''));

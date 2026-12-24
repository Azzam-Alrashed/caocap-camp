import { normalize } from './lang.js';

const box = document.querySelector('.faq-search input'), count = document.querySelector('.faq-count');
const groups = [...document.querySelectorAll('.faq-group')];
const items = [...document.querySelectorAll('.faq-group details')].map((d) => ({ d, group: d.closest('.faq-group'), text: clean(d.textContent) }));

// ال التعريف والواو لا تمنع العثور على السؤال: «السعر» تجد «سعر»
function clean(s) { return normalize(s.toLowerCase()).replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}+ ]/gu, ' '); }
const stem = (w) => w.replace(/^(وال|بال|لل|ال|و)(?=.{3})/, '');
// كلمات يبحث بها الناس ولا تظهر بلفظها في الأسئلة
const SAME = { ماك: 'mac', لابتوب: 'حاسب', كمبيوتر: 'حاسب', بايثون: 'python', سويفت: 'swift', تقسيط: 'دفعات', قسط: 'دفعات', اقساط: 'دفعات', فلوس: 'سعر', تكلفه: 'سعر', رسوم: 'رسوم', بنات: 'طالبات', انجليزي: 'انجليزيه', شغل: 'وظيف', توظيف: 'وظيف', هكر: 'اختراق', اونلاين: 'بعد', وقت: 'ساعه', جامعه: 'جامع' };
const word = (w) => SAME[w] ?? SAME[stem(w)] ?? stem(w);

function search() {
  const words = clean(box.value).split(/\s+/).filter((w) => w.length > 1).map(word);
  let n = 0;
  for (const it of items) { const hit = words.every((w) => it.text.includes(w)); it.d.hidden = !hit; n += hit; }
  for (const g of groups) g.hidden = !items.some((i) => i.group === g && !i.d.hidden);
  document.querySelector('.faq-empty').hidden = n > 0;
  count.textContent = !words.length ? `${items.length} سؤالاً وجواباً` : n === 0 ? '' : n === 1 ? 'نتيجة واحدة' : n === 2 ? 'نتيجتان' : `${n} ${n < 11 ? 'نتائج' : 'نتيجة'}`;
}
box.addEventListener('input', search);

/* رابط مباشر لكل سؤال */
const openHash = () => { const d = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d?.tagName === 'DETAILS') { if (box.value) { box.value = ''; search(); } d.open = true; d.scrollIntoView({ block: 'center' }); } };
addEventListener('hashchange', openHash); openHash();
items.forEach(({ d }) => d.addEventListener('toggle', () => { if (d.open && d.id) history.replaceState(null, '', `#${d.id}`); }));

/* القسم الحالي في القائمة الجانبية */
const links = new Map([...document.querySelectorAll('.faq-nav a')].map((a) => [a.hash.slice(1), a]));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { links.forEach((a) => a.removeAttribute('aria-current')); const a = links.get(e.target.id); a?.setAttribute('aria-current', 'true'); if (a) { const nav = a.parentElement; nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); } } }), { rootMargin: '-20% 0px -65% 0px' });
groups.forEach((g) => io.observe(g));

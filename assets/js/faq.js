import { clean, match, parse } from './search.js';

const box = document.querySelector('.faq-search input'), count = document.querySelector('.faq-count');
const groups = [...document.querySelectorAll('.faq-group')];
const items = [...document.querySelectorAll('.faq-group details')].map((d) => ({ d, group: d.closest('.faq-group'), text: clean(d.textContent) }));

function search() {
  const words = parse(box.value), hits = match(items.map((i) => i.text), words);
  let n = 0;
  items.forEach((it, i) => { it.d.hidden = !hits[i]; n += hits[i]; });
  for (const g of groups) g.hidden = !items.some((i) => i.group === g && !i.d.hidden);
  document.querySelector('.faq-empty').hidden = n > 0;
  count.textContent = !words.length ? `${items.length} سؤالاً وجواباً` : n === 0 ? '' : n === 1 ? 'نتيجة واحدة' : n === 2 ? 'نتيجتان' : `${n} ${n < 11 ? 'نتائج' : 'نتيجة'}`;
}
box.addEventListener('input', search);
// زر البحث في لوحة مفاتيح الجوال: يخفي اللوحة وينقل إلى النتائج، وكانت تبقى تحتها
box.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  box.blur();
  if (parse(box.value).length) document.querySelector('.faq-list').scrollIntoView();
});
// عند الرجوع إلى الصفحة يعيد المتصفح كلمة البحث بعد تشغيل هذا الملف
addEventListener('pageshow', () => { if (box.value) search(); });

/* رابط مباشر لكل سؤال */
const openHash = () => { const d = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (d?.tagName === 'DETAILS') { if (box.value) { box.value = ''; search(); } d.open = true; d.scrollIntoView({ block: 'center' }); } };
addEventListener('hashchange', openHash); openHash();
items.forEach(({ d }) => d.addEventListener('toggle', () => { if (d.open && d.id) history.replaceState(null, '', `#${d.id}`); }));

/* القسم الحالي في القائمة الجانبية */
const links = new Map([...document.querySelectorAll('.faq-nav a')].map((a) => [a.hash.slice(1), a]));
// إذا أخفى البحث القسم المطلوب، نمسح البحث أولاً حتى يصل إليه الرابط
links.forEach((a, id) => a.addEventListener('click', () => { if (document.getElementById(id).hidden) { box.value = ''; search(); } }));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { links.forEach((a) => a.removeAttribute('aria-current')); const a = links.get(e.target.id); a?.setAttribute('aria-current', 'true'); if (a) { const nav = a.parentElement; nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); } } }), { rootMargin: '-20% 0px -65% 0px' });
groups.forEach((g) => io.observe(g));

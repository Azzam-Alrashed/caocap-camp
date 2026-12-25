import { startPlanet } from './planet.js';
import { startPlayground } from './playground.js';
import { startJourney } from './journey.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.add('js');

/* القائمة */
const nav = $('.nav'), burger = $('.burger');
const toggle = (open) => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); };
const isOpen = () => nav.classList.contains('open');
burger?.addEventListener('click', (e) => {
  toggle(!isOpen());
  // الروابط قبل الزر في ترتيب الصفحة، فننقل إليها من فتح القائمة بلوحة المفاتيح
  if (isOpen() && e.detail === 0) $('a', nav).focus();
});
document.addEventListener('click', (e) => { if (isOpen() && !e.target.closest('.nav, .burger')) toggle(false); });
$$('.nav a').forEach((a) => a.addEventListener('click', () => toggle(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { if (nav.contains(document.activeElement)) burger.focus(); toggle(false); } });

/* الغلاف */
const hero = $('.hero');
if (hero) {
  const planet = startPlanet($('.hero canvas'), { still, onLive: (on) => hero.classList.toggle('live', on) });
  if (planet) hero.classList.add('live');
  const move = () => {
    const p = Math.min(1, scrollY / hero.offsetHeight);
    hero.style.setProperty('--p', p.toFixed(3));
    planet?.lift(p);
  };
  if (!still) {
    addEventListener('scroll', move, { passive: true }); move();
    hero.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const x = (e.clientX / innerWidth) * 2 - 1;
      planet?.aim(x); hero.style.setProperty('--mx', x.toFixed(3));
    });
  }
}

const lab = $('.lab'); if (lab) startPlayground(lab, { still });
const trip = $('.journey'); if (trip) startJourney(trip, { still });

/* الظهور عند الوصول */
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
$$('.rise').forEach((e) => seen.observe(e));

/* لغة أحمد: المخرجات تظهر بعد الكود */
const demo = $('.heis');
if (demo) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); demo.classList.add('ran'); } }, { threshold: 0.6 }).observe(demo);

// عند الرجوع إلى الصفحة يعيد المتصفح ملء الخانات بعد تشغيل هذا الملف، فنحدّث ما يعتمد عليها
const onReturn = (f) => addEventListener('pageshow', f);

/* السعر */
const price = $('.pricing');
if (price) {
  const PLANS = { student: 2625, full: 5250 };
  const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  let shown = PLANS.student, goal = shown, raf = 0;
  const update = () => {
    const who = $('[name=who]:checked', price).value, months = +$('[name=months]:checked', price).value;
    const total = PLANS[who], each = Math.round((total / months) * 100 + 1e-7) / 100;
    goal = each;
    $('.old', price).hidden = who !== 'student';
    $('.unit', price).textContent = months > 1 ? 'ريال في الشهر' : 'ريال';
    $('.total', price).textContent = months > 1 ? `${months} دفعة شهرية، والمجموع ${money(total)} ريال` : 'دفعة واحدة، دون أي رسوم لاحقة على التدريب';
    $('.by-tabby', price).hidden = months !== 12; $('.by-tamara', price).hidden = months === 1;
    $('.fine', price).hidden = months === 1;
    cancelAnimationFrame(raf);
    const from = shown, t0 = performance.now(), num = $('.amount', price);
    const step = (now) => {
      const p = still ? 1 : Math.min(1, Math.max(0, (now - t0) / 480)), v = from + (each - from) * (1 - Math.pow(1 - p, 3));
      shown = v; num.textContent = p < 1 ? Math.round(v).toLocaleString('en-US') : money(each);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
  };
  // الرقم الظاهر يعدّ تدريجياً، فيُعلن السعر النهائي وحده لقارئ الشاشة
  const say = () => { $('.price-said', price).textContent = `${money(goal)} ${$('.unit', price).textContent}. ${$('.total', price).textContent}`; };
  price.addEventListener('change', () => { update(); say(); }); update(); onReturn(update);
}

/* التسجيل: يجهّز الرسالة ولا يرسل شيئاً */
const form = $('.join form');
if (form) {
  // ولي الأمر يصف خبرة ابنه أو ابنته لا خبرته، فتتغير الخانة وخياراتها، وتبقى القيم نفسها ليعيدها المتصفح عند الرجوع
  const swaps = $$('[data-parent]', form).map((e) => [e, e.textContent, e.dataset.parent]);
  const isParent = () => form.elements.state.value.startsWith('ولي');
  const compose = () => {
    const f = new FormData(form), name = (f.get('name') || '').trim();
    return [
      'السلام عليكم، أرغب في التسجيل في معسكر كوكب.', '',
      name && `الاسم: ${name}`, `الحالة: ${f.get('state')}`, `${isParent() ? 'خبرة ابني أو ابنتي' : 'خبرتي'}: ${form.elements.level.selectedOptions[0].textContent}`, `طريقة الدفع: ${f.get('pay')}`,
      f.get('state').startsWith('طالب') && 'سأرسل بريدي الجامعي أو ما يثبت دراستي.',
      isParent() && 'أسجّل ابني أو ابنتي، وسأتولى الدفع، وأرسل ما يثبت الدراسة لخصم الطلاب.',
    ].filter((x) => x !== false && x !== '' || x === '').filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
  };
  const view = $('.join .msg');
  const send = $('.send', form);
  const sync = () => {
    for (const [e, mine, child] of swaps) { const t = isParent() ? child : mine; if (e.textContent !== t) e.textContent = t; }
    const text = compose(); view.textContent = text; send.href = `${form.action}?text=${encodeURIComponent(text)}`;
  };
  form.addEventListener('input', sync); sync(); onReturn(sync);
  form.addEventListener('submit', (e) => { e.preventDefault(); send.click(); });
}

console.log('%cمعسكر كوكب', 'font:700 28px sans-serif;color:#1f5eff', '\nفتحت أدوات المطوّر؟ أنت في المكان الصحيح.\nالكود كاملاً: https://github.com/Azzam-Alrashed/caocap-camp');

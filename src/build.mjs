// يبني صفحات الموقع من content.mjs. لا يحتاج إلى أي مكتبة خارجية.
import { readFileSync, writeFileSync } from 'node:fs';
import { site, levels, tracks, faq } from './content.mjs';

const root = new URL('../', import.meta.url);
const icon = (n) => readFileSync(new URL(`src/icons/${n}.svg`, root), 'utf8').replace(/<!--.*?-->/gs, '').replace(/<svg[^>]*>/, '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">').replace(/\n\s*/g, '').trim();
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// يعزل الكلمات اللاتينية حتى لا تختلط الاتجاهات داخل الجملة العربية
const bidi = (s) => s.replace(/(?<![\w/.#="'-])([A-Za-z](?:[A-Za-z0-9+]|\.(?=[A-Za-z]))*(?: (?:and |of )?[A-Z][A-Za-z0-9+]*)*)/g, '<bdi>$1</bdi>');
// داخل عنصر flex يصير كل جزء من الجملة عموداً مستقلاً، فنجمعها في عنصر واحد
const line = (s) => `<span>${bidi(s)}</span>`;
const rich = (s) => s.split(/(\[[^\]]+\]\([^)]+\))/).map((p) => {
  const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  return m ? `<a href="${attr(m[2])}"${/^https/.test(m[2]) ? ' target="_blank" rel="noopener"' : ''}>${bidi(m[1])}</a>` : bidi(p);
}).join('');
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const weeksText = (n) => (n === 2 ? 'أسبوعان' : `${n} أسابيع`);
const wa = `https://wa.me/${site.phone}`;
const hello = `${wa}?text=${encodeURIComponent('السلام عليكم، عندي سؤال عن معسكر كوكب.')}`;
const ext = 'target="_blank" rel="noopener"';
const total = levels.reduce((a, l) => a + l.weeks.length, 0);
if (total !== 38) throw new Error(`مجموع الأسابيع ${total}`);

// الملفات التي يستوردها كل سكربت، حتى يحمّلها المتصفح مبكراً معاً بدل أن يكتشفها واحداً بعد آخر
const imports = (f, found = new Set()) => {
  for (const [, n] of readFileSync(new URL(`assets/js/${f}`, root), 'utf8').matchAll(/^import .*? from '\.\/([\w.-]+)';/gm)) if (!found.has(n)) { found.add(n); imports(n, found); }
  return found;
};

const gem = '<svg class="gem" viewBox="0 0 100 80" aria-hidden="true"><path d="M50 8 74 38 50 70 26 38Z" fill="#1f5eff"/><path d="M50 8 58 40 50 70 26 38Z" fill="#5fb4ff"/><path d="M50 8 58 40 26 38Z" fill="#9ad4ff"/><path d="M24 34C6 40 0 50 8 54 24 62 78 52 93 38 100 30 90 27 76 32" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/></svg>';

const page = ({ file, title, description, body, cls = '', script, ld }) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${attr(description)}">
<meta name="theme-color" content="#03060f">
<link rel="canonical" href="${site.url}${file === 'index.html' ? '' : file}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ar_SA">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${site.url}${file === 'index.html' ? '' : file}">
<meta property="og:image" content="${site.url}assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/img/icon-180.png">
<link rel="apple-touch-icon" href="assets/img/icon-180.png">
<link rel="preload" href="assets/fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/css/style.css">
${[...new Set(['main.js', script].filter(Boolean).flatMap((f) => [f, ...imports(f)]))].map((f) => `<link rel="modulepreload" href="assets/js/${f}">`).join('\n')}
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${cls}">
<a class="skip" href="#main">انتقل إلى المحتوى</a>
<header class="top">
  <a class="brand" href="index.html" aria-label="معسكر كوكب، الصفحة الرئيسية">${gem}<span>معسكر كوكب</span></a>
  <nav class="nav" id="nav" aria-label="القائمة الرئيسية">
    <a href="index.html#journey">المنهج</a><a href="index.html#work">الأعمال</a><a href="index.html#trainer">المدرب</a><a href="index.html#price">السعر</a><a href="faq.html"${file === 'faq.html' ? ' aria-current="page"' : ''}>أسئلة وأجوبة</a>
  </nav>
  <a class="btn small" href="index.html#join">سجّل الآن</a>
  <button class="burger" aria-label="القائمة" aria-expanded="false" aria-controls="nav">${icon('menu')}</button>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap">
    <div class="foot-top"><a class="brand" href="index.html">${gem}<span>معسكر كوكب</span></a>
      <ul class="social">${site.social.map(([n, h, u, i]) => `<li><a href="${u}" ${ext}><img src="assets/img/${i}.svg" alt="" width="22" height="22"><span>${n}<bdi>${h}</bdi></span></a></li>`).join('')}</ul></div>
    <div class="foot-end"><p>معسكر كوكب (<bdi lang="en">CAOCAP Camp</bdi>) للتدريب عن بُعد على البرمجة وعلوم الحاسب، بإشراف المهندس عزّام الراشد.</p><p><a href="${site.guide}">دليل الطالب <bdi>PDF</bdi></a> · <a href="https://github.com/Azzam-Alrashed/caocap-camp" ${ext}>كود هذا الموقع</a> · <a href="mailto:${site.email}"><bdi>${site.email}</bdi></a></p></div>
  </div>
</footer>
<script type="module" src="assets/js/main.js"></script>${script ? `\n<script type="module" src="assets/js/${script}"></script>` : ''}
</body>
</html>
`;

const level = (l, i) => `<article class="level" id="level-${i + 1}" data-weeks="${l.weeks.length}">
  <header><span class="badge">${icon(l.icon)}</span><div><p class="lead-in"><span>المستوى ${i + 1}</span><i> · </i><span>${weeksText(l.weeks.length)} · ${l.weeks.length * 12} ساعة</span></p><h3>${l.title}</h3></div></header>
  <ul class="tools">${l.tools.map((t) => `<li>${bidi(t)}</li>`).join('')}</ul>
  <p class="outcome">${bidi(l.out)}</p>
  <dl><div><dt>المشروع</dt><dd>${bidi(l.project)}</dd></div><div><dt>تمرين من هذا المستوى</dt><dd>${bidi(l.try)}</dd></div></dl>
  <details><summary>ماذا ندرس كل أسبوع؟${icon('chevron-down')}</summary><ol>${l.weeks.map((w) => `<li><span>${bidi(w)}</span></li>`).join('')}</ol></details>
</article>`;

const days = [
  ['الأحد', 'live', 'حصة جماعية', 'فكرة جديدة وشرحها'], ['الاثنين', 'self', 'تطبيق', 'تمارين على الفكرة'],
  ['الثلاثاء', 'live', 'حصة خصوصية', 'مراجعة كودك أنت'], ['الأربعاء', 'live', 'حصة جماعية', 'بناء مباشر معاً'],
  ['الخميس', 'live', 'حصة خصوصية', 'أسئلتك ومشروعك'], ['الجمعة', 'rest', 'راحة', ''], ['السبت', 'self', 'تطبيق', 'عمل على المشروع'],
];
// خبرة المتدرب كما يصفها بنفسه، وكما يصفها ولي أمره
const experience = [['لا خبرة عندي', 'لا خبرة سابقة'], ['تعلمت القليل', 'معرفة قليلة'], ['أبني مشاريع صغيرة', 'مشاريع صغيرة'], ['أعمل في المجال', 'عمل في المجال']];
const session = [[10, 'مراجعة'], [30, 'شرح الفكرة'], [35, 'تطبيق مباشر'], [15, 'أسئلة ومهمة']];

const qa = (items, id, open) => items.map(([q, a], i) => `<details id="${id}-${i + 1}"${open === i ? ' open' : ''}><summary>${line(q)}${icon('chevron-down')}</summary><div class="a"><p>${rich(a)}</p></div></details>`).join('\n');
const top = faq.flatMap((c) => c.items.map((it, i) => [...it, `${c.id}-${i + 1}`])).filter((x) => x[2] === 1);
const pick = ['start-1', 'classes-6', 'device-1', 'job-1', 'job-3', 'job-6'].map((id) => top.find((x) => x[3] === id));
const count = faq.reduce((a, c) => a + c.items.length, 0);

const home = `
<section class="hero">
  <canvas aria-hidden="true"></canvas>
  <div class="hero-text">
    <p class="verse">﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾</p>
    <h1>معسكر كوكب</h1>
    <p class="tag">من مستواك الحالي، ولو من الصفر،<br>إلى وظيفة في تخصصات الحاسب</p>
    <p class="cta"><a class="btn" href="#join">سجّل الآن</a><a class="btn ghost" href="#code">اكتب أول برنامج لك</a></p>
  </div>
  <img class="astro" src="assets/img/astronaut.webp" width="352" height="644" alt="رائد فضاء معسكر كوكب يقف أمام الكوكب">
  <div class="rail" aria-hidden="true"><i></i><i></i></div>
</section>

<section class="code" id="code">
  <div class="wrap">
    <div class="head rise"><h2>اكتب أول برنامج لك الآن</h2><p>هذه لغة رسم عربية صغيرة، كتبنا مفسّرها لهذا الموقع. غيّر رقماً، ثم اضغط «شغّل»، وشاهد ما يحدث. لا تخف من الخطأ، فالمفسّر يخبرك بمكانه.</p></div>
    <div class="lab rise">
      <div class="side">
        <div class="samples" role="group" aria-label="أمثلة جاهزة"><button data-sample="star">نجمة</button><button data-sample="galaxy">مجرة</button><button data-sample="flower">وردة</button><button data-sample="tree">شجرة</button></div>
        <div class="editor"><pre class="paint" aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="محرر الكود" aria-describedby="lab-status"></textarea></div>
        <div class="bar"><button class="btn run">${icon('play')}شغّل</button><p class="status" id="lab-status" role="status"></p></div>
      </div>
      <div class="stage">
        <div class="tabs" role="tablist" aria-label="مراحل تنفيذ البرنامج"><button role="tab" data-tab="tokens" aria-selected="false" tabindex="-1">1. الرموز</button><button role="tab" data-tab="tree" aria-selected="false" tabindex="-1">2. الشجرة</button><button role="tab" data-tab="draw" aria-selected="true">3. النتيجة</button></div>
        <div data-view="tokens" class="view tokens" hidden></div>
        <div data-view="tree" class="view" hidden></div>
        <div data-view="draw" class="view draw"><canvas role="img" aria-label="الشكل الذي رسمه البرنامج"></canvas><pre class="printed" hidden></pre></div>
      </div>
      <p class="hint-row"><b>جرّب:</b> <span class="hint"></span></p>
    </div>
    <p class="after rise">كل برنامج في العالم يمر بهذه المراحل: رموز، ثم شجرة، ثم تنفيذ. في المستوى الثاني تفهم كيف تُبنى، وقد بنى أحد متدربينا <a href="#work">لغة كاملة</a>.</p>
  </div>
</section>

<section class="journey" id="journey">
  <div class="wrap">
    <div class="head rise"><h2>ثمانية مستويات، و38 أسبوعاً</h2><p>تبدأ من المستوى الذي يناسبك بعد اختبار قصير. وينتهي كل مستوى بعمل تحتفظ به وتعرضه.</p></div>
    <div class="trip">
      <div class="map" aria-hidden="true"><svg class="orbit" viewBox="0 0 460 640"></svg><p class="week-now"></p></div>
      <div class="levels">${levels.map(level).join('\n')}</div>
    </div>
    <div class="tracks rise"><h3>أربعة مسارات للتخصص</h3><p>في المستوى السابع تختار مساراً واحداً وتتعمق فيه.</p><div class="table"><table><thead><tr><th scope="col">المسار</th><th scope="col">لمن؟</th><th scope="col">وظائف يؤهلك للتقدم لها</th></tr></thead><tbody>${tracks.map(([n, j, w]) => `<tr><th scope="row">${n}</th><td>${w}</td><td>${j}</td></tr>`).join('')}</tbody></table></div></div>
  </div>
</section>

<section class="week" id="week">
  <div class="wrap">
    <div class="head rise"><h2>كيف يبدو أسبوعك؟</h2><p>أربع حصص مباشرة عبر <bdi>Google Meet</bdi>، ونحو ست ساعات للتطبيق. هذا مثال، أما المواعيد فنتفق عليها معك.</p></div>
    <ol class="days rise">${days.map(([d, k, t, s]) => `<li class="${k}"><b>${d}</b><span>${t}</span>${s ? `<small>${s}</small>` : ''}</li>`).join('')}</ol>
    <div class="session rise"><h3>داخل الحصة: 90 دقيقة</h3><ol>${session.map(([m, t]) => `<li style="--m:${m}"><b>${m}</b><span>${t}</span></li>`).join('')}</ol><p>تُسجَّل الحصص كلها، فترجع إليها متى شئت.</p></div>
  </div>
</section>

<section class="work" id="work">
  <div class="wrap">
    <div class="head rise"><h2>بنى أحمد لغة برمجة في المعسكر</h2><p>أحمد متدرب في المعسكر. طوّر <bdi>Heisenberg</bdi>، وهي لغة برمجة صغيرة كلماتها عربية، ونشر كودها للجميع.</p></div>
    <div class="ahmed">
      <div class="heis rise" role="img" aria-label="برنامج بلغة Heisenberg يحسب مضروب العدد خمسة، وناتجه 120"><pre>؛ مضروب العدد
(<b>عرّف</b> مضروب (<b>دالة</b> (ن)
  (<b>إذا</b> (أصغر ن ٢) ١
    (ضرب ن (مضروب (طرح ن ١))))))
(<b>اطبع</b> (مضروب ٥))</pre><p class="result"><span>الناتج</span><strong>120</strong></p></div>
      <figure class="rise"><blockquote>«كان صعب جداً، ونوعاً ما شفته مستحيل. مع توجيهك ومساعدتك سهّلت الأمر كثير جداً… تجربة جداً جميلة ومفيدة»</blockquote><figcaption>أحمد، متدرب في المعسكر<a href="https://github.com/dnjor/Heisenberg" ${ext}>${line('شاهد المشروع على GitHub')}${icon('arrow-left')}</a></figcaption></figure>
    </div>
    <ul class="voices rise">
      <li><q>اليوم شرح جداً رائع بجد، يعطيك العافية</q><span>دعاء، متدربة في المعسكر</span></li>
      <li><q>الله يعطيك العافية يا أقوى مهندس</q><span>ياسين، متدرب شارك في تطوير لغة ياسين</span></li>
      <li><q>معسكر جدًا مُفيد وبيئة مناسبة لجميع المتدربين</q><span><a href="https://www.youtube.com/watch?v=VeKs5PY3Y94" ${ext}>من تعليق على الجلسة المفتوحة في يوتيوب</a></span></li>
    </ul>
  </div>
</section>

<section class="trainer" id="trainer">
  <div class="wrap">
    <div class="who rise"><img src="assets/img/azzam.webp" width="640" height="640" alt="المهندس عزّام الراشد" loading="lazy"><div><h2>عزّام الراشد</h2><p class="role">مهندس برمجيات ومدرب تقني، ومدير تقني سابق</p><p>يبني التطبيقات وأدوات الذكاء الاصطناعي ولغات البرمجة من الفكرة حتى الإطلاق. قاد فرقاً هندسية، ودرّب مطورين في معسكرات وطنية، وينقل إليك ما يطبّقه في عمله كل يوم.</p><p class="cta"><a class="btn" href="${site.meet}" ${ext}>${icon('video')}زر مكتبي الافتراضي</a><a class="btn line" href="https://www.youtube.com/watch?v=VeKs5PY3Y94" ${ext}>${icon('play')}شاهد جلسة مفتوحة</a></p></div></div>
    <div class="cv rise">
      <div><h3>التدريب والإرشاد</h3><ul><li><b>الاتحاد السعودي للأمن السيبراني والبرمجة والدرونز</b>قدّم ورش عمل وأعدّ محتوى برمجياً، <span class="years">2020 – 2021</span></li><li><b>أكاديمية طويق وأكاديمية <bdi>Apple</bdi></b>درّب ضمن برامجهما</li><li><b>وزارة التعليم</b>درّب في عدد من المعسكرات والدورات المقامة مع الوزارة</li><li><b>مرشد تقني، <bdi>BIAC</bdi></b>أرشد مؤسسي الشركات في برنامج <bdi>CODE</bdi>، <span class="years">2022 – 2023</span></li><li><b>متحدث في <bdi>TEDx</bdi></b>الكلية التقنية بحائل، ومؤسس نادي حائل التقني</li></ul></div>
      <div><h3>الشهادات والجوائز</h3><ul><li><b>مدرب معتمد من <bdi>Apple</bdi></b>تطوير التطبيقات بلغة <bdi>Swift</bdi>، 2020</li><li><b>برنامج <bdi>Cyber Craft</bdi></b><bdi>STC Solutions</bdi>، ويشمل <bdi>Network+</bdi> و<bdi>Server+</bdi> و<bdi>CSP+</bdi> و<bdi>CPTE</bdi>، 2018</li><li><b>المركز الثاني، أولمبياد الحاسب</b>تطوير تطبيقات الجوال على مستوى المملكة، 2018</li></ul></div>
      <div><h3>من مشاريعه</h3><ul><li><b><a href="https://github.com/Azzam-Alrashed/CAOCAP" ${ext}><bdi>CAOCAP</bdi></a></b>ترسم فكرتك، فيبنيها وكيل ذكاء اصطناعي. تقييم التطبيق 4.5 من 5 في <bdi>App Store</bdi> السعودي، من 32 تقييماً، ديسمبر 2026</li><li><b><a href="https://github.com/Azzam-Alrashed/Yasin" ${ext}>ياسين</a></b>لغة برمجة تُكتب برامجها جملاً عربية فصيحة، وتُترجم إلى شيفرة أصلية</li><li><b><a href="https://github.com/Azzam-Alrashed/CardGame3" ${ext}>مداقش</a></b>لعبة ورق جماعية مباشرة على <bdi>iOS</bdi> و<bdi>Android</bdi></li><li><b><a href="https://github.com/Azzam-Alrashed/Aqra" ${ext}>اقرأ</a></b>منصة لحفظ القرآن الكريم بخطوط صفحات المصحف</li></ul></div>
    </div>
  </div>
</section>

<section class="pay" id="price">
  <div class="wrap">
    <div class="head rise"><h2>سعر واحد حتى تتوظف</h2><p>مهما طالت مدة تدريبك، لا يتغير السعر.</p></div>
    <form class="pricing rise" onsubmit="return false">
      <div class="choose">
        <fieldset><legend>أنت</legend><div class="seg"><label><input type="radio" name="who" value="student" checked><span>طالب أو طالبة</span></label><label><input type="radio" name="who" value="full"><span>غير ذلك</span></label></div></fieldset>
        <fieldset><legend>طريقة الدفع</legend><div class="seg"><label><input type="radio" name="months" value="1" checked><span>كاملاً</span></label><label><input type="radio" name="months" value="12"><span>12 شهراً</span></label><label><input type="radio" name="months" value="24"><span>24 شهراً</span></label></div></fieldset>
        <p class="note">خصم الطلاب 50%، ويشمل التعليم العام والجامعي.</p>
      </div>
      <div class="figure"><p class="old"><s>5,250 ريالاً</s> السعر الأصلي</p><p class="big"><span class="amount">2,625</span> <span class="unit">ريال</span></p><p class="total"></p><p class="via"><img class="by-tabby" src="assets/img/tabby.svg" alt="تابي" width="76" height="30" hidden><img class="by-tamara" src="assets/img/tamara.svg" alt="تمارا" width="91" height="30" hidden></p></div>
      <p class="sr price-said" role="status"></p>
      <div class="fine" hidden><p>الدفعة أعلاه هي السعر مقسوماً على عدد الأشهر، قبل أي رسوم أو هامش ربح تضيفه الشركة. وتحدد تابي أو تمارا الدفعة النهائية وأهليتك، ويظهران لك قبل تأكيد الدفع.</p><p>متوافق مع الشريعة. شركة تابي للتمويل (شركة مساهمة) خاضعة لرقابة وإشراف البنك المركزي السعودي. اتصل على <bdi>800 111 0999</bdi></p><p>شركة تمارا للتمويل (مساهمة مقفلة سعودية). خاضعة لرقابة وإشراف البنك المركزي السعودي بموجب ترخيص رقم: 95/أش/202502.</p></div>
    </form>
    <div class="scope rise"><div><h3>يشمل السعر</h3><ul>${['الحصص المباشرة، الخصوصية والجماعية', 'تسجيلات الحصص', 'مراجعة كودك ومشاريعك', 'التهيئة للشهادات الاحترافية والتسجيل فيها', 'السيرة الذاتية وحساب LinkedIn والمقابلات التجريبية', 'الإرشاد المستمر حتى تتوظف'].map((x) => `<li>${icon('check')}${line(x)}</li>`).join('')}</ul></div><div><h3>لا يشمل</h3><ul class="no"><li>${icon('minus')}رسوم اختبارات الشهادات الاحترافية</li><li>${icon('minus')}ضمان الوظيفة، فالقرار لجهة العمل</li><li>${icon('minus')}شهادة من المعسكر، فنحن لا نصدر شهادات</li></ul></div></div>
  </div>
</section>

<section class="ask" id="faq">
  <div class="wrap">
    <div class="head rise"><h2>أسئلة يسألها الجميع</h2><p><a class="more" href="faq.html">اقرأ كل الأسئلة، وعددها ${count}${icon('arrow-left')}</a></p></div>
    <div class="qa rise">${pick.map(([q, a, , id]) => `<details id="home-${id}"><summary>${line(q)}${icon('chevron-down')}</summary><div class="a"><p>${rich(a)}</p></div></details>`).join('\n')}</div>
  </div>
</section>

<section class="join" id="join">
  <div class="wrap">
    <div class="head rise"><h2>ابدأ رحلتك</h2><p>املأ هذه الخانات، ونجهّز لك رسالة واتساب. أنت من يرسلها، ولا يحفظ الموقع أي بيانات.</p></div>
    <div class="join-grid rise">
      <form action="${wa}">
        <label>الاسم<input name="name" autocomplete="name" placeholder="اسمك الأول يكفي"></label>
        <label>أنت<select name="state"><option>طالب أو طالبة</option><option>خريج أو باحث عن عمل</option><option>موظف يريد تغيير مجاله</option><option>ولي أمر</option></select></label>
        <label><span data-parent="خبرة ابنك أو ابنتك">خبرتك في البرمجة</span><select name="level">${experience.map(([mine, child]) => `<option value="${mine}" data-parent="${child}">${mine}</option>`).join('')}</select></label>
        <label>طريقة الدفع<select name="pay"><option>لم أقرر بعد</option><option>كاملاً</option><option>على دفعات عبر تابي</option><option>على دفعات عبر تمارا</option></select></label>
        <a class="btn send" href="${wa}" ${ext}>${icon('message-circle')}افتح الرسالة في واتساب</a>
      </form>
      <div class="phone"><p class="phone-top"><img src="assets/img/mascot.webp" alt="" width="36" height="36">معسكر كوكب</p><p class="msg"></p></div>
    </div>
    <ol class="steps rise"><li><b>راسلنا</b>أرسل الرسالة، وإن كنت طالباً فأرفق ما يثبت دراستك.</li><li><b>ادفع</b>كاملاً، أو على دفعات عبر تابي أو تمارا.</li><li><b>أرسل الإيصال</b>فيتأكد تسجيلك، ونحدد معك موعد البداية.</li></ol>
    <div class="doors rise"><a href="${site.group}" ${ext}><img src="assets/img/wa.svg" alt="" width="34" height="34"><span><b>مجتمع كوكب</b>انضم إلينا على واتساب</span></a><a href="${site.meet}" ${ext}><img src="assets/img/meet.svg" alt="" width="34" height="34"><span><b>المكتب الافتراضي</b>قابل المدرب على <bdi>Google Meet</bdi></span></a><a href="${site.guide}">${icon('file-down')}<span><b>دليل الطالب</b>ملف <bdi>PDF</bdi>، 10 صفحات</span></a></div>
  </div>
</section>`;

const faqPage = `
<section class="faq-hero"><div class="wrap"><h1>أسئلة وأجوبة</h1><p>كل ما قد يخطر ببالك قبل التسجيل، بإجابات مباشرة.</p>
<div class="faq-search"><label>${icon('search')}<span class="sr">ابحث في الأسئلة</span><input type="search" placeholder="ابحث: السعر، الجهاز، الوظيفة…" enterkeyhint="search"></label><p class="faq-count" role="status">${count} سؤالاً وجواباً</p></div></div></section>
<div class="wrap faq-body">
  <nav class="faq-nav" aria-label="أقسام الأسئلة">${faq.map((c) => `<a href="#${c.id}">${c.title}</a>`).join('')}</nav>
  <div class="faq-list">
    ${faq.map((c) => `<section class="faq-group" id="${c.id}"><h2>${c.title}</h2><div class="qa">${qa(c.items, c.id)}</div></section>`).join('\n')}
    <p class="faq-empty" hidden>لا توجد نتيجة بهذه الكلمات. <a href="${hello}" ${ext}>اسألنا على واتساب</a> وسنجيبك.</p>
    <div class="still"><h2>بقي عندك سؤال؟</h2><p>راسل المدرب مباشرة، أو زره في مكتبه الافتراضي.</p><p class="cta"><a class="btn" href="${hello}" ${ext}>${icon('message-circle')}اسأل على واتساب</a><a class="btn line" href="${site.meet}" ${ext}>${icon('video')}المكتب الافتراضي</a></p></div>
  </div>
</div>`;

const lost = `<section class="lost"><div class="wrap"><img src="/caocap-camp/assets/img/astronaut.webp" alt="" width="176" height="322"><h1>هذه الصفحة خارج المدار</h1><p>الرابط غير صحيح، أو نُقلت الصفحة.</p><p class="cta"><a class="btn" href="/caocap-camp/">عد إلى الرئيسية</a></p></div></section>`;

const course = {
  '@context': 'https://schema.org', '@type': 'Course', name: site.name, alternateName: 'CAOCAP Camp', description: site.description, inLanguage: 'ar', url: site.url,
  provider: { '@type': 'Person', name: 'عزّام الراشد', url: site.social[2][2] },
  offers: { '@type': 'Offer', price: 5250, priceCurrency: 'SAR', category: 'Paid' },
  hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: 'PT12H' },
};
const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.flatMap((c) => c.items).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plain(a) } })) };

const out = (f, s) => writeFileSync(new URL(f, root), s.replace(/\n{3,}/g, '\n\n'));
// الزائر يفتح الرئيسية من /caocap-camp/، فرابط index.html منها يعيد تحميل الصفحة ويمسح كوده وخانات التسجيل. نجعلها روابط داخل الصفحة
out('index.html', page({ file: 'index.html', title: site.title, description: site.description, body: home, cls: 'home', ld: course }).replace(/href="index\.html(?:#([^"]*))?"/g, 'href="#$1"'));
out('faq.html', page({ file: 'faq.html', title: 'أسئلة وأجوبة عن معسكر كوكب للبرمجة | الرسوم والمنهج والتسجيل', description: `إجابات ${count} سؤالاً عن معسكر كوكب: الحصص، والمنهج، والجهاز، والسعر، والشهادات، والوظيفة.`, body: faqPage, cls: 'faq-page', script: 'faq.js', ld: faqLd }));
out('404.html', page({ file: '404.html', title: 'الصفحة غير موجودة', description: site.description, body: lost, cls: 'dark' }).replace(/(href|src)="(?!https?:|\/|#|mailto)([^"]+)"/g, '$1="/caocap-camp/$2"').replace('<link rel="canonical"', '<meta name="robots" content="noindex">\n<link rel="canonical"'));
const sitemapUrls = [site.url, site.url + 'faq.html'];
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapUrls.map(url => `<url><loc>${url}</loc></url>`).join('')}</urlset>\n`);
out('sitemap.txt', sitemapUrls.join('\n') + '\n');
console.log(`تم: ${levels.length} مستويات، ${total} أسبوعاً، ${count} سؤالاً.`);

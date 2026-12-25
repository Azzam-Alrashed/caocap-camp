import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, tokenize, normalize, SAMPLES, LangError } from '../assets/js/lang.js';
import { summary } from '../assets/js/playground.js';

const fails = (src, re, line) =>
  assert.throws(() => evaluate(src), (e) => e instanceof LangError && re.test(e.message) && (line === undefined || e.line === line));

test('كل الأمثلة المعروضة في الموقع تعمل', () => {
  for (const [k, s] of Object.entries(SAMPLES)) assert.ok(evaluate(s.code).lines.length > 3, k);
});

test('النجمة شكل مغلق من خمسة أضلاع', () => {
  const { lines, output } = evaluate(SAMPLES.star.code);
  assert.equal(lines.length, 5);
  assert.ok(Math.hypot(lines[4].x2, lines[4].y2) < 1e-6);
  assert.deepEqual(output, ['أول برنامج لك!']);
});

test('التشكيل والهمزات والأرقام العربية لا تغيّر المعنى', () => {
  assert.equal(normalize('كرّر'), 'كرر');
  assert.equal(normalize('إذا'), 'اذا');
  assert.deepEqual(evaluate('كرر ٣ { تقدم ١٠ }').lines, evaluate('كرّر 3 { تقدّم 10 }').lines);
  assert.equal(tokenize('٣٫٥')[0].value, 3.5);
});

test('أولوية العمليات والأقواس', () => {
  assert.deepEqual(evaluate('اطبع 2 + 3 × 4').output, ['14']);
  assert.deepEqual(evaluate('اطبع (2 + 3) * 4 - -1').output, ['21']);
  assert.deepEqual(evaluate('اطبع 7 % 4 == 3').output, ['صحيح']);
});

test('الأرقام و«صحيح» و«خطأ» تُطبع كما يقرؤها الزائر، ولو وُصلت بنص', () => {
  assert.deepEqual(evaluate(SAMPLES.galaxy.code).output, ['آخر طول: 242']);
  assert.deepEqual(evaluate('اطبع "المجموع " + (0.1 + 0.2)').output, ['المجموع 0.3']);
  assert.deepEqual(evaluate('اطبع "النتيجة " + (5 > 3)').output, ['النتيجة صحيح']);
});

test('الشرط والدوال والتكرار الذاتي', () => {
  assert.deepEqual(evaluate('س = 5\nإذا س > 9 { اطبع "كبير" } وإلا { اطبع "صغير" }').output, ['صغير']);
  assert.deepEqual(evaluate('عرّف عد(ن) { إذا ن > 0 { اطبع ن\nعد(ن - 1) } }\nعد(3)').output, ['3', '2', '1']);
});

test('الأخطاء واضحة وتذكر رقم السطر', () => {
  fails('تقدّم 10\nقفز 5', /قفز/, 2);
  fails('كرّر 5 { تقدّم 10', /لم يُغلق/, 1);
  fails('تقدّم الطول', /ليس له قيمة/, 1);
  fails('لون فسفوري', /اللون/, 1);
  fails('اطبع 1 / 0', /صفر/);
  fails('اطبع "مرحباً', /إغلاق/);
  fails('تقدّم "نص"', /رقم/);
});

test('ما ينقص في آخر السطر يُنسب إلى سطره', () => {
  fails('تقدّم\n\nدُر 90', /بعد «تقدّم»/, 1);
  fails('دُر 90\nتقدّم', /بعد «تقدّم»/, 2);
  fails('كرّر 4 {\n  تقدّم\n}', /بعد «تقدّم»/, 2);
  fails('كرّر 4\n  تقدّم 50\n}', /القوس { هنا$/, 1);
  fails('تقدّم (5 + 3\nدُر 90', /القوس|قوس/, 1);
  fails('كرّر 4 تقدّم 50', /ووجدت «تقدّم»/, 1);
  assert.equal(evaluate('كرّر 4\n{\n  تقدّم\n  50\n}').lines.length, 4);
});

test('الأمر الملتصق برقمه يُشرح، والاسم المنتهي برقم يبقى مقبولاً', () => {
  fails('لون ذهبي\nتقدّم100', /مسافة بين «تقدّم» والرقم/, 2);
  fails('كرّر٥ { تقدّم 10 }', /مسافة بين «كرّر» والرقم/, 1);
  fails('قفز100', /لا أعرف الأمر «قفز100»/, 1);
  assert.deepEqual(evaluate('ضلع2 = 7\nاطبع ضلع2').output, ['7']);
});

test('البرامج التي لا تنتهي تتوقف بأمان', () => {
  fails('كرّر 99999999 { دُر 1 }', /طويل/);
  fails('عرّف ل(ن) { ل(ن) }\nل(1)', /بلا توقف/);
});

test('علامات الاقتباس والشرطات التي تكتبها الجوالات مقبولة', () => {
  for (const s of ['“مرحباً”', '”مرحباً“', '„مرحباً“', '“مرحباً"', '«مرحباً»']) assert.deepEqual(evaluate(`اطبع ${s}`).output, ['مرحباً'], s);
  assert.deepEqual(evaluate('اطبع "قال “نعم” لك"').output, ['قال “نعم” لك']);
  assert.deepEqual(evaluate('اطبع 5 – 2').output, ['3']);
  fails('اطبع “مرحباً\nتقدّم 5', /إغلاق/, 1);
});

test('النص الذي يتضاعف بلا حد يتوقف برسالة واضحة', () => {
  fails('س = "ا"\nكرّر 60 { س = س + س }', /النص طويل/, 2);
});

test('رسالة النجاح تطابق العدد والمعدود', () => {
  const says = (l, s, want) => assert.equal(summary(l, s), `تم. رسم برنامجك ${want}.`);
  says(1, 1, 'خطاً واحداً في خطوة واحدة');
  says(2, 2, 'خطين في خطوتين');
  says(5, 10, '5 خطوط في 10 خطوات');
  says(11, 20, '11 خطاً في 20 خطوة');
  says(100, 103, '100 خط في 103 خطوات');
});

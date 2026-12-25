import test from 'node:test';
import assert from 'node:assert/strict';
import { faq } from '../src/content.mjs';
import { clean, match, parse } from '../assets/js/search.js';

const items = faq.flatMap((c) => c.items.map(([q, a], i) => ({ id: `${c.id}-${i + 1}`, text: clean(`${q} ${a.replace(/\]\([^)]+\)/g, ']')}`) })));
const find = (q) => { const hits = match(items.map((i) => i.text), parse(q)); return items.filter((_, i) => hits[i]).map((i) => i.id); };

test('ما يكتبه الزائر يصل إلى السؤال المناسب', () => {
  for (const [q, id] of [
    ['السعر', 'price-1'], ['بكم', 'price-1'], ['5250', 'price-1'], ['5,250', 'price-1'], ['٥٢٥٠', 'price-1'], ['٥٬٢٥٠', 'price-1'],
    ['١٢ شهر', 'price-4'], ['تقسيط', 'price-4'], ['ضمان الوظيفة', 'job-1'], ['هل يوجد شهادة', 'job-3'],
    ['أوقات الحصص', 'classes-3'], ['محاضرات', 'classes-1'], ['غياب', 'classes-4'], ['أونلاين', 'classes-9'],
    ['ويندوز', 'device-1'], ['ايفون', 'device-3'], ['اللابتوب', 'device-1'], ['متى يبدأ المعسكر', 'register-2'],
    ['مبتدئ', 'start-1'], ['بدون خبرة', 'start-2'], ['أطفال', 'start-4'], ['للبنات', 'start-5'], ['ولدي', 'parents-1'], ['مجانا', 'device-4'],
    ['الأسعار', 'price-1'], ['كم يكلف', 'price-1'], ['دفع شهري', 'price-4'], ['tabby', 'price-4'], ['مدة الدورة', 'classes-6'], ['كم أسابيع المعسكر', 'classes-6'],
    ['أون لاين', 'classes-9'], ['غبت عن حصة', 'classes-4'], ['تأجيل', 'classes-8'], ['ثانوي', 'start-4'], ['طالبة', 'start-5'], ['عمري', 'start-4'],
    ['ماك بوك', 'device-3'], ['ipad', 'device-2'], ['مقابلة', 'job-2'], ['سيرة ذاتية', 'job-2'], ['فريلانس', 'job-8'], ['اللغة الإنجليزية', 'start-7'],
    ['طريقة التسجيل', 'register-1'], ['رابط التسجيل', 'register-1'], ['عدد الحصص', 'classes-1'], ['لاب توب', 'device-1'], ['موبايل', 'device-2'], ['رام', 'device-1'],
    ['شهادة معتمدة', 'job-3'], ['تخفيض', 'price-5'], ['كم سعره', 'price-1'], ['فيزا', 'price-6'], ['موظف', 'classes-5'], ['زوم', 'classes-1'], ['قوقل ميت', 'classes-1'],
    ['طفل', 'start-4'], ['مختلط', 'start-5'], ['المدربين', 'parents-3'], ['قروب', 'register-6'], ['جافا', 'curriculum-3'], ['خارج السعودية', 'classes-9'], ['حصة تجريبية', 'register-5'],
  ]) assert.ok(find(q).includes(id), `${q}: ${find(q)}`);
});

test('كلمات السؤال تضيّق النتائج حين تفيد', () => {
  assert.deepEqual(find('كم السعر؟'), ['price-1']);
  assert.deepEqual(find('كم العمر'), ['start-4']);
});

test('الخانة الفارغة تعرض كل الأسئلة، والكلمة الغريبة لا تعرض شيئاً', () => {
  assert.equal(find('').length, items.length);
  assert.deepEqual(find('زرافة'), []);
  assert.deepEqual(find('هل يوجد زرافة'), []);
});

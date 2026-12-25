"""يفحص الموقع في متصفح حقيقي على مقاس الجوال والكمبيوتر.

التشغيل:  python3 tests/browser.py [مجلد لحفظ اللقطات]
يحتاج إلى playwright لبايثون ومتصفح Chrome أو Chromium. يخرج برمز 1 إذا فشل أي فحص.
"""
import asyncio, functools, http.server, os, pathlib, shutil, sys, tempfile, threading
from urllib.parse import unquote
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
failed = []


def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name + (f'  [{info}]' if info and not ok else ''))
    if not ok:
        failed.append(name)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve():
    # الموقع منشور تحت /caocap-camp/ فنحاكي المسار نفسه
    base = tempfile.mkdtemp()
    os.symlink(ROOT, os.path.join(base, 'caocap-camp'))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=base))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_port}/caocap-camp/'


# نص مباشر بجانب كلمة معزولة داخل flex أو grid ينقسم إلى أعمدة وتتفكك الجملة
YEARS = r"""(() => { const w = document.createTreeWalker(document.querySelector('.cv'), 4); let n, found = 0, split = 0;
  while (n = w.nextNode()) for (const m of n.data.matchAll(/\d{4}\s–\s\d{4}/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); found++; if (new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size > 1) split++; }
  return [found, split]; })()"""
SPLIT = '''[...document.querySelectorAll('body *')].filter(e => /flex|grid/.test(getComputedStyle(e).display)
  && e.querySelector(':scope>bdi') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => e.textContent.trim().slice(0, 40)).join(' / ')'''


# تباين إطار التركيز مع الخلفية التي يُرسم عليها، وهل يغطي الشريط الثابت العنصر المختار
RING = '''() => { const e = document.activeElement, rgb = (c) => c.match(/[\\d.]+/g).map(Number);
  const lum = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  let b = e.parentElement; while (b && (rgb(getComputedStyle(b).backgroundColor)[3] ?? 1) < 1) b = b.parentElement;
  const s = getComputedStyle(e), [x, y] = [lum(rgb(s.outlineColor)), lum(rgb(getComputedStyle(b).backgroundColor))], r = e.getBoundingClientRect();
  return { text: e.textContent.trim().slice(0, 30), solid: s.outlineStyle === 'solid', ratio: (Math.max(x, y) + .05) / (Math.min(x, y) + .05), clear: e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2)) }; }'''


async def visit(browser, url, size, mobile):
    tag = 'mobile' if mobile else 'desktop'
    ctx = await browser.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1, locale='ar')
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 and r.url.startswith(url) else None)
    shot = lambda n: page.screenshot(path=str(SHOTS / f'{tag}-{n}.png')) if SHOTS else asyncio.sleep(0)
    go = lambda s: page.evaluate("s=>document.querySelector(s).scrollIntoView({behavior:'instant',block:'center'})", s)
    fits = lambda: page.evaluate('document.documentElement.scrollWidth<=innerWidth')

    await page.goto(url); await page.wait_for_timeout(1800); await shot('home')
    check(f'{tag}: الكوكب يعمل', await page.evaluate("document.querySelector('.hero').classList.contains('live')"))
    # الجوال قد يسحب ذاكرة الرسم: تظهر الصورة الثابتة بدل الفراغ، ثم يعود الكوكب. نقرأ نقطة من أسفل الكوكب لنتأكد أنه رُسم
    hero = lambda: page.evaluate("(() => { const h = document.querySelector('.hero'); return [h.classList.contains('live'), getComputedStyle(h).backgroundImage.includes('earth')]; })()")
    await page.evaluate("window.lose = document.querySelector('.hero canvas').getContext('webgl').getExtension('WEBGL_lose_context'); lose.loseContext()"); await page.wait_for_timeout(300)
    check(f'{tag}: صورة الكوكب تظهر إذا توقف الرسم', await hero() == [False, True], str(await hero()))
    await page.evaluate('lose.restoreContext()'); await page.wait_for_timeout(1500); await shot('planet')
    blue = await page.evaluate("new Promise((done) => requestAnimationFrame(() => { const c = document.querySelector('.hero canvas'), g = c.getContext('webgl'), p = new Uint8Array(4); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(c.width >> 1, c.height >> 3, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); done(p[2]); }))")
    check(f'{tag}: الكوكب يعود بعد توقف الرسم', (await hero())[0] and blue > 60, f'{await hero()} {blue}')
    check(f'{tag}: لا تمرير أفقي في الرئيسية', await fits())

    split = await page.evaluate(SPLIT); check(f'{tag}: الجمل لا تنقسم في الرئيسية', not split, split)

    await go('.lab'); await page.wait_for_timeout(2600); await shot('code')
    check(f'{tag}: المثال الأول رسم 5 خطوط', 'رسم برنامجك 5' in await page.inner_text('.status'))
    await page.fill('.editor textarea', 'كرر ٤ {\n  تقدم ٩٠\n  در ٩٠\n}'); await page.click('.run')
    check(f'{tag}: برنامج الزائر يعمل', 'رسم برنامجك 4' in await page.inner_text('.status'))
    if mobile:
        # الزر في أسفل الشاشة والنتيجة تحته: التشغيل يُظهرها، والخطأ لا يحرّك الصفحة
        low = lambda: page.evaluate("document.querySelector('.run').scrollIntoView({behavior:'instant',block:'end'})")
        await low(); await page.click('.run'); await page.wait_for_timeout(1500); await shot('run')
        box = await page.evaluate("(() => { const r = document.querySelector('.draw').getBoundingClientRect(); return [r.top, r.bottom, document.querySelector('.top').offsetHeight, innerHeight]; })()")
        check(f'{tag}: الرسم يظهر كاملاً بعد التشغيل', box[0] >= box[2] and box[1] <= box[3] + 1, str(box))
        await page.fill('.editor textarea', 'قفز ٣'); await low(); await page.wait_for_timeout(300)
        before = await page.evaluate('scrollY'); await page.click('.run'); await page.wait_for_timeout(900)
        check(f'{tag}: الخطأ لا يبعد الزائر عن الكود', abs(await page.evaluate('scrollY') - before) < 20, f"{before} {await page.evaluate('scrollY')}")
    await page.fill('.editor textarea', 'تقدم ٩٠\nقفز ٣'); await page.click('.run')
    check(f'{tag}: الخطأ يذكر رقم السطر', 'السطر 2' in await page.inner_text('.status'))

    # الشجرة الطويلة: على الشاشة العريضة تملأ اللوحة إلى آخرها، ولا تغيّر ارتفاع المحرر، ويصل التمرير إلى نهايتها
    await page.click('[data-sample=tree]'); await page.click('[data-tab=draw]'); tall = await page.evaluate("document.querySelector('.side').offsetHeight")
    for tab in ('tokens', 'tree'):
        await page.click(f'[data-tab={tab}]')
        gap, side, end = await page.evaluate("t => { const v = document.querySelector(`[data-view=${t}]`), b = (q) => document.querySelector(q).getBoundingClientRect(); v.scrollTop = 1e6; const r = v.getBoundingClientRect(); return [b('.stage').bottom - r.bottom, b('.side').height, v.querySelector('.chip:last-child, .ast > li').getBoundingClientRect().bottom - r.bottom]; }", tab)
        check(f'{tag}: {tab} تظهر كاملة في لوحتها', abs(side - tall) < 1 and end <= 0 and gap < 2, f'{gap} {side} {tall} {end}')
    await go('.lab'); await shot('tree'); await page.click('[data-tab=draw]')

    if not mobile:
        # المسار يكتمل والخريطة ظاهرة تحت الشريط، والمستوى الذي في وسط الشاشة هو المميز
        for high in (768, size[1], 1080):
            await page.set_viewport_size({'width': size[0], 'height': high})
            lit = []
            for i in range(1, 9):
                await go(f'#level-{i}'); await page.wait_for_timeout(120)
                lit.append(await page.evaluate("[...document.querySelectorAll('.level.on')].map(e => e.id).join()"))
            check(f'{tag}: المستوى الظاهر هو المميز بارتفاع {high}', lit == [f'level-{i}' for i in range(1, 9)], str(lit))
            await page.evaluate("() => { const m = document.querySelector('.map'), b = document.querySelector('.levels').getBoundingClientRect().bottom; scrollBy({ top: b - 84 - m.offsetHeight, behavior: 'instant' }); }")
            await page.wait_for_timeout(1500)
            top, under, week = await page.evaluate("[document.querySelector('.rider').getBoundingClientRect().top, document.querySelector('.top').offsetHeight, document.querySelector('.week-now').textContent]")
            reached = await page.locator('.planet.reached').count()
            check(f'{tag}: رائد الفضاء يصل إلى آخر كوكب وهو ظاهر بارتفاع {high}', reached == 8 and top >= under and 'الأسبوع 38' in week, f'{reached} {top} {under} {week}')
            if high == 768: await shot('journey-end')
        await page.set_viewport_size({'width': size[0], 'height': size[1]})
    for n in ('journey', 'week', 'work', 'trainer', 'price', 'faq', 'join'):
        await page.evaluate("s=>document.querySelector(s).scrollIntoView({behavior:'instant'})", '#' + n); await page.wait_for_timeout(900); await shot(n)
    await go('.pricing')
    for who, months, want in (('student', 12, '218.75'), ('student', 24, '109.38'), ('full', 1, '5,250'), ('full', 12, '437.50'), ('full', 24, '218.75'), ('student', 1, '2,625')):
        await page.click(f'.seg label:has([value={who}])'); await page.click(f'.seg label:has([value="{months}"])'); await page.wait_for_timeout(620)
        got = await page.inner_text('.amount'); check(f'{tag}: السعر {who}/{months}', got == want, got)
        said = await page.text_content('.price-said'); check(f'{tag}: قارئ الشاشة يسمع السعر {who}/{months}', said.startswith(want + ' ريال'), said)
    check(f'{tag}: الرقم المتحرك لا يُعلن', await page.evaluate("!document.querySelector('.amount').closest('[aria-live],[role=status]')"))
    await page.fill('[name=name]', 'سارة')
    href = await page.get_attribute('.send', 'href')
    check(f'{tag}: رابط واتساب جاهز', href.startswith('https://wa.me/966559279486?text=') and 'سارة' in await page.inner_text('.msg'))
    # ولي الأمر: الرسالة تصف خبرة ابنه أو ابنته، ثم تعود كما كانت لغيره
    before = await page.inner_text('.msg'); await page.select_option('[name=level]', index=1); await page.select_option('[name=state]', label='ولي أمر')
    said, href = await page.inner_text('.msg'), unquote(await page.get_attribute('.send', 'href'))
    check(f'{tag}: رسالة ولي الأمر تصف خبرة ابنه', 'خبرة ابني أو ابنتي: معرفة قليلة' in said and 'خبرتي' not in said and 'ما يثبت الدراسة' in said and said.split('\n')[-1] in href, said)
    y = await page.evaluate('scrollY'); await go('[name=level]'); await page.wait_for_timeout(300); await shot('parent')
    await page.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y)  # حتى لا تقع اللمسات التالية على زر واتساب
    await page.select_option('[name=state]', index=0); await page.select_option('[name=level]', index=0)
    check(f'{tag}: رسالة الطالب تعود كما كانت', await page.inner_text('.msg') == before, await page.inner_text('.msg'))
    if mobile:
        await page.click('.burger'); await page.wait_for_timeout(350); await shot('menu')
        check(f'{tag}: القائمة تفتح', await page.is_visible('.nav a'))
        check(f'{tag}: القائمة لا تغطي الشريط العلوي', await page.evaluate("document.querySelector('.top').offsetHeight <= document.querySelector('.nav').offsetTop"))
        opened = lambda: page.evaluate("document.querySelector('.nav').classList.contains('open')")
        focus = lambda: page.evaluate("document.activeElement.className || document.activeElement.textContent")
        await page.mouse.click(size[0] / 2, size[1] - 12); await page.wait_for_timeout(350)
        check(f'{tag}: اللمس خارج القائمة يغلقها', not await opened())
        await page.focus('.burger'); await page.keyboard.press('Enter'); await page.wait_for_timeout(350)
        check(f'{tag}: لوحة المفاتيح تدخل القائمة', await opened() and await focus() == 'المنهج', await focus())
        await page.keyboard.press('Escape'); await page.wait_for_timeout(350)
        check(f'{tag}: زر الهروب يغلق القائمة ويعيد التركيز إلى زرها', not await opened() and await focus() == 'burger', await focus())
        if not await opened(): await page.click('.burger')
        await page.set_viewport_size({'width': 568, 'height': 320}); await page.wait_for_timeout(350)
        end = await page.evaluate("(() => { const n = document.querySelector('.nav'); n.scrollTop = 9999; return [n.lastElementChild.getBoundingClientRect().bottom, innerHeight, n.classList.contains('open')]; })()")
        check(f'{tag}: آخر رابط في القائمة يظهر والجوال بالعرض', end[2] and end[0] <= end[1], str(end))
        await page.set_viewport_size({'width': size[0], 'height': size[1]})

    await page.goto(url + 'faq.html'); await page.wait_for_timeout(500); await shot('questions')
    check(f'{tag}: لا تمرير أفقي في الأسئلة', await fits())
    split = await page.evaluate(SPLIT); check(f'{tag}: الجمل لا تنقسم في الأسئلة', not split, split)
    await page.fill('.faq-search input', 'السعر')
    check(f'{tag}: البحث يجد نتائج', await page.locator('.faq-group details:not([hidden])').count() > 0)
    await page.fill('.faq-search input', 'ضمان الوظيفة'); await page.wait_for_timeout(300); await shot('search')
    check(f'{tag}: البحث يجد سؤال ضمان الوظيفة', await page.is_visible('#job-1') and await page.is_hidden('#price-1'))
    # زر البحث في لوحة المفاتيح يخفيها وينقل إلى النتائج، فتظهر تحت الشريط
    await page.press('.faq-search input', 'Enter'); await page.wait_for_timeout(1200); await shot('enter')
    seen = await page.evaluate("(() => { const top = document.querySelector('#job h2').getBoundingClientRect().top, nav = document.querySelector('.faq-nav'), r = nav.getBoundingClientRect(), bar = Math.max(document.querySelector('.top').offsetHeight, innerWidth <= 940 ? r.bottom : 0); return [top, bar, innerHeight, document.activeElement.tagName]; })()")
    check(f'{tag}: زر البحث ينقل إلى النتائج', seen[1] <= seen[0] < seen[2] / 2 and seen[3] != 'INPUT' and await page.input_value('.faq-search input') == 'ضمان الوظيفة', str(seen))
    # رابط قسم أخفاه البحث يجب أن يوصل إلى القسم، ورابط قسم ظاهر يُبقي البحث
    await page.click('.faq-nav a[href="#job"]'); await page.wait_for_timeout(900)
    check(f'{tag}: رابط قسم ظاهر يُبقي البحث', await page.input_value('.faq-search input') == 'ضمان الوظيفة')
    await page.click('.faq-nav a[href="#price"]'); await page.wait_for_timeout(1500); await shot('section')
    top = await page.evaluate("(() => { const r = document.querySelector('#price').getBoundingClientRect(); return r.height ? r.top : -1; })()")
    check(f'{tag}: رابط قسم أخفاه البحث يصل إليه', 0 < top < size[1] / 2 and await page.input_value('.faq-search input') == '', str(top))
    current = await page.inner_text('.faq-nav [aria-current]'); check(f'{tag}: القائمة تميّز القسم المختار', current == 'السعر والدفع', current)
    # المؤشر فوق العنصر المختار، أو اللمس عليه، لا يجوز أن يغيّر خلفيته فيختفي النص الأبيض
    async def keeps(sel):
        bg = lambda: page.eval_on_selector(sel, "e => getComputedStyle(e).backgroundColor")
        await page.mouse.move(0, 0); await page.wait_for_timeout(400); rest = await bg()
        await page.hover(sel); await page.wait_for_timeout(400); return await bg() == rest
    check(f'{tag}: اسم القسم المختار يبقى واضحاً تحت المؤشر', await keeps('.faq-nav [aria-current]')); await shot('hover')
    # الجوال بالعرض والنوافذ القصيرة: كل رابط قسم يميّز القسم الذي وصل إليه، لا الذي قبله
    await page.emulate_media(reduced_motion='reduce'); wrong = []
    for w, h in ((844, 390), (1024, 560), (1366, 620)):
        await page.set_viewport_size({'width': w, 'height': h}); await page.goto(url + 'faq.html')
        for link in await page.locator('.faq-nav a').all():
            await link.click(); await page.wait_for_timeout(200); want, got = await link.inner_text(), await page.inner_text('.faq-nav [aria-current]')
            if want != got: wrong.append(f'{w}x{h}: {want} > {got}')
    check(f'{tag}: القائمة تميّز القسم الصحيح على الشاشات القصيرة', not wrong, ' / '.join(wrong))
    await page.set_viewport_size({'width': size[0], 'height': size[1]})
    # لوحة المفاتيح: الإطار واضح على الخلفية الفاتحة، والسؤال لا يختفي تحت الشريط عند الرجوع إلى الأعلى
    await page.emulate_media(reduced_motion='reduce'); await page.goto(url + 'faq.html'); await page.focus('.still .btn'); rings = []
    for _ in range(20): await page.keyboard.press('Shift+Tab'); await page.wait_for_timeout(60); rings.append(await page.evaluate(RING))
    await page.wait_for_timeout(500); await shot('focus')
    check(f'{tag}: إطار التركيز واضح في الأسئلة', all(r['solid'] and r['ratio'] >= 3 for r in rings), str(rings[0]))
    check(f'{tag}: السؤال المختار بلوحة المفاتيح لا يغطيه الشريط', all(r['clear'] for r in rings), str([r['text'] for r in rings if not r['clear']]))
    await page.goto(url); await page.focus('.trainer .btn'); await page.keyboard.press('Tab'); r = await page.evaluate(RING)
    check(f'{tag}: إطار التركيز واضح في قسم المدرب', r['solid'] and r['ratio'] >= 3, str(r))
    await page.emulate_media(reduced_motion='no-preference')
    # الرجوع بزر المتصفح يعيد ملء الخانات، فيجب أن يطابقها ما يظهر في الصفحة
    await page.goto(url)
    for sel in ('.samples [aria-pressed=true]', '.tabs [aria-selected=true]'):
        if 'samples' in sel: await page.locator('.stage').scroll_into_view_if_needed(); await page.wait_for_selector(sel)
        check(f'{tag}: الزر المختار في المحرر يبقى مميزاً: {sel[1:5]}', await keeps(sel))
    await page.fill('[name=name]', 'سارة'); await page.select_option('[name=state]', 'ولي أمر')
    await page.click('.seg label:has([value=full])'); await page.click('.seg label:has([value="12"])')
    await page.goto(url + 'faq.html'); await page.fill('.faq-search input', 'ضمان الوظيفة')
    await page.goto(url + '404.html')
    await page.go_back(); await page.wait_for_timeout(600)
    check(f'{tag}: البحث يبقى بعد الرجوع', await page.input_value('.faq-search input') == 'ضمان الوظيفة' and await page.is_hidden('#price-1'))
    await page.go_back(); await page.wait_for_timeout(1500)
    msg, href = await page.inner_text('.msg'), unquote(await page.get_attribute('.send', 'href'))
    check(f'{tag}: الرسالة تطابق الخانات بعد الرجوع', await page.input_value('[name=name]') == 'سارة' and all('سارة' in t and 'ولي أمر' in t for t in (msg, href)), msg)
    check(f'{tag}: السعر يطابق الاختيار بعد الرجوع', await page.is_checked('[name=who][value=full]') and await page.inner_text('.amount') == '437.50')
    await go('.join-grid'); await page.wait_for_timeout(900); await shot('return')

    # رقم الهاتف في تفاصيل الدفعات يبقى في سطر واحد على كل المقاسات، فلا يبدو كأنه رقمان
    broken = []
    for w in (320, 360, 390, 430, 768, 1024):
        await page.set_viewport_size({'width': w, 'height': size[1]})
        if await page.evaluate("[...document.querySelectorAll('.fine bdi')].some((e) => e.getClientRects().length !== 1)") or not await fits(): broken.append(w)
    check(f'{tag}: رقم الهاتف في تفاصيل الدفعات لا ينقسم', not broken, str(broken))

    # فترة مثل «2020 – 2021» تبقى في سطر واحد، فلا يُقرأ كل عام وحده
    broken = []
    for w in (320, 360, 390, 430, 768, 941, 1024, 1100, 1280, 1440, 1920):
        await page.set_viewport_size({'width': w, 'height': size[1]})
        n = await page.evaluate(YEARS)
        if n != [2, 0] or not await fits(): broken.append((w, n))
    check(f'{tag}: السنوات في قسم المدرب لا تنقسم', not broken, str(broken))

    # مدة كل مستوى، مثل «3 أسابيع · 36 ساعة»، تبقى في سطر واحد، ولا تبقى نقطة معلّقة في آخر السطر
    broken = []
    for w in (320, 344, 360, 375, 384, 385, 390, 412, 430, 768, 1024):
        await page.set_viewport_size({'width': w, 'height': size[1]})
        n = await page.evaluate('''[...document.querySelectorAll('.lead-in')].map((p) => {
          const tops = [...p.children].map((e) => { const r = document.createRange(); r.selectNodeContents(e.firstChild); return [...new Set([...r.getClientRects()].map((b) => Math.round(b.top)))]; });
          const [level, dot, time] = tops; return level.length === 1 && time.length === 1 && (dot.length ? dot[0] === level[0] && dot[0] === time[0] : level[0] < time[0]); })''')
        if n != [True] * 8 or not await fits(): broken.append((w, n))
    check(f'{tag}: مدة المستوى لا تنقسم', not broken, str(broken))
    await page.set_viewport_size({'width': size[0], 'height': size[1]})

    # من يكبّر خط المتصفح يجب أن يصل إلى أزرار الغلاف والقائمة: لا يغطيها رائد الفضاء ولا تخرج من الشاشة
    for zoom in (130, 150, 200):
        if zoom == 200 and size[0] < 360: continue
        await page.goto(url); await page.add_style_tag(content=f'html{{font-size:{zoom}%!important}}'); await page.wait_for_timeout(1500); await shot(f'zoom-{zoom}')
        hidden = await page.evaluate('''[...document.querySelectorAll('.hero .btn, .top > .btn, .burger')].filter((e) => { const b = e.getBoundingClientRect(); if (!b.width) return false;
          return [.1, .5, .9].some((x) => { e.scrollIntoView({ behavior: 'instant', block: 'center' }); const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2); return !e.contains(at); }); }).map((e) => e.textContent.trim() || e.className).join(' / ')''')
        check(f'{tag}: الأزرار ظاهرة مع خط {zoom}%', not hidden and await fits(), hidden or 'تمرير أفقي')
    # روابط الشريط العلوي في الرئيسية تنقل إلى القسم دون إعادة تحميل، فيبقى كود الزائر وما كتبه في التسجيل
    await page.goto(url); await page.fill('.editor textarea', 'تقدم ٥٠'); await page.fill('[name=name]', 'سارة')
    for sel, to in (('.nav a[href$="#price"]', '#price'), ('.top > .btn', '#join'), ('.top .brand', '.hero')):
        if mobile and 'nav' in sel: await page.click('.burger'); await page.wait_for_timeout(350)
        await page.click(sel); await page.wait_for_timeout(1800)
        top = await page.evaluate("s => document.querySelector(s).getBoundingClientRect().top", to)
        kept = await page.input_value('.editor textarea') == 'تقدم ٥٠' and await page.input_value('[name=name]') == 'سارة'
        check(f'{tag}: رابط {to} يصل إلى قسمه ويحفظ ما كتبه الزائر', kept and -2 <= top <= 120, f'{kept} {top}')
    if mobile:
        # من كتب كوده قبل أن تظهر لوحة الرسم لا يُستبدل كوده بالمثال الأول
        await page.goto(url); await page.fill('.editor textarea', 'تقدم ٥٠'); await go('.draw'); await page.wait_for_timeout(700)
        check(f'{tag}: كود الزائر يبقى حين تظهر لوحة الرسم', await page.input_value('.editor textarea') == 'تقدم ٥٠')
    await page.goto(url + '404.html'); await page.wait_for_timeout(300)
    check(f'{tag}: لا أخطاء في الصفحات', not errors, '; '.join(errors[:4]))
    await ctx.close()


async def main():
    if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
    chrome = next((p for p in map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser')) if p), None)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=chrome, args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        url = serve()
        await visit(b, url, (1366, 820), False)
        await visit(b, url, (390, 844), True)
        await visit(b, url, (360, 640), True)
        await visit(b, url, (320, 568), True)
        await b.close()
    print(f'\n{"نجحت كل الفحوص" if not failed else f"فشل {len(failed)}"}')
    sys.exit(bool(failed))

asyncio.run(main())

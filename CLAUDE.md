# Working on this site

Arabic (RTL) site for معسكر كوكب, published from `main` by GitHub Pages. Every push to `main` goes live, so nothing is pushed until it passes the checks.

## How it is built
- Text, prices, links and questions: `src/content.mjs`. Page structure: `src/build.mjs`. Never edit `index.html`, `faq.html` or `404.html` by hand; run `npm run build`.
- Styles: `assets/css/style.css`. Scripts: `assets/js/`. No frameworks, no runtime dependencies, no trackers.
- In English the name is written **CAOCAP**.

## Checks before every push
```bash
npm run build && npm test && python3 tests/browser.py /tmp/shots
```
Look at the screenshots too: phone first, since most visitors are on phones.

## Decided by the owner: do not change without his explicit request
- Prices, discount, payment plans, and the Tabby and Tamara wording and legal lines. Write "دفعات", never "أقساط" or "تقسيط".
- What the camp promises and does not promise: no job guarantee, no certificates, and the length of the training.
- Trainees' names and quotes, ratings, the trainer's photo, biography and qualifications. Never invent or reword a quote, number or result.
- Phone, email and links; the logo, the astronaut, the colours, the verse, and the overall design.
- The answers in the questions page may be made clearer, but not given new commitments or policies.

## Writing
Simple, correct modern Arabic, short sentences, Western digits, no hype. Keep Latin words isolated (`bidi()` in the build does this).

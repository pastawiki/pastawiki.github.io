/* 파스타위키 - 만드는 법 글의 양과 시간 계산 (2026-12-23)
   인분을 바꾸면 단계 글 안의 양(물 600ml, 면수 3큰술…)도 재료 목록처럼 바뀌고, 요리 모드 타이머는 단계 글에서 시간을 읽는다.
   전에는 한국어·영어 문장만 알아봐서 다른 8개 언어는 양이 그대로이고 타이머가 틀렸다(v19 평가).
   - pwScale.step(글, 언어, 면 g, k): k = 지금 인분 / 레시피 기준 인분.
       "한 번에 1큰술씩"처럼 조금씩 더하는 양은 그대로. "1L당 소금 5g"처럼 비율로 적은 양도 그대로.
       "면 100g당 물 1L, 소금 10g"은 지금 면 양에 맞춘 값으로.
       물·면수가 8큰술을 넘으면 ml로 적는다(16큰술은 재기 어렵다).
   - pwScale.time(글, 표기 시간): 타이머 분. "1~2분 덜 삶는다"는 표기 시간에서 뺀다. 앱 레시피는 언어와 상관없이 영어 글로 읽는다(PW_STEN).
   - 검사: node dev/check-scale.js (10개 언어 × 모든 레시피 × 1~8인분에서 영어와 같은 양이 바뀌는지, 타이머가 같은지) */
(function (W) {
  /* 수: 1/2, 1 1/2, ½, 1½, 1,000, 1,5 (유저 레시피에 나온다) */
  const N = '((?:\\d+ )?\\d+/\\d+|\\d*[½¼¾⅓⅔]|\\d{1,3}(?:[.,]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?)', RNG = '(?:(\\s?(?:~|〜|～|–|-)\\s?| à | a | bis | tot | do | to | or | ou | oder | of | lub | o )' + N + ')?';
  /* 언어마다: tb 큰술, ts 작은술(낱말 전체를 잡는다), L 리터 글자, dec 소수점, at 조금씩 더하기(뒤·앞), per 비율, water 물 */
  const pl = (one, few, many) => n => n === 1 ? one : (Number.isInteger(n) && n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) ? few : Number.isInteger(n) ? many : one.replace(/kę$|ka$/, 'ki');
  const LG = {
    ko: { tb: '큰술', ts: '작은술', dec: '.', after: /^씩/, per: /(?:100g|1L)(?:당|에)/, water: /[물수]\s?$/ },
    en: { tb: 'tbsp|(?:T|t)ablespoons?(?![a-z])', ts: 'tsp|(?:T|t)easpoons?(?![a-z])', tbf: (n, w) => /spoon/.test(w) ? w.replace(/s$/, '') + (n > 1 ? 's' : '') : w, tsf: (n, w) => /spoon/.test(w) ? w.replace(/s$/, '') + (n > 1 ? 's' : '') : w, dec: '.', sp: ' ', after: /^[^.,;]{0,22}? at a time/, per: /per (?:100 g|1 L)/, wafter: /^ of (?:the )?[a-z ]*water/ },
    fr: { tb: 'c\\. à soupe', ts: 'c\\. à (?:café|c\\.)', dec: ',', sp: ' ', after: /^[^.,;]{0,30}? à la fois/, per: /pour (?:100 g|1 L)|par litre/i, wafter: /^ (?:d'|de )(?:cette )?eau/ },
    it: { tb: 'cucchia(?:io|i)(?![a-zà-ú])', ts: 'cucchiain(?:o|i)(?![a-zà-ú])', dec: ',', sp: ' ', after: /^[^.,;]{0,30}? alla volta/, per: /(?:ogni|per) (?:100 g|1 L)/, wafter: /^ (?:d'|di |di quell'|dell')acqua/, tbf: n => n === 1 ? 'cucchiaio' : 'cucchiai', tsf: n => n === 1 ? 'cucchiaino' : 'cucchiaini' },
    de: { tb: 'EL', ts: 'TL', dec: ',', sp: ' ', before: /(?:jeweils|je) $/, per: /pro (?:100 g|1 L)/, wafter: /^ (?:des )?(?:[a-zäöüß]+ )?(?:\w*[Ww]asser|Einweichwasser)/ },
    es: { tb: 'cdas?', ts: 'cdtas?', dec: ',', sp: ' ', after: /^[^.,;]{0,30}? cada vez/, per: /por (?:cada )?(?:100 g|1 L)/, wafter: /^ de(?:l| esa)? agua/, tbf: n => n > 1 ? 'cdas' : 'cda', tsf: n => n > 1 ? 'cdtas' : 'cdta' },
    nl: { tb: 'el', ts: 'tl', dec: ',', sp: ' ', after: /^[^.,;]{0,30}? per keer/, before: /telkens $/, per: /per (?:100 g|1 L)/, wafter: /^ (?:van het )?(?:[a-z]+ )?\w*water/ },
    ja: { tb: '大さじ', ts: '小さじ', pre: 1, dec: '.', after: /^ずつ/, per: /(?:100g|1L)(?:につき|に)/, water: /(?:水|湯|(?<!果)汁)(?:を)?$/ },
    pl: { tb: 'łyż(?:kami|kach|kę|ką|ki|ek|ka)(?![a-z])', ts: 'łyżecz(?:kami|kę|ką|ki|ek|ka)', dec: ',', sp: ' ', before: /\bpo $/, per: /na (?:100 g|1 l)/, wafter: /^ (?:[a-ząćęłńóśźż]+ )?wody/ },
    pt: { tb: 'colher(?:es)? \\(sopa\\)', ts: 'colher(?:es)? \\(chá\\)', dec: ',', sp: ' ', after: /^[^.,;]{0,34}? por vez/, per: /(?:para cada|por) (?:100 g|1 L)/, wafter: /^ (?:de|da|dessa) água/, tbf: n => (n > 1 ? 'colheres' : 'colher') + ' (sopa)', tsf: n => (n > 1 ? 'colheres' : 'colher') + ' (chá)' }
  };
  /* 폴란드어: 앞말에 맞춘 꼴(łyżką → łyżkami, łyżkę → łyżki/łyżek) */
  const plF = (w, n, base) => /ami$|ą$/.test(w) ? (n > 1 ? base + 'kami' : base + 'ką') : /ach$/.test(w) ? (n > 1 ? base + 'kach' : base + 'ce') : pl(base + 'kę', base + 'ki', (base === 'łyż' ? 'łyżek' : 'łyżeczek'))(n);
  for (const k in LG) {
    const L = LG[k], u = '(ml|[lL]|g)(?![A-Za-zÀ-žㄱ-힣]*[a-zà-ž])', sp = '\\s?';
    L.re = L.pre ? new RegExp('(?:(' + L.tb + '|' + L.ts + ')' + N + RNG + '|' + N + RNG + sp + '(ml|L|g))', 'g')
      : new RegExp(N + RNG + '(' + sp + ')(?:(' + L.ts + '|' + L.tb + ')' + (/^[a-zA-Z]+$/.test(L.tb) ? '(?![a-zA-Z])' : '') + '|' + (k === 'ko' ? '(ml|L|g)(?![A-Za-z])' : u) + ')', 'g');
    L.isTs = new RegExp('^(?:' + L.ts + ')$');
  }
  const FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3 };
  /* dec: 소수점 글자(언어마다). '.'이면 쉼표가 천 단위, ','이면 점이 천 단위 */
  const num = (s, dec) => {
    s = String(s); let m;
    if ((m = s.match(/^(?:(\d+) )?(\d+)\/(\d+)$/))) return (+m[1] || 0) + (+m[3] ? m[2] / m[3] : 0);
    if ((m = s.match(/^(\d*)([½¼¾⅓⅔])$/))) return (+m[1] || 0) + FR[m[2]];
    if ((dec === ',' ? /^[1-9]\d{0,2}(\.\d{3})+$/ : /^[1-9]\d{0,2}(,\d{3})+$/).test(s)) return +s.replace(/[.,]/g, '');
    return parseFloat(s.replace(',', '.'));
  };
  const frac = v => { const w = Math.floor(v + 1e-9), r = v - w, f = Math.abs(r - .25) < .02 ? '¼' : Math.abs(r - .5) < .02 ? '½' : Math.abs(r - .75) < .02 ? '¾' : Math.abs(r - 1 / 3) < .02 ? '⅓' : Math.abs(r - 2 / 3) < .02 ? '⅔' : r > .05 ? null : ''; return f == null ? null : (w || !f ? w : '') + f };
  const spoon = (v, dec) => { const f = frac(v); return f != null ? f : String(Math.round(v * 10) / 10).replace('.', dec) };
  function vol(ml, L, big, sp) {   // ml → 글. big: 리터 글자
    if (ml >= 1000) return String(Math.round(ml / 100) / 10).replace('.', L.dec) + sp + big;
    return (ml >= 100 ? Math.round(ml / 50) * 50 : Math.max(10, Math.round(ml / 10) * 10)) + sp + 'ml';
  }
  const RATE = {   // 한국어·영어는 비율 문장을 지금 양으로 바꿔 쓴다
    ko: (s, g, V) => s.replace(/면 100g당 물 1L, 소금(은)? (\d+)g/g, (m, u, x) => `물 ${V(g * 10)}, 소금${u || ''} ${Math.round(x * g / 100)}g`).replace(/면 100g당 700ml/g, () => `면 ${g}g에 물 ${V(g * 7)}`).replace(/(물 [\d.]+(?:L|ml)), 소금 (\d+)g으로 (?:물을 )?(?=끓|면)/g, '$1에 소금 $2g을 넣고 ').replace(/면 100g당 소금 (\d+)g/g, (m, x) => `소금 ${Math.round(x * g / 100)}g`),
    en: (s, g, V) => s.replace(/1 L of water and (\d+) g of salt per 100 g of pasta/g, (m, x) => `${V(g * 10)} of water and ${Math.round(x * g / 100)} g of salt for ${g} g of pasta`).replace(/700 ml of water per 100 g of pasta/g, () => `${V(g * 7)} of water for ${g} g of pasta`).replace(/1 L of water per 100 g of pasta and only about (\d+) g of salt/g, (m, x) => `${V(g * 10)} of water for ${g} g of pasta and only about ${Math.round(x * g / 100)} g of salt`).replace(/1 L of water with (\d+) g of salt per 100 g of pasta/g, (m, x) => `${V(g * 10)} of water with ${Math.round(x * g / 100)} g of salt for ${g} g of pasta`).replace(/(\d+) g of salt per 100 g of pasta/g, (m, x) => `${Math.round(x * g / 100)} g of salt for ${g} g of pasta`)
  };
  function sentence(s, lang, g, k) {
    const L = LG[lang], big = lang === 'pl' ? 'l' : 'L', sp0 = L.sp || '';
    if (L.per.test(s)) {
      if (RATE[lang]) return RATE[lang](s, g, ml => vol(ml, L, big, sp0));
      if (!/100\s?g/.test(s) || g === 100) return s;
      const hasMl = /\d\s?ml/.test(s);   // "700 ml pro 100 g … 7 g pro 1 L": 뒤의 비율은 그대로
      return s.replace(/(\d+)(\s?)(ml|[lL]|g)(?![A-Za-zà-ž])/g, (m, x, sp, u) => { x = +x; if (u === 'g') return hasMl && x !== 100 ? m : Math.round(x * g / 100) + sp + 'g'; if (hasMl && u !== 'ml') return m; return vol(x * (u === 'ml' ? 1 : 1000) * g / 100, L, big, sp) });
    }
    if (k === 1) return s;
    return s.replace(L.re, function (m) {
      const a = [].slice.call(arguments, 1), off = a[a.length - 2], whole = a[a.length - 1]; let w, n1, sep, n2, sp, u;
      if (L.pre) { [w, n1, sep, n2] = a; if (!w) [, , , , n1, sep, n2, u] = a; sp = '' } else[n1, sep, n2, sp, w, u] = a;
      const rest = whole.slice(off + m.length), head = whole.slice(0, off);
      if ((L.after && L.after.test(rest)) || (L.before && L.before.test(head))) return m;
      const v1 = num(n1, L.dec) * k, v2 = n2 ? num(n2, L.dec) * k : 0, top = v2 || v1;
      if (u) {
        if (u === 'g') return Math.round(v1) + (n2 ? sep + Math.round(v2) : '') + sp + u;
        const f = u === 'ml' ? 1 : 1000; return n2 ? vol(v1 * f, L, big, sp).replace(/\s?\D+$/, '') + sep + vol(v2 * f, L, big, sp) : vol(v1 * f, L, big, sp);
      }
      const ts = L.isTs.test(w), wet = L.water ? L.water.test(head) : L.wafter && L.wafter.test(rest);
      if (wet && !ts && top >= 8) { const r = x => Math.round(x * 1.5) * 10; return (n2 ? r(v1) + sep : '') + r(top) + sp0 + 'ml' + (lang === 'ko' ? '\u0001' : '') }
      const F = ts ? L.tsf : L.tbf, word = lang === 'pl' ? plF(w, top, ts ? 'łyżecz' : 'łyż') : F ? F(top, w) : w;
      const nums = spoon(v1, L.dec) + (n2 ? sep + spoon(v2, L.dec) : '');
      return L.pre ? word + nums : nums + sp + word;
    }).replace(/\u0001(으로|을|이(?=[ ,])|은|과)?/g, (m, p) => p ? { 으로: '로', 을: '를', 이: '가', 은: '는', 과: '와' }[p] : '');  // 큰술 → ml로 바뀐 자리의 조사
  }
  /* 문장으로 나눠서 하나씩(비율은 문장 단위로 본다) */
  /* 유저가 쓴 글의 양은 바꾸지 않는다: 사람마다 다르게 써서 잘못 바꾸는 일이 끊이지 않았고, 틀린 양이 안 바뀐 양보다 나쁘다(v20 여섯 번째 평가 뒤).
     대신 화면에 "N인분 기준으로 적은 글"이라고 알린다(cook.js stepNote). 앱 레시피를 그대로 복사한 것만 앱 레시피처럼 바꾼다 */
  const step = (s, lang, g, k) => String(s).split(/((?:[.!?]\s+(?=[A-ZÀ-ÖØ-ÞŁŚŻŹĆ0-9¿¡가-힣"(]))|。|(?<=다)\.\s*)/).map((x, i) => i % 2 ? x : sentence(x, LG[lang] ? lang : 'en', g, k || 1)).join('');

  /* 타이머 */
  const MIN = '(?:분(?!의|량|할|리)|[mM]in(?:s|ut(?:e[ns]?|os?|i|ę|y|ach|a)?|uut)?(?![a-zà-ž])\\.?|分)', HR = "(?:시간|hours?\\b|hrs?\\b\\.?|Std\\.?|godz(?![a-z])\\.?|heures?\\b|(?<![a-z])or[ae]\\b|Stunden?\\b|horas?\\b|uur\\b|uren\\b|(?<![a-zà-ž])h(?![a-z])|時間|godzin(?:ę|y|a)?(?![a-z]))";
  const LESS_A = new RegExp(N + RNG + '\\s*' + MIN + '\\s*(?:덜|less|short\\b|de moins|(?:in )?meno|weniger|kürzer|menos|a menos|minder|korter|krócej|mniej|短く|少なく)');
  const EVERY = new RegExp('(?:[Ee]very|toutes les|ogni|[Aa]lle|cada|elke|co|a cada) ' + N + RNG + '\\s*' + MIN + '|' + N + RNG + '\\s*(?:분마다|分ごと)', 'g');
  const LAST = new RegExp('(?:in the last|for the last|마지막|最後の) ' + N + '\\s*' + MIN + '|마지막 ?' + N + '\\s*분|最後の' + N + '分|\\(' + N + RNG + '\\s*' + MIN + '[^)]*\\)', 'g');  // "마지막 5분에 넣는다", 괄호 안 참고 시간은 타이머가 아니다
  const ANY = new RegExp(N + RNG + '\\s*(?:' + HR + '(?:\\s*(?:e|et|y|und|en|i|and)?\\s*(\\d+)(?:\\s*' + MIN + ')?|\\s*(반|半)(?![가-힣]))?|(?:more )?' + MIN + '(?:\\s*(?:(?:e|et|y|und|en|i|and)\\s)?\\s*(\\d+)\\s*(?:초|秒|[Ss]e[ck](?:ond[aeio]?s?|unden|und|s)?(?![a-zà-ž])|segundos?|seg(?![a-z]))|\\s*(반|半)(?![가-힣]))?)');
  const SECO = new RegExp('(?<![\\d.,½¼¾])' + N + RNG + '\\s*(?:초(?!벌)|秒|[Ss]e[ck](?:ond[aeio]?s?|unden|und|onden|s)?(?![a-zà-ž])\\.?|segundos?|sekund[ay]?)');
  /* 면을 표기 시간대로(또는 그 절반만) 삶는 단계. FIX: 글에 시간이 있어도 면 시간을 써야 하는 단계(채소 넣는 때, 냄비에서 바로 익히기) */
  const PKG = /for the package time|[Cc]ook the pasta (?:al dente )?with|표기 ?시간 ?대로|면을 (?:알덴테로 )?삶는다/, PKT = /for the package time|표기 ?시간 ?대로/, HALF = /half the package time|표기 ?시간의 절반/, FIX = { 'cime:2': 0, 'pata:4': 0, 'fungh:6': 2, 'gamb:2': 1, 'tonno:4': 2, 'quat:2': 1 };
  /* FIX 값 = 표기 시간에서 뺄 분. 면을 먼저 넣고 나중에 건지는 요리는 넣는 단계에 면 타이머를 두고, 건지는 단계(NOCK)에서는 뺀다(v20 다섯 번째 평가) */
  const NOCK = { 'fungh:8': 1, 'gamb:6': 1, 'tonno:6': 1, 'quat:5': 1 };
  /* "5분 전에 넣는다"는 타이머가 아니다(유저 글만) */
  const BEF = new RegExp(N + RNG + '\\s*' + MIN + '\\s*(?:전(?!체|분)|before (?:the |it|they|end)|left\\b|to go|avant (?:la |les |que)|prima (?:che|della)|antes (?:de |do |que)|vor (?:Ende|dem Ende)|voor(?:dat| het einde)|przed końcem|前に)', 'g');
  /* 말로 적은 시간(유저 글) → 숫자 */
  const SAY = [[/(?<![가-힣])(한|두|세|네|다섯|여섯) ?시간/g, (m, a) => ({ 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6 }[a]) + '시간'], [/(?<![가-힣])(오|십|십오|이십|삼십|사십|오십) ?분/g, (m, a) => ({ 오: 5, 십: 10, 십오: 15, 이십: 20, 삼십: 30, 사십: 40, 오십: 50 }[a]) + '분'], [/반 ?시간/g, '30분'],
    [/\b(?:an|one) hour and a half\b|\b(?:une heure|1 heure) et demie\b|\bun'?a? ?ora e mezz[ao]\b|\b(?:una|1) hora y media\b|\b(?:uma|1) hora e meia\b|\b(?:anderthalb|eineinhalb) Stunden\b|\banderhalf uur\b|\bpółtorej godziny\b/gi, '90 min'],
    [/(\d+) hours? and a half\b/gi, (m, a) => a * 60 + 30 + ' min'], [/(\d+) (?:heures? et demie|or[ae] e mezz[ao]|horas? y media|horas? e meia|uur en een half)(?![a-z])/gi, (m, a) => a * 60 + 30 + ' min'],
    [/\bhalf an hour\b|\bune demi-heure\b|\bmezz['’ ]?ora\b|\bmedia hora\b|\bmeia hora\b|\b(?:eine )?halbe Stunde\b|\b(?:een )?half uur\b|(?<![a-zà-ž])pół godziny/gi, '30 min'],
    [/\b(?:an|one) hour\b|\bune heure\b|\bun['’ ]?ora\b|\buna hora\b|\buma hora\b|\beine Stunde\b|\b(?:een|één) uur\b|(?<![a-zà-ž\d] )godzinę(?![a-z])/gi, '60 min'],
    [/([０-９])/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)]];
  /* → {m: 분, ck: 면 표기 시간으로 계산했으면 1} */
  function time(s, ck, key, usr) { return times(s, ck, key, usr)[0] || { m: 0 } }
  /* 한 단계의 시간 전부(최대 3개, 같은 시간은 하나). 앞이 면 시간 */
  /* usr: 유저가 쓴 글. 문장마다 따로 보고, 적어 둔 시간("7분 동안 면을 삶는다")이 면 표기 시간보다 먼저다(v20 네 번째 평가) */
  function times(s, ck, key, usr) {
    if (usr) {
      const out = []; String(s).split(/(?<!\b(?:[Mm]ins?|Std|godz|hrs?|[Ss]e[ck]s?|seg))[.!?]\s+|。|\n+/).forEach(x => {
        SAY.forEach(([a, b]) => { x = x.replace(a, b) }); x = x.replace(BEF, '');
        const own = PKG.test(x) && !LESS_A.test(x) ? times(x.replace(PKG, ' '), 0) : null;   // 면 삶는 문장에 직접 적은 시간
        const sec = z => { if (/초마다|every/i.test(z)) return []; const m = z.replace(ANY, ' ').match(SECO), v = m ? Math.round(num(m[1])) : 0; return v >= 20 && v < 3600 ? [{ m: v / 60 }] : [] };
        const L = own && own.length ? (PKT.test(x) && parseInt(ck, 10) ? [{ m: parseInt(ck, 10), ck: 1 }, ...own] : own) : (t => t.length ? t : sec(x))(times(x, ck));
        L.forEach(t => { if (out.length < 3 && !out.some(o => o.m === t.m)) out.push(t) });
      });
      return out;
    }
    s = String(s); const out = [], l = s.match(LESS_A), c = parseInt(ck, 10);
    if (c && key in FIX) return [{ m: Math.max(1, c - FIX[key]), ck: 1 }];
    if (c && !l && PKG.test(s)) return [{ m: c, ck: 1 }];
    if (c && HALF.test(s)) return [c <= 4 ? { m: c, ck: 1, pre: 1 } : { m: Math.round(c / 2), ck: 1 }];  /* 룸모 아넬리 3분은 이미 오븐에 넣기 전 시간이다 */
    if (l) { const off = num(l[3] || l[1]); if (c > off && !NOCK[key]) out.push({ m: c - off, ck: 1 }); s = s.replace(LESS_A, '') }
    s = s.replace(EVERY, '').replace(LAST, '').replace(/Fresh pasta or ravioli[^.]*\.|생면이나 라비올리는[^.]*\./, '');
    for (let m; out.length < 3 && (m = s.match(ANY));) {
      const v = new RegExp(HR).test(m[0]) ? Math.round(num(m[1]) * 60 + (+m[4] || (m[5] ? 30 : 0))) : Math.round((num(m[1]) + (+m[6] || (m[7] ? 30 : 0)) / 60) * 60) / 60;   // 1분 30초 = 1.5
      if (v > 0 && v <= 1440 && !out.some(o => o.m === v)) out.push({ m: v });
      s = s.slice(m.index + m[0].length);
    }
    return out;
  }
  /* 유저 레시피의 한 단계. 앱 레시피를 복사한 것(b)이고 글을 안 고쳤으면 앱 레시피와 같은 타이머 */
  W.pwStepTimes = (s, ck, b) => { const i = b && W.RCP && W.RCP[b] ? W.RCP[b].st.indexOf(s) : -1; return i >= 0 && W.PW_STEN && W.PW_STEN(b) ? times(W.PW_STEN(b)[i], ck, b + ':' + i) : times(s, ck, '', 1) };
  W.pwScale = { step, time, times, num, LG };
})(typeof window !== 'undefined' ? window : globalThis);

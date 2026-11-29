/* =========================================================
   Math Journey — game engine (structure, questions, progress)
   Pure logic, no DOM. Exposes window.MJ (and module.exports
   under Node, for tests).
   ========================================================= */
(function (root) {
  'use strict';

  /* ---------- seeded RNG (mulberry32) ---------- */
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    var r = function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = function (lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; };
    r.shuffle = function (arr) {
      var a2 = arr.slice();
      for (var i = a2.length - 1; i > 0; i--) {
        var j = Math.floor(r() * (i + 1));
        var t = a2[i]; a2[i] = a2[j]; a2[j] = t;
      }
      return a2;
    };
    return r;
  }

  var EMOJI = ['🍎', '⭐', '🐟', '🌸', '🍓', '🐞', '🎈', '🍪', '🦋', '🐥'];
  var NAMES = ['Aina', 'Hafiz', 'Mei Ling', 'Arjun', 'Sofia', 'Danial', 'Nurul', 'Wei Jie'];

  /* ---------- helpers ---------- */
  function gcd(a, b) { while (b) { var t = b; b = a % b; a = t; } return a; }

  // Plausible wrong answers near the right one, all distinct, all >= min.
  function numericChoices(rng, answer, n, spread, min) {
    n = n || 4; spread = spread || 3; min = (min === undefined) ? 0 : min;
    var set = {}; set[answer] = 1;
    var out = [answer];
    var near = [answer + 1, answer - 1, answer + 2, answer - 2];
    if (answer >= 10) near.push(answer + 10, answer - 10);   // ±10 is a useful place-value trap only for 2-digit answers
    near = rng.shuffle(near);
    var guard = 0;
    while (out.length < n && guard++ < 200) {
      var c = near.length ? near.shift() : answer + rng.int(-spread * 2, spread * 2);
      if (c < min || set[c]) continue;
      set[c] = 1; out.push(c);
    }
    return rng.shuffle(out);
  }

  function q(o) {
    // normalise a question object
    o.mode = o.mode || 'choice';
    o.answer = String(o.answer);
    if (o.choices) o.choices = o.choices.map(String);
    o.visual = o.visual || null;
    o.hint = o.hint || '';
    o.explain = o.explain || '';
    return o;
  }

  /* =========================================================
     Question generators. gen(rng, level) -> question
     level: 1..5 (5 = boss / mixed hardest)
     ========================================================= */
  var GEN = {};

  // 1. Counting Meadow
  GEN.counting = function (rng, level) {
    var kind = level <= 2 ? rng.pick(['count', 'count', 'bigger']) :
               level === 3 ? rng.pick(['count', 'after', 'before', 'bigger']) :
               rng.pick(['after', 'before', 'bigger', 'skip']);
    var max = [0, 5, 10, 15, 20, 50][level];
    if (kind === 'count') {
      var n = rng.int(1, Math.min(max, 20)), e = rng.pick(EMOJI);
      return q({ prompt: 'How many ' + e + ' can you count?', visual: { type: 'objects', emoji: e, count: n },
        answer: n, choices: numericChoices(rng, n, 4, 2, 1),
        hint: 'Touch each one as you count.', explain: n === 1 ? 'There is just 1.' : 'There are ' + n + '.' });
    }
    if (kind === 'bigger') {
      var a = rng.int(1, max), b = rng.int(1, max);
      while (b === a) b = rng.int(1, max);
      return q({ prompt: 'Which number is bigger?', answer: Math.max(a, b), choices: [a, b],
        hint: 'The bigger number comes later when you count.', explain: Math.max(a, b) + ' is bigger than ' + Math.min(a, b) + '.' });
    }
    if (kind === 'after') {
      var x = rng.int(1, max - 1);
      return q({ prompt: 'What number comes just after ' + x + '?', visual: { type: 'numberline', min: Math.max(0, x - 3), max: x + 3, mark: x },
        answer: x + 1, choices: numericChoices(rng, x + 1, 4, 2, 0), hint: 'Count one more.', explain: 'One more than ' + x + ' is ' + (x + 1) + '.' });
    }
    if (kind === 'before') {
      var y = rng.int(2, max);
      return q({ prompt: 'What number comes just before ' + y + '?', visual: { type: 'numberline', min: Math.max(0, y - 3), max: y + 3, mark: y },
        answer: y - 1, choices: numericChoices(rng, y - 1, 4, 2, 0), hint: 'Count one less.', explain: 'One less than ' + y + ' is ' + (y - 1) + '.' });
    }
    // skip counting
    var step = rng.pick([2, 5, 10]), start = step * rng.int(0, Math.max(0, Math.min(4, Math.floor(max / step) - 3)));
    var seq = [start, start + step, start + 2 * step];
    return q({ prompt: 'Count by ' + step + 's: ' + seq.join(', ') + ', ?', answer: start + 3 * step,
      choices: numericChoices(rng, start + 3 * step, 4, step, 0), hint: 'Add ' + step + ' each time.',
      explain: seq[2] + ' + ' + step + ' = ' + (start + 3 * step) + '.' });
  };

  // 2. Addition Beach
  GEN.addition = function (rng, level) {
    var max = [0, 5, 10, 20, 50, 100][level];
    var a = rng.int(level === 1 ? 1 : 2, Math.floor(max * 0.7)), b = rng.int(1, max - a);
    if (level === 5 && rng() < 0.4) {
      var c = rng.int(2, 20); a = rng.int(5, 30); b = rng.int(5, 30);
      return q({ prompt: a + ' + ' + b + ' + ' + c + ' = ?', mode: 'input', answer: a + b + c,
        choices: numericChoices(rng, a + b + c), hint: 'Add two numbers first, then add the third.',
        explain: a + ' + ' + b + ' = ' + (a + b) + ', then + ' + c + ' = ' + (a + b + c) + '.' });
    }
    if (level >= 4 && rng() < 0.3) {
      return q({ prompt: a + ' + ? = ' + (a + b), mode: level >= 4 ? 'input' : 'choice', answer: b,
        choices: numericChoices(rng, b, 4, 3, 0), hint: 'How many more to get from ' + a + ' to ' + (a + b) + '?',
        explain: (a + b) + ' − ' + a + ' = ' + b + '.' });
    }
    var e = rng.pick(EMOJI);
    return q({ prompt: a + ' + ' + b + ' = ?', mode: level >= 4 ? 'input' : 'choice',
      visual: level <= 2 ? { type: 'objects', emoji: e, count: a, count2: b, op: '+' } : null,
      answer: a + b, choices: numericChoices(rng, a + b, 4, 3, 0),
      hint: level <= 2 ? 'Count all the pictures together.' : 'Start at ' + Math.max(a, b) + ' and count on ' + Math.min(a, b) + '.',
      explain: a + ' + ' + b + ' = ' + (a + b) + '.' });
  };

  // 3. Subtraction Forest
  GEN.subtraction = function (rng, level) {
    var max = [0, 5, 10, 20, 50, 100][level];
    var a = rng.int(Math.min(3, max), max), b = rng.int(1, a - 1 || 1);
    if (level >= 4 && rng() < 0.3) {
      return q({ prompt: a + ' − ? = ' + (a - b), mode: 'input', answer: b, choices: numericChoices(rng, b, 4, 3, 0),
        hint: 'How many were taken away from ' + a + '?', explain: a + ' − ' + (a - b) + ' = ' + b + '.' });
    }
    if (level >= 3 && rng() < 0.3) {
      var nm = rng.pick(NAMES), e2 = rng.pick(['🍎', '🎈', '🍪', '🍓']);
      return q({ prompt: nm + ' had ' + a + ' ' + e2 + '. ' + nm + ' gave away ' + b + '. How many are left?',
        mode: level >= 4 ? 'input' : 'choice', answer: a - b, choices: numericChoices(rng, a - b, 4, 3, 0),
        hint: 'Gave away means take away.', explain: a + ' − ' + b + ' = ' + (a - b) + '.' });
    }
    var e = rng.pick(EMOJI);
    return q({ prompt: a + ' − ' + b + ' = ?', mode: level >= 4 ? 'input' : 'choice',
      visual: level <= 2 ? { type: 'objects', emoji: e, count: a, crossed: b, op: '−' } : null,
      answer: a - b, choices: numericChoices(rng, a - b, 4, 3, 0),
      hint: level <= 2 ? 'Count the pictures that are not crossed out.' : 'Count back ' + b + ' from ' + a + '.',
      explain: a + ' − ' + b + ' = ' + (a - b) + '.' });
  };

  // 4. Multiplication Mountains
  GEN.multiplication = function (rng, level) {
    var tables = [null, [2, 10], [2, 5, 10], [3, 4], [6, 7, 8, 9], [2, 3, 4, 5, 6, 7, 8, 9, 11, 12]][level];
    var t = rng.pick(tables), n = rng.int(1, level >= 5 ? 12 : 10);
    if (level <= 2) {
      // array = n rows (groups) of t, matching the explanation; skipped when too big to count comfortably
      return q({ prompt: n + ' × ' + t + ' = ?', visual: n * t <= 30 && t <= 10 ? { type: 'array', rows: n, cols: t, emoji: rng.pick(EMOJI) } : null,
        answer: n * t, choices: numericChoices(rng, n * t, 4, t, 0), hint: 'Count in ' + t + 's, ' + n + (n === 1 ? ' time.' : ' times.'),
        explain: n + (n === 1 ? ' group of ' : ' groups of ') + t + ' = ' + (n * t) + '.' });
    }
    if (level >= 4 && rng() < 0.25) {
      return q({ prompt: '? × ' + t + ' = ' + (n * t), mode: 'input', answer: n, choices: numericChoices(rng, n, 4, 2, 1),
        hint: 'How many ' + t + 's make ' + (n * t) + '?', explain: n + ' × ' + t + ' = ' + (n * t) + '.' });
    }
    if (level >= 3 && rng() < 0.25) {
      var bags = Math.max(2, n), per = t, item = rng.pick(['🍪 cookies', '🎈 balloons', '🌸 flowers']);
      return q({ prompt: 'There are ' + bags + ' bags with ' + per + ' ' + item + ' in each bag. How many altogether?',
        mode: level >= 4 ? 'input' : 'choice', answer: bags * per, choices: numericChoices(rng, bags * per, 4, per, 0),
        hint: 'Equal groups → multiply.', explain: bags + ' × ' + per + ' = ' + (bags * per) + '.' });
    }
    return q({ prompt: n + ' × ' + t + ' = ?', mode: level >= 4 ? 'input' : 'choice', answer: n * t,
      choices: numericChoices(rng, n * t, 4, t, 0), hint: 'Think of the ' + t + ' times table.',
      explain: n + ' × ' + t + ' = ' + (n * t) + '.' });
  };

  // 5. Division Desert
  GEN.division = function (rng, level) {
    var tables = [null, [2, 3], [2, 5, 10], [3, 4, 5], [6, 7, 8, 9], [3, 4, 6, 7, 8, 9, 12]][level];
    var d = rng.pick(tables), qt = rng.int(1, 10), total = d * qt;
    if (level <= 2) {
      var e = rng.pick(EMOJI);
      return q({ prompt: 'Share ' + total + ' ' + e + ' equally between ' + d + ' friends. How many each?',
        visual: total <= 30 ? { type: 'objects', emoji: e, count: total, groups: d } : null,
        answer: qt, choices: numericChoices(rng, qt, 4, 2, 1), hint: 'Give one to each friend, again and again.',
        explain: total + ' ÷ ' + d + ' = ' + qt + '.' });
    }
    if (level === 5 && rng() < 0.35) {
      var r = rng.int(1, d - 1), tot = total + r;
      return q({ prompt: tot + ' ÷ ' + d + ' = ? remainder ' + r + '. What is the missing number?', mode: 'input', answer: qt, choices: numericChoices(rng, qt, 4, 2, 0),
        hint: 'Find the biggest multiple of ' + d + ' that fits in ' + tot + '.',
        explain: d + ' × ' + qt + ' = ' + total + ', and ' + total + ' + ' + r + ' = ' + tot + '.' });
    }
    return q({ prompt: total + ' ÷ ' + d + ' = ?', mode: level >= 4 ? 'input' : 'choice', answer: qt,
      choices: numericChoices(rng, qt, 4, 2, 1), hint: 'What times ' + d + ' makes ' + total + '?',
      explain: qt + ' × ' + d + ' = ' + total + ', so ' + total + ' ÷ ' + d + ' = ' + qt + '.' });
  };

  // 6. Fraction Falls
  GEN.fractions = function (rng, level) {
    var dens = [null, [2, 4], [2, 3, 4], [3, 4, 5, 6, 8], [4, 5, 6, 8, 10], [3, 4, 6, 8, 10, 12]][level];
    var den = rng.pick(dens), num = rng.int(1, den - 1);
    var kind = level <= 2 ? 'shade' : level === 3 ? rng.pick(['shade', 'compare']) :
               level === 4 ? rng.pick(['compare', 'of', 'simplify']) : rng.pick(['of', 'simplify', 'add', 'compare']);
    if (kind === 'shade') {
      var wrong = [num + '/' + den, (den - num) + '/' + den, num + '/' + (den + 1), (num + 1 < den ? (num + 1) : num) + '/' + (num + 1 < den ? den : den * 2), (num + 1) + '/' + (den + 1), num + '/' + (den + 2)];
      var uniq = [], vals = []; wrong.forEach(function (w) {   // distinct strings AND distinct values
        var x = w.split('/'), v = (+x[0] / +x[1]).toFixed(6);
        if (vals.indexOf(v) < 0) { uniq.push(w); vals.push(v); }
      });
      return q({ prompt: 'What fraction of the shape is coloured?', visual: { type: 'pie', parts: den, shaded: num, shape: rng.pick(['circle', 'bar']), start: rng.int(0, den - 1) },
        answer: num + '/' + den, choices: rng.shuffle(uniq.slice(0, 4)),
        hint: 'Count coloured parts (top) and all parts (bottom).', explain: num + ' out of ' + den + ' parts = ' + num + '/' + den + '.' });
    }
    if (kind === 'compare') {
      var d2 = rng.pick(dens), n2 = rng.int(1, d2 - 1);
      while (num * d2 === n2 * den) { d2 = rng.pick(dens); n2 = rng.int(1, d2 - 1); }
      var big = num / den > n2 / d2 ? num + '/' + den : n2 + '/' + d2;
      return q({ prompt: 'Which fraction is bigger?', answer: big, choices: [num + '/' + den, n2 + '/' + d2],
        visual: { type: 'pie2', a: [num, den], b: [n2, d2] }, hint: 'Picture both pizzas. Which has more coloured?',
        explain: big + ' is the bigger fraction.' });
    }
    if (kind === 'of') {
      var d3 = rng.pick([2, 3, 4, 5, 10]), k = rng.int(2, 10), whole = d3 * k, n3 = rng.int(1, d3 - 1);
      return q({ prompt: 'What is ' + n3 + '/' + d3 + ' of ' + whole + '?', mode: 'input', answer: n3 * k,
        choices: numericChoices(rng, n3 * k, 4, k, 0), hint: 'Divide ' + whole + ' by ' + d3 + ', then multiply by ' + n3 + '.',
        explain: whole + ' ÷ ' + d3 + ' = ' + k + ', × ' + n3 + ' = ' + (n3 * k) + '.' });
    }
    if (kind === 'simplify') {
      var base = rng.pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [1, 5]]), m = rng.int(2, 4);
      var ans = base[0] + '/' + base[1];
      var opts = rng.shuffle([ans, (base[0] + 1 < base[1] ? (base[0] + 1) + '/' + base[1] : base[0] + '/' + (base[1] + 2)), base[0] + '/' + (base[1] + 1), (base[0] * m) + '/' + (base[1] * m + 1)]);
      return q({ prompt: 'Simplify ' + (base[0] * m) + '/' + (base[1] * m), answer: ans, choices: opts,
        hint: 'Divide top and bottom by the same number.', explain: 'Divide both by ' + m + ': ' + ans + '.' });
    }
    // add with same denominator
    var dd = rng.pick([5, 6, 8, 10, 12]), a1 = rng.int(1, dd - 2), a2 = rng.int(1, dd - 1 - a1);
    var s = a1 + a2, g = gcd(s, dd), sAns = (s / g) + '/' + (dd / g);
    var ch = [sAns];
    var val = function (f) { var x = f.split('/'); return +x[0] / +x[1]; };
    [s + '/' + (dd * 2), (s + 1) + '/' + dd, (s - 1) + '/' + dd, (a1 * a2) + '/' + dd, (s + 2) + '/' + dd, s + '/' + (dd + 1), (s - 2) + '/' + dd].forEach(function (c) {
      var pr = c.split('/');
      // proper fractions only, and never two options with the same value (so exactly one is right)
      var clash = ch.some(function (x) { return Math.abs(val(x) - val(c)) < 1e-9; });
      if (ch.length < 4 && !clash && +pr[0] > 0 && +pr[0] < +pr[1]) ch.push(c);
    });
    ch = rng.shuffle(ch);
    return q({ prompt: a1 + '/' + dd + ' + ' + a2 + '/' + dd + ' = ? (simplest form)', answer: sAns, choices: ch,
      hint: 'Same bottom number: just add the tops, then simplify.', explain: a1 + ' + ' + a2 + ' = ' + s + ', so ' + s + '/' + dd + (g > 1 ? ' = ' + sAns : '') + '.' });
  };

  function dedupe(arr, rng) {
    var out = []; arr.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out;
  }

  // 7. Clock Tower (time)
  function fmtTime(t) { // t = minutes since 0:00 on a 12-hour clock face
    t = ((t % 720) + 720) % 720;
    var hh = Math.floor(t / 60) || 12, mm = t % 60;
    return hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  // 4 distinct time options: the answer + common mix-ups (hour off by one, minutes off, hands swapped)
  function timeChoices(rng, t, step, noSwap) {
    var h = Math.floor(t / 60) % 12 || 12, m = t % 60;
    var hourSlips = rng.shuffle([t + 60, t - 60]), minuteSlips = rng.shuffle([t + step, t - step, t + 2 * step, t - 2 * step]);
    var cands = [hourSlips[0], minuteSlips[0]];                 // one "wrong hour" + one "wrong minutes"
    var swapped = (m === 0 ? 12 : m / 5) * 60 + (h % 12) * 5;   // hands read the wrong way round
    var extra = rng.shuffle([hourSlips[1], minuteSlips[1], minuteSlips[2]].concat(!noSwap && m !== 0 && m % 5 === 0 ? [swapped, swapped] : []));
    cands = cands.concat(extra, minuteSlips.slice(3), [t + 30, t - 30, t + 120]);
    var out = [fmtTime(t)];
    var sameMinutes = 0;   // at most one other option with the answer's minutes, so the answer is never "the middle hour"
    cands.forEach(function (c) {
      var f = fmtTime(c), same = ((c % 60) + 60) % 60 === m;
      if (out.length < 4 && out.indexOf(f) < 0 && !(same && sameMinutes >= 1)) { out.push(f); if (same) sameMinutes++; }
    });
    [7, 13, 17, 23, 37, 43].forEach(function (d) { var f = fmtTime(t + d * step); if (out.length < 4 && out.indexOf(f) < 0) out.push(f); });
    return rng.shuffle(out);
  }
  GEN.time = function (rng, level) {
    var h = rng.int(1, 12);
    if (level === 5) {
      var m0 = rng.pick([0, 15, 30, 45]), add = rng.pick([15, 30, 45, 60, 90, 120]);
      var start = h * 60 + m0, end = start + add, ans = fmtTime(end);
      var later = add >= 60 ? (add / 60) + ' hour' + (add > 60 ? 's' : '') : add + ' minutes';
      if (add === 90) later = '1 and a half hours';
      return q({ prompt: 'The clock shows the start time. What time will it be ' + later + ' later?',
        visual: { type: 'clock', h: h, m: m0 }, answer: ans, choices: timeChoices(rng, end % 720, 15, true),
        hint: 'First read the clock. Then move the minute hand forward ' + add + ' minutes.',
        explain: fmtTime(start) + ' + ' + add + ' minutes = ' + ans + '.' });
    }
    var mins = [null, [0], [0, 30], [0, 15, 30, 45], [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]][level];
    var m = rng.pick(mins), t = h * 60 + m, answer = fmtTime(t);
    return q({ prompt: 'What time does the clock show?', visual: { type: 'clock', h: h, m: m }, answer: answer,
      choices: timeChoices(rng, t % 720, level <= 2 ? 30 : level === 3 ? 15 : 5),
      hint: 'The short hand shows the hour. The long hand shows the minutes.', explain: 'It is ' + answer + '.' });
  };

  // 8. Star Summit (mixed + word problems)
  GEN.summit = function (rng, level) {
    var pool = level <= 2 ? ['addition', 'subtraction', 'multiplication'] :
               ['addition', 'subtraction', 'multiplication', 'division', 'fractions', 'time'];
    if (level >= 3 && rng() < 0.35) {
      var nm = rng.pick(NAMES), price = rng.int(2, 9), qty = rng.int(2, 6), paid = qty * price < 50 ? 50 : 100;
      if (level >= 4) {
        return q({ prompt: nm + ' buys ' + qty + ' pencils at RM' + price + ' each and pays RM' + paid + '. How much change (RM)?',
          mode: 'input', answer: paid - qty * price, choices: numericChoices(rng, paid - qty * price, 4, price, 0),
          hint: 'First find the cost, then take it away from RM' + paid + '.',
          explain: qty + ' × ' + price + ' = RM' + (qty * price) + '; ' + paid + ' − ' + (qty * price) + ' = RM' + (paid - qty * price) + '.' });
      }
      return q({ prompt: nm + ' buys ' + qty + ' pencils at RM' + price + ' each. How much altogether (RM)?',
        answer: qty * price, choices: numericChoices(rng, qty * price, 4, price, 0), hint: 'Multiply number × price.',
        explain: qty + ' × RM' + price + ' = RM' + (qty * price) + '.' });
    }
    var sub = rng.pick(pool);
    return GEN[sub](rng, Math.min(5, level + 1));
  };

  /* =========================================================
     World map / structure
     ========================================================= */
  var WORLDS = [
    { id: 'counting',       name: 'Counting Meadow',        icon: '🌼', age: '5–6',  color: '#7ed957', blurb: 'Count, compare and skip-count with the bunnies.', buddy: 'Pip the Bunny 🐰' },
    { id: 'addition',       name: 'Addition Beach',         icon: '🏖️', age: '6–7',  color: '#ffd23f', blurb: 'Collect shells by adding them up.',                buddy: 'Shelly the Crab 🦀' },
    { id: 'subtraction',    name: 'Subtraction Forest',     icon: '🌲', age: '6–8',  color: '#2ec4b6', blurb: 'Help the owls take away and find what is left.',  buddy: 'Hoot the Owl 🦉' },
    { id: 'multiplication', name: 'Multiplication Mountains', icon: '🏔️', age: '7–9', color: '#5aa9e6', blurb: 'Climb peaks with times tables.',                 buddy: 'Yeti Yo 🐻‍❄️' },
    { id: 'division',       name: 'Division Desert',        icon: '🏜️', age: '8–10', color: '#ff9f1c', blurb: 'Share treasure fairly across the dunes.',          buddy: 'Cami the Camel 🐪' },
    { id: 'fractions',      name: 'Fraction Falls',         icon: '🌊', age: '8–11', color: '#9b5de5', blurb: 'Slice pizzas and pies by the waterfall.',          buddy: 'Fin the Otter 🦦' },
    { id: 'time',           name: 'Clock Tower Town',       icon: '🕰️', age: '7–10', color: '#f15bb5', blurb: 'Read the clocks and keep the town on time.',      buddy: 'Tick the Robot 🤖' },
    { id: 'summit',         name: 'Star Summit',            icon: '🌟', age: '9–12', color: '#fee440', blurb: 'Mixed challenges and money problems at the top!', buddy: 'Nova the Star Fox 🦊' }
  ];
  var LEVELS_PER_WORLD = 5;               // level 5 is the boss
  var QUESTIONS_PER_LEVEL = 8;
  var QUESTIONS_PER_BOSS = 10;
  var BOSSES = {
    counting: 'Mumbles the Muddle Mole', addition: 'Captain Crabsum', subtraction: 'The Minus Moth',
    multiplication: 'Avalanche Al', division: 'Sandy the Split Snake', fractions: 'Princess Piecemeal',
    time: 'Count Clockwork', summit: 'The Great Number Dragon'
  };

  function levelInfo(worldId, level) {
    var boss = level === LEVELS_PER_WORLD;
    return { worldId: worldId, level: level, boss: boss, bossName: boss ? BOSSES[worldId] : null,
      total: boss ? QUESTIONS_PER_BOSS : QUESTIONS_PER_LEVEL, hearts: boss ? 3 : null };
  }

  // Build a whole level: array of questions (no exact repeats).
  function buildLevel(worldId, level, seed) {
    var info = levelInfo(worldId, level);
    var rng = makeRng(seed === undefined ? Date.now() : seed);
    var seen = {}, out = [], guard = 0;
    while (out.length < info.total && guard++ < 400) {
      var qq = GEN[worldId](rng, level);
      var vis = qq.visual ? JSON.parse(JSON.stringify(qq.visual)) : null;
      if (vis) delete vis.emoji;                                   // emoji is decoration, not a different question
      var key = qq.prompt.replace(/\p{Extended_Pictographic}/gu, '') + '|' + JSON.stringify(vis) + '|' + (qq.visual ? '' : qq.choices.slice().sort().join(','));
      if (seen[key] && guard < 300) continue;   // small pools (e.g. halves/quarters) may repeat after many tries
      seen[key] = 1;
      // safety: answer must be among choices for choice mode
      if (qq.choices && qq.choices.indexOf(qq.answer) < 0) qq.choices[0] = qq.answer;
      if (!qq.choices || qq.choices.length < 2) qq.mode = 'input';
      qq.id = out.length;
      out.push(qq);
    }
    info.questions = out;
    return info;
  }

  // Stars: 3 = >=90% & no hint, 2 = >=70%, 1 = finished (>=50%), 0 = failed (<50% or boss hearts out)
  function scoreLevel(correct, total, hintsUsed, failed) {
    if (failed) return 0;
    var p = correct / total;
    if (p >= 0.9 && !hintsUsed) return 3;
    if (p >= 0.7) return 2;
    if (p >= 0.5) return 1;
    return 0;
  }

  // Answer checking (tolerant to spaces, leading zeros, "RM", equivalent fractions not accepted on purpose)
  function checkAnswer(question, given) {
    var norm = function (s) {
      s = String(s).trim().toLowerCase().replace(/^rm\s*/, '').replace(/\s*rm$/, '').replace(/\s+/g, '');
      s = s.replace(/^0+(\d)/, '$1').replace(/\/0+(\d)/, '/$1');
      if (/^-?\d+$/.test(s)) s = String(parseInt(s, 10));
      return s;
    };
    return norm(given) === norm(question.answer);
  }

  /* =========================================================
     Progress (localStorage)
     ========================================================= */
  var KEY = 'mj-progress-v1';
  function blankProgress() {
    return { stars: {}, coins: 0, stickers: [], streakBest: 0, player: { name: '', avatar: '🧒' }, sound: true, created: Date.now(),
      race: { vehicle: 'car', best: {} } };
  }
  function loadProgress() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (!raw) return blankProgress();
      var p = JSON.parse(raw), b = blankProgress();
      if (!p || typeof p !== 'object') return b;
      // repair anything missing or the wrong shape (hand-edited / corrupt storage)
      if (!p.stars || typeof p.stars !== 'object' || Array.isArray(p.stars)) p.stars = {};
      for (var sk in p.stars) { var sv = Math.round(Number(p.stars[sk])); if (sv >= 1 && sv <= 3) p.stars[sk] = sv; else delete p.stars[sk]; }
      p.coins = Math.max(0, Math.floor(Number(p.coins)) || 0);
      p.stickers = Array.isArray(p.stickers) ? p.stickers.filter(function (x) { return typeof x === 'string'; }) : [];
      p.streakBest = Math.max(0, Math.floor(Number(p.streakBest)) || 0);
      if (!p.player || typeof p.player !== 'object') p.player = b.player;
      p.player = { name: String(p.player.name || '').slice(0, 24), avatar: String(p.player.avatar || b.player.avatar).slice(0, 8) };
      p.sound = p.sound !== false;
      if (!p.race || typeof p.race !== 'object' || Array.isArray(p.race)) p.race = { vehicle: 'car', best: {} };
      if (!RACE.vehicles.some(function (v) { return v.id === p.race.vehicle; })) p.race.vehicle = 'car';
      if (!p.race.best || typeof p.race.best !== 'object' || Array.isArray(p.race.best)) p.race.best = {};
      for (var rk in p.race.best) {
        var rb = p.race.best[rk];
        var okWorld = WORLDS.some(function (w) { return w.id === rk; });
        if (!okWorld || !rb || typeof rb !== 'object' || !isFinite(Number(rb.time)) || !(Number(rb.time) > 0) || RACE.medals.indexOf(rb.medal) < 0 || !isFinite(Number(rb.correct)) || rb.correct === null || rb.correct === '') delete p.race.best[rk];
        else p.race.best[rk] = { time: Number(rb.time), medal: rb.medal, correct: Math.min(RACE.gates, Math.max(0, Math.floor(Number(rb.correct)))) };
      }
      for (var k in b) if (!(k in p)) p[k] = b[k];
      return p;
    } catch (e) { return blankProgress(); }
  }
  function saveProgress(p) {
    try { root.localStorage && root.localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {}
  }
  function resetProgress() {
    try { root.localStorage && root.localStorage.removeItem(KEY); } catch (e) {}
    return blankProgress();
  }
  function starsFor(p, worldId, level) { return p.stars[worldId + ':' + level] || 0; }

  // Unlock rules: world 1 level 1 open; next level opens when previous has >=1 star;
  // a world opens when the previous world's boss has >=1 star.
  function isUnlocked(p, worldId, level) {
    var wi = WORLDS.findIndex(function (w) { return w.id === worldId; });
    if (wi < 0) return false;
    if (level > 1) return starsFor(p, worldId, level - 1) > 0;
    if (wi === 0) return true;
    return starsFor(p, WORLDS[wi - 1].id, LEVELS_PER_WORLD) > 0;
  }

  // Record a result; returns {stars, newBest, coinsEarned, sticker}
  function recordResult(p, worldId, level, stars) {
    var k = worldId + ':' + level, prev = p.stars[k] || 0, res = { stars: stars, newBest: stars > prev, coinsEarned: 0, sticker: null };
    if (stars > prev) {
      res.coinsEarned = (stars - prev) * 10 + (level === LEVELS_PER_WORLD && prev === 0 ? 20 : 0);   // boss bonus once
      p.stars[k] = stars;
      p.coins += res.coinsEarned;
    }
    if (level === LEVELS_PER_WORLD && stars > 0) {
      var w = WORLDS.find(function (x) { return x.id === worldId; });
      var stk = w.buddy.split(' ').pop();
      if (p.stickers.indexOf(stk) < 0) { p.stickers.push(stk); res.sticker = stk; }
    }
    saveProgress(p);
    return res;
  }

  function totalStars(p) { var s = 0; for (var k in p.stars) s += p.stars[k]; return s; }
  var MAX_STARS = WORLDS.length * LEVELS_PER_WORLD * 3;

  /* =========================================================
     Turbo Race (bonus mode): steer into the lane with the right answer.
     ========================================================= */
  var RACE = {
    gates: 10,             // answer gates per race
    lanes: 3,
    vehicles: [
      { id: 'car',  name: 'Zoom Car',   emoji: '🏎️' },
      { id: 'bike', name: 'Dash Bike',  emoji: '🏍️' }
    ],
    // power-ups: what the "bonus feature" for right answers is
    bonuses: {
      turbo:  { name: 'Turbo Boost', icon: '🚀', text: 'Right answer: zoom ahead!' },
      shield: { name: 'Star Shield', icon: '🛡️', text: '3 in a row: the next wrong gate will not slow you down.', streak: 3 },
      magnet: { name: 'Coin Magnet', icon: '🧲', text: '5 in a row: right gates give double coins.', streak: 5 }
    },
    medals: ['gold', 'silver', 'bronze', 'finish'],
    coinPerGate: 2
  };
  // Visuals small enough to show above the road (counting objects/arrays are not).
  var RACE_VISUALS = { clock: 1, pie: 1, pie2: 0, numberline: 1 };

  function raceUnlocked(p, worldId) { return isUnlocked(p, worldId, 2); }   // after earning a star on level 1

  // Level used for a world's race: the highest unlocked non-boss level (min 1, max 4).
  function raceLevel(p, worldId) {
    var lv = 1;   // highest level the child has already passed (min 1, never the boss level)
    for (var l = 2; l < LEVELS_PER_WORLD; l++) if (starsFor(p, worldId, l) > 0) lv = l;
    return lv;
  }

  // Build a race: gates with exactly 3 options (one per lane) and short prompts.
  function buildRace(worldId, level, seed) {
    var rng = makeRng(seed === undefined ? Date.now() : seed), gates = [], seen = {}, guard = 0;
    while (gates.length < RACE.gates && guard++ < 1500) {
      // lean on the next level up when a low level is mostly picture-counting
      var lv = Math.min(LEVELS_PER_WORLD - 1, Math.max(worldId === 'summit' ? Math.max(1, level - 1) : level, worldId === 'counting' ? 3 : (worldId === 'addition' || worldId === 'subtraction') ? 2 : 1));   // tiny pools would repeat
      var qq = GEN[worldId](rng, lv);
      if (qq.visual && !RACE_VISUALS[qq.visual.type]) {
        if (/^How many .* count\?$/.test(qq.prompt)) continue;   // needs the picture to make sense
        qq.visual = null;                                        // sums/sharing read fine without the picture
      }
      if (!qq.choices || qq.choices.length < 3 || qq.prompt.length > 90) continue;
      var key = qq.prompt.replace(/\p{Extended_Pictographic}/gu, '') + JSON.stringify(qq.visual);   // emoji is decoration
      if (seen[key] && guard < 1200) continue;
      seen[key] = 1;
      var wrong = rng.shuffle(qq.choices.filter(function (c) { return c !== qq.answer; })).slice(0, RACE.lanes - 1);
      var opts = rng.shuffle([qq.answer].concat(wrong));
      gates.push({ id: gates.length, prompt: qq.prompt, visual: qq.visual, answer: qq.answer, lanes: opts,
        correctLane: opts.indexOf(qq.answer), explain: qq.explain });
    }
    return { worldId: worldId, level: level, gates: gates, total: gates.length };
  }

  // Medal from accuracy (time is shown for fun/personal best, but never punishes slow readers).
  function scoreRace(correct, total) {
    var pct = total ? correct / total : 0;
    var medal = pct >= 0.9 ? 'gold' : pct >= 0.7 ? 'silver' : pct >= 0.5 ? 'bronze' : 'finish';
    return { medal: medal, pct: pct };
  }

  // coinsFromGates = coins collected in the race (magnet doubles are counted by the UI).
  // Returns {medal, coinsEarned, newBestTime, newBestMedal}.
  function recordRace(p, worldId, correct, total, timeSec, coinsFromGates) {
    var sc = scoreRace(correct, total), prev = p.race.best[worldId];
    var t = Math.max(0.1, Math.round((Number(timeSec) || 0) * 10) / 10);
    var rank = function (m) { return RACE.medals.indexOf(m); };
    var res = { medal: sc.medal, coinsEarned: Math.max(0, Math.min(Math.floor(coinsFromGates) || 0, total * RACE.coinPerGate * 2)),
      newBestTime: false, newBestMedal: false };
    var better = !prev || rank(sc.medal) < rank(prev.medal) ||
      (sc.medal === prev.medal && (correct > prev.correct || (correct === prev.correct && t < prev.time)));
    if (better) {
      res.newBestMedal = !prev || rank(sc.medal) < rank(prev.medal);
      res.newBestTime = !prev || t < prev.time;
      p.race.best[worldId] = { time: t, medal: sc.medal, correct: correct };
    }
    if (sc.medal === 'gold' && (!prev || prev.medal !== 'gold')) res.coinsEarned += 15;   // first gold bonus
    p.coins += res.coinsEarned;
    saveProgress(p);
    return res;
  }

  var MJ = {
    WORLDS: WORLDS, BOSSES: BOSSES, LEVELS_PER_WORLD: LEVELS_PER_WORLD, MAX_STARS: MAX_STARS,
    makeRng: makeRng, generators: GEN, levelInfo: levelInfo, buildLevel: buildLevel,
    scoreLevel: scoreLevel, checkAnswer: checkAnswer,
    loadProgress: loadProgress, saveProgress: saveProgress, resetProgress: resetProgress,
    starsFor: starsFor, isUnlocked: isUnlocked, recordResult: recordResult, totalStars: totalStars,
    RACE: RACE, raceUnlocked: raceUnlocked, raceLevel: raceLevel, buildRace: buildRace, scoreRace: scoreRace, recordRace: recordRace
  };
  root.MJ = MJ;
  if (typeof module !== 'undefined' && module.exports) module.exports = MJ;
})(typeof window !== 'undefined' ? window : globalThis);

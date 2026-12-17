/*!
 * LQ Calculator – BED and EQD2 from the linear-quadratic model
 *
 *   BED  = D × (1 + d / (α/β))        D  total dose in Gy
 *   EQD2 = BED / (1 + 2 / (α/β))      d  dose per fraction in Gy
 *
 * Totals add the BED of every schedule that is switched on and convert the
 * sum to EQD2. Two α/β ratios are worked out side by side.
 * Overall treatment time and recovery are not modelled.
 */
(function (global) {
  'use strict';

  var SCHEDULES = 4;            // at most
  var ALWAYS_SHOWN = 2;         // the first two are always on the page
  var PANELS = ['a', 'b'];      // the two α/β fields
  var DEFAULT_RATIOS = [10, 3];

  /* ================================================================ model */

  function bed(totalDose, dosePerFraction, alphaBeta) {
    return totalDose * (1 + dosePerFraction / alphaBeta);
  }

  function eqd2(bedValue, alphaBeta) {
    return bedValue / (1 + 2 / alphaBeta);
  }

  /** Reads a typed number. Accepts "7.25", "7,25", ".5" and "30". */
  function parseNumber(text) {
    var s = String(text == null ? '' : text).trim().replace(',', '.');
    if (s === '') return { empty: true, ok: false, zero: false, malformed: false, value: null };
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return { empty: false, ok: false, zero: false, malformed: true, value: null };
    var value = parseFloat(s);
    return { empty: false, ok: isFinite(value) && value > 0, zero: value === 0, malformed: false, value: value };
  }

  /**
   * One schedule as it sits on the page: the three texts of n × d = D, the
   * dose field that leads ("d" or "D") and the fields the calculator filled in.
   */
  function newSchedule(shown) {
    return { text: { n: '', d: '', D: '' }, lead: 'd', auto: { d: false, D: false }, on: true, shown: !!shown };
  }

  /**
   * Works out one schedule. The leading dose field counts as typed; the other
   * one follows from it and the number of fractions, at full precision.
   */
  function solve(schedule) {
    var lead = schedule.lead === 'D' ? 'D' : 'd';
    var follower = lead === 'd' ? 'D' : 'd';
    var n = parseNumber(schedule.text.n);
    var typed = parseNumber(schedule.text[lead]);
    var other = parseNumber(schedule.auto[follower] ? '' : schedule.text[follower]);
    var fractions = n.ok && Number.isInteger(n.value) ? n.value : null;

    var calculated = null;
    if (fractions !== null && typed.ok) {
      calculated = lead === 'd' ? fractions * typed.value : typed.value / fractions;
    }

    var typedValue = typed.ok ? typed.value : null;
    var invalid = { n: !n.empty && fractions === null, d: false, D: false };
    invalid[lead] = typed.malformed;
    invalid[follower] = calculated === null && other.malformed;

    var blank = n.empty && typed.empty && other.empty;
    var issue = '';
    if (invalid.n) issue = 'Fractions must be a whole number above 0.';
    else if (invalid.d || invalid.D) issue = 'Doses must be numbers above 0.';
    else if (!blank && n.empty) issue = 'Add the number of fractions.';
    else if (!blank && !typed.ok) issue = 'Add a dose.';

    var d = lead === 'd' ? typedValue : calculated;
    var D = lead === 'D' ? typedValue : calculated;
    return {
      fractions: fractions, d: d, D: D,
      lead: lead, follower: follower, calculated: calculated,
      complete: fractions !== null && d !== null && D !== null,
      blank: blank, invalid: invalid, issue: issue
    };
  }

  /** All schedules for one α/β ratio, plus the totals over those that are switched on. */
  function compute(schedules, alphaBeta) {
    var rows = schedules.map(function (schedule) {
      var row = solve(schedule);
      row.bed = row.complete ? bed(row.D, row.d, alphaBeta) : null;
      row.eqd2 = row.complete ? eqd2(row.bed, alphaBeta) : null;
      row.counted = row.complete && schedule.on !== false;
      return row;
    });
    var total = { count: 0, bed: 0, dose: 0, fractions: 0, eqd2: null };
    rows.forEach(function (row) {
      if (!row.counted) return;
      total.count += 1;
      total.bed += row.bed;
      total.dose += row.D;
      total.fractions += row.fractions;
    });
    if (total.count) total.eqd2 = eqd2(total.bed, alphaBeta);
    return { rows: rows, total: total };
  }

  /* ============================================================== numbers */

  /** Rounds half up on the decimal value, ignoring binary noise (40.05, not 40.049999…). */
  function round(value, places) {
    var clean = String(Number(value.toPrecision(12)));
    if (clean.indexOf('e') !== -1) return Number(value.toFixed(places));
    return Number(Math.round(Number(clean + 'e' + places)) + 'e-' + places);
  }

  function trimZeros(text) {
    return text.indexOf('.') === -1 ? text : text.replace(/\.?0+$/, '');
  }

  /** Doses as people write them: 60, 50.4, 40.05. */
  function formatDose(value) {
    return trimZeros(round(value, 2).toFixed(2));
  }

  /** BED and EQD2 with one decimal: 72.0. */
  function formatResult(value) {
    return round(value, 1).toFixed(1);
  }

  function formatRatio(value) {
    return trimZeros(round(value, 2).toFixed(2));
  }

  /** A scale end and a step that give three to five round intervals: 110 → 125 in steps of 25. */
  function niceScale(top) {
    if (!(top > 0)) return { max: 100, step: 20 };
    var rough = top / 5;
    var power = Math.pow(10, Math.floor(Math.log10(rough)));
    var factor = rough / power;
    var base = factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 2.5 ? 2.5 : factor <= 5 ? 5 : 10;
    var step = Number((base * power).toPrecision(6));
    var max = Number((Math.ceil(top / step - 1e-9) * step).toPrecision(6));
    return { max: max, step: step };
  }

  /* ================================================================ state */

  function exampleState() {
    var schedules = [];
    for (var i = 0; i < SCHEDULES; i++) schedules.push(newSchedule(i < ALWAYS_SHOWN));
    schedules[0].text.n = '30';
    schedules[0].text.d = '2';
    return {
      alphaBeta: DEFAULT_RATIOS.slice(),
      abText: DEFAULT_RATIOS.map(String),
      schedules: schedules,
      pristine: true
    };
  }

  /** Takes back a state saved by getState(); anything unexpected is ignored. */
  function restoreState(saved) {
    if (!saved || !Array.isArray(saved.schedules) || !saved.schedules.length) return null;
    var ratios = Array.isArray(saved.alphaBeta) ? saved.alphaBeta.slice(0, PANELS.length) : [saved.alphaBeta];
    while (ratios.length < PANELS.length) ratios.push(DEFAULT_RATIOS[ratios.length]);
    if (!ratios.every(function (ratio) { return typeof ratio === 'number' && isFinite(ratio) && ratio > 0; })) return null;

    var text = function (v) { return typeof v === 'string' ? v.replace(/[^0-9.,]/g, '').slice(0, 8) : ''; };
    var schedules = [];
    for (var i = 0; i < SCHEDULES; i++) {
      var s = saved.schedules[i];
      if (!s) { schedules.push(newSchedule(i < ALWAYS_SHOWN)); continue; }
      var t = s.text || {};
      var a = s.auto || {};
      schedules.push({
        text: { n: text(t.n), d: text(t.d), D: text(t.D) },
        lead: s.lead === 'D' ? 'D' : 'd',
        auto: { d: !!a.d, D: !!a.D },
        on: s.on !== false,
        shown: i < ALWAYS_SHOWN || !!s.shown
      });
    }
    return { alphaBeta: ratios, abText: ratios.map(formatRatio), schedules: schedules, pristine: !!saved.pristine };
  }

  /* ================================================================= page */

  function start(saved) {
    var doc = global.document;
    var state = restoreState(saved) || exampleState();
    var firstPaint = true;

    function make(tag, className, text) {
      var el = doc.createElement(tag);
      if (className) el.className = className;
      if (text != null) el.textContent = text;
      return el;
    }

    function all(selector, root) {
      return Array.prototype.slice.call((root || doc).querySelectorAll(selector));
    }

    /* ---- the other schedules are copies of the first one ---- */
    var firstArticle = doc.querySelector('.schedule[data-schedule="1"]');
    var articles = [firstArticle];
    for (var number = 2; number <= SCHEDULES; number++) {
      var copy = firstArticle.cloneNode(true);
      renumber(copy, number);
      articles[articles.length - 1].after(copy);
      articles.push(copy);
    }

    function renumber(article, number) {
      var swap = function (value) { return value.replace(/1$/, String(number)); };
      article.setAttribute('data-schedule', String(number));
      all('.tag', article).forEach(function (el) { el.remove(); });
      all('[id]', article).forEach(function (el) { el.id = swap(el.id); });
      all('label[for]', article).forEach(function (el) { el.htmlFor = swap(el.htmlFor); });
      ['aria-describedby', 'aria-labelledby'].forEach(function (name) {
        [article].concat(all('[' + name + ']', article)).forEach(function (el) {
          if (el.hasAttribute(name)) el.setAttribute(name, el.getAttribute(name).split(' ').map(swap).join(' '));
        });
      });
      all('[data-schedule]', article).forEach(function (el) { el.setAttribute('data-schedule', String(number)); });
      article.querySelector('h3').textContent = 'Schedule ' + number;
      article.querySelector('.remove-schedule').hidden = number <= ALWAYS_SHOWN;
    }

    var views = articles.map(function (el, index) {
      var id = index + 1;
      return {
        el: el,
        n: el.querySelector('.num-n'),
        d: el.querySelector('.num-d'),
        D: el.querySelector('.num-D'),
        on: el.querySelector('.schedule-active'),
        note: el.querySelector('.note'),
        nKeys: all('.fraction-btn', el),
        dKeys: all('.dose-per-fraction-btn', el),
        out: PANELS.map(function (key) {
          return { eqd2: doc.getElementById('eqd2-' + key + '-' + id), bed: doc.getElementById('bed-' + key + '-' + id) };
        })
      };
    });

    var panels = PANELS.map(function (key) {
      return {
        key: key,
        el: doc.getElementById('panel-' + key),
        input: doc.getElementById('alpha-beta-' + key),
        presets: all('.preset-btn[data-panel="' + key + '"]'),
        eqd2: doc.getElementById('total-eqd2-' + key),
        bed: doc.getElementById('total-bed-' + key),
        now: all('.ab-now-' + key),
        mirrors: { eqd2: all('[data-mirror="total-eqd2-' + key + '"]'), bed: all('[data-mirror="total-bed-' + key + '"]') }
      };
    });

    var addButton = doc.getElementById('add-schedule');
    var exampleTag = doc.getElementById('example-tag');
    var summary = doc.getElementById('sr-summary');
    var dock = doc.querySelector('.dock');
    var totalDose = doc.getElementById('total-dose');
    var totalFractions = doc.getElementById('total-fractions');
    var fractionWord = doc.getElementById('fraction-word');

    /* ---- dose scale: EQD2 at both ratios and the physical dose on one axis ---- */
    var scale = { host: doc.getElementById('scale'), axis: doc.querySelector('#scale .axis'), bars: {} };
    all('.bar', scale.host).forEach(function (bar) {
      var name = bar.getAttribute('data-bar');
      scale.bars[name] = [];
      for (var i = 1; i <= SCHEDULES; i++) {
        var segment = make('span', 'seg seg-' + i, name === 'phys' ? null : String(i));
        bar.appendChild(segment);
        scale.bars[name].push(segment);
      }
    });

    function drawScale(results) {
      var total = results[0].total;
      var top = 0;
      if (total.count) top = Math.max.apply(null, results.map(function (r) { return r.total.eqd2; }).concat(total.dose));
      var nice = niceScale(top);
      results[0].rows.forEach(function (row, i) {
        PANELS.forEach(function (key, p) {
          var share = row.counted ? results[p].rows[i].eqd2 / nice.max * 100 : 0;
          scale.bars[key][i].style.width = share + '%';
          scale.bars[key][i].classList.toggle('is-slim', share < 7);
        });
        scale.bars.phys[i].style.width = (row.counted ? row.D / nice.max * 100 : 0) + '%';
      });
      var steps = Math.round(nice.max / nice.step);
      scale.axis.textContent = '';
      for (var k = 0; k <= steps * 2; k++) {
        var major = k % 2 === 0;
        var tick = make('span', major ? 'tick' : 'tick tick-minor');
        tick.style.left = (k / (steps * 2) * 100) + '%';
        if (major) tick.appendChild(make('b', null, formatDose(k / 2 * nice.step) + (k === steps * 2 ? ' Gy' : '')));
        scale.axis.appendChild(tick);
      }
    }

    /* ---- helpers ---- */

    // an input is as wide as its number; an empty one stays wide enough to look like a blank
    function fit(input, blank) {
      var units = 0;
      for (var i = 0; i < input.value.length; i++) units += /[.,]/.test(input.value[i]) ? 0.5 : 1;
      input.style.width = ((units || blank) + 0.2) + 'ch';
    }

    function flash(input) {
      if (firstPaint) return;
      input.classList.remove('is-fresh');
      void input.offsetWidth;
      input.classList.add('is-fresh');
    }

    function touch() {
      state.pristine = false;
    }

    function scheduleIndex(node) {
      var article = node.closest('.schedule');
      return article ? Number(article.getAttribute('data-schedule')) - 1 : -1;
    }

    function panelIndex(node) {
      return PANELS.indexOf(node.getAttribute('data-panel'));
    }

    var summaryTimer = null;
    function announce(results) {
      if (!summary) return;
      global.clearTimeout(summaryTimer);
      summaryTimer = global.setTimeout(function () {
        summary.textContent = results[0].total.count
          ? results.map(function (result, p) {
              return 'Total EQD2 ' + formatResult(result.total.eqd2) + ' gray and total BED ' + formatResult(result.total.bed) +
                ' gray at alpha beta ' + formatRatio(state.alphaBeta[p]);
            }).join('. ') + '.'
          : 'No schedule is in the total yet.';
      }, 700);
    }

    /* ---- drawing the page from the state ---- */
    function render() {
      var results = state.alphaBeta.map(function (ratio) { return compute(state.schedules, ratio); });

      results[0].rows.forEach(function (row, i) {
        var schedule = state.schedules[i];
        var view = views[i];
        var follower = row.follower;

        if (row.calculated !== null) {
          schedule.auto[follower] = true;
          schedule.text[follower] = formatDose(row.calculated);
        } else if (schedule.auto[follower]) {
          schedule.text[follower] = '';
        }

        ['n', 'd', 'D'].forEach(function (key) {
          var input = view[key];
          if (input.value !== schedule.text[key]) {
            input.value = schedule.text[key];
            if (key === follower) flash(input);
          }
          if (key !== 'n') input.classList.toggle('is-calculated', schedule.auto[key] && schedule.text[key] !== '');
          if (row.invalid[key]) input.setAttribute('aria-invalid', 'true');
          else input.removeAttribute('aria-invalid');
          fit(input, key === 'D' ? 2.5 : 2);
        });

        view.out.forEach(function (out, p) {
          var own = results[p].rows[i];
          out.eqd2.textContent = own.complete ? formatResult(own.eqd2) : '–';
          out.bed.textContent = own.complete ? formatResult(own.bed) : '–';
        });
        view.note.textContent = row.issue || (row.complete && !schedule.on ? 'Not in the total.' : '');
        view.note.classList.toggle('is-problem', row.invalid.n || row.invalid.d || row.invalid.D);
        view.on.checked = schedule.on;
        view.el.classList.toggle('is-off', !schedule.on);
        view.el.classList.toggle('is-complete', row.complete);
        view.el.hidden = !schedule.shown;

        view.nKeys.forEach(function (key) {
          key.setAttribute('aria-pressed', String(row.fractions === Number(key.getAttribute('data-fractions'))));
        });
        view.dKeys.forEach(function (key) {
          var same = row.d !== null && Math.abs(row.d - Number(key.getAttribute('data-dose'))) < 1e-9;
          key.setAttribute('aria-pressed', String(same));
        });
      });

      var has = results[0].total.count > 0;
      panels.forEach(function (panel, p) {
        var total = results[p].total;
        var eqd2Text = has ? formatResult(total.eqd2) : '–';
        var bedText = has ? formatResult(total.bed) : '–';
        var ratio = formatRatio(state.alphaBeta[p]);
        panel.eqd2.textContent = eqd2Text;
        panel.bed.textContent = bedText;
        panel.mirrors.eqd2.forEach(function (el) { el.textContent = eqd2Text; });
        panel.mirrors.bed.forEach(function (el) { el.textContent = bedText; });
        panel.now.forEach(function (el) { el.textContent = ratio; });
        panel.presets.forEach(function (button) {
          button.setAttribute('aria-pressed', String(Number(button.getAttribute('data-value')) === state.alphaBeta[p]));
        });
        if (panel.input.value !== state.abText[p]) panel.input.value = state.abText[p];
        fit(panel.input, 2);
      });

      totalDose.textContent = has ? formatDose(results[0].total.dose) : '–';
      totalFractions.textContent = has ? String(results[0].total.fractions) : '–';
      fractionWord.textContent = results[0].total.fractions === 1 ? 'fraction' : 'fractions';
      doc.documentElement.classList.toggle('has-no-total', !has);

      addButton.parentNode.hidden = state.schedules.every(function (s) { return s.shown; });
      if (exampleTag) exampleTag.hidden = !state.pristine;

      drawScale(results);
      announce(results);
      firstPaint = false;
    }

    function setAlphaBeta(p, value) {
      state.alphaBeta[p] = value;
      state.abText[p] = formatRatio(value);
      panels[p].input.removeAttribute('aria-invalid');
      touch();
      render();
    }

    /* ---- typing ---- */
    doc.addEventListener('input', function (event) {
      var input = event.target;
      if (!input.classList) return;
      var isNumber = input.classList.contains('num');
      var isRatio = input.classList.contains('ab-input');
      if (!isNumber && !isRatio) return;

      var clean = input.value.replace(/[^0-9.,]/g, '');
      if (clean !== input.value) input.value = clean;

      if (isNumber) {
        var schedule = state.schedules[scheduleIndex(input)];
        var key = input.classList.contains('num-n') ? 'n' : input.classList.contains('num-d') ? 'd' : 'D';
        schedule.text[key] = clean;
        if (key !== 'n') {
          schedule.lead = key;
          schedule.auto[key] = false;
        }
      } else {
        var p = panelIndex(input);
        var ratio = parseNumber(clean);
        state.abText[p] = clean;
        if (ratio.ok) state.alphaBeta[p] = ratio.value;
        if (ratio.malformed) input.setAttribute('aria-invalid', 'true');
        else input.removeAttribute('aria-invalid');
      }
      touch();
      render();
    });

    doc.addEventListener('focusout', function (event) {
      var input = event.target;
      if (!input.classList) return;
      if (input.classList.contains('ab-input')) {
        // an empty or unreadable entry falls back to the ratio that is in use
        var p = panelIndex(input);
        global.setTimeout(function () {
          if (doc.activeElement === input) return;
          state.abText[p] = formatRatio(state.alphaBeta[p]);
          input.removeAttribute('aria-invalid');
          render();
        }, 0);
        return;
      }
      if (input.classList.contains('num') && !input.classList.contains('num-n')) {
        // a dose field left empty hands the lead back to the other dose field
        var schedule = state.schedules[scheduleIndex(input)];
        var key = input.classList.contains('num-d') ? 'd' : 'D';
        var other = key === 'd' ? 'D' : 'd';
        if (schedule.lead === key && parseNumber(schedule.text[key]).empty &&
            !schedule.auto[other] && parseNumber(schedule.text[other]).ok) {
          schedule.lead = other;
          schedule.auto[key] = true;
          render();
        }
      }
    });

    doc.addEventListener('focusin', function (event) {
      var input = event.target;
      if (input.classList && (input.classList.contains('num') || input.classList.contains('ab-input'))) {
        global.requestAnimationFrame(function () {
          if (doc.activeElement === input) { try { input.select(); } catch (error) { /* not selectable */ } }
        });
      }
    });

    /* ---- buttons ---- */
    doc.addEventListener('click', function (event) {
      var target = event.target;
      var line = target.closest && target.closest('.dock-line');
      if (line) {
        // the docked summary leads to its α/β field
        var goal = doc.getElementById(line.getAttribute('data-goto'));
        if (goal) goal.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }

      var button = target.closest && target.closest('button');
      if (!button) return;
      var i = scheduleIndex(button);
      var schedule = i >= 0 ? state.schedules[i] : null;

      if (button.classList.contains('fraction-btn')) {
        schedule.text.n = button.getAttribute('data-fractions');
      } else if (button.classList.contains('dose-per-fraction-btn')) {
        schedule.text.d = button.getAttribute('data-dose');
        schedule.lead = 'd';
        schedule.auto.d = false;
      } else if (button.classList.contains('preset-btn')) {
        setAlphaBeta(panelIndex(button), Number(button.getAttribute('data-value')));
        return;
      } else if (button.classList.contains('remove-schedule')) {
        if (i < ALWAYS_SHOWN) return;
        state.schedules[i] = newSchedule(false);
        touch();
        render();
        addButton.focus();
        return;
      } else if (button === addButton) {
        var next = state.schedules.findIndex(function (s) { return !s.shown; });
        if (next < 0) return;
        state.schedules[next] = newSchedule(true);
        touch();
        render();
        views[next].n.focus();
        return;
      } else if (button.id === 'clear-all') {
        state.schedules = state.schedules.map(function (s, index) { return newSchedule(index < ALWAYS_SHOWN); });
        touch();
        render();
        views[0].n.focus();
        return;
      } else {
        return;
      }
      touch();
      render();
    });

    doc.addEventListener('change', function (event) {
      var box = event.target;
      if (!box.classList || !box.classList.contains('schedule-active')) return;
      state.schedules[scheduleIndex(box)].on = box.checked;
      touch();
      render();
    });

    doc.addEventListener('keydown', function (event) {
      var target = event.target;
      if (event.key === 'Enter' && target.classList &&
          (target.classList.contains('num') || target.classList.contains('ab-input'))) {
        target.blur();
        return;
      }
      // Ctrl/Cmd + 1 … 4 switch a schedule in or out of the total
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && /^[1-9]$/.test(event.key)) {
        var schedule = state.schedules[Number(event.key) - 1];
        if (schedule && schedule.shown) {
          event.preventDefault();
          schedule.on = !schedule.on;
          touch();
          render();
        }
      }
    });

    /* ---- room for the docked summary on small screens ---- */
    function reserveDock() {
      var docked = dock && global.getComputedStyle(dock).display !== 'none';
      doc.documentElement.style.setProperty('--dock-h', docked ? dock.offsetHeight + 'px' : '0px');
    }
    if (dock && global.ResizeObserver) new global.ResizeObserver(reserveDock).observe(dock);
    global.addEventListener('resize', reserveDock);

    render();
    reserveDock();
    doc.documentElement.classList.add('is-ready');

    return {
      getState: function () {
        return {
          v: 2,
          alphaBeta: state.alphaBeta.slice(),
          pristine: state.pristine,
          schedules: state.schedules.map(function (s) {
            return { text: { n: s.text.n, d: s.text.d, D: s.text.D }, lead: s.lead, auto: { d: s.auto.d, D: s.auto.D }, on: s.on, shown: s.shown };
          })
        };
      },
      render: render
    };
  }

  var api = {
    bed: bed, eqd2: eqd2, parseNumber: parseNumber, newSchedule: newSchedule, solve: solve, compute: compute,
    round: round, formatDose: formatDose, formatResult: formatResult, formatRatio: formatRatio, niceScale: niceScale,
    exampleState: exampleState, restoreState: restoreState, start: start
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  global.LQ = api;

  /* boot:start */
  if (global.document) {
    var boot = function () { api.app = start(); };
    if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
  /* boot:end */

  /* pwa:start */
  if (global.navigator && 'serviceWorker' in global.navigator && /^https?:$/.test(global.location.protocol)) {
    global.addEventListener('load', function () {
      global.navigator.serviceWorker.register('sw.js').catch(function () { /* offline use is optional */ });
    });
  }
  /* pwa:end */
})(typeof window !== 'undefined' ? window : globalThis);

/* Enhancements: scroll reveals, career timeline, animated disclosures, dialog motion origin,
   the verification-checks animation, and the current-section nav indicator.
   Everything here is progressive: remove this file and the page still works. */
(function () {
  'use strict';
  var inRussian = document.documentElement.lang === 'ru';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // CSS owns the motion; one observer only marks content as it enters view.
  (function scrollReveals() {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
    var items = document.querySelectorAll('[data-reveal]');
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -32px 0px' });
    items.forEach(function (item) {
      observer.observe(item);
      item.classList.add('reveal-ready');
    });
    function showAll() {
      observer.disconnect();
      items.forEach(function (item) { item.classList.add('is-revealed'); });
    }
    if (typeof reduceMotion.addEventListener === 'function') {
      reduceMotion.addEventListener('change', function () { if (reduceMotion.matches) showAll(); });
    }
    window.addEventListener('beforeprint', showAll);
  })();

  /* ------------------------------------------------------------------ */
  /* 1. Career timeline, built from data-timeline articles              */
  /* ------------------------------------------------------------------ */
  (function timeline() {
    var host = document.querySelector('.timeline-svg');
    var entries = Array.prototype.slice.call(document.querySelectorAll('[data-timeline]'));
    if (!host || !entries.length) return;

    var now = new Date();
    function toMonths(v, endOfPeriod) {
      if (v === 'present') return now.getFullYear() * 12 + now.getMonth();
      var p = v.split('-');
      // Year-only dates bound the chart; they are never presented as exact months.
      return parseInt(p[0], 10) * 12 + (p.length === 1 ? (endOfPeriod ? 11 : 0) : parseInt(p[1], 10) - 1);
    }
    var items = entries.map(function (el) {
      return {
        el: el,
        id: el.id,
        label: el.dataset.label,
        start: toMonths(el.dataset.start),
        end: toMonths(el.dataset.end, true),
        kind: el.dataset.kind,
        date: el.querySelector('.entry-details').dataset.date,
        approximate: /^\d{4}$/.test(el.dataset.start) || /^\d{4}$/.test(el.dataset.end),
        present: el.dataset.end === 'present'
      };
    }).filter(function (i) { return i.end >= i.start; });
    if (!items.length) return;

    var minM = Math.min.apply(null, items.map(function (i) { return i.start; }));
    var maxM = Math.max.apply(null, items.map(function (i) { return i.end; }));
    var firstYear = Math.floor(minM / 12);
    var lastYear = Math.floor(maxM / 12) + 1;
    minM = firstYear * 12; maxM = lastYear * 12;

    var W = 1200, padL = 8, padR = 8, barH = 26, gap = 8, top = 10, axisH = 34;
    var span = maxM - minM;
    function x(m) { return padL + (m - minM) / span * (W - padL - padR); }
    var pxPerMonth = (W - padL - padR) / span;
    var CH = 6.4, PAD = 10; // rough label metrics at 13px
    function width(txt) { return txt.length * CH + PAD; }

    // Greedy lane assignment: longest first, then earliest, so long bars sit on top.
    // A bar's footprint includes the room its label needs, so labels never collide.
    items.sort(function (a, b) { return (b.end - b.start) - (a.end - a.start) || a.start - b.start; });
    items.forEach(function (it) {
      it.foot = Math.max(it.end, it.start + Math.ceil((width(it.label) + 8) / pxPerMonth));
    });
    var lanes = [];
    items.forEach(function (it) {
      var lane = 0;
      while (lanes[lane] && lanes[lane].some(function (o) { return !(it.foot < o.start - 1 || it.start > o.foot + 1); })) lane++;
      (lanes[lane] = lanes[lane] || []).push(it);
      it.lane = lane;
    });
    var H = top + lanes.length * (barH + gap) + axisH;
    var svgNS = 'http://www.w3.org/2000/svg';
    function mk(tag, attrs, text) {
      var el = document.createElementNS(svgNS, tag);
      Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
      if (text != null) el.textContent = text;
      return el;
    }
    host.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

    // Year grid + labels
    for (var y = firstYear; y <= lastYear; y++) {
      var gx = x(y * 12);
      host.appendChild(mk('line', { x1: gx, x2: gx, y1: 0, y2: H - axisH + 8, 'class': 'tl-grid' }));
      if (y < lastYear) host.appendChild(mk('text', { x: gx + 4, y: H - 10, 'class': 'tl-year' + ((y - firstYear) % 2 ? ' tl-year-odd' : '') }, String(y)));
    }
    // "now" marker
    var nx = x(toMonths('present'));
    host.appendChild(mk('line', { x1: nx, x2: nx, y1: 0, y2: H - axisH + 8, 'class': 'tl-nowline' }));

    // Bars
    var barsById = {};
    items.forEach(function (it) {
      var bx = x(it.start), bw = Math.max(x(it.end + 1) - bx, 6), by = top + it.lane * (barH + gap);
      var approximate = inRussian ? ', приблизительно' : ', approximate';
      var action = inRussian ? '. Перейти к описанию.' : '. Go to entry.';
      var description = it.label + ', ' + it.date + (it.approximate ? approximate : '') + action;
      var g = mk('a', {
        'class': 'tl-bar tl-' + it.kind,
        href: '#' + it.id, tabindex: 0,
        'aria-label': description,
        'data-timeline-link': it.id
      });
      g.appendChild(mk('rect', { x: bx, y: by, width: bw, height: barH, rx: 3 }));

      // Label placement: inside if it fits; otherwise outside, right then left; otherwise a short inside label.
      var lane = lanes[it.lane];
      var nextStart = Math.min.apply(null, lane.filter(function (o) { return o.start > it.end; }).map(function (o) { return x(o.start); }).concat([W - padR]));
      var prevEnd = Math.max.apply(null, lane.filter(function (o) { return o.end < it.start; }).map(function (o) { return x(o.end + 1); }).concat([padL]));
      var roomR = nextStart - (bx + bw) - 6, roomL = bx - prevEnd - 6;
      var short = it.label.split(/[ ,]/)[0];
      var ty = by + barH / 2 + 4.5;
      var hitX1 = bx, hitX2 = bx + bw;
      if (bw >= width(it.label)) {
        g.appendChild(mk('text', { x: bx + 8, y: ty, 'class': 'tl-label' }, it.label));
      } else if (roomR >= width(it.label)) {
        g.appendChild(mk('text', { x: bx + bw + 7, y: ty, 'class': 'tl-label tl-label-out' }, it.label));
        hitX2 = bx + bw + 7 + width(it.label);
      } else if (roomL >= width(it.label)) {
        g.appendChild(mk('text', { x: bx - 7, y: ty, 'class': 'tl-label tl-label-out', 'text-anchor': 'end' }, it.label));
        hitX1 = bx - 7 - width(it.label);
      } else if (roomR >= width(short)) {
        g.appendChild(mk('text', { x: bx + bw + 7, y: ty, 'class': 'tl-label tl-label-out' }, short));
        hitX2 = bx + bw + 7 + width(short);
      } else if (bw >= width(short)) {
        g.appendChild(mk('text', { x: bx + 7, y: ty, 'class': 'tl-label' }, short));
      }
      // One generous, invisible hit area covering the bar and its label
      g.insertBefore(mk('rect', { x: hitX1 - 4, y: by - 3, width: hitX2 - hitX1 + 8, height: barH + 6, 'class': 'tl-hit' }), g.firstChild);
      g.appendChild(mk('title', {}, description));
      host.appendChild(g);
      barsById[it.id] = g;
    });

    // Highlight sync: bar <-> entry
    function setHi(id, on) {
      var bar = barsById[id], el = document.getElementById(id);
      if (bar) bar.classList.toggle('is-hi', on);
      if (el) el.classList.toggle('is-hi', on);
    }
    host.addEventListener('pointerover', function (e) { var b = e.target.closest('.tl-bar'); if (b) setHi(b.dataset.timelineLink, true); });
    host.addEventListener('pointerout', function (e) { var b = e.target.closest('.tl-bar'); if (b) setHi(b.dataset.timelineLink, false); });
    host.addEventListener('focusin', function (e) { var b = e.target.closest('.tl-bar'); if (b) setHi(b.dataset.timelineLink, true); });
    host.addEventListener('focusout', function (e) { var b = e.target.closest('.tl-bar'); if (b) setHi(b.dataset.timelineLink, false); });
    host.addEventListener('keydown', function (e) {
      var b = e.target.closest('.tl-bar'); if (!b) return;
      if (e.key === ' ') { e.preventDefault(); b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }
    });
    host.closest('.timeline').classList.add('has-desktop-timeline');
    // On narrow screens the SVG scrolls horizontally; start at the recent end.
    var scroller = host.closest('.timeline-scroll');
    if (scroller && scroller.scrollWidth > scroller.clientWidth) scroller.scrollLeft = scroller.scrollWidth;
    entries.forEach(function (el) {
      el.addEventListener('pointerenter', function () { setHi(el.id, true); });
      el.addEventListener('pointerleave', function () { setHi(el.id, false); });
    });
  })();

  /* ------------------------------------------------------------------ */
  /* 2. Animated open/close for the two big disclosures                  */
  /* ------------------------------------------------------------------ */
  (function disclosures() {
    var list = document.querySelectorAll('details.earlier-work');
    if (!list.length) return;
    list.forEach(function (d) {
      var summary = d.querySelector(':scope > summary');
      var wrap = d.querySelector(':scope > .disclosure');
      if (!summary || !wrap) return;
      var desiredOpen = d.open;
      var observedOpen = d.open;
      var frame = null, timer = null, finish = null;
      function setNativeOpen(open) { observedOpen = open; d.open = open; }
      function cancelPending() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        if (finish) wrap.removeEventListener('transitionend', finish);
        frame = timer = finish = null;
      }
      function setOpen(open, animate) {
        cancelPending();
        desiredOpen = open;
        if (!animate || reduceMotion.matches) {
          setNativeOpen(open);
          d.classList.toggle('is-open', open);
          return;
        }
        if (open) {
          setNativeOpen(true);
          frame = requestAnimationFrame(function () {
            frame = requestAnimationFrame(function () { if (desiredOpen) d.classList.add('is-open'); });
          });
        } else {
          d.classList.remove('is-open');
          finish = function (event) {
            if (event && (event.target !== wrap || event.propertyName !== 'grid-template-rows')) return;
            cancelPending();
            if (!desiredOpen) setNativeOpen(false);
          };
          wrap.addEventListener('transitionend', finish);
          timer = setTimeout(finish, 600);
        }
      }
      summary.addEventListener('click', function (e) {
        e.preventDefault();
        setOpen(!desiredOpen, true);
      });
      d.addEventListener('reveal-entry', function () { setOpen(true, false); });
      d.addEventListener('toggle', function () {
        // Native changes (including browser printing or fragment navigation) stay usable.
        if (d.open !== observedOpen) setOpen(d.open, false);
      });
      window.addEventListener('beforeprint', function () { setOpen(true, false); });
      window.addEventListener('afterprint', function () { setOpen(d.open, false); });
      setOpen(d.open, false);
      // Apply collapsing styles only after this disclosure is fully initialized.
      d.classList.add('disclosure-enhanced');
    });
  })();

  /* ------------------------------------------------------------------ */
  /* 3. Dialog: open from where the user clicked                          */
  /* ------------------------------------------------------------------ */
  (function dialogOrigin() {
    var dialog = document.getElementById('experience-dialog');
    if (!dialog) return;
    document.addEventListener('pointerdown', function (e) {
      var card = e.target.closest('article.has-details, .entry-details');
      if (!card) return;
      var r = card.getBoundingClientRect();
      var dx = (r.left + r.width / 2) - window.innerWidth / 2;
      var dy = (r.top + r.height / 2) - window.innerHeight / 2;
      dialog.style.setProperty('--from-x', Math.round(dx) + 'px');
      dialog.style.setProperty('--from-y', Math.round(dy) + 'px');
    }, true);
    // Keyboard-opened dialogs start from the centre
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { dialog.style.setProperty('--from-x', '0px'); dialog.style.setProperty('--from-y', '0px'); }
    }, true);
  })();

  /* ------------------------------------------------------------------ */
  /* 4. The verification checks, run once when scrolled into view        */
  /* ------------------------------------------------------------------ */
  (function checks() {
    var root = document.querySelector('.checks');
    if (!root) return;
    var steps = Array.prototype.slice.call(root.querySelectorAll('.check'));
    var change = root.querySelector('.checks-change');
    var msg = root.querySelector('.checks-message');
    var replay = root.querySelector('.checks-replay');
    var initialChange = change.textContent;
    var checkStatus = inRussian ? {
      shipped: 'Выпущено',
      fixed: 'ошибка в сценарии Playwright исправлена.',
      failed: 'Проверка в Playwright выявила ошибку',
      sentBack: 'результат проверки передан агенту.',
      fixing: 'Агент исправляет ошибку',
      retry: 'повторяем проверки с того сценария, где возникла ошибка.',
      passed: 'все шесть проверок прошли успешно, одна из них со второй попытки.'
    } : {
      shipped: 'Shipped',
      fixed: 'after one Playwright failure was sent back and fixed.',
      failed: 'Playwright flow failed',
      sentBack: 'sent back to the agent.',
      fixing: 'Agent fixes the change',
      retry: 'checks run again from the failure.',
      passed: 'six checks green, one of them the second time.'
    };
    var timers = [];
    var STEP = 520;

    function clear() {
      timers.forEach(clearTimeout); timers = [];
      steps.forEach(function (s) { s.className = 'check'; });
      root.dataset.state = 'idle';
      change.textContent = initialChange;
      msg.textContent = '';
    }
    function at(t, fn) { timers.push(setTimeout(fn, t)); }
    function pass(i) { steps[i].classList.remove('is-running'); steps[i].classList.add('is-pass'); }
    function run(i) { steps[i].classList.add('is-running'); }

    function play() {
      clear();
      root.dataset.state = 'running';
      if (reduceMotion.matches) {
        steps.forEach(function (s) { s.classList.add('is-pass'); });
        steps[3].classList.add('was-fixed');
        change.textContent = checkStatus.shipped;
        msg.textContent = checkStatus.fixed;
        root.dataset.state = 'done';
        replay.hidden = true;
        return;
      }
      var t = 300;
      // first pass: 0,1,2 pass, 3 fails
      [0, 1, 2].forEach(function (i) {
        at(t, function () { run(i); }); t += STEP;
        at(t, function () { pass(i); });
      });
      at(t, function () { run(3); }); t += STEP + 200;
      at(t, function () {
        steps[3].classList.remove('is-running'); steps[3].classList.add('is-fail');
        change.textContent = checkStatus.failed;
        msg.textContent = checkStatus.sentBack;
        root.dataset.state = 'failed';
      });
      t += 1400;
      at(t, function () {
        steps[3].classList.remove('is-fail'); steps[3].classList.add('was-fixed');
        change.textContent = checkStatus.fixing;
        msg.textContent = checkStatus.retry;
        root.dataset.state = 'running';
      });
      t += 700;
      [3, 4, 5].forEach(function (i) {
        at(t, function () { run(i); }); t += STEP;
        at(t, function () { pass(i); });
      });
      t += 250;
      at(t, function () {
        change.textContent = checkStatus.shipped;
        msg.textContent = checkStatus.passed;
        root.dataset.state = 'done';
        replay.hidden = false;
      });
    }
    replay.addEventListener('click', function () { replay.hidden = true; play(); });

    if ('IntersectionObserver' in window) {
      var seen = false;
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          if (en.isIntersecting && !seen) { seen = true; play(); io.disconnect(); }
        });
      }, { threshold: 0.6 });
      io.observe(root);
    } else {
      play();
    }
  })();

  /* ------------------------------------------------------------------ */
  /* 5. Current-section indicator in the header nav                      */
  /* ------------------------------------------------------------------ */
  (function navIndicator() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.site-header nav a[href^="#"]'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { var t = document.querySelector(a.getAttribute('href')); if (t) map[t.id] = a; });
    var current = null;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) {
          if (current) current.removeAttribute('aria-current');
          current = map[en.target.id];
          if (current) current.setAttribute('aria-current', 'true');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  })();
})();

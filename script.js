/* ==========================================================================
   ROBIN MILANINI — IDENTITÉ V2
   Horizontal timeline on desktop, vertical stack on mobile.
   No dependency, no inline style (the CSP keeps style-src on 'self').
   ========================================================================== */
(() => {
  'use strict';

  const track = document.getElementById('track');
  const stage = document.querySelector('.hero__stage');
  const panels = Array.from(document.querySelectorAll('.panel'));
  const items = Array.from(document.querySelectorAll('.progress__item'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const isWide = () => window.matchMedia('(min-width: 901px)').matches;

  /* ------------------------------------------------------------ utilities */
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  // easeInOutCubic is within a hair of the (0.42, 0, 0.58, 1) curve asked for
  // by the spec, and needs no bezier solver.
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* --------------------------------------------------------- section state */
  // The wide header has room for the full wording; the narrow one keeps a
  // short label so the notice stays on a single line.
  let activeId = 'accueil';

  function visibleRatio() {
    const wide = isWide();
    const start = wide ? track.scrollLeft : window.scrollY;
    const size = wide ? track.clientWidth : window.innerHeight;
    const end = start + size;
    const out = [];
    panels.forEach((panel) => {
      const from = wide ? panel.offsetLeft : panel.offsetTop;
      const to = from + (wide ? panel.offsetWidth : panel.offsetHeight);
      const overlap = Math.min(to, end) - Math.max(from, start);
      out.push({ id: panel.id, ratio: overlap > 0 ? overlap / size : 0, from, to });
    });
    return out;
  }

  // Off the home panel the fixed notice turns into a section head: the index
  // and the name of the panel replace the signature, the notice moves right.
  const notice = document.querySelector('.notice');
  const noticeIndex = document.querySelector('.notice__index');
  const noticeLabel = document.querySelector('.notice__label');
  const noticeShort = document.querySelector('.notice__short');

  function paintNotice(id) {
    if (!notice || !noticeIndex || !noticeLabel) return;
    const panel = document.getElementById(id);
    const index = panel ? panel.dataset.index : '';
    const label = panel ? panel.dataset.label : '';
    const section = Boolean(label && id !== 'accueil');
    notice.classList.toggle('notice--section', section);
    /* the last panel prints a stamp instead of a section index */
    notice.classList.toggle('notice--stamp', section && !index);
    if (section) {
      noticeIndex.textContent = index;
      noticeLabel.textContent = label;
      if (noticeShort) {
        noticeShort.textContent = (panel && panel.dataset.notice) || 'Notice RM-01';
      }
    }
  }

  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    items.forEach((item) => {
      const on = item.getAttribute('href') === `#${id}`;
      item.classList.toggle('is-active', on);
      if (on) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    });
    document.body.dataset.section = id;
    paintNotice(id);
  }

  function refresh() {
    const rows = visibleRatio();
    let best = rows[0];
    let tie = false;
    rows.forEach((row) => {
      if (row.ratio > best.ratio + 0.0005) { best = row; tie = false; }
      else if (Math.abs(row.ratio - best.ratio) <= 0.0005 && row.id !== best.id) tie = true;
    });
    // At the very end of the run, contact must win even on a rounding tie.
    const atEnd = isWide()
      ? track.scrollLeft + track.clientWidth >= track.scrollWidth - 2
      : window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (atEnd) best = rows[rows.length - 1];
    else if (tie && best.id !== activeId) best = rows.find((r) => r.id === activeId) || best;
    setActive(best.id);
  }

  /* --------------------------------------------------------------- parallax */
  function paintParallax() {
    if (!stage) return;
    const p = reduceMotion.matches || !isWide() ? 0 : clamp(track.scrollLeft / 300, 0, 1);
    stage.style.setProperty('--progress', p.toFixed(3));
  }

  /* ------------------------------------------------------ pointer parallax */
  // The bricks and the two title lines lean against the cursor: a light lerp
  // keeps the move fluid without touching the frise scroll itself.
  // The home stage and the closing panel both read the pointer: the same two
  // variables drive the bricks of the two sections.
  const pointerTargets = [document.querySelector('.hero'),
    document.querySelector('.panel--contact .panel__inner')].filter(Boolean);
  let aimX = 0, aimY = 0, curX = 0, curY = 0, pointerFrame = null;

  function stepPointer() {
    curX += (aimX - curX) * 0.16;
    curY += (aimY - curY) * 0.16;
    pointerTargets.forEach((el) => {
      el.style.setProperty('--mx', curX.toFixed(3));
      el.style.setProperty('--my', curY.toFixed(3));
    });
    const moving = Math.abs(aimX - curX) > 0.001 || Math.abs(aimY - curY) > 0.001;
    pointerFrame = moving ? requestAnimationFrame(stepPointer) : null;
  }

  function nudgePointer(x, y) {
    aimX = reduceMotion.matches || !isWide() ? 0 : x;
    aimY = reduceMotion.matches || !isWide() ? 0 : y;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(stepPointer);
  }

  window.addEventListener('mousemove', (event) => {
    nudgePointer(
      (event.clientX / window.innerWidth) * 2 - 1,
      (event.clientY / window.innerHeight) * 2 - 1
    );
  }, { passive: true });

  document.addEventListener('mouseleave', () => nudgePointer(0, 0));

  /* ------------------------------------------------------------ section jump */
  let jumpFrame = null;

  function cancelJump() {
    if (jumpFrame) cancelAnimationFrame(jumpFrame);
    jumpFrame = null;
  }

  function jumpTo(panel) {
    cancelJump();
    const duration = reduceMotion.matches ? 0 : 400;
    if (isWide()) {
      const max = track.scrollWidth - track.clientWidth;
      const target = clamp(panel.offsetLeft, 0, max);
      const from = track.scrollLeft;
      const delta = target - from;
      if (duration === 0 || Math.abs(delta) < 2) {
        track.scrollLeft = target;
        return;
      }
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / duration, 0, 1);
        track.scrollLeft = from + delta * easeInOut(t);
        if (t < 1) jumpFrame = requestAnimationFrame(step);
        else jumpFrame = null;
      };
      jumpFrame = requestAnimationFrame(step);
    } else {
      const from = window.scrollY;
      const target = panel.offsetTop;
      if (duration === 0) { window.scrollTo(0, target); return; }
      const start = performance.now();
      const step = (now) => {
        const t = clamp((now - start) / duration, 0, 1);
        window.scrollTo(0, from + (target - from) * easeInOut(t));
        if (t < 1) jumpFrame = requestAnimationFrame(step);
        else jumpFrame = null;
      };
      jumpFrame = requestAnimationFrame(step);
    }
  }

  items.forEach((item) => {
    item.addEventListener('click', (event) => {
      const id = item.getAttribute('href').slice(1);
      const panel = document.getElementById(id);
      if (!panel) return;
      event.preventDefault();
      jumpTo(panel);
      // After an explicit jump the focus goes to the section heading, without
      // scrolling again.
      const heading = panel.querySelector('h1, h2');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
      if (history.replaceState) history.replaceState(null, '', `#${id}`);
    });
  });

  /* --------------------------------------------------- wheel to horizontal */
  const isScrollable = (el) => {
    if (!el || el === track) return false;
    const style = getComputedStyle(el);
    const oy = style.overflowY;
    return (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 4;
  };

  const inFormOrMenu = (el) =>
    !!(el.closest('input, textarea, select, .form, .progress'));

  track.addEventListener('wheel', (event) => {
    if (!isWide()) return;
    if (event.ctrlKey) return;                       // let browser zoom alone
    if (inFormOrMenu(event.target) || isScrollable(event.target)) return;

    const max = track.scrollWidth - track.clientWidth;
    if (max <= 0) return;

    const { deltaX, deltaY } = event;
    // Horizontal dominates: keep the native behaviour, never double-apply it.
    if (Math.abs(deltaX) > Math.abs(deltaY)) return;

    const atStart = track.scrollLeft <= 0 && deltaY < 0;
    const atEnd = track.scrollLeft >= max - 0.5 && deltaY > 0;
    if (atStart || atEnd) return;                    // do not swallow the gesture

    cancelJump();
    track.scrollLeft = track.scrollLeft + deltaY;
    event.preventDefault();
  }, { passive: false });

  // Any free gesture interrupts an ongoing jump, without a snap.
  ['wheel', 'touchstart', 'pointerdown'].forEach((type) => {
    track.addEventListener(type, () => cancelJump(), { passive: true });
  });

  /* ------------------------------------------------------------ listeners */
  track.addEventListener('scroll', () => {
    refresh();
    paintParallax();
  }, { passive: true });

  window.addEventListener('scroll', () => { if (!isWide()) refresh(); }, { passive: true });

  window.addEventListener('resize', () => { refresh(); paintParallax(); nudgePointer(aimX, aimY); });

  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', () => { paintParallax(); nudgePointer(aimX, aimY); });

  /* --------------------------------------------------------- tool marquee */
  const marquee = document.querySelector('.tools__track');
  if (marquee) {
    marquee.innerHTML += marquee.innerHTML;   // two copies => seamless -50% loop
  }

  /* ------------------------------------------------------------- the form */
  const form = document.querySelector('.form');
  if (form) {
    const status = form.querySelector('.form__status');
    const submit = form.querySelector('button[type="submit"]');
    const submitLabel = submit ? submit.innerHTML : '';

    const say = (message, isError) => {
      if (!status) return;
      status.textContent = message;
      status.classList.toggle('is-error', !!isError);
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      if (form.querySelector('[name="_gotcha"]')?.value) {
        say('Merci, message envoyé.');
        form.reset();
        return;
      }

      const invalid = Array.from(form.querySelectorAll('[required]')).find((field) => !field.value.trim());
      if (invalid) {
        say('Un champ obligatoire est vide.', true);
        invalid.focus();
        return;
      }

      const email = form.querySelector('#email');
      if (email && email.validity.typeMismatch) {
        say('Cet e-mail n’a pas l’air valide.', true);
        email.focus();
        return;
      }

      if (submit) {
        submit.disabled = true;
        submit.innerHTML = 'Envoi…';
      }
      say('Envoi en cours…');

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      })
        .then((response) => {
          if (!response.ok) throw new Error('http ' + response.status);
          form.reset();
          say('Message envoyé, merci.');
        })
        .catch(() => {
          say('L’envoi a échoué, réessaie ou écris-moi par e-mail.', true);
        })
        .finally(() => {
          if (submit) {
            submit.disabled = false;
            submit.innerHTML = submitLabel;
          }
        });
    });
  }

  /* ----------------------------------------------------------------- reveal */
  // The charte plays two entrances at once: the copy is uncovered from the
  // bottom with a soft edge, while the plates and the ornaments assemble the way
  // "tout s'emboite" describes it (free pieces, approach, mounted interface).
  // One observer watches the viewport for both families, so the same code drives
  // the horizontal frise and the vertical stack, and every block is unobserved
  // as soon as it has played.
  const revealSelector = [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'dt', 'dd', 'figcaption',
    'blockquote', 'label', 'span', 'strong', 'em',
    '.btn', '.foot-link', '.link', '.trail__next',
  ].join(',');

  // The hero headline is built out of absolute spans: the h1 itself covers the
  // whole stage, so it is the lines that get the wipe, never the wrapper. The
  // decorations and the running marquee keep their own motion.
  const revealSkip = [
    '.hero__title-top', '.hero__title-main', '.hero__title-overlay',
    '.hero__title-clip', '.skip', '.sr-only', '.honeypot', '.tools__track', '.cross',
    '.notice__plus', 'svg', 'input', 'textarea', 'select',
  ].join(',');

  // The plates (cards, modules, strips of the path, form, tool band) travel in;
  // the ornaments (bricks, registration marks, plaques, pictograms) are the
  // loose pieces of the first beat.
  const revealBlockSelector = [
    '.card', '.module', '.soft', '.interest', '.path', '.path__item',
    '.path__thread', '.form', '.tools',
  ].join(',');

  const revealPieceSelector = [
    '.piece', '.mark__brick', '.module__picto', '.path__icon',
    '.interest__icon', '.form__icon',
  ].join(',');

  // querySelectorAll already walks the document in order; this keeps the
  // headline spans, collected apart, in the same queue as the rest.
  const inReadingOrder = (nodes) => nodes.sort((a, b) => {
    const position = a.compareDocumentPosition(b);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  });

  const revealOwnText = (el) => Array.from(el.childNodes)
    .some((node) => node.nodeType === 3 && node.textContent.trim() !== '');

  // The entrance belongs to the panels, never to the fixed chrome. The notice
  // header and the progress menu live outside the track, and stamping them puts
  // a mask on a label that the observer may never clear: a capsule held at
  // max-width: 0 has no area to intersect, and a box lying inside the bottom
  // margin of the root never enters it. The current step would then lose its
  // label and its dot together, which reads as a menu that has gone missing.
  const revealScope = (nodes) => nodes.filter((el) => el.closest('.track'));

  function revealTargets() {
    const picked = revealScope(Array.from(document.querySelectorAll(revealSelector))).filter((el) =>
      !el.classList.contains('hero__title') && !el.closest(revealSkip) && revealOwnText(el));

    // A block never rides inside another one: the outer box owns the wipe, its
    // inline children come along instead of stacking a second mask.
    const owned = new Set(picked);
    const outer = picked.filter((el) => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        if (owned.has(node)) return false;
      }
      return true;
    });

    const headline = ['.hero__title-top', '.hero__title-main', '.hero__title-overlay']
      .map((selector) => document.querySelector(selector))
      .filter(Boolean);

    // The headline spans are absolute children of the h1, so they are collected
    // apart and put back in reading order before the delays are handed out.
    return inReadingOrder(outer.concat(headline));
  }

  const revealInk = ['reveal-text', 'reveal-block', 'reveal-piece'];

  function paintReveal() {
    if (!('IntersectionObserver' in window) || reduceMotion.matches) return;

    const collect = (selector) => inReadingOrder(revealScope(Array.from(document.querySelectorAll(selector))));

    // One entrance per family, one ladder each: the copy wipes in, the plates
    // settle, the ornaments of the charte assemble. The registration marks close
    // the march on their own, so they never eat the ranks of the bricks.
    const families = [
      { nodes: revealTargets(), className: 'reveal-text', step: 40, cap: 7 },
      { nodes: collect(revealBlockSelector), className: 'reveal-block', step: 45, cap: 5 },
      { nodes: collect(revealPieceSelector), className: 'reveal-piece', step: 40, cap: 6 },
      { nodes: collect('.cross'), className: 'reveal-piece', step: 30, cap: 5 },
    ].filter((family) => family.nodes.length);
    if (!families.length) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        entry.target.classList.add('is-revealed');
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -4% 0px' });

    families.forEach((family) => {
      // One delay ladder per panel, so a section cascades instead of popping in
      // as a single block.
      const ranks = new Map();
      family.nodes.forEach((el) => {
        // a node never carries two entrances
        if (revealInk.some((name) => el.classList.contains(name))) return;
        const group = el.closest('.panel') || document.body;
        const rank = ranks.get(group) || 0;
        ranks.set(group, rank + 1);
        el.style.setProperty('--reveal-delay', `${Math.min(rank, family.cap) * family.step}ms`);
        el.classList.add(family.className);
        observer.observe(el);
      });
    });

    // The ivory contour of the headline has to ride with its ink twin.
    const main = document.querySelector('.hero__title-main');
    const overlay = document.querySelector('.hero__title-overlay');
    if (main && overlay) {
      overlay.style.setProperty('--reveal-delay', main.style.getPropertyValue('--reveal-delay'));
    }

    document.addEventListener('animationend', (event) => {
      if (['reveal-text', 'block-reveal', 'piece-reveal', 'brick-reveal'].indexOf(event.animationName) < 0) return;
      event.target.classList.add('is-revealed-done');
    });
  }

  /* ---------------------------------------------------------------- boot */
  document.body.dataset.section = 'accueil';
  refresh();
  paintParallax();
  paintReveal();
})();

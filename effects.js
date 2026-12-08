// Page effects: word-by-word headline, scroll reveals, 3D tilt, magnetic buttons, cursor glow,
// counters, scroll progress, and the F4-F8 keys lighting up when pressed.
(function () {
  if (/[?&]still/.test(location.search)) document.documentElement.classList.add('still');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  // Headline: every word flies in one after another.
  const h1 = document.querySelector('h1.split');
  if (h1) {
    let i = 0;
    [...h1.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement('span');
          s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = part;
          frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        n.classList.add('w'); n.style.setProperty('--i', i++);
      }
    });
  }

  // Changing word in the headline: one word at a time, slides out up and in from below.
  const rot = document.querySelector('.rotator');
  if (rot && !reduce && !/[?&]still/.test(location.search)) {
    const words = rot.dataset.words.split(','), el = rot.firstElementChild; let n = 0;
    setInterval(() => {
      el.classList.add('out');
      setTimeout(() => {
        n = (n + 1) % words.length; el.textContent = words[n];
        el.classList.remove('out'); el.classList.add('pre');
        void el.offsetWidth; el.classList.remove('pre');
      }, 350);
    }, 2600);
  }

  // No copying text or dragging images.
  ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach(t => document.addEventListener(t, e => e.preventDefault()));

  // Scroll reveals.
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // Counters.
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, to = +el.dataset.count, t0 = performance.now(), dur = reduce ? 1 : 1800;
      (function step(now) {
        const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 4)));
        el.textContent = v.toLocaleString('tr-TR');
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }, { threshold: 0.5 });
  document.querySelectorAll('[data-count]').forEach(el => cio.observe(el));

  // Scroll: progress bar, header glass, giant outline word sliding.
  const bar = document.querySelector('.progress'), top = document.querySelector('.top'), big = document.querySelector('.bigword span');
  function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    bar.style.transform = `scaleX(${scrollY / max})`;
    top.classList.toggle('scrolled', scrollY > 40);
    document.documentElement.style.setProperty('--dim', Math.min(0.32, scrollY / innerHeight * 0.4).toFixed(3));
    if (big && !reduce) {
      const r = big.parentElement.getBoundingClientRect();
      big.style.setProperty('--bx', `${(r.top - innerHeight) * 0.6}px`);
    }
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  if (fine && !reduce) {
    // Cursor glow.
    const glow = document.querySelector('.glow-cursor');
    let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() {
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      glow.style.transform = `translate(${gx}px, ${gy}px)`;
      requestAnimationFrame(loop);
    })();

    // 3D tilt with a glare spot that follows the mouse.
    document.querySelectorAll('.tilt').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--ry', `${(x - 0.5) * 7}deg`);
        card.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
        card.style.setProperty('--gx', `${x * 100}%`);
        card.style.setProperty('--gy', `${y * 100}%`);
      });
      card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    });

    // Magnetic buttons.
    document.querySelectorAll('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.3}px, ${(e.clientY - r.top - r.height / 2) * 0.4}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)'; b.style.transform = ''; setTimeout(() => b.style.transition = '', 500); });
    });
  }

  // Ripple on buttons; the download button also flashes the black hole.
  document.querySelectorAll('.btn').forEach(b => b.addEventListener('click', e => {
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), d = document.createElement('span');
    d.className = 'ripple'; d.style.width = d.style.height = s + 'px';
    d.style.left = (e.clientX - r.left - s / 2) + 'px'; d.style.top = (e.clientY - r.top - s / 2) + 'px';
    b.appendChild(d); setTimeout(() => d.remove(), 700);
    if (window.bhFlash) window.bhFlash();
  }));

  // Pressing F4-F8 on the page lights up that key card (and stops the browser's own F5 reload).
  addEventListener('keydown', e => {
    const card = document.querySelector(`.key[data-key="${e.key}"]`);
    if (!card) return;
    e.preventDefault();
    card.classList.add('hit');
    if (window.bhFlash) window.bhFlash();
    setTimeout(() => card.classList.remove('hit'), 350);
  });
})();

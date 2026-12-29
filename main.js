(() => {
  'use strict';
  const q = (s, parent = document) => parent.querySelector(s);
  const all = (s, parent = document) => Array.from(parent.querySelectorAll(s));
  const root = document.documentElement;
  const zh = () => root.lang === 'zh-CN';
  const t = (en, cn) => zh() ? cn : en;
  const remember = (key, value) => {
    try { localStorage.setItem('site-' + key, value); } catch (_) {}
  };
  const theme = q('#theme');
  const language = q('#language');
  const nav = q('#nav');
  const menu = q('#menu');
  const names = all('.thumb');
  let index = 0;
  const label = (node, text) => {
    node.title = text;
    node.setAttribute('aria-label', text);
  };
  function localize() {
    const dark = root.dataset.theme === 'dark';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#181b21' : '#faf9f5';
    label(theme, dark ? t('Light mode', '切换至浅色') : t('Dark mode', '切换至深色'));
    label(language, t('切换至中文', 'Switch to English'));
    q('.album').setAttribute('aria-label', t('Illustrated portraits', '插画肖像'));
    nav.setAttribute('aria-label', t('Main navigation', '主导航'));
    all('[data-en]').forEach(el => label(el, t(el.dataset.en, el.dataset.zh)));
    setCaption();
  }
  theme.onclick = () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    remember('theme', root.dataset.theme);
    localize();
  };
  language.onclick = () => {
    root.lang = zh() ? 'en' : 'zh-CN';
    remember('lang', zh() ? 'zh' : 'en');
    localize();
    track();
  };
  function toggleMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  q('.bar').addEventListener('focusout', e => {
    if (!q('.bar').contains(e.relatedTarget)) toggleMenu(false);
  });
  const menuAnchors = all('a', nav);
  const sections = menuAnchors.map(a => q(a.hash));
  let frame;
  function track() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const limit = q('.bar').offsetHeight + 80;
      let current = 0;
      sections.forEach((section, i) => {
        if (section.getBoundingClientRect().top <= limit) current = i;
      });
      if (innerHeight + scrollY >= root.scrollHeight - 3) current = sections.length - 1;
      menuAnchors.forEach((a,i) => {
        if (i === current) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    });
  }
  addEventListener('scroll', track, {passive: true});
  addEventListener('resize', track);
  new ResizeObserver(track).observe(document.body);
  track();

  const album = q('.album');
  const stack = q('.art');
  const count = q('#count b');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const total = names.length;
  const cycle = n => (n + total) % total;
  const source = n => q('img', names[cycle(n)]).getAttribute('src');
  function setCaption() {
    const title = q(t('.lang-en','.lang-zh'),names[index]).textContent;
    q('.first img').alt = t('Jintao Guo, ', '郭津涛，') + title;
    label(stack, title + t(' · Next portrait',' · 换一张肖像'));
    count.textContent = String(index + 1).padStart(2, '0');
    names.forEach((el,i) => el.setAttribute('aria-pressed', String(i === index)));
  }
  // Swap the actual prints only after the next picture has decoded.
  const cache = new Map();
  function ready(n) {
    const url = source(n);
    if (!cache.has(url)) {
      const image = new Image();
      image.src = url;
      cache.set(url, image.decode().catch(() => {}));
    }
    return cache.get(url);
  }
  let requested = 0;
  let generation = 0;
  async function show(n, dir=1) {
    requested = cycle(n);
    const serial = ++generation;
    await ready(requested);
    if (serial !== generation || requested === index) return;
    const first = q('.first');
    const old = first.cloneNode(true);
    old.setAttribute('aria-hidden','true');
    index = requested;
    ['.first','.second','.third'].forEach((item,i) => q(item + ' img').src = source(index+i));
    setCaption();
    if (!reduce.matches && old.animate) {
      stack.append(old);
      const movement = old.animate([
        {transform:'rotate(4.5deg)',opacity:1},
        {transform:'translate(' + dir*36 + '%, -8%) rotate(' + dir*14 + 'deg)',opacity:.86,offset:.53},
        {transform:'translate(' + dir*64 + '%, -11%) rotate(' + dir*20 + 'deg)',opacity:0}
      ],{duration:310,easing:'ease-out'});
      movement.onfinish = movement.oncancel = () => old.remove();
      first.animate([{transform:'translate(-5%,0) rotate(-7deg)'},{transform:getComputedStyle(first).transform}],{duration:340,easing:'ease-out'});
    }
    ready(index-1);
    ready(index+3);
  }
  const step = direction => show(requested + direction, direction);
  let swiped = false, start;
  stack.addEventListener('pointerdown', e => {
    start = {x:e.clientX, y:e.clientY};
    swiped = false;
    stack.setPointerCapture(e.pointerId);
  });
  stack.addEventListener('pointerup', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)*1.4) {
      swiped = true;
      step(dx > 0 ? -1 : 1);
    }
    start = null;
  });
  stack.onpointercancel = () => { start = null; };
  stack.onclick = e => { if (!swiped || !e.detail) step(1); swiped = false; };
  q('#prev').onclick = () => step(-1);
  q('#next').onclick = () => step(1);
  album.onkeydown = e => {
    if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      step(e.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  const gallery = q('#gallery');
  function loadThumbnails() {
    all('img', gallery).forEach(img => img.loading = 'eager');
  }
  q('#all-art').addEventListener('pointerenter', loadThumbnails, {once: true});
  q('#all-art').addEventListener('focus', loadThumbnails, {once: true});
  q('#all-art').onclick = () => {
    loadThumbnails();
    gallery.showModal();
    gallery.scrollTop = 0;
  };
  names.forEach((item, i) => item.onclick = () => { show(i); gallery.close(); });
  q('#cite-btn').onclick = () => q('#reference').showModal();
  all('dialog').forEach(d => {
    q('.dismiss',d).onclick = () => d.close();
    d.addEventListener('click', e => {
      const r = d.getBoundingClientRect();
      if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
    });
  });
  // Clipboard support on both HTTPS and locally opened files.
  let timer;
  all('[data-copy]').forEach(button => button.onclick = async event => {
    event.preventDefault();
    const value = button.dataset.copy === '#bib' ? q('#bib').textContent : button.dataset.copy;
    let copied = false;
    try { await navigator.clipboard.writeText(value); copied = true; }
    catch (_) {
      const field = document.createElement('textarea');
      field.value = value;
      field.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      (button.closest('dialog') || document.body).append(field);
      field.select();
      try { copied = document.execCommand('copy'); } catch (_) {}
      field.remove();
      button.focus({preventScroll:true});
    }
    const notice = q('#notice');
    (button.closest('dialog') || document.body).append(notice);
    if (!copied && button.matches('a')) { location.href = button.href; return; }
    notice.textContent = copied ? (button.matches('.email-link') ? t('Email copied', '邮箱地址已复制') : t('Copied','已复制')) : t('Select the text to copy it manually','请选中文字后手动复制');
    clearTimeout(timer);
    timer = setTimeout(() => notice.textContent='', 2100);
  });
  localize();
})();

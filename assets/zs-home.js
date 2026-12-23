(() => {
  const main = document.querySelector('.template-index #main');
  if (!main || main.hasAttribute('data-zs-interactive')) return;
  main.setAttribute('data-zs-interactive', '');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const live = document.createElement('span');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live', 'polite');
  main.appendChild(live);
  const announce = text => {
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = text; });
  };

  // 主题在请求失败时也会结束加载，只有购物车数量增加才显示成功。
  function cartCount() {
    const counter = document.querySelector('#AjaxCartForm [data-cart-count], [data-header-cart-count]');
    return counter ? Number(counter.textContent.trim()) : NaN;
  }
  function finish(button, ok) {
    button.classList.remove('zs-home-added', 'zs-home-failed');
    button.classList.add(ok ? 'zs-home-added' : 'zs-home-failed');
    announce(ok ? 'Added to cart' : 'Could not add to cart, please try again');
    setTimeout(() => button.classList.remove('zs-home-added', 'zs-home-failed'), 1800);
  }
  main.addEventListener('click', event => {
    const button = event.target.closest('[data-zs-quick-add][data-quick-mode="add"]');
    if (!button) return;
    const before = cartCount();
    if (!Number.isFinite(before)) return;
    const observer = new MutationObserver(() => {
      if (button.classList.contains('is-loading')) return;
      observer.disconnect();
      finish(button, cartCount() > before);
    });
    observer.observe(button, { attributes: true, attributeFilter: ['class'] });
    setTimeout(() => observer.disconnect(), 15000);
  });

  // 仅对独立统计值计数，保留 K、+ 等单位，不改写退货期限等文案。
  function countUp(tile) {
    const title = tile.querySelector('.text-font--primary span');
    const original = title?.textContent.trim();
    const match = original?.match(/^(\d+)([KM]?\+?)$/);
    if (!match) return;
    const start = performance.now();
    function tick(now) {
      const ratio = Math.min(1, (now - start) / 900);
      if (ratio >= 1 || reduced.matches) {
        title.textContent = original;
        return;
      }
      title.textContent = Math.floor(Number(match[1]) * (1 - (1 - ratio) ** 3)) + match[2];
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // 内容默认可见，进入视口后只播放一次。同一行的卡片按位置错开。
  if (!reduced.matches && 'IntersectionObserver' in window && !window.Shopify?.designMode) {
    const observer = new IntersectionObserver(entries => {
      const rows = new Map();
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target;
        observer.unobserve(element);
        const row = Math.round(entry.boundingClientRect.top);
        const order = rows.get(row) || 0;
        rows.set(row, order + 1);
        element.style.setProperty('--zs-delay', Math.min(order, 5) * 65 + 'ms');
        element.classList.add('zs-home-enter');
        if (element.closest('[id$="__zs_benefits"]')) countUp(element);
      }
    }, { rootMargin: '0px 0px -3%' });
    main.querySelectorAll('.zs-home-band > h2, .zs-home-tile, .zs-home-item, .zs-home-clip, .zs-home-split__media, .zs-home-split__copy, .zs-home-band .blog-item, [id$="__zs_benefits"] .grid > *')
      .forEach(element => observer.observe(element));
  }

  // Our Story 图片轻微视差：用独立 translate 属性，不与滚动渐入的 translate 冲突。
  function setupParallax() {
    if (reduced.matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const media = document.querySelector('[id$="__zs_story"] .zs-home-split__media');
    const img = media?.querySelector('img');
    if (!img) return;
    media.classList.add('zs-home-parallax');
    let ticking = false;
    const update = () => {
      ticking = false;
      const box = media.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) return;
      const ratio = (box.top + box.height / 2 - innerHeight / 2) / innerHeight;
      media.style.setProperty('--zs-parallax', (ratio * -20).toFixed(1) + 'px');
    };
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    addEventListener('resize', update, { passive: true });
    update();
  }

  // 手机端左右滑动切换商品第二张图，圆点按钮保证键盘也可达。
  function setupSwipe(root) {
    const items = root.matches?.('.zs-home-item') ? [root] : [...root.querySelectorAll('.zs-home-item')];
    items.forEach(item => {
      if (item.hasAttribute('data-zs-swipe')) return;
      const media = item.querySelector('.zs-cg-card__media');
      if (!media?.querySelector('.zs-cg-card__img--secondary')) return;
      item.setAttribute('data-zs-swipe', '');
      const card = item.querySelector('.zs-cg-card');
      const dots = document.createElement('div');
      dots.className = 'zs-home-dots';
      dots.innerHTML = '<button type="button" aria-label="Show image 1" aria-current="true"></button>' +
        '<button type="button" aria-label="Show image 2" aria-current="false"></button>';
      media.appendChild(dots);
      const go = index => {
        if (card?.classList.contains('is-swatch-selected')) return;
        item.classList.toggle('is-mobile-secondary', index === 1);
        [...dots.children].forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
      };
      dots.addEventListener('click', event => {
        const dot = event.target.closest('button');
        if (!dot) return;
        event.preventDefault();
        event.stopPropagation();
        go([...dots.children].indexOf(dot));
      });
      let x = 0, y = 0;
      media.addEventListener('touchstart', event => {
        x = event.changedTouches[0].clientX;
        y = event.changedTouches[0].clientY;
      }, { passive: true });
      media.addEventListener('touchend', event => {
        const dx = event.changedTouches[0].clientX - x;
        const dy = event.changedTouches[0].clientY - y;
        if (Math.abs(dx) < 32 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        go(dx < 0 ? 1 : 0);
        // 抑制滑动结束后误触商品链接
        media.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true });
      }, { passive: true });
    });
  }

  // 材质板块：鼠标位置作为放大原点，展示现有图片的局部纹理。
  function setupTexture(root) {
    const tiles = root.matches?.('.zs-home-tile') ? [root] : [...root.querySelectorAll('.zs-home-tiles--materials .zs-home-tile')];
    tiles.forEach(tile => {
      if (!tile.closest('.zs-home-tiles--materials') || tile.hasAttribute('data-zs-texture')) return;
      tile.setAttribute('data-zs-texture', '');
      tile.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const box = tile.querySelector('img')?.getBoundingClientRect();
        if (!box) return;
        tile.style.setProperty('--zs-mx', ((event.clientX - box.left) / box.width * 100).toFixed(1) + '%');
        tile.style.setProperty('--zs-my', ((event.clientY - box.top) / box.height * 100).toFixed(1) + '%');
      });
    });
  }

  // 热点以展示区域为坐标系，卡片靠近边缘时向内收。悬停预览，点击固定。
  function setupPins(root) {
    root.querySelectorAll('.zs-home-pin').forEach(pin => {
      let timeout;
      let preview = false;
      const trigger = pin.querySelector('summary');
      pin.addEventListener('pointerenter', event => {
        clearTimeout(timeout);
        if (event.pointerType !== 'mouse' || pin.open) return;
        preview = true;
        pin.open = true;
      });
      pin.addEventListener('pointerleave', () => {
        timeout = setTimeout(() => {
          if (preview && !pin.matches(':focus-within')) pin.open = false;
        }, 240);
      });
      trigger.addEventListener('click', event => {
        if (pin.open && preview) event.preventDefault();
        preview = false;
      });
      pin.addEventListener('toggle', () => {
        if (!pin.open) return;
        main.querySelectorAll('.zs-home-pin[open]').forEach(other => {
          if (other !== pin) other.open = false;
        });
      });
      pin.addEventListener('shopify:block:select', () => { pin.open = true; });
      pin.addEventListener('shopify:block:deselect', () => { pin.open = false; });
    });
  }

  // 沉浸式视频：9:16 视频 + 关联商品，上下切换、随看随买，复用原商品卡与加购逻辑。
  function setupReels(root) {
    const reels = [...root.querySelectorAll('zs-home-reels')];
    if (root.matches?.('zs-home-reels')) reels.unshift(root);
    reels.forEach(reel => {
      if (reel.hasAttribute('data-zs-lightbox')) return;
      reel.setAttribute('data-zs-lightbox', '');
      const clips = [...reel.querySelectorAll('.zs-home-clip')];
      if (!clips.length) return;
      let index = 0, opener = null;

      const box = document.createElement('div');
      box.className = 'zs-home-lightbox zs-cg-scope';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Shop the video');
      box.hidden = true;
      box.innerHTML = '<div class="zs-home-lightbox__back"></div>' +
        '<div class="zs-home-lightbox__body">' +
          '<div class="zs-home-lightbox__stage"></div>' +
          '<div class="zs-home-lightbox__aside"></div>' +
        '</div>' +
        '<button type="button" class="zs-home-lightbox__close" aria-label="Close video">×</button>' +
        '<div class="zs-home-lightbox__nav">' +
          '<button type="button" data-dir="-1" aria-label="Previous video">↑</button>' +
          '<button type="button" data-dir="1" aria-label="Next video">↓</button>' +
        '</div>' +
        '<span class="zs-home-lightbox__count" aria-live="polite"></span>';
      main.appendChild(box);
      const stage = box.querySelector('.zs-home-lightbox__stage');
      const aside = box.querySelector('.zs-home-lightbox__aside');
      const count = box.querySelector('.zs-home-lightbox__count');
      const closeBtn = box.querySelector('.zs-home-lightbox__close');

      const render = () => {
        stage.querySelectorAll('video').forEach(video => video.pause());
        const clip = clips[index];
        stage.replaceChildren();
        aside.replaceChildren();
        const source = clip.querySelector('video');
        if (source) {
          const video = source.cloneNode(true);
          video.controls = true;
          video.muted = false;
          video.autoplay = true;
          video.playsInline = true;
          video.preload = 'auto';
          stage.appendChild(video);
          video.play().catch(() => {});
        } else {
          const cover = clip.querySelector('.zs-home-screen > img, .zs-home-screen > .zs-home-ratio');
          if (cover) stage.appendChild(cover.cloneNode(true));
        }
        const caption = clip.querySelector('.zs-home-caption');
        if (caption) {
          const node = caption.cloneNode(true);
          node.className = 'zs-home-lightbox__caption';
          stage.appendChild(node);
        }
        const offer = clip.querySelector('.zs-home-offer');
        if (offer) aside.appendChild(offer.cloneNode(true));
        count.textContent = `${index + 1} / ${clips.length}`;
      };
      const open = i => {
        index = i;
        opener = document.activeElement;
        reel.querySelectorAll('video').forEach(video => video.pause());
        box.hidden = false;
        document.body.classList.add('zs-home-lb-open');
        render();
        closeBtn.focus({ preventScroll: true });
      };
      const close = () => {
        box.hidden = true;
        stage.querySelectorAll('video').forEach(video => video.pause());
        stage.replaceChildren();
        aside.replaceChildren();
        document.body.classList.remove('zs-home-lb-open');
        opener?.focus?.({ preventScroll: true });
      };
      const step = dir => {
        index = (index + dir + clips.length) % clips.length;
        render();
      };

      clips.forEach((clip, i) => {
        const screen = clip.querySelector('.zs-home-screen');
        if (!screen) return;
        const expand = document.createElement('button');
        expand.type = 'button';
        expand.className = 'zs-home-expand';
        expand.textContent = '⤢';
        expand.setAttribute('aria-label', `Watch video ${i + 1} full screen`);
        expand.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          open(i);
        });
        screen.appendChild(expand);
      });

      box.querySelector('.zs-home-lightbox__back').addEventListener('click', close);
      closeBtn.addEventListener('click', close);
      box.querySelector('.zs-home-lightbox__nav').addEventListener('click', event => {
        const button = event.target.closest('[data-dir]');
        if (button) step(Number(button.dataset.dir));
      });
      box.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); close(); return; }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          step(event.key === 'ArrowDown' ? 1 : -1);
          return;
        }
        if (event.key !== 'Tab') return;
        const focusables = [...box.querySelectorAll('button, [data-zs-quick-add]')]
          .filter(el => !el.disabled && !el.hidden && el.getClientRects().length);
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      });
      let startY = 0;
      stage.addEventListener('touchstart', event => { startY = event.changedTouches[0].clientY; }, { passive: true });
      stage.addEventListener('touchend', event => {
        const dy = event.changedTouches[0].clientY - startY;
        if (Math.abs(dy) > 45) step(dy < 0 ? 1 : -1);
      }, { passive: true });
    });
  }

  const setup = root => {
    setupPins(root);
    setupSwipe(root);
    setupTexture(root);
    setupReels(root);
  };
  setup(main);
  setupParallax();
  document.addEventListener('shopify:section:load', event => {
    // 编辑器替换视频区块时清掉旧弹窗，避免残留隐藏节点。
    if (event.target.querySelector('zs-home-reels')) {
      main.querySelectorAll('.zs-home-lightbox').forEach(box => box.remove());
    }
    setup(event.target);
  });
  document.addEventListener('click', event => {
    const pin = main.querySelector('.zs-home-pin[open]');
    if (pin && !pin.contains(event.target)) pin.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const pin = main.querySelector('.zs-home-pin[open]');
    if (pin && !document.querySelector('.zs-qs-drawer.is-open')) {
      pin.open = false;
      pin.querySelector('summary').focus({ preventScroll: true });
    }
  });
})();

/* ==========================================================================
   ZenStorage 全局导航交互脚本
   负责全宽 Mega-Menu（悬停 + 点击 + 页面遮罩）、右侧胶囊搜索联想面板
   （最近搜索 + 热门搜索 + Shopify Predictive Search）、智能滚动显隐、
   移动端抽屉菜单，以及桥接主题原生搜索/购物车侧边抽屉
   ========================================================================== */

(() => {
  const escapeHtml = (str) =>
    String(str ?? '').replace(/[&<>"']/g, (ch) => {
      switch (ch) {
        case '&': return '&amp;';
        case '<': return '&lt;';
        case '>': return '&gt;';
        case '"': return '&quot;';
        case "'": return '&#39;';
        default: return ch;
      }
    });

  const stripCollectionFromProductUrl = (rawUrl) => {
    if (!rawUrl) return '#';
    try {
      const u = new URL(rawUrl, window.location.origin);
      const match = u.pathname.match(/\/products\/([^/]+)/);
      if (match) return `/products/${match[1]}`;
      return `${u.pathname}${u.search}`;
    } catch (_) {
      return rawUrl;
    }
  };

  const initHeaderSearch = (root) => {
    const host = root.querySelector('[data-zs-search-host]');
    if (!host || host.dataset.zsSearchInit === 'true') return;
    host.dataset.zsSearchInit = 'true';

    const form = host.querySelector('[data-zs-search-form]');
    const input = host.querySelector('[data-zs-search-input]');
    const panel = host.querySelector('[data-zs-search-panel]');
    if (!form || !input || !panel) return;

    const searchUrl = host.dataset.searchUrl || '/search';
    const predictiveUrl = host.dataset.predictiveUrl || window.KROWN?.settings?.routes?.predictive_search_url || '/search/suggest';
    const popularTerms = (host.dataset.popularSearches || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const historyKey = 'zenstorage.header.recent_searches.v1';

    let recentTerms = [];
    try {
      const stored = JSON.parse(localStorage.getItem(historyKey) || '[]');
      if (Array.isArray(stored)) {
        recentTerms = stored.filter((v) => typeof v === 'string' && v.trim() && v.length <= 100).slice(0, 4);
      }
    } catch (_) {
      recentTerms = [];
    }

    const saveRecentTerms = (terms) => {
      recentTerms = terms.slice(0, 4);
      try {
        if (recentTerms.length) localStorage.setItem(historyKey, JSON.stringify(recentTerms));
        else localStorage.removeItem(historyKey);
      } catch (_) {
        // 隐私模式下忽略 localStorage 异常
      }
    };

    const recordSearch = (value) => {
      const cleaned = value.trim();
      if (!cleaned) return;
      saveRecentTerms([cleaned, ...recentTerms.filter((t) => t.toLowerCase() !== cleaned.toLowerCase())]);
    };

    const iconSearch = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20L16.2 16.2"></path></svg>';
    const iconRecent = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3.5 2"></path></svg>';

    const navigateSearch = (query) => {
      const cleaned = query.trim();
      if (!cleaned) {
        input.focus();
        openPanel();
        return;
      }
      recordSearch(cleaned);
      const url = new URL(searchUrl, window.location.origin);
      url.searchParams.set('options[prefix]', 'last');
      url.searchParams.set('q', cleaned);
      window.location.href = `${url.pathname}${url.search}`;
    };

    const hidePanel = () => {
      panel.hidden = true;
      host.classList.remove('is-open');
      input.setAttribute('aria-expanded', 'false');
    };

    const renderDefaultPanel = () => {
      let html = '';
      if (recentTerms.length) {
        html += '<div class="zs-hf-search-panel__section">';
        html += '<div class="zs-hf-search-panel__head"><h3 class="zs-hf-search-panel__title">Recent searches</h3><button type="button" class="zs-hf-search-panel__clear" data-zs-clear-history>Clear all</button></div>';
        html += '<div class="zs-hf-search-rows">';
        recentTerms.forEach((term) => {
          html += `<button type="button" class="zs-hf-search-row" data-zs-search-term="${escapeHtml(term)}">${iconRecent}<span>${escapeHtml(term)}</span></button>`;
        });
        html += '</div></div>';
      }

      if (popularTerms.length) {
        html += '<div class="zs-hf-search-panel__section">';
        html += '<h3 class="zs-hf-search-panel__title">Popular searches</h3>';
        html += '<div class="zs-hf-search-tags">';
        popularTerms.forEach((term) => {
          html += `<button type="button" class="zs-hf-search-tag" data-zs-search-term="${escapeHtml(term)}">${escapeHtml(term)}</button>`;
        });
        html += '</div></div>';
      }

      panel.innerHTML = html;
      if (!html) hidePanel();
    };

    const renderFallbackMatches = (query) => {
      const needle = query.toLowerCase();
      const matched = popularTerms.filter((t) => t.toLowerCase().includes(needle) && t.toLowerCase() !== needle).slice(0, 4);
      let html = '<div class="zs-hf-search-panel__section"><h3 class="zs-hf-search-panel__title">Search suggestions</h3><div class="zs-hf-search-rows">';
      matched.forEach((t) => {
        html += `<button type="button" class="zs-hf-search-row" data-zs-search-term="${escapeHtml(t)}">${iconSearch}<span>${escapeHtml(t)}</span></button>`;
      });
      html += `<button type="button" class="zs-hf-search-row" data-zs-search-term="${escapeHtml(query)}">${iconSearch}<span>Search for &ldquo;${escapeHtml(query)}&rdquo;</span></button>`;
      html += '</div></div>';
      panel.innerHTML = html;
    };

    let fetchTimer = null;
    let activeAbort = null;

    const fetchPredictive = (query) => {
      clearTimeout(fetchTimer);
      if (activeAbort) activeAbort.abort();

      fetchTimer = setTimeout(async () => {
        const currentVal = input.value.trim();
        if (!currentVal) {
          renderDefaultPanel();
          return;
        }

        activeAbort = new AbortController();
        const endpoint = `${predictiveUrl}.json?q=${encodeURIComponent(currentVal)}&resources[type]=product,query&resources[limit]=5&resources[options][unavailable_products]=last`;

        try {
          const res = await fetch(endpoint, { signal: activeAbort.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          const queries = data?.resources?.results?.queries || [];
          const products = data?.resources?.results?.products || [];

          if (input.value.trim() !== currentVal) return;

          if (!queries.length && !products.length) {
            renderFallbackMatches(currentVal);
            return;
          }

          let html = '';
          if (queries.length) {
            html += '<div class="zs-hf-search-panel__section"><h3 class="zs-hf-search-panel__title">Suggestions</h3><div class="zs-hf-search-rows">';
            queries.slice(0, 4).forEach((q) => {
              const text = q.text || '';
              if (text) {
                html += `<button type="button" class="zs-hf-search-row" data-zs-search-term="${escapeHtml(text)}">${iconSearch}<span>${escapeHtml(text)}</span></button>`;
              }
            });
            html += '</div></div>';
          }

          if (products.length) {
            html += '<div class="zs-hf-search-panel__section"><h3 class="zs-hf-search-panel__title">Products</h3><div class="zs-hf-search-rows">';
            products.slice(0, 5).forEach((prod) => {
              const href = stripCollectionFromProductUrl(prod.url);
              const imgUrl = prod.image || prod.featured_image?.url || '';
              const priceText = prod.price ? `$${Number(prod.price).toFixed(2)}` : '';
              html += `<a href="${escapeHtml(href)}" class="zs-hf-search-product">`;
              html += '<span class="zs-hf-search-product__thumb">';
              if (imgUrl) {
                html += `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prod.title)}" loading="lazy">`;
              }
              html += '</span><span class="zs-hf-search-product__meta">';
              html += `<span class="zs-hf-search-product__title">${escapeHtml(prod.title)}</span>`;
              if (priceText) html += `<span class="zs-hf-search-product__price">${escapeHtml(priceText)}</span>`;
              html += '</span></a>';
            });
            html += '</div></div>';
          }

          html += `<div class="zs-hf-search-panel__section"><div class="zs-hf-search-rows"><button type="button" class="zs-hf-search-row" data-zs-search-term="${escapeHtml(currentVal)}">${iconSearch}<span>Search for &ldquo;${escapeHtml(currentVal)}&rdquo;</span></button></div></div>`;
          panel.innerHTML = html;
        } catch (err) {
          if (err.name !== 'AbortError') {
            renderFallbackMatches(currentVal);
          }
        }
      }, 220);
    };

    const openPanel = () => {
      const q = input.value.trim();
      panel.hidden = false;
      host.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');
      if (!q) {
        renderDefaultPanel();
      } else {
        renderFallbackMatches(q);
        fetchPredictive(q);
      }
    };

    input.addEventListener('focus', openPanel);
    input.addEventListener('click', openPanel);
    input.addEventListener('input', () => {
      const q = input.value.trim();
      panel.hidden = false;
      host.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');
      if (!q) {
        clearTimeout(fetchTimer);
        if (activeAbort) activeAbort.abort();
        renderDefaultPanel();
      } else {
        fetchPredictive(q);
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      navigateSearch(input.value);
    });

    panel.addEventListener('click', (e) => {
      const clearBtn = e.target.closest('[data-zs-clear-history]');
      if (clearBtn) {
        saveRecentTerms([]);
        renderDefaultPanel();
        input.focus({ preventScroll: true });
        return;
      }

      const termBtn = e.target.closest('[data-zs-search-term]');
      if (termBtn) {
        navigateSearch(termBtn.dataset.zsSearchTerm || '');
      }
    });

    host.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && !panel.hidden) {
        e.preventDefault();
        hidePanel();
        input.focus({ preventScroll: true });
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (panel.hidden) openPanel();
      const focusables = [input, ...panel.querySelectorAll('button, a[href]')];
      if (focusables.length <= 1) return;
      e.preventDefault();
      const idx = focusables.indexOf(document.activeElement);
      const next = (idx + (e.key === 'ArrowDown' ? 1 : -1) + focusables.length) % focusables.length;
      focusables[next].focus();
    });

    document.addEventListener('pointerdown', (e) => {
      if (!host.contains(e.target)) hidePanel();
    });

    document.addEventListener('focusin', (e) => {
      if (!host.contains(e.target)) hidePanel();
    });
  };

  const initZsHeader = () => {
    const roots = document.querySelectorAll('[data-zs-header]');
    if (!roots.length) return;

    roots.forEach((root) => {
      if (root.dataset.zsHeaderInit === 'true') return;
      root.dataset.zsHeaderInit = 'true';

      initHeaderSearch(root);

      const headerWrap = root.querySelector('[data-zs-header-wrap]');
      const stickyHeader = root.querySelector('[data-zs-sticky-header]');
      const navItems = [...root.querySelectorAll('[data-zs-nav-item]')];
      const megaBackdropId = root.getAttribute('data-mega-backdrop-id');
      const megaBackdrop = megaBackdropId ? document.getElementById(megaBackdropId) : null;
      let closeTimer = null;

      const updateBackdropTop = () => {
        if (!megaBackdrop || !stickyHeader) return;
        const rect = stickyHeader.getBoundingClientRect();
        megaBackdrop.style.setProperty('--zs-header-bottom', `${Math.max(0, Math.round(rect.bottom))}px`);
      };

      const closeAllMega = () => {
        navItems.forEach((item) => {
          item.classList.remove('is-open');
          const btn = item.querySelector('[data-zs-nav-trigger]');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
        if (megaBackdrop) {
          megaBackdrop.classList.remove('is-open');
        }
      };

      const openMega = (targetItem) => {
        clearTimeout(closeTimer);
        navItems.forEach((item) => {
          const isTarget = item === targetItem;
          item.classList.toggle('is-open', isTarget);
          const btn = item.querySelector('[data-zs-nav-trigger]');
          if (btn) btn.setAttribute('aria-expanded', isTarget ? 'true' : 'false');
        });
        if (megaBackdrop) {
          updateBackdropTop();
          megaBackdrop.classList.add('is-open');
        }
      };

      const scheduleCloseMega = () => {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(closeAllMega, 110);
      };

      navItems.forEach((item) => {
        const trigger = item.querySelector('[data-zs-nav-trigger]');
        const mega = item.querySelector('.zs-hf-mega');
        if (!trigger || !mega) return;

        item.addEventListener('mouseenter', () => {
          if (window.innerWidth >= 1024 && !stickyHeader?.classList.contains('is-sticky-mode')) {
            openMega(item);
          }
        });
        item.addEventListener('mouseleave', () => {
          if (window.innerWidth >= 1024) scheduleCloseMega();
        });

        trigger.addEventListener('click', (e) => {
          const isOpen = item.classList.contains('is-open');
          if (trigger.tagName === 'BUTTON' || !isOpen) {
            e.preventDefault();
            if (isOpen) {
              closeAllMega();
            } else {
              openMega(item);
            }
          }
        });
      });

      if (megaBackdrop) {
        megaBackdrop.addEventListener('click', closeAllMega);
        megaBackdrop.addEventListener('mouseenter', scheduleCloseMega);
      }

      document.addEventListener('click', (e) => {
        if (!root.contains(e.target)) {
          closeAllMega();
        }
      });

      // 移动端 / 吸顶汉堡菜单抽屉控制
      const drawerId = root.getAttribute('data-drawer-id');
      const drawer = drawerId ? document.getElementById(drawerId) : null;
      const drawerBackdrop = drawerId ? document.getElementById(`${drawerId}-backdrop`) : null;
      const openBtns = root.querySelectorAll('[data-zs-drawer-open]');
      const closeBtn = drawer ? drawer.querySelector('[data-zs-drawer-close]') : null;

      const setDrawerOpen = (open) => {
        if (!drawer) return;
        drawer.classList.toggle('is-open', open);
        drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (drawerBackdrop) drawerBackdrop.classList.toggle('is-open', open);
        openBtns.forEach((btn) => btn.setAttribute('aria-expanded', open ? 'true' : 'false'));
        document.body.style.overflow = open ? 'hidden' : '';
      };

      openBtns.forEach((btn) => {
        btn.addEventListener('click', () => setDrawerOpen(true));
      });
      if (closeBtn) {
        closeBtn.addEventListener('click', () => setDrawerOpen(false));
      }
      if (drawerBackdrop) {
        drawerBackdrop.addEventListener('click', () => setDrawerOpen(false));
      }

      if (drawer) {
        drawer.querySelectorAll('[data-zs-mobile-expand]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const parent = btn.closest('[data-zs-mobile-item]');
            if (!parent) return;
            const expanded = parent.classList.toggle('is-expanded');
            btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          });
        });
      }

      // 智能滚动显隐（参考 StorageWorks：下滚全隐藏，上滚呼出单行+汉堡菜单，回顶还原完整双行）
      if (headerWrap && stickyHeader) {
        let lastScrollY = window.scrollY || window.pageYOffset || 0;
        let fullHeaderHeight = stickyHeader.offsetHeight || 110;
        let ticking = false;

        const updateHeaderMetrics = () => {
          if (!stickyHeader.classList.contains('is-sticky-mode')) {
            fullHeaderHeight = stickyHeader.offsetHeight || 110;
          }
        };

        const handleScroll = () => {
          ticking = false;
          const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
          const wrapTop = headerWrap.getBoundingClientRect().top + currentY;
          const enterThreshold = wrapTop + fullHeaderHeight;
          const delta = currentY - lastScrollY;

          // 搜索输入中或抽屉打开时不隐藏
          const activeSearch = root.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT';
          const drawerOpen = drawer?.classList.contains('is-open');

          if (currentY <= wrapTop + 4) {
            stickyHeader.classList.remove('is-sticky-mode', 'is-sticky-visible');
            headerWrap.style.minHeight = '';
          } else if (currentY > enterThreshold) {
            if (!stickyHeader.classList.contains('is-sticky-mode')) {
              headerWrap.style.minHeight = `${fullHeaderHeight}px`;
              stickyHeader.classList.add('is-sticky-mode');
            }
            if (delta > 6 && !activeSearch && !drawerOpen) {
              stickyHeader.classList.remove('is-sticky-visible');
              closeAllMega();
            } else if (delta < -6) {
              stickyHeader.classList.add('is-sticky-visible');
            }
          }

          lastScrollY = currentY;
        };

        window.addEventListener(
          'scroll',
          () => {
            if (!ticking) {
              ticking = true;
              window.requestAnimationFrame(handleScroll);
            }
          },
          { passive: true }
        );

        window.addEventListener('resize', updateHeaderMetrics, { passive: true });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeAllMega();
          setDrawerOpen(false);
        }
      });
    });

    // 当原生 <main-header> 未启用时，桥接主题全局侧边栏（搜索与购物车抽屉）
    if (!document.querySelector('main-header')) {
      document.querySelectorAll('[data-js-sidebar-handle]').forEach((elm) => {
        if (elm.dataset.zsSidebarBound === 'true') return;
        const targetId = elm.getAttribute('aria-controls');
        if (!targetId) return;
        const sidebar = document.getElementById(targetId);
        if (!sidebar || typeof sidebar.show !== 'function') return;

        elm.dataset.zsSidebarBound = 'true';
        elm.addEventListener('click', (e) => {
          e.preventDefault();
          elm.setAttribute('aria-expanded', 'true');
          sidebar.show();
        });
      });

      document.querySelectorAll('[data-js-open-search-drawer]').forEach((elm) => {
        if (elm.dataset.zsSearchBound === 'true') return;
        elm.dataset.zsSearchBound = 'true';
        elm.addEventListener('click', (e) => {
          e.preventDefault();
          try {
            const featuresEl = document.getElementById('shopify-features');
            const predictiveEnabled = featuresEl && JSON.parse(featuresEl.textContent).predictiveSearch;
            if (predictiveEnabled && !document.body.classList.contains('predictive-script-loaded') && window.KROWN?.settings?.predictive_search_script) {
              document.body.classList.add('predictive-script-loaded');
              const script = document.createElement('script');
              script.src = window.KROWN.settings.predictive_search_script;
              document.head.appendChild(script);
            }
          } catch (_) {
            // 忽略解析异常，确保搜索抽屉仍正常聚焦
          }
          setTimeout(() => {
            document.querySelector('#search-form-sidebar')?.focus();
          }, 50);
        });
      });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initZsHeader);
  } else {
    initZsHeader();
  }

  document.addEventListener('shopify:section:load', initZsHeader);
})();

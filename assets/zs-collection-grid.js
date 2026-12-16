/* ==========================================================================
   ZenStorage 集合页商品网格交互脚本（Sale / Bundle 专属）
   负责：
   1. AJAX 筛选、排序与分页（Section Rendering API，保留预览 view 参数）
   2. 价格双滑块同步与 Show more 折叠展开
   3. 移动端筛选抽屉控制
   4. 商品卡片右下角 + 直接加购（对接原主题购物车抽屉 window.handleAddToCart）
   5. 可选卡片颜色色块切换
   ========================================================================== */

(() => {
  const debounce = (fn, wait) => {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  };

  const getPreservedSearchParams = () => {
    const current = new URLSearchParams(window.location.search);
    return {
      view: current.get('view'),
      previewThemeId: current.get('preview_theme_id')
    };
  };

  const buildFilterQuery = (form, extraSortValue) => {
    const params = new URLSearchParams();
    const { view } = getPreservedSearchParams();
    if (view) params.set('view', view);

    if (form) {
      const formData = new FormData(form);
      for (const [key, value] of formData.entries()) {
        const trimmed = String(value).trim();
        if (trimmed === '') continue;
        if (key === 'sort_by' && extraSortValue !== undefined) continue;
        params.append(key, trimmed);
      }
    }

    if (extraSortValue !== undefined && extraSortValue !== '') {
      params.set('sort_by', extraSortValue);
    }

    return params.toString();
  };

  const normalizeLinkQuery = (href) => {
    const url = new URL(href, window.location.origin);
    const params = new URLSearchParams(url.search);
    const { view } = getPreservedSearchParams();
    if (view && !params.has('view')) {
      params.set('view', view);
    }
    return params.toString();
  };

  const pushBrowserHistory = (queryString) => {
    const historyParams = new URLSearchParams(queryString);
    const { previewThemeId } = getPreservedSearchParams();
    if (previewThemeId && !historyParams.has('preview_theme_id')) {
      historyParams.set('preview_theme_id', previewThemeId);
    }
    const finalQuery = historyParams.toString();
    const nextUrl = finalQuery ? `${window.location.pathname}?${finalQuery}` : window.location.pathname;
    window.history.pushState({ zsQuery: queryString }, '', nextUrl);
  };

  const syncPriceSliderVisual = (rangeBox) => {
    const maxLimit = Number(rangeBox.dataset.max) || 100;
    const rangeMin = rangeBox.querySelector('[data-zs-range-min]');
    const rangeMax = rangeBox.querySelector('[data-zs-range-max]');
    const fill = rangeBox.querySelector('[data-zs-price-fill]');
    if (!rangeMin || !rangeMax || !fill) return;

    const minVal = Math.max(0, Math.min(Number(rangeMin.value) || 0, maxLimit));
    const maxVal = Math.max(minVal, Math.min(Number(rangeMax.value) || maxLimit, maxLimit));
    const leftPct = (minVal / maxLimit) * 100;
    const rightPct = (maxVal / maxLimit) * 100;

    fill.style.left = `${leftPct}%`;
    fill.style.width = `${Math.max(0, rightPct - leftPct)}%`;
  };

  const initPriceSliders = (container) => {
    container.querySelectorAll('[data-zs-price-range]').forEach((box) => {
      if (box.dataset.zsSliderInit === 'true') {
        syncPriceSliderVisual(box);
        return;
      }
      box.dataset.zsSliderInit = 'true';

      const maxLimit = Number(box.dataset.max) || 100;
      const inputMin = box.querySelector('[data-zs-price-min]');
      const inputMax = box.querySelector('[data-zs-price-max]');
      const rangeMin = box.querySelector('[data-zs-range-min]');
      const rangeMax = box.querySelector('[data-zs-range-max]');

      syncPriceSliderVisual(box);

      if (!rangeMin || !rangeMax || !inputMin || !inputMax) return;

      const emitInputChange = debounce(() => {
        inputMin.dispatchEvent(new Event('zs:price-commit', { bubbles: true }));
      }, 420);

      rangeMin.addEventListener('input', () => {
        let minV = Number(rangeMin.value);
        const maxV = Number(rangeMax.value);
        if (minV > maxV) {
          minV = maxV;
          rangeMin.value = String(minV);
        }
        inputMin.value = minV > 0 ? String(minV) : '';
        syncPriceSliderVisual(box);
        emitInputChange();
      });

      rangeMax.addEventListener('input', () => {
        const minV = Number(rangeMin.value);
        let maxV = Number(rangeMax.value);
        if (maxV < minV) {
          maxV = minV;
          rangeMax.value = String(maxV);
        }
        inputMax.value = maxV < maxLimit ? String(maxV) : '';
        syncPriceSliderVisual(box);
        emitInputChange();
      });

      const handleNumberInput = () => {
        let minV = inputMin.value === '' ? 0 : Math.max(0, Math.min(Number(inputMin.value) || 0, maxLimit));
        let maxV = inputMax.value === '' ? maxLimit : Math.max(0, Math.min(Number(inputMax.value) || maxLimit, maxLimit));
        if (minV > maxV) minV = maxV;
        rangeMin.value = String(minV);
        rangeMax.value = String(maxV);
        syncPriceSliderVisual(box);
        emitInputChange();
      };

      inputMin.addEventListener('input', handleNumberInput);
      inputMax.addEventListener('input', handleNumberInput);
    });
  };

  const initCollectionGrid = (root) => {
    if (!root || root.dataset.zsGridInit === 'true') return;
    root.dataset.zsGridInit = 'true';

    const sectionId = root.dataset.sectionId;
    const cache = new Map();
    let activeAbort = null;

    const getMainEl = () => root.querySelector('[data-zs-grid-main]');
    const getDrawer = () => root.querySelector('[data-zs-filter-drawer]');
    const getBackdrop = () => root.querySelector('[data-zs-drawer-backdrop]');

    const setDrawerOpen = (open) => {
      const drawer = getDrawer();
      const backdrop = getBackdrop();
      if (!drawer) return;

      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');

      if (backdrop) {
        if (open) {
          backdrop.hidden = false;
          requestAnimationFrame(() => backdrop.classList.add('is-open'));
        } else {
          backdrop.classList.remove('is-open');
          setTimeout(() => {
            if (!drawer.classList.contains('is-open')) backdrop.hidden = true;
          }, 220);
        }
      }

      root.querySelectorAll('[data-zs-drawer-open]').forEach((btn) => {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });

      document.body.style.overflow = open ? 'hidden' : '';
    };

    const captureOpenDetails = (selector) => {
      const state = new Map();
      const container = root.querySelector(selector);
      if (!container) return state;
      container.querySelectorAll('details[data-filter-key]').forEach((det) => {
        state.set(det.dataset.filterKey, det.open);
      });
      return state;
    };

    const restoreOpenDetails = (selector, state) => {
      const container = root.querySelector(selector);
      if (!container || !state.size) return;
      container.querySelectorAll('details[data-filter-key]').forEach((det) => {
        const key = det.dataset.filterKey;
        if (state.has(key)) {
          det.open = state.get(key);
        }
      });
    };

    const applySectionHtml = (html, scrollToGrid = false) => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const incomingRoot = doc.querySelector('[data-zs-collection-grid]');
      if (!incomingRoot) return;

      const desktopOpenState = captureOpenDetails('[data-zs-filter-groups="desktop"]');
      const mobileOpenState = captureOpenDetails('[data-zs-filter-groups="mobile"]');

      const swapPairs = [
        '[data-zs-filter-groups="desktop"]',
        '[data-zs-filter-groups="mobile"]',
        '[data-zs-product-count]',
        '[data-zs-active-facets]',
        '[data-zs-product-grid-list]',
        '.zs-cg-drawer__footer'
      ];

      swapPairs.forEach((selector) => {
        const currentEl = root.querySelector(selector);
        const nextEl = incomingRoot.querySelector(selector);
        if (currentEl && nextEl) {
          currentEl.innerHTML = nextEl.innerHTML;
        }
      });

      // 同步分页区域（可能从有分页变成无分页，或反之）
      const mainEl = getMainEl();
      const incomingMain = incomingRoot.querySelector('[data-zs-grid-main]');
      if (mainEl && incomingMain) {
        const curPag = mainEl.querySelector('[data-zs-pagination]');
        const nextPag = incomingMain.querySelector('[data-zs-pagination]');
        if (curPag && nextPag) {
          curPag.outerHTML = nextPag.outerHTML;
        } else if (curPag && !nextPag) {
          curPag.remove();
        } else if (!curPag && nextPag) {
          mainEl.appendChild(nextPag);
        }
      }

      // 同步移动端 Filter 按钮角标
      const curMobileBtn = root.querySelector('[data-zs-drawer-open]');
      const nextMobileBtn = incomingRoot.querySelector('[data-zs-drawer-open]');
      if (curMobileBtn && nextMobileBtn) {
        curMobileBtn.innerHTML = nextMobileBtn.innerHTML;
      }

      // 同步排序下拉选中状态与隐藏 sort_by 字段
      const nextSort = incomingRoot.querySelector('[data-zs-sort-select]');
      const curSort = root.querySelector('[data-zs-sort-select]');
      if (curSort && nextSort) {
        curSort.value = nextSort.value;
      }
      root.querySelectorAll('[data-zs-hidden-sort]').forEach((inp) => {
        if (nextSort) inp.value = nextSort.value;
      });

      restoreOpenDetails('[data-zs-filter-groups="desktop"]', desktopOpenState);
      restoreOpenDetails('[data-zs-filter-groups="mobile"]', mobileOpenState);
      initPriceSliders(root);

      if (scrollToGrid) {
        const top = root.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    };

    const fetchAndRender = async (queryString, { pushHistory = true, scrollToGrid = false } = {}) => {
      const mainEl = getMainEl();
      if (mainEl) mainEl.classList.add('is-loading');

      const fetchParams = new URLSearchParams(queryString);
      fetchParams.set('section_id', sectionId);
      const fetchUrl = `${window.location.pathname}?${fetchParams.toString()}`;

      if (pushHistory) {
        pushBrowserHistory(queryString);
      }

      try {
        if (cache.has(fetchUrl)) {
          applySectionHtml(cache.get(fetchUrl), scrollToGrid);
          return;
        }

        if (activeAbort) activeAbort.abort();
        activeAbort = new AbortController();

        const res = await fetch(fetchUrl, { signal: activeAbort.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        cache.set(fetchUrl, html);
        applySectionHtml(html, scrollToGrid);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('[zs-collection-grid] Failed to update collection grid:', err);
        }
      } finally {
        const curMain = getMainEl();
        if (curMain) curMain.classList.remove('is-loading');
      }
    };

    const debouncedSubmit = debounce((form) => {
      const sortSelect = root.querySelector('[data-zs-sort-select]');
      const sortVal = sortSelect ? sortSelect.value : undefined;
      const queryString = buildFilterQuery(form, sortVal);
      fetchAndRender(queryString);
    }, 300);

    initPriceSliders(root);

    // 监听表单勾选变化与自定义价格提交事件
    root.addEventListener('change', (e) => {
      const form = e.target.closest('[data-zs-facets-form]');
      if (form) {
        if (e.target.matches('[data-zs-price-min], [data-zs-price-max], [data-zs-range-min], [data-zs-range-max]')) {
          return;
        }
        debouncedSubmit(form);
        return;
      }

      if (e.target.matches('[data-zs-sort-select]')) {
        const desktopForm = root.querySelector('[data-zs-facets-form="desktop"]') || root.querySelector('[data-zs-facets-form]');
        root.querySelectorAll('[data-zs-hidden-sort]').forEach((inp) => {
          inp.value = e.target.value;
        });
        const queryString = buildFilterQuery(desktopForm, e.target.value);
        fetchAndRender(queryString);
      }
    });

    root.addEventListener('zs:price-commit', (e) => {
      const form = e.target.closest('[data-zs-facets-form]');
      if (form) debouncedSubmit(form);
    });

    root.addEventListener('submit', (e) => {
      if (e.target.matches('[data-zs-facets-form]')) {
        e.preventDefault();
        debouncedSubmit(e.target);
      }
    });

    // 点击事件委托（抽屉开关、Show more、移除筛选、分页、+ 直接加购、色块切换）
    root.addEventListener('click', async (e) => {
      const drawerOpenBtn = e.target.closest('[data-zs-drawer-open]');
      if (drawerOpenBtn) {
        e.preventDefault();
        setDrawerOpen(true);
        return;
      }

      if (e.target.closest('[data-zs-drawer-close]') || e.target.closest('[data-zs-drawer-backdrop]')) {
        e.preventDefault();
        setDrawerOpen(false);
        return;
      }

      const showMoreBtn = e.target.closest('[data-zs-show-more]');
      if (showMoreBtn) {
        e.preventDefault();
        const groupBody = showMoreBtn.closest('.zs-cg-filter-group__body');
        if (!groupBody) return;
        const expanded = showMoreBtn.getAttribute('aria-expanded') === 'true';
        const nextExpanded = !expanded;
        groupBody.querySelectorAll('.zs-cg-filter-item.is-extra').forEach((item) => {
          item.classList.toggle('is-hidden', !nextExpanded);
        });
        showMoreBtn.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
        showMoreBtn.textContent = nextExpanded ? showMoreBtn.dataset.lessLabel : showMoreBtn.dataset.moreLabel;
        return;
      }

      const removeLink = e.target.closest('[data-zs-facet-remove]');
      if (removeLink) {
        e.preventDefault();
        const queryString = normalizeLinkQuery(removeLink.href);
        fetchAndRender(queryString);
        return;
      }

      const pageLink = e.target.closest('[data-zs-page-link]');
      if (pageLink) {
        e.preventDefault();
        const queryString = normalizeLinkQuery(pageLink.href);
        fetchAndRender(queryString, { pushHistory: true, scrollToGrid: true });
        return;
      }

      const swatchBtn = e.target.closest('[data-zs-card-swatch]');
      if (swatchBtn) {
        e.preventDefault();
        const card = swatchBtn.closest('[data-zs-product-card]');
        if (!card) return;

        card.querySelectorAll('[data-zs-card-swatch]').forEach((btn) => {
          btn.classList.toggle('is-active', btn === swatchBtn);
        });

        const imgUrl = swatchBtn.dataset.variantImage;
        const primaryImg = card.querySelector('.zs-cg-card__img--primary');
        if (imgUrl && primaryImg) {
          primaryImg.removeAttribute('srcset');
          primaryImg.src = imgUrl;
        }

        const quickAddBtn = card.querySelector('[data-zs-quick-add]');
        if (quickAddBtn && swatchBtn.dataset.variantId) {
          quickAddBtn.dataset.variantId = swatchBtn.dataset.variantId;
          quickAddBtn.disabled = swatchBtn.dataset.variantAvailable === 'false';
        }

        const priceWrap = card.querySelector('[data-zs-card-price]');
        if (priceWrap && swatchBtn.dataset.variantPrice) {
          const price = swatchBtn.dataset.variantPrice;
          const compare = swatchBtn.dataset.variantCompare;
          if (compare) {
            priceWrap.innerHTML = `<span class="zs-cg-price__sale">${price}</span><del class="zs-cg-price__compare">${compare}</del>`;
          } else {
            priceWrap.innerHTML = `<span class="zs-cg-price__regular">${price}</span>`;
          }
        }
        return;
      }

      const quickAddBtn = e.target.closest('[data-zs-quick-add]');
      if (quickAddBtn) {
        e.preventDefault();
        e.stopPropagation();

        if (quickAddBtn.classList.contains('is-loading') || quickAddBtn.disabled) return;
        const variantId = quickAddBtn.dataset.variantId;
        if (!variantId) return;

        quickAddBtn.classList.add('is-loading');
        quickAddBtn.disabled = true;

        if (typeof window.handleAddToCart === 'function') {
          window.handleAddToCart(
            `id=${encodeURIComponent(variantId)}&quantity=1`,
            1,
            {
              'Content-Type': 'application/x-www-form-urlencoded',
              'X-Requested-With': 'XMLHttpRequest'
            },
            () => {
              quickAddBtn.classList.remove('is-loading');
              quickAddBtn.disabled = false;
            }
          );
        } else {
          const addUrl = `${window.KROWN?.settings?.routes?.cart_add_url || '/cart/add'}.js`;
          fetch(addUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json'
            },
            body: JSON.stringify({ id: Number(variantId), quantity: 1 })
          })
            .then((res) => {
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              if (typeof window.refreshCart === 'function') {
                window.refreshCart();
              } else {
                window.location.href = window.KROWN?.settings?.routes?.cart_url || '/cart';
              }
            })
            .catch((err) => {
              console.error('[zs-collection-grid] Quick add failed:', err);
            })
            .finally(() => {
              quickAddBtn.classList.remove('is-loading');
              quickAddBtn.disabled = false;
            });
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const drawer = getDrawer();
        if (drawer && drawer.classList.contains('is-open')) {
          setDrawerOpen(false);
        }
      }
    });

    window.addEventListener('popstate', () => {
      const searchParams = new URLSearchParams(window.location.search);
      searchParams.delete('preview_theme_id');
      fetchAndRender(searchParams.toString(), { pushHistory: false, scrollToGrid: false });
    });
  };

  const boot = () => {
    document.querySelectorAll('[data-zs-collection-grid]').forEach(initCollectionGrid);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', (e) => {
    const target = e.target?.querySelector?.('[data-zs-collection-grid]') || (e.target?.matches?.('[data-zs-collection-grid]') ? e.target : null);
    if (target) initCollectionGrid(target);
  });
})();

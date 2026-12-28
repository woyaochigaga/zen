/* ==========================================================================
   ZenStorage 集合页商品网格与卡片交互脚本（Sale / Bundle / You May Also Like 共用）
   负责：
   1. AJAX 筛选、排序与分页（Section Rendering API，保留预览 view 参数）
   2. 价格双滑块同步与 Show more 折叠展开
   3. 移动端筛选抽屉控制
   4. 商品卡片颜色色块悬停预览与点击锁定（同步主图、副图抑制、价格、折扣角标与变体）
   5. 圆形 + 按钮：多规格打开 Quick Shop 右侧抽屉 / 单规格直接加购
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

  /* --------------------------------------------------------------------------
     通用加购函数（对接原生购物车抽屉 window.handleAddToCart，带 /cart/add.js 兜底）
     -------------------------------------------------------------------------- */
  const addVariantToCart = (variantId, quantity, { onDone } = {}) => {
    const qty = Math.max(1, Number(quantity) || 1);
    if (typeof window.handleAddToCart === 'function') {
      window.handleAddToCart(
        `id=${encodeURIComponent(variantId)}&quantity=${encodeURIComponent(qty)}`,
        qty,
        {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest'
        },
        (added) => {
          if (typeof onDone === 'function') onDone(added);
        }
      );
      return;
    }

    const addUrl = `${window.KROWN?.settings?.routes?.cart_add_url || '/cart/add'}.js`;
    fetch(addUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ id: Number(variantId), quantity: qty })
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (typeof window.refreshCart === 'function') {
          window.refreshCart();
        } else {
          window.location.href = window.KROWN?.settings?.routes?.cart_url || '/cart';
        }
        if (typeof onDone === 'function') onDone(true);
      })
      .catch((err) => {
        console.error('[zs-collection-grid] Quick add failed:', err);
        if (typeof onDone === 'function') onDone(false);
      });
  };

  /* --------------------------------------------------------------------------
     卡片视觉同步（色块悬停预览与点击锁定共用）
     -------------------------------------------------------------------------- */
  const applySwatchVisualToCard = (card, swatchBtn, { lock = false } = {}) => {
    if (!card || !swatchBtn) return;

    const imgUrl = swatchBtn.dataset.variantImage;
    const imgAlt = swatchBtn.dataset.variantAlt;
    const primaryImg = card.querySelector('.zs-cg-card__img--primary');
    if (imgUrl && primaryImg) {
      if (!primaryImg.dataset.origSrc) {
        primaryImg.dataset.origSrc = primaryImg.getAttribute('src') || '';
        primaryImg.dataset.origSrcset = primaryImg.getAttribute('srcset') || '';
      }
      primaryImg.removeAttribute('srcset');
      primaryImg.src = imgUrl;
      if (imgAlt) primaryImg.alt = imgAlt;
      card.classList.add('is-swatch-selected');
    }

    const priceWrap = card.querySelector('[data-zs-card-price]');
    if (priceWrap && swatchBtn.dataset.variantPrice) {
      const price = swatchBtn.dataset.variantPrice;
      const compare = swatchBtn.dataset.variantCompare;
      if (compare) {
        priceWrap.innerHTML = `<span class="zs-cg-price__sale">${escapeHtml(price)}</span><del class="zs-cg-price__compare">${escapeHtml(compare)}</del>`;
      } else {
        priceWrap.innerHTML = `<span class="zs-cg-price__regular">${escapeHtml(price)}</span>`;
      }
    }

    const badgesWrap = card.querySelector('[data-zs-card-badges]');
    if (badgesWrap) {
      const isAvailable = swatchBtn.dataset.variantAvailable !== 'false';
      const discountPct = Number(swatchBtn.dataset.variantDiscount) || 0;
      if (!isAvailable) {
        badgesWrap.innerHTML = '<span class="zs-cg-badge zs-cg-badge--soldout">Sold Out</span>';
      } else if (discountPct > 0) {
        badgesWrap.innerHTML = `<span class="zs-cg-badge zs-cg-badge--sale" data-zs-card-badge>Save ${discountPct}%</span>`;
      } else {
        badgesWrap.innerHTML = '';
      }
    }

    if (lock) {
      card.querySelectorAll('[data-zs-card-swatch]').forEach((btn) => {
        const isCurrent = btn === swatchBtn;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
      });

      const quickAddBtn = card.querySelector('[data-zs-quick-add]');
      if (quickAddBtn && swatchBtn.dataset.variantId) {
        quickAddBtn.dataset.variantId = swatchBtn.dataset.variantId;
      }
      if (swatchBtn.dataset.optionValue) {
        card.dataset.selectedColor = swatchBtn.dataset.optionValue;
      }
    }
  };

  /* --------------------------------------------------------------------------
     单例全局 Quick Shop 右侧抽屉
     -------------------------------------------------------------------------- */
  const QuickShop = (() => {
    let backdrop = null;
    let drawer = null;
    let bodyEl = null;
    let footerEl = null;
    let lastTrigger = null;
    let currentProduct = null;
    let selectedOptions = [];
    let currentVariant = null;
    let quantity = 1;

    const starSvg = '<svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor"><path d="M10 1.5l2.58 5.23 5.77.84-4.17 4.07.98 5.75L10 14.68l-5.16 2.71.98-5.75L1.65 7.57l5.77-.84L10 1.5z"/></svg>';

    const ensureDom = () => {
      if (drawer) return;

      backdrop = document.createElement('div');
      backdrop.className = 'zs-cg-scope zs-qs-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');

      drawer = document.createElement('aside');
      drawer.className = 'zs-cg-scope zs-qs-drawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.setAttribute('aria-hidden', 'true');
      drawer.setAttribute('aria-label', 'Quick Shop');
      drawer.innerHTML = `
        <div class="zs-qs-header">
          <span class="zs-qs-header__label">Quick Shop</span>
          <button type="button" class="zs-qs-close" data-zs-qs-close aria-label="Close Quick Shop">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M4 4L14 14M14 4L4 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
        <div class="zs-qs-body" data-zs-qs-body></div>
        <div class="zs-qs-footer" data-zs-qs-footer></div>
      `;

      document.body.appendChild(backdrop);
      document.body.appendChild(drawer);

      bodyEl = drawer.querySelector('[data-zs-qs-body]');
      footerEl = drawer.querySelector('[data-zs-qs-footer]');

      backdrop.addEventListener('click', close);
      drawer.querySelector('[data-zs-qs-close]').addEventListener('click', close);

      drawer.addEventListener('click', (e) => {
        const optBtn = e.target.closest('[data-zs-qs-opt]');
        if (optBtn && !optBtn.disabled) {
          const optIdx = Number(optBtn.dataset.optIndex);
          const val = optBtn.dataset.optValue;
          selectOption(optIdx, val);
          return;
        }

        const stepBtn = e.target.closest('[data-zs-qs-step]');
        if (stepBtn && !stepBtn.disabled) {
          const delta = Number(stepBtn.dataset.zsQsStep);
          const maxQty = getMaxQuantity(currentVariant);
          quantity = Math.max(1, Math.min(quantity + delta, maxQty));
          updateQtyUI();
          return;
        }

        const addBtn = e.target.closest('[data-zs-qs-add]');
        if (addBtn && !addBtn.disabled && currentVariant && currentVariant.available) {
          addBtn.disabled = true;
          addBtn.textContent = 'Adding…';
          addVariantToCart(currentVariant.id, quantity, {
            onDone: (ok) => {
              addBtn.disabled = !currentVariant?.available;
              addBtn.textContent = currentVariant?.available ? 'Add to Cart' : 'Unavailable';
              if (!footerEl.contains(addBtn)) return;
              if (ok || document.querySelector('#site-cart-sidebar .alert--error')) {
                close();
              } else {
                footerEl.querySelector('[role="alert"]').textContent = 'Please check your cart before trying again.';
              }
            }
          });
        }
      });
    };

    const getMaxQuantity = (variant) => {
      if (!variant || !variant.available) return 0;
      if (variant.inventory_management && variant.inventory_policy === 'deny' && typeof variant.inventory_quantity === 'number' && variant.inventory_quantity > 0) {
        return variant.inventory_quantity;
      }
      return 99;
    };

    const findMatchingVariant = (opts) => {
      if (!currentProduct) return null;
      return currentProduct.variants.find((v) =>
        opts.every((val, idx) => v.options[idx] === val)
      ) || null;
    };

    const hasAvailableVariantFor = (optIdx, value) => {
      if (!currentProduct) return false;
      return currentProduct.variants.some((v) => {
        if (!v.available || v.options[optIdx] !== value) return false;
        return selectedOptions.every((sel, idx) => idx === optIdx || v.options[idx] === sel);
      });
    };

    const existsAvailableWithOption = (optIdx, value) => {
      if (!currentProduct) return false;
      return currentProduct.variants.some((v) => v.available && v.options[optIdx] === value);
    };

    const selectOption = (optIdx, value) => {
      selectedOptions[optIdx] = value;
      let match = findMatchingVariant(selectedOptions);
      if (!match || !match.available) {
        const fallback = currentProduct.variants.find((v) => v.available && v.options[optIdx] === value);
        if (fallback) {
          match = fallback;
          selectedOptions = [...fallback.options];
        } else if (!match) {
          match = currentProduct.variants.find((v) => v.options[optIdx] === value) || currentProduct.variants[0];
          if (match) selectedOptions = [...match.options];
        }
      }
      currentVariant = match;
      const maxQty = getMaxQuantity(currentVariant);
      quantity = Math.max(1, Math.min(quantity, Math.max(1, maxQty)));
      render();
    };

    const updateQtyUI = () => {
      const out = footerEl?.querySelector('[data-zs-qs-qty]');
      const dec = footerEl?.querySelector('[data-zs-qs-step="-1"]');
      const inc = footerEl?.querySelector('[data-zs-qs-step="1"]');
      const maxQty = getMaxQuantity(currentVariant);
      if (out) out.textContent = String(quantity);
      if (dec) dec.disabled = quantity <= 1 || maxQty === 0;
      if (inc) inc.disabled = quantity >= maxQty || maxQty === 0;
    };

    const render = () => {
      if (!currentProduct || !currentVariant) return;
      const p = currentProduct;
      const v = currentVariant;
      const imgUrl = v.image || p.featured_image || '';
      const hasDiscount = v.compare_at_price > v.price && v.compare_formatted;

      let ratingHtml = '';
      if (p.reviews_count > 0 && p.rating_value > 0) {
        const pct = Math.min(100, Math.round((p.rating_value / 5) * 100));
        ratingHtml = `
          <div class="zs-cg-card__rating zs-qs-rating" aria-label="${escapeHtml(p.rating_value)} out of 5 stars, ${escapeHtml(p.reviews_count)} reviews">
            <span class="zs-cg-stars" aria-hidden="true">
              <span class="zs-cg-stars__track">${starSvg.repeat(5)}</span>
              <span class="zs-cg-stars__fill" style="width:${pct}%;">${starSvg.repeat(5)}</span>
            </span>
            <span class="zs-cg-rating__count">(${escapeHtml(p.reviews_count)})</span>
          </div>
        `;
      }

      const priceHtml = hasDiscount
        ? `<span class="zs-cg-price__sale">${escapeHtml(v.price_formatted)}</span><del class="zs-cg-price__compare">${escapeHtml(v.compare_formatted)}</del>${v.discount_percent > 0 ? `<span class="zs-cg-badge zs-cg-badge--sale" style="--zs-badge-bg:${escapeHtml(p.badge_bg || '#C78354')};--zs-badge-txt:${escapeHtml(p.badge_txt || '#F5F1EA')};">Save ${escapeHtml(v.discount_percent)}%</span>` : ''}`
        : `<span class="zs-cg-price__regular">${escapeHtml(v.price_formatted)}</span>`;

      const optionsHtml = (p.variants.length === 1 ? [] : p.options)
        .map((opt, idx) => {
          const currentVal = selectedOptions[idx] || '';
          if (opt.is_color) {
            const items = opt.values
              .map((valObj) => {
                const isSelected = valObj.value === currentVal;
                const isEnabled = existsAvailableWithOption(idx, valObj.value);
                const bgStyle = valObj.swatch_image
                  ? `background-image:url('${escapeHtml(valObj.swatch_image)}');`
                  : `background-color:${escapeHtml(valObj.swatch_color || '#DFD6C7')};`;
                return `<button type="button" class="zs-qs-swatch" data-zs-qs-opt data-opt-index="${idx}" data-opt-value="${escapeHtml(valObj.value)}" aria-label="${escapeHtml(valObj.value)}" aria-pressed="${isSelected ? 'true' : 'false'}" title="${escapeHtml(valObj.value)}" style="${bgStyle}" ${isEnabled ? '' : 'disabled'}></button>`;
              })
              .join('');
            return `<div class="zs-qs-option"><div class="zs-qs-option__label">${escapeHtml(opt.name)} <strong>${escapeHtml(currentVal)}</strong></div><div class="zs-qs-swatches">${items}</div></div>`;
          }

          const pills = opt.values
            .map((valObj) => {
              const isSelected = valObj.value === currentVal;
              const isEnabled = hasAvailableVariantFor(idx, valObj.value) || existsAvailableWithOption(idx, valObj.value);
              return `<button type="button" class="zs-qs-pill" data-zs-qs-opt data-opt-index="${idx}" data-opt-value="${escapeHtml(valObj.value)}" aria-pressed="${isSelected ? 'true' : 'false'}" ${isEnabled ? '' : 'disabled'}>${escapeHtml(valObj.value)}</button>`;
            })
            .join('');
          return `<div class="zs-qs-option"><div class="zs-qs-option__label">${escapeHtml(opt.name)} <strong>${escapeHtml(currentVal)}</strong></div><div class="zs-qs-pills">${pills}</div></div>`;
        })
        .join('');

      let stockClass = '';
      let stockLabel = 'In stock';
      if (!v.available) {
        stockClass = 'is-out';
        stockLabel = 'Out of stock';
      } else if (v.inventory_management && v.inventory_policy === 'deny' && v.inventory_quantity > 0 && v.inventory_quantity <= 5) {
        stockClass = 'is-low';
        stockLabel = `Only ${v.inventory_quantity} left`;
      }

      bodyEl.innerHTML = `
        <div class="zs-qs-media">
          ${imgUrl ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.title)} - ${escapeHtml(v.title)}">` : ''}
        </div>
        <h2 class="zs-qs-title">${escapeHtml(p.title)}</h2>
        ${ratingHtml}
        <div class="zs-qs-price-row" aria-live="polite">${priceHtml}</div>
        ${optionsHtml}
        <div class="zs-qs-stock ${stockClass}" role="status">${escapeHtml(stockLabel)}</div>
      `;

      footerEl.innerHTML = `
        <div role="alert"></div>
        <div class="zs-qs-buy">
          <div class="zs-qs-stepper" role="group" aria-label="Quantity">
            <button type="button" data-zs-qs-step="-1" aria-label="Decrease quantity">&minus;</button>
            <output data-zs-qs-qty aria-live="polite">${quantity}</output>
            <button type="button" data-zs-qs-step="1" aria-label="Increase quantity">+</button>
          </div>
          <button type="button" class="zs-qs-cta" data-zs-qs-add ${v.available ? '' : 'disabled'}>
            ${v.available ? 'Add to Cart' : 'Unavailable'}
          </button>
        </div>
        <a href="${escapeHtml(p.url)}" class="zs-qs-full-link">View Full Product Details</a>
      `;

      updateQtyUI();
    };

    const open = (productData, preferredVariantId, triggerEl) => {
      ensureDom();
      currentProduct = productData;
      lastTrigger = triggerEl || null;
      quantity = 1;

      // 同步触发容器上的自定义圆角 CSS 变量到挂载于 body 的抽屉
      const scopeEl = triggerEl?.closest('[data-zs-collection-grid], [data-zs-card-interactive]');
      if (scopeEl) {
        const cs = window.getComputedStyle(scopeEl);
        ['--zs-card-radius', '--zs-badge-radius', '--zs-btn-radius'].forEach((prop) => {
          const val = cs.getPropertyValue(prop).trim();
          if (val) drawer.style.setProperty(prop, val);
        });
      }

      const preferred = preferredVariantId
        ? productData.variants.find((v) => String(v.id) === String(preferredVariantId))
        : null;
      currentVariant = preferred || productData.variants.find((v) => v.available) || productData.variants[0];
      selectedOptions = currentVariant ? [...currentVariant.options] : [];

      render();
      bodyEl.scrollTop = 0;

      backdrop.classList.add('is-open');
      backdrop.setAttribute('aria-hidden', 'false');
      drawer.classList.add('is-open');
      drawer.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      drawer.querySelector('[data-zs-qs-close]')?.focus({ preventScroll: true });
    };

    const close = () => {
      if (!drawer || !drawer.classList.contains('is-open')) return;
      backdrop.classList.remove('is-open');
      backdrop.setAttribute('aria-hidden', 'true');
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastTrigger && document.contains(lastTrigger)) {
        lastTrigger.focus({ preventScroll: true });
      }
      lastTrigger = null;
    };

    const isOpen = () => Boolean(drawer && drawer.classList.contains('is-open'));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) {
        close();
      }
    });

    return { open, close, isOpen };
  })();

  /* --------------------------------------------------------------------------
     全局卡片交互委托（色块悬停预览、色块点击锁定、Quick Add / Quick Shop）
     覆盖所有 [data-zs-collection-grid] 与 [data-zs-card-interactive] 容器
     -------------------------------------------------------------------------- */
  const initCardInteractions = () => {
    if (document.documentElement.dataset.zsCardsBound === 'true') return;
    document.documentElement.dataset.zsCardsBound = 'true';

    const fineHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    document.addEventListener('pointerover', (e) => {
      if (!fineHover() || e.pointerType === 'touch') return;
      const swatchBtn = e.target.closest?.('[data-zs-card-swatch]');
      if (!swatchBtn) return;
      const card = swatchBtn.closest('[data-zs-product-card]');
      if (!card) return;
      applySwatchVisualToCard(card, swatchBtn, { lock: false });
    });

    document.addEventListener('pointerout', (e) => {
      if (!fineHover() || e.pointerType === 'touch') return;
      const swatchBtn = e.target.closest?.('[data-zs-card-swatch]');
      if (!swatchBtn) return;
      const group = swatchBtn.closest('[data-zs-swatch-group]');
      if (group && e.relatedTarget && group.contains(e.relatedTarget) && e.relatedTarget.closest?.('[data-zs-card-swatch]')) {
        return;
      }
      const card = swatchBtn.closest('[data-zs-product-card]');
      const activeSwatch = group?.querySelector('[data-zs-card-swatch].is-active');
      if (card && activeSwatch) {
        applySwatchVisualToCard(card, activeSwatch, { lock: false });
      }
    });

    document.addEventListener('click', (e) => {
      const container = e.target.closest('[data-zs-collection-grid], [data-zs-card-interactive]');
      if (!container) return;

      const swatchBtn = e.target.closest('[data-zs-card-swatch]');
      if (swatchBtn) {
        e.preventDefault();
        e.stopPropagation();
        const card = swatchBtn.closest('[data-zs-product-card]');
        applySwatchVisualToCard(card, swatchBtn, { lock: true });
        return;
      }

      const quickAddBtn = e.target.closest('[data-zs-quick-add]');
      if (quickAddBtn) {
        e.preventDefault();
        e.stopPropagation();
        if (quickAddBtn.classList.contains('is-loading') || quickAddBtn.disabled) return;

        const card = quickAddBtn.closest('[data-zs-product-card]');
        // 数据异常时跳转详情供顾客确认，不能把打开面板当成加购。
        try {
          const productData = JSON.parse(card.querySelector('[data-zs-product-json]').textContent);
          QuickShop.open(productData, quickAddBtn.dataset.variantId, quickAddBtn);
        } catch (err) {
          console.error('[zs-collection-grid] Quick Shop unavailable:', err);
          window.location.assign(quickAddBtn.dataset.productUrl);
        }
      }
    });
  };

  /* --------------------------------------------------------------------------
     价格双滑块与集合网格 AJAX 筛选
     -------------------------------------------------------------------------- */
  const syncPriceSliderVisual = (rangeBox) => {
    const maxLimit = Number(rangeBox.dataset.max) || 100;
    const rangeMin = rangeBox.querySelector('[data-zs-range-min]');
    const rangeMax = rangeBox.querySelector('[data-zs-range-max]');
    const fill = rangeBox.querySelector('[data-zs-price-fill]');
    if (!rangeMin || !rangeMax || !fill) return;

    const minVal = Math.max(0, Math.min(Number(rangeMin.value) || 0, maxLimit));
    const maxVal = Math.max(minVal, Math.min(Number(rangeMax.value), maxLimit));
    const leftPct = (minVal / maxLimit) * 100;
    const rightPct = (maxVal / maxLimit) * 100;

    // 原生滑块的实际行程等于控件宽度减去圆点直径。
    fill.style.left = `calc(${leftPct}% + ${8 - leftPct * 0.16}px)`;
    fill.style.right = `calc(${100 - rightPct}% + ${rightPct * 0.16 - 8}px)`;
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

      // 点击轨道时移动最近的滑块，直接拖动滑块仍走浏览器原生事件。
      const slider = box.querySelector('[data-zs-price-slider]');
      slider.addEventListener('click', (event) => {
        if (event.target !== slider) return;
        const track = slider.querySelector('.zs-cg-price__track').getBoundingClientRect();
        const value = Math.min(1, Math.max(0, (event.clientX - track.left) / track.width)) * maxLimit;
        const range = value < (Number(rangeMin.value) + Number(rangeMax.value)) / 2 ? rangeMin : rangeMax;
        range.value = String(value);
        range.dispatchEvent(new Event('input'));
      });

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
        let maxV = inputMax.value === '' ? maxLimit : Math.max(0, Math.min(Number(inputMax.value), maxLimit));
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
        if (state.has(key)) det.open = state.get(key);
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
        if (currentEl && nextEl) currentEl.innerHTML = nextEl.innerHTML;
      });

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

      const curMobileBtn = root.querySelector('[data-zs-drawer-open]');
      const nextMobileBtn = incomingRoot.querySelector('[data-zs-drawer-open]');
      if (curMobileBtn && nextMobileBtn) curMobileBtn.innerHTML = nextMobileBtn.innerHTML;

      const nextSort = incomingRoot.querySelector('[data-zs-sort-select]');
      const curSort = root.querySelector('[data-zs-sort-select]');
      if (curSort && nextSort) curSort.value = nextSort.value;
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

      if (pushHistory) pushBrowserHistory(queryString);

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

    root.addEventListener('click', (e) => {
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
    initCardInteractions();
    document.querySelectorAll('[data-zs-collection-grid]').forEach(initCollectionGrid);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', (e) => {
    initCardInteractions();
    const target = e.target?.querySelector?.('[data-zs-collection-grid]') || (e.target?.matches?.('[data-zs-collection-grid]') ? e.target : null);
    if (target) initCollectionGrid(target);
  });
})();

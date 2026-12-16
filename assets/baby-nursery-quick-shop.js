/* 仅扩展 Baby 页展示和生命周期；规格匹配、库存判断及加购继续复用主题组件。 */
(() => {
  if (window.babyNurseryInitialized) return;
  window.babyNurseryInitialized = true;

  // card 为当前卡片；前序选项限制后序选项，缺货组合禁用但保留可读名称。
  const updateCardOptions = (card, variant, selected = false) => {
    const variants = card.querySelector('product-variants').getVariantData();
    card.querySelectorAll('[data-baby-card-option]').forEach((button) => {
      const index = Number(button.dataset.optionIndex);
      button.disabled = !variants.some((candidate) => candidate.available && candidate.options[index] === button.dataset.optionValue && candidate.options.slice(0, index).every((value, position) => value === variant.options[position]));
      button.setAttribute('aria-pressed', String(selected && variant.options[index] === button.dataset.optionValue));
    });
  };

  // drawer 提供主题已格式化价格和图片，让卡片与抽屉共用一个已选变体。
  const syncCard = (drawer, variant) => {
    const card = drawer.closest('.baby-product-card');
    if (!card || !variant) return;
    card.dataset.selectedVariant = variant.id;
    const price = card.querySelector('.baby-product-card__price');
    price.innerHTML = drawer.querySelector('[data-baby-quick-shop-price]').innerHTML;
    price.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    const onSale = variant.compare_at_price > variant.price;
    price.classList.toggle('baby-product-card__price--sale', onSale);
    card.querySelector('.baby-product-card__badge').hidden = !onSale;
    const image = card.querySelector('img.baby-product-card__image');
    const drawerImage = drawer.querySelector('[data-baby-quick-shop-image]');
    if (image && drawerImage) {
      image.removeAttribute('srcset');
      image.src = drawerImage.src;
      image.alt = drawerImage.alt;
    }
    card.querySelectorAll('.baby-product-card__image-link, .baby-product-card__title').forEach((link) => {
      link.href = `${card.dataset.babyProductUrl}?variant=${variant.id}`;
    });
    updateCardOptions(card, variant, true);
    const status = card.querySelector('[data-baby-card-status]');
    if (status) status.textContent = `${variant.options.join(' / ')} — ${variant.available ? 'In stock' : 'Sold out'}`;
  };

  // 设置全部规格后触发一次主题 change；不直接改隐藏 ID，避免绕过库存和价格更新。
  const selectCardOption = (button) => {
    if (button.disabled) return;
    const card = button.closest('.baby-product-card');
    const selector = card.querySelector('[data-baby-card-drawer] product-variants');
    const variants = selector.getVariantData();
    const current = selector.currentVariant || variants.find((variant) => variant.available) || variants[0];
    const index = Number(button.dataset.optionIndex);
    const options = [...current.options];
    options[index] = button.dataset.optionValue;
    const variant = variants.find((candidate) => candidate.available && candidate.options.every((value, position) => value === options[position])) || variants.find((candidate) => candidate.available && candidate.options.slice(0, index + 1).every((value, position) => value === options[position]));
    if (!variant) return;
    selector.querySelectorAll('[data-js-product-variant-container]').forEach((container, position) => {
      if (container.dataset.jsProductVariantContainer === 'radio') {
        container.querySelectorAll('input').forEach((input) => { input.checked = input.value === variant.options[position]; });
      } else {
        container.value = variant.options[position];
      }
    });
    selector.dispatchEvent(new Event('change', { bubbles: true }));
  };

  // drawer 为当前抽屉；无变体专属图片时恢复主图，避免沿用上一规格的图片。
  const syncVariant = (drawer) => {
    const variants = drawer.querySelector('product-variants');
    const variant = variants.currentVariant || (!variants.hasAttribute('data-has-variants') ? variants.getVariantData()[0] : null);
    const price = drawer.querySelector('[data-baby-quick-shop-price]');
    const hiddenPrice = drawer.querySelector('[data-js-quick-buy-product-price]');
    const availability = drawer.querySelector('[data-baby-quick-shop-availability]');
    const image = drawer.querySelector('[data-baby-quick-shop-image]');
    const button = drawer.querySelector('[data-js-product-add-to-cart]');
    const details = drawer.querySelector('.baby-quick-shop__details');
    const quantity = drawer.querySelector('input[name="quantity"]');
    button.disabled = !variant?.available;
    availability.textContent = variant ? (variant.available ? 'In stock' : 'Sold out') : 'Choose available options';
    if (!variant) return;
    price.innerHTML = hiddenPrice.innerHTML;
    const variantImage = drawer.querySelector(`[data-baby-variant-image="${variant.id}"]`);
    if (image) {
      image.src = variantImage?.dataset.src || image.dataset.defaultSrc;
      image.alt = variantImage?.dataset.alt || image.dataset.defaultAlt;
    }
    details.href = `${details.dataset.productUrl}?variant=${variant.id}`;
    const rule = variant.quantity_rule || { min: 1, increment: 1 };
    quantity.min = rule.min;
    quantity.step = rule.increment;
    quantity.max = rule.max || '';
    quantity.value = rule.min;
  };

  // 筛选会替换列表 DOM，只初始化新抽屉；数量放在主题表单内、加购按钮前。
  const initDrawers = (root = document) => {
    root.querySelectorAll('[data-baby-quick-shop]:not([data-ready])').forEach((drawer) => {
      drawer.dataset.ready = 'true';
      const form = drawer.querySelector('form[data-type="add-to-cart-form"]');
      const button = form.querySelector('[type="submit"]');
      form.insertBefore(drawer.querySelector('.baby-quick-shop__quantity'), button);
      drawer.querySelector('product-variants').addEventListener('VARIANT_CHANGE', () => {
        syncVariant(drawer);
        syncCard(drawer, drawer.querySelector('product-variants').currentVariant);
      });
      syncVariant(drawer);
      const selector = drawer.querySelector('product-variants');
      updateCardOptions(drawer.closest('.baby-product-card'), selector.currentVariant || selector.getVariantData()[0]);
      form.addEventListener('submit', (event) => {
        if (button.disabled || !form.reportValidity()) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);

      // 兼容主题关闭按钮、Escape 和遮罩关闭，并恢复触发器焦点。
      let wasOpen = false;
      new MutationObserver(() => {
        const isOpen = drawer.classList.contains('sidebar--opened');
        if (wasOpen && !isOpen && !document.querySelector('sidebar-drawer.sidebar--opened')) {
          drawer._babyTrigger?.focus({ preventScroll: true });
        }
        wasOpen = isOpen;
      }).observe(drawer, { attributes: true, attributeFilter: ['class'] });
    });
  };

  document.addEventListener('click', (event) => {
    const option = event.target.closest('[data-baby-card-option]');
    if (option) selectCardOption(option);
    const trigger = event.target.closest('[data-baby-quick-shop-trigger]');
    if (trigger) {
      const drawer = document.getElementById(trigger.dataset.babyQuickShopTarget);
      drawer._babyTrigger = trigger;
      drawer.show();
      trigger.setAttribute('aria-expanded', 'true');
      drawer.querySelector('[data-js-close]').focus({ preventScroll: true });
    }
    const quantityButton = event.target.closest('[data-baby-quantity-change]');
    if (quantityButton) {
      const input = quantityButton.closest('.baby-quick-shop__quantity').querySelector('input');
      if (quantityButton.dataset.babyQuantityChange === 'increase') input.stepUp();
      else input.stepDown();
    }
    const clear = event.target.closest('#main:has(.zen-baby-styles) .js-facet-remove');
    if (clear) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const url = new URL(clear.href);
      url.searchParams.set('view', 'baby-nursery');
      document.querySelector('facet-filters-form').onSubmitForm(url.searchParams.toString());
    }
  }, true);

  // 价格段先转换成原生 min/max；清除只用于 UI 的 radio 字段。
  document.addEventListener('input', (event) => {
    const range = event.target.closest('[data-baby-price-range]');
    if (range) {
      const group = range.closest('.baby-filter');
      group.querySelector('[data-baby-price-min]').value = range.dataset.min;
      group.querySelector('[data-baby-price-max]').value = range.dataset.max;
    } else if (event.target.matches('[data-baby-price-min], [data-baby-price-max]')) {
      event.target.closest('.baby-filter').querySelectorAll('[data-baby-price-range]').forEach((preset) => { preset.checked = false; });
    }
  }, true);
  document.addEventListener('formdata', (event) => {
    if (event.target.closest('.baby-filters')) {
      event.formData.delete('baby-price-desktop');
      event.formData.delete('baby-price-mobile');
    }
  });

  // Tab 在当前抽屉内循环；主题仍负责 Escape 和页面滚动锁定。
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const drawer = document.querySelector('[data-baby-quick-shop].sidebar--opened');
    if (!drawer) return;
    const focusable = [...drawer.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled)')].filter((element) => element.getClientRects().length);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  Promise.all(['quick-buy', 'product-variants', 'sidebar-drawer'].map((name) => customElements.whenDefined(name))).then(() => {
    initDrawers();
    const main = document.getElementById('main');
    new MutationObserver((records) => {
      if (records.some((record) => [...record.addedNodes].some((node) => node.nodeType === 1 && (node.matches('[data-baby-quick-shop]') || node.querySelector('[data-baby-quick-shop]'))))) {
        initDrawers(main);
      }
    }).observe(main, { childList: true, subtree: true });
  });
})();

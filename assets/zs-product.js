// root 是页面或 Shopify 编辑器刚加载的区块；变体规格优先于商品级内容。
function zsBindProductAccordions(root = document) {
  root.querySelectorAll('product-page').forEach((productPage) => {
    const picker = productPage.querySelector('product-variants[data-main-product-variants]');
    if (!picker || picker.dataset.zsAccordionsBound === 'true') return;

    const accordions = productPage.querySelectorAll('[data-zs-variant-accordion]');
    if (!accordions.length) return;

    const update = () => {
      const variantId = String(picker.currentVariant?.id || '');
      accordions.forEach((accordion) => {
        let hasMatch = false;
        accordion.querySelectorAll('[data-zs-variant-content]').forEach((content) => {
          const isMatch = content.dataset.zsVariantContent === variantId;
          content.hidden = !isMatch;
          hasMatch ||= isMatch;
        });
        const fallback = accordion.querySelector('[data-zs-fallback-content]');
        if (fallback) fallback.hidden = hasMatch || !fallback.textContent.trim();
        accordion.hidden = !hasMatch && (!fallback || fallback.hidden);
      });
    };

    picker.addEventListener('VARIANT_CHANGE', update);
    picker.dataset.zsAccordionsBound = 'true';
    update();
  });
}

zsBindProductAccordions();
document.addEventListener('shopify:section:load', (event) => zsBindProductAccordions(event.target));

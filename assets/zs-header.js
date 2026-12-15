/* ==========================================================================
   ZenStorage 全局导航交互脚本
   负责桌面下拉菜单、移动端抽屉菜单，以及桥接主题原生搜索/购物车侧边抽屉
   ========================================================================== */

(() => {
  const initZsHeader = () => {
    const headers = document.querySelectorAll('[data-zs-header]');
    if (!headers.length) return;

    headers.forEach((header) => {
      if (header.dataset.zsHeaderInit === 'true') return;
      header.dataset.zsHeaderInit = 'true';

      const navItems = header.querySelectorAll('[data-zs-nav-item]');
      const closeAllDropdowns = () => {
        navItems.forEach((item) => {
          item.classList.remove('is-open');
          const btn = item.querySelector('[data-zs-nav-trigger]');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
      };

      // 桌面端下拉菜单点击/键盘切换（适配触屏平板与无障碍访问）
      navItems.forEach((item) => {
        const trigger = item.querySelector('[data-zs-nav-trigger]');
        const dropdown = item.querySelector('.zs-hf-dropdown');
        if (!trigger || !dropdown) return;

        trigger.addEventListener('click', (e) => {
          // 如果本身是按钮或首次点击打开下拉，阻止误跳转以便展开子菜单
          const isOpen = item.classList.contains('is-open');
          if (trigger.tagName === 'BUTTON' || !isOpen) {
            e.preventDefault();
            closeAllDropdowns();
            if (!isOpen) {
              item.classList.add('is-open');
              trigger.setAttribute('aria-expanded', 'true');
            }
          }
        });
      });

      document.addEventListener('click', (e) => {
        if (!header.contains(e.target)) {
          closeAllDropdowns();
        }
      });

      // 移动端菜单抽屉控制
      const drawerId = header.getAttribute('data-drawer-id');
      const drawer = drawerId ? document.getElementById(drawerId) : null;
      const backdrop = drawerId ? document.getElementById(`${drawerId}-backdrop`) : null;
      const openBtn = header.querySelector('[data-zs-drawer-open]');
      const closeBtn = drawer ? drawer.querySelector('[data-zs-drawer-close]') : null;

      const setDrawerOpen = (open) => {
        if (!drawer) return;
        drawer.classList.toggle('is-open', open);
        drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (backdrop) backdrop.classList.toggle('is-open', open);
        if (openBtn) openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        document.body.style.overflow = open ? 'hidden' : '';
      };

      if (openBtn && drawer) {
        openBtn.addEventListener('click', () => setDrawerOpen(true));
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', () => setDrawerOpen(false));
      }
      if (backdrop) {
        backdrop.addEventListener('click', () => setDrawerOpen(false));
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

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeAllDropdowns();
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

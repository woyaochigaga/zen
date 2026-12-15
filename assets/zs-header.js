/* ==========================================================================
   ZenStorage 全局导航交互脚本
   负责全宽 Mega-Menu（悬停 + 点击 + 页面遮罩）、智能滚动显隐、
   移动端抽屉菜单，以及桥接主题原生搜索/购物车侧边抽屉
   ========================================================================== */

(() => {
  const initZsHeader = () => {
    const roots = document.querySelectorAll('[data-zs-header]');
    if (!roots.length) return;

    roots.forEach((root) => {
      if (root.dataset.zsHeaderInit === 'true') return;
      root.dataset.zsHeaderInit = 'true';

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

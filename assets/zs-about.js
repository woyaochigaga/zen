(() => {
  // 页面默认可见；仅增强首次进入视口的区块，关闭脚本不影响阅读和链接。
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches || window.Shopify?.designMode || !('IntersectionObserver' in window)) return;

  // 每个节点只播放一次，图文共用一层动画以保持边缘齐平。
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      entry.target.classList.add('zs-about-enter');
      entry.target.addEventListener('animationend', () => entry.target.classList.remove('zs-about-enter'), { once: true });
    });
  }, { rootMargin: '0px 0px -5% 0px' });

  document.querySelectorAll('[data-zs-about-reveal]').forEach(element => observer.observe(element));

  // 用户运行中开启减少动态效果时，立即停止待播动画。
  motion.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    document.querySelectorAll('.zs-about-enter').forEach(element => element.classList.remove('zs-about-enter'));
  });
})();

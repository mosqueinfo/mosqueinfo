/* Mosque Info: the loading indicator, an Islamic rosette (twelve petals turning around a gold star).
   Any element with class "moonld" shows it. Shared by the app, the TV and the admin console.
   (Kept the name MF_MOON / moonld so every screen that already shows a loader keeps working.) */
(function () {
  var SVG = '<svg viewBox="0 0 96 96" class="rosv" aria-hidden="true">    <g class="pt"><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(0 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(30 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(60 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(90 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(120 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(150 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(180 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(210 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(240 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(270 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(300 48 48)"/><ellipse cx="48" cy="28" rx="7" ry="20" transform="rotate(330 48 48)"/></g>    <circle class="ring" cx="48" cy="48" r="44"/>    <g class="in"><polygon points="48.00,35.00 51.77,41.47 59.26,41.50 55.54,48.00 59.26,54.50 51.77,54.53 48.00,61.00 44.23,54.53 36.74,54.50 40.46,48.00 36.74,41.50 44.23,41.47"/></g></svg>';
  function svg() { return SVG; }
  function set(el, p) { // pull to refresh: petals appear one by one and turn with the pull
    var g = el.querySelector('.pt'); if (!g) return;
    var n = Math.round(Math.min(1, Math.max(0, p * 2)) * 12), e = g.querySelectorAll('ellipse');
    for (var i = 0; i < e.length; i++) e[i].style.opacity = i < n ? 1 : 0;
    g.style.transform = 'rotate(' + (p * 240) + 'deg)';
  }
  function f() {
    var els = document.querySelectorAll('.moonld:empty');
    for (var i = 0; i < els.length; i++) els[i].innerHTML = svg();
  }
  // fill each new or emptied loader as soon as it is added (observer callbacks run before the next paint); no work while idle
  if (window.MutationObserver) new MutationObserver(f).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  else setInterval(f, 100);
  f();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f);
  window.MF_MOON = { svg: svg, set: set };
})();

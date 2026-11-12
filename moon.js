/* Mosque Info: the moon used for every loading indicator. Any element with class "moonld" shows the moon
   going through its phases (new, crescent, half, full and back), drawn from real moon photographs
   (icons/moon-phases.webp: 45 frames side by side). Shared by the app, the TV and the admin console. */
(function () {
  var N = 45;
  function svg() { return '<span class="mspr" aria-hidden="true"></span>'; }
  function set(el, p) { // p: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter
    var s = el.classList && el.classList.contains('mspr') ? el : el.querySelector('.mspr'); if (!s) return;
    var i = Math.round((((p % 1) + 1) % 1) * (N - 1));
    s.style.backgroundPosition = (i / (N - 1) * 100) + '% 0';
  }
  function f(now) {
    var els = document.querySelectorAll('.moonld:not(.moonctl)');
    for (var i = 0; i < els.length; i++) { if (!els[i].firstChild) els[i].innerHTML = svg(); set(els[i], now / 4200); }
    requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
  window.MF_MOON = { svg: svg, set: set };
})();

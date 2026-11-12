/* Mosque Info: the moon used for every loading indicator. Any element with class "moonld" shows a moon
   going through its phases (new, crescent, half, full and back). Shared by the app, the TV and the admin console. */
(function () {
  var MID = 0;
  function d(p) { // lit part for phase p (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter)
    p = ((p % 1) + 1) % 1; if (p < 0.015 || p > 0.985) return 'M16 16Z';
    var rx = Math.abs(Math.cos(p * 2 * Math.PI)) * 11, w = p < 0.5, sw = w ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1);
    return 'M16 5A11 11 0 0 ' + (w ? 1 : 0) + ' 16 27A' + rx.toFixed(2) + ' 11 0 0 ' + sw + ' 16 5Z';
  }
  function svg() {
    var n = ++MID, g = 'mg' + n, c = 'mc' + n, b = 'mb' + n;
    return '<svg viewBox="4 4 24 24" class="msvg" aria-hidden="true"><defs><radialGradient id="' + g + '" cx="13" cy="12" r="15" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0" stop-color="#fbfaf6"/><stop offset=".55" stop-color="#e9e7e0"/><stop offset="1" stop-color="#c8c5bc"/></radialGradient>' +
      '<clipPath id="' + c + '"><path class="mclip" d="M16 16Z"/></clipPath><filter id="' + b + '" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.3"/></filter></defs>' +
      '<circle cx="16" cy="16" r="11" class="mdark"/><path class="mlit" fill="url(#' + g + ')" d="M16 16Z"/>' +
      // soft grey "seas" like the real moon's face, only on the lit part
      '<g clip-path="url(#' + c + ')"><g filter="url(#' + b + ')" fill="#9a978f" opacity=".3"><ellipse cx="13" cy="12.5" rx="3.6" ry="2.6"/><ellipse cx="18.5" cy="13.5" rx="2.6" ry="2.2"/><ellipse cx="17" cy="19" rx="3.2" ry="2"/><ellipse cx="11.8" cy="18.4" rx="1.8" ry="1.4"/></g></g></svg>';
  }
  function set(el, p) { var v = d(p), a = el.querySelector('.mlit'), k = el.querySelector('.mclip'); if (a) a.setAttribute('d', v); if (k) k.setAttribute('d', v); }
  function f(now) {
    var els = document.querySelectorAll('.moonld');
    for (var i = 0; i < els.length; i++) { if (!els[i].firstChild) els[i].innerHTML = svg(); set(els[i], now / 2600); }
    requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
  window.MF_MOON = { svg: svg, set: set };
})();

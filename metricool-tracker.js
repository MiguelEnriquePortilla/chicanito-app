/* Metricool: one page view on public production pages only. */
(function () {
  'use strict';
  var pages = {
    'chicanito.app': ['/', '/index.html', '/checkout.html', '/confirmacion.html'],
    'www.chicanito.app': ['/', '/index.html', '/checkout.html', '/confirmacion.html'],
    'verysabrosito.chicanito.app': ['/', '/index.html', '/menu/', '/historia/', '/eventos/',
      '/chicken-chicania/', '/chicanito-movil/', '/visitanos/', '/instalar/',
      '/privacidad/', '/offline/', '/404/', '/404.html']
  };
  var host = location.hostname;
  if (location.protocol !== 'https:' || !Object.prototype.hasOwnProperty.call(pages, host) ||
      pages[host].indexOf(location.pathname) === -1 || window.__chicanitoMetricoolStarted) return;
  // Never send order URLs, credential fragments or unrecognized query parameters.
  if (location.hash && !/^#[a-z][a-z0-9_-]*$/i.test(location.hash)) return;
  if (location.search) {
    if (/^\/(?:checkout|confirmacion)\.html$/.test(location.pathname)) return;
    if (!location.search.slice(1).split('&').every(function (part) {
      return /^(utm_(source|medium|campaign|term|content|id|source_platform)|fbclid|gclid|ttclid|msclkid|wbraid|gbraid)$/i.test(part.split('=')[0]);
    })) return;
  }
  window.__chicanitoMetricoolStarted = true;
  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://tracker.metricool.com/resources/be.js';
  script.onload = function () {
    script.onload = null;
    if (window.beTracker && typeof window.beTracker.t === 'function') {
      window.beTracker.t({hash: '1cfdd9ef7147685ac6ff91e832377507'});
    }
  };
  document.head.appendChild(script);
})();

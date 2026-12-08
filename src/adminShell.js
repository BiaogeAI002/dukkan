'use strict';

// First-paint shell for /admin. The server fills lang/dir/title so the page opens in
// the shop's language (or the admin's saved language cookie) before admin.js runs;
// admin.js then re-applies the admin's own choice from localStorage.
function adminShell({ lang, dir, title }) {
  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>${title}</title>
<link rel="icon" href="/img/icon.svg">
<link rel="manifest" href="/admin.webmanifest">
<link rel="apple-touch-icon" href="/img/icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#0f766e">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap">
<link rel="stylesheet" href="/css/admin.css?v=1.5.0">
</head>
<body>
<div id="app"><div class="boot">🏪</div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="/js/admin.js?v=1.5.0"></script>
</body>
</html>
`;
}

module.exports = { adminShell };

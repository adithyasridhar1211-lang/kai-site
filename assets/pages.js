// On a phone the page bar scrolls sideways: bring the page you're on into view.
(() => {
    const cur = document.querySelector('.pages__scroll [aria-current="page"]');
    const bar = cur && cur.parentElement;
    if (!bar || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollLeft = cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2;
})();

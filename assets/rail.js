// Home page: press in the side key for the section you're reading.
// A section counts as current once its top has passed a line a third of the way down the screen.
(() => {
    const links = [...document.querySelectorAll('.rail a[href^="#"]')];
    const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
    if (!sections.length) return;

    let current = null;
    const update = () => {
        const line = window.innerHeight / 3;
        let pick = sections[0];
        for (const s of sections) if (s.getBoundingClientRect().top <= line) pick = s;
        // at the very bottom, the last section is the one being read even if it's short
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) pick = sections[sections.length - 1];
        if (pick === current) return;
        current = pick;
        for (const a of links) {
            const on = a.getAttribute('href') === '#' + pick.id;
            a.classList.toggle('is-current', on);
            if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
        }
    };

    let queued = false;
    window.addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
})();

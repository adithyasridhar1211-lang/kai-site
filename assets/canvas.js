// A small Figma-like viewer for the boards exported from the Figma file.
//
// Scroll (or pinch) to zoom at the pointer; drag with the left or middle mouse button, or one finger, to move.
// On a phone: pinch to zoom, drag with one finger, double-tap to zoom in (double-tap when fully in goes back out).
// + / - zoom, 0 fits everything, arrow keys move. The view can't leave the boards: past the edge there is only a
// margin of canvas, and fully zoomed out the boards fit the screen.
//
// Each board is drawn from three levels of the same render: a small overview, then 1x and 2x tiles, of which
// only the ones on screen are loaded. See assets/boards/boards.json (written when the boards are exported).

(async () => {
    const vp = document.querySelector('.viewport');
    if (!vp) return;
    const world = vp.querySelector('.world');
    const layout = JSON.parse(vp.dataset.boards);          // [{name, label, x, y}]
    const manifest = await (await fetch('assets/boards/boards.json')).json();

    const MARGIN = 200;          // canvas around the boards, in board pixels
    const MAX_SCALE = 2;         // the sharpest tiles are 2x
    const boards = layout.map((b) => ({ ...b, ...manifest[b.name] }));

    // bounds of everything, with the margin
    const bx0 = Math.min(...boards.map((b) => b.x)) - MARGIN;
    const by0 = Math.min(...boards.map((b) => b.y)) - MARGIN;
    const bx1 = Math.max(...boards.map((b) => b.x + b.w)) + MARGIN;
    const by1 = Math.max(...boards.map((b) => b.y + b.h)) + MARGIN;

    // DOM: one element per board, with its overview image and a layer for tiles; labels sit on screen
    const labels = [];
    for (const b of boards) {
        const el = document.createElement('div');
        el.className = 'board';
        Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' });
        const ov = new Image();
        ov.className = 'ov'; ov.alt = ''; ov.decoding = 'async';
        ov.src = `assets/boards/${b.name}/ov.webp`;
        el.appendChild(ov);
        world.appendChild(el);
        b.el = el;
        b.tiles = new Map();                                 // key -> img
        if (b.label) {
            const l = document.createElement('div');
            l.className = 'frame-label';
            l.textContent = b.label;
            vp.appendChild(l);
            labels.push({ el: l, b });
        }
    }

    let s = 1, tx = 0, ty = 0;
    const size = () => ({ w: vp.clientWidth, h: vp.clientHeight });
    const fitScale = () => { const { w, h } = size(); return Math.min(w / (bx1 - bx0), h / (by1 - by0)); };
    const minScale = () => Math.min(fitScale(), MAX_SCALE);

    function clamp() {
        const { w, h } = size();
        s = Math.min(Math.max(s, minScale()), MAX_SCALE);
        const cw = (bx1 - bx0) * s, ch = (by1 - by0) * s;
        tx = cw <= w ? (w - cw) / 2 - bx0 * s : Math.min(-bx0 * s, Math.max(w - bx1 * s, tx));
        ty = ch <= h ? (h - ch) / 2 - by0 * s : Math.min(-by0 * s, Math.max(h - by1 * s, ty));
    }

    const zoomOut = document.querySelector('[data-zoom="out"]');
    const zoomIn = document.querySelector('[data-zoom="in"]');
    const readout = document.querySelector('.hud output');
    const hint = document.querySelector('.hud--left');
    const touch = matchMedia('(pointer: coarse)').matches;
    if (hint && touch) hint.textContent = 'Pinch to zoom, drag to move';
    let hintTimer = setTimeout(() => hint && hint.classList.add('is-gone'), 6000);
    const used = () => { if (hint && !hint.classList.contains('is-gone')) { clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('is-gone'), 1500); } };

    let tileQueued = false;
    function render() {
        clamp();
        world.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
        for (const { el, b } of labels) {
            el.style.left = b.x * s + tx + 'px';
            el.style.top = b.y * s + ty + 'px';
        }
        if (readout) readout.value = Math.round(s * 100) + '%';
        if (!tileQueued) { tileQueued = true; setTimeout(() => { tileQueued = false; tiles(); }, 60); }
    }

    function tiles() {
        const { w, h } = size();
        const px = s * (window.devicePixelRatio || 1);
        const level = px <= 0.5 ? null : px <= 1 ? 'l1' : 'l2';
        // the part of the world on screen, plus a little
        const pad = 256 / s;
        const vx0 = -tx / s - pad, vy0 = -ty / s - pad, vx1 = (w - tx) / s + pad, vy1 = (h - ty) / s + pad;
        for (const b of boards) {
            const want = new Set();
            if (level) {
                const L = b.levels[level];
                const step = L.tile / L.scale;                  // tile size in board pixels
                const c0 = Math.max(0, Math.floor((vx0 - b.x) / step)), c1 = Math.min(L.cols - 1, Math.floor((vx1 - b.x) / step));
                const r0 = Math.max(0, Math.floor((vy0 - b.y) / step)), r1 = Math.min(L.rows - 1, Math.floor((vy1 - b.y) / step));
                for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
                    const key = `${level}/${c}_${r}`;
                    want.add(key);
                    if (b.tiles.has(key)) continue;
                    const img = new Image();
                    img.alt = ''; img.decoding = 'async';
                    img.style.left = c * step + 'px'; img.style.top = r * step + 'px';
                    img.style.opacity = '0';
                    img.onload = () => {
                        img.style.width = img.naturalWidth / L.scale + 'px';
                        img.style.height = img.naturalHeight / L.scale + 'px';
                        img.style.opacity = '1';
                    };
                    img.src = `assets/boards/${b.name}/${key}.webp`;
                    b.el.appendChild(img);
                    b.tiles.set(key, img);
                }
            }
            // drop tiles that are off screen or from the other level (the overview stays underneath)
            for (const [key, img] of b.tiles) if (!want.has(key)) { img.remove(); b.tiles.delete(key); }
        }
    }

    function zoomAt(factor, cx, cy) {
        const ns = Math.min(Math.max(s * factor, minScale()), MAX_SCALE);
        const k = ns / s;
        tx = cx - (cx - tx) * k;
        ty = cy - (cy - ty) * k;
        s = ns;
        render();
    }
    const centre = () => { const { w, h } = size(); return [w / 2, h / 2]; };
    function fit() { s = minScale(); clamp(); render(); }

    // scroll / pinch to zoom
    vp.addEventListener('wheel', (e) => {
        e.preventDefault();
        used();
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
        const dy = Math.max(-200, Math.min(200, e.deltaY * unit));
        const r = vp.getBoundingClientRect();
        zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    // drag with the left or middle button, one finger; two fingers pinch
    const pointers = new Map();
    let pinch = null;
    vp.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
        e.preventDefault();
        used();
        try { vp.setPointerCapture(e.pointerId); } catch (_) { /* synthetic or already gone */ }
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
        vp.classList.add('is-dragging');
        if (pointers.size === 2) {
            const [a, b] = [...pointers.values()];
            pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
        }
    });
    vp.addEventListener('pointermove', (e) => {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        const r = vp.getBoundingClientRect();
        if (pointers.size === 2 && pinch) {
            p.x = e.clientX; p.y = e.clientY;
            const [a, b] = [...pointers.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            zoomAt(d / pinch.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
            pinch.d = d;
            return;
        }
        if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
        tx += e.clientX - p.x; ty += e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;
        render();
    });
    // double-tap (touch) to zoom in at the finger; at the deepest zoom it goes back to the whole view
    let lastTap = null;
    const end = (e) => {
        const p = pointers.get(e.pointerId);
        if (e.type === 'pointerup' && e.pointerType === 'touch' && p && pointers.size === 1 && !p.moved) {
            const now = performance.now();
            if (lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
                const r = vp.getBoundingClientRect();
                if (s >= MAX_SCALE * 0.95) fit(); else zoomAt(2.5, e.clientX - r.left, e.clientY - r.top);
                lastTap = null;
            } else lastTap = { t: now, x: e.clientX, y: e.clientY };
        }
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinch = null;
        if (!pointers.size) vp.classList.remove('is-dragging');
    };
    vp.addEventListener('pointerup', end);
    vp.addEventListener('pointercancel', end);
    vp.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });   // no autoscroll
    vp.addEventListener('auxclick', (e) => e.preventDefault());
    // Safari's own page pinch
    for (const t of ['gesturestart', 'gesturechange']) vp.addEventListener(t, (e) => e.preventDefault());

    // keys and buttons
    window.addEventListener('keydown', (e) => {
        if (e.target.closest && e.target.closest('input, textarea')) return;
        const [cx, cy] = centre();
        if (e.key === '+' || e.key === '=') zoomAt(1.25, cx, cy);
        else if (e.key === '-' || e.key === '_') zoomAt(0.8, cx, cy);
        else if (e.key === '0') fit();
        else if (e.key.startsWith('Arrow')) {
            const step = 80;
            if (e.key === 'ArrowLeft') tx += step; if (e.key === 'ArrowRight') tx -= step;
            if (e.key === 'ArrowUp') ty += step; if (e.key === 'ArrowDown') ty -= step;
            render();
        } else return;
        e.preventDefault();
    });
    if (zoomIn) zoomIn.addEventListener('click', () => zoomAt(1.25, ...centre()));
    if (zoomOut) zoomOut.addEventListener('click', () => zoomAt(0.8, ...centre()));
    const fitBtn = document.querySelector('[data-zoom="fit"]');
    if (fitBtn) fitBtn.addEventListener('click', fit);
    window.addEventListener('resize', render);

    // start fitted to the width of the first board, at its top, so the title is readable
    const first = boards[0];
    const { w } = size();
    s = Math.min(Math.max((w - (w < 700 ? 16 : 96)) / (first.w + (w < 700 ? 0 : 2 * MARGIN)), minScale()), MAX_SCALE);
    tx = (w - (first.w) * s) / 2 - first.x * s;
    ty = 48 - (first.y - 0) * s;
    render();
})();

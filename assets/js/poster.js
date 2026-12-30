/*
 * 9:16 poster (1080 × 1920): the house from the film, the guest's name in the sky,
 * and the film's own card below with the QR code that opens their invitation.
 * Exposes GPPoster.render(cfg, {name, lang, url, theme}) → Promise<HTMLCanvasElement>.
 */
(function () {
  const W = 1080, H = 1920;
  const EDGE = 1000;              // where the picture ends and the card begins
  const M = 72;                   // side margin
  const BODY = "'Anek Telugu'";
  const hasTelugu = (s) => /[ఀ-౿]/.test(s || '');

  // The keys are the ones already used in guests' links (?t=m, ?t=g), so old links keep working.
  const THEMES = {
    cream: {
      label: 'Sunrise', picture: 'assets/film/poster/dawn.webp?v=2', nameY: 88, sky: ['rgba(9,26,74,.72)', 'rgba(9,26,74,0)'],
      card: '#f7b71d', ink: '#4a0712', strong: '#7a0c1c', name: '#ffcf4a', bg: ['#1f5fae', '#f08a3c', '#f7b71d'],
    },
    maroon: {
      label: 'The carved door', picture: 'assets/film/art/door.webp', nameY: 454, sky: ['rgba(20,9,3,0)', 'rgba(20,9,3,0)'],
      card: '#7a0c1c', ink: '#fff6df', strong: '#ffcf4a', name: '#ffcf4a', bg: ['#a0622a', '#5d3213', '#7a0c1c'],
    },
    green: {
      label: 'Lamps at night', picture: 'assets/film/poster/night.webp?v=2', nameY: 88, sky: ['rgba(5,8,34,.6)', 'rgba(5,8,34,0)'],
      card: '#111a4a', ink: '#fff6df', strong: '#ffcf4a', name: '#ffcf4a', bg: ['#0a1550', '#5b3a86', '#111a4a'],
    },
  };

  const pictures = new Map();
  function picture(src) {
    if (!pictures.has(src)) {
      pictures.set(src, new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => { pictures.delete(src); rej(new Error('Could not load ' + src)); };
        img.src = src;
      }));
    }
    return pictures.get(src);
  }

  const fonts = { ready: null };
  function fontsReady() {
    if (!document.fonts) return Promise.resolve();
    return fonts.ready || (fonts.ready = Promise.all([
      ['40px Ramaraja', 'గృహ 28'], ["40px 'Rozha One'", 'Griha 28'],
      [`500 40px ${BODY}`, 'గృహ Aa'], [`700 40px ${BODY}`, 'గృహ Aa'],
    ].map(([f, s]) => document.fonts.load(f, s).catch(() => null))));
  }

  /** Sets the font, smaller if needed, so that text fits maxW. Returns the size used. */
  function fit(ctx, text, family, size, maxW, weight = '400') {
    let s = size;
    for (;;) {
      ctx.font = `${weight} ${s}px ${family}`;
      if (s <= 20 || ctx.measureText(text).width <= maxW) return s;
      s -= 2;
    }
  }

  function wrap(ctx, text, maxW) {
    const lines = [];
    let line = '';
    for (const w of String(text || '').split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + w : w;
      if (line && ctx.measureText(next).width > maxW) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  /** The largest size at which text fits in `max` lines. */
  function block(ctx, text, size, maxW, max, weight) {
    for (let s = size; ; s -= 2) {
      ctx.font = `${weight} ${s}px ${BODY}`;
      const lines = wrap(ctx, text, maxW);
      if ((lines.length <= max && lines.every((l) => ctx.measureText(l).width <= maxW)) || s <= 22) return { s, lines: lines.slice(0, max) };
    }
  }

  /** Splits a long name into two lines of similar width. */
  function balance(ctx, text) {
    const words = text.split(/\s+/);
    if (words.length < 2) return [text];
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (!best || w < best.w) best = { w, lines };
    }
    return best.lines;
  }

  function box(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /** Dark squares on a light tile in every theme, so that every phone can scan it. */
  function drawQR(ctx, url, x, y, size) {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount(), quiet = 3;
    const cell = Math.floor(size / (n + quiet * 2));
    const inset = Math.floor((size - cell * n) / 2);
    box(ctx, x, y, size, size, 18);
    ctx.fillStyle = '#fffdf6'; ctx.fill();
    ctx.fillStyle = '#4a0712';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(x + inset + c * cell, y + inset + r * cell, cell, cell);
  }

  /** Marigolds and mango leaves on a string: the toran from the film's card. */
  function toran(ctx, y) {
    const n = 13, step = W / n, k = step / 44;
    ctx.save();
    ctx.fillStyle = '#7a0c1c'; ctx.fillRect(0, y + 4 * k, W, 4 * k);
    for (let i = 0; i < n; i++) {
      ctx.save();
      ctx.translate(i * step, y); ctx.scale(k, k);
      ctx.fillStyle = '#2f6b2a'; ctx.beginPath(); ctx.moveTo(11, 7); ctx.bezierCurveTo(19, 18, 18, 33, 11, 44); ctx.bezierCurveTo(4, 33, 3, 18, 11, 7); ctx.fill();
      ctx.fillStyle = '#4a8a35'; ctx.beginPath(); ctx.moveTo(11, 7); ctx.bezierCurveTo(19, 18, 18, 33, 11, 44); ctx.fill();
      for (const [r, c] of [[9.5, '#e8590c'], [6.4, '#ff8a1f'], [2.7, '#ffc247']]) {
        ctx.fillStyle = c; ctx.beginPath();
        for (let a = 0; a < 12; a++) ctx.arc(33 + Math.cos(a * Math.PI / 6) * r * .82, 10 + Math.sin(a * Math.PI / 6) * r * .82, r * .27, 0, 7);
        ctx.arc(33, 10, r * .86, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  async function render(cfg, opts) {
    const lang = opts.lang || cfg.lang || 'te', te = lang === 'te';
    const t = Object.assign({}, cfg.text.en, cfg.text[lang]);
    const name = (opts.name || '').trim() || t.guestFallback;
    const TH = THEMES[opts.theme || cfg.posterTheme] || THEMES.cream;
    const mapUrl = (cfg.event && cfg.event.mapUrl) || '';
    const mapQr = !!(cfg.event && cfg.event.showMapQr && mapUrl);
    const display = te ? "Ramaraja, 'Rozha One'" : "'Rozha One', Ramaraja";
    const [img] = await Promise.all([picture(TH.picture), fontsReady()]);

    // Everything below is synchronous, so two renders can never mix.
    const cv = opts.canvas || document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.textBaseline = 'alphabetic';

    // ---- the picture, with the guest's name over it ----
    ctx.drawImage(img, 0, 0, W, W * img.height / img.width);
    const shade = ctx.createLinearGradient(0, 0, 0, 420);
    shade.addColorStop(0, TH.sky[0]); shade.addColorStop(1, TH.sky[1]);
    ctx.fillStyle = shade; ctx.fillRect(0, 0, W, 420);
    ctx.textAlign = 'center';
    const door = TH === THEMES.maroon;
    const face = hasTelugu(name) ? "Ramaraja, 'Rozha One'" : "'Rozha One', Ramaraja";
    const nameW = door ? 640 : W - M * 2;
    let lines = [name], size = fit(ctx, name, face, door ? 76 : 92, nameW);
    if (size < 58) {
      ctx.font = `400 66px ${face}`;
      lines = balance(ctx, name);
      size = Math.min(...lines.map((l) => fit(ctx, l, face, 72, nameW)));
    }
    if (door) { // a brass-edged nameplate, hung on the door
      const h = 100 + size * (1 + (lines.length - 1) * 1.12), y0 = TH.nameY - 58;
      ctx.save();
      ctx.shadowColor = 'rgba(20,8,2,.7)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      box(ctx, W / 2 - 370, y0, 740, h, 14); ctx.fillStyle = '#5c0915'; ctx.fill();
      ctx.restore();
      box(ctx, W / 2 - 370, y0, 740, h, 14); ctx.lineWidth = 6; ctx.strokeStyle = '#e0b04a'; ctx.stroke();
      ctx.fillStyle = '#ffe08a';
      for (const sx of [-346, 346]) { ctx.beginPath(); ctx.arc(W / 2 + sx, y0 + h / 2, 7, 0, 7); ctx.fill(); }
    }
    ctx.save();
    if (!door) { ctx.shadowColor = 'rgba(8,8,30,.6)'; ctx.shadowBlur = 26; }
    ctx.fillStyle = '#fff6df';
    fit(ctx, t.posterFor || t.dear, BODY, door ? 34 : 40, nameW, '500');
    ctx.fillText(t.posterFor || t.dear, W / 2, TH.nameY);
    ctx.fillStyle = TH.name;
    ctx.font = `400 ${size}px ${face}`;
    lines.forEach((l, i) => ctx.fillText(l, W / 2, TH.nameY + (door ? 4 : 22) + size * (1 + i * 1.12)));
    ctx.restore();

    // ---- the card ----
    ctx.fillStyle = TH.card; ctx.fillRect(0, EDGE, W, H - EDGE);
    toran(ctx, EDGE - 18);
    const title = `${t.title1} ${t.title2}`;
    let y = EDGE + 192;
    ctx.fillStyle = TH.strong;
    fit(ctx, title, display, te ? 124 : 112, W - M * 2);
    ctx.fillText(title, W / 2, y);

    // date: the day large, the rest beside it, as on the film's card
    const rule = (yy) => { ctx.fillStyle = TH.strong; ctx.fillRect(M, yy, W - M * 2, 4); };
    y += 44; rule(y);
    ctx.textAlign = 'left';
    ctx.fillStyle = TH.strong;
    ctx.font = "400 138px 'Rozha One'";
    const day = String(t.day || ''), dayW = ctx.measureText(day).width;
    ctx.fillText(day, M, y + 126);
    const dx = M + dayW + 34, dw = W - M - dx;
    fit(ctx, `${t.month} ${t.year}`, BODY, 56, dw, '700');
    ctx.fillText(`${t.month} ${t.year}`, dx, y + 72);
    ctx.fillStyle = TH.ink;
    fit(ctx, `${t.weekday}, ${t.time}`, BODY, 46, dw, '500');
    ctx.fillText(`${t.weekday}, ${t.time}`, dx, y + 130);
    y += 158; rule(y);

    // bottom: place and hosts on the left, their QR on the right
    const top = y + 38, bottom = H - 48;
    const cap = block(ctx, t.posterScan, 30, 360, 2, '700');
    const capLH = cap.s * 1.22;
    const qrSize = Math.min(360, bottom - top - cap.lines.length * capLH - 16);
    const qx = W - M - qrSize;
    drawQR(ctx, opts.url, qx, top, qrSize);
    ctx.textAlign = 'center';
    ctx.fillStyle = TH.strong;
    ctx.font = `700 ${cap.s}px ${BODY}`;
    cap.lines.forEach((l, i) => ctx.fillText(l, qx + qrSize / 2, top + qrSize + 14 + capLH * (i + .8)));

    ctx.textAlign = 'left';
    const colW = qx - M - 48;
    let ly = top;
    const para = (text, s, max, weight, color) => {
      if (!text) return;
      const b = block(ctx, text, s, colW, max, weight);
      ctx.fillStyle = color;
      b.lines.forEach((l) => { ly += b.s * 1.28; ctx.fillText(l, M, ly - b.s * .3); });
    };
    para(t.atLabel, 34, 1, '500', TH.ink);
    if (mapQr) {
      const s = 168;
      ly += 10;
      drawQR(ctx, mapUrl, M, ly, s);
      const c = block(ctx, t.mapQrCaption, 32, colW - s - 24, 3, '700');
      ctx.fillStyle = TH.strong;
      c.lines.forEach((l, i) => ctx.fillText(l, M + s + 24, ly + s / 2 + (i - (c.lines.length - 1) / 2) * c.s * 1.25 + c.s * .35));
      ly += s;
    } else para(t.address, 42, 3, '700', TH.strong);
    ly += 26;
    para(t.hostsLabel, 34, 1, '500', TH.ink);
    para(t.hosts, 42, 2, '700', TH.strong);

    // Where the QR sits (poster pixels), so card.html can make it tappable.
    cv.qrBox = { x: qx, y: top, w: qrSize, h: qrSize };
    return cv;
  }

  window.GPPoster = { render, W, H, THEMES };
})();

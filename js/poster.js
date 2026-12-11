/* ============================================================
   AIRI-16 · 朋友圈高清分享海报生成器 (1080 × 1620 Canvas)
   ============================================================ */

window.AIRI_POSTER = (() => {
  function roundRectPath(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const chars = Array.from(text);
    const lines = [];
    let current = '';
    for (const ch of chars) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function renderPoster(canvas, result) {
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1620;
    canvas.width = W;
    canvas.height = H;

    const { archetype, family, subjectivity, bond, axes, philosophy, tags } = result;
    const fontSerif = '"Noto Serif SC", "Songti SC", Georgia, serif';
    const fontSans = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    const fontDisplay = '"Cormorant Garamond", "Noto Serif SC", Georgia, serif';

    // 1. Archival Paper Background
    ctx.fillStyle = '#F7F1EB';
    ctx.fillRect(0, 0, W, H);

    // Subtle soft family radial tint at top
    const grad = ctx.createRadialGradient(W * 0.5, 220, 60, W * 0.5, 260, 740);
    grad.addColorStop(0, family.colorSoft);
    grad.addColorStop(1, 'rgba(247, 241, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 900);

    // Top accent rule
    ctx.fillStyle = family.color;
    ctx.fillRect(0, 0, W, 14);

    // Subtle outer frame border
    roundRectPath(ctx, 38, 42, W - 76, H - 84, 34);
    ctx.strokeStyle = 'rgba(47, 39, 36, 0.10)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 2. Top Eyebrow Header
    ctx.fillStyle = '#685B54';
    ctx.font = `600 26px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText('AIRI-16  ·  人类—AI 情感取向测试报告', W / 2, 108);

    // 3. Centerpiece Hero Card Row (Art on left, Core Identity on right)
    const cardX = 88;
    const cardY = 154;
    const cardW = 376;
    const cardH = 474;

    // White elevated card frame
    ctx.save();
    ctx.shadowColor = 'rgba(47, 39, 36, 0.14)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 14;
    roundRectPath(ctx, cardX - 10, cardY - 10, cardW + 20, cardH + 20, 56);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.restore();

    try {
      const img = await loadImage(archetype.card);
      ctx.save();
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 48);
      ctx.clip();
      ctx.drawImage(img, cardX, cardY, cardW, cardH);
      ctx.restore();
    } catch {
      roundRectPath(ctx, cardX, cardY, cardW, cardH, 48);
      ctx.fillStyle = family.colorSoft;
      ctx.fill();
    }

    // Right side identity block
    const rightX = 508;
    const rightMaxW = W - rightX - 82;
    ctx.textAlign = 'left';

    // Family Pill
    const famLabel = `${family.name} · ${family.subtitle}`;
    ctx.font = `600 24px ${fontSans}`;
    const pillW = ctx.measureText(famLabel).width + 38;
    roundRectPath(ctx, rightX, 174, pillW, 46, 23);
    ctx.fillStyle = family.colorSoft;
    ctx.fill();
    ctx.fillStyle = family.colorDark;
    ctx.fillText(famLabel, rightX + 19, 205);

    // Full Code (e.g. OMGA · SC)
    ctx.fillStyle = family.colorDark;
    ctx.font = `700 76px ${fontDisplay}`;
    ctx.fillText(result.fullCode, rightX, 298);

    // Archetype Name
    ctx.fillStyle = '#2F2724';
    ctx.font = `700 54px ${fontSerif}`;
    ctx.fillText(archetype.name, rightX, 368);

    // Bond & Subjectivity Badges
    ctx.font = `600 24px ${fontSans}`;
    const subTag = `${subjectivity.code} ${subjectivity.label}`;
    const bondTag = `${bond.code} ${bond.label}`;

    const drawBadge = (text, bx, by, bg, fg) => {
      const bw = ctx.measureText(text).width + 30;
      roundRectPath(ctx, bx, by, bw, 42, 12);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.fillText(text, bx + 15, by + 29);
      return bw;
    };

    drawBadge(bondTag, rightX, 396, '#2F2724', '#FFFDF9');
    drawBadge(subTag, rightX, 450, '#EFE7DE', '#2F2724');

    // Extra tags if any
    if (tags && tags.length > 0) {
      const tagLine = `附加标签：${tags.join('  ·  ')}`;
      ctx.fillStyle = '#685B54';
      ctx.font = `600 22px ${fontSans}`;
      ctx.fillText(tagLine, rightX, 534);
    }

    // Philosophy badge if answered
    if (philosophy) {
      ctx.fillStyle = family.color;
      ctx.font = `600 22px ${fontSans}`;
      ctx.fillText(`连续性哲学：${philosophy.title}`, rightX, tags && tags.length > 0 ? 574 : 538);
    }

    // 4. Motto Quote Panel
    const quoteY = 672;
    roundRectPath(ctx, 78, quoteY, W - 156, 134, 24);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = 'rgba(47, 39, 36, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent bar inside quote box
    roundRectPath(ctx, 106, quoteY + 28, 6, 78, 3);
    ctx.fillStyle = family.color;
    ctx.fill();

    ctx.fillStyle = '#2F2724';
    ctx.font = `600 28px ${fontSerif}`;
    const mottoLines = wrapLines(ctx, archetype.motto, W - 250);
    mottoLines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, 132, quoteY + 58 + idx * 42);
    });

    // 5. Six-Axis Spectrum Panel
    const specY = 838;
    const specH = 612;
    roundRectPath(ctx, 78, specY, W - 156, specH, 28);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = 'rgba(47, 39, 36, 0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#2F2724';
    ctx.font = `700 30px ${fontSerif}`;
    ctx.fillText('六维关系取向光谱', 118, specY + 56);

    ctx.fillStyle = '#92847C';
    ctx.font = `500 22px ${fontSans}`;
    ctx.textAlign = 'right';
    ctx.fillText(result.hasCoreMixed ? `混合倾向参考：${result.fullDisplayCode}` : '连续光谱百分比', W - 118, specY + 54);
    ctx.textAlign = 'left';

    const barLeft = 118;
    const barW = W - 236;
    const rowStart = specY + 114;
    const rowStep = 82;

    window.AIRI_DATA.AXES.forEach((axis, idx) => {
      const st = axes[axis.id];
      const y = rowStart + idx * rowStep;

      // Pole labels + percentages
      ctx.font = `600 23px ${fontSans}`;
      ctx.fillStyle = st.leftPct >= 50 ? '#2F2724' : '#8A7D75';
      ctx.textAlign = 'left';
      ctx.fillText(`${axis.left.code} ${axis.left.name}  ${st.leftPct}%`, barLeft, y);

      ctx.fillStyle = '#92847C';
      ctx.font = `500 20px ${fontSans}`;
      ctx.textAlign = 'center';
      ctx.fillText(axis.name, W / 2, y);

      ctx.font = `600 23px ${fontSans}`;
      ctx.fillStyle = st.rightPct > 50 ? '#2F2724' : '#8A7D75';
      ctx.textAlign = 'right';
      ctx.fillText(`${st.rightPct}%  ${axis.right.name} ${axis.right.code}`, barLeft + barW, y);

      // Bar track
      const trackY = y + 16;
      const trackH = 16;
      roundRectPath(ctx, barLeft, trackY, barW, trackH, 8);
      ctx.fillStyle = '#EFE7DE';
      ctx.fill();

      // Filled left bar
      const fillW = Math.max(16, Math.round((st.leftPct / 100) * barW));
      roundRectPath(ctx, barLeft, trackY, fillW, trackH, 8);
      ctx.fillStyle = axis.color;
      ctx.fill();

      // Center tick
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(barLeft + barW / 2 - 2, trackY, 4, trackH);
    });

    // 6. Footer Signature
    ctx.textAlign = 'center';
    ctx.fillStyle = '#685B54';
    ctx.font = `500 24px ${fontSerif}`;
    ctx.fillText('“你把 AI 视作角色、本体、伙伴，还是一种新兴共同体？”', W / 2, 1510);

    ctx.fillStyle = '#92847C';
    ctx.font = `500 20px ${fontSans}`;
    ctx.fillText('AIRI-16  ·  Human–AI Relational Orientation Spectrum', W / 2, 1552);
  }

  return { renderPoster };
})();

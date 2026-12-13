import type { IconColorMode, SignatureConfig } from '../types/signature';
import { encodeAnimatedGif, type GifFrameInput } from './gifEncoder';
import { VERIFIED_STARBURST_POINTS } from '../components/VerifiedBadgeIcon';

function easeOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
}

function easeOutBack(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function progress(ms: number, start: number, duration: number): number {
  return clamp01((ms - start) / duration);
}

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(79, 70, 229, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawStarburstVerified(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  scale: number,
  alpha: number
) {
  if (alpha <= 0.01 || scale <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale((size / 100) * scale, (size / 100) * scale);
  ctx.translate(-50, -50);

  const pts = VERIFIED_STARBURST_POINTS.split(' ').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });

  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = '#0B5CFF';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(27.5, 51.5);
  ctx.lineTo(41.5, 65.5);
  ctx.lineTo(72.5, 34.5);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 10.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

function drawAvatarWithCurtain(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  shape: SignatureConfig['avatarShape'],
  p: number,
  sheenP: number,
  initials: string,
  accent: string
) {
  if (p <= 0.01) return;
  const ep = easeOutExpo(p);
  const rad = shape === 'circle' ? size / 2 : shape === 'rounded' ? Math.round(size * 0.16) : 0;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, size, size, rad);
  ctx.clip();

  if (ep < 0.995) {
    const leftTop = x + size * (0.34 * (1 - ep));
    const rightTop = x + size * (0.66 + 0.34 * ep);
    const rightBot = x + size * (0.42 + 0.58 * ep);
    const leftBot = x + size * (0.1 * (1 - ep));
    ctx.beginPath();
    ctx.moveTo(leftTop, y);
    ctx.lineTo(rightTop, y);
    ctx.lineTo(rightBot, y + size);
    ctx.lineTo(leftBot, y + size);
    ctx.closePath();
    ctx.clip();
  }

  ctx.globalAlpha = clamp01(p * 2.2);
  const zoom = 1 + 0.1 * (1 - ep);
  const drawSize = size * zoom;
  const offset = (drawSize - size) / 2;

  if (img) {
    const aspect = img.naturalWidth / (img.naturalHeight || 1);
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (aspect > 1) {
      sw = img.naturalHeight;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x - offset, y - offset, drawSize, drawSize);
  } else {
    ctx.fillStyle = '#D8DCE6';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(size * 0.34)}px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, x + size / 2, y + size / 2);
  }

  if (sheenP > 0 && sheenP < 1) {
    const sheenX = x - size + sheenP * (size * 2.6);
    const grad = ctx.createLinearGradient(sheenX, y, sheenX + size * 0.55, y + size * 0.35);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.42)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, size, size);
  }

  ctx.restore();
}

function drawBrandPill(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  text: string,
  accent: string,
  xRight: number,
  y: number,
  p: number,
  alignLeft = false
) {
  if (p <= 0.01) return;
  const ep = easeOutExpo(p);
  const label = (text || 'BRAND').slice(0, 10).toUpperCase();
  ctx.save();
  ctx.globalAlpha = ep;
  ctx.font = `800 10px "Plus Jakarta Sans", -apple-system, sans-serif`;
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(54, textW + (logoImg ? 30 : 20));
  const pillH = 22;
  const x = alignLeft ? xRight : xRight - pillW;

  drawRoundedRectPath(ctx, x, y, pillW, pillH, 7);
  ctx.fillStyle = hexWithAlpha(accent, 0.12);
  ctx.fill();
  ctx.strokeStyle = hexWithAlpha(accent, 0.28);
  ctx.lineWidth = 1;
  ctx.stroke();

  if (logoImg) {
    ctx.drawImage(logoImg, x + 6, y + 4, 14, 14);
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 24, y + pillH / 2 + 0.5);
  } else {
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + pillW / 2, y + pillH / 2 + 0.5);
  }
  ctx.restore();
}

function drawCtaPill(
  ctx: CanvasRenderingContext2D,
  label: string,
  accent: string,
  x: number,
  y: number,
  p: number,
  sheenP: number
) {
  if (!label || p <= 0.01) return;
  const ep = easeOutExpo(p);
  ctx.save();
  ctx.globalAlpha = ep;
  ctx.font = `700 11px "Inter", -apple-system, sans-serif`;
  const txt = label.slice(0, 28);
  const pillW = Math.min(220, ctx.measureText(txt).width + 26);
  const pillH = 27;
  const yOff = (1 - ep) * 6;

  drawRoundedRectPath(ctx, x, y + yOff, pillW, pillH, 8);
  ctx.fillStyle = accent;
  ctx.fill();

  if (sheenP > 0 && sheenP < 1) {
    ctx.save();
    drawRoundedRectPath(ctx, x, y + yOff, pillW, pillH, 8);
    ctx.clip();
    const sx = x - 60 + sheenP * (pillW + 120);
    const grad = ctx.createLinearGradient(sx, y, sx + 55, y);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.38)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + yOff, pillW, pillH);
    ctx.restore();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, x + pillW / 2, y + yOff + pillH / 2 + 0.5);
  ctx.restore();
}

function drawWipedNameAndBadge(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  maxW: number,
  font: string,
  color: string,
  showBadge: boolean,
  badgeSize: number,
  pName: number,
  pBadge: number
) {
  const safeName = name || 'Your Name';
  ctx.font = font;
  const badgeReserve = showBadge ? badgeSize + 8 : 0;
  const measuredW = Math.min(ctx.measureText(safeName).width, maxW - badgeReserve);

  if (pName > 0.01) {
    const ep = easeOutExpo(pName);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y - 6, (measuredW + 8) * ep, 36);
    ctx.clip();
    ctx.globalAlpha = clamp01(pName * 2.4);
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(safeName, x, y + (1 - ep) * 5, maxW - badgeReserve);
    ctx.restore();
  }

  if (showBadge && pBadge > 0.01) {
    drawStarburstVerified(
      ctx,
      x + measuredW + badgeSize / 2 + 6,
      y + badgeSize / 2 + 1,
      badgeSize,
      easeOutBack(pBadge),
      clamp01(pBadge * 2)
    );
  }
}

function drawTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  font: string,
  color: string,
  p: number
) {
  if (!text || p <= 0.01) return;
  const ep = easeOutExpo(p);
  ctx.save();
  ctx.globalAlpha = ep;
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y + (1 - ep) * 5, maxW);
  ctx.restore();
}

function getTemplateDimensions(tpl: SignatureConfig['template']): { w: number; h: number } {
  switch (tpl) {
    case 'showcase':
      return { w: 480, h: 244 };
    case 'founder-script':
      return { w: 480, h: 196 };
    case 'split-brand':
      return { w: 480, h: 186 };
    case 'creative-card':
      return { w: 480, h: 184 };
    case 'agency-compact':
      return { w: 480, h: 136 };
    case 'minimal-editorial':
      return { w: 480, h: 164 };
    case 'executive':
      return { w: 480, h: 172 };
    case 'minimal-verified':
    default:
      return { w: 480, h: 168 };
  }
}

/**
 * Renders the user's ACTUAL selected template (all 8 templates supported individually!)
 * with one-shot entrance -> calm stillness animation into a real Animated GIF Blob.
 */
export async function generateSignatureAnimatedGif(
  config: SignatureConfig,
  options: { playOnce?: boolean } = { playOnce: true }
): Promise<{ blob: Blob; width: number; height: number }> {
  const { w: logicalW, h: logicalH } = getTemplateDimensions(config.template);
  const scale = 1.5;
  const width = Math.round(logicalW * scale);
  const height = Math.round(logicalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const [avatarImg, logoImg] = await Promise.all([
    config.showAvatar ? loadImageSafe(config.avatarUrl) : Promise.resolve(null),
    config.showLogo && config.logoUrl ? loadImageSafe(config.logoUrl) : Promise.resolve(null),
  ]);

  const accent =
    config.accentColor || (config.template === 'minimal-verified' ? '#F5A623' : '#4F46E5');
  const initials = (config.fullName || 'U')
    .split(' ')
    .map((p) => p[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const socialMode = config.socialIconStyle ?? 'brand';
  const socialColor = config.socialIconColor ?? accent;

  const renderAtMs = (ms: number) => {
    ctx.save();
    ctx.scale(scale, scale);

    // Base pure white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Shared animation progress tracks (0ms -> 1320ms)
    const pAvatar = progress(ms, 60, 620);
    const pSheen = progress(ms, 760, 560);
    const pName = progress(ms, 200, 480);
    const pBadge = progress(ms, 560, 340);
    const pRole = progress(ms, 340, 400);
    const pBar = progress(ms, 440, 380);
    const pLine1 = progress(ms, 500, 360);
    const pLine2 = progress(ms, 590, 360);
    const pLine3 = progress(ms, 680, 360);
    const pLogo = progress(ms, 460, 480);
    const pCta = progress(ms, 680, 400);

    // ========================================================
    // 1. SHOWCASE TEMPLATE (Vertical Rail + Portrait + Right Tile + Footer)
    // ========================================================
    if (config.template === 'showcase') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Left vertical bordered social rail
      const railX = 16;
      const railY = 16;
      const railW = 34;
      const railH = 176;
      const pRail = easeOutExpo(progress(ms, 80, 460));
      if (pRail > 0.01) {
        ctx.save();
        ctx.globalAlpha = pRail;
        drawRoundedRectPath(ctx, railX, railY + (1 - pRail) * 8, railW, railH, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.stroke();

        const enabledSocs = config.socialLinks.filter((s) => s.enabled).slice(0, 4);
        const items = [
          ...(config.website ? [{ id: 'web', glyph: '🌐' }] : []),
          ...enabledSocs.map((s) => ({ id: s.id, glyph: getIconGlyphText(s.id) })),
        ];
        const spacing = railH / Math.max(items.length + 1, 2);
        items.forEach((it, idx) => {
          const pI = easeOutExpo(progress(ms, 180 + idx * 70, 340));
          ctx.save();
          ctx.globalAlpha = pI;
          ctx.fillStyle =
            socialMode === 'black'
              ? '#111827'
              : socialMode === 'custom'
              ? socialColor
              : getBrandHex(it.id, accent);
          ctx.font = `700 11px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.glyph, railX + railW / 2, railY + spacing * (idx + 1) + (1 - pI) * 5);
          ctx.restore();
        });
        ctx.restore();
      }

      // Center portrait + identity stack
      const centerX = 66;
      const avSize = 92;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          centerX,
          16,
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const infoStartY = config.showAvatar ? 116 : 22;
      const centerMaxW = config.showLogo ? 248 : 390;
      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        centerX,
        infoStartY,
        centerMaxW,
        `700 16px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#111827',
        config.showVerifiedBadge,
        16,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        config.jobTitle,
        centerX,
        infoStartY + 21,
        centerMaxW,
        `500 12px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pRole
      );
      drawTextLine(
        ctx,
        config.company,
        centerX,
        infoStartY + 42,
        centerMaxW,
        `700 12px "Inter", -apple-system, sans-serif`,
        '#111827',
        pLine1
      );
      drawTextLine(
        ctx,
        config.email || config.phone,
        centerX,
        infoStartY + 59,
        centerMaxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine2
      );

      // Right animated showcase tile / uploaded logo
      if (config.showLogo && pLogo > 0.01) {
        const tileSize = 122;
        const tileX = logicalW - tileSize - 18;
        const tileY = 44;
        const ep = easeOutExpo(pLogo);
        ctx.save();
        ctx.globalAlpha = ep;
        drawRoundedRectPath(ctx, tileX, tileY, tileSize, tileSize, 18);
        ctx.clip();

        if (logoImg) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(tileX, tileY, tileSize, tileSize);
          const pad = 16;
          const maxD = tileSize - pad * 2;
          const ratio = Math.min(maxD / (logoImg.naturalWidth || 1), maxD / (logoImg.naturalHeight || 1));
          const dw = logoImg.naturalWidth * ratio;
          const dh = logoImg.naturalHeight * ratio;
          ctx.drawImage(logoImg, tileX + (tileSize - dw) / 2, tileY + (tileSize - dh) / 2, dw, dh);
        } else {
          // Mini dark/aurora showcase visual card (matching SignaturePreview showcase!)
          const g = ctx.createLinearGradient(tileX, tileY, tileX + tileSize, tileY + tileSize);
          g.addColorStop(0, accent);
          g.addColorStop(1, '#141724');
          ctx.fillStyle = g;
          ctx.fillRect(tileX, tileY, tileSize, tileSize);

          drawRoundedRectPath(ctx, tileX + 10, tileY + 10, tileSize - 20, tileSize - 20, 10);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fill();

          const gL = ctx.createLinearGradient(tileX + 16, tileY + 16, tileX + 16, tileY + tileSize - 16);
          gL.addColorStop(0, '#D8B4FE');
          gL.addColorStop(0.55, accent);
          gL.addColorStop(1, '#09090F');
          drawRoundedRectPath(ctx, tileX + 16, tileY + 16, 42, tileSize - 32, 6);
          ctx.fillStyle = gL;
          ctx.fill();

          drawRoundedRectPath(ctx, tileX + 64, tileY + 16, 42, tileSize - 32, 6);
          ctx.fillStyle = '#0B0C12';
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.fillRect(tileX + 70, tileY + 34, 24, 4);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(tileX + 70, tileY + 44, 30, 4);
          ctx.fillRect(tileX + 70, tileY + 54, 30, 4);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(tileX + 70, tileY + 68, 30, 7);
        }

        // Single sheen over right tile
        if (pSheen > 0 && pSheen < 1) {
          const sx = tileX - tileSize + pSheen * tileSize * 2.6;
          const sg = ctx.createLinearGradient(sx, tileY, sx + 60, tileY + 40);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.38)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(tileX, tileY, tileSize, tileSize);
        }
        ctx.restore();
      }

      // Bottom "Sent with Custom Esignature ✓" bar
      const footerY = logicalH - 34;
      ctx.save();
      ctx.fillStyle = '#F7F8FA';
      ctx.fillRect(3, footerY, logicalW - 6, 31);
      ctx.strokeStyle = '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(3, footerY);
      ctx.lineTo(logicalW - 3, footerY);
      ctx.stroke();

      ctx.fillStyle = '#6B7280';
      ctx.font = `600 11px "Inter", -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Sent with Custom Esignature ✓', logicalW / 2, footerY + 16);
      ctx.restore();
    }

    // ========================================================
    // 2. CREATIVE STUDIO CARD (Tinted card + Logo Pill + CTA Button)
    // ========================================================
    else if (config.template === 'creative-card') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 16);
      ctx.fillStyle = '#F5F7FC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      const avSize = 96;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          18,
          Math.round((logicalH - avSize) / 2),
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? 132 : 22;
      const maxW = logicalW - tx - 20;

      if (config.showLogo) {
        drawBrandPill(ctx, logoImg, config.logoText || config.company, accent, logicalW - 18, 18, pLogo);
      }

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        20,
        maxW - (config.showLogo ? 90 : 0),
        `800 19px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0F172A',
        config.showVerifiedBadge,
        18,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        `${config.jobTitle}${config.company ? ` · ${config.company}` : ''}`,
        tx,
        45,
        maxW,
        `600 12.5px "Inter", -apple-system, sans-serif`,
        accent,
        pRole
      );
      drawTextLine(
        ctx,
        [config.email, config.phone].filter(Boolean).join('   |   '),
        tx,
        72,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#475569',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.website, config.location].filter(Boolean).join('   •   '),
        tx,
        92,
        maxW,
        `600 11.5px "Inter", -apple-system, sans-serif`,
        accent,
        pLine2
      );

      if (config.showCta) {
        drawCtaPill(ctx, config.ctaText, accent, tx, 126, pCta, pSheen);
      }
    }

    // ========================================================
    // 3. MINIMAL EDITORIAL (Swiss Serif + Thin Rule)
    // ========================================================
    else if (config.template === 'minimal-editorial') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.stroke();

      const avSize = 86;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          20,
          Math.round((logicalH - avSize) / 2),
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? 126 : 24;
      const maxW = logicalW - tx - 24;

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        22,
        maxW,
        `700 22px "Playfair Display", Georgia, serif`,
        '#0F172A',
        config.showVerifiedBadge,
        18,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        (config.jobTitle || '').toUpperCase(),
        tx,
        50,
        maxW,
        `700 10.5px "Inter", -apple-system, sans-serif`,
        accent,
        pRole
      );

      if (config.showDivider && pBar > 0.01) {
        ctx.save();
        ctx.fillStyle = accent;
        ctx.fillRect(tx, 70, Math.max(2, 56 * easeOutExpo(pBar)), 1.5);
        ctx.restore();
      }

      drawTextLine(
        ctx,
        [config.company, config.department].filter(Boolean).join(' — '),
        tx,
        82,
        maxW,
        `500 12px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.email, config.phone].filter(Boolean).join('   ·   '),
        tx,
        104,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#334155',
        pLine2
      );
      drawTextLine(
        ctx,
        config.website,
        tx,
        124,
        maxW,
        `600 11.5px "Inter", -apple-system, sans-serif`,
        accent,
        pLine3
      );
    }

    // ========================================================
    // 4. SPLIT BRAND HUB (Dual-Column Left Tinted Brand Block)
    // ========================================================
    else if (config.template === 'split-brand') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Left brand column block
      const colW = 148;
      drawRoundedRectPath(ctx, 12, 12, colW, logicalH - 24, 12);
      ctx.fillStyle = hexWithAlpha(accent, 0.1);
      ctx.fill();

      const avSize = 82;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          12 + Math.round((colW - avSize) / 2),
          28,
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }
      if (config.showLogo) {
        drawBrandPill(
          ctx,
          logoImg,
          config.logoText || config.company,
          accent,
          12 + colW / 2 - 42,
          124,
          pLogo,
          true
        );
      }

      // Right info column
      const tx = colW + 30;
      const maxW = logicalW - tx - 18;
      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        24,
        maxW,
        `800 19px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0F172A',
        config.showVerifiedBadge,
        18,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        `${config.jobTitle}${config.company ? ` · ${config.company}` : ''}`,
        tx,
        50,
        maxW,
        `600 12.5px "Inter", -apple-system, sans-serif`,
        accent,
        pRole
      );
      drawTextLine(
        ctx,
        config.email,
        tx,
        78,
        maxW,
        `500 12px "Inter", -apple-system, sans-serif`,
        '#334155',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.phone, config.website].filter(Boolean).join('  ·  '),
        tx,
        98,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine2
      );
      if (config.showCta) {
        drawCtaPill(ctx, config.ctaText, accent, tx, 130, pCta, pSheen);
      }
    }

    // ========================================================
    // 5. FOUNDER HANDWRITTEN (Animated Cursive Sign-Off Top + Founder Block)
    // ========================================================
    else if (config.template === 'founder-script') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Handwritten cursive sign-off wiping left-to-right!
      const signText = config.signOffText || `Warm regards, ${config.fullName.split(' ')[0] || 'Founder'}`;
      const pSign = easeOutExpo(progress(ms, 40, 620));
      if (pSign > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(18, 10, (logicalW - 36) * pSign, 44);
        ctx.clip();
        ctx.fillStyle = accent;
        ctx.font = `italic 600 28px "Caveat", Georgia, cursive`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(signText, 22, 14);
        ctx.restore();
      }

      const avSize = 86;
      const bodyY = 66;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          20,
          bodyY,
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? 124 : 22;
      const maxW = logicalW - tx - 18;
      if (config.showLogo) {
        drawBrandPill(ctx, logoImg, config.logoText || config.company, accent, logicalW - 18, bodyY, pLogo);
      }

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        bodyY + 2,
        maxW - (config.showLogo ? 90 : 0),
        `800 18px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0F172A',
        config.showVerifiedBadge,
        17,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        `${config.jobTitle}${config.company ? ` at ${config.company}` : ''}`,
        tx,
        bodyY + 27,
        maxW,
        `500 12.5px "Inter", -apple-system, sans-serif`,
        '#475569',
        pRole
      );
      drawTextLine(
        ctx,
        [config.email, config.phone].filter(Boolean).join('  ·  '),
        tx,
        bodyY + 52,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.website, config.location].filter(Boolean).join('  ·  '),
        tx,
        bodyY + 72,
        maxW,
        `600 11.5px "Inter", -apple-system, sans-serif`,
        accent,
        pLine2
      );
    }

    // ========================================================
    // 6. COMPACT PRO PILL (Agency Compact)
    // ========================================================
    else if (config.template === 'agency-compact') {
      drawRoundedRectPath(ctx, 4, 8, logicalW - 8, logicalH - 16, 26);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      const avSize = 72;
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          22,
          Math.round((logicalH - avSize) / 2),
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? 110 : 24;
      const maxW = logicalW - tx - 24;

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        34,
        maxW - 100,
        `800 17px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0F172A',
        config.showVerifiedBadge,
        16,
        pName,
        pBadge
      );

      // Solid accent role pill right beside name / top-right
      if (config.jobTitle && pRole > 0.01) {
        const ep = easeOutExpo(pRole);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.font = `700 10px "Inter", -apple-system, sans-serif`;
        const rText = config.jobTitle.slice(0, 20);
        const rw = ctx.measureText(rText).width + 16;
        drawRoundedRectPath(ctx, logicalW - rw - 24, 34, rw, 20, 10);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rText, logicalW - rw / 2 - 24, 44.5);
        ctx.restore();
      }

      drawTextLine(
        ctx,
        [config.email, config.phone].filter(Boolean).join('  •  '),
        tx,
        64,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.company, config.website].filter(Boolean).join('  •  '),
        tx,
        84,
        maxW,
        `600 11.5px "Inter", -apple-system, sans-serif`,
        accent,
        pLine2
      );
    }

    // ========================================================
    // 7. EXECUTIVE MOTION (Left Avatar + Vertical Accent Bar + Brand Pill)
    // ========================================================
    else if (config.template === 'executive') {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 1;
      ctx.stroke();

      const avSize = 96;
      const avY = Math.round((logicalH - avSize) / 2);
      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          18,
          avY,
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? 138 : 22;
      const maxW = logicalW - tx - 18;

      // Vertical accent divider drawing top-to-bottom
      if (config.showDivider && config.showAvatar && pBar > 0.01) {
        ctx.save();
        ctx.fillStyle = accent;
        drawRoundedRectPath(ctx, 125, avY, 2.5, avSize * easeOutExpo(pBar), 2);
        ctx.fill();
        ctx.restore();
      }

      if (config.showLogo) {
        drawBrandPill(ctx, logoImg, config.logoText || config.company, accent, logicalW - 18, 22, pLogo);
      }

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        24,
        maxW - (config.showLogo ? 90 : 0),
        `800 19px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0F172A',
        config.showVerifiedBadge,
        18,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        `${config.jobTitle}${config.company ? ` · ${config.company}` : ''}`,
        tx,
        49,
        maxW,
        `600 12.5px "Inter", -apple-system, sans-serif`,
        accent,
        pRole
      );
      drawTextLine(
        ctx,
        config.department,
        tx,
        69,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine1
      );
      drawTextLine(
        ctx,
        [config.email, config.phone].filter(Boolean).join('  |  '),
        tx,
        96,
        maxW,
        `500 11.5px "Inter", -apple-system, sans-serif`,
        '#334155',
        pLine2
      );
      drawTextLine(
        ctx,
        [config.website, config.location].filter(Boolean).join('  |  '),
        tx,
        116,
        maxW,
        `600 11.5px "Inter", -apple-system, sans-serif`,
        accent,
        pLine3
      );
    }

    // ========================================================
    // 8. MINIMAL VERIFIED (Exact signature-minimal layout!)
    // ========================================================
    else {
      drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#DCDFE6';
      ctx.lineWidth = 1;
      ctx.stroke();

      const avSize = 114;
      const avX = 18;
      const avY = Math.round((logicalH - avSize) / 2);

      if (config.showAvatar) {
        drawAvatarWithCurtain(
          ctx,
          avatarImg,
          avX,
          avY,
          avSize,
          config.avatarShape,
          pAvatar,
          pSheen,
          initials,
          accent
        );
      }

      const tx = config.showAvatar ? avX + avSize + 20 : 22;
      const logoSize = 54;
      const logoX = logicalW - logoSize - 18;
      const logoY = 20;
      const maxW = (config.showLogo ? logoX - 14 : logicalW - 22) - tx;

      drawWipedNameAndBadge(
        ctx,
        config.fullName,
        tx,
        24,
        maxW,
        `800 20px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#111827',
        config.showVerifiedBadge,
        19,
        pName,
        pBadge
      );
      drawTextLine(
        ctx,
        [config.jobTitle, config.company].filter(Boolean).join(', '),
        tx,
        50,
        maxW,
        `500 12.5px "Inter", -apple-system, sans-serif`,
        '#6B7280',
        pRole
      );

      if (config.showDivider && pBar > 0.01) {
        ctx.save();
        ctx.fillStyle = accent;
        drawRoundedRectPath(ctx, tx, 72, Math.max(2, 30 * easeOutExpo(pBar)), 3, 2);
        ctx.fill();
        ctx.restore();
      }

      drawTextLine(ctx, config.phone, tx, 86, maxW, `500 12px "Inter", -apple-system, sans-serif`, '#374151', pLine1);
      drawTextLine(ctx, config.email, tx, 105, maxW, `500 12px "Inter", -apple-system, sans-serif`, '#374151', pLine2);
      drawTextLine(ctx, config.website, tx, 124, maxW, `500 12px "Inter", -apple-system, sans-serif`, '#374151', pLine3);

      // Right circular golden emblem / uploaded logo
      if (config.showLogo && pLogo > 0.01) {
        const ep = easeOutExpo(pLogo);
        ctx.save();
        ctx.globalAlpha = ep;
        const sc = 0.88 + 0.12 * ep;
        ctx.translate(logoX + logoSize / 2, logoY + logoSize / 2);
        ctx.scale(sc, sc);
        ctx.translate(-(logoX + logoSize / 2), -(logoY + logoSize / 2));

        if (logoImg) {
          drawRoundedRectPath(ctx, logoX, logoY, logoSize, logoSize, logoSize / 2);
          ctx.clip();
          const pad = 4;
          const maxD = logoSize - pad * 2;
          const ratio = Math.min(maxD / (logoImg.naturalWidth || 1), maxD / (logoImg.naturalHeight || 1));
          const dw = logoImg.naturalWidth * ratio;
          const dh = logoImg.naturalHeight * ratio;
          ctx.drawImage(logoImg, logoX + (logoSize - dw) / 2, logoY + (logoSize - dh) / 2, dw, dh);
        } else {
          const cx = logoX + logoSize / 2;
          const cy = logoY + logoSize / 2;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, logoSize * 0.43, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.font = `800 22px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText((config.logoText || config.company || 'B').slice(0, 1).toUpperCase(), cx, cy + 1);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  };

  // Frame 0 (30ms): Complete settled signature for Outlook static fallback
  // Frames 1..22 (55ms each): Full entrance choreography
  // Final frame: Settled stillness (playOnce = -1 stops cleanly on final frame!)
  const frames: GifFrameInput[] = [];

  const captureFrame = (ms: number, delayMs: number) => {
    renderAtMs(ms);
    const imgData = ctx.getImageData(0, 0, width, height);
    frames.push({
      rgba: new Uint8ClampedArray(imgData.data),
      delayMs,
    });
  };

  captureFrame(1500, 30);

  const totalAnimMs = 1320;
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    const isFinal = i === steps;
    captureFrame(ms, isFinal ? (options.playOnce ? 100 : 4200) : 55);
  }

  const blob = encodeAnimatedGif(width, height, frames, options.playOnce ? -1 : 0);
  return { blob, width: logicalW, height: logicalH };
}

function getBrandHex(id: string, fallback: string): string {
  switch (id) {
    case 'linkedin':
      return '#0A66C2';
    case 'x':
      return '#111827';
    case 'instagram':
      return '#E1306C';
    case 'youtube':
      return '#EF4444';
    case 'github':
      return '#181717';
    case 'behance':
      return '#1769FF';
    case 'whatsapp':
      return '#22C55E';
    case 'web':
      return '#2563EB';
    default:
      return fallback;
  }
}

function getIconGlyphText(id: string): string {
  switch (id) {
    case 'linkedin':
      return 'in';
    case 'x':
      return 'X';
    case 'instagram':
      return 'IG';
    case 'youtube':
      return '▶';
    case 'github':
      return 'GH';
    case 'behance':
      return 'Bē';
    case 'whatsapp':
      return 'WA';
    default:
      return '↗';
  }
}

/**
 * Generates a crisp 56x56 PNG icon Blob for email clients (100% Gmail/Outlook safe — never blocked like SVG!)
 */
export async function renderIconBadgePng(opts: {
  id: string;
  mode: IconColorMode;
  customColor: string;
  accentColor: string;
  uploadedIconUrl?: string;
}): Promise<Blob> {
  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg =
    opts.mode === 'black'
      ? '#111827'
      : opts.mode === 'custom'
      ? opts.customColor
      : getBrandHex(opts.id, opts.accentColor);

  drawRoundedRectPath(ctx, 2, 2, size - 4, size - 4, 16);
  ctx.fillStyle = opts.uploadedIconUrl && opts.mode !== 'black' ? '#F3F4F6' : bg;
  ctx.fill();

  if (opts.uploadedIconUrl) {
    const img = await loadImageSafe(opts.uploadedIconUrl);
    if (img) {
      ctx.save();
      if (opts.mode === 'black') {
        ctx.filter = 'brightness(0) invert(1)';
      }
      const pad = 12;
      ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
      ctx.restore();
    }
  } else if (opts.id === 'custom-link') {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.roundRect(14, 21, 16, 14, 7);
    ctx.roundRect(26, 21, 16, 14, 7);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 20px "Plus Jakarta Sans", -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getIconGlyphText(opts.id), size / 2, size / 2 + 1);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render PNG icon'));
    }, 'image/png');
  });
}

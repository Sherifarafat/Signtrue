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

function loadImageFromSrc(src: string, useCors: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;

  // Data URLs & blob URLs load directly without CORS issues
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return loadImageFromSrc(src, false);
  }

  // For remote URLs (e.g. Supabase Storage), fetch fresh blob via CORS first to bypass
  // Chrome's non-CORS image cache bug that would otherwise drop uploaded avatars/logos
  if (/^https?:\/\//i.test(src)) {
    try {
      const res = await fetch(src, { mode: 'cors', cache: 'no-store' });
      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const img = await loadImageFromSrc(objectUrl, false);
        URL.revokeObjectURL(objectUrl);
        if (img) return img;
      }
    } catch {
      // Fallback to cache-busted anonymous Image load below
    }
    const sep = src.includes('?') ? '&' : '?';
    return loadImageFromSrc(`${src}${sep}cb=${Date.now()}`, true);
  }

  return loadImageFromSrc(src, true);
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

function getTemplateDimensions(
  tpl: SignatureConfig['template'],
  borderlessCard = false
): { w: number; h: number } {
  switch (tpl) {
    case 'fintech-pill':
      return borderlessCard ? { w: 560, h: 124 } : { w: 560, h: 168 };
    case 'editorial-mono':
      return borderlessCard ? { w: 304, h: 158 } : { w: 560, h: 168 };
    case 'showcase':
      return { w: 480, h: borderlessCard ? 206 : 244 };
    case 'founder-script':
      return { w: 480, h: borderlessCard ? 168 : 196 };
    case 'split-brand':
      return { w: 480, h: borderlessCard ? 138 : 186 };
    case 'creative-card':
      return { w: 480, h: borderlessCard ? 132 : 184 };
    case 'agency-compact':
      return { w: 480, h: borderlessCard ? 116 : 136 };
    case 'minimal-editorial':
      return { w: 480, h: borderlessCard ? 146 : 164 };
    case 'executive':
      return { w: 480, h: borderlessCard ? 152 : 172 };
    case 'minimal-verified':
    default:
      return { w: 480, h: borderlessCard ? 148 : 168 };
  }
}

export function getTemplateCardStyle(tpl: SignatureConfig['template']): {
  bg: string;
  border: string;
  radius: number;
  footerPadLeftWithAvatar: number;
  footerPadLeftNoAvatar: number;
  iconVariant: 'soft-circle' | 'solid-rounded' | 'solid-circle';
} {
  switch (tpl) {
    case 'fintech-pill':
      return {
        bg: '#FFFFFF',
        border: '#ECEEF2',
        radius: 14,
        footerPadLeftWithAvatar: 128,
        footerPadLeftNoAvatar: 24,
        iconVariant: 'soft-circle',
      };
    case 'editorial-mono':
      return {
        bg: '#FFFFFF',
        border: '#EAECEF',
        radius: 10,
        footerPadLeftWithAvatar: 22,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-circle',
      };
    case 'minimal-verified':
      return {
        bg: '#FFFFFF',
        border: '#DCDFE6',
        radius: 10,
        footerPadLeftWithAvatar: 152,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'soft-circle',
      };
    case 'showcase':
      return {
        bg: '#FFFFFF',
        border: '#E5E7EB',
        radius: 12,
        footerPadLeftWithAvatar: 66,
        footerPadLeftNoAvatar: 66,
        iconVariant: 'solid-rounded',
      };
    case 'creative-card':
      return {
        bg: '#F5F7FC',
        border: '#E2E8F0',
        radius: 16,
        footerPadLeftWithAvatar: 132,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-rounded',
      };
    case 'minimal-editorial':
      return {
        bg: '#FFFFFF',
        border: '#E5E7EB',
        radius: 10,
        footerPadLeftWithAvatar: 124,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-rounded',
      };
    case 'split-brand':
      return {
        bg: '#FFFFFF',
        border: '#E2E8F0',
        radius: 14,
        footerPadLeftWithAvatar: 158,
        footerPadLeftNoAvatar: 158,
        iconVariant: 'solid-rounded',
      };
    case 'founder-script':
      return {
        bg: '#FFFFFF',
        border: '#E5E7EB',
        radius: 12,
        footerPadLeftWithAvatar: 118,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-rounded',
      };
    case 'agency-compact':
      return {
        bg: '#F8FAFC',
        border: '#E2E8F0',
        radius: 20,
        footerPadLeftWithAvatar: 100,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-rounded',
      };
    case 'executive':
    default:
      return {
        bg: '#FFFFFF',
        border: '#E5E7EB',
        radius: 12,
        footerPadLeftWithAvatar: 132,
        footerPadLeftNoAvatar: 22,
        iconVariant: 'solid-rounded',
      };
  }
}

/**
 * Renders the user's ACTUAL selected template (all 8 templates supported individually!)
 * with one-shot entrance -> calm stillness animation into a real Animated GIF Blob.
 */
export async function generateSignatureAnimatedGif(
  config: SignatureConfig,
  options: { playOnce?: boolean; holdMs?: number; borderlessCard?: boolean } = {
    playOnce: false,
    holdMs: 5000,
  }
): Promise<{ blob: Blob; width: number; height: number }> {
  const borderless = Boolean(options.borderlessCard);
  const { w: logicalW, h: logicalH } = getTemplateDimensions(config.template, borderless);
  const cardStyle = getTemplateCardStyle(config.template);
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
    config.accentColor || (config.template === 'minimal-verified' ? '#F5A623' : '#0000FF');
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

    // Base card surface background (seamless when borderlessCard is true!)
    ctx.fillStyle = borderless ? cardStyle.bg : '#FFFFFF';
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
    // 0B. FINTECH PILL (Tinted Circle Portrait + Dark Asymmetric Pill + Pastel Logo + Mint Row)
    // ========================================================
    if (config.template === 'fintech-pill') {
      const brandAccent = config.accentColor || '#5B3E96';
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#ECEEF2';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Left soft-tinted vertical oval/capsule portrait (~3:4 aspect ratio)
      const avW = 82;
      const avH = 108;
      const avX = 22;
      const avY = borderless ? 12 : Math.round((logicalH - avH) / 2);
      if (config.showAvatar && pAvatar > 0.01) {
        const avRad =
          config.avatarShape === 'square'
            ? 0
            : config.avatarShape === 'rounded'
            ? 16
            : avW / 2;
        ctx.save();
        drawRoundedRectPath(ctx, avX, avY, avW, avH, avRad);
        ctx.fillStyle = hexWithAlpha(brandAccent, 0.16);
        ctx.fill();
        ctx.clip();

        const ep = easeOutExpo(pAvatar);
        ctx.globalAlpha = clamp01(pAvatar * 2.2);
        if (avatarImg) {
          const imgRatio = avatarImg.naturalWidth / (avatarImg.naturalHeight || 1);
          const boxRatio = avW / avH;
          let sx = 0, sy = 0, sw = avatarImg.naturalWidth, sh = avatarImg.naturalHeight;
          if (imgRatio > boxRatio) {
            sw = avatarImg.naturalHeight * boxRatio;
            sx = (avatarImg.naturalWidth - sw) / 2;
          } else {
            sh = avatarImg.naturalWidth / boxRatio;
            sy = 0;
          }
          const zoom = 1 + 0.08 * (1 - ep);
          const drawW = avW * zoom;
          const drawH = avH * zoom;
          ctx.drawImage(
            avatarImg,
            sx,
            sy,
            sw,
            sh,
            avX - (drawW - avW) / 2,
            avY - (drawH - avH) / 2,
            drawW,
            drawH
          );
        } else {
          ctx.fillStyle = brandAccent;
          ctx.font = `800 28px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initials, avX + avW / 2, avY + avH / 2);
        }

        if (pSheen > 0 && pSheen < 1) {
          const sx = avX - avW + pSheen * (avW * 2.6);
          const sg = ctx.createLinearGradient(sx, avY, sx + 55, avY + 35);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.42)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(avX, avY, avW, avH);
        }
        ctx.restore();
      }

      const tx = config.showAvatar ? avX + avW + 24 : 24;
      const logoReserve = config.showLogo ? 128 : 0;
      const nameMaxW = logicalW - tx - logoReserve - 22;

      // Bold brand name
      drawWipedNameAndBadge(
        ctx,
        config.fullName || 'Your Name',
        tx,
        22,
        nameMaxW,
        `800 25px "Plus Jakarta Sans", -apple-system, sans-serif`,
        brandAccent,
        config.showVerifiedBadge,
        18,
        pName,
        pBadge
      );

      // Top-right Company Logo or Pastel Wordmark
      if (config.showLogo && pLogo > 0.01) {
        const ep = easeOutExpo(pLogo);
        ctx.save();
        ctx.globalAlpha = ep;
        if (logoImg) {
          const maxW = 116;
          const maxH = 38;
          const ratio = Math.min(maxW / (logoImg.naturalWidth || 1), maxH / (logoImg.naturalHeight || 1));
          const dw = logoImg.naturalWidth * ratio;
          const dh = logoImg.naturalHeight * ratio;
          ctx.drawImage(logoImg, logicalW - dw - 24, 18, dw, dh);
        } else {
          const mark = (config.company || config.logoText || '').trim();
          if (mark) {
            ctx.fillStyle = hexWithAlpha(brandAccent, 0.48);
            ctx.font = `800 21px "Plus Jakarta Sans", -apple-system, sans-serif`;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'top';
            ctx.fillText(mark, logicalW - 24, 18, 128);
          }
        }
        ctx.restore();
      }

      // Dark Asymmetric Role Pill Badge (sharp top-left, semicircular right)
      const roleCompanyPill = [config.jobTitle?.trim(), config.company?.trim()]
        .filter(Boolean)
        .join(' ');
      if (roleCompanyPill && pRole > 0.01) {
        const ep = easeOutExpo(pRole);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.font = `500 12.5px "Inter", -apple-system, sans-serif`;
        const pillTextW = Math.min(260, ctx.measureText(roleCompanyPill).width);
        const pillW = pillTextW + 28;
        const pillH = 29;
        const pillX = tx;
        const pillY = 58 + (1 - ep) * 5;

        ctx.beginPath();
        ctx.moveTo(pillX + 3, pillY);
        ctx.lineTo(pillX + pillW - pillH / 2, pillY);
        ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + pillH / 2, pillH / 2);
        ctx.arcTo(pillX + pillW, pillY + pillH, pillX + pillW - pillH / 2, pillY + pillH, pillH / 2);
        ctx.lineTo(pillX + 12, pillY + pillH);
        ctx.arcTo(pillX, pillY + pillH, pillX, pillY + pillH - 12, 12);
        ctx.lineTo(pillX, pillY + 3);
        ctx.arcTo(pillX, pillY, pillX + 3, pillY, 3);
        ctx.closePath();
        ctx.fillStyle = '#181A24';
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(roleCompanyPill, pillX + 14, pillY + pillH / 2 + 0.5, pillW - 24);
        ctx.restore();
      }

      // Horizontal Mint-Green Contact Row (only baked into standalone GIF; in Add to Mail it's real clickable HTML!)
      if (!borderless) {
        const contacts = [
          config.email ? { id: 'mail', text: config.email } : null,
          config.phone ? { id: 'phone', text: config.phone } : null,
          config.website ? { id: 'globe', text: config.website } : null,
        ].filter(Boolean) as { id: string; text: string }[];

        let cx = tx;
        const cy = 118;
        contacts.forEach((item, idx) => {
          const pC = easeOutExpo(progress(ms, 520 + idx * 80, 320));
          if (pC <= 0.01 || cx > logicalW - 60) return;
          ctx.save();
          ctx.globalAlpha = pC;
          ctx.beginPath();
          ctx.arc(cx + 11, cy, 11, 0, Math.PI * 2);
          ctx.fillStyle = '#8CE09B';
          ctx.fill();
          ctx.save();
          ctx.translate(cx, cy - 11);
          drawVectorSocialIcon(ctx, item.id, '#111827', 22);
          ctx.restore();
          ctx.fillStyle = '#111827';
          ctx.font = `500 11.5px "Inter", -apple-system, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const tw = Math.min(130, ctx.measureText(item.text).width);
          ctx.fillText(item.text, cx + 28, cy + 0.5, 130);
          ctx.restore();
          cx += tw + 46;
        });
      }
    }

    // ========================================================
    // 0. MONOCHROME EDITORIAL (3-Column B&W Portrait + Greeting + Barcode + Cursive)
    // ========================================================
    else if (config.template === 'editorial-mono') {
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#EAECEF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Column 1 — Left Identity: "Hey I'm" + Full Name + Horizontal Rule & Job Title
      const leftX = 22;
      const leftMaxW = config.showAvatar ? 156 : logicalW - 44;
      const nameY = Math.round(logicalH / 2) - 18;

      drawTextLine(
        ctx,
        "Hey I'm",
        leftX,
        nameY - 22,
        leftMaxW,
        `400 12.5px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#4B5563',
        pRole
      );

      drawWipedNameAndBadge(
        ctx,
        config.fullName || 'Eliot Elder',
        leftX,
        nameY,
        leftMaxW,
        `500 23px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#111827',
        config.showVerifiedBadge,
        16,
        pName,
        pBadge
      );

      const subLine = config.jobTitle || config.company;
      if (subLine) {
        const barY = nameY + 38;
        let textStartX = leftX;
        if (config.showDivider && pBar > 0.01) {
          ctx.save();
          ctx.fillStyle = '#9CA3AF';
          ctx.fillRect(leftX, barY + 5, Math.max(2, 24 * easeOutExpo(pBar)), 1.2);
          ctx.restore();
          textStartX = leftX + 30;
        }
        drawTextLine(
          ctx,
          subLine,
          textStartX,
          barY,
          Math.max(40, leftMaxW - (textStartX - leftX)),
          `400 11px "Inter", -apple-system, sans-serif`,
          '#6B7280',
          pLine1
        );
      }

      // Column 2 — Center Flush-Bottom Monochrome B&W Portrait
      if (config.showAvatar && pAvatar > 0.01) {
        const avW = 110;
        const avH = logicalH - 16;
        const avX = borderless ? logicalW - avW - 6 : 190;
        const avY = logicalH - avH;
        const ep = easeOutExpo(pAvatar);
        const rad =
          config.avatarShape === 'circle'
            ? avW / 2
            : config.avatarShape === 'rounded'
            ? 14
            : 0;

        ctx.save();
        if (config.avatarShape === 'circle') {
          const cSize = Math.min(avW, avH - 12);
          const cy = Math.round((logicalH - cSize) / 2);
          drawRoundedRectPath(ctx, avX, cy, cSize, cSize, cSize / 2);
          ctx.clip();
        } else {
          drawRoundedRectPath(ctx, avX, avY, avW, avH, rad);
          ctx.clip();
        }

        if (ep < 0.995) {
          const leftTop = avX + avW * (0.32 * (1 - ep));
          const rightTop = avX + avW * (0.68 + 0.32 * ep);
          const rightBot = avX + avW * (0.44 + 0.56 * ep);
          const leftBot = avX + avW * (0.12 * (1 - ep));
          ctx.beginPath();
          ctx.moveTo(leftTop, avY);
          ctx.lineTo(rightTop, avY);
          ctx.lineTo(rightBot, avY + avH);
          ctx.lineTo(leftBot, avY + avH);
          ctx.closePath();
          ctx.clip();
        }

        ctx.globalAlpha = clamp01(pAvatar * 2.2);
        if (avatarImg) {
          ctx.filter = 'grayscale(100%) contrast(1.06)';
          const imgRatio = avatarImg.naturalWidth / (avatarImg.naturalHeight || 1);
          const boxRatio = avW / avH;
          let sx = 0, sy = 0, sw = avatarImg.naturalWidth, sh = avatarImg.naturalHeight;
          if (imgRatio > boxRatio) {
            sw = avatarImg.naturalHeight * boxRatio;
            sx = (avatarImg.naturalWidth - sw) / 2;
          } else {
            sh = avatarImg.naturalWidth / boxRatio;
            sy = 0; // crop from top so head/face stays centered
          }
          ctx.drawImage(avatarImg, sx, sy, sw, sh, avX, avY, avW, avH);
          ctx.filter = 'none';
        } else {
          const grad = ctx.createLinearGradient(avX, avY, avX, avY + avH);
          grad.addColorStop(0, '#E5E7EB');
          grad.addColorStop(1, '#CBD5E1');
          ctx.fillStyle = grad;
          ctx.fillRect(avX, avY, avW, avH);
          ctx.fillStyle = '#111827';
          ctx.font = `800 32px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initials, avX + avW / 2, avY + avH / 2);
        }

        if (pSheen > 0 && pSheen < 1) {
          const sheenX = avX - avW + pSheen * (avW * 2.6);
          const sg = ctx.createLinearGradient(sheenX, avY, sheenX + 55, avY + 35);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.42)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(avX, avY, avW, avH);
        }
        ctx.restore();
      }

      // Column 3 (only baked inside GIF when standalone download / !borderless; in Add to Mail it's real clickable HTML!)
      if (!borderless) {
        const rx = 318;
        const rMaxW = logicalW - rx - 20;
        const enabledSocs = config.socialLinks.filter((s) => s.enabled).slice(0, 4);
        let curX = rx;
        enabledSocs.forEach((soc, idx) => {
          const pI = easeOutExpo(progress(ms, 380 + idx * 55, 300));
          if (pI <= 0.01) return;
          ctx.save();
          ctx.globalAlpha = pI;
          ctx.beginPath();
          ctx.arc(curX + 11, 34, 11, 0, Math.PI * 2);
          ctx.fillStyle = socialMode === 'custom' ? socialColor : '#111827';
          ctx.fill();
          ctx.translate(curX, 23);
          drawVectorSocialIcon(ctx, soc.id, '#FFFFFF', 22);
          ctx.restore();
          curX += 27;
        });

        if (config.email && pLine1 > 0.01) {
          const pillX = curX + 4;
          const pillW = Math.max(70, logicalW - pillX - 20);
          ctx.save();
          ctx.globalAlpha = easeOutExpo(pLine1);
          drawRoundedRectPath(ctx, pillX, 23, pillW, 22, 11);
          ctx.strokeStyle = '#9CA3AF';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#4B5563';
          ctx.font = `400 9.5px "Inter", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(config.email, pillX + pillW / 2, 34.5, pillW - 14);
          ctx.restore();
        }

        const monoLines = [
          config.jobTitle?.trim(),
          config.company?.trim(),
          config.phone?.trim(),
        ].filter(Boolean) as string[];
        monoLines.forEach((line, idx) => {
          drawTextLine(
            ctx,
            line,
            rx,
            58 + idx * 15,
            rMaxW,
            idx === 0
              ? `500 10px "Inter", -apple-system, sans-serif`
              : `400 10px "Inter", -apple-system, sans-serif`,
            idx === 0 ? '#4B5563' : '#6B7280',
            idx === 0 ? pLine1 : idx === 1 ? pLine2 : pLine3
          );
        });

        // Bottom-left barcode
        const barcodePattern = [2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 2];
        let bx = rx;
        ctx.save();
        ctx.globalAlpha = easeOutExpo(pLine3);
        ctx.fillStyle = '#111827';
        barcodePattern.forEach((w, idx) => {
          if (idx % 2 === 0) ctx.fillRect(bx, logicalH - 36, w, 14);
          bx += w + 1;
        });
        ctx.restore();

        // Bottom-right handwritten first name
        const first = (config.fullName || 'Eliot').trim().split(/\s+/)[0] || 'Eliot';
        ctx.save();
        ctx.globalAlpha = easeOutExpo(pLogo);
        ctx.fillStyle = '#111827';
        ctx.font = `700 22px "Caveat", cursive`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(first, logicalW - 22, logicalH - 22);
        ctx.beginPath();
        ctx.moveTo(logicalW - 64, logicalH - 18);
        ctx.quadraticCurveTo(logicalW - 42, logicalH - 22, logicalW - 20, logicalH - 19);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    // ========================================================
    // 1. SHOWCASE TEMPLATE (Vertical Rail + Portrait + Right Tile + Footer)
    // ========================================================
    else if (config.template === 'showcase') {
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      const secondaryContact = [config.email, config.phone].filter(Boolean).join(' · ');
      drawTextLine(
        ctx,
        secondaryContact || config.website,
        centerX,
        infoStartY + 59,
        centerMaxW,
        `500 11px "Inter", -apple-system, sans-serif`,
        '#64748B',
        pLine2
      );
      if (config.website && secondaryContact) {
        drawTextLine(
          ctx,
          config.website,
          centerX,
          infoStartY + 75,
          centerMaxW,
          `600 11px "Inter", -apple-system, sans-serif`,
          accent,
          pLine3
        );
      }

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

      // Bottom "Sent with Custom Esignature ✓" bar (rendered by HTML wrapper in borderlessCard mode)
      if (!borderless) {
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
    }

    // ========================================================
    // 2. CREATIVE STUDIO CARD (Tinted card + Logo Pill + CTA Button)
    // ========================================================
    else if (config.template === 'creative-card') {
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 16);
        ctx.fillStyle = '#F5F7FC';
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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

      if (config.showCta && !borderless) {
        drawCtaPill(ctx, config.ctaText, accent, tx, 126, pCta, pSheen);
      }
    }

    // ========================================================
    // 3. MINIMAL EDITORIAL (Swiss Serif + Thin Rule)
    // ========================================================
    else if (config.template === 'minimal-editorial') {
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      if (config.showCta && !borderless) {
        drawCtaPill(ctx, config.ctaText, accent, tx, 130, pCta, pSheen);
      }
    }

    // ========================================================
    // 5. FOUNDER HANDWRITTEN (Animated Cursive Sign-Off Top + Founder Block)
    // ========================================================
    else if (config.template === 'founder-script') {
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      if (!borderless) {
        drawRoundedRectPath(ctx, 4, 8, logicalW - 8, logicalH - 16, 26);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 12);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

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
      if (!borderless) {
        drawRoundedRectPath(ctx, 2, 2, logicalW - 4, logicalH - 4, 10);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#DCDFE6';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      const avSize = 114;
      const avX = 18;
      const avY = borderless ? 18 : Math.round((logicalH - avSize) / 2);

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
      const logoSize = 76; // +40% larger company logo
      const logoX = logicalW - logoSize - 16;
      const logoY = 18;
      const maxW = (config.showLogo ? logoX - 12 : logicalW - 22) - tx;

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
          drawRoundedRectPath(ctx, logoX, logoY, logoSize, logoSize, 10);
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
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(cx, cy, logoSize * 0.43, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = accent;
          ctx.font = `800 30px "Plus Jakarta Sans", -apple-system, sans-serif`;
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
  const holdMs = options.holdMs ?? 5000;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    const isFinal = i === steps;
    captureFrame(ms, isFinal ? (options.playOnce ? 100 : holdMs) : 55);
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

function drawVectorSocialIcon(
  ctx: CanvasRenderingContext2D,
  id: string,
  color: string,
  size: number
) {
  ctx.save();
  // Normalize 24x24 Lucide-style coordinate space centered in `size`
  const iconBox = size * 0.5;
  const offset = (size - iconBox) / 2;
  ctx.translate(offset, offset);
  ctx.scale(iconBox / 24, iconBox / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (id) {
    case 'linkedin': {
      // Exact LinkedIn glyph (dot + vertical bar + rounded arch)
      ctx.beginPath();
      ctx.arc(4.5, 5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(2.8, 9.2, 3.4, 11.5);
      ctx.beginPath();
      ctx.moveTo(9.8, 9.2);
      ctx.lineTo(13, 9.2);
      ctx.lineTo(13, 10.9);
      ctx.bezierCurveTo(13.8, 9.5, 15.5, 8.8, 17.4, 8.8);
      ctx.bezierCurveTo(20.6, 8.8, 22, 10.8, 22, 14.3);
      ctx.lineTo(22, 20.7);
      ctx.lineTo(18.6, 20.7);
      ctx.lineTo(18.6, 15);
      ctx.bezierCurveTo(18.6, 13.1, 17.8, 11.9, 16.1, 11.9);
      ctx.bezierCurveTo(14.3, 11.9, 13.2, 13.1, 13.2, 15);
      ctx.lineTo(13.2, 20.7);
      ctx.lineTo(9.8, 20.7);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'x': {
      // Crisp X / Twitter logo
      ctx.beginPath();
      ctx.moveTo(18.2, 3);
      ctx.lineTo(21.4, 3);
      ctx.lineTo(14.4, 11);
      ctx.lineTo(22.6, 21.8);
      ctx.lineTo(16.1, 21.8);
      ctx.lineTo(11, 15.2);
      ctx.lineTo(5.2, 21.8);
      ctx.lineTo(2, 21.8);
      ctx.lineTo(9.5, 13.2);
      ctx.lineTo(1.7, 3);
      ctx.lineTo(8.3, 3);
      ctx.lineTo(12.9, 9.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'instagram': {
      // Exact Lucide Instagram outline (rounded square + lens circle + flash dot)
      drawRoundedRectPath(ctx, 2.5, 2.5, 19, 19, 5.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(12, 12, 4.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17.4, 6.6, 1.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'youtube': {
      // Rounded video box + centered play triangle
      drawRoundedRectPath(ctx, 1.8, 4.8, 20.4, 14.4, 4.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(10, 9.2);
      ctx.lineTo(16.2, 12);
      ctx.lineTo(10, 14.8);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'github': {
      // Crisp GitHub octocat silhouette
      ctx.beginPath();
      ctx.arc(12, 11.2, 8.8, 0.28 * Math.PI, 0.72 * Math.PI, true);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9.4, 10.6, 1.15, 0, Math.PI * 2);
      ctx.arc(14.6, 10.6, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8.5, 19.6);
      ctx.lineTo(8.5, 16.5);
      ctx.bezierCurveTo(6, 17, 5, 15.5, 4.5, 14.6);
      ctx.moveTo(15.5, 19.6);
      ctx.lineTo(15.5, 16.2);
      ctx.stroke();
      break;
    }
    case 'behance': {
      ctx.font = `800 13px "Plus Jakarta Sans", -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Bē', 12, 13);
      break;
    }
    case 'whatsapp': {
      // Crisp Lucide MessageCircle bubble
      ctx.beginPath();
      ctx.arc(12, 11.5, 8.5, 0.78 * Math.PI, 0.56 * Math.PI, false);
      ctx.lineTo(4.2, 19.6);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 11.5, 1.1, 0, Math.PI * 2);
      ctx.arc(12, 11.5, 1.1, 0, Math.PI * 2);
      ctx.arc(15, 11.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mail': {
      drawRoundedRectPath(ctx, 2.5, 5, 19, 14, 2.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.2, 6.2);
      ctx.lineTo(12, 12.8);
      ctx.lineTo(20.8, 6.2);
      ctx.stroke();
      break;
    }
    case 'phone': {
      ctx.beginPath();
      ctx.moveTo(6.6, 3.5);
      ctx.lineTo(9.5, 3.5);
      ctx.lineTo(10.8, 8.2);
      ctx.lineTo(8.5, 9.8);
      ctx.quadraticCurveTo(10.4, 13.6, 14.2, 15.5);
      ctx.lineTo(15.8, 13.2);
      ctx.lineTo(20.5, 14.5);
      ctx.lineTo(20.5, 17.4);
      ctx.quadraticCurveTo(20.5, 20.5, 17.2, 20.3);
      ctx.quadraticCurveTo(6.5, 19.2, 3.7, 6.8);
      ctx.quadraticCurveTo(3.5, 3.5, 6.6, 3.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'globe': {
      ctx.beginPath();
      ctx.arc(12, 12, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(12, 12, 4.2, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, 12);
      ctx.lineTo(21, 12);
      ctx.stroke();
      break;
    }
    case 'custom-link': {
      // Crisp Lucide Link2 chain
      ctx.beginPath();
      ctx.moveTo(9, 12);
      ctx.lineTo(15, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(7, 12, 4.2, 0.5 * Math.PI, 1.5 * Math.PI);
      ctx.lineTo(10, 7.8);
      ctx.moveTo(7, 16.2);
      ctx.lineTo(10, 16.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(17, 12, 4.2, -0.5 * Math.PI, 0.5 * Math.PI);
      ctx.lineTo(14, 16.2);
      ctx.moveTo(17, 7.8);
      ctx.lineTo(14, 7.8);
      ctx.stroke();
      break;
    }
    default: {
      ctx.font = `800 14px "Plus Jakarta Sans", -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(getIconGlyphText(id), 12, 12.5);
      break;
    }
  }
  ctx.restore();
}

/**
 * Generates a crisp 56x56 PNG icon Blob for email clients (100% Gmail/Outlook safe — never blocked like SVG!)
 * Supports 'soft-circle' (matching Template #2 Minimal Verified) and 'solid-rounded' (matching other templates).
 */
export async function renderIconBadgePng(opts: {
  id: string;
  mode: IconColorMode;
  customColor: string;
  accentColor: string;
  uploadedIconUrl?: string;
  variant?: 'soft-circle' | 'solid-rounded' | 'solid-circle' | 'pill-icon';
}): Promise<Blob> {
  const size = 56;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const variant = opts.variant ?? 'solid-rounded';

  const ink =
    opts.mode === 'black'
      ? '#111827'
      : opts.mode === 'custom'
      ? opts.customColor
      : getBrandHex(opts.id, opts.accentColor);

  if (variant === 'pill-icon') {
    // Transparent crisp icon for inside Custom Link pills (matches SignaturePreview)
    if (opts.uploadedIconUrl) {
      const img = await loadImageSafe(opts.uploadedIconUrl);
      if (img) {
        ctx.save();
        if (opts.mode === 'black') {
          ctx.filter = 'brightness(0)';
        }
        const pad = 4;
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
        ctx.restore();
      } else {
        drawVectorSocialIcon(ctx, 'custom-link', ink, size);
      }
    } else {
      drawVectorSocialIcon(ctx, 'custom-link', ink, size);
    }
  } else if (variant === 'solid-circle') {
    // Exact Monochrome Editorial solid black circular social icon with crisp white glyph
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fillStyle = opts.mode === 'custom' ? opts.customColor : '#111827';
    ctx.fill();

    drawVectorSocialIcon(ctx, opts.id, '#FFFFFF', size);
  } else if (variant === 'soft-circle') {
    // Exact Template #2 (Minimal Verified) soft-tinted circular icon button
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
    ctx.fillStyle = opts.mode === 'black' ? '#F1F2F6' : hexWithAlpha(ink, 0.12);
    ctx.fill();

    drawVectorSocialIcon(ctx, opts.id, ink, size);
  } else {
    // Solid rounded square icon matching Executive / Creative / Split / Founder / Showcase
    drawRoundedRectPath(ctx, 2, 2, size - 4, size - 4, 15);
    if (opts.uploadedIconUrl && opts.mode !== 'black') {
      ctx.fillStyle = '#F3F4F6';
    } else if (opts.id === 'instagram' && opts.mode === 'brand') {
      const grad = ctx.createLinearGradient(4, size - 4, size - 4, 4);
      grad.addColorStop(0, '#F58529');
      grad.addColorStop(0.35, '#DD2A7B');
      grad.addColorStop(0.7, '#8134AF');
      grad.addColorStop(1, '#515BD4');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = ink;
    }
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
    } else {
      drawVectorSocialIcon(ctx, opts.id, '#FFFFFF', size);
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render PNG icon'));
    }, 'image/png');
  });
}

export async function renderMintContactIconPng(
  kind: 'mail' | 'phone' | 'globe'
): Promise<Blob> {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  ctx.fillStyle = '#8CE09B';
  ctx.fill();

  drawVectorSocialIcon(ctx, kind, '#111827', size);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render mint contact icon PNG'));
    }, 'image/png');
  });
}

/**
 * Generates a crisp transparent PNG of the handwritten cursive first-name signature + curved swoosh
 * for Gmail/Outlook (where custom Google Fonts like Caveat are stripped).
 */
export async function renderHandwrittenSignaturePng(firstName: string): Promise<Blob> {
  const label = (firstName || 'Signature').trim().slice(0, 18);
  const w = 160;
  const h = 52;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#111827';
  ctx.font = `700 34px "Caveat", "Brush Script MT", cursive`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, w - 6, 36, w - 12);

  // Curved ink swoosh underline matching the reference image
  const measured = Math.min(w - 16, Math.max(48, ctx.measureText(label).width + 6));
  const xEnd = w - 4;
  const xStart = xEnd - measured;
  ctx.beginPath();
  ctx.moveTo(xStart, 45);
  ctx.quadraticCurveTo((xStart + xEnd) / 2, 37, xEnd, 42);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to render handwritten signature PNG'));
    }, 'image/png');
  });
}

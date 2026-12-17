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
    img.referrerPolicy = 'no-referrer';
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // decode() may reject on some SVG data URLs even when loaded fine
      }
      if (img.naturalWidth > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function upgradeGoogleAvatarUrl(src: string): string {
  // Google OAuth avatars often end in =s96-c and may already be cached without CORS by <img> tags.
  // Upgrading to =s256-c both yields a sharper portrait AND bypasses non-CORS cache collisions.
  if (src.includes('googleusercontent.com') && /=s\d+(-c)?$/i.test(src)) {
    return src.replace(/=s\d+(-c)?$/i, '=s256-c');
  }
  return src;
}

async function fetchAsDataUrlImage(url: string, cacheMode: RequestCache): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: cacheMode,
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size === 0) return null;
    const dataUrl = await blobToDataUrl(blob);
    return await loadImageFromSrc(dataUrl, false);
  } catch {
    return null;
  }
}

async function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return null;

  // Data URLs & blob URLs load directly without CORS issues
  if (src.startsWith('data:') || src.startsWith('blob:')) {
    return loadImageFromSrc(src, false);
  }

  if (/^https?:\/\//i.test(src)) {
    const preferredSrc = upgradeGoogleAvatarUrl(src);

    // 1. Fetch clean CORS blob -> data URL (no revokeObjectURL race, no Referer 403/429)
    const fromPreferred = await fetchAsDataUrlImage(preferredSrc, 'default');
    if (fromPreferred) return fromPreferred;

    // 2. If upgraded Google URL failed, try original URL via CORS fetch
    if (preferredSrc !== src) {
      const fromOriginal = await fetchAsDataUrlImage(src, 'default');
      if (fromOriginal) return fromOriginal;
    }

    // 3. Direct anonymous Image load with no-referrer (clean URL, no ?cb= breaking signed URLs)
    const directImg = await loadImageFromSrc(preferredSrc, true);
    if (directImg) return directImg;

    // 4. Final cache-busted anonymous Image fallback for Supabase Storage / static CDNs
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
  accent: string,
  fadeOnly = false
) {
  if (p <= 0.01) return;
  const ep = easeOutExpo(p);
  const rad = shape === 'circle' ? size / 2 : shape === 'rounded' ? Math.round(size * 0.16) : 0;

  ctx.save();
  if (fadeOnly) {
    ctx.globalAlpha = ep;
    ctx.translate(0, (1 - ep) * 4);
  }
  drawRoundedRectPath(ctx, x, y, size, size, rad);
  ctx.clip();

  if (!fadeOnly && ep < 0.995) {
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

  if (!fadeOnly) {
    ctx.globalAlpha = clamp01(p * 2.2);
  }
  const zoom = fadeOnly ? 1 : 1 + 0.1 * (1 - ep);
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
  pBadge: number,
  fadeOnly = false
) {
  const safeName = (name || '').trim();
  if (!safeName) return;
  ctx.font = font;
  const badgeReserve = showBadge ? badgeSize + 8 : 0;
  const measuredW = Math.min(ctx.measureText(safeName).width, maxW - badgeReserve);

  if (pName > 0.01) {
    const ep = easeOutExpo(pName);
    ctx.save();
    if (!fadeOnly) {
      ctx.beginPath();
      ctx.rect(x, y - 6, (measuredW + 8) * ep, 36);
      ctx.clip();
      ctx.globalAlpha = clamp01(pName * 2.4);
    } else {
      ctx.globalAlpha = ep;
    }
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(safeName, x, y + (1 - ep) * (fadeOnly ? 3.5 : 5), maxW - badgeReserve);
    ctx.restore();
  }

  if (showBadge && pBadge > 0.01) {
    drawStarburstVerified(
      ctx,
      x + measuredW + badgeSize / 2 + 6,
      y + badgeSize / 2 + 1,
      badgeSize,
      fadeOnly ? 1 : easeOutBack(pBadge),
      fadeOnly ? easeOutExpo(pBadge) : clamp01(pBadge * 2)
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
    case 'swiss-grotesk':
      return borderlessCard ? { w: 560, h: 168 } : { w: 560, h: 204 };
    case 'editorial-studio':
      return borderlessCard ? { w: 560, h: 168 } : { w: 560, h: 196 };
    case 'sovereign-ministry':
      return borderlessCard ? { w: 540, h: 156 } : { w: 540, h: 186 };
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
    case 'swiss-grotesk':
      return {
        bg: '#E7E7E5',
        border: '#D8D8D4',
        radius: 14,
        footerPadLeftWithAvatar: 26,
        footerPadLeftNoAvatar: 26,
        iconVariant: 'solid-circle',
      };
    case 'editorial-studio':
      return {
        bg: '#ECEFF3',
        border: '#E2E5EC',
        radius: 18,
        footerPadLeftWithAvatar: 24,
        footerPadLeftNoAvatar: 24,
        iconVariant: 'solid-circle',
      };
    case 'sovereign-ministry':
      return {
        bg: '#FFFFFF',
        border: '#E5DEC9',
        radius: 14,
        footerPadLeftWithAvatar: 158,
        footerPadLeftNoAvatar: 158,
        iconVariant: 'solid-circle',
      };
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
  // True 2x Retina HiDPI scale for razor-sharp text, portraits & icons inside Gmail/Outlook/Apple Mail
  const scale = 2;
  const width = Math.round(logicalW * scale);
  const height = Math.round(logicalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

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
  const tplAnim = config.templateAnimation || 'editorial';

  const renderAtMs = (ms: number) => {
    ctx.save();
    ctx.scale(scale, scale);

    // Base card surface background (seamless when borderlessCard is true!)
    ctx.fillStyle = borderless ? cardStyle.bg : '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Whole-template stage motion transform — unmistakably distinct per TemplateAnimation preset
    const pStage = progress(ms, 0, 820);
    ctx.save();
    if (tplAnim === 'cinematic') {
      const e = easeOutExpo(pStage);
      const s = 0.78 + 0.22 * e;
      ctx.globalAlpha = clamp01(pStage * 1.35);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'slide-cascade') {
      const e = easeOutExpo(pStage);
      ctx.globalAlpha = clamp01(pStage * 1.6);
      ctx.translate((1 - e) * -58, 0);
    } else if (tplAnim === 'elastic-pop') {
      const e = easeOutBack(pStage);
      const s = 0.66 + 0.34 * e;
      ctx.globalAlpha = clamp01(pStage * 1.9);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'minimal-fade') {
      // Gentle calm card fade-in matching .ce-anim-minimal-fade in CSS preview (staggered elements fade inside!)
      const e = easeOutExpo(progress(ms, 0, 760));
      ctx.globalAlpha = 0.2 + 0.8 * e;
      ctx.translate(0, (1 - e) * 3);
    }

    // Shared animation progress tracks (0ms -> 1320ms) tailored per TemplateAnimation
    const isMinimal = tplAnim === 'minimal-fade';
    const isStatic = tplAnim === 'none';
    const isEditorial = tplAnim === 'editorial';
    const pAvatar = isStatic
      ? 1
      : isMinimal
      ? progress(ms, 60, 680)
      : isEditorial
      ? progress(ms, 60, 620)
      : progress(ms, 20, 560);
    const pSheen = isEditorial ? progress(ms, 760, 560) : 0;
    const pName = isStatic ? 1 : isMinimal ? progress(ms, 200, 680) : progress(ms, 180, 480);
    const pBadge = isStatic ? 1 : isMinimal ? progress(ms, 560, 520) : progress(ms, 520, 340);
    const pRole = isStatic ? 1 : isMinimal ? progress(ms, 340, 640) : progress(ms, 300, 400);
    const pBar = isStatic ? 1 : isMinimal ? progress(ms, 440, 580) : progress(ms, 400, 380);
    const pLine1 = isStatic ? 1 : isMinimal ? progress(ms, 500, 620) : progress(ms, 460, 360);
    const pLine2 = isStatic ? 1 : isMinimal ? progress(ms, 600, 600) : progress(ms, 560, 360);
    const pLine3 = isStatic ? 1 : isMinimal ? progress(ms, 700, 580) : progress(ms, 660, 360);
    const pLogo = isStatic ? 1 : isMinimal ? progress(ms, 580, 620) : progress(ms, 420, 480);
    const pCta = isStatic ? 1 : isMinimal ? progress(ms, 660, 560) : progress(ms, 640, 400);

    // ========================================================
    // 000. SWISS GROTESK (Custom Bg/Font Swiss Typographic Statement + Underlined Email + Brutalist ↘ Arrow)
    // ========================================================
    if (config.template === 'swiss-grotesk') {
      const cardBg = config.cardBgColor || '#E7E7E5';
      const ink = config.cardTextColor || '#1C1C1C';
      const subInk = hexWithAlpha(ink, 0.8);

      if (!borderless) {
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 14);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.save();
        ctx.clip();
      } else {
        ctx.fillStyle = cardBg;
        ctx.fillRect(0, 0, logicalW, logicalH);
      }

      const padX = 26;

      // HERO TYPOGRAPHY: Oversized Bold Grotesk Name + Verified Badge
      drawWipedNameAndBadge(
        ctx,
        config.fullName || '',
        padX,
        24,
        logicalW - padX * 2,
        `700 35px "Plus Jakarta Sans", "Inter", sans-serif`,
        ink,
        config.showVerifiedBadge,
        20,
        pName,
        pBadge,
        isMinimal
      );

      // Bold Underlined Email Statement
      if (config.email?.trim() && pRole > 0.01) {
        const ep = easeOutExpo(pRole);
        const emailText = config.email.trim();
        const ey = 70 + (isMinimal ? 0 : (1 - ep) * 5);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.fillStyle = ink;
        ctx.font = `600 17px "Plus Jakarta Sans", "Inter", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const maxEW = logicalW - padX * 2 - 40;
        const measuredW = Math.min(maxEW, ctx.measureText(emailText).width);
        ctx.fillText(emailText, padX, ey, maxEW);
        // Crisp 1.8px underline
        ctx.fillRect(padX, ey + 21, isMinimal ? measuredW : measuredW * ep, 1.8);
        ctx.restore();
      }

      // BOTTOM-LEFT: Architectural 2-Column Info Grid (strictly from Info & Data)
      const gridY = 114;
      const colW = 175;
      let colIdx = 0;

      if (config.jobTitle?.trim() && pLine1 > 0.01) {
        const ep = easeOutExpo(pLine1);
        const cx = padX + colIdx * colW;
        const cy = gridY + (isMinimal ? 0 : (1 - ep) * 4);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = ink;
        ctx.font = `700 10px "Plus Jakarta Sans", "Inter", sans-serif`;
        ctx.fillText('Role :', cx, cy);
        ctx.fillStyle = subInk;
        ctx.font = `400 11px "Inter", -apple-system, sans-serif`;
        ctx.fillText(config.jobTitle.trim(), cx, cy + 14, colW - 14);
        ctx.restore();
        colIdx++;
      }

      if (config.phone?.trim() && pLine2 > 0.01) {
        const ep = easeOutExpo(pLine2);
        const cx = padX + colIdx * colW;
        const cy = gridY + (isMinimal ? 0 : (1 - ep) * 4);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = ink;
        ctx.font = `700 10px "Plus Jakarta Sans", "Inter", sans-serif`;
        ctx.fillText('Phone Number :', cx, cy);
        ctx.fillStyle = subInk;
        ctx.font = `400 11px "Inter", -apple-system, sans-serif`;
        ctx.fillText(config.phone.trim(), cx, cy + 14, colW - 14);
        ctx.restore();
      }

      // BOTTOM-RIGHT: Iconic Oversized Geometric Brutalist Arrow (↘)
      if (pBar > 0.01) {
        const ep = easeOutExpo(pBar);
        const arrowSz = 44;
        const ax = logicalW - padX - arrowSz - (isMinimal ? 0 : (1 - ep) * 8);
        const ay = logicalH - 20 - arrowSz - (isMinimal ? 0 : (1 - ep) * 8);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 8;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        ctx.moveTo(ax + 6, ay + 6);
        ctx.lineTo(ax + arrowSz - 6, ay + arrowSz - 6);
        ctx.moveTo(ax + arrowSz - 6, ay + 9);
        ctx.lineTo(ax + arrowSz - 6, ay + arrowSz - 6);
        ctx.lineTo(ax + 9, ay + arrowSz - 6);
        ctx.stroke();
        ctx.restore();
      }

      // Standalone GIF mode: draw bottom-left Social Media row
      if (!borderless) {
        const activeSocials = (config.socialLinks || []).filter((s) => s.enabled && s.url.trim());
        if (activeSocials.length > 0 && pLine3 > 0.01) {
          const ep = easeOutExpo(pLine3);
          const socLabelY = 152;
          ctx.save();
          ctx.globalAlpha = ep;
          ctx.fillStyle = ink;
          ctx.font = `700 10px "Plus Jakarta Sans", "Inter", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('Social Media :', padX, socLabelY);
          ctx.restore();

          activeSocials.slice(0, 6).forEach((s, idx) => {
            const pSoc = isStatic
              ? 1
              : isMinimal
              ? progress(ms, 520 + idx * 45, 520)
              : progress(ms, 520 + idx * 60, 320);
            if (pSoc <= 0.01) return;
            const sep = easeOutExpo(pSoc);
            const sx = padX + idx * 26;
            const sy = socLabelY + 15;
            ctx.save();
            ctx.globalAlpha = sep;
            const sStyle = config.socialIconStyle || 'brand';
            const sBg = sStyle === 'custom' ? config.socialIconColor || ink : ink;
            const sFg = sStyle === 'brand' ? cardBg : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(sx + 10, sy + 10, 10, 0, Math.PI * 2);
            ctx.fillStyle = sBg;
            ctx.fill();
            ctx.save();
            ctx.translate(sx, sy);
            drawVectorSocialIcon(ctx, s.id, sFg, 20);
            ctx.restore();
            ctx.restore();
          });
        }

        ctx.restore(); // close clip
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 14);
        ctx.strokeStyle = hexWithAlpha(ink, 0.14);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // ========================================================
    // 00. EDITORIAL STUDIO (Pearl-Silver Two-Tone Serif + Dual Pills + B&W Portrait + Frosted Glass Overlay)
    // ========================================================
    else if (config.template === 'editorial-studio') {
      const cardGrad = ctx.createLinearGradient(0, 0, logicalW, logicalH);
      cardGrad.addColorStop(0, '#F6F7F9');
      cardGrad.addColorStop(0.58, '#ECEFF3');
      cardGrad.addColorStop(1, '#DFE3EA');

      if (!borderless) {
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 18);
        ctx.fillStyle = cardGrad;
        ctx.fill();
        ctx.save();
        ctx.clip();
      } else {
        ctx.fillStyle = cardGrad;
        ctx.fillRect(0, 0, logicalW, logicalH);
      }

      const rightPanelW = 196;
      const rightPanelX = logicalW - rightPanelW;
      const companyText = config.company?.trim() || config.logoText?.trim() || '';
      const showGlassCard = Boolean(
        (config.showLogo && logoImg) ||
          companyText ||
          config.email?.trim() ||
          config.jobTitle?.trim()
      );

      // RIGHT: Full-Bleed High-Contrast B&W Editorial Portrait
      if (config.showAvatar && pAvatar > 0.01) {
        const ep = easeOutExpo(pAvatar);
        ctx.save();
        ctx.globalAlpha = isMinimal ? ep : clamp01(pAvatar * 2.2);

        let boxX = rightPanelX;
        let boxY = 0;
        let boxW = rightPanelW;
        let boxH = logicalH;
        let boxR = 0;

        if (config.avatarShape === 'rounded') {
          boxX = rightPanelX + 10;
          boxY = 10;
          boxW = rightPanelW - 20;
          boxH = logicalH - 20;
          boxR = 16;
        } else if (config.avatarShape === 'circle') {
          const diam = Math.min(126, logicalH - 36);
          boxX = rightPanelX + Math.round((rightPanelW - diam) / 2);
          boxY = Math.round((logicalH - diam) / 2) - 8;
          boxW = diam;
          boxH = diam;
          boxR = diam / 2;
        }

        drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, boxR);
        ctx.save();
        ctx.clip();

        if (avatarImg) {
          ctx.filter = 'grayscale(100%) contrast(1.08)';
          const imgRatio = avatarImg.naturalWidth / (avatarImg.naturalHeight || 1);
          const boxRatio = boxW / boxH;
          let sx = 0, sy = 0, sw = avatarImg.naturalWidth, sh = avatarImg.naturalHeight;
          if (imgRatio > boxRatio) {
            sw = avatarImg.naturalHeight * boxRatio;
            sx = (avatarImg.naturalWidth - sw) / 2;
          } else {
            sh = avatarImg.naturalWidth / boxRatio;
            sy = 0;
          }
          const zoom = isMinimal ? 1 : 1 + 0.06 * (1 - ep);
          const dw = boxW * zoom;
          const dh = boxH * zoom;
          ctx.drawImage(
            avatarImg,
            sx,
            sy,
            sw,
            sh,
            boxX - (dw - boxW) / 2,
            boxY - (dh - boxH) / 2,
            dw,
            dh
          );
          ctx.filter = 'none';
        } else {
          const fallbackGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
          fallbackGrad.addColorStop(0, '#D5DAE3');
          fallbackGrad.addColorStop(1, '#B8C0CE');
          ctx.fillStyle = fallbackGrad;
          ctx.fillRect(boxX, boxY, boxW, boxH);
          ctx.fillStyle = '#334155';
          ctx.font = `800 34px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initials, boxX + boxW / 2, boxY + boxH / 2 - 6);
        }

        // Smooth feathered left blend into pearl-silver card for full-bleed square mode
        if (config.avatarShape === 'square') {
          const feather = ctx.createLinearGradient(rightPanelX, 0, rightPanelX + 54, 0);
          feather.addColorStop(0, '#ECEFF3');
          feather.addColorStop(0.35, 'rgba(236,239,243,0.65)');
          feather.addColorStop(1, 'rgba(236,239,243,0)');
          ctx.fillStyle = feather;
          ctx.fillRect(rightPanelX, 0, 56, logicalH);
        }

        // Single metallic sheen pass
        if (!isMinimal && pSheen > 0 && pSheen < 1) {
          const sx = boxX - boxW + pSheen * (boxW * 2.5);
          const sg = ctx.createLinearGradient(sx, boxY, sx + 55, boxY + 45);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.34)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(boxX, boxY, boxW, boxH);
        }

        ctx.restore();
        ctx.restore();
      }

      // Floating Translucent Dark Frosted-Glass Overlay Card (bottom-right)
      if (showGlassCard && pLogo > 0.01) {
        const ep = easeOutExpo(pLogo);
        const gx = rightPanelX + 10;
        const gw = rightPanelW - 20;
        const gh = 54;
        const gy = logicalH - gh - 10 + (isMinimal ? 0 : (1 - ep) * 6);

        ctx.save();
        ctx.globalAlpha = ep;
        drawRoundedRectPath(ctx, gx, gy, gw, gh, 12);
        const gBg = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
        gBg.addColorStop(0, 'rgba(24,26,33,0.78)');
        gBg.addColorStop(1, 'rgba(13,15,20,0.88)');
        ctx.fillStyle = gBg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Crisp white rounded-square arrow button (right side of glass card)
        const btnSz = 26;
        const btnX = gx + gw - btnSz - 10;
        const btnY = gy + Math.round((gh - btnSz) / 2);
        drawRoundedRectPath(ctx, btnX, btnY, btnSz, btnSz, 7);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        // Crisp diagonal ↗ arrow inside button
        ctx.strokeStyle = '#111317';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(btnX + 9, btnY + 17);
        ctx.lineTo(btnX + 17, btnY + 9);
        ctx.moveTo(btnX + 10.5, btnY + 9);
        ctx.lineTo(btnX + 17, btnY + 9);
        ctx.lineTo(btnX + 17, btnY + 15.5);
        ctx.stroke();

        // Text inside glass card (strictly from Info & Data)
        const gTextMaxW = btnX - gx - 16;
        const glassTitle = companyText || config.fullName?.trim() || '';
        const glassSub = companyText
          ? config.jobTitle?.trim() || config.email?.trim() || ''
          : config.email?.trim() || '';
        let gTextY = gy + (glassSub ? 13 : 20);

        if (config.showLogo && logoImg) {
          const maxLW = Math.min(64, gTextMaxW);
          const maxLH = 14;
          const r = Math.min(maxLW / (logoImg.naturalWidth || 1), maxLH / (logoImg.naturalHeight || 1));
          const dw = logoImg.naturalWidth * r;
          const dh = logoImg.naturalHeight * r;
          ctx.save();
          ctx.filter = 'brightness(0) invert(1)';
          ctx.drawImage(logoImg, gx + 11, gy + 8, dw, dh);
          ctx.filter = 'none';
          ctx.restore();
          gTextY = gy + 25;
        }

        if (glassTitle) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 10.5px "Inter", -apple-system, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(glassTitle, gx + 11, gTextY, gTextMaxW);
        }
        if (glassSub && gTextY + 14 < gy + gh - 6) {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.font = `400 9px "Inter", -apple-system, sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(glassSub, gx + 11, gTextY + 14, gTextMaxW);
        }

        ctx.restore();
      }

      // LEFT: Editorial Two-Tone Serif Display + Dual Tactile Pills
      const lx = 24;
      const leftMaxW =
        config.showAvatar || showGlassCard ? rightPanelX - lx - 14 : logicalW - lx * 2;

      // Line 1: Rich Black Editorial Serif — Full Name + Verified Badge
      drawWipedNameAndBadge(
        ctx,
        config.fullName || '',
        lx,
        22,
        leftMaxW,
        `700 24px "Playfair Display", Georgia, serif`,
        '#111317',
        config.showVerifiedBadge,
        16,
        pName,
        pBadge,
        isMinimal
      );

      // Line 2: Muted Silver-Gray Editorial Serif — Job Title
      if (config.jobTitle?.trim()) {
        drawTextLine(
          ctx,
          config.jobTitle.trim(),
          lx,
          52,
          leftMaxW,
          `700 19.5px "Playfair Display", Georgia, serif`,
          '#8D939E',
          pRole
        );
      }

      // Line 3: Clean Modern Sans — Company
      if (companyText) {
        drawTextLine(
          ctx,
          companyText,
          lx,
          config.jobTitle?.trim() ? 78 : 54,
          leftMaxW,
          `500 11px "Inter", -apple-system, sans-serif`,
          '#525866',
          pLine1
        );
      }

      // Dual Tactile Action Pills (Glossy Black Email + Frosted Outlined Phone)
      const pillsY = companyText ? 104 : config.jobTitle?.trim() ? 88 : 66;
      let pillCursorX = lx;
      const pillH = 26;

      if (config.email?.trim() && pLine1 > 0.01) {
        const ep = easeOutExpo(pLine1);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.font = `600 10px "Inter", -apple-system, sans-serif`;
        const emailText = config.email.trim();
        const maxEmailW = Math.min(186, leftMaxW - 24);
        const tw = Math.min(maxEmailW, ctx.measureText(emailText).width);
        const pw = tw + 30;
        const py = pillsY + (isMinimal ? 0 : (1 - ep) * 5);

        drawRoundedRectPath(ctx, pillCursorX, py, pw, pillH, 8);
        const pGrad = ctx.createLinearGradient(pillCursorX, py, pillCursorX, py + pillH);
        pGrad.addColorStop(0, '#272A34');
        pGrad.addColorStop(1, '#0E1015');
        ctx.fillStyle = pGrad;
        ctx.fill();

        // Tiny mail glyph inside glossy black pill
        ctx.save();
        ctx.translate(pillCursorX + 6, py + 5);
        drawVectorSocialIcon(ctx, 'mail', '#FFFFFF', 16);
        ctx.restore();

        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(emailText, pillCursorX + 24, py + pillH / 2 + 0.4, tw);
        ctx.restore();

        pillCursorX += pw + 8;
      }

      if (config.phone?.trim() && pLine2 > 0.01) {
        const ep = easeOutExpo(pLine2);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.font = `500 10px "Inter", -apple-system, sans-serif`;
        const phoneText = config.phone.trim();
        const tw = Math.min(120, ctx.measureText(phoneText).width);
        const pw = tw + 26;
        // Wrap to next row if needed so it never collides with portrait
        const fitsSameRow = pillCursorX + pw <= lx + leftMaxW;
        const px = fitsSameRow ? pillCursorX : lx;
        const py = (fitsSameRow ? pillsY : pillsY + pillH + 7) + (isMinimal ? 0 : (1 - ep) * 5);

        drawRoundedRectPath(ctx, px, py, pw, pillH, 8);
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.fill();
        ctx.strokeStyle = '#CFD5DF';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.save();
        ctx.translate(px + 5, py + 5);
        drawVectorSocialIcon(ctx, 'phone', '#111317', 16);
        ctx.restore();

        ctx.fillStyle = '#111317';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(phoneText, px + 22, py + pillH / 2 + 0.4, tw);
        ctx.restore();
      }

      // Standalone GIF mode: draw bottom-left circular social badges
      if (!borderless) {
        const activeSocials = (config.socialLinks || []).filter((s) => s.enabled && s.url.trim());
        const socY = logicalH - 34;
        activeSocials.slice(0, 6).forEach((s, idx) => {
          const pSoc = isStatic
            ? 1
            : isMinimal
            ? progress(ms, 520 + idx * 45, 520)
            : progress(ms, 520 + idx * 60, 320);
          if (pSoc <= 0.01) return;
          const ep = easeOutExpo(pSoc);
          const sx = lx + idx * 28;
          ctx.save();
          ctx.globalAlpha = ep;
          const sStyle = config.socialIconStyle || 'brand';
          const sBg =
            sStyle === 'custom'
              ? config.socialIconColor || '#111317'
              : '#111317';
          ctx.beginPath();
          ctx.arc(sx + 11, socY + 11, 11, 0, Math.PI * 2);
          ctx.fillStyle = sBg;
          ctx.fill();
          ctx.save();
          ctx.translate(sx, socY);
          drawVectorSocialIcon(ctx, s.id, '#FFFFFF', 22);
          ctx.restore();
          ctx.restore();
        });

        ctx.restore(); // close clip
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 18);
        ctx.strokeStyle = '#E2E5EC';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // ========================================================
    // 0A. SOVEREIGN MINISTRY (Government & Ministries Architectural Emerald-Gold Credential)
    // ========================================================
    else if (config.template === 'sovereign-ministry') {
      const vaultW = 140;
      const ribbonH = 3.5;

      // Outer white surface + subtle champagne border in standalone GIF mode
      if (!borderless) {
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.save();
        ctx.clip();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, logicalW, logicalH);
      }

      // LEFT: Sovereign Emerald-Obsidian Emblem Vault
      const vaultGrad = ctx.createLinearGradient(0, ribbonH, vaultW, logicalH);
      vaultGrad.addColorStop(0, '#0E3832');
      vaultGrad.addColorStop(0.55, '#07221E');
      vaultGrad.addColorStop(1, '#041311');
      ctx.fillStyle = vaultGrad;
      ctx.fillRect(0, ribbonH, vaultW, logicalH - ribbonH);

      // Subtle Architectural Gold Corner Brackets inside Vault
      ctx.save();
      ctx.strokeStyle = 'rgba(200,162,78,0.48)';
      ctx.lineWidth = 1;
      const bOff = 8;
      const bLen = 8;
      // Top-left & top-right brackets
      ctx.beginPath();
      ctx.moveTo(bOff, ribbonH + bOff + bLen);
      ctx.lineTo(bOff, ribbonH + bOff);
      ctx.lineTo(bOff + bLen, ribbonH + bOff);
      ctx.moveTo(vaultW - bOff - bLen, ribbonH + bOff);
      ctx.lineTo(vaultW - bOff, ribbonH + bOff);
      ctx.lineTo(vaultW - bOff, ribbonH + bOff + bLen);
      if (!borderless) {
        ctx.moveTo(bOff, logicalH - bOff - bLen);
        ctx.lineTo(bOff, logicalH - bOff);
        ctx.lineTo(bOff + bLen, logicalH - bOff);
        ctx.moveTo(vaultW - bOff - bLen, logicalH - bOff);
        ctx.lineTo(vaultW - bOff, logicalH - bOff);
        ctx.lineTo(vaultW - bOff, logicalH - bOff - bLen);
      }
      ctx.stroke();

      // Faint 8-Point Geometric Star (Rub el Hizb) Watermark in Vault
      ctx.save();
      ctx.translate(vaultW / 2, logicalH / 2);
      ctx.strokeStyle = 'rgba(243,220,155,0.08)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-42, -42, 84, 84);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-42, -42, 84, 84);
      ctx.restore();
      ctx.restore();

      // Vertical Metallic Gold Seam between Vault & Executive Zone
      const seamGrad = ctx.createLinearGradient(0, ribbonH, 0, logicalH);
      seamGrad.addColorStop(0, 'rgba(200,162,78,0.25)');
      seamGrad.addColorStop(0.5, '#C8A24E');
      seamGrad.addColorStop(1, 'rgba(200,162,78,0.28)');
      ctx.fillStyle = seamGrad;
      ctx.fillRect(vaultW, ribbonH, 1.5, logicalH - ribbonH);

      // Top Metallic Gold-Emerald Sovereign Ribbon (animated wipe)
      const pRib = isStatic ? 1 : easeOutExpo(progress(ms, 80, 420));
      if (pRib > 0.01) {
        const ribGrad = ctx.createLinearGradient(0, 0, logicalW, 0);
        ribGrad.addColorStop(0, '#07221E');
        ribGrad.addColorStop(0.34, '#C8A24E');
        ribGrad.addColorStop(0.5, '#F3DC9B');
        ribGrad.addColorStop(0.66, '#C8A24E');
        ribGrad.addColorStop(1, '#07221E');
        ctx.save();
        ctx.globalAlpha = isMinimal ? pRib : 1;
        ctx.fillStyle = ribGrad;
        ctx.fillRect(0, 0, isMinimal ? logicalW : logicalW * pRib, ribbonH);
        ctx.restore();
      }

      // Coat-of-Arms / Ministry Emblem Medallion
      const medCx = vaultW / 2;
      const medCy = borderless ? 54 : 62;
      const medR = 30;
      if (pLogo > 0.01) {
        const ep = easeOutExpo(pLogo);
        ctx.save();
        ctx.globalAlpha = ep;
        const sc = isMinimal ? 1 : 0.88 + 0.12 * ep;
        ctx.translate(medCx, medCy);
        ctx.scale(sc, sc);

        // Outer halo ring
        ctx.beginPath();
        ctx.arc(0, 0, medR + 3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(200,162,78,0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Medallion interior radial fill
        const radGrad = ctx.createRadialGradient(-8, -10, 4, 0, 0, medR);
        radGrad.addColorStop(0, 'rgba(243,220,155,0.18)');
        radGrad.addColorStop(0.75, 'rgba(7,34,30,0.92)');
        radGrad.addColorStop(1, 'rgba(4,19,17,0.98)');
        ctx.beginPath();
        ctx.arc(0, 0, medR, 0, Math.PI * 2);
        ctx.fillStyle = radGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(200,162,78,0.75)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (logoImg) {
          // Draw uploaded Ministry Coat-of-Arms / Emblem centered inside medallion
          const maxBox = 40;
          const ratio = Math.min(
            maxBox / (logoImg.naturalWidth || 1),
            maxBox / (logoImg.naturalHeight || 1)
          );
          const dw = logoImg.naturalWidth * ratio;
          const dh = logoImg.naturalHeight * ratio;
          ctx.drawImage(logoImg, -dw / 2, -dh / 2, dw, dh);
        } else {
          // Bespoke Sovereign 8-Point Star & Heraldic Shield Crest
          const gGrad = ctx.createLinearGradient(-18, -18, 18, 18);
          gGrad.addColorStop(0, '#F6E3AA');
          gGrad.addColorStop(0.5, '#C8A24E');
          gGrad.addColorStop(1, '#9E792D');
          ctx.strokeStyle = gGrad;
          ctx.lineWidth = 1.15;
          ctx.save();
          ctx.globalAlpha = ep * 0.72;
          ctx.strokeRect(-13, -13, 26, 26);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-13, -13, 26, 26);
          ctx.restore();

          // Heraldic Center Shield
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(9.5, -9);
          ctx.lineTo(9.5, 0.5);
          ctx.bezierCurveTo(9.5, 7, 5, 11.5, 0, 14);
          ctx.bezierCurveTo(-5, 11.5, -9.5, 7, -9.5, 0.5);
          ctx.lineTo(-9.5, -9);
          ctx.closePath();
          ctx.fillStyle = 'rgba(200,162,78,0.16)';
          ctx.fill();
          ctx.strokeStyle = gGrad;
          ctx.lineWidth = 1.35;
          ctx.stroke();

          // Inner Diamond Pillar
          ctx.beginPath();
          ctx.moveTo(0, -7.5);
          ctx.lineTo(3, -2.5);
          ctx.lineTo(0, 7);
          ctx.lineTo(-3, -2.5);
          ctx.closePath();
          ctx.fillStyle = gGrad;
          ctx.fill();

          // Sovereign Crown Dot
          ctx.beginPath();
          ctx.arc(0, -16.5, 1.5, 0, Math.PI * 2);
          ctx.fillStyle = '#F3DC9B';
          ctx.fill();
        }

        // Single metallic sheen pass across medallion
        if (!isMinimal && pSheen > 0 && pSheen < 1) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, medR, 0, Math.PI * 2);
          ctx.clip();
          const sx = -medR * 2 + pSheen * (medR * 4.5);
          const sg = ctx.createLinearGradient(sx, -medR, sx + 26, medR);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(243,220,155,0.36)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(-medR, -medR, medR * 2, medR * 2);
          ctx.restore();
        }
        ctx.restore();
      }

      // Ministry / Entity Nameplate (strictly from Info & Data — no hardcoded text!)
      const emblemLabel = (
        config.company?.trim() ||
        config.logoText?.trim() ||
        ''
      ).toUpperCase();
      if (emblemLabel && pRole > 0.01) {
        const ep = easeOutExpo(pRole);
        ctx.save();
        ctx.globalAlpha = ep;
        ctx.fillStyle = '#F1DA97';
        ctx.font = `700 8.5px "Plus Jakarta Sans", -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        // Word-wrap up to 2 crisp lines inside vault
        const words = emblemLabel.split(/\s+/);
        const lines: string[] = [];
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > vaultW - 22 && cur) {
            lines.push(cur);
            cur = w;
            if (lines.length === 1) break;
          } else {
            cur = test;
          }
        }
        if (cur && lines.length < 2) lines.push(cur);
        const textStartY = medCy + medR + 12 + (isMinimal ? 0 : (1 - ep) * 4);
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, medCx, textStartY + idx * 11, vaultW - 18);
        });
        ctx.restore();
      }

      // RIGHT: Executive Protocol Body
      // Faint corner geometric watermark
      ctx.save();
      ctx.translate(logicalW - 12, 12);
      ctx.strokeStyle = 'rgba(200,162,78,0.06)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.restore();

      const rightX = vaultW + 18;
      const topY = 18;
      const avSz = 48;
      let idX = rightX;

      // Optional Gold-Ringed Official Portrait
      if (config.showAvatar && pAvatar > 0.01) {
        const avRad =
          config.avatarShape === 'square'
            ? 0
            : config.avatarShape === 'rounded'
            ? 11
            : avSz / 2;
        const ep = easeOutExpo(pAvatar);
        ctx.save();
        ctx.globalAlpha = isMinimal ? ep : clamp01(pAvatar * 2.2);

        drawRoundedRectPath(ctx, rightX, topY, avSz, avSz, avRad);
        ctx.fillStyle = '#F3F0E6';
        ctx.fill();
        ctx.save();
        ctx.clip();
        if (avatarImg) {
          const imgRatio = avatarImg.naturalWidth / (avatarImg.naturalHeight || 1);
          let sx = 0, sy = 0, sw = avatarImg.naturalWidth, sh = avatarImg.naturalHeight;
          if (imgRatio > 1) {
            sw = avatarImg.naturalHeight;
            sx = (avatarImg.naturalWidth - sw) / 2;
          } else {
            sh = avatarImg.naturalWidth;
            sy = 0;
          }
          const zoom = isMinimal ? 1 : 1 + 0.07 * (1 - ep);
          const dSz = avSz * zoom;
          ctx.drawImage(
            avatarImg,
            sx,
            sy,
            sw,
            sh,
            rightX - (dSz - avSz) / 2,
            topY - (dSz - avSz) / 2,
            dSz,
            dSz
          );
        } else {
          ctx.fillStyle = '#0A2622';
          ctx.font = `800 17px "Plus Jakarta Sans", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(initials, rightX + avSz / 2, topY + avSz / 2);
        }
        if (!isMinimal && pSheen > 0 && pSheen < 1) {
          const sx = rightX - avSz + pSheen * (avSz * 2.6);
          const sg = ctx.createLinearGradient(sx, topY, sx + 30, topY + 24);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.42)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(rightX, topY, avSz, avSz);
        }
        ctx.restore();

        // Crisp 1.5px Metallic Champagne-Gold Frame Ring
        drawRoundedRectPath(ctx, rightX, topY, avSz, avSz, avRad);
        ctx.strokeStyle = '#C8A24E';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        idX = rightX + avSz + 13;
      }

      const idMaxW = logicalW - idX - 18;
      // Regal Full Name + Starburst Verified Badge (strictly from Info & Data)
      drawWipedNameAndBadge(
        ctx,
        config.fullName || '',
        idX,
        topY + 4,
        idMaxW,
        `800 18px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#0A2622',
        config.showVerifiedBadge,
        15,
        pName,
        pBadge,
        isMinimal
      );

      // Official Title (Antique Gold — strictly from Info & Data)
      const jobTxt = config.jobTitle?.trim() || '';
      if (jobTxt && pRole > 0.01) {
        const ep = easeOutExpo(pRole);
        ctx.save();
        ctx.globalAlpha = ep;
        const yOff = topY + 29 + (isMinimal ? 0 : (1 - ep) * 4);
        ctx.font = `700 11.5px "Inter", -apple-system, sans-serif`;
        ctx.fillStyle = '#9A7426';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(jobTxt, idX, yOff, idMaxW);
        ctx.restore();
      }

      // Architectural Gold Protocol Divider
      const divY = topY + avSz + 11;
      if (config.showDivider && pBar > 0.01) {
        const ep = easeOutExpo(pBar);
        const totalLineW = logicalW - rightX - 18;
        ctx.save();
        ctx.globalAlpha = isMinimal ? ep : 1;
        const drawTotal = isMinimal ? totalLineW : totalLineW * ep;
        // Full champagne hairline
        ctx.fillStyle = '#E5DEC9';
        ctx.fillRect(rightX, divY + 0.5, drawTotal, 1);
        // 36px metallic gold accent bar
        ctx.fillStyle = '#C8A24E';
        drawRoundedRectPath(ctx, rightX, divY, Math.min(36, drawTotal), 2, 1);
        ctx.fill();
        ctx.restore();
      }

      // Contact Details (strictly from Info & Data: Email & Phone)
      const contactItems: { kind: 'mail' | 'phone'; text: string; color: string; bold?: boolean }[] = [];
      if (config.email?.trim()) contactItems.push({ kind: 'mail', text: config.email.trim(), color: '#0A2622', bold: true });
      if (config.phone?.trim()) contactItems.push({ kind: 'phone', text: config.phone.trim(), color: '#52605D' });

      const colW = Math.floor((logicalW - rightX - 24) / 2);
      const matrixY = divY + 12;
      contactItems.forEach((item, idx) => {
        const pItem = idx === 0 ? pLine1 : pLine2;
        if (pItem <= 0.01) return;
        const ep = easeOutExpo(pItem);
        const ix = rightX + idx * (colW + 8);
        const iy = matrixY + (isMinimal ? 0 : (1 - ep) * 4);

        ctx.save();
        ctx.globalAlpha = ep;
        // Miniature Deep Emerald Circular Icon Chip with Champagne-Gold Glyph
        ctx.beginPath();
        ctx.arc(ix + 8, iy + 8, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#0B2E29';
        ctx.fill();

        ctx.save();
        ctx.translate(ix, iy);
        drawVectorSocialIcon(ctx, item.kind, '#EED38B', 16);
        ctx.restore();

        ctx.fillStyle = item.color;
        ctx.font = `${item.bold ? 600 : 500} 10.5px "Inter", -apple-system, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.text, ix + 21, iy + 8.5, colW - 23);
        ctx.restore();
      });

      // Standalone GIF mode: draw circular sovereign social badges under contact matrix
      if (!borderless) {
        const activeSocials = (config.socialLinks || []).filter((s) => s.enabled && s.url.trim());
        const socY = matrixY + (contactItems.length > 2 ? 48 : 26);
        activeSocials.slice(0, 6).forEach((s, idx) => {
          const pSoc = isStatic
            ? 1
            : isMinimal
            ? progress(ms, 520 + idx * 45, 520)
            : progress(ms, 520 + idx * 60, 320);
          if (pSoc <= 0.01) return;
          const ep = easeOutExpo(pSoc);
          const sx = rightX + idx * 29;
          ctx.save();
          ctx.globalAlpha = ep;
          const sStyle = config.socialIconStyle || 'brand';
          const sBg =
            sStyle === 'black'
              ? '#111827'
              : sStyle === 'custom'
              ? config.socialIconColor || '#0B2E29'
              : '#0B2E29';
          const sFg = sStyle === 'brand' ? '#F0D994' : '#FFFFFF';
          ctx.beginPath();
          ctx.arc(sx + 11, socY + 11, 11, 0, Math.PI * 2);
          ctx.fillStyle = sBg;
          ctx.fill();
          if (sStyle === 'brand') {
            ctx.strokeStyle = 'rgba(200,162,78,0.5)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.save();
          ctx.translate(sx, socY);
          drawVectorSocialIcon(ctx, s.id, sFg, 22);
          ctx.restore();
          ctx.restore();
        });

        ctx.restore(); // close clip
        drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 14);
        ctx.strokeStyle = '#E5DEC9';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // ========================================================
    // 0B. FINTECH PILL (Tinted Circle Portrait + Dark Asymmetric Pill + Pastel Logo + Mint Row)
    // ========================================================
    else if (config.template === 'fintech-pill') {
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
        ctx.globalAlpha = isMinimal ? ep : clamp01(pAvatar * 2.2);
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
        config.fullName || '',
        tx,
        22,
        nameMaxW,
        `800 25px "Plus Jakarta Sans", -apple-system, sans-serif`,
        brandAccent,
        config.showVerifiedBadge,
        18,
        pName,
        pBadge,
        isMinimal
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
        config.fullName || '',
        leftX,
        nameY,
        leftMaxW,
        `500 23px "Plus Jakarta Sans", -apple-system, sans-serif`,
        '#111827',
        config.showVerifiedBadge,
        16,
        pName,
        pBadge,
        isMinimal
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

      // Column 2 — Center Monochrome B&W Portrait (exact match with SignaturePreview: vertical oval when 'circle', rounded-t when 'rounded', sharp when 'square')
      if (config.showAvatar && pAvatar > 0.01) {
        const avW = 110;
        const isOval = config.avatarShape === 'circle';
        const avH = isOval ? logicalH - 24 : logicalH - 16;
        const avX = borderless ? logicalW - avW - 6 : 190;
        const avY = isOval ? Math.round((logicalH - avH) / 2) : logicalH - avH;
        const ep = easeOutExpo(pAvatar);

        ctx.save();
        if (isOval) {
          // Vertical pill / oval matching `rounded-full` on 118x144 portrait in SignaturePreview
          drawRoundedRectPath(ctx, avX, avY, avW, avH, avW / 2);
          ctx.clip();
        } else if (config.avatarShape === 'rounded') {
          // Rounded top corners, flush bottom (matching `rounded-t-2xl`)
          const r = 16;
          ctx.beginPath();
          ctx.moveTo(avX + r, avY);
          ctx.lineTo(avX + avW - r, avY);
          ctx.arcTo(avX + avW, avY, avX + avW, avY + r, r);
          ctx.lineTo(avX + avW, avY + avH);
          ctx.lineTo(avX, avY + avH);
          ctx.lineTo(avX, avY + r);
          ctx.arcTo(avX, avY, avX + r, avY, r);
          ctx.closePath();
          ctx.clip();
        } else {
          ctx.beginPath();
          ctx.rect(avX, avY, avW, avH);
          ctx.clip();
        }

        if (isEditorial && ep < 0.995) {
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

        ctx.globalAlpha = isMinimal ? ep : clamp01(pAvatar * 2.2);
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

        // Bottom-right handwritten first name (only when fullName is set)
        const first = (config.fullName || '').trim().split(/\s+/)[0] || '';
        if (first) {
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
      // 1. Minimal Verified Avatar & Name (respect fadeOnly when minimal-fade)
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
          accent,
          isMinimal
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

    ctx.restore(); // end whole-template stage transform

    // Full-card subtle glossy sheen sweep for Cinematic mode
    if (tplAnim === 'cinematic') {
      const pCardSheen = progress(ms, 740, 580);
      if (pCardSheen > 0.01 && pCardSheen < 0.99) {
        ctx.save();
        const sx = -logicalW * 0.3 + pCardSheen * (logicalW * 1.6);
        const sg = ctx.createLinearGradient(sx - 65, 0, sx + 65, logicalH);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.28)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, logicalW, logicalH);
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

  if (tplAnim === 'none') {
    captureFrame(1500, 100);
    const blob = encodeAnimatedGif(width, height, frames, -1);
    return { blob, width: logicalW, height: logicalH };
  }

  // Silky 50 FPS (20ms/frame — max universal non-throttled GIF89a speed in Chrome, Safari, Gmail & Apple Mail)
  // Frame 0 (20ms): Complete settled signature for Outlook static fallback
  // Frames 1..52 (20ms each = 1040ms): Ultra-smooth 50fps entrance choreography
  // Final frame: Calm stillness hold
  captureFrame(1500, 20);

  const totalAnimMs = 1320;
  const steps = 52;
  const holdMs = options.holdMs ?? config.animationHoldMs ?? 5000;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    const isFinal = i === steps;
    captureFrame(ms, isFinal ? (options.playOnce ? 100 : holdMs) : 20);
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

/**
 * Generates a real looping Animated GIF bar for the user's customizable Signature Footer
 * so Gmail / Outlook / Apple Mail display the exact footer color, text color, and animation!
 */
export async function generateFooterAnimatedGif(
  config: SignatureConfig,
  logicalW = 540
): Promise<{ blob: Blob; width: number; height: number }> {
  const text = (config.footerText || '').trim();
  const bgColor = config.footerBgColor || '#0F172A';
  const textColor = config.footerTextColor || '#FFFFFF';
  const anim = config.footerAnimation || 'shimmer';

  const logicalH = 38;
  const scale = 2;
  const width = Math.round(logicalW * scale);
  const height = Math.round(logicalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const isLightBg =
    bgColor.toLowerCase() === '#ffffff' ||
    bgColor.toLowerCase() === '#fff' ||
    bgColor.toLowerCase() === '#f1f5f9';

  const drawFrame = (p: number) => {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Subtle scale/offset for pulse or slide
    let offsetY = 0;
    let barAlpha = 1;
    let pulseScale = 1;

    if (anim === 'slide') {
      const eased = easeOutExpo(p);
      offsetY = (1 - eased) * 10;
      barAlpha = clamp01(p * 2.2);
    } else if (anim === 'pulse') {
      const wave = Math.sin(p * Math.PI * 2);
      pulseScale = 1 + wave * 0.012;
    }

    ctx.save();
    ctx.globalAlpha = barAlpha;
    ctx.translate(logicalW / 2, logicalH / 2 + offsetY);
    ctx.scale(pulseScale, pulseScale);
    ctx.translate(-logicalW / 2, -logicalH / 2);

    // Clip to rounded pill rectangle
    drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 10);
    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.strokeStyle = isLightBg ? '#E2E8F0' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 10);
    ctx.clip();

    // Text setup
    ctx.font = `600 12px "Plus Jakarta Sans", "Cairo", -apple-system, sans-serif`;
    ctx.fillStyle = textColor;
    ctx.textBaseline = 'middle';

    if (anim === 'marquee') {
      ctx.textAlign = 'left';
      const measured = Math.max(120, ctx.measureText(text).width);
      const gap = 56;
      const cycle = measured + gap;
      const shift = -((p * cycle) % cycle);
      for (let x = shift; x < logicalW + cycle; x += cycle) {
        ctx.fillText(text, x, logicalH / 2 + 0.5);
      }
    } else if (anim === 'typewriter') {
      ctx.textAlign = 'center';
      const revealW = logicalW * easeOutExpo(p);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, revealW, logicalH);
      ctx.clip();
      ctx.fillText(text, logicalW / 2, logicalH / 2 + 0.5, logicalW - 28);
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(text, logicalW / 2, logicalH / 2 + 0.5, logicalW - 28);
    }

    // Diagonal light sweep for shimmer
    if (anim === 'shimmer' && p > 0.02 && p < 0.98) {
      const sweepX = -logicalW * 0.35 + p * (logicalW * 1.7);
      const grad = ctx.createLinearGradient(sweepX - 55, 0, sweepX + 55, logicalH);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, isLightBg ? 'rgba(0,0,255,0.16)' : 'rgba(255,255,255,0.34)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, logicalW, logicalH);
    }

    // Soft bright pulse sheen for pulse mode
    if (anim === 'pulse') {
      const glow = (Math.sin(p * Math.PI * 2) + 1) * 0.5;
      ctx.fillStyle = isLightBg
        ? `rgba(0,0,255,${(glow * 0.08).toFixed(3)})`
        : `rgba(255,255,255,${(glow * 0.14).toFixed(3)})`;
      ctx.fillRect(0, 0, logicalW, logicalH);
    }

    ctx.restore();
    ctx.restore();
    ctx.restore();
  };

  const frames: GifFrameInput[] = [];
  const capture = (p: number, delayMs: number) => {
    drawFrame(p);
    const imgData = ctx.getImageData(0, 0, width, height);
    frames.push({
      rgba: new Uint8ClampedArray(imgData.data),
      delayMs,
    });
  };

  if (anim === 'marquee') {
    // Silky 33.3 FPS continuous ticker (~6.6s calm loop — 4.5x smoother than before!)
    const steps = 220;
    for (let i = 0; i < steps; i++) {
      capture(i / steps, 30);
    }
  } else if (anim === 'pulse') {
    // Silky 33.3 FPS gentle 2.4s breathing loop
    const steps = 80;
    for (let i = 0; i < steps; i++) {
      capture(i / steps, 30);
    }
  } else if (anim === 'shimmer') {
    // Silky 50 FPS light sweep (1.0s sweep + 1.8s calm pause)
    capture(1, 20);
    const steps = 50;
    for (let i = 0; i <= steps; i++) {
      capture(i / steps, i === steps ? 1800 : 20);
    }
  } else {
    // slide / typewriter: silky 50 FPS entrance + 5s stillness hold synced with signature card
    capture(1, 20);
    const steps = 46;
    for (let i = 0; i <= steps; i++) {
      capture(i / steps, i === steps ? (config.animationHoldMs ?? 5000) : 20);
    }
  }

  const blob = encodeAnimatedGif(width, height, frames, 0);
  return { blob, width: logicalW, height: logicalH };
}

/**
 * Generates a synchronized 50 FPS Animated GIF for the outlined Email Pill in Monochrome Editorial
 * so the email pill animates smoothly in lockstep with the rest of the signature while remaining
 * wrapped in a real clickable `<a href="mailto:...">` link inside Gmail / Outlook / Apple Mail!
 */
export async function generateEditorialEmailPillGif(
  config: SignatureConfig,
  options: { holdMs?: number } = {}
): Promise<{ blob: Blob; width: number; height: number }> {
  const emailText = (config.email || '').trim();
  const tplAnim = config.templateAnimation || 'editorial';
  const scale = 2;
  const logicalH = 24;

  // Measure crisp pill width
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  mctx.font = `500 10px "Inter", -apple-system, sans-serif`;
  const textW = Math.min(138, Math.ceil(mctx.measureText(emailText).width));
  const logicalW = Math.max(76, Math.min(170, textW + 30));

  const width = Math.round(logicalW * scale);
  const height = Math.round(logicalH * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const renderAtMs = (ms: number) => {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    const isStatic = tplAnim === 'none';
    const p = isStatic ? 1 : progress(ms, 420, tplAnim === 'minimal-fade' ? 660 : 480);
    if (p <= 0.01) {
      ctx.restore();
      return;
    }

    ctx.save();
    if (tplAnim === 'slide-cascade') {
      const e = easeOutExpo(p);
      ctx.globalAlpha = clamp01(p * 1.6);
      ctx.translate((1 - e) * 26, 0);
    } else if (tplAnim === 'elastic-pop') {
      const e = easeOutBack(p);
      const s = 0.65 + 0.35 * e;
      ctx.globalAlpha = clamp01(p * 1.8);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'cinematic') {
      const e = easeOutExpo(p);
      const s = 0.84 + 0.16 * e;
      ctx.globalAlpha = clamp01(p * 1.5);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'minimal-fade') {
      const e = easeOutExpo(p);
      ctx.globalAlpha = e;
      ctx.translate(0, (1 - e) * 3);
    } else {
      // editorial default rise + fade
      const e = easeOutExpo(p);
      ctx.globalAlpha = e;
      ctx.translate(0, (1 - e) * 6);
    }

    // Pill outline
    drawRoundedRectPath(ctx, 1, 1, logicalW - 2, logicalH - 2, 11);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#9CA3AF';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Small crisp envelope icon
    ctx.save();
    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 1.1;
    ctx.lineJoin = 'round';
    ctx.strokeRect(9.5, 8.2, 9, 7);
    ctx.beginPath();
    ctx.moveTo(9.8, 8.8);
    ctx.lineTo(14, 12.2);
    ctx.lineTo(18.2, 8.8);
    ctx.stroke();
    ctx.restore();

    // Email text
    ctx.fillStyle = '#374151';
    ctx.font = `500 10px "Inter", -apple-system, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(emailText, 22, logicalH / 2 + 0.4, logicalW - 29);

    ctx.restore();
    ctx.restore();
  };

  const frames: GifFrameInput[] = [];
  const captureFrame = (ms: number, delayMs: number) => {
    renderAtMs(ms);
    const imgData = ctx.getImageData(0, 0, width, height);
    frames.push({ rgba: new Uint8ClampedArray(imgData.data), delayMs });
  };

  if (tplAnim === 'none') {
    captureFrame(1500, 100);
    return { blob: encodeAnimatedGif(width, height, frames, -1), width: logicalW, height: logicalH };
  }

  captureFrame(1500, 20);
  const totalAnimMs = 1320;
  const steps = 52;
  const holdMs = options.holdMs ?? config.animationHoldMs ?? 5000;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    captureFrame(ms, i === steps ? holdMs : 20);
  }

  return { blob: encodeAnimatedGif(width, height, frames, 0), width: logicalW, height: logicalH };
}

/**
 * Generates a tiny synchronized 50 FPS Animated GIF for each black circular social icon in
 * Monochrome Editorial so every social circle animates smoothly in lockstep while remaining
 * individually clickable (`<a href="...">`)!
 */
export async function generateAnimatedSocialCircleGif(params: {
  id: string;
  mode: IconColorMode;
  customColor: string;
  accentColor: string;
  index: number;
  config: SignatureConfig;
  holdMs?: number;
}): Promise<Blob> {
  const { id, mode, customColor, accentColor, index, config } = params;
  const tplAnim = config.templateAnimation || 'editorial';
  const logicalSize = 24;
  const scale = 2;
  const size = logicalSize * scale;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const circleBg = mode === 'custom' ? customColor : '#111827';
  const delayStart = 320 + index * 55;

  const renderAtMs = (ms: number) => {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalSize, logicalSize);

    const isStatic = tplAnim === 'none';
    const p = isStatic
      ? 1
      : progress(ms, delayStart, tplAnim === 'minimal-fade' ? 620 : 420);
    if (p <= 0.01) {
      ctx.restore();
      return;
    }

    ctx.save();
    if (tplAnim === 'slide-cascade') {
      const e = easeOutExpo(p);
      ctx.globalAlpha = clamp01(p * 1.6);
      ctx.translate((1 - e) * 14, 0);
    } else if (tplAnim === 'elastic-pop') {
      const e = easeOutBack(p);
      const s = 0.45 + 0.55 * e;
      ctx.globalAlpha = clamp01(p * 1.8);
      ctx.translate(logicalSize / 2, logicalSize / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalSize / 2, -logicalSize / 2);
    } else if (tplAnim === 'cinematic') {
      const e = easeOutExpo(p);
      const s = 0.72 + 0.28 * e;
      ctx.globalAlpha = clamp01(p * 1.5);
      ctx.translate(logicalSize / 2, logicalSize / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalSize / 2, -logicalSize / 2);
    } else if (tplAnim === 'minimal-fade') {
      const e = easeOutExpo(p);
      ctx.globalAlpha = e;
      ctx.translate(0, (1 - e) * 3);
    } else {
      // editorial default pop-up
      const e = easeOutBack(p);
      const s = 0.7 + 0.3 * e;
      ctx.globalAlpha = clamp01(p * 1.8);
      ctx.translate(logicalSize / 2, logicalSize / 2 + (1 - easeOutExpo(p)) * 5);
      ctx.scale(s, s);
      ctx.translate(-logicalSize / 2, -logicalSize / 2);
    }

    ctx.beginPath();
    ctx.arc(logicalSize / 2, logicalSize / 2, logicalSize / 2 - 0.5, 0, Math.PI * 2);
    ctx.fillStyle = circleBg || accentColor;
    ctx.fill();

    drawVectorSocialIcon(ctx, id, '#FFFFFF', logicalSize);

    ctx.restore();
    ctx.restore();
  };

  const frames: GifFrameInput[] = [];
  const captureFrame = (ms: number, delayMs: number) => {
    renderAtMs(ms);
    const imgData = ctx.getImageData(0, 0, size, size);
    frames.push({ rgba: new Uint8ClampedArray(imgData.data), delayMs });
  };

  if (tplAnim === 'none') {
    captureFrame(1500, 100);
    return encodeAnimatedGif(size, size, frames, -1);
  }

  captureFrame(1500, 20);
  const totalAnimMs = 1320;
  const steps = 52;
  const holdMs = params.holdMs ?? config.animationHoldMs ?? 5000;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    captureFrame(ms, i === steps ? holdMs : 20);
  }

  return encodeAnimatedGif(size, size, frames, 0);
}

/**
 * Generates a synchronized looping Animated GIF for Column 3 (Right side) of Monochrome Editorial
 * (Job title, Company, Phone, animated Barcode & ink-reveal Handwritten Cursive sign-off)
 * matching the exact 1320ms choreography + 5000ms hold of the main signature GIF so the whole
 * 3-column signature animates cohesively inside Gmail / Outlook / Apple Mail!
 */
export async function generateEditorialMonoRightGif(
  config: SignatureConfig,
  options: { holdMs?: number } = {}
): Promise<{ blob: Blob; width: number; height: number }> {
  const logicalW = 244;
  const infoLines = [
    config.jobTitle?.trim(),
    config.company?.trim(),
    config.phone?.trim(),
  ].filter(Boolean) as string[];
  const logicalH = infoLines.length > 0 ? 94 : 44;

  const scale = 2;
  const width = Math.round(logicalW * scale);
  const height = Math.round(logicalH * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const first = (config.fullName || 'Signature').trim().split(/\s+/)[0] || 'Signature';
  const barcodePattern = [2, 1, 1, 2, 1, 3, 1, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 1, 2];
  const tplAnim = config.templateAnimation || 'editorial';

  const renderAtMs = (ms: number) => {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, logicalW, logicalH);

    // Match whole-template motion style unmistakably on right column as well
    const pStage = progress(ms, 220, 720);
    if (tplAnim === 'slide-cascade') {
      const e = easeOutExpo(pStage);
      ctx.globalAlpha = clamp01(pStage * 1.6);
      ctx.translate((1 - e) * 34, 0);
    } else if (tplAnim === 'elastic-pop') {
      const e = easeOutBack(pStage);
      const s = 0.74 + 0.26 * e;
      ctx.globalAlpha = clamp01(pStage * 1.8);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'cinematic') {
      const e = easeOutExpo(pStage);
      const s = 0.84 + 0.16 * e;
      ctx.globalAlpha = clamp01(pStage * 1.35);
      ctx.translate(logicalW / 2, logicalH / 2);
      ctx.scale(s, s);
      ctx.translate(-logicalW / 2, -logicalH / 2);
    } else if (tplAnim === 'minimal-fade') {
      const e = easeOutExpo(progress(ms, 240, 760));
      ctx.globalAlpha = 0.2 + 0.8 * e;
      ctx.translate(0, (1 - e) * 3);
    }

    const isStatic = tplAnim === 'none';
    const isMinimalRight = tplAnim === 'minimal-fade';

    // 1. Animated info lines (synced with main card's pLine1 / pLine2 / pLine3)
    const p1 = isStatic ? 1 : isMinimalRight ? progress(ms, 520, 620) : progress(ms, 460, 360);
    const p2 = isStatic ? 1 : isMinimalRight ? progress(ms, 620, 600) : progress(ms, 560, 360);
    const p3 = isStatic ? 1 : isMinimalRight ? progress(ms, 720, 580) : progress(ms, 660, 360);
    infoLines.forEach((line, idx) => {
      drawTextLine(
        ctx,
        line,
        0,
        2 + idx * 15,
        logicalW - 4,
        idx === 0
          ? `500 10.5px "Inter", -apple-system, sans-serif`
          : `400 10.5px "Inter", -apple-system, sans-serif`,
        idx === 0 ? '#4B5563' : '#6B7280',
        idx === 0 ? p1 : idx === 1 ? p2 : p3
      );
    });

    // 2. Animated bottom-left barcode drawing left-to-right
    const pBarcode = easeOutExpo(progress(ms, 700, 420));
    if (pBarcode > 0.01) {
      let bx = 0;
      const barY = logicalH - 22;
      const visibleBars = Math.ceil(barcodePattern.length * pBarcode);
      ctx.save();
      ctx.globalAlpha = clamp01(pBarcode * 1.4);
      ctx.fillStyle = '#111827';
      barcodePattern.forEach((bw, idx) => {
        if (idx < visibleBars && idx % 2 === 0) {
          ctx.fillRect(bx, barY, bw, 16);
        }
        bx += bw + 1;
      });
      ctx.restore();
    }

    // 3. Animated bottom-right handwritten cursive signature + curved ink swoosh writing in
    const pSign = easeOutExpo(progress(ms, 760, 500));
    if (pSign > 0.01) {
      ctx.save();
      ctx.font = `700 24px "Caveat", "Brush Script MT", cursive`;
      const measured = Math.min(110, Math.max(44, ctx.measureText(first).width + 8));
      const signLeft = logicalW - measured - 4;
      const revealW = measured * pSign;

      ctx.beginPath();
      ctx.rect(signLeft, logicalH - 38, revealW + 6, 38);
      ctx.clip();

      ctx.globalAlpha = clamp01(pSign * 1.5);
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(first, logicalW - 4, logicalH - 12, 112);

      const xEnd = logicalW - 2;
      const xStart = xEnd - measured;
      ctx.beginPath();
      ctx.moveTo(xStart, logicalH - 5);
      ctx.quadraticCurveTo((xStart + xEnd) / 2, logicalH - 11, xEnd, logicalH - 7);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  };

  const frames: GifFrameInput[] = [];
  const captureFrame = (ms: number, delayMs: number) => {
    renderAtMs(ms);
    const imgData = ctx.getImageData(0, 0, width, height);
    frames.push({
      rgba: new Uint8ClampedArray(imgData.data),
      delayMs,
    });
  };

  // Match exact frame count & timing of generateSignatureAnimatedGif (30ms + 22*55ms + holdMs)
  if (tplAnim === 'none') {
    captureFrame(1500, 100);
    const blob = encodeAnimatedGif(width, height, frames, -1);
    return { blob, width: logicalW, height: logicalH };
  }

  captureFrame(1500, 20);
  const totalAnimMs = 1320;
  const steps = 52;
  const holdMs = options.holdMs ?? config.animationHoldMs ?? 5000;
  for (let i = 0; i <= steps; i++) {
    const ms = Math.round((totalAnimMs * i) / steps);
    captureFrame(ms, i === steps ? holdMs : 20);
  }

  const blob = encodeAnimatedGif(width, height, frames, 0);
  return { blob, width: logicalW, height: logicalH };
}

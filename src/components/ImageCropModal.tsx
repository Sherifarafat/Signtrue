import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  X,
  Check,
  ZoomIn,
  ZoomOut,
  RotateCw,
  FlipHorizontal2,
  RotateCcw,
  Move,
  Loader2,
  Crop,
} from 'lucide-react';
import type { AvatarShape } from '../types/signature';

interface ImageCropModalProps {
  imageSrc: string;
  initialShape: AvatarShape;
  isDark: boolean;
  isAr: boolean;
  onCancel: () => void;
  onApply: (croppedDataUrl: string, shape: AvatarShape) => void;
}

const VIEWPORT = 280;
const EXPORT_SIZE = 512;

function loadSafeImage(src: string): Promise<HTMLImageElement> {
  return new Promise(async (resolve, reject) => {
    let resolvedSrc = src;

    if (/^https?:\/\//i.test(src)) {
      const upgraded =
        src.includes('googleusercontent.com') && /=s\d+(-c)?$/i.test(src)
          ? src.replace(/=s\d+(-c)?$/i, '=s512-c')
          : src;
      try {
        const res = await fetch(upgraded, {
          mode: 'cors',
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (res.ok) {
          const blob = await res.blob();
          resolvedSrc = await new Promise<string>((resReader, rejReader) => {
            const reader = new FileReader();
            reader.onload = () => resReader(String(reader.result));
            reader.onerror = rejReader;
            reader.readAsDataURL(blob);
          });
        }
      } catch {
        // Fallback to direct anonymous image load
      }
    }

    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    if (!resolvedSrc.startsWith('data:') && !resolvedSrc.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image for cropping'));
    img.src = resolvedSrc;
  });
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  initialShape,
  isDark,
  isAr,
  onCancel,
  onApply,
}) => {
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [shape, setShape] = useState<AvatarShape>(initialShape);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0); // 0 | 90 | 180 | 270
  const [flipX, setFlipX] = useState<boolean>(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // Load image cleanly into CORS-safe HTMLImageElement
  useEffect(() => {
    let cancelled = false;
    setLoadedImg(null);
    setLoadError(null);
    setZoom(1);
    setRotation(0);
    setFlipX(false);
    setOffset({ x: 0, y: 0 });

    loadSafeImage(imageSrc)
      .then((img) => {
        if (!cancelled) setLoadedImg(img);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            isAr
              ? 'تعذّر تحميل الصورة للتعديل. جرّب رفع الصورة من جهازك.'
              : 'Could not load image for cropping. Try uploading a local image file.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [imageSrc, isAr]);

  const getPanBounds = useCallback(
    (img: HTMLImageElement | null, z: number, rot: number) => {
      if (!img) return { maxX: 0, maxY: 0, baseScale: 1 };
      const swapped = rot % 180 !== 0;
      const effW = swapped ? img.naturalHeight : img.naturalWidth;
      const effH = swapped ? img.naturalWidth : img.naturalHeight;
      const baseScale = Math.max(VIEWPORT / Math.max(1, effW), VIEWPORT / Math.max(1, effH));
      const dispW = effW * baseScale * z;
      const dispH = effH * baseScale * z;
      return {
        maxX: Math.max(0, (dispW - VIEWPORT) / 2),
        maxY: Math.max(0, (dispH - VIEWPORT) / 2),
        baseScale,
      };
    },
    []
  );

  const clampOffset = useCallback(
    (x: number, y: number, z = zoom, rot = rotation) => {
      const { maxX, maxY } = getPanBounds(loadedImg, z, rot);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [getPanBounds, loadedImg, zoom, rotation]
  );

  // Shared pixel-exact renderer for BOTH live Retina preview and 512x512 export
  const renderToCanvas = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      size: number,
      img: HTMLImageElement,
      z: number,
      rot: number,
      fx: boolean,
      off: { x: number; y: number }
    ) => {
      const { baseScale } = getPanBounds(img, z, rot);
      const ratio = size / VIEWPORT;
      const drawScale = baseScale * z * ratio;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = isDark ? '#0B0C10' : '#F1F5F9';
      ctx.fillRect(0, 0, size, size);

      ctx.translate(size / 2 + off.x * ratio, size / 2 + off.y * ratio);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(fx ? -drawScale : drawScale, drawScale);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    },
    [getPanBounds, isDark]
  );

  // Repaint live Retina canvas whenever transform changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedImg) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(VIEWPORT * dpr);
    if (canvas.width !== targetPx || canvas.height !== targetPx) {
      canvas.width = targetPx;
      canvas.height = targetPx;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderToCanvas(ctx, targetPx, loadedImg, zoom, rotation, flipX, offset);
  }, [loadedImg, zoom, rotation, flipX, offset, renderToCanvas]);

  const handleZoomChange = (nextZoom: number) => {
    const clampedZ = Math.max(1, Math.min(3, Number(nextZoom.toFixed(2))));
    setZoom(clampedZ);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZ, rotation));
  };

  const handleRotate = () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot));
  };

  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setFlipX(false);
    setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!loadedImg) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: offset.x,
      startY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(
      clampOffset(dragStartRef.current.startX + dx, dragStartRef.current.startY + dy)
    );
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + delta);
  };

  const handleApplyCrop = () => {
    if (!loadedImg) return;
    setIsExporting(true);
    try {
      const out = document.createElement('canvas');
      out.width = EXPORT_SIZE;
      out.height = EXPORT_SIZE;
      const ctx = out.getContext('2d');
      if (!ctx) return;

      renderToCanvas(ctx, EXPORT_SIZE, loadedImg, zoom, rotation, flipX, offset);
      const dataUrl = out.toDataURL('image/jpeg', 0.92);
      onApply(dataUrl, shape);
    } finally {
      setIsExporting(false);
    }
  };

  const shapeRadiusClass =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'rounded'
      ? 'rounded-3xl'
      : 'rounded-none';

  const mutedText = isDark ? 'text-[#848694]' : 'text-slate-500';
  const borderLine = isDark ? 'border-white/[0.08]' : 'border-slate-200';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`anim-alert-enter w-full max-w-md overflow-hidden rounded-3xl border shadow-2xl ${
          isDark
            ? 'border-white/10 bg-[#14151B] text-white'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b px-5 py-4 ${borderLine}`}>
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                isDark ? 'bg-[#0000FF]/20 text-[#8899FF]' : 'bg-[#0000FF]/10 text-[#0000FF]'
              }`}
            >
              <Crop className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold tracking-tight">
                {isAr ? 'قص وضبط الصورة الشخصية' : 'Crop & Adjust Photo'}
              </h3>
              <p className={`text-[11px] ${mutedText}`}>
                {isAr
                  ? 'اسحب الصورة للتحريك وقرّبها للمقاس المناسب'
                  : 'Drag to reposition and zoom to frame your portrait'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
              isDark
                ? 'border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Crop Stage */}
        <div className="px-5 pt-5">
          <div
            className={`relative mx-auto flex items-center justify-center overflow-hidden rounded-2xl border p-4 ${
              isDark
                ? 'border-white/[0.07] bg-[#0B0C10]'
                : 'border-slate-200 bg-slate-100/90'
            }`}
          >
            {loadError ? (
              <div className="flex h-[280px] w-[280px] flex-col items-center justify-center px-4 text-center text-xs text-rose-400">
                {loadError}
              </div>
            ) : !loadedImg ? (
              <div className="flex h-[280px] w-[280px] flex-col items-center justify-center gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-[#0000FF]" />
                <span className={`text-xs ${mutedText}`}>
                  {isAr ? 'جاري تحميل الصورة...' : 'Loading image...'}
                </span>
              </div>
            ) : (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onWheel={handleWheel}
                style={{ width: VIEWPORT, height: VIEWPORT }}
                className={`relative select-none touch-none overflow-hidden shadow-xl ring-2 ring-[#0000FF]/70 transition-[border-radius] duration-200 ${shapeRadiusClass} ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                <canvas
                  ref={canvasRef}
                  style={{ width: VIEWPORT, height: VIEWPORT }}
                  className="block h-full w-full"
                />

                {/* Subtle Rule-of-Thirds Alignment Grid (visible when dragging or hovering) */}
                <div
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                    isDragging ? 'opacity-85' : 'opacity-25 hover:opacity-55'
                  }`}
                >
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/60" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/60" />
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/60" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/60" />
                </div>

                {/* Subtle Drag Hint Pill */}
                {!isDragging && zoom === 1 && offset.x === 0 && offset.y === 0 && (
                  <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-xs">
                      <Move className="h-3 w-3" />
                      <span>{isAr ? 'اسحب للتحريك' : 'Drag to adjust'}</span>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Controls: Zoom + Rotate/Flip/Reset + Shape Preview */}
        <div className="space-y-4 px-5 py-4">
          {/* Zoom Slider Row */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.15)}
              disabled={!loadedImg || zoom <= 1}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-40 ${
                isDark
                  ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title={isAr ? 'تصغير' : 'Zoom out'}
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>

            <input
              type="range"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              disabled={!loadedImg}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-300 accent-[#0000FF] dark:bg-white/15"
            />

            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.15)}
              disabled={!loadedImg || zoom >= 3}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-40 ${
                isDark
                  ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
              title={isAr ? 'تكبير' : 'Zoom in'}
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>

            <span className={`w-10 text-end font-mono text-[11px] font-bold ${mutedText}`}>
              {Math.round(zoom * 100)}%
            </span>
          </div>

          {/* Transform + Shape Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Rotate / Flip / Reset */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRotate}
                disabled={!loadedImg}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition disabled:opacity-40 ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title={isAr ? 'تدوير 90°' : 'Rotate 90°'}
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>90°</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipX((f) => !f)}
                disabled={!loadedImg}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-40 ${
                  flipX
                    ? 'border-[#0000FF] bg-[#0000FF]/15 text-[#0000FF]'
                    : isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title={isAr ? 'قلب أفقي' : 'Flip horizontal'}
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={!loadedImg}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition disabled:opacity-40 ${
                  isDark
                    ? 'border-white/10 bg-white/[0.04] text-zinc-400 hover:bg-white/[0.08] hover:text-white'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title={isAr ? 'إعادة ضبط' : 'Reset'}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Quick Shape Switcher */}
            <div
              className={`inline-flex items-center gap-1 rounded-xl border p-0.5 ${
                isDark ? 'border-white/[0.08] bg-[#0D0E13]' : 'border-slate-200 bg-slate-100/80'
              }`}
            >
              {(
                [
                  { id: 'circle' as AvatarShape, label: isAr ? 'دائرة' : 'Circle' },
                  { id: 'square' as AvatarShape, label: isAr ? 'شارب' : 'Sharp' },
                  { id: 'rounded' as AvatarShape, label: isAr ? 'كيرف' : 'Curved' },
                ] as const
              ).map((sh) => {
                const active = shape === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => setShape(sh.id)}
                    className={`rounded-lg px-2 py-1 text-[10.5px] font-bold transition ${
                      active
                        ? isDark
                          ? 'bg-white text-black'
                          : 'bg-slate-900 text-white'
                        : mutedText
                    }`}
                  >
                    {sh.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex items-center justify-end gap-2 border-t px-5 py-3.5 ${borderLine} ${
            isDark ? 'bg-[#101116]' : 'bg-slate-50/70'
          }`}
        >
          <button
            type="button"
            onClick={onCancel}
            className={`h-9 rounded-xl border px-4 text-xs font-bold transition ${
              isDark
                ? 'border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={!loadedImg || isExporting}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0000FF] px-5 text-xs font-bold text-white shadow-md shadow-[#0000FF]/25 transition hover:bg-[#0000D6] disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="h-3.5 w-3.5 stroke-[2.6]" />
            )}
            <span>{isAr ? 'حفظ القص' : 'Apply Crop'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

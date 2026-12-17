/**
 * Pure TypeScript GIF89a Animated GIF Encoder with Median-Cut 256-color Quantization.
 * Zero external dependencies — generates crisp, email-safe animated GIFs directly in the browser.
 */

interface ColorBox {
  colors: number[]; // packed RGB ints
}

function quantizeMedianCut(
  rgbaSamples: Uint8ClampedArray[],
  maxColors = 254
): Uint8Array {
  // High-precision 6-bit per channel histogram across final + mid-fade frames for butter-smooth alpha fades
  const counts = new Map<number, number>();

  for (let s = 0; s < rgbaSamples.length; s++) {
    const rgba = rgbaSamples[s];
    const len = rgba.length;
    const stride = s === rgbaSamples.length - 1 ? 4 : 16;
    for (let i = 0; i < len; i += stride) {
      const r = rgba[i] & 0xfc;
      const g = rgba[i + 1] & 0xfc;
      const b = rgba[i + 2] & 0xfc;
      const key = (r << 16) | (g << 8) | b;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }

  // Always guarantee crisp pure white, pure black, and smooth neutral grayscale ramp for silky fades
  const neutralAnchors = [
    0xfcfcfc, 0xf0f0f0, 0xe4e4e4, 0xd4d4d4, 0xc0c0c0, 0xacacac,
    0x949494, 0x7c7c7c, 0x606060, 0x444444, 0x282828, 0x000000,
  ];
  for (const anchor of neutralAnchors) {
    counts.set(anchor, (counts.get(anchor) || 0) + 350);
  }

  const uniqueColors = Array.from(counts.keys());
  const boxes: ColorBox[] = [{ colors: uniqueColors }];

  const getRange = (box: ColorBox) => {
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
    for (const c of box.colors) {
      const r = (c >> 16) & 0xff;
      const g = (c >> 8) & 0xff;
      const b = c & 0xff;
      if (r < rMin) rMin = r;
      if (r > rMax) rMax = r;
      if (g < gMin) gMin = g;
      if (g > gMax) gMax = g;
      if (b < bMin) bMin = b;
      if (b > bMax) bMax = b;
    }
    return {
      rRange: rMax - rMin,
      gRange: gMax - gMin,
      bRange: bMax - bMin,
    };
  };

  while (boxes.length < maxColors) {
    // Pick box with largest channel range and > 1 color
    let bestIdx = -1;
    let bestSpread = -1;
    let bestChannel: 0 | 1 | 2 = 0;

    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].colors.length <= 1) continue;
      const { rRange, gRange, bRange } = getRange(boxes[i]);
      const spread = Math.max(rRange, gRange, bRange);
      if (spread > bestSpread) {
        bestSpread = spread;
        bestIdx = i;
        bestChannel = rRange >= gRange && rRange >= bRange ? 0 : gRange >= bRange ? 1 : 2;
      }
    }

    if (bestIdx === -1 || bestSpread === 0) break;

    const box = boxes[bestIdx];
    const shift = bestChannel === 0 ? 16 : bestChannel === 1 ? 8 : 0;
    box.colors.sort((a, b) => ((a >> shift) & 0xff) - ((b >> shift) & 0xff));

    const mid = Math.floor(box.colors.length / 2);
    const left = box.colors.slice(0, mid);
    const right = box.colors.slice(mid);
    boxes.splice(bestIdx, 1, { colors: left }, { colors: right });
  }

  const palette = new Uint8Array(256 * 3);
  // Index 0 = pure white
  palette[0] = 255;
  palette[1] = 255;
  palette[2] = 255;

  let pIdx = 1;
  for (const box of boxes) {
    if (pIdx >= 256) break;
    let rSum = 0, gSum = 0, bSum = 0, total = 0;
    for (const c of box.colors) {
      const w = counts.get(c) || 1;
      rSum += ((c >> 16) & 0xff) * w;
      gSum += ((c >> 8) & 0xff) * w;
      bSum += (c & 0xff) * w;
      total += w;
    }
    const avgR = Math.round(rSum / total);
    const avgG = Math.round(gSum / total);
    const avgB = Math.round(bSum / total);
    palette[pIdx * 3] = avgR === 0 ? 0 : Math.min(255, avgR + 1);
    palette[pIdx * 3 + 1] = avgG === 0 ? 0 : Math.min(255, avgG + 1);
    palette[pIdx * 3 + 2] = avgB === 0 ? 0 : Math.min(255, avgB + 1);
    pIdx++;
  }

  return palette;
}

function mapFrameToPalette(
  rgba: Uint8ClampedArray,
  palette: Uint8Array,
  width: number,
  cache: Int16Array,
  maxPaletteIndex = 254
): Uint8Array {
  const pixelCount = rgba.length / 4;
  const indexed = new Uint8Array(pixelCount);
  // Subtle 2x2 ordered Bayer matrix for photographic portrait smoothness without text noise
  const bayer = [
    [-2, 2],
    [3, -1],
  ];

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    const r0 = rgba[off];
    const g0 = rgba[off + 1];
    const b0 = rgba[off + 2];

    // Fast path for pure white background (zero dither so card background stays 100% spotless)
    if (r0 >= 253 && g0 >= 253 && b0 >= 253) {
      indexed[i] = 0;
      continue;
    }

    const x = i % width;
    const y = (i / width) | 0;
    const d = bayer[y & 1][x & 1];
    const r = Math.max(0, Math.min(255, r0 + d));
    const g = Math.max(0, Math.min(255, g0 + d));
    const b = Math.max(0, Math.min(255, b0 + d));

    const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    let idx = cache[key];
    if (idx === -1) {
      let best = 0;
      let bestDist = Infinity;
      for (let p = 0; p <= maxPaletteIndex; p++) {
        const dr = r - palette[p * 3];
        const dg = g - palette[p * 3 + 1];
        const db = b - palette[p * 3 + 2];
        const dist = dr * dr * 2 + dg * dg * 4 + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          best = p;
          if (dist === 0) break;
        }
      }
      idx = best;
      cache[key] = idx;
    }
    indexed[i] = idx;
  }

  return indexed;
}

function lzwEncode(indexed: Uint8Array, minCodeSize = 8): number[] {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  // Use a flat typed array trie for ultra-fast encoding
  const MAX_CODES = 4096;
  const output: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const emit = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      output.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  let dict = new Map<number, number>();

  const reset = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  emit(clearCode);
  let prefix = indexed[0];

  for (let i = 1; i < indexed.length; i++) {
    const k = indexed[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix);
      if (nextCode < MAX_CODES) {
        dict.set(key, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
      } else {
        emit(clearCode);
        reset();
      }
      prefix = k;
    }
  }

  emit(prefix);
  emit(eoiCode);
  if (bitCount > 0) {
    output.push(bitBuffer & 0xff);
  }

  // Pack into GIF sub-blocks (max 255 bytes each)
  const blocks: number[] = [minCodeSize];
  let pos = 0;
  while (pos < output.length) {
    const chunkLen = Math.min(255, output.length - pos);
    blocks.push(chunkLen);
    for (let j = 0; j < chunkLen; j++) {
      blocks.push(output[pos + j]);
    }
    pos += chunkLen;
  }
  blocks.push(0); // block terminator
  return blocks;
}

export interface GifFrameInput {
  rgba: Uint8ClampedArray;
  delayMs: number;
}

/**
 * Encodes an array of RGBA frames into a standards-compliant GIF89a Blob.
 * @param loopCount 0 = infinite loop; -1 = play ONCE and stay completely still on final frame!
 */
export function encodeAnimatedGif(
  width: number,
  height: number,
  frames: GifFrameInput[],
  loopCount: number = -1
): Blob {
  if (frames.length === 0) {
    throw new Error('At least one frame is required to encode GIF');
  }

  // Reserve index 255 for transparent delta-skip pixels; 0 = pure white, 1..254 = adaptive palette
  // Sample BOTH mid-animation frame(s) and final frame so alpha fades never band or snap!
  const TRANSPARENT_IDX = 255;
  const paletteSamples: Uint8ClampedArray[] =
    frames.length >= 6
      ? [
          frames[Math.floor(frames.length * 0.25)].rgba,
          frames[Math.floor(frames.length * 0.5)].rgba,
          frames[frames.length - 1].rgba,
        ]
      : [frames[frames.length - 1].rgba];
  const palette = quantizeMedianCut(paletteSamples, 254);
  const sharedColorCache = new Int16Array(262144).fill(-1);
  const bytes: number[] = [];

  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  pushStr('GIF89a');

  // Logical Screen Descriptor
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7); // Global Color Table Flag (1), Color Res (7), Sort (0), Size of GCT (7 => 256 colors)
  bytes.push(0); // Background Color Index (white)
  bytes.push(0); // Pixel Aspect Ratio

  // Global Color Table (256 * 3 bytes)
  for (let i = 0; i < palette.length; i++) {
    bytes.push(palette[i]);
  }

  // Netscape 2.0 Application Extension (only emit if looping is requested; omitting it plays ONCE & stops still!)
  if (loopCount >= 0) {
    bytes.push(0x21, 0xff, 0x0b);
    pushStr('NETSCAPE2.0');
    bytes.push(0x03, 0x01);
    pushU16(loopCount);
    bytes.push(0x00);
  }

  // Frames with fast dirty-bounding-box + transparent-skip delta compression for silky 50fps output
  let prevIndexed: Uint8Array | null = null;

  for (let f = 0; f < frames.length; f++) {
    const frame = frames[f];
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));
    const currIndexed = mapFrameToPalette(frame.rgba, palette, width, sharedColorCache, 254);

    if (f === 0 || !prevIndexed) {
      // Frame 0: Full opaque canvas (also cleanly resets canvas on every loop restart!)
      bytes.push(0x21, 0xf9, 0x04);
      bytes.push(0x04); // disposal = 1 (do not dispose), transparency OFF
      pushU16(delayCs);
      bytes.push(0x00);
      bytes.push(0x00);

      bytes.push(0x2c);
      pushU16(0);
      pushU16(0);
      pushU16(width);
      pushU16(height);
      bytes.push(0x00);

      const lzwBlocks = lzwEncode(currIndexed, 8);
      for (let i = 0; i < lzwBlocks.length; i++) bytes.push(lzwBlocks[i]);
    } else {
      // Compute tight dirty bounding box of changed pixels vs previous frame
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < height; y++) {
        const rowOff = y * width;
        for (let x = 0; x < width; x++) {
          const idx = rowOff + x;
          if (currIndexed[idx] !== prevIndexed[idx]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      let subX = 0;
      let subY = 0;
      let subW = 1;
      let subH = 1;
      let deltaBuf: Uint8Array;

      if (maxX < minX || maxY < minY) {
        // Identical frame: emit 1x1 transparent no-op pixel
        deltaBuf = new Uint8Array([TRANSPARENT_IDX]);
      } else {
        subX = minX;
        subY = minY;
        subW = maxX - minX + 1;
        subH = maxY - minY + 1;
        deltaBuf = new Uint8Array(subW * subH);

        for (let dy = 0; dy < subH; dy++) {
          const srcRow = (subY + dy) * width + subX;
          const dstRow = dy * subW;
          for (let dx = 0; dx < subW; dx++) {
            const p = srcRow + dx;
            deltaBuf[dstRow + dx] =
              currIndexed[p] === prevIndexed[p] ? TRANSPARENT_IDX : currIndexed[p];
          }
        }
      }

      // Graphic Control Extension with Transparency ON (index 255 = unchanged pixel)
      bytes.push(0x21, 0xf9, 0x04);
      bytes.push(0x05); // disposal = 1 (do not dispose) + transparent color flag (1)
      pushU16(delayCs);
      bytes.push(TRANSPARENT_IDX);
      bytes.push(0x00);

      // Sub-rect Image Descriptor
      bytes.push(0x2c);
      pushU16(subX);
      pushU16(subY);
      pushU16(subW);
      pushU16(subH);
      bytes.push(0x00);

      const lzwBlocks = lzwEncode(deltaBuf, 8);
      for (let i = 0; i < lzwBlocks.length; i++) bytes.push(lzwBlocks[i]);
    }

    prevIndexed = currIndexed;
  }

  // Trailer
  bytes.push(0x3b);

  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

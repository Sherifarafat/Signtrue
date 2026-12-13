/**
 * Pure TypeScript GIF89a Animated GIF Encoder with Median-Cut 256-color Quantization.
 * Zero external dependencies — generates crisp, email-safe animated GIFs directly in the browser.
 */

interface ColorBox {
  colors: number[]; // packed RGB ints
}

function quantizeMedianCut(rgba: Uint8ClampedArray, maxColors = 255): Uint8Array {
  // Sample pixels to build a fast color histogram (quantized to 5-bit per channel for speed)
  const counts = new Map<number, number>();
  const len = rgba.length;
  const stride = len > 400_000 ? 16 : 4; // sample every 4th pixel on large frames

  for (let i = 0; i < len; i += stride) {
    const r = rgba[i] & 0xf8;
    const g = rgba[i + 1] & 0xf8;
    const b = rgba[i + 2] & 0xf8;
    const key = (r << 16) | (g << 8) | b;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  // Always guarantee pure white and near-black in the palette for crisp text & card edges
  counts.set(0xf8f8f8, (counts.get(0xf8f8f8) || 0) + 500);
  counts.set(0x000000, (counts.get(0x000000) || 0) + 500);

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
    palette[pIdx * 3] = Math.min(255, Math.round(rSum / total) + 3);
    palette[pIdx * 3 + 1] = Math.min(255, Math.round(gSum / total) + 3);
    palette[pIdx * 3 + 2] = Math.min(255, Math.round(bSum / total) + 3);
    pIdx++;
  }

  return palette;
}

function mapFrameToPalette(rgba: Uint8ClampedArray, palette: Uint8Array): Uint8Array {
  const pixelCount = rgba.length / 4;
  const indexed = new Uint8Array(pixelCount);
  const cache = new Int16Array(32768).fill(-1); // 5-5-5 RGB LUT cache

  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];

    // Fast path for pure white background
    if (r >= 252 && g >= 252 && b >= 252) {
      indexed[i] = 0;
      continue;
    }

    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let idx = cache[key];
    if (idx === -1) {
      let best = 0;
      let bestDist = Infinity;
      for (let p = 0; p < 256; p++) {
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

  // Build global 256-color palette from the final settled frame (contains every element!)
  const palette = quantizeMedianCut(frames[frames.length - 1].rgba, 255);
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

  // Frames
  for (const frame of frames) {
    const delayCs = Math.max(2, Math.round(frame.delayMs / 10));

    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04);
    bytes.push(0x04); // disposal = 1 (do not dispose), no transparency
    pushU16(delayCs);
    bytes.push(0x00); // transparent color index
    bytes.push(0x00); // terminator

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00); // no local color table

    // Image Data (LZW)
    const indexed = mapFrameToPalette(frame.rgba, palette);
    const lzwBlocks = lzwEncode(indexed, 8);
    for (let i = 0; i < lzwBlocks.length; i++) {
      bytes.push(lzwBlocks[i]);
    }
  }

  // Trailer
  bytes.push(0x3b);

  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

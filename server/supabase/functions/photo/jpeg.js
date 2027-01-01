// a plain JPEG? Gives [width, height], or 0. Parts that carry other data (camera, place, comments) are refused, and so is anything behind the end of the picture.
export function jpeg(b) {
  const n = b.length; if (n < 120 || b[0] !== 0xff || b[1] !== 0xd8 || b[n - 2] !== 0xff || b[n - 1] !== 0xd9) return 0; let p = 2, size = 0;
  while (p + 4 < n) {
    if (b[p] !== 0xff) return 0; const m = b[p + 1], l = (b[p + 2] << 8) | b[p + 3]; if (l < 2 || p + 2 + l > n) return 0;
    if ((m >= 0xc0 && m <= 0xc2) && l >= 8) size = [(b[p + 7] << 8) | b[p + 8], (b[p + 5] << 8) | b[p + 6]];
    else if (!(m === 0xe0 || m === 0xe2 || m === 0xdb || m === 0xc4 || m === 0xdd || m === 0xda) || (m === 0xe2 && l > 4000)) return 0; // e2: colours
    p += 2 + l; if (m !== 0xda) continue; if (!size) return 0;
    for (let i = p; i < n - 2; i++) if (b[i] === 0xff && b[i + 1] === 0xd9) return 0; return size;
  }
  return 0;
}

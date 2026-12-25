// Trust the file's own first bytes, never the type the browser claims.
export function sniffImage(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Drops a JPEG's notes about itself (camera, time, place), keeping the picture. */
export function stripJpegMeta(b: Buffer) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return b;
  const kept: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  // Sections come before the picture data: marker, then a two-byte length.
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    const end = i + 2 + b.readUInt16BE(i + 2);
    const meta = (b[i + 1] >= 0xe1 && b[i + 1] <= 0xef && b[i + 1] !== 0xee) || b[i + 1] === 0xfe; // APP1-15 (not Adobe) and comments
    if (!meta) kept.push(b.subarray(i, end));
    i = end;
  }
  kept.push(b.subarray(i));
  return Buffer.concat(kept);
}

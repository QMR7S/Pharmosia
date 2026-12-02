import { CmsError } from './content.mjs';

export const PNG_LIMIT = 524288;
const expectedSignature = [137,80,78,71,13,10,26,10];
const acceptedAncillary = new Set(['sRGB','gAMA','cHRM','pHYs','sBIT','bKGD']);
const invalid = () => new CmsError(422, 'invalid_png');
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  return value;
});
function checksum(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
async function inspectPixels(chunks, rowSize, height) {
  const capacity = rowSize * height;
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  }).pipeThrough(new DecompressionStream('deflate')).getReader();
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await stream.read();
      if (done) break;
      if (total + value.length > capacity) throw invalid();
      for (let index = (rowSize - total % rowSize) % rowSize; index < value.length; index += rowSize) {
        if (value[index] > 4) throw invalid();
      }
      total += value.length;
    }
  } catch {
    await stream.cancel().catch(() => {});
    throw invalid();
  }
  if (total !== capacity) throw invalid();
}
export async function inspectPng(bytes) {
  if (bytes.length > PNG_LIMIT || bytes.length < 45 ||
      expectedSignature.some((value, i) => value !== bytes[i])) throw invalid();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks = [];
  let ended = false;
  let width, height, channels;
  let offset = 8;
  while (offset + 12 <= bytes.length && !ended) {
    const length = view.getUint32(offset);
    const end = offset + length + 8;
    if (end + 4 > bytes.length) throw invalid();
    const kind = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (checksum(bytes.subarray(offset + 4, end)) !== view.getUint32(end)) throw invalid();
    if (offset === 8 && kind !== 'IHDR') throw invalid();
    if (kind === 'IHDR') {
      if (offset !== 8 || length !== 13) throw invalid();
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      const colorType = bytes[offset + 17];
      channels = colorType === 2 ? 3 : colorType === 6 ? 4 : 0;
      if (!width || !height || width > 1024 || height > 1024 || !channels ||
          bytes[offset + 16] !== 8 || bytes[offset + 18] || bytes[offset + 19] || bytes[offset + 20]) throw invalid();
    } else if (kind === 'IDAT') {
      chunks.push(bytes.subarray(offset + 8, end));
      if (chunks.length > 128) throw invalid();
    } else if (kind === 'IEND') {
      if (length || !chunks.length) throw invalid();
      ended = true;
    } else if (!acceptedAncillary.has(kind) || chunks.length) {
      throw invalid();
    }
    offset = end + 4;
  }
  if (!ended || offset !== bytes.length) throw invalid();
  await inspectPixels(chunks, width * channels + 1, height);
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const id = Array.from(sum, value => value.toString(16).padStart(2, '0')).join('');
  return { id, width, height, bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
}

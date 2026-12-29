import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { cleanSignaturePng } from '../src/utils/signature-image.js';
import { BROKEN_TTD, TTD } from './helpers.js';

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [length, crc] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};
function png({ width = 4, height = 3, bits = 8, color = 6, interlace = 0, raw = Buffer.alloc((width * 4 + 1) * height), extra = [] } = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([bits, color, 0, 0, interlace], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), ...extra, chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const fromUrl = (url) => Buffer.from(url.split(',')[1], 'base64');

describe('pemeriksaan gambar tanda tangan', () => {
  it('menerima PNG utuh dan membuang chunk lain', () => {
    expect(cleanSignaturePng(fromUrl(TTD))).not.toBeNull();
    expect(cleanSignaturePng(png({ extra: [chunk('tEXt', Buffer.from('a\0b')), chunk('acTL', Buffer.alloc(8))] }))).toEqual(cleanSignaturePng(png()));
  });

  it('menolak isi rusak, terpotong, atau kurang piksel', () => {
    expect(cleanSignaturePng(null)).toBeNull();
    expect(cleanSignaturePng(Buffer.from('bukan gambar'))).toBeNull();
    expect(cleanSignaturePng(fromUrl(BROKEN_TTD))).toBeNull();
    expect(cleanSignaturePng(png().subarray(0, -6))).toBeNull();
    expect(cleanSignaturePng(png({ raw: Buffer.alloc(10) }))).toBeNull();
    expect(cleanSignaturePng(png({ raw: Buffer.alloc(51, 9) }))).toBeNull();
  });

  it('menolak ukuran berlebihan, isi yang mengembang, dan jenis PNG lain', () => {
    expect(cleanSignaturePng(png({ width: 50000, height: 1 }))).toBeNull();
    expect(cleanSignaturePng(png({ width: 4000, height: 4000, raw: Buffer.alloc(1) }))).toBeNull();
    expect(cleanSignaturePng(png({ raw: Buffer.alloc(5_000_000) }))).toBeNull();
    expect(cleanSignaturePng(png({ interlace: 1 }))).toBeNull();
    expect(cleanSignaturePng(png({ color: 3 }))).toBeNull();
    expect(cleanSignaturePng(png({ bits: 16 }))).toBeNull();
  });
});

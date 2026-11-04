import { describe, expect, it } from 'vitest';
import { lastReadId } from './chat-read';

const messages = [
  { id: 1, own: true, createdAt: '2026-11-04T01:00:00.000Z' },
  { id: 2, own: false, createdAt: '2026-11-04T01:05:00.000Z' },
  { id: 3, own: true, createdAt: '2026-11-04T01:10:00.000Z' },
  { id: 4, own: true, createdAt: '2026-11-04T01:15:00.000Z' },
];
const own = (m) => m.own;

describe('lastReadId', () => {
  it('tanpa waktu baca, belum ada pesan yang terbaca', () => {
    expect(lastReadId(messages, null, own)).toBeNull();
    expect(lastReadId(messages, undefined, own)).toBeNull();
  });

  it('memilih pesan sendiri terakhir yang tidak lebih baru dari waktu baca', () => {
    expect(lastReadId(messages, '2026-11-04T01:10:00.000Z', own)).toBe(3);
    expect(lastReadId(messages, '2026-11-04T01:15:00.000Z', own)).toBe(4);
  });

  it('melewati pesan pihak lain', () => {
    expect(lastReadId(messages, '2026-11-04T01:05:00.000Z', own)).toBe(1);
  });

  it('pesan sendiri yang semuanya lebih baru dari waktu baca belum terbaca', () => {
    expect(lastReadId(messages, '2026-11-04T00:59:59.999Z', own)).toBeNull();
  });
});

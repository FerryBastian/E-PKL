import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openChatStream } from '../api/messages';
import { subscribeChat, subscribeTyping, takeEvents } from './chat-events';

vi.mock('../api/messages');

// Stream tiruan yang dikendalikan test: kirim potongan teks, atau tutup dari sisi server.
function fakeStream() {
  let controller;
  const body = new ReadableStream({ start(c) { controller = c; } }, new ByteLengthQueuingStrategy({ highWaterMark: 1 }));
  return {
    response: { body },
    push: (text) => controller.enqueue(new TextEncoder().encode(text)),
    end: () => controller.close(),
  };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('takeEvents', () => {
  it('mengambil event utuh, melewati komentar, dan menyisakan potongan yang belum lengkap', () => {
    expect(takeEvents(': tersambung\n\ndata: {"threadId":1}\n\ndata: {"thr')).toEqual({ events: [{ threadId: 1 }], rest: 'data: {"thr' });
  });
});

describe('subscribeChat', () => {
  let stops;
  const subscribe = (listener) => {
    const stop = subscribeChat(true, listener);
    stops.push(stop);
    return stop;
  };
  beforeEach(() => {
    vi.useFakeTimers();
    stops = [];
  });
  afterEach(() => {
    stops.forEach((stop) => stop());
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  it('mengabari saat tersambung dan saat event masuk, termasuk event yang terpotong dua', async () => {
    const stream = fakeStream();
    openChatStream.mockResolvedValue(stream.response);
    const listener = vi.fn();
    subscribe(listener);
    await settle();
    expect(listener.mock.calls).toEqual([[undefined]]);

    stream.push('data: {"threa');
    await settle();
    stream.push('dId":5}\n\n');
    await settle();
    expect(listener.mock.calls).toEqual([[undefined], [5]]);
  });

  it('sinyal mengetik hanya sampai ke pelanggan mengetik, supaya tidak memicu muat ulang chat', async () => {
    const stream = fakeStream();
    openChatStream.mockResolvedValue(stream.response);
    const listener = vi.fn();
    const onTyping = vi.fn();
    subscribe(listener);
    const stop = subscribeTyping(onTyping);
    await settle();
    listener.mockClear();

    const event = { threadId: 5, typing: { id: 2, name: 'Bu HRD', active: true } };
    stream.push(`data: ${JSON.stringify(event)}\n\n`);
    await settle();
    expect(onTyping).toHaveBeenCalledWith(event);
    expect(listener).not.toHaveBeenCalled();

    stream.push('data: {"threadId":5}\n\n');
    await settle();
    expect(listener).toHaveBeenCalledWith(5);
    expect(onTyping).toHaveBeenCalledTimes(1);

    stop();
    stream.push(`data: ${JSON.stringify(event)}\n\n`);
    await settle();
    expect(onTyping).toHaveBeenCalledTimes(1);
  });

  it('dua pelanggan memakai satu koneksi', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    const first = vi.fn();
    const second = vi.fn();
    subscribe(first);
    subscribe(second);
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });

  it('tersambung ulang saat server menutup stream, lalu mengabari lagi', async () => {
    const stream = fakeStream();
    openChatStream.mockResolvedValueOnce(stream.response).mockResolvedValue(fakeStream().response);
    const listener = vi.fn();
    subscribe(listener);
    await settle();
    stream.end();
    await vi.advanceTimersByTimeAsync(1000);
    expect(openChatStream).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('tersambung ulang bila stream diam melewati batas heartbeat', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    subscribe(vi.fn());
    await settle();
    await vi.advanceTimersByTimeAsync(60000 + 1000);
    expect(openChatStream).toHaveBeenCalledTimes(2);
  });

  it('heartbeat menjaga stream tetap dianggap hidup', async () => {
    const stream = fakeStream();
    openChatStream.mockResolvedValue(stream.response);
    subscribe(vi.fn());
    await settle();
    await vi.advanceTimersByTimeAsync(40000);
    stream.push(': hidup\n\n');
    await vi.advanceTimersByTimeAsync(40000);
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });

  it('jaringan gagal: mencoba lagi dengan jeda yang makin panjang', async () => {
    openChatStream.mockRejectedValue(Object.assign(new Error('putus'), { status: 0 }));
    subscribe(vi.fn());
    await settle();
    await vi.advanceTimersByTimeAsync(1000);
    expect(openChatStream).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(openChatStream).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(openChatStream).toHaveBeenCalledTimes(3);
  });

  it('browser kembali online: stream lama diganti seketika, tanpa menunggu batas diam', async () => {
    const first = fakeStream();
    openChatStream.mockResolvedValueOnce(first.response).mockResolvedValue(fakeStream().response);
    const listener = vi.fn();
    subscribe(listener);
    await settle();
    expect(listener).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('online'));
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('browser kembali online: jeda coba ulang yang sedang berjalan dipotong', async () => {
    openChatStream.mockRejectedValueOnce(Object.assign(new Error('putus'), { status: 0 })).mockResolvedValue(fakeStream().response);
    subscribe(vi.fn());
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('online'));
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(2);
  });

  it('setelah pelanggan terakhir berhenti, kembali online tidak membuka koneksi', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    const stop = subscribe(vi.fn());
    await settle();
    stop();
    window.dispatchEvent(new Event('online'));
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });

  it('restart mengganti koneksi yang masih dipakai panel lain dengan milik akun baru', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    const oldStop = subscribeChat(false, vi.fn());
    stops.push(oldStop);
    await settle();
    const oldSignal = openChatStream.mock.calls[0][1];

    stops.push(subscribeChat(true, vi.fn(), { restart: true }));
    await settle();
    expect(oldSignal.aborted).toBe(true);
    expect(openChatStream).toHaveBeenCalledTimes(2);
    expect(openChatStream.mock.calls[1][0]).toBe(true);
    oldStop();
    await settle();
    expect(openChatStream.mock.calls[1][1].aborted).toBe(false);
    expect(openChatStream).toHaveBeenCalledTimes(2);
  });

  it('tanpa restart, pelanggan baru memakai koneksi yang ada', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    subscribe(vi.fn());
    subscribe(vi.fn());
    await settle();
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });

  it('ditolak server (4xx): berhenti mencoba', async () => {
    openChatStream.mockRejectedValue(Object.assign(new Error('Belum terhubung'), { status: 409 }));
    subscribe(vi.fn());
    await settle();
    await vi.advanceTimersByTimeAsync(120000);
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });

  it('pelanggan terakhir berhenti: koneksi ditutup dan tidak tersambung ulang', async () => {
    openChatStream.mockResolvedValue(fakeStream().response);
    const stop = subscribe(vi.fn());
    await settle();
    const { signal } = { signal: openChatStream.mock.calls[0][1] };
    stop();
    expect(signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(120000);
    expect(openChatStream).toHaveBeenCalledTimes(1);
  });
});

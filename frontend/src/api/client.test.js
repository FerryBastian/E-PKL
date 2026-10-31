import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, setAccessToken, setRefreshHandler, withQuery } from './client';

const reply = (status, body) => Promise.resolve(new Response(body ? JSON.stringify(body) : null, { status }));

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(null);
  setRefreshHandler(null);
});

describe('client API', () => {
  it('mengirim token dan memperbarui sesi sekali saat 401', async () => {
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => reply(401, { success: false, message: 'Sesi berakhir', error: { code: 'UNAUTHORIZED' } }))
      .mockImplementationOnce(() => reply(200, { success: true, data: { ok: true } }));
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken('lama');
    setRefreshHandler(async () => { setAccessToken('baru'); return true; });

    expect(await api('/x')).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer lama');
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer baru');
  });

  it('melempar error 401 jika sesi tidak bisa diperbarui', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { success: false, message: 'Sesi berakhir', error: { code: 'UNAUTHORIZED' } })));
    const handler = vi.fn(async () => false);
    setRefreshHandler(handler);
    await expect(api('/x')).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED', message: 'Sesi berakhir' });
    expect(handler).toHaveBeenCalledOnce();
  });

  it('tidak mencoba refresh untuk endpoint auth', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(401, { success: false, message: 'Email atau kata sandi salah.' })));
    const handler = vi.fn(async () => true);
    setRefreshHandler(handler);
    await expect(api('/auth/login', { method: 'POST', body: {}, skipRefresh: true })).rejects.toMatchObject({ status: 401 });
    expect(handler).not.toHaveBeenCalled();
  });

  it('membawa error per field dan pesan koneksi', async () => {
    vi.stubGlobal('fetch', vi.fn(() => reply(400, { success: false, message: 'Periksa kembali isian Anda.', error: { code: 'VALIDATION_ERROR', details: [{ field: 'email', message: 'Wajib diisi.' }] } })));
    await expect(api('/x')).rejects.toMatchObject({ details: [{ field: 'email', message: 'Wajib diisi.' }] });
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(api('/x')).rejects.toMatchObject({ status: 0 });
  });

  it('withQuery melewatkan nilai kosong', () => {
    expect(withQuery('/a', { status: 'failed', search: '', page: 2, x: undefined })).toBe('/a?status=failed&page=2');
    expect(withQuery('/a', {})).toBe('/a');
  });
});

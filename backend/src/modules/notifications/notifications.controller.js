import { success, successList } from '../../utils/api-response.js';
import * as service from './notifications.service.js';

export const list = async (req, res) => {
  const { items, meta } = await service.list(req.validatedQuery);
  successList(res, items, meta);
};
export const retry = async (req, res) => success(res, await service.retry(req.params.id), 'Notifikasi dijadwalkan untuk dikirim ulang.');
export const testEmail = async (req, res) => success(res, await service.sendTestEmail(req.body.recipient, req.user), 'Email uji coba masuk antrean.', 201);
export const testWhatsapp = async (req, res) => success(res, await service.sendTestWhatsapp(req.body.recipient, req.user), 'Pesan WhatsApp uji coba masuk antrean.', 201);

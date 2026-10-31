import { success } from '../../utils/api-response.js';
import * as service from './files.service.js';

export const upload = async (req, res) => {
  const file = await service.store({
    buffer: req.file?.buffer,
    originalName: req.file?.originalname,
    category: req.body.category,
    uploadedBy: req.user.id,
  });
  success(res, file, 'File berhasil diunggah.', 201);
};

export const download = async (req, res) => {
  const { file, absolutePath } = await service.getForDownload(req.params.id, req.user);
  res.set({
    'Content-Type': file.mime,
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    'Cache-Control': 'private, no-store',
  });
  res.sendFile(absolutePath);
};

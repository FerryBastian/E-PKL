export const success = (res, data, message = 'OK', status = 200) => res.status(status).json({ success: true, message, data });
export const successList = (res, data, meta, message = 'OK') => res.status(200).json({ success: true, message, data, meta });
export const noContent = (res) => res.status(204).send();

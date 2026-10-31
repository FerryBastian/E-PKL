export const success = (res, data, message = 'OK', status = 200) => res.status(status).json({ success: true, message, data });
export const noContent = (res) => res.status(204).send();

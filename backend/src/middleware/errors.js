import multer from 'multer';

export function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Images must be 5 MB or smaller.' : 'Invalid upload. Choose one image.' });
  }
  if (error.code === 11000) return res.status(409).json({ message: 'This record already exists.' });
  if (error.name === 'ValidationError' || error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid request data.' });
  }
  const status = error.status || 500;
  if (status >= 500) console.error(error.message);
  return res.status(status).json({ message: status >= 500 ? 'Something went wrong. Please try again.' : error.message });
}

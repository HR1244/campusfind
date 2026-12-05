import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';
import { HttpError } from '../utils/validation.js';

const allowed = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10, fieldSize: 5000 },
  fileFilter(req, file, callback) {
    callback(allowed[file.mimetype] ? null : new HttpError(400, 'Choose a JPG, PNG, or WebP image.'), Boolean(allowed[file.mimetype]));
  }
}).single('image');

function imageType(bytes) {
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'jpg';
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return '';
}

export async function createImageStorage(config) {
  await mkdir(config.uploads, { recursive: true });
  if (config.cloud) cloudinary.config({ ...config.cloud, secure: true });

  return {
    async save(file) {
      const extension = imageType(file.buffer);
      if (extension !== allowed[file.mimetype]) throw new HttpError(400, 'The file does not match its image type.');
      const id = randomUUID();

      if (config.cloud) {
        const result = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { public_id: 'campusfind/' + id, resource_type: 'image', overwrite: false },
            (error, image) => error ? reject(error) : resolve(image)
          );
          stream.end(file.buffer);
        });
        return { imageUrl: result.secure_url, imageKey: 'cloud:' + result.public_id };
      }

      const filename = id + '.' + extension;
      await writeFile(path.join(config.uploads, filename), file.buffer, { flag: 'wx' });
      return { imageUrl: '/uploads/' + filename, imageKey: 'local:' + filename };
    },
    async remove(key) {
      if (!key) return;
      try {
        if (key.startsWith('cloud:') && config.cloud) await cloudinary.uploader.destroy(key.slice(6), { invalidate: true });
        if (key.startsWith('local:')) await unlink(path.join(config.uploads, path.basename(key.slice(6))));
      } catch (error) {
        if (error.code !== 'ENOENT') console.error('Could not clean up an image:', error.message);
      }
    }
  };
}

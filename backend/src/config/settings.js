import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function getConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET?.trim();
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('Set JWT_SECRET to a random value of at least 32 characters.');
  }

  const cloud = {
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET
  };
  const cloudValues = Object.values(cloud).filter(Boolean).length;
  if (cloudValues && cloudValues !== 3) throw new Error('Configure all three Cloudinary variables.');

  return {
    port: Number(env.PORT || 4000),
    mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campusfind?replicaSet=campusfind',
    jwtSecret,
    emailDomains: (env.COLLEGE_EMAIL_DOMAINS || 'campus.edu').split(',').map(domain => domain.trim().toLowerCase()).filter(Boolean),
    clientOrigins: (env.CLIENT_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173').split(',').map(origin => origin.trim()).filter(Boolean),
    proxyHops: Number(env.TRUST_PROXY_HOPS || 0),
    uploads: path.resolve(env.UPLOAD_DIR || 'uploads'),
    demoImages: fileURLToPath(new URL('../../demo-images/', import.meta.url)),
    cloud: cloudValues ? cloud : null
  };
}

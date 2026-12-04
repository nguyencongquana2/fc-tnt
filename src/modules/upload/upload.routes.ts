/** Cấp chữ ký để trình duyệt tải ảnh/video thẳng lên Cloudinary, không đi qua máy chủ này. */

import crypto from 'node:crypto';
import { Router } from 'express';
import { uploadRateLimiter } from '../../middlewares/rate-limiter.ts';
import { badRequest, route } from '../../shared/errors.ts';
import { requireAdminOrPlayer } from '../auth/auth.middleware.ts';

const FOLDER = 'fc_tnt_moments';

function cloudinaryConfig() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: apiSecret, CLOUDINARY_UPLOAD_PRESET: uploadPreset } = process.env;
  return { cloudName, apiKey, apiSecret, uploadPreset };
}

export function createUploadRouter(): Router {
  const router = Router();

  router.get('/config', (_req, res) => {
    const { cloudName, apiKey, apiSecret, uploadPreset } = cloudinaryConfig();
    const canSign = Boolean(apiKey && apiSecret);
    res.json({
      configured: Boolean(cloudName && (canSign || uploadPreset)),
      cloudName: cloudName || null,
      hasPreset: Boolean(uploadPreset),
      uploadPreset: uploadPreset || null,
      mode: uploadPreset ? 'unsigned' : canSign ? 'signed' : 'fallback'
    });
  });

  router.post('/signature', uploadRateLimiter, requireAdminOrPlayer, route((_req, res) => {
    const { cloudName, apiKey, apiSecret } = cloudinaryConfig();
    if (!cloudName || !apiKey || !apiSecret) {
      throw badRequest('Chưa cấu hình đầy đủ biến môi trường Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) trong .env');
    }
    const timestamp = Math.round(Date.now() / 1000);
    // Cloudinary yêu cầu các tham số được ký theo thứ tự bảng chữ cái.
    const signature = crypto.createHash('sha1').update(`folder=${FOLDER}&timestamp=${timestamp}${apiSecret}`).digest('hex');
    res.json({
      success: true, cloudName, apiKey, timestamp, folder: FOLDER, signature,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`
    });
  }));

  return router;
}

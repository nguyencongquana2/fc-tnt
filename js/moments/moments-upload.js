/**
 * FC TNT Moments - Media Upload Submodule (js/moments/moments-upload.js)
 * Nén ảnh bằng Canvas, đọc kích thước và ảnh bìa video, tải lên Cloudinary CDN
 * và tạo đường dẫn ảnh Cloudinary đúng cỡ để hiển thị.
 */

(function (root, factory) {
  const api = factory();
  if (root) { // Trình duyệt
    root.momentsModule = root.momentsModule || {};
    Object.assign(root.momentsModule, api);
  }
})(typeof window !== 'undefined' ? window : null, function () {
  // Gói miễn phí của Cloudinary nhận ảnh tối đa 10MB; ảnh lớn hơn thì gửi bản đã nén.
  const CLOUDINARY_IMAGE_LIMIT = 10 * 1024 * 1024;
  const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/(?:image|video)\/upload\/)(.+)$/;
  // Định dạng trình duyệt nào cũng hiển thị được; HEIC của iPhone chỉ Safari đọc được.
  const WEB_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];

  /** Ảnh bìa video: cạnh dài nhất tối đa 640px, giữ đúng tỉ lệ khung hình. */
  function fitWithin(width, height, maxSide) {
    if (!width || !height) return { width: 480, height: 360 };
    const scale = Math.min(1, maxSide / Math.max(width, height));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
  }

  return {
    async fetchUploadConfig() {
      const result = await window.TNT.api.get('/upload/config');
      if (!result.ok) return;
      this.cloudinaryConfig = result.data;
      const badge = document.getElementById('media-cloud-badge');
      const statusText = document.getElementById('media-cloud-status');
      if (!badge || !statusText) return;
      const { configured, cloudName } = this.cloudinaryConfig;
      badge.classList.toggle('connected', Boolean(configured));
      statusText.textContent = configured ? `Cloudinary Ready (${cloudName || 'CDN'})` : 'Lưu trữ Đám Mây (Auto)';
    },

    isCloudinaryReady() {
      return Boolean(this.cloudinaryConfig && this.cloudinaryConfig.configured);
    },

    /**
     * Đường dẫn ảnh vừa với khung hiển thị. Ảnh trên Cloudinary được thu nhỏ đúng cỡ và đổi sang định dạng nhẹ nhất
     * trình duyệt hỗ trợ (f_auto), nên vẫn nét mà nhẹ hơn ảnh gốc nhiều lần. Ảnh ở nơi khác giữ nguyên.
     */
    mediaSrc(url, width) {
      const match = typeof url === 'string' && url.match(CLOUDINARY_UPLOAD);
      if (!match) return url;
      const [, base, rest] = match;
      // Đã có tham số biến đổi (vd "w_800,c_fill/...") thì giữ nguyên
      if (/^[a-z]{1,3}_[^/]*\//.test(rest)) return url;
      return `${base}f_auto,q_auto,c_limit,w_${width}/${rest}`;
    },

    /** Thuộc tính srcset cho ảnh Cloudinary để máy chọn bản vừa đủ nét với màn hình. */
    mediaSrcset(url, widths = [480, 800, 1200, 1600]) {
      if (this.mediaSrc(url, widths[0]) === url) return '';
      return widths.map(w => `${this.mediaSrc(url, w)} ${w}w`).join(', ');
    },

    /** Nén ảnh, trả về { dataUrl, width, height } của ảnh sau khi nén. */
    compressImage(file, maxWidth = 1600, maxHeight = 1600, quality = 0.85) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;

            if (width > maxWidth || height > maxHeight) {
              const scale = Math.min(maxWidth / width, maxHeight / height);
              width = Math.round(width * scale);
              height = Math.round(height * scale);
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            // Ảnh PNG trong suốt: nền trắng thay vì nền đen khi đổi sang JPEG
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            resolve({ dataUrl: canvas.toDataURL('image/jpeg', quality), width, height });
          };
          img.onerror = () => reject(new Error('Trình duyệt không đọc được ảnh này'));
          img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('Lỗi đọc file'));
        reader.readAsDataURL(file);
      });
    },

    /** Ảnh bìa (giữ đúng tỉ lệ), thời lượng và kích thước của video. */
    extractVideoMeta(file, blobUrl) {
      return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.src = blobUrl;
        video.muted = true;
        video.playsInline = true;

        let resolved = false;
        const finish = (meta) => {
          if (resolved) return;
          resolved = true;
          clearTimeout(timeout);
          resolve({
            thumbnail: '',
            duration: this.formatSeconds(video.duration),
            width: video.videoWidth || null,
            height: video.videoHeight || null,
            ...meta
          });
        };
        const timeout = setTimeout(() => finish({ duration: '' }), 4000);

        video.onloadedmetadata = () => {
          const durationSec = video.duration;
          video.currentTime = Math.min(1, durationSec / 2 || 0.5);
        };

        video.onseeked = () => {
          try {
            const canvas = document.createElement('canvas');
            const size = fitWithin(video.videoWidth, video.videoHeight, 640);
            canvas.width = size.width;
            canvas.height = size.height;
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            finish({ thumbnail: canvas.toDataURL('image/jpeg', 0.8) });
          } catch (e) {
            finish({});
          }
        };

        video.onerror = () => finish({ duration: '' });
      });
    },

    formatSeconds(seconds) {
      if (!seconds || isNaN(seconds)) return '';
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    },

    isVideoUrl(url) {
      if (!url) return false;
      const trimmed = url.toLowerCase();
      return (
        trimmed.includes('youtube.com') ||
        trimmed.includes('youtu.be') ||
        trimmed.includes('facebook.com') ||
        trimmed.includes('tiktok.com') ||
        trimmed.includes('drive.google.com') ||
        trimmed.includes('vimeo.com') ||
        trimmed.endsWith('.mp4') ||
        trimmed.endsWith('.webm') ||
        trimmed.endsWith('.mov') ||
        trimmed.startsWith('data:video/')
      );
    },

    /** Tải một tệp lên Cloudinary; trả về null nếu không tải được để dùng cách dự phòng. */
    async uploadToCloudinary(item) {
      const formData = new FormData();
      // Ảnh quá giới hạn của Cloudinary: gửi bản đã nén (Cloudinary nhận cả chuỗi data URL)
      const isOversizedImage = item.type === 'image' && item.file.size > CLOUDINARY_IMAGE_LIMIT && item.url;
      formData.append('file', isOversizedImage ? item.url : item.file);

      let uploadUrl = `https://api.cloudinary.com/v1_1/${this.cloudinaryConfig.cloudName}/auto/upload`;
      if (this.cloudinaryConfig.hasPreset && this.cloudinaryConfig.uploadPreset) {
        formData.append('upload_preset', this.cloudinaryConfig.uploadPreset);
      } else {
        const signature = await window.TNT.api.post('/upload/signature');
        window.stateManager.assertSaved(signature);
        const { apiKey, timestamp, folder } = signature.data;
        formData.append('api_key', apiKey);
        formData.append('timestamp', timestamp);
        formData.append('folder', folder);
        formData.append('signature', signature.data.signature);
        uploadUrl = signature.data.uploadUrl;
      }

      const response = await fetch(uploadUrl, { method: 'POST', body: formData });
      const data = await response.json();
      if (!response.ok || !data.secure_url) {
        console.warn('[CloudinaryUpload] Cloudinary từ chối tệp:', data.error && data.error.message);
        return null;
      }

      const isVideo = data.resource_type === 'video' || item.type === 'video';
      let url = data.secure_url;
      // Ảnh HEIC: đổi đuôi để Cloudinary trả về JPEG, trình duyệt nào cũng xem được
      if (!isVideo && data.format && !WEB_IMAGE_FORMATS.includes(String(data.format).toLowerCase())) {
        url = url.replace(/\.[^/.]+$/, '.jpg');
      }
      return {
        type: isVideo ? 'video' : 'image',
        url,
        thumbnail: isVideo ? data.secure_url.replace(/\.[^/.]+$/, '.jpg') : '',
        duration: data.duration ? this.formatSeconds(data.duration) : (item.duration || ''),
        width: data.width || item.width || null,
        height: data.height || item.height || null
      };
    },

    async uploadMediaItemToCloudinary(item) {
      // Tệp gốc và tên tệp chỉ dùng trên máy, không gửi lên máy chủ
      const stored = { ...item };
      delete stored.file;
      delete stored.name;
      if (!item.file) return stored;

      if (this.isCloudinaryReady()) {
        try {
          const uploaded = await this.uploadToCloudinary(item);
          if (uploaded) return uploaded;
        } catch (err) {
          console.warn('[CloudinaryUpload] Không tải lên Cloudinary được, chuyển sang lưu trực tiếp:', err.message);
        }
      }

      // Ảnh trình duyệt không đọc được (HEIC) thì không có bản nén để lưu trực tiếp
      if (!item.url) {
        throw new Error(`Không tải được ảnh "${item.name || 'tệp'}". Hãy đổi ảnh sang JPG rồi thử lại!`);
      }

      let finalUrl = item.url;
      if (item.type === 'video' && item.url.startsWith('blob:')) {
        // Không có Cloudinary: video phải nằm trong một request tối đa 10MB (base64 nặng thêm 1/3).
        if (item.file.size > 7 * 1024 * 1024) {
          throw new Error(`Video "${item.name || 'tệp'}" lớn hơn 7MB nên không tải lên được khi chưa có Cloudinary!`);
        }
        finalUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error(`Không đọc được video "${item.name || 'tệp'}"!`));
          reader.readAsDataURL(item.file);
        });
      }

      return { ...stored, url: finalUrl };
    }
  };
});

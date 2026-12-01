const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 1_600_000;

export async function compressImageFile(
  file: File,
  maxWidth = 1200,
  quality = 0.8
): Promise<string> {
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('Dung lượng ảnh vượt quá 12MB. Vui lòng chọn ảnh nhẹ hơn.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Dữ liệu ảnh trống.'));
        return;
      }

      if (file.type === 'image/svg+xml') {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // WebP compresses both PNG (with alpha) and JPEG efficiently
        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/jpeg', quality);
        }

        if (compressed.length > MAX_OUTPUT_CHARS) {
          const stronger = canvas.toDataURL('image/webp', 0.65);
          compressed = stronger.startsWith('data:image/webp')
            ? stronger
            : canvas.toDataURL('image/jpeg', 0.68);
        }

        resolve(compressed);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

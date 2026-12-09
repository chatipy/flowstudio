import { Flow } from 'flow-sdk';

export async function extractAndUploadLastFrame(
  videoBase64OrDataUrl: string,
  mimeType: string = 'video/mp4',
): Promise<{ mediaId: string; base64: string; mimeType: string } | null> {
  return new Promise((resolve) => {
    try {
      const src =
        videoBase64OrDataUrl.startsWith('data:') || videoBase64OrDataUrl.startsWith('blob:') || videoBase64OrDataUrl.startsWith('/')
          ? videoBase64OrDataUrl
          : `data:${mimeType};base64,${videoBase64OrDataUrl}`;
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.style.position = 'fixed';
      video.style.top = '-9999px';
      video.style.left = '-9999px';
      video.style.width = '1px';
      video.style.height = '1px';
      video.style.opacity = '0';
      video.style.pointerEvents = 'none';
      document.body.appendChild(video);

      const cleanup = () => {
        try {
          if (video.parentNode) video.parentNode.removeChild(video);
        } catch {}
      };

      video.onloadedmetadata = () => {
        const targetTime = Math.max(0, (video.duration || 0.2) - 0.08);
        video.currentTime = targetTime;
      };

      video.onseeked = async () => {
        try {
          const width = video.videoWidth || 960;
          const height = video.videoHeight || 540;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            cleanup();
            resolve(null);
            return;
          }
          ctx.drawImage(video, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const rawBase64 = dataUrl.split(',')[1];
          const uploadRes = await Flow.upload({
            base64: rawBase64,
            mimeType: 'image/jpeg',
            name: `Scene_End_Frame_${Date.now()}`,
          });
          cleanup();
          resolve({
            mediaId: uploadRes.mediaId,
            base64: rawBase64,
            mimeType: 'image/jpeg',
          });
        } catch {
          cleanup();
          resolve(null);
        }
      };

      video.onerror = () => {
        cleanup();
        resolve(null);
      };

      setTimeout(() => {
        cleanup();
        resolve(null);
      }, 6000);

      video.src = src;
    } catch {
      resolve(null);
    }
  });
}

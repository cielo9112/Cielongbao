import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';

type WebImageElement = {
  onload: (() => void) | null;
  onerror: (() => void) | null;
  width: number;
  height: number;
  src: string;
};

type WebCanvasContext = {
  drawImage: (img: WebImageElement, x: number, y: number, w: number, h: number) => void;
};

type WebCanvasElement = {
  width: number;
  height: number;
  getContext: (type: '2d') => WebCanvasContext | null;
  toDataURL: (type?: string, quality?: number) => string;
};

function resizeWebImageDataUrl(srcUrl: string, maxDim = 640): Promise<string> {
  return new Promise((resolve) => {
    const g = globalThis as unknown as {
      Image?: new () => WebImageElement;
      document?: { createElement: (tag: string) => WebCanvasElement };
    };
    if (!g.Image || !g.document) {
      resolve(srcUrl);
      return;
    }

    const img = new g.Image();
    img.onload = () => {
      try {
        const longest = Math.max(img.width, img.height, 1);
        const scale = longest > maxDim ? maxDim / longest : 1;
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = g.document!.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  });
}

function readWebFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const g = globalThis as unknown as {
      FileReader?: new () => {
        result: string | ArrayBuffer | null;
        onload: (() => void) | null;
        onerror: (() => void) | null;
        readAsDataURL: (b: Blob) => void;
      };
    };
    if (!g.FileReader) {
      reject(new Error('FileReader unavailable'));
      return;
    }
    const reader = new g.FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Invalid file result'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export async function pickPlaylistImage(): Promise<string | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'image/*',
      multiple: false,
      copyToCacheDirectory: true,
      base64: Platform.OS === 'web',
    });
    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    if (Platform.OS === 'web') {
      if (asset.file) {
        try {
          const dataUrl = await readWebFileAsDataUrl(asset.file as unknown as Blob);
          return await resizeWebImageDataUrl(dataUrl);
        } catch {
          // Fall through to uri/base64 handling
        }
      }
      if (asset.uri.startsWith('data:')) {
        return await resizeWebImageDataUrl(asset.uri);
      }
      if (asset.base64) {
        const mime = asset.mimeType || 'image/jpeg';
        return await resizeWebImageDataUrl(`data:${mime};base64,${asset.base64}`);
      }
      return await resizeWebImageDataUrl(asset.uri);
    }

    return asset.uri;
  } catch {
    return null;
  }
}

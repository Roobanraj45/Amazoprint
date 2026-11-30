import { resolve, join } from 'path';
import fs from 'fs';
import { writeFile, unlink } from 'fs/promises';
import { uploadToFirebaseStorage, deleteFromFirebaseStorage } from '@/lib/firebase';
import { compressImageBuffer } from '@/lib/image-compress';

/**
 * Gets the server uploads directory.
 * Always resolves to process.cwd() + '/public/uploads' (or specified subDir)
 */
export function getStorageDir(subDir: 'storage' | 'public' = 'public'): string {
  const dir = join(process.cwd(), subDir === 'storage' ? 'storage' : 'public', 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Resolves a physical upload path on the server filesystem.
 * Returns null if the file does not exist or if it tries to escape the base directory.
 */
export function resolveUploadPath(subDir: 'storage' | 'public', pathParts: string[]): string | null {
  // Check public/uploads first
  const publicBase = resolve(process.cwd(), 'public', 'uploads');
  const publicPath = resolve(publicBase, ...pathParts);
  if (publicPath.startsWith(publicBase) && fs.existsSync(publicPath)) {
    return publicPath;
  }

  // Check storage/uploads as secondary server path
  const storageBase = resolve(process.cwd(), 'storage', 'uploads');
  const storagePath = resolve(storageBase, ...pathParts);
  if (storagePath.startsWith(storageBase) && fs.existsSync(storagePath)) {
    return storagePath;
  }

  return null;
}

/**
 * Saves an uploaded file to Google/Firebase Storage (with image compression < 1MB)
 * and keeps a local fallback in public/uploads.
 * Returns the Firebase Storage download URL when available, or the relative /uploads/... URL.
 */
export async function saveFileToGoogleStorage(
  rawBuffer: Buffer,
  folderPath: string,
  originalFilename: string,
  mimeType = 'application/octet-stream'
): Promise<{ url: string; relativeUrl: string; size: number; contentType: string }> {
  const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');
  const isImage =
    mimeType.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|svg|bmp|tiff)$/i.test(originalFilename);

  let finalBuffer: Buffer = rawBuffer;
  let finalContentType = mimeType || 'application/octet-stream';
  let ext = originalFilename.split('.').pop()?.toLowerCase() || (isImage ? 'webp' : 'bin');

  if (isImage) {
    try {
      const compressed = await compressImageBuffer(
        rawBuffer,
        1000 * 1024,
        ext === 'png' ? 'png' : 'webp'
      );
      finalBuffer = compressed.buffer;
      finalContentType = compressed.contentType;
      if (compressed.format === 'webp') {
        ext = 'webp';
      } else if (compressed.format === 'svg') {
        ext = 'svg';
      }
    } catch (err) {
      console.warn('Image compression skipped, using original buffer:', err);
    }
  }

  const baseName = originalFilename
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  const uniqueFilename = `${Date.now()}-${baseName}.${ext}`;
  const storageObjectPath = `${cleanFolder}/${uniqueFilename}`;

  let firebaseDownloadUrl: string | null = null;
  try {
    const fbResult = await uploadToFirebaseStorage(
      finalBuffer,
      storageObjectPath,
      finalContentType
    );
    if (fbResult.success && fbResult.url) {
      firebaseDownloadUrl = fbResult.url;
    }
  } catch (fbError) {
    console.error('Google/Firebase Storage upload failed, falling back to local:', fbError);
  }

  // Local redundancy fallback
  try {
    const publicUploadsDir = join(process.cwd(), 'public', 'uploads', cleanFolder);
    if (!fs.existsSync(publicUploadsDir)) {
      fs.mkdirSync(publicUploadsDir, { recursive: true });
    }
    await writeFile(join(publicUploadsDir, uniqueFilename), finalBuffer);
  } catch (localErr) {
    console.warn('Local upload fallback write warning:', localErr);
  }

  const relativeUrl = `/uploads/${storageObjectPath}`;
  return {
    url: firebaseDownloadUrl || relativeUrl,
    relativeUrl,
    size: finalBuffer.length,
    contentType: finalContentType,
  };
}

/**
 * Deletes a stored file from Google/Firebase Storage and/or local public/uploads.
 */
export async function deleteStoredFile(urlOrPath: string | null | undefined): Promise<void> {
  if (!urlOrPath) return;

  if (urlOrPath.includes('firebasestorage.googleapis.com')) {
    await deleteFromFirebaseStorage(urlOrPath);
  }

  if (urlOrPath.startsWith('/uploads/')) {
    const pathParts = urlOrPath.replace('/uploads/', '').replace(/\.\./g, '').split('/');
    const localPath = resolveUploadPath('public', pathParts);
    if (localPath && fs.existsSync(localPath)) {
      try {
        await unlink(localPath);
      } catch (e) {
        console.warn(`Failed to unlink local file: ${localPath}`, e);
      }
    }
  }
}

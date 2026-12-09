import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { DatabaseSync } from 'node:sqlite';
import type { AppConfig } from '../config.ts';
import { generateId } from '../utils/crypto.ts';

export interface StoredImageMeta {
  id: string;
  originalFilename: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const SAFE_FILENAME_RE = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/;

export class UploadError extends Error {
  public readonly statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'UploadError';
    this.statusCode = statusCode;
  }
}

export function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF87a or GIF89a
  const header6 = buf.subarray(0, 6).toString('ascii');
  if (header6 === 'GIF87a' || header6 === 'GIF89a') {
    return 'image/gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function isSafeStoredFilename(filename: string): boolean {
  return SAFE_FILENAME_RE.test(filename);
}

export function saveImageBuffer(
  uploadDir: string,
  buffer: Buffer,
  declaredMime: string,
  originalFilename: string,
  maxSizeBytes: number
): Omit<StoredImageMeta, 'id'> {
  if (buffer.length === 0) {
    throw new UploadError('Uploaded image file is empty.', 400);
  }
  if (buffer.length > maxSizeBytes) {
    throw new UploadError(
      `Image exceeds maximum allowed size of ${Math.round(maxSizeBytes / (1024 * 1024))}MB.`,
      413
    );
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  const normalizedDeclared = declaredMime.toLowerCase().trim();
  const effectiveMime = detectedMime || (MIME_TO_EXT[normalizedDeclared] ? normalizedDeclared : null);

  if (!effectiveMime || !MIME_TO_EXT[effectiveMime]) {
    throw new UploadError(
      'Unsupported image format. Allowed types: JPEG, PNG, WEBP, GIF.',
      415
    );
  }

  // If magic bytes detected a format and declared mime is also an image type, ensure both are valid image types
  if (detectedMime && normalizedDeclared.startsWith('image/') && !MIME_TO_EXT[normalizedDeclared]) {
    throw new UploadError(
      'Unsupported declared image MIME type. Allowed: JPEG, PNG, WEBP, GIF.',
      415
    );
  }

  fs.mkdirSync(uploadDir, { recursive: true });
  const ext = MIME_TO_EXT[effectiveMime];
  const uniqueName = `img-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  const fullPath = path.join(uploadDir, uniqueName);
  fs.writeFileSync(fullPath, buffer);

  const sanitizedOrig = path
    .basename(originalFilename || `upload.${ext}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);

  return {
    originalFilename: sanitizedOrig,
    storedFilename: uniqueName,
    mimeType: effectiveMime,
    sizeBytes: buffer.length,
    url: `/uploads/${uniqueName}`,
  };
}

export function saveDataUrlImage(
  uploadDir: string,
  dataUrl: string,
  maxSizeBytes: number,
  index = 0
): Omit<StoredImageMeta, 'id'> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) {
    throw new UploadError('Invalid base64 image data URL.', 400);
  }
  const declaredMime = match[1].toLowerCase();
  if (!MIME_TO_EXT[declaredMime]) {
    throw new UploadError(
      'Unsupported image format. Allowed types: JPEG, PNG, WEBP, GIF.',
      415
    );
  }
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  return saveImageBuffer(
    uploadDir,
    buffer,
    declaredMime,
    `upload_${index + 1}.${MIME_TO_EXT[declaredMime]}`,
    maxSizeBytes
  );
}

export interface MultipartFile {
  fieldName: string;
  originalFilename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface ParsedMultipart {
  fields: Record<string, string>;
  files: MultipartFile[];
}

export function parseMultipartBody(
  bodyBuffer: Buffer,
  contentType: string,
  maxFiles: number
): ParsedMultipart {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) {
    throw new UploadError('Missing multipart boundary in Content-Type header.', 400);
  }
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);
  const headerDelim = Buffer.from('\r\n\r\n');

  const fields: Record<string, string> = {};
  const files: MultipartFile[] = [];

  let offset = bodyBuffer.indexOf(boundaryBuf);
  while (offset !== -1) {
    const partStart = offset + boundaryBuf.length;
    // Check for closing boundary "--"
    if (
      bodyBuffer[partStart] === 0x2d &&
      bodyBuffer[partStart + 1] === 0x2d
    ) {
      break;
    }

    const nextOffset = bodyBuffer.indexOf(boundaryBuf, partStart);
    if (nextOffset === -1) break;

    // Trim leading CRLF and trailing CRLF before next boundary
    let contentStart = partStart;
    if (bodyBuffer[contentStart] === 0x0d && bodyBuffer[contentStart + 1] === 0x0a) {
      contentStart += 2;
    }
    let contentEnd = nextOffset;
    if (bodyBuffer[contentEnd - 2] === 0x0d && bodyBuffer[contentEnd - 1] === 0x0a) {
      contentEnd -= 2;
    }

    const partSlice = bodyBuffer.subarray(contentStart, contentEnd);
    const headerEnd = partSlice.indexOf(headerDelim);
    if (headerEnd !== -1) {
      const headersStr = partSlice.subarray(0, headerEnd).toString('utf8');
      const payload = partSlice.subarray(headerEnd + 4);

      const dispMatch = headersStr.match(/Content-Disposition:\s*form-data;\s*([^;\r\n]+)(?:;\s*name="([^"]+)")?(?:;\s*filename="([^"]*)")?/i)
        || headersStr.match(/name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);

      const nameMatch = headersStr.match(/\bname="([^"]+)"/i);
      const filenameMatch = headersStr.match(/\bfilename="([^"]*)"/i);
      const typeMatch = headersStr.match(/Content-Type:\s*([^\r\n;]+)/i);

      if (nameMatch) {
        const fieldName = nameMatch[1];
        if (filenameMatch) {
          if (files.length >= maxFiles) {
            throw new UploadError(`Maximum ${maxFiles} files allowed per upload.`, 400);
          }
          files.push({
            fieldName,
            originalFilename: filenameMatch[1] || 'upload.bin',
            mimeType: (typeMatch?.[1] || 'application/octet-stream').trim().toLowerCase(),
            buffer: Buffer.from(payload),
          });
        } else {
          fields[fieldName] = payload.toString('utf8');
        }
      } else if (dispMatch) {
        // Fallback already handled above
      }
    }

    offset = nextOffset;
  }

  return { fields, files };
}

export function attachImagesToItem(
  db: DatabaseSync,
  config: AppConfig,
  params: {
    itemType: 'lost' | 'found';
    itemId: string;
    userId: string;
    photos?: string[];
    uploadedFiles?: MultipartFile[];
    imageIds?: string[];
  }
): StoredImageMeta[] {
  const saved: StoredImageMeta[] = [];
  const now = new Date().toISOString();

  const insertStmt = db.prepare(`
    INSERT INTO item_images (
      id, item_type, lost_item_id, found_item_id, uploaded_by,
      original_filename, stored_filename, mime_type, size_bytes, url, is_primary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const linkExistingStmt = db.prepare(`
    UPDATE item_images
    SET item_type = ?,
        lost_item_id = ?,
        found_item_id = ?
    WHERE id = ? AND uploaded_by = ?
  `);

  if (params.imageIds?.length) {
    for (const imgId of params.imageIds) {
      linkExistingStmt.run(
        params.itemType,
        params.itemType === 'lost' ? params.itemId : null,
        params.itemType === 'found' ? params.itemId : null,
        imgId,
        params.userId
      );
      const row = db
        .prepare(
          'SELECT id, original_filename, stored_filename, mime_type, size_bytes, url FROM item_images WHERE id = ?'
        )
        .get(imgId) as
        | {
            id: string;
            original_filename: string;
            stored_filename: string;
            mime_type: string;
            size_bytes: number;
            url: string;
          }
        | undefined;
      if (row) {
        saved.push({
          id: row.id,
          originalFilename: row.original_filename,
          storedFilename: row.stored_filename,
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
          url: row.url,
        });
      }
    }
  }

  if (params.uploadedFiles?.length) {
    params.uploadedFiles.forEach((file, idx) => {
      const meta = saveImageBuffer(
        config.uploadDir,
        file.buffer,
        file.mimeType,
        file.originalFilename,
        config.maxUploadSizeBytes
      );
      const id = generateId('IMG');
      insertStmt.run(
        id,
        params.itemType,
        params.itemType === 'lost' ? params.itemId : null,
        params.itemType === 'found' ? params.itemId : null,
        params.userId,
        meta.originalFilename,
        meta.storedFilename,
        meta.mimeType,
        meta.sizeBytes,
        meta.url,
        saved.length === 0 && idx === 0 ? 1 : 0,
        now
      );
      saved.push({ id, ...meta });
    });
  }

  if (params.photos?.length) {
    params.photos.slice(0, config.maxFilesPerUpload).forEach((photo, idx) => {
      const isPrimary = saved.length === 0 && idx === 0 ? 1 : 0;
      if (photo.startsWith('data:image/')) {
        const meta = saveDataUrlImage(
          config.uploadDir,
          photo,
          config.maxUploadSizeBytes,
          idx
        );
        const id = generateId('IMG');
        insertStmt.run(
          id,
          params.itemType,
          params.itemType === 'lost' ? params.itemId : null,
          params.itemType === 'found' ? params.itemId : null,
          params.userId,
          meta.originalFilename,
          meta.storedFilename,
          meta.mimeType,
          meta.sizeBytes,
          meta.url,
          isPrimary,
          now
        );
        saved.push({ id, ...meta });
      } else if (photo.startsWith('/uploads/') || photo.startsWith('https://')) {
        // Store reference URL (e.g. already-uploaded /uploads/... or external reference URL)
        const id = generateId('IMG');
        const fname = photo.startsWith('/uploads/')
          ? photo.replace('/uploads/', '')
          : `external-${idx + 1}.url`;
        insertStmt.run(
          id,
          params.itemType,
          params.itemType === 'lost' ? params.itemId : null,
          params.itemType === 'found' ? params.itemId : null,
          params.userId,
          fname,
          fname,
          'image/jpeg',
          0,
          photo,
          isPrimary,
          now
        );
        saved.push({
          id,
          originalFilename: fname,
          storedFilename: fname,
          mimeType: 'image/jpeg',
          sizeBytes: 0,
          url: photo,
        });
      }
    });
  }

  return saved;
}

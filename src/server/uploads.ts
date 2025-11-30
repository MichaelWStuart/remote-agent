import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';
import { randomUUID } from 'crypto';
import type { MultipartFile } from '@fastify/multipart';
import { UploadedFileInfo, SessionData } from './types.js';
import { log } from './logging.js';

const UPLOADS_BASE_DIR = join(homedir(), '.remote-agent', 'uploads');

async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export async function handleUpload(
  files: AsyncIterableIterator<MultipartFile>,
  session: SessionData
): Promise<UploadedFileInfo[]> {
  const sessionDir = join(UPLOADS_BASE_DIR, session.id);
  await ensureDir(sessionDir);

  const results: UploadedFileInfo[] = [];

  for await (const file of files) {
    const id = randomUUID();
    const timestamp = Date.now();
    const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = `${timestamp}-${safeName}`;
    const filePath = join(sessionDir, fileName);

    const buffer = await file.toBuffer();
    await writeFile(filePath, buffer);

    const info: UploadedFileInfo = {
      id,
      originalName: file.filename,
      path: filePath,
      mimeType: file.mimetype,
      size: buffer.length,
      createdAt: new Date(),
    };

    results.push(info);
    log.info('File uploaded', { id, originalName: file.filename, size: buffer.length });
  }

  return results;
}

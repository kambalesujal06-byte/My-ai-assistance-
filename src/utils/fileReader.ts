import type { Attachment } from '../types/chat';
import {
  classifyUploadFile,
  generateId,
  MAX_ATTACHMENTS_PER_MESSAGE,
} from './chatLogic';

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

export async function readFilesToAttachments(
  files: File[],
  existingCount: number
): Promise<{ attachments: Attachment[]; errors: string[] }> {
  const attachments: Attachment[] = [];
  const errors: string[] = [];

  const remainingSlots = Math.max(0, MAX_ATTACHMENTS_PER_MESSAGE - existingCount);
  if (files.length > remainingSlots) {
    errors.push(`You can attach up to ${MAX_ATTACHMENTS_PER_MESSAGE} files per message.`);
  }

  for (const file of files.slice(0, remainingSlots)) {
    const check = classifyUploadFile(file.name, file.type, file.size);
    if (!check.valid || !check.kind) {
      errors.push(check.error || `Cannot attach ${file.name}.`);
      continue;
    }

    try {
      if (check.kind === 'image' || check.kind === 'pdf') {
        const dataUrl = await readAsDataUrl(file);
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        const resolvedMime =
          file.type || (check.kind === 'pdf' ? 'application/pdf' : 'image/png');

        attachments.push({
          id: generateId('att'),
          name: file.name,
          mimeType: resolvedMime,
          size: file.size,
          kind: check.kind,
          data: base64,
          previewUrl: check.kind === 'image' ? dataUrl : undefined,
        });
      } else {
        const textContent = await readAsText(file);
        attachments.push({
          id: generateId('att'),
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          kind: 'text',
          data: textContent,
        });
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : `Failed to read ${file.name}.`);
    }
  }

  return { attachments, errors };
}

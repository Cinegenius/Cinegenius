import {protectedMediaKey} from './protected-media';

export const ACCOUNT_ERASURE_BUCKETS = ['protected-media', 'message-documents', 'school-clips-v1'] as const;
export type ErasureFile = {bucket: typeof ACCOUNT_ERASURE_BUCKETS[number]; path: string};

/** A database manifest is still validated before an irreversible Storage call. */
export function accountErasureFiles(value: unknown, owner: string): ErasureFile[] {
  if (!/^[A-Za-z0-9_-]{3,128}$/.test(owner) || !Array.isArray(value) || value.length > 100) throw new Error('invalid_erasure_files');
  const keys = new Set<string>();
  return value.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new Error('invalid_erasure_files');
    const {bucket, path} = entry as Record<string, unknown>;
    if (typeof path !== 'string' || path.split('/').at(-2) !== owner ||
      (bucket === 'protected-media' ? !protectedMediaKey('/api/media/' + path) || path.includes('?') :
        bucket === 'message-documents' ? !new RegExp('^' + owner + '/[a-fA-F0-9]{32}\\.(pdf|docx|txt)$').test(path) :
        bucket !== 'school-clips-v1' || !new RegExp('^' + owner + '/[a-f0-9]{32}\\.mp4$').test(path))) throw new Error('invalid_erasure_files');
    const key = bucket + ':' + path;
    if (keys.has(key)) throw new Error('invalid_erasure_files');
    keys.add(key);
    return {bucket: bucket as ErasureFile['bucket'], path};
  });
}

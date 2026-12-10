/** Shared protocol only. Neither local team IDs nor these presentation values grant access. */
export const TEAM_FILE_BUCKET = 'workspace-team-files';
export const TEAM_FILE_MAX_BYTES = 25 * 1024 * 1024;
export const TEAM_FILE_TEAM_QUOTA = 1024 * 1024 * 1024;
export const TEAM_FILE_COMMIT_SECONDS = 15 * 60;
// Supabase signed-upload tokens have a documented fixed two-hour lifetime.
export const TEAM_FILE_STORAGE_TOKEN_SECONDS = 2 * 60 * 60;
export const TEAM_FILE_SYSTEM_KEYS = ['dispos','schedules','screenplays','locations','plans','crew','cast','appointments','safety'] as const;
export const TEAM_FILE_TYPES = {
 mp4:'video/mp4',webm:'video/webm',mp3:'audio/mpeg',wav:'audio/wav',
 pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',
 txt:'text/plain',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;
export const TEAM_FILE_ACCEPT = Object.keys(TEAM_FILE_TYPES).map(x=>'.'+x).join(',');
export const teamFileUUID = (v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export const teamFileHash = (v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
export const teamFileKey = (v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(v);
export const teamFileName = (v:unknown):v is string=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=160&&!/[\u0000-\u001f\u007f/\\\u202a-\u202e\u2066-\u2069]/.test(v)&&!['.','..'].includes(v);
export function teamFileType(name:string) {return TEAM_FILE_TYPES[name.split('.').at(-1)?.toLowerCase() as keyof typeof TEAM_FILE_TYPES]??null;}
export type TeamFile = {id:string;teamId:string;folderId:string;name:string;revision:number;versionId:string;mime:string;size:number;sha256:string;uploadedBy:string;updatedAt:string;trashedAt:string|null};

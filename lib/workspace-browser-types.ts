/** Browser Workspace UI contract. Internal storage containers and upload credentials
 * are deliberately confined to the client facade, never presentation state. */
import type {TeamFilePurgeConfirmation,TeamFilePurgeState} from './work-team-file-purge';
export type WorkspaceBrowserScope = 'mine' | 'team' | 'project';
export type WorkspaceBrowserTool = 'plans' | 'shotmaker';
export type WorkspaceBrowserProject = {
  id: string; scope: WorkspaceBrowserScope; title: string; revision: number;
  teamId: string | null; canEdit: boolean;
  /** Only the explicit project mode has independent membership and roles. */
  role?: import('./workspace-project-types').WorkspaceProjectRole;
  /** Current accepted participants > 1; pending invitations never make it shared. */
  isShared?: boolean;
  capabilities?: import('./workspace-project-types').WorkspaceProjectCapabilities;
};
export type WorkspaceBrowserFolder = {
  id: string; name: string; parentId: string | null; tool: string | null;
  revision: number; usesToolLabel: boolean;
};
export type WorkspaceBrowserFile = {
  id: string; title: string; tool: string; revision: number; versionId: string;
  folderId: string; modifiedAt: string; canEdit: boolean; canDelete?: boolean;
};
/** Identity token only; source/manifest/asset bytes and CAS bindings stay private. */
export type WorkspaceBrowserReceipt = Readonly<{readonly kind: 'workspace-browser-receipt'}>;
export type WorkspaceBrowserOpen = {
  tool: WorkspaceBrowserTool; bytes: Uint8Array; receipt: WorkspaceBrowserReceipt;
  file: WorkspaceBrowserFile;
  /** An identical import already existed; the current version was opened. */
  reused?: boolean;
};
export type WorkspaceBrowserListing = {
  project: WorkspaceBrowserProject; folders: WorkspaceBrowserFolder[];
  files: WorkspaceBrowserFile[]; nextCursor: string | null;
};
/** Only confirmed deletion metadata may be kept in the existing account-bound
 * form-draft store. Never persist original bytes, auth or signed provider tokens. */
export type WorkspaceBrowserDeleteRecovery = {
  confirmation: TeamFilePurgeConfirmation; purgeId: string | null;
};
export type WorkspaceBrowserDeletePreview = {
  kind: 'project' | 'file'; name: string; files: number; folders: number;
  versions: number; bytes: number; confirmation: TeamFilePurgeConfirmation;
};
export type WorkspaceBrowserDeleteStatus = {id: string; state: TeamFilePurgeState};
export type WorkspaceBrowserClient = {
  access(): Promise<void>;
  listProjects(scope: WorkspaceBrowserScope, teamId?: string): Promise<WorkspaceBrowserProject[]>;
  createProject(input: {scope: WorkspaceBrowserScope; title: string; teamId?: string}): Promise<WorkspaceBrowserProject>;
  renameProject(project: WorkspaceBrowserProject, title: string): Promise<WorkspaceBrowserProject>;
  listFiles(project: WorkspaceBrowserProject, options?: {folderId?: string; cursor?: string; search?: string}): Promise<WorkspaceBrowserListing>;
  createFolder(project: WorkspaceBrowserProject, input: {parentId: string | null; name: string; tool?: WorkspaceBrowserTool}): Promise<WorkspaceBrowserFolder>;
  open(project: WorkspaceBrowserProject, file: WorkspaceBrowserFile): Promise<WorkspaceBrowserOpen>;
  /** Recheck current membership and exact opened revision without downloading assets. */
  assertReceiptCurrent(receipt: WorkspaceBrowserReceipt): Promise<void>;
  validate(tool: WorkspaceBrowserTool, bytes: Uint8Array): Promise<void>;
  create(project: WorkspaceBrowserProject, folder: WorkspaceBrowserFolder, bytes: Uint8Array, options?: {resume?: boolean}): Promise<WorkspaceBrowserOpen>;
  save(receipt: WorkspaceBrowserReceipt, bytes: Uint8Array, options?: {resume?: boolean}): Promise<WorkspaceBrowserOpen>;
  previewDelete(project: WorkspaceBrowserProject, file?: WorkspaceBrowserFile): Promise<WorkspaceBrowserDeletePreview>;
  /** Only after the user's explicit confirmation of this fresh preview. */
  confirmDelete(preview: WorkspaceBrowserDeletePreview): Promise<WorkspaceBrowserDeleteStatus>;
  /** Read-only recovery by original id/key; never replays a deletion. */
  deleteStatus(recovery: WorkspaceBrowserDeleteRecovery): Promise<WorkspaceBrowserDeleteStatus>;
  /** Makes outstanding replies unusable and forgets in-memory private document state. */
  dispose(): void;
};

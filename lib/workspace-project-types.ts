import type {WorkspaceBrowserProject} from './workspace-browser-types';

/** Explicit collaboration is separate from public credits and existing Teams. */
export type WorkspaceProjectRole = 'manager' | 'editor' | 'viewer';
export type WorkspaceProjectCapabilities = {
  canManage: boolean; canInvite: boolean; canLinkSources: boolean; canDeleteProject: boolean;
};
export type WorkspaceProjectMember = {
  userId: string; role: WorkspaceProjectRole; status: 'active' | 'invited';
  /** Null when the member's current profile is not visible to this viewer. */
  profile: {name: string; href: string; image: string | null} | null;
};
export type WorkspaceProjectInvitation = {
  projectId: string; title: string; revision: number; role: WorkspaceProjectRole;
};
export type WorkspaceProjectMembers = {project: WorkspaceBrowserProject; members: WorkspaceProjectMember[]};
export type WorkspaceProjectSourceKind = 'crew' | 'location' | 'marketplace';
export type WorkspaceProjectSourceKey = {kind: WorkspaceProjectSourceKind; sourceId: string};
export type WorkspaceProjectSource = WorkspaceProjectSourceKey & {
  title: string; href: string; image: string | null;
  /** Only the source's actual editor receives this; project roles grant none. */
  editHref: string | null; previewHref: string | null;
  publication: 'public' | 'private' | 'pending' | null;
  /** Invitations remain limited to the existing Workspace pilot. */
  canInvite: boolean;
};
export type WorkspaceProjectReference = {
  id: string; kind: WorkspaceProjectSourceKind; revision: number; role: string; note: string;
  source: WorkspaceProjectSource | null; state: 'available' | 'unavailable';
};
export type WorkspaceProjectReferences = {
  project: WorkspaceBrowserProject; canEdit: boolean; references: WorkspaceProjectReference[];
  nextCursor: string | null;
};
export type WorkspaceProjectMemberAction =
  | {action: 'invite'; userId: string; role: WorkspaceProjectRole}
  | {action: 'set_role'; userId: string; role: WorkspaceProjectRole}
  | {action: 'remove'; userId: string}
  | {action: 'accept' | 'decline' | 'leave'};
export type WorkspaceProjectClient = {
  invitations(): Promise<WorkspaceProjectInvitation[]>;
  members(project: WorkspaceBrowserProject): Promise<WorkspaceProjectMembers>;
  /** Pass the displayed invitation's revision when accepting/declining. */
  changeMembership(project: Pick<WorkspaceBrowserProject, 'id' | 'revision'>, action: WorkspaceProjectMemberAction): Promise<{project: WorkspaceBrowserProject | null}>;
  references(project: WorkspaceBrowserProject, options?: {cursor?: string; kind?: WorkspaceProjectSourceKind}): Promise<WorkspaceProjectReferences>;
  /** Search currently readable profiles/offers. Own drafts require own=true. */
  searchSources(project: WorkspaceBrowserProject, input: {kind: WorkspaceProjectSourceKind; search: string; cursor?: string; own?: boolean}): Promise<{sources: WorkspaceProjectSource[]; nextCursor: string | null}>;
  addReference(project: WorkspaceBrowserProject, source: WorkspaceProjectSourceKey, input?: {role?: string; note?: string}): Promise<WorkspaceProjectReference>;
  updateReference(project: WorkspaceBrowserProject, reference: Pick<WorkspaceProjectReference, 'id' | 'revision'>, input: {role: string; note: string}): Promise<WorkspaceProjectReference>;
  removeReference(project: WorkspaceBrowserProject, reference: Pick<WorkspaceProjectReference, 'id' | 'revision'>): Promise<void>;
  dispose(): void;
};

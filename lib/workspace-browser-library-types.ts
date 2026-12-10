import type {WorkspaceMoodboard} from './browser-workspace-moodboard';
import type {WorkspaceBrowserProject, WorkspaceBrowserDeletePreview, WorkspaceBrowserDeleteStatus, WorkspaceBrowserDeleteRecovery} from './workspace-browser-types';
export const WORKSPACE_BROWSER_TEMPLATES = {
 film: ['brief','moodboards','references','storyboards','production','delivery'],
 commercial: ['brief','moodboards','references','production','delivery'],
 education: ['brief','moodboards','research','assignments','delivery'],
} as const;
export type WorkspaceBrowserTemplate = keyof typeof WORKSPACE_BROWSER_TEMPLATES;
export type WorkspaceLibraryFolder = {id:string; name:string; parentId:string|null; revision:number; systemKey:string|null; tool:string|null; templateKey:string|null; usesSystemLabel:boolean; usesToolLabel:boolean};
export type WorkspaceLibraryFile = {id:string; title:string; kind:'moodboard'|'image'|'file'; folderId:string; revision:number; versionId:string; mime:string; size:number; modifiedAt:string; canEdit:boolean; canDelete:boolean};
export type WorkspaceLibraryListing = {project:WorkspaceBrowserProject; folders:WorkspaceLibraryFolder[]; files:WorkspaceLibraryFile[]; nextCursor:string|null; counts:{files:number;moodboards:number;images:number}};
export type WorkspaceMoodboardReceipt = Readonly<{kind:'workspace-moodboard-receipt'}>;
export type WorkspaceMoodboardOpen = {document:WorkspaceMoodboard; receipt:WorkspaceMoodboardReceipt; file:WorkspaceLibraryFile; reused?:boolean};
export type WorkspaceBrowserLibraryClient = {
 list(project:WorkspaceBrowserProject,options?:{folderId?:string;cursor?:string;search?:string}):Promise<WorkspaceLibraryListing>;
 createFolder(project:WorkspaceBrowserProject,input:{parentId:string|null;name:string}):Promise<WorkspaceLibraryFolder>;
 applyTemplate(project:WorkspaceBrowserProject,template:WorkspaceBrowserTemplate,labels:Record<string,string>):Promise<WorkspaceLibraryListing>;
 createMoodboard(project:WorkspaceBrowserProject,folder:WorkspaceLibraryFolder,document:WorkspaceMoodboard,options?:{resume?:boolean}):Promise<WorkspaceMoodboardOpen>;
 openMoodboard(project:WorkspaceBrowserProject,file:WorkspaceLibraryFile):Promise<WorkspaceMoodboardOpen>;
 saveMoodboard(receipt:WorkspaceMoodboardReceipt,document:WorkspaceMoodboard,options?:{resume?:boolean}):Promise<WorkspaceMoodboardOpen>;
 assertReceiptCurrent(receipt:WorkspaceMoodboardReceipt):Promise<void>;
 uploadFile(project:WorkspaceBrowserProject,folder:WorkspaceLibraryFolder,file:File,options?:{resume?:boolean}):Promise<WorkspaceLibraryFile>;
 uploadImage(project:WorkspaceBrowserProject,folder:WorkspaceLibraryFolder,file:File,options?:{resume?:boolean}):Promise<WorkspaceLibraryFile>;
 readMedia(project:WorkspaceBrowserProject,id:string):Promise<{bytes:Uint8Array;name:string;mime:string}>;
 downloadFile(project:WorkspaceBrowserProject,file:WorkspaceLibraryFile):Promise<{bytes:Uint8Array;name:string;mime:string}>;
 imageSource(project:WorkspaceBrowserProject,assetId:string):string;
 previewDelete(project:WorkspaceBrowserProject,file:WorkspaceLibraryFile):Promise<WorkspaceBrowserDeletePreview>;
 confirmDelete(preview:WorkspaceBrowserDeletePreview):Promise<WorkspaceBrowserDeleteStatus>;
 deleteStatus(recovery:WorkspaceBrowserDeleteRecovery):Promise<WorkspaceBrowserDeleteStatus>;
 dispose():void;
};

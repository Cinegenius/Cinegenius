/** Tools have document-scoped authority. Storage bindings stay inside transports. */
export type ToolDocumentTool='moodboard'|'plans'|'shotmaker'|'continuity';
export type ToolDocumentRole='owner'|'editor'|'viewer';
export type ToolDocumentFile={id:string;versionId:string;revision:number;modifiedAt:string};
export type ToolDocument={id:string;tool:ToolDocumentTool;title:string;revision:number;role:ToolDocumentRole;state:'draft'|'ready';file:ToolDocumentFile|null;canEdit:boolean;canInvite:boolean};
export type ToolDocumentInvitation={documentId:string;tool:ToolDocumentTool;title:string;revision:number;role:'editor'|'viewer'};
export type ToolDocumentAccount={userId:string;name:string;href:string;image:string|null};
export type ToolDocumentMember={userId:string;role:ToolDocumentRole;status:'active'|'invited';profile:{name:string;href:string;image:string|null}|null};
export type ToolDocumentListing={documents:ToolDocument[];invitations:ToolDocumentInvitation[];nextCursor:string|null};
export type ToolDocumentMembers={document:ToolDocument;members:ToolDocumentMember[]};
/** PRIVATE: never render or persist credentials or equate local/native IDs. */
export type ToolDocumentTransferContext={teamId:string;teamRevision:number;folderId:string;folderRevision:number;fileId:string|null;versionId:string|null;revision:number|null};
export type ToolDocumentOpen={document:ToolDocument;transferContext:ToolDocumentTransferContext};
export type ToolDocumentMemberAction={action:'invite'|'set_role';userId:string;role:'editor'|'viewer'}|{action:'remove';userId:string}|{action:'accept'|'decline'|'leave'};

import type {WorkspaceEnvelope} from './browser-workspace-document';
export type WorkspaceHistory = {past: WorkspaceEnvelope[]; present: WorkspaceEnvelope; future: WorkspaceEnvelope[]};
export function workspaceHistory(initial: WorkspaceEnvelope): WorkspaceHistory {return {past: [], present: initial, future: []};}
export function changeWorkspaceHistory(history: WorkspaceHistory, next: WorkspaceEnvelope): WorkspaceHistory {
  if(next===history.present)return history;
  // Mutators copy only changed branches: embedded original strings are shared,
  // not decoded/re-encoded into twenty independent image buffers.
  return {past:[...history.past.slice(-19),history.present],present:next,future:[]};
}
export function undoWorkspaceHistory(history: WorkspaceHistory): WorkspaceHistory {
  const previous=history.past.at(-1);return previous?{past:history.past.slice(0,-1),present:previous,future:[history.present,...history.future].slice(0,20)}:history;
}
export function redoWorkspaceHistory(history: WorkspaceHistory): WorkspaceHistory {
  const next=history.future[0];return next?{past:[...history.past.slice(-19),history.present],present:next,future:history.future.slice(1)}:history;
}

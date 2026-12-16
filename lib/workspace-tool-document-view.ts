import {WORK_TOOL_IDS,type WorkToolID} from './native-work-presentation';
export type ToolDocumentRoute={tool:WorkToolID|null;documentId:string|null;invalid:boolean};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function isLegacyWorkSurface(params:URLSearchParams,nativeReader:boolean,presentation:boolean):boolean{
 if(nativeReader&&!presentation)return true;
 if(presentation)return false;
 return ['project','team','folder','file','kind','section'].some(k=>params.has(k))||params.has('view')&&!['tools'].includes(params.get('view')!);
}
export function readToolDocumentRoute(params:URLSearchParams,lockedTool:WorkToolID|null=null):ToolDocumentRoute{
 const keys=[...params.keys()],allowed=['view','surface','tool','document'],raw=params.get('tool'),documentId=params.get('document');
 const tool=raw&&WORK_TOOL_IDS.includes(raw as WorkToolID)?raw as WorkToolID:lockedTool;
 const invalid=keys.some(k=>!allowed.includes(k)||params.getAll(k).length!==1)||params.has('view')&&params.get('view')!=='tools'||params.has('surface')&&params.get('surface')!=='tools'||raw!==null&&!WORK_TOOL_IDS.includes(raw as WorkToolID)||!!lockedTool&&!!raw&&raw!==lockedTool||documentId!==null&&(!uuid.test(documentId)||!tool);
 return{tool:lockedTool??tool,documentId:invalid?null:documentId,invalid};
}
export function toolDocumentHref(tool:WorkToolID|null,documentId:string|null=null):string{
 const q=new URLSearchParams({view:'tools',surface:'tools'});if(tool)q.set('tool',tool);if(documentId)q.set('document',documentId);return'/work?'+q;
}

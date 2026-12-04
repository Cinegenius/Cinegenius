import 'server-only';
import {TeamFileError,teamFileCaller,teamFileFailure} from './work-team-file-api';

/** A separate rollout gate, in addition to the existing team-files gate. */
export function requireTeamDocuments() {
 if(process.env.WORK_TEAM_DOCUMENTS_ENABLED!=='true')throw new TeamFileError();
}
export async function teamDocumentCaller(request:Request,mutation=false) {
 try{requireTeamDocuments();}catch(error){return teamFileFailure(error);}
 return teamFileCaller(request,mutation);
}

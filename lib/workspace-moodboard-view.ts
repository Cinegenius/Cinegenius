import type {WorkspaceMoodboard,WorkspaceMoodboardCard} from './browser-workspace-moodboard';

/** UUID references are case insensitive; preserve original document spelling. */
export function groupWorkspaceMoodboard(board:WorkspaceMoodboard,ungrouped:string){
  const ids=new Set((board.groups??[]).map(group=>group.id.toLowerCase()));
  const cards=new Map<string,WorkspaceMoodboardCard[]>();
  for(const card of board.cards){
    const key=card.groupId&&ids.has(card.groupId.toLowerCase())?card.groupId.toLowerCase():'ungrouped';
    const values=cards.get(key)??[];values.push(card);cards.set(key,values);
  }
  return [...(board.groups??[]).map(group=>({...group,cards:cards.get(group.id.toLowerCase())??[]})),{id:'ungrouped',title:ungrouped,cards:cards.get('ungrouped')??[]}];
}

export function workspaceBoardGroupSelection(board:WorkspaceMoodboard,card:WorkspaceMoodboardCard){
  return board.groups?.find(group=>group.id.toLowerCase()===card.groupId?.toLowerCase())?.id??'';
}

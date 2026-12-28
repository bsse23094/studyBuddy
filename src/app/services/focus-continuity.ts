export const FOCUS_DRAFT_KEY = 'studybuddy_focus_draft_v1';
export const FOCUS_HISTORY_KEY = 'focusSessions';

export interface FocusDraft {
  version: 1;
  id: string;
  topic: string;
  duration: number;
  startedAt: number;
  status: 'running' | 'paused' | 'completed';
  remainingMs: number;
  deadline: number | null;
  finishedAt?: number;
  clockStyle: string;
  color: string;
  subtopics: string[];
  selectedSubtopics: string[];
}
export type FocusRead = {kind:'empty'; raw:null} | {kind:'invalid'; raw:string|null} | {kind:'ready'; raw:string; draft:FocusDraft};
const styles = ['digital','circular','minimal','flip'];
const timestamp = (n: unknown): n is number => typeof n==='number' && Number.isFinite(n) && n>=0 && n<=8640000000000000;
const strings = (v:unknown): v is string[] => Array.isArray(v) && v.every(x=>typeof x==='string');
export function validFocus(d:any): d is FocusDraft {
  return !!d && d.version===1 && typeof d.id==='string' && !!d.id && typeof d.topic==='string' && !!d.topic.trim() &&
    Number.isInteger(d.duration) && d.duration>=1 && d.duration<=240 && timestamp(d.startedAt) &&
    Number.isFinite(d.remainingMs) && d.remainingMs>=0 && d.remainingMs<=d.duration*60000 &&
    styles.includes(d.clockStyle) && /^#[0-9a-f]{6}$/i.test(d.color) && strings(d.subtopics) && strings(d.selectedSubtopics) &&
    d.selectedSubtopics.every((s:string)=>d.subtopics.includes(s)) &&
    (d.status==='running' && timestamp(d.deadline) && d.deadline>=d.startedAt && d.remainingMs>0 && d.finishedAt===undefined ||
     d.status==='paused' && d.deadline===null && d.remainingMs>0 && d.finishedAt===undefined ||
     d.status==='completed' && d.deadline===null && d.remainingMs===0 && timestamp(d.finishedAt) && d.finishedAt>=d.startedAt);
}
export function readFocus(storage: Storage=localStorage): FocusRead {
  let raw:string|null=null;
  try {
    raw=storage.getItem(FOCUS_DRAFT_KEY);
    if(raw===null)return {kind:'empty',raw};
    const draft=JSON.parse(raw);
    return validFocus(draft)?{kind:'ready',raw,draft}:{kind:'invalid',raw};
  } catch { return {kind:'invalid',raw}; }
}
export function writeFocus(draft:FocusDraft,expected:string|null,storage:Storage=localStorage):string {
  if(!validFocus(draft))throw new Error('Invalid focus session');
  if(storage.getItem(FOCUS_DRAFT_KEY)!==expected)throw new Error('Focus timer changed in another tab. Reload to recover the saved version.');
  const raw=JSON.stringify(draft);storage.setItem(FOCUS_DRAFT_KEY,raw);return raw;
}
export function clearFocus(expected:string|null,storage:Storage=localStorage):void {
  if(storage.getItem(FOCUS_DRAFT_KEY)!==expected)throw new Error('Focus timer changed in another tab. Reload to recover the saved version.');
  storage.removeItem(FOCUS_DRAFT_KEY);
}
export function remainingFocus(d:FocusDraft, now=Date.now()):number {
  return d.status==='running' ? Math.min(d.remainingMs,Math.max(0,d.deadline!-now)) : d.remainingMs;
}
export function settleFocus(d:FocusDraft,now=Date.now()):FocusDraft {
  return d.status==='running' && remainingFocus(d,now)===0
    ? {...d,status:'completed',remainingMs:0,finishedAt:d.deadline!,deadline:null}:d;
}
export function pauseFocus(d:FocusDraft,now=Date.now()):FocusDraft {
  const settled=settleFocus(d,now);
  return settled.status==='running'?{...settled,status:'paused',remainingMs:remainingFocus(settled,now),deadline:null}:settled;
}
export function resumeFocus(d:FocusDraft,now=Date.now()):FocusDraft {
  return d.status==='paused'?{...d,status:'running',deadline:now+d.remainingMs}:d;
}
export function appendFocus(d:FocusDraft,storage:Storage=localStorage):void {
  if(!validFocus(d)||d.status!=='completed')throw new Error('Complete the timer before logging study time.');
  const history=JSON.parse(storage.getItem(FOCUS_HISTORY_KEY)||'[]');
  if(!Array.isArray(history)||history.some(s=>!s||typeof s!=='object'||Array.isArray(s)))throw new Error('Focus history is unreadable. Existing data was not overwritten.');
  const record={id:d.id,topic:d.topic,duration:d.duration,subtopics:d.selectedSubtopics,startTime:new Date(d.startedAt).toISOString(),endTime:new Date(d.finishedAt!).toISOString(),completed:true};
  const old=history.find(s=>s.id===d.id);
  if(old){
    if(Object.keys(record).some(k=>JSON.stringify(old[k])!==JSON.stringify((record as any)[k])))throw new Error('This session is already logged with different details.');
    return;
  }
  storage.setItem(FOCUS_HISTORY_KEY,JSON.stringify([...history,record]));
}

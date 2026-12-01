import {restoreSchema} from '@/lib/archiveSchema';
import {restoreSession} from '@/lib/sessionStore';
import {apiConfigError,getAiConfig} from '@/lib/config';
import {errorJson,readJson,sessionJson} from '@/lib/http';
export async function POST(req:Request){
 const parsed=restoreSchema.safeParse(await readJson(req));if(!parsed.success)return errorJson('저장된 회의 형식을 확인할 수 없어요.',400);
 const cfg=getAiConfig(),error=apiConfigError(cfg);if(error)return errorJson(error,503);
 const p=parsed.data;if(p.mockMode!==(cfg.mode==='mock'))return errorJson('LIVE와 MOCK 기록은 서로 이어갈 수 없어요.',400);
 return sessionJson(restoreSession(p.config,p.messages,p.mockMode,p.feedback),{},201);
}

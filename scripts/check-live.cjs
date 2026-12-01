// Never prints credentials or response body. Node 22 recommended.
const fs = require('node:fs');
(async()=>{
 if(!fs.existsSync('.env.local')) throw new Error('CONFIG_MISSING: V7의 .env.local 파일을 복사하세요.');
 // Match Node/Next precedence: shell variables override dotenv file.
 process.loadEnvFile('.env.local');
 if(process.env.AI_MODE?.trim().toLowerCase()==='mock') throw new Error('CONFIG_MODE: AI_MODE=live로 설정하세요.');
 if(process.env.AI_PROVIDER?.trim().toLowerCase()!=='openai') throw new Error('CONFIG_PROVIDER: AI_PROVIDER=openai로 설정하세요.');
 const key=process.env.OPENAI_API_KEY?.trim()||'';
 if(!key.startsWith('sk-')||key.length<20||!/^[\x21-\x7e]+$/.test(key)||/placeholder|your[_-]?api|example|dummy/i.test(key)) throw new Error('CONFIG_KEY: API 키가 비어 있거나 예시 문구/잘못된 문자입니다.');
 const model=process.env.OPENAI_MODEL?.trim()||'gpt-4.1-mini';
 let res;
 try {res=await fetch('https://api.openai.com/v1/models/'+encodeURIComponent(model),{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(20000)});}catch(e){throw new Error(e?.name==='TimeoutError'?'TIMEOUT: 연결 시간 초과':'NETWORK: OpenAI 연결 실패');}
 if(!res.ok) throw new Error('HTTP '+res.status+' : '+({401:'API 키 인증 실패',403:'프로젝트 권한 확인',404:'모델 접근 권한 확인',429:'요청 제한'}[res.status]||'API 연결 실패'));
 console.log('HTTP 200 | LIVE 설정 및 모델 접근 확인 완료');
 console.log('다음 명령: npm run dev');
})().catch(e=>{console.error(e.message);process.exitCode=1;});

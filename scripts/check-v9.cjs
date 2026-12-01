const assert=require('node:assert/strict');const path=require('node:path');const fs=require('node:fs');const root=path.resolve(__dirname,'..');const ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {cleanArgument,claimRepeated,roleAssignment,discoveredAlternatives,recentQuestions,supportedAgreements}=require(root+'/lib/argumentLedger.ts');
const {createSession,commitAiTurn,tryAcquireTurnLock,releaseTurnLock,addUserMessage,resumeSession}=require(root+'/lib/sessionStore.ts');
const {generateStatement,generateConclusion}=require(root+'/lib/aiClient.ts');
const {mockConclusion}=require(root+'/lib/mockProvider.ts');const {buildTurnPrompt}=require(root+'/lib/promptBuilder.ts');
const {conclusionText}=require(root+'/lib/conclusionText.ts');
const ids=['critic_t','analyst_t','realist_t','fortune_teller'];
const note={claim:'한 학기만 쉬면서 결과물 검증',option:'한 학기 휴학',positionKind:'conditional',targetQuote:'1년은 부담이 커',alternative:'한 학기만 쉬면서',question:'복학 시기는 언제야?'};
const delivery={move:'alternative',mood:'thoughtful',position:'한 학기 제안',ready:false,issue:'alternative',issueDetail:'기간 조정',argument:note};
const a={id:'m1',type:'ai',speakerId:'critic_t',content:'1년은 부담이 커. 비용부터 봐야 해.',turnIndex:1,createdAt:1,replyToMessageId:null,delivery:{...delivery,argument:{...note,claim:'1년 휴학의 비용이 크다',alternative:'',question:''}}};
const b={id:'m2',type:'ai',speakerId:'realist_t',content:'한 학기만 쉬면서 검증하자. 복학 시기는 언제야?',turnIndex:2,createdAt:2,replyToMessageId:'m1',delivery};
const ft={...b,id:'m3',speakerId:'fortune_teller'};const a2={...a,id:'m4'};
assert.equal(cleanArgument(note,b.content,[a],'realist_t','m1').targetQuote,note.targetQuote);
assert.equal(cleanArgument({...note,targetQuote:'없는 문장',alternative:'만들어낸 선택',question:'없는 질문?'},b.content,[a],'realist_t','m1').targetQuote,'');
assert.equal(cleanArgument({...note,alternative:'만들어낸 선택'},b.content,[a],'realist_t','m1').alternative,'');
assert.equal(cleanArgument(note,b.content,[a],'realist_t','m1',[note.alternative]).alternative,'');
assert.equal(cleanArgument(note,b.content,[a],'fortune_teller','m1').positionKind,'symbolic');
assert(claimRepeated(a.delivery.argument.claim,[a]));assert(!claimRepeated(note.claim,[a]));
assert.notEqual(roleAssignment([],'analyst_t'),roleAssignment([{...a,speakerId:'analyst_t'}],'analyst_t'));
assert.equal(discoveredAlternatives([b,ft,{...b,id:'m5'}]).length,1);
assert.equal(recentQuestions([b,{id:'u',type:'user',content:'답변'}]).length,0);
assert.equal(supportedAgreements([{text:'테스트',messageIds:['m1','m4']},{text:'루나 제외',messageIds:['m1','m3']},{text:'유효한 근거',messageIds:['m1','m2']}],[a,b,ft,a2]).length,1);
console.log('PASS V9 ledger: excerpts, repeat claims, independent tasks, alternatives, question reset, distinct non-symbolic speakers');
(async()=>{
process.env.AI_MODE='live';process.env.AI_PROVIDER='openai';process.env.OPENAI_API_KEY='sk-test-fixture-1234567890';
const s=createSession({concern:'학교와 프로젝트 병행 고민',options:['1년 휴학','병행'],priorities:'성장',constraints:'생활비 6개월',deadline:null,participants:ids,turnMode:'random',maxTurns:14,birthInfo:null},false);s.messages=[a,b,ft];s.completedTurns=3;
const independent=buildTurnPrompt(s,'analyst_t');assert(independent.user.includes('V12 독립 초기 판단'));assert(!independent.user.includes('1년 휴학의 비용이 크다'));s.messages.push({...a,id:'m6',speakerId:'analyst_t',content:'팀 역량에 따라 다를 수 있어.',delivery:{...a.delivery,argument:{...a.delivery.argument,claim:'팀 역량에 따라 달라질 수 있다'}}});s.completedTurns=4;const prompt=buildTurnPrompt(s,'analyst_t');assert(prompt.user.includes('V9 독립 검증 과제'));assert(prompt.user.includes('1년 휴학의 비용이 크다'));
let attempts=0,review=0;
global.fetch=async(url,init)=>{const body=JSON.parse(init.body);assert.equal(body.store,false);const f=body.tools[0].function;let out;
if(f.name==='submit_statement'){attempts++;assert(f.parameters.properties.delivery.properties.argument);if(attempts===1)out={speakerId:'analyst_t',message:'학교 일정부터 봐야 해. 팀의 결과물도 확인하자.',replyToMessageId:'m1',delivery:{...delivery,move:'challenge',argument:{...note,claim:'팀의 결과물 검토',targetQuote:'없는 문장',alternative:'',question:''}}};else{assert(body.messages[1].content.includes('재작성 지침'));out={speakerId:'analyst_t',message:'팩트야, 1년은 길지만 팀의 결과물을 한 달 안에 검증할 수도 있잖아.',replyToMessageId:'m1',delivery:{...delivery,move:'challenge',argument:{...note,claim:'한 달 내 팀 결과물 검증 가능성',targetQuote:'1년은 부담이 커',alternative:'',question:''}}};}}
else {assert(f.parameters.properties.agreementEvidence);if(body.messages[1].content.includes('[검토할 초안'))review++;out={...mockConclusion(s),recommendedOption:'병행',recommendation:'병행',optionAnalysis:[{option:'병행',pros:['졸업 일정'],risks:['시간 부족']}],agreements:['과장된 합의'],agreementEvidence:[{text:'혼자 주장한 내용',messageIds:['m1']},{text:'비점술가 두 명 근거',messageIds:['m1','m2']},{text:'루나 근거',messageIds:['m1','m3']}],neededInfo:['학교 일정은?'],tentative:true};}
return new Response(JSON.stringify({choices:[{message:{tool_calls:[{type:'function',function:{name:f.name,arguments:JSON.stringify(out)}}]}}]}));};
const result=await generateStatement(s,'analyst_t');assert(result.ok);assert.equal(attempts,2);assert.equal(result.data.delivery.move,'challenge');assert.equal(result.data.delivery.argument.targetQuote,'1년은 부담이 커');
const c=await generateConclusion(s);assert(c.ok);assert.equal(review,1);assert.deepEqual(c.data.agreements,[]); /* V10 drops legacy evidence without literal quotes. */ assert(!conclusionText({...c.data,createdAt:1}).includes('m1'));console.log('PASS mocked OpenAI: bad quote retry, new tool schema, separate conclusion review, unsupported consensus removed');
})().catch(e=>{console.error(e);process.exitCode=1;});

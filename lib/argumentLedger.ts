import type { AiMessage, ConversationMessage, PersonaId } from './types';
import { PERSONAS } from './personas';
import { normalized, isRepeated } from './debateQuality';
export const POSITION_LABEL = {favor:'선호',oppose:'반대',conditional:'조건부',undecided:'판단 보류',symbolic:'상징적 관점'} as const;
export type PositionKind = keyof typeof POSITION_LABEL;
export interface ArgumentNote {
  repeated?: boolean; // 서버의 표면 유사도 신호, 의미 판단은 아님
  claim: string; // 실제로 추가한 핵심 주장, 숫자/조건을 보존
  option: string; // 입장의 대상, 없으면 빈 문자열
  positionKind: PositionKind;
  targetQuote: string; // 실제 상대 발언에서 인용한 짧은 구절
  alternative: string; // 실제 발언에 포함된 새로운 선택지, 없으면 빈 문자열
  question: string; // 실제 발언에 포함된 결정에 필요한 질문, 없으면 빈 문자열
}
export interface AgreementEvidence { text: string; messageIds: string[]; quotes?: {messageId:string;quote:string}[] }
export const ROLE_ASSIGNMENTS:Record<PersonaId,string[]> = {
  critic_t:['가장 취약한 전제 하나에 반례를 들어, 어떤 조건이면 그 선택을 반대하는지 말해. 해결책까지 대신 제시하지 않아도 돼.','앞서 다룬 위험 말고 실패 경로 하나를 검증해. 비용을 실제로 누가 부담하는지, 중단 시 손실 또는 확인되지 않은 전제 중 하나를 고르고 통과 조건을 제시해.','옹호가의 가장 강한 근거를 검증하고 위험이 해결됐다면 인정해.'],
  empath_f:['추상적인 감정 대신 실제로 벌어질 수 있는 관계 상황 하나를 조건부로 말해.','코코가 이미 언급한 감정이나 관계 부담은 반복하지 말고, 다른 사람의 기대나 갈등 상황 하나와 예방 방법을 말해.','모모의 주장과 충돌하는 구체적 관계 상황을 검토해.'],
  analyst_t:['선호할 이유를 하나 선택하고 해당 고민에서 어떤 이익이 있을지 구체적으로 변호해. 위험 나열은 팩트에게 맡겨.','고민에 맞는 실제 비교 기준, 필요한 사실, 실현 방법 중 하나를 제안해. 취업·관계 문제를 사업 실험처럼 다루지 마. 자금 부족이나 복귀 계획만 다시 말하지 마.','팩트가 제기한 위험을 낮출 실질적인 실행 방법 또는 도전의 기회 손실을 구체적으로 검증해.'],
  optimist_f:['안전한 선택만 했을 때 놓칠 수 있는 기회 하나를 사용자의 욕구와 연결해. 성공 보장은 금지.','추가 정보 중 사용자가 이미 가진 강점을 하나 활용해 구체적인 기회를 보여줘. 막연한 응원 대신 어떤 선택이 그 기회를 살리는지 말해.','코코가 걱정하는 조건을 인정하되 자율성과 후회의 다른 측면을 대변해.'],
  realist_t:['두 선택의 기간·범위·순서·되돌릴 가능성 중 하나를 바꾼 실질적인 제3안을 검토해. 단순 안전망 추가나 이름 바꾸기는 제3안이 아냐.','최신 사용자 조건을 활용해 아직 없던 선택지를 구체적으로 제안해. 예산이나 일정 조정, 조건 협의, 다른 경로 등 상황에 맞는 방식. 시험 운영은 실제로 가능할 때만. 새 대안이 부적절하면 기존 대안의 판별 기준을 추가해.','서로 다른 대안을 하나의 비교 기준으로 검증하고 어느 조건에 어느 쪽이 유리한지 말해.'],
  idealist_f:['안정과 자율 등 충돌하는 가치 중 실제로 어떤 기준이 선택을 가르는지 말해.','이미 나온 감정 부담을 되풀이하지 말고, 두 가치 사이에서 결정이 달라질 구체적 질문 하나 또는 타협 기준을 말해.','사용자가 직접 선택할 수 있는 우선순위 기준을 제시해.'],
  fortune_teller:['친구처럼 짧고 장난기 있는 관점 하나만. 비유 없이 말해도 돼. 예언이나 성공 보장은 하지 마.','첫 발언과 다른 상징적 관점이나 생각거리 하나만, 쉬운 일상어 한 문장. 다른 캐릭터의 계획을 반복하지 마.','이미 말한 비유와 질문은 다시 쓰지 마.']
};
export function roleAssignment(messages:ConversationMessage[], speaker:PersonaId):string {
  const count=messages.filter(m=>m.type==='ai'&&m.speakerId===speaker).length;
  return ROLE_ASSIGNMENTS[speaker][Math.min(count,2)];
}
export function argumentMessages(messages:ConversationMessage[]):AiMessage[] {
  return messages.filter((m):m is AiMessage=>m.type==='ai'&&m.speakerId!=='fortune_teller');
}
export function argumentLedger(messages:ConversationMessage[]):string {
  return argumentMessages(messages).map(m=>`[${m.id}] ${PERSONAS[m.speakerId].name}: ${m.delivery?.argument?.claim||m.delivery?.position||m.content}${m.delivery?.argument?.alternative?' / 새 대안: '+m.delivery.argument.alternative:''}`).join('\n');
}
export function claimRepeated(claim:string,messages:ConversationMessage[]):boolean {
  if(normalized(claim).length<8)return false;
  return isRepeated(claim,argumentMessages(messages).map(m=>({...m,content:m.delivery?.argument?.claim||m.delivery?.position||m.content}))) || argumentMessages(messages).some(m=>similarClaim(claim,m.delivery?.argument?.claim||m.content));
}
// Conservative surface-level paraphrase signal, not semantic entailment. Do not block new numbers or negations.
export function similarClaim(a:string,b:string):boolean {
 const x=normalized(a),y=normalized(b); if(Math.min(x.length,y.length)<16)return false;
 const numbers=(v:string)=>v.match(/\d+(?:[.,]\d+)?/g)?.join(',')||'';
 if(numbers(a)!==numbers(b))return false;
 const neg=(v:string)=>/않|아니|없|반대|못|금지/.test(v);if(neg(a)!==neg(b))return false;
 const grams=(v:string)=>new Set(Array.from({length:v.length-2},(_,i)=>v.slice(i,i+3)));
 const gx=grams(x),gy=grams(y);let n=0;for(const g of gx)if(gy.has(g))n++;
 return 2*n/(gx.size+gy.size)>=.62;
}
export function quoteIn(text:string, quote:string):boolean { const q=normalized(quote);return q.length>=4&&normalized(text).includes(q); }
export function cleanArgument(note:ArgumentNote, message:string, messages:ConversationMessage[], speaker:PersonaId,reply:string|null,originalOptions:string[]=[]):ArgumentNote {
  const result={...note};
  const target=messages.find(m=>m.id===reply);
  if(!target || (target.type!=='ai'&&target.type!=='user') || (target.type==='ai'&&(target.speakerId===speaker||target.speakerId==='fortune_teller')) || !quoteIn(target.content,result.targetQuote))result.targetQuote='';
  // Only display literal excerpts that actually appeared in the conversation.
  if(speaker==='fortune_teller'){result.positionKind='symbolic';result.option='';result.alternative='';result.question='';}
  else {
    if(result.positionKind==='symbolic')result.positionKind='undecided';
    if(proceduralAlternative(result.alternative)||!quoteIn(message,result.alternative)||originalOptions.some(o=>normalized(o)===normalized(result.alternative))||argumentMessages(messages).some(m=>quoteIn(m.content,result.alternative)))result.alternative='';
    if(!quoteIn(message,result.question)||!/[?？]$/.test(result.question.trim()))result.question='';
  }
  return result;
}
/** Suppress clearly procedural suggestions from the separate choice list. */
export function proceduralAlternative(text:string):boolean {
 if(/^(?:스타트업\s*)?입사\s*전.{0,60}(?:협상|협의|체험|확인|문의)|^(?:연봉|급여|근무\s*조건).{0,25}(?:협상|협의|확인|문의)|^(?:실패|성과).{0,12}(?:기준|지표).{0,12}(?:설정|정하기|마련)|^(?:학교|행정실).{0,25}(?:문의|확인)/.test(text.trim())&&!/대신|전환|조건부로.{0,8}(?:입사|취업)|한 학기|[0-9]+개월.{0,5}휴학/.test(text))return true;
 if(/대화.{0,25}(?:중단|멈추|신호|규칙|룰)|(?:복학|휴학).{0,12}(?:절차|요건|시기).{0,15}(?:확인|문의)|(?:업무|근무|연봉).{0,10}조건.{0,8}(?:확인|문의)|부모님.{0,12}(?:설득|대화)|감정.{0,8}(?:정리|기록|일기)/.test(text) && !/대신|전환|한 학기|[0-9]+개월.{0,5}휴학|거리 두|연락.{0,5}줄/.test(text))return true;
 return /일기|메모|기록|질문|물어보|연습|체크리스트|계획을 세|계획 작성|점검표|목표 설정/.test(text) && !/휴학|복학|퇴사|이직|입사|학점|거리 두|연락을 줄|계약|병행|구매|전환|대신/.test(text);
}
export function discoveredAlternatives(messages:ConversationMessage[]) {
  const seen=new Set<string>();
  return argumentMessages(messages).flatMap(m=>{const text=m.delivery?.argument?.alternative;if(!text||seen.has(normalized(text)))return [];seen.add(normalized(text));return [{text,speakerId:m.speakerId,id:m.id}];});
}
export function recentQuestions(messages:ConversationMessage[]) {
  const boundary=messages.findLastIndex(m=>m.type==='user'||m.type==='moderator');
  return argumentMessages(messages.slice(boundary+1)).flatMap(m=>m.delivery?.argument?.question?[{text:m.delivery.argument.question,speakerId:m.speakerId,id:m.id}]:[]).slice(-3);
}
/** Model-written source labels do not belong in the agreement itself. */
export function cleanAgreementText(text:string):string {
 const names='팩트|코코|로직|모모|밸런|온유|루나';
 return text.replace(/\([^()]*\bm\d+\b[^()]*\)/gi,'').replace(new RegExp(`\\((?:${names})(?:[^()]*(?:발언|동의|지지)|[·,\\s]*(?:${names})+)*\\)`,'g'),'').replace(new RegExp(`(${names})(?:\\s+\\1)+`,'g'),'$1').replace(/\s{2,}/g,' ').trim();
}
/** Structural support check only. Semantic agreement is reviewed by the model. */
export function supportedAgreements(evidence:AgreementEvidence[],messages:ConversationMessage[]):string[] {
  const ai=argumentMessages(messages);
  return evidence.flatMap(e=>{
    const sources=ai.filter(m=>e.messageIds.includes(m.id));
    const names=[...new Set(sources.map(m=>`${PERSONAS[m.speakerId].name} #${m.turnIndex}`))];
    const text=cleanAgreementText(e.text);
    return new Set(sources.map(m => m.speakerId)).size >= 2 && text ?[`${text} (${names.join('·')})`]:[];
  }).filter((s,i,a)=>a.indexOf(s)===i).slice(0,6);
}
export function currentPositions(messages:ConversationMessage[],participants:PersonaId[]) {
  return participants.map(id=>({id,last:messages.findLast((m):m is AiMessage=>m.type==='ai'&&m.speakerId===id)}));
}

/** Require literal supporting excerpts from two distinct non-symbolic speakers. The review model checks meaning separately. */
export function verifiedAgreements(evidence:AgreementEvidence[],messages:ConversationMessage[]):AgreementEvidence[] {
 const ai=argumentMessages(messages);
 // Reject unrelated excerpts conservatively before trusting the model's semantic review.
 const words=(t:string)=>t.normalize('NFKC').match(/[가-힣]{2,}|[a-zA-Z]{3,}|[0-9]+/g)??[];
 const stems=(t:string)=>new Set(words(t).flatMap(w=>Array.from({length:Math.max(1,w.length-1)},(_,i)=>w.slice(i,i+2))).filter(w=>w.length>=2&&!['하는','해야','있어','있다','것이','에서','으로','하고','하면','대한','필요','중요','해야','한다','수있'].includes(w)));
 const related=(claim:string,quote:string)=>{const a=stems(claim),b=stems(quote);let overlap=0;for(const x of a)if(b.has(x))overlap++;const nums=claim.match(/\d+(?:[.,]\d+)?\s*(?:개월|년|주|일|만원|만 원|%|원)/g)??[];if(nums.some(n=>!normalized(quote).includes(normalized(n))))return false;return overlap>=Math.min(a.size,Math.max(2,Math.ceil(a.size*.27)))&&overlap>0;};
 return evidence.flatMap(e=>{
   if(/[;；]|(?:\([^)]*발언[^)]*\)).{1,}\([^)]*발언[^)]*\)/.test(e.text))return [];
   const quotes=(e.quotes??[]).filter(q=>e.messageIds.includes(q.messageId)&&q.quote.trim().length>=8&&related(e.text,q.quote)&&ai.some(m=>m.id===q.messageId&&m.content.includes(q.quote.trim())));
   const sources=ai.filter(m=>quotes.some(q=>q.messageId===m.id));
   if(new Set(sources.map(m=>m.speakerId)).size<2)return [];
   return [{...e,messageIds:sources.map(m=>m.id),quotes}];
 }).slice(0,6);
}

/** Only use explicit contradictory positions on the same named choice as a conservative fallback. */
export function explicitDisagreements(messages:ConversationMessage[],options:string[]):string[] {
 const ai=argumentMessages(messages);
 const latest=[...new Map(ai.map(m=>[m.speakerId,m])).values()].filter(m=>m.delivery?.argument?.option&&['favor','oppose','conditional'].includes(m.delivery.argument.positionKind));
 const notes=latest.flatMap(m=>m.delivery?.argument?.option?[{name:PERSONAS[m.speakerId].name,note:m.delivery.argument}]:[]);
 const match=(v:string)=>options.find(o=>{const a=normalized(o),b=normalized(v);return a.length>=2&&b.length>=2&&(a===b||(Math.min(a.length,b.length)>=4&&(a.includes(b)||b.includes(a))));});
 const output:string[]=[];
 const phr=(name:string,kind:PositionKind,option:string)=>`${name}의 입장: ${option} ${kind==='favor'?'선호':kind==='oppose'?'반대':'조건부 검토'}`;
 for(let i=0;i<notes.length;i++)for(let j=i+1;j<notes.length;j++){
  const a=notes[i],b=notes[j],x=normalized(a.note.option),y=normalized(b.note.option);
  if(x===y&&x.length>=2&&((a.note.positionKind==='favor'&&b.note.positionKind==='oppose')||(a.note.positionKind==='oppose'&&b.note.positionKind==='favor')))output.push(`${a.name}의 ${a.note.option} ${POSITION_LABEL[a.note.positionKind]} 입장과 ${b.name}의 ${POSITION_LABEL[b.note.positionKind]} 입장이 남아 있어요.`);
  else if(x!==y&&a.note.positionKind==='favor'&&b.note.positionKind==='favor'&&match(a.note.option)&&match(b.note.option)&&match(a.note.option)!==match(b.note.option))output.push(`${phr(a.name,a.note.positionKind,a.note.option)} / ${phr(b.name,b.note.positionKind,b.note.option)}. 선택이 달라요.`);
  else if(/휴학/.test(x)&&/휴학/.test(y)){
   const months=(v:string)=>{const m=v.match(/(\d+)개월/);if(m)return +m[1];const year=v.match(/(\d+)년/);return year?+year[1]*12:/한학기|반년/.test(v)?6:null;};
   const am=months(x),bm=months(y);
   if(am!==null&&bm!==null&&am!==bm&&[a.note.positionKind,b.note.positionKind].every(k=>k==='favor'))output.push(`${phr(a.name,a.note.positionKind,`${am}개월 휴학`)} / ${phr(b.name,b.note.positionKind,`${bm}개월 휴학`)}. 기간과 조건에 차이가 있어요.`);
  }
 }
 return [...new Set(output)].slice(0,3);
}

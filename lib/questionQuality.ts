import type {ConversationMessage, SessionConfig} from './types';
import {normalized} from './debateQuality';
/** Narrow factual topics, not broad semantic equivalence. */
export function questionKey(text:string):string {
 if(/예산|책정액/.test(text)&&/얼마|어느\s*정도|규모|한도|알려|몇|인가|인가요/.test(text))return 'budget';
 if(/컵|대여/.test(text)&&/몇\s*개|수량|개수/.test(text))return 'cup-count';
 if(/축제|행사/.test(text)&&/기간|며칠|몇\s*일|언제/.test(text))return 'event-length';
 if(/연봉|실수령액|월급|급여/.test(text)&&/얼마|차이|각각|어떻게|알려|몇/.test(text))return 'salary';
 if(/서운|솔직|약속|친구/.test(text)&&/말해|말했|이야기|대화|얘기/.test(text)&&/적|전에|이미|봤|했어/.test(text))return 'previous-talk';
 if(/휴학|복학/.test(text)&&/한\s*학기|6\s*개월|반년/.test(text)&&/가능|제도|규정/.test(text))return 'one-semester';
 return normalized(text);
}
export function questionsIn(text:string):string[]{return (text.match(/[^.!?。！？\n]+[?？]/g)??[]).map(t=>t.trim()).filter(t=>t.length>=5);}
export function knownQuestionKeys(messages:ConversationMessage[]):Set<string>{const keys=new Set<string>();for(const m of messages){if(m.type==='ai'){for(const q of [...questionsIn(m.content),m.delivery?.argument?.question??''].filter(Boolean))keys.add(questionKey(q));}else if(m.type==='user'){for(const q of questionsIn(m.content))keys.add(questionKey(q));}}return keys;}
function equivalentQuestion(a: string, b: string): boolean {
 const x = questionKey(a), y = questionKey(b);
 if (x === y) return true;
 if (Math.min(x.length, y.length) < 12) return false;
 // Compare overlapping character trigrams, including endings and word order.
 const overlapping = (key: string) => new Set([...key].slice(2).map((_, i) => key.slice(i, i + 3)));
 const left = overlapping(x), right = overlapping(y);
 const common = [...left].filter(part => right.has(part)).length;
 return 2 * common / (left.size + right.size) >= .72;
}

export function repeatedQuestion(text:string,messages:ConversationMessage[]):boolean {
 if (knownQuestionKeys(messages).has(questionKey(text))) return true;
 return messages.some(m => m.type === 'ai' && [...questionsIn(m.content), m.delivery?.argument?.question ?? '']
  .some(candidate => equivalentQuestion(text, candidate)));
}

type QuestionContext = Pick<SessionConfig, 'concern' | 'constraints' | 'priorities'> & { messages: ConversationMessage[] };

export function answeredQuestion(text: string, context: QuestionContext): boolean {
 const facts = [context.concern, context.constraints, context.priorities];
 for (const m of context.messages) {
  if (m.type !== 'user' || m.interventionType === 'question') continue;
  const qa = /^Q\.\s*(.+)\nA\.\s*([\s\S]*)$/.exec(m.content);
  if (qa && qa[2].trim() && !/^(?:모르겠|아직\s*(?:몰라|미정)|잘\s*몰라|미정)/.test(qa[2].trim())) {
   if (equivalentQuestion(text, qa[1])) return true;
   facts.push(qa[2]);
  } else if (!qa) {
   facts.push(m.content);
  }
 }
 const statements = facts.flatMap(fact => fact.split(/\n|(?<=[.!。])\s+/)).filter(fact => !/[?？]/.test(fact)).join('\n');
 return questionKey(text) === 'budget'
  ? /예산[^\n.!?]{0,18}\d[\d,.]*\s*(?:만\s*원|천\s*원|원)/.test(statements)
  : questionKey(text) === 'cup-count'
   ? /(?:컵|대여)[^\n.!?]{0,22}\d[\d,]*\s*개|\d[\d,]*\s*개[^\n.!?]{0,10}(?:컵|대여)/.test(statements)
   : questionKey(text) === 'event-length'
    ? /(?:축제|행사)[^\n.!?]{0,20}\d+\s*(?:일간|일\s*동안|주간|박)/.test(statements)
    : false;
}

export function openQuestions(questions: string[], context: QuestionContext): string[] {
 const unique: string[] = [];
 for (const original of questions) {
  const compound = /(?:축제|행사).*(?:기간|며칠).*(?:수량|개수)|(?:수량|개수).*(?:축제|행사).*(?:기간|며칠)/.test(original) && /컵|대여/.test(original);
  const parts = compound ? ["축제는 며칠 동안 열리나요?", "대여 가능한 컵은 몇 개인가요?"] : [original];
  for (const question of parts) {
   if (!answeredQuestion(question, context) && !unique.some(previous => equivalentQuestion(question, previous))) unique.push(question);
  }
 }
 return unique.slice(0, 3);
}

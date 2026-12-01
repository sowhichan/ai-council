import type { IssueId } from './issueFocus';
import type { SessionConfig } from './types';
export type DecisionKind='employment'|'education'|'relationship'|'business'|'everyday'|'mixed';
type Profile={kind:DecisionKind;label:string;criteria:Record<IssueId,string>;guard:string};
const profiles:Record<DecisionKind,Omit<Profile,'kind'>>={
 employment:{label:'취업 · 직장',criteria:{benefit:'직무 만족도 · 경력 성장',cost:'실수령액 · 복지 · 생활비',feasibility:'업무 · 근무조건 · 고용 안정성',values:'일의 의미 · 생활 균형',alternative:'입사 조건 협의 · 다른 채용 기회',decision:'두 제안 비교 · 결정 기준'},guard:'직장에 취업하는 것과 직접 창업하는 것은 다르다. 낮은 연봉도 급여가 있는 일이다. 무급, 사업 투자금, 회사 성공 책임을 전제하지 마. 실제 급여 차이, 업무, 복지, 근무시간, 회사 재정과 고용 조건을 확인하라. 다른 회사에 즉시 이직할 수 있다고 보장하지 마. 회사 실패 비용이나 탈출 계약을 기본 전제로 삼지 마. 6개월 생활비 같은 임의의 최소 저축액을 요구하지 말고 두 실제 월 실수령액과 지출을 먼저 비교해. 인턴·체험·협상은 가능한지 확인할 행동이지 취업 선택 자체가 아니다. 복지·근무시간·연봉·직무가 확인되지 않았다면 두 회사 모두 질문 대상으로 표시해.'},
 education:{label:'진로 · 학업',criteria:{benefit:'학습 · 진로 · 프로젝트 기회',cost:'졸업 일정 · 예산 · 시간',feasibility:'학교 제도 · 팀 역할 · 학습 목표',values:'도전 · 안정 · 관계',alternative:'학점 조절 · 휴학 기간 · 복학',decision:'성과 기준 · 결정 일정'},guard:'학교의 휴학·복학 제도, 졸업 지연 기간과 팀원 역량은 확인할 사실이다. 팀원 존재와 지원·성과 보장을 구분한다. 기간 조절이 실제 가능한지 먼저 확인한다. 휴학 중 과목 제출·재수강·장학금·대출 문제가 있다고 단정하지 마. 학교마다 다르고 사용자가 말하지 않은 제약이다.'},
 relationship:{label:'연애 · 인간관계',criteria:{benefit:'관계 회복 · 상호 존중',cost:'반복되는 행동 · 감정 소모',feasibility:'실제 행동 · 이전 대화 · 변화 여부',values:'신뢰 · 애착 · 존중',alternative:'경계 설정 · 연락 조절 · 관계 선택',decision:'구체적인 말 · 이후 판단 기준'},guard:'상대의 숨은 의도나 감정을 사실로 단정하지 마. 반복된 행동과 사용자가 원하는 관계를 기준으로 봐. 솔직한 대화와 거리 두기를 모두 공정히 검토하고, 대화만 강요하지 마. 도움이 된다면 실제로 보낼 수 있는 짧은 문장을 제안해. 마음을 표현한 적이 있는지, 상대가 사과 후 행동을 바꿨는지가 중요한 사실이다. 친구 반응을 시험하려고 일부러 연락을 끊거나 복잡한 대화 규칙을 강요하지 마. 이미 문제를 알렸다면 또 설득해야 한다고 전제하지 마. 다른 친구의 존재를 사랑받을 가치의 증거라고 말하지 마.'},
 business:{label:'창업 · 프로젝트',criteria:{benefit:'고객 가치 · 기회',cost:'예산 · 시간 · 손실',feasibility:'팀 역량 · 수요 · 결과물',values:'목표 · 협업 · 책임',alternative:'범위 조정 · 다른 실행 경로',decision:'검증 지표 · 중단 조건'},guard:'사업의 시장성, 팀 역량, 자금 출처를 확인 전에는 가정으로 표시한다. 사용자가 창업자가 아니라 직원이라면 사업 책임을 개인에게 돌리지 마.'},
 everyday:{label:'일상적인 선택',criteria:{benefit:'취향 · 만족도',cost:'가격 · 시간 · 번거로움',feasibility:'실제 사용 조건',values:'개인 취향 · 편안함',alternative:'다른 제품 · 방법',decision:'우선순위 · 선택'},guard:'단순한 선택에 무리하게 몇 달의 실험, 감정 일지, 복잡한 위험 관리 계획을 제안하지 마. 필요한 비교만 하고 간단히 답해.'},
 mixed:{label:'복합 · 기타 고민',criteria:{benefit:'얻는 것 · 놓치는 기회',cost:'시간 · 비용 · 위험',feasibility:'실행 가능성 · 확인할 사실',values:'감정 · 관계 · 가치관',alternative:'다른 선택지 · 되돌릴 방법',decision:'판단 기준 · 다음 행동'},guard:'고민 자체의 구체적인 선택과 제약을 우선해. 다른 고민에서 자주 쓰는 해결책을 기계적으로 적용하지 마.'}
};
/** Lightweight, local rule-based starting point. No additional model call or private data transfer. */
export function decisionProfile(s:Pick<SessionConfig,'concern'|'options'>):Profile {
 const t=[s.concern,...s.options].join(' ');
 const education=/휴학|복학|학업|전공|대학|학점|졸업|수강/.test(t);
 const employment=/취업|이직|입사|연봉|직장|채용|직무|퇴사|근무|회사에.{0,8}갈/.test(t);
 const relationship=/친구|연애|애인|남자친구|여자친구|짝사랑|헤어지|손절|연락|부부|인간관계/.test(t);
 const business=/창업|사업|프로젝트|고객|매출|제품 출시/.test(t);
 const everyday=/메뉴|뭐 먹|살까|구매|여행|옷|선물|취미|색상|맛집|카페/.test(t);
 let kind:DecisionKind='mixed';
 if(employment&&!education)kind='employment'; else if(education&&!employment)kind='education'; else if(relationship&&!employment&&!education&&!business)kind='relationship'; else if(business&&!education&&!employment&&!relationship)kind='business'; else if(everyday&&!education&&!employment&&!relationship&&!business)kind='everyday';
 return {kind,...profiles[kind]};
}
export function profileInstructions(s:Pick<SessionConfig,'concern'|'options'>):string {const p=decisionProfile(s);return `[고민 유형 추정: ${p.label} — 실제 사용자 문맥이 우선]\n맞춤 판단 기준: ${Object.entries(p.criteria).map(([k,v])=>`${k}: ${v}`).join(' / ')}\n${p.guard}\n사실은 사용자 입력·개입에서 직접 확인된 것만. AI가 전에 제안한 기간·예산·가능성은 제안이지 사용자 사실이 아니다. 모르는 조건은 물어보거나 '만약'으로 말해. 단계적 실험이 모든 고민의 정답은 아니다. 현재 선택을 먼저 공정하게 비교해.`;}

import {z} from 'zod';
import {createSessionSchema,deliverySchema,conclusionSchema} from './schema';
import {PERSONAS} from './personas';
import type {PersonaId} from './types';
const persona=z.enum(Object.keys(PERSONAS) as [PersonaId,...PersonaId[]]);
const base={id:z.string().regex(/^m\d{1,5}$/),createdAt:z.number().finite()};
const message=z.discriminatedUnion('type',[
 z.object({...base,type:z.literal('ai'),speakerId:persona,content:z.string().max(1200),replyToMessageId:z.string().nullable(),delivery:deliverySchema.optional(),turnIndex:z.number().int().positive()}),
 z.object({...base,type:z.literal('user'),content:z.string().max(2500),interventionType:z.enum(['info','rebuttal','question','criteria_change','conclude_now','conclusion_feedback']),targetPersonaId:persona.nullable()}),
 z.object({...base,type:z.literal('system'),content:z.string().max(2000)}),
 z.object({...base,type:z.literal('moderator'),conclusion:conclusionSchema.extend({createdAt:z.number().finite()})})
]);
export const restoreSchema=z.object({config:createSessionSchema,messages:z.array(message).min(1).max(240),mockMode:z.boolean(),feedback:z.string().max(2000).default('')}).superRefine((v,ctx)=>{const ids=new Set<string>();for(const m of v.messages){if(ids.has(m.id)||m.type==='ai'&&!v.config.participants.includes(m.speakerId)){ctx.addIssue({code:'custom',message:'회의 기록이 올바르지 않아요.'});break;}ids.add(m.id);}});

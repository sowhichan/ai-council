import { afterEach, describe, expect, it, vi } from 'vitest';
import { callOpenAITool, OpenAIRequestError } from '../openaiProvider';
const run = () => callOpenAITool('dummy-test-key','gpt-4.1-mini',{system:'system',user:'user'},'submit_statement','description',{},800);
afterEach(()=>vi.unstubAllGlobals());
describe('OpenAI server adapter (no external calls)',()=>{
  it('uses function calling and parses the structured response',async()=>{
    const fn=vi.fn(async (_url:string,_init:RequestInit)=>new Response(JSON.stringify({choices:[{message:{tool_calls:[{type:'function',function:{name:'submit_statement',arguments:'{"message":"test"}'}}]}}]})));
    vi.stubGlobal('fetch',fn);
    expect(await run()).toEqual({message:'test'});
    const [url,init]=fn.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    const body=JSON.parse(init.body as string);
    expect(body.tool_choice.function.name).toBe('submit_statement');
    expect(body.max_completion_tokens).toBe(800);
    expect(body.store).toBe(false);
  });
  it('handles API failures without exposing the response body',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response('private error body',{status:401})));
    await expect(run()).rejects.toBeInstanceOf(OpenAIRequestError);
  });
});

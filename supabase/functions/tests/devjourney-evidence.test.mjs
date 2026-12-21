import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateGithubRevision, publishedPageCheck } from '../_shared/devjourney-evidence.mjs';
const sha='a'.repeat(40), old='b'.repeat(40);
const run={id:20,run_attempt:1,head_sha:sha,head_branch:'main',head_repository:{full_name:'learner/project'},path:'.github/workflows/test.yml',status:'completed',conclusion:'success',html_url:'https://github.com/learner/project/actions/runs/20'};
function fixture({runs=[run],head=sha,finalHead=head,readme={type:'file',size:32},files=[{type:'file',path:'.github/workflows/test.yml'}],failPath='',privateRepo=false}={}){
 let heads=0;const requests=[];
 const fetch=async value=>{
  requests.push(value);const url=new URL(value);const p=url.pathname;
  let data;
  if(p==='/repos/learner/project')data={private:privateRepo,default_branch:'main'};
  else if(p.endsWith('/commits/main'))data={sha:++heads===1?head:finalHead};
  else if(p.endsWith('/readme'))data=readme;
  else if(p.endsWith('/contents/.github/workflows'))data=files;
  else if(p.endsWith('/actions/runs'))data={workflow_runs:runs};
  else throw new Error('Unexpected URL: '+value);
  return {response:{ok:!failPath||!p.endsWith(failPath)},data};
 };return{fetch,requests};
}
const passed=r=>r.checks.every(c=>c.ok);
test('accepts current-commit evidence and pins README/workflow/runs to that revision',async()=>{
 const f=fixture();const r=await validateGithubRevision('https://github.com/learner/project',f.fetch);
 assert.equal(passed(r),true);assert.equal(r.commit,sha);assert.equal(r.runUrl,run.html_url);
 assert.ok(f.requests.some(u=>u.endsWith('/readme?ref='+sha)));
 assert.ok(f.requests.some(u=>u.includes('head_sha='+sha)&&u.includes('branch=main')));
});
test('run evidence URL must identify the exact run without credentials or extra URL components',async()=>{
 for(const html_url of ['https://github.com/learner/project/actions/runs/999','https://person:password@github.com/learner/project/actions/runs/20','https://github.com/learner/project/actions/runs/20?other=1','https://github.com/learner/project/actions/runs/20#other']){
  const f=fixture({runs:[{...run,html_url}]});
  assert.equal(passed(await validateGithubRevision('https://github.com/learner/project',f.fetch)),false);
 }
 const f=fixture();assert.equal(passed(await validateGithubRevision('https://github.com/learner/project#old',f.fetch)),false);assert.equal(f.requests.length,0);
});
test('published URL accepts successful HTML but does not claim a deployed revision',()=>{
 for(const type of ['text/html; charset=utf-8','application/xhtml+xml','TEXT/HTML']){
  const check=publishedPageCheck(new Response('<html></html>',{status:200,headers:{'Content-Type':type}}));
  assert.equal(check.ok,true);assert.match(check.detail,/deployed commit is not verified/);
 }
});
test('redirects, empty responses, errors and non-HTML endpoints do not establish a published page',()=>{
 for(const status of [204,205,301,302,307,401,404,500]){
  assert.equal(publishedPageCheck(new Response(null,{status,headers:{'Content-Type':'text/html'}})).ok,false,String(status));
 }
 for(const type of ['application/json','text/html-fake','text/plain','']){
  assert.equal(publishedPageCheck(new Response(null,{status:200,headers:{'Content-Type':type}})).ok,false,type);
 }
});
test('older commits, forks, other branches and non-workflow files cannot qualify',async()=>{
 for(const change of [{head_sha:old},{head_branch:'feature'},{head_repository:{full_name:'someone/fork'}},{path:'.github/workflows/README.md'},{html_url:'https://example.com/fake'},{status:'in_progress'}]){
  const f=fixture({runs:[{...run,...change}]});assert.equal(passed(await validateGithubRevision('https://github.com/learner/project',f.fetch)),false,JSON.stringify(change));
 }
});
test('a newer failure or pending run supersedes an older success of the same workflow',async()=>{
 for(const next of [{id:21,status:'completed',conclusion:'failure'},{id:21,status:'in_progress',conclusion:null},{id:20,run_attempt:2,status:'completed',conclusion:'failure'}]){
  const f=fixture({runs:[run,{...run,...next}]});assert.equal(passed(await validateGithubRevision('https://github.com/learner/project',f.fetch)),false);
 }
});
test('a moving branch never produces a certificate-ready mixed snapshot',async()=>{
 const f=fixture({finalHead:old});const r=await validateGithubRevision('https://github.com/learner/project',f.fetch);
 assert.equal(passed(r),false);assert.equal(r.commit,null);assert.equal(r.runUrl,null);
});
test('empty README, directories named like workflows, missing API access and private repos fail closed',async()=>{
 for(const options of [{readme:{type:'file',size:0}},{files:[{type:'dir',path:'.github/workflows/test.yml'}]},{failPath:'/actions/runs'},{failPath:'/readme'},{failPath:'/contents/.github/workflows'},{failPath:'/commits/main'},{privateRepo:true}]){
  const f=fixture(options);assert.equal(passed(await validateGithubRevision('https://github.com/learner/project',f.fetch)),false,JSON.stringify(options));
 }
});
test('rejects non-root, credential-bearing and non-GitHub URLs without sending API requests',async()=>{
 for(const url of ['https://github.com/learner/project/tree/main','https://gitlab.com/learner/project','https://person:password@github.com/learner/project','http://github.com/learner/project','https://github.com/learner/project?ref=old']){
  const f=fixture();assert.equal(passed(await validateGithubRevision(url,f.fetch)),false);assert.equal(f.requests.length,0);
 }
});

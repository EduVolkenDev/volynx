import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('../public/js/vx-admin.js',import.meta.url),'utf8');
const token=(sub,exp=Math.floor(Date.now()/1000)+3600)=>'fixture.'+Buffer.from(JSON.stringify({sub,email:'test@example.invalid',exp})).toString('base64url')+'.signature';
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup({jwt=token('user-a'),cachedUid,profile=async()=>false}={}) {
  const values=new Map([['volynx_access_token',jwt]]);
  if(cachedUid)for(const [key,value] of Object.entries({volynx_is_admin:'1',volynx_is_admin_ts:String(Date.now()),volynx_is_admin_uid:cachedUid}))values.set(key,value);
  const classes=new Set();
  const classList={add:x=>classes.add(x),remove:x=>classes.delete(x)};
  const window={addEventListener(){},dispatchEvent(){}};
  const document={readyState:'loading',documentElement:{classList},body:{classList},getElementById:()=>null,addEventListener(){}};
  let requests=0;
  runInNewContext(source,{window,document,localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},atob:s=>Buffer.from(s,'base64').toString('binary'),console:{log(){}},setInterval(){},setTimeout(){},CustomEvent:class{},fetch:async url=>{
    if(url==='/config.json')return {json:async()=>({supabaseUrl:'https://fixture.invalid',supabaseAnonKey:'test-public'})};
    requests++;return {ok:true,json:async()=>[{is_admin:await profile()}]};
  }});
  return {window,values,classes,get requests(){return requests}};
}
test('an admin cache from another account does not activate the current account',async()=>{
 const h=setup({cachedUid:'different-user'});await tick();
 assert.equal(Boolean(h.window.VX_IS_ADMIN),false);assert.equal(h.values.get('volynx_is_admin'),'0');
});
test('a revoked cached admin restores normal mode immediately',async()=>{
 const h=setup({cachedUid:'user-a'});assert.equal(h.window.VX_IS_ADMIN,true);await tick();
 assert.equal(h.window.VX_IS_ADMIN,false);assert.equal(h.classes.has('vx-admin'),false);
});
test('a pending admin response cannot reactivate or cache a previous account',async()=>{
 let release;const h=setup({profile:()=>new Promise(resolve=>release=resolve)});await tick();
 h.values.set('volynx_access_token',token('user-b'));release(true);await tick();
 assert.equal(Boolean(h.window.VX_IS_ADMIN),false);assert.equal(h.values.has('volynx_is_admin_uid'),false);
});
test('expired sessions cannot activate admin mode or trigger a profile request',async()=>{
 const h=setup({jwt:token('user-a',1),cachedUid:'user-a'});await tick();
 assert.equal(h.requests,0);assert.equal(h.window.VxAdmin.forceOn(),false);assert.equal(h.window.VX_IS_ADMIN,false);
});

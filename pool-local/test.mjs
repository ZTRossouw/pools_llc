import test from 'node:test'
import assert from 'node:assert/strict'
import app,{Limits} from './bundle.mjs'
import {readFileSync} from 'node:fs'
const choices=Function(readFileSync('pool-local/options.js','utf8')+'; return Object.fromEntries(Object.entries(Object.assign({},...Object.values(groups))).map(([k,v])=>[k,v.split("|")[0]]))')()
const origin='https://example.test', env={DESIGNER_PASSWORD:'fixture-password',RENDER_CODE:'fixture-render-code',ENABLE_PAID_RENDERING:'true',FARWELL_OPENAI_API_KEY:'fixture'}
const auth='Basic '+btoa('matt:'+env.DESIGNER_PASSWORD)
const request=(path,headers={},body)=>new Request(origin+path,{headers,method:body?'POST':'GET',body})
test('public home and private designer',async()=>{
 for(const [path,status] of [['/',200],['/.dev.vars',404],['/designer/',401],['/designer/studio.js',401],['/designer/render',401]])assert.equal((await app.fetch(request(path),env)).status,status)
 const html=await (await app.fetch(request('/designer/',{authorization:auth}),{...env,FARWELL_OPENAI_API_KEY:'',OPENAI_API_KEY:'other',LIMITS:{}})).text()
 assert.match(html,/data-ai="false"/)
 assert.ok(!html.includes('fixture'))
})
test('paid path validates code, selections and quota before mock API',async t=>{
 let calls=0,record
 const storage={transaction:fn=>fn({get:()=>record,put:(_,v)=>record=v})}
 env.LIMITS={idFromName:n=>n,get:()=>new Limits({storage})}
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  calls++;assert.equal(init.headers.Authorization,'Bearer fixture')
  assert.equal(init.body.get('n'),'1')
  return Response.json({data:[{b64_json:'mock'}]})
 })
 const input={choices,placement:[.5,.5,55,0,40],photo:'data:image/jpeg;base64,'+Buffer.from([255,216,255,...Array(150).fill(0),255,217]).toString('base64'),consent:true,code:env.RENDER_CODE}
 const run=async overrides=>{
 const body=JSON.stringify({...input,...overrides})
 return (await app.fetch(request('/designer/render',{authorization:auth,origin,'content-type':'application/json','content-length':String(Buffer.byteLength(body))},body),env)).status
 }
 assert.equal(await run({code:'wrong'}),403)
 assert.equal(await run({consent:false}),403)
 assert.equal(await run({choices:{}}),400)
 assert.equal(await run({}),200)
 assert.equal(await run({}),429)
 record.last=0;record.count=5
 assert.equal(await run({}),429)
 record.day=0;record.total=20
 assert.equal(await run({}),429)
 assert.equal(calls,1)
})

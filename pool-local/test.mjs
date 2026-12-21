import test from 'node:test'
import assert from 'node:assert/strict'
import app,{Limits} from './bundle.mjs'
import {readFileSync} from 'node:fs'
const choices=Function(readFileSync('pool-local/options.js','utf8')+'; return Object.fromEntries(Object.entries(Object.assign({},...Object.values(groups))).map(([k,v])=>[k,v.split("|")[0]]))')()
const origin='https://example.test', env={DESIGNER_PASSWORD:'fixture-password',RENDER_CODE:'fixture-render-code',ENABLE_PAID_RENDERING:'true',FARWELL_OPENAI_API_KEY:'fixture'}
const db=new Map()
const store=new Limits({storage:{transaction:fn=>fn({get:k=>db.get(k),put:(k,v)=>db.set(k,v)})}})
env.LIMITS={get:()=>store,idFromName:n=>n}
async function login(password=env.DESIGNER_PASSWORD){
 const body=new URLSearchParams({user:'matt',password}).toString()
 return app.fetch(request('/designer/login',{origin,'content-type':'application/x-www-form-urlencoded','content-length':String(body.length)},body),env)
}
const request=(path,headers={},body)=>new Request(origin+path,{headers,method:body?'POST':'GET',body})
test('public home and private designer',async()=>{
 for(const [path,status] of [['/',200],['/.dev.vars',404],['/designer/',200],['/designer/studio.js',401],['/designer/render',401]])assert.equal((await app.fetch(request(path),env)).status,status)
 const form=await app.fetch(request('/designer/'),env)
 assert.equal(form.headers.get('referrer-policy'),'same-origin')
 assert.equal((await app.fetch(request('/designer/login',{origin:'https://elsewhere.test'},'test'),env)).status,403)
 assert.match(await (await login('invalid')).text(),/Check your username/)
 const result=await login()
 assert.equal(result.status,303)
 const cookie=result.headers.get('set-cookie').split(';')[0]
 const html=await (await app.fetch(request('/designer/',{cookie}),{...env,FARWELL_OPENAI_API_KEY:'',OPENAI_API_KEY:'other'})).text()
 assert.match(html,/data-ai="false"/)
 assert.ok(!html.includes('fixture'))
 await app.fetch(request('/designer/logout',{origin,cookie},'logout'),env)
 assert.equal((await app.fetch(request('/designer/studio.js',{cookie}),env)).status,401)
})
test('paid path validates code, selections and quota before mock API',async t=>{
 let calls=0
 const cookie=(await login()).headers.get('set-cookie').split(';')[0]
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  calls++;assert.equal(init.headers.Authorization,'Bearer fixture')
  assert.equal(init.body.get('n'),'1')
  return Response.json({data:[{b64_json:'mock'}]})
 })
 const check=async code=>{
  const body=JSON.stringify({code})
  return (await app.fetch(request('/designer/check-code',{cookie,origin,'content-type':'application/json','content-length':String(body.length)},body),env)).status
 }
 assert.equal(await check('invalid'),403)
 assert.equal(await check(env.RENDER_CODE),200)
 assert.equal(calls,0)
 assert.equal(db.has('pilot'),false)
 const input={choices,placement:[.5,.5,55,0,40],photo:'data:image/jpeg;base64,'+Buffer.from([255,216,255,...Array(150).fill(0),255,217]).toString('base64'),consent:true,code:env.RENDER_CODE}
 const run=async overrides=>{
 const body=JSON.stringify({...input,...overrides})
 return (await app.fetch(request('/designer/render',{cookie,origin,'content-type':'application/json','content-length':String(Buffer.byteLength(body))},body),env)).status
 }
 assert.equal(await run({code:'wrong'}),403)
 assert.equal(await run({consent:false}),403)
 assert.equal(await run({choices:{}}),400)
 assert.equal(await run({}),200)
 assert.equal(await run({}),429)
 const record=db.get("pilot")
 record.last=0;record.count=5
 assert.equal(await run({}),429)
 record.day=0;record.total=20
 assert.equal(await run({}),429)
 assert.equal(calls,1)
})

test('ground rotation preserves the pivot and projects the near end larger',()=>{
 const source=readFileSync('pool-local/studio.js','utf8')
 const project=Function(source.slice(source.indexOf('function poolProjection'),source.indexOf('let drag'))+';return poolProjection')()
 for(const angle of [-180,-90,-30,0,45,90,180]){
  const point=project(angle,.62,500)
  assert.equal(Math.hypot(...point(0,.5)),0)
  const top=project(angle,1,500)
  assert.ok(Math.abs(Math.hypot(...top(1,.5))-250)<1e-6)
  assert.ok(Math.abs(Math.hypot(...top(0,1))-125)<1e-6)
 }
 const quarter=project(90,.62,500)
 assert.ok(quarter(1,.5)[1]>-quarter(-1,.5)[1])
})

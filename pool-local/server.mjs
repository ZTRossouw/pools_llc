import http from 'node:http'
import {readFileSync,existsSync,writeFileSync,renameSync} from 'node:fs'
import {parseEnv} from 'node:util'
import './build.mjs'
const {default:worker,Limits}=await import('./bundle.mjs')
const path=name=>new URL(name,import.meta.url)
const read=name=>readFileSync(path(name),'utf8').trim()
const vars=existsSync(path('../.dev.vars'))?parseEnv(read('../.dev.vars')):{}
const file=path('.quota.json')
let sessions={}
let queue=Promise.resolve()
const limits=new Limits({storage:{transaction(fn){
 const next=queue.then(()=>fn({
 get:key=>key==="sessions"?structuredClone(sessions):existsSync(file)?JSON.parse(read('.quota.json')):undefined,
 put:(key,v)=>{if(key==="sessions"){sessions=v;return}writeFileSync(path('.quota.tmp'),JSON.stringify(v));renameSync(path('.quota.tmp'),file)}
 }))
 queue=next.catch(()=>{})
 return next
}}})
const env={...vars,DESIGNER_PASSWORD:read('.password'),LIMITS:{get:()=>limits,idFromName:name=>name}}
const host='127.0.0.1:8790'
http.createServer(async(req,res)=>{
 try{
 if(req.headers.host!==host||!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(403);return res.end()}
 const init={headers:req.headers,method:req.method}
 if(req.method==='POST'){init.body=req;init.duplex='half'}
 const result=await worker.fetch(new Request('http://'+host+req.url,init),env)
 res.writeHead(result.status,Object.fromEntries(result.headers))
 res.end(Buffer.from(await result.arrayBuffer()))
 }catch{res.writeHead(400);res.end()}
}).listen(8790,'127.0.0.1',()=>console.log('http://'+host))

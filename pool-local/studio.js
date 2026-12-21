const el=id=>document.getElementById(id), c=el('yard'), ctx=c.getContext('2d')
const ai=document.body.dataset.ai==='true', fields={}
for(const [title,options] of Object.entries(groups)){
 const d=document.createElement('details'), s=document.createElement('summary')
 s.textContent=title;d.append(s);d.open=title.startsWith('01');el('options').append(d)
 for(const [name,list] of Object.entries(options)){
  const l=document.createElement('label'), f=document.createElement('select')
  l.textContent=name;l.append(f);d.append(l);fields[name]=f
  for(const item of list.split('|'))f.add(new Option(item,item))
 }
}
let photo=null,x=.5,y=.55,version=0,busy=false
const index=n=>fields[n].selectedIndex
let verified='',timer
function updateReady(){
 const missing=[]
 if(!photo)missing.push('choose a yard photo')
 if(!el('rights').checked)missing.push('confirm photo permission')
 if(!verified||verified!==el('code').value.trim())missing.push('verify your render code')
 if(!el('consent').checked)missing.push('authorize sending the photo to OpenAI')
 el('render').disabled=busy||!ai||missing.length>0
 el('render').textContent=busy?'Generating preview…':'Generate AI preview'
 el('status').textContent=busy?'Rendering your photo. Please wait.':!ai?'Sketch mode · AI previews are unavailable. You can still save your sketch and design details.':missing.length?'Next: '+missing.join(', ')+'.':'Ready. Click Generate AI preview to use one paid request.'
}
function checkCode(){
 clearTimeout(timer)
 verified=''
 const code=el('code').value.trim(), feedback=el('codeFeedback')
 updateReady()
 feedback.textContent=code?'Checking code…':'Enter your private render code. Checking it is free.'
 if(!code||!ai)return
 timer=setTimeout(async()=>{
  try{
   const res=await fetch('/designer/check-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})})
   if(code!==el('code').value.trim())return
   if(res.ok){verified=code;feedback.textContent='Code verified. No paid request yet.'}
   else feedback.textContent=res.status===401?'Session expired. Sign in again.':res.status===403?'Code not recognized. Use the private render code, not the sign-in password.':'Could not verify. Re-enter the code to retry.'
  }catch{if(code===el('code').value.trim())feedback.textContent='Connection failed. Re-enter the code to retry.'}
  updateReady()
 },450)
}
function refresh(){
 version++;el('download').hidden=true;el('result').removeAttribute('src');el('download').removeAttribute('href')
 for(const [child,parent] of [['Cover fabric','Automatic cover'],['Slide position','Slide'],['Jet placement','Deck jets']])fields[child].parentElement.hidden=!index(parent)
 updateReady()
 const w=c.width,h=c.height,g=ctx
 if(photo)g.drawImage(photo,0,0)
 else{
 g.fillStyle='#dde9df';g.fillRect(0,0,w,h);g.fillStyle='#b9cfc1'
 for(let i=0;i<w;i+=32)for(let j=0;j<h;j+=32)g.fillRect(i,j,3,3)
 g.fillStyle='#305950';g.font='bold 20px Arial';g.fillText('PLACEMENT SKETCH   /   '+fields.Size.value,36,50)
 }
 const angle=Number(el('angle').value)
 el('degrees').textContent=angle+'\u00b0'
 const length=w*el('scale').value/100*[1,16/18,20/18][index('Size')]
 const project=poolProjection(angle,el('depth').value/100,length)
 function band(t,b,color,left=-1,right=1){
  g.fillStyle=color;g.beginPath()
  for(const [u,v] of [[left,t],[right,t],[right,b],[left,b]]){
   const [dx,dy]=project(u,v)
   g.lineTo(w*x+dx,h*y+dy)
  }
  g.closePath();g.fill()
 }
 g.save();g.shadowColor='#1238';g.shadowBlur=18;band(-.045,1.045,'#fff8e8',-1.045,1.045);g.restore()
 band(0,1,['#148db0','#195383','#29b9b3','#60bddd','#467488'][index('Water color')])
 for(let i=0;i<24;i++)band(i/24,i/24+.004,'#ffffff24')
 const k=index('Steps')
 if(k<4){
  const [l,r]=[[-1,1],[-1,-.32],[.32,1],[-.34,.34]][k]
  for(let i=0;i<3;i++){
   const t=i*.082
   if(index('Entry'))band(t,t+.076,'#ffffff58',l,r)
   else band(1-t-.076,1-t,'#ffffff58',l,r)
  }
 }
 if(index('Automatic cover')>=2)band(index('Automatic cover')===2?.69:0,1,['#445e80','#192e49','#838889','#c1ac86','#285344'][index('Cover fabric')])
}
const summary=()=>['Rectangular vinyl pool',...Object.entries(fields).filter(([,f])=>!f.parentElement.hidden).map(([n,f])=>n+': '+f.value),
 'Center: '+Math.round(x*100)+'%, '+Math.round(y*100)+'%. Long axis width in image: '+Math.round(el('scale').value*[1,16/18,20/18][index('Size')])+'%. Clockwise degrees: '+el('angle').value+'. Perspective: '+el('depth').value+'%.','Concept only. Verify dimensions, depth, equipment and safety on site.'].join('\n')
function poolProjection(degrees,depth,length){
 const theta=degrees*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta)
 return (u,v)=>{
  const across=u/2,away=(v-.5)/2
  const horizontal=across*cos-away*sin, vertical=across*sin+away*cos
  const factor=length/(1-vertical*(1-depth)*.95)
  return [horizontal*factor,vertical*depth*factor]
 }
}
let drag
c.onpointerdown=e=>{
 if(!e.isPrimary)return
 const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height)
 drag={x,y,left:e.clientX,top:e.clientY,w:c.width*s,h:c.height*s}
 c.setPointerCapture(e.pointerId)
}
c.onpointermove=e=>{
 if(!drag||!c.hasPointerCapture(e.pointerId))return
 const clamp=n=>Math.max(0,Math.min(1,n))
 x=clamp(drag.x+(e.clientX-drag.left)/drag.w)
 y=clamp(drag.y+(e.clientY-drag.top)/drag.h)
 refresh()
}
c.onlostpointercapture=()=>{drag=null}
for(const button of document.querySelectorAll('[data-turn]'))button.onclick=()=>{
 const value=Number(el('angle').value)+Number(button.dataset.turn)
 el('angle').value=button.dataset.turn==='0'?0:value>180?value-360:value< -180?value+360:value
 refresh()
}
document.oninput=e=>{
 if(e.target===el('code'))checkCode()
 else if([el('rights'),el('consent')].includes(e.target))updateReady()
 else if(e.target!==el('file'))refresh()
}
el('permission').hidden=el('access').hidden=!ai
el('choose').onclick=()=>el('file').click()
let ticket=0
el('clear').onclick=()=>{
 ticket++;photo=null;c.width=1200;c.height=720;el('file').value=''
 el('rights').checked=el('consent').checked=false;x=.5;y=.55;refresh()
}
el('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 el('clear').click();const id=ticket
 try{
 if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>10000000)throw Error()
 const img=await createImageBitmap(f)
 if(id!==ticket){img.close();return}
 const scale=Math.min(1,1600/Math.max(img.width,img.height))
 photo=document.createElement('canvas');c.width=photo.width=Math.max(1,Math.round(img.width*scale));c.height=photo.height=Math.max(1,Math.round(img.height*scale))
 photo.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();refresh()
 }catch{if(id===ticket)el('status').textContent='Choose a readable JPG, PNG or WebP up to 10 MB.'}
}
function save(name,url){const link=document.createElement('a');link.download=name;link.href=url;link.click()}
el('save').onclick=()=>save('pool-sketch.jpg',c.toDataURL('image/jpeg',.92))
el('exportDesign').onclick=()=>save('pool-design.txt','data:text/plain;charset=utf-8,'+encodeURIComponent(summary()))
el('render').onclick=async()=>{
 if(el('render').disabled)return
 busy=true;refresh();const id=version
 document.querySelector('section').inert=true
 let message
 try{
 const response=await fetch('/designer/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({photo:photo.toDataURL('image/jpeg',.9),choices:Object.fromEntries(Object.entries(fields).map(([n,f])=>[n,f.value])),placement:[x,y,+el('scale').value,+el('angle').value,+el('depth').value],code:verified,consent:true})})
 const data=await response.text()
 if(!response.ok)throw Error(data)
 if(version===id){
 el('download').href=el('result').src='data:image/png;base64,'+data;el('download').hidden=false;message='Preview ready.'
 }
 }catch(e){message=e.message}
 busy=false
 document.querySelector('section').inert=false
 updateReady()
 if(version!==id)refresh()
 else{el('status').textContent=message;el('status').scrollIntoView({block:'nearest'})}
}
refresh()

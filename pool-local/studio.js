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
function refresh(){
 version++;el('download').hidden=true;el('result').removeAttribute('src');el('download').removeAttribute('href')
 for(const [child,parent] of [['Cover fabric','Automatic cover'],['Slide position','Slide'],['Jet placement','Deck jets']])fields[child].parentElement.hidden=!index(parent)
 el('render').disabled=busy||!ai||!el('code').value||!photo||!el('rights').checked||!el('consent').checked
 el('status').textContent=busy?'Rendering…':!ai?'Sketch mode · Paid AI rendering is off.':!photo?'Choose a photo to render.':el('render').disabled?'Enter the render code and confirm both permissions.':'Ready for a paid render.'
 const w=c.width,h=c.height,g=ctx
 if(photo)g.drawImage(photo,0,0)
 else{
 g.fillStyle='#dde9df';g.fillRect(0,0,w,h);g.fillStyle='#b9cfc1'
 for(let i=0;i<w;i+=32)for(let j=0;j<h;j+=32)g.fillRect(i,j,3,3)
 g.fillStyle='#305950';g.font='bold 20px Arial';g.fillText('PLACEMENT SKETCH   /   '+fields.Size.value,36,50)
 }
 g.save();g.translate(w*x,h*y);g.rotate(el('angle').value*Math.PI/180)
 const a=w*el('scale').value/200*[1,16/18,20/18][index('Size')]
 g.scale(a,a*el('depth').value/100)
 function band(t,b,color){
 g.fillStyle=color;g.beginPath()
 for(const [side,v] of [[-1,t],[1,t],[1,b],[-1,b]])g.lineTo(side*(.86+.28*v),v-.5)
 g.closePath();g.fill()
 }
 g.shadowColor='#1238';g.shadowBlur=18;band(0,1,'#fff8e8');g.shadowBlur=0
 g.scale(.955,.91)
 band(0,1,['#148db0','#195383','#29b9b3','#60bddd','#467488'][index('Water color')])
 for(let i=0;i<24;i++)band(i/24,i/24+.004,'#ffffff24')
 g.save();if(index('Entry'))g.scale(1,-.85)
 if(index('Steps')<4){
 const k=index('Steps');g.translate([0,-.68,.68,0][k],0);g.scale(k?.34:.97,1)
 for(let i=0;i<3;i++)band(.75+i*.081,.824+i*.081,'#ffffff58')
 }
 g.restore()
 if(index('Automatic cover')>=2)band(index('Automatic cover')===2?.69:0,1,['#445e80','#192e49','#838889','#c1ac86','#285344'][index('Cover fabric')])
 g.restore()
}
const summary=()=>['Rectangular vinyl pool',...Object.entries(fields).filter(([,f])=>!f.parentElement.hidden).map(([n,f])=>n+': '+f.value),
 'Center: '+Math.round(x*100)+'%, '+Math.round(y*100)+'%. Long axis width in image: '+Math.round(el('scale').value*[1,16/18,20/18][index('Size')])+'%. Clockwise degrees: '+el('angle').value+'. Perspective: '+el('depth').value+'%.','Concept only. Verify dimensions, depth, equipment and safety on site.'].join('\n')
function place(e){
 const r=c.getBoundingClientRect(),s=Math.min(r.width/c.width,r.height/c.height)
 const pos=(p,n)=>Math.max(0,Math.min(1,.5+p/(n*s)))
 x=pos(e.clientX-r.left-r.width/2,c.width);y=pos(e.clientY-r.top-r.height/2,c.height);refresh()
}
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);place(e)}
c.onpointermove=e=>{if(c.hasPointerCapture(e.pointerId))place(e)}
document.oninput=e=>{if(e.target!==el('file'))refresh()}
el('permission').hidden=el('access').hidden=!ai
el('choose').onclick=()=>el('file').click()
let ticket=0
el('clear').onclick=()=>{
 ticket++;photo=null;c.width=1200;c.height=720;el('file').value=''
 el('code').value='';el('rights').checked=el('consent').checked=false;x=.5;y=.55;refresh()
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
 let message
 try{
 const response=await fetch('/designer/render',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({photo:photo.toDataURL('image/jpeg',.9),choices:Object.fromEntries(Object.entries(fields).map(([n,f])=>[n,f.value])),placement:[x,y,+el('scale').value,+el('angle').value,+el('depth').value],code:el('code').value,consent:true})})
 const data=await response.text()
 if(!response.ok)throw Error(data)
 if(version===id){
 el('download').href=el('result').src='data:image/png;base64,'+data;el('download').hidden=false;message='Preview ready.'
 }
 }catch(e){message=e.message}
 busy=false
 if(version!==id)refresh()
 else{el('render').disabled=false;el('status').textContent=message}
}
refresh()

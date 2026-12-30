let files=[],background='Orange',look='Lily',view='final',zoom=false,manual=null,busy=false,generation=0,frame=0,active=null,cache=null,dirty=true,canvasRect;
const fields={strength:'Colour strength',bias:'White variation',depth:'Face depth',warmth:'Skin warmth',light:'Cheek light',high:'Tame highlights',soft:'Skin softening',eye:'Eye definition',under:'Softer under-eyes',lip:'Lip warmth',detail:'Fine detail',glow:'Soft glow'};
const faceKeys=['depth','warmth','light','high','soft','eye','under','lip'];
const defaultSettings=look=>({strength:100,bias:0,depth:0,warmth:0,...presets[look],look,portrait:true});
const sets={Lily:defaultSettings('Lily'),Orange:defaultSettings('Orange'),White:defaultSettings('White')};
const settings=()=>sets[look];
const record=()=>files[$('list').selectedIndex];
const points=f=>f?.custom||f?.auto||null;
function display(key){
 const s=settings(),v=s[key],input=$(key);
 input.value=v;input.style.setProperty('--pct',(key==='bias'?50+v/2:v)+'%');
 $(key+'Val').value=key==='bias'?(v===0?'Mix':(v>0?'+':'')+v):v+'%';
}
for(const [key,name] of Object.entries(fields)){
 const host=$(key==='strength'||key==='bias'?'colorFields':faceKeys.includes(key)?'faceFields':'sceneFields');
 const row=document.createElement('div');row.className='slider';
 row.innerHTML='<label for="'+key+'">'+name+'</label><input id="'+key+'" type="range" min="'+(key==='bias'?-100:0)+'" max="100"><output id="'+key+'Val" for="'+key+'"></output>';host.append(row);
 $(key).oninput=()=>{
  if(busy)return;
  settings()[key]=+$(key).value;display(key);
  if(key==='strength'||key==='bias')cache=null;
  dirty=true;switchView('final');
 }
}
function ui(){
 const f=record(),s=settings(),has=!!active;
 for(const key in fields)display(key);
 $('bias').parentElement.hidden=$('whiteHelp').hidden=look!=='White';
 const lily=look==='Lily';
 $('lily').setAttribute('aria-pressed',lily);
 $('candle').setAttribute('aria-pressed',!lily);
 $('background').hidden=lily;
 $('balanced').hidden=!lily;
 $('depth').parentElement.hidden=$('warmth').parentElement.hidden=!lily;
 document.querySelector('label[for="lip"]').textContent=lily?'Lip depth':'Lip warmth';
 $('faceTools').hidden=!has;
 $('list').hidden=!files.length;
 $('save').textContent='Save '+($('format').value==='jpg'?'JPEG':'PNG');
 for(const name of ['Orange','White'])$(name.toLowerCase()).setAttribute('aria-pressed',name===look);
 $('faceStatus').textContent=!s.portrait?'Portrait controls off for this batch.':!has?'Adjustments target one face per photo.':f.custom?'Using your three points.':f.auto?'Face found · Check the close-up.':'No face found. Set three points to retouch.';
 $('disable').textContent=s.portrait?'Turn off':'Turn on';
 for(const key of faceKeys)$(key).disabled=!s.portrait;
 $('clear').hidden=!f?.custom||!!manual;
 $('zoom').disabled=!has||!points(f)||!!manual;
 $('zoom').textContent=zoom?'Full photo':'Face close-up';
 $('mark').disabled=!has;$('mark').textContent=manual?'Cancel':'Set points';
 $('canvas').classList.toggle('mark',!!manual);
 $('save').disabled=$('batch').disabled=!has||!!manual;
 $('msg').textContent=manual?['1 / 3   Tap the centre of the eye on the left of the photo.','2 / 3   Tap the centre of the other eye.','3 / 3   Tap the middle of the lips.'][manual.length]:'';
 for(const id of ['original','color','final']){
  $(id).setAttribute('aria-pressed',view===id);
  $(id).disabled=!has;
 }
}
function switchView(which){
 view=which;ui();
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
}
function change(name){
 if(name!=='Lily')background=name;
 look=name;dirty=true;cache=null;switchView('final')
}
$('lily').onclick=()=>change('Lily');
$('candle').onclick=()=>change(background);
$('format').onchange=ui;
$('orange').onclick=()=>change('Orange');$('white').onclick=()=>change('White');
$('reset').onclick=()=>{sets[look]=defaultSettings(look);change(look)};
$('off').onclick=()=>{for(const k in presets[look])settings()[k]=0;dirty=true;switchView('final')};
$('disable').onclick=()=>{settings().portrait=!settings().portrait;dirty=true;switchView('final')};
for(const id of ['original','color','final'])$(id).onclick=()=>switchView(id);
function effective(s){return s.portrait?s:{...s,depth:0,warmth:0,light:0,high:0,soft:0,eye:0,under:0,lip:0}}
function crop(f,w,h){
 const F=faceInfo(f,w,h);
 if(!F)return [0,0,w,h];
 const size=Math.min(w,h,Math.ceil(F.d*3.45));
 return [Math.round(Math.min(w-size,Math.max(0,F.cx-size/2))),Math.round(Math.min(h-size,Math.max(0,F.cy+F.d*.27-size/2))),size,size]
}
function draw(){
 if(!active)return;
 const {w,h,src,ctx,out}=active,s=settings(),f=points(record());
 if(view==='original')ctx.putImageData(src,0,0);
 else{
  if(!cache){cache=prepare(src.data,w,h,colorTable(look,s.bias),s.strength/100,f);dirty=true}
  if(view==='color')ctx.putImageData(new ImageData(cache.rgb,w,h),0,0);
  else{
   if(dirty){render(cache,out.data,effective(s));dirty=false}
   ctx.putImageData(out,0,0);
  }
 }
 const c=$('canvas'),b=c.getContext('2d'),area=zoom?crop(f,w,h):[0,0,w,h];
 canvasRect=area;
 const [x,y,W,H]=area;
 c.width=W;c.height=H;
 c.style.width=(W/H>=1?'100%':'auto');c.style.height=(W/H>=1?'auto':'100%');
 const scale=Math.min($('stage').clientWidth/W,$('stage').clientHeight/H);
 c.style.width=W*scale+'px';c.style.height=H*scale+'px';
 b.drawImage(ctx.canvas,x,y,W,H,0,0,W,H);
 if(manual){
  b.lineWidth=2/scale;
  for(const [u,v] of manual){b.beginPath();b.arc(u*w-x,v*h-y,5/scale,0,Math.PI*2);b.strokeStyle='#111';b.stroke();b.fillStyle='#ffd0a0';b.fill()}
 }
}
new ResizeObserver(()=>{if(active)draw()}).observe($('stage'));
$('zoom').onclick=()=>{zoom=!zoom;switchView(view)};
$('mark').onclick=()=>{manual=manual?null:[];switchView(view)};
$('canvas').onclick=e=>{
 if(!manual||busy||!active)return;
 const b=$('canvas').getBoundingClientRect(),[x,y,W,H]=canvasRect;
 manual.push([(x+(e.clientX-b.left)*W/b.width)/active.w,(y+(e.clientY-b.top)*H/b.height)/active.h]);
 if(manual.length===3){
  if(!faceInfo(manual,active.w,active.h)){
   manual=[];switchView(view);$('msg').textContent='Please try again. Start with the leftmost eye, then the other eye, then the lips.';return
  }
  record().custom=manual;manual=null;cache=null;zoom=true;settings().portrait=true;
 }
 switchView('final')
};
$('clear').onclick=()=>{record().custom=null;cache=null;if(!record().auto)zoom=false;switchView('final')};
function sample(im,f){
 const scale=Math.min(1,2048/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*scale)),h=Math.max(1,Math.round(im.height*scale));
 const ctx=surface(w,h);ctx.imageSmoothingQuality='high';ctx.drawImage(im,0,0,w,h);
 const src=ctx.getImageData(0,0,w,h);
 if(f.auto===undefined){
  try{
   const match=locate(ctx.canvas,src);f.auto=faceInfo(match,w,h)?match:null;
  }catch{f.auto=null}
 }
 return {w,h,src,ctx,out:ctx.createImageData(w,h)}
}
async function preview(){
 const f=record(),id=++generation;
 active=null;manual=null;cache=null;zoom=false;view='final';ui();
 $('status').textContent='';$('info').textContent='Checking portrait…';
 $('canvas').hidden=$('welcome').hidden=true;
 $('stage').classList.remove('empty');$('loading').hidden=false;
 try{
  const im=await createImageBitmap(f.file);
  try{
   if(id!==generation)return;
   active=sample(im,f);
   $('info').textContent=im.width+' × '+im.height+' px  ·  '+($('list').selectedIndex+1)+' of '+files.length;
  }finally{im.close()}
  $('canvas').hidden=false;$('loading').hidden=true;ui();draw()
 }catch(err){
  if(id!==generation)return;
  active=null;ui();$('canvas').hidden=true;$('loading').hidden=true;$('stage').classList.add('empty');$('welcome').hidden=false;$('info').textContent='Preview unavailable';$('status').textContent='Choose another PNG, JPEG or WebP. '+err.message
 }
}
function openSet(items){
 if(busy)return;
 const valid=[...items].filter(f=>/\.(png|jpe?g|webp)$/i.test(f.name));
 if(!valid.length){$('msg').textContent='Choose a JPEG, PNG or WebP. For camera RAW, export an sRGB JPEG first.';return}
 files=valid.map(file=>({file}));$('list').replaceChildren(...files.map((f,i)=>new Option(f.file.name,i)));$('list').disabled=false;
 $('count').textContent=(files.length>1?'One preset for all '+files.length+' photos. ':'')+'Saves the retouched view without camera metadata.'+(valid.length<items.length?' Other file types skipped.':'');
 $('batch').hidden=files.length<2;
 preview()
}
$('pick').onclick=$('start').onclick=()=>$('files').click();
$('files').onchange=e=>{openSet(e.target.files);e.target.value=''};
$('list').onchange=preview;
for(const ev of ['dragover','dragleave','drop'])document.addEventListener(ev,e=>{
 e.preventDefault();$('stage').classList.toggle('over',ev==='dragover');
 if(ev==='drop')openSet(e.dataTransfer.files)
});
async function convert(f,L,s){
 const im=await createImageBitmap(f.file);
 const scale=s.format==='jpg'?Math.min(1,3000/Math.max(im.width,im.height)):1;
 const w=Math.max(1,Math.round(im.width*scale)),h=Math.max(1,Math.round(im.height*scale));
 const ctx=surface(w,h);
 try{
  if(!ctx)throw Error('Choose the smaller JPEG option for this device.');
  if(f.auto===undefined)sample(im,f);
  if(scale<1)ctx.imageSmoothingQuality='high';
  ctx.drawImage(im,0,0,w,h);
 }finally{im.close()}
 const F=faceInfo(points(f),w,h);
 // Overlapping horizontal strips keep blur kernels continuous on large exports.
 const padding=2*Math.max(4,Math.round((s.glow?19:6)*Math.max(w,h)/1500),Math.round((F?.d||0)*.068))+4;
 const step=w*h<4300000?h:Math.max(128,Math.floor(2400000/w));
 let tail=null;
 for(let y=0;y<h;y+=step){
  const end=Math.min(h,y+step),start=Math.max(0,y-padding),bottom=Math.min(h,end+padding);
  const image=ctx.getImageData(0,start,w,bottom-start);
  if(tail)image.data.set(tail);
  tail=end<h?image.data.slice((Math.max(0,end-padding)-start)*w*4,(end-start)*w*4):null;
  const buf=prepare(image.data,w,bottom-start,L,s.strength/100,points(f),w,h,0,start);
  render(buf,image.data,s);ctx.putImageData(image,0,start,0,y-start,w,end-y);
  if(y&&y%(step*3)===0)await new Promise(resolve=>setTimeout(resolve,0));
 }
 const blob=await new Promise(ok=>ctx.canvas.toBlob(ok,s.format==='jpg'?'image/jpeg':'image/png',.95));ctx.canvas.width=1;
 if(!blob)throw Error('Could not encode the photo.');return blob
}
async function save(all){
 if(busy||!active||manual)return;
 busy=true;
 const s=effective({...settings(),format:$('format').value}),L=colorTable(look,s.bias),selected=all?files:[record()],parts=[],skips=[];
 const label=look==='Lily'?'Gilded-Lily':'Candlelight-'+look;
 const locked=[...document.querySelectorAll('button,select,input')].filter(b=>!b.disabled);
 locked.forEach(b=>b.disabled=true);
 try{
  for(const [i,f] of selected.entries()){
   $('status').textContent='Processing '+(i+1)+' of '+selected.length+'…';
   const name=(all?(i+1)+'-':'')+f.file.name.replace(/\.[^.]+$/,'')+'-'+label+'.'+s.format;
   parts.push({name,blob:await convert(f,L,s)});
   if(!points(f)&&faceKeys.some(k=>s[k]))skips.push(f.file.name)
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(all?await archive(parts):parts[0].blob);
  a.download=all?'Colour-Studio-'+label+'.zip':parts[0].name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  $('status').textContent='Download started.'+(skips.length?' No face found for '+skips.join(', ')+'. Those photos received whole-photo edits only.':'')
 }catch(err){$('status').textContent='Could not export. Try JPEG or a smaller batch. '+err.message}
 finally{busy=false;locked.forEach(b=>b.disabled=false);ui()}
}
$('save').onclick=()=>save(false);$('batch').onclick=()=>save(true);
ui();

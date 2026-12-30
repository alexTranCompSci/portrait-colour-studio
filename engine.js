function table(name){
 if(typeof tables[name] === "string"){
  const raw=atob(tables[name]), f=new Float32Array(raw.length/2);
  for(let i=0;i<f.length;i++) f[i]=(raw.charCodeAt(2*i)+256*raw.charCodeAt(2*i+1))/257;
  tables[name]=f;
 }
 return tables[name];
}
const lo=new Uint8Array(256),fraction=new Float32Array(256);
for(let i=0;i<256;i++){lo[i]=Math.min(31,Math.floor(i*32/255));fraction[i]=i*32/255-lo[i]}
function grade(src,dest,L,mix=1){
 for(let j=0;j<src.length;j+=4){
  const r=src[j],g=src[j+1],b=src[j+2],k=3*(lo[r]+33*lo[g]+1089*lo[b]);
  const x=fraction[r],y=fraction[g],z=fraction[b],a=1-x,d=1-y,e=1-z;
  const q=a*d*e,w=x*d*e,t=a*y*e,u=x*y*e,v=a*d*z,h=x*d*z,s=a*y*z,o=x*y*z;
  for(let i=0;i<3;i++){
   const p=k+i;
   const value=L[p]*q+L[p+3]*w+L[p+99]*t+L[p+102]*u+L[p+3267]*v+L[p+3270]*h+L[p+3366]*s+L[p+3369]*o;
   dest[j+i]=src[j+i]+mix*(value-src[j+i]);
  }
  dest[j+3]=src[j+3];
 }
}
const $=id=>document.getElementById(id);
function surface(width,height){
 const c=document.createElement("canvas");c.width=width;c.height=height;return c.getContext("2d",{willReadFrequently:true});
}

const presets={
 Lily:{depth:65,warmth:10,detail:12,light:0,high:0,soft:0,eye:44,under:80,lip:47,glow:0},
 Orange:{detail:49,light:40,high:0,soft:0,eye:21,under:80,lip:0,glow:0},
 White:{detail:0,light:21,high:62,soft:22,eye:44,under:80,lip:44,glow:0}
};
function colorTable(look,bias){
 const base=table(look);
 if(look!=="White"||bias===0)return base;
 const side=table(bias<0?"White1":"White2");
 return base.map((x,i)=>x+(side[i]-x)*Math.abs(bias)/100);
}
const clamp=x=>Math.max(0,Math.min(1,x));
function ramp(x){x=clamp(x);return x*x*(3-2*x)}
// Two sliding box passes approximate a Gaussian. Edge pixels are repeated.
function blur(a,w,h,r){
 const tmp=new Float32Array(a.length),b=new Float32Array(a.length),inv=1/(r*2+1);
 for(let pass=0;pass<2;pass++){
  const src=pass?b:a;
  for(let j=0;j<w*h;j+=w){
   let sum=src[j]*(r+1);
   for(let i=1;i<=r;i++)sum+=src[j+Math.min(w-1,i)];
   for(let i=0;i<w;i++){
    tmp[j+i]=sum*inv;sum+=src[j+Math.min(w-1,i+1+r)]-src[j+Math.max(0,i-r)];
   }
  }
  for(let i=0;i<w;i++){
   let sum=tmp[i]*(r+1);
   for(let j=1;j<=r;j++)sum+=tmp[i+Math.min(h-1,j)*w];
   for(let j=0,p=i;j<h;j++,p+=w){
    b[p]=sum*inv;sum+=tmp[i+Math.min(h-1,j+1+r)*w]-tmp[i+Math.max(0,j-r)*w];
   }
  }
 }
 return b
}
function faceInfo(points,w,h){
 if(!points)return null;
 const [a,b,m]=points.map(([x,y])=>[x*w,y*h]);
 const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy),cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
 const co=dx/d/d,si=dy/d/d,mx=(m[0]-cx)*co+(m[1]-cy)*si,my=(m[1]-cy)*co-(m[0]-cx)*si;
 if(!(d>6&&dx>0&&my>.36&&my<2&&Math.abs(mx)<.95))return null;
 return {cx,cy,d,co,si,mx,my}
}
function facePatch(rgb,Y,w,h,F,x0,y0,lily){
 if(!F)return null;
 const {cx,cy,d,co,si,mx,my}=F;
 const l=Math.max(0,Math.floor(cx-2.5*d)-x0),t=Math.max(0,Math.floor(cy-2.5*d)-y0);
 const W=Math.min(w,Math.ceil(cx+2.5*d)-x0)-l,H=Math.min(h,Math.ceil(cy+2.5*d)-y0)-t;
 if(W<1||H<1)return null;
 const n=W*H,y0s=new Float32Array(n),Y2=new Float32Array(n);
 for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){let a=Y[(t+j)*w+l+i];y0s[q]=a;Y2[q]=a*a}
 const r=Math.max(2,Math.round(d*.068)),avg=blur(y0s,W,H,r),sq=blur(Y2,W,H,r);
 const depth=lily?new Float32Array(n):null,warmth=lily?new Float32Array(n):null;
 const maps=new Float32Array(n*4),highs=new Float32Array(n),protect=new Float32Array(n);
 for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){
  const u=l+i+x0-cx,v=t+j+y0-cy,x=u*co+v*si,y=v*co-u*si;
  const oval=(a,b,rx,ry)=>ramp(1.36-1.3*(((x-a)/rx)**2+((y-b)/ry)**2));
  const head=oval(mx*.33,.26*my,1.28,1.53*my);
  if(lily ? (Math.abs(x)>2||y>2.4||y< -2.1) : head<.001)continue;
  const eye=oval(.5,.015,.49,.32)+oval(-.5,.015,.49,.32);
  const mouth=oval(mx,my,.52,.28);
  const left=oval(-.57+mx*.37,.51*my,.55,.55*my),right=oval(.57+mx*.37,.51*my,.55,.55*my);
  const p=(j+t)*w+i+l,k=4*p,L=Y[p],R=rgb[k],G=rgb[k+1],B=rgb[k+2];
  if(lily){
   // Work on the broad lighting pattern, so pores and fine creases do
   // not gain contrast. Keep the lit cheekbones and avoid the lash line.
   const central=oval(mx*.76,.44*my,.31,.58*my);
   const cheeks=oval(-.54,.47*my,.54,.48)+oval(.54,.47*my,.54,.48);
   const plane=oval(0,-.55,.9,.62);
   const brow=oval(0,-.26,1.18,.32);
   const contour=ramp(2.65-1.94*(((x+mx*.42)/1.49)**2+((y-.32*my)/(1.68*my))**2));
   const complexion=ramp((R-G-1)/15)*ramp((R-B+2)/17)*ramp((L-54)/51)*ramp((250-L)/23);
   const guard=(1-mouth)*(1-.88*eye)*(1-.64*ramp((y/my-1.41)/.44));
   const under=oval(-.5,.19,.43,.19)+oval(.5,.19,.43,.19);
   const mask=contour*complexion*guard*(1-.97*under);
   const base=.86*avg[q]+.14*L;
   const shade=ramp((228-base)/90);
   const amount=3.65+16.8*shade-6.95*cheeks+7.6*central-1.3*plane+1.95*brow;
   depth[q]=mask*Math.min(22,Math.max(0,amount))*ramp((232-base)/28);
   warmth[q]=mask*(.4+shade*.54+.87*central)*(1-.86*cheeks);
  }
  if(head<.001)continue;
  const skin=ramp((R-G-2)/20)*ramp((R-B+2)/17)*ramp((L-65)/55)*ramp((248-L)/42);
  const area=skin*head*(1-eye)*(1-mouth)*(1-.86*oval(mx*.76,my*.59,.31,.31))*(1-.92*oval(0,-.24,1,.2));
  const variance=Math.max(0,sq[q]-avg[q]*avg[q]);
  const smooth=area*(150/(150+variance));
  const lift=area*(.28+.99*(left+right));
  const lips=mouth*ramp((R-G-31)/38);
  highs[q]=ramp(head*4)*oval(mx*.29,.35*my,1.42,1.72*my)*ramp((L-169)/78)*(1-eye)*(1-mouth*.56);protect[q]=area;maps[4*q]=smooth;
  maps[4*q+1]=lift;
  maps[4*q+2]=eye;
  maps[4*q+3]=lips;
 }
 return {l,t,W,H,depth,warmth,maps,highs,protect,r,F,x0,y0}
}
// Keep the lash line out of the local tone estimate. Work in coordinates
// normalized by eye spacing so the same control works at export resolution.
function underEyeLayer(cache){
 const {rgb,Y,w,h,patch}=cache,{F,x0,y0}=patch;
 const {cx,cy,d,co,si}=F,band=[];
 const r=Math.max(2,Math.round(.066*d)),fine=Math.max(1,Math.round(.009*d));
 for(const sign of [-1,1]){
  const centerX=cx-x0+d*d*(sign*.5*co-.18*si),centerY=cy-y0+d*d*(sign*.5*si+.18*co);
  const pad=Math.ceil(.56*d)+5;
  const x1=Math.max(0,Math.floor(centerX)-pad),y1=Math.max(0,Math.floor(centerY)-pad);
  const W=Math.min(w,Math.ceil(centerX)+pad)-x1,H=Math.min(h,Math.ceil(centerY)+pad)-y1;
  if(W<1||H<1)continue;
  const n=W*H,weight=new Float32Array(n),weighted=new Float32Array(n),lum=new Float32Array(n),mask=new Float32Array(n);
  for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){
   const p=(y1+j)*w+x1+i,k=p*4;
   const u=x1+i+x0-cx,v=y1+j+y0-cy;
   const a=sign*(u*co+v*si)-.5,b=v*co-u*si;
   const y=b+Math.min(.065,1.04*a*a);
   const L=Y[p],red=rgb[k]-rgb[k+1];
   const skin=ramp((red-1)/19)*ramp((L-58)/50);
   const feather=ramp((.338-Math.abs(a))/.125)*ramp((y-.108)/.068)*ramp((.345-y)/.105);
   mask[q]=skin*feather*ramp((b-.078)/.05);
   lum[q]=L;
   weight[q]=skin*ramp((y-.118)/.049)*ramp((b-.081)/.06)*ramp((L-63)/48);
   weighted[q]=weight[q]*L;
  }
  const den=blur(weight,W,H,r),num=blur(weighted,W,H,r),base=blur(lum,W,H,fine);
  const pixels=[],mix=[],delta=[];
  for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){
   if(mask[q]<.001||den[q]<.05)continue;
   const diff=num[q]/den[q]-base[q];
   const tone=Math.min(28,Math.max(-26,diff))+(base[q]-lum[q])*.27;
   pixels.push(4*((y1+j)*w+x1+i));mix.push(mask[q]*ramp((den[q]-.05)/.24));delta.push(tone);
  }
  band.push({pixels:Int32Array.from(pixels),mix:Float32Array.from(mix),delta:Float32Array.from(delta)})
 }
 return band
}
function prepare(src,w,h,L,mix,points,fw=w,fh=h,x0=0,y0=0){
 const rgb=new Uint8ClampedArray(src.length);grade(src,rgb,L,mix);
 const Y=new Float32Array(w*h);
 for(let j=0,k=0;j<Y.length;j++,k+=4)Y[j]=.299*rgb[k]+.587*rgb[k+1]+.114*rgb[k+2];
 const scale=Math.max(fw,fh)/1500,f=faceInfo(points,fw,fh);
 return {rgb,Y,w,h,scale,patch:facePatch(rgb,Y,w,h,f,x0,y0,L===table("Lily"))}
}
function render(cache,dst,s){
 const {rgb,Y,w,h,scale,patch}=cache;
 const D=s.detail/100,G=s.glow/100;
 if(!D&&!G)dst.set(rgb);
 else{
  if(D&&!cache.small){
   cache.small=blur(Y,w,h,Math.max(1,Math.round(scale)));
   cache.broad=blur(Y,w,h,Math.max(3,Math.round(6*scale)));
  }
  if(G&&!cache.spill){
   const mask=Y.map(v=>ramp((v-168)/72));
   cache.spill=blur(mask,w,h,Math.max(4,Math.round(19*scale)))
  }
  for(let i=0,k=0;i<Y.length;i++,k+=4){
   const y=Y[i];
   const delta=D?Math.max(-25,Math.min(25,.65*(y-cache.small[i])+.38*(y-cache.broad[i])))*D:0;
   const glow=G?.37*cache.spill[i]:0;
   for(let ch=0;ch<3;ch++)dst[k+ch]=rgb[k+ch]+delta+(255-rgb[k+ch])*glow;
   dst[k+3]=rgb[k+3]
  }
 }
 if(!patch||!(s.depth||s.warmth||s.light||s.high||s.soft||(D&&s.portrait!==false)||s.eye||s.lip||s.under))return;
 const {W,H,t,l,maps,highs,protect,r}=patch;
 if(s.soft&&!patch.low)patch.low=[0,1,2].map(ch=>{
  const a=new Float32Array(W*H);
  for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++)a[q++]=rgb[4*((j+t)*w+l+i)+ch];
  return blur(a,W,H,r)
 });
 if(s.eye&&!patch.eyes){
  const a=new Float32Array(W*H);
  for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++)a[q++]=Y[(j+t)*w+l+i];
  patch.eyes=blur(a,W,H,Math.max(1,Math.round(r*.68)))
 }
 for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){
  const p=(j+t)*w+i+l,k=p*4,hq=q*4;
  const smooth=maps[hq]*s.soft/100,lift=maps[hq+1]*s.light/100,eye=maps[hq+2]*s.eye/100,mouth=maps[hq+3]*s.lip/100;
  const suppress=highs[q]*s.high/100,protectDetail=protect[q]*D;if(!smooth&&!lift&&!eye&&!mouth&&!suppress&&!protectDetail)continue;
  const lily=s.look==='Lily';
  const strength=lily?eye*(-33*ramp((220-Y[p])/105)+Math.max(-14,Math.min(14,(Y[p]-patch.eyes[q])*.21))):eye?eye*(-23*ramp((184-Y[p])/95)+Math.max(-14,Math.min(14,(Y[p]-patch.eyes[q])*.45))):0;
  for(let ch=0;ch<3;ch++){
   const soften=smooth?smooth*(patch.low[ch][q]-rgb[k+ch]):0;
   const bright=lift*(s.look==='White'?(ch===0?31:18):(ch===0?17:21));
   const tint=mouth*(lily?(ch===0?-19:ch===1?-28:-24):(ch===0?22:ch===1?-2:-12));
   const reduce=protectDetail?protectDetail*.68*Math.max(-25,Math.min(25,.65*(Y[p]-cache.small[p])+.38*(Y[p]-cache.broad[p]))):0;dst[k+ch]+=soften+bright+strength+tint-suppress*(ch===0?13:39)-reduce;
  }
 }
 if(s.under&&s.portrait!==false){
  if(!patch.bands)patch.bands=underEyeLayer(cache);
  for(const {pixels,mix,delta} of patch.bands)for(let i=0;i<pixels.length;i++){
   const f=mix[i]*s.under/100,k=pixels[i];
   for(let c=0;c<3;c++)dst[k+c]+=f*(rgb[k+c]+delta[i]-dst[k+c]);
  }
 }

 if(patch.depth&&(s.depth||s.warmth)&&s.portrait!==false){
  const amount=s.depth/65,tint=s.warmth/100;
  for(let j=0,q=0;j<H;j++)for(let i=0;i<W;i++,q++){
   const dim=amount*patch.depth[q],warm=tint*patch.warmth[q];
   if(!dim&&!warm)continue;
   const k=4*((j+t)*w+i+l);
   dst[k]+=9*warm-dim;dst[k+1]-=1.7*warm+dim;dst[k+2]-=4*warm+.942*dim;
  }
 }
}

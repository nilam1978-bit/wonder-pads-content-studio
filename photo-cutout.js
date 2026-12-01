// Browser-only cutouts. The original photo is retained; only Apply changes the design.
// Engine: @imgly/background-removal 1.7.0 (AGPL-3.0), https://github.com/imgly/background-removal-js
let studioCutoutEnginePromise;
function loadStudioCutoutEngine(){
  if(!studioCutoutEnginePromise)studioCutoutEnginePromise=import('https://esm.sh/@imgly/background-removal@1.7.0?deps=onnxruntime-web@1.21.0&bundle').catch(error=>{studioCutoutEnginePromise=null;throw error;});
  return studioCutoutEnginePromise;
}
function loadCutoutImage(src){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    if(!/^(data:|blob:)/.test(src))image.crossOrigin='anonymous';
    image.onload=()=>image.naturalWidth&&image.naturalHeight?resolve(image):reject(Error('This photo has no image dimensions.'));
    image.onerror=()=>reject(Error('Could not open this photo. Try uploading it again.'));
    image.src=src;
  });
}
function cutoutWorkingSize(w,h){
  const scale=Math.min(1,1400/Math.max(w,h));
  return {w:Math.max(1,Math.round(w*scale)),h:Math.max(1,Math.round(h*scale))};
}
function cutoutCanvasBlob(canvas){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not prepare this photo.')),'image/png'));
}
async function removeStudioBackground(src,onProgress=()=>{}){
  onProgress('Preparing photo…');
  const image=await loadCutoutImage(src),size=cutoutWorkingSize(image.naturalWidth,image.naturalHeight);
  const canvas=document.createElement('canvas');canvas.width=size.w;canvas.height=size.h;
  const context=canvas.getContext('2d');if(!context)throw Error('Photo editing is unavailable in this browser.');
  context.drawImage(image,0,0,size.w,size.h);
  const input=await cutoutCanvasBlob(canvas);
  onProgress('Loading cutout engine. First use downloads the model…');
  const engine=await loadStudioCutoutEngine(),remove=engine.removeBackground||engine.default;
  if(typeof remove!=='function')throw Error('The cutout engine could not start.');
  return remove(input,{model:'isnet_fp16',device:'cpu',proxyToWorker:false,output:{format:'image/png',quality:1},
    progress:(key,current,total)=>onProgress(key.toLowerCase().includes('fetch')?'Downloading cutout model'+(total>0?' · '+Math.round(current/total*100)+'%':''):'Removing background…')});
}
function cutoutAlpha(context,w,h){
  const data=context.getImageData(0,0,w,h).data,alpha=new Uint8ClampedArray(w*h);
  for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
  return alpha;
}
function putCutoutAlpha(context,alpha,w,h){
  const image=context.createImageData(w,h);
  for(let i=0;i<alpha.length;i++){image.data[i*4]=255;image.data[i*4+1]=255;image.data[i*4+2]=255;image.data[i*4+3]=alpha[i];}
  context.putImageData(image,0,0);
}
function cutoutRelativeMask(original,result){
  const mask=new Uint8ClampedArray(result.length);
  for(let i=0;i<mask.length;i++)mask[i]=original[i]?Math.min(255,Math.round(result[i]*255/original[i])):0;
  return mask;
}
function equalCutoutAlpha(a,b){
  if(!a||!b||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
}
function cutoutBrushPoints(from,to,radius){
  const length=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(length/Math.max(1,radius*.22))),points=[];
  for(let i=1;i<=steps;i++)points.push({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps});
  return points;
}
function paintCutoutMask(context,from,to,radius,softness,mode){
  context.save();context.globalCompositeOperation=mode==='erase'?'destination-out':'source-over';
  for(const p of cutoutBrushPoints(from,to,radius)){
    const inner=Math.min(radius*.999,Math.max(.01,radius*(1-clamp(softness,0,95)/100))),gradient=context.createRadialGradient(p.x,p.y,inner,p.x,p.y,radius);
    gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(1,'rgba(255,255,255,0)');
    context.fillStyle=gradient;context.beginPath();context.arc(p.x,p.y,radius,0,Math.PI*2);context.fill();
  }
  context.restore();
}
function limitCutoutHistory(history,alpha){
  const next=[...history,alpha],limit=Math.max(1,Math.min(20,Math.floor(24*1024*1024/Math.max(1,alpha.byteLength))));
  return next.slice(-limit);
}
Object.assign(window,{loadCutoutImage,cutoutWorkingSize,removeStudioBackground,cutoutAlpha,putCutoutAlpha,cutoutRelativeMask,equalCutoutAlpha,cutoutBrushPoints,paintCutoutMask,limitCutoutHistory});

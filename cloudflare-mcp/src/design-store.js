export function ownerPrefix(login) {
  if(typeof login!=='string'||!/^[a-z0-9-]{1,39}$/i.test(login))throw Error('Invalid owner');
  return 'designs/'+login.toLowerCase()+'/';
}
export function designKey(login,id){
  if(typeof id!=='string'||!/^[a-z0-9_-]{1,100}$/i.test(id))throw Error('Use a design ID containing letters, digits, hyphens or underscores');
  return ownerPrefix(login)+id+'.json';
}
export function parseBackup(input){
  if(typeof input!=='string'||new TextEncoder().encode(input).length>5e6)throw Error('Use an editable backup smaller than 5 MB');
  const data=JSON.parse(input),project=data.__petal==='project'?data.project:data;
  if(!project||typeof project.name!=='string'||!Array.isArray(project.canvases)||!project.canvases.length||project.canvases.length>100)throw Error('Choose an editable Content Studio project backup');
  for(const page of project.canvases){
    if(!Number.isFinite(page.w)||!Number.isFinite(page.h)||page.w<=0||page.h<=0||page.w>10000||page.h>10000||!Array.isArray(page.elements)||page.elements.length>1000)throw Error('Invalid slide dimensions or elements');
  }
  return {__petal:'project',project};
}
export async function saveDesign(bucket,owner,id,input,previousVersion){
  const key=designKey(owner,id),backup=parseBackup(input);
  if(previousVersion!=null&&!/^[-a-z0-9]{1,128}$/i.test(previousVersion))throw Error('Invalid previous version');
  const headers=new Headers(previousVersion?{'If-Match':'"'+previousVersion+'"'}:{'If-None-Match':'*'});
  const saved=await bucket.put(key,JSON.stringify(backup),{onlyIf:headers,httpMetadata:{contentType:'application/json'},customMetadata:{name:backup.project.name.slice(0,200)}});
  if(!saved)throw Error('This cloud copy changed. Read it again before saving; to create another copy use a new design ID.');
  return {id,version:saved.etag,name:backup.project.name};
}

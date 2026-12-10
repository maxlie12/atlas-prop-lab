// Node 20+. Dry-run by default; explicitly authorize one credit-consuming job.
import fs from 'node:fs/promises';
import path from 'node:path';
const [mode,configFile,flag]=process.argv.slice(2);
const api='https://api.meshy.ai/openapi/v2';
function assert(ok,msg){if(!ok)throw new Error(msg)}
async function image(value){
  assert(typeof value==='string'&&value.length,'Missing image');
  if(/^https:\/\//i.test(value))return value;
  const ext=path.extname(value).toLowerCase(), mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[ext];
  assert(mime,'Use JPG, PNG or WebP');const b=await fs.readFile(value);
  assert(b.length<=20*1024*1024,'Image exceeds 20 MB');
  return 'data:'+mime+';base64,'+b.toString('base64');
}
async function request(endpoint,body){
  const key=process.env.MESHY_API_KEY;assert(key,'Set MESHY_API_KEY locally; never commit it');
  const r=await fetch(api+endpoint,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const data=await r.json();if(!r.ok)throw Error('Meshy HTTP '+r.status+'; inspect the request and provider dashboard. No automatic retry.');
  return data;
}
async function main(){
  if(mode==='status'){assert(/^[a-zA-Z0-9-]+$/.test(configFile||''),'Invalid task ID');console.log(JSON.stringify(await request('/tasks/'+configFile),null,2));return}
  assert(['generate','retexture'].includes(mode)&&configFile,'Usage: node scripts/meshy-texture.mjs generate|retexture config.json [--submit] OR status TASK_ID');
  assert(flag===undefined||flag==='--submit','Unknown flag');
  const c=JSON.parse(await fs.readFile(configFile,'utf8'));
  assert(Array.isArray(c.images)&&c.images.length>=1&&c.images.length<=4,'Use 1–4 images of the same object, front first');
  const refs=await Promise.all(c.images.map(image));
  const common={texture_model:'meshy-7',enable_pbr:true,texture_resolution:'2k',target_formats:['glb']};
  let body,endpoint;
  if(mode==='generate'){
    endpoint='/multi-image-to-3d';body={...common,image_urls:refs,ai_model:'meshy-7.5',should_texture:true,should_remesh:true,topology:'triangle',target_polycount:30000};
  }else{
    assert(Boolean(c.taskId)!==Boolean(c.modelUrl),'Choose exactly one taskId or HTTPS modelUrl');
    assert(!c.modelUrl||/^https:\/\//i.test(c.modelUrl),'modelUrl must be HTTPS');
    assert(!c.uvMode||['auto','preserve','regenerate'].includes(c.uvMode),'Invalid uvMode');
    endpoint='/retexture';body={...common,...(c.taskId?{input_task_id:c.taskId}:{model_url:c.modelUrl}),multiview_image_urls:refs,uv_mode:c.uvMode||'auto'};
  }
  if(flag!=='--submit'){console.log(JSON.stringify({endpoint,body:{...body,...(body.image_urls?{image_urls:refs.map(()=> '[reference image]')}:{}),...(body.multiview_image_urls?{multiview_image_urls:refs.map(()=> '[reference image]')}:{})},notice:'Dry run only. Check actual credit balance, API plan and price before --submit.'},null,2));return}
  const task=await request(endpoint,body);console.log(JSON.stringify({id:task.id,status:task.status,next:'node scripts/meshy-texture.mjs status '+task.id},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});

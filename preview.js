const previewSettings={getItem:k=>sessionStorage.getItem('titan-preview-rc30:'+k),setItem:(k,v)=>sessionStorage.setItem('titan-preview-rc30:'+k,v)};

const $=id=>document.getElementById(id), E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let token='',profile=null,projects=[],active=null,tab='Overall',data={},seq=0;const tabs=['Overall','Projects','Buildings','Master Inventory','Model Assignment','Access Control','CCTV','Supply','Installation','Registration','Camera Explorer','Servers','Network','Accessories','Other','Spare Parts','Maintenance','Export'];
const layout=document.querySelector('.layout');layout.hidden=true;layout.style.display='none';document.querySelectorAll('.sidebar > button,.sidebar > input').forEach(x=>x.remove());const signout=document.createElement('button');signout.textContent='Sign out';signout.onclick=()=>location.reload();document.querySelector('.sidebar').append(signout);
const sample={can_view:true,can_view_dashboard:true,can_issue:true,can_install:true,can_register:true,category_restricted:true};
function makePeople(){return [
 {id:'1',name:'Sample User 01',email:'sample1@example.test',role:'engineer',active:true,lastLogin:'2026-12-10T14:20Z',project:sample,categories:{CCTV:sample,Network:{can_view:true,can_install:true}}},
 {id:'2',name:'Sample User 02',email:'sample2@example.test',role:'viewer',active:true,lastLogin:'2026-12-09T08:12Z',project:{can_view:true,can_view_dashboard:true},categories:{}},
 {id:'3',name:'Sample User 03',email:'sample3@example.test',role:'engineer',active:true,pending:true,project:{can_view:true},categories:{}},
 {id:'4',name:'Sample User 04',email:'sample4@example.test',role:'engineer',active:false,project:{},categories:{}}
];
}
function simulateAdmin(demoPeople,{action,body}){
 if(action==='list')return {users:structuredClone(demoPeople)};
 const person=demoPeople.find(u=>u.id===body.id);
 if(action==='invite'){
  if(demoPeople.some(u=>u.email.toLowerCase()===body.email.toLowerCase()))throw Error('Account already exists');
  demoPeople.unshift({...body,id:String(demoPeople.length+1),active:true,pending:true});
 }
 if(action==='save')Object.assign(person,body);
 if(action==='enable'||action==='disable')person.active=action==='enable';
 return {message:'Demo only · Changes reset when you reload. No email was sent.'};
}
// Project-scoped, session-only simulation. No backend client.
const spaces=new Map();
const sampleProjects=[
 {id:'p1',project_code:'PX-01',project_name:'Orbit Plaza'},
 {id:'p2',project_code:'PX-02',project_name:'Lumen Gardens'},
 {id:'p3',project_code:'PX-03',project_name:'Nova Studios'}
];
const operator={user_id:'sim',full_name:'Preview Admin',is_active:true,role:'super_admin'};
const systems=['CCTV','Access Control','Network','Servers','Accessories'];
const day=n=>new Date(Date.now()+86400000*n).toISOString().slice(0,10);
function spaceFor(project,scale){
 const s={locations:[],inventory:[],devices:[],categories:systems.map(category_key=>({category_key,display_name:category_key,active:true})),users:[operator],events30:[],work30:[],people:makePeople(),project_permissions:[],category_permissions:[]};
 spaces.set(project.id,s);
 if(!scale)return;
 for(let i=0;i<9;i++)s.locations.push({id:project.id+'l'+i,building:['Atrium','Gallery','Tower'][i%3],floor:String(Math.floor(i/3))});
 systems.forEach((category,j)=>{
  const total=[90,54,42,12,24][j]*scale;
  for(let i=0;i<total+2;i++){
   const n=String(s.inventory.length+1).padStart(4,'0'),id=project.id+'s'+n,serial=project.project_code+'-DEMO-'+n;
   const model=['VX-4100-SAMPLE-WIDE','AX-125-CONTROLLER','NX-48-POE','SR-04','KIT-17'][j];
   s.inventory.push({id,model,serial,category,spare:i>=total,version:1});
   if(i>=total)continue;
   const ratio=i/total,level=.16*scale+.04*j,installed=ratio<level+.16;
   s.devices.push({id:'D'+id,device_id:installed?project.project_code+'-'+n:'',location_id:installed?s.locations[i%9].id:null,inventory_id:id,model,category,supply_status:ratio<level+.36?'Supplied':'Pending',install_status:installed?'Installed':'Pending',registered:ratio<level,version:1});
  }
 });
 const t=(en,ar)=>L(en,ar);
 const items=[
 ['plan',{category:'Network',title:t('Network commissioning','تشغيل الشبكة'),start:day(-24),due:day(12),state:'active'}],
 ['plan',{category:'CCTV',title:t('Camera acceptance','استلام الكاميرات'),start:day(-40),due:day(5),state:'active'}],
 ['issue',{category:'CCTV',title:t('Adjust atrium camera angle','ضبط زاوية كاميرا البهو'),owner:'Field 01',due:day(2),state:'open'}],
 ['test',{category:'CCTV',title:s.devices[0].device_id,device:s.devices[0].id,state:'passed',checks:[true,true,true]}]];
 if(scale<3)items.push(['issue',{category:'Network',title:t('Check rack labels','مراجعة ملصقات الرفوف'),owner:'Field 02',due:day(4),state:'working'}]);
 items.forEach(([p_kind,p_data],i)=>saveSample(s,{p_project:project.id,p_kind,p_data,p_version:0,p_id:project.id+'w'+i}));
}
function recordSample(s,pid,source,before,after){
 s.events30.unshift({id:s.events30.length+1,source,project_id:pid,actor:'sim',actor_name:operator.full_name,verb:before?'UPDATE':'INSERT',before_data:before,after_data:structuredClone(after),created_at:new Date().toISOString()});
}
function saveSample(s,a){
 const row=s.work30.find(x=>x.id===a.p_id);
 if((row?.version||0)!==a.p_version)throw Error('Version conflict');
 const now=new Date().toISOString();
 const out={id:a.p_id,project_id:a.p_project,kind:a.p_kind,category:a.p_data.category,payload:a.p_data,version:a.p_version+1,created_at:row?.created_at||now,updated_at:now,closed_at:a.p_data.state==='closed'?now:null};
 recordSample(s,a.p_project,'titan_work30',row?structuredClone(row):null,out);
 if(row)Object.assign(row,out);else s.work30.unshift(out);
 return out;
}
function advanceSample(a){
 const s=[...spaces.values()].find(x=>x.devices.some(d=>d.id===a.p_device)),d=s?.devices.find(x=>x.id===a.p_device);
 if(!d||d.version!==a.p_version)throw Error('Version conflict');
 const prev=structuredClone(d);
 if(a.p_stage==='issue'&&d.supply_status!=='Supplied')d.supply_status='Supplied';
 else if(a.p_stage==='install'&&d.supply_status==='Supplied'&&d.install_status!=='Installed'&&a.p_location&&a.p_label)Object.assign(d,{install_status:'Installed',location_id:a.p_location,device_id:a.p_label});
 else if(a.p_stage==='register'&&d.install_status==='Installed'&&!d.registered)Object.assign(d,{registered:true,mac:a.p_mac,ip:a.p_ip,server_id:a.p_server});
 else throw Error(L('Review the device stage','راجع مرحلة الجهاز'));
 d.version++;recordSample(s,[...spaces].find(x=>x[1]===s)[0],'titan_devices',prev,d);return d;
}
async function req(path,opts={}){
 const [route,query]=path.split('?'),args=new URLSearchParams(query),table=route.split('/').pop().replace(/^titan_/,'');
 const a=opts.body?JSON.parse(opts.body):{};
 const pid=a.p_project||a.projectId||args.get('project_id')?.slice(3)||active?.id;
 const s=spaces.get(pid);
 if(table==='titan-admin')return simulateAdmin(s.people,a);
 if(table==='work30_save')return saveSample(s,a);
 if(table==='update_stage')return advanceSample(a);
 if(opts.method==='POST'){
  if(table==='projects'){
   if(!a.project_name||!a.project_code||sampleProjects.some(p=>p.project_code===a.project_code))throw Error(L('Use a unique sample project code','استخدم رمز مشروع تجريبي فريد'));
   const pr={...a,id:crypto.randomUUID()};sampleProjects.push(pr);spaceFor(pr,0);return [pr]
  }
  if(table==='create_location'){
   s.locations.push({id:crypto.randomUUID(),building:a.p_building,floor:a.p_floor,building_code:a.p_building_code,floor_code:a.p_floor_code});return true
  }
  if(table==='prefix_list17c')return [];
  throw Error(L('View only in this preview. Try Field work & sync.','للعرض فقط في المعاينة. جرّب العمل الميداني والمزامنة.'));
 }
 const start=Number(args.get('offset')||0),end=start+Number(args.get('limit')||500);
 if(table==='projects')return sampleProjects.slice(start,end);
 const list=s?.[table]||[];
 return structuredClone(list.slice(start,end).map(x=>({...x,project_id:pid})));
}
const tableOrder={
 titan_project_permissions:'user_id',titan_category_permissions:'user_id,category_key',
 titan_users:'user_id',titan_project_tabs:'tab_key',titan_categories:'category_key',
 titan_device_types:'type_key',titan_custom_fields:'type_key,field_key',
 titan_category_fields:'category_key,field_key'
};
async function rows(t,q=''){
 const out=[],filter=new URLSearchParams(q).get('project_id');
 const expected=filter?.startsWith('eq.')?filter.slice(3):null;
 for(let offset=0;;offset+=500){
  const page=await req('/sample/'+t+'?select=*'+q+'&order='+(tableOrder[t]||'id')+'&limit=500&offset='+offset);
  if(!Array.isArray(page))throw Error('Incomplete response for '+t);
  if(page.some(r=>!r||typeof r!=='object'||Array.isArray(r)||(expected&&r.project_id!==expected)))
   throw Error('Inconsistent project data. Please reload.');
  out.push(...page);
  if(page.length<500)return out;
 }
}
// Commit a complete project snapshot only if it is still the selected one.
let projectState='idle';
const projectKeys=['inventory','locations','devices','project_tabs','categories','device_types','custom_fields','category_fields','project_permissions','category_permissions'];
function projectNotice(project,error){
 const host=$('main'),failed=!!error;
 $('nav').replaceChildren();
 const label=document.querySelector('.ui17project');
 if(label)label.textContent=project?.project_code||'';
 host.setAttribute('aria-busy',String(!failed));
 const section=document.createElement('section');
 section.className='panel';section.setAttribute('role',failed?'alert':'status');
 const h=document.createElement('h2');
 h.textContent=(failed?'Could not load ':'Loading ')+(project?.project_name||'project');
 const detail=document.createElement('p');
 detail.textContent=failed?'Project data is unavailable. '+error.message:'Loading sample project…';
 section.append(h,detail);
 if(failed){
  const retry=document.createElement('button');
  retry.type='button';retry.id='retryProject';retry.textContent='Retry loading project';
  retry.onclick=()=>{if(projectState!=='error'||!section.isConnected)return;retry.disabled=true;switchProject(project?.id)};
  section.append(retry);
 }
 host.replaceChildren(section);
}
async function switchProject(id){
 const project=projects.find(p=>p.id===id);
 if(!project&&projects.length){$('project').value=active?.id||'';return false}
 const n=++seq;
 active=null;data={};projectState='loading';
 if(project)$('project').value=id;
 projectNotice(project);
 try{
  let snapshot={};
  if(project){
   const q='&project_id=eq.'+encodeURIComponent(id);
   const results=await Promise.all(projectKeys.map(k=>rows('titan_'+k,q)));
   if(n!==seq)return false;
   snapshot=Object.fromEntries(projectKeys.map((k,i)=>[k,results[i]]));
  }
  if(n!==seq)return false;
  active=project;data=snapshot;projectState='ready';if(active&&navigator.onLine)queue30.flush().catch(()=>{});tab=project?'Overall':'Projects';
  $('main').setAttribute('aria-busy','false');render();return true;
 }catch(e){
  if(n!==seq)return false;
  active=null;data={};projectState='error';projectNotice(project,e);
  return false;
 }
}
async function reloadCurrent(id){
 if(projectState!=='ready'||active?.id!==id)return false;
 return switchProject(id);
}
function allTabs(){return [...new Set([...tabs.filter(t=>!['CCTV','Access Control','Servers','Network','Accessories','Other'].includes(t)||profile.role==='super_admin'||(data.categories||[]).some(c=>c.category_key===t)),...(data.categories||[]).filter(c=>c.active).sort((a,b)=>a.sort_order-b.sort_order).map(c=>c.category_key)])]}function categoryName(k){return (data.categories||[]).find(x=>x.category_key===k)?.display_name||k}async function go(t){if(projectState!=='ready')return;tab=t;render();if(!active||!(data.categories||[]).some(c=>c.category_key===t))return;let pid=active.id,n=seq;try{let q="&project_id=eq."+pid;let [types,fields,devices,common]=await Promise.all(["device_types","custom_fields","devices","category_fields"].map(k=>rows("titan_"+k,q)));if(active?.id!==pid||seq!==n||tab!==t||!$("main").querySelector("#cloudstatus"))return;Object.assign(data,{device_types:types,custom_fields:fields,devices,category_fields:common});render()}catch(e){let el=$("cloudstatus");if(el&&tab===t&&active?.id===pid)el.textContent="Refresh failed: "+e.message}}function table(cols,rs){return '<div class="cloudtable'+(['Model','ModelName'].includes(cols[0])?' models':'')+'"><table><thead><tr>'+cols.map(c=>'<th>'+E(c)+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>'<tr>'+r.map(v=>'<td>'+E(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}function metric(n,v){return `<div class="metric"><small>${E(n)}</small><h2>${E(v)}</h2></div>`}
function render(){let cfg=new Map((data.project_tabs||[]).map(x=>[x.tab_key,x]));let nav=allTabs().filter(t=>cfg.get(t)?.visible!==false&&!(data.categories||[]).some(c=>c.category_key===t&&!c.active)).sort((a,b)=>(cfg.get(a)?.sort_order??allTabs().indexOf(a))-(cfg.get(b)?.sort_order??allTabs().indexOf(b)));if(!nav.includes(tab))tab=nav[0]||'Projects';$('nav').innerHTML=nav.map(t=>`<button class="navbtn ${t===tab?'active':''}" data-tab="${E(t)}">${E(cfg.get(t)?.display_name||categoryName(t))}</button>`).join('');for(const b of $('nav').querySelectorAll('[data-tab]'))b.onclick=()=>go(b.dataset.tab);let inv=data.inventory||[],dev=data.devices||[],loc=data.locations||[], cams=dev.filter(d=>/cctv|camera/i.test(d.category)),stock=inv.filter(x=>!x.spare),h=`<div class="topbar"><div><h2>${E(cfg.get(tab)?.display_name||categoryName(tab))}</h2><div class="sub">${E(active?.project_name||'No projects')} · ${E(profile.full_name)} (${E(profile.role)})</div></div><button onclick="switchProject(active?.id)">Refresh</button></div><p id="cloudstatus">Use Field work & sync for offline entries.</p>`;if(tab==='Overall'){h+=`<div class="hero"><h2>${stock.length}</h2>Main stock</div><div class="cards">${metric('Total inventory',inv.length)}${metric('Spare',inv.length-stock.length)}${metric('Camera stock',stock.filter(x=>/cctv|camera/i.test(x.category)).length)}${metric('Installed cameras',cams.filter(x=>x.install_status==='Installed').length)}${metric('Registered cameras',cams.filter(x=>x.registered&&x.install_status==='Installed').length)}</div><h3>Categories</h3><div class="cards">${(data.categories||[]).map(c=>metric(c.display_name,stock.filter(x=>x.category===c.category_key).length)).join('')}</div>`}else if(tab==='Projects')h+=table(['Code','Name'],projects.map(p=>[p.project_code,p.project_name]));else if(tab==='Buildings')h+=table(['Building','Floor','Building code','Floor code'],loc.map(x=>[x.building,x.floor,x.building_code,x.floor_code]));else if(['Master Inventory','Model Assignment','Spare Parts'].includes(tab)){let a=tab==='Spare Parts'?inv.filter(x=>x.spare):inv;h+=table(['Model','Serial','Category','Stock'],a.map(x=>[x.model,x.serial,categoryName(x.category),x.spare?'Spare':'Main']))}else if(['CCTV','Access Control','Servers','Network','Accessories','Other','Supply','Installation','Registration','Camera Explorer'].includes(tab)){let cats={'CCTV':/cctv|camera/i,'Access Control':/access control/i,'Servers':/server|storage/i,'Network':/network/i,'Accessories':/accessor/i,'Other':/^other$/i};let a=cats[tab]?dev.filter(x=>cats[tab].test(x.category)):tab==='Camera Explorer'?cams:dev;h+=table(['Device ID','Model','Supply','Installation','Registered','MAC','IP'],a.map(x=>[x.device_id,x.model,x.supply_status,x.install_status,x.registered?'Yes':'No',x.mac,x.ip]))}else if((data.categories||[]).some(c=>c.category_key===tab)){let a=inv.filter(x=>x.category===tab);h+=`<div class="cards">${metric('Main stock',a.filter(x=>!x.spare).length)}${metric('Spare stock',a.filter(x=>x.spare).length)}${metric('Installed',dev.filter(x=>x.category===tab&&x.install_status==='Installed').length)}</div>`+table(['Model','Serial','Stock','Device ID','Supply','Installation'],a.map(x=>{let d=dev.find(d=>d.inventory_id===x.id);return [x.model,x.serial,x.spare?'Spare':'Main',d?.device_id||'',d?.supply_status||'',d?.install_status||'']}))}else h+='<div class="panel">This module is not connected in this preview.</div>';$('main').innerHTML=h;editPanel()}

let busy=false;
const rpc=(name,args)=>req('/sample/rpc/'+name,{method:'POST',body:JSON.stringify(args)},
 args.p_preview===true||['titan_prefix_hint17c','titan_prefix_list17c'].includes(name));
function editPanel(){
 const admin=profile.role==='super_admin', engineer=profile.role==='engineer';if(!admin&&!engineer)return;
 const pid=active?.id, inv=data.inventory||[], dev=data.devices||[], loc=data.locations||[];
 const opt=(a,label)=>a.map(x=>`<option value="${E(x.id)}">${E(label(x))}</option>`).join('');
 const field=(n,label,type='text')=>`<label>${label}<input name="${n}" type="${type}" required></label>`;
 const select=(n,label,options)=>`<label>${label}<select name="${n}" required><option value="">Select…</option>${options}</select></label>`;
 const models=[...new Set(inv.map(x=>x.model))].map(x=>({id:x}));
 const form=(action,title,fields)=>`<form data-action="${action}" class="editform"><h3>${title}</h3>${fields}<button type="submit">Save</button></form>`;
 let h='';
 if(tab==='Projects'&&admin)h+=form('project','Create project',field('code','Project code')+field('name','Project name'));
 if(pid&&tab==='Buildings'&&admin)h+=form('location','Add building / floor',field('building','Building')+field('floor','Floor')+field('bc','Building code')+field('fc','Floor code'));
 if(pid&&tab==='Master Inventory')h+=form('import','Import serials (paste JSON array)',`<textarea name="items" required placeholder='[{"ModelName":"MODEL","Serial":"SERIAL"}]'></textarea>`);
 if(pid&&tab==='Model Assignment')h+=form('assign','Assign model',select('model','Model',opt(models,x=>x.id))+select('category','Category',opt((data.categories||[]).filter(x=>x.active).sort((a,b)=>a.sort_order-b.sort_order).map(x=>({id:x.category_key,name:x.display_name})),x=>x.name)));
 if(pid&&tab==='Spare Parts')h+=form('spare','Set spare quantity',select('model','Model',opt(models,x=>x.id))+field('qty','Spare quantity','number'));
 if(pid&&tab==='Supply')h+=form('create','Create device from main stock',select('inventory','Stock',opt(inv.filter(x=>!x.spare&&x.category!=='Unassigned'&&!dev.some(d=>d.inventory_id===x.id)),x=>x.model+' / '+x.serial)))+form('issue','Issue device',select('device','Device',opt(dev.filter(x=>x.supply_status!=='Supplied'),x=>x.model+' / '+x.id)));
 if(pid&&tab==='Installation')h+=form('install','Install device',select('device','Device',opt(dev.filter(x=>x.supply_status==='Supplied'&&x.install_status!=='Installed'&&!x.registered),x=>x.model+' / '+x.id))+select('location','Location',opt(loc,x=>x.building+' / '+x.floor))+field('label','Device ID'));
 if(pid&&tab==='Registration')h+=form('register','Register camera',select('device','Camera',opt(dev.filter(x=>x.category==='CCTV'&&x.install_status==='Installed'&&!x.registered),x=>x.device_id))+field('mac','MAC')+field('ip','IPv4')+select('server','Installed server',opt(dev.filter(x=>x.category==='Servers'&&x.install_status==='Installed'),x=>x.device_id)));
 if(!h)return;const panel=document.createElement('section');panel.className='editpanel';panel.innerHTML='<p>Preview · Simulated operations</p><p role="status" class="editstatus"></p>'+h;$('main').append(panel);
 panel.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();if(busy||active?.id!==pid)return;busy=true;const b=f.querySelector('button'),status=panel.querySelector('.editstatus');b.disabled=true;let v=Object.fromEntries(new FormData(f));try{let a=f.dataset.action,r;
 if(a==='project'){r=await req('/sample/titan_projects',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({project_code:v.code.trim(),project_name:v.name.trim(),created_by:profile.user_id})});projects=await rows('titan_projects');$('project').innerHTML=opt(projects,x=>x.project_code+' — '+x.project_name);$('project').value=r[0].id;if(!await switchProject(r[0].id))return;}
 else{if(a==='location')r=await rpc('titan_create_location',{p_project:pid,p_building:v.building,p_floor:v.floor,p_building_code:v.bc,p_floor_code:v.fc});if(a==='import')r=await rpc('titan_import_inventory',{p_project:pid,p_rows:JSON.parse(v.items)});if(a==='assign')r=await rpc('titan_assign_models',{p_project:pid,p_model:v.model,p_category:v.category});if(a==='spare')r=await rpc('titan_manage_spares',{p_project:pid,p_model:v.model,p_spare_qty:Number(v.qty)});if(a==='create')r=await rpc('titan_create_device',{p_project:pid,p_inventory:v.inventory});if(['issue','install','register'].includes(a)){let d=dev.find(x=>x.id===v.device);if(!d)throw Error('Select device');let args={p_device:d.id,p_version:d.version,p_stage:a};if(a==='install')Object.assign(args,{p_location:v.location,p_label:v.label});if(a==='register')Object.assign(args,{p_mac:v.mac,p_ip:v.ip,p_server:v.server});r=await rpc('titan_update_stage',args)}if(active?.id===pid){let t=tab;if(!await reloadCurrent(pid))return;go(t)}}
 if(a!=='project'&&active?.id!==pid)return;let target=$('main').querySelector('.editstatus')||$('cloudstatus');if(target)target.textContent='Saved in this preview. '+(typeof r==='object'&&r?.added!==undefined?`Added: ${r.added}; skipped: ${r.skipped}`:'');
 }catch(err){status.textContent=err.message}finally{busy=false;b.disabled=false}});
}

const oldRender=render;
render=function(){oldRender();if(profile.role==='super_admin'&&active){let b=document.createElement('button');b.textContent='Admin Settings';b.onclick=settings; $('nav').append(b)}if(active&&tab==='Master Inventory'&&(profile.role==='super_admin'||myPerm11()?.can_export)){let b=document.createElement('button');b.textContent='Export inventory (Excel CSV)';b.onclick=()=>{let clean=v=>{let x=String(v??'');if(/^[\s]*[=+\-@]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"'};let csv=[['ModelName','Serial','Category','Stock'],...(data.inventory||[]).map(x=>[x.model,x.serial,categoryName(x.category),x.spare?'Spare':'Main'])].map(r=>r.map(clean).join(',')).join('\r\n');let u=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));let a=document.createElement('a');a.href=u;a.download='TITAN-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};$('main').append(b)}};
function categoryForm(c){return `<form class="editform" data-kind="category" data-key="${E(c?.category_key||'')}" data-version="${c?.version||0}"><b>${c?'Edit category':'Add category'}</b><input name="name" required maxlength="80" placeholder="Category name" value="${E(c?.display_name||'')}"><input name="order" type="number" min="0" max="1000" required value="${c?.sort_order??100}"><label>Active <input name="active" type="checkbox" ${c?.active!==false?'checked':''}></label><button>Save category</button></form>`}function typeForm(t,cats){return `<form class="editform" data-kind="type" data-key="${E(t?.type_key||'')}" data-version="${t?.version||0}"><b>${t?'Edit device type':'Add device type (automatic key)'}</b><input name="name" required maxlength="80" placeholder="Display name" value="${E(t?.display_name||'')}"><select name="category" required>${cats.filter(c=>c.active||t?.base_category===c.category_key).map(c=>`<option value="${E(c.category_key)}" ${t?.base_category===c.category_key?'selected':''}>${E(c.display_name)}</option>`).join('')}</select><label>Active <input name="active" type="checkbox" ${t?.active!==false?'checked':''}></label><button>Save type</button></form>`}async function settings(message=''){
 if(!active||profile.role!=='super_admin')return;
 const pid=active.id,generation=seq,m=$('main');
 const current=()=>generation===seq&&active?.id===pid;
 const refreshSettings=async(form,notice)=>{
  if(!form.isConnected||!current())return;
  if(await reloadCurrent(pid))await settings(notice);
 };
 m.innerHTML='<h2>Admin Settings</h2><p>Loading…</p>';const loading=m.lastChild;try{let q='&project_id=eq.'+pid;let [cfg,types,fields,categories,common]=await Promise.all(['titan_project_tabs','titan_device_types','titan_custom_fields','titan_categories','titan_category_fields'].map(t=>rows(t,q)));if(!current()||!loading.isConnected)return;let map=new Map(cfg.map(x=>[x.tab_key,x]));m.innerHTML='<h2>Admin Settings</h2><p id="settingsstatus" role="status"></p><details class="tree-nav"><summary>Navigation settings</summary>'+allTabs().map((t,i)=>{let c=map.get(t);return `<form class="editform" data-kind="tab" data-key="${E(t)}" data-version="${c?.version??0}"><b>${E(categoryName(t))}</b><input name="name" required maxlength="80" value="${E(c?.display_name??categoryName(t))}"><input name="order" type="number" min="0" max="1000" required value="${c?.sort_order??i}"><label>Visible <input name="visible" type="checkbox" ${c?.visible!==false?'checked':''}></label><button>Save</button></form>`}).join('')+'</details>'+systemTree(categories,types,fields,common);const feedback=$('settingsstatus');feedback.textContent=typeof message==='string'?message:'';m.querySelectorAll('.tree-node form').forEach(f=>{for(const [name,label] of [['name','Name'],['order','Display order'],['format','Field type'],['category','Category'],['type','Device type']]){let el=f.elements[name];if(!el)continue;let l=document.createElement('label');l.className='tree-label';l.textContent=label;el.before(l);l.append(el)}let format=f.elements.format,options=f.elements.options;if(format&&options){let toggle=()=>{options.hidden=format.value!=='dropdown'};format.addEventListener('change',toggle);toggle()}});m.querySelectorAll('[data-delete-field]').forEach(b=>b.onclick=async()=>{let f=b.closest('form');if(busy||active?.id!==pid||!confirm('Delete this field permanently? Fields with saved values cannot be deleted.'))return;busy=true;b.disabled=true;try{await rpc(f.dataset.scope==='category'?'titan_delete_category_field':'titan_delete_field',{p_project:pid,p_type:f.elements.type.value,p_key:f.dataset.key,p_version:Number(f.dataset.version)});await refreshSettings(f,'Field deleted.')}catch(e){feedback.textContent=e.message}finally{busy=false;b.disabled=false}});m.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();if(busy||active?.id!==pid)return;busy=true;let b=f.querySelector('button');b.disabled=true;let v=Object.fromEntries(new FormData(f));try{let k=f.dataset.kind;if(k==='tab'){let version=await rpc('titan_save_tab',{p_project:pid,p_tab:f.dataset.key,p_name:v.name,p_order:Number(v.order),p_visible:!!v.visible,p_expected_version:Number(f.dataset.version)});await refreshSettings(f,'Saved.')}else{if(k==='category'){await rpc('titan_save_category',{p_project:pid,p_key:f.dataset.key,p_name:v.name,p_order:Number(v.order),p_active:!!v.active,p_version:Number(f.dataset.version)});}else if(k==='type')await rpc('titan_save_device_type',{p_project:pid,p_key:f.dataset.key,p_name:v.name,p_category:v.category,p_active:!!v.active,p_version:Number(f.dataset.version)});else await rpc(f.dataset.scope==='category'?'titan_define_category_field':'titan_define_field',{p_project:pid,p_type:v.type,p_key:f.dataset.key||'',p_name:v.name,p_format:v.format,p_active:!!v.active,p_order:Number(v.order),p_required:!!v.required,p_options:v.options.split('\n').map(x=>x.trim()).filter(Boolean),p_version:Number(f.dataset.version||0)});await refreshSettings(f,'Saved.')}}catch(e){feedback.textContent=e.message}finally{busy=false;b.disabled=false}})}catch(e){if(current()&&loading.isConnected)m.textContent=e.message}}


function systemTree(categories,types,fields,common=[]){
 const details=(title,body,cls='')=>`<details class="tree-node ${cls}"><summary>${title}</summary><div class="tree-body">${body}</div></details>`;
 return '<h3>System Builder</h3><p>Choose Common Fields for all devices, or a device type for specific fields.</p>'+[...categories].sort((a,b)=>a.sort_order-b.sort_order).map(c=>{
 let ts=types.filter(t=>t.base_category===c.category_key);
 return details(E(c.display_name)+(c.active?'':' (Inactive)')+` <small>${ts.length} types</small>`,details('Edit category',categoryForm(c),'tree-action')+details('Common Fields',common.filter(f=>f.category_key===c.category_key).sort((a,b)=>a.sort_order-b.sort_order).map(f=>details(E(f.display_name),fieldForm({...f,type_key:c.category_key},[{type_key:c.category_key,display_name:c.display_name}],true),'tree-field')).join('')+details('+ Add Common Field',fieldForm(null,[{type_key:c.category_key,display_name:c.display_name}],true),'tree-action'),'tree-type')+ts.map(t=>{
 let fs=fields.filter(f=>f.type_key===t.type_key).sort((a,b)=>a.sort_order-b.sort_order);
 return details(E(t.display_name)+(t.active?'':' (Inactive)')+` <small>${fs.length} fields</small>`,details('Edit device type',typeForm(t,categories),'tree-action')+fs.map(f=>details(E(f.display_name)+' <small>'+E(f.field_type)+(f.required?' · Required':'')+(f.active?'':' · Inactive')+'</small>',fieldForm(f,[t]),'tree-field')).join('')+details('+ Add field',fieldForm(null,[t]),'tree-action'),'tree-type');
 }).join('')+details('+ Add device type',typeForm(null,[c]),'tree-action'),'tree-category');
 }).join('')+details('+ Add category',categoryForm(null),'tree-action');
}

function fieldForm(f,types,common=false){return `<form class="editform" data-kind="field" data-scope="${common?'category':'type'}" data-key="${E(f?.field_key||'')}" data-version="${f?.version||0}"><b>${f?'Edit field':'Add field (automatic key)'}</b><select name="type">${types.filter(t=>!f||t.type_key===f.type_key).map(t=>`<option value="${E(t.type_key)}">${E(t.display_name)}</option>`).join('')}</select><input name="name" required maxlength="80" placeholder="Display name" value="${E(f?.display_name||'')}"><select name="format">${['text','number','boolean','date','ip','mac','dropdown'].filter(t=>!f||t===f.field_type).map(t=>`<option>${t}</option>`).join('')}</select><textarea name="options" placeholder="Dropdown options, one per line" ${f?'readonly':''}>${E((f?.options||[]).join('\n'))}</textarea><input name="order" type="number" min="0" max="1000" value="${f?.sort_order??100}" required><label>Required <input name="required" type="checkbox" ${f?.required?'checked':''}></label><label>Active <input name="active" type="checkbox" ${f?.active!==false?'checked':''}></label><button>Save field</button>${f?'<button type="button" data-delete-field>Delete field</button>':''}</form>`}
const render10=render;render=function(){render10();if(!active||!(data.categories||[]).some(c=>c.category_key===tab))return;
const pid=active.id,category=tab,ds=(data.devices||[]).filter(d=>d.category===category),ts=(data.device_types||[]).filter(t=>t.base_category===category&&t.active),columns=[...(data.category_fields||[]).filter(f=>f.category_key===category),...(data.custom_fields||[]).filter(f=>ts.some(t=>t.type_key===f.type_key))].filter(f=>f.active).sort((a,b)=>a.sort_order-b.sort_order);
const tbl=$('main').querySelector('.cloudtable table');if(!tbl||!columns.length)return;const editable=allowed11('fields',category),header=tbl.tHead.rows[0];for(const f of columns){let th=document.createElement('th');th.textContent=f.display_name;header.append(th)}if(editable){let th=document.createElement('th');th.textContent='Action';header.append(th)}
const built=['CCTV','Access Control','Servers','Network','Accessories','Other'].includes(category);const patterns={'CCTV':/cctv|camera/i,'Access Control':/access control/i,'Servers':/server|storage/i,'Network':/network/i,'Accessories':/accessor/i,'Other':/^other$/i};const records=built?(data.devices||[]).filter(d=>patterns[category].test(d.category)):(data.inventory||[]).filter(i=>i.category===category).map(i=>ds.find(d=>d.inventory_id===i.id));
const note=document.createElement('p');note.setAttribute('role','status');note.textContent=editable?'Edit field values in the table, then save each device.':'Read only: Edit Field Values permission is not granted.';$('main').append(note);
Array.from(tbl.tBodies[0].rows).forEach((r,i)=>{const d=records[i],inputs=[];for(const f of columns){const td=r.insertCell();if(!d||d.category!==category||(!f.category_key&&d.type_key!==f.type_key)){td.textContent='—';continue}const value=d.details?.custom_fields?.[f.field_key];if(!editable){td.textContent=value==null?'':String(value);continue}const el=document.createElement(['dropdown','boolean'].includes(f.field_type)?'select':'input');el.setAttribute('aria-label',f.display_name);el.required=f.required;el.style.minWidth='100px';el.style.width='100%';if(el.tagName==='SELECT'){for(const v of ['',...(f.field_type==='boolean'?['true','false']:(f.options||[]))])el.add(new Option(v||'Select…',v));}else{el.type=['number','date'].includes(f.field_type)?f.field_type:'text';if(el.type==='number')el.step='any'}el.value=value==null?'':String(value);td.append(el);inputs.push([f,el]);}if(!editable)return;const cell=r.insertCell();if(!d||!inputs.length){cell.textContent='—';return}const btn=document.createElement('button');btn.textContent='Save';btn.type='button';cell.append(btn);btn.onclick=async()=>{if(busy||active?.id!==pid||tab!==category)return;const values={};for(const [f,el] of inputs){if(!el.reportValidity())return;const v=el.value;values[f.field_key]=v===''?null:f.field_type==='number'?Number(v):f.field_type==='boolean'?v==='true':v}busy=true;btn.disabled=true;try{await rpc('titan_save_device_fields',{p_device:d.id,p_version:d.version,p_type:d.type_key||null,p_values:values});d.version=Number(d.version)+1;d.details={...(d.details||{}),custom_fields:{...(d.details?.custom_fields||{}),...values}};note.textContent='Saved successfully.';}catch(e){note.textContent=e.message;}finally{busy=false;btn.disabled=false}}});};

function myPerm11(){return (data.project_permissions||[]).find(p=>p.user_id===profile.user_id)}
function canDashboard(){return profile.role==='super_admin'||(!!myPerm11()?.can_view&&!!myPerm11()?.can_view_dashboard)}
function stageAllowed(action){
 if(!allowed11(action))return false;
 if(profile.role==='super_admin'||!myPerm11()?.category_restricted)return true;
 return (data.category_permissions||[]).some(c=>c.user_id===profile.user_id&&c.category_key&&allowed11(action,c.category_key));
}
function allowed11(action,category){if(profile.role==='super_admin')return true;let p=myPerm11();if(!p?.can_view||profile.role!=='engineer')return false;let k=({fields:'can_edit_fields',import:'can_import_serials',assign:'can_assign_models',spare:'can_assign_models',create:'can_assign_models'})[action]||'can_'+action;if(!p[k])return false;if(!p.category_restricted)return true;if(!category)return !['import','assign','spare','create'].includes(action);return (data.category_permissions||[]).some(c=>c.user_id===profile.user_id&&c.category_key===category&&c.can_view&&c[k]);}
const r11=render;render=function(){r11();if(profile.role==='super_admin'&&active){let b=document.createElement('button');b.textContent='User Management';b.onclick=users11;$('nav').append(b)}else{for(let f of $('main').querySelectorAll('form[data-action]')){let a=f.dataset.action;if(!allowed11(a))f.remove();else if(['issue','install','register'].includes(a)){for(let o of f.elements.device.options){let d=(data.devices||[]).find(x=>x.id===o.value);if(d&&!allowed11(a,d.category))o.remove()}}}if(tab==='Overall'&&!canDashboard())$('main').textContent='Dashboard permission not granted.';}};
async function users11(){
 if(!active||!profile?.is_active||profile.role!=='super_admin')return;
 const pid=active.id,generation=seq,root=document.createElement('section');
 root.className='team19';$('main').classList.remove('overview');$('main').replaceChildren(root);
 const current=()=>root.isConnected&&active?.id===pid&&generation===seq;
 const q=s=>root.querySelector(s);
 const api=(action,body={})=>req('/sample/titan-admin',{method:'POST',body:JSON.stringify({action,projectId:pid,body})},action==='list');
 const labels={can_view:'View project',can_view_dashboard:'Dashboard',can_export:'Export',can_import_serials:'Import serials',can_assign_models:'Assign models',can_issue:'Issue',can_install:'Install',can_register:'Register',can_edit_fields:'Edit fields',category_restricted:'Limit access to selected systems'};
 const keys=Object.keys(labels),systemKeys=['can_view','can_issue','can_install','can_register','can_edit_fields'];
 const systems=data.categories||[],project=E(active.project_name);
 const intro='<small class="eyebrow19">ADMINISTRATION</small><h2>User Management</h2>';
 let list=[],busy=false,query='';
 const disabled=u=>!u.active||u.banned;
 const status=u=>disabled(u)?'Disabled':u.pending?'Invited':'Active';
 const date=u=>u.lastLogin?new Date(u.lastLogin).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'Never';
 async function load(note=''){
  if(!current())return;
  root.innerHTML=intro+'<p role="status">Loading accounts…</p>';
  try{
   const response=await api('list');
   if(!current())return;
   if(!Array.isArray(response?.users))throw Error('Unexpected response.');
   list=response.users;roster(note);
  }catch(e){
   if(!current())return;
   root.innerHTML=intro+(note?'<p class="note19">'+E(note)+'</p>':'')+'<div class="panel"><h3>Accounts unavailable</h3><p role="alert">'+E(e.message)+'</p><p>Check that the Step 19 database migration, admin service and site URL are configured.</p><button>Try again</button></div>';
   q('button').onclick=()=>load(note);
  }
 }
 function roster(note=''){
  root.innerHTML='<div class="bar19"><div>'+intro+'</div><button class="invite19">＋ Invite user</button></div>'+
   '<p>Manage project access for <strong>'+project+'</strong>. Switch projects to edit other assignments. Super admins are protected and hidden.</p>'+
   (note?'<p class="note19" role="status">'+E(note)+'</p>':'')+
   '<div class="panel"><div class="bar19"><h3 class="total19"></h3><input type="search" aria-label="Search users" placeholder="Search name or email"></div><div class="people19"></div></div>';
  q('.invite19').onclick=()=>edit(null);
  const search=q('input');search.value=query;
  function draw(){
   query=search.value;
   const found=list.filter(u=>(u.name+' '+u.email).toLowerCase().includes(query.trim().toLowerCase()));
   q('.total19').textContent=found.length+' account'+(found.length===1?'':'s');
   q('.people19').innerHTML=found.map(u=>`<article><div class="identity19"><b aria-hidden="true">${E((u.name||'?').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase())}</b><div><strong>${E(u.name)}</strong><small>${E(u.email)}</small></div></div>
    <div class="role19">${E(u.role)}<small>${!u.project.can_view?'No project access':u.project.category_restricted?'Selected systems':'All systems'}</small></div>
    <div><span class="state19 ${status(u)}">${status(u)}</span></div><div><small>Last sign-in</small>${E(date(u))}</div><button type="button" class="manage19">Manage</button></article>`).join('')||'<p>'+ (list.length?'No matching accounts.':'Invite your first engineer to this project.')+'</p>';
   root.querySelectorAll('.manage19').forEach((b,i)=>b.onclick=()=>edit(found[i]));
  }
  search.oninput=draw;draw();window.scrollTo(0,0);
 }
 function edit(user){
  const sources=list.filter(u=>u.id!==user?.id&&u.project.can_view&&!disabled(u));
  const checks=(arr,system=false)=>arr.map(k=>`<label><input type="checkbox" name="${k}">${system&&k==='can_view'?'View':labels[k]}</label>`).join('');
  root.innerHTML=`<div class="bar19"><div><small class="eyebrow19">USER MANAGEMENT</small><h2>${user?'Manage account':'Invite user'}</h2></div><button type="button" class="back19">← All users</button></div>
   <form class="form19"><fieldset>
   <div class="panel"><h3>Account</h3><p>Changes apply to this sample project. ${user?'Changing to Viewer removes write permissions across all projects.':'Sample accounts only. No email will be sent.'}</p>
    <div class="fields19"><label>Full name<input class="name19" required maxlength="100" autocomplete="off"></label>
    <label>Email<input class="email19" type="email" required maxlength="254" autocomplete="off" ${user?'readonly':''}></label>
    <label>Role<select class="roleChoice19"><option value="engineer">Engineer</option><option value="viewer">Viewer</option></select></label></div>
   </div>
   <div class="panel"><h3>Project permissions</h3><p>${project}</p>
   ${sources.length?`<div class="copy19"><select aria-label="Copy permissions from"><option value="">Copy permissions from…</option>${sources.map((s,i)=>'<option value="'+i+'">'+E(s.name)+' · '+E(s.email)+'</option>').join('')}</select><button type="button" disabled>Copy</button></div><small role="status" class="copied19"></small>`:''}
   <div class="rights19 grid19">${checks(keys)}</div>
   <div class="systems19"><p>Only checked systems are visible. Serial import and model assignment require unrestricted access.</p>
   ${systems.map(s=>`<div class="sys19"><strong>${E(s.display_name||s.category_key)}</strong><div class="grid19">${checks(systemKeys,true)}</div></div>`).join('')||'<p>No systems configured.</p>'}</div>
   </div>
   <div class="bar19"><button class="submit19" type="submit">${user?'Save changes':'Simulate invitation'}</button><button class="cancel19" type="button">Cancel</button></div>
   ${user?`<div class="panel"><h3>Account actions · ${status(user)}</h3><p>Last sign-in · ${E(date(user))}. This is a simulation. Unsaved edits will be discarded.</p>
   <div class="actions19"><button class="toggle19" type="button">${disabled(user)?'Enable':'Disable'} account</button><button class="mail19" type="button" ${disabled(user)?'disabled':''}>${user.pending?'Resend invitation':'Send password reset'}</button></div></div>`:''}
   </fieldset><div role="alert" class="result19"></div></form>`;
  window.scrollTo(0,0);
  const name=q('.name19'),email=q('.email19'),role=q('.roleChoice19'),form=q('form'),error=q('.result19');
  name.value=user?.name||'';email.value=user?.email||('sample-'+crypto.randomUUID().slice(0,6)+'@example.test');email.readOnly=true;if(!user)name.value='Sample technician';role.value=user?.role||'engineer';
  q('.cancel19').onclick=q('.back19').onclick=()=>{if(!busy)roster()};
  const group=(el,arr)=>Object.fromEntries(arr.map(k=>[k,el.querySelector('[name="'+k+'"]')]));
  const flags=group(q('.rights19'),keys);
  const sub=[...root.querySelectorAll('.sys19')].map(el=>group(el,systemKeys));
  const limit=(input,ok)=>{input.disabled=!ok;if(!ok)input.checked=false};
  function sync(){
   const read=flags.can_view.checked;
   limit(flags.category_restricted,read);
   const restricted=flags.category_restricted.checked;
   for(const k of keys.slice(1,-1))limit(flags[k],read&&(['can_export','can_view_dashboard'].includes(k)||role.value==='engineer')&&!(restricted&&['can_import_serials','can_assign_models'].includes(k)));
   q('.systems19').hidden=!restricted;
   for(const row of sub)for(const k of systemKeys)limit(row[k],restricted&&flags[k].checked&&(k==='can_view'||row.can_view.checked));
  }
  function apply(source){
   for(const k of keys)flags[k].checked=!!source.project[k];
   sub.forEach((r,i)=>systemKeys.forEach(k=>r[k].checked=!!source.categories[systems[i].category_key]?.[k]));
   sync();
  }
  apply(user||{project:{can_view:true},categories:{}});
  form.onchange=sync;
  if(sources.length){
   const from=q('.copy19 select'),copy=q('.copy19 button');
   from.onchange=()=>copy.disabled=from.value==='';
   copy.onclick=()=>{if(from.value==='')return;apply(sources[+from.value]);q('.copied19').textContent='Copied permissions allowed by the selected role. Review before saving.'};
  }
  async function run(action,body){
   if(busy||!current())return;
   busy=true;q('fieldset').disabled=q('.back19').disabled=true;error.textContent='Working…';
   try{
    const r=await api(action,body);
    if(!r?.message)throw Error('Refresh the account list to verify this operation.');
    query='';await load(r.message);
   }catch(e){
    if(current()&&form.isConnected){q('fieldset').disabled=q('.back19').disabled=false;error.textContent=e.message;error.scrollIntoView({block:'nearest'})}
   }finally{busy=false}
  }
  const target=user?{id:user.id,version:user.version}:{};
  const values=row=>Object.fromEntries(Object.entries(row).map(([k,input])=>[k,input.checked]));
  form.onsubmit=e=>{
   e.preventDefault();sync();
   if(!name.value.trim()){name.focus();return}
   if(user&&role.value!==user.role&&!confirm('Change this sample role? Viewer loses all write permissions.'))return;
   const categories=Object.fromEntries(sub.flatMap((r,i)=>r.can_view.checked?[[systems[i].category_key,values(r)]]:[]));
   if(flags.category_restricted.checked&&!Object.keys(categories).length){error.textContent='Select at least one system or turn off project access.';return}
   run(user?'save':'invite',{...target,name:name.value.trim(),...(!user?{email:email.value.trim()}:{}),role:role.value,project:{...values(flags),can_manage_drawings:!!(user?.project.can_manage_drawings&&flags.can_view.checked&&role.value==='engineer')},categories});
  };
  if(user){
   for(const [selector,op] of [['.toggle19',disabled(user)?'enable':'disable'],['.mail19',user.pending?'invite_again':'reset']]){
    const btn=q(selector);btn.onclick=()=>{if(confirm(btn.textContent+' for '+user.email+'? This affects only this preview.'))run(op,target)};
   }
  }
 }
 await load();
}



const render11A=render;render=function(){render11A();if(!active||tab!=='Model Assignment'||profile.role!=='super_admin')return;
const old=$('main').querySelector('form[data-action="assign"]');if(old)old.remove();
const f=document.createElement('form');f.className='editform';f.innerHTML='<h3>Assign model and device type</h3><label>Model<select name="model" required></select></label><label>Category<select name="category" required></select></label><label>Device type<select name="type"></select></label><button>Save assignment</button><p role="status"></p>';$('main').append(f);
const m=f.elements.model,c=f.elements.category,t=f.elements.type;const options=(el,items)=>{el.replaceChildren(new Option('Select…',''),...items.map(x=>new Option(x[1],x[0])))};
options(m,[...new Set((data.inventory||[]).map(i=>i.model))].map(x=>[x,x]));options(c,(data.categories||[]).filter(x=>x.active).map(x=>[x.category_key,x.display_name]));
function types(){options(t,(data.device_types||[]).filter(x=>x.active&&x.base_category===c.value).map(x=>[x.type_key,x.display_name]))}c.onchange=types;m.onchange=()=>{let i=(data.inventory||[]).find(x=>x.model===m.value);c.value=i?.category||'';types();t.value=i?.type_key||''};types();
f.onsubmit=async e=>{e.preventDefault();if(busy)return;let pid=active.id;busy=true;try{await rpc('titan_assign_model_type',{p_project:pid,p_model:m.value,p_category:c.value,p_type:t.value});if(!await reloadCurrent(pid))return;go('Model Assignment');}catch(e){f.querySelector('[role=status]').textContent=e.message}finally{busy=false}}};
const render12=render;
let excelLib;
function excel12(){if(window.XLSX)return Promise.resolve(window.XLSX);if(!excelLib)excelLib=new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='./sheet.min.js';s.onload=()=>window.XLSX?resolve(window.XLSX):reject(Error('Excel library unavailable'));s.onerror=()=>reject(Error('Excel library unavailable. Check internet connection.'));document.head.append(s)}).catch(e=>{excelLib=null;throw e});return excelLib}
function exportAllowed12(){return profile.role==='super_admin'||(!!myPerm11()?.can_view&&!!myPerm11()?.can_export)}
function sheets12(category){let inv=(data.inventory||[]).filter(x=>!category||x.category===category),dev=(data.devices||[]).filter(x=>!category||x.category===category), im=new Map(inv.map(x=>[x.id,x])),loc=new Map((data.locations||[]).map(x=>[x.id,x])),types=new Map((data.device_types||[]).map(x=>[x.type_key,x]));let fields=[...(data.category_fields||[]),...(data.custom_fields||[])].filter(f=>f.active&&(!category||(f.category_key||types.get(f.type_key)?.base_category)===category));let header=['Serial','ModelName','Category','Device Type','Device ID','Supply','Installation','Registered','MAC','IP','Building','Floor',...fields.map(f=>categoryName(f.category_key||types.get(f.type_key)?.base_category||'')+' / '+(f.type_key?types.get(f.type_key)?.display_name+' / ':'')+f.display_name)];return {'Inventory':[['ModelName','Serial','Category','Device Type','Stock'],...inv.map(x=>[x.model,x.serial,categoryName(x.category),types.get(x.type_key)?.display_name||'',x.spare?'Spare':'Main'])],'Devices':[header,...dev.map(d=>[im.get(d.inventory_id)?.serial||'',d.model,categoryName(d.category),types.get(d.type_key)?.display_name||'',d.device_id,d.supply_status,d.install_status,d.registered?'Yes':'No',d.mac,d.ip,loc.get(d.location_id)?.building,loc.get(d.location_id)?.floor,...fields.map(f=>(f.category_key?f.category_key===d.category:f.type_key===d.type_key)?d.details?.custom_fields?.[f.field_key]??'':'')])]}}
async function download12(sheets,name){let X=await excel12(),w=X.utils.book_new();for(let [n,a] of Object.entries(sheets)){let s=X.utils.aoa_to_sheet(a.map(r=>r.map(v=>v==null?'':typeof v==='object'?JSON.stringify(v):v)));X.utils.book_append_sheet(w,s,n)}X.writeFile(w,name+'.xlsx')}
function parse12(X,buf){let w=X.read(buf,{type:'array'}),s=w.Sheets[w.SheetNames[0]],a=X.utils.sheet_to_json(s,{header:1,raw:false,defval:'',blankrows:false});let h=(a.shift()||[]).map(v=>String(v).trim().toLowerCase()),m=h.indexOf('modelname'),n=h.indexOf('serial');if(m<0||n<0)throw Error('First sheet must contain ModelName and Serial headers');if(a.length>10000)throw Error('Maximum 10,000 rows per batch');let seen=new Map((data.inventory||[]).map(x=>[String(x.serial).trim().toUpperCase(),String(x.model).trim()])),out=[],skip=0;for(let [i,r] of a.entries()){let ModelName=String(r[m]??'').trim(),Serial=String(r[n]??'').trim().toUpperCase();if(!ModelName||!Serial)throw Error('Missing model or serial at data row '+(i+1));if(seen.has(Serial)){if(seen.get(Serial).toLowerCase()!==ModelName.toLowerCase())throw Error('Serial/model conflict: '+Serial);skip++;continue}seen.set(Serial,ModelName);out.push({ModelName,Serial})}return {out,skip}}
render=function(){render12();if(!active)return;let pid=active.id,main=$('main'),category=(data.categories||[]).some(c=>c.category_key===tab)?tab:null;let panel=document.createElement('section');panel.className='editpanel';if(tab==='Master Inventory'&&allowed11('import')){main.querySelector('form[data-action="import"]')?.remove();panel.innerHTML='<h3>Excel serial import</h3><p>First worksheet: ModelName and Serial. Format serial cells as Text before entering values.</p><button data-template>Download template</button> <input type="file" accept=".xlsx" data-file> <button data-commit disabled>Import confirmed rows</button><p data-status role="status"></p><div data-preview></div>';main.append(panel);let file=panel.querySelector('[data-file]'),commit=panel.querySelector('[data-commit]'),status=panel.querySelector('[data-status]'),preview=panel.querySelector('[data-preview]'),pending=null;panel.querySelector('[data-template]').onclick=()=>download12({Serials:[['ModelName','Serial']]},'TITAN-Serial-Template').catch(e=>status.textContent=e.message);file.onchange=async()=>{pending=null;commit.disabled=true;preview.innerHTML='';try{let f=file.files[0];if(!f)return;let chosen=f;if(f.size>20*1024*1024)throw Error('Maximum file size 20 MB');let X=await excel12(),r=parse12(X,await f.arrayBuffer());if(active?.id!==pid||!panel.isConnected||file.files[0]!==chosen)return;pending=r.out;status.textContent=`New: ${r.out.length} | Duplicates skipped: ${r.skip}`;preview.innerHTML=table(['ModelName','Serial'],r.out.slice(0,20).map(x=>[x.ModelName,x.Serial]));commit.disabled=!pending.length}catch(e){status.textContent=e.message}};commit.onclick=async()=>{if(busy||!pending?.length||active?.id!==pid||!allowed11('import')||!confirm('Import '+pending.length+' new serials?'))return;busy=true;commit.disabled=true;try{let r=await rpc('titan_import_inventory',{p_project:pid,p_rows:pending});pending=null;if(active?.id===pid){if(!await reloadCurrent(pid))return;go('Master Inventory');$('cloudstatus').textContent='Import result: '+JSON.stringify(r)}}catch(e){status.textContent=e.message;commit.disabled=false}finally{busy=false}}}
if(exportAllowed12()&&(tab==='Export'||tab==='Master Inventory'||category)){let b=document.createElement('button');b.textContent=category?'Export system (.xlsx)':'Export accessible project (.xlsx)';b.onclick=async()=>{b.disabled=true;try{await excel12();if(active?.id!==pid||!exportAllowed12())return;let q='&project_id=eq.'+pid;let keys=['inventory','devices','locations','categories','device_types','custom_fields','category_fields','project_permissions','category_permissions'];let fresh=await Promise.all(keys.map(k=>rows('titan_'+k,q)));if(active?.id!==pid)return;Object.assign(data,Object.fromEntries(keys.map((k,i)=>[k,fresh[i]])));if(!exportAllowed12())throw Error('Export permission not granted');await download12(sheets12(category),'TITAN-'+active.project_code+(category?'-'+category:''))}catch(e){alert(e.message)}finally{b.disabled=false}};main.append(b)}if(tab==='Export'){let p=main.querySelector('.panel');if(p)p.textContent=exportAllowed12()?'Export includes accessible inventory and device records, including active custom fields.':'Export permission not granted.'}};



const render12A=render;
render=function(){render12A();if(!active||tab!=='Master Inventory'||!allowed11('import'))return;
const panel=document.querySelector('[data-file]')?.closest('section');if(!panel)return;
panel.querySelector('h3').textContent='Smart Excel Import';panel.querySelector('p').textContent='Choose any worksheet and map Model and Serial columns. Serial cells should be stored as text.';
const file=panel.querySelector('[data-file]'),commit=panel.querySelector('[data-commit]'),status=panel.querySelector('[data-status]'),preview=panel.querySelector('[data-preview]'),pid=active.id;
const controls=document.createElement('div');controls.innerHTML='<p><label>Worksheet <select data-sheet></select></label> <label>Header row <input data-header type="number" min="1" value="1" style="width:80px"></label></p><p><label>Model column <select data-model></select></label> <label>Serial column <select data-serial></select></label> <button data-check>Preview mapping</button></p><p>Other columns are ignored in this inventory import.</p>';panel.insertBefore(controls,status);controls.hidden=true;
const sheet=controls.querySelector('[data-sheet]'),header=controls.querySelector('[data-header]'),model=controls.querySelector('[data-model]'),serial=controls.querySelector('[data-serial]');let workbook,X,pending=null,seq=0;
function reset(){pending=null;commit.disabled=true;preview.replaceChildren();status.textContent='';}
function opts(el,arr){el.replaceChildren();for(const [v,t] of arr){const o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)}}
function matrix(){return X.utils.sheet_to_json(workbook.Sheets[sheet.value],{header:1,raw:false,defval:'',blankrows:true,range:0})}
function columns(){reset();try{let a=matrix(),h=Number(header.value);if(!Number.isInteger(h)||h<1||h>a.length)throw Error('Invalid header row');let r=a[h-1],n=Math.max(r.length,...a.slice(h,h+20).map(x=>x.length));let choices=[['','Select column'],...Array.from({length:n},(_,i)=>[String(i),X.utils.encode_col(i)+' — '+(r[i]||'(blank)')])];opts(model,choices);opts(serial,choices);let norm=x=>String(x).toLowerCase().replace(/[^a-z0-9]/g,'');let m=r.findIndex(x=>['model','modelname','modelnumber','partnumber','partno','pn'].includes(norm(x))),t=r.findIndex(x=>['serial','serialnumber','serialno','sn'].includes(norm(x)));if(m>=0)model.value=String(m);if(t>=0)serial.value=String(t);status.textContent='Select columns, then Preview mapping.'}catch(e){status.textContent=e.message}}
file.onchange=async()=>{let token=++seq;reset();controls.hidden=true;workbook=null;try{let f=file.files[0];if(!f)return;if(f.size>20*1024*1024)throw Error('Maximum file size 20 MB');X=await excel12();let w=X.read(await f.arrayBuffer(),{type:'array'});if(token!==seq||active?.id!==pid||!panel.isConnected)return;workbook=w;opts(sheet,w.SheetNames.map(n=>[n,n]));header.value='1';controls.hidden=false;columns()}catch(e){status.textContent=e.message}};
sheet.onchange=header.onchange=columns;model.onchange=serial.onchange=reset;
controls.querySelector('[data-check]').onclick=()=>{reset();try{if(model.value===''||serial.value===''||model.value===serial.value)throw Error('Choose two distinct columns');let a=matrix().slice(Number(header.value)),m=Number(model.value),n=Number(serial.value),out=[],seen=new Map((data.inventory||[]).map(x=>[String(x.serial).trim().toUpperCase(),String(x.model).trim()])),fresh=0,skip=0,non=0;for(let [i,r] of a.entries()){if(!r.some(v=>String(v).trim()))continue;let ModelName=String(r[m]??'').trim(),Serial=String(r[n]??'').trim().toUpperCase();if(!ModelName)throw Error('Missing model at Excel row '+(i+Number(header.value)+1));if(!Serial)non++;else if(seen.has(Serial)){if(seen.get(Serial).toLowerCase()!==ModelName.toLowerCase())throw Error('Serial/model conflict: '+Serial);skip++}else{seen.set(Serial,ModelName);fresh++}out.push({ModelName,Serial});if(out.length>10000)throw Error('Maximum 10,000 rows')}if(!seen.size)throw Error('Initial serialized inventory required');pending=out;status.textContent=`New serials: ${fresh} | Duplicate serials: ${skip} | Non-serialized rows: ${non}`;preview.innerHTML=table(['ModelName','Serial','Destination'],out.slice(0,20).map(x=>[x.ModelName,x.Serial,x.Serial?'Inventory':'Non-Serialized Items']));commit.disabled=!out.length}catch(e){status.textContent=e.message}};
commit.onclick=async()=>{if(busy||!pending?.length||active?.id!==pid||!allowed11('import')||!confirm('Import '+pending.length+' rows?'))return;busy=true;commit.disabled=true;try{let r=await rpc('titan_import_batch13',{p_project:pid,p_rows:pending,p_filename:file.files[0]?.name||'Unknown'});pending=null;if(active?.id===pid){if(!await reloadCurrent(pid))return;go('Master Inventory');$('cloudstatus').textContent='Import result: '+JSON.stringify(r)}}catch(e){status.textContent=e.message;commit.disabled=false}finally{busy=false}};
};
const render12B=render;
render=function(){render12B();if(!active||tab!=='Master Inventory')return;const pid=active.id,cats=(data.categories||[]).filter(c=>c.active&&allowed11('register',c.category_key));if(!cats.length)return;
const p=document.createElement('section');p.className='editpanel';p.innerHTML='<h3>Site MAC Import & Pending Matching</h3><p>Import site observations without creating inventory or marking devices installed/registered.</p><label>Category <select data-cat></select></label><input type="file" accept=".xlsx" data-mfile><label>Worksheet <select data-msheet></select></label><label>Header row <input type="number" min="1" value="1" data-mheader></label><div data-map></div><button data-mpreview>Preview</button> <button data-msave disabled>Import MAC observations</button><p data-msg></p><div data-mrows></div><h3>Pending Matching</h3><button data-refresh>Refresh pending</button><div data-pending></div>'; $('main').append(p);
const q=s=>p.querySelector(s),cat=q('[data-cat]'),sheet=q('[data-msheet]'),header=q('[data-mheader]'),msg=q('[data-msg]'),save=q('[data-msave]');let X,w,batch=null,epoch=0;const valid=()=>active?.id===pid&&p.isConnected;function options(el,a){el.replaceChildren();for(const [v,t] of a){let o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)}}options(cat,cats.map(c=>[c.category_key,c.display_name]));function reset(){batch=null;save.disabled=true;q('[data-mrows]').replaceChildren()}
const fields=['mac','serial','model','label'];function matrix(){return X.utils.sheet_to_json(w.Sheets[sheet.value],{header:1,raw:false,defval:'',blankrows:true,range:0})}function cols(){reset();try{let a=matrix(),h=Number(header.value);if(!Number.isInteger(h)||h<1||h>a.length)throw Error('Invalid header row');let r=a[h-1];q('[data-map]').replaceChildren();for(const f of fields){let l=document.createElement('label'),s=document.createElement('select');l.textContent=f.toUpperCase()+' column ';s.dataset.field=f;options(s,[['','Ignore / select'],...r.map((v,i)=>[String(i),X.utils.encode_col(i)+' — '+v])]);let aliases={mac:['mac','macaddress'],serial:['serial','serialnumber','sn'],model:['model','modelname','partnumber'],label:['deviceid','cameraid','cameraname']}[f];let i=r.findIndex(v=>aliases.includes(String(v).toLowerCase().replace(/[^a-z0-9]/g,'')));if(i>=0)s.value=String(i);s.onchange=reset;l.append(s);q('[data-map]').append(l)}}catch(e){msg.textContent=e.message}}
q('[data-mfile]').onchange=async e=>{let k=++epoch;reset();w=null;try{let f=e.target.files[0];if(!f)return;if(f.size>20*1024*1024)throw Error('Maximum 20 MB');X=await excel12();let book=X.read(await f.arrayBuffer(),{type:'array'});if(!valid()||k!==epoch)return;w=book;options(sheet,w.SheetNames.map(n=>[n,n]));cols()}catch(e){msg.textContent=e.message}};sheet.onchange=header.onchange=cols;cat.onchange=reset;
q('[data-mpreview]').onclick=()=>{reset();try{let m=Object.fromEntries([...p.querySelectorAll('[data-field]')].map(s=>[s.dataset.field,s.value]));if(!w||m.mac==='')throw Error('Select MAC column');let chosen=Object.values(m).filter(v=>v!=='');if(new Set(chosen).size!==chosen.length)throw Error('Choose distinct columns');let seen=new Map();for(let r of matrix().slice(Number(header.value))){if(!r.some(v=>String(v).trim()))continue;let o=Object.fromEntries(fields.map(f=>[f,m[f]===''?'':String(r[Number(m[f])]??'').trim()]));if(!/^(?:[0-9a-f]{12}|(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}|(?:[0-9a-f]{4}\.){2}[0-9a-f]{4})$/i.test(o.mac))throw Error('Invalid MAC: '+o.mac);o.mac=o.mac.replace(/[:.\-]/g,'').toLowerCase();if(seen.has(o.mac)&&JSON.stringify(seen.get(o.mac))!==JSON.stringify(o))throw Error('Conflicting duplicate MAC');seen.set(o.mac,o);if(seen.size>10000)throw Error('Maximum 10,000 MACs')}batch=[...seen.values()];q('[data-mrows]').innerHTML=table(fields,batch.slice(0,20).map(o=>fields.map(f=>o[f])));msg.textContent=batch.length+' unique observations';save.disabled=!batch.length}catch(e){msg.textContent=e.message}};
save.onclick=async()=>{if(!valid()||!batch?.length||busy)return;busy=true;save.disabled=true;try{let n=await rpc('titan_import_site_mac',{p_project:pid,p_category:cat.value,p_rows:batch});reset();msg.textContent=n+' new pending observations';await refresh()}catch(e){msg.textContent=e.message;save.disabled=false}finally{busy=false}};
async function refresh(){try{let a=await req('/sample/titan_site_mac?select=*&project_id=eq.'+pid+'&order=mac&limit=500');if(!valid())return;let target=q('[data-pending]');target.replaceChildren();for(let s of a){let row=document.createElement('div'),sel=document.createElement('select'),b=document.createElement('button');row.textContent=s.mac+' | '+(s.model_hint||'')+' | '+(s.label_hint||'')+' | '+(s.serial_hint||'');let ds=(data.devices||[]).filter(d=>d.category===s.category_key&&!d.registered&&(!d.mac||d.mac===s.mac)&&d.inventory_id);options(sel,[['','Select exact device / serial'],...ds.map(d=>[d.id,(data.inventory||[]).find(i=>i.id===d.inventory_id)?.serial+' — '+d.model])]);b.textContent='Match MAC';b.onclick=async()=>{let d=ds.find(x=>x.id===sel.value);if(!d||!valid()||busy||!confirm('Confirm verified physical serial-to-MAC match?'))return;busy=true;b.disabled=true;try{await rpc('titan_match_site_mac',{p_project:pid,p_mac:s.mac,p_device:d.id,p_version:d.version});await reloadCurrent(pid)}catch(e){msg.textContent=e.message;b.disabled=false}finally{busy=false}};row.append(sel,b);target.append(row)}if(!a.length)target.textContent='No pending observations';if(a.length===500)target.append('Showing first 500 pending observations.')}catch(e){msg.textContent=e.message}}q('[data-refresh]').onclick=refresh;refresh();};


tabs.push('Non-Serialized Items');
const render12C=render;
render=function(){render12C();if(!active)return;let pid=active.id,main=$('main');if(!(data.inventory||[]).length&&(profile.role==='super_admin'||!myPerm11()?.category_restricted)&&!['Overall','Projects','Buildings','Master Inventory','Non-Serialized Items','Export'].includes(tab)){main.innerHTML='<h2>Initial Inventory Required</h2><p>Import ModelName and Serial before starting execution.</p><button onclick="go(\'Master Inventory\')">Open Master Inventory</button>';return}if(tab==='Non-Serialized Items'){main.innerHTML='<h2>Non-Serialized Items</h2><p>Read only — excluded from execution and progress.</p><input id="nsSearch" placeholder="Search model"><div id="nsRows">Loading…</div>';let search=$('nsSearch'),target=$('nsRows');rows('titan_non_serialized','&project_id=eq.'+pid).then(a=>{if(!target.isConnected||active?.id!==pid)return;let m=new Map();for(let x of a)m.set(x.model,(m.get(x.model)||0)+x.quantity);let list=[...m].sort((a,b)=>a[0].localeCompare(b[0]));let show=()=>target.innerHTML=table(['Model','Quantity'],list.filter(x=>x[0].includes(search.value.toLowerCase())));search.oninput=show;show();if(exportAllowed12()){let b=document.createElement('button');b.textContent='Export non-serialized (.xlsx)';b.onclick=async()=>{try{if(active?.id!==pid)return;let fresh=await rows('titan_non_serialized','&project_id=eq.'+pid);let perms=await rows('titan_project_permissions','&project_id=eq.'+pid);if(active?.id!==pid||!(profile.role==='super_admin'||perms.some(x=>x.user_id===profile.user_id&&x.can_export)))return;let sums=new Map();for(let x of fresh)sums.set(x.model,(sums.get(x.model)||0)+x.quantity);await download12({'Non-Serialized Items':[['Model','Quantity'],...sums]},'TITAN-Non-Serialized')}catch(e){alert(e.message)}};main.append(b)}}).catch(e=>target.textContent=e.message)}};
const render12D=render;
render=function(){render12D();if(!active)return;const pid=active.id,main=$('main'),cats=(data.categories||[]).filter(c=>c.active);const opts=(a)=>a.map(x=>`<option value="${E(x.category_key)}">${E(x.display_name)}</option>`).join('');
if(tab==='Model Assignment'&&(data.inventory||[]).length){const groups=new Map();for(const i of data.inventory){const k=i.model.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)}main.innerHTML='<h3>Model quantities</h3><p>Assign system and spare quantity. Device type is optional.</p><div id="assignD"></div>';const target=$('assignD');for(const list of [...groups.values()].sort((a,b)=>a[0].model.localeCompare(b[0].model))){const i=list[0],total=list.length,sp=list.filter(x=>x.spare).length;const f=document.createElement('form');f.className='editform';f.innerHTML=`<details><summary>${E(i.model)} — Total ${total}</summary>${list.map(x=>E(x.serial)).join('<br>')}</details><label>Main <output>${total-sp}</output></label><label>Spare <input name="spare" type="number" min="0" max="${total}" step="1" value="${sp}" required></label><label>System <select name="cat" required><option value="">Select…</option>${opts(cats)}</select></label><label>Device type <select name="type"></select></label><button>Save assignment</button><p role="status"></p>`;target.append(f);const c=f.elements.cat,t=f.elements.type,s=f.elements.spare;c.value=i.category;const types=()=>{t.replaceChildren(new Option('Not Assigned',''),...(data.device_types||[]).filter(x=>x.active&&x.base_category===c.value).map(x=>new Option(x.display_name,x.type_key)))};types();t.value=i.type_key||'';c.onchange=types;s.oninput=()=>f.querySelector('output').textContent=total-Number(s.value);if(profile.role!=='super_admin')for(const x of f.querySelectorAll('input,select,button'))x.disabled=true;f.onsubmit=async e=>{e.preventDefault();if(busy||active?.id!==pid)return;busy=true;try{await rpc('titan_assign_model_quantities',{p_project:pid,p_model:i.model,p_category:c.value,p_type:t.value||null,p_spare_qty:Number(s.value)});if(!await reloadCurrent(pid))return;go('Model Assignment')}catch(e){f.querySelector('[role=status]').textContent=e.message}finally{busy=false}}}}
if(tab==='Non-Serialized Items'){main.innerHTML='<h3>Non-Serialized Items</h3><p>Installation quantities by system — separate from serialized progress.</p><input id="searchD" placeholder="Search model"><div id="nsD">Loading…</div>';const target=$('nsD'),search=$('searchD');Promise.all([rows('titan_non_serialized','&project_id=eq.'+pid),rows('titan_non_serial_allocations','&project_id=eq.'+pid)]).then(([a,b])=>{if(!target.isConnected||active?.id!==pid)return;const sums=new Map();for(const x of a)sums.set(x.model,(sums.get(x.model)||0)+x.quantity);const restricted=profile.role!=='super_admin'&&myPerm11()?.category_restricted;const show=()=>{target.replaceChildren();for(const [model,total] of [...sums].sort()){if(!model.toLowerCase().includes(search.value.toLowerCase()))continue;const alloc=b.filter(x=>x.model===model),used=alloc.reduce((n,x)=>n+x.installed,0);const f=document.createElement('form');f.className='editform';f.innerHTML=`<b>${E(model)}</b><span>Total: ${total} | Installed${restricted?' (visible)':''}: ${used}${restricted?'':` | Remaining: ${total-used}`}</span><p>${alloc.map(x=>E(categoryName(x.category))+': '+x.installed).join(' · ')}</p><label>System <select name="cat" required><option value="">Select…</option>${opts(cats.filter(x=>allowed11('install',x.category_key)))}</select></label><label>Installed quantity in selected system <input name="qty" type="number" min="0" max="${total}" step="1" required></label><button>Save</button><p role="status"></p>`;target.append(f);f.elements.cat.onchange=()=>f.elements.qty.value=alloc.find(x=>x.category===f.elements.cat.value)?.installed||0;f.onsubmit=async e=>{e.preventDefault();if(busy||active?.id!==pid)return;busy=true;try{await rpc('titan_save_non_serial_install',{p_project:pid,p_model:model,p_category:f.elements.cat.value,p_installed:Number(f.elements.qty.value)});render()}catch(e){f.querySelector('[role=status]').textContent=e.message}finally{busy=false}}} };search.oninput=show;show();if(exportAllowed12()){const btn=document.createElement('button');btn.textContent='Export non-serialized (.xlsx)';btn.onclick=()=>download12({'Non-Serialized Items':[['Model','Total','System','Installed'],...[...sums].flatMap(([m,q])=>{const l=b.filter(x=>x.model===m);return l.length?l.map(x=>[m,q,x.category,x.installed]):[[m,q,'',0]]})]},'TITAN-Non-Serialized');main.append(btn)}}).catch(e=>target.textContent=e.message)}
};


// Feature parity phase 1: read-only dashboard and searchable camera explorer.
function parityCounts(stock,devices){const ids=new Set(stock.map(x=>x.id));const ds=devices.filter(x=>ids.has(x.inventory_id));return {total:stock.length,issued:ds.filter(x=>x.supply_status==='Supplied').length,installed:ds.filter(x=>x.install_status==='Installed').length,registered:ds.filter(x=>x.install_status==='Installed'&&x.registered).length};}
function parityRing(label,n,total){const pct=total?Math.round(100*n/total):0;return `<div class="ring-card"><svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${E(label)} ${pct}%"><circle class="bgc" cx="50" cy="50" r="40"/><circle class="fgc" cx="50" cy="50" r="40" stroke-dasharray="${pct*2.513274} 251.3274"/><text x="50" y="56" text-anchor="middle">${pct}%</text></svg><b>${E(label)}</b><span>${n} / ${total} <em>Remaining ${total-n}</em></span></div>`;}
const parityRender=render;
render=function(){parityRender();if(!active)return;const main=$('main'),inv=data.inventory||[],dev=data.devices||[],loc=data.locations||[],stock=inv.filter(x=>!x.spare),cams=stock.filter(x=>x.category==='CCTV'),restricted=profile.role!=='super_admin'&&myPerm11()?.category_restricted;
if(tab==='Overall'){if(!canDashboard())return;const a=parityCounts(stock,dev),c=parityCounts(cams,dev);main.innerHTML=`<h2>Overall — ${E(active.project_name)}</h2><p>${restricted?'Visible categories only':'Selected project only'} · Serialized main stock · Registration is recorded progress, not live monitoring.</p><div class="cards">${metric('Serialized inventory',inv.length)}${metric('Main stock',a.total)}${metric('Unassigned main',stock.filter(x=>x.category==='Unassigned').length)}${metric('Installed',a.installed)}${metric('Registered',a.registered)}</div><div class="panel"><h3>CCTV progress</h3><div class="rings">${parityRing('Supply',c.issued,c.total)}${parityRing('Installation',c.installed,c.total)}${parityRing('Registration',c.registered,c.total)}</div></div><div class="panel"><h3>System progress</h3>${table(['System','Main','Supplied','Installed','Remaining installation','Registered'],[...new Set(stock.map(x=>x.category))].sort().map(k=>{const v=parityCounts(stock.filter(x=>x.category===k),dev);return [categoryName(k),v.total,v.issued,v.installed,v.total-v.installed,v.registered]}))}</div><div class="panel"><h3>Spare stock — separate</h3>${table(['System','Quantity'],[...new Set(inv.filter(x=>x.spare).map(x=>x.category))].map(k=>[categoryName(k),inv.filter(x=>x.spare&&x.category===k).length]))}</div>`;}
if(tab==='Camera Explorer'&&stock.length){const lm=new Map(loc.map(x=>[x.id,x])),dm=new Map(dev.map(x=>[x.inventory_id,x])),sm=new Map(dev.map(x=>[x.id,x.device_id||x.model]));const records=cams.map(i=>{const d=dm.get(i.id)||{},l=lm.get(d.location_id)||{};return [i.model,i.serial,d.device_id||'',d.mac||'',d.ip||'',l.building||'',l.floor||'',sm.get(d.server_id)||'',d.supply_status||'Not supplied',d.install_status||'Not installed',d.registered?'Yes':'No']});main.innerHTML='<h2>Camera Explorer</h2><p>Search serialized CCTV main stock across all displayed fields.</p><input id="paritySearch" placeholder="Serial, model, MAC, IP, location, server…"><p id="parityCount"></p><div id="parityRows"></div><button id="parityPrev">Previous</button> <button id="parityNext">Next</button>';let page=0;const q=$('paritySearch'),prev=$('parityPrev'),next=$('parityNext');const show=()=>{const f=records.filter(r=>r.some(v=>String(v).toLowerCase().includes(q.value.trim().toLowerCase())));page=Math.max(0,Math.min(page,Math.ceil(f.length/100)-1));$('parityCount').textContent=f.length+' matching cameras · Page '+(page+1)+' / '+Math.max(1,Math.ceil(f.length/100));$('parityRows').innerHTML=table(['Model','Serial','Camera ID','MAC','IP','Building','Floor','Server','Supply','Installation','Registered'],f.slice(page*100,page*100+100));prev.disabled=page===0;next.disabled=(page+1)*100>=f.length};q.oninput=()=>{page=0;show()};prev.onclick=()=>{page--;show()};next.onclick=()=>{page++;show()};show();}
};


const render13=render;
render=function(){render13();if(!active||tab!=='Spare Parts')return;const pid=active.id,inv=data.inventory||[],dev=data.devices||[],main=$('main');const panel=document.createElement('div');panel.className='panel';panel.innerHTML='<h3>Reserved spare inventory</h3><p>Swap with unused main stock of the same model. Quantity stays unchanged.</p>';main.append(panel);const spare=inv.filter(i=>i.spare);const t=document.createElement('div');t.innerHTML=table(['Model','Serial','System'],spare.map(i=>[i.model,i.serial,categoryName(i.category)]));panel.append(t);if(profile.role!=='super_admin')return;const f=document.createElement('form');f.className='editform';f.innerHTML='<label>Reserved serial<select name="old" required></select></label><label>Replacement reserve<select name="next" required></select></label><button>Swap spare</button><p role="status"></p>';panel.append(f);const a=f.elements.old,b=f.elements.next;a.append(new Option('Select spare',''),...spare.map(i=>new Option(i.model+' / '+i.serial,i.id)));const refresh=()=>{const i=spare.find(x=>x.id===a.value);b.replaceChildren(new Option('Select unused main serial',''),...inv.filter(x=>i&&!x.spare&&x.model.toLowerCase()===i.model.toLowerCase()&&x.category===i.category&&x.type_key===i.type_key&&!dev.some(d=>d.inventory_id===x.id&&(d.supply_status!=='Unknown'||d.install_status!=='Unknown'||d.registered||d.mac||d.ip||d.location_id||d.device_id||Object.keys(d.details||{}).length))).map(x=>new Option(x.serial,x.id)))};a.onchange=refresh;refresh();f.onsubmit=async e=>{e.preventDefault();if(active?.id!==pid)return;const btn=f.querySelector('button');btn.disabled=true;try{await rpc('titan_swap_spare13',{p_project:pid,p_old:a.value,p_new:b.value});if(!await reloadCurrent(pid))return;if(active?.id===pid)go('Spare Parts')}catch(e){f.querySelector('[role=status]').textContent=e.message}finally{btn.disabled=false}};const history=document.createElement('button');history.textContent='Load swap history';panel.append(history);history.onclick=async()=>{history.disabled=true;try{const r=await rows('titan_spare_replacements','&project_id=eq.'+pid);if(active?.id!==pid||!panel.isConnected)return;const out=document.createElement('div');out.innerHTML=table(['Date','Model','Released serial','Reserved serial'],r.map(x=>[x.created_at,x.model,x.old_serial,x.new_serial]));panel.append(out);history.remove()}catch(e){alert(e.message);history.disabled=false}};};

const render13B=render;
render=function(){render13B();if(!active||tab!=='Master Inventory'||profile.role!=='super_admin')return;const pid=active.id,p=document.createElement('section');p.className='editpanel';p.innerHTML='<h3>Import History</h3><p>Existing inventory predates history. Undo is limited to untouched, unassigned stock and materials without installation records.</p><button>Load import history</button><div></div>'; $('main').append(p);const btn=p.querySelector('button'),out=p.querySelector('div');const valid=()=>p.isConnected&&active?.id===pid;btn.onclick=async()=>{btn.disabled=true;try{const a=await rows('titan_import_batches','&project_id=eq.'+pid);if(!valid())return;out.replaceChildren();for(const b of a.sort((x,y)=>y.created_at.localeCompare(x.created_at))){const d=document.createElement('section');d.className='panel';d.textContent=b.filename+' | '+b.created_at+' | User: '+b.actor_id+' | '+JSON.stringify(b.summary)+(b.undone_at?' | Undone '+b.undone_at+' by '+b.undone_by:'');const detail=document.createElement('button');detail.textContent='View batch items';detail.onclick=async()=>{try{const r=await rows('titan_import_batch_items','&batch_id=eq.'+b.id);if(!valid())return;const t=document.createElement('div');t.innerHTML=table(['Kind','Model','Serial','Qty'],r.map(x=>[x.kind,x.model,x.serial||'',x.quantity]));d.append(t);detail.disabled=true}catch(e){alert(e.message)}};d.append(detail);if(!b.undone_at){const u=document.createElement('button');u.textContent='Undo batch';u.onclick=async()=>{if(!valid()||busy||!confirm('Undo this batch? Only untouched stock can be removed.'))return;busy=true;u.disabled=true;try{await rpc('titan_undo_import13',{p_project:pid,p_batch:b.id});if(!await reloadCurrent(pid))return;go('Master Inventory')}catch(e){alert(e.message);u.disabled=false}finally{busy=false}};d.append(u)}out.append(d)}if(!a.length)out.textContent='No recorded batches yet.'}catch(e){out.textContent=e.message}finally{btn.disabled=false}};};

const render14=render;
render=function(){render14();if(!active||!['Supply','Installation','Registration'].includes(tab))return;
const pid=active.id,stage={Supply:'issue',Installation:'install',Registration:'register'}[tab],inv=new Map((data.inventory||[]).map(i=>[i.id,i])),loc=data.locations||[],dev=data.devices||[];
const eligible=dev.filter(d=>inv.has(d.inventory_id)&&!inv.get(d.inventory_id).spare&&allowed11(stage,d.category)&&(stage==='issue'?d.supply_status!=='Supplied':stage==='install'?d.supply_status==='Supplied'&&d.install_status!=='Installed'&&!d.registered:d.install_status==='Installed'&&d.supply_status==='Supplied'&&!d.registered));
if(!stageAllowed(stage))return;const panel=document.createElement('section');panel.className='panel';panel.innerHTML='<h3>Batch '+E(tab)+'</h3><p>Search by serial, MAC, model or device ID. Select up to 500 devices. All changes in a batch succeed or roll back together.</p><input placeholder="Search devices"><button type="button">Select visible</button> <button type="button">Clear selection</button><p role="status"></p><div class="cloudtable"></div><button type="button">Save selected devices</button>'; $('main').append(panel);
const search=panel.querySelector('input'),buttons=panel.querySelectorAll('button'),status=panel.querySelector('[role=status]'),out=panel.querySelector('.cloudtable'),chosen=new Set(),draft=new Map();
const options=(list,label)=>'<option value="">Select</option>'+list.map(x=>`<option value="${E(x.id)}">${E(label(x))}</option>`).join('');
const servers=dev.filter(d=>d.category.toLowerCase()==='servers'&&d.install_status==='Installed'&&inv.has(d.inventory_id)&&!inv.get(d.inventory_id).spare);
function filtered(){return eligible.filter(d=>[d.model,inv.get(d.inventory_id).serial,d.mac,d.device_id,d.category].some(v=>String(v||'').toLowerCase().includes(search.value.trim().toLowerCase()))).slice(0,500)}
function draw(){out.innerHTML='<table><thead><tr><th>Select</th><th>Model / Serial</th><th>System</th>'+(stage==='install'?'<th>Location</th><th>Device ID</th><th>MAC (optional)</th>':stage==='register'?'<th>MAC</th><th>IPv4</th><th>Server</th>':'')+'</tr></thead><tbody></tbody></table>';let body=out.querySelector('tbody');for(const d of filtered()){let r=draft.get(d.id)||{id:d.id,version:d.version,location:d.location_id||'',label:d.device_id||'',mac:d.mac||'',ip:(d.ip||'').replace(/\/32$/,''),server:d.server_id||''};draft.set(d.id,r);let tr=document.createElement('tr');tr.innerHTML=`<td><input type="checkbox"></td><td>${E(d.model)} / ${E(inv.get(d.inventory_id).serial)}</td><td>${E(categoryName(d.category))}</td>`+(stage==='install'?`<td><select data-k="location">${options(loc,x=>x.building+' / '+x.floor)}</select></td><td><input data-k="label"></td><td><input data-k="mac"></td>`:stage==='register'?`<td><input data-k="mac"></td><td><input data-k="ip"></td><td><select data-k="server">${options(servers,x=>x.device_id||x.model)}</select></td>`:'');let c=tr.querySelector('input');c.checked=chosen.has(d.id);c.onchange=()=>{if(c.checked)chosen.add(d.id);else chosen.delete(d.id);status.textContent=chosen.size+' selected'};for(const el of tr.querySelectorAll('[data-k]')){el.value=r[el.dataset.k];el.oninput=()=>{r[el.dataset.k]=el.value}}body.append(tr)}status.textContent=chosen.size+' selected / '+eligible.length+' eligible (first 500 matching shown)'}
search.oninput=draw;buttons[0].onclick=()=>{filtered().forEach(d=>chosen.add(d.id));draw()};buttons[1].onclick=()=>{chosen.clear();draw()};buttons[2].onclick=async()=>{if(busy||active?.id!==pid||!panel.isConnected)return;if(!chosen.size||chosen.size>500){status.textContent='Select 1–500 devices';return}let rs=[...chosen].map(id=>({...draft.get(id)}));for(const r of rs){if(stage==='install'&&(!r.location||!r.label.trim())){status.textContent='Location and Device ID required for every selected device';return}if(r.mac){let m=r.mac.replace(/[:.\-\s]/g,'');if(!/^[0-9a-f]{12}$/i.test(m)){status.textContent='Invalid MAC address';return}r.mac=m.match(/../g).join(':')}if(stage==='issue')rs=rs.map(x=>({id:x.id,version:x.version}));}if(!confirm('Save '+rs.length+' devices?'))return;busy=true;buttons[2].disabled=true;try{await rpc('titan_bulk_stage14',{p_project:pid,p_stage:stage,p_rows:rs});if(active?.id===pid){let t=tab;if(!await reloadCurrent(pid))return;if(active?.id===pid)go(t)}}catch(e){status.textContent=e.message}finally{busy=false;buttons[2].disabled=false}};draw();};


const render14B=render;
render=function(){render14B();if(!active||tab!=='Supply')return;
const pid=active.id,inv=data.inventory||[],dev=data.devices||[],eligible=dev.filter(d=>allowed11('issue',d.category)&&inv.some(i=>i.id===d.inventory_id&&!i.spare&&i.category!=='Unassigned')&&d.supply_status!=='Supplied');
const panel=document.createElement('section');panel.className='panel';panel.innerHTML='<h3>Advanced Supply Management</h3><p>Only eligible main stock within your permissions. Quantity selection uses serial order. Spare stock is excluded.</p><form class="editform"><label>System<select name="cat"></select></label><label>Model<select name="model"></select></label><label>Quantity (blank = all)<input name="qty" type="number" min="1" step="1"></label><button>Preview and confirm supply</button><p role="status"></p></form><div></div>'; $('main').prepend(panel);
const f=panel.querySelector('form'),c=f.elements.cat,m=f.elements.model,q=f.elements.qty,status=f.querySelector('[role=status]'),btn=f.querySelector('button');c.append(new Option('All permitted systems',''),...[...new Set(eligible.map(d=>d.category))].sort().map(x=>new Option(categoryName(x),x)));
function models(){m.replaceChildren(new Option('All models',''),...[...new Set(eligible.filter(d=>!c.value||d.category===c.value).map(d=>d.model))].sort().map(x=>new Option(x,x)));q.value='';q.disabled=true}c.onchange=models;m.onchange=()=>{q.value='';q.disabled=!m.value};models();
const groups=new Map();for(const i of inv){if(!allowed11('issue',i.category))continue;const k=JSON.stringify([i.category,i.model]);let g=groups.get(k)||[i.model,categoryName(i.category),0,0,0];g[i.spare?3:2]++;if(!i.spare&&dev.some(d=>d.inventory_id===i.id&&d.supply_status==='Supplied'))g[4]++;groups.set(k,g)}panel.lastElementChild.innerHTML=table(['Model','System','Main','Spare','Supplied','Remaining'],[...groups.values()].map(g=>[...g,g[2]-g[4]]));
function canSupply(){return projectState==='ready'&&active?.id===pid&&panel.isConnected&&stageAllowed('issue')&&(!c.value||allowed11('issue',c.value))}
if(!canSupply()){
 for(const control of f.elements)control.disabled=true;
 status.textContent='Supply permission not granted for this project or system.';
}
f.onsubmit=async e=>{e.preventDefault();if(busy||!canSupply())return;const args={p_project:pid,p_category:c.value||null,p_model:m.value||null,p_quantity:q.value?Number(q.value):null};busy=true;btn.disabled=true;try{const r=await rpc('titan_supply_scope14b',{...args,p_preview:true});if(!panel.isConnected||active?.id!==pid)return;if(!r.eligible){status.textContent='No eligible devices';return}if(!confirm('Supply '+r.eligible+' eligible main devices? Scope is rechecked on save.'))return;if(!canSupply()||(args.p_category&&!allowed11('issue',args.p_category)))return;const result=await rpc('titan_supply_scope14b',{...args,p_preview:false});alert('Supplied '+result.updated+' devices');if(active?.id===pid){if(!await reloadCurrent(pid))return;go('Supply')}}catch(e){status.textContent=e.message}finally{busy=false;btn.disabled=!canSupply()}};
};

const render14C=render;
render=function(){render14C();if(!active||tab!=='Installation')return;
const pid=active.id,loc=data.locations||[],cats=[...new Set((data.devices||[]).map(d=>d.category))].filter(c=>allowed11('install',c));
const panel=document.createElement('section');panel.className='panel';panel.innerHTML=`<h3>Advanced Installation — Serial / MAC</h3><p>Unknown MAC records remain pending and do not count as installed. To match a pending MAC, submit it again with its verified serial and same location and label.</p><form class="editform"><label>System<select name="cat"></select></label><label>Serial (optional)<input name="serial"></label><label>MAC (optional)<input name="mac"></label><label>Model (optional)<input name="model"></label><label>Device ID<input name="label" required></label><label>Location<select name="loc" required></select></label><button>Confirm installation</button></form><h4>Excel installation mapping</h4><input type="file" accept=".xlsx,.xls,.csv"><label>Worksheet<select class="sheet"></select></label><label>Header row<input class="header" type="number" min="1" value="1"></label><div class="mapping"></div><button class="preview">Preview</button><button class="commit" disabled>Confirm Excel installation</button><p role="status"></p><div class="result"></div>`;$('main').prepend(panel);
const f=panel.querySelector('form'),status=panel.querySelector('[role=status]'),out=panel.querySelector('.result'),file=panel.querySelector('[type=file]'),sheet=panel.querySelector('.sheet'),header=panel.querySelector('.header'),map=panel.querySelector('.mapping'),commit=panel.querySelector('.commit');let book,X,preview=null,seq=0;
f.elements.cat.append(...cats.map(c=>new Option(categoryName(c),c)));f.elements.loc.append(new Option('Select location',''),...loc.map(l=>new Option(l.building+' / '+l.floor,l.id)));
const norm=v=>String(v??'').trim(),mac=v=>{let m=norm(v).replace(/[:.\-\s]/g,'');if(m&&!/^[0-9a-f]{12}$/i.test(m))throw Error('Invalid MAC: '+v);return m};
const valid=()=>active?.id===pid&&panel.isConnected;function invalidate(){preview=null;commit.disabled=true;out.replaceChildren()}
async function save(rs){if(!valid()||busy||!f.elements.cat.value)return;if(!confirm('Submit '+rs.length+' installation records?'))return;busy=true;try{let r=await rpc('titan_install_rows14c',{p_project:pid,p_category:f.elements.cat.value,p_rows:rs});alert(JSON.stringify(r));if(valid()){if(!await reloadCurrent(pid))return;go('Installation')}}catch(e){status.textContent=e.message}finally{busy=false}}
f.onsubmit=e=>{e.preventDefault();try{save([{serial:norm(f.elements.serial.value),mac:mac(f.elements.mac.value),model:norm(f.elements.model.value),label:norm(f.elements.label.value),location:f.elements.loc.value}])}catch(e){status.textContent=e.message}};
function matrix(){return X.utils.sheet_to_json(book.Sheets[sheet.value],{header:1,defval:'',raw:false,blankrows:true})}const keys=['serial','mac','model','label','building','floor'];function mapping(){invalidate();map.replaceChildren();if(!book)return;let h=matrix()[Number(header.value)-1]||[];for(const k of keys){let l=document.createElement('label');l.textContent=k;let s=document.createElement('select');s.dataset.key=k;s.append(new Option('Ignore',''),...h.map((v,i)=>new Option((v||'Column')+' ['+(i+1)+']',String(i))));let aliases={serial:['serial','serialnumber','sn'],mac:['mac','macaddress'],model:['model','modelname'],label:['deviceid','cameraid','cameraname'],building:['building'],floor:['floor','level']}[k];let idx=h.findIndex(v=>aliases.includes(norm(v).toLowerCase().replace(/[^a-z0-9]/g,'')));if(idx>=0)s.value=String(idx);s.onchange=invalidate;l.append(s);map.append(l)}}
file.onchange=async()=>{let token=++seq;book=null;invalidate();map.replaceChildren();try{let a=file.files[0];if(!a)return;if(a.size>20*1024*1024)throw Error('File too large');X=await excel12();let b=X.read(await a.arrayBuffer());if(!valid()||token!==seq)return;book=b;sheet.replaceChildren(...b.SheetNames.map(n=>new Option(n,n)));mapping()}catch(e){status.textContent=e.message}};sheet.onchange=mapping;header.onchange=mapping;f.elements.cat.onchange=invalidate;f.elements.loc.onchange=invalidate;
panel.querySelector('.preview').onclick=()=>{invalidate();try{if(!book)throw Error('Choose file');let h=Number(header.value);if(!Number.isInteger(h)||h<1)throw Error('Invalid header row');let cols=Object.fromEntries([...map.querySelectorAll('select')].map(s=>[s.dataset.key,s.value]));if((cols.serial===''&&cols.mac==='')||cols.label==='')throw Error('Map Serial or MAC and Device ID');let used=Object.values(cols).filter(v=>v!=='');if(new Set(used).size!==used.length)throw Error('Map each column only once');let rs=[];for(let row of matrix().slice(h)){if(!row.some(v=>norm(v)))continue;let get=k=>cols[k]===''?'':norm(row[Number(cols[k])]);let b=get('building'),fl=get('floor'),l=b||fl?loc.find(x=>norm(x.building).toLowerCase()===b.toLowerCase()&&norm(x.floor).toLowerCase()===fl.toLowerCase())?.id:f.elements.loc.value;let r={serial:get('serial'),mac:mac(get('mac')),model:get('model'),label:get('label'),location:l};if((!r.serial&&!r.mac)||!r.label||!l)throw Error('Missing identifier, label or location at data row '+(rs.length+1));rs.push(r)}if(!rs.length||rs.length>500)throw Error('Use 1–500 rows per batch');preview=rs;out.innerHTML=table(['Serial','MAC','Model','Device ID','Location'],rs.slice(0,50).map(r=>[r.serial,r.mac,r.model,r.label,loc.find(l=>l.id===r.location)?.building+' / '+loc.find(l=>l.id===r.location)?.floor]));status.textContent=rs.length+' rows ready; first 50 shown. Server validates matching on confirmation.';commit.disabled=false}catch(e){status.textContent=e.message}};commit.onclick=()=>{if(preview)save(preview)};
};


const render14D=render;
render=function(){render14D();if(!active||tab!=='Registration')return;const pid=active.id,inv=new Map(data.inventory.map(i=>[i.id,i])),dev=data.devices||[],eligible=dev.filter(d=>d.install_status==='Installed'&&d.supply_status==='Supplied'&&inv.has(d.inventory_id)&&!inv.get(d.inventory_id).spare&&allowed11('register',d.category)),servers=dev.filter(d=>d.category.toLowerCase()==='servers'&&d.install_status==='Installed'&&d.supply_status==='Supplied'&&inv.has(d.inventory_id)&&!inv.get(d.inventory_id).spare);const p=document.createElement('section');p.className='panel';p.innerHTML='<h3>Advanced Registration & Commissioning</h3><p>Register or update installed devices. Blank fields preserve existing values. CCTV requires MAC, IPv4 and installed server.</p><form class="editform"><label>System<select name="cat"></select></label><label>Serial<input name="serial"></label><label>MAC<input name="mac"></label><label>IPv4<input name="ip"></label><label>Server<select name="server"></select></label><button>Save registration</button></form><h4>Excel registration</h4><input type="file" accept=".xlsx,.xls,.csv"><label>Worksheet<select class="sheet"></select></label><label>Header row<input class="header" type="number" min="1" value="1"></label><div class="mapping"></div><button class="preview">Preview</button> <button class="commit" disabled>Confirm registration</button><p role="status"></p><div class="result"></div>'; $('main').prepend(p);const f=p.querySelector('form'),cat=f.elements.cat,server=f.elements.server,status=p.querySelector('[role=status]'),out=p.querySelector('.result'),file=p.querySelector('[type=file]'),sheet=p.querySelector('.sheet'),header=p.querySelector('.header'),map=p.querySelector('.mapping'),commit=p.querySelector('.commit');let X,book,preview,seq=0;cat.append(...[...new Set(eligible.map(d=>d.category))].map(c=>new Option(categoryName(c),c)));server.append(new Option('Keep existing',''),...servers.map(d=>new Option((d.device_id||d.model)+' / '+inv.get(d.inventory_id).serial,d.id)));const valid=()=>p.isConnected&&active?.id===pid;const norm=v=>String(v??'').trim();function mac(v){let s=norm(v).replace(/[:.\-\s]/g,'').toLowerCase();if(s&&!/^[a-f0-9]{12}$/.test(s))throw Error('Invalid MAC '+v);return s}function resolve(r){r.mac=mac(r.mac);if(!r.serial&&!r.mac)throw Error('Serial or MAC required');let a=eligible.find(d=>inv.get(d.inventory_id).serial.toUpperCase()===r.serial.toUpperCase()),b=eligible.find(d=>d.mac&&mac(d.mac)===r.mac);if(r.serial&&!a||a&&b&&a.id!==b.id)throw Error('Unknown serial or MAC conflict');let d=a||b;if(!d||d.category!==cat.value)throw Error('No eligible installed device: '+(r.serial||r.mac));r.version=d.version;r.mac=r.mac?r.mac.match(/../g).join(':'):'';if(r.ip&&(!/^\d{1,3}(\.\d{1,3}){3}$/.test(r.ip)||r.ip.split('.').some(x=>Number(x)>255)))throw Error('Invalid IPv4');if(r.server&&!servers.some(s=>s.id===r.server)){let ss=servers.filter(s=>[s.device_id,inv.get(s.inventory_id).serial].some(v=>norm(v).toLowerCase()===r.server.toLowerCase()));if(ss.length!==1)throw Error('Unknown or ambiguous server '+r.server);r.server=ss[0].id}return d.id}async function save(rs){if(!valid()||busy||!cat.value)return;if(!confirm('Save '+rs.length+' registration records?'))return;busy=true;try{let r=await rpc('titan_register_rows14d',{p_project:pid,p_category:cat.value,p_rows:rs});alert(JSON.stringify(r));if(valid()){if(!await reloadCurrent(pid))return;go('Registration')}}catch(e){status.textContent=e.message}finally{busy=false}}f.onsubmit=e=>{e.preventDefault();try{let r={serial:norm(f.elements.serial.value),mac:f.elements.mac.value,ip:norm(f.elements.ip.value),server:server.value};resolve(r);save([r])}catch(e){status.textContent=e.message}};function invalidate(){preview=null;commit.disabled=true;out.replaceChildren()}function matrix(){return X.utils.sheet_to_json(book.Sheets[sheet.value],{header:1,defval:'',raw:false,blankrows:true})}function mapping(){invalidate();map.replaceChildren();if(!book)return;let h=matrix()[Number(header.value)-1]||[];for(let [k,aliases] of Object.entries({serial:['serial','serialnumber','sn'],mac:['mac','macaddress'],ip:['ip','ipaddress','ipv4'],server:['server','serverid','servername']})){let l=document.createElement('label');l.textContent=k;let s=document.createElement('select');s.dataset.key=k;s.append(new Option('Ignore',''),...h.map((v,i)=>new Option((v||'Column')+' ['+(i+1)+']',String(i))));let idx=h.findIndex(v=>aliases.includes(norm(v).toLowerCase().replace(/[^a-z0-9]/g,'')));if(idx>=0)s.value=String(idx);s.onchange=invalidate;l.append(s);map.append(l)}}file.onchange=async()=>{let token=++seq;book=null;invalidate();map.replaceChildren();try{let a=file.files[0];if(!a)return;if(a.size>20*1024*1024)throw Error('File too large');X=await excel12();let b=X.read(await a.arrayBuffer());if(!valid()||token!==seq)return;book=b;sheet.replaceChildren(...b.SheetNames.map(n=>new Option(n,n)));mapping()}catch(e){status.textContent=e.message}};sheet.onchange=mapping;header.onchange=mapping;cat.onchange=invalidate;server.onchange=invalidate;p.querySelector('.preview').onclick=()=>{invalidate();try{if(!book)throw Error('Choose file');let h=Number(header.value);if(!Number.isInteger(h)||h<1)throw Error('Invalid header row');let cols=Object.fromEntries([...map.querySelectorAll('select')].map(s=>[s.dataset.key,s.value]));if(cols.serial===''&&cols.mac==='')throw Error('Map Serial or MAC');let used=Object.values(cols).filter(v=>v!=='');if(new Set(used).size!==used.length)throw Error('Map each column only once');let rs=[],ids=new Set();for(let row of matrix().slice(h)){if(!row.some(v=>norm(v)))continue;let get=k=>cols[k]===''?'':norm(row[Number(cols[k])]);let r={serial:get('serial'),mac:get('mac'),ip:get('ip'),server:get('server')||server.value};let id=resolve(r);if(ids.has(id))throw Error('Duplicate device in batch');ids.add(id);rs.push(r)}if(!rs.length||rs.length>500)throw Error('Use 1–500 rows');preview=rs;out.innerHTML=table(['Serial','MAC','IPv4','Server'],rs.slice(0,50).map(r=>[r.serial,r.mac,r.ip,servers.find(s=>s.id===r.server)?.device_id||r.server]));status.textContent=rs.length+' rows ready; first 50 shown';commit.disabled=false}catch(e){status.textContent=e.message}};commit.onclick=()=>{if(preview)save(preview)};};


const quick14eMemory=new Map();
const render14E=render;
render=function(){render14E();if(!active||!['Supply','Installation','Registration'].includes(tab))return;
const main=$('main'),stage=tab,pid=active.id,key=pid+'|'+stage;
const panels=[...main.children];const quick=panels.find(x=>x.querySelector('h3')?.textContent.startsWith(stage==='Supply'?'Advanced Supply':stage==='Installation'?'Advanced Installation':'Advanced Registration'));
const batch=panels.find(x=>x.querySelector('h3')?.textContent==='Batch '+stage);if(!quick)return;
const f=quick.querySelector('form'),mem=quick14eMemory.get(key)||{};quick14eMemory.set(key,mem);
const bar=document.createElement('div');bar.className='q14bar';const modes=stage==='Supply'?['Quick Supply','Selected Devices']:['Single Device','Bulk','Import Excel'];
const buttons=modes.map((label,i)=>{let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>mode(i);bar.append(b);return b});
const title=quick.querySelector('h3');title.after(bar);const excel=document.createElement('div');if(stage!=='Supply'){let h=quick.querySelector('h4');while(h&&h!==quick.querySelector('[role=status]')){let n=h.nextElementSibling;excel.append(h);h=n}bar.after(excel)}
if(batch){batch.classList.add('q14batch');quick.after(batch)}main.prepend(quick);
function mode(i){mem.mode=i;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));f.hidden=i!==0;excel.hidden=i!==2;if(batch)batch.hidden=i!==1;const extra=quick.querySelector('.q14extra');if(extra)extra.hidden=i!==0;}
if(stage!=='Supply'){
const extra=document.createElement('div');extra.className='q14extra';const remember=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.checked=mem.remember!==false;remember.append(check,document.createTextNode(stage==='Installation'?' Remember location and system':' Remember server and system'));extra.append(remember);f.after(extra);
const fields=stage==='Installation'?['cat','loc']:['cat','server'];if(check.checked)for(const k of fields)if(mem[k]&&[...f.elements[k].options].some(o=>o.value===mem[k]))f.elements[k].value=mem[k];
function store(){mem.remember=check.checked;for(const k of fields)mem[k]=check.checked?f.elements[k].value:''}check.onchange=store;f.addEventListener('change',store);f.addEventListener('submit',()=>{store();mem.focus=true},true);
const mac=f.elements.mac;mac.placeholder='AA:BB:CC:DD:EE:FF';mac.addEventListener('blur',()=>{let v=mac.value.trim().replace(/[:.\-\s]/g,'');if(/^[0-9a-f]{12}$/i.test(v))mac.value=v.toUpperCase().match(/../g).join(':')});
const finder=document.createElement('input');finder.placeholder='Find by Serial / MAC / Device ID';const find=document.createElement('button');find.type='button';find.textContent='Find device';const msg=document.createElement('span');msg.setAttribute('role','status');const line=document.createElement('div');line.className='q14find';line.append(finder,find,msg);f.prepend(line);
const inv=new Map((data.inventory||[]).map(i=>[i.id,i]));const norm=x=>String(x||'').trim().toLowerCase();const compact=x=>norm(x).replace(/[:.\-\s]/g,'');
find.onclick=()=>{let q=norm(finder.value);if(!q)return;let matches=(data.devices||[]).filter(d=>{let i=inv.get(d.inventory_id);return i&&!i.spare&&allowed11(stage==='Installation'?'install':'register',d.category)&&d.supply_status==='Supplied'&&(stage==='Installation'?!d.registered:d.install_status==='Installed')&&[norm(i.serial),norm(d.device_id),d.mac?compact(d.mac):null].some(v=>v===q||v===compact(q)&&/^[0-9a-f]{12}$/.test(compact(q)))});if(matches.length!==1){msg.textContent=matches.length?'Ambiguous match':'No eligible match';return}let d=matches[0];f.elements.cat.value=d.category;f.elements.cat.dispatchEvent(new Event('change'));f.elements.serial.value=inv.get(d.inventory_id).serial;mac.value=d.mac||'';if(stage==='Installation'){f.elements.model.value=d.model||'';f.elements.label.value=d.device_id||'';if(d.location_id)f.elements.loc.value=d.location_id}else{f.elements.ip.value=(d.ip||'').replace(/\/32$/,'');if(d.server_id)f.elements.server.value=d.server_id}msg.textContent=d.model+' / '+(d.device_id||'');};finder.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();find.click()}});
if(mem.focus){mem.focus=false;requestAnimationFrame(()=>{if(finder.isConnected)finder.focus()})}
}
mode(Math.min(mem.mode||0,modes.length-1));
};


const palette14F=['#009f90','#456B99','#428B8B','#779583','#64748B','#8A7BA8','#AE9477','#34445E'];
function read14F(k){try{return previewSettings.getItem(k)}catch{return null}}
function write14F(k,v){try{previewSettings.setItem(k,v)}catch{}}
let theme14F=read14F('titan.theme')==='dark'?'dark':'light';
const appearance14F=document.createElement('details');appearance14F.className='appearance14';appearance14F.innerHTML='<summary>Appearance</summary><select aria-label="Display theme"><option value="light">Light mode</option><option value="dark">Dark mode</option></select><div class="swatches" aria-label="Project color"></div><small>Project color · this browser</small>';document.querySelector('.brand').after(appearance14F);
const themeSelect14F=appearance14F.querySelector('select');themeSelect14F.value=theme14F;themeSelect14F.onchange=()=>{theme14F=themeSelect14F.value;write14F('titan.theme',theme14F);apply14F()};
function colorKey14F(){return 'titan.project.color.'+(active?.id||'none')}
function apply14F(){document.body.classList.toggle('dark',theme14F==='dark');let c=read14F(colorKey14F());if(!palette14F.includes(c))c=palette14F[0];document.body.style.setProperty('--accent',c);let rgb=c.slice(1).match(/../g).map(x=>Math.round(parseInt(x,16)*.68));document.body.style.setProperty('--accent-strong','#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join(''));appearance14F.querySelectorAll('.swatches button').forEach(b=>{let selected=b.dataset.color===c;b.setAttribute('aria-pressed',String(selected));b.textContent=selected?'✓':'';b.disabled=!active});}
for(const c of palette14F){let b=document.createElement('button');b.type='button';b.dataset.color=c;b.style.background=c;b.setAttribute('aria-label','Project color '+c);b.onclick=()=>{if(active){write14F(colorKey14F(),c);apply14F()}};appearance14F.querySelector('.swatches').append(b)}
const render14F=render;render=function(){apply14F();return render14F()};apply14F();
const style14H=document.createElement('style');style14H.textContent='.sheet-wrap[hidden]{display:none!important}';document.head.append(style14H);
const render14G=render;
render=function(){render14G();if(!active||!['Supply','Installation','Registration'].includes(tab))return;
if(!['issue','install','register'].some(stageAllowed))return;const pid=active.id,stage=tab,p=document.createElement('details');p.className='panel';p.innerHTML=`<summary><strong>Smart Execution Import</strong></summary><p>Import verified site records in one transaction. Unmatched rows are not counted or saved.</p><div class="editform"><label>System<select class="cat"></select></label><label><input type="checkbox" class="sup" checked> Supplied</label><label><input type="checkbox" class="ins" checked> Installed</label><label><input type="checkbox" class="reg" checked> Registered</label><label>Excel<input type="file" accept=".xlsx,.xls,.csv"></label><label class="sheet-wrap" hidden>Worksheet<select class="sheet"></select></label><small class="sheet-note"></small><label>Header row<input class="hdr" type="number" min="1" value="1"></label><label>Default location<select class="loc"></select></label><label>Default server<select class="srv"></select></label></div><div class="mapping editform"></div><button class="preview">Preview & validate</button> <button class="save" disabled>Confirm import</button><p role="status"></p><div class="result"></div>`;$('main').prepend(p);
const q=s=>p.querySelector(s),cat=q('.cat'),loc=q('.loc'),srv=q('.srv'),sheet=q('.sheet'),hdr=q('.hdr'),map=q('.mapping'),file=q('[type=file]'),status=q('[role=status]'),out=q('.result'),save=q('.save');let book,X,prepared=null,seq=0;const valid=()=>p.isConnected&&active?.id===pid;const norm=x=>String(x??'').trim(),key=x=>norm(x).toLowerCase(),mac=x=>{let s=norm(x).replace(/[:.\-\s]/g,'');if(s&&!/^[0-9a-f]{12}$/i.test(s))throw Error('Invalid MAC '+x);return s?s.match(/../g).join(':'):''};const inv=new Map(data.inventory.map(i=>[i.id,i])),dev=data.devices||[],locations=data.locations||[],servers=dev.filter(d=>key(d.category)==='servers'&&d.install_status==='Installed'&&d.supply_status==='Supplied'&&!inv.get(d.inventory_id)?.spare);cat.append(...[...new Set(dev.map(d=>d.category))].filter(c=>['issue','install','register'].some(a=>allowed11(a,c))).map(c=>new Option(categoryName(c),c)));loc.append(new Option('From sheet / existing',''),...locations.map(l=>new Option(l.building+' / '+l.floor,l.id)));srv.append(new Option('From sheet / existing',''),...servers.map(d=>new Option(d.device_id||inv.get(d.inventory_id)?.serial||d.id,d.id)));
function reset(){prepared=null;save.disabled=true;out.replaceChildren();seq++}const ALL='__titan_all_worksheets_selection__';function names(){return sheet.value===ALL?book.SheetNames:[sheet.value]}function matrix(name=names()[0]){return X.utils.sheet_to_json(book.Sheets[name],{header:1,defval:'',raw:false,blankrows:true})}function header(name){return matrix(name)[Number(hdr.value)-1]||[]}function checkHeaders(){let ns=names(),base=header(ns[0]).map(key);if(!base.some(Boolean))throw Error('Missing header in '+ns[0]);for(let n of ns.slice(1)){let h=header(n).map(key);if(h.length!==base.length||h.some((v,i)=>v!==base[i]))throw Error('Different columns in worksheet '+n+'; import separately')} }const aliases={serial:['serial','serialnumber','sn'],mac:['mac','macaddress'],model:['model','modelname'],label:['deviceid','cameraid','cameraname'],building:['building'],floor:['floor','level'],ip:['ip','ipaddress','ipv4'],server:['server','servername','serverid']};function defs(){return [...(data.category_fields||[]).filter(f=>f.active&&f.category_key===cat.value),...(data.custom_fields||[]).filter(f=>f.active&&(data.device_types||[]).some(t=>t.type_key===f.type_key&&t.base_category===cat.value))]}
function mapping(){reset();map.replaceChildren();if(!book)return;let h=matrix()[Number(hdr.value)-1]||[];let fields=[...Object.entries(aliases).map(([k,a])=>({k,a,n:k})),...Array.from(new Map(defs().map(f=>[f.field_key,f])).values()).map(f=>({k:'field:'+f.field_key,a:[f.field_key,f.display_name].map(x=>key(x).replace(/[^a-z0-9]/g,'')),n:f.display_name}))];for(let f of fields){let l=document.createElement('label'),s=document.createElement('select');l.textContent=f.n;s.dataset.key=f.k;s.append(new Option('Ignore',''),...h.map((v,i)=>new Option((v||'Column')+' ['+(i+1)+']',String(i))));let idx=h.findIndex(v=>f.a.includes(key(v).replace(/[^a-z0-9]/g,'')));if(idx>=0)s.value=String(idx);s.onchange=reset;l.append(s);map.append(l)}}
file.onchange=async()=>{reset();let token=seq;book=null;map.replaceChildren();q('.sheet-wrap').hidden=true;q('.sheet-note').textContent='';sheet.replaceChildren();try{let f=file.files[0];if(!f)return;if(f.size>20*1024*1024)throw Error('File too large');X=await excel12();let b=X.read(await f.arrayBuffer());if(!valid()||token!==seq)return;book=b;sheet.replaceChildren(...b.SheetNames.map(n=>new Option(n,n)));if(b.SheetNames.length>1)sheet.append(new Option('Import All Worksheets',ALL));q('.sheet-wrap').hidden=b.SheetNames.length<=1;q('.sheet-note').textContent=b.SheetNames.length===1?'Sheet selected automatically: '+b.SheetNames[0]:b.SheetNames.length+' worksheets available';mapping()}catch(e){status.textContent=e.message}};function syncStages(){
 for(const [selector,action] of [['.sup','issue'],['.ins','install'],['.reg','register']]){
  const field=q(selector),allowed=!!cat.value&&allowed11(action,cat.value);
  if(!allowed)field.checked=false;
  field.disabled=!allowed;
 }
}
syncStages();sheet.onchange=hdr.onchange=mapping;cat.onchange=()=>{syncStages();mapping()};for(let s of [loc,srv,q('.sup'),q('.ins'),q('.reg')])s.onchange=reset;
function unique(arr,msg){if(arr.length!==1)throw Error(msg);return arr[0]}
function build(){
 const selected=[['.sup','issue'],['.ins','install'],['.reg','register']].filter(([sel])=>q(sel).checked);
 if(!cat.value||!selected.length||!selected.every(([,action])=>allowed11(action,cat.value)))throw Error('Select a permitted system and stage.');
 if(!book)throw Error('Choose Excel file');let h=Number(hdr.value);if(!Number.isInteger(h)||h<1)throw Error('Invalid header');let cols=Object.fromEntries([...map.querySelectorAll('select')].map(s=>[s.dataset.key,s.value]));let used=Object.values(cols).filter(x=>x!=='');if(new Set(used).size!==used.length)throw Error('Map each column once');checkHeaders();let rs=[],lines=[];for(let name of names())for(let [idx,row] of matrix(name).slice(h).entries()){if(!row.some(v=>norm(v)))continue;let get=k=>cols[k]===undefined||cols[k]===''?'':norm(row[Number(cols[k])]);let r={category:cat.value,serial:get('serial'),mac:mac(get('mac')),label:get('label'),model:get('model'),ip:get('ip'),location:loc.value,server:srv.value};if(!r.serial&&!r.mac&&!r.label)throw Error('Missing identifier at row '+(h+idx+1));let b=get('building'),f=get('floor');if(b||f)r.location=unique(locations.filter(l=>key(l.building)===key(b)&&key(l.floor)===key(f)),'Unknown/ambiguous location at row '+(h+idx+1)).id;let s=get('server');if(s)r.server=unique(servers.filter(d=>[d.id,d.device_id,inv.get(d.inventory_id)?.serial].some(v=>key(v)===key(s))),'Unknown/ambiguous server '+s).id;let matches=dev.filter(d=>(r.serial&&key(inv.get(d.inventory_id)?.serial)===key(r.serial))||(r.mac&&key(d.mac)===key(r.mac))||(r.label&&key(d.device_id)===key(r.label)));if(matches.length===1)r.version=matches[0].version;let fields={};for(let k of Object.keys(cols).filter(k=>k.startsWith('field:'))){let v=get(k);if(!v)continue;let fk=k.slice(6),df=defs().find(f=>f.field_key===fk&&(f.category_key===cat.value||f.type_key===matches[0]?.type_key));if(!df)throw Error('Field not applicable: '+fk);if(df.field_type==='number'){v=Number(v);if(!Number.isFinite(v))throw Error('Invalid number '+fk)}else if(df.field_type==='boolean'){if(!['true','false','1','0','yes','no'].includes(key(v)))throw Error('Invalid boolean '+fk);v=['true','1','yes'].includes(key(v))}fields[fk]=v}if(Object.keys(fields).length)r.fields=fields;rs.push(r);lines.push(name+' / '+(h+idx+1))}if(!rs.length||rs.length>500)throw Error('Use 1–500 total rows across selected worksheets');return {args:{p_project:pid,p_rows:rs,p_supply:q('.sup').checked,p_install:q('.ins').checked,p_register:q('.reg').checked},lines}}
function show(r,lines){status.textContent=`Ready: ${r.ready} | Pending: ${r.pending} | Conflicts: ${r.conflicts} | ${r.committed?'Saved':'Not saved'}`;out.innerHTML=table(['Worksheet / Excel row','Status','Message'],r.rows.map(x=>[lines[x.row-1],x.status,x.message]))}
q('.preview').onclick=async()=>{if(busy||!valid())return;reset();let token=seq;busy=true;try{let b=build();let r=await rpc('titan_execution14g',{...b.args,p_preview:true});if(!valid()||token!==seq)return;show(r,b.lines);if(r.ready&&!r.pending&&!r.conflicts){prepared=b;save.disabled=false}}catch(e){status.textContent=e.message}finally{busy=false}};save.onclick=async()=>{if(!prepared||busy||!valid())return;let b=prepared;if(!confirm('Commit '+b.args.p_rows.length+' verified rows?'))return;busy=true;save.disabled=true;try{let r=await rpc('titan_execution14g',{...b.args,p_preview:false});show(r,b.lines);if(r.committed&&valid()){alert('Saved '+r.ready+' records');if(!await reloadCurrent(pid))return;go(stage)}}catch(e){status.textContent=e.message}finally{busy=false;prepared=null}};
};

const render15=render;render=function(){render15();if(!active||tab!=='Maintenance')return;const pid=active.id,main=$('main'),dev=data.devices||[],inv=data.inventory||[],loc=data.locations||[];const eligible=dev.filter(d=>['Installed','Under Maintenance'].includes(d.install_status));const serial=d=>inv.find(i=>i.id===d.inventory_id)?.serial||'';main.querySelectorAll('.panel').forEach(x=>{if(x.textContent.includes('not connected'))x.remove()});const p=document.createElement('section');p.className='panel';p.innerHTML=`<h3>Maintenance workspace</h3><div class="cards">${metric('Under maintenance',eligible.filter(d=>d.install_status==='Under Maintenance').length)}${metric('Installed',eligible.filter(d=>d.install_status==='Installed').length)}</div><div class="m15grid"><label>Device<select class="device"></select></label><label>Fault / work description<textarea class="reason" maxlength="1000"></textarea></label><label>Replacement spare<select class="spare"></select></label></div><div class="m15actions"><button class="remove">Remove for maintenance</button><button class="reinstall">Reinstall</button><button class="replace">Replace with spare</button><button class="history">Load history</button></div><p class="status" role="status"></p><div class="historyout"></div>`;main.append(p);let q=x=>p.querySelector(x),sel=q('.device'),sp=q('.spare');sel.append(new Option('Select device',''),...eligible.map(d=>new Option((d.device_id||'Unlabelled')+' · '+serial(d)+' · '+d.install_status,d.id)));function refresh(){let d=eligible.find(x=>x.id===sel.value);sp.replaceChildren(new Option('Select same-model spare',''));if(d)sp.append(...inv.filter(i=>i.spare&&i.model.toLowerCase()===d.model.toLowerCase()&&i.category===d.category&&i.type_key===d.type_key).map(i=>new Option(i.serial,i.id)));q('.remove').disabled=!d||d.install_status!=='Installed'||!allowed11('install',d.category);q('.reinstall').disabled=!d||d.install_status!=='Under Maintenance'||!allowed11('install',d.category);q('.replace').disabled=!d||d.install_status!=='Under Maintenance'||profile.role!=='super_admin';}sel.onchange=refresh;refresh();async function run(action){let d=eligible.find(x=>x.id===sel.value);if(!d||busy||active?.id!==pid)return;let reason=q('.reason').value.trim();if(!reason){q('.status').textContent='Enter work description';return}if(action==='replace'&&!sp.value){q('.status').textContent='Select spare';return}if(!confirm('Confirm '+action+'?'))return;busy=true;try{await rpc('titan_maintenance15',{p_project:pid,p_device:d.id,p_version:d.version,p_action:action,p_reason:reason,p_spare:sp.value||null});if(!await reloadCurrent(pid))return;go('Maintenance')}catch(e){q('.status').textContent=e.message}finally{busy=false}}q('.remove').onclick=()=>run('remove');q('.reinstall').onclick=()=>run('reinstall');q('.replace').onclick=()=>run('replace');q('.history').onclick=async()=>{try{let rows=await req('/sample/titan_maintenance_history?project_id=eq.'+pid+'&order=created_at.desc&limit=500');q('.historyout').innerHTML=table(['Date','Action','Device','Serial','Replacement','Description','Actor'],rows.map(r=>[r.created_at,r.action,r.label,r.serial,r.replacement_serial,r.reason,r.actor_id]))}catch(e){q('.status').textContent=e.message}};let a=document.createElement('div');a.innerHTML=table(['Device ID','Serial','Model','Status','Location'],eligible.map(d=>[d.device_id,serial(d),d.model,d.install_status,loc.find(l=>l.id===d.location_id)?.building||'']));main.append(a)};
const render16=render;render=function(){render16();if(!active||tab!=='Buildings')return;const pid=active.id,main=$('main'),locations=data.locations||[],devices=data.devices||[],admin=profile.role==='super_admin';const p=document.createElement('section');p.className='panel';p.innerHTML=`<h3>Buildings, floors & drawings</h3><label>Building / floor<select class="location"></select></label><div class="progress16"></div><div class="devices16"></div><div class="edit16"></div><h3>Drawing revisions</h3><label><input type="checkbox" class="arch16"> Show archived drawings</label><p class="uploadhint16">Select a specific building / floor to add a drawing.</p><div class="upload16"></div><p class="status16" role="status"></p><div class="drawings16"></div>`;main.insertBefore(p,main.querySelector('.cloudtable')||null);const q=s=>p.querySelector(s),sel=q('.location'),status=q('.status16');sel.append(new Option('All locations',''),...locations.map(l=>new Option(l.building+' / '+l.floor,l.id)));const valid=()=>p.isConnected&&active?.id===pid;let generation=0,previous=null;async function draw(){let g=++generation,l=locations.find(x=>x.id===sel.value),ds=devices.filter(d=>l?d.location_id===l.id:!!d.location_id);q('.progress16').innerHTML='<div class="cards">'+metric('Assigned',ds.length)+metric('Supplied',ds.filter(d=>d.supply_status==='Supplied').length)+metric('Installed',ds.filter(d=>d.install_status==='Installed').length)+metric('Registered',ds.filter(d=>d.registered&&d.install_status==='Installed').length)+'</div>'+table(['System','Assigned','Installed','Registered'],[...new Set(ds.map(d=>d.category))].map(c=>{let a=ds.filter(d=>d.category===c);return [categoryName(c),a.length,a.filter(d=>d.install_status==='Installed').length,a.filter(d=>d.registered&&d.install_status==='Installed').length]}));q('.devices16').innerHTML='<details><summary>View location devices</summary>'+table(['Device ID','Model','System','Installation','Registered'],ds.map(d=>[d.device_id,d.model,categoryName(d.category),d.install_status,d.registered?'Yes':'No']))+'</details>';q('.edit16').replaceChildren();q('.upload16').replaceChildren();q('.uploadhint16').textContent=!admin?'Drawing changes require administrator access.':l?'Add a new drawing or revision below. Archived drawings remain in history.':'Select a specific building / floor to add a drawing.';if(admin&&l){let f=document.createElement('form');f.innerHTML='<h4>Edit location</h4><p>Building name and code apply to all its floors.</p>'+[['building','Building',l.building],['floor','Floor',l.floor],['bc','Building code',l.building_code],['fc','Floor code',l.floor_code]].map(([n,t,v])=>`<label>${t}<input name="${n}" value="${E(v||'')}" ${n==='building'||n==='floor'?'required':''}></label>`).join('')+'<button>Save location</button>';q('.edit16').append(f);f.onsubmit=async e=>{e.preventDefault();if(busy||!valid())return;let v=Object.fromEntries(new FormData(f));busy=true;try{await rpc('titan_location_edit16',{p_project:pid,p_location:l.id,p_building:v.building,p_floor:v.floor,p_bc:v.bc,p_fc:v.fc});if(valid()){if(!await reloadCurrent(pid))return;go('Buildings')}}catch(e){status.textContent=e.message}finally{busy=false}};let u=document.createElement('form');u.innerHTML='<label>Drawing title<input name="title" required maxlength="150"></label><label>Revision<input name="revision" required maxlength="40"></label><label>PDF / DWG / DXF (10 MB max)<input type="file" accept=".pdf,.dwg,.dxf" required></label><label>Change description<input name="reason" required maxlength="1000"></label><button>Add New Revision</button> <button type="button" class="cancel16">Cancel replacement</button>';q('.upload16').append(u);u.querySelector('.cancel16').onclick=()=>{previous=null;u.reset();u.elements.title.readOnly=false};u.onsubmit=async e=>{e.preventDefault();if(busy||!valid())return;let file=u.querySelector('[type=file]').files[0],v=Object.fromEntries(new FormData(u)),ext=file.name.split('.').pop().toLowerCase();if(!['pdf','dwg','dxf'].includes(ext)||file.size>10485760){status.textContent='Unsupported file or exceeds 10 MB';return}busy=true;try{let content=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file)});if(!valid()||g!==generation)return;await rpc('titan_drawing_upload16a',{p_project:pid,p_location:l.id,p_title:v.title,p_revision:v.revision,p_filename:file.name,p_extension:ext,p_content:content,p_reason:v.reason,p_previous:previous});previous=null;if(valid()){status.textContent='Revision saved';draw()}}catch(e){status.textContent=e.message||'Upload failed'}finally{busy=false}}}q('.drawings16').textContent='Loading drawings…';try{let list=[];for(let offset=0;;offset+=500){let a=await req('/sample/titan_drawings16?select=id,location_id,title,revision,filename,extension,created_at,active,change_description,created_by&project_id=eq.'+pid+(l?'&location_id=eq.'+l.id:'')+'&order=created_at.desc,id&limit=500&offset='+offset);list.push(...a);if(a.length<500)break}if(!valid()||g!==generation)return;let out=q('.drawings16');out.replaceChildren();for(let r of list.filter(r=>r.active||q('.arch16').checked)){let line=document.createElement('div');line.className='panel';let t=document.createElement('p');t.textContent=r.title+' · Rev '+r.revision+' · '+r.filename+' · '+r.created_at.slice(0,10);line.append(t);let meta=document.createElement('p');meta.textContent=(r.active?'Current':'Archived')+' · '+(r.change_description||'Legacy revision')+' · '+(r.created_by||'');line.append(meta);function actionButton(label,fn){let btn=document.createElement('button');btn.textContent=label;btn.onclick=fn;line.append(btn)}if(admin){if(!r.active&&!list.some(x=>x.active&&x.location_id===r.location_id&&x.title===r.title))actionButton('Add New Revision',()=>{if(sel.value!==r.location_id){sel.value=r.location_id;previous=null;draw()}previous=null;let u=q('.upload16 form');if(!u)return;u.reset();u.elements.title.value=r.title;u.elements.title.readOnly=true;u.elements.revision.focus();u.scrollIntoView({block:'center'})});if(r.active&&l)actionButton('Replace',()=>{previous=r.id;let u=q('.upload16 form');u.elements.title.value=r.title;u.elements.title.readOnly=true;u.elements.revision.focus();u.scrollIntoView({block:'center'})});actionButton(r.active?'Remove':'Restore',async()=>{if(busy||!valid())return;let reason=prompt('Reason for '+(r.active?'removal':'restoration'));if(!reason?.trim())return;busy=true;try{await rpc('titan_drawing_action16a',{p_project:pid,p_drawing:r.id,p_action:r.active?'remove':'restore',p_reason:reason});if(valid()){previous=null;await draw()}}catch(e){status.textContent=e.message}finally{busy=false}})}actionButton('History',async()=>{try{let ids=list.filter(x=>x.location_id===r.location_id&&x.title===r.title).map(x=>x.id);let rows=await req('/sample/titan_drawing_history16a?project_id=eq.'+pid+'&drawing_id=in.('+ids.join(',')+')&order=created_at.desc&limit=500');if(!valid()||g!==generation)return;let h=document.createElement('div');h.innerHTML=table(['Date','Revision','Action','Reason','Actor'],rows.map(x=>[x.created_at,list.find(y=>y.id===x.drawing_id)?.revision,x.action,x.reason,x.actor_id]));line.append(h)}catch(e){status.textContent=e.message}});for(let preview of (r.extension==='pdf'?[true,false]:[false])){let b=document.createElement('button');b.textContent=preview?'Preview PDF':'Download';line.append(b);b.onclick=async()=>{b.disabled=true;try{let a=await req('/sample/titan_drawings16?select=content_base64&id=eq.'+r.id+'&project_id=eq.'+pid);if(!valid()||g!==generation)return;let bytes=Uint8Array.from(atob(a[0].content_base64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:preview?'application/pdf':'application/octet-stream'}));if(preview){let frame=document.createElement('iframe');frame.title=r.title;frame.style.cssText='width:100%;height:65vh;border:0';frame.src=url;line.append(frame);setTimeout(()=>URL.revokeObjectURL(url),120000)}else{let link=document.createElement('a');link.href=url;link.download=r.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)}}catch(e){status.textContent=e.message}finally{b.disabled=false}}}out.append(line)}if(!out.children.length)out.textContent=list.length?'No active drawings. Add a new revision above or enable Show archived drawings.':'No drawings uploaded'}catch(e){if(valid()&&g===generation)q('.drawings16').textContent=e.message}}sel.onchange=()=>{previous=null;draw()};q('.arch16').onchange=()=>{previous=null;draw()};draw()};

const render17=render;
render=function(){render17();if(!active||tab!=='Installation')return;const pid=active.id;const p=document.createElement('section');p.className='panel';p.id='matching17ad';p.innerHTML=`<h3>Smart Scan & Excel Matching</h3><label>System<select class="sys"></select></label><label>Photo (camera or gallery)<input class="photo" type="file" accept="image/*" capture="environment"></label><button class="ocr">Read photo (OCR)</button><label>Device ID<input class="label" placeholder="BC-T1-C15"></label><label>MAC suffix<input class="suffix" placeholder="40-55" maxlength="5"></label><label>Location<select class="loc"></select></label><button class="save">Save photo evidence</button><hr><label>Excel / CSV<input class="excel" type="file" accept=".xlsx,.xls,.csv"></label><label>Worksheet<select class="sheet"></select></label><div class="mapping"></div><button class="import">Save MAC list</button><button class="refresh">Refresh matches</button><p class="status" role="status"></p><div class="matches"></div>`;$('main').prepend(p);const q=s=>p.querySelector(s),status=q('.status'),valid=()=>p.isConnected&&active?.id===pid;let photo=null,book=null,X=null;const norm=v=>String(v??'').trim().replace(/[:-]/g,'').toUpperCase();const mac=v=>/^[0-9A-F]{12}$/.test(norm(v))?norm(v).match(/../g).join(':'):null;const sys=q('.sys');sys.append(...(data.categories||[]).filter(c=>c.active&&allowed11('install',c.category_key)).map(c=>new Option(c.category_name||categoryName(c.category_key),c.category_key)));q('.loc').append(new Option('Select location',''),...(data.locations||[]).map(l=>new Option(l.building+' / '+l.floor,l.id)));async function task(fn){if(busy||!valid())return;busy=true;try{await fn()}catch(e){if(valid())status.textContent=e.message||String(e)}finally{busy=false}}q('.photo').onchange=()=>task(async()=>{photo=null;let f=q('.photo').files[0];if(!f)return;let bmp=await createImageBitmap(f);let c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(bmp.width,bmp.height));c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();photo=c.toDataURL('image/jpeg',.75);if(photo.length>2000000){photo=null;throw Error('Photo too large')}status.textContent='Photo ready'});q('.ocr').onclick=()=>task(async()=>{if(!photo)throw Error('Select photo first');throw Error(L('Photos disabled','الصور غير متاحة'));});q('.save').onclick=()=>task(async()=>{if(!photo||!q('.label').value.trim()||!/^[0-9A-F]{4}$/.test(norm(q('.suffix').value))||!q('.loc').value)throw Error('Photo, label, suffix and location required');await rpc('titan_scan_save17',{p_project:pid,p_category:sys.value,p_label:q('.label').value.trim(),p_suffix:norm(q('.suffix').value),p_location:q('.loc').value,p_photo:photo});photo=null;q('.photo').value='';q('.label').value='';q('.suffix').value='';await refresh()});q('.excel').onchange=()=>task(async()=>{book=null;let f=q('.excel').files[0];if(!f)return;if(f.size>20000000)throw Error('File exceeds 20 MB');X=await excel12();book=X.read(await f.arrayBuffer(),{type:'array'});q('.sheet').replaceChildren(...book.SheetNames.map(n=>new Option(n,n)));q('.sheet').parentElement.hidden=book.SheetNames.length===1;mapping()});function matrix(){return X.utils.sheet_to_json(book.Sheets[q('.sheet').value],{header:1,raw:false,defval:''})}function mapping(){let h=matrix()[0]||[];q('.mapping').replaceChildren();for(let k of ['mac','serial','ip','server']){let l=document.createElement('label');l.textContent=k;let s=document.createElement('select');s.dataset.key=k;s.append(new Option('Not mapped',''),...h.map((v,i)=>new Option(String(v),String(i))));let idx=h.findIndex(v=>String(v).toLowerCase().replace(/[^a-z]/g,'')===k||String(v).toLowerCase().replace(/[^a-z]/g,'')===k+'address');if(idx>=0)s.value=String(idx);l.append(s);q('.mapping').append(l)}}q('.sheet').onchange=mapping;q('.import').onclick=()=>task(async()=>{if(!book)throw Error('Select Excel first');let map=Object.fromEntries([...q('.mapping').querySelectorAll('select')].map(s=>[s.dataset.key,s.value]));if(map.mac==='')throw Error('Map MAC column');let rs=matrix().slice(1).filter(r=>r.some(v=>String(v).trim())).map(r=>Object.fromEntries(Object.entries(map).map(([k,i])=>[k,i===''?'':String(r[Number(i)]||'').trim()])));if(!rs.length||rs.length>500||rs.some(r=>!mac(r.mac)))throw Error('1–500 rows required; all MACs must be valid');rs.forEach(r=>r.mac=mac(r.mac));await rpc('titan_scan_excel17',{p_project:pid,p_category:sys.value,p_rows:rs});await refresh()});async function refresh(){let cat=sys.value;if(!cat)return;let a=await req('/sample/titan_scan17?select=id,label,suffix,location_id,matched_mac&project_id=eq.'+pid+'&category=eq.'+encodeURIComponent(cat)+'&limit=500'),b=await req('/sample/titan_scan_excel17?project_id=eq.'+pid+'&category=eq.'+encodeURIComponent(cat)+'&limit=500');if(!valid()||sys.value!==cat)return;let out=q('.matches');out.replaceChildren();for(let r of a){let candidates=b.filter(x=>norm(x.mac).endsWith(r.suffix));let line=document.createElement('div');line.className='panel';let t=document.createElement('p');t.textContent=r.label+' · '+r.suffix+' · '+(r.matched_mac?'Confirmed '+r.matched_mac:candidates.length===1?'Unique candidate':candidates.length?'Multiple candidates':'Pending');line.append(t);let view=document.createElement('button');view.textContent='View photo';view.onclick=()=>task(async()=>{let z=await req('/sample/titan_scan17?select=photo&project_id=eq.'+pid+'&id=eq.'+r.id);if(z[0]?.photo?.startsWith('data:image/jpeg;base64,')){let im=document.createElement('img');im.src=z[0].photo;im.style.maxWidth='100%';line.append(im)}});line.append(view);if(!r.matched_mac&&candidates.length){let s=document.createElement('select');s.append(new Option('Confirm candidate',''),...candidates.map(x=>new Option(x.mac+' · '+(x.serial||'No serial')+' · '+(x.ip||''),x.mac)));let btn=document.createElement('button');btn.textContent='Confirm match';btn.onclick=()=>task(async()=>{if(!s.value)throw Error('Select candidate');await rpc('titan_scan_match17',{p_project:pid,p_scan:r.id,p_mac:s.value});await refresh()});let hint=document.createElement('p');hint.className='sub';s.onchange=async()=>{let v=s.value;hint.textContent='';if(!v)return;try{let a=await rpc('titan_prefix_hint17c',{p_project:pid,p_category:cat,p_mac:v});if(s.value===v&&valid())hint.textContent=a.length?'Prefix hints: '+a.map(x=>[x.brand,x.model].filter(Boolean).join(' ')).join(' / ')+' (verify manually)':'No known prefix'}catch(e){if(valid())hint.textContent='Prefix lookup unavailable'}};line.append(s,btn,hint)}out.append(line)}status.textContent=a.length+' photo records · '+b.length+' Excel MAC records. Matches do not change execution stages.'}q('.refresh').onclick=()=>task(refresh);sys.onchange=()=>task(refresh);task(refresh)};


const render17ac=render;render=function(){render17ac();if(!active)return;const pid=active.id,main=$('main'),valid=()=>panel.isConnected&&active?.id===pid;const panel=document.createElement('section');panel.className='panel';if(tab==='Overall'){if(!canDashboard())return;panel.innerHTML='<h3>Photo-confirmed physical installation</h3><p>Separate evidence count; not added to inventory installation totals.</p><div class="cards"></div>';main.append(panel);req('/sample/titan_scan17?select=id&project_id=eq.'+pid+'&order=id&limit=1000').then(async rows=>{let n=rows.length;while(rows.length===1000){rows=await req('/sample/titan_scan17?select=id&project_id=eq.'+pid+'&order=id&limit=1000&offset='+n);n+=rows.length}if(valid())panel.querySelector('.cards').innerHTML=metric('Confirmed photo records',n)}).catch(e=>{if(valid())panel.querySelector('p').textContent=e.message});return}if(tab!=='Installation')return;
panel.id="scan17ad";panel.innerHTML=`<h3>Bulk Photo Installation</h3><p>Up to 20 photos. Review and confirm each individually. Excel is optional.</p><label>System<select class="sys"></select></label><label>Photos<input type="file" multiple accept="image/*" class="files"></label><input type="file" class="capture" capture="environment" accept="image/*" aria-label="Take photo"><button class="read">Read all photos (OCR)</button><p class="status" role="status"></p><div class="review" hidden><div class="nav"></div><img class="image" style="max-width:100%;max-height:440px;object-fit:contain" alt="Installation evidence"><label>Device ID<input class="label"></label><label>MAC suffix<input class="suffix" maxlength="5"></label><label>Building / Floor<select class="loc"></select></label><button class="confirm">Confirm & Next Photo</button></div>`;main.prepend(panel);const q=x=>panel.querySelector(x),status=q('.status');let rows=[],idx=0,working=false;const norm=v=>String(v??'').trim().replace(/[:-]/g,'').toUpperCase();q('.sys').append(...(data.categories||[]).filter(c=>c.active&&allowed11('install',c.category_key)).map(c=>new Option(c.category_name||categoryName(c.category_key),c.category_key)));q('.loc').append(new Option('Select location',''),...(data.locations||[]).map(l=>new Option(l.building+' / '+l.floor,l.id)));function stash(){let r=rows[idx];if(r&&!r.saved){r.label=q('.label').value;r.suffix=q('.suffix').value;r.location=q('.loc').value}}function show(){let r=rows[idx];q('.review').hidden=!r;if(!r)return;q('.image').src=r.photo;q('.label').value=r.label||'';q('.suffix').value=r.suffix||'';q('.loc').value=r.location||'';for(let k of ['.label','.suffix','.loc','.confirm'])q(k).disabled=working||r.saved;q('.nav').replaceChildren();rows.forEach((x,i)=>{let b=document.createElement('button');b.textContent=(i+1)+(x.saved?' ✓':'');b.disabled=working||i===idx;b.onclick=()=>{stash();idx=i;show()};q('.nav').append(b)});status.textContent=rows.filter(x=>x.saved).length+'/'+rows.length+' confirmed · Photo '+(idx+1)+' · '+(r.note||'Review manually')}
async function compress(f){let b=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(b.width,b.height));c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close();let photo=c.toDataURL('image/jpeg',.75);if(photo.length>2000000)throw Error('Photo too large');return photo}
q('.capture').onchange=q('.files').onchange=async e=>{if(working)return;let fs=[...e.target.files];e.target.value='';if(!fs.length)return;if(fs.length>20){status.textContent='Maximum 20 photos';return}if(rows.some(r=>!r.saved)&&!confirm('Replace unconfirmed photo batch?'))return;working=true;rows=[];idx=0;q('.files').disabled=true;q('.sys').disabled=true;try{for(let f of fs){if(!valid())return;try{rows.push({photo:await compress(f),note:'Not read yet'})}catch(e){status.textContent=f.name+': '+e.message}}}finally{working=false;q('.files').disabled=false;show();if(rows.length)q('.read').click();else q('.sys').disabled=false}};
q('.read').onclick=async()=>{if(working||!rows.length)return;stash();working=true;q('.files').disabled=true;show();let worker;try{throw Error(L('Photos disabled','الصور غير متاحة'));}catch(e){rows.forEach(r=>{if(!r.saved&&!r.label)r.note=e.message})}finally{if(worker)await worker.terminate().catch(()=>{});working=false;q('.files').disabled=false;if(valid())show()}};
q('.confirm').onclick=async()=>{if(working||!valid())return;stash();let r=rows[idx];if(!r||r.saved)return;if(!q('.sys').value||!r.label?.trim()||!r.location||!/^[0-9A-F]{4}$/.test(norm(r.suffix))){status.textContent='System, Device ID, location and four hexadecimal digits required';return}working=true;q('.files').disabled=true;show();try{await rpc('titan_scan_save17',{p_project:pid,p_category:q('.sys').value,p_label:r.label,p_suffix:norm(r.suffix),p_location:r.location,p_photo:r.photo});r.saved=true;r.note='Saved to cloud';let next=rows.findIndex((x,i)=>i>idx&&!x.saved);if(next<0)next=rows.findIndex(x=>!x.saved);if(next>=0)idx=next}catch(e){r.note=e.message}finally{working=false;q('.files').disabled=false;if(valid())show()}};
};


const render17ad=render;
render=function(){render17ad();if(!active||tab!=='Installation')return;
const main=$('main'),scan=document.getElementById('scan17ad'),match=document.getElementById('matching17ad');if(!scan||!match)return;
const pid=active.id,bar=document.createElement('div');bar.className='panel';bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center';
const manual=document.createElement('div'),history=document.createElement('section');history.className='panel';history.innerHTML='<h3>Installation photo history</h3><p role="status"></p><div class="records"></div>';
for(const n of [...main.children])if(n!==scan&&n!==match&&!n.matches('.topbar,#cloudstatus'))manual.append(n);
// Keep existing nodes and handlers alive while switching workspace sections.
main.append(bar,manual,scan,match,history);
for(const selector of ['.photo','.ocr','.label','.suffix','.loc','.save']){const n=match.querySelector(selector);if(n)(n.closest('label')||n).hidden=true;}
match.querySelector('h3').textContent='MAC Matching & Pending Records';
const panels=[manual,scan,match,history],names=['Installation','Smart Scan','MAC Matching','History'],buttons=[];
let generation=0;async function loadHistory(){const g=++generation,out=history.querySelector('.records'),status=history.querySelector('[role=status]');status.textContent='Loading…';try{let a=[],offset=0;while(true){const batch=await req('/sample/titan_scan17?select=id,label,suffix,location_id,matched_mac,category&project_id=eq.'+pid+'&order=id&limit=500&offset='+offset);a.push(...batch);if(batch.length<500)break;offset+=batch.length;}if(!history.isConnected||active?.id!==pid||g!==generation)return;out.replaceChildren();status.textContent=a.length+' confirmed photo records';for(const r of a){const line=document.createElement('div');line.className='panel';const loc=(data.locations||[]).find(l=>l.id===r.location_id);const t=document.createElement('p');t.textContent=[r.label,r.suffix,loc?loc.building+' / '+loc.floor:'',r.matched_mac||'Pending matching'].join(' · ');const b=document.createElement('button');b.textContent='View photo';b.onclick=async()=>{try{const z=await req('/sample/titan_scan17?select=photo&project_id=eq.'+pid+'&id=eq.'+r.id);if(!line.isConnected||active?.id!==pid)return;if(z[0]?.photo?.startsWith('data:image/jpeg;base64,')){let im=line.querySelector('img');if(!im){im=document.createElement('img');im.style.cssText='display:block;max-width:100%;max-height:440px';line.append(im)}im.src=z[0].photo}}catch(e){status.textContent=e.message}};line.append(t,b);out.append(line)}buttons[2].textContent='MAC Matching ('+a.filter(r=>!r.matched_mac).length+' pending)';}catch(e){if(history.isConnected)status.textContent=e.message}}
function choose(i){panels.forEach((p,j)=>{p.style.display=i===j?'':'none'});buttons.forEach((b,j)=>{b.classList.toggle('active',i===j);b.setAttribute('aria-selected',String(i===j));b.style.opacity=i===j?'1':'.78';b.style.outline=i===j?'2px solid currentColor':''});if(i===3)loadHistory();if(i===2)match.querySelector('.refresh').click();}
bar.setAttribute('role','tablist');names.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('role','tab');b.onclick=()=>choose(i);buttons.push(b);bar.append(b);panels[i].setAttribute('role','tabpanel')});choose(0);loadHistory();
};


const render17c=render;
render=function(){render17c();const nav=$('nav');const groups=[['Workspace',['Overall','Projects','Buildings']],['Inventory',['Master Inventory','Model Assignment','Non-Serialized Items','Spare Parts']],['Execution',['Supply','Installation','Registration','Maintenance','Camera Explorer']],['Systems',[]],['Administration',['Export','Admin','Settings','Users','Permissions','System Builder']]];const bs=[...nav.querySelectorAll('button')];const keys=bs.map(b=>b.dataset.tab||b.textContent.trim());const used=new Set();nav.replaceChildren();for(const [name,list] of groups){let matches=bs.filter((b,i)=>!used.has(b)&&(name==='Systems'?!groups.some(([n,l])=>n!=='Systems'&&l.includes(keys[i]))&&((data.categories||[]).some(c=>c.category_key===keys[i])||['CCTV','Access Control','Servers','Network','Accessories','Other'].includes(keys[i])):list.includes(keys[i])));if(name==='Administration')matches.push(...bs.filter(b=>!used.has(b)&&!matches.includes(b)));if(!matches.length)continue;let g=document.createElement('div');g.className='navgroup17c';let h=document.createElement('div');h.className='navheading17c';h.textContent=name;g.append(h);matches.forEach(b=>{used.add(b);g.append(b)});nav.append(g)}if(profile?.role==='super_admin'){let g=document.createElement('div');g.className='navgroup17c';let b=document.createElement('button');b.className='navbtn';b.textContent='MAC Prefix Library';b.onclick=prefix17c;g.append(b);nav.append(g)}};
async function prefix17c(){const main=$('main');main.replaceChildren();const p=document.createElement('section');p.className='panel';p.innerHTML=`<h2>MAC Prefix Library</h2><p>Shared vendor / model hints. A prefix never proves a device model.</p><label>Prefix (6 hexadecimal digits)<input class="prefix" maxlength="8" placeholder="00:11:22"></label><label>Brand<input class="brand17" maxlength="120"></label><label>Model<input class="model17" maxlength="160"></label><button class="save17">Save prefix</button> <button class="reload17">Refresh</button><p role="status"></p><div class="results17"></div>`;main.append(p);const q=x=>p.querySelector(x),status=q('[role=status]');async function load(){try{let a=await rpc('titan_prefix_list17c',{});if(!p.isConnected)return;q('.results17').replaceChildren();for(const r of a){let d=document.createElement('div');d.className='panel';let t=document.createElement('span');t.textContent=[r.prefix,r.brand||'Brand unknown',r.model,r.source,r.observations+' observations'].join(' · ');let b=document.createElement('button');b.textContent='Remove';b.onclick=async()=>{if(!confirm('Remove this prefix mapping?'))return;try{await rpc('titan_prefix_delete17c',{p_id:r.id});await load()}catch(e){status.textContent=e.message}};d.append(t,b);q('.results17').append(d)}status.textContent=a.length+' mappings'}catch(e){status.textContent=e.message}}q('.reload17').onclick=load;q('.save17').onclick=async()=>{try{await rpc('titan_prefix_add17c',{p_prefix:q('.prefix').value.replace(/[:-]/g,'').toUpperCase(),p_brand:q('.brand17').value,p_model:q('.model17').value});await load()}catch(e){status.textContent=e.message}};load()}

const render17d=render;
render=function(){render17d();if(!active||tab!=='Installation')return;const host=document.getElementById('matching17ad');if(!host)return;const pid=active.id;const old=host.querySelector('.matches');if(old)old.style.display='none';const panel=document.createElement('section');panel.className='panel';panel.innerHTML=`<h3>Pending Matching Management</h3><div style="display:flex;gap:12px;flex-wrap:wrap"><label>Search<input class="search17d" placeholder="Device ID / MAC / Serial"></label><label>Building<select class="building17d"></select></label><label>Floor<select class="floor17d"></select></label><label>Status<select class="state17d"><option value="pending">All pending</option><option value="none">No candidate</option><option value="one">One candidate</option><option value="many">Multiple candidates</option><option value="matched">Matched</option><option value="all">All records</option></select></label></div><button class="load17d">Refresh records</button><p role="status"></p><div class="summary17d"></div><div class="list17d"></div><button class="prev17d">Previous</button> <button class="next17d">Next</button>`;host.append(panel);const q=s=>panel.querySelector(s),status=q('[role=status]'),sys=host.querySelector('.sys'),valid=()=>panel.isConnected&&active?.id===pid;let scans=[],macs=[],page=0,generation=0,loading=false;const norm=s=>String(s||'').replace(/[:-]/g,'').toUpperCase(),locs=data.locations||[];const building=q('.building17d'),floor=q('.floor17d');building.append(new Option('All buildings',''),...[...new Set(locs.map(l=>l.building))].map(x=>new Option(x,x)));function floors(){floor.replaceChildren(new Option('All floors',''),...[...new Set(locs.filter(l=>!building.value||l.building===building.value).map(l=>l.floor))].map(x=>new Option(x,x)))}floors();async function all(table,select,order,cat){let a=[];for(let offset=0;;){let b=await req('/sample/'+table+'?select='+select+'&project_id=eq.'+pid+'&category=eq.'+encodeURIComponent(cat)+'&order='+order+'&limit=500&offset='+offset);a.push(...b);if(b.length<500)return a;offset+=b.length;}}async function load(){const g=++generation,cat=sys.value;if(!cat)return;loading=true;status.textContent='Loading all records…';q('.list17d').replaceChildren();try{const [a,b]=await Promise.all([all('titan_scan17','id,label,suffix,location_id,matched_mac,category','id',cat),all('titan_scan_excel17','mac,serial,ip,server','mac',cat)]);if(!valid()||g!==generation||cat!==sys.value)return;scans=a;macs=b;page=0;loading=false;draw();}catch(e){if(valid()&&g===generation){loading=false;status.textContent=e.message}}}function draw(){if(loading||!valid())return;const used=new Set(scans.filter(s=>s.matched_mac).map(s=>norm(s.matched_mac))),by=new Map();for(const m of macs){if(used.has(norm(m.mac)))continue;let k=norm(m.mac).slice(-4);if(!by.has(k))by.set(k,[]);by.get(k).push(m)}let records=scans.map(s=>({s,c:by.get(s.suffix)||[],l:locs.find(l=>l.id===s.location_id)}));let state=r=>r.s.matched_mac?'matched':r.c.length===0?'none':r.c.length===1?'one':'many';q('.summary17d').textContent=['none','one','many','matched'].map(k=>({none:'No candidate',one:'One candidate',many:'Multiple',matched:'Matched'}[k])+': '+records.filter(r=>state(r)===k).length).join('  |  ');let filter=q('.state17d').value,search=q('.search17d').value.trim().toUpperCase();records=records.filter(r=>(filter==='all'||(filter==='pending'?state(r)!=='matched':state(r)===filter))&&(!building.value||r.l?.building===building.value)&&(!floor.value||r.l?.floor===floor.value)&&(!search||[r.s.label,r.s.suffix,r.s.matched_mac,...r.c.flatMap(m=>[m.mac,m.serial])].some(x=>String(x||'').toUpperCase().includes(search))));page=Math.min(page,Math.max(0,Math.ceil(records.length/25)-1));let out=q('.list17d');out.replaceChildren();status.textContent=records.length+' records · Page '+(page+1)+' / '+Math.max(1,Math.ceil(records.length/25));q('.prev17d').disabled=page===0;q('.next17d').disabled=(page+1)*25>=records.length;for(const {s,c,l} of records.slice(page*25,page*25+25)){let line=document.createElement('div');line.className='panel';let title=document.createElement('p');title.textContent=[s.label,l?l.building+' / '+l.floor:'Unknown location',s.suffix,s.matched_mac||c.length+' available candidates'].join(' · ');line.append(title);let photo=document.createElement('button');photo.textContent='View photo';photo.onclick=async()=>{try{let a=await req('/sample/titan_scan17?select=photo&project_id=eq.'+pid+'&id=eq.'+s.id);if(!valid()||!line.isConnected)return;if(a[0]?.photo?.startsWith('data:image/jpeg;base64,')){let im=line.querySelector('img')||document.createElement('img');im.style.cssText='display:block;max-width:100%;max-height:350px';im.src=a[0].photo;line.append(im)}}catch(e){status.textContent=e.message}};line.append(photo);if(!s.matched_mac&&c.length){let sel=document.createElement('select');sel.append(new Option('Select candidate',''),...c.map(m=>new Option([m.mac,m.serial||'No serial',m.ip||''].join(' · '),m.mac)));let b=document.createElement('button');b.textContent='Confirm match';b.onclick=async()=>{if(!valid()||!sel.value||loading)return;if(!confirm('Confirm '+s.label+' → '+sel.value+'?'))return;b.disabled=true;try{await rpc('titan_scan_match17',{p_project:pid,p_scan:s.id,p_mac:sel.value});await load()}catch(e){status.textContent=e.message;b.disabled=false}};line.append(sel,b)}out.append(line)}}q('.load17d').onclick=load;for(const s of ['.search17d','.state17d','.floor17d'])q(s).oninput=()=>{page=0;draw()};building.onchange=()=>{floors();page=0;draw()};q('.prev17d').onclick=()=>{page--;draw()};q('.next17d').onclick=()=>{page++;draw()};sys.addEventListener('change',load);host.querySelector('.refresh')?.addEventListener('click',load);host.querySelector('.import')?.addEventListener('click',()=>{status.textContent='After import completes, refresh records.'});const bar=[...$('main').children].find(n=>n.getAttribute('role')==='tablist');if(bar)bar.querySelectorAll('button')[2]?.addEventListener('click',load);};

// TITAN workspace presentation. Data, permission checks and transaction handlers stay in Step 18.
(()=>{
const body=document.body,main=$('main'),nav=$('nav'),side=document.querySelector('.sidebar');
const glyphs={
 Overall:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
 Projects:'M3 6Q3 4 5 4H10L13 7H19Q21 7 21 9V18Q21 20 19 20H5Q3 20 3 18ZM3 10H21',
 Buildings:'M3 21H21M5 21V3H15V21M15 9H20V21M8 7H11M8 11H11M8 15H11',
 box:'M3 7L12 2 21 7V17L12 22 3 17ZM3 7L12 12 21 7M12 12V22M8 4.5L17 9.5',
 assign:'M3 4H12L21 13 13 21 3 11ZM8 8H8.1M15 3L22 10',
 parts:'M3 8L12 3 21 8 12 13ZM3 12L12 17 21 12M3 16L12 21 21 16',
 Supply:'M2 16V5H14V16H9M3 16H5M14 9H18L22 13V16H20M14 16H16M5 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 Installation:'M9 9l-6-5 2-2 5 6M8 15l-5 5 1 1 6-5M13 13l3-3a6 6 0 0 0 6-7l-4 4-3-3 3-3a6 6 0 0 0-7 6L8 10M9 13l4-4 9 9-4 4Z',
 Registration:'M10 4H6Q4 4 4 6V20H19V6Q19 4 17 4H15M9 2H15V6H9ZM8 13L11 16 16 10',
 Maintenance:'M2 12H7L10 4 14 20 17 12H22',
 camera:'M3 6H7L9 3H15L17 6H21V20H3ZM8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
 CCTV:'M2 6L5 3 21 8 17 15 4 11ZM19 12L21 13 22 10M10 13L8 18H3M3 16V21',
 scan:'M3 9V4H8M16 4H21V9M21 15V20H16M8 20H3V15M2 12H22M8 8H16M8 16H16',
 menu:'M3 6H21M3 12H21M3 18H21',panel:'M3 4H21V20H3ZM9 4V20',
 close:'M6 6L18 18M18 6L6 18',down:'M6 9L12 15 18 9',next:'M9 6L15 12 9 18',
 search:'M3 10a7 7 0 1 0 14 0a7 7 0 1 0-14 0M15 15L21 21',
 refresh:'M4 10A8 8 0 0 1 18 6L20 9M20 4V9H15M20 14A8 8 0 0 1 6 18L4 15M4 20V15H9',
 theme:'M5 3V7M5 11V21M12 3V14M12 18V21M19 3V7M19 11V21M3 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0M10 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 9a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',sun:'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0M12 1V3M12 21V23M1 12H3M21 12H23M4 4L5 5M19 19L20 20M4 20L5 19M19 5L20 4',
 exit:'M10 3H4V21H10M9 12H22M17 7L22 12 17 17',check:'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M8 12L11 15 16 9',
 Export:'M12 3V16M7 11L12 16 17 11M4 16V21H20V16',arrow:'M3 12H21M15 6L21 12 15 18',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 email:'M3 5H21V19H3ZM3 6L12 13 21 6',lock:'M6 10V7a6 6 0 0 1 12 0V10M4 10H20V21H4ZM12 14V17',
 system:'M12 9V15M5 16V13H19V16M9 3H15V9H9ZM2 16H8V21H2ZM16 16H22V21H16Z',
 unassigned:'M12 3L22 20H2ZM12 9V13M12 16V16.2',list:'M8 6H21M8 12H21M8 18H21M3 6H4M3 12H4M3 18H4',
 chart:'M4 20V12M12 20V4M20 20V8',bolt:'M14 2L4 14H11L10 22 20 10H13Z',
 user:'M3 21V18Q3 14 8 14H16Q21 14 21 18V21M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0'
};
const aliases={'Advanced dashboard':'chart','لوحة متابعة المشاريع':'chart','Master Inventory':'box','Spare Parts':'parts','Model Assignment':'assign','Camera Explorer':'camera','Non-Serialized Items':'list','User Management':'user','Admin Settings':'theme','MAC Prefix Library':'scan'};
function icon(key){return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="'+(glyphs[aliases[key]||key]||glyphs.system)+'"/></svg>'}
const logo='<span class="wordmark"><svg viewBox="0 0 40 36" aria-hidden="true"><path fill="currentColor" d="M1 2H39L34 10H6ZM8 14H18V34L12 30V21ZM22 14H32L28 21V30L22 34Z"/></svg>TITAN</span>';
const tool=(id,key,title)=>'<button type="button" class="tool" id="'+id+'" title="'+title+'" aria-label="'+title+'">'+icon(key)+'</button>';
const mq=matchMedia('(max-width:900px)'),media=matchMedia('(prefers-color-scheme:dark)');
const get=(k,d)=>{try{return previewSettings.getItem('titan.ui17.'+k)||d}catch{return d}};
const put=(k,v)=>{try{previewSettings.setItem('titan.ui17.'+k,v)}catch{}};
const defaults={mode:'Light',layout:'Vertical',skin:'Default',content:'Wide',semi:'Off'};
const prefs={...defaults,mode:theme14F==='dark'?'Dark':'Light'};
for(const k in prefs)prefs[k]=get(k,prefs[k]);
const head=document.createElement('header');head.className='workspaceHead';
head.innerHTML=tool('toggleNav','panel','Toggle navigation')+'<div class="trail"></div><div class="phoneLogo">'+logo+'</div><div class="space"></div><button id="findPage">'+icon('search')+'<span>Find a page</span><kbd>Ctrl K</kbd></button>'+tool('refreshPage','refresh','Reload project overview')+tool('toggleDark','moon','Toggle dark mode')+tool('themeBtn','theme','Appearance')+'<div class="account"></div>';
layout.prepend(head);
const brand=side.querySelector('.brand'),selector=$('project');selector.ariaLabel='Select project';
brand.innerHTML=logo+tool('hideNav','close','Close navigation');
const projectBox=document.createElement('div');projectBox.className='projectBox';
projectBox.innerHTML=icon('Buildings')+'<span>Choose project</span>'+icon('down');
projectBox.append(selector);brand.after(projectBox);
side.querySelector(':scope > div[style]').remove();signout.innerHTML=icon('exit')+'Sign out';signout.className='signout';
const dock=document.createElement('nav');dock.className='dock';dock.ariaLabel='Quick navigation';layout.append(dock);
const scrim=document.createElement('button');scrim.className='scrim';scrim.ariaLabel='Close menu';layout.append(scrim);
function menu(show){
 body.classList.toggle('menuOpen',show&&mq.matches);
 side.inert=mq.matches&&!show;
 $('toggleNav').ariaExpanded=String(mq.matches?show:prefs.layout!=='Collapsed');
 main.inert=head.inert=dock.inert=mq.matches&&show;
 if(mq.matches){if(show)$('hideNav').focus();else if(side.contains(document.activeElement))$('toggleNav').focus()}
}
scrim.onclick=$('hideNav').onclick=()=>menu(false);
const modal=(name,title)=>{
 const d=document.createElement('dialog');d.className='pop '+name;
 d.innerHTML='<div class="popHead"><h2>'+title+'</h2>'+tool('close'+name,'close','Close')+'</div>';
 d.querySelector('button').onclick=()=>d.close();d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}};
 body.append(d);return d
};
const themes=modal('appearance','Appearance'),search=modal('jump','Find a page');
themes.insertAdjacentHTML('beforeend','<h4>Project color</h4>');themes.append(appearance14F);appearance14F.open=true;
for(const [key,options] of Object.entries({mode:['Light','Dark','System'],layout:['Vertical','Collapsed','Horizontal'],skin:['Default','Bordered'],content:['Wide','Compact'],semi:['Off','On']})){
 const g=document.createElement('div');g.className='preference pref-'+key;
 g.innerHTML='<h4>'+(key==='semi'?'Darker sidebar':key)+'</h4>';
 for(const value of options){
  let b=document.createElement('button');b.textContent=value;b.dataset.pref=key;b.onclick=()=>{prefs[key]=value;put(key,value);apply()};g.append(b)
 }
 themes.append(g)
}
const reset=document.createElement('button');reset.textContent='Reset appearance';themes.append(reset);
reset.onclick=()=>{Object.assign(prefs,defaults);for(let k in prefs)put(k,prefs[k]);if(active)write14F(colorKey14F(),palette14F[0]);apply()};
function apply(){
 theme14F=prefs.mode==='System'?(media.matches?'dark':'light'):prefs.mode.toLowerCase();
 themeSelect14F.value=theme14F;apply14F();
 $('toggleDark').innerHTML=icon(theme14F==='dark'?'sun':'moon');
 for(const [k,v] of Object.entries({compact:prefs.content==='Compact',bordered:prefs.skin==='Bordered',deep:prefs.semi==='On',mini:!mq.matches&&prefs.layout==='Collapsed',across:!mq.matches&&prefs.layout==='Horizontal'}))body.classList.toggle(k,v);
 for(const b of themes.querySelectorAll('[data-pref]'))b.setAttribute('aria-pressed',String(prefs[b.dataset.pref]===b.textContent));
 $('toggleNav').innerHTML=icon(mq.matches?'menu':'panel');
}
$('themeBtn').onclick=()=>themes.showModal();
$('toggleDark').onclick=()=>{prefs.mode=body.classList.contains('dark')?'Light':'Dark';put('mode',prefs.mode);apply()};
$('toggleNav').onclick=()=>{if(mq.matches)return menu(true);prefs.layout=prefs.layout==='Collapsed'?'Vertical':'Collapsed';put('layout',prefs.layout);apply();menu(false)};
mq.onchange=()=>{menu(false);apply()};media.onchange=apply;menu(false);apply();
const opened=new Set(['Workspace','Delivery','Execution','Inventory']);
const items=()=>[...nav.querySelectorAll('button:not(.groupTitle)')];
const target=name=>items().find(b=>(b.dataset.tab||b.textContent.trim())===name);
const label=b=>b.querySelector('span')?.textContent||b.textContent.trim();
function visit(name,scan=false){
 const b=target(name);if(!b||projectState!=='ready')return;
 if(name!=='Installation'||tab!==name||!main.querySelector('[role=tablist]'))b.click();
 if(name==='Installation')main.querySelectorAll('[role=tab]')[scan?1:0]?.click();
 window.scrollTo(0,0);
}
function shortcuts(){
 dock.replaceChildren();
 for(const [key,text,glyph] of [['Overall','Overview','Overall'],['Master Inventory','Inventory','box'],['Installation','Scan','scan'],['Installation','Install','Installation'],['','More','menu']]){
  const scan=text==='Scan';if(key&&!target(key)||scan&&(!stageAllowed('install')||!active))continue;
  const b=document.createElement('button');b.innerHTML=icon(glyph)+'<span>'+text+'</span>';if(scan)b.className='scanButton';
  if(scan)b.dataset.scan='yes';else b.dataset.key=key;if(tab===key&&!scan)b.setAttribute('aria-current','page');
  b.onclick=()=>key?visit(key,scan):menu(true);dock.append(b)
 }
}
function trail(section,name){
 head.querySelector('.trail').innerHTML='<span>'+E(section)+'</span>'+icon('next')+'<b>'+E(name)+'</b>';
}
function decorateNav(){
 for(const g of nav.querySelectorAll('.navgroup17c')){
  const title=g.querySelector('.navheading17c'),name=title?.textContent||'Administration';
  if(!title){const last=g.previousElementSibling;if(last?.dataset.group===name){last.querySelector('.ui17items').append(...g.children);g.remove();continue}}
  g.dataset.group=name;
  const box=document.createElement('div');box.className='ui17items';
  box.append(...g.querySelectorAll('button'));const b=document.createElement('button');b.className='groupTitle';b.title=name;
  b.innerHTML='<span>'+name+'</span>'+icon('down');
  if(box.querySelector('.active'))opened.add(name);
  const sync=()=>{box.hidden=!opened.has(name);b.ariaExpanded=String(!box.hidden)};
  b.onclick=()=>{if(body.classList.contains('mini')){$('toggleNav').click();opened.add(name)}else if(opened.has(name))opened.delete(name);else opened.add(name);sync()};
  sync();g.replaceChildren(b,box)
 }
 for(const b of items()){
  const name=b.textContent.trim();b.classList.add('navbtn');b.title=name;b.setAttribute('aria-label',name);
  b.innerHTML=icon(b.dataset.tab||name)+'<span>'+E(name)+'</span>';
  if(b.classList.contains('active')){b.setAttribute('aria-current','page');trail(b.closest('.navgroup17c').dataset.group,name)}
  if(!b.dataset.tab)b.addEventListener('click',()=>{
   for(const it of items())it.classList.toggle('active',it===b);
   trail(b.dataset.delivery?'Delivery':'Administration',name);main.classList.remove('overview');dock.querySelectorAll('[aria-current]').forEach(it=>it.removeAttribute('aria-current'))
  });
 }
 shortcuts()
}
nav.addEventListener('click',e=>{if(e.target.closest('button:not(.groupTitle)')){menu(false);window.scrollTo(0,0)}},true);
search.insertAdjacentHTML('beforeend','<input id="pageQuery" type="search" placeholder="Search pages and tools" aria-label="Search pages" autofocus><div class="matches"></div>');
const query=$('pageQuery'),list=search.querySelector('.matches');
query.oninput=()=>{
 list.replaceChildren();
 for(const b of items().filter(b=>label(b).toLowerCase().includes(query.value.toLowerCase().trim()))){
  const r=document.createElement('button');r.innerHTML=b.innerHTML+icon('next');r.onclick=()=>{search.close();b.click()};list.append(r)
 }
 if(!list.childElementCount)list.textContent='No matching pages.'
};
query.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()};
$('findPage').onclick=()=>{query.value='';query.oninput();search.showModal();query.focus()};
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')menu(false);
 if(!layout.hidden&&!body.classList.contains('menuOpen')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!themes.open){e.preventDefault();$('findPage').click()}
});
$('refreshPage').onclick=()=>{if(projectState==='ready'&&active){window.scrollTo(0,0);switchProject(active.id)}};
selector.addEventListener('change',()=>menu(false));
const oldNotice=projectNotice;
projectNotice=function(project,error){
 oldNotice(project,error);menu(false);main.classList.remove('overview');dock.replaceChildren();
 if(search.open)search.close();
 $('refreshPage').disabled=true;$('findPage').disabled=true;
 trail('Workspace',error?'Unavailable':'Loading…');
 projectBox.querySelector('span').textContent=project?.project_name||'Choose project';
 if(profile){
  const name=profile.full_name||profile.role,initials=name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  head.querySelector('.account').innerHTML='<i>'+E(initials)+'</i><div><b>'+E(name)+'</b><small>'+E(profile.role.replaceAll('_',' '))+'</small></div>';
 }
};
function overview(){
 const title=main.querySelector(':scope>h2'),cards=main.querySelector(':scope>.cards'),panels=main.querySelectorAll(':scope>.panel');
 if(!title||!cards||!main.querySelector('.rings')||!active)return;
 main.classList.add('overview');
 const banner=document.createElement('section');banner.className='banner';
 const loc=data.locations||[],count=new Set(loc.map(l=>l.building)).size,systems=new Set(data.inventory.filter(i=>!i.spare&&i.category!=='Unassigned').map(i=>i.category)).size;
 const meta=(ic,n,txt)=>'<span>'+icon(ic)+n+' '+txt+(n===1?'':'s')+'</span>';
 banner.innerHTML='<div class="eyebrow"><i></i>Project overview <em>/</em> '+E(active.project_code||'')+'</div><h1 dir="auto">'+E(active.project_name)+'</h1><div class="meta">'+meta('Buildings',count,'building')+meta('parts',loc.length,'floor')+meta('system',systems,'system')+'</div>';
 title.className='sr';const note=title.nextElementSibling;main.prepend(banner);note.className='scopeNote';main.append(note);
 if(profile.role!=='super_admin'&&myPerm11()?.category_restricted)banner.insertAdjacentHTML('beforeend','<small>Visible categories only</small>');
 cards.querySelectorAll('.metric').forEach((el,i)=>{
  el.insertAdjacentHTML('afterbegin','<i class="tile">'+icon(['box','parts','unassigned','Installation','check'][i])+'</i>');
 });
 const progress=panels[0],tablePanel=panels[1];progress.classList.add('cctv');tablePanel.classList.add('systems');
 progress.querySelector('h3').insertAdjacentHTML('afterbegin',icon('CCTV'));
 const explore=target('Camera Explorer');
 if(explore&&data.inventory.some(i=>i.category==='CCTV'&&!i.spare)){
  let b=document.createElement('button');b.type='button';b.className='explore';b.innerHTML='Camera Explorer '+icon('arrow');b.onclick=()=>visit('Camera Explorer');progress.querySelector('h3').append(b)
 }
 const quick=document.createElement('div');quick.className='panel quick';quick.innerHTML='<h3>'+icon('bolt')+'Quick actions</h3>';
 for(const [key,name,ic,scan] of [['Installation','Smart Scan','scan',true],['Supply','Supply devices','Supply'],['Registration','Register devices','Registration'],['Master Inventory','View inventory','box'],['Buildings','View buildings','Buildings'],['Projects','View projects','Projects']]){
  if(!target(key)||scan&&!stageAllowed('install')||key==='Supply'&&!stageAllowed('issue')||key==='Registration'&&!stageAllowed('register'))continue;
  const b=document.createElement('button');b.type='button';b.innerHTML='<i class="tile">'+icon(ic)+'</i>'+name+icon('next');b.onclick=()=>visit(key,scan);quick.append(b);if(quick.childElementCount===4)break;
 }
 if(quick.childElementCount>1)progress.after(quick);else progress.style.gridColumn='1/-1';
 tablePanel.querySelector('h3').insertAdjacentHTML('afterbegin',icon('chart'));
 const table=tablePanel.querySelector('table');
 table.querySelector('tr').insertAdjacentHTML('beforeend','<th>Installation</th>');
 for(const tr of table.tBodies[0].rows){
  let cells=tr.cells,percent=Number(cells[1].textContent)?Math.round(100*Number(cells[3].textContent)/Number(cells[1].textContent)):0;
  cells[0].insertAdjacentHTML('afterbegin',icon(cells[0].textContent));
  const v=tr.insertCell();v.innerHTML='<div class="progress"><span><i style="width:'+Math.min(100,percent)+'%"></i></span>'+percent+'%</div>';
  [...cells].forEach((cell,i)=>cell.dataset.label=table.rows[0].cells[i].textContent.replace('Remaining installation','Remaining'));
 }
 if(!table.tBodies[0].rows.length)tablePanel.insertAdjacentHTML('beforeend','<p>No main stock in this project.</p>');
 if(!panels[2].querySelector('tbody tr'))panels[2].querySelector('.cloudtable').textContent='No spare stock recorded.';
}
function refineExecution(){
 const top=main.querySelector('.topbar');
 if(top){
  if(top.parentElement===main&&top!==main.firstElementChild){
   const status=$('cloudstatus');if(status)main.prepend(status);main.prepend(top);
  }
  const context=top.querySelector('.sub');if(context)context.textContent=active?.project_name||'Projects';
  const reload=top.querySelector('button');if(reload)reload.hidden=true;
 }
 const bar=main.querySelector('[role=tablist]');
 if(!bar)return;
 function alignDock(){
  const scanning=bar.querySelectorAll('button')[1]?.ariaSelected==='true';
  for(const b of dock.children){
   if(scanning?b.dataset.scan:b.dataset.key==='Installation')b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  }
 }
 bar.addEventListener('click',alignDock);
 const area=$('scan17ad');if(!area)return;
 area.querySelector('h3').innerHTML=icon('scan')+'Smart Scan';
 const gallery=area.querySelector('.files'),take=area.querySelector('.capture');
 const controls=document.createElement('div');controls.className='captureControls';
 controls.innerHTML='<button type="button">'+icon('camera')+'Take photo</button><button type="button">'+icon('parts')+'Choose photos</button>';
 const [snap,choose]=controls.querySelectorAll('button'),read=area.querySelector('.read');
 gallery.parentElement.hidden=true;take.hidden=true;area.insertBefore(controls,read);
 snap.onclick=()=>take.click();choose.onclick=()=>gallery.click();
 const sync=()=>{
  snap.disabled=choose.disabled=gallery.disabled||!area.querySelector('.sys').value;
  read.hidden=area.querySelector('.review').hidden;read.disabled=gallery.disabled;
 };
 const watch=new MutationObserver(sync);watch.observe(gallery,{attributes:true,attributeFilter:['disabled']});watch.observe(area.querySelector('.review'),{attributes:true,attributeFilter:['hidden']});
 area.querySelector('.sys').addEventListener('change',sync);sync();
}
const previous=render;
render=function(){
 if(projectState!=='ready')return;
 main.classList.remove('overview');previous();nav30();decorateNav();apply();
 $('refreshPage').disabled=!active;$('findPage').disabled=false;
 if(tab==='Overall'&&canDashboard())overview();else refineExecution();
};
})();


// TITAN project delivery. Never queue credentials or administration requests.
const arabic=(()=>{try{return previewSettings.getItem('titan.language')==='ar'||(!previewSettings.getItem('titan.language')&&navigator.language.startsWith('ar'))}catch{return false}})();
const L=(en,ar)=>arabic?ar:en;
const demo30=true;
const pages30={board:['Advanced dashboard','لوحة متابعة المشاريع'],plan:['Project planning','الخطة الزمنية'],issue:['Issues & snags','الملاحظات والمشاكل'],test:['Commissioning','الاختبارات والاعتماد'],sync:['Field work & sync','العمل الميداني والمزامنة'],report:['Reports & handover','التقارير والتسليم'],audit:['Activity log','سجل التعديلات']};
const title30=k=>L(...pages30[k]);
const admin30=()=>profile?.role==='super_admin';
const allowed30=k=>active&&profile?.is_active&&({board:canDashboard(),audit:admin30(),report:exportAllowed12(),sync:profile.role!=='viewer'}[k]??true);
function nav30(){
 if(!active)return;
 const group=document.createElement('div');group.className='navgroup17c';
 group.innerHTML='<div class="navheading17c">Delivery</div>';
 for(const k in pages30)if(allowed30(k)){
  const b=document.createElement('button');b.className='navbtn';b.dataset.delivery=k;b.textContent=title30(k);b.onclick=()=>open30(k);group.append(b);
 }
 $('nav').prepend(group);
}
const clock30=v=>new Date(v).toLocaleString(arabic?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short'});
const pct30=(n,d)=>d?Math.round(100*n/d):0;
function metrics30(d,cat){
 const inv=d.inventory.filter(i=>!i.spare&&(!cat||i.category===cat)), ids=new Set(inv.map(i=>i.id)),devices=d.devices.filter(i=>ids.has(i.inventory_id));
 const total=inv.length,supply=devices.filter(x=>x.supply_status==='Supplied').length,install=devices.filter(x=>x.install_status==='Installed').length,register=devices.filter(x=>x.registered).length;
 return {total,supply,install,register,value:pct30(supply+install+register,total*3)}
}
function plan30(p,d){
 const today=new Date();const now=Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()),a=Date.parse(p.start),z=Date.parse(p.due);
 const planned=Math.max(0,Math.min(100,Math.round((now-a+86400000)*100/(z-a+86400000))));
 const actual=metrics30(d,p.category).value;
 return [planned,actual,Math.max(0,planned-actual)]
}
const labels30={open:['Open','مفتوح'],working:['In progress','جارٍ العمل'],closed:['Closed','مغلق'],failed:['Failed','غير ناجح'],passed:['Passed','ناجح'],approved:['Approved','معتمد'],active:['Active','نشط'],issue:['Supply','توريد'],install:['Installation','تركيب'],register:['Registration','تسجيل']};
const state30=k=>labels30[k]?L(...labels30[k]):k;
const queue30=(()=>{
 const memory=new Map();
 async function dbop(mode,method,args=[]){
  if(demo30){if(method==='getAll')return [...memory.values()];if(method==='put')memory.set(args[0].id,args[0]);else memory.delete(args[0]);return}
 }
 const scope=()=>['preview',profile?.user_id,active?.id].join('|');
 const list=async()=>{let owner=scope();return (await dbop('readonly','getAll')).filter(x=>x.owner===owner).sort((a,b)=>a.time-b.time)};
 const put=x=>dbop('readwrite','put',[x]),remove=id=>dbop('readwrite','delete',[id]);
 let running=false;
 async function flush(){
  if(running||!token&&!demo30||!active||!navigator.onLine)return;
  const owner=scope();running=true;
  try{
   for(const x of await list()){
    if(owner!==scope()||x.error)continue;
    try{await rpc(x.fn,x.args);await remove(x.id)}
    catch(e){if(!navigator.onLine||/network|connection|timed out/i.test(e.message))break;x.error=e.message;await put(x)}
   }
  }finally{running=false}
 }
 async function send(fn,args,name){
  if(navigator.onLine){await rpc(fn,args);return L('Saved in preview','تم الحفظ في المعاينة')}
  const owner=scope();
  if((await list()).some(x=>x.owner===owner&&(x.args.p_device||x.args.p_id)===(args.p_device||args.p_id)))throw Error(L('Already pending. Review the sync queue.','في انتظار المزامنة بالفعل. راجع قائمة المزامنة.'));
  if(owner!==scope())throw Error('Project changed');
  await put({owner,id:crypto.randomUUID(),time:Date.now(),name,fn,args});
  if(navigator.onLine)flush().catch(()=>{});
  return L('Saved on this device. Waiting for sync.','محفوظ على هذا الجهاز في انتظار المزامنة.');
 }
 return {list,send,flush,remove,put}
})();
window.addEventListener('online',async()=>{if(!active)return;const pid=active.id;await queue30.flush().catch(()=>{});if(active?.id===pid&&document.querySelector('.ops30[data-page=sync]'))open30('sync',L('Review pending changes below. Refresh the project to see new data.','راجع حالة المزامنة ثم حدّث المشروع لعرض البيانات الجديدة.'))});
const work30=pid=>rows('titan_work30','&project_id=eq.'+encodeURIComponent(pid));
async function open30(page,note=''){
 if(!allowed30(page))return;
 const pid=active.id,g=seq,host=document.createElement('section');host.className='ops30';host.dataset.page=page;
 const here=()=>host.isConnected&&active?.id===pid&&seq===g;
 $('main').classList.remove('overview');$('main').replaceChildren(host);window.scrollTo(0,0);
 const q=s=>host.querySelector(s),project=active,snapshot=data;
 const options=items=>items.map(([k,v])=>'<option value="'+E(k)+'">'+E(v)+'</option>').join('');
 const button=(id,en,ar)=>'<button type="button" data-op="'+id+'">'+L(en,ar)+'</button>';
 const controls=Object.keys(pages30).filter(allowed30);
 host.innerHTML='<div class="route30"><div><small>'+E(project.project_name)+'</small><h2>'+title30(page)+'</h2></div><select aria-label="'+L('Delivery tools','أدوات التسليم')+'">'+options(controls.map(k=>[k,title30(k)]))+'</select></div><div role="status" class="msg30"></div><div class="body30"></div>';
 const box=q('.body30'),msg=q('.msg30'),select=q('select');select.value=page;select.onchange=()=>open30(select.value);
 const say=s=>{msg.textContent=s;msg.hidden=!s};
 const wrap=(title,inner)=>'<article class="panel"><h3>'+E(title)+'</h3>'+inner+'</article>';
 const grid=(heads,records)=>'<div class="cloudtable"><table><thead><tr>'+heads.map(x=>'<th>'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+records.map(r=>'<tr>'+r.map(c=>'<td dir="auto">'+E(c??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+(records.length?'':'<p>'+L('No records','لا توجد سجلات')+'</p>');
 const metric=(name,num)=>'<div><small>'+E(name)+'</small><strong>'+E(num)+'</strong></div>';
 const meter=v=>'<div class="meter30"><i style="width:'+Math.max(0,Math.min(100,v))+'%"></i></div>';
 const heads=[L('System','النظام'),L('Stock','الأجهزة'),L('Supplied','تم التوريد'),L('Installed','تم التركيب'),L('Registered','تم التسجيل'),L('Progress %','الإنجاز ٪')];
 const line=(name,m)=>[name,m.total,m.supply,m.install,m.register,m.value];
 const systemName=k=>arabic?({'Network':'الشبكة','CCTV':'كاميرات المراقبة','Unassigned':'غير مخصص','Access Control':'التحكم في الدخول','Servers':'الخوادم','Accessories':'الملحقات'}[categoryName(k)]||categoryName(k)):categoryName(k);
 const systems=[...new Set(snapshot.inventory.filter(x=>!x.spare).map(x=>x.category))].map(c=>line(systemName(c),metrics30(snapshot,c)));
 const summary=metrics30(snapshot),cats=snapshot.categories.filter(c=>c.active);
 const cards='<div class="stats30">'+heads.slice(1).map((h,i)=>metric(h,line('',summary)[i+1])).join('')+'</div>';
 const def=L('Progress averages supply, installation and registration against non-spare stock.','الإنجاز هو متوسط نسب التوريد والتركيب والتسجيل من المخزون الأساسي دون الاحتياطي.');
 const error=e=>{if(here()){say(e.message);msg.scrollIntoView({block:'nearest'})}};
 function handle(el,task){el.onclick=async e=>{e.preventDefault();if(el.disabled||!here())return;el.disabled=true;try{await task()}catch(e){error(e)}finally{el.disabled=false}}}
 async function save(fn,args,title){
  if(!here())return;
  const result=await queue30.send(fn,args,title);
  if(!here())return;
  if(fn==='titan_update_stage'&&navigator.onLine){if(!await reloadCurrent(pid))return;open30('sync',result)}
  else open30(page,result);
 }
 say(note||L('Loading…','جارٍ التحميل…'));
 try{
 if(page==='sync'){
  const list=await queue30.list();if(!here())return;
  say(note||L('Pending changes are stored on this device for this user and project. Keep this session open until sync finishes.','التغييرات المعلقة محفوظة على الجهاز للمستخدم والمشروع الحاليين. اترك الجلسة مفتوحة حتى تكتمل المزامنة.'));
  box.innerHTML=wrap(L('Sync queue','قائمة المزامنة')+' · '+list.length,button('flush','Sync now','مزامنة الآن')+' '+button('reload','Refresh project','تحديث المشروع')+list.map((x,i)=>'<details><summary>'+E(x.name)+' · '+clock30(x.time)+'</summary><p>'+E(x.error||L('Pending','قيد الانتظار'))+'</p><pre dir="ltr">'+E(JSON.stringify(x.args,(k,v)=>k==='photo'?'JPEG':v,2))+'</pre>'+button('retry'+i,'Retry unchanged','إعادة المحاولة بنفس النسخة')+button('drop'+i,'Discard local entry','حذف التعديل المحلي')+'</details>').join(''));
  handle(q('[data-op=flush]'),async()=>{await queue30.flush();if(here())open30('sync')});
  handle(q('[data-op=reload]'),async()=>{if(await reloadCurrent(pid))open30('sync')});
  list.forEach((x,i)=>{
   handle(q('[data-op=drop'+i+']'),async()=>{if(confirm(L('Discard this unsynced change?','حذف هذا التعديل غير المرسل؟'))){await queue30.remove(x.id);if(here())open30('sync')}});
   handle(q('[data-op=retry'+i+']'),async()=>{await queue30.put({...x,error:null});await queue30.flush();if(here())open30('sync')});
  });
  const can=(a,d)=>allowed11(a,d.category);
  const stages=['issue','install','register'].filter(a=>stageAllowed(a));
  if(!stages.length)return;
  box.insertAdjacentHTML('beforeend',wrap(L('Record site work','تسجيل أعمال الموقع'),'<form><label>'+L('Stage','المرحلة')+'<select name="stage">'+options(stages.map(a=>[a,state30(a)]))+'</select></label><div class="stage30"></div><button>'+L('Save field entry','حفظ العملية')+'</button></form>'));
  const f=q('form'),stage=f.elements.stage;
  function draw(){
   const a=stage.value,dev=snapshot.devices.filter(d=>can(a,d)&&(a==='issue'?d.supply_status!=='Supplied':a==='install'?d.supply_status==='Supplied'&&d.install_status!=='Installed':d.install_status==='Installed'&&!d.registered));
   const stock=new Map(snapshot.inventory.map(x=>[x.id,x.serial]));
   q('.stage30').innerHTML='<label>'+L('Device','الجهاز')+'<select name="device" required>'+options(dev.map(d=>[d.id,(d.device_id||stock.get(d.inventory_id)||d.id)+' · '+categoryName(d.category)]))+'</select></label>'+
   (a==='install'?'<label>'+L('Location','المكان')+'<select name="location" required>'+options(snapshot.locations.map(x=>[x.id,x.building+' / '+x.floor]))+'</select></label><label>'+L('Device label','كود الجهاز')+'<input name="label" required></label>':a==='register'?'<label>MAC<input name="mac"></label><label>IP<input name="ip"></label><label>'+L('Server','الخادم')+'<select name="server">'+options([['','—'],...snapshot.devices.filter(d=>d.category==='Servers'&&d.install_status==='Installed').map(d=>[d.id,d.device_id])])+'</select></label>':'');
   f.querySelector('button').disabled=!dev.length;
  }
  stage.onchange=draw;draw();
  f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');if(b.disabled)return;b.disabled=true;
   try{const v=Object.fromEntries(new FormData(f)),d=snapshot.devices.find(d=>d.id===v.device),a={p_device:d.id,p_stage:v.stage,p_version:d.version};
   for(const k of ['location','label','mac','ip','server'])if(v[k])a['p_'+k]=v[k];
   await save('titan_update_stage',a,state30(v.stage)+' · '+f.elements.device.selectedOptions[0].textContent)}catch(e){error(e)}finally{b.disabled=false}
  };return;
 }
 if(page==='board'){
  box.innerHTML='<div class="previewNote"><strong>RC30 · '+L('PREVIEW','معاينة')+'</strong><span>'+L('Synthetic data only. Changes reset on reload.','بيانات تجريبية فقط. تُمسح التغييرات عند إعادة التحميل.')+'</span><button type="button" id="newProjectDemo">'+L('Projects','المشاريع')+'</button></div><div class="banner hero30"><small>'+L('PROJECT PROGRESS','تقدم أعمال المشروع')+'</small><h1 dir="auto">'+E(project.project_name)+'</h1><div>'+L('Overall progress','الإنجاز الكلي')+' · '+summary.value+'%</div></div>'+cards+wrap(L('Progress by system','إنجاز الأنظمة'),grid(heads,systems)+'<p>'+def+'</p>')+'<div class="portfolio30"></div>';
  $('newProjectDemo').onclick=()=>go('Projects');const portfolio=[];
  for(const pr of (admin30()?projects:[project])){
   if(!here())return;
   const id=pr.id,filter='&project_id=eq.'+encodeURIComponent(id);
   const d=id===pid?snapshot:await Promise.all(['inventory','devices'].map(t=>rows('titan_'+t,filter))).then(([inventory,devices])=>({inventory,devices}));
   const work=await work30(id),m=metrics30(d),snags=work.filter(r=>r.kind==='issue'&&r.payload.state!=='closed').length;
   const delays=work.filter(r=>r.kind==='plan').map(r=>plan30(r.payload,d)[2]);
   portfolio.push('<div class="portfolioRow"><strong>'+E(pr.project_name)+'</strong><b>'+m.value+'%</b>'+meter(m.value)+'<small>'+L('Open snags','ملاحظات مفتوحة')+' '+snags+' · '+L('Largest plan gap','أكبر تأخر عن الخطة')+' '+(delays.length?Math.max(...delays)+' '+L('pp','نقطة'):'—')+'</small></div>');
  }
  if(!here())return;
  q('.portfolio30').innerHTML=wrap(L('Project comparison','مقارنة المشاريع'),portfolio.join(''));
  q('.portfolio30').querySelectorAll('.portfolioRow').forEach((row,i)=>{row.classList.add('previewLink');row.tabIndex=0;row.role='button';row.onclick=()=>switchProject(projects[i].id);row.onkeydown=e=>{if(e.key==='Enter')row.click()}});
  if(admin30()){
   const [roster,events]=await Promise.all([req('/sample/titan-admin',{method:'POST',body:JSON.stringify({action:'list',projectId:pid})},true),rows('titan_events30','&project_id=eq.'+pid)]);
   if(!here())return;
   box.insertAdjacentHTML('beforeend',wrap(L('Team · current project','الفريق في المشروع الحالي'),grid([L('Name','الاسم'),L('Role','الدور'),L('Recorded changes','عدد التعديلات'),L('Last login','آخر دخول')],roster.users.filter(u=>u.project.can_view).map(u=>[u.name,u.role,events.filter(x=>x.actor===u.id).length,u.lastLogin?clock30(u.lastLogin):'—']))));
  }
  say(note);return
 }
 if(page==='audit'){
  const events=await rows('titan_events30','&or=(project_id.eq.'+pid+',project_id.is.null)');
  if(!here())return;
  const entries=events.reverse();say(note);
  box.innerHTML=wrap(L('Changes · project and global accounts','التغييرات في المشروع والحسابات العامة'),'<input type="search" placeholder="'+L('Filter by name or source','بحث بالاسم أو المصدر')+'"><div class="events30"></div>'+button('more','Show more','عرض المزيد'));
  let count=50;function draw(){
   const term=q('input').value.toLowerCase(),matches=entries.filter(x=>(x.actor_name+' '+x.source).toLowerCase().includes(term));
   q('.events30').innerHTML=matches.slice(0,count).map(x=>'<details><summary>'+E(clock30(x.created_at)+' · '+(x.actor_name||x.actor||'—')+' · '+x.source+' · '+x.verb)+'</summary><pre dir="ltr">'+E(JSON.stringify({[L('Before','قبل')]:x.before_data,[L('After','بعد')]:x.after_data},null,2))+'</pre></details>').join('')||L('No activity','لا يوجد نشاط');
   q('[data-op=more]').hidden=count>=matches.length
  }
  q('input').oninput=draw;q('[data-op=more]').onclick=()=>{count+=50;draw()};draw();return
 }
 const cacheKey=profile.user_id+'|'+pid;
 let work;
 if(!navigator.onLine)work=cache30.get(cacheKey)||[];
 else{work=await work30(pid);cache30.set(cacheKey,work)}
 if(!here())return;
 say(note||(!navigator.onLine?L('Offline · Only previously loaded records are shown.','غير متصل · تظهر فقط السجلات المحملة سابقًا.'):''));
 if(page==='report'){
  const logs=admin30()?await rows('titan_events30','&project_id=eq.'+pid):[];
  if(!here())return;
  const today=new Date(),local=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  box.innerHTML='<div class="filter30"><select aria-label="'+L('Period','الفترة')+'">'+options([['day',L('Daily','يومي')],['week',L('Weekly','أسبوعي')],['month',L('Monthly','شهري')],['all',L('Handover','التسليم النهائي')]])+'</select><input aria-label="'+L('Date','التاريخ')+'" type="date" value="'+local(today)+'">'+button('excel','Excel','إكسل')+button('print','Print / PDF','طباعة / PDF')+'</div><div class="paper30"></div>';
  const period=q('.filter30 select'),date=q('.filter30 input');let sheets;
  function draw(){
   const p=period.value,from=new Date((date.value||local(today))+'T00:00:00');
   if(p==='week')from.setDate(from.getDate()-((from.getDay()+6)%7));
   if(p==='month')from.setDate(1);
   const end=new Date(from);if(p==='month')end.setMonth(end.getMonth()+1);else end.setDate(end.getDate()+(p==='week'?7:1));
   const within=t=>p==='all'||(new Date(t)>=from&&new Date(t)<end);
   const changes=logs.filter(x=>within(x.created_at)&&x.source==='titan_devices');
   const selected=work.filter(x=>within(x.updated_at));
   const workHeads=[L('Type','النوع'),L('Title','العنوان'),heads[0],L('Owner','المسؤول'),L('Status','الحالة'),L('Updated','آخر تحديث'),L('Notes','ملاحظات')];
   const workLines=selected.map(x=>[title30(x.kind),x.payload.title,categoryName(x.category),x.payload.owner,state30(x.payload.state),clock30(x.updated_at),x.payload.notes]);
   const range=p==='all'?period.selectedOptions[0].text:local(from)+' — '+local(new Date(end-1));
   const movement=[['supply_status','Supplied'],['install_status','Installed'],['registered',true]].map(([key,v],i)=>[heads[i+2],changes.filter(x=>x.before_data?.[key]!==v&&x.after_data?.[key]===v).length]);
   const eventHeads=[L('Stage','المرحلة'),L('Operations','عمليات الفترة')];
   const info=[project.project_name,range,clock30(new Date())];
   const plans=work.filter(x=>x.kind==='plan').map(x=>[x.payload.title,x.payload.start,x.payload.due,...plan30(x.payload,snapshot)]);
   const planHeads=[workHeads[1],L('Start','البداية'),L('Due','النهاية'),L('Planned %','المخطط ٪'),L('Actual %','الفعلي ٪'),L('Gap (pp)','التأخر بالنقاط')];
   const devices=Object.fromEntries(snapshot.devices.map(x=>[x.inventory_id,x]));
   const deviceHeads=[L('Model','الموديل'),L('Serial','الرقم المسلسل'),heads[0],L('Device ID','كود الجهاز'),...heads.slice(2,5),'MAC','IP',L('Spare','احتياطي')];
   const deviceLines=snapshot.inventory.map(i=>{const d=devices[i.id]||{};return [i.model,i.serial,systemName(i.category),d.device_id,d.supply_status==='Supplied'?heads[2]:'—',d.install_status==='Installed'?heads[3]:'—',d.registered?heads[4]:'—',d.mac,d.ip,i.spare?L('Yes','نعم'):L('No','لا')]});
   const testHeads=[L('Device','الجهاز'),L('Mounting','التثبيت'),L('Power','الطاقة'),L('Function','التشغيل'),workHeads[4],workHeads[5]];
   const tests=work.filter(x=>x.kind==='test').map(x=>[x.payload.title,...x.payload.checks,state30(x.payload.state),clock30(x.updated_at)]);
   sheets={Summary:[info,heads,...systems,line(L('Total','الإجمالي'),summary)],Plan:[planHeads,...plans],Activity:[workHeads,...workLines],...(admin30()?{Movements:[eventHeads,...movement]}:{}),...(p==='all'?{Inventory:[deviceHeads,...deviceLines],Commissioning:[testHeads,...tests]}:{})};
   q('.paper30').innerHTML='<h2>TITAN · '+E(project.project_name)+'</h2><p>'+E(range)+' · '+L('Generated','وقت الإصدار')+' '+E(info[2])+'</p>'+
   wrap(L('Current progress snapshot','موقف التنفيذ الحالي'),grid(heads,[...systems,line(L('Total','الإجمالي'),summary)])+'<p>'+def+'</p>')+
   (admin30()?wrap(L('Recorded transitions in period · since audit activation','عمليات الفترة المسجلة منذ تفعيل السجل'),grid(eventHeads,movement)):'')+
   wrap(L('Current plan','الخطة الحالية'),grid(planHeads,plans))+wrap(L('Records last updated in period','السجلات التي كان آخر تحديث لها داخل الفترة'),grid(workHeads,workLines))+
   (p==='all'?wrap(title30('test'),grid(testHeads,tests))+wrap(L('Inventory schedule','كشف الأجهزة'),grid(deviceHeads,deviceLines))+'<p>'+L('Delivered by ____________       Received by ____________','سلّم ____________      استلم ____________')+'</p>':'');
  }
  period.onchange=date.onchange=draw;draw();
  handle(q('[data-op=print]'),()=>window.print());
  handle(q('[data-op=excel]'),async()=>{
   if(!demo30){
    const p=await rows('titan_project_permissions','&project_id=eq.'+pid);
    if(!here()||(!admin30()&&!p.some(x=>x.user_id===profile.user_id&&x.can_view&&x.can_export)))throw Error('Permission denied');
   }
   await download12(sheets,'TITAN-'+project.project_code+'-'+period.value+'-'+date.value)
  });return;
 }
 const records=work.filter(r=>r.kind===page).reverse();
 const available=cats.filter(c=>admin30()||page==='issue'&&(allowed11('install',c.category_key)||allowed11('issue',c.category_key))||page==='test'&&allowed11('register',c.category_key));
 const canWrite=available.length>0;
 const field=(name,label,type='text',attrs='required')=>'<label>'+label+'<input type="'+type+'" name="'+name+'" '+attrs+'></label>';
 function editor(row){
  const v=row?.payload||{},systemOptions=available.map(c=>[c.category_key,c.display_name||c.category_key]);
  q('.editor30').innerHTML=wrap(row?L('Edit record','تعديل السجل'):L('New record','سجل جديد'),'<form><label>'+heads[0]+'<select name="category" required '+(row?'disabled':'')+'>'+options(systemOptions)+'</select></label>'+
   (page!=='test'?field('title',L('Title','العنوان'),'text','maxlength="200" required'):'')+
   (page==='plan'?field('start',L('Start date','تاريخ البداية'),'date')+field('due',L('End date','تاريخ النهاية'),'date')+'<small>'+def+'</small>':
    page==='issue'?field('owner',L('Assigned to','المسؤول'))+field('due',L('Target resolution','تاريخ الحل المستهدف'),'date','')+'<label>'+L('Status','الحالة')+'<select name="state">'+options(['open','working','closed'].map(k=>[k,state30(k)]))+'</select></label>'+field('photo',L('Attach site photo','إرفاق صورة الموقع'),'file','accept="image/*"'):
    '<label>'+L('Installed device','الجهاز المركب')+'<select name="device" required '+(row?'disabled':'')+'></select></label>'+[L('Secure mounting','سلامة التثبيت'),L('Power verified','فحص التغذية'),L('Functional test','اختبار التشغيل')].map((t,i)=>'<label><input type="checkbox" name="check'+i+'">'+t+'</label>').join(''))+
   '<label>'+L('Notes','ملاحظات')+'<textarea name="notes" maxlength="3000"></textarea></label><button>'+L('Save record','حفظ السجل')+'</button></form>');
  const form=q('.editor30 form'),f=form.elements;
  for(const k of ['category','title','start','due','owner','state','notes'])if(f[k]&&v[k])f[k].value=v[k];
  if(page==='test'){
   const update=()=>{f.device.innerHTML=options(snapshot.devices.filter(d=>d.category===f.category.value&&d.install_status==='Installed').map(d=>[d.id,d.device_id||d.id]))};
   f.category.onchange=update;update();if(v.device)f.device.value=v.device;
   v.checks?.forEach((val,i)=>f['check'+i].checked=val);
  }
  form.onsubmit=async e=>{
   e.preventDefault();const b=form.querySelector('button');if(b.disabled)return;b.disabled=true;
   try{
    const p={category:f.category.value,title:f.title?.value.trim(),notes:f.notes.value};
    if(page==='plan')Object.assign(p,{start:f.start.value,due:f.due.value,state:'active'});
    if(page==='issue'){
     Object.assign(p,{owner:f.owner.value,due:f.due.value,state:f.state.value});
     if(v.photo)p.photo=v.photo;
     if(f.photo.files[0])p.photo=await photo30(f.photo.files[0]);
    }
    if(page==='test'){
     const checks=[0,1,2].map(i=>f['check'+i].checked);
     Object.assign(p,{checks,device:f.device.value,title:f.device.selectedOptions[0].textContent,state:checks.every(Boolean)?'passed':'failed'})
    }
    await commit(row,p)
   }catch(e){error(e)}finally{b.disabled=false}
  };
 }
 const commit=(r,p)=>save('titan_work30_save',{p_id:r?.id||crypto.randomUUID(),p_version:r?.version||0,p_kind:page,p_project:pid,p_data:p},p.title);
 box.innerHTML='<div class="editor30"></div><div class="records30"></div>';
 if(canWrite)editor();
 const container=q('.records30');
 if(!records.length)container.textContent=L('No records yet','لا توجد سجلات بعد');
 for(const row of records){
  const p=row.payload,node=document.createElement('div');node.className='panel';
  let detail='';
  if(page==='plan'){
   const [planned,actual,gap]=plan30(p,snapshot);
   detail='<p>'+E(p.start)+' — '+E(p.due)+'</p><strong>'+L('Planned','المخطط')+' '+planned+'% · '+L('Actual','الفعلي')+' '+actual+'% · '+L('Gap','التأخر')+' '+gap+' '+L('pp','نقطة')+'</strong>'+meter(actual)
  }
  if(page==='issue')detail='<p>'+E(p.owner)+' · '+E(p.due||'')+(row.closed_at?' · '+clock30(row.closed_at):'')+'</p>'+(p.photo?.startsWith('data:image/jpeg;base64,')?'<img loading="lazy" alt="'+L('Site','الموقع')+'" src="'+E(p.photo)+'">':'');
  if(page==='test')detail='<p>'+p.checks.filter(Boolean).length+' / 3</p>';
  node.innerHTML='<small>'+E(categoryName(row.category))+' · '+E(state30(p.state))+'</small><h3>'+E(p.title)+'</h3>'+detail+'<p>'+E(p.notes)+'</p>';
  if(available.some(c=>c.category_key===row.category)&&p.state!=='approved'){
   node.insertAdjacentHTML('beforeend',button('edit','Edit','تعديل'));
   node.querySelector('button').onclick=()=>{editor(row);window.scrollTo(0,0)};
   if(page==='test'&&admin30()&&p.state==='passed'){
    node.insertAdjacentHTML('beforeend',button('approve','Approve test','اعتماد الاختبار'));
    handle(node.lastElementChild,async()=>{if(confirm(L('Approve this registered device?','اعتماد اختبار هذا الجهاز المسجل؟')))await commit(row,{...p,state:'approved'})})
   }
  }
  container.append(node)
 }
 }catch(e){error(e)}
}
const cache30=new Map();
async function photo30(file){
 if(file.size>15*1024*1024)throw Error(L('Maximum 15 MB','حجم الملف الأقصى ١٥ ميجا'));
 const img=await createImageBitmap(file),canvas=document.createElement('canvas'),ratio=Math.min(1,1080/Math.max(img.width,img.height));
 canvas.width=img.width*ratio;canvas.height=img.height*ratio;canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
 const s=canvas.toDataURL('image/jpeg',.72);if(s.length>800000)throw Error(L('Choose a smaller photo','اختر صورة أصغر'));return s
}

;(()=>{
 const map=new Map([["Project control.", "إدارة المشاريع"], ["From site to handover.", "من الموقع إلى التسليم"], ["TITAN PREVIEW / ENGINEERING", "معاينة تيتان / الهندسة"], ["Welcome back", "مرحبًا بعودتك"], ["Sign in to your project workspace.", "سجّل الدخول لمتابعة مشاريعك."], ["Email", "البريد الإلكتروني"], ["Password", "كلمة المرور"], ["Enter password", "أدخل كلمة المرور"], ["Show password", "إظهار كلمة المرور"], ["Hide password", "إخفاء كلمة المرور"], ["Sign in", "تسجيل الدخول"], ["Signing in…", "جارٍ تسجيل الدخول…"], ["Sign out", "تسجيل الخروج"], ["Reset preview", "إعادة ضبط التجربة"], ["TITAN Cloud · RC 30 · Internet required", "تايتن السحابي · إصدار تجريبي ٣٠ · الدخول يتطلب الاتصال"], ["Invalid login credentials", "البريد أو كلمة المرور غير صحيحين"], ["Inactive profile", "الحساب غير نشط"], ["Accept invitation", "قبول الدعوة"], ["Reset password", "تغيير كلمة المرور"], ["Checking link…", "جارٍ التحقق من الرابط…"], ["Back to sign in", "العودة لتسجيل الدخول"], ["New password", "كلمة المرور الجديدة"], ["Confirm password", "تأكيد كلمة المرور"], ["Set password", "حفظ كلمة المرور"], ["Passwords do not match.", "كلمتا المرور غير متطابقتين."], ["Password saved. Sign in with your new password.", "تم حفظ كلمة المرور. سجّل الدخول بالكلمة الجديدة."], ["Link expired or unavailable. Check your connection or ask your administrator for a new link.", "انتهت صلاحية الرابط أو تعذر فتحه. تحقق من الاتصال أو اطلب رابطًا جديدًا من المسؤول."], ["Find a page", "البحث عن صفحة"], ["Search pages and tools", "البحث في الصفحات والأدوات"], ["No matching pages.", "لا توجد صفحات مطابقة."], ["Choose project", "اختر المشروع"], ["Select project", "اختر المشروع"], ["Toggle navigation", "تبديل القائمة"], ["Reload project overview", "تحديث المشروع"], ["Toggle dark mode", "تبديل الوضع الداكن"], ["Close navigation", "إغلاق القائمة"], ["Close", "إغلاق"], ["Appearance", "المظهر"], ["Project color", "لون المشروع"], ["mode", "الوضع"], ["layout", "التخطيط"], ["skin", "النمط"], ["content", "المحتوى"], ["Light", "فاتح"], ["Dark", "داكن"], ["System", "النظام"], ["Vertical", "رأسي"], ["Horizontal", "أفقي"], ["Collapsed", "مصغّر"], ["Default", "افتراضي"], ["Bordered", "بحدود"], ["Compact", "مضغوط"], ["Wide", "واسع"], ["Darker sidebar", "قائمة جانبية داكنة"], ["Off", "إيقاف"], ["On", "تشغيل"], ["Reset theme", "إعادة ضبط المظهر"], ["Delivery", "المتابعة والتسليم"], ["Workspace", "مساحة العمل"], ["Overall", "نظرة عامة"], ["Overview", "الرئيسية"], ["Projects", "المشاريع"], ["Buildings", "المباني"], ["Inventory", "المخزون"], ["Master Inventory", "المخزون الرئيسي"], ["Model Assignment", "توزيع الموديلات"], ["Non-Serialized Items", "أصناف بدون رقم مسلسل"], ["Spare Parts", "قطع الغيار"], ["Execution", "التنفيذ"], ["Supply", "التوريد"], ["Installation", "التركيب"], ["Install", "تركيب"], ["Registration", "التسجيل"], ["Maintenance", "الصيانة"], ["Camera Explorer", "مستكشف الكاميرات"], ["Systems", "الأنظمة"], ["CCTV", "كاميرات المراقبة"], ["Access Control", "التحكم في الدخول"], ["Servers", "الخوادم"], ["Network", "الشبكة"], ["Accessories", "الملحقات"], ["Other", "أخرى"], ["Unassigned", "غير مخصص"], ["Administration", "الإدارة"], ["Export", "تصدير"], ["Admin Settings", "إعدادات الإدارة"], ["User Management", "إدارة المستخدمين"], ["MAC Prefix Library", "مكتبة بادئات MAC"], ["More", "المزيد"], ["Scan", "مسح"], ["Smart Scan", "المسح الذكي"], ["Project overview", "ملخص المشروع"], ["Demo · Project overview", "معاينة · ملخص المشروع"], ["Serialized inventory", "الأجهزة المسلسلة"], ["Main stock", "المخزون الأساسي"], ["Unassigned main", "غير المخصص"], ["Installed", "تم التركيب"], ["Registered", "تم التسجيل"], ["CCTV progress", "تقدم أعمال الكاميرات"], ["Quick actions", "إجراءات سريعة"], ["Supply devices", "توريد الأجهزة"], ["Register devices", "تسجيل الأجهزة"], ["View inventory", "عرض المخزون"], ["View buildings", "عرض المباني"], ["System progress", "تقدم الأنظمة"], ["Main", "أساسي"], ["Supplied", "تم التوريد"], ["Remaining installation", "المتبقي للتركيب"], ["Spare stock — separate", "المخزون الاحتياطي المستقل"], ["Quantity", "الكمية"], ["Spare", "احتياطي"], ["Visible categories only", "الأنظمة المتاحة فقط"], ["Selected project only · Serialized main stock · Registration is recorded progress, not live monitoring.", "المشروع المحدد فقط · المخزون الأساسي المسلسل · التسجيل يوضح التقدم المسجّل ولا يعرض مراقبة لحظية."], ["Visible categories only · Serialized main stock · Registration is recorded progress, not live monitoring.", "الأنظمة المتاحة فقط · التقدم المسجّل للمخزون الأساسي المسلسل."], ["No main stock in this project.", "لا توجد أجهزة أساسية في هذا المشروع."], ["No spare stock recorded.", "لا يوجد مخزون احتياطي."], ["Selected project only", "المشروع المحدد فقط"], ["Pending", "قيد الانتظار"], ["Serial", "الرقم المسلسل"], ["Model", "الموديل"], ["Stock", "المخزون"], ["Category", "الفئة"], ["Categories", "الفئات"], ["Code", "الكود"], ["Name", "الاسم"], ["Project", "المشروع"], ["Project code", "كود المشروع"], ["Project name", "اسم المشروع"], ["Create project", "إنشاء مشروع"], ["Add project", "إضافة مشروع"], ["Building", "المبنى"], ["Floor", "الطابق"], ["Building code", "كود المبنى"], ["Floor code", "كود الطابق"], ["Buildings, floors & drawings", "المباني والطوابق والرسومات"], ["Building / floor", "المبنى والطابق"], ["Drawing revisions", "إصدارات الرسومات"], ["Show archived drawings", "إظهار الرسومات المؤرشفة"], ["Select a specific building / floor to add a drawing.", "اختر المبنى والطابق لإضافة رسم."], ["Drawing title", "عنوان الرسم"], ["Revision", "الإصدار"], ["Change description", "وصف التغيير"], ["Edit location", "تعديل الموقع"], ["Add location", "إضافة موقع"], ["Create location", "إنشاء موقع"], ["Location", "الموقع"], ["Device", "الجهاز"], ["Device ID", "كود الجهاز"], ["Device type", "نوع الجهاز"], ["Server", "الخادم"], ["Yes", "نعم"], ["No", "لا"], ["Not supplied", "لم يتم التوريد"], ["Not installed", "لم يتم التركيب"], ["Search serialized CCTV main stock across all displayed fields.", "ابحث في كل الحقول المعروضة للكاميرات الأساسية المسلسلة."], ["Serial, model, MAC, IP, location, server…", "المسلسل أو الموديل أو MAC أو IP أو الموقع أو الخادم…"], ["Previous", "السابق"], ["Next", "التالي"], ["Refresh", "تحديث"], ["Loading…", "جارٍ التحميل…"], ["Preview · Simulated operations", "عمليات متصلة · يتحقق الخادم من الصلاحيات"], ["Save", "حفظ"], ["Save changes", "حفظ التغييرات"], ["Assign model", "توزيع موديل"], ["Set spare quantity", "تحديد الكمية الاحتياطية"], ["Spare quantity", "الكمية الاحتياطية"], ["Create device from main stock", "إنشاء جهاز من المخزون الأساسي"], ["Issue device", "صرف جهاز"], ["Install device", "تركيب جهاز"], ["Register camera", "تسجيل كاميرا"], ["Camera", "كاميرا"], ["Excel serial import", "استيراد الأرقام المسلسلة من إكسل"], ["Import History", "سجل الاستيراد"], ["Load import history", "تحميل سجل الاستيراد"], ["Download template", "تنزيل النموذج"], ["First worksheet: ModelName and Serial. Format serial cells as Text before entering values.", "استخدم عمودي ModelName وSerial في الورقة الأولى. اختر تنسيق النص للأرقام المسلسلة."], ["Other columns are ignored in this inventory import.", "يتجاهل استيراد المخزون الأعمدة الأخرى."], ["Preview", "معاينة"], ["Preview & validate", "معاينة وتحقق"], ["Preview mapping", "معاينة الربط"], ["Confirm import", "تأكيد الاستيراد"], ["Import confirmed rows", "استيراد الصفوف المؤكدة"], ["Header row", "صف العناوين"], ["Worksheet", "ورقة العمل"], ["Model column", "عمود الموديل"], ["Serial column", "عمود المسلسل"], ["Model quantities", "كميات الموديلات"], ["Export inventory (.xlsx)", "تصدير المخزون إلى إكسل"], ["Export system (.xlsx)", "تصدير النظام إلى إكسل"], ["Export project (.xlsx)", "تصدير المشروع إلى إكسل"], ["Export inventory (CSV)", "تصدير المخزون CSV"], ["Site MAC Import & Pending Matching", "استيراد عناوين MAC ومراجعة المطابقة"], ["Import MAC observations", "استيراد قراءات MAC"], ["Pending Matching", "بانتظار المطابقة"], ["Pending Matching Management", "إدارة المطابقة المعلقة"], ["Refresh pending", "تحديث المعلّق"], ["Load history", "تحميل السجل"], ["Installation photo history", "سجل صور التركيب"], ["Maintenance workspace", "إدارة الصيانة"], ["Fault / work description", "وصف العطل أو العمل"], ["Remove for maintenance", "فك للصيانة"], ["Reinstall", "إعادة تركيب"], ["Replace with spare", "استبدال بقطعة احتياطية"], ["Cancel replacement", "إلغاء الاستبدال"], ["Preview and confirm supply", "معاينة التوريد وتأكيده"], ["Quantity (blank = all)", "الكمية (فارغ للكل)"], ["Only eligible main stock within your permissions. Quantity selection uses serial order. Spare stock is excluded.", "المخزون الأساسي المتاح لك فقط. يُحدد العدد بترتيب المسلسلات مع استبعاد الاحتياطي."], ["Clear selection", "إلغاء التحديد"], ["Select all", "تحديد الكل"], ["Batch Supply", "توريد دفعة"], ["Batch Installation", "تركيب دفعة"], ["Batch Registration", "تسجيل دفعة"], ["Advanced Installation — Serial / MAC", "تركيب متقدم بالمسلسل أو MAC"], ["Advanced Registration & Commissioning", "التسجيل والتشغيل المتقدم"], ["Register or update installed devices. Blank fields preserve existing values. CCTV requires MAC, IPv4 and installed server.", "سجّل الأجهزة المركبة أو حدّثها. الحقول الفارغة تحتفظ بالقيم السابقة. تتطلب الكاميرات MAC وIPv4 وخادمًا مركبًا."], ["Confirm installation", "تأكيد التركيب"], ["Confirm registration", "تأكيد التسجيل"], ["Default location", "الموقع الافتراضي"], ["Default server", "الخادم الافتراضي"], ["MAC (optional)", "MAC اختياري"], ["Excel installation mapping", "ربط أعمدة التركيب"], ["Confirm Excel installation", "تأكيد تركيب إكسل"], ["Excel registration", "التسجيل من إكسل"], ["Photo (camera or gallery)", "صورة من الكاميرا أو المعرض"], ["Photos", "الصور"], ["Take photo", "التقاط صورة"], ["Choose photos", "اختيار الصور"], ["Read all photos (OCR)", "قراءة جميع الصور"], ["Read photo (OCR)", "قراءة الصورة"], ["Save photo evidence", "حفظ الصورة كإثبات"], ["Save MAC list", "حفظ قائمة MAC"], ["Refresh matches", "تحديث المطابقات"], ["Confirm & Next Photo", "تأكيد والصورة التالية"], ["System Builder", "إعداد الأنظمة"], ["Navigation settings", "إعدادات التنقل"], ["Required", "مطلوب"], ["Active", "نشط"], ["Save field", "حفظ الحقل"], ["Delete field", "حذف الحقل"], ["Prefix (6 hexadecimal digits)", "البادئة (٦ خانات ست عشرية)"], ["Save prefix", "حفظ البادئة"], ["Refresh records", "تحديث السجلات"], ["Permission denied", "ليست لديك صلاحية لهذا الإجراء"], ["Version conflict", "تعارض التعديلات. حدّث المشروع وراجع النسخة الحالية"], ["Version conflict: refresh device", "تم تعديل الجهاز. حدّث المشروع قبل إعادة الإدخال"], ["ADMINISTRATION", "الإدارة"], ["USER MANAGEMENT", "إدارة المستخدمين"], ["DEMO · NO EMAILS SENT", "معاينة بدون إرسال بريد"], ["＋ Invite user", "＋ دعوة مستخدم"], ["Invite user", "دعوة مستخدم"], ["Search name or email", "البحث بالاسم أو البريد"], ["Manage", "إدارة"], ["Manage account", "إدارة الحساب"], ["Last sign-in", "آخر دخول"], ["Never", "لم يدخل بعد"], ["Invited", "تمت الدعوة"], ["Disabled", "معطّل"], ["Engineer", "مهندس"], ["engineer", "مهندس"], ["viewer", "مشاهد"], ["Viewer", "مشاهد"], ["super admin", "المسؤول العام"], ["All systems", "كل الأنظمة"], ["No project access", "بدون صلاحية للمشروع"], ["Selected systems", "أنظمة محددة"], ["← All users", "كل المستخدمين ←"], ["Account", "الحساب"], ["Full name", "الاسم بالكامل"], ["Role", "الدور"], ["Project permissions", "صلاحيات المشروع"], ["Copy permissions from…", "نسخ الصلاحيات من…"], ["Copy", "نسخ"], ["View project", "عرض المشروع"], ["Dashboard", "لوحة المعلومات"], ["Import serials", "استيراد المسلسلات"], ["Assign models", "توزيع الموديلات"], ["Issue", "صرف"], ["Register", "تسجيل"], ["Edit fields", "تعديل الحقول"], ["Limit access to selected systems", "تحديد الأنظمة المسموح بها"], ["Only checked systems are visible. Serial import and model assignment require unrestricted access.", "تظهر الأنظمة المختارة فقط. الاستيراد وتوزيع الموديلات يتطلبان صلاحية لكل الأنظمة."], ["View", "عرض"], ["Cancel", "إلغاء"], ["Simulate invitation", "إرسال الدعوة"], ["Disable account", "تعطيل الحساب"], ["Enable account", "تفعيل الحساب"], ["Resend invitation", "إعادة إرسال الدعوة"], ["Send password reset", "إرسال رابط استعادة كلمة المرور"], ["Manage project access for", "إدارة صلاحيات المشروع"], [". Switch projects to edit other assignments. Super admins are protected and hidden.", ". اختر مشروعًا آخر لتعديل صلاحياته. حسابات المسؤولين محمية ومخفية."], ["Changes apply to this sample project. Changing to Viewer removes write permissions across all projects.", "الاسم والدور يسريان على كل المشاريع. التحويل إلى مشاهد يسحب صلاحيات الكتابة من كل المشاريع."], ["Changes apply to this sample project. Sample accounts only. No email will be sent.", "الاسم والدور يسريان على كل المشاريع. سيستلم المستخدم رابطًا لتحديد كلمة المرور."], ["Changes apply to this sample project. Demo only. No emails are sent. Use a fictitious email address.", "الاسم والدور يسريان على كل المشاريع. استخدم بريدًا وهميًا للتجربة، فلن تُرسل رسائل."], ["Copied permissions allowed by the selected role. Review before saving.", "تم نسخ الصلاحيات المتوافقة مع الدور. راجعها قبل الحفظ."], ["Demo only · Changes reset when you reload. No email was sent.", "معاينة فقط · تختفي التغييرات عند إعادة التحميل. لم يتم إرسال بريد."], ["Dashboard permission not granted.", "ليست لديك صلاحية عرض لوحة المتابعة."], ["Session expired or access denied. Sign out and sign in again.", "انتهت الجلسة أو رُفض الوصول. سجّل الخروج ثم ادخل مجددًا."], ["Network unavailable or timed out. Check your connection.", "تعذر الاتصال. تحقق من الشبكة."], ["Connection lost. Save status unknown. Refresh and verify before retrying.", "انقطع الاتصال. تحقق من نتيجة الحفظ قبل تكرار العملية."], ["Use Field work & sync for offline entries.", "استخدم «العمل الميداني والمزامنة» للتسجيل بدون إنترنت."], ["Photo-confirmed physical installation", "التركيب الموثق بالصور"], ["Separate evidence count; not added to inventory installation totals.", "عدد الصور مستقل عن إجمالي الأجهزة المركبة."], ["Confirmed photo records", "سجلات الصور المؤكدة"], ["History", "السجل"], ["Smart Execution Import", "استيراد بيانات التنفيذ"], ["Single Device", "جهاز واحد"], ["Bulk", "دفعة"], ["Import Excel", "استيراد إكسل"], ["Find device", "البحث عن جهاز"], ["Export includes accessible inventory and device records, including active custom fields.", "يشمل التصدير المخزون والأجهزة المتاحة لك والحقول المخصصة النشطة."], ["Export accessible project (.xlsx)", "تصدير بيانات المشروع المتاحة إلى إكسل"], ["All locations", "كل المواقع"], ["Advanced Supply Management", "إدارة التوريد المتقدمة"], ["Quick Supply", "توريد سريع"], ["Selected Devices", "الأجهزة المحددة"], ["All permitted systems", "كل الأنظمة المسموح بها"], ["All models", "كل الموديلات"], ["Save record", "حفظ السجل"], ["Saving…", "جارٍ الحفظ…"], ["Try again", "إعادة المحاولة"], ["Accounts unavailable", "تعذر تحميل الحسابات"], ["Loading accounts…", "جارٍ تحميل الحسابات…"], ["Account already exists", "الحساب موجود بالفعل"], ["Invitation sent. Project access saved.", "تم إرسال الدعوة وحفظ صلاحيات المشروع."], ["Account enabled.", "تم تفعيل الحساب."], ["Account disabled.", "تم تعطيل الحساب."], ["Saved. The user should reload their project.", "تم الحفظ. يحتاج المستخدم إلى تحديث المشروع."], ["Remaining", "المتبقي"]]);
 map.set('Simulate invitation','محاكاة الدعوة');map.set('Changes apply to this sample project. Sample accounts only. No email will be sent.','حسابات تجريبية فقط. لن يتم إرسال أي بريد إلكتروني.');map.set('Preview · Simulated operations','معاينة · عمليات تجريبية');
 function tr(s){
  if(!arabic||!s)return s;
  const t=s.trim().replace(/\s+/g,' ');
  let v=map.get(t);
  if(!v)v=t.replace(/^MAC Matching \((\d+) pending\)$/,'مطابقة MAC ($1 معلّق)').replace(/^(\d+) (accounts?|buildings?|floors?|systems?)$/i,(_,n,k)=>n+' '+({account:'حسابات',building:'مبانٍ',floor:'طوابق',system:'أنظمة'}[k.toLowerCase().replace(/s$/,'')]))
   .replace(/^Remaining (\d+)/,'المتبقي $1').replace(/^Account actions · (.+)$/,(m,k)=>'إجراءات الحساب · '+(map.get(k)||k))
   .replace(/^Last sign-in · (.+)\. This is a simulation. Unsaved edits will be discarded\.$/,'آخر دخول · $1. تسري الإجراءات فورًا على كل المشاريع وتُهمل التعديلات غير المحفوظة.')
   .replace(/^Set a password for (.+) using at least 10 characters\.$/,'اختر كلمة مرور للحساب $1 من عشرة أحرف على الأقل.');
  return v!==t?s.replace(s.trim(),()=>v):s
 }
 document.documentElement.lang=arabic?'ar':'en';document.documentElement.dir=arabic?'rtl':'ltr';
 for(const parent of [document.querySelector('.entry'),document.querySelector('.workspaceHead')]){
  if(!parent)continue;
  const b=document.createElement('button');b.type='button';b.className='lang30';b.textContent=arabic?'EN':'عربي';b.title=arabic?'English':'العربية';
  b.onclick=()=>{
   if(profile&&!demo30&&!confirm(L('Changing language requires signing back in. Unsaved edits will be lost. Continue?','تغيير اللغة يتطلب تسجيل الدخول مجددًا. سيتم تجاهل التعديلات غير المحفوظة. هل تتابع؟')))return;
   try{previewSettings.setItem('titan.language',arabic?'en':'ar');location.reload()}catch{alert('Enable local storage')}
  };
  if(parent.classList.contains('entry'))parent.prepend(b);else $('themeBtn').after(b);
 }
 if(!arabic)return;
 function translate(node){
  if(node.nodeType===3){
   if(!/[A-Za-z]/.test(node.nodeValue)||node.parentElement?.closest('script,style,pre,textarea,code,.identity19,option[data-raw],.ops30, .account b,#project,[data-raw]'))return;
   const value=tr(node.nodeValue);
   if(value!==node.nodeValue){
    const option=node.parentElement;
    if(option?.tagName==='OPTION'&&!option.hasAttribute('value'))option.value=option.textContent;
    node.nodeValue=value;
   }return
  }
  if(node.nodeType!==1||node.matches('style,script,svg,pre,textarea,code,.ops30'))return;
  for(const k of ['placeholder','aria-label','title','data-label'])if(node.hasAttribute(k)){
   const v=node.getAttribute(k),out=tr(v);if(v!==out)node.setAttribute(k,out)
  }
  for(const child of node.childNodes)translate(child)
 }
 translate(document.body);
 new MutationObserver(changes=>{for(const c of changes){if(c.type==='childList'){for(const n of c.addedNodes)if(n.isConnected)translate(n)}else translate(c.target)}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','title','data-label']});
})();



profile=operator;projects=sampleProjects;
projects.forEach((pr,i)=>{spaceFor(pr,3-i);$('project').append(new Option(pr.project_code+' · '+pr.project_name,pr.id))});
layout.hidden=false;layout.style.display='';
signout.textContent=L('Reset preview','إعادة ضبط المعاينة');
const note=document.createElement('div');note.className='demo30';note.textContent=L('RC30 · Preview only · Use fictional data','معاينة RC30 · استخدم بيانات وهمية فقط');$('nav').before(note);
document.addEventListener('click',e=>{if(e.target.closest('input[type=file]')){e.preventDefault();e.stopImmediatePropagation();alert(L('Uploads are disabled in the public preview.','رفع الملفات معطّل في المعاينة العامة.'))}},true);
document.addEventListener('drop',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
switchProject('p1').then(()=>document.querySelector('#nav [data-delivery="board"]').click());
if('serviceWorker' in navigator&&new URL('./',location.href).pathname==='/Titan-RC30-Preview/')navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});

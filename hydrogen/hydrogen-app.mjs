import {apiOrigin,apiConnectionVerified} from './api-config.mjs';
import {parseLocalPDF} from './parser-local.mjs';
import {mergeCourseSources} from './merged-course.mjs';
const $=id=>document.getElementById(id);
const e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const allowed=new Set(['156dd93dfba3231b1dd7c976a29b11d1203cc44309ff87a0661eb6772189b73f:bbc410aa41eab79e3ea429e7b6678888e52fc75fd23d50a47d3a7b7f9215848c','384efa5644ca5d224ba596236381fd941a28699d5fdcada3f94eb16be855f794:12c2f2b97dea3a0f0dd7a5611400cbadb9985ac395e2234bb055330e618ea545']);
let ownerToken='';const authHeaders=()=>({Authorization:'Bearer '+ownerToken});
const verifiedApi=()=>{if(apiConnectionVerified!==true||typeof apiOrigin!=='string')return null;try{const u=new URL(apiOrigin);return u.protocol==='https:'&&u.origin===apiOrigin?u.origin:null}catch{return null}};
const state={tqf:null,schedule:null},versions={tqf:0,schedule:0};let ready=false,active=null,revision=0;const cooldowns=new Map();const cooling=pair=>(cooldowns.get(pair)||0)>Date.now();
const checkpointKey=pair=>'dcb-hydrogen-batch-checkpoint-v1:'+pair;
function saved(pair){try{const raw=localStorage.getItem(checkpointKey(pair));return raw?JSON.parse(raw):null}catch{return null}}
function save(pair,frame){try{localStorage.setItem(checkpointKey(pair),JSON.stringify({token:frame.token,calls:frame.calls,retained:frame.retained}))}catch{}}
function removeSaved(pair){try{localStorage.removeItem(checkpointKey(pair))}catch{}}
function status(message,problem=false){$('status').textContent=message;$('status').className='status'+(problem?' error':'');}
function clearResult(){revision++;if(active){active.abort();active=null;}$('result').hidden=true;$('result').innerHTML='';$('progress').hidden=true;$('cancel').hidden=true;}
function update(){
 const both=state.tqf&&state.schedule;let merged=null; $('convert').disabled=true;$('clear-checkpoint').hidden=true;
 if(!both){$('parsed').innerHTML='';status('เลือกเอกสารทั้งสองไฟล์');return}
 merged=mergeCourseSources(state.tqf,state.schedule);
 const m=merged.course;
 $('parsed').innerHTML='<div class="source-box"><strong>'+e(m.code)+' · '+e(m.title)+'</strong><p>'+e(m.credits)+' · '+e(merged.clos.length)+' CLO · '+e(merged.weeks.length)+' สัปดาห์</p>'+(merged.blocks||[]).map(x=>'<p class="warn">'+e(x)+'</p>').join('')+'</div>';
 if(merged.status!=='source-ready'){status('เอกสารทั้งสองฉบับไม่ตรงกันหรือข้อมูลไม่ครบ',true);return}
 const pair=state.tqf.document.sha256+':'+state.schedule.document.sha256;
 if(!allowed.has(pair)){status('อ่านเอกสารบนเครื่องแล้ว แต่รุ่นทดลองยังไม่อนุญาตให้ส่งไฟล์คู่นี้ไปยัง AI',true);return}
 if(!ready){status(verifiedApi()?'กรุณาเชื่อมต่อด้วยรหัสเข้าใช้งานส่วนตัว':'อ่านเอกสารสำเร็จ แต่ระบบ AI ยังไม่ได้เชื่อมต่อกับเว็บไซต์นี้',true);return}
 const prior=saved(pair),exhausted=prior?.calls>=8&&prior.retained<15+merged.clos.length;$('clear-checkpoint').hidden=!prior||!!active;$('convert').textContent=exhausted?'ครบโควตางาน':prior?'สร้างต่อจากจุดที่หยุด':'สร้างผลลัพธ์';status(active?'กำลังสร้างผลลัพธ์…':exhausted?'ครบโควตา 8 คำขอของงานนี้แล้ว · จุดบันทึกยังคงอยู่':prior?'มีจุดบันทึก '+prior.retained+' ขั้นตอน · กดสร้างต่อได้':'เอกสารพร้อมสร้างผลลัพธ์');$('convert').disabled=!!active||exhausted||cooling(pair);
}
for(const role of ['tqf','schedule'])$(role).addEventListener('change',async()=>{
 const v=++versions[role];clearResult();state[role]=null;$('file-state');const file=$(role).files[0],label=$(role+'-state');label.className='file-state';label.textContent=file?'กำลังอ่าน '+file.name:'ยังไม่ได้เลือกไฟล์';update();
 if(!file)return;
 try{const parsed=await parseLocalPDF(file,role);if(v!==versions[role])return;state[role]=parsed;label.className='file-state ok';label.textContent='✓ '+file.name+' · '+parsed.pages+' หน้า';update();}
 catch{if(v!==versions[role])return;state[role]=null;label.className='file-state error';label.textContent='อ่านไฟล์ไม่ได้ กรุณาเลือก PDF ที่มีข้อความและขนาดไม่เกิน 20 MB';update();status('ตรวจสอบไฟล์แล้วลองเลือกใหม่',true)}
});
async function checkStatus(){const api=verifiedApi();$('owner-access').hidden=!api;if(!api||!ownerToken){ready=false;update();return}try{const response=await fetch(api+'/api/hydrogen-batched-status',{cache:'no-store',credentials:'omit',redirect:'error',headers:authHeaders()});ready=response.ok&&(await response.json()).ready===true}catch{ready=false}update()}
$('owner-connect').addEventListener('click',async()=>{ownerToken=$('owner-token').value.trim();$('owner-token').value='';if(ownerToken.length<32){ownerToken='';status('รหัสเข้าใช้งานไม่ถูกต้อง',true);return}await checkStatus();if(!ready){ownerToken='';status('เชื่อมต่อไม่ได้ กรุณาตรวจสอบรหัสและสถานะระบบ',true)}});
checkStatus();
$('clear-checkpoint').addEventListener('click',()=>{const pair=state.tqf?.document.sha256+':'+state.schedule?.document.sha256;if(!active&&allowed.has(pair)&&saved(pair)&&confirm('ล้างจุดบันทึกแล้วเริ่มงานใหม่ทั้งหมดหรือไม่? งานเดิมจะไม่ได้ใช้ต่อ')){removeSaved(pair);clearResult();update()}});
$('cancel').addEventListener('click',()=>{clearResult();update();status('ยกเลิกแล้ว')});
const domName={K:'ความรู้ (K)',S:'ทักษะ (S)',E:'จริยธรรม (E)',C:'คุณลักษณะ (C)'};
function renderResult(result,merged){
 if(!Array.isArray(result.rows)||result.rows.length!==15||result.binding!==merged.binding||result.ready!==false||result.instructorApproved!==false||new Set(result.rows.map(r=>r.week)).size!==15||result.rows.some(r=>r.week<1||r.week>15||!Array.isArray(r.clos)||!Array.isArray(r.los)||!Array.isArray(r.slos)||!Array.isArray(r.ksec)))throw Error('RESULT_NOT_VALID');
 const ids=k=>new Set(result.rows.flatMap(r=>r[k].map(o=>o.id))).size;
 const outcomeList=(list,type,r)=>list.map(o=>{const p=type==='LO'?o.clos:type==='SLO'?o.los:null;const domains=[...new Set(r.ksec.filter(k=>k.target===o.id&&k.relation!=='gap').map(k=>k.domain))];return '<div class="outcome"><span class="badge">'+e(o.id)+'</span><div>'+e(o.text)+'</div>'+(p?.length?'<small class="lineage">รองรับ '+e(p.join(' · '))+'</small>':'')+(domains.length?'<small class="lineage">KSEC: '+e(domains.join(' · '))+'</small>':'')+'</div>'}).join('');
 const evidence=r=>{
 const direct=r.ksec.filter(k=>k.relation==='direct'),support=r.ksec.filter(k=>k.relation==='support');
 const match=(d,s)=>s.supportFrom===d.target&&d.domain===s.domain&&d.evidence===s.evidence&&d.criterion===s.criterion;
 const card=(k,children=[])=>'<article class="assessment '+e(k.relation)+'"><b class="domain">'+e(domName[k.domain]||k.domain)+'</b><div class="lineage">'+e(k.target)+' · '+(k.relation==='direct'?'วัดโดยตรง':'หลักฐานสนับสนุน')+'</div>'+(children.length?'<small class="lineage">สนับสนุน '+e([...new Set(children.map(s=>s.target))].join(' · '))+'</small>':'')+(k.supportFrom?'<small class="lineage">จาก '+e(k.supportFrom)+'</small>':'')+(k.method?'<p><strong>วิธี:</strong> '+e(k.method)+'</p>':'')+(k.criterion?'<p><strong>เกณฑ์:</strong> '+e(k.criterion)+'</p>':'')+(k.evidence?'<p><strong>หลักฐาน:</strong> '+e(k.evidence)+'</p>':'')+((k.sourceRefs?.length||k.dependencyLinks?.length||k.taskChecks?.length||k.cloContributions?.length)?'<details class="sources"><summary>ที่มา เกณฑ์ย่อย และหลักฐานย้อนหลัง</summary>'+(k.taskChecks||[]).map(t=>'<p><b>สิ่งที่ผู้เรียนทำ:</b> '+e(t.learnerAction)+'<br><b>ตรวจผล:</b> '+e(t.criterionCheck)+'<br><small>'+e(t.sourceQuote)+'</small></p>').join('')+(k.cloContributions||[]).map(c=>'<p><b>'+e(c.cloId)+'</b> · '+e(c.contribution)+'</p>').join('')+(k.dependencyLinks||[]).map(l=>'<p>W'+e(l.week)+' · '+e(l.priorTarget)+' · '+e(l.use)+'<br>'+e(l.criterionCheck)+'</p>').join('')+(k.sourceRefs||[]).map(l=>'<p>W'+e(l.week)+' · หน้า '+e(l.page)+' · '+e(l.quote)+'</p>').join('')+'</details>':'')+'</article>';
 const absent=['K','S','E','C'].filter(d=>!r.ksec.some(k=>k.domain===d&&k.relation!=='gap'));
 return direct.map(k=>card(k,support.filter(s=>match(k,s)))).join('')+support.filter(s=>!direct.some(d=>match(d,s))).map(s=>card(s)).join('')+(absent.length?'<small class="gap">ยังไม่มีหลักฐานในสัปดาห์นี้: '+e(absent.join(' · '))+'</small>':'');
 };
 const label=['สัปดาห์','หัวข้อการสอน','CLO','LO','SLO','KSEC'];
 const cell=(n,value)=>'<td data-label="'+label[n]+'">'+value+'</td>';
 const rows=merged.weeks.map(w=>{const r=result.rows.find(x=>x.week===w.w);if(!r)throw Error('RESULT_NOT_VALID');return '<tr>'+cell(0,e(w.w))+cell(1,e(w.title))+cell(2,outcomeList(r.clos,'CLO',r))+cell(3,outcomeList(r.los,'LO',r))+cell(4,outcomeList(r.slos,'SLO',r))+cell(5,evidence(r))+'</tr>'}).join('');
 $('result').innerHTML='<h2 id="result-heading">ผลลัพธ์ CLO–LO–SLO–KSEC</h2><p class="sub">'+e(merged.course.code)+' · '+e(merged.course.title)+'</p><div class="result-summary"><div><strong>15</strong><small>สัปดาห์</small></div>'+['clos','los','slos'].map((k,i)=>'<div><strong>'+ids(k)+'</strong><small>'+['CLO','LO','SLO'][i]+'</small></div>').join('')+'</div><p class="result-note">ผลลัพธ์ที่ AI สร้างจากไฟล์ที่อัปโหลดครั้งนี้ · ฉบับร่าง รอตรวจความถูกต้องทางวิชาการ · ไม่ใช่ผลสัมฤทธิ์ของผู้เรียน</p>'+(result.machineAudit?'<p class="result-note">มีการตรวจทานเบื้องต้นด้วย AI แต่ยังไม่ใช่การรับรองจากผู้ตรวจอิสระ'+(result.machineAudit.status?.startsWith('advisory-no-holds')?'':' · มีจุดที่ต้องตรวจหรือแก้ไขเพิ่มเติม')+'</p><details class="sources"><summary>ดูข้อสังเกตจากการตรวจเบื้องต้น</summary>'+e(result.machineAudit.status||'')+' '+(result.machineAudit.records||[]).flatMap(r=>(r.stages||[]).filter(s=>!s.accepted).map(s=>'<p>'+e(s.stage)+' · '+e(s.feedback)+'</p>')).join('')+'</details>':'')+'<div class="table-wrap"><table><thead><tr>'+label.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'; $('result').hidden=false;$('result').scrollIntoView({behavior:'smooth',block:'start'});
}
$('convert').addEventListener('click',async()=>{
 if(active||$('convert').disabled||!verifiedApi())return;const pair=state.tqf?.document.sha256+':'+state.schedule?.document.sha256;if(!allowed.has(pair))return;
 const merged=mergeCourseSources(state.tqf,state.schedule);if(merged.status!=='source-ready')return;
 clearResult();const rev=revision,controller=new AbortController();active=controller;$('clear-checkpoint').hidden=true;$('convert').disabled=true;$('cancel').hidden=false;$('progress').hidden=false;$('progress-bar').style.width='4%';$('progress-text').textContent='กำลังตรวจสอบเอกสาร…';status('กำลังสร้างผลลัพธ์…');let got=false;
 try{const response=await fetch(verifiedApi()+'/api/hydrogen-batched-mapping',{method:'POST',credentials:'omit',redirect:'error',headers:{'content-type':'application/json',...authHeaders()},body:JSON.stringify({classification:'synthetic-public',tqf:state.tqf,schedule:state.schedule,checkpoint:saved(pair)?.token}),signal:controller.signal});
 if(response.status===409){cooldowns.set(pair,Date.now()+15000);throw Error('ONE_COURSE_AT_A_TIME')}
 if(response.status===400){const error=await response.json().catch(()=>({}));if(error.error==='CHECKPOINT_INVALID_OR_EXPIRED'){removeSaved(pair);throw Error('CHECKPOINT_INVALID_OR_EXPIRED')}}
 if(!response.ok||!response.headers.get('content-type')?.includes('ndjson'))throw Error('START_FAILED');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buf='';
 while(true){const {done,value}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});let i;while((i=buf.indexOf('\n'))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);if(!line.trim())continue;const frame=JSON.parse(line);if(rev!==revision)return;if(frame.type==='checkpoint'){save(pair,frame)}else if(frame.type==='progress'){const w=/^week:(\d+)$/.exec(frame.stage||'');if(w){$('progress-bar').style.width=Math.min(85,Number(w[1])*5.5)+'%';$('progress-text').textContent='กำลังสร้างผลสัปดาห์ที่ '+w[1]+' จาก 15'}else if(/^group:/.test(frame.stage||'')){$('progress-bar').style.width='93%';$('progress-text').textContent='กำลังเชื่อมโยง LO, CLO และตรวจโครงสร้าง'}}else if(frame.type==='result'){renderResult(frame.result,merged);removeSaved(pair);got=true;$('progress-bar').style.width='100%';$('progress-text').textContent='สร้างผลลัพธ์ครบแล้ว';status('สร้างผลสำเร็จ')}else if(frame.type==='error')throw Error('MAPPING_FAILED');}}
 if(!got)throw Error('INCOMPLETE');
 }catch(err){if(rev===revision&&!controller.signal.aborted){$('result').hidden=true;$('result').innerHTML='';$('progress').hidden=true;status(err.message==='ONE_COURSE_AT_A_TIME'?'งานเดิมยังประมวลผลอยู่ จุดบันทึกยังอยู่ ลองสร้างต่อหลังงานหยุด':err.message==='CHECKPOINT_INVALID_OR_EXPIRED'?'จุดบันทึกหมดอายุหรือไม่ถูกต้อง เริ่มใหม่ได้':saved(pair)?'หยุดชั่วคราว บันทึกงานแล้ว กดสร้างต่อได้':'สร้างผลลัพธ์ไม่สำเร็จ กรุณาลองใหม่ภายหลัง',true)}}
 finally{if(rev===revision){active=null;$('cancel').hidden=true;$('convert').disabled=!ready||!allowed.has(state.tqf?.document.sha256+':'+state.schedule?.document.sha256);$('convert').textContent=saved(pair)?'สร้างต่อจากจุดที่หยุด':'สร้างผลลัพธ์';if(cooling(pair)){$('convert').disabled=true;setTimeout(()=>{if(rev===revision&&pair===state.tqf?.document.sha256+':'+state.schedule?.document.sha256&&!active)update()},Math.max(0,cooldowns.get(pair)-Date.now())+50)}if(got)$('progress').hidden=true;else {const prior=saved(pair);$('clear-checkpoint').hidden=!prior;if(prior?.calls>=8&&prior.retained<15+merged.clos.length){$('convert').disabled=true;$('convert').textContent='ครบโควตางาน';status('ครบโควตา 8 คำขอของงานนี้แล้ว · จุดบันทึกยังคงอยู่',true)}}}}
});

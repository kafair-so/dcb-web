// Local PDF text-layer intake. Quotes are a coordinate-based transcription of PDF cells,
// not generated content. Unsupported formats and ambiguous identities must be reviewed.
const tidy=x=>String(x??'').normalize('NFC').replace(/[\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim();
const join=xs=>tidy(xs.filter(Boolean).join(' '));
const merge=xs=>tidy(xs.filter(Boolean).reduce((a,b)=>a+(!a||(/[ก-๙]$/.test(a)&&/^[ก-๙]/.test(b))?'':' ')+b,''));
const codeMatches=s=>[...new Set((s.match(/(?<![A-Z0-9])[A-Z]{2,10}[ -]?\d{3,12}/g)||[]).map(x=>x.replace(/[ -]/g,'')))];
function rowsOf(items){const rows=[];for(const a of items){if(!a.str?.trim())continue;const [,,,,x,y]=a.transform;let r=rows.find(z=>Math.abs(z.y-y)<2.7);if(!r)rows.push(r={y,i:[]});r.i.push({s:a.str.trim(),x,y,w:a.width})}return rows.sort((a,b)=>b.y-a.y).map(r=>({...r,i:r.i.sort((a,b)=>a.x-b.x)}))}
const line=r=>join(r.i.map(a=>a.s));
const num=s=>/^\d{1,2}$/.test(s)&&+s>=1&&+s<=20;
const column=(rows,width,l,h)=>rows.map(r=>join(r.i.filter(t=>t.x>=width*l&&t.x<width*h).map(t=>t.s))).filter(Boolean);
const mk=(role,page,quote)=>({document:role,page,quote:tidy(quote)});
export function parsePages(pages,role,filename=''){
 if(!['tqf','schedule'].includes(role))throw Error('ประเภทเอกสารไม่ถูกต้อง');
 const texts=pages.map(p=>p.rows.map(line).join('\n'));
 if(tidy(texts.join('')).length<30)throw Error('ไม่พบชั้นข้อความ PDF; ต้อง OCR ก่อน');
 const docs=pages.map((p,i)=>({page:p.n,rawText:texts[i],text:texts[i]||'[หน้าไม่มีชั้นข้อความ]',transcriptions:[]})),meta={sources:{}},clos=[],weeks=[],exclusions=[],assessment=[],hints=[],blockingIssues=[];
 if(texts.some(t=>tidy(t).length<4))blockingIssues.push('พบหน้าที่ไม่สามารถอ่านชั้นข้อความได้');
 function quote(page,value){const s=mk(role,page,value);const d=docs.find(x=>x.page===page);d.text+='\n'+s.quote;d.transcriptions.push({text:s.quote,method:'coordinate-cell-transcription'});return {...s,method:'coordinate-cell-transcription'}}
 const first=texts[0]||'';
 if(role==='tqf'){
  const values={};const a=first.match(/(?:รหัสและชื่อรายวิชา|รหัสรายวิชา|รหัสวิชา)[^\n]*\n\s*([A-Z]{2,10}[ -]*\d{3,12})\s*([^\n]+)/);
  if(a){values.code=a[1].replace(/[ -]/g,'');values.title=tidy(a[2]);meta.sources.code=quote(1,a[1]);meta.sources.title=quote(1,a[2])}
  const c=first.match(/\d+\s*(?:หน่วยกิต\s*)?\(\s*\d+\s*[-–]\s*\d+\s*[-–]\s*\d+\s*\)/);
  if(c){values.credits=tidy(c[0]);meta.sources.credits=quote(1,c[0])}
  const d=first.match(/คำอธิบายรายวิชา[^\n]*\n([\s\S]+?)(?=\n\s*2[.]|\nหมวด|$)/);
  if(d){values.description=tidy(d[1]);meta.sources.description=quote(1,values.description)}
  Object.assign(meta,values);
  const h=first.match(/บรรยาย\s*(\d+)\s*ชั่วโมง/);if(h)meta.lectureHours=+h[1];
 }else{
  // A body code is source-backed only when explicitly printed as course identifier,
  // not merely any English acronym in a lesson.
  const matches=pages.flatMap((p,i)=>[...texts[i].matchAll(/(?:รหัส(?:รายวิชา|วิชา)|Course\s*Code)\s*[:：]?\s*([A-Z]{2,10}[ -]*\d{3,12})/gi)].map(m=>({page:p.n,value:m[1]})));const codes=[...new Set(matches.map(m=>m.value.replace(/[ -]/g,'').toUpperCase()))];
  if(codes.length===1){meta.code=codes[0];meta.sources.code=quote(matches[0].page,matches[0].value)}else if(codes.length>1)blockingIssues.push('พบรหัสรายวิชาขัดแย้งใน Course Schedule');
  const ids=codeMatches(filename);if(ids.length===1)meta.filenameCandidate=ids[0];if(ids.length>1)blockingIssues.push('ชื่อไฟล์มีรหัสหลายวิชา');
  if(!meta.code)hints.push('Course Schedule ไม่มีรหัสในเอกสาร ต้องยืนยันการจับคู่ด้วยตนเอง');
 }
 let inPlan=role==='schedule',inAssessment=false;
 for(const p of pages){
  const txt=texts[p.n-1],width=p.width;
  if(role==='tqf'&&txt.includes('แผนการสอน')&&((txt.includes('ชั่วโมง')&&txt.includes('หัวข้อ'))||/^(?:Week|W|สัปดาห์(?:ที่)?|ครั้งที่)\s*[:.-]?\s*\d{1,2}\s*[:.)-]?\s+.+$/im.test(txt)))inPlan=true;
  let cut=p.rows.find(r=>/แผนการประเมินผลการเรียนรู้/.test(line(r)))?.y;
  const available=p.rows.filter(r=>r.y>14&&(cut===undefined||r.y>cut));
  if(inPlan){
   const explicit=available.map(r=>({r,m:line(r).match(/^(?:Week|W|สัปดาห์(?:ที่)?|ครั้งที่)\s*[:.-]?\s*(\d{1,2})\s*[:.)-]?\s+(.+)$/i)})).filter(x=>x.m);
   if(explicit.length){for(const {r,m} of explicit)weeks.push({w:+m[1],page:p.n,title:tidy(m[2]),subtopics:[],source:quote(p.n,line(r))})}
   else if(role==='schedule'){
    const found=available.flatMap(r=>r.i.filter(t=>t.x<width*.14&&num(t.s)).map(t=>({r,t})));
    const x=found.length?Math.min(...found.map(z=>z.t.x)):0;
    const ids=found.filter(z=>Math.abs(z.t.x-x)<18).sort((a,b)=>b.r.y-a.r.y);
    for(let j=0;j<ids.length;j++){
     const k=ids[j],low=ids[j+1]?.r.y??14,rg=available.filter(r=>r.y<=k.r.y+3&&r.y>low+(j<ids.length-1?3:0));
     const title=merge(column(rg,width,.12,.31)),activity=merge(column(rg,width,.31,.59));
     const parts=column(rg,width,.59,1).join(' ').split('•').map(tidy).filter(Boolean);
     if(!title){hints.push('ไม่พบหัวข้อแถว '+k.t.s);continue}
     const w=+k.t.s,source=quote(p.n,join([String(w),title,activity,...parts]));
     weeks.push({w,page:p.n,title,activity,subtopics:parts,source});
    }
   }else{
    const ids=available.flatMap(r=>r.i.filter(t=>t.x<width*.15&&num(t.s)&&r.i.some(a=>a!==t&&a.x>width*.37&&a.x<width*.64&&/^\d+(\.\d+)?$/.test(a.s))).map(t=>({r,t,h:r.i.find(a=>a!==t&&a.x>width*.37&&a.x<width*.64&&/^\d+(\.\d+)?$/.test(a.s)).s})));
    // TQF week index is vertically centred. Propagate cell boundary from prior row.
    let edge=ids[0]?.r.y+13.5;
    for(let j=0;j<ids.length;j++){const k=ids[j],upper=edge,proj=k.r.y-(upper-k.r.y),low=upper<=k.r.y||upper-k.r.y>60?(ids[j+1]?(k.r.y+ids[j+1].r.y)/2:k.r.y-16):proj;edge=low;
     const rg=available.filter(r=>r.y>low&&r.y<=upper);
     const cleaned=rg.map(r=>({...r,i:r.i.filter(t=>!(r===k.r&&t.s===k.h&&t.x>width*.37&&t.x<width*.64))}));const part=column(cleaned,width,(k.t.x+9)/width,.42),act=column(rg,width,.50,.74);
     let val=merge(part.filter(s=>!s.includes('หัวข้อ/รายละเอียด'))),activity=merge(act);
     const w=+k.t.s,hours=+k.h;
     if(!hours&&!val){exclusions.push({w,hours,reason:'noninstruction-zero-hours',source:quote(p.n,w+' '+k.h)});continue;}
     if(!val||!hours){hints.push('แถวไม่สมบูรณ์ W'+w);continue}
     const [title,...subtopics]=val.split(/\s*-\s*(?=[ก-๙])/).map(tidy);
     const source=quote(p.n,join([String(w),title,...subtopics,String(hours),activity]));
     weeks.push({w,page:p.n,title,subtopics,activity,hours,source});
    }
   }
  }
  if(cut!==undefined){inPlan=false;inAssessment=true}
  if(role==='tqf'&&inAssessment){
   const stop=p.rows.find(r=>/หมวด\s*6|\*\s*ระบุผลการเรียนรู้/.test(line(r)))?.y??14;
   const rs=p.rows.filter(r=>r.y< (cut??Infinity)&&r.y>stop);
   const ids=rs.flatMap(r=>r.i.filter(t=>/^CLO\s*\d+\s*[:：]/i.test(t.s)).map(t=>({r,t})));
   for(let j=0;j<ids.length;j++){
    const k=ids[j],rg=rs.filter(r=>r.y<=k.r.y+1&&r.y>(ids[j+1]?.r.y??stop));
    const m=k.t.s.match(/^(CLO\s*\d+)\s*[:：]\s*(.*)$/i);
    if(!m)continue;
    const same=join(k.r.i.filter(t=>t!==k.t&&t.x>k.t.x&&t.x<width*.58).map(t=>t.s));const text=merge([m[2],same,...column(rg.filter(r=>r!==k.r),width,.09,.58)]);
    const source=quote(p.n,m[1]+':'+text);
    clos.push({id:m[1],text,page:p.n,source});
    for(let r of rg){const method=join(r.i.filter(t=>t.x>=width*.58&&t.x<width*.80).map(t=>t.s));
     const when=join(r.i.filter(t=>t.x>=width*.80&&t.x<width*.90).map(t=>t.s));
     const weight=join(r.i.filter(t=>t.x>=width*.90).map(t=>t.s));
     if(method&&/^\d+$/.test(when)&&/^\d+%$/.test(weight))assessment.push({clo:m[1],method,week:+when,weight:+weight.slice(0,-1),source:quote(p.n,join([method,when,weight]))});
    }
   }
   if(stop>14)inAssessment=false;
  }
 }
 if(!weeks.length||new Set(weeks.map(x=>x.w)).size!==weeks.length)blockingIssues.push('แผนว่างหรือมีเลขสัปดาห์ซ้ำ');
 if(weeks.some((w,i)=>w.w!==i+1))blockingIssues.push('แผนขาดช่วงหรือเลขสัปดาห์ไม่ตามลำดับ');
 if(role==='schedule'&&weeks.length!==15)blockingIssues.push('พบ '+weeks.length+' สัปดาห์ ไม่ครบ 15 สัปดาห์ตามเกณฑ์ dCB');
 if(role==='tqf'&&(!clos.length||clos.length>3||clos.some(c=>!c.text)||new Set(clos.map(x=>x.id)).size!==clos.length))blockingIssues.push('CLO ต้นฉบับไม่ชัดเจน');
 if(role==='tqf'&&meta.lectureHours!==undefined){meta.planHours=weeks.reduce((a,w)=>a+(w.hours??0),0);if(meta.planHours!==meta.lectureHours)hints.push('ชั่วโมงรวมแผน '+meta.planHours+' ต่างจากชั่วโมงบรรยาย '+meta.lectureHours)}
 return {meta,clos,weeks,exclusions,assessment,hints:[...hints,...blockingIssues],blockingIssues,pages:pages.length,document:{id:role,kind:role,pages:docs},filename};
}
export async function readPDF(blob,role,pdfjs){
 if(blob.size>20*1024*1024||blob.size<8)throw Error('เลือก PDF ขนาดไม่เกิน 20 MB');
 const data=new Uint8Array(await blob.arrayBuffer());if(String.fromCharCode(...data.slice(0,5))!=='%PDF-')throw Error('รูปแบบไฟล์ไม่ใช่ PDF');
 const hash=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data))).map(x=>x.toString(16).padStart(2,'0')).join(''):'';
 if(!pdfjs?.getDocument)throw Error('ไม่พบ PDF reader');
 const job=pdfjs.getDocument({data,isEvalSupported:false,useWorkerFetch:false,disableFontFace:true,useSystemFonts:false});try{
 const doc=await job.promise;if(doc.numPages>100)throw Error('PDF เกิน 100 หน้า');
 const pages=[];for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n),t=await p.getTextContent();pages.push({n,width:p.getViewport({scale:1}).width,rows:rowsOf(t.items)})}
 const result=parsePages(pages,role,blob.name||'');result.document.sha256=hash;return result;
 }finally{await job.destroy()}
}
export function combineIntake(tqf,schedule,{sourceChoice,scheduleConfirmation}={}){
 if(!tqf?.document||!schedule?.document)throw Error('ต้องมี PDF สองฉบับ');
 const blocking=[...(tqf.blockingIssues||[]),...(schedule.blockingIssues||[])];if(blocking.length)throw Error(blocking.join('; '));
 const code=tqf.meta.code,candidate=schedule.meta.filenameCandidate;
 if(!code||candidate&&candidate!==code||schedule.meta.code&&schedule.meta.code!==code)throw Error('รหัสวิชาไม่ตรงกัน');
 const scheduleIdentity=schedule.meta.code?{code:schedule.meta.code,source:schedule.meta.sources.code}:scheduleConfirmation?.method==='instructor-confirmed'&&tidy(scheduleConfirmation.reason)?{code,source:null,confirmation:{method:'instructor-confirmed',reason:tidy(scheduleConfirmation.reason),filename:schedule.filename}}:null;
 return {documents:[tqf.document,schedule.document],course:tqf.meta,clos:tqf.clos,plans:{tqf:tqf.weeks,schedule:schedule.weeks},excludedWeeks:{tqf:tqf.exclusions,schedule:schedule.exclusions},scheduleIdentity,sourceChoice,assessment:tqf.assessment,intakeHints:[...tqf.hints,...schedule.hints]};
}

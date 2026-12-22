// Browser-only source consolidation; no generator, endpoint, private model or network access.
const list=x=>Array.isArray(x)?x:[];
const norm=x=>String(x??'').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();
const code=x=>norm(x).replace(/[ -]/g,'');
const unique=a=>new Set(a).size===a.length;
export function mergeCourseSources(tqf,schedule){
 const m=tqf?.meta||{},clos=list(tqf?.clos),officialAssessment=list(tqf?.assessment),sw=list(schedule?.weeks),tw=list(tqf?.weeks),blocks=[],warnings=[];
 if(!tqf||!schedule)blocks.push('ต้องอ่านเอกสารสองฉบับ');
 if(tqf){
  if(!m.code||!m.title||!m.description||!m.credits||!/\(\s*\d+\s*[-–]\s*\d+\s*[-–]\s*\d+\s*\)/.test(m.credits))blocks.push('รหัส ชื่อ คำอธิบาย หรือหน่วยกิตเต็มจาก มคอ.3 ไม่ครบ');
  if(!clos.length||clos.some(c=>!c.id||!c.text)||!unique(clos.map(c=>c.id)))blocks.push('CLO ต้นฉบับไม่ครบหรือขัดแย้ง');
  for(const x of list(tqf.blockingIssues))if(!/แผนว่าง|แผนขาดช่วง|สัปดาห์ซ้ำ/.test(x))blocks.push(x);
  if(!officialAssessment.length)warnings.push('ไม่พบแผนการประเมินผลต้นฉบับใน มคอ.3 ต้องยืนยันก่อนผลิตสื่อ');
  if(officialAssessment.some(a=>!clos.some(c=>c.id===a.clo)))blocks.push('แผนประเมิน มคอ.3 อ้าง CLO ที่ไม่พบ');
  const weighted=officialAssessment.filter(a=>Number.isFinite(a.weight)).map(a=>a.weight);
  if(weighted.length&&weighted.length===officialAssessment.length&&Math.abs(weighted.reduce((s,n)=>s+n,0)-100)>0.01)blocks.push('น้ำหนักประเมินตาม มคอ.3 รวมไม่ครบ 100%');
 }
 if(schedule){
  const sc=schedule.meta?.code,candidate=schedule.meta?.filenameCandidate;
  if(m.code&&sc&&code(m.code)!==code(sc))blocks.push('รหัสรายวิชาไม่ตรงกัน: '+m.code+' / '+sc);
  else if(!sc)warnings.push('Course Schedule ไม่ระบุรหัสในเนื้อหา; ใช้ลำดับการสอนและให้ผู้สอนตรวจยืนยันความเป็นรายวิชาเดียวกัน');
  if(candidate&&m.code&&code(candidate)!==code(m.code))warnings.push('ชื่อไฟล์ระบุรหัสต่างจาก มคอ.3; ไม่ใช้ชื่อไฟล์เป็นหลักฐานยืนยัน');
  for(const x of list(schedule.blockingIssues))blocks.push(x);
  if(sw.length!==15||sw.some((w,i)=>w.w!==i+1||!w.title))blocks.push('Course Schedule ต้องมีลำดับการสอนครบ 15 สัปดาห์');
  if(officialAssessment.some(a=>a.week>15))warnings.push('มคอ.3 มีการประเมินนอกสัปดาห์ที่ 1–15; เก็บกำหนดเดิมไว้และให้ผู้สอนยืนยันเวลา ไม่ย้ายสัปดาห์อัตโนมัติ');
 }
 // TQF plan is background, never a competing timeline. Add a source reference only
 // when the same week and normalized topic agree; don't fill unrelated lesson details.
 const weeks=sw.map(w=>{const t=tw.find(x=>x.w===w.w&&norm(x.title)===norm(w.title));return {...w,tqfSupport:t?{source:t.source,subtopics:list(t.subtopics),activity:t.activity,hours:t.hours}:null};});
 const binding=JSON.stringify({course:m,clos,officialAssessment,weeks,sourceHashes:[tqf?.document?.sha256||'',schedule?.document?.sha256||'']});
 return {course:m,clos,officialAssessment,weeks,blocks:[...new Set(blocks)],warnings:[...new Set(warnings)],status:blocks.length?'blocked':!tqf||!schedule?'pending':'source-ready',binding};
}
const allowedBloom=new Set(['remember','understand','apply','analyze','evaluate','create']);
export async function acceptReviewedGraph(merged,packet,verifyReceipt){
 // This integration seam is for a trusted, independently reviewed provider.
 // Structural checks alone do not establish semantic correctness. There is no provider
 // connected here; the caller must supply a verifier bound to the actual receipt.
 if(merged.status!=='source-ready'||typeof verifyReceipt!=='function'||!packet||packet.binding!==merged.binding||packet.review?.verdict!=='pass'||!packet.review?.reviewer||!packet.review?.builder||packet.review.reviewer===packet.review.builder)throw Error('ไม่พบผลตรวจอิสระที่ผูกกับต้นฉบับนี้');
 packet=JSON.parse(JSON.stringify(packet));
 const rows=list(packet.rows);
 if(rows.length!==15||rows.some((r,i)=>r.week!==i+1))throw Error('ผลความสัมพันธ์ไม่ครบ 15 สัปดาห์');
 const clos=new Map(merged.clos.map(c=>[c.id,c.text]));
 const globalLo=new Map(),globalSlo=new Map();
 const remember=(map,item,parents)=>{const def=JSON.stringify([norm(item.text),[...item[parents]].sort()]);if(map.has(item.id)&&map.get(item.id)!==def)throw Error('รหัสผลลัพธ์เดิมมีข้อความหรือความสัมพันธ์ขัดแย้ง');map.set(item.id,def)};
 for(const r of rows){
  if(!list(r.clos).length||!list(r.los).length||!list(r.slos).length||!list(r.ksec).length||!list(r.bloom).length)throw Error('ผลความสัมพันธ์ไม่ครบ');
  if(r.clos.some(c=>!clos.has(c.id)||norm(clos.get(c.id))!==norm(c.text)))throw Error('CLO ไม่ตรงต้นฉบับ');
  if(!unique(r.clos.map(c=>c.id))||!unique(r.los.map(l=>l.id))||!unique(r.slos.map(s=>s.id))||r.los.some(l=>!l.id||!l.text||!list(l.clos).length||l.clos.some(id=>!r.clos.some(c=>c.id===id)))||r.slos.some(s=>!s.id||!s.text||!list(s.los).length||s.los.some(id=>!r.los.some(l=>l.id===id))))throw Error('สายสัมพันธ์ CLO–LO–SLO ไม่สมบูรณ์');
  const outcomes=new Set([...r.clos,...r.los,...r.slos].map(x=>x.id));
  if(outcomes.size!==r.clos.length+r.los.length+r.slos.length)throw Error('รหัส CLO/LO/SLO ซ้ำข้ามระดับ');
  for(const l of r.los)remember(globalLo,l,'clos');for(const sl of r.slos)remember(globalSlo,sl,'los');
  if(r.ksec.some(k=>!['K','S','E','C'].includes(k.domain)||!outcomes.has(k.target)||!k.evidence||!['direct','support','gap'].includes(k.relation))||r.bloom.some(b=>!r.slos.some(s=>s.id===b.target)||!allowedBloom.has(b.level))||r.slos.some(s=>!r.bloom.some(b=>b.target===s.id)))throw Error('KSEC / Bloom ไม่ตรงผลลัพธ์ที่อ้างถึง');
 }
 if([...globalLo.keys()].some(id=>globalSlo.has(id)||clos.has(id))||[...globalSlo.keys()].some(id=>clos.has(id)))throw Error('รหัสผลลัพธ์ซ้ำข้ามระดับ');
 for(const c of clos.keys())if([...globalLo.values()].filter(def=>JSON.parse(def)[1].includes(c)).length>2)throw Error('LO เกิน 2 ต่อ CLO');
 if(await verifyReceipt(packet)!==true)throw Error('ยังไม่ได้รับรองผลตรวจจากระบบที่เชื่อถือได้');
 return rows;
}

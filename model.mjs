/** ScopeKatha: pure business logic, no external I/O. All money is integer paise. */
export const SCHEMA=1;
export const MAX_MONEY=100_000_000_000; // INR 1 billion
const clean=(v,name,max=500,required=true)=>{
 if(typeof v!=='string') throw Error(name+' must be text.');
 const x=v.trim(); if(x.length>max|| (required&&!x))throw Error(name+' '+(required?'is required, ':'')+'maximum '+max+' characters.');
 return x;
};
const only=(v,values,name)=>{if(!values.includes(v))throw Error('Invalid '+name+'.');return v;};
const bool=(v,name)=>{if(typeof v!=='boolean')throw Error('Invalid '+name+'.');return v;};
const arr=(v,name,max=100)=>{if(!Array.isArray(v)||v.length>max)throw Error('Invalid '+name+' list.');return v;};
const money=(n,allowZero=false)=>{if(!Number.isSafeInteger(n)||n< (allowZero?0:1)||n>MAX_MONEY)throw Error('Amount out of bounds.');return n;};
export function parseINR(v,allowZero=false) {
 if(typeof v!=='string'||!/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(v.trim()))throw Error('Enter a valid INR amount (up to 2 decimal places).');
 const [whole,frac='']=v.trim().split('.');return money(Number(whole)*100+Number(frac.padEnd(2,'0')),allowZero);
}
export const formatINR=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:n%100?2:0,maximumFractionDigits:2}).format(n/100);
export function splitMoney(paise,pct){money(paise,true); if(!Number.isInteger(pct)||pct<1||pct>99)throw Error('Advance percentage must be 1–99.');const advance=Math.round(paise*pct/100);return [advance,paise-advance];}
export function date(v,name='Date',required=true){const s=clean(v,name,10,required);if(!s)return s;if(!/^\d{4}-\d\d-\d\d$/.test(s)||s<'2000-01-01'||s>'2100-12-31')throw Error('Invalid '+name+'.');const d=new Date(s+'T00:00:00Z');if(isNaN(d)||d.toISOString().slice(0,10)!==s)throw Error('Invalid '+name+'.');return s;}
export function safeURL(v){const s=clean(v,'Review URL',500,false);if(!s)return '';let u;try{u=new URL(s);}catch{throw Error('Use a full HTTPS review URL.');}if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Use an HTTPS URL without credentials, query parameters or fragments.');return u.href;}
export const uid=()=>globalThis.crypto?.randomUUID?.()??('id-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const id=(v)=>{const s=clean(v,'ID',80);if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error('Invalid ID.');return s;};
const unique=(xs)=>{const ids=xs.map(x=>x.id);if(new Set(ids).size!==ids.length)throw Error('Duplicate record IDs.');return xs;};
const stamp=(s)=>{if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)||isNaN(Date.parse(s)))throw Error('Invalid timestamp.');return s;};
const now=()=>new Date().toISOString();
const evidence=(s)=>clean(s,'Private evidence reference',500);
const deriveApproval=(a)=>a===null?null:{at:stamp(a.at),evidence:evidence(a.evidence)};
export function baselineInput(v){
 return {title:clean(v.title,'Public project name',100),goal:clean(v.goal,'Project goal',800),deliverables:clean(v.deliverables,'Deliverables',1600),acceptance:clean(v.acceptance,'Acceptance criteria',1600),exclusions:clean(v.exclusions??'','Exclusions',1000,false),fee:money(v.fee),advance:Number(v.advance),advanceDue:date(v.advanceDue,'Advance due date'),finalDue:date(v.finalDue,'Final due date')};
}
function baseline(v){const b=baselineInput(v);splitMoney(b.fee,b.advance);if(b.advanceDue>b.finalDue)throw Error('Final due date cannot precede advance.');return {...b,approval:deriveApproval(v.approval)};}
function change(v){
 const c={id:id(v.id),title:clean(v.title,'Change title',100),details:clean(v.details,'Change scope',1000),acceptance:clean(v.acceptance,'Change acceptance criteria',1000),fee:money(v.fee,true),advanceDue:date(v.advanceDue,'Change advance due'),finalDue:date(v.finalDue,'Change final due'),status:only(v.status,['pending','approved','declined'],'change status'),approval:deriveApproval(v.approval),created:stamp(v.created)};
 if(c.advanceDue>c.finalDue)throw Error('Change due dates are reversed.');
 if((c.status==='approved')!==!!c.approval)throw Error('Change approval inconsistent.');
 return c;
}
function rawReceipt(v){
 return {id:id(v.id),milestone:id(v.milestone),amount:money(v.amount),received:date(v.received,'Receipt date'),evidence:evidence(v.evidence),verified:bool(v.verified,'verification'),created:stamp(v.created),voided:v.voided===null?null:{at:stamp(v.voided.at),reason:clean(v.voided.reason,'Correction reason',500)}};
}
export function revision(p){return p.base?.approval?'v'+(1+p.changes.filter(c=>c.status==='approved').length):'draft';}
export function getMilestones(p){
 if(!p.base?.approval)return [];
 const items=[{id:'base',title:'Original scope',fee:p.base.fee,advanceDue:p.base.advanceDue,finalDue:p.base.finalDue},...p.changes.filter(c=>c.status==='approved')];
 return items.flatMap(c=>{const [a,f]=splitMoney(c.fee,p.base.advance);return [{id:c.id+'_advance',label:c.title+' · Advance',due:c.advanceDue,amount:a,phase:'advance'},{id:c.id+'_final',label:c.title+' · Final',due:c.finalDue,amount:f,phase:'final'}].filter(x=>x.amount>0);});
}
export function ledger(p){
 return getMilestones(p).map(m=>{const received=p.receipts.filter(r=>r.milestone===m.id&&!r.voided).reduce((s,r)=>s+r.amount,0);return {...m,received,outstanding:m.amount-received,status:received===m.amount?'Received':received?'Partial':'Awaiting'};});
}
export function totals(p){const ls=ledger(p);return {approved:ls.reduce((s,x)=>s+x.amount,0),received:ls.reduce((s,x)=>s+x.received,0),outstanding:ls.reduce((s,x)=>s+x.outstanding,0)};}
export function accepted(p){return p.acceptances.find(a=>a.revision===revision(p))??null;}
export function validateProject(v){
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid project.');
 const p={id:id(v.id),label:clean(v.label,'Private workspace name',100),fictional:bool(v.fictional,'demo'),base:v.base===null?null:baseline(v.base),privateNotes:clean(v.privateNotes,'Private notes',4000,false),reviewURL:safeURL(v.reviewURL),changes:unique(arr(v.changes,'changes',80).map(change)),receipts:unique(arr(v.receipts,'receipts',250).map(rawReceipt)),acceptances:arr(v.acceptances,'acceptances',81).map(a=>({revision:clean(a.revision,'Revision',12),at:stamp(a.at),evidence:evidence(a.evidence)}))};
 if((p.changes.length||p.receipts.length||p.acceptances.length)&&!p.base?.approval)throw Error('Approval must precede records.');
 if(p.changes.some(c=>c.id==='base'))throw Error('Reserved change ID.');
 const all=getMilestones(p), mids=new Set(all.map(m=>m.id));
 if(p.receipts.some(r=>!r.verified||!mids.has(r.milestone)))throw Error('Receipt must be manually verified and match an approved milestone.');
 if(ledger(p).some(m=>m.outstanding<0)||totals(p).approved>MAX_MONEY)throw Error('Receipt exceeds milestone or total maximum.');
 const revisions=p.acceptances.map(a=>a.revision);
 if(new Set(revisions).size!==revisions.length||revisions.some(r=>!/^v[1-9]\d*$/.test(r)||Number(r.slice(1))>Number(revision(p).slice(1))))throw Error('Invalid acceptance revision.');
 return p;
}
export function validateState(v){
 if(!v||v.schema!==SCHEMA)throw Error('Unsupported backup schema.');
 const projects=unique(arr(v.projects,'projects',40).map(validateProject));
 if(!projects.length&&v.active!==null||projects.length&&!projects.some(p=>p.id===v.active))throw Error('Active project is missing.');
 return {schema:SCHEMA,active:v.active,projects};
}
export function newProject(label='New project',fictional=false){return validateProject({id:uid(),label,fictional,base:null,privateNotes:'',reviewURL:'',changes:[],receipts:[],acceptances:[]});}
export function saveBaseline(p,values){if(p.base?.approval)throw Error('Approved baseline is locked. Use a change request.');return validateProject({...p,base:{...values,approval:null}});}
export function approveBaseline(p,ref,confirmed){if(!p.base||p.base.approval)throw Error('No unapproved baseline.');if(!confirmed)throw Error('Confirm that approval was received outside the app.');return validateProject({...p,base:{...p.base,approval:{at:now(),evidence:ref}}});}
export function savePrivate(p,label,notes,url){return validateProject({...p,label,privateNotes:notes,reviewURL:url});}
export function addChange(p,v){if(!p.base?.approval)throw Error('Approve baseline before recording changes.');return validateProject({...p,changes:[...p.changes,{...v,id:uid(),created:now(),status:'pending',approval:null}]});}
export function resolveChange(p,cid,status,ref,confirmed){only(status,['approved','declined'],'resolution');let found=false;const changes=p.changes.map(c=>{if(c.id!==cid)return c;found=true;if(c.status!=='pending')throw Error('Only pending changes can be resolved.');if(status==='approved'&&!confirmed)throw Error('Confirm actual outside approval.');return {...c,status,approval:status==='approved'?{at:now(),evidence:ref}:null};});if(!found)throw Error('Change not found.');return validateProject({...p,changes});}
export function addReceipt(p,v,confirmed){if(!confirmed)throw Error('Confirm you independently checked the payment was received.');const m=ledger(p).find(x=>x.id===v.milestone);if(!m||m.outstanding<v.amount)throw Error('Receipt exceeds the approved outstanding milestone.');const reference=evidence(v.evidence);if(p.receipts.some(r=>!r.voided&&r.evidence===reference&&r.milestone===v.milestone&&r.amount===v.amount&&r.received===v.received))throw Error('Same receipt already recorded.');return validateProject({...p,receipts:[...p.receipts,{...v,evidence:reference,verified:true,id:uid(),created:now(),voided:null}]});}
export function voidReceipt(p,rid,reason){let found=false;const receipts=p.receipts.map(r=>{if(r.id!==rid)return r;found=true;if(r.voided)throw Error('Receipt already voided.');return {...r,voided:{at:now(),reason}};});if(!found)throw Error('Receipt not found.');return validateProject({...p,receipts});}
export function acceptDelivery(p,ref,confirmed){if(!p.base?.approval||accepted(p))throw Error('No new approved revision to accept.');if(!confirmed)throw Error('Confirm actual acceptance outside the app.');return validateProject({...p,acceptances:[...p.acceptances,{revision:revision(p),at:now(),evidence:ref}]});}
export function snapshot(p){
 if(!p.base?.approval)throw Error('Client brief is available only after baseline approval.');
 const b=p.base;
 return {kind:'approved-scope',demo:p.fictional,revision:revision(p),title:b.title,goal:b.goal,deliverables:b.deliverables,acceptance:b.acceptance,exclusions:b.exclusions,reviewURL:p.reviewURL,changes:p.changes.filter(c=>c.status==='approved').map(c=>({title:c.title,details:c.details,acceptance:c.acceptance,fee:c.fee})),milestones:getMilestones(p).map(m=>({label:m.label,due:m.due,amount:m.amount})),total:totals(p).approved,deliveryAccepted:!!accepted(p)};
}
export function draftSnapshot(p){if(!p.base||p.base.approval)throw Error('Only a saved unapproved baseline can produce a draft.');const b=p.base,[a,f]=splitMoney(b.fee,b.advance);return {kind:'draft-proposal',demo:p.fictional,title:b.title,goal:b.goal,deliverables:b.deliverables,acceptance:b.acceptance,exclusions:b.exclusions,reviewURL:p.reviewURL,changes:[],milestones:[{label:'Proposed advance',due:b.advanceDue,amount:a},{label:'Proposed final',due:b.finalDue,amount:f}],total:b.fee,revision:'draft'};}
export function receiptSnapshot(p,rid){const r=p.receipts.find(x=>x.id===rid&&!x.voided);if(!r)throw Error('Only active recorded receipts can be exported.');const m=getMilestones(p).find(x=>x.id===r.milestone);return {kind:'manual-receipt',demo:p.fictional,title:p.base.title,label:m.label,amount:r.amount,date:r.received,revision:revision(p)};}
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[x]);
export function documentHTML(s){
 const e=escapeHTML, demo=s.demo?'<p class="demo">FICTIONAL DEMONSTRATION · NOT A REAL CLIENT RECORD</p>':'';
 const head=s.kind==='manual-receipt'?'Manual receipt record':s.kind==='draft-proposal'?'Draft proposal — not agreed':'Approved scope & milestones';
 const para=(h,v)=>v?'<section><h2>'+e(h)+'</h2><p>'+e(v)+'</p></section>':'';
 let body=s.kind==='manual-receipt'?para('Milestone',s.label)+para('Amount manually recorded',formatINR(s.amount))+para('Date recorded as received',s.date)+'<p>This is a private operator-entered record, not a bank confirmation or tax invoice.</p>':
 para('Project goal',s.goal)+para('Deliverables',s.deliverables)+para('Acceptance criteria',s.acceptance)+para('Excluded',s.exclusions)+(s.changes??[]).map(c=>para('Approved addition · '+c.title,c.details+'\nAcceptance: '+c.acceptance+'\nFee: '+formatINR(c.fee))).join('')+'<h2>Milestones</h2><table><thead><tr><th>Milestone</th><th>Due</th><th>INR</th></tr></thead><tbody>'+s.milestones.map(m=>'<tr><td>'+e(m.label)+'</td><td>'+e(m.due)+'</td><td>'+e(formatINR(m.amount))+'</td></tr>').join('')+'</tbody></table><h2>Total · '+e(formatINR(s.total))+'</h2>'+para('Review URL (read-only text)',s.reviewURL)+(s.kind==='approved-scope'?para('Delivery acceptance',s.deliveryAccepted?'Recorded by project owner for this revision.':'Not yet recorded for this revision.'):'<p>Draft only. Requires the client’s agreement outside ScopeKatha.</p>');
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\';"><title>'+e(head)+' · '+e(s.title)+'</title><style>body{font:15px system-ui,sans-serif;color:#22342e;background:white;max-width:800px;margin:32px auto;padding:24px;line-height:1.65}header{border-bottom:3px solid #235d4a;padding-bottom:16px}h1{line-height:1.15}h2{font-size:1.1rem;margin-top:28px}p{white-space:pre-wrap;overflow-wrap:anywhere}.demo{font-weight:bold;color:#934708}table{border-collapse:collapse;width:100%;overflow-wrap:anywhere}th,td{text-align:left;border-bottom:1px solid #ddd;padding:8px}th{background:#e9eee8}footer{border-top:1px solid #ddd;margin-top:34px;font-size:12px}@media print{body{margin:0;padding:0}section,tr{break-inside:avoid}}</style></head><body><header><strong>ScopeKatha / '+e(s.revision)+'</strong>'+demo+'<h1>'+e(head)+'</h1><p>'+e(s.title)+'</p></header>'+body+'<footer>Prepared locally. Review before sharing. No payment processing, signature service, or tax invoice.</footer></body></html>';
}
export function demoState(){
 const p=newProject('Example studio / private',true);
 const b={title:'Lotus stationery website (fictional)',goal:'A mobile-first catalogue for a fictional neighbourhood stationery shop.',deliverables:'Five responsive pages; product catalogue; enquiry form layout; handoff guide.',acceptance:'Mobile and desktop layout reviewed; visible enquiry instructions; all five pages and assets checked.',exclusions:'Domain and hosting costs; inventory tracking; payment integration.',fee:2400000,advance:70,advanceDue:'2027-01-05',finalDue:'2027-01-24'};
 let q=approveBaseline(saveBaseline(p,b),'Fictional approval reference, private',true);
 q=savePrivate(q,q.label,'Fictional internal note: do not share studio budget.','https://example.com/review');
 q=addChange(q,{title:'Regional language catalogue',details:'Add a second text version of the catalogue using approved translations.',acceptance:'Owner confirms translated labels and navigation.',fee:400000,advanceDue:'2027-01-12',finalDue:'2027-01-24'});
 q=addReceipt(q,{milestone:'base_advance',amount:1680000,received:'2027-01-05',evidence:'Fictional receipt reference'},true);
 return {schema:SCHEMA,active:q.id,projects:[q]};
}

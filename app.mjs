import * as M from './model.mjs';
const $=s=>document.querySelector(s), e=M.escapeHTML, fmt=M.formatINR;
const KEY='scopekatha.workspace.v1', SEEN='scopekatha.onboarding.v1';
const names={overview:'Overview',scope:'Brief & scope',changes:'Change requests',ledger:'Milestones & receipts',share:'Client documents'};
let state, tab='overview', dirty=false, snapshotCheck=null, dialogAction=null, installPrompt=null, stale=false, lastStored=null;
const active=()=>state.projects.find(p=>p.id===state.active);
const today=()=>new Date().toISOString().slice(0,10);
function message(t=''){ $('#status').textContent=t;}
function err(t=''){const box=$('#error');box.textContent=t;box.hidden=!t;}
function guard(){if(stale||localStorage.getItem(KEY)!==lastStored)throw Error('Another window changed the workspace. Reload to continue safely.');}
function persist(next){
 guard();const valid=M.validateState(next),raw=JSON.stringify(valid);localStorage.setItem(KEY,raw);lastStored=raw;state=valid;dirty=false;snapshotCheck=null;render();
}
function update(p,msg){persist({...state,projects:state.projects.map(old=>old.id===p.id?p:old)});message(msg);}
function download(name,mime,text){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
const fileSlug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,45).replace(/^-|-$/g,'')||'project';
const pill=(s,t='')=>'<span class="pill '+t+'">'+e(s)+'</span>';
function heading(k,title,desc,button=''){return '<div class="hero"><div><div class="eyebrow">'+e(k)+'</div><h1>'+e(title)+'</h1><p>'+e(desc)+'</p></div>'+button+'</div>';}
const btn=(label,act,cls='ghost',data='')=>'<button type="button" class="'+cls+'" data-action="'+act+'"'+(data?' data-id="'+e(data)+'"':'')+'>'+e(label)+'</button>';
const field=(label,name,val='',opts={})=>'<div class="field '+(opts.full?'full':'')+'"><label for="'+name+'">'+e(label)+'</label>'+(opts.area?'<textarea id="'+name+'" name="'+name+'" maxlength="'+(opts.max||1600)+'" '+(opts.required===false?'':'required')+'>'+e(val)+'</textarea>':'<input id="'+name+'" name="'+name+'" type="'+(opts.type||'text')+'" value="'+e(val)+'" maxlength="'+(opts.max||500)+'" '+(opts.required===false?'':'required')+(opts.type==='number'?' min="1" max="99" step="1"':'')+(opts.placeholder?' placeholder="'+e(opts.placeholder)+'"':'')+'>')+(opts.hint?'<small>'+e(opts.hint)+'</small>':'')+'</div>';
const check=(name,label)=>'<label class="field-check"><input type="checkbox" name="'+name+'" required> <span>'+e(label)+'</span></label>';
function empty(title,desc,action,label){return '<div class="empty"><h2>'+e(title)+'</h2><p>'+e(desc)+'</p>'+(action?btn(label,action,'primary'):'')+'</div>';}
function demo(p){return p.fictional?'<div class="demo"><strong>EXAMPLE ONLY</strong> Fictional client, payment and approval records. Create a blank workspace for real work.</div>':'';}
const stage=(n,done,title,desc)=>'<div class="flowstep '+(done?'done':'')+'"><div class="n">'+(done?'✓':n)+'</div><div><h3>'+e(title)+'</h3><p>'+e(desc)+'</p></div></div>';
function stateCard(p){
 const t=M.totals(p), ms=M.ledger(p), pending=p.changes.filter(c=>c.status==='pending').length, accepted=!!M.accepted(p), hasBase=!!p.base?.approval;
 const pct=t.approved?Math.round(t.received/t.approved*100):0;
 return '<div class="grid stats"><div class="stat"><span>APPROVED PROJECT VALUE</span><strong>'+fmt(t.approved)+'</strong><p>'+e(M.revision(p))+' · approved scope only</p></div><div class="stat green"><span>MANUALLY VERIFIED RECEIVED</span><strong>'+fmt(t.received)+'</strong><p>Not a payment processor or bank confirmation</p></div><div class="stat"><span>OUTSTANDING BALANCE</span><strong>'+fmt(t.outstanding)+'</strong><p>'+pct+'% of approved value recorded</p></div></div>'+
 '<div class="grid double"><article class="panel"><div class="cardtitle"><div><div class="eyebrow">Payment plan</div><h2>Milestone pulse</h2><p class="intro">The plan and actual receipt records stay separate.</p></div>'+pill(pct+'% received','light')+'</div><progress class="full-progress" max="100" value="'+pct+'" aria-label="Percent of approved value recorded">'+pct+'%</progress>'+
 (ms.length?ms.map(m=>'<div class="row"><div><h3>'+e(m.label)+'</h3><p>Due '+e(m.due)+' · '+e(m.status)+'</p></div><div class="amount">'+fmt(m.amount)+'</div></div>').join(''):'<p class="callout">Save and approve a baseline before recording milestones.</p>')+
 '<div class="buttonrow">'+btn('Open milestone ledger','goto','ghost','ledger')+'</div></article>'+
 '<article class="panel"><div class="eyebrow">Project path</div><h2>From agreement to handoff</h2><p class="intro">A clear state machine, not a pile of notes.</p><div class="workflow">'+stage(1,!!p.base,'Brief captured',p.base?'Draft saved':'Enter objective, deliverables and acceptance')+stage(2,hasBase,'Scope approved',hasBase?'Locked baseline · '+M.revision(p):'Record explicit outside approval')+stage(3,hasBase&&pending===0,'Changes reviewed',pending?pending+' pending request(s)':'No unresolved scope additions')+stage(4,accepted,'Delivery accepted',accepted?'Recorded for '+M.revision(p):'Record client acceptance for current revision')+stage(5,hasBase&&t.outstanding===0,'Balance cleared',hasBase&&t.outstanding===0?'All receipts recorded':'Review remaining milestones')+'</div><div class="buttonrow">'+(hasBase?btn('Review client documents','goto','primary','share'):btn('Prepare scope','goto','primary','scope'))+'</div></article></div>';
}
function overview(p){
 return heading('01 / studio overview',p.base?.title||'Your next website project','Keep the agreed work, review evidence, scope additions and INR milestones in one offline workspace.',btn('New workspace','new','primary'))+demo(p)+stateCard(p)+
 '<h2 class="section-title">Workspace notes</h2><article class="panel"><div class="cardtitle"><div><h2>Internal briefing shelf</h2><p class="intro">Never included in client exports.</p></div>'+pill('Private','light')+'</div><p class="cardbody">'+e(p.privateNotes||'No internal notes yet.')+'</p><div class="buttonrow">'+btn('Edit private details','private')+'</div></article>';
}
function scope(p){
 const b=p.base;
 const approved=!!b?.approval;
 let body;
 if(approved)body='<article class="panel"><div class="cardtitle"><div><div class="eyebrow">Original · locked</div><h2>'+e(b.title)+'</h2></div>'+pill('Approved v1','success')+'</div>'+[
 ['Goal',b.goal],['Deliverables',b.deliverables],['Acceptance criteria',b.acceptance],['Excluded',b.exclusions||'Not specified']
 ].map(x=>'<div class="group"><h3>'+e(x[0])+'</h3><p class="cardbody">'+e(x[1])+'</p></div>').join('')+'<div class="callout">Approved value '+fmt(b.fee)+' · '+b.advance+'/'+(100-b.advance)+' payment schedule. The original agreement is locked. Record additions separately.</div><p class="note">Private approval evidence: '+e(b.approval.evidence)+' · '+e(b.approval.at.slice(0,10))+'</p><div class="buttonrow">'+btn('Add scope change','newChange','primary')+btn('View approved brief','goto','ghost','share')+'</div></article>';
 else body='<article class="panel"><h2>Define the baseline</h2><p class="intro">Write information safe to put into a proposal. Keep names, messages, keys and other private evidence out of these public fields.</p><form id="baselineForm" class="formgrid">'+field('Public project name','title',b?.title||'',{full:true,max:100})+field('Project goal','goal',b?.goal||'',{full:true,area:true,max:800})+field('Deliverables','deliverables',b?.deliverables||'',{area:true})+field('Acceptance criteria','acceptance',b?.acceptance||'',{area:true})+field('Explicit exclusions','exclusions',b?.exclusions||'',{full:true,area:true,max:1000,required:false})+field('Fixed project fee (INR)','fee',b?String(b.fee/100):'',{placeholder:'24000',hint:'Enter rupees, no currency symbol.'})+field('Advance percentage','advance',b?.advance||70,{type:'number',hint:'Remaining percentage becomes final milestone.'})+field('Advance due date','advanceDue',b?.advanceDue||today(),{type:'date'})+field('Final due date','finalDue',b?.finalDue||'',{type:'date'})+'<div class="full buttonrow"><button type="submit" class="primary">Save baseline draft</button>'+(b?btn('Record baseline approval','approveBaseline'):'')+'</div></form></article>';
 return heading('02 / brief and scope','Agree before work starts','Original scope is locked when you record actual external approval. Additions cannot silently overwrite it.')+demo(p)+
 '<div class="grid double">'+body+'<aside class="panel"><div class="eyebrow">Review controls</div><h2>Delivery trail</h2><p class="intro">No fake client account or automated approval.</p><div class="group"><h3>Review link</h3><p class="cardbody">'+e(p.reviewURL||'Not set')+'</p><p class="note">Only a public, non-secret HTTPS URL suitable for sharing.</p><div class="buttonrow">'+btn('Edit review link','private')+'</div></div><div class="divline"></div><h3>Delivery acceptance · '+e(M.revision(p))+'</h3><p class="cardbody">'+(M.accepted(p)?'Acceptance recorded for this revision.':approved?'Not recorded for current approved revision.':'Approval needed first.')+'</p>'+(approved&&!M.accepted(p)?'<div class="buttonrow">'+btn('Record acceptance','acceptDelivery','primary')+'</div>':'')+
 (p.acceptances.length?'<h3 class="section-title">Acceptance history</h3>'+p.acceptances.map(a=>'<div class="row"><div><h3>'+e(a.revision)+'</h3><p>'+e(a.evidence)+'</p></div>'+pill(a.at.slice(0,10),'light')+'</div>').join(''):'')+'</aside></div>';
}
function changes(p){
 return heading('03 / scope changes','Scope additions, not rewrites','Each request is independently recorded, reviewed, and approved before affecting the project fee or milestones.',p.base?.approval?btn('New change request','newChange','primary'):'')+demo(p)+(!p.base?.approval?empty('Baseline approval required','Changes become available when the original scope is approved.','gotoScope','Open brief & scope'):p.changes.length?'<div class="liststack">'+p.changes.map(c=>'<article class="panel"><div class="cardtitle"><div><div class="eyebrow">Change record · '+e(c.created.slice(0,10))+'</div><h2>'+e(c.title)+'</h2></div>'+pill(c.status,c.status==='approved'?'success':c.status==='pending'?'warn':'light')+'</div><p class="cardbody">'+e(c.details)+'</p><h3 class="section-title">Acceptance</h3><p class="cardbody">'+e(c.acceptance)+'</p><div class="callout">'+fmt(c.fee)+' additional fee · advance due '+e(c.advanceDue)+' · final due '+e(c.finalDue)+'</div>'+(c.status==='pending'?'<div class="buttonrow">'+btn('Approve addition','approveChange','primary',c.id)+btn('Decline','declineChange','ghost',c.id)+'</div>':c.approval?'<p class="note">Private approval evidence: '+e(c.approval.evidence)+'</p>':'<p class="note">Not included in approved scope.</p>')+'</article>').join('')+'</div>':empty('No scope additions','Record a requested addition before starting it.','newChange','New change request'));
}
function ledgerPage(p){
 const ls=M.ledger(p),t=M.totals(p);
 return heading('04 / funds & delivery','Payment records','Record money only after you independently verify receipt. No money is transferred by this app.',ls.some(m=>m.outstanding>0)?btn('Record verified receipt','addReceipt','primary'):'')+demo(p)+
 (!ls.length?empty('No approved milestones','Approve a baseline to start its payment schedule.','gotoScope','Open brief & scope'):'<div class="grid stats"><div class="stat"><span>APPROVED</span><strong>'+fmt(t.approved)+'</strong></div><div class="stat green"><span>MANUALLY VERIFIED</span><strong>'+fmt(t.received)+'</strong></div><div class="stat"><span>REMAINING</span><strong>'+fmt(t.outstanding)+'</strong></div></div><article class="panel"><h2>Agreed milestone schedule</h2><p class="intro">Amounts are exact integer paise. Pending or declined scope changes do not alter the schedule.</p>'+ls.map(m=>'<div class="row"><div><h3>'+e(m.label)+'</h3><p>'+e(m.due)+' · Recorded '+fmt(m.received)+' / Remaining '+fmt(m.outstanding)+'</p></div><div class="rowactions">'+pill(m.status,m.status==='Received'?'success':'light')+(m.outstanding>0?btn('Record','addReceipt','small ghost',m.id):'')+'</div></div>').join('')+'</article>')+
 '<article class="panel receipt-list"><h2>Manual receipt history</h2><p class="intro">Corrections preserve original entries; voided receipts do not count toward collected value.</p>'+(!p.receipts.length?'<p class="note">No receipt records.</p>':p.receipts.map(r=>'<div class="row"><div><h3>'+fmt(r.amount)+' · '+e(r.received)+'</h3><p>'+e(ls.find(m=>m.id===r.milestone)?.label||r.milestone)+' · Private reference: '+e(r.evidence)+'</p>'+(r.voided?'<p>Voided: '+e(r.voided.reason)+'</p>':'')+'</div><div class="rowactions">'+pill(r.voided?'Voided':'Manually verified',r.voided?'warn':'success')+(!r.voided?btn('Receipt record','receiptDoc','small ghost',r.id)+btn('Void record','voidReceipt','small danger',r.id):'')+'</div></div>').join(''))+'</article>';
}
function docPreview(s){
 const h=(title,v)=>v?'<h3>'+e(title)+'</h3><p>'+e(v)+'</p>':'';
 return '<div class="client-doc"><div class="eyebrow">ScopeKatha · '+e(s.revision)+'</div>'+ (s.demo?'<div class="demo">FICTIONAL DEMO ONLY</div>':'')+'<h1>'+e(s.title)+'</h1><p class="muted">'+e(s.kind==='approved-scope'?'Approved scope and milestones':'Draft proposal — not agreed')+'</p>'+
 h('Goal',s.goal)+h('Deliverables',s.deliverables)+h('Acceptance criteria',s.acceptance)+h('Excluded',s.exclusions)+(s.changes||[]).map(c=>h('Approved addition · '+c.title,c.details+'\nAcceptance: '+c.acceptance+'\nFee: '+fmt(c.fee))).join('')+
 '<h3>Milestones</h3><table><thead><tr><th>Milestone</th><th>Due</th><th>Amount</th></tr></thead><tbody>'+s.milestones.map(m=>'<tr><td>'+e(m.label)+'</td><td>'+e(m.due)+'</td><td>'+fmt(m.amount)+'</td></tr>').join('')+'</tbody></table><h2>Total: '+fmt(s.total)+'</h2>'+h('Review URL (text only)',s.reviewURL)+(s.kind==='approved-scope'?h('Delivery acceptance',s.deliveryAccepted?'Recorded by operator for this revision.':'Not yet recorded for this revision.'):'')+'</div>';
}
function share(p){
 const approved=!!p.base?.approval;
 const s=p.base?(approved?M.snapshot(p):M.draftSnapshot(p)):null;
 return heading('05 / client documents','Share only the agreement','Preview the exact export locally. No public share links, account sign-in or messages are created.')+demo(p)+(!s?empty('Save a baseline first','A document will be available from the saved scope.','gotoScope','Open brief & scope'):'<div class="grid double"><div>'+docPreview(s)+'</div><aside class="panel"><div class="eyebrow">Export control</div><h2>'+e(approved?'Approved scope export':'Draft proposal')+'</h2><p class="intro">'+e(approved?'Only approved baseline, approved additions, milestone terms and explicitly public review URL are exported.':'Not an agreed scope. This is a clearly labeled proposal draft for your private review; no client-approved document exists yet.')+'</p><div class="callout">Private workspace name, private notes, approval references, receipt references and pending/declined changes are excluded. Public fields may still contain any text you entered; review them for confidential information.</div><form id="shareForm">'+check('confirmed', 'I reviewed the exact preview, including the URL, and understand this creates a local file only.')+'<button class="primary" type="submit">Download '+(approved?'client brief':'draft proposal')+' (.html)</button></form><p class="note">Open the downloaded document in your browser to print/save as PDF. No tax invoice, e-signature, or payment confirmation.</p></aside></div>');
}
function render(){
 const p=active();
 $('#projects').innerHTML=state.projects.map(x=>'<option value="'+e(x.id)+'" '+(x.id===state.active?'selected':'')+'>'+e(x.label)+(x.fictional?' (demo)':'')+'</option>').join('');
 $('#crumb').textContent=names[tab];document.querySelectorAll('[data-tab]').forEach(b=>{if(b.dataset.tab===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('#view').innerHTML=p?(tab==='overview'?overview(p):tab==='scope'?scope(p):tab==='changes'?changes(p):tab==='ledger'?ledgerPage(p):share(p)):heading('Welcome','A clear desk for your next project','Work through brief, approval, changes, payment records and a safe export.')+empty('Create a blank workspace','Everything is stored only in this browser.','new','Create workspace')+'<div class="buttonrow">'+btn('Load fictional example','loadDemo')+'</div>';
 snapshotCheck=(p&&p.base&&tab==='share')?JSON.stringify(p.base.approval?M.snapshot(p):M.draftSnapshot(p)):null;
}
function go(next){if(!names[next])return;if(dirty&&!confirm('Discard unsaved draft edits?'))return;dirty=false;tab=next;err();message();render();window.scrollTo(0,0);}
function dialog(title,description,content,submitLabel,action){
 $('#dialogContent').innerHTML='<h2 id="dialogHeading">'+e(title)+'</h2><p>'+e(description)+'</p><div id="dialogError" class="dialog-error" hidden role="alert"></div>'+content;$('#dialogSubmit').textContent=submitLabel;dialogAction=action;$('#dialog').showModal();
}
const values=form=>Object.fromEntries(new FormData(form).entries());
function newDialog(){dialog('New workspace','Create a blank project. Existing workspaces are preserved.',field('Private workspace label','label','',{max:100,hint:'Not included in exported documents.'}),'Create',v=>{const p=M.newProject(v.label);tab='scope';persist({...state,active:p.id,projects:[...state.projects,p]});message('Blank workspace created.');});}
function privateDialog(){const p=active();dialog('Workspace details','Private notes are local plaintext, not an encrypted vault. Avoid credentials or sensitive client material.', '<div class="formgrid">'+field('Private workspace name','label',p.label,{full:true,max:100})+field('Private notes','privateNotes',p.privateNotes,{full:true,area:true,max:4000,required:false})+field('Public review URL','reviewURL',p.reviewURL,{full:true,max:500,required:false,hint:'Optional; public HTTPS, no credentials, query or fragment. Included in client document.'})+'</div>','Save details',v=>update(M.savePrivate(p,v.label,v.privateNotes,v.reviewURL),'Workspace details saved.'));}
function approvalDialog(p,c){
 dialog(c?'Approve scope addition':'Lock baseline','Only record genuine outside approval. This is not a client signature. '+(c?'The addition creates its own agreed milestones.':'Once approved, use change requests instead of modifying the original scope.'),field('Private approval evidence reference','reference','',{max:500,hint:'Short reference to the actual written approval, not full message contents.'})+check('confirmed','I confirm the client actually approved this scope outside ScopeKatha.'),'Record approval',v=>update(c?M.resolveChange(p,c.id,'approved',v.reference,!!v.confirmed):M.approveBaseline(p,v.reference,!!v.confirmed),'Approval recorded; current scope is '+(c?'updated.':'locked.')));
}
function changeDialog(p){dialog('New scope addition','Start with a pending request; no fee changes until approval is confirmed.','<div class="formgrid">'+field('Change title','title','',{full:true,max:100})+field('Scope addition','details','',{full:true,area:true,max:1000})+field('Acceptance criteria','acceptance','',{full:true,area:true,max:1000})+field('Additional fee (INR)','fee','0',{hint:'Enter 0 for an agreed no-fee addition.'})+field('Advance due','advanceDue',today(),{type:'date'})+field('Final due','finalDue',p.base.finalDue,{type:'date'})+'</div>','Save as pending',v=>{tab='changes';update(M.addChange(p,{...v,fee:M.parseINR(v.fee,true)}),'Pending change added; approved value unchanged.');});}
function receiptDialog(p,mid){const ls=M.ledger(p).filter(m=>m.outstanding>0);if(!ls.length)throw Error('No outstanding milestones.');dialog('Record verified receipt','Use only actual external payment evidence. This app does not connect to banks or UPI.', '<div class="field"><label for="milestone">Approved milestone</label><select id="milestone" name="milestone" required>'+ls.map(m=>'<option value="'+e(m.id)+'" '+(m.id===mid?'selected':'')+'>'+e(m.label)+' · '+fmt(m.outstanding)+' remaining</option>').join('')+'</select></div><div class="formgrid">'+field('Amount received (INR)','amount','',{placeholder:'1000'})+field('Date received','received',today(),{type:'date'})+field('Private receipt evidence reference','evidence','',{full:true,max:500,hint:'A short internal reference. Not shared in receipt documents.'})+'</div>'+check('confirmed','I independently verified this money was actually received.'),'Record receipt',v=>{tab='ledger';update(M.addReceipt(p,{...v,amount:M.parseINR(v.amount)},!!v.confirmed),'Manual receipt recorded.');});}
function helpDialog(){
 dialog('Work agreed. Work delivered.','A local-first workspace for independent web creators.', '<div class="workflow">'+stage(1,false,'Set scope','Create a blank project, draft deliverables and criteria.')+stage(2,false,'Record external approval','Lock the baseline and agree changes in writing.')+stage(3,false,'Track verified payments','Only independently received money belongs in the ledger.')+stage(4,false,'Share an approved document','Review sanitized public fields and download a file.')+'</div><div class="callout warning">Local browser storage is not encrypted, synchronized or a secure client portal. Back up regularly. Private backups contain all private fields and must never be sent to clients.</div><div class="buttonrow">'+btn('Export private backup','backup')+btn('Import private backup','import')+btn('Load fictional example','loadDemo')+'</div><p class="note">Install from your browser menu (Add to Home Screen / Install). After the first full online visit, cached app assets support offline work. Physical-device installation not verified.</p>','Done',()=>{});$('#dialogCancel').hidden=true;
}
function doAction(a,ident){
 const p=active();err();message();
 if(a==='goto')return go(ident);
 if(a==='gotoScope')return go('scope');
 if(a==='new')return newDialog();
 if(a==='loadDemo'){
  const d=M.demoState(),dp=d.projects[0];
  if(state.projects.some(x=>x.fictional)){throw Error('Example workspace already exists. Choose it in the workspace selector.');}
  tab='overview';persist({...state,active:dp.id,projects:[...state.projects,dp]});if($('#dialog').open)$('#dialog').close();message('Fictional example loaded.');return;
 }
 if(a==='backup'){download('scopekatha-private-backup.json','application/json',JSON.stringify(state,null,2));message('Private backup downloaded. Do not send it to a client.');return;}
 if(a==='import'){$('#importFile').value='';$('#importFile').click();return;}
 if(!p)throw Error('Choose a workspace first.');
 if(a==='private'){if(dirty)throw Error('Save the current baseline draft before editing workspace details.');return privateDialog();}
 if(a==='approveBaseline'){
 if(dirty)throw Error('Save the edited draft before recording approval.');
 return approvalDialog(p,null);
 }
 if(a==='newChange')return changeDialog(p);
 if(a==='approveChange'){const c=p.changes.find(x=>x.id===ident);if(!c)throw Error('Change not found.');return approvalDialog(p,c);}
 if(a==='declineChange')return dialog('Decline this change?','The original request stays visible, but is not included in the agreement.',check('confirmed','Confirm decline for this pending request.'),'Decline',v=>{if(!v.confirmed)throw Error('Confirmation required.');update(M.resolveChange(p,ident,'declined','',false),'Change declined; approved scope unchanged.');});
 if(a==='acceptDelivery')return dialog('Record delivery acceptance','Record actual outside acceptance for '+M.revision(p)+'. Any later approved addition requires new acceptance.',field('Private acceptance evidence reference','reference','',{max:500})+check('confirmed','I confirm this revision was accepted outside ScopeKatha.'),'Record acceptance',v=>update(M.acceptDelivery(p,v.reference,!!v.confirmed),'Delivery acceptance recorded.'));
 if(a==='addReceipt')return receiptDialog(p,ident);
 if(a==='voidReceipt')return dialog('Correct a receipt record','Voiding an entry is preserved in history and restores the outstanding amount.',field('Correction reason','reason','',{area:true,max:500})+check('confirmed','I confirm this record should no longer count as received.'),'Void record',v=>{if(!v.confirmed)throw Error('Confirmation required.');update(M.voidReceipt(p,ident,v.reason),'Receipt voided; balance recalculated.');});
 if(a==='receiptDoc')return dialog('Export receipt-style record','The document shows project name, milestone, amount and date only. It is not proof of bank payment or tax invoice.',check('confirmed','I reviewed this manually recorded receipt and intend to export it.'),'Download record',v=>{guard();if(!v.confirmed)throw Error('Confirmation required.');const s=M.receiptSnapshot(active(),ident);download('scopekatha-receipt-'+fileSlug(s.title)+'.html','text/html',M.documentHTML(s));message('Receipt-style record downloaded.');});
}
$('#nav').addEventListener('click',ev=>{const b=ev.target.closest('[data-tab]');if(b)go(b.dataset.tab);});
$('.brand').addEventListener('click',ev=>{ev.preventDefault();go('overview');});
$('#projects').addEventListener('change',ev=>{const next=ev.target.value;if(dirty&&!confirm('Discard unsaved draft edits?')){ev.target.value=state.active;return;}try{tab='overview';persist({...state,active:next});err();message();}catch(x){err(x.message);ev.target.value=state.active;}});
$('#newProject').addEventListener('click',()=>{err();if(dirty&&!confirm('Discard unsaved draft edits?'))return;newDialog();});
$('#help').addEventListener('click',()=>helpDialog());
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-action]');if(!b)return;try{doAction(b.dataset.action,b.dataset.id);}catch(x){if($('#dialog').open){$('#dialogError').textContent=x.message;$('#dialogError').hidden=false;}else err(x.message);}});
$('#view').addEventListener('input',ev=>{if(ev.target.closest('#baselineForm'))dirty=true;});
$('#view').addEventListener('submit',ev=>{
 ev.preventDefault();err();try{const p=active(),v=values(ev.target);
 if(ev.target.id==='baselineForm'){update(M.saveBaseline(p,{...v,fee:M.parseINR(v.fee),advance:Number(v.advance)}),'Baseline draft saved.');}
 else if(ev.target.id==='shareForm'){
  guard();const s=p.base.approval?M.snapshot(p):M.draftSnapshot(p);if(!v.confirmed||snapshotCheck!==JSON.stringify(s))throw Error('Preview changed. Review the current version first.');
  download('scopekatha-'+(p.base.approval?'approved-':'draft-')+fileSlug(s.title)+'.html','text/html',M.documentHTML(s));message('Local document downloaded. Review before sharing.');
 }
 }catch(x){err(x.message);}
});
$('#dialogForm').addEventListener('submit',ev=>{ev.preventDefault();const box=$('#dialogError');box.hidden=true;try{dialogAction?.(values(ev.target));if($('#dialog').open)$('#dialog').close();}catch(x){box.textContent=x.message;box.hidden=false;}});
$('#dialogCancel').addEventListener('click',()=>$('#dialog').close());
$('#dialog').addEventListener('close',()=>{$('#dialogCancel').hidden=false;dialogAction=null;});
$('#importFile').addEventListener('change',async ev=>{
 const f=ev.target.files[0];if(!f)return;
 try{
  if(f.size>2_000_000)throw Error('Backup exceeds the 2 MB limit.');
  const next=M.validateState(JSON.parse(await f.text()));
  guard();
  if($('#dialog').open)$('#dialog').close();
  dialog('Import private backup','This will replace the current local workspace collection with '+next.projects.length+' validated project(s). Export a private backup first if you want to keep the current version.',check('confirmed','I intentionally want to replace the local workspace collection.'),'Import backup',v=>{if(!v.confirmed)throw Error('Confirmation required.');tab='overview';persist(next);message('Validated backup imported.');});
 }catch(x){err('Import rejected: '+x.message);if($('#dialog').open)$('#dialog').close();}
});
window.addEventListener('storage',ev=>{if(ev.key===KEY){stale=true;err('Another window changed the workspace. Reload before saving or exporting.');}});
window.addEventListener('beforeunload',ev=>{if(dirty){ev.preventDefault();ev.returnValue='';}});
function net(){const n=$('#network');n.textContent=navigator.onLine?'Local / online':'Local / offline';}
window.addEventListener('online',net);window.addEventListener('offline',net);
window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev;});
$('#install').addEventListener('click',async()=>{if(installPrompt){try{await installPrompt.prompt();installPrompt=null;}catch{helpDialog();}}else helpDialog();});
function boot(){
 try{
  lastStored=localStorage.getItem(KEY);
  if(lastStored===null){state=M.demoState();const raw=JSON.stringify(state);localStorage.setItem(KEY,raw);lastStored=raw;}
  else state=M.validateState(JSON.parse(lastStored));
 }catch(x){
  // Do not overwrite a malformed existing backup.
  state={schema:M.SCHEMA,active:null,projects:[]};stale=true;err('Stored workspace could not be read. Existing data is preserved; export from browser storage or use a fresh profile. '+x.message);
 }
 net();render();$('#loading').hidden=true;$('#shell').hidden=false;
 try{if(!localStorage.getItem(SEEN)&&!stale){localStorage.setItem(SEEN,'yes');helpDialog();}}catch{}
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{message('Offline caching unavailable here; online local editing still works.');});
}
boot();

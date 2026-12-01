export class PhoneChat{
 constructor({post,session,toast,onSessions}){Object.assign(this,{post,session,toast,onSessions});this.data={messages:[],sessions:[],presence:[]};this.recipient=null;this.pending=null;this.history=[];this.seen=new Set();this.initialized=false;this.offset=0;this.build();}
 element(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
 build(){this.button=this.element('button','Chat · 0');this.button.id='privateChat';document.querySelector('.top-actions').prepend(this.button);this.button.onclick=()=>{this.phone.show();this.render()};this.phone=this.element('dialog',null,'phone');this.phone.id='phoneChat';const island=this.element('div',null,'island');island.setAttribute('aria-hidden','true');const header=this.element('header');this.back=this.element('button','‹ People');this.back.onclick=()=>{this.recipient=null;this.group=null;this.render()};this.title=this.element('strong','Private messages');const close=this.element('button','×');close.setAttribute('aria-label','Close messages');close.onclick=()=>this.phone.close();const minimize=this.element('button','−');minimize.setAttribute('aria-label','Minimize messenger');minimize.onclick=()=>this.phone.close();const expand=this.element('button','↗');expand.setAttribute('aria-label','Expand messenger');expand.onclick=()=>this.phone.classList.toggle('expanded');header.append(this.back,this.title,minimize,expand,close);this.status=this.element('p',null,'phone-status');this.search=this.element('input');this.search.type='search';this.search.placeholder='Search employees';this.search.setAttribute('aria-label','Search employees');this.search.oninput=()=>this.renderList();this.content=this.element('div',null,'phone-content');this.form=this.element('form',null,'phone-compose');this.input=this.element('textarea');this.input.placeholder='Message';this.input.maxLength=4000;this.input.rows=2;this.input.setAttribute('aria-label','Private message');this.send=this.element('button','Send');this.send.type='submit';this.form.append(this.input,this.send);this.form.onsubmit=e=>{e.preventDefault();this.sendMessage()};this.phone.append(island,header,this.status,this.search,this.content,this.form);document.body.append(this.phone);this.notice=this.element('button',null,'message-notice');this.notice.hidden=true;document.body.append(this.notice);}
 people(){
  const session=this.session();
  const rows=session.employeeDirectory?.rows||(session.avatarProfiles?.rows||[])
    .map(p=>({...p,...(session.people||[]).find(x=>x.email===p.email)}));
  return rows.filter(p=>p.user_id&&p.user_id!==session.userId);
 }
 name(id){return this.people().find(p=>p.user_id===id)?.name||this.people().find(p=>p.user_id===id)?.email||'Employee';}
 update(data){const prior=this.data;this.data=data;if(data.state!=='ready'){this.status.textContent=data.error||'Open from an authenticated KeySuite session to use private messages.';this.send.disabled=true;this.button.textContent='Chat · unavailable';return}
 this.button.textContent='Chat · '+((data.unread||0)+(data.groupCounts||[]).reduce((n,g)=>n+Number(g.unread),0));this.send.disabled=Boolean(this.pending);
 for(const message of data.messages||[]){if(message.recipient_id===this.session().userId&&!message.read_at&&!this.seen.has(message.id)){if(this.initialized){this.notice.textContent='New private message from '+this.name(message.sender_id);this.notice.hidden=false;this.notice.onclick=()=>{this.open(message.sender_id);this.notice.hidden=true}}this.seen.add(message.id)}}
 this.initialized=true;this.onSessions(data.sessions||[]);if(this.phone.open&&!this.editing)this.render();
 const invitation=(data.sessions||[]).find(s=>s.participants?.some(p=>p.user_id===this.session().userId&&p.status==='invited'));
 if(invitation&&!document.getElementById('leisureInvitation')){const d=this.element('dialog');d.id='leisureInvitation';d.className='action-dialog';const h=this.element('h2','Leisure invitation'),p=this.element('p',this.name(invitation.host_id)+' invites you to '+invitation.activity);h.tabIndex=-1;h.autofocus=true;d.append(h,p);for(const [action,label] of [['accept','Join'],['decline','Decline']]){const b=this.element('button',label);b.onclick=()=>{this.post({type:'KEYHQ_SOCIAL',action,id:invitation.id,requestId:crypto.randomUUID()});d.close();d.remove()};d.append(b)}const later=this.element('button','Later');later.className='dialog-close';later.onclick=()=>{d.close();d.remove()};d.append(later);document.body.append(d);d.showModal();}
 }
 open(id){this.editing=false;this.group=null;this.recipient=id;this.history=[];this.offset=0;this.input.value='';this.pending=null;this.post({type:'KEYHQ_SOCIAL',action:'history',recipient:id,offset:0,requestId:crypto.randomUUID()});if(!this.phone.open)this.phone.show();this.render();}
 render(){if(this.group)return this.renderGroup();const ready=this.data.state==='ready';this.back.hidden=!this.recipient;this.search.hidden=!!this.recipient;this.form.hidden=!this.recipient;this.send.disabled=!ready||Boolean(this.pending);this.content.replaceChildren();if(!this.recipient){this.title.textContent='Private messages';this.status.textContent=ready?'Only you and your colleague can read your conversation.':this.data.error||'Sign in through KeySuite to use private messages.';this.renderList();return}
 this.title.textContent=this.name(this.recipient);this.status.textContent=ready?((this.data.presence||[]).some(p=>p.user_id===this.recipient)?'Online':'Offline · messages will be stored'):this.data.error||'Connection unavailable';
 const older=this.element('button','Load earlier messages');older.onclick=()=>this.post({type:'KEYHQ_SOCIAL',action:'history',recipient:this.recipient,offset:this.offset,requestId:crypto.randomUUID()});this.content.append(older);
 const messages=new Map([...this.history,...this.data.messages||[]].filter(m=>(m.sender_id===this.recipient&&m.recipient_id===this.session().userId)||(m.recipient_id===this.recipient&&m.sender_id===this.session().userId)).map(m=>[m.id,m]));
 for(const m of [...messages.values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))){const mine=m.sender_id===this.session().userId,bubble=this.element('div',null,'bubble '+(mine?'outgoing':'incoming'));bubble.append(this.element('p',m.body));const timestamp=new Date(m.created_at).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});bubble.append(this.element('small',timestamp+(mine?(m.read_at?' · Read':' · Sent'):'')));this.content.append(bubble)}
 this.content.scrollTop=this.content.scrollHeight;
 if(ready&&[...messages.values()].some(m=>m.recipient_id===this.session().userId&&!m.read_at)&&!this.reading){this.reading=true;this.post({type:'KEYHQ_SOCIAL',action:'read',recipient:this.recipient,requestId:crypto.randomUUID()})}
 }
 renderList(){
  if(this.recipient)return;
  this.content.replaceChildren();
  const directory=this.session().employeeDirectory;
  const people=this.people();
  const newGroup=this.element('button','+ New group');
  newGroup.disabled=!this.data.groupsReady||(directory&&directory.state!=='ready')||!people.length;
  newGroup.onclick=()=>this.editGroup();
  this.content.append(newGroup);
  if(this.data.groupError)this.content.append(this.element('p',this.data.groupError));
  for(const group of this.data.groups||[]){
   const unread=this.data.groupCounts?.find(x=>x.id===group.id)?.unread||0;
   const button=this.element('button',group.name+(unread?' · '+unread+' unread':''),'chat-person');
   button.onclick=()=>this.openGroup(group.id);
   this.content.append(button);
  }
  const term=this.search.value.trim().toLowerCase();
  const matching=people.filter(person=>(person.name||person.email).toLowerCase().includes(term));
  if(directory?.state==='loading'||directory?.state==='error'||!matching.length){
   const message=directory?.state==='loading'?'Loading employees…':directory?.state==='error'
     ?'Employee directory could not be loaded. Reopen Private Messages to retry.'
     :people.length?'No employees match your search.':'No eligible colleagues are available.';
   const status=this.element('p',message);
   status.setAttribute('role','status');
   this.content.append(status);
   return;
  }
  for(const person of matching){
   const name=person.name||person.email;
   const button=this.element('button',null,'chat-person');
   const unread=(this.data.messages||[]).filter(m=>m.sender_id===person.user_id&&m.recipient_id===this.session().userId&&!m.read_at).length;
   const online=(this.data.presence||[]).some(row=>row.user_id===person.user_id);
   button.append(this.element('span',name.slice(0,1),'chat-avatar'),this.element('strong',name),
     this.element('small',unread?unread+' unread':online?'Online':'Offline'));
   button.onclick=()=>this.open(person.user_id);
   this.content.append(button);
  }
 }
 sendMessage(){if(this.group)return this.sendGroup();if(!this.recipient||this.data.state!=='ready')return;const body=this.input.value.trim();if(!body)return;const nonce=this.retry?.body===body&&this.retry?.recipient===this.recipient?this.retry.nonce:crypto.randomUUID();this.pending=nonce;this.retry={body,recipient:this.recipient,nonce};this.send.disabled=true;this.post({type:'KEYHQ_SOCIAL',action:'send',recipient:this.recipient,body,nonce,requestId:nonce});}
 result(data){
 if(data.action==='group-history'&&data.ok&&data.id===this.group){this.history.push(...data.result||[]);this.offset=this.history.length;this.renderGroup()}
 if(data.action==='group-create'&&data.ok){this.openGroup(data.result)}
 if(data.action==='group-send'&&data.requestId===this.pending){this.pending=null;if(data.ok){this.input.value='';this.retry=null}else this.status.textContent=data.error;this.send.disabled=false;}
 if(data.action==='group-read')this.groupReading=false;
if(data.action==='read')this.reading=false;if(data.action==='send'&&data.requestId===this.pending){this.pending=null;this.send.disabled=false;if(data.ok){this.input.value='';this.retry=null}else this.status.textContent=data.error;}if(data.action==='history'&&data.ok&&data.recipient===this.recipient){this.history.push(...data.result||[]);this.offset=this.history.length;this.render()}if(!data.ok)this.toast(data.error||'Request failed.');}
 openGroup(id){this.editing=false;this.group=id;this.recipient=null;this.history=[];this.offset=0;this.pending=null;this.post({type:'KEYHQ_SOCIAL',action:'group-history',id,offset:0,requestId:crypto.randomUUID()});if(!this.phone.open)this.phone.show();this.renderGroup();}
 renderGroup(){
 const g=this.data.groups?.find(g=>g.id===this.group);this.back.hidden=false;this.search.hidden=true;this.content.replaceChildren();this.form.hidden=!g;this.send.disabled=!g||!!this.pending;
 if(!g){this.title.textContent='Group unavailable';this.status.textContent='Refreshing, or your membership has ended.';return}
 this.title.textContent=g.name;this.status.textContent=g.members.length+' members · private group';
 const manage=this.element('button','Group members');manage.onclick=()=>this.editGroup(g);this.content.append(manage);
 const older=this.element('button','Load earlier messages');older.onclick=()=>this.post({type:'KEYHQ_SOCIAL',action:'group-history',id:g.id,offset:this.offset,requestId:crypto.randomUUID()});this.content.append(older);
 const messages=[...new Map([...this.history,...this.data.groupMessages||[]].filter(m=>m.conversation_id===g.id).map(m=>[m.id,m])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
 for(const m of messages){const mine=m.sender_id===this.session().userId,b=this.element('div',null,'bubble '+(mine?'outgoing':'incoming'));b.append(this.element('small',mine?'You':this.name(m.sender_id)),this.element('p',m.body));const read=g.members.filter(p=>p.user_id!==m.sender_id&&p.last_read_at&&p.last_read_at>=m.created_at).length;b.append(this.element('small',new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+(mine?' · Read by '+read:'')));this.content.append(b)}
 this.content.scrollTop=this.content.scrollHeight;
 if(!this.groupReading&&Number(this.data.groupCounts?.find(c=>c.id===g.id)?.unread)>0){this.groupReading=true;this.post({type:'KEYHQ_SOCIAL',action:'group-read',id:g.id,requestId:crypto.randomUUID()})}
 }
 sendGroup(){const body=this.input.value.trim();if(!body||!this.data.groupsReady||this.pending)return;const nonce=this.retry?.body===body&&this.retry?.group===this.group?this.retry.nonce:crypto.randomUUID();this.pending=nonce;this.retry={body,group:this.group,nonce};this.send.disabled=true;this.post({type:'KEYHQ_SOCIAL',action:'group-send',id:this.group,body,nonce,requestId:nonce})}
 editGroup(g){
 this.editing=true;this.content.replaceChildren();this.form.hidden=true;this.search.hidden=true;this.back.hidden=false;this.back.onclick=()=>{this.editing=false;this.back.onclick=()=>{this.group=null;this.recipient=null;this.render()};this.render()};
 const admin=!g||g.owner_id===this.session().userId,name=this.element('input');name.value=g?.name||'';name.placeholder='Group name';name.maxLength=80;name.disabled=!admin;this.content.append(name);
 const chosen=[];for(const p of this.people()){const member=g?.members.some(m=>m.user_id===p.user_id),label=this.element('label',null,'chat-person');label.append(this.element('span',p.name||p.email));if(!g){const box=this.element('input');box.type='checkbox';box.onchange=()=>{if(box.checked)chosen.push(p.user_id);else chosen.splice(chosen.indexOf(p.user_id),1)};label.append(box)}else if(admin){const button=this.element('button',member?'Remove':'Add');button.onclick=()=>{this.post({type:'KEYHQ_SOCIAL',action:member?'group-remove':'group-add',id:g.id,userId:p.user_id,requestId:crypto.randomUUID()});this.renderGroup()};label.append(button)}else label.append(this.element('small',member?'Member':''));this.content.append(label)}
 if(admin){const save=this.element('button',g?'Rename group':'Create group');save.onclick=()=>{if(!name.value.trim()){this.toast('Enter a group name.');return}this.editing=false;this.post({type:'KEYHQ_SOCIAL',action:g?'group-rename':'group-create',id:g?.id,name:name.value.trim(),users:chosen,requestId:crypto.randomUUID()});this.render()};this.content.append(save)}else{const leave=this.element('button','Leave group');leave.onclick=()=>{this.post({type:'KEYHQ_SOCIAL',action:'group-leave',id:g.id,requestId:crypto.randomUUID()});this.group=null;this.render()};this.content.append(leave)}
 }
 clear(){this.editing=false;this.group=null;this.data={messages:[],sessions:[],presence:[]};this.recipient=null;this.history=[];this.pending=null;this.retry=null;this.seen.clear();this.initialized=false;this.phone.close();this.content.replaceChildren();this.input.value='';this.button.textContent='Chat · unavailable';this.notice.hidden=true;document.getElementById('leisureInvitation')?.remove();}
}

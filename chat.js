function setupTableChat({anchor,sendMessage,preview=false}){
 const button=document.createElement('button')
 button.id='chatToggle'
 button.type='button'
 button.setAttribute('aria-controls','chatPanel')
 button.setAttribute('aria-expanded','false')
 button.setAttribute('aria-label','Table chat')
 button.title='Table chat'
 button.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9l-6 4v-4a3 3 0 0 1-2-3V6a3 3 0 0 1 3-3Z"/><path d="M7 9h10M7 13h7"/></svg><span>Chat</span><b hidden></b>'
 anchor.after(button)
 const panel=document.createElement('aside')
 panel.id='chatPanel'
 panel.hidden=true
 panel.setAttribute('aria-label','Table chat')
 panel.innerHTML=`<div class="chatTop"><div><strong>Table chat</strong><small></small></div><button aria-label="Close chat" type="button">×</button></div>
 <div id="chatLog" role="log" aria-label="Messages" aria-live="polite"><p>Start the conversation</p></div>
 <div class="quick"></div>
 <form id="compose"><input aria-label="Message" placeholder="Write a message…" maxlength="240" autocomplete="off" dir="auto"><button type="submit" disabled>Send</button></form>
 <small id="chatNote" role="status"></small>`
 document.body.append(panel)
 const q=sel=>panel.querySelector(sel),feed=q('#chatLog'),form=q('form'),input=q('input'),submit=q('form button'),note=q('#chatNote'),badge=button.querySelector('b')
 let unread=0,cursor=0,busy=false
 function visible(enabled,practice=false){
  button.hidden=!enabled
  q('.chatTop small').textContent=preview?'Local preview · simulated replies':practice?'Practice · only you are here':'Everyone at this table can read this.'
  if(!enabled){close(false);feed.replaceChildren();input.value='';cursor=0;unread=0;mark()}
 }
 function mark(){
  badge.hidden=!unread
  badge.textContent=unread>9?'9+':String(unread)
  button.setAttribute('aria-label','Table chat'+(unread?', '+unread+' unread':''))
 }
 function open(){
  panel.hidden=false
  button.setAttribute('aria-expanded','true')
  unread=0;mark()
  feed.scrollTop=feed.scrollHeight
  input.focus({preventScroll:true})
 }
 function close(restore=true){
  panel.hidden=true
  button.setAttribute('aria-expanded','false')
  if(restore)button.focus({preventScroll:true})
 }
 function receive(batch){
  const stick=feed.scrollHeight-feed.scrollTop-feed.clientHeight<40
  for(const m of batch||[]){
   if(m.seq<=cursor)continue
   cursor=m.seq
   feed.querySelector('p')?.remove()
   const row=document.createElement('div'),who=document.createElement('small'),bubble=document.createElement('div')
   row.className=m.mine?'chatLine mineChat':'chatLine'
   who.textContent=(m.mine?'You':m.name)+' · '+new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
   bubble.dir='auto'
   bubble.textContent=m.text
   row.append(who,bubble);feed.append(row)
   if(feed.childElementCount>40)feed.firstElementChild.remove()
   if(!m.mine&&panel.hidden)unread++
   if(stick||m.mine)feed.scrollTop=feed.scrollHeight
  }
  mark()
 }
 function refresh(){
  submit.disabled=busy||!input.value.trim()
  q('.quick').querySelectorAll('button').forEach(b=>b.disabled=busy)
  note.textContent=input.value.length>=210?input.value.length+' / 240':''
 }
 async function send(text,typed){
  if(busy||!text.trim())return
  busy=true;refresh()
  const original=input.value
  let ok=false
  try{ok=await sendMessage(text.trim())}catch{}
  busy=false
  if(ok&&typed&&input.value===original)input.value=''
  refresh()
  if(!ok)note.textContent='Delivery unconfirmed. Check the chat before retrying.'
 }
 for(const text of ['Nice one!','Well played!','😂','👏']){
  const b=document.createElement('button')
  b.type='button';b.textContent=text;b.onclick=()=>send(text,false)
  q('.quick').append(b)
 }
 input.oninput=refresh
 form.onsubmit=e=>{e.preventDefault();send(input.value,true)}
 button.onclick=()=>panel.hidden?open():close()
 q('.chatTop button').onclick=()=>close()
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))close(false)
 })
 document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){e.preventDefault();close()}})
 visible(preview)
 return {receive,visible,close,get cursor(){return cursor}}
}

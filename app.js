const $=q=>document.querySelector(q),main=$('main'),d=$('dialog')
let s,busy=false,timer,old='',offline=false
const suits='♠♥♣♦',rank='A2345689TJQK',six=g=>Array.from({length:6},(_,i)=>6*g+i)
const card=c=>rank[c%12].replace('T','10')+suits[c/12|0],group=c=>Math.floor(c/6)
const setName=g=>suits[g>>1]+(g%2?' 8–K':' A–6')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const color=i=>i%2?'blue':'gold',team=i=>i%2?'Blue':'Gold'
const tile=(c,attr)=>`<${attr?'button':'div'} class="card ${(c/12|0)%2?'red':''}" ${attr||''} data-card="${c}" aria-label="${card(c)}"><b>${card(c).slice(0,-1)}</b><span aria-hidden=true>${suits[c/12|0]}</span></${attr?'button':'div'}>`
let endsAt=0
function timerSettings(){
 const label=n=>n?n+' seconds':'Off'
 return `<div class=timerSettings>${s.i===0?`<label>Turn timer<select id=limit onchange="api('timer',{limit:+this.value})">${[0,15,30,45,60].map(n=>`<option value=${n} ${n===s.limit?'selected':''}>${label(n)}</option>`).join('')}</select></label>`:`Turn timer · ${label(s.limit)}`}
 ${s.limit?'<small>Time runs out? The turn passes or the card request is confirmed automatically.</small>':''}</div>`
}
function tick(){
 const left=Math.max(0,Math.ceil((endsAt-performance.now())/1000))
 document.querySelectorAll('.countdown').forEach(el=>{
  el.hidden=!s?.deadline
  if(!el.hidden){
   const text=(s.offer?'Claim turn':s.pending?'Confirm':'Turn')+' · '+left+'s'
   if(el.textContent!==text)el.textContent=text
   el.classList.toggle('urgent',left<=5)
  }
 })
}
setInterval(tick,200)
function popup(title,content){
 d.innerHTML='<button class=close aria-label="Close" onclick="d.close()">×</button><h2>'+title+'</h2>'+content+'<div id=err role=alert></div>'
 if(s?.deadline&&(s.offer?.seats.includes(s.i)||(s.pending?.j??s.turn)===s.i)){
  d.querySelector('h2').insertAdjacentHTML('afterend','<div class=countdown></div>')
  tick()
 }
 d.showModal()
}
function tell(msg){
 if(d.open){$('#err').textContent=msg;return}
 $('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)
}
$('#rules').onclick=()=>popup('How to play',`
<p>The host can fill empty seats with bots before dealing. Remove a bot with × to make room for a friend.</p><p>Two teams of three sit in alternating seats. Each player gets eight cards. The four sevens sit out.</p>
<p><strong>Eight sets</strong> · Each suit splits into A, 2, 3, 4, 5, 6 and 8, 9, 10, J, Q, K.</p>
<p><strong>Ask</strong> · Pick an opponent with cards and request a card you lack. You must hold another card in its set. Everyone sees the request. The game checks the selected player’s hand and waits for them to tap Confirm. A hit transfers the card and you ask again. On a miss, the opponent takes the turn.</p>
<p><strong>Declare</strong> · Between requests, choose a set you hold a card from. If your team holds all six cards together, you score one point. Otherwise the other team scores. The set leaves play. If you’re right and still have cards, you play next. Otherwise the first player with cards on the scoring team to tap Take turn plays next. If that team is out of cards, the other team gets the offer. When a timer runs out, the game picks an eligible player at random.</p>
<p><strong>Turn timer</strong> · The host can set a time limit before each deal. Each human request and confirmation gets a fresh countdown. If you run out of time to ask, the next occupied seat plays. Unanswered requests resolve automatically. Bots have their own pace.</p>
<p><strong>Bots</strong> · Bots use their own cards, public requests, replies and hand sizes. They may risk a declaration when play stalls.</p><p>Empty hands skip turns. If nobody on the other team has cards, declare the remaining sets. Most sets wins. A 4–4 split is a draw.</p>`)
$('#brand').onclick=()=>s?leave():location.assign(location.pathname)
function ace(sym){
 return `<div class=ace><b>A<br>${sym}</b><svg viewBox="0 0 100 100">${sym==='♠'?`<path fill="currentColor" d="M50 2C35 26 5 36 5 58C5 83 34 89 46 69Q45 86 31 95H69Q55 86 54 69C66 89 95 83 95 58C95 36 65 26 50 2"/>
 <g fill="none" stroke="#e5bf70" stroke-width="1.5"><path d="M50 14C39 31 13 41 13 58C13 76 35 79 43 62M50 14C61 31 87 41 87 58C87 76 65 79 57 62M50 60V86M39 54Q21 41 22 59Q26 68 33 60M61 54Q79 41 78 59Q74 68 67 60"/></g><path fill="#f6d48c" d="M50 30Q51 48 64 50Q51 52 50 69Q49 52 36 50Q49 48 50 30"/>`:`<text x="50" y="80" fill="currentColor" text-anchor="middle" font-size="94">${sym}</text>`}</svg><b>A<br>${sym}</b></div>`
}
const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
function home(){
 main.innerHTML=`<section class=home><div class=fan aria-hidden=true>${ace('♥')+ace('♦')+ace('♠')}<span class=star style="left:-8px;top:25px">✦</span><span class=star style="right:22px;top:0;font-size:17px">✦</span><span class=star style="right:-18px;top:104px">✧</span></div>
 <h1>Napoleon</h1><div class=subtitle>6 players &nbsp;·&nbsp; 2 teams &nbsp;·&nbsp; 8 sets</div>
 <div class=actions><button class=primary onclick="entry('create')">${icon('M12 5v14M5 12h14')}Create room</button>
 <button onclick="entry('join')">${icon('M13 3h7v18h-7M3 12h12m-5-5 5 5-5 5')}Join room</button>
 <button class=link onclick="entry('practice')">Practice with bots &nbsp; ›</button></div></section>`
}
function entry(type,code=''){
 const join=type==='join',practice=type==='practice',title=join?'Join room':practice?'Practice with bots':'Create room'
 popup(title,`<form><label>Your name<input id=nm maxlength=18 required placeholder="Enter your name" value="${esc(localStorage.nick||'')}"></label>${join?`<label>Room code<input id=room required maxlength=6 value="${esc(code)}" placeholder="6 characters" style="text-transform:uppercase"></label>`:''}<button class=primary>${practice?'Deal cards':title}</button></form>`)
 $('form').onsubmit=e=>{e.preventDefault();const code=join?$('#room').value.trim().toUpperCase():''
 const name=localStorage.nick=$('#nm').value.trim()
 api(join?'join':'create',{code,key:localStorage['seat'+code],name,practice})}
}
async function api(op,args={}){
 if(busy&&op==='poll')return
 if(busy){await new Promise(resolve=>setTimeout(resolve,100));return api(op,args)}
 busy=true
 if(d.open&&['create','join'].includes(op))$('#err').textContent='Connecting…'
 try{
 const started=performance.now()
 const a=await gameRequest({op,code:s?.code,key:s?.key,...args})
 if(a.error){
 if(op==='take'){d.close();tell(a.error);return}
 if(op==='poll'){s=null;old='';d.close();home();entry('join',args.code||roomCode())}
 tell(a.error);return}
 if(op==='leave'){location.assign(location.pathname);return}
 if(op!=='poll'||s?.phase!==a.phase)d.close()
 const prev=s
 endsAt=a.deadline?performance.now()+a.deadline-a.hostTime-(performance.now()-started)/2:0
 delete a.hostTime
 s=a;localStorage['seat'+s.code]=s.key
 if(roomCode()!==s.code)history.replaceState(null,'','?room='+s.code+'#'+s.invite)
 const fresh=JSON.stringify(s)
 if(old!==fresh||offline){old=fresh;offline=false;render();showMove(prev);tick()}
 }catch(e){offline=true;tell(s?'Reconnecting to the host…':'Cannot connect. Check the room code, host tab and network.');if(s)$('#status')?.replaceChildren('Reconnecting…')}
 finally{busy=false}
}
const roomCode=()=>new URLSearchParams(location.search).get('room')?.toUpperCase()
function leave(){
 if(s?.i===0&&s.ps.some((p,j)=>j&&!p.bot)&&!confirm('Leaving will disconnect everyone. End this room?'))return
 if(s.i===0||s.phase!=='lobby'){location.assign(location.pathname);return}
 api('leave')
}
async function invite(){
 try{await navigator.clipboard.writeText(location.href);tell('Invite link copied')}
 catch{popup('Invite friends','<input readonly onclick="this.select()" value="'+esc(location.href)+'">')}
}
function nameOf(j){return esc(s.ps[j].name)+(j===s.i?' (you)':s.ps[j].bot?' · bot':s.ps[j].away?' · offline':'')}
function render(){
 const {code,ps,i,phase,turn,sets,hand,log}=s,host=i===0
 if(phase==='lobby'){
 main.innerHTML=`<section class=lobby><h2>Room <span class=gold>${code}</span></h2>
 <button onclick="invite()">Copy invite link</button><p id=status>${ps.filter(p=>!p.bot).length} human${ps.filter(p=>!p.bot).length===1?"":"s"} · ${ps.filter(p=>p.bot).length} bots · ${6-ps.length} open</p>
 ${timerSettings()}
 ${host?`<button class=primary onclick="api('${ps.length<6?'fill':'start'}')">${ps.length<6?'Fill empty seats with bots':'Deal cards'}</button>`:''}<p>${host?"Keep this tab open while playing.":"The host must stay connected."}</p> <div class=panel>${six(0).map(j=>`<div class=row><b class=${color(j)}>${team(j)}</b><span>${ps[j]?nameOf(j):'Open seat'}</span>${host&&j&&ps[j]?`${j>1?`<button title="Swap with seat above" onclick="api('swap',{j:${j}})">↑</button>`:''}<button title="Remove player" onclick="api('remove',{j:${j}})">×</button>`:''}</div>`).join('')}</div>
 <p>${host?'Use the arrows to arrange teams.':"Waiting for "+esc(ps[0].name)+" to deal."}</p>
 <button class=link onclick="leave()">Leave room</button></section>`
 return}
 const score=t=>sets.filter(x=>x===t).length,a=score(0),b=score(1),done=phase==='done',mine=turn===i
 const available=ps.some((p,j)=>j%2!==i%2&&p.count)&&hand.some(x=>six(group(x)).some(c=>!hand.includes(c)))
 const q=s.pending,offer=s.offer,collecting=s.collecting
 const eligible=offer?.seats.includes(i)
 const opened=$('details')?.open
 main.innerHTML=`<div class=score><b id=score0 class=gold>Gold · ${a}</b><span>Room ${code}</span><b id=score1 class=blue>Blue · ${b}</b></div>
 <div class=grid>${[4,3,2,5,0,1].map(offset=>{const j=(i+offset)%6,p=ps[j],canAsk=!collecting&&mine&&available&&!done&&!q&&j%2!==i%2&&p.count>0;return `<div id="seat${j}" class="seat ${color(j)} ${!collecting&&!done&&turn===j?'active':''} ${q?.j===j||(!collecting&&offer?.seats.includes(j))?'answering':''}">${!collecting&&!done&&turn===j?'<b class=badge>'+(mine?'Your turn':'Asking')+'</b>':q?.j===j?'<b class=badge>Answering</b>':!collecting&&offer?.seats.includes(j)?'<b class=badge>Can take turn</b>':''}${nameOf(j)}<small>${team(j)} · ${p.count} cards</small>${canAsk?`<button class=askSeat aria-label="Ask ${esc(p.name)} for a card" onclick="requestCard(${j})">Ask</button>`:''}${host&&p.away?`<button class=link onclick="replaceSeat(${j})">Replace with bot</button>`:''}</div>`}).join('')}</div>
 <div class="panel table"><div class=countdown hidden></div><h2 id=status aria-live=polite>${collecting?team(s.lastSet.winner)+' scores!':offer?team(offer.seats[0])+' can take the turn':q?esc(ps[q.i].name)+' asks '+esc(ps[q.j].name):done?a===b?'Draw!':team(a>b?0:1)+' wins!':mine?available?'Your turn':'Declare a set':esc(ps[turn].name)+'’s turn'}</h2>
 ${collecting?'<div class=collectionStage></div>':''}
 ${q?`<div class=waiting>${tile(q.c)}<div>Do you have the ${card(q.c)}?<br><strong>Waiting for ${esc(ps[q.j].name)}…</strong></div></div>`:`<p>${esc(log[0])}</p>`}
 ${done&&!collecting?timerSettings():''}
 ${q||collecting?'':offer?eligible?'<button class=primary onclick="offerPopup()">Take turn</button>':'Waiting for the first eligible player…':done?host?`<button class=primary onclick="api('start')">Play again</button>`:'Waiting for the host to deal again.':`<button class=primary onclick="requestCard()" ${mine&&available?'':'disabled'}>Ask for a card</button> <button ${hand.length?"":"disabled"} onclick="declareSet()">Declare set</button>`}</div>
 ${done?'':`<p>Your hand · ${hand.length}</p><div class="hand mine">${hand.slice().sort((x,y)=>x-y).map(c=>tile(c)).join('')||'No cards left'}</div>`}
 <div class=history>${sets.map((x,g)=>x===null?'':`<span class=${color(x)}>${setName(g)} · ${team(x)}</span> `).join('')}
 <details ${opened?'open':''}><summary>Recent moves</summary>${log.map(esc).join('<br>')}</details></div>
 <button class=link onclick="leave()">Back to home</button>`
}
function showMove(prev){
 const q=s.pending,reply=s.lastReply
 if(prev?.phase!=='play'&&s.phase==='play'&&s.log.length===1){
  document.querySelectorAll('.celebration').forEach(el=>el.remove())
  dealCards()
 }
 if(prev?.collecting&&!s.collecting&&s.phase==='done')finishRound()
 if(prev?.phase==='play'&&s.deadline!==prev.deadline&&!q&&!prev.pending&&prev.turn===prev.i)d.close()
 if(prev?.offer&&!s.offer)d.close()
 if(s.lastSet&&s.lastSet.id!==prev?.lastSet?.id&&(prev?.phase==='play'||s.collecting)){
  d.close()
  $('#notice')?.remove()
  if(s.collecting)collectCards(s.lastSet)
 }
 if(!s.collecting&&s.offer?.seats.includes(s.i)&&(prev?.collecting||prev?.offer?.id!==s.offer.id))offerPopup()
 if(q){
  if(q.id!==prev?.pending?.id)d.close()
  if(q.j===s.i&&!d.open){
   const held=s.hand.includes(q.c)
   popup('Card request',`<div class=question>
    <p><strong>${esc(s.ps[q.i].name)}</strong> asks you for the ${card(q.c)}.</p>
    ${tile(q.c)}
    <p>${held?'You have this card. Confirm to give it to '+esc(s.ps[q.i].name)+'.':'You don’t have this card. Confirm to take your turn.'}</p>
    <button class=primary onclick="confirmRequest(this)">Confirm</button></div>`)
   d.querySelector('.close').remove()
   d.querySelector('button:enabled').focus()
  }
  if(q.id!==prev?.pending?.id&&q.j!==s.i){
   announce(`${s.ps[q.i].name} asks ${s.ps[q.j].name} for ${card(q.c)}`,true)
  }
 }else{
  if(prev?.pending){d.close();$('#notice')?.remove()}
  if(prev?.phase==='play'&&reply&&prev.lastReply?.id!==reply.id){
   const {i,j,c,yes}=reply
   const from=s.ps[j].name,to=s.ps[i].name
   announce(yes?`Yes!  ${from} gives ${card(c)} to ${to}`:`No · ${from} doesn’t have ${card(c)}. ${from} plays next.`)
   if(yes)flyCard(j,i,c)
  }
 }
}
d.addEventListener('cancel',e=>{if(s?.pending?.j===s?.i&&s?.pending)e.preventDefault()})
async function confirmRequest(button){
 const q=s.pending
 if(!q||q.j!==s.i||button.disabled)return
 button.disabled=true
 try{await api('answer',{id:q.id,yes:s.hand.includes(q.c)})}
 finally{button.disabled=false}
}
function announce(text,waiting=false){
 $('#notice')?.remove()
 const el=document.createElement('div')
 el.id='notice'
 el.setAttribute('role','status')
 el.textContent=text
 document.body.append(el)
 setTimeout(()=>el.remove(),waiting?2300:2600)
}
function offerPopup(){
 const {offer,lastSet}=s
 if(!offer?.seats.includes(s.i)||s.collecting)return
 const reason=lastSet.ok?'declared correctly and has no cards left.':'made a wrong declaration.'
 const others=offer.seats.filter(j=>j!==s.i).map(j=>esc(s.ps[j].name))
 popup('Take the turn?',`<p><strong>${esc(s.ps[lastSet.i].name)}</strong> ${reason}</p>
 <p>${others.length?'First to tap gets the turn. You’re eligible along with '+others.join(' and ')+'.':'You’re the only eligible player.'}</p>
 <button class=primary id=take>Take turn</button>`)
 $('#take').onclick=async e=>{
  const btn=e.currentTarget
  btn.disabled=true
  try{await api('take',{id:offer.id})}finally{btn.disabled=false}
 }
}
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function flipCard(el,delay=0){
 const face=el.querySelector('.card')
 const wrapper=document.createElement('div')
 wrapper.className='flip'
 face.replaceWith(wrapper)
 wrapper.append(face)
 const back=document.createElement('div')
 back.className='cardBack'
 back.textContent='♠'
 wrapper.append(back)
 wrapper.animate([{transform:'perspective(650px) rotateY(180deg)'},{transform:'perspective(650px) rotateY(0deg)'}],
  {duration:480,delay,fill:'both',easing:'cubic-bezier(.25,.7,.4,1)'})
}
function dealCards(){
 if(reduceMotion())return
 const table=$('.table').getBoundingClientRect()
 document.querySelectorAll('.mine .card').forEach((el,k)=>{
  const b=el.getBoundingClientRect()
  const dx=innerWidth/2-b.left-b.width/2,dy=table.top-b.top
  el.animate([{transform:`translate(${dx}px,${dy}px) scale(.45) rotate(-18deg)`,opacity:0},
   {transform:'translateY(-6px) rotate(2deg)',opacity:1,offset:.86},
   {transform:'none',opacity:1}],{delay:k*85,duration:480,easing:'ease-out',fill:'backwards'})
 })
}
function finishRound(){
 if(reduceMotion())return
 const badges=[$('#score0'),$('#score1')]
 const floor=innerHeight-92
 s.sets.forEach((teamId,g)=>{
  const start=badges[teamId].getBoundingClientRect(),el=document.createElement('div')
  el.className='flight setFlight celebration'
  el.setAttribute('aria-hidden','true')
  el.innerHTML=tile(g*6+g%6)
  document.body.append(el)
  const frames=[],dir=teamId?-1:1
  const dt=.025,gravity=4.8*innerHeight
  let y=start.bottom,vy=-120-g*12
  for(let k=0;k<=100;k++){
   const t=k*dt
   const x=start.left+dir*t*(innerWidth+130)/2.45
   frames.push({transform:`translate(${x}px,${y}px) rotate(${dir*(t*78+g*12)}deg)`,opacity:Math.min(1,k/5,(100-k)/12)})
   vy+=gravity*dt;y+=vy*dt
   if(y>floor){y=2*floor-y;vy=-vy*.67}
  }
  const anim=el.animate(frames,{duration:2500,delay:g*145,fill:'both'})
  anim.onfinish=anim.oncancel=()=>el.remove()
 })
}

function collectCards({g,winner,sources}){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const target=$('#score'+winner),end=target.getBoundingClientRect()
 const row=$('.collectionStage').getBoundingClientRect()
 const step=Math.min(70,(innerWidth-30)/6)
 const middle=Math.min(innerHeight-60,Math.max(80,row.top+row.height/2))
 sources.forEach((seat,k)=>{
  const start=$('#seat'+seat).getBoundingClientRect()
  const el=document.createElement('div')
  el.className='flight setFlight'
  el.setAttribute('aria-hidden','true')
  el.innerHTML=tile(g*6+k)
  document.body.append(el)
  flipCard(el,k*62)
  const frame=(x,y,scale,rotate,opacity,offset)=>({transform:`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${rotate}deg) scale(${scale})`,opacity,offset})
  const cx=innerWidth/2+(k-2.5)*step,cy=middle+Math.abs(k-2.5)*4
  const motion=el.animate([
   frame(start.left+start.width/2,start.top+start.height/2,.4,-9,0,0),
   frame(cx,cy,1,(k-2.5)*3,1,.32),
   frame(cx,cy,1,(k-2.5)*3,1,.68),
   frame(end.left+end.width/2,end.top+end.height/2,.22,0,0,1)
  ],{duration:1550,delay:62*k,easing:'linear',fill:'both'})
  motion.onfinish=()=>{el.remove();if(k===5)target.classList.add('landed')}
  motion.oncancel=()=>el.remove()
 })
}

function flyCard(from,to,c){
 const start=$('#seat'+from),end=$('#seat'+to)
 const received=$('.mine [data-card="'+c+'"]')
 if(received)received.classList.add('received')
 if(!start||!end||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const a=start.getBoundingClientRect(),b=end.getBoundingClientRect()
 const x=a.left+a.width/2,y=a.top+a.height/2
 const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y
 const el=document.createElement('div')
 el.className='flight'
 el.innerHTML=tile(c)
 el.style.left=x+'px'
 el.style.top=y+'px'
 document.body.append(el)
 flipCard(el)
 const key=(u,v,z,angle)=>({transform:`translate(-50%,-50%) translate(${u}px,${v}px) rotate(${angle}deg) scale(${z})`})
 const motion=el.animate([key(0,0,.65,-9),key(0,0,1,0),key(dx*.5,dy*.5-52,1.23,8),key(dx,dy,1,0),key(dx,dy,.45,0)],{duration:1450,easing:'ease-in-out'})
 motion.onfinish=()=>{el.remove();end.classList.add('landed')}
 motion.oncancel=()=>el.remove()
}

function replaceSeat(j){if(confirm('Permanently replace this offline player with a bot?'))api('replace',{j})}
function requestCard(opponent){
 const key='nap-opponents-'+s.code+'-'+s.i
 const recent=(sessionStorage.getItem(key)||'').split('').map(Number)
 const eligible=[...new Set([...recent,...six(0)])].filter(j=>j%2!==s.i%2&&s.ps[j]?.count)
 const options=eligible.map(j=>`<option value=${j}>${esc(s.ps[j].name)} · ${s.ps[j].count} cards</option>`).join('')
 popup('Ask for a card',`<label>Opponent<select id=target>${options}</select></label>
 <p>Tap a missing card to ask for it.</p>${s.sets.map((x,g)=>s.hand.some(c=>group(c)===g)?`<div class=hand>${six(g).filter(c=>!s.hand.includes(c)).map(c=>tile(c,`onclick="api('ask',{j:+$('#target').value,c:${c}})"`)).join('')}</div>`:'').join('')}`)
 const target=$('#target')
 target.onchange=()=>{
  const chosen=target.value
  target.prepend(target.selectedOptions[0])
  target.value=chosen
  sessionStorage.setItem(key,Array.from(target.options,o=>o.value).join(''))
 }
 if(eligible.includes(opponent)){
  target.value=String(opponent)
  target.onchange()
 }
}
function declareSet(){
 const held=[...new Set(s.hand.map(group))].sort((a,b)=>a-b)
 if(!held.length)return
 popup('Declare set',`<form><label>Choose a set from your hand<select id=group onchange="previewSet()">${held.map(g=>`<option value=${g}>${setName(g)}</option>`).join('')}</select></label>
 <div id=preview></div>
 <div>If <strong>${team(s.i)}</strong> holds all six cards together, your team scores. Otherwise <strong>${team(1-s.i%2)}</strong> scores.</div>
 <button class=primary>Confirm declaration</button></form>`)
 previewSet()
 $('form').onsubmit=e=>{e.preventDefault();api('claim',{g:+$('#group').value})}
}
function previewSet(){
 const g=+$('#group').value
 $('#preview').innerHTML=`Your cards in this set<div class=hand>${six(g).filter(c=>s.hand.includes(c)).map(c=>tile(c)).join('')}</div>`
}

home()
const code=roomCode()
if(code){const key=localStorage['seat'+code];if(key)api('poll',{code,key});else entry('join',code)}
setInterval(()=>{if(s)api('poll')},1000)

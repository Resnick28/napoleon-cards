const $=q=>document.querySelector(q),main=$('main'),d=$('dialog')
let s,busy=false,timer,old='',offline=false
const suits='♠♥♣♦',rank='A2345689TJQK',six=g=>Array.from({length:6},(_,i)=>6*g+i)
const card=c=>rank[c%12].replace('T','10')+suits[c/12|0],group=c=>Math.floor(c/6)
const setName=g=>suits[g>>1]+(g%2?' 8–K':' A–6')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const color=i=>i%2?'blue':'gold',team=i=>i%2?'Blue':'Gold'
const tile=c=>face(c).replace('class="face','class="card face')
let endsAt=0
const difficulties={easy:'Easy · 1 move',standard:'Standard · 3 moves',hard:'Hard · full round'}
function botSettings(practice=false){
 if(!practice&&!s.ps.some(p=>p.bot))return ''
 const choice=practice?'standard':s.level||'standard'
 if(!practice&&s.i!==0)return `<div class=timerSettings>Bots · ${difficulties[choice]}</div>`
 const options=Object.entries(difficulties).map(([key,text])=>`<option value="${key}" ${key===choice?'selected':''}>${text}</option>`).join('')
 return `<div class="timerSettings botSetting"><label>Bot difficulty<select id=level ${practice?'':`onchange="api('difficulty',{level:this.value})"`}>${options}</select></label></div>`
}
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
 chat.close(false)
 voice.close()
 d.innerHTML='<button class=close aria-label="Close" onclick="d.close()">×</button><h2>'+title+'</h2>'+content+'<div id=err role=alert></div>'
 if(s?.deadline&&(s.offer?.seats.includes(s.i)||(s.pending?.j??s.turn)===s.i)){
  d.querySelector('h2').insertAdjacentHTML('afterend','<div class=countdown></div>')
  tick()
 }
 if(!d.open)d.showModal()
 d.scrollTop=0
}
function tell(msg){
 if(d.open){$('#err').textContent=msg;return}
 $('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)
}
$('#rules').onclick=()=>popup('How to play',`
<p>The host can fill empty seats with bots before dealing. Remove a bot with × to make room for a friend.</p><p>Two teams of three sit in alternating seats. Each player gets eight cards. The four sevens sit out.</p>
<p><strong>Eight sets</strong> · Each suit splits into A, 2, 3, 4, 5, 6 and 8, 9, 10, J, Q, K.</p>
<p><strong>Ask</strong> · Pick an opponent with cards and request a card you lack. You must hold another card in its set. Everyone sees the request. The game checks the selected player’s hand and waits for them to tap Confirm. A hit transfers the card and you ask again. On a miss, the opponent takes the turn.</p>
<p><strong>Declare</strong> · Only on your turn, choose a set you hold a card from. If your team holds all six cards together, you score one point. Otherwise the other team scores. The set leaves play. If you’re right and still have cards, you play next. Otherwise the first player with cards on the scoring team to tap Take turn plays next. When a timer runs out, the game picks an eligible player at random.</p>
<p><strong>Voice chat</strong> · Open Voice and join to talk to everyone in voice at this table. Use the mic button to mute. Leave voice to stop the microphone. Joining uses direct connections, which can expose your network address to other participants. If a direct connection fails, the affected players automatically switch to encrypted relay audio. Refreshing disconnects voice.</p>
<p><strong>Turn timer</strong> · The host can set a time limit before each deal. Each human request and confirmation gets a fresh countdown. If you run out of time to ask, the next occupied seat plays. Unanswered requests resolve automatically. Bots have their own pace.</p>
<p><strong>Bots</strong> · Choose a difficulty before dealing. Easy bots remember one move and sometimes pick randomly. Standard bots remember the last three moves. Hard bots remember the full round. All use their own cards and public hand sizes. They can risk a declaration if play stalls.</p><p><strong>Automatic finish</strong> · If no remaining set is split between teams, the game declares each set for the team holding all six cards. Nobody needs to take the turn. Most sets wins. A 4–4 split is a draw.</p>`)
$('#brand').title='Back to home'
$('#brand').onclick=()=>s?leave():location.assign(location.pathname)
function ace(sym){
 return `<div class=ace><b>A<br>${sym}</b><svg viewBox="0 0 100 100">${sym==='♠'?`<path fill="currentColor" d="M50 2C35 26 5 36 5 58C5 83 34 89 46 69Q45 86 31 95H69Q55 86 54 69C66 89 95 83 95 58C95 36 65 26 50 2"/>
 <g fill="none" stroke="#e5bf70" stroke-width="1.5"><path d="M50 14C39 31 13 41 13 58C13 76 35 79 43 62M50 14C61 31 87 41 87 58C87 76 65 79 57 62M50 60V86M39 54Q21 41 22 59Q26 68 33 60M61 54Q79 41 78 59Q74 68 67 60"/></g><path fill="#f6d48c" d="M50 30Q51 48 64 50Q51 52 50 69Q49 52 36 50Q49 48 50 30"/>`:`<text x="50" y="80" fill="currentColor" text-anchor="middle" font-size="94">${sym}</text>`}</svg><b>A<br>${sym}</b></div>`
}
const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
const chat=setupTableChat({anchor:$('#brand'),sendMessage:text=>api('chat',{text})})
const voice=setupVoice(gameRequest,()=>api('poll'))
function home(){
 voice.reset()
 chat.visible(false)
 main.innerHTML=`<section class=home><div class=fan aria-hidden=true>${ace('♥')+ace('♦')+ace('♠')}<span class=star style="left:-8px;top:25px">✦</span><span class=star style="right:22px;top:0;font-size:17px">✦</span><span class=star style="right:-18px;top:104px">✧</span></div>
 <h1>Napoleon</h1><div class=subtitle>6 players &nbsp;·&nbsp; 2 teams &nbsp;·&nbsp; 8 sets</div>
 <div class=actions><button class=primary onclick="entry('create')">${icon('M12 5v14M5 12h14')}Create room</button>
 <button onclick="entry('join')">${icon('M13 3h7v18h-7M3 12h12m-5-5 5 5-5 5')}Join room</button>
 <button class=link onclick="entry('practice')">Practice with bots &nbsp; ›</button></div></section>`
}
function entry(type,code=''){
 const join=type==='join',practice=type==='practice',title=join?'Join room':practice?'Practice with bots':'Create room'
 popup(title,`<form><label>Your name<input id=nm maxlength=18 required placeholder="Enter your name" value="${esc(localStorage.nick||'')}"></label>${join?`<label>Room code<input id=room required maxlength=6 value="${esc(code)}" placeholder="6 characters" style="text-transform:uppercase"></label>`:''}${practice?botSettings(true):''}<button class=primary>${practice?'Deal cards':title}</button></form>`)
 $('dialog form').onsubmit=e=>{e.preventDefault();const code=join?$('#room').value.trim().toUpperCase():''
 const name=localStorage.nick=$('#nm').value.trim()
 api(join?'join':'create',{code,key:localStorage['seat'+code],name,practice,level:practice?$('#level').value:undefined})}
}
async function api(op,args={}){
 if(busy&&op==='poll')return
 if(busy){await new Promise(resolve=>setTimeout(resolve,100));return api(op,args)}
 busy=true
 if(d.open&&['create','join'].includes(op))$('#err').textContent='Connecting…'
 try{
 const started=performance.now()
 const a=await gameRequest({op,code:s?.code,key:s?.key,after:chat.cursor,mic:voice.presence(),...args})
 if(a.error){
 if(op==='take'){d.close();tell(a.error);return}
 if(op==='poll'){s=null;old='';d.close();home();entry('join',args.code||roomCode())}
 tell(a.error);return}
 if(op==='leave'){location.assign(location.pathname);return}
 if((op!=='poll'&&op!=='chat')||s?.phase!==a.phase)d.close()
 chat.visible(!a.practice,a.practice)
 chat.receive(a.messages)
 delete a.messages
 const {voices,checking}=a
 delete a.voices
 delete a.checking
 const prev=s
 endsAt=a.deadline?performance.now()+a.deadline-a.hostTime-(performance.now()-started)/2:0
 delete a.hostTime
 s=a;localStorage['seat'+s.code]=s.key
 if(roomCode()!==s.code)history.replaceState(null,'','?room='+s.code+'#'+s.invite)
 const fresh=JSON.stringify(s)
 if(old!==fresh||offline){old=fresh;offline=false;render();showMove(prev);tick()}
 voice.sync(s,voices,checking)
 return true
 }catch(e){offline=true;tell(s?'Reconnecting to the host…':'Cannot connect. Check the room code, host tab and network.');if(s)$('#status')?.replaceChildren('Reconnecting…')}
 finally{busy=false}
}
const roomCode=()=>new URLSearchParams(location.search).get('room')?.toUpperCase()
function leave(){
 if(s?.i===0&&s.ps.some((p,j)=>j&&!p.bot)&&!confirm('Leaving will disconnect everyone. End this room?'))return
 voice.reset()
 if(s.i===0||s.phase!=='lobby'){location.assign(location.pathname);return}
 api('leave')
}
async function invite(){
 try{await navigator.clipboard.writeText(location.href);tell('Invite link copied')}
 catch{popup('Invite friends','<input readonly onclick="this.select()" value="'+esc(location.href)+'">')}
}
function nameOf(j){return esc(s.ps[j].name)+(j===s.i?' (you)':s.ps[j].bot?' · bot':s.ps[j].away?' · offline':'')}
function canDeclare(){
 return s?.phase==='play'&&!s.autoAt&&s.turn===s.i&&s.hand.length>0&&!s.pending&&!s.offer&&!s.collecting
}
function exchange({i,j,c,yes}){
 const ask=yes===undefined
 const name=n=>n===s.i?'You':esc(s.ps[n].name)
 const person=(n,role)=>`<div class="party ${color(n)}" data-player="${n}">${portrait(n)}
  <b title="${esc(s.ps[n].name)}">${name(n)}</b><small>${role}</small></div>`
 const arrow=ask||yes?glyph('next'):'<span>·</span>'
 const message=ask?`${name(i)} ${i===s.i?'ask':'asks'} ${name(j)} for ${card(c)}`
  :yes?`${name(j)} ${j===s.i?'give':'gives'} ${card(c)} to ${name(i)}`
  :`${name(i)} asked for ${card(c)}. ${name(j)} ${j===s.i?'don’t':'doesn’t'} have ${card(c)}`
 return `<div class="exchange ${ask?'waiting':yes?'given':'missed'}" role="img" aria-label="${message}">
  ${person(i,ask?'Asking':yes?'Received':'Asked')}
  <span class="direction">${arrow}</span>
  ${tile(c)}
  <span class="direction">${arrow}</span>
  ${person(j,ask?'Answering':yes?'Gave card':'No card')}
 </div>`
}
let exchangeTimer
function showExchange(reply){
 const status=$('#status')
 if(!status||!$('.arena')||s.collecting||s.offer||s.phase!=='play')return
 const original=status.innerHTML
 const turn=s.autoAt?'Auto-declaring sets':s.turn===s.i?'Your turn':esc(s.ps[s.turn].name)+'’s turn'
 status.innerHTML=exchange(reply)+`<div class="exchangeTurn"><strong>${reply.yes?'Yes':'No'}</strong> · ${turn}</div>`
 clearTimeout(exchangeTimer)
 exchangeTimer=setTimeout(()=>{if(status.isConnected)status.innerHTML=original},3200)
}
function leaderboard(result){
 const ranked=s.stats.flatMap((row,i)=>{
  const players=row.substitute?[row,row.substitute]:[row]
  return players.map(p=>({...p,i,sub:p===row.substitute,rate:p.asked?p.correct/p.asked:0}))
 })
 ranked.sort((a,b)=>b.correct-a.correct||b.rate-a.rate||a.i-b.i)
 let rank=0
 const rows=ranked.map(({i,name,bot,sub,asked,correct,certain,rate},k)=>{
  if(!k||correct!==ranked[k-1].correct||rate!==ranked[k-1].rate)rank=k+1
  const mine=i===s.i&&!sub
  const label=mine?'You':sub?'Substitute bot':(bot??s.ps[i].bot)?'Bot':team(i)
  return `<tr class="${mine?'myStats':''}"><th scope=row><div><span class=position>${rank}</span>${portrait(i)}<span class="${color(i)}">${esc(name??s.ps[i].name)}<small>${label}</small></span></div></th>
   <td>${asked}</td><td><b>${correct}</b><small>${asked?Math.round(rate*100)+'%':'—'}</small></td><td>${certain}</td><td>${correct-certain}</td></tr>`
 }).join('')
 return `<section class=roundEnd>
 <div id=status aria-live="polite">${result}</div>
 <div class=standings><h2>${glyph('trophy')} Round leaderboard</h2>
 <table aria-label="Round leaderboard"><thead><tr><th>Player</th><th>Asked</th><th>Correct</th><th>Certain</th><th>Guesses</th></tr></thead><tbody>${rows}</tbody></table>
 <p><b>Certain</b> and <b>Guesses</b> split the correct asks. Certain means the target was the only possible holder. A guess can be informed or lucky.</p>
 <details><summary>How is this scored?</summary><p>Most correct asks wins the ranking. Accuracy breaks ties. Declarations don’t count. We check the asker’s hand, public hand sizes and the clues available before each request. A possible deal must still have a set split between teams, or scoring would have started automatically. Humans can remember the full round. Bots use their selected memory limit. Substitute bots get their own row.</p></details>
 </div></section>`
}
function render(){
 const {code,ps,i,phase,turn,sets,hand,log}=s,host=i===0
 if(phase==='lobby'){
 main.innerHTML=`<section class=lobby><h2>Room <span class=gold>${code}</span></h2>
 <button onclick="invite()">Copy invite link</button><p id=status>${ps.filter(p=>!p.bot).length} human${ps.filter(p=>!p.bot).length===1?"":"s"} · ${ps.filter(p=>p.bot).length} bots · ${6-ps.length} open</p>
 ${timerSettings()}${botSettings()}
 ${host?`<button class=primary onclick="api('${ps.length<6?'fill':'start'}')">${ps.length<6?'Fill empty seats with bots':'Deal cards'}</button>`:''}<p>${host?"Keep this tab open while playing.":"The host must stay connected."}</p> <div class=panel>${six(0).map(j=>`<div class=row>${ps[j]?portrait(j):''}<b class=${color(j)}>${team(j)}</b><span>${ps[j]?nameOf(j):'Open seat'}</span>${host&&j&&ps[j]?`${j>1?`<button title="Swap with seat above" onclick="api('swap',{j:${j}})">↑</button>`:''}<button title="Remove player" onclick="api('remove',{j:${j}})">×</button>`:''}</div>`).join('')}</div>
 <p>${host?'Use the arrows to arrange teams.':"Waiting for "+esc(ps[0].name)+" to deal."}</p>
 <button class=link onclick="leave()">Leave room</button></section>`
 return}
 const score=t=>sets.filter(x=>x===t).length,a=score(0),b=score(1),done=phase==='done',mine=turn===i
 const available=ps.some((p,j)=>j%2!==i%2&&p.count)&&hand.some(x=>six(group(x)).some(c=>!hand.includes(c)))
 const q=s.pending,offer=s.offer,collecting=s.collecting
 const eligible=offer?.seats.includes(i)
 const canPick=mine&&available&&!done&&!q&&!collecting&&!s.autoAt
 const who=j=>esc(ps[j].name)
 const heading=(h,p)=>`<div class="divider">${suit(0)}</div><h1 class="${h.length>16?'long':''}">${h}</h1>${p?`<p>${p}</p>`:''}`
 let status
 if(collecting)status=`<h1>${team(s.lastSet.winner)} scores!</h1>${s.lastSet.auto?`<small>Auto-declared · ${setName(s.lastSet.g)}</small>`:''}<div class="collectionStage"></div>`
 else if(s.autoAt)status=heading('Auto-declaring','No sets are split between teams.')
 else if(done)status=heading(a===b?'Draw!':team(a>b?0:1)+' wins!',a+' – '+b)
 else if(offer)status=heading(team(offer.seats[0])+' to play',eligible?'':'First to claim plays next.')+(eligible?'<button class=primary onclick="offerPopup()">Take turn</button>':'')
 else if(q)status=exchange(q)
 else status=heading(mine?(available?'Your turn':'Declare a set'):who(turn)+'’s turn',mine&&available?'Pick a '+team(1-i%2).toLowerCase()+' opponent.':'')+`<div class="hint">${esc(s.notice||log[0]||'')}</div>`
 const groups=[...new Set(hand.map(group))].sort((x,y)=>x-y)
 const seats=ps.map((p,j)=>{
  const offset=(j-i+6)%6,askable=canPick&&offset%2&&p.count
  const active=!done&&!collecting&&(q?q.j===j:offer?offer.seats.includes(j):turn===j)
  const tag=askable?'button':'div',n=offset?Math.min(6,p.count):0
  const title=`${nameOf(j)} · ${team(j)} · ${p.count} cards`
  return `<${tag} id="seat${j}" class="seat ${color(j)} ${active?'active':''} ${askable?'askSeat':''} ${p.away?'away':''}" data-id="${offset}" title="${title}" aria-label="${askable?'Ask ':''}${title}" ${askable?'onclick="requestCard('+j+')"':''}>
   <span class="fan">${repeat(n,k=>`<i class="back" style="--a:${n===1?0:-47+k*94/(n-1)}deg"></i>`)}</span>
   <span class="avatar">${portrait(j)}${p.bot||p.away?`<span class="robot">${p.bot?'Bot':'Away'}</span>`:''}</span>
   <span class="label"><span class="name">${j===i?'You':who(j)}</span><small>${glyph('hand')}${p.count}</small></span>
   ${askable?'<span class="askTag">Ask</span>':''}</${tag}>`
 }).join('')
 main.innerHTML=`<div class="toolbar">
  <button id=roster onclick="roster()" aria-label="Players and room">${glyph('hand')}<span class=wide>${s.practice?'Practice':'Room '+code}</span></button>
  <button id=score onclick="scoreSheet()" aria-label="Collected sets"><strong id=score0 class="gold ${i%2?'':'ownTeam'}">Gold <b>${a}</b></strong><em>${a+b} / 8 sets</em><strong id=score1 class="blue ${i%2?'ownTeam':''}"><b>${b}</b> Blue</strong></button>
  <button onclick="recentMoves()" aria-label="Last three moves"><span>Last 3</span></button>
 </div>
 ${done&&!collecting&&s.stats?leaderboard(status):`<div class="arena">
  <div class="table" aria-hidden="true"><div class="frame"></div><div class="felt"></div><div class="inlay"></div><div class="ornaments"><span>♠</span><span>♠</span></div></div>
  <div class="players">${seats}</div>
  <section id="prompt"><div class=countdown hidden></div><div id=status aria-live="polite">${status}</div></section>
 </div>`}
 ${done?`<div class=after>${collecting?'':timerSettings()+botSettings()+(host?`<button class=primary onclick="api('start')">Play again</button>`:'Waiting for the host to deal again.')}</div>`:`
 <div class=shelf>
  <div class=handcap><b id=amount>Your hand &nbsp;<small>${hand.length} cards</small></b><span class=line></span>
  ${canPick?`<button class="askAgain" onclick="requestCard()">Ask for a card</button>`:''}
  ${canDeclare()?`<button id=declare onclick="declareSet()">${glyph('layers')}Declare set</button>`:''}</div>
  <div id=hand class="mine ${hand.length>9?'compact':''}">${groups.map(g=>`<div class=group><div class=pile>${six(g).filter(c=>hand.includes(c)).map(c=>`<button aria-label="${card(c)}" data-card="${c}" onclick="cardMenu(${g})">${face(c)}</button>`).join('')}</div><small>${describeSet(g)}</small></div>`).join('')||'No cards left'}</div></div>`}
 ${host&&ps.some(p=>p.away)?'<div class=after><button class=link onclick="roster()">Manage offline players</button></div>':''}
`
 fitHand()
}
function fitHand(){
 const hand=$('#hand'),arena=$('.arena')
 if(!hand||!arena)return
 const extra=hand.offsetHeight-(hand.querySelector('.group')?.offsetHeight||hand.offsetHeight)
 arena.style.setProperty('--extra',Math.max(0,extra-8)+'px')
}
window.addEventListener('resize',fitHand)
document.fonts.ready.then(fitHand)
function describeSet(g){return ['Spades','Hearts','Clubs','Diamonds'][g>>1]+' · '+(g%2?'8–K':'A–6')}
function roster(){
 popup(s.practice?'Practice':'Room '+s.code,s.ps.map((p,j)=>`<div class="move"><b class="${color(j)}">${team(j)}</b><span>${nameOf(j)} · ${p.count}</span>${s.i===0&&p.away?`<button class=link onclick="replaceSeat(${j})">Replace with bot</button>`:''}</div>`).join('')+(s.practice?'':'<button class=link onclick="invite()">Copy invite link</button>')+'<button class=link onclick="leave()">Back to home</button>')
}
function scoreSheet(){
 popup('Collected sets',s.sets.map((t,g)=>`<div class="move">${describeSet(g)}<span style="margin-left:auto" class="${t===null?'status':color(t)}">${t===null?'In play':team(t)}</span></div>`).join(''))
}
function recentMoves(){
 popup('Last 3 moves',s.log.length?s.log.slice(0,3).map(t=>'<div class="move">'+esc(t)+'</div>').join(''):'<p>No moves yet.</p>')
}
function cardMenu(g){
 if($('.askAgain')&&six(g).some(c=>!s.hand.includes(c)))requestCard(undefined,g)
 else if(canDeclare())declareSet(g)
 else tell('Wait for the current move to finish.')
}
function showMove(prev){
 if(d.open&&$('#group')&&!canDeclare())d.close()
 if(s.phase==='play'&&s.turn===s.i&&prev?.turn!==s.i)chat.close(false)
 const q=s.pending,reply=s.lastReply
 if(prev?.phase!=='play'&&s.phase==='play'&&!s.log.length){
  document.querySelectorAll('.celebration').forEach(el=>el.remove())
  dealCards()
 }
 if(prev?.collecting&&!s.collecting&&s.phase==='done')finishRound()
 if(prev?.phase==='play'&&s.deadline!==prev.deadline&&!q&&!prev.pending&&prev.turn===prev.i)d.close()
 if(prev?.offer&&!s.offer)d.close()
 if(s.lastSet&&s.lastSet.id!==prev?.lastSet?.id&&(prev?.phase==='play'||s.collecting)){
  d.close()
  if(s.collecting)collectCards(s.lastSet)
 }
 if(!s.collecting&&s.offer?.seats.includes(s.i)&&(prev?.collecting||prev?.offer?.id!==s.offer.id))offerPopup()
 if(q){
  if(q.id!==prev?.pending?.id)d.close()
  if(q.j===s.i&&!d.open){
   const held=s.hand.includes(q.c)
   popup('Card request',`<div class=question>
    <p><strong>${esc(s.ps[q.i].name)}</strong> asks you for the ${card(q.c)}.</p>
    ${exchange(q)}
    <p>${held?'You have this card. Confirm to give it to '+esc(s.ps[q.i].name)+'.':'You don’t have this card. Confirm to take your turn.'}</p>
    <button class=primary onclick="confirmRequest(this)">Confirm</button></div>`)
   d.querySelector('.close').remove()
   d.querySelector('button:enabled').focus()
  }
 }else{
  if(prev?.pending)d.close()
  if(prev?.phase==='play'&&reply&&prev.lastReply?.id!==reply.id){
   const {i,j,c,yes}=reply
   showExchange(reply)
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
 document.querySelectorAll('.mine button').forEach((el,k)=>{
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
 const center=$('#status .given .face')
 const rect=center?.getBoundingClientRect()
 const mid=rect?key(rect.left+rect.width/2-x,rect.top+rect.height/2-y,rect.width/el.offsetWidth,0):key(dx*.5,dy*.5,1,0)
 if(center)center.animate([{opacity:0},{opacity:0,offset:.52},{opacity:1}],{duration:1150})
 const motion=el.animate([key(0,0,.65,-9),{...mid,offset:.38},{...mid,offset:.62},key(dx,dy,.45,0)],{duration:1450,easing:'ease-in-out'})
 motion.onfinish=()=>{el.remove();end.classList.add('landed')}
 motion.oncancel=()=>el.remove()
}

function replaceSeat(j){if(confirm('Permanently replace this offline player with a bot?'))api('replace',{j})}
function requestCard(opponent,first){
 const key='nap-opponents-'+s.code+'-'+s.i
 const recent=(sessionStorage.getItem(key)||'').split('').map(Number)
 const eligible=[...new Set([...recent,...six(0)])].filter(j=>j%2!==s.i%2&&s.ps[j]?.count)
 const options=eligible.map(j=>`<option value=${j}>${esc(s.ps[j].name)} · ${s.ps[j].count} cards</option>`).join('')
 const groups=s.sets.flatMap((_,g)=>s.hand.some(c=>group(c)===g)&&six(g).some(c=>!s.hand.includes(c))?[g]:[])
 if(first!=null)groups.sort((a,b)=>Number(b===first)-Number(a===first))
 popup('Ask for a card',`<div class="row"><span class="status">Choose a missing card</span><select aria-label="Opponent" id=target>${options}</select></div>
 ${groups.map(g=>`<b>${describeSet(g)}</b><div class="rail">${six(g).map(c=>`<button class="choice s${c/12|0}" data-card="${c}" aria-label="${card(c)}" ${s.hand.includes(c)?'disabled':`onclick="api('ask',{j:+$('#target').value,c:${c}})"`}>${card(c).slice(0,-1)}${suit(c/12|0)}</button>`).join('')}</div>`).join('')}<div class="status">Dimmed cards are already in your hand.</div>`)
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
function declareSet(first){
 if(!canDeclare())return
 const held=[...new Set(s.hand.map(group))].sort((a,b)=>a-b)
 if(!held.length)return
 popup('Declare set',`<form><label>Choose a set from your hand<select id=group onchange="previewSet()">${held.map(g=>`<option value=${g}>${setName(g)}</option>`).join('')}</select></label>
 <div id=preview></div>
 <div>If <strong>${team(s.i)}</strong> holds all six cards together, your team scores. Otherwise <strong>${team(1-s.i%2)}</strong> scores.</div>
 <button class=primary>Confirm declaration</button></form>`)
 if(held.includes(first))$('#group').value=first
 previewSet()
 $('dialog form').onsubmit=e=>{e.preventDefault();api('claim',{g:+$('#group').value})}
}
function previewSet(){
 const g=+$('#group').value
 $('#preview').innerHTML=`Your cards in this set<div class=hand>${six(g).filter(c=>s.hand.includes(c)).map(c=>tile(c)).join('')}</div>`
}

home()
const code=roomCode()
if(code){const key=localStorage['seat'+code];if(key)api('poll',{code,key});else entry('join',code)}
setInterval(()=>{if(s)api('poll')},1000)

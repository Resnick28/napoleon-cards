const $=q=>document.querySelector(q),main=$('main'),d=$('dialog')
let s,busy=false,timer,old='',offline=false
const suits='♠♥♣♦',rank='A2345689TJQK',six=g=>Array.from({length:6},(_,i)=>6*g+i)
const card=c=>rank[c%12].replace('T','10')+suits[c/12|0],group=c=>Math.floor(c/6)
const setName=g=>suits[g>>1]+(g%2?' 8–K':' A–6')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const color=i=>i%2?'blue':'gold',team=i=>i%2?'Blue':'Gold'
const tile=(c,attr)=>`<${attr?'button':'div'} class="card ${(c/12|0)%2?'red':''}" ${attr||''}>${card(c)}</${attr?'button':'div'}>`
function popup(title,content){
 d.innerHTML='<button class=close aria-label="Close" onclick="d.close()">×</button><h2>'+title+'</h2>'+content+'<div id=err role=alert></div>'
 d.showModal()
}
function tell(msg){
 if(d.open){$('#err').textContent=msg;return}
 $('#toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3500)
}
$('#rules').onclick=()=>popup('How to play',`
<p>The host can fill empty seats with bots before dealing. Remove a bot with × to make room for a friend.</p><p>Two teams of three sit in alternating seats. Each player gets eight cards. The four sevens sit out.</p>
<p><strong>Eight sets</strong> · Each suit splits into A, 2, 3, 4, 5, 6 and 8, 9, 10, J, Q, K.</p>
<p><strong>Ask</strong> · Pick an opponent with cards and request a card you lack. You must hold another card in its set. A hit transfers the card and you ask again. On a miss, the opponent takes the turn.</p>
<p><strong>Declare</strong> · At any time, name who on your team holds each of the six cards in a set. Get all six right to score a point. A mistake gives the other team the point. The set leaves play.</p>
<p>Empty hands skip turns. If nobody on the other team has cards, declare the remaining sets. Most sets wins. A 4–4 split is a draw.</p>`)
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
 const a=await gameRequest({op,code:s?.code,key:s?.key,...args})
 if(a.error){
 if(op==='poll'){s=null;old='';d.close();home();entry('join',args.code||roomCode())}
 tell(a.error);return}
 if(op==='leave'){location.assign(location.pathname);return}
 if(op!=='poll'||s?.phase!==a.phase)d.close()
 s=a;localStorage['seat'+s.code]=s.key
 if(roomCode()!==s.code)history.replaceState(null,'','?room='+s.code+'#'+s.invite)
 const fresh=JSON.stringify(s)
 if(old!==fresh||offline){old=fresh;offline=false;render()}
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
 ${host?`<button class=primary onclick="api('${ps.length<6?'fill':'start'}')">${ps.length<6?'Fill empty seats with bots':'Deal cards'}</button>`:''}<p>${host?"Keep this tab open while playing.":"The host must stay connected."}</p> <div class=panel>${six(0).map(j=>`<div class=row><b class=${color(j)}>${team(j)}</b><span>${ps[j]?nameOf(j):'Open seat'}</span>${host&&j&&ps[j]?`${j>1?`<button title="Swap with seat above" onclick="api('swap',{j:${j}})">↑</button>`:''}<button title="Remove player" onclick="api('remove',{j:${j}})">×</button>`:''}</div>`).join('')}</div>
 <p>${host?'Use the arrows to arrange teams.':"Waiting for "+esc(ps[0].name)+" to deal."}</p>
 <button class=link onclick="leave()">Leave room</button></section>`
 return}
 const score=t=>sets.filter(x=>x===t).length,a=score(0),b=score(1),done=phase==='done',mine=turn===i
 const available=ps.some((p,j)=>j%2!==i%2&&p.count)&&hand.some(x=>six(group(x)).some(c=>!hand.includes(c)))
 const opened=$('details')?.open
 main.innerHTML=`<div class=score><b class=gold>Gold · ${a}</b><span>Room ${code}</span><b class=blue>Blue · ${b}</b></div>
 <div class=grid>${[4,3,2,5,0,1].map(offset=>{const j=(i+offset)%6,p=ps[j];return `<div class="seat ${color(j)} ${!done&&turn===j?'active':''}">${nameOf(j)}<small>${team(j)} · ${p.count} cards</small>${host&&p.away?`<button class=link onclick="replaceSeat(${j})">Replace with bot</button>`:''}</div>`}).join('')}</div>
 <div class=panel><h2 id=status>${done?a===b?'Draw!':team(a>b?0:1)+' wins!':mine?available?'Your turn':'Declare a set':esc(ps[turn].name)+'’s turn'}</h2>
 <p>${esc(log[0])}</p>
 ${done?host?`<button class=primary onclick="api('start')">Play again</button>`:'Waiting for the host to deal again.':`<button class=primary onclick="requestCard()" ${mine&&available?'':'disabled'}>Ask for a card</button> <button onclick="declareSet()">Declare set</button>`}</div>
 ${done?'':`<p>Your hand · ${hand.length}</p><div class=hand>${hand.slice().sort((x,y)=>x-y).map(c=>tile(c)).join('')||'No cards left'}</div>`}
 <div class=history>${sets.map((x,g)=>x===null?'':`<span class=${color(x)}>${setName(g)} · ${team(x)}</span> `).join('')}
 <details ${opened?'open':''}><summary>Recent moves</summary>${log.map(esc).join('<br>')}</details></div>
 <button class=link onclick="leave()">Back to home</button>`
}
function replaceSeat(j){if(confirm('Permanently replace this offline player with a bot?'))api('replace',{j})}
function requestCard(){
 popup('Ask for a card',`<label>Opponent<select id=target>${s.ps.map((p,j)=>j%2!==s.i%2&&p.count?`<option value=${j}>${esc(p.name)} · ${p.count} cards</option>`:'').join('')}</select></label>
 <p>Tap a missing card to ask for it.</p>${s.sets.map((x,g)=>s.hand.some(c=>group(c)===g)?`<div class=hand>${six(g).filter(c=>!s.hand.includes(c)).map(c=>tile(c,`onclick="api('ask',{j:+$('#target').value,c:${c}})"`)).join('')}</div>`:'').join('')}`)
}
function declareSet(){
 popup('Declare set',`<select id=group onchange="owners()">${s.sets.map((x,g)=>x===null?`<option value=${g}>${setName(g)}</option>`:'').join('')}</select><p>A wrong declaration awards the other team a point.</p><form></form>`)
 owners()
}
function owners(){
 const g=+$('#group').value
 $('form').innerHTML=six(g).map(c=>`<label class=row>${tile(c)}<select required>${s.hand.includes(c)?`<option value=${s.i}>You</option>`:'<option value="">Choose player</option>'+s.ps.map((p,j)=>j!==s.i&&j%2===s.i%2&&p.count?`<option value=${j}>${esc(p.name)}</option>`:'').join('')}</select></label>`).join('')+'<button class=primary>Confirm declaration</button>'
 $('form').onsubmit=e=>{e.preventDefault();api('claim',{g,owners:[...document.querySelectorAll('form select')].map(el=>+el.value)})}
}
home()
const code=roomCode()
if(code){const key=localStorage['seat'+code];if(key)api('poll',{code,key});else entry('join',code)}
setInterval(()=>{if(s)api('poll')},1000)

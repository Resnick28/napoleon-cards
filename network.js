const gameRequest=(()=>{
const randomInt=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*n)
const randomBytes=()=>crypto.randomUUID()
const rooms=new Map(), suits='♠♥♣♦', ranks='A2345689TJQK', teams=['Gold','Blue']
const card=c=>ranks[c%12].replace('T','10')+suits[c/12|0], group=c=>Math.floor(c/6)
const setName=g=>(g%2?'High ':'Low ')+suits[g>>1]
const six=g=>Array.from({length:6},(_,i)=>6*g+i)
const pick=a=>a[randomInt(a.length)]
function check(test,msg='Invalid move'){if(!test)throw Error(msg)}
function player(name,bot=false){
 check(typeof name==='string'&&name.trim()&&name.length<=18,'Enter a name up to 18 characters.')
 return {name:name.trim(),bot,key:randomBytes(24).toString('hex'),seen:Date.now(),hand:[]}
}
const BOT_PAUSE=4500, BOT_CONFIRM=4000
function clock(r){
 if(r.collecting||r.autoAt){
  r.next=r.collecting||r.autoAt
  r.deadline=null
  return
 }
 if(r.offer){
  r.next=Date.now()+BOT_PAUSE+randomInt(2001)
  r.deadline=r.limit?Date.now()+1000*r.limit:null
  return
 }
 const actor=r.pending?.j??r.turn
 r.next=Date.now()+(r.pending?BOT_CONFIRM:BOT_PAUSE)
 r.deadline=r.phase==='play'&&r.limit&&!r.ps[actor].bot?Date.now()+1000*r.limit:null
}
const levels=['easy','standard','hard']
function log(r,s,move){
 r.notice=s
 // Only completed asks and declarations count as moves. A declaration
 // occupies a slot without supplying any clues about the remaining cards.
 if(move!==undefined){
  r.log=[s,...r.log].slice(0,3)
  r.recent=[move,...(r.recent||[])].slice(0,3)
 }
 clock(r)
}
function takeTurn(r,i,id,timed=false){
 check(r.offer&&r.offer.id===id&&!r.collecting,'That turn has already been taken.')
 check(r.offer.seats.includes(i)&&r.ps[i].hand.length,'This turn belongs to the scoring team.')
 r.offer=null
 r.turn=i
 log(r,r.ps[i].name+(timed?' gets the turn after time ran out.':' took the turn.'))
}
// Only finish when no card can change teams. A single split set keeps play open.
function scheduleEnd(r){
 if(r.phase!=='play'||r.pending||r.autoAt)return false
 const owners=Array(8).fill(null)
 for(const [seat,p] of r.ps.entries())for(const c of p.hand){
  const g=group(c)
  if(owners[g]!==null&&owners[g]!==seat%2)return false
  owners[g]=seat%2
 }
 r.turn=null
 r.offer=null
 // Let the last transfer or declaration finish its animation first.
 r.autoAt=r.collecting||Date.now()+2700
 clock(r)
 return true
}
function expire(r){
 if(r.autoAt){
  if(Date.now()<r.autoAt)return false
  r.autoAt=null
  scoreSet(r,r.sets.indexOf(null),null)
  return true
 }
 if(r.collecting&&Date.now()>=r.collecting){
  r.collecting=null
  clock(r)
 }

 if(r.phase!=='play'||!r.deadline||Date.now()<r.deadline)return false
 if(r.offer){
  takeTurn(r,pick(r.offer.seats),r.offer.id,true)
 }else if(r.pending){
  const {j,id,c}=r.pending
  answer(r,j,id,r.ps[j].hand.includes(c))
  r.notice=r.log[0]+=' (auto-confirmed)'
 }else{
  const from=r.turn
  r.turn=six(0).map(k=>(from+k+1)%6).find(j=>r.ps[j].hand.length)
  log(r,r.ps[from].name+' ran out of time. '+r.ps[r.turn].name+' plays next.')
 }
 return true
}
function fillBots(ps){
 const names=['Mira','Leo','Nina','Sam','Ivy','Arun']
 for(const name of names){
  if(ps.length===6)break
  if(!ps.some(p=>p.name.toLowerCase()===name.toLowerCase()))ps.push(player(name,true))
 }
}
function roundStats({name,bot}){
 return {name,bot,asked:0,correct:0,certain:0}
}
function deal(r){
 const deck=Array.from({length:48},(_,i)=>i)
 for(const p of r.ps)p.hand=Array.from({length:8},()=>deck.splice(randomInt(deck.length),1)[0])
 Object.assign(r,{phase:'play',autoAt:null,offer:null,lastSet:null,collecting:null,pending:null,lastReply:null,turn:randomInt(6),sets:Array(8).fill(null),log:[],recent:[],stats:r.ps.map(roundStats),misses:0,known:{},miss:{},minimum:{},requests:{},steps:0,stale:0})
 log(r,r.ps[r.turn].name+' starts the round.')
 scheduleEnd(r)
}
// A view contains only the asker's own hand, public counts and observed moves.
function observe(memory,{i,j,c,yes}){
 const a=group(c)+':'+i,b=group(c)+':'+j,target=c+':'+j
 const {known,miss,minimum,requests}=memory
 minimum[a]=Math.max(1,minimum[a]||0)+Number(yes)
 if(yes)minimum[b]=Math.max(0,(minimum[b]||0)-1)
 requests[target]=(requests[target]||0)+1
 miss[c+':'+i]=true
 if(yes)known[c]=i
 else miss[target]=true
}
function playerView(r,me){
 const player=r.ps[me],level=r.level||'standard'
 const view={me,hand:player.hand,counts:r.ps.map(p=>p.hand.length),sets:r.sets,steps:r.steps||0,misses:r.misses||0}
 if(!player.bot||level==='hard'){
  return {...view,known:r.known,miss:r.miss,minimum:r.minimum||{},requests:r.requests||{},stale:r.stale||0}
 }
 const memory={known:{},miss:{},minimum:{},requests:{}}
 for(const move of (r.recent||[]).slice(0,level==='easy'?1:3).reverse())if(move)observe(memory,move)
 return {...view,...memory,stale:0,easy:level==='easy'}
}
// Could the public facts fit a deal in which the target does NOT hold this card?
// Reserve seats' required set counts first, then match unseen cards to free slots.
function forcedAsk({me,hand,counts,sets,known,miss,minimum},target,card){
 if(known[card]!=null)return known[card]===target
 const groups=sets.flatMap((v,g)=>v===null?[g]:[])
 const unseen=[],free=counts.slice(),required={...minimum},fixed=sets.map(()=>0)
 for(const c of groups.flatMap(six)){
  const owner=hand.includes(c)?me:known[c]
  if(owner==null){unseen.push(c);continue}
  fixed[group(c)]|=1<<(owner%2)
  free[owner]--
  const key=group(c)+':'+owner
  if(required[key])required[key]--
 }
 const slots=[]
 for(let j=0;j<counts.length;j++){
  for(const g of groups)for(let n=required[g+':'+j]||0;n>0;n--){
   slots.push({j,g});free[j]--
  }
  if(free[j]<0)return false
  for(let n=0;n<free[j];n++)slots.push({j})
 }
 if(slots.length!==unseen.length)return false
 const options=unseen.map(c=>({g:group(c),slots:slots.flatMap(({j,g},idx)=>
  (g==null||g===group(c))&&!miss[c+':'+j]&&!(c===card&&j===target)?[idx]:[])}))
 options.sort((a,b)=>a.slots.length-b.slots.length)
 const assigned=Array(slots.length)
 function match(teams={}){
  assigned.fill(-1)
  function place(k,visited){
   for(const index of options[k].slots){
    if(visited[index]||(teams[k]!=null&&slots[index].j%2!==teams[k]))continue
    visited[index]=true
    if(assigned[index]===-1||place(assigned[index],visited)){
     assigned[index]=k
     return true
    }
   }
   return false
  }
  return options.every((_,k)=>place(k,[]))
 }
 if(!match())return true
 // A live round proves at least one set is split. An all-whole matching
 // would have auto-scored, but a different matching may still be playable.
 const sides=fixed.slice()
 assigned.forEach((k,index)=>sides[options[k].g]|=1<<(slots[index].j%2))
 if(sides.includes(3))return false
 for(const g of groups){
  const ids=options.flatMap((o,k)=>o.g===g?[k]:[])
  if(fixed[g]){
   // One card on the opposite team from a fixed owner is enough.
   for(const k of ids)if(match({[k]:fixed[g]===1?1:0}))return false
  }else{
   // Without a fixed owner, any split must separate one card from the first.
   const [first,...others]=ids
   for(const k of others)if(match({[first]:0,[k]:1})||match({[first]:1,[k]:0}))return false
  }
 }
 return true
}
function ask(r,i,j,c){
 const a=r.ps[i],b=r.ps[j]
 check(i===r.turn,'Wait for your turn.')
 check(Number.isInteger(j)&&b?.hand.length&&i%2!==j%2,'Choose an opponent with cards.')
 check(Number.isInteger(c)&&c>=0&&c<48&&!a.hand.includes(c)&&a.hand.some(x=>group(x)===group(c)),'Ask for a missing card in a set you hold.')
 r.pending={id:crypto.randomUUID(),i,j,c}
 // Keep the classification private until the round has ended.
 // A bot may take over the seat before the answer arrives.
 r.pendingSubstitute=!!r.stats?.[i]?.substitute
 r.pendingCertain=forcedAsk(playerView(r,i),j,c)
 clock(r)
}
function answer(r,who,id,yes){
 const q=r.pending
 check(q&&q.j===who&&q.id===id,'That request is no longer waiting for you.')
 const {i,j,c}=q,a=r.ps[i],b=r.ps[j]
 const k=b.hand.indexOf(c)
 check(yes===(k>=0),'Check your cards and answer again.')
 r.pending=null
 r.lastReply={...q,yes}
 r.minimum??={};r.requests??={}
 const row=r.stats?.[i]
 const stats=r.pendingSubstitute?row.substitute:row
 if(stats){
  stats.asked++
  if(yes){
   stats.correct++
   if(r.pendingCertain)stats.certain++
  }
 }
 delete r.pendingCertain
 delete r.pendingSubstitute
 r.misses=yes?0:(r.misses||0)+1
 r.steps=(r.steps||0)+1
 r.stale=(r.known[c]!=null||r.miss[c+':'+j])?(r.stale||0)+1:0
 observe(r,r.lastReply)
 if(yes){b.hand.splice(k,1);a.hand.push(c)}
 else r.turn=j
 log(r,a.name+' asked '+b.name+' for '+card(c)+(k<0?' — no.':' — yes!'),{i,j,c,yes})
 scheduleEnd(r)
}
function claim(r,i,g){
 check(i===r.turn,'You can only declare on your turn.')
 check(Number.isInteger(g)&&r.sets[g]===null&&r.ps[i].hand.some(c=>group(c)===g),'Declare a set you hold a card from.')
 scoreSet(r,g,i)
}
function scoreSet(r,g,i){
 const auto=i===null
 const sources=six(g).map(c=>r.ps.findIndex(p=>p.hand.includes(c)))
 const side=auto?sources[0]%2:i%2
 const ok=sources.every(j=>j>=0&&j%2===side)
 check(!auto||ok,'This set is still split.')
 r.misses=r.stale=r.steps=0
 const winner=r.sets[g]=ok?side:1-side
 for(const p of r.ps)p.hand=p.hand.filter(x=>group(x)!==g)
 const id=crypto.randomUUID()
 r.lastSet={id,g,i,ok,winner,sources,auto}
 r.offer=null
 r.turn=null
 r.collecting=Date.now()+2900
 if(r.sets.every(x=>x!==null))r.phase='done'
 else if(!scheduleEnd(r)){
  if(ok&&r.ps[i].hand.length)r.turn=i
  else{
   const active=six(0).filter(j=>r.ps[j].hand.length)
   const eligible=active.filter(j=>j%2===winner)
   r.offer={id,seats:eligible.length?eligible:active}
  }
 }
 const action=auto?'Auto-declared ':r.ps[i].name+(ok?' claimed ':' misdeclared ')
 log(r,action+setName(g)+' — '+teams[winner]+' scores.',null)
}
// Only the acting bot's own cards and observations visible at the table enter this function.
function decide(view){
 const {me,hand,counts,sets,known,miss,minimum,requests,stale,steps,misses,easy}=view
 const seats=six(0),ally=j=>j%2===me%2
 const groups=sets.flatMap((v,g)=>v===null?[g]:[])
 const cards=groups.flatMap(six),possible={}
 for(const c of cards){
  possible[c]=hand.includes(c)?[me]:known[c]!=null?[known[c]]:
   seats.filter(j=>j!==me&&counts[j]>0&&!miss[c+':'+j])
 }
 // A full hand excludes further cards. A player with N slots and N options must own all N.
 // An ask also proves at least one card in that set, adjusted for later transfers.
 let changed=true
 while(changed){
  changed=false
  for(const j of seats){
   const options=cards.filter(c=>possible[c].includes(j))
   const fixed=options.filter(c=>possible[c].length===1)
   for(const c of options)if(possible[c].length>1){
    if(fixed.length===counts[j]){possible[c]=possible[c].filter(x=>x!==j);changed=true}
    else if(options.length===counts[j]){possible[c]=[j];changed=true}
   }
   for(const g of groups){
    const min=minimum[g+':'+j]
    if(!min)continue
    const pool=six(g).filter(c=>possible[c].includes(j))
    if(pool.length===min)for(const c of pool)if(possible[c].length>1){possible[c]=[j];changed=true}
   }
  }
 }
 for(const g of groups){
  const pool=six(g).map(c=>possible[c])
  if(hand.some(c=>group(c)===g)&&pool.every(a=>a.length&&a.every(ally)))return {g,sure:true}
 }
 const slots=counts.slice()
 for(const c of cards)if(possible[c].length===1)slots[possible[c][0]]--
 const moves=[]
 for(const g of new Set(hand.map(group))){
  const held=six(g).filter(c=>possible[c].every(ally)).length
  for(const c of six(g))if(!hand.includes(c)){
   for(const j of seats)if(!ally(j)&&counts[j]){
    const times=requests[c+':'+j]||0
    if(!possible[c].includes(j))continue
    const score=(possible[c].length===1?6:3/possible[c].length)+held*.5+
     (minimum[g+':'+j]||0)*.3-4*times+Math.random()*.25
    moves.push({j,c,score})
   }
  }
 }
 const best=a=>a.sort((x,y)=>y.score-x.score)[0]
 // Count misses without extending the bot's memory of individual cards.
 const stalled=misses>=counts.filter(Boolean).length
 if(moves.length&&!stalled&&stale<5&&steps<24)return easy&&Math.random()<.6?pick(moves):best(moves)
 // Prefer a known transfer over a risky declaration. In a short endgame,
 // also check for guarantees implied by the automatic scoring rule.
 const certain=moves.find(({c})=>possible[c].length===1)||
  (groups.length<=2&&moves.find(({j,c})=>forcedAsk(view,j,c)))
 if(certain)return certain
 // Estimate team possession using the remaining slots, without naming owners.
 let guess
 for(const g of new Set(hand.map(group))){
  if(seats.some(j=>!ally(j)&&minimum[g+':'+j]))continue
  let score=1
  for(const c of six(g)){
   const choices=possible[c]
   if(choices.every(ally))continue
   if(!choices.some(ally)){score=0;break}
   const weight=ids=>ids.reduce((n,j)=>n+slots[j],0)
   score*=weight(choices.filter(ally))/weight(choices)
  }
  if(score>0&&(!guess||score>guess.score))guess={g,score}
 }
 if(guess&&(!moves.length||guess.score>=.2||stale>=9||steps>=32))return guess
 // Vary the search when no declaration is justified. Never retry a
 // card the available evidence rules out for that opponent.
 return stalled?pick(moves):best(moves)
}
function think(r){
 if(r.collecting||r.autoAt)return
 if(r.offer){
  const bots=r.offer.seats.filter(j=>r.ps[j].bot)
  if(bots.length)takeTurn(r,pick(bots),r.offer.id)
  return
 }
 if(r.pending){
  const {j,c,id}=r.pending
  if(r.ps[j].bot)answer(r,j,id,r.ps[j].hand.includes(c))
  return
 }
 const me=r.turn
 if(!r.ps[me]?.bot)return
 const play=decide(playerView(r,me))
 if(play?.g!=null)return claim(r,r.turn,play.g)
 if(play)ask(r,r.turn,play.j,play.c)
}
// Voice membership lasts only while the player checks in. Never save it with the deal.
const speakers=new WeakMap()
const restoringVoice=new WeakMap()
function voiceRoster(r,player,origin,mic){
 if(r.practice)return {voices:[]}
 // After a host reload an unchecked seat is unknown, not a voice departure.
 const recovery=restoringVoice.get(r)
 recovery?.waiting.delete(player)
 const checking=[]
 if(origin&&mic?.id&&typeof mic.id==='string'&&mic.id.length===36){
  speakers.set(player,{id:mic.id,origin,muted:mic.muted===true,at:Date.now()})
 }else{
  const previous=speakers.get(player)
  if(previous&&(previous.origin===origin||previous.id===mic?.retire))speakers.delete(player)
 }
 const voices=r.ps.map((p,seat)=>{
  if(!p.bot&&recovery?.until>Date.now()&&recovery.waiting.has(p))checking.push(seat)
  const v=speakers.get(p)
  if(p.bot||!v||Date.now()-v.at>15000)return null
  return {id:v.id,origin:v.origin,muted:v.muted}
 })
 if(!checking.length)restoringVoice.delete(r)
 return {voices,checking}
}
function action({op,code,key,name,j,c,g,practice,id,yes,limit,text,after,mic,level},origin){
 if(op==='create'){
 check(rooms.size<1500,'Table limit reached.')
 do{code=Array.from({length:6},()=>pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('')}while(rooms.has(code))
 check(level===undefined||levels.includes(level),'Unknown bot difficulty.')
 const p=player(name),r={level:level||'standard',ps:[p],phase:'lobby',seen:Date.now(),code,practice:!!practice}
 rooms.set(code,r)
 if(practice){fillBots(r.ps);deal(r)}
 key=p.key
 }
 const r=rooms.get(code)
 check(r,'Room not found. Check the code or create a new room.')
 const ps=r.ps
 if(op==='join'&&!ps.some(p=>!p.bot&&p.key===key)){
 check(r.phase==='lobby'&&ps.length<6,'This room is full or already playing.')
 const p=player(name)
 check(!ps.some(a=>a.name.toLowerCase()===p.name.toLowerCase()),'That name is taken.')
 p.chatStart=r.chatSeq||0
 ps.push(p);key=p.key
 }
 const i=ps.findIndex(p=>!p.bot&&p.key===key)
 check(i>=0,'Seat unavailable.')
 r.seen=ps[i].seen=Date.now()
 const away=p=>!p.bot&&Date.now()-p.seen>30000
 if(expire(r)){
  save()
  check(!['ask','claim','answer'].includes(op),'Time is up.')
 }
 if(op==='chat'){
  check(typeof text==='string'&&text.trim().length>0&&text.length<=240,'Enter up to 240 characters.')
  const p=ps[i]
  check(!p.sentAt||Date.now()-p.sentAt>=350,'Wait a moment before sending another message.')
  p.sentAt=Date.now()
  p.chatId??=crypto.randomUUID()
  r.chatSeq=(r.chatSeq||0)+1
  const message={seq:r.chatSeq,at:p.sentAt,name:p.name,author:p.chatId,text:text.trim()}
  r.chat=[...(r.chat||[]),message].slice(-40)
 }
 if(op==='difficulty'){
  check(i===0&&r.phase!=='play'&&!r.collecting,'Only the host can set difficulty before a deal.')
  check(levels.includes(level),'Unknown bot difficulty.')
  r.level=level
 }
 if(op==='timer'){
  check(i===0&&r.phase!=='play','Only the host can set the timer between rounds.')
  check([0,15,30,45,60].includes(limit),'Unknown time limit.')
  r.limit=limit
 }
 if(op==='fill'){
 check(i===0&&r.phase==='lobby','Only the host can add bots before the deal.')
 fillBots(ps)
 }
 if(op==='leave'&&r.phase==='lobby'){
 ps.splice(i,1)
 const next=ps.findIndex(p=>!p.bot)
 if(next<0)rooms.delete(code)
 else if(next>0)ps.unshift(...ps.splice(next,1))
 return {}
 }
 if(op==='swap'||op==='remove'||op==='replace'){
 check(!i&&Number.isInteger(j)&&j>0&&ps[j])
 if(op==='replace'){
  check(r.phase!=='lobby'&&away(ps[j]))
  const row=r.stats?.[j]
  // Saved games from before participant snapshots have counters only.
  if(row&&row.bot==null)Object.assign(row,{name:ps[j].name,bot:false})
  Object.assign(ps[j],{bot:true,key:null})
  if(row&&r.phase==='play')row.substitute=roundStats(ps[j])
  if((r.pending?.j??r.turn)===j)clock(r)
 }
 else{check(r.phase==='lobby');if(op==='remove')ps.splice(j,1);else{check(j>1);[ps[j-1],ps[j]]=[ps[j],ps[j-1]]}}
 }
 if(r.autoAt)check(!['start','ask','answer','claim','take'].includes(op),'The remaining sets are being scored.')
 if(['start','ask','claim'].includes(op))check(!r.collecting&&!r.offer,'Wait for the next turn.')
 if(op==='take')takeTurn(r,i,id)
 if(op==='start'){check(!i&&ps.length===6&&r.phase!=='play');deal(r)}
 if(op==='answer')answer(r,i,id,yes)
 if(op==='ask'||op==='claim'){
 check(!r.pending,'Wait for the answer before the next move.')
 check(r.phase==='play','Round ended.')
 if(op==='ask')ask(r,i,j,c);else claim(r,i,g)
 }
 const cursor=Math.max(ps[i].chatStart||0,Number.isSafeInteger(after)?after:0)
 const messages=(r.chat||[]).filter(m=>m.seq>cursor).map(({author,...message})=>({...message,mine:author===ps[i].chatId}))
 return {code,key,i,...voiceRoster(r,ps[i],origin,mic),messages,practice:!!r.practice,lastSet:r.lastSet,autoAt:r.autoAt,collecting:r.collecting,offer:r.offer,limit:r.limit||0,deadline:r.deadline,hostTime:Date.now(),phase:r.phase,turn:r.turn,pending:r.pending,lastReply:r.lastReply,sets:r.sets?.slice(),log:r.log?.slice(0,3),notice:r.notice,level:r.level||'standard',stats:r.phase==='done'?r.stats:undefined,hand:ps[i].hand,ps:ps.map(p=>({name:p.name,bot:p.bot,away:away(p),count:p.hand.length}))}
}
setInterval(()=>{for(const r of rooms.values()){
 if(Date.now()-r.seen>6*3600000)rooms.delete(r.code)
 else if(expire(r))save()
 else if(r.phase==='play'&&Date.now()>r.next&&Date.now()-r.seen<60000){r.next=Date.now()+BOT_PAUSE;think(r);save()}
}},300)
let hostCode,socket,identity,publicId,server,opening,waiting,discovery
const bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
const encode=b=>btoa(String.fromCharCode(...b))
const pin=code=>'nap-pin-'+code
function save(){
 if(hostCode&&rooms.has(hostCode))sessionStorage.setItem('nap-host-'+hostCode,JSON.stringify(rooms.get(hostCode)))
}
// Retire just the departing mic, even when a new tab has taken the same seat.
let activeMic
addEventListener('pagehide',()=>{
 save()
 if(!hostCode&&activeMic&&server&&socket?.readyState===1){
  try{transmit(server,{endVoice:activeMic})}catch{}
 }
 socket?.close()
})
function run(data,origin=publicId){
 try{const reply=action(data,origin);if(data.op!=='poll')save();return reply}
 catch(e){return {error:e.message}}
}
function send(msg){socket.send(JSON.stringify(msg))}
function seal(to,body){
 const n=nacl.randomBytes(24)
 const box=nacl.box(new TextEncoder().encode(JSON.stringify(body)),n,bytes(to),identity.secretKey)
 return {from:publicId,to,n:encode(n),box:encode(box)}
}
function transmit(to,body){send(seal(to,body))}
const recent=new Set()
let heard=0
function receive(event){
 heard=Date.now()
 try{
 const message=JSON.parse(event.data).message
 const batch=Array.isArray(message?.audio)
 const m=batch?message.audio.slice(0,5).find(item=>item?.to===publicId):message
 if(batch&&(!m||!request.acceptVoice?.(m.from)))return
 if(!m||m.to!==publicId||typeof m.from!=='string'||m.from.length!==44){
 if(hostCode&&typeof m?.hello==='string'&&m.hello.length===44)send({welcome:publicId,guest:m.hello})
 if(!hostCode&&discovery&&m?.guest===publicId&&bytes(m.welcome).length===32)discovery(m.welcome)
 return
 }
 if(!hostCode&&m.from!==server&&!request.acceptVoice?.(m.from))return
 const plain=nacl.box.open(bytes(m.box),bytes(m.n),bytes(m.from),identity.secretKey)
 if(!plain)return
 const {id,data,result,at,signal,endVoice}=JSON.parse(new TextDecoder().decode(plain))
 if(hostCode&&typeof endVoice==='string'){
  for(const player of rooms.get(hostCode)?.ps||[]){
   const mic=speakers.get(player)
   if(mic?.origin===m.from&&mic.id===endVoice)speakers.delete(player)
  }
  return
 }
 if(signal){
  if(request.acceptVoice?.(m.from))request.onVoice?.(m.from,signal)
  return
 }
 if(batch||(!hostCode&&m.from!==server))return
 if(hostCode){
 if(!Number.isFinite(at)||Math.abs(Date.now()-at)>300000||recent.has(id)||typeof id!=='string'||!['join','poll','ask','answer','claim','take','leave','chat'].includes(data?.op))return
 recent.add(id)
 if(recent.size>4096)recent.delete(recent.values().next().value)
 transmit(m.from,{id,result:run({...data,code:hostCode},m.from)})
 }else if(waiting?.id===id)waiting.resolve(result)
 }catch{}
}
// A socket can die without closing when a phone changes network. Guests check in
// every second, so 8 s without any message means it is time for a new one.
function silent(){
 const guests=rooms.get(hostCode)?.ps.slice(1).some(p=>!p.bot&&Date.now()-p.seen<60000)
 return Date.now()-heard>8000&&(!hostCode||guests)
}
function openSocket(code){
 if(socket?.readyState===1&&socket.room===code&&!silent())return Promise.resolve()
 if(opening)return opening
 socket?.close()
 const ws=socket=new WebSocket('wss://itty.ws/c/napoleon-resnick28-v1-'+code)
 ws.room=code
 ws.onmessage=receive
 opening=new Promise((resolve,reject)=>{
 const t=setTimeout(()=>{ws.close();reject(Error('Offline'))},10000)
 ws.onopen=()=>{heard=Date.now();clearTimeout(t);resolve()}
 ws.onclose=()=>{clearTimeout(t);reject(Error('Offline'))}
 }).finally(()=>opening=null)
 return opening
}
function identify(secret){
 identity=secret?nacl.box.keyPair.fromSecretKey(bytes(secret)):nacl.box.keyPair()
 publicId=encode(identity.publicKey)
}
async function host(code,practice){
 const storage='nap-identity-'+code
 identify(sessionStorage.getItem(storage))
 if(!practice)await openSocket(code)
 hostCode=code
 sessionStorage.setItem(storage,encode(identity.secretKey))
 save()
}
function timed(register,ms=8500){
 return new Promise((resolve,reject)=>{
 const t=setTimeout(()=>reject(Error('Room unavailable')),ms)
 register(value=>{clearTimeout(t);resolve(value)})
 })
}
// A host refresh loses the check-ins in flight. Retry those soon: two long waits
// in a row would outlast the 15 s limit that ends voice.
let answered=false
async function remote(data){
 if(!identity)identify()
 await openSocket(data.code)
 server=localStorage.getItem(pin(data.code))||(roomCode()===data.code&&location.hash.slice(1))
 if(!server){
 try{server=await timed(ok=>{discovery=ok;send({hello:publicId})})}
 finally{discovery=null}
 }
 const id=crypto.randomUUID()
 try{
 const result=await timed(resolve=>{waiting={id,resolve};transmit(server,{id,data,at:Date.now()})},answered&&data.op==='poll'?4000:8500)
 answered=true
 if(!result.error)localStorage.setItem(pin(data.code),server)
 return result
 }finally{waiting=null}
}
const request=async data=>{
 if(data.op==='create'){
 const result=run(data)
 if(result.error)return result
 const room=rooms.get(result.code)
 await host(result.code,room.practice)
 return {...result,invite:publicId}
 }
 if(!/^[A-Z2-9]{6}$/.test(data.code))return {error:'Enter a six-character code.'}
 if(!hostCode&&data.op==='poll'){
 const r=JSON.parse(sessionStorage.getItem('nap-host-'+data.code)||'null')
 if(r&&r.ps[0].key===data.key){
 scheduleEnd(r)
 rooms.set(r.code,r)
 await host(r.code,r.practice)
 // A guest may have an outstanding 8.5 s poll when the old socket closes.
 if(!r.practice)restoringVoice.set(r,{waiting:new Set(r.ps.slice(1).filter(p=>!p.bot)),until:Date.now()+11000})
 }
 }
 if(hostCode===data.code){
 if(!rooms.get(hostCode).practice)await openSocket(hostCode)
 return {...run(data),invite:publicId}
 }
 // A reload creates a new sender identity. If the closing message was lost,
 // remove the previous mic by session ID on the first authenticated check-in.
 const slot='nap-last-mic-'+data.code
 const previous=sessionStorage.getItem(slot)
 activeMic=data.mic?.id
 if(activeMic&&activeMic!==previous)sessionStorage.setItem(slot,activeMic)
 const reply=await remote(previous&&!activeMic?{...data,mic:{retire:previous}}:data)
 if(!reply.error&&previous&&!activeMic)sessionStorage.removeItem(slot)
 return {...reply,invite:server}
}
request.sendVoice=(to,signal)=>{
 if(socket?.readyState===1&&to!==publicId)transmit(to,{signal})
}
// Batch at most five individually encrypted frames into a single socket write.
// Discard audio once about 120 ms is queued, so a slow uplink cannot build up a delay.
request.sendAudio=frames=>{
 if(!frames.length||socket?.readyState!==1)return
 const message=JSON.stringify({audio:frames.map(({to,signal})=>seal(to,{signal}))})
 if(socket.bufferedAmount<3*message.length)socket.send(message)
}
// The same sealed envelope can travel through another player, who cannot open it.
request.sealVoice=(to,signal)=>JSON.stringify(seal(to,{signal}))
request.openVoice=(m,via)=>{
 if(m.to!==publicId)return false
 try{
  const plain=request.acceptVoice?.(m.from)&&nacl.box.open(bytes(m.box),bytes(m.n),bytes(m.from),identity.secretKey)
  if(plain)request.onVoice?.(m.from,JSON.parse(new TextDecoder().decode(plain)).signal,via)
 }catch{}
 return true
}
return request
})()

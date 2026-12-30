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
function log(r,s){r.log=[s,...r.log].slice(0,12);r.next=Date.now()+2700}
function fillBots(ps){
 const names=['Mira','Leo','Nina','Sam','Ivy','Arun']
 for(const name of names){
  if(ps.length===6)break
  if(!ps.some(p=>p.name.toLowerCase()===name.toLowerCase()))ps.push(player(name,true))
 }
}
function deal(r){
 const deck=Array.from({length:48},(_,i)=>i)
 for(const p of r.ps)p.hand=Array.from({length:8},()=>deck.splice(randomInt(deck.length),1)[0])
 Object.assign(r,{phase:'play',pending:null,lastReply:null,turn:randomInt(6),sets:Array(8).fill(null),log:[],known:{},miss:{}})
 log(r,r.ps[r.turn].name+' starts the round.')
}
function ask(r,i,j,c){
 const a=r.ps[i],b=r.ps[j]
 check(i===r.turn,'Wait for your turn.')
 check(Number.isInteger(j)&&b?.hand.length&&i%2!==j%2,'Choose an opponent with cards.')
 check(Number.isInteger(c)&&c>=0&&c<48&&!a.hand.includes(c)&&a.hand.some(x=>group(x)===group(c)),'Ask for a missing card in a set you hold.')
 r.pending={id:crypto.randomUUID(),i,j,c}
 r.next=Date.now()+2800
}
function answer(r,who,id,yes){
 const q=r.pending
 check(q&&q.j===who&&q.id===id,'That request is no longer waiting for you.')
 const {i,j,c}=q,a=r.ps[i],b=r.ps[j]
 const k=b.hand.indexOf(c)
 check(yes===(k>=0),'Check your cards and answer again.')
 r.pending=null
 r.lastReply={...q,yes}
 if(k>=0){b.hand.splice(k,1);a.hand.push(c);r.known[c]=i}
 else{r.turn=j;r.miss[c+':'+j]=true}
 log(r,a.name+' asked '+b.name+' for '+card(c)+(k<0?' — no.':' — yes!'))
}
function claim(r,i,g,owners){
 check(Number.isInteger(g)&&r.sets[g]===null&&Array.isArray(owners)&&owners.length===6&&owners.every(x=>Number.isInteger(x)&&r.ps[x]&&x%2===i%2))
 const ok=six(g).every((c,k)=>r.ps[owners[k]].hand.includes(c))
 const winner=r.sets[g]=ok?i%2:1-i%2
 for(const p of r.ps)p.hand=p.hand.filter(x=>group(x)!==g)
 log(r,r.ps[i].name+(ok?' claimed ':' misdeclared ')+setName(g)+' — '+teams[winner]+' scores.')
 if(r.sets.every(x=>x!==null))r.phase='done'
 else if(!r.ps[r.turn].hand.length){
 const active=six(0).filter(j=>r.ps[j].hand.length)
 r.turn=active.find(j=>j%2===r.turn%2)??active[0]
 }
}
function think(r){
 if(r.pending){
 const {j,c,id}=r.pending
 if(r.ps[j].bot)answer(r,j,id,r.ps[j].hand.includes(c))
 return
 }
 const i=r.turn,p=r.ps[i],targets=six(0).filter(j=>j%2!==i%2&&r.ps[j].hand.length)
 for(const j of six(0).filter(j=>r.ps[j].bot)){
 for(let g=0;g<8;g++)if(r.sets[g]===null){
 const owners=six(g).map(c=>r.ps[j].hand.includes(c)?j:r.known[c])
 if(owners.every(x=>x%2===j%2))return claim(r,j,g,owners)
 }}
 if(!p.bot)return
 if(!targets.length){
 const g=r.sets.indexOf(null)
 return claim(r,i,g,six(g).map(c=>r.ps.findIndex(a=>a.hand.includes(c))))
 }
 const choices=p.hand.flatMap(c=>six(group(c))).filter(c=>!p.hand.includes(c)).flatMap(c=>targets.map(j=>[j,c]))
 if(!choices.length){const g=group(p.hand[0]);return claim(r,i,g,six(g).map(()=>i))}
 const certain=choices.filter(([j,c])=>r.known[c]===j)
 const possible=choices.filter(([j,c])=>r.known[c]==null&&!r.miss[c+':'+j])
 ask(r,i,...pick(certain.length?certain:possible.length?possible:choices))
}
function action({op,code,key,name,j,c,g,owners,practice,id,yes}){
 if(op==='create'){
 check(rooms.size<1500,'Table limit reached.')
 do{code=Array.from({length:6},()=>pick('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('')}while(rooms.has(code))
 const p=player(name),r={ps:[p],phase:'lobby',seen:Date.now(),code}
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
 ps.push(p);key=p.key
 }
 const i=ps.findIndex(p=>!p.bot&&p.key===key)
 check(i>=0,'Seat unavailable.')
 r.seen=ps[i].seen=Date.now()
 const away=p=>!p.bot&&Date.now()-p.seen>30000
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
 if(op==='replace'){check(r.phase!=='lobby'&&away(ps[j]));Object.assign(ps[j],{bot:true,key:null})}
 else{check(r.phase==='lobby');if(op==='remove')ps.splice(j,1);else{check(j>1);[ps[j-1],ps[j]]=[ps[j],ps[j-1]]}}
 }
 if(op==='start'){check(!i&&ps.length===6&&r.phase!=='play');deal(r)}
 if(op==='answer')answer(r,i,id,yes)
 if(op==='ask'||op==='claim'){
 check(!r.pending,'Wait for the answer before the next move.')
 check(r.phase==='play','Round ended.')
 if(op==='ask')ask(r,i,j,c);else claim(r,i,g,owners)
 }
 return {code,key,i,phase:r.phase,turn:r.turn,pending:r.pending,lastReply:r.lastReply,sets:r.sets,log:r.log,hand:ps[i].hand,ps:ps.map(p=>({name:p.name,bot:p.bot,away:away(p),count:p.hand.length}))}
}
setInterval(()=>{for(const r of rooms.values()){
 if(Date.now()-r.seen>6*3600000)rooms.delete(r.code)
 else if(r.phase==='play'&&Date.now()>r.next&&Date.now()-r.seen<60000){r.next=Date.now()+1500;think(r);save()}
}},300)
let hostCode,socket,identity,publicId,server,opening,waiting,discovery
const bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
const encode=b=>btoa(String.fromCharCode(...b))
const pin=code=>'nap-pin-'+code
function save(){
 if(hostCode&&rooms.has(hostCode))sessionStorage.setItem('nap-host-'+hostCode,JSON.stringify(rooms.get(hostCode)))
}
addEventListener('pagehide',()=>{save();socket?.close()})
function run(data){
 try{const reply=action(data);if(data.op!=='poll')save();return reply}
 catch(e){return {error:e.message}}
}
function send(msg){socket.send(JSON.stringify(msg))}
function transmit(to,body){
 const n=nacl.randomBytes(24)
 const box=nacl.box(new TextEncoder().encode(JSON.stringify(body)),n,bytes(to),identity.secretKey)
 send({from:publicId,to,n:encode(n),box:encode(box)})
}
const recent=new Set()
function receive(event){
 try{
 const m=JSON.parse(event.data).message
 if(!m||m.to!==publicId||typeof m.from!=='string'||m.from.length!==44){
 if(hostCode&&typeof m?.hello==='string'&&m.hello.length===44)send({welcome:publicId,guest:m.hello})
 if(!hostCode&&discovery&&m?.guest===publicId&&bytes(m.welcome).length===32)discovery(m.welcome)
 return
 }
 if(!hostCode&&m.from!==server)return
 const plain=nacl.box.open(bytes(m.box),bytes(m.n),bytes(m.from),identity.secretKey)
 if(!plain)return
 const {id,data,result,at}=JSON.parse(new TextDecoder().decode(plain))
 if(hostCode){
 if(!Number.isFinite(at)||Math.abs(Date.now()-at)>300000||recent.has(id)||typeof id!=='string'||!['join','poll','ask','answer','claim','leave'].includes(data?.op))return
 recent.add(id)
 if(recent.size>4096)recent.delete(recent.values().next().value)
 transmit(m.from,{id,result:run({...data,code:hostCode})})
 }else if(waiting?.id===id)waiting.resolve(result)
 }catch{}
}
function openSocket(code){
 if(socket?.readyState===1&&socket.room===code)return Promise.resolve()
 if(opening)return opening
 socket?.close()
 const ws=socket=new WebSocket('wss://itty.ws/c/napoleon-resnick28-v1-'+code)
 ws.room=code
 ws.onmessage=receive
 opening=new Promise((resolve,reject)=>{
 const t=setTimeout(()=>{ws.close();reject(Error('Offline'))},10000)
 ws.onopen=()=>{clearTimeout(t);resolve()}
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
function timed(register){
 return new Promise((resolve,reject)=>{
 const t=setTimeout(()=>reject(Error('Room unavailable')),8500)
 register(value=>{clearTimeout(t);resolve(value)})
 })
}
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
 const result=await timed(resolve=>{waiting={id,resolve};transmit(server,{id,data,at:Date.now()})})
 if(!result.error)localStorage.setItem(pin(data.code),server)
 return result
 }finally{waiting=null}
}
return async data=>{
 if(data.op==='create'){
 const result=run(data)
 if(result.error)return result
 const room=rooms.get(result.code)
 room.practice=!!data.practice
 await host(result.code,room.practice)
 return {...result,invite:publicId}
 }
 if(!/^[A-Z2-9]{6}$/.test(data.code))return {error:'Enter a six-character code.'}
 if(!hostCode&&data.op==='poll'){
 const r=JSON.parse(sessionStorage.getItem('nap-host-'+data.code)||'null')
 if(r&&r.ps[0].key===data.key){
 rooms.set(r.code,r)
 await host(r.code,r.practice)
 }
 }
 if(hostCode===data.code){
 if(!rooms.get(hostCode).practice)await openSocket(hostCode)
 return {...run(data),invite:publicId}
 }
 const reply=await remote(data)
 return {...reply,invite:server}
}
})()

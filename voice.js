// Prefer direct audio. Until a pair connects, use encrypted frames passed on by a
// player both can reach, or the slower room relay. Keep trying to go direct.
// The room relay takes about 300 ms to deliver a frame in India. A TURN server avoids that
// for pairs that can never connect: {urls:'turn:…',username:'…',credential:'…'}
const iceServers=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]
function setupVoice(request,poll){
 const tools=document.createElement('div'),panel=document.createElement('aside')
 const svg=path=>`<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`
 tools.id='voiceTools'
 tools.hidden=panel.hidden=true
 tools.innerHTML=`<button id="voiceToggle" aria-controls="voicePanel" aria-expanded="false">${svg('M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v8H5a2 2 0 0 1-2-2zm18 0h-4v8h2a2 2 0 0 0 2-2z')}<span>Voice</span><b></b></button><button id="voiceMic" hidden></button>`
 document.querySelector('#rules').before(tools)
 panel.id='voicePanel'
 panel.setAttribute('aria-label','Voice chat')
 panel.innerHTML=`<div class="voiceTitle"><strong>Voice chat</strong><button aria-label="Close voice panel">×</button></div>
 <p id="voiceInfo"></p><div id="voiceList"></div>
 <p role="status" id="voiceNote"></p>
 <button id="voicePlay" hidden>Enable sound</button>
 <button id="voiceJoin" class="primary">Join voice</button>
 <div id="voiceActions" hidden><button id="voiceMute"></button><button id="voiceLeave">Leave voice</button></div>`
 document.body.append(panel)
 const q=id=>document.getElementById('voice'+id)
 const toggle=q('Toggle'),mic=q('Mic'),join=q('Join'),mute=q('Mute'),note=q('Note'),list=q('List')
 let stream,context,localMeter,session,joining=false,generation=0,members=[],self,watchdog,meterTimer,routeTimer
 const peers=new Map(),tries=new Map()
 const track=()=>stream?.getAudioTracks()[0]
 const direct=id=>peers.get(id)?.pc.connectionState==='connected'
 const presence=()=>stream?{id:session,muted:!track().enabled}:null
 function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false')}
 toggle.onclick=()=>{
  if(!panel.hidden)return close()
  panel.hidden=false
  toggle.setAttribute('aria-expanded','true')
  paint()
 }
 panel.querySelector('.voiceTitle button').onclick=()=>{close();toggle.focus()}
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&!tools.contains(e.target))close()
 })
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.hidden){close();toggle.focus()}
 })
 function paint(){
  const people=members.filter(Boolean).filter(m=>m.seat!==self?.seat)
  if(stream)people.unshift({...self,...presence(),local:true})
  const n=people.length
  toggle.querySelector('b').textContent=n||''
  toggle.title='Voice chat · '+n+' joined'
  toggle.setAttribute('aria-label',toggle.title)
  q('Info').textContent=stream
   ? n===1?'You’re the first here. Friends can join from Voice.':'Everyone in voice can hear you when your mic is on.'
   :'Talk to both teams. Direct audio can reveal your network address to other players. If it fails, encrypted audio goes through another player or the room relay.'
  join.hidden=!!stream
  join.disabled=joining
  join.textContent=joining?'Waiting for microphone…':'Join voice'
  mic.hidden=q('Actions').hidden=!stream
  if(stream){
   const on=track().enabled
   mic.classList.toggle('muted',!on)
   mic.title=on?'Mute microphone':'Unmute microphone'
   mic.setAttribute('aria-label',mic.title)
   mute.textContent=on?'Mute':'Unmute'
   mic.innerHTML=svg(on?'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6':'M2 2l20 20M10 3a3 3 0 0 1 5 2v5M9 9v2a3 3 0 0 0 4 3M5 10v1a7 7 0 0 0 11 6M19 10v1l-.5 3M12 18v4M9 22h6')
  }
  q('Play').hidden=![...peers.values()].some(p=>p.blocked)&&!(relays.size&&context?.state==='suspended')
  const unavailable=link=>link&&(link.failed||(!link.ready&&Date.now()-link.started>7000))
  const links=[...relays].filter(([id])=>!direct(id)).map(([,link])=>link)
  if(stream)note.textContent=links.some(unavailable)
   ?'Still trying to reach some players. If this continues, both players should refresh and join voice again.'
   :links.some(link=>link.ready&&!hop(link))?'The room relay adds a short delay. Still trying for a direct connection.':''
  list.replaceChildren()
  for(const m of people){
   const p=peers.get(m.id),row=document.createElement('div'),name=document.createElement('span'),status=document.createElement('small')
   row.dataset.seat=m.seat
   name.textContent=m.name+(m.local?' (you)':'')
   const link=relays.get(m.id)
   if(!stream||m.local)status.textContent=m.muted?'Muted':m.local?'Mic on':'In voice'
   else if(direct(m.id)||link?.ready){
    const via=!direct(m.id)&&hop(link)&&members.find(x=>x?.id===link.hop)
    status.textContent=m.muted?'Muted':direct(m.id)?'Connected':via?'Via '+via.name:'Relay'
   }else status.textContent=unavailable(link)?'Unavailable':'Connecting…'
   row.append(name,status)
   list.append(row)
  }
  highlight()
 }
 function meter(input){
  if(!context)return
  const source=context.createMediaStreamSource(input),analyser=context.createAnalyser()
  analyser.fftSize=512
  source.connect(analyser)
  const data=new Uint8Array(analyser.fftSize)
  let until=0
  return {speaking(){
   analyser.getByteTimeDomainData(data)
   if(data.some(x=>Math.abs(x-128)>6))until=Date.now()+320
   return Date.now()<until
  },stop(){source.disconnect();analyser.disconnect()}}
 }
 function highlight(){
  const speaking=new Set()
  if(track()?.enabled&&localMeter?.speaking())speaking.add(self.seat)
  for(const m of members)if(m&&!m.muted&&(peers.get(m.id)?.meter?.speaking()||relays.get(m.id)?.until>Date.now()))speaking.add(m.seat)
  mic.classList.toggle('speaking',speaking.has(self?.seat))
  const rows=document.querySelectorAll('.lobby .panel .row')
  for(let i=0;i<6;i++){
   const active=speaking.has(i)
   rows[i]?.classList.toggle('voiceSpeaking',active)
   document.getElementById('seat'+i)?.classList.toggle('voiceSpeaking',active)
   list.querySelector('[data-seat="'+i+'"]')?.classList.toggle('voiceSpeaking',active)
  }
 }
 function drop(id){
  const p=peers.get(id)
  if(!p)return
  peers.delete(id)
  p.pc.ontrack=p.pc.onconnectionstatechange=null
  p.pc.close()
  p.meter?.stop()
  p.audio.srcObject=null
  p.audio.remove()
 }
 function stop(message=''){
  generation++
  joining=false
  clearInterval(meterTimer)
  clearInterval(routeTimer)
  clearTimeout(watchdog)
  for(const id of peers.keys())drop(id)
  for(const id of relays.keys())removeRelay(id)
  waiting.clear()
  tries.clear()
  loading=null
  stream?.getTracks().forEach(t=>t.stop())
  localMeter?.stop()
  context?.close()
  session=stream=context=localMeter=null
  note.textContent=message
  paint()
 }
 function reset(){
  close()
  tools.hidden=true
  members=[]
  self=null
  stop()
 }
 addEventListener('pagehide',reset)
 join.onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){
   note.textContent='Voice needs microphone support and a secure browser connection.'
   return
  }
  const g=++generation
  joining=true
  watch()
  note.textContent=''
  paint()
  try{
   if(window.AudioContext){
    context=new AudioContext()
    context.resume().catch(()=>{})
   }
   const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})
   if(g!==generation){input.getTracks().forEach(t=>t.stop());return}
   joining=false
   session=crypto.randomUUID()
   stream=input
   track().onended=()=>{if(g===generation){stop('Microphone disconnected. Join again when ready.');poll()}}
   localMeter=meter(stream)
   meterTimer=setInterval(highlight,120)
   routeTimer=setInterval(findRoutes,1000)
   watch()
   paint()
   poll()
  }catch(e){
   if(g===generation)stop(e.name==='NotAllowedError'?'Microphone access is blocked. Allow it in site settings and try again.':'Microphone unavailable. Check your input device and try again.')
  }
 }
 mic.onclick=mute.onclick=()=>{
  if(!stream)return
  track().enabled=!track().enabled
  capture?.codec.reset()
  if(track().enabled&&context)for(const link of relays.values())link.sendAfter=context.currentTime+.04
  paint()
  poll()
 }
 q('Leave').onclick=()=>{stop();poll()}
 function watch(){
  clearTimeout(watchdog)
  watchdog=setTimeout(()=>stop('Lost contact with the table. Join again to reconnect.'),15000)
 }
 async function play(p){
  try{await p.audio.play();p.blocked=false}catch{p.blocked=true}
  paint()
 }
 q('Play').onclick=()=>{
  context?.resume()
  for(const p of peers.values())if(p.blocked)play(p)
 }
 // Fallback is negotiated separately for each pair. Both sides must confirm
 // their current microphone session before any samples leave this browser.
 const relays=new Map(),waiting=new Map()
 let capture,loading,sequence=0
 // A route through another player is valid only while replies keep coming back.
 const hop=link=>Date.now()-link.hopAt<3500&&sendable(link.hop)
 function sendable(id){
  const channel=peers.get(id)?.channel
  return channel?.readyState==='open'&&channel.bufferedAmount<8000?channel:null
 }
 function findRoutes(){
  for(const [dst,link] of relays)if(link.ready)for(const via of peers.keys())
   if(via!==dst)sendable(via)?.send(request.sealVoice(link.origin,{src:session,dst,relay:'probe',at:performance.now()}))
 }
 // Pass on a frame between two players in voice. It stays sealed for its recipient
 // and moves only once: it must come straight from its author.
 function carry(id,data){
  if(typeof data!=='string'||data.length>4000)return
  let m
  try{m=JSON.parse(data)}catch{return}
  if(!m||request.openVoice(m,id)||m.from!==peers.get(id)?.origin)return
  for(const [next,p] of peers)if(p.origin===m.to&&next!==id)sendable(next)?.send(data)
 }
 function removeRelay(id){
  const link=relays.get(id)
  if(!link)return
  if(link.decoder?.state==='configured')link.decoder.close()
  link.output?.disconnect()
  relays.delete(id)
  if(!relays.size&&capture){
   capture.codec.reset()
   capture.source.disconnect()
   capture.node.port.close()
   capture.node.disconnect()
   capture=null
  }
 }
 async function prepareCapture(){
  if(capture)return
  if(!context?.audioWorklet)throw Error('Audio worklets unavailable')
  const ctx=context
  loading??=Promise.all([ctx.audioWorklet.addModule('voice-capture.js?v=13'),relayFormat(ctx.sampleRate)])
  const [,config]=await loading.catch(e=>{loading=null;throw e})
  if(context!==ctx||capture||!relays.size)return
  const node=new AudioWorkletNode(ctx,'voice-capture',{numberOfOutputs:0,channelCount:1})
  const source=ctx.createMediaStreamSource(stream)
  const codec=relayEncoder(ctx,config,packets=>{
   if(capture?.node!==node||!track()?.enabled)return
   const seq=++sequence,frames=[]
   for(const {dst,link,format,audio} of packets){
    if(relays.get(dst)!==link)continue
    const signal={src:session,dst,relay:'audio',format,audio,seq},route=hop(link)
    if(route)route.send(request.sealVoice(link.origin,signal))
    else frames.push({to:link.origin,signal})
   }
   request.sendAudio(frames)
  })
  capture={source,node,codec,format:config?'opus':'wide'}
  node.port.onmessage=({data:{samples,time}})=>{
   if(capture?.node!==node||!track()?.enabled)return
   const recipients=[]
   for(const [dst,link] of relays){
    if(!link.ready||time<link.sendAfter)continue
    recipients.push({dst,link,format:link.format})
   }
   if(recipients.length)codec.push(samples,time,recipients)
  }
  source.connect(node)
 }
 function hello(id,link,kind){
  link.lastHello=Date.now()
  request.sendVoice(link.origin,{src:session,dst:id,relay:kind,format:link.wideOnly?'wide':capture.format})
 }
 async function useRelay(m,kind,format){
  let link=relays.get(m.id)
  if(!link){
   link={origin:m.origin,started:Date.now(),until:0,lastSeq:0}
   relays.set(m.id,link)
  }
  if(link.failed&&Date.now()-link.failed<5000)return
  try{
   await prepareCapture()
   if(relays.get(m.id)!==link)return
   link.failed=0
   if(!link.output){
    link.output=context.createGain()
    link.output.connect(context.destination)
   }
   if(kind)link.format=format==='opus'||format==='wide'?format:'legacy'
   if(kind&&!link.ready){
    link.ready=true
    link.sendAfter=context.currentTime+(link.format==='legacy'?.12:.04)
   }
   if(kind==='hello')hello(m.id,link,'ack')
   else if(!link.ready&&(!link.lastHello||Date.now()-link.lastHello>900))hello(m.id,link,'hello')
  }catch{link.failed=Date.now()}
  paint()
 }
 function receiveAudio(id,audio,seq,format='legacy'){
  const link=relays.get(id)
  if(!link?.ready||typeof audio!=='string'||audio.length>2048||!Number.isSafeInteger(seq)||seq<=link.lastSeq)return
  if(context.state!=='running')return
  let bytes
  try{bytes=Uint8Array.from(atob(audio),c=>c.charCodeAt(0))}catch{return}
  if(format==='opus'){
   if(!bytes.length||bytes.length>1275||link.wideOnly)return
  }else if(bytes.length!==(format==='wide'?640:format==='legacy'?960:0)||!bytes.length)return
  link.lastSeq=seq
  decodeVoice(context,link,format,bytes,buffer=>{
   if(relays.get(id)===link)playVoice(context,link,buffer)
  },()=>{
   if(relays.get(id)!==link||link.wideOnly)return
   link.wideOnly=true
   hello(id,link,'ack')
  })
 }
 function connect(m,token){
  drop(m.id)
  const pc=new RTCPeerConnection({iceServers})
  const channel=pc.createDataChannel('hop',{negotiated:true,id:0,ordered:false,maxRetransmits:0})
  const p={pc,token,channel,origin:m.origin,audio:new Audio(),until:Date.now()+9000}
  channel.onmessage=({data})=>{if(peers.get(m.id)===p)carry(m.id,data)}
  peers.set(m.id,p)
  pc.ontrack=({track})=>{
   if(track.kind!=='audio'||peers.get(m.id)!==p)return
   const input=new MediaStream([track])
   p.audio.srcObject=input
   p.meter=meter(input)
   play(p)
  }
  pc.onconnectionstatechange=()=>{
   if(pc.connectionState==='connected'){
    p.until=Infinity
    waiting.delete(m.id)
    tries.delete(m.id)
    if(relays.has(m.id))endRelay(m)
   }
   if(pc.connectionState==='disconnected'){
    p.until=Date.now()+6000
    waiting.set(m.id,Date.now()+1000)
   }
   if(pc.connectionState==='failed')waiting.set(m.id,0)
   paint()
  }
  pc.addTrack(track(),stream)
  return p
 }
 // Each side stops its own relay once it is connected and tells the other. Whoever
 // is still connecting keeps the relay until its own connection is up.
 function endRelay(m){
  removeRelay(m.id)
  request.sendVoice(m.origin,{src:session,dst:m.id,relay:'end'})
 }
 // Send a single description with gathered candidates over the room's encrypted channel.
 async function describe(m,p){
  const {pc,token}=p
  await pc.setLocalDescription()
  if(pc.iceGatheringState!=='complete')await new Promise(done=>{
   const t=setTimeout(done,2500)
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);done()}}
  })
  if(peers.get(m.id)===p)request.sendVoice(m.origin,{src:session,dst:m.id,token,description:pc.localDescription.toJSON()})
 }
 request.acceptVoice=from=>!!stream&&members.some(m=>m?.origin===from&&m.seat!==self.seat)
 request.onVoice=async(from,{src,dst,token,description,relay,audio,seq,format,at},via)=>{
  const m=members.find(m=>m?.origin===from&&m.id===src)
  if(!stream||dst!==session||!m||m.seat===self.seat)return
  if(relay==='probe')return void sendable(via)?.send(request.sealVoice(from,{src:session,dst:src,relay:'probed',at}))
  if(relay==='probed'){
   const link=relays.get(src),trip=performance.now()-at
   if(!link||!sendable(via)||!(trip>=0&&trip<3000))return
   if(link.hop===via||!hop(link)||trip<link.trip-15)Object.assign(link,{hop:via,trip,hopAt:Date.now()})
   return
  }
  if(relay==='end'){if(direct(src))removeRelay(src);return}
  // A late reply must not restart a relay that this side already ended.
  if(relay==='ack'&&!relays.has(src))return direct(src)?endRelay(m):undefined
  if(relay==='hello'||relay==='ack')return useRelay(m,relay,format)
  if(relay==='audio')return receiveAudio(src,audio,seq,format)
  if(typeof token!=='string'||token.length!==36)return
  const sdp=description?.sdp
  if(typeof sdp!=='string'||sdp.length>32000||!['m=audio','m=application,m=audio'].includes(sdp.match(/^m=\w+/gm)?.sort().join()))return
  let p=peers.get(src)
  try{
   if(session<src){
    if(description.type==='answer'&&p?.token===token&&p.pc.signalingState==='have-local-offer')await p.pc.setRemoteDescription(description)
   }else if(description.type==='offer'&&p?.token!==token){
    p=connect(m,token)
    await p.pc.setRemoteDescription(description)
    if(peers.get(src)===p)await describe(m,p)
   }
  }catch{if(p&&peers.get(src)===p)drop(src)}
 }
 function sync(state,voices,checking=[]){
  if(state.practice||!Array.isArray(voices)){
   if(!tools.hidden)reset()
   return
  }
  tools.hidden=false
  self={seat:state.i,name:state.ps[state.i].name}
  members=voices.map((v,seat)=>{
   const name=state.ps[seat].name
   if(stream&&!v&&seat!==self.seat&&checking.includes(seat)&&members[seat]?.name===name)return members[seat]
   return v&&{...v,seat,name}
  })
  if(stream||joining)watch()
  if(stream){
   const remote=members.filter(m=>m&&m.seat!==self.seat)
   for(const id of peers.keys())if(!remote.some(m=>m.id===id))drop(id)
   for(const id of waiting.keys())if(!remote.some(m=>m.id===id))waiting.delete(id)
   for(const id of tries.keys())if(!remote.some(m=>m.id===id))tries.delete(id)
   for(const id of relays.keys())if(!remote.some(m=>m.id===id))removeRelay(id)
   for(const m of remote){
    if(direct(m.id))continue
    // Talk over the relay while connecting. Both sides start it on their own.
    if(!waiting.has(m.id))waiting.set(m.id,Date.now()+1500)
    if(relays.has(m.id)||Date.now()>=waiting.get(m.id))useRelay(m)
    // One side makes the offers. Retry with longer pauses: 4, 8, 16, then 30 s.
    if(session>=m.id)continue
    const p=peers.get(m.id),past=tries.get(m.id)||{n:0,at:0}
    if(p){
     if(p.pc.connectionState!=='failed'&&Date.now()<p.until)continue
     drop(m.id)
     past.n++
     past.at=Date.now()+Math.min(30000,2000*2**past.n)
     tries.set(m.id,past)
    }
    if(Date.now()<past.at)continue
    let next
    try{next=connect(m,crypto.randomUUID())}catch{continue}
    // On the first try the other player may not have seen us join yet.
    setTimeout(()=>{
     if(peers.get(m.id)===next)describe(m,next).catch(()=>{next.until=0})
    },past.n?0:1350)
   }
  }
  paint()
 }
 return {presence,sync,reset,close}
}

// The room carries presence and signaling only. Each pair exchanges audio directly.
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
 let stream,context,localMeter,session,joining=false,generation=0,members=[],self,watchdog,meterTimer
 const peers=new Map()
 const track=()=>stream?.getAudioTracks()[0]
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
   :'Talk to both teams. Direct audio can reveal your network address to other participants. Join only with people you trust.'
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
  q('Play').hidden=![...peers.values()].some(p=>p.blocked)
  if(stream)note.textContent=[...peers.values()].some(p=>p.retry)?'Some players can’t connect directly. We’ll keep trying. Text chat is still available.':''
  list.replaceChildren()
  for(const m of people){
   const p=peers.get(m.id),row=document.createElement('div'),name=document.createElement('span'),status=document.createElement('small')
   row.dataset.seat=m.seat
   name.textContent=m.name+(m.local?' (you)':'')
   status.textContent=stream&&!m.local&&p?.pc.connectionState!=='connected'
    ? p?.retry?'Retrying…':'Connecting…'
    : m.muted?'Muted':m.local?'Mic on':stream?'Connected':'In voice'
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
  for(const m of members)if(m&&!m.muted&&peers.get(m.id)?.meter?.speaking())speaking.add(m.seat)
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
  clearTimeout(watchdog)
  for(const id of peers.keys())drop(id)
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
 function connect(m,token,retry=false){
  drop(m.id)
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  const p={pc,token,retry,since:Date.now(),audio:new Audio()}
  peers.set(m.id,p)
  pc.ontrack=({track})=>{
   if(track.kind!=='audio'||peers.get(m.id)!==p)return
   const input=new MediaStream([track])
   p.audio.srcObject=input
   p.meter=meter(input)
   play(p)
  }
  pc.onconnectionstatechange=()=>{
   if(pc.connectionState==='connected')p.retry=false
   if(pc.connectionState==='disconnected')p.since=Date.now()
   paint()
  }
  pc.addTrack(track(),stream)
  return p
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
 request.onVoice=async(from,{src,dst,token,description})=>{
  const m=members.find(m=>m?.origin===from&&m.id===src)
  if(!stream||dst!==session||!m||m.seat===self.seat||typeof token!=='string'||token.length!==36)return
  const sdp=description?.sdp
  if(typeof sdp!=='string'||sdp.length>32000||sdp.match(/^m=\w+/gm)?.join()!=='m=audio')return
  let p=peers.get(src)
  try{
   if(session<src){
    if(description.type==='answer'&&p?.token===token&&p.pc.signalingState==='have-local-offer')await p.pc.setRemoteDescription(description)
   }else if(description.type==='offer'&&p?.token!==token){
    p=connect(m,token,!!p)
    await p.pc.setRemoteDescription(description)
    if(peers.get(src)===p)await describe(m,p)
   }
  }catch{if(peers.get(src)===p)drop(src)}
 }
 function sync(state,voices){
  if(state.practice||!Array.isArray(voices)){
   if(!tools.hidden)reset()
   return
  }
  tools.hidden=false
  self={seat:state.i,name:state.ps[state.i].name}
  members=voices.map((v,seat)=>v&&({...v,seat,name:state.ps[seat].name}))
  if(stream||joining)watch()
  if(stream){
   for(const id of peers.keys())if(!members.some(m=>m?.id===id))drop(id)
   // One offerer per pair, including when two people join simultaneously.
   for(const m of members){
    if(!m||m.seat===self.seat||session>=m.id)continue
    const p=peers.get(m.id)
    if(p&&(p.pc.connectionState==='connected'||Date.now()-p.since<13000))continue
    let next
    try{next=connect(m,crypto.randomUUID(),!!p)}
    catch{stop('Your browser could not start a voice connection. Try joining again.');return}
    // Allow a poll for the other browser to learn our session before signaling.
    setTimeout(()=>{
     if(peers.get(m.id)===next)describe(m,next).catch(()=>{if(peers.get(m.id)===next)drop(m.id)})
    },p?0:1350)
   }
  }
  paint()
 }
 return {presence,sync,reset,close}
}

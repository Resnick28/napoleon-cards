// Each browser negotiates the best format it can receive. Keep 120 ms G.711
// for players with an older tab and use 40 ms wideband audio on new clients.
const opusOutput={codec:'opus',sampleRate:48000,numberOfChannels:1}
async function relayFormat(sampleRate){
 if(!window.AudioEncoder||!window.AudioDecoder||!window.AudioData||!window.EncodedAudioChunk)return null
 try{
  const config={...opusOutput,sampleRate,bitrate:40000,opus:{frameDuration:40000}}
  const enc=await AudioEncoder.isConfigSupported(config)
  const dec=await AudioDecoder.isConfigSupported(opusOutput)
  if(enc.supported&&dec.supported&&enc.config.opus?.frameDuration===40000)return config
 }catch{}
 return null
}
function packVoice(samples,length){
 const bytes=new Uint8Array(length)
 let j=0
 for(let i=0;i<length;i++){
  const end=Math.round((i+1)*samples.length/length),count=end-j
  let sum=0
  while(j<end)sum+=samples[j++]
  const magnitude=Math.min(32635,Math.round(Math.abs(sum/count)*32768))+132
  const exponent=24-Math.clz32(magnitude)
  bytes[i]=~((sum<0?128:0)|(exponent<<4)|((magnitude>>(exponent+3))&15))
 }
 return bytes
}
function unpackVoice(ctx,bytes){
 const buffer=ctx.createBuffer(1,bytes.length,bytes.length===640?16000:8000)
 const data=buffer.getChannelData(0)
 for(let i=0;i<bytes.length;i++){
  const code=~bytes[i]
  const magnitude=(((code&15)*8+132)<<((code>>4)&7))-132
  data[i]=(code&128?-magnitude:magnitude)/32768
 }
 return buffer
}
function relayEncoder(ctx,config,send){
 let encoder,last=-Infinity,legacy=[],pending=[],stamp=0
 function reset(){
  if(encoder?.state==='configured')encoder.close()
  encoder=null
  pending=[]
  legacy=[]
 }
 function emit(frame,opus){
  const {recipients,wide,old}=frame
  const audio=new Map(),frames=[]
  for(const target of recipients){
   const format=target.format==='opus'&&!opus?'wide':target.format
   const bytes=format==='opus'?opus:format==='wide'?wide:old
   if(!bytes)continue
   if(!audio.has(format))audio.set(format,btoa(String.fromCharCode(...bytes)))
   frames.push({...target,format,audio:audio.get(format)})
  }
  send(frames)
 }
 function fail(){
  config=null
  reset()
 }
 function push(samples,time,recipients){
  // Stale worklet messages can arrive in bursts after a tab wakes up.
  const now=performance.now()
  if(ctx.currentTime-time>.13||now-last<12)return
  last=now
  const useOpus=config&&recipients.some(r=>r.format==='opus')
  const frame={recipients}
  if(recipients.some(r=>r.format==='legacy')){
   legacy.push(packVoice(samples,320))
   if(legacy.length===3){
    frame.old=new Uint8Array(960)
    legacy.forEach((part,i)=>frame.old.set(part,320*i))
    legacy=[]
   }
  }else legacy=[]
  if(recipients.some(r=>r.format==='wide'||(r.format==='opus'&&!useOpus)))frame.wide=packVoice(samples,640)
  if(!useOpus)return emit(frame)
  if(pending.length>3){fail();return}
  let input
  try{
   if(!encoder){
    encoder=new AudioEncoder({output:chunk=>{
     const queued=pending.shift()
     if(!queued||(chunk.duration!=null&&chunk.duration!==40000))return fail()
     const bytes=new Uint8Array(chunk.byteLength)
     chunk.copyTo(bytes)
     emit(queued,bytes)
    },error:fail})
    encoder.configure(config)
   }
   stamp+=40000
   input=new AudioData({format:'f32-planar',numberOfChannels:1,sampleRate:ctx.sampleRate,
    timestamp:stamp,numberOfFrames:samples.length,data:samples})
   pending.push(frame)
   encoder.encode(input)
  }catch{fail()}finally{input?.close()}
 }
 return {push,reset}
}
function decodeVoice(ctx,link,format,bytes,play,fallback){
 if(format!=='opus')return play(unpackVoice(ctx,bytes))
 try{
  if(!link.decoder){
   link.decoder=new AudioDecoder({output:audio=>{
    try{
     if(audio.numberOfChannels!==1||audio.sampleRate!==48000||audio.numberOfFrames!==1920)return
     const buffer=ctx.createBuffer(1,1920,48000)
     audio.copyTo(buffer.getChannelData(0),{planeIndex:0,format:'f32-planar'})
     play(buffer)
    }finally{audio.close()}
   },error:fallback})
   link.decoder.configure(opusOutput)
  }
  if(link.decoder.decodeQueueSize<4)link.decoder.decode(new EncodedAudioChunk({type:'key',timestamp:link.lastSeq*40000,data:bytes}))
 }catch{fallback()}
}
// Frames chain back to back, so one network stall would delay everything after it.
// "early" is the least time a frame waited in the queue over the last 0.6 s, which
// is delay we can remove. Play up to 6% faster until it is gone. Returns the start time.
function scheduleVoice(link,now,duration){
 const lead=link.next-now
 if(lead>.16)return null
 // Start quickly on steady connections and add a cushion after each underrun.
 if(!link.next||lead<-.2){link.cushion=.03;link.rate=1}
 else if(lead<0){link.cushion=Math.min(.08,link.cushion+.012);link.rate=1}
 if(!(lead>0)){link.early=Infinity;link.count=0}
 else{
  link.early=Math.min(link.early,lead)
  if(++link.count===15){
   if(link.rate===1)link.cushion=Math.max(.02,link.cushion-.002)
   const spare=link.early-link.cushion
   link.rate=spare>.004?1+Math.min(.06,spare/(15*duration)):1
   link.early=Infinity
   link.count=0
  }
 }
 const start=lead>0?link.next:now+link.cushion
 link.next=start+duration/link.rate
 return start
}
function playVoice(ctx,link,buffer){
 const now=ctx.currentTime
 if(ctx.state!=='running')return
 const start=scheduleVoice(link,now,buffer.duration)
 if(start===null)return
 const player=ctx.createBufferSource()
 player.buffer=buffer
 player.playbackRate.value=link.rate
 player.connect(link.output)
 player.start(start)
 if(buffer.getChannelData(0).some(v=>Math.abs(v)>.02))link.until=Date.now()+1000*(link.next-now)+200
}

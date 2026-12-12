// Blue-hour disco • 120 BPM.  The game owns the clock and the audio gesture.
// Everything, including drum hits, is built here from oscillators and a noise buffer.
const note = midi => 440 * 2 ** ((midi - 69) / 12)
const step = 60 / 120 / 4 // sixteenth
// One row per bar: bass, electric-piano voicing and a syncopated horn answer.
// The rounds enter the song at different places, even for very early cuts.
const song = [
  [41,[57,60,64,67], [[0,76,3],[5,72],[7,74],[10,76,2],[14,79,2]]], // Fmaj9
  [40,[56,59,62,65], [[2,77,2],[5,76],[7,74,2],[11,71,2],[14,68]]], // E7b9
  [33,[55,59,60,64], [[0,69,4],[6,72],[8,76,2],[11,79],[14,83,2]]], // Am9
  [36,[58,62,64,69], [[0,81,2],[3,79],[6,76,3],[12,72],[13,74],[14,76]]], // C13
  [38,[53,57,60,64], [[0,77,2],[3,76,2],[6,72,4],[12,69,2],[15,72]]], // Dm9
  [43,[53,57,59,64], [[2,74,2],[5,77],[7,81,2],[10,79,2],[13,74,2]]], // G13
  [36,[55,59,62,64], [[0,76,5],[7,74],[9,72],[11,71,3],[15,67]]], // Cmaj9
  [45,[55,58,61,64], [[0,73,2],[3,76],[6,79,2],[10,76],[12,73],[14,70]]], // A7b9
  [38,[53,57,60,64], [[0,69,2],[2,72],[5,76,2],[8,77,4],[14,76]]],
  [40,[55,59,62,66], [[0,74,2],[3,71],[5,67,2],[10,71],[12,74,3]]],
  [41,[57,60,64,67], [[0,72,3],[5,69],[7,72],[9,76],[11,79,3],[15,81]]],
  [43,[53,57,60,62], [[0,79,4],[6,77],[9,74],[12,71],[14,74]]],
  [41,[52,57,60,67], [[2,81,2],[5,79],[7,76,2],[11,72],[13,74]]],
  [40,[56,59,62,67], [[0,76,3],[6,74],[8,71],[10,68,2],[15,71]]],
  [33,[55,59,60,64], [[0,72,4],[6,76,2],[10,79],[12,81,3]]],
  [36,[58,62,64,69], [[0,79,2],[3,76],[6,72,3],[10,70],[12,69],[14,67]]]
]
const gaps = {upgrade:.26,ready:.18,cut:.32,hit:.108,drift:.29,lock:.35,out:.48,win:.75,tap:.06,boost:.23}

export function disco(muted=false){
  let ctx,master,noise,band,effects
  let playing=false,quiet=!!muted,first=0,cursor=0,barOffset=0,lastTime=0
  const recent=new Map()
  const gain=(target,level)=>{
    const node=ctx.createGain()
    node.gain.value=level
    node.connect(target)
    return node
  }
  function init(injected){
    if(quiet)return false
    try{
      if(!ctx){
        const Native=globalThis.AudioContext||globalThis.webkitAudioContext
        if(!injected&&!Native)return false
        ctx=injected||new Native()
        const limiter=ctx.createDynamicsCompressor()
        limiter.threshold.value=-10;limiter.knee.value=7
        limiter.ratio.value=6;limiter.attack.value=.003;limiter.release.value=.105
        limiter.connect(ctx.destination)
        master=gain(limiter,.86)
        effects=gain(master,.91)
        noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.6),ctx.sampleRate)
        const data=noise.getChannelData(0)
        let seed=713
        for(let i=0;i<data.length;i++){
          seed=seed*16807%2147483647
          data[i]=seed/1073741824-1
        }
      }
      // OfflineAudioContext is driven by its caller, never by resume().
      if(ctx.state==='suspended'&&!ctx.startRendering)ctx.resume()?.catch(()=>{})
      return ctx.state!=='closed'
    }catch{return false}
  }

  // A fresh gain bus on each cue keeps already scheduled notes out of the
  // next round. The 5 ms release removes clicks without extending the song.
  function drop(bus){
    if(!bus||!ctx)return
    const t=ctx.currentTime
    bus.gain.cancelScheduledValues(t)
    bus.gain.setValueAtTime(bus.gain.value,t)
    bus.gain.linearRampToValueAtTime(0,t+.005)
  }
  function play(on){
    if(!on){drop(band);band=null;cursor=0}
    playing=!!on
  }
  function mute(value){
    if(quiet===!!value)return
    quiet=!!value
    if(quiet){
      drop(band);drop(effects)
      band=null;effects=null;recent.clear()
    }else if(master)effects=gain(master,.91)
  }
  function wave(bus,time,hz,length,amp,type='sine',end=hz,attack=.004,decay=.25,pan=0){
    if(!bus)return
    const src=type==='air'?ctx.createBufferSource():ctx.createOscillator()
    let out=src
    if(type==='air'){
      src.buffer=noise
      out=ctx.createBiquadFilter()
      out.type='bandpass';out.Q.value=1.5;src.connect(out)
    }else src.type=type
    out.frequency.setValueAtTime(hz,time)
    if(hz!==end)out.frequency.exponentialRampToValueAtTime(end,time+length*.91)
    if(pan&&ctx.createStereoPanner){
      const pos=ctx.createStereoPanner()
      pos.pan.value=pan;out.connect(pos);out=pos
    }
    const env=gain(bus,0)
    out.connect(env)
    const a=env.gain
    a.setValueAtTime(0,time)
    a.linearRampToValueAtTime(amp,time+attack)
    a.exponentialRampToValueAtTime(amp*decay,time+length*.72)
    a.exponentialRampToValueAtTime(.0001,time+length)
    src.start(time);src.stop(time+length+.004)
  }
  function arrange(i,t,round){
    const beat=i%16,m=(barOffset+Math.floor(i/16))%song.length
    const [root,shape,melody]=song[m]
    // Steady kick with a short click and a pitch-dropping sub.
    if(beat%4===0){
      wave(band,t,118,.194,.265,'sine',43,.002,.085)
      wave(band,t,1550,.024,.092,'air',390,.001,.08)
    }
    if(beat%8===4){
      wave(band,t,197,.098,.085,'triangle',127)
      wave(band,t,2200,.108,.206,'air',1250,.002,.12,-.06)
      wave(band,t+.013,4010,.115,.092,'air',2010,.002,.17,.1)
    }
    if(beat%2===0||round>=3&&beat%4===3){
      const bright=beat%4===2
      wave(band,t,bright?9900:8300,bright?.105:.041,bright?.11:.052,'air',6500,.002,.14,bright?.31:-.2)
    }
    if(m%4===3&&beat>=13){
      wave(band,t,235-(beat-13)*35,.115,.113,'sine',102,.003,.21,(beat-14)*.42)
    }
    // A plucked bass with octave skips, and short, slightly rolled chords.
    const bass=[0,-1,-1,12,-1,-1,7,12,0,-1,-1,7,-1,-1,12,-1][beat]
    if(bass!==-1){
      const f=note(root+bass)
      wave(band,t+.009,f*1.018,bass===0?.235:.118,.155,'triangle',f,.007,.45)
      wave(band,t+.01,f*2,.087,.039,'sine',f*1.99)
    }
    if((m%2?[2,7,10,14]:[0,6,11]).includes(beat)){
      for(let n=0;n<shape.length;n++){
        const f=note(shape[n])
        wave(band,t+n*.006,f,beat===0?.37:.175,.049,'triangle',f*1.003,.01,.29,(n-1.5)*.21)
      }
    }
    if(round>=2&&beat%4===2)wave(band,t, note(shape[2]+12),.073,.026,'square',note(shape[2]+12),.004,.1,.29)
    const call=melody.find(e=>e[0]===beat)
    if(call){
      const f=note(call[1]),l=step*(call[2]||1)*.93
      wave(band,t,f*.989,l,.106,'triangle',f,.013,.63,-.12)
      wave(band,t+.009,f*2,l*.68,.038,'sine',f*2,.006,.14,.21)
      wave(band,t+.188,f,l*.84,.023,'sine',f,.009,.46,.41)
    }
  }
  function tick(t=0,round=1){
    if(!ctx||quiet||!playing||!master||ctx.state==='closed')return
    t=Number.isFinite(t)?Math.max(0,t):0
    round=Math.min(10,Math.max(1,round|0))
    // Anchor the score once, rather than quantizing each note to the next RAF.
    if(!band||t+.1<lastTime){
      drop(band);band=gain(master,.8)
      barOffset=[0,4,8,12,2,6,10,14,3,11][round-1]
      first=ctx.currentTime+.009-t;cursor=Math.floor(t/step)
    }
    lastTime=t
    if(!ctx.startRendering&&Math.abs(ctx.currentTime-first-t)>.17){
      first=ctx.currentTime+.009-t
    }
    // Following a tab suspension, discard skipped notes, never fire in a burst.
    if(cursor*step<t-.2)cursor=Math.ceil(t/step)
    while(cursor*step<t+.151){
      const stamp=first+cursor*step+(cursor%2?.012:0)
      if(stamp>=ctx.currentTime-.035)arrange(cursor,Math.max(ctx.currentTime,stamp),round)
      cursor++
    }
  }

  function fx(name){
    if(!ctx||quiet||!effects||ctx.state==='closed'||!(name in gaps))return
    const t=ctx.currentTime+.003
    if(t-(recent.get(name)??-100)<gaps[name])return
    recent.set(name,t)
    const sound=(offset,...args)=>wave(effects,t+offset,...args)
    const bells=(pitches,stride,vol)=>{
      pitches.forEach((n,j)=>{
        const f=note(n)
        sound(j*stride,f,.358,vol,'sine',f,.003,.21)
        sound(j*stride,f*2.004,.131,vol*.31,'triangle',f*2,.002,.11)
      })
    }
    switch(name){
      case 'ready':
        sound(0,392,.109,.148,'triangle')
        sound(.122,523,.183,.158,'triangle')
        break
      case 'cut':
        // The DJ brakes the platter, nudges it back, then the garage bell sounds.
        sound(0,771,.163,.119,'triangle',93,.005,.55)
        sound(0,5600,.154,.204,'air',323,.005,.78)
        sound(.146,285,.088,.108,'triangle',782,.006,.38)
        sound(.15,650,.087,.141,'air',4480)
        bells([84,91],.093,.124)
        break
      case 'hit':
        sound(0,170,.157,.289,'sine',43,.001,.12)
        sound(0,940,.117,.243,'air',231,.001,.19)
        sound(.019,384,.086,.063,'triangle',145)
        break
      case 'drift':
        sound(0,1040,.184,.056,'sine',808,.026,.47,-.15)
        sound(0,3300,.194,.094,'air',1750,.021,.62,.09)
        break
      case 'lock':
        sound(0,104,.112,.159,'triangle',68)
        bells([72,76,79,84],.054,.166)
        break
      case 'out':
        ;[64,61,57,52].forEach((n,i)=>sound(i*.106,note(n),i===3?.428:.159,.147,'triangle',note(n-(i===3?3:1))))
        sound(.32,350,.34,.088,'air',90)
        break
      case 'win':
        bells([72,76,79,83,86,88,91,96],.074,.123)
        ;[60,64,67,71,74].forEach((n,i)=>sound(.495+i*.026,note(n),.602,.086,'triangle',note(n),.019,.39,(i-2)*.27))
        sound(.516,5400,.46,.126,'air',10700)
        break
      case 'upgrade':
        bells([69,76,81,85,88],.066,.14)
        break
      case 'tap':
        sound(0,630,.076,.136,'sine',894)
        break
      case 'boost':
        sound(0,106,.302,.133,'triangle',440,.029,.34)
        sound(.041,319,.279,.188,'air',2900,.046,.67,.18)
        sound(.172,391,.168,.069,'triangle',782)
        break
    }
  }
  return {init,mute,play,tick,fx,get muted(){return quiet}}
}

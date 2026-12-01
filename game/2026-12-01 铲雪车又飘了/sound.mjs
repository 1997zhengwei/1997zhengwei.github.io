import {createAudio} from './webaudio-kit.mjs';

const MUTE_KEY='holiday-drift-muted-v1';
const motif=[76,79,84,79,74,77,81,77,76,79,83,79,72,76,79,76];
const roots=[48,53,55,48];
const tune=note=>440*2**((note-69)/12);

export function createDriveAudio(forceSilent=false) {
  const audio=createAudio({muteKey:MUTE_KEY,sfxVolume:.69,musicVolume:0});
  let running=false,beat=0,chord=0,engine=0,sinceSnow=.3;
  const audible=()=>!forceSilent&&!audio.muted;

  function enter() {
    running=true;beat=.06;chord=0;engine=0;sinceSnow=.3;
    if(audible()) {audio.unlock();audio.sfx.go();}
  }

  function cue(type,stars=0) {
    if(type==='end') running=false;
    if(!audible()) return;
    if(type==='gift') audio.sfx.gift();
    else if(type==='bump') audio.sfx.drop(4,true);
    else if(type==='tick') audio.sfx.tick(true);
    else if(type==='end') {if(stars) audio.sfx.win(); else audio.sfx.fail();}
    else if(type==='perfect') audio.sfx.perfect();
    else if(type==='checkpoint') audio.sfx.coupon();
    else if(type==='combo') audio.sfx.star(Math.min(2,stars));
    else if(type==='snowman') {audio.sfx.drop(3,true);audio.noise(.4,{type:'lowpass',freq:900,to:200,vol:.35});}
    else if(type==='fall') {audio.sfx.drop(5,true);audio.noise(.8,{type:'lowpass',freq:600,to:120,vol:.3,at:.15});}
    else if(type==='caught') {audio.sfx.alarm();audio.noise(1,{type:'lowpass',freq:300,to:80,vol:.45});}
    else if(type==='firework') {audio.noise(.3,{type:'lowpass',freq:500,vol:.3});audio.noise(.7,{freq:5200,vol:.07,at:.06});}
    else if(type==='jingle') jingle();
    else if(type==='mud') {audio.noise(.35,{type:'lowpass',freq:420,to:120,vol:.4});audio.tone(70,.25,{type:'sine',slide:45,vol:.18});}
    else if(type==='splash') {audio.noise(.6,{type:'bandpass',freq:1800,to:500,q:.7,vol:.35});audio.sfx.drop(3,true);}
    else if(type==='launch') {audio.noise(.45,{type:'bandpass',freq:700,to:2600,q:.8,vol:.25});audio.tone(330,.3,{type:'triangle',slide:660,vol:.08});}
    else if(type==='land') {audio.noise(.35,{type:'lowpass',freq:500,to:90,vol:.45});audio.sfx.drop(4,true);}
    else if(type==='zone') {[784,988,1175].forEach((f,i)=>audio.tone(f,.22,{type:'triangle',vol:.1,at:i*.09}));}
  }

  // 叮叮当（Jingle Bells 副歌，传统民歌）
  function jingle() {
    const N={C:523,D:587,E:659,F:698,G:784};
    let at=0;
    for(const note of 'E1 E1 E2 E1 E1 E2 E1 G1 C1.5 D.5 E4 F1 F1 F1.5 F.5 F1 E1 E1 E.5 E.5 E1 D1 D1 E1 D2 G2'.split(' ')) {
      const f=N[note[0]],len=Number(note.slice(1))*.16;
      audio.tone(f,len*.92,{type:'triangle',vol:.14,at});audio.tone(f/2,len*.9,{type:'sine',vol:.06,at});
      audio.noise(.05,{freq:7200,vol:.04,at});at+=len;
    }
  }
  let rumbleAt=0;
  function rumble(level) {
    if(!audible()||level<=0) return;
    const now=performance.now();
    if(now<rumbleAt) return;
    rumbleAt=now+180;
    audio.noise(.22,{type:'lowpass',freq:160+level*120,to:70,vol:.12+level*.28});
  }

  function sweep(count,drift) {
    if(!audible()||sinceSnow<.10) return;
    sinceSnow=0;
    const load=Math.min(1,.30+count*.11);
    audio.noise(.115+load*.11,{type:'lowpass',freq:1120+drift*720,to:460,vol:.37*load});
    audio.noise(.13,{type:'bandpass',freq:2900+drift*700,to:1400,q:.74,vol:.25*load});
    audio.tone(95,.11,{type:'triangle',slide:42,vol:.127*load});
  }

  function tick(dt,drift,speed,rush) {
    sinceSnow+=dt;
    if(!running||!audible()) return;
    engine-=dt;beat-=dt;
    if(engine<=0) {
      engine+=.135;
      audio.tone(59+speed*6.3,.18,{type:'triangle',slide:58+speed*5.3,vol:.028+drift*.019});
      if(drift>.33) audio.noise(.17,{type:'bandpass',freq:710+drift*520,to:620,q:1.22,vol:.046*drift});
    }
    if(beat<=0) {
      beat+=rush?.225:.27;
      const bell=tune(motif[chord%motif.length]);
      audio.tone(bell,.32,{type:'sine',vol:.046});
      audio.tone(bell*2.01,.094,{type:'sine',vol:.014});
      if(chord%2===0) audio.noise(.04,{type:'highpass',freq:5800,vol:.041});
      if(chord%4===0) audio.tone(tune(roots[(chord>>2)%roots.length]),.52,{type:'triangle',vol:.039});
      chord++;
    }
  }

  return {enter,cue,sweep,tick,rumble, get muted(){return !audible();}, toggle(){if(!forceSilent) audio.toggle();}};
}

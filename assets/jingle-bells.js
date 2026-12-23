/* KITAKANIKAH — public-domain Jingle Bells instrumental.
   Starts only after an explicit tap/click (browser autoplay policy). */
(() => {
  if (new URLSearchParams(location.search).get("catalog_preview") === "1") return;
  if (window.__kitakanikahJingleReady) return;
  window.__kitakanikahJingleReady = true;
  const notes = [
    ["E5",.5],["E5",.5],["E5",1],["E5",.5],["E5",.5],["E5",1],
    ["E5",.5],["G5",.5],["C5",.5],["D5",.5],["E5",2],
    ["F5",.5],["F5",.5],["F5",.5],["F5",.5],["F5",.5],
    ["E5",.5],["E5",.5],["E5",.25],["E5",.25],["E5",.5],
    ["D5",.5],["D5",.5],["E5",.5],["D5",1],["G5",1]
  ];
  const freq = {C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99};
  let ctx=null, timer=null, playing=false, cursor=0, nextAt=0;
  const button=document.createElement("button");
  button.type="button"; button.className="kk-jingle-toggle";
  button.setAttribute("aria-label","Putar backsound Jingle Bells");
  button.innerHTML='<span aria-hidden="true">♫</span> Putar Jingle Bells';
  Object.assign(button.style,{position:"fixed",right:"18px",bottom:"18px",zIndex:"9999",border:"1px solid #d6b875",borderRadius:"999px",padding:"12px 17px",background:"#17251d",color:"#fff3d2",font:"600 13px Arial,sans-serif",boxShadow:"0 5px 22px #0005",cursor:"pointer"});
  document.addEventListener("DOMContentLoaded",()=>document.body.append(button));
  function bell(name,start,duration){
    const f=freq[name]; if(!f||!ctx)return;
    const gain=ctx.createGain(); gain.connect(ctx.destination);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(.16,start+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,start+Math.max(.12,duration*.82));
    [1,2,3].forEach((harmonic,i)=>{
      const osc=ctx.createOscillator(), level=ctx.createGain();
      osc.type=i===0?"sine":"triangle"; osc.frequency.value=f*harmonic;
      level.gain.value=[1,.25,.08][i]; osc.connect(level); level.connect(gain);
      osc.start(start); osc.stop(start+duration);
    });
  }
  function tick(){
    if(!playing)return;
    while(nextAt<ctx.currentTime+.18){
      const [name,beats]=notes[cursor];
      const duration=beats*.34;
      bell(name,nextAt,duration);
      nextAt+=duration+.025; cursor=(cursor+1)%notes.length;
    }
  }
  async function start(){
    const AudioContext=window.AudioContext||window.webkitAudioContext;
    if(!AudioContext){button.textContent="Audio tidak didukung";return;}
    if(!ctx)ctx=new AudioContext();
    await ctx.resume(); playing=true; cursor=0; nextAt=ctx.currentTime+.05;
    button.innerHTML='<span aria-hidden="true">Ⅱ</span> Jeda Jingle Bells';
    timer=window.setInterval(tick,80); tick();
  }
  async function stop(){
    playing=false; if(timer)clearInterval(timer); timer=null;
    if(ctx)await ctx.suspend();
    button.innerHTML='<span aria-hidden="true">♫</span> Putar Jingle Bells';
  }
  button.addEventListener("click",()=>playing?stop():start().catch(()=>{button.textContent="Coba putar lagi";}));
})();

// Original synthesized UI effects. No external audio or network dependency.
(() => {
  let ctx, last = 0;
  const key = 'path-of-gu-audio-v1';
  let settings = {enabled:true, volume:0.65};
  try { settings = {...settings,...JSON.parse(localStorage.getItem(key)||'{}')}; } catch {}
  function save(){try{localStorage.setItem(key,JSON.stringify(settings));}catch{}}
  function play(kind='click'){
    if(!settings.enabled || !window.AudioContext && !window.webkitAudioContext) return;
    try {
      if (!(Number(settings.volume)>0)) return;
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume().catch(()=>{});
      const t=ctx.currentTime;
      if(kind==='click' && t-last<0.07)return;
      last=t;
      const notes={click:[360,240,.045],back:[420,180,.09],open:[300,560,.10],confirm:[520,780,.13],error:[180,110,.14],item:[620,940,.09],event:[440,660,.18]};
      const [from,to,duration]=notes[kind]||notes.click;
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.type=kind==='error'?'triangle':'sine';
      osc.frequency.setValueAtTime(from,t);
      osc.frequency.exponentialRampToValueAtTime(to,t+duration);
      gain.gain.setValueAtTime(.001,t);
      gain.gain.exponentialRampToValueAtTime(Math.max(.001,Math.min(1,Number(settings.volume)||0)*.25),t+.008);
      gain.gain.exponentialRampToValueAtTime(.001,t+duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t+duration+.01);
    } catch {}
  }
  function kindFor(el){
    if(el.matches('[data-back-home],#page-back') || /назад|закрыть/i.test(el.textContent))return 'back';
    if(el.matches('[data-menu-action],[data-screen],[data-section]'))return 'open';
    if(/подтверд|применить|сохранить/i.test(el.textContent))return 'confirm';
    if(/предмет|инвентар/i.test(el.textContent))return 'item';
    return 'click';
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('button,[role=button]');
    if(el && !el.disabled && el.getAttribute('aria-disabled')!=='true')play(kindFor(el));
  },true);
  function install(){
    if(document.getElementById('pog-audio-settings'))return;
    const host=document.querySelector('#start-menu') || document.body;
    const panel=document.createElement('div');
    panel.id='pog-audio-settings';
    panel.innerHTML='<label><input type="checkbox"> Звуки интерфейса</label><label>Громкость <input type="range" min="0" max="100" step="5"></label><button type="button">Проверить звук</button>';
    const toggle=panel.querySelector('input[type=checkbox]'), volume=panel.querySelector('input[type=range]');
    toggle.checked=!!settings.enabled; volume.value=Math.round(settings.volume*100);
    toggle.addEventListener('change',()=>{settings.enabled=toggle.checked;save();});
    volume.addEventListener('input',()=>{settings.volume=Number(volume.value)/100;save();});
    panel.querySelector('button').addEventListener('click',()=>play('confirm'));
    host.append(panel);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  window.PathOfGuAudio={play};
})();

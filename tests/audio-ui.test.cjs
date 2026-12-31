const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('www/audio-ui.js','utf8');
function harness(saved={}, supported=true){
  const listeners={}, nodes=[], writes=[];
  class Audio {
    constructor(){this.state='running';this.currentTime=1;this.destination={};}
    createOscillator(){const o={frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){return {connect(){}}},start(){},stop(){}};nodes.push(o);return o;}
    createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}};}
  }
  const window=supported?{AudioContext:Audio}:{};
  const document={readyState:'loading',addEventListener(n,f){listeners[n]=f;}};
  const localStorage={getItem(){return JSON.stringify(saved)},setItem(k,v){writes.push([k,v])}};
  vm.runInNewContext(source,{window,document,localStorage});
  return {window,nodes,listeners,writes};
}
test('exposes sound API and produces sound when enabled',()=>{
  const h=harness();assert.equal(typeof h.window.PathOfGuAudio.play,'function');
  h.window.PathOfGuAudio.play('confirm');assert.equal(h.nodes.length,1);
});
test('disabled and zero volume do not create sound',()=>{
  for(const settings of [{enabled:false},{volume:0}]){
    const h=harness(settings);h.window.PathOfGuAudio.play();assert.equal(h.nodes.length,0);
  }
});
test('unsupported audio is a safe no-op',()=>{
  const h=harness({},false);assert.doesNotThrow(()=>h.window.PathOfGuAudio.play());
});

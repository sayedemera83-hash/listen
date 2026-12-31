import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const funcs=html.slice(html.indexOf('function playClip('),html.indexOf('const show='));
let player;const fakeAudio=class{constructor(){player=this;}play(){return Promise.resolve();}pause(){}};
const context=vm.createContext({window:{Audio:fakeAudio},mediaPlayer:null,speechToken:0,speechWatchdog:null,setTimeout:()=>1,clearTimeout:()=>{},cancelSpeech(){},end:0,error:0,loading:0,console});
vm.runInContext("function cancelSpeech(){speechToken++;mediaPlayer=null;}"+funcs+"\nfunction start(){return playClip('opaque.mp3','',1,()=>end++,()=>error++,()=>loading++);}",context);
vm.runInContext('start()',context);player.onplaying();player.onerror();assert.equal(context.end,0);assert.equal(context.error,1);player.onended();assert.equal(context.end,0);
vm.runInContext('start()',context);player.onplaying();player.onended();assert.equal(context.end,1);assert.equal(context.loading,2);
console.log('PASS: audio success/failure callbacks, no completed play on failure.');

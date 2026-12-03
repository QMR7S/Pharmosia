// Talks to the app's WebView over the DevTools protocol (debug build on the CI emulator only) and reports what
// the live page sees: is it the native app, which native plugins are reachable, which page is showing.
setTimeout(()=>{console.log(JSON.stringify({ok:false,error:'timeout'}));process.exit(1)},45000);
const list=await (await fetch('http://127.0.0.1:9222/json')).json();
const page=list.find(p=>p.type==='page'&&/pharmosia/.test(p.url))||list[0];
if(!page){console.log(JSON.stringify({ok:false,error:'no page',list}));process.exit(1)}
const ws=new WebSocket(page.webSocketDebuggerUrl);let id=0;const waiting=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(waiting.has(m.id)){waiting.get(m.id)(m);waiting.delete(m.id)}};
await new Promise(r=>ws.onopen=r);
const ev=expr=>new Promise(r=>{const i=++id;setTimeout(()=>{if(waiting.has(i)){waiting.delete(i);r('timeout')}},8000);waiting.set(i,m=>r(m.result&&m.result.result&&m.result.result.value));ws.send(JSON.stringify({id:i,method:'Runtime.evaluate',params:{expression:expr,returnByValue:true,awaitPromise:true}}))});
const out={url:page.url};
out.native=await ev('!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())');
out.plugins=await ev('(window.Capacitor&&Capacitor.PluginHeaders||[]).map(function(h){return h.name})');
out.ph=await ev('!!(window.PH_NATIVE&&PH_NATIVE.app)');
out.info=await ev('window.Capacitor?Capacitor.nativePromise("PharmoNative","info",{}).then(function(r){return r},function(e){return String(e)}):null');
out.ua=await ev('navigator.userAgent');
out.insets=await ev('getComputedStyle(document.documentElement).getPropertyValue("--safe-area-inset-top")');
out.cls=await ev('document.documentElement.className');
out.title=await ev('document.title+" | "+location.pathname+location.hash');
out.cookieless=await ev('document.cookie.indexOf("pharmosia_session")<0');   // HttpOnly: never visible to scripts
out.ok=!!(out.native&&out.plugins&&out.plugins.includes('PharmoNative')&&out.plugins.includes('App')&&out.plugins.includes('Browser')&&out.info&&typeof out.info==='object');
console.log(JSON.stringify(out,null,1));ws.close();process.exit(out.ok?0:1);

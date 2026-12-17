// Telegram rich messages (Bot API 10.1+): the assistant's markdown becomes native headings, lists, tables, block quotes and collapsible
// sections. The model writes ordinary markdown (plus <details><summary>…</summary>…</details> and $$formula$$); this module turns it into
// the Rich HTML subset Telegram documents, escaping everything else, so a half-written answer streamed as a draft is always valid.
// Limits (Bot API): 32 768 characters, 500 blocks, 16 nesting levels, 20 table columns — kept well inside here.
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MAX_CHARS=30000,MAX_BLOCKS=420,MAX_COLS=20,MAX_DEPTH=6;
const safeUrl=u=>{u=String(u||'').trim();return /^(https?:\/\/|tg:\/\/)[^\s<>"']{1,500}$/i.test(u)?u:null};

/* ---------- inline: **bold** *italic* ~~strike~~ `code` [text](url) ---------- */
export function inline(src){
 const codes=[];let s=String(src??'').replace(/`([^`\n]+)`/g,(_,c)=>{codes.push('<code>'+esc(c)+'</code>');return '\u0000'+(codes.length-1)+'\u0000'});
 s=esc(s);
 s=s.replace(/\[([^\]\n]{1,200})\]\(([^)\s]{1,500})\)/g,(m,t,u)=>{const url=safeUrl(u.replace(/&amp;/g,'&'));return url?'<a href="'+esc(url)+'">'+t+'</a>':t});
 s=s.replace(/\*\*([^*\n]+?)\*\*/g,'<b>$1</b>').replace(/__([^_\n]+?)__/g,'<b>$1</b>').replace(/~~([^~\n]+?)~~/g,'<s>$1</s>')
  .replace(/(^|[\s(>])\*([^*\s][^*\n]*?)\*(?=[\s).,:;!?<]|$)/g,'$1<i>$2</i>').replace(/(^|[\s(>])_([^_\s][^_\n]*?)_(?=[\s).,:;!?<]|$)/g,'$1<i>$2</i>');
 return s.replace(/\u0000(\d+)\u0000/g,(_,i)=>codes[+i]);
}

/* ---------- blocks ---------- */
const isTableSep=l=>l.includes('|')&&/^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l);
const cells=l=>{let t=l.trim();if(t.startsWith('|'))t=t.slice(1);if(t.endsWith('|'))t=t.slice(0,-1);return t.split(/(?<!\\)\|/).map(c=>c.replace(/\\\|/g,'|').trim())};
const align=l=>cells(l).map(c=>/^:-+:$/.test(c)?'center':/^-+:$/.test(c)?'right':/^:-+$/.test(c)?'left':null);
function table(lines,ctx){
 const head=cells(lines[0]),al=align(lines[1]),body=lines.slice(2).map(cells),n=Math.min(MAX_COLS,Math.max(head.length,...body.map(r=>r.length)));
 if(head.length>MAX_COLS||ctx.blocks>MAX_BLOCKS-10)return '<pre>'+esc(lines.join('\n'))+'</pre>';
 const td=(t,tag,i)=>'<'+tag+(al[i]?' align="'+al[i]+'"':'')+'>'+inline(t)+'</'+tag+'>';
 const row=(r,tag)=>'<tr>'+Array.from({length:n},(_,i)=>td(r[i]??'',tag,i)).join('')+'</tr>';
 ctx.blocks+=1+body.length;
 return '<table bordered striped>'+row(head,'th')+body.map(r=>row(r,'td')).join('')+'</table>';
}
function list(lines,ctx,depth){
 // lines: consecutive list lines; nesting by indentation
 const items=[];for(const l of lines){const m=/^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l);if(!m)continue;items.push({ind:m[1].replace(/\t/g,'  ').length,ordered:/\d/.test(m[2]),text:m[3]})}
 const build=(from,to,ind,d)=>{
  if(from>=to)return '';let out='';let i=from;const ordered=items[from].ordered;
  out+=ordered?'<ol>':'<ul>';
  while(i<to){
   const it=items[i];let j=i+1;while(j<to&&items[j].ind>ind)j++;
   const sub=j>i+1&&d<MAX_DEPTH?build(i+1,j,items[i+1].ind,d+1):'';
   const task=/^\[( |x|X)\]\s+(.*)$/.exec(it.text);
   out+='<li>'+(task?(task[1]===' '?'⬜ ':'✅ ')+inline(task[2]):inline(it.text))+sub+'</li>';ctx.blocks++;i=j;
  }
  return out+(ordered?'</ol>':'</ul>');
 };
 return build(0,items.length,items[0]?items[0].ind:0,depth||0);
}
export function mdToRich(md,ctx={blocks:0,depth:0}){
 let src=String(md??'').replace(/\r/g,'').replace(/\t/g,'  ');
 // collapsible sections the model writes as HTML: <details><summary>Title</summary> … </details>
 const out=[];const lines=src.split('\n');let i=0;
 const flushPara=buf=>{if(!buf.length)return;for(const l of buf){if(ctx.blocks>=MAX_BLOCKS)return;out.push('<p>'+inline(l.trim())+'</p>');ctx.blocks++}buf.length=0};
 const para=[];
 while(i<lines.length){
  const l=lines[i];
  if(ctx.blocks>=MAX_BLOCKS)break;
  if(!l.trim()){flushPara(para);i++;continue}
  let m;
  if((m=/^\s*<details(\s+open)?\s*>\s*(?:<summary>(.*?)<\/summary>)?\s*(.*)$/i.exec(l))&&ctx.depth<4){
   flushPara(para);let inner=[m[3]||''],depth=1;i++;
   while(i<lines.length&&depth>0){const x=lines[i];if(/<details[\s>]/i.test(x))depth++;if(/<\/details>/i.test(x)){depth--;if(depth===0){const pre=x.replace(/<\/details>.*$/i,'');if(pre.trim())inner.push(pre);i++;break}}inner.push(x);i++}
   const body=mdToRich(inner.join('\n'),{blocks:ctx.blocks,depth:ctx.depth+1,count:1});ctx.blocks+=1+(body.match(/<(p|li|tr|h\d|pre|blockquote)[ >]/g)||[]).length;
   out.push('<details'+(m[1]?' open':'')+'><summary>'+inline((m[2]||'').replace(/<[^>]+>/g,''))+'</summary>'+body+'</details>');continue;
  }
  if(/^\s*```/.test(l)){flushPara(para);const buf=[];i++;while(i<lines.length&&!/^\s*```/.test(lines[i])){buf.push(lines[i]);i++}i++;out.push('<pre>'+esc(buf.join('\n'))+'</pre>');ctx.blocks++;continue}
  if(/^\s*\$\$/.test(l)){flushPara(para);let f=l.replace(/^\s*\$\$/,'');const buf=[];if(/\$\$\s*$/.test(f)&&f.trim().length>2){buf.push(f.replace(/\$\$\s*$/,''));i++}else{if(f.trim())buf.push(f);i++;while(i<lines.length&&!/\$\$\s*$/.test(lines[i])){buf.push(lines[i]);i++}if(i<lines.length){buf.push(lines[i].replace(/\$\$\s*$/,''));i++}}out.push('<tg-math-block>'+esc(buf.join('\n').trim())+'</tg-math-block>');ctx.blocks++;continue}
  if((m=/^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l))){flushPara(para);const n=m[1].length;out.push('<h'+(n===1?2:n===2?3:4)+'>'+inline(m[2])+'</h'+(n===1?2:n===2?3:4)+'>');ctx.blocks++;i++;continue}
  if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){flushPara(para);out.push('<hr/>');ctx.blocks++;i++;continue}
  if(l.includes('|')&&i+1<lines.length&&isTableSep(lines[i+1])){flushPara(para);const tl=[l,lines[i+1]];i+=2;while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')){tl.push(lines[i]);i++}out.push(table(tl,ctx));continue}
  if(/^\s*>/.test(l)){flushPara(para);const buf=[];while(i<lines.length&&/^\s*>/.test(lines[i])){buf.push(lines[i].replace(/^\s*>\s?/,''));i++}const inner=mdToRich(buf.join('\n'),{blocks:ctx.blocks,depth:ctx.depth+1});ctx.blocks+=1+(inner.match(/<p>/g)||[]).length;out.push('<blockquote>'+inner+'</blockquote>');continue}
  if(/^\s*([-*+]|\d+[.)])\s+/.test(l)){flushPara(para);const buf=[];while(i<lines.length&&(/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])||(/^\s{2,}\S/.test(lines[i])&&buf.length&&!/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])&&false))){buf.push(lines[i]);i++}out.push(list(buf,ctx,0));continue}
  para.push(l);i++;
 }
 flushPara(para);
 return out.join('');
}
// The whole message: the converted answer, an optional footer line, trimmed to the limits.
export function richHtml(md,{footer='',links=''}={}){
 const ctx={blocks:0,depth:0};let html=mdToRich(String(md||'').slice(0,26000),ctx);
 if(links)html+=links;
 if(footer)html+='<footer>'+footer+'</footer>';
 if(html.length>MAX_CHARS)html=html.slice(0,html.lastIndexOf('</p>',MAX_CHARS)+4)||html.slice(0,MAX_CHARS);
 return html||'<p>…</p>';
}
// The same markdown for clients or chats that refuse rich messages: tables become bullet lines, details become headings.
export function plainFallback(md){
 return String(md||'').replace(/<details[^>]*>\s*<summary>(.*?)<\/summary>/gi,'**$1**\n').replace(/<\/details>/gi,'').replace(/^[ \t]*\|?[ \t:|-]{3,}\|?[ \t]*$/gm,'').replace(/^[ \t]*\|(.+)\|[ \t]*$/gm,(_,r)=>'• '+r.split('|').map(c=>c.trim()).filter(Boolean).join(' — ')).replace(/^\s*\$\$\s*$/gm,'').replace(/\$\$([^$]+)\$\$/g,'$1');
}
export const thinking=en=>'<tg-thinking>⏳ '+(en?'Thinking…':'جاري التفكير…')+'</tg-thinking>';
export {esc as escRich};

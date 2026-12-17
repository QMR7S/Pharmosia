import {test} from 'node:test';
import assert from 'node:assert/strict';
import {richHtml,mdToRich,inline,plainFallback,thinking} from '../src/richfmt.mjs';

test('rich messages: the assistant\'s markdown becomes the documented Rich HTML, and nothing the model writes can inject markup',()=>{
 const md='## الجرعة التحميلية\n\n**الخلاصة:** تُعطى مرة واحدة.\n\n| الحرف | العرض |\n|:--|--:|\n| S | Salivation ✅ |\n| L | **Diarrhoea** |\n\n- أولى\n  - فرعية\n- `Vd` ثانية\n\n1. خطوة\n2. خطوة\n\n> 💡 لؤلؤة\n\n---\n\n<details><summary>الآلية</summary>\nتثبيط **AChE**\n\n- نقطة\n</details>\n\n$$Vd = D / C$$\n\nسعر $400-600 و [فارموسيا](https://t.me/Pharmoapp?start=qbank)';
 const h=richHtml(md,{footer:'— <b>P</b>'});
 assert.match(h,/^<h3>الجرعة التحميلية<\/h3>/);assert.match(h,/<p><b>الخلاصة:<\/b> تُعطى مرة واحدة\.<\/p>/);
 assert.match(h,/<table bordered striped><tr><th align="left">الحرف<\/th><th align="right">العرض<\/th><\/tr><tr><td align="left">S<\/td><td align="right">Salivation ✅<\/td><\/tr><tr><td align="left">L<\/td><td align="right"><b>Diarrhoea<\/b><\/td><\/tr><\/table>/);
 assert.match(h,/<ul><li>أولى<ul><li>فرعية<\/li><\/ul><\/li><li><code>Vd<\/code> ثانية<\/li><\/ul>/);assert.match(h,/<ol><li>خطوة<\/li><li>خطوة<\/li><\/ol>/);
 assert.match(h,/<blockquote><p>💡 لؤلؤة<\/p><\/blockquote>/);assert.match(h,/<hr\/>/);
 assert.match(h,/<details><summary>الآلية<\/summary><p>تثبيط <b>AChE<\/b><\/p><ul><li>نقطة<\/li><\/ul><\/details>/);
 assert.match(h,/<tg-math-block>Vd = D \/ C<\/tg-math-block>/);assert.match(h,/سعر \$400-600/,'a dollar sign is just text');
 assert.match(h,/<a href="https:\/\/t\.me\/Pharmoapp\?start=qbank">فارموسيا<\/a>/);assert.match(h,/<footer>— <b>P<\/b><\/footer>$/);
 // injection: raw tags are text, unsafe links lose the link, attribute quotes cannot escape
 const bad=richHtml('<script>alert(1)</script> <img src=x onerror=y> [x](javascript:alert(1)) [y](https://a.b/"onmouseover="z) <tg-thinking>t</tg-thinking>');
 assert.doesNotMatch(bad,/<script|<img|javascript:|<tg-thinking|onmouseover="/);assert.match(bad,/&lt;script&gt;/);
 // a table wider than 20 columns stays readable as preformatted text; a pipe-less line is not a table
 const wide='|'+Array.from({length:21},(_,i)=>'c'+i).join('|')+'|\n|'+Array.from({length:21},()=>'-').join('|')+'|\n|'+Array.from({length:21},()=>'x').join('|')+'|';
 assert.match(richHtml(wide),/^<pre>/);assert.doesNotMatch(richHtml('a | b\nc'),/<table/);
 // a half-written answer (streamed as a draft) is always valid: open fences, unfinished tables, dangling markers
 for(const part of ['```js\nconst a=','| a | b |\n|--','**نص غير','- [x] تم\n- [ ] لم','<details><summary>x</summary>\nنص','$$ x = ']){const out=richHtml(part);assert.ok(out.length>3);assert.equal((out.match(/<(details|ul|ol|table|blockquote|pre)[ >]/g)||[]).length,(out.match(/<\/(details|ul|ol|table|blockquote|pre)>/g)||[]).length,'balanced: '+part)}
 assert.match(richHtml('- [x] تم\n- [ ] لم'),/<li>✅ تم<\/li><li>⬜ لم<\/li>/);
 // limits: very long answers are trimmed inside the 32 768 characters and 500 blocks
 const long=richHtml(Array.from({length:3000},(_,i)=>'- سطر رقم '+i).join('\n')+'\n\n'+'نص '.repeat(20000));assert.ok(long.length<=30500);assert.ok((long.match(/<li>/g)||[]).length<=420);
 // plain fallback for clients without rich messages: tables become bullet lines, details become bold titles
 const fb=plainFallback(md);assert.match(fb,/• الحرف — العرض/);assert.match(fb,/• S — Salivation ✅/);assert.match(fb,/\*\*الآلية\*\*/);assert.doesNotMatch(fb,/<details|\|:--/);
 assert.equal(inline('**a** *b* ~~c~~ `d<e`'),'<b>a</b> <i>b</i> <s>c</s> <code>d&lt;e</code>');assert.match(thinking(true),/^<tg-thinking>⏳ Thinking…<\/tg-thinking>$/);assert.equal(mdToRich(''),'');
});

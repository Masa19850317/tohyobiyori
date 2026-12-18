// ページごとのSNS用画像（og:image、1200×630）を作る。build.mjs から呼ばれます。
//   img/og/s/…jpg  選挙ごと（選挙名・地域・投票日・告示日）
//   img/og/k/…jpg  特集・解説・コラム（見出し・種類・日付）
// 画像に入れる文字が前回と同じなら作り直さない（img/og/manifest.json に記録）。
// 画像を作るには Playwright（Chromium）と日本語フォント（Noto Sans CJK JP）が必要です。
// Playwright が使えない環境では何もせず、画像のないページは共通の og.png を使います。
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {createRequire} from 'node:module';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const hash=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,12);

const SUN=`<svg width="64" height="64" viewBox="0 0 30 30"><circle cx="15" cy="13" r="7" fill="#ffc93c"/><g stroke="#ffc93c" stroke-width="2.4" stroke-linecap="round"><path d="M15 1v3M3 13h3M24 13h3M6.5 4.5l2 2M23.5 4.5l-2 2"/></g><rect x="5" y="18" width="20" height="11" rx="2" fill="#fff"/><rect x="11" y="19.5" width="8" height="2" rx="1" fill="#1d5fd0"/></svg>`;

// spec: {tag, title, sub:[…], color}
function html(s){
  return `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;background:#1d5fd0;color:#14213a}
.f{position:absolute;inset:0;padding:40px}
.c{background:#fff;border-radius:36px;height:100%;padding:52px 64px 0;display:flex;flex-direction:column}
.tag{align-self:flex-start;background:${s.color||'#1d5fd0'};color:#fff;font-weight:700;font-size:30px;padding:6px 22px;border-radius:999px;margin-bottom:26px}
h1{font-weight:700;font-size:96px;line-height:1.25;letter-spacing:.01em;text-wrap:balance}
.sub{margin-top:20px;font-size:36px;font-weight:700;color:#1d5fd0;line-height:1.4}
.sub span{color:#56627a;font-weight:500;font-size:30px}
.ft{margin-top:auto;display:flex;align-items:center;gap:16px;padding:22px 0 30px;border-top:2px solid #dde3ee}
.ft b{font-size:40px;font-weight:700;color:#14213a}.ft i{font-style:normal;margin-left:auto;font-size:28px;color:#56627a}
.sunbg{position:absolute;right:-60px;top:-60px;width:260px;height:260px;border-radius:50%;background:#ffc93c;opacity:.95}
</style></head><body><div class="sunbg"></div><div class="f"><div class="c">
<span class="tag">${esc(s.tag)}</span><h1>${esc(s.title)}</h1>
${(s.sub||[]).map((x,i)=>`<p class="sub">${i?`<span>${esc(x)}</span>`:esc(x)}</p>`).join('')}
<div class="ft"><span style="background:#1d5fd0;border-radius:14px;display:flex;padding:4px">${SUN}</span><b>投票日和</b><i>tohyobiyori.jp ｜ 今日は、投票日和。</i></div>
</div></div></body></html>`;
}

// specs: {file:'img/og/s/xxx.jpg', tag, title, sub, color}[]
// 戻り値：画像ファイルがある file の Set
export async function makeOg(dir,specs){
  const mf=path.join(dir,'img/og/manifest.json');
  let man={};try{man=JSON.parse(fs.readFileSync(mf,'utf8'));}catch{}
  const want=new Set(specs.map(s=>s.file));
  // 使わなくなった画像を消す
  for(const f of Object.keys(man))if(!want.has(f)){fs.rmSync(path.join(dir,f),{force:true});delete man[f];}
  const todo=specs.filter(s=>{const h=hash(JSON.stringify([s.tag,s.title,s.sub,s.color,2]));s.h=h;return man[s.file]!==h||!fs.existsSync(path.join(dir,s.file));});
  if(todo.length){
    let pw=null;try{pw=createRequire(import.meta.url)('playwright');}catch{}
    if(!pw)console.log(`SNS用画像：Playwright がないため ${todo.length} 件を作れませんでした（共通の og.png を使います）`);
    else{
      const br=await pw.chromium.launch();const pg=await br.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
      for(const s of todo){
        await pg.setContent(html(s));
        // 見出しが枠に収まるまで文字を小さくする
        await pg.evaluate(async()=>{await document.fonts.ready;const c=document.querySelector('.c'),h=document.querySelector('h1'),ft=document.querySelector('.ft');
          let z=96;while(z>36&&ft.getBoundingClientRect().bottom>c.getBoundingClientRect().bottom+1){z-=4;h.style.fontSize=z+'px';}});
        const f=path.join(dir,s.file);fs.mkdirSync(path.dirname(f),{recursive:true});
        await pg.screenshot({path:f,type:'jpeg',quality:82});man[s.file]=s.h;
      }
      await br.close();console.log(`SNS用画像：${todo.length} 件を作りました`);
    }
  }
  fs.mkdirSync(path.dirname(mf),{recursive:true});
  fs.writeFileSync(mf,JSON.stringify(Object.fromEntries(Object.entries(man).sort()),null,0)+'\n');
  return new Set(Object.keys(man).filter(f=>fs.existsSync(path.join(dir,f))));
}

// ロゴ画像（構造化データの publisher.logo 用、512×512）。なければ作る
export async function makeLogo(dir){
  const f=path.join(dir,'img/logo.png');if(fs.existsSync(f))return true;
  let pw=null;try{pw=createRequire(import.meta.url)('playwright');}catch{}
  if(!pw)return false;
  const br=await pw.chromium.launch();const pg=await br.newPage({viewport:{width:512,height:512}});
  await pg.setContent(`<body style="margin:0;width:512px;height:512px;background:#1d5fd0;display:grid;place-items:center">${SUN.replace(/width="64" height="64"/,'width="400" height="400"')}</body>`);
  fs.mkdirSync(path.dirname(f),{recursive:true});await pg.screenshot({path:f});await br.close();return true;
}

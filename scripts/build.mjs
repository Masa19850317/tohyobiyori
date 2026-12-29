// 選挙ごとの静的ページを作るスクリプト: node scripts/build.mjs
// data.js と index.html の画面部品から、次のページを作り、sitemap.xml を書き直します。
//   /senkyo/                     全国の選挙一覧（都道府県へのリンク、近日の選挙）
//   /senkyo/都道府県/             都道府県ごとの選挙一覧
//   /senkyo/都道府県/市区町村/     市区町村ごとの選挙一覧
//   /senkyo/投票年/選挙名/         選挙ごとのページ
//   /senkyo/投票年/選挙名/選挙区/   選挙区ごとのページ（選挙区が複数あり、候補者を掲載している選挙区）
//   /senkyo/YYYY-MM/              月ごとの選挙一覧
//   /guide/・/guide/…/            選挙の基礎知識（本文は scripts/guide.mjs）
//   /news/・/kiji/・/column/      ニュース・特集・コラム
// あわせて index.html の「都道府県から選挙をさがす」リンク（<!--pref-links--> の間）を書き直します。
// 検索エンジンが選挙ごとのページを見つけられるようにするためのものです。
// data.js や index.html を変えたら、このスクリプトを実行してから commit してください。
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';
import {GUIDES,GUIDE_SRC} from './guide.mjs';
import {makeOg,makeLogo,hash} from './og.mjs';
const dir=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const SITE='https://tohyobiyori.jp';
// 投票日和の公式SNSなど（運営元として検索エンジン・AIに結び付ける）。アカウントを作ったらURLを足す
const SAME_AS=[];
const data=fs.readFileSync(path.join(dir,'data.js'),'utf8')+'\n'+(fs.existsSync(path.join(dir,'topics.js'))?fs.readFileSync(path.join(dir,'topics.js'),'utf8'):'');
let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const app=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(t=>t.includes('function route'));
const el=()=>({innerHTML:'',textContent:'',hidden:true,classList:{add(){},remove(){},toggle(){}},setAttribute(){},dataset:{},value:'',scrollIntoView(){}});
const out={};
const ctx={document:{querySelector:el,querySelectorAll:()=>[],addEventListener(){},getElementById:el,title:''},location:{hash:''},addEventListener(){},window:{scrollTo(){}},scrollTo(){},matchMedia:()=>({matches:false}),MutationObserver:class{observe(){}},console,__out:out};
vm.createContext(ctx);
vm.runInContext(data+'\n'+app.trim().replace(/\}\s*$/,';Object.assign(__out,{E,election,ecard,when,fmt,distOf,days,UPDATED,DIST,DD,TP_FEAT,TP_DAILY,TP_ARTS,dItem,dDate,artPage,candRows,srcLbl,COLS,columns,kijiList,artUSCR});}'),ctx);
const {E,election,ecard,when,fmt,distOf,days,UPDATED,DIST,DD,TP_FEAT,TP_DAILY,TP_ARTS,dItem,dDate,artPage,candRows,srcLbl,COLS,columns,kijiList,artUSCR}=out;

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=new Date(Date.now()+9*3600e3).toISOString().slice(0,10);
const clean=s=>s.replace(/[\/\\?#%\s]/g,'');
const abs=u=>SITE+encodeURI(u);
const md=d=>{const [,m,dd]=d.split('-');return `${+m}月${+dd}日`};
const addDay=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
const wd=d=>'日月火水木金土'[new Date(d+'T00:00:00Z').getUTCDay()];
const fmtw=d=>`${fmt(d)}（${wd(d)}）`;

// 対象：架空サンプル以外のすべての選挙
const list=E.filter(e=>!e.smp).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
const PREF_ORDER=['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];
const prefOf=e=>e.pref.split(' ')[0];
const muniOf=e=>e.pref.split(' ')[1]||'';
const isPref=p=>PREF_ORDER.includes(p);
// 略称：〇〇議会議員選挙→〇〇議選、〇〇長選挙→〇〇長選、〇〇知事選挙→〇〇知事選
const short=n=>n.replace(/議会議員(補欠)?選挙/,(m,h)=>h?'議補選':'議選').replace(/(長|知事)選挙/,'$1選');
const year=e=>e.date.slice(0,4);
const past=e=>!e.ap&&days(e.date)<0;

// URL
const url={};const seen={};
for(const e of list){const base=`${year(e)}/${clean(e.name)}`;seen[base]=(seen[base]||0)+1;url[e.id]=`/senkyo/${base}${seen[base]>1?'-'+seen[base]:''}/`;}
const prefUrl=p=>`/senkyo/${clean(p)}/`;
const muniUrl=(p,m)=>`/senkyo/${clean(p)}/${clean(m)}/`;

// ページごとのSNS用画像（scripts/og.mjs）とロゴ
const ogFile=u=>`img/og/s/${hash(u)}.jpg`;
const kFile=a=>`img/og/k/${a.id.replace(/^k-/,'')}.jpg`,cFile=c=>`img/og/c/${c.id.slice(2)}.jpg`;
const ogHave=await makeOg(dir,[
  ...list.map(e=>({file:ogFile(url[e.id]),tag:e.pref,title:e.name,color:'#1d5fd0',
    sub:e.ap?[`${year(e)}年${e.ap}ごろ（見込み）`]:[`${fmtw(e.date)}投票${e.mk?'（見込み）':''}`,...(e.kokuji?[`告示日 ${md(e.kokuji)}（${wd(e.kokuji)}）`]:[])]})),
  ...TP_ARTS.map(a=>({file:kFile(a),tag:a.kind==='コラム'?(a.tag||'コラム'):a.kind,title:a.t,sub:[fmt(a.d.replace(/\//g,'-'))],color:a.col||'#1d5fd0'})),
  ...COLS.map(c=>({file:cFile(c),tag:c.tag||'コラム',title:c.t,sub:[fmt(c.d.replace(/\//g,'-'))],color:'#2a6fdb'}))]);
const ogUrl=f=>ogHave.has(f)?`${SITE}/${f}`:SITE+'/og.png';
const LOGO=await makeLogo(dir)?SITE+'/img/logo.png':SITE+'/og.png';
const ORG={'@type':'Organization','@id':SITE+'/#org',name:'投票日和',alternateName:['とうひょうびより','投票日和運営事務局'],url:SITE+'/',logo:{'@type':'ImageObject',url:LOGO,width:512,height:512},email:'info@tohyobiyori.jp',...(SAME_AS.length?{sameAs:SAME_AS}:{})};
const WEBSITE={'@type':'WebSite','@id':SITE+'/#website',name:'投票日和',alternateName:['とうひょうびより','tohyobiyori'],url:SITE+'/',inLanguage:'ja',description:'全国の選挙日程・候補者・開票結果を毎日更新する選挙情報サイト',publisher:{'@id':SITE+'/#org'}};

// まとめ
const byPref={},byMuni={};
for(const e of list){const p=prefOf(e),m=muniOf(e);if(!isPref(p))continue;(byPref[p]=byPref[p]||[]).push(e);if(m){const k=p+'|'+m;(byMuni[k]=byMuni[k]||[]).push(e);}}
const prefs=PREF_ORDER.filter(p=>byPref[p]);
const munisOf=p=>Object.keys(byMuni).filter(k=>k.startsWith(p+'|')).map(k=>k.split('|')[1]).sort((a,b)=>a.localeCompare(b,'ja'));
const prefLevel=p=>(byPref[p]||[]).filter(e=>!muniOf(e));
const upFirst=a=>[...a.filter(e=>!past(e)),...a.filter(past).reverse()];

// 共通部品（index.html から取り出す）
const css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
const verify=(html.match(/<meta name="google-site-verification"[^>]*>/)||[''])[0]+'\n'+(html.match(/<meta name="msvalidate\.01"[^>]*>/)||[''])[0]+'\n'+(html.match(/<!--ga-->[\s\S]*?<!--\/ga-->/)||[''])[0]+(html.match(/<!--ads-->[\s\S]+?<!--\/ads-->/)||[''])[0];
const STATIC={'news-all':'/news/',kiji:'/kiji/',column:'/column/','a-uscr':'/kiji/a-uscr/'};
const staticOf=id=>STATIC[id]||(/^k-[a-z0-9-]+$/.test(id)&&TP_ARTS.some(a=>a.id===id)?`/kiji/${id.slice(2)}/`:/^c-[a-z0-9-]+$/.test(id)&&COLS.some(c=>c.id===id)?`/column/${id.slice(2)}/`:'');
const fixLinks=s=>s.replace(/href="\/?#([^"]*)"/g,(m,id)=>`href="${url[id]?encodeURI(url[id]):staticOf(id)||(id&&id!=='home'?'/#'+id:'/')}"`);
const header=fixLinks(html.match(/<header>[\s\S]*?<\/header>/)[0].replace(/<button class="ic" id="mbtn"[\s\S]*?<\/button>/,''));
const footer=fixLinks(html.match(/<footer>[\s\S]*?<\/footer>/)[0]);
const OG=SITE+'/og.png';
const cards=a=>`<div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr))">${a.map(e=>fixLinks(ecard(e))).join('')}</div>`;
const crumb=items=>`<div class="crumb">${items.map(([n,u],i)=>i<items.length-1?`<a href="${encodeURI(u)}">${esc(n)}</a>`:esc(n)).join(' ＞ ')}</div>`;
const crumbLd=items=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map(([n,u],i)=>({'@type':'ListItem',position:i+1,name:n,item:SITE+encodeURI(u)}))});
const prefNav=()=>`<nav class="wrap" aria-label="都道府県から選挙をさがす" style="padding-block:24px"><h2 style="font-size:18px;margin:0 0 10px">都道府県から選挙をさがす</h2><p style="display:flex;flex-wrap:wrap;gap:6px 14px;margin:0">${prefs.map(p=>`<a href="${encodeURI(prefUrl(p))}">${esc(p)}</a>`).join('')}${today<='2027-04-30'?'<a href="/senkyo/tohitsu-2027/">2027年 統一地方選挙</a>':''}<a href="/senkyo/">全国の選挙一覧</a></p><h2 style="font-size:18px;margin:18px 0 10px">選挙の基礎知識</h2><p style="display:flex;flex-wrap:wrap;gap:6px 14px;margin:0">${GUIDES.map(g=>`<a href="/guide/${g.slug}/">${esc(g.t)}</a>`).join('')}<a href="/guide/">選挙ガイド</a><a href="/news/">政治・選挙ニュース</a></p></nav>`;

function page({title,desc,canon,body,ld,img,noWeb}){
  img=img||OG;
  // どのページにも WebPage（更新日・サイト・運営元）を付ける。__LM__ は write() で sitemap の lastmod に置き換わる
  if(!noWeb)ld=[...(Array.isArray(ld)?ld:[ld]),{'@context':'https://schema.org','@type':'WebPage','@id':canon+'#webpage',url:canon,name:title,description:desc,inLanguage:'ja',dateModified:'__LM__',primaryImageOfPage:{'@type':'ImageObject',url:img},isPartOf:{'@type':'WebSite','@id':SITE+'/#website',name:'投票日和',url:SITE+'/'},publisher:ORG}];
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${verify}
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${canon}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="投票日和">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${img}">
<link rel="stylesheet" href="/senkyo/style.css">
<link rel="alternate" type="application/rss+xml" title="投票日和 政治・選挙ニュース" href="/news/feed.xml">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>
</head>
<body>
${header}
<main id="app">${body}</main>
${prefNav()}
${footer}
</body>
</html>
`;
}

// 選挙ごとのページ
function candNames(e){const ds=distOf(e)||[];return {names:[...new Set(ds.flatMap(d=>(d.c||[]).map(c=>c.nm)))],official:ds.some(d=>d.off)};}
function describe(e){
  const {names,official}=candNames(e);
  let s=`${e.name}（${short(e.name)}）は${e.pref}の選挙。投票日は${when(e)}`;
  if(e.kokuji)s+=`、告示日は${fmt(e.kokuji)}${e.mk?'（見込み）':''}`;
  if(e.seats)s+=`、定数${e.seats}`;
  s+='。';
  if(names.length)s+=`${official?'候補者':'立候補予定者'}：${names.slice(0,8).join('、')}${names.length>8?` ほか（計${names.length}人）`:''}。`;
  else if(noNamesYet(e))s+=noNamesText(e);
  else s+='日程・定数・候補者を掲載しています。';
  return s;
}
// 告示日を過ぎたのに候補者名をまだ載せていない選挙（「告示日の届出後に掲載します」のままだと、古い情報としてAI・検索に拾われる）
const noNamesYet=e=>!e.ap&&!e.mk&&e.kokuji&&days(e.kokuji)<=0&&!candNames(e).names.length;
const eocOf=e=>{const p=prefOf(e),m=muniOf(e);return m?m+'選挙管理委員会':isPref(p)?p+'選挙管理委員会':'選挙管理委員会';};
const noNamesText=e=>past(e)?`このサイトでは候補者・結果をまだ掲載していません。${eocOf(e)}の発表をご確認ください。`:`${fmt(e.kokuji)}に立候補の届出が締め切られました。このサイトでは候補者名をまだ掲載できていません。${eocOf(e)}の立候補者一覧をご確認ください。`;
// ページ冒頭の要約（結論を先に1段落で。検索結果やAIの回答に引用されやすい形）
function summary(e){
  const {names,official}=candNames(e);const mk=e.mk?'（見込み）':'';
  let s=`${e.name}は、${e.pref.replace(' ','')}で${past(e)?'行われた':'行われる'}選挙です。`;
  if(e.ap)s+=`投票日はまだ決まっておらず、${year(e)}年${e.ap}の見込みです。`;
  else{
    s+=`投票日は${fmtw(e.date)}${mk}`;
    if(e.kokuji)s+=`、告示日は${fmtw(e.kokuji)}${mk}`;
    s+=past(e)?'でした。':'です。';
    if(e.kokuji&&e.kokuji<e.date&&!past(e))s+=`期日前投票は${fmtw(addDay(e.kokuji,1))}から${fmtw(addDay(e.date,-1))}までです${mk}。`;
  }
  if(e.seats)s+=`定数は${e.seats}人です。`;
  if(names.length)s+=`${official?'届出のあった候補者':'立候補予定者'}は${names.length}人（${names.slice(0,12).join('、')}${names.length>12?' ほか':''}）です。`;
  else if(noNamesYet(e))s+=noNamesText(e);
  return s;
}
function schedule(e){
  if(e.ap)return `<p>投票日・告示日はまだ決まっていません（${esc(year(e))}年${esc(e.ap)}の見込み）。決まりしだい更新します。</p>`;
  const mk=e.mk?'（見込み）':'';
  const rows=[];
  if(e.kokuji)rows.push(['告示日',fmtw(e.kokuji)+mk,'立候補の届出を受け付け、選挙運動が始まる日です。']);
  if(e.kokuji&&e.kokuji<e.date)rows.push(['期日前投票',`${fmtw(addDay(e.kokuji,1))}〜${fmtw(addDay(e.date,-1))}${mk}`,'投票日に投票所へ行けない人は、この期間に期日前投票所で投票できます。']);
  rows.push(['投票日',fmtw(e.date)+mk,'投票所入場券に書かれた投票所で投票します。']);
  return `<table class="info"><tbody>${rows.map(r=>`<tr><th>${r[0]}</th><td><b>${esc(r[1])}</b><br><span class="meta">${r[2]}</span></td></tr>`).join('')}</tbody></table>`;
}
function faqQA(e){
  const {names,official}=candNames(e);const s=short(e.name);const done=past(e);
  const local=isPref(prefOf(e));
  const qa=[];
  qa.push([`${s}の投票日はいつですか？`,e.ap?`まだ決まっていません。${year(e)}年${e.ap}の見込みです。`:`${fmtw(e.date)}${e.mk?'（見込み）':''}${done?'に行われました':'です'}。${e.kokuji?`告示日は${fmtw(e.kokuji)}${e.mk?'（見込み）':''}です。`:''}`]);
  if(!e.ap&&e.kokuji&&e.kokuji<e.date&&!done)qa.push(['期日前投票はいつからできますか？',`告示日の翌日の${fmtw(addDay(e.kokuji,1))}から、投票日の前日の${fmtw(addDay(e.date,-1))}までです${e.mk?'（日程は見込み）':''}。期日前投票所の場所と時間は、選挙管理委員会のお知らせで確認してください。`]);
  if(e.seats)qa.push([`定数は何人ですか？`,`${e.seats}人です。`]);
  const pv0=DD(e)&&DD(e).prev;const pv=Array.isArray(pv0)?pv0.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||''))[0]:pv0;
  if(pv&&pv.date)qa.push([`前回の${s}はどうでしたか？`,`前回は${fmt(pv.date)}に行われました。${pv.turnout?`投票率は${pv.turnout}でした。`:''}${pv.note||''}`]);
  qa.push([`誰が立候補していますか？`,names.length?`${official?'届出のあった候補者':'報道などで立候補の意向が伝えられている人'}は、${names.slice(0,12).join('、')}${names.length>12?` ほか（計${names.length}人）`:''}です。${official?'':'告示日の届出で正式に決まります。'}`:noNamesYet(e)?noNamesText(e):`このサイトではまだ掲載していません。${e.kokuji?`告示日（${fmt(e.kokuji)}${e.mk?'・見込み':''}）の立候補届出後に掲載します。`:''}`]);
  if(local&&e.type!=='統一地方選（後半）')qa.push(['投票できるのはどんな人ですか？','日本国民で満18歳以上、その自治体に引き続き3か月以上住所がある人です。選挙人名簿に登録されている必要があります。']);
  qa.push(['どこで投票できますか？','自宅に届く投票所入場券に書かれた投票所で投票します。入場券を忘れても、本人であることが確認できれば投票できます。']);
  return qa;
}
const faqHtml=(qa,more='')=>`<h2 style="font-size:22px;margin-top:28px">よくある質問</h2>${qa.map(([q,a])=>`<h3 style="font-size:17px;margin:16px 0 4px">${esc(q)}</h3><p style="margin:0">${esc(a)}</p>`).join('')}${more}`;
const guideMore=`<p style="margin-top:14px" class="meta">くわしくは <a href="/guide/tohyo/">投票のしかた</a>・<a href="/guide/kijitsumae/">期日前投票</a>・<a href="/guide/senkyoken/">選挙権</a> をご覧ください。</p>`;
function faq(e){return faqHtml(faqQA(e),guideMore);}
const faqLd=qa=>({'@context':'https://schema.org','@type':'FAQPage',mainEntity:qa.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))});
// 選挙の構造化データ（Event）。日付が決まっていない選挙には付けない
function eventLd(e,u,name,desc,img){
  if(e.ap)return null;
  const p=prefOf(e),m=muniOf(e);
  const org=m?m+'選挙管理委員会':isPref(p)?p+'選挙管理委員会':'';
  return {'@context':'https://schema.org','@type':'Event',name,description:desc,startDate:e.date,endDate:e.date,
    eventStatus:'https://schema.org/EventScheduled',eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode',
    location:{'@type':'Place',name:e.pref.replace(' ',''),address:{'@type':'PostalAddress',addressCountry:'JP',...(isPref(p)?{addressRegion:p}:{}),...(m?{addressLocality:m}:{})}},
    ...(org?{organizer:{'@type':'GovernmentOrganization',name:org}}:{}),url:abs(u),image:img||OG};
}
function related(e){
  const p=prefOf(e),m=muniOf(e);
  const same=m?(byMuni[p+'|'+m]||[]).filter(x=>x!==e):[];
  const sameDay=list.filter(x=>x!==e&&!same.includes(x)&&x.date===e.date&&prefOf(x)===p).slice(0,12);
  const pl=m?prefLevel(p).filter(x=>!past(x)).slice(0,4):[];
  const groups=[[m?`${m}のほかの選挙`:'',same],[`同じ日に行われる${p}の選挙`,sameDay],[`${p}の選挙`,pl]].filter(g=>g[0]&&g[1].length);
  const links=[isPref(p)?`<a href="${encodeURI(prefUrl(p))}">${esc(p)}の選挙一覧</a>`:'',m&&isPref(p)?`<a href="${encodeURI(muniUrl(p,m))}">${esc(m)}の選挙一覧</a>`:'','<a href="/">郵便番号で、あなたが投票できる選挙をさがす</a>'].filter(Boolean);
  return `${groups.map(([t,a])=>`<h2 style="font-size:22px;margin-top:28px">${esc(t)}</h2>${cards(a)}`).join('')}<p style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:20px">${links.join('')}</p>`;
}

// ニュースと選挙ページの相互リンク：ニュースの見出し・要約に選挙名（正式名か略称）が出てくれば結ぶ
const dayDiff=(a,b)=>(new Date(a+'T00:00:00Z')-new Date(b+'T00:00:00Z'))/864e5;
const newsOf={};const elecOf=new Map();
for(const g of TP_DAILY)for(const x of g.items){const txt=(x.t||'')+(x.s||'');
  const near=list.filter(e=>{const d=dayDiff(e.date.length===7?e.date+'-15':e.date,g.date);return d>=-45&&d<=200;});
  const hit=near.filter(e=>txt.includes(e.name)||txt.includes(short(e.name)));
  const byKey={};for(const e of hit)(byKey[short(e.name)]=byKey[short(e.name)]||[]).push(e);
  const ok=Object.values(byKey).flatMap(a=>a.length===1?a:a.filter(e=>txt.includes(prefOf(e))&&a.filter(y=>prefOf(y)===prefOf(e)).length===1));
  if(ok.length){elecOf.set(x,ok.slice(0,3));for(const e of ok)(newsOf[e.id]=newsOf[e.id]||[]).push({g,x});}}
const newsRel=e=>{const a=newsOf[e.id];if(!a)return '';
  return `<h2 style="font-size:22px;margin-top:28px">${esc(short(e.name))}に関するニュース</h2><ul>${a.slice(0,8).map(({g,x})=>`<li><a href="/news/${g.date}/">${esc(x.t)}</a> <span class="meta">（${fmt(g.date)}）</span></li>`).join('')}</ul>`;};
const elecLinks=x=>{const a=elecOf.get(x);return a?`<p class="meta">関連する選挙：${a.map(e=>`<a href="${encodeURI(url[e.id])}">${esc(e.name)}（${year(e)}年）</a>`).join('、')}</p>`:'';};

// 選挙区ごとのページ（選挙区が複数あり、候補者を載せている選挙区だけ）
const distPages=e=>{const ds=distOf(e);return ds&&ds.length>1?ds.filter(d=>d.c&&d.c.length):[];};
const dUrl=(e,d)=>`${url[e.id]}${clean(d.n)}/`;
function distNav(e){const a=distPages(e);if(!a.length)return '';
  return `<h2 style="font-size:22px;margin-top:28px">選挙区ごとの候補者</h2><p style="display:flex;flex-wrap:wrap;gap:6px 14px">${a.map(d=>`<a href="${encodeURI(dUrl(e,d))}">${esc(d.n)}選挙区（定数${d.s}・${d.c.length}人）</a>`).join('')}</p>`;}
// 市区町村ページ用：その市区町村を含む選挙区
const distsOfMuni=(p,m)=>list.filter(e=>!past(e)&&prefOf(e)===p&&!muniOf(e)).flatMap(e=>distPages(e).filter(d=>d.a.split('、').includes(m)).map(d=>[e,d]));

// sitemap の lastmod：前回作ったページと中身（日付の表示を除く）が同じなら、前回の lastmod を引き継ぐ
const norm=s=>String(s).replace(/ページ更新日 [^<。]*。/g,'').replace(/このページは[^<]*?時点のデータです。/g,'').replace(/最終更新 [^<。]*/g,'').replace(/<p class="meta">[^<]*更新<\/p>/g,'').replace(/"dateModified":"[^"]*"/g,'')
  // 「投票日まであと○日」などの日ごとに変わる表示も比べない（中身が変わっていないページの lastmod を毎日更新しないため）
  .replace(/投票日まであと\d+日|きょうが投票日(です)?/g,'').replace(/<div class="count"><b>\d+<\/b>/g,'').replace(/class="tag (hot)?"/g,'');
const oldLm={};try{for(const m of fs.readFileSync(path.join(dir,'sitemap.xml'),'utf8').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g))oldLm[m[1]]=m[2];}catch{}
const oldPage={},oldIndex=norm(html);
for(const d of ['senkyo','news','kiji','column','guide','about']){const walk=q=>{if(!fs.existsSync(q))return;for(const f of fs.readdirSync(q,{withFileTypes:true})){const r=path.join(q,f.name);if(f.isDirectory())walk(r);else if(f.name==='index.html')oldPage[path.relative(dir,r)]=norm(fs.readFileSync(r,'utf8'));}};walk(path.join(dir,d));}
const lm={};
const lmOf=(u,s)=>{const a=abs(u),k=path.join(u.replace(/^\//,''),'index.html');lm[a]=oldLm[a]&&oldPage[k]===norm(s)?oldLm[a]:today;};
const outDir=path.join(dir,'senkyo');
fs.rmSync(outDir,{recursive:true,force:true});
fs.mkdirSync(outDir,{recursive:true});
fs.writeFileSync(path.join(outDir,'style.css'),css.trim()+'\n');
const fin=(s,d)=>s.replaceAll('__LMJ__',fmt(d)).replaceAll('__LM__',d);
const write=(u,s)=>{lmOf(u,s);s=fin(s,lm[abs(u)]);const f=path.join(dir,u,'index.html');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const sm=[];

for(const e of list){
  const u=url[e.id],p=prefOf(e),m=muniOf(e);
  const items=[['トップ','/'],['選挙一覧','/senkyo/'],...(isPref(p)?[[p,prefUrl(p)]]:[]),...(m&&isPref(p)?[[m,muniUrl(p,m)]]:[]),[e.name,u]];
  const body=fixLinks(election(e))
    .replace(/<div class="crumb">[\s\S]*?<\/div>/,crumb(items))
    .replace(/<h1>([\s\S]*?)<\/h1>/,(x,t)=>`<h1>${t}（${year(e)}年）</h1><p class="meta" style="margin:4px 0 0">${esc(short(e.name))} ${year(e)}｜${esc(e.ap?year(e)+'年'+e.ap:fmt(e.date)+'投票')}</p><p class="lead" style="margin:12px 0 0">${esc(summary(e))}</p>`)
    .replace(/<h2 [^>]*display:none[^>]*>[\s\S]*?<\/h2>/,'')
    .replace(/<p class="src">(?:<span class="tag op"[^>]*>運営調べ<\/span> )?出典：[\s\S]*<\/div>$/,m0=>`${distNav(e)}${newsRel(e)}<h2 style="font-size:22px;margin-top:28px">日程</h2>${schedule(e)}${faq(e)}${related(e)}${m0.replace(/<\/div>$/,'')}<p class="src">ページ更新日 __LMJ__。このページは ${fmt(today)} 時点のデータです。</p></div>`);
  const cn=candNames(e),who=cn.official?'立候補者一覧':cn.names.length?'立候補予定者':'候補者';
  const title=`${e.name} ${year(e)}｜${e.ap?`${who}・日程`:`${who}・日程・定数`}（${e.ap?year(e)+'年'+e.ap:md(e.date)+'投票'}）｜投票日和`;
  const desc=describe(e);
  const img=ogUrl(ogFile(u));
  write(u,page({title,desc,canon:abs(u),body,img,ld:[crumbLd(items),eventLd(e,u,`${e.name}（${year(e)}年）`,desc,img),faqLd(faqQA(e))].filter(Boolean)}));
  sm.push([abs(u),'0.8']);
  // 選挙区ごとのページ
  const all=distOf(e)||[];
  for(const d of distPages(e)){
    const du=dUrl(e,d),its=[...items,[`${d.n}選挙区`,du]],dn=`${d.n}選挙区`,off=d.off;
    const names=d.c.map(c=>c.nm);
    const rate=d.c.length>d.s?`（${(d.c.length/d.s).toFixed(2)}倍）`:d.c.length<=d.s&&off?'（無投票）':'';
    const qa=[[`${short(e.name)}の${dn}の定数は？`,`${d.s}人です。区域は${d.a}です。`],
      [`${dn}には誰が立候補していますか？`,`${off?'届出のあった候補者':'報道などで立候補の意向が伝えられている人'}は、${names.join('、')}の${names.length}人です。${off?'':'告示日の届出で正式に決まります。'}`],
      [`${dn}の投票日はいつですか？`,e.ap?`まだ決まっていません。${year(e)}年${e.ap}の見込みです。`:`${fmtw(e.date)}${e.mk?'（見込み）':''}です。${e.kokuji?`告示日は${fmtw(e.kokuji)}です。`:''}`]];
    const others=all.filter(x=>x!==d);
    const b=`<div class="wrap">${crumb(its)}
<div class="ehead"><span class="tag">${esc(e.pref)}</span><h1>${esc(e.name)} ${esc(dn)}（${year(e)}年）</h1>
<div class="kv"><span><b>投票日</b>${when(e)}</span><span><b>告示日</b>${e.kokuji?fmt(e.kokuji)+(e.mk?'（見込み）':''):'未定'}</span><span><b>定数</b>${d.s}</span><span><b>${off?'候補者数':'立候補予定者'}</b>${d.c.length}人${rate}</span><span><b>区域</b>${esc(d.a)}</span></div></div>
<p>${esc(e.name)}（${esc(short(e.name))}）の${esc(dn)}（${esc(d.a)}）の${off?'候補者':'立候補予定者'}一覧です。定数${d.s}に対して${d.c.length}人が${off?'立候補しています':'立候補の意向を示しています'}。</p>
<h2 style="font-size:22px;margin-top:20px">${off?'候補者':'立候補予定者'}<span class="meta" style="font-size:13px;font-weight:400">　${off?'届出順':'順不同'}</span></h2>
${fixLinks(candRows(d,e))}
<h2 style="font-size:22px;margin-top:28px">日程</h2>${schedule(e)}
${faqHtml(qa,guideMore)}
<h2 style="font-size:22px;margin-top:28px">${esc(short(e.name))}のほかの選挙区</h2>
<div class="scroll"><table class="cmp dtab"><tr><th>選挙区</th><th>区域</th><th>定数</th><th>人数</th></tr>${others.map(x=>{const has=x.c&&x.c.length;return `<tr><td>${has?`<a href="${encodeURI(dUrl(e,x))}">${esc(x.n)}</a>`:esc(x.n)}</td><td>${esc(x.a)}</td><td>${x.s}</td><td>${has?x.c.length+'人':'<span class="meta">調査中</span>'}</td></tr>`;}).join('')}</table></div>
<p style="margin-top:20px"><a href="${encodeURI(u)}">${esc(e.name)}の全選挙区・日程</a>　<a href="/">郵便番号で、あなたが投票できる選挙をさがす</a></p>
<p class="src">${srcLbl(false)} ページ更新日 __LMJ__。このページは ${fmt(today)} 時点のデータです。日程・候補者は変わることがあります。最新の情報は選挙管理委員会でご確認ください。</p></div>`;
    const dd=`${e.name}の${dn}（${d.a}）。定数${d.s}、${off?'候補者':'立候補予定者'}${d.c.length}人：${names.slice(0,8).join('、')}${names.length>8?' ほか':''}。投票日は${when(e)}。`;
    write(du,page({title:`${e.name} ${year(e)} ${dn}｜${off?'候補者':'立候補予定者'}${d.c.length}人・定数${d.s}（${e.ap?year(e)+'年'+e.ap:md(e.date)+'投票'}）｜投票日和`,desc:dd,canon:abs(du),body:b,img,ld:[crumbLd(its),eventLd(e,du,`${e.name} ${dn}（${year(e)}年）`,dd,img),faqLd(qa)].filter(Boolean)}));
    sm.push([abs(du),'0.7']);
  }
}

// 都道府県ページ・市区町村ページ
for(const p of prefs){
  const pu=prefUrl(p),items=[['トップ','/'],['選挙一覧','/senkyo/'],[p,pu]];
  const pl=upFirst(prefLevel(p)),ms=munisOf(p);
  const up=byPref[p].filter(e=>!past(e));
  const body=`<div class="wrap">${crumb(items)}
<h1>${esc(p)}の選挙</h1>
<p>${esc(p)}で行われる知事選挙・議会議員選挙と、市区町村長・市区町村議会議員の選挙の日程・定数・候補者をまとめています（掲載${byPref[p].length}件、うちこれから行われる選挙${up.length}件）。</p>
${pl.length?`<h2 style="font-size:22px;margin-top:24px">${esc(p)}全体の選挙</h2>${cards(pl)}`:''}
${up.filter(e=>muniOf(e)).length?`<h2 style="font-size:22px;margin-top:24px">これから行われる市区町村の選挙</h2>${cards(up.filter(e=>muniOf(e)))}`:''}
${ms.length?`<h2 style="font-size:22px;margin-top:24px">市区町村から選ぶ</h2><p style="display:flex;flex-wrap:wrap;gap:6px 14px">${ms.map(m=>`<a href="${encodeURI(muniUrl(p,m))}">${esc(m)}</a>`).join('')}</p>`:''}
<p class="src">${srcLbl(false)} 最終更新 ${fmt(UPDATED)}。日程は変更されることがあります。最新の情報は各選挙管理委員会でご確認ください。</p></div>`;
  write(pu,page({title:`${p}の選挙日程・候補者一覧｜投票日和`,desc:`${p}の知事選・議会議員選挙、市区町村長選・市区町村議選の日程と候補者（${byPref[p].length}件）。${up.slice(0,5).map(e=>short(e.name)).join('、')}${up.length>5?'など':''}。`,canon:abs(pu),body,ld:crumbLd(items)}));
  sm.push([abs(pu),'0.7']);
  for(const m of ms){
    const mu=muniUrl(p,m),its=[...items,[m,mu]];const a=upFirst(byMuni[p+'|'+m]);const pp=prefLevel(p).filter(x=>!past(x));
    const types=[...new Set(a.map(e=>short(e.name).replace(m.slice(0,-1),'')))].join('・');
    const b=`<div class="wrap">${crumb(its)}
<h1>${esc(m)}の選挙（${esc(p)}）</h1>
<p>${esc(p)}${esc(m)}の${esc(types)}の日程・定数・候補者です。${esc(m)}の有権者が投票する${esc(p)}全体の選挙もあわせて載せています。</p>
<h2 style="font-size:22px;margin-top:24px">${esc(m)}の選挙</h2>${cards(a)}
${distsOfMuni(p,m).length?`<h2 style="font-size:22px;margin-top:24px">${esc(m)}の選挙区</h2><ul>${distsOfMuni(p,m).map(([x,d])=>`<li><a href="${encodeURI(dUrl(x,d))}">${esc(x.name)} ${esc(d.n)}選挙区</a>（定数${d.s}・${d.c.length}人・${esc(when(x))}投票）</li>`).join('')}</ul>`:''}
${pp.length?`<h2 style="font-size:22px;margin-top:24px">${esc(m)}でも投票する${esc(p)}の選挙</h2>${cards(pp)}`:''}
<p style="margin-top:20px"><a href="${encodeURI(pu)}">${esc(p)}の選挙一覧</a>　<a href="/">郵便番号で、あなたが投票できる選挙をさがす</a></p>
<p class="src">${srcLbl(false)} 最終更新 ${fmt(UPDATED)}。日程は変更されることがあります。最新の情報は${esc(m)}の選挙管理委員会でご確認ください。</p></div>`;
    const nx=a.filter(e=>!past(e)).slice(0,3);
    write(mu,page({title:`${m}の選挙（${types}）日程・候補者｜${p}｜投票日和`,desc:`${p}${m}の${types}の日程・定数・候補者。${nx.map(e=>`${short(e.name)}は${when(e)}投票`).join('、')}${nx.length?'。':''}`,canon:abs(mu),body:b,ld:crumbLd(its)}));
    sm.push([abs(mu),'0.6']);
  }
}

// 月ごとの一覧（/senkyo/YYYY-MM/）：投票日が決まっている（見込みを含む）選挙
const ym=e=>e.date.slice(0,7);
const months=[...new Set(list.filter(e=>!e.ap).map(ym))].sort();
const curM=today.slice(0,7);
const mLabel=k=>`${k.slice(0,4)}年${+k.slice(5)}月`;
const mUrl=k=>`/senkyo/${k}/`;
const nearMonths=months.filter(k=>k>=curM).slice(0,6);
const monthLinks=a=>`<p style="display:flex;flex-wrap:wrap;gap:6px 14px">${a.map(k=>`<a href="${mUrl(k)}">${mLabel(k)}の選挙</a>`).join('')}</p>`;
for(const k of months){
  const a=list.filter(e=>!e.ap&&ym(e)===k);const ap=list.filter(e=>e.ap&&ym(e)===k);
  const i=months.indexOf(k),prev=months[i-1],next=months[i+1];
  const its=[['トップ','/'],['選挙一覧','/senkyo/'],[mLabel(k)+'の選挙',mUrl(k)]];
  const byDay={};for(const e of a)(byDay[e.date]=byDay[e.date]||[]).push(e);
  const big=a.filter(e=>!muniOf(e)).map(e=>short(e.name));
  const b=`<div class="wrap">${crumb(its)}
<h1>${mLabel(k)}の選挙一覧</h1>
<p>${mLabel(k)}に投票が行われる全国の選挙（${a.length}件）を、投票日順にまとめました。${big.length?`${big.slice(0,6).join('・')}${big.length>6?'など':''}が行われます。`:''}各選挙のページで、告示日・定数・候補者を確認できます。</p>
${Object.keys(byDay).sort().map(d=>`<h2 style="font-size:22px;margin-top:24px">${fmtw(d)}投票（${byDay[d].length}件）</h2>${cards(byDay[d])}`).join('')}
${ap.length?`<h2 style="font-size:22px;margin-top:24px">${mLabel(k)}ごろの見込み（日程未定）</h2>${cards(ap)}`:''}
<p style="display:flex;justify-content:space-between;gap:12px;margin-top:24px">${prev?`<a href="${mUrl(prev)}">← ${mLabel(prev)}の選挙</a>`:'<span></span>'}${next?`<a href="${mUrl(next)}">${mLabel(next)}の選挙 →</a>`:''}</p>
<p class="src">${srcLbl(false)} 最終更新 ${fmt(UPDATED)}。日程は変更されることがあります。最新の情報は各選挙管理委員会でご確認ください。</p></div>`;
  const ld=[crumbLd(its),{'@context':'https://schema.org','@type':'ItemList',name:`${mLabel(k)}の選挙`,numberOfItems:a.length,itemListElement:a.slice(0,100).map((e,j)=>({'@type':'ListItem',position:j+1,url:abs(url[e.id]),name:e.name}))}];
  write(mUrl(k),page({title:`${mLabel(k)}の選挙一覧（${a.length}件）｜投票日・候補者｜投票日和`,desc:`${mLabel(k)}に行われる全国の選挙${a.length}件の投票日・告示日・候補者。${a.slice(0,6).map(e=>`${short(e.name)}（${md(e.date)}）`).join('、')}${a.length>6?'など':''}。`,canon:abs(mUrl(k)),body:b,ld}));
  sm.push([abs(mUrl(k)),k>=curM?'0.8':'0.5']);
}

// 2027年 統一地方選挙のまとめ（/senkyo/tohitsu-2027/）：2027年4月に投票がある選挙を、投票日・種類ごとに並べる
const TOHITSU='/senkyo/tohitsu-2027/';
const tohitsu=list.filter(e=>!e.ap&&ym(e)==='2027-04');
if(tohitsu.length){
  const its=[['トップ','/'],['選挙一覧','/senkyo/'],['2027年 統一地方選挙',TOHITSU]];
  const kind=e=>/知事選挙/.test(e.name)?'知事選挙':!muniOf(e)&&/議会議員/.test(e.name)?'道府県議会議員選挙':/市長選挙/.test(e.name)?'市長選挙':/市議会議員/.test(e.name)?'市議会議員選挙':/(区長|町長|村長)選挙/.test(e.name)?'区長・町村長選挙':'区・町村議会議員選挙';
  const KINDS=['知事選挙','道府県議会議員選挙','市長選挙','市議会議員選挙','区長・町村長選挙','区・町村議会議員選挙'];
  const days2=[...new Set(tohitsu.map(e=>e.date))].sort();
  const cnt=(d,k)=>tohitsu.filter(e=>e.date===d&&kind(e)===k).length;
  const mk=tohitsu.some(e=>e.mk);
  const gov=tohitsu.filter(e=>kind(e)==='知事選挙');
  const qa=[
    ['2027年の統一地方選挙はいつですか？',`投票日和に掲載している2027年4月の選挙の投票日は、${days2.map(d=>`${fmtw(d)}（${tohitsu.filter(e=>e.date===d).length}件）`).join('と')}です。${mk?'一部は見込みの日程で、正式な日程は各選挙管理委員会の発表で確定します。':''}`],
    ['統一地方選挙とは何ですか？','地方公共団体の首長や議員の選挙を、全国で同じ日にまとめて行うものです。4年に1度、春に行われ、都道府県・政令指定都市の選挙が先に、その他の市区町村の選挙が後に行われます。任期の関係で、すべての自治体が参加するわけではありません。'],
    ['どの知事選挙が行われますか？',gov.length?`掲載中の知事選挙は${gov.map(e=>`${e.pref}（${md(e.date)}）`).join('、')}の${gov.length}件です。`:'掲載中の知事選挙はまだありません。'],
    ['自分が投票できる選挙を調べるには？','投票日和のトップページで郵便番号を入力すると、住んでいる地域で行われる選挙を確認できます。都道府県・市区町村ごとの一覧からも探せます。']];
  const b=`<div class="wrap">${crumb(its)}
<h1>2027年 統一地方選挙（第21回）の日程・候補者</h1>
<p>2027年4月に行われる統一地方選挙について、投票日和に掲載している選挙（${tohitsu.length}件）を、投票日と選挙の種類ごとにまとめました。各選挙のページで、告示日・選挙区・定数・候補者を確認できます。候補者や日程は、選挙管理委員会の発表や報道をもとに毎日更新しています。市区町村の選挙は、日程がわかりしだい順次追加します。</p>
<table class="vt" style="width:100%;border-collapse:collapse;margin:16px 0" border="1" cellpadding="6"><thead><tr><th style="text-align:left">選挙の種類</th>${days2.map(d=>`<th>${md(d)}投票</th>`).join('')}</tr></thead><tbody>${KINDS.filter(k=>tohitsu.some(e=>kind(e)===k)).map(k=>`<tr><td>${k}</td>${days2.map(d=>`<td style="text-align:center">${cnt(d,k)||'—'}</td>`).join('')}</tr>`).join('')}</tbody></table>
${days2.map(d=>{const a=tohitsu.filter(e=>e.date===d);return `<h2 style="font-size:22px;margin-top:24px">${fmtw(d)}投票（${a.length}件）</h2>${KINDS.filter(k=>a.some(e=>kind(e)===k)).map(k=>`<h3 style="font-size:18px;margin:16px 0 8px">${k}（${a.filter(e=>kind(e)===k).length}件）</h3>${cards(a.filter(e=>kind(e)===k))}`).join('')}`;}).join('')}
${faqHtml(qa,guideMore)}
<p style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:20px"><a href="${mUrl('2027-04')}">2027年4月の選挙一覧</a><a href="/senkyo/">全国の選挙一覧</a><a href="/guide/kijitsumae/">期日前投票のしかた</a></p>
<p class="src">${srcLbl(false)} 最終更新 ${fmt(UPDATED)}。日程は変更されることがあります。最新の情報は各選挙管理委員会でご確認ください。</p></div>`;
  const ld=[crumbLd(its),{'@context':'https://schema.org','@type':'ItemList',name:'2027年 統一地方選挙',numberOfItems:tohitsu.length,itemListElement:tohitsu.slice(0,100).map((e,j)=>({'@type':'ListItem',position:j+1,url:abs(url[e.id]),name:e.name}))},{'@context':'https://schema.org','@type':'FAQPage',mainEntity:qa.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}];
  write(TOHITSU,page({title:`統一地方選挙2027の日程・候補者一覧（${tohitsu.length}件）｜知事選・県議選・市長選｜投票日和`,desc:`2027年統一地方選挙の日程と候補者。${days2.map(d=>`${md(d)}投票`).join('・')}の知事選・道府県議選・市長選・市議選など${tohitsu.length}件を掲載。${gov.slice(0,5).map(e=>short(e.name)).join('、')}${gov.length>5?'など':''}。`,canon:abs(TOHITSU),body:b,ld}));
  sm.push([abs(TOHITSU),'0.9']);
}

// 全国の一覧
const upAll=list.filter(e=>!past(e)).slice(0,40);
const other=list.filter(e=>!isPref(prefOf(e)));
const idx=`<div class="wrap">${crumb([['トップ','/'],['選挙一覧','/senkyo/']])}
<h1>全国の選挙一覧（選挙日程・候補者）</h1>
<p>投票日和に掲載している全国の選挙（${list.length}件）を、月・都道府県・市区町村ごとにまとめています。知事選挙・都道府県議会議員選挙・市区町村長選挙・市区町村議会議員選挙、国政選挙の日程・選挙区・定数・候補者を、選挙管理委員会の発表や報道をもとに毎日更新しています。</p>
<h2 style="font-size:22px;margin-top:24px">月から選ぶ</h2>${monthLinks(nearMonths)}
<p class="meta" style="margin:0">過去・先の月：${months.filter(k=>!nearMonths.includes(k)).map(k=>`<a href="${mUrl(k)}">${mLabel(k)}</a>`).join('　')}</p>
<h2 style="font-size:22px;margin-top:24px">都道府県から選ぶ</h2>
<p style="display:flex;flex-wrap:wrap;gap:6px 14px">${prefs.map(p=>`<a href="${encodeURI(prefUrl(p))}">${esc(p)}（${byPref[p].length}）</a>`).join('')}</p>
${other.length?`<h2 style="font-size:22px;margin-top:24px">全国の選挙</h2>${cards(other)}`:''}
<h2 style="font-size:22px;margin-top:24px">近日の選挙</h2>${cards(upAll)}
<h2 style="font-size:22px;margin-top:24px">選挙の基礎知識</h2><ul>${GUIDES.map(g=>`<li><a href="/guide/${g.slug}/">${esc(g.t)}</a>：${esc(g.lead)}</li>`).join('')}</ul>
<p class="src">${srcLbl(false)} 最終更新 ${fmt(UPDATED)}。日程は変更されることがあります。最新の情報は各選挙管理委員会でご確認ください。</p></div>`;
write('/senkyo/',page({title:`選挙日程一覧【${today.slice(0,4)}年・${+today.slice(0,4)+1}年】全国の選挙と候補者｜投票日和`,desc:`全国の選挙日程の一覧（${list.length}件）。知事選・都道府県議選・市区町村長選・市区町村議選・国政選挙の投票日・告示日・定数・候補者を毎日更新。${upAll.slice(0,4).map(e=>`${short(e.name)}（${md(e.date)}）`).join('、')}など。`,canon:SITE+'/senkyo/',body:idx,ld:[crumbLd([['トップ','/'],['選挙一覧','/senkyo/']]),{'@context':'https://schema.org','@type':'ItemList',name:'近日の選挙',itemListElement:upAll.map((e,j)=>({'@type':'ListItem',position:j+1,url:abs(url[e.id]),name:e.name}))}]}));

// ニュース（/news/、/news/YYYY-MM-DD/）と特集・解説（/kiji/ID/）
for(const d of ['news','kiji','column','guide','about'])fs.rmSync(path.join(dir,d),{recursive:true,force:true});
const artLd=(headline,d,u,type,mod,img)=>({'@context':'https://schema.org','@type':type,headline,datePublished:d.replace(/\//g,'-'),dateModified:mod||'__LM__',mainEntityOfPage:abs(u),inLanguage:'ja',author:{'@type':'Organization',name:'投票日和 編集部',url:SITE+'/about/'},publisher:ORG,image:{'@type':'ImageObject',url:img||OG,width:1200,height:630}});
const strip=h=>h.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const kurl=a=>`/kiji/${a.id.replace(/^k-/,'')}/`;
const nItem=x=>fixK(dItem(x)).replace(/<\/div><\/li>$/,elecLinks(x)+'</div></li>');
const fixK=s=>fixLinks(s).replace(/href="\/#(k-[a-z0-9-]+)"/g,(m,id)=>{const a=TP_ARTS.find(x=>x.id===id);return a?`href="${kurl(a)}"`:m;});
if(TP_DAILY.length){
  const ni=[['トップ','/'],['政治・選挙ニュース','/news/']];
  const day=g=>`<h2 style="font-size:22px;margin-top:28px"><a href="/news/${g.date}/">${g.date.slice(0,4)}年${dDate(g.date)}</a></h2><ul class="dnews">${g.items.map(nItem).join('')}</ul>`;
  write('/news/',page({title:'政治・選挙ニュース（毎日更新）｜投票日和',desc:`国政・選挙・自治体の動きを毎朝まとめています。${TP_DAILY[0].items.slice(0,3).map(x=>x.t).join('／')}`,canon:SITE+'/news/',ld:crumbLd(ni),body:`<div class="wrap">${crumb(ni)}<h1>政治・選挙ニュース</h1><p>国政・選挙・自治体の動きを、毎朝、報道機関と公的機関の発表から選んで短くまとめています。特定の政党や候補者を支持・推薦するものではありません。</p>${TP_DAILY.slice(0,14).map(day).join('')}<p class="src">最終更新 ${fmt(TP_DAILY[0].date)}</p></div>`}));
  sm.push([SITE+'/news/','0.9']);
  for(const g of TP_DAILY){const u=`/news/${g.date}/`,it=[...ni,[`${g.date.slice(0,4)}年${dDate(g.date)}`,u]];
    const ht=`${g.date.slice(0,4)}年${dDate(g.date)}の政治・選挙ニュース`;
    write(u,page({title:`${ht}｜投票日和`,desc:g.items.map(x=>x.t).join('／').slice(0,150),canon:abs(u),ld:[crumbLd(it),{...artLd(ht,g.date,u,'NewsArticle'),description:g.items.map(x=>x.t).join('／').slice(0,200),articleSection:[...new Set(g.items.map(x=>x.cat))],citation:g.items.flatMap(x=>(x.src||[]).map(a=>a[1]))}],body:`<div class="wrap">${crumb(it)}<h1>${g.date.slice(0,4)}年${dDate(g.date)}の政治・選挙ニュース</h1><ul class="dnews">${g.items.map(nItem).join('')}</ul><p style="margin-top:20px"><a href="/news/">政治・選挙ニュースの一覧</a>　<a href="/">トップへ</a></p></div>`}));
    sm.push([abs(u),'0.6']);}
}
for(const a of TP_ARTS){const u=kurl(a),it=[['トップ','/'],[a.kind==='コラム'?'コラム':'特集・解説',a.kind==='コラム'?'/#column':'/#kiji'],[a.t,u]];
  const img=ogUrl(kFile(a));
  write(u,page({title:`${a.t}｜投票日和`,desc:strip(a.lead).slice(0,150),canon:abs(u),img,ld:[crumbLd(it),{...artLd(a.t,a.d,u,a.kind==='コラム'?'Article':'NewsArticle',null,img),description:strip(a.lead),articleSection:a.kind}],body:fixK(artPage(a))}));
  sm.push([abs(u),'0.7']);}
// 特集・解説の一覧（/kiji/）、コラム（/column/）
{const it=[['トップ','/'],['特集・解説','/kiji/']];
  write('/kiji/',page({title:'特集・解説（選挙の見どころ・自治体の動き）｜投票日和',desc:'今週の選挙の見どころ、自治体の動き、国内外の政治の話題を解説します。',canon:SITE+'/kiji/',ld:crumbLd(it),body:fixK(kijiList()).replace(/<p class="crumb"[\s\S]*?<\/p>/,crumb(it))}));
  sm.push([SITE+'/kiji/','0.7']);
  if(typeof artUSCR==='function'){const u='/kiji/a-uscr/',i2=[...it,['米中露首脳会談',u]];const h=fixK(artUSCR());const t=(h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)||[,'特集'])[1].replace(/<[^>]+>/g,'');
    const am=h.match(/(\d{4})年(\d{1,2})月(\d{1,2})日（日本時間）時点/),mod=am?`${am[1]}-${am[2].padStart(2,'0')}-${am[3].padStart(2,'0')}`:null;
    write(u,page({title:`${t}｜投票日和`,desc:strip(h.replace(/<h1[\s\S]*?<\/h1>/,'')).slice(0,120),canon:abs(u),ld:[crumbLd(i2),artLd(t,'2026/11/20',u,'NewsArticle',mod)],body:h}));sm.push([abs(u),'0.5']);}
  const ic=[['トップ','/'],['コラム','/column/']];
  write('/column/',page({title:'コラム（選挙の論点整理）｜投票日和',desc:'選挙で問われるテーマを、公的なデータと各党・各方面の主張から整理します。',canon:SITE+'/column/',ld:crumbLd(ic),body:fixK(columns()).replace(/<p class="crumb"[\s\S]*?<\/p>/,crumb(ic))}));
  sm.push([SITE+'/column/','0.6']);
  for(const c of COLS){const u=`/column/${c.id.slice(2)}/`,i2=[...ic,[c.t,u]];
    const img=ogUrl(cFile(c));
    write(u,page({title:`${c.t}｜投票日和`,desc:strip(c.lead).slice(0,150),canon:abs(u),img,ld:[crumbLd(i2),artLd(c.t,c.d,u,'Article',null,img)],body:fixK(c.f())}));
    sm.push([abs(u),'0.7']);}
}
// 選挙の基礎知識（/guide/）
{const gi=[['トップ','/'],['選挙ガイド','/guide/']];
  const srcH=`<h2 style="font-size:20px;margin-top:28px">出典</h2><ul class="src">${GUIDE_SRC.map(([n,u])=>`<li><a href="${u}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ul>`;
  const nextE=list.filter(e=>!past(e)&&!e.ap).slice(0,6);
  const tail=`<h2 style="font-size:22px;margin-top:28px">近日の選挙</h2>${cards(nextE)}<p style="margin-top:16px"><a href="/senkyo/">全国の選挙日程一覧</a>　<a href="/">郵便番号で、あなたが投票できる選挙をさがす</a></p>`;
  const others=g=>`<h2 style="font-size:22px;margin-top:28px">選挙の基礎知識</h2><ul>${GUIDES.filter(x=>x!==g).map(x=>`<li><a href="/guide/${x.slug}/">${esc(x.t)}</a></li>`).join('')}</ul>`;
  write('/guide/',page({title:'選挙とは？はじめての選挙ガイド（種類・投票のしかた・期日前投票・選挙権）｜投票日和',desc:'選挙のしくみをわかりやすく解説。選挙の種類、投票のしかた、期日前投票・不在者投票、選挙権・被選挙権の年齢と条件をまとめました。全国の選挙日程も掲載。',canon:SITE+'/guide/',ld:crumbLd(gi),
    body:`<div class="wrap">${crumb(gi)}<h1>はじめての選挙ガイド</h1><p>選挙は、私たちの代表（国会議員、知事・市区町村長、議員）を投票で選ぶしくみです。日本では18歳以上の人が投票できます。このガイドでは、選挙の種類から投票のしかたまでを順番に説明します。</p>${GUIDES.map(g=>`<h2 style="font-size:22px;margin-top:24px"><a href="/guide/${g.slug}/">${esc(g.t)}</a></h2><p style="margin:4px 0">${esc(g.lead)}</p>`).join('')}${tail}${srcH}</div>`}));
  sm.push([SITE+'/guide/','0.8']);
  for(const g of GUIDES){const u=`/guide/${g.slug}/`,it=[...gi,[g.t,u]];
    write(u,page({title:`${g.title}｜投票日和`,desc:g.desc,canon:abs(u),ld:[crumbLd(it),artLd(g.title,'2026/11/29',u,'Article',UPDATED),faqLd(g.faq)],
      body:`<div class="wrap">${crumb(it)}<article><h1>${esc(g.t)}</h1><p class="meta">${fmt(UPDATED)} 更新</p><p>${esc(g.lead)}</p>${g.body}${faqHtml(g.faq)}${srcH}</article>${others(g)}${tail}</div>`}));
    sm.push([abs(u),'0.8']);}
}

// 運営・編集方針（/about/）：検索エンジンやAIが、情報の出どころと更新のしかたを確かめられるように
{const it=[['トップ','/'],['投票日和について','/about/']];
  write('/about/',page({title:'投票日和について（運営・編集方針・情報源）｜投票日和',desc:'選挙情報サイト「投票日和」の編集方針。選挙管理委員会・総務省・官報・報道をもとに、全国の選挙日程と候補者、政治・選挙ニュースを毎日更新しています。',canon:SITE+'/about/',
    ld:[crumbLd(it),{'@context':'https://schema.org','@type':'AboutPage',name:'投票日和について',url:SITE+'/about/',inLanguage:'ja',dateModified:today,about:{...ORG,foundingDate:'2026-11',address:{'@type':'PostalAddress',addressCountry:'JP',addressRegion:'茨城県'},founder:{'@type':'Person',name:'上野'}}}],
    body:`<div class="wrap">${crumb(it)}<article><h1>投票日和について</h1>
<p>投票日和（とうひょうびより）は、全国の選挙日程・候補者・開票結果と、政治・選挙のニュースを毎日更新する選挙情報サイトです。「今日は、投票日和。」を合言葉に、自分が投票できる選挙を誰でもすぐ見つけられることを目指しています。</p>
<h2 style="font-size:22px;margin-top:24px">運営者</h2>
<table class="info"><tbody><tr><th>運営</th><td>投票日和運営事務局（代表 上野）</td></tr><tr><th>所在地</th><td>茨城県</td></tr><tr><th>運営開始</th><td>2026年11月</td></tr><tr><th>連絡先</th><td><a href="mailto:info@tohyobiyori.jp">info@tohyobiyori.jp</a></td></tr></tbody></table>
<h2 style="font-size:22px;margin-top:24px">掲載しているもの</h2>
<ul><li>選挙の日程・定数・選挙区・候補者：<a href="/senkyo/">全国の選挙一覧</a>（${list.length}件）、<a href="/senkyo/${curM}/">今月の選挙</a></li><li>政治・選挙ニュース：<a href="/news/">毎朝まとめる国政・選挙・自治体の動き</a></li><li>特集・解説：<a href="/kiji/">選挙の見どころ・自治体の動き</a>、<a href="/column/">コラム</a></li><li>選挙の基礎知識：<a href="/guide/">投票のしかた・期日前投票・選挙権など</a></li></ul>
<h2 style="font-size:22px;margin-top:24px">情報源</h2>
<p>選挙管理委員会の告示・発表、総務省、官報、自治体・政党の公式発表、新聞・テレビ・通信社の報道をもとに作成しています。各ページに出典を載せ、候補者情報には「陣営確認済み」か「運営調べ」かを表示しています。</p>
<h2 style="font-size:22px;margin-top:24px">編集方針</h2>
<ul><li>特定の政党・候補者・政治家を支持・推薦しません。対立する話題は双方の立場を併記します。</li><li>公表・報道された事実だけを載せ、推測で日付・人名・年齢を書きません。</li><li>報道の文章を写さず、自分たちの言葉で要約します。</li><li>日程や候補者は変わることがあります。最終的な情報は各選挙管理委員会でご確認ください。</li></ul>
<h2 style="font-size:22px;margin-top:24px">更新</h2>
<p>選挙データとニュースは毎日更新しています。各ページに更新日を表示しています。</p>
<h2 id="analytics" style="font-size:22px;margin-top:24px">アクセス解析について</h2>
<p>サイトの改善のため、Google LLC の「Google アナリティクス」を使っています。閲覧したページ、郵便番号検索・サイト内検索の利用状況（郵便番号そのものは送らず、都道府県・市区町村名と見つかった選挙の数だけ）、端末やブラウザの種類などの情報が、Cookie などを通じて Google に送られます。個人を特定する情報は送りません。送られた情報は Google のプライバシーポリシーにもとづいて扱われます。</p>
<ul><li><a href="https://policies.google.com/technologies/partner-sites?hl=ja" target="_blank" rel="noopener">Google のサービスを使うサイトやアプリから収集した情報の Google による使用</a></li><li><a href="https://tools.google.com/dlpage/gaoptout?hl=ja" target="_blank" rel="noopener">Google アナリティクス オプトアウト アドオン</a>（送信を止めたいとき）</li></ul>
<h2 style="font-size:22px;margin-top:24px">誤りのご指摘・お問い合わせ</h2>
<p>掲載内容の誤りに気づいたときは、ページのURLと根拠となる資料をそえて <a href="mailto:info@tohyobiyori.jp">info@tohyobiyori.jp</a> までお知らせください。確認して訂正します。</p>
</article></div>`}));
  sm.push([SITE+'/about/','0.5']);}

// RSS（/news/feed.xml）：ニュースの日ごとのページ
if(TP_DAILY.length){const rfc=d=>new Date(d+'T06:00:00+09:00').toUTCString();
  const x=s=>esc(s);
  fs.writeFileSync(path.join(dir,'news','feed.xml'),`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>投票日和 政治・選挙ニュース</title>
<link>${SITE}/news/</link>
<atom:link href="${SITE}/news/feed.xml" rel="self" type="application/rss+xml"/>
<description>国政・選挙・自治体の動きを毎朝まとめています。</description>
<language>ja</language>
<lastBuildDate>${rfc(TP_DAILY[0].date)}</lastBuildDate>
${TP_DAILY.slice(0,30).map(g=>`<item><title>${x(`${g.date.slice(0,4)}年${dDate(g.date)}の政治・選挙ニュース`)}</title><link>${SITE}/news/${g.date}/</link><guid>${SITE}/news/${g.date}/</guid><pubDate>${rfc(g.date)}</pubDate><description>${x(g.items.map(i=>`【${i.cat}】${i.t}`).join('\n'))}</description></item>`).join('\n')}
${TP_ARTS.slice(0,10).map(a=>`<item><title>${x(a.t)}</title><link>${abs(kurl(a))}</link><guid>${abs(kurl(a))}</guid><pubDate>${rfc(a.d.replace(/\//g,'-'))}</pubDate><description>${x(strip(a.lead))}</description></item>`).join('\n')}
</channel>
</rss>
`);}

// llms.txt：AI検索・AIアシスタント向けのサイト案内（https://llmstxt.org/ の形式）
{const up=list.filter(e=>!past(e)&&!e.ap).slice(0,40);
  const L=[`# 投票日和（とうひょうびより）`,'',
  `> 全国の選挙日程・候補者・開票結果と政治・選挙ニュースを毎日更新する、日本の選挙情報サイト。知事選・都道府県議選・市区町村長選・市区町村議選・国政選挙を掲載（${list.length}件、${fmt(today)}時点）。`,'',
  '- 情報源：選挙管理委員会の告示・発表、総務省、官報、自治体・政党の公式発表、新聞・テレビ・通信社の報道。各ページに出典を記載。',
  '- 中立：特定の政党・候補者を支持・推薦しない。推測で日付・人名・年齢を書かない。',
  '- 日程・候補者は変わることがある。最終的な情報は各選挙管理委員会で確認のこと。',
  '- 引用するときは、ページのURLと「投票日和」の名前を示してください。','',
  '## 主なページ','',
  `- [全国の選挙日程一覧](${SITE}/senkyo/): 月・都道府県・市区町村ごとの選挙一覧`,
  ...nearMonths.map(k=>`- [${mLabel(k)}の選挙一覧](${SITE}${mUrl(k)}): ${mLabel(k)}に投票が行われる全国の選挙`),
  ...(tohitsu.length?[`- [2027年 統一地方選挙](${abs(TOHITSU)}): 2027年4月の知事選・道府県議選・市長選・市議選など（${tohitsu.length}件）の日程・候補者`]:[]),
  `- [政治・選挙ニュース](${SITE}/news/): 国政・選挙・自治体の動きを毎朝まとめたもの（出典つき）`,
  `- [特集・解説](${SITE}/kiji/): 選挙の見どころ、自治体の動き`,
  `- [コラム](${SITE}/column/): 選挙で問われるテーマの論点整理`,
  `- [はじめての選挙ガイド](${SITE}/guide/): 選挙の種類・投票のしかた・期日前投票・選挙権`,
  ...GUIDES.map(g=>`- [${g.t}](${SITE}/guide/${g.slug}/): ${g.lead}`),
  `- [投票日和について](${SITE}/about/): 運営・編集方針・情報源`,'',
  '## 都道府県別の選挙一覧','',
  ...prefs.map(p=>`- [${p}の選挙](${abs(prefUrl(p))})`),'',
  '## 近日の選挙','',
  ...up.map(e=>`- [${e.name}（${year(e)}年）](${abs(url[e.id])}): ${e.pref}。投票日 ${when(e)}${e.kokuji?`、告示日 ${fmt(e.kokuji)}${e.mk?'（見込み）':''}`:''}${e.seats?`、定数${e.seats}`:''}`),'',
  '## 最新のニュース','',
  ...TP_DAILY.slice(0,7).map(g=>`- [${g.date.slice(0,4)}年${dDate(g.date)}の政治・選挙ニュース](${SITE}/news/${g.date}/): ${g.items.slice(0,4).map(i=>i.t).join('／')}`),
  ...TP_ARTS.slice(0,5).map(a=>`- [${a.t}](${abs(kurl(a))}): ${strip(a.lead).slice(0,100)}`),'',
  '## Optional','',
  `- [サイトマップ](${SITE}/sitemap.xml)`,`- [ニュースのRSS](${SITE}/news/feed.xml)`,''];
  fs.writeFileSync(path.join(dir,'llms.txt'),L.join('\n'));}

// 404ページ（GitHub Pages は存在しない URL でこれを表示する）
{const up=list.filter(e=>!past(e)&&!e.ap).slice(0,6);
  fs.writeFileSync(path.join(dir,'404.html'),page({title:'ページが見つかりません｜投票日和',desc:'お探しのページは見つかりませんでした。全国の選挙日程・候補者は選挙一覧から探せます。',canon:SITE+'/',noWeb:true,ld:{'@context':'https://schema.org','@type':'WebPage',name:'ページが見つかりません'},
    body:`<div class="wrap"><h1>ページが見つかりません</h1><p>お探しのページは移動したか、なくなった可能性があります。選挙のページは、投票日が過ぎると次の選挙のページに切り替わることがあります。</p><p style="display:flex;flex-wrap:wrap;gap:6px 18px"><a href="/">郵便番号で、あなたが投票できる選挙をさがす</a><a href="/senkyo/">全国の選挙日程一覧</a><a href="/news/">政治・選挙ニュース</a><a href="/guide/">はじめての選挙ガイド</a></p><h2 style="font-size:22px;margin-top:28px">近日の選挙</h2>${cards(up)}</div>`}).replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="robots" content="noindex">').replaceAll('__LMJ__',fmt(today)).replaceAll('__LM__',today));}

// index.html の構造化データ（サイトと運営元）
html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">\n${JSON.stringify([{'@context':'https://schema.org',...WEBSITE},{'@context':'https://schema.org',...ORG,foundingDate:'2026-11',address:{'@type':'PostalAddress',addressCountry:'JP',addressRegion:'茨城県'},founder:{'@type':'Person',name:'上野'}}]).replace(/</g,'\\u003c')}\n</script>`);
html=html.replace(/<meta property="og:image" content="[^"]*">/,`<meta property="og:image" content="${OG}">`);

// index.html の特集バー
html=html.replace(/<a class="topnews" href="[^"]*">([\s\S]*?)<b>[\s\S]*?<\/b>/,(m,pre)=>`<a class="topnews" href="${esc(TP_FEAT.href)}">${pre}<b>${esc(TP_FEAT.bar)}</b>`);

// index.html の本文（JavaScript を動かさない検索エンジン・AIクローラー向け。画面では JavaScript が #app を描き直す）
{const up=list.filter(e=>!past(e)&&!e.ap).slice(0,12);const g=TP_DAILY[0];
  const blk=`<!--static-home--><h2>近日の選挙</h2><ul>${up.map(e=>`<li><a href="${encodeURI(url[e.id])}">${esc(e.name)}</a>（${esc(e.pref)}）投票日 ${esc(when(e))}${e.kokuji?`・告示日 ${fmt(e.kokuji)}`:''}${e.mk?'（見込み）':''}</li>`).join('')}</ul><p><a href="/senkyo/">全国の選挙日程一覧</a>${tohitsu.length?`・<a href="${TOHITSU}">2027年 統一地方選挙</a>`:''}${up[0]?`・<a href="${mUrl(ym(up[0]))}">${mLabel(ym(up[0]))}の選挙</a>`:''}</p>${g?`<h2>今日の政治・選挙ニュース（${g.date.slice(0,4)}年${dDate(g.date)}）</h2><ul>${g.items.slice(0,8).map(i=>`<li>【${esc(i.cat)}】${esc(i.t)}</li>`).join('')}</ul><p><a href="/news/${g.date}/">この日のニュースを読む</a>・<a href="/news/">政治・選挙ニュース一覧</a></p>`:''}<h2>選挙の基礎知識</h2><ul>${GUIDES.map(x=>`<li><a href="/guide/${x.slug}/">${esc(x.t)}</a>：${esc(x.lead)}</li>`).join('')}</ul><!--/static-home-->`;
  html=/<!--static-home-->[\s\S]*?<!--\/static-home-->/.test(html)?html.replace(/<!--static-home-->[\s\S]*?<!--\/static-home-->/,blk):html.replace('<p><a href="/senkyo/">全国の選挙の一覧を見る</a></p></div></main>',`<p><a href="/senkyo/">全国の選挙の一覧を見る</a></p>${blk}</div></main>`);}

// index.html の都道府県リンク
const nav=`<!--pref-links-->${prefNav()}<!--/pref-links-->`;
html=/<!--pref-links-->[\s\S]*?<!--\/pref-links-->/.test(html)?html.replace(/<!--pref-links-->[\s\S]*?<!--\/pref-links-->/,nav):html.replace('</main>\n','</main>\n'+nav+'\n');
fs.writeFileSync(path.join(dir,'index.html'),html);

// sitemap.xml
const urls=[[SITE+'/','1.0'],[SITE+'/senkyo/','0.9'],...sm];
lm[SITE+'/']=oldLm[SITE+'/']&&oldIndex===norm(html)?oldLm[SITE+'/']:today;
fs.writeFileSync(path.join(dir,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([l,p])=>`  <url><loc>${l}</loc><lastmod>${lm[l]||today}</lastmod><changefreq>daily</changefreq><priority>${p}</priority></url>`).join('\n')}
</urlset>
`);
console.log(`ニュース ${TP_DAILY.length} 日分・特集 ${TP_ARTS.length} 件／選挙ページ ${list.length} 件／都道府県 ${prefs.length} 件／市区町村 ${Object.keys(byMuni).length} 件／sitemap ${urls.length} URL を作成しました`);

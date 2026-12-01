import fs from 'fs';
const src=fs.readFileSync('data.js','utf8');
const f=new Function(src+';return {RAW,RAW2,EX,DIST,FEAT,UPDATED};');
const d=f();
const today='2026-12-02';
const rows=[];
for(const l of d.RAW.trim().split('\n')){const p=l.trim().split('|');rows.push({date:p[0],kok:p[1],name:p[2],pref:p[3]});}
for(const l of d.RAW2.trim().split('\n')){const p=l.trim().split('|');rows.push({date:p[0],kok:p[1],name:p[2],pref:p[3],mi:p[4]});}
const mode=process.argv[2];
for(const r of rows){
  const D=d.DIST[r.name];
  if(mode==='past' && r.date<today && r.date>='2026-11-01'){
    let st=[];
    if(D&&D.cands) for(const k in D.cands){st.push(k+':'+(D.cands[k].res?D.cands[k].res.st:'-')+(D.cands[k].off?'(off)':''));}
    const n=d.EX[r.name]?.note||'';
    console.log(r.date,r.name,r.pref,st.join(' '),n.includes('無投票')?'無投票':'');
  }
  if(mode==='fut' && r.date>=today && r.date<'2027-01-20'){
    let st=[];
    if(D&&D.cands) for(const k in D.cands){st.push(k+(D.cands[k].off?'(off)':''));}
    console.log(r.date,r.kok,r.name,r.pref,D?(D.list?'L':'')+(D.prev?'P'+(Array.isArray(D.prev)?D.prev.length:1):''):'noDIST',st.join(' '));
  }
}

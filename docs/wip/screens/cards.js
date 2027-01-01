// cards.js <page>: every explainer card of every field (and each pair that can fall due together) on phones held sideways: which scroll, which size
const R=require("../../../tools/regress/lib"),{devices}=require("playwright"),path=require("path"),I={l:59,r:59,b:21};
(async()=>{const b=await R.launch();for(const [k,w,h,ins] of [["ses",667,320],["i15s",734,343],["seh",667,375],["i15c",852,343,I],["i15h",852,393,I],["maxc",932,380,I],["maxh",932,430,I]]){
 const g=await R.openGame(b,path.resolve(process.argv[2]),{w,h,touch:true,dpr:1,name:k,ua:devices["iPhone 15"].userAgent,standalone:!!ins,insets:ins,init:[]});const sz={},sc=[];let n=0,bad=[];
 for(const id of await g.ev(()=>LEVELS.map(l=>l.id))){const r=await g.ev(async id=>{photoStageBattle(levelIndexOf(id),3,{});const T=levelTricks()||{},ks=Object.keys(TRICK_ICON).filter(k=>T[k]),o=[];
   for(const k of ks){showTrickCard(k,{read:true});await new Promise(r=>requestAnimationFrame(r));const t=trickCardEl.querySelector(".tcText"),B=$("tcBtn").getBoundingClientRect(),K=$("tcBody").getBoundingClientRect();o.push([k,trickCardEl.dataset.tf||"0",t.scrollHeight-t.clientHeight,K.bottom-B.bottom,K.bottom,innerHeight]);closeTrickCard();}return o;},id);
  for(const [q,tf,ov,pad,bot,ih] of r){n++;sz[tf]=(sz[tf]||0)+1;if(ov>1)sc.push(id+" "+q+" "+ov);if(pad<6||bot>ih)bad.push(id+" "+q);}}
 console.log(k,"cards",n,"sizes",JSON.stringify(sz),"scroll",sc.length,sc.slice(0,5).join("; "),"bad",bad.length);await g.close();}await b.close();})().catch(e=>console.log("ERR",e.message));

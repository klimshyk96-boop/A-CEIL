// Positioned drawing marks take priority over estimate quantities. Read-only.
export const profileOptions={
 classic_white:{kind:'classic',color:'white',gap:.008,label:'Класичний · біла вставка'},
 classic_black:{kind:'classic',color:'black',gap:.008,label:'Класичний · чорна вставка'},
 shadow_black:{kind:'shadow',color:'black',gap:.006,label:'Тіньовий чорний'},
 shadow_white:{kind:'shadow',color:'white',gap:.006,label:'Тіньовий білий'},
 floating_black:{kind:'floating',color:'black',gap:.025,label:'Парящий чорний'},
 floating_white:{kind:'floating',color:'white',gap:.025,label:'Парящий білий'},
 cornice_white:{kind:'cornice',color:'white',gap:.1124,label:'Прихований карниз білий'},
 cornice_black:{kind:'cornice',color:'black',gap:.1124,label:'Прихований карниз чорний'},
 noinsert:{kind:'noinsert',color:'white',gap:.001,label:'Безвставочний (схематично)'}
};
const norm=x=>String(x||'').toLowerCase().trim(),arr=x=>Array.isArray(x)?x:[],num=x=>Number(x)||0;
export function variant(x){const s=norm(x?.profileColor||x?.sourceVariant||x?.color);if(s==='black'||s==='white')return s;const m=String(x?.source||'').match(/^walltypecolor:(black|white):/);if(m)return m[1];const n=norm(x?.type||x?.name||x?.title);return /чорн|black/.test(n)?'black':/біл|white/.test(n)?'white':'';}
function family(x,mark=false){let s=String(mark?(x?.profileSource||x?.autoCountSource||''):(x?.source||x?.autoMatchedSource||'')),n=norm(x?.type||x?.name||x?.title);if(!mark&&/кут|обрив|демонтаж/.test(n))return '';if(s.startsWith('walltype:')||s.startsWith('walltypecolor:')){try{n+=' '+decodeURIComponent(s)}catch{}}
 if(mark&&/карниз|cornice/.test(n))return 'cornice';
 if(/безвстав|без вставк/.test(n)||s==='noinsert_profile')return 'noinsert';if(s==='shadow_profile'||/тіньов/.test(n))return 'shadow';if(s==='floating_profile'||/парящ/.test(n))return 'floating';if(!mark&&(s==='main_profile'||/алюмінієв.*профіль|базов.*профіль/.test(n)))return 'classic';return '';}
const key=(f,x)=>f==='noinsert'?f:f+'_'+(variant(x)||(f==='cornice'?'white':'black'));
export function resolveProfiles(s,lengths){
 const items=arr(s.elemItems),marks=arr(s.wallMarks),warnings=[],per=lengths.reduce((a,b)=>a+b,0)/100;
 const inserts=items.filter(x=>x&&(x.source==='white_insert'||/вставк/.test(norm(x.name)))&&!/безвстав|без вставк/.test(norm(x.name)));
 const positive=inserts.filter(x=>num(x.qty)>0),chosen=inserts.find(x=>x.insertSelected===true&&num(x.qty)>0)||inserts.find(x=>x.insertSelected===true)||(positive.length===1?positive[0]:null);
 const classic='classic_'+(variant(chosen)||'white'),special=items.filter(x=>['shadow','floating','noinsert'].includes(family(x))),base=items.filter(x=>family(x)==='classic');
 const positioned=marks.map((x,i)=>({x,i,f:family(x,true)})).filter(e=>e.f&&num(e.x.lenCm)>0),explicit=special.filter(x=>x.fullContourSelected===true),full=special.filter(x=>num(x.qty)>0&&Math.abs(num(x.qty)-per)<=Math.max(.02,per*.002)),manual=special.filter(x=>num(x.qty)>0&&x.manualQtyOverride===true);
 const baseZero=base.some(x=>x.manualQtyOverride===true)&&base.every(x=>num(x.qty)===0);let selected=null;
 if(explicit.length===1)selected=explicit[0];else if(!positioned.length&&baseZero&&manual.length===1&&family(manual[0])!=='noinsert')selected=manual[0];else if(!positioned.length&&full.length===1&&(base.every(x=>num(x.qty)<=.01)||full[0].manualQtyOverride===true))selected=full[0];
 if(explicit.length>1)warnings.push('Кілька профілів на весь контур — потрібне уточнення');
 let baseline=selected?key(family(selected),selected):classic;if(baseline==='noinsert'&&positioned.length)baseline=classic;
 if(selected&&!variant(selected)&&family(selected)!=='noinsert')warnings.push('Колір основного профілю не задано — умовно чорний');
 const rank={noinsert:0,shadow:1,floating:2,cornice:3},segments=[];
 if(positioned.some(e=>e.x.sideIndex==null||String(e.x.sideIndex).trim()===''||!Number.isInteger(Number(e.x.sideIndex))||Number(e.x.sideIndex)<0||Number(e.x.sideIndex)>=lengths.length))warnings.push('Профіль без прив’язки до стіни — потрібен ручний вибір');
 lengths.forEach((L,side)=>{const local=positioned.filter(e=>e.x.sideIndex!=null&&String(e.x.sideIndex).trim()!==''&&Number(e.x.sideIndex)===side).map(e=>{const a=Math.max(0,Math.min(L,num(e.x.offsetCm)));return{...e,a,b:Math.min(L,a+num(e.x.lenCm))};}).filter(e=>e.b-e.a>.00001);
 const cuts=[...new Set([0,L,...local.flatMap(e=>[e.a,e.b])])].sort((a,b)=>a-b);
 for(let j=1;j<cuts.length;j++){const a=cuts[j-1],b=cuts[j],mid=(a+b)/2;if(b-a<1e-5)continue;const w=local.filter(e=>e.a<=mid&&e.b>=mid).sort((a,b)=>rank[a.f]-rank[b.f]||b.i-a.i)[0];let id=baseline;
 if(w){let color=variant(w.x);if(!color&&w.f==='cornice')color='white';
 if(!color&&w.f!=='noinsert'){const same=special.filter(x=>family(x)===w.f&&num(x.qty)>0&&variant(x));if(new Set(same.map(variant)).size===1)color=variant(same[0]);else{color='black';warnings.push('Колір ділянки не задано — умовно чорний');}}id=key(w.f,{profileColor:color});}
 const distanceCm=w?.f==='cornice'?Math.max(0,num(w.x.wallDistanceCm)):0,last=segments.at(-1);if(last&&last.side===side&&last.id===id&&(last.distanceCm||0)===distanceCm&&Math.abs(last.endCm-a)<1e-5)last.endCm=b;else segments.push({side,startCm:a,endCm:b,id,...(distanceCm?{distanceCm}:{})});}});
 if(!selected&&!positioned.length&&!base.some(x=>num(x.qty)>0)&&!chosen)warnings.push('Примикання не задане — біла вставка як попередній вигляд');
 if(!selected&&!positioned.length&&special.some(x=>num(x.qty)>0))warnings.push('Спеціальний профіль без надійної прив’язки — оберіть стіну або весь контур');
 if(segments.some(x=>x.id==='noinsert'))warnings.push('Безвставочний профіль схематичний: креслення немає');
 return{segments,warnings:[...new Set(warnings)],baseline};
}
export function effectiveProfiles(model,choice='auto',overrides={},insert='white'){
 const id=choice==='classic'?'classic_'+insert:choice==='shadow'?'shadow_black':choice==='floating'?'floating_black':choice,known=profileOptions[id]?id:null;
 const src=model.profiles?.segments||model.polygon.map((a,i)=>({side:i,startCm:0,endCm:Math.hypot(model.polygon[(i+1)%model.polygon.length].x-a.x,model.polygon[(i+1)%model.polygon.length].z-a.z)*100,id:'classic_white'}));
 const out=[];for(const e of src){const v={...e,id:profileOptions[e.id]?.kind==='cornice'?e.id:profileOptions[overrides[e.sourceSide??e.side]]?overrides[e.sourceSide??e.side]:known||e.id},last=out.at(-1);if(last&&last.side===v.side&&last.id===v.id&&(last.distanceCm||0)===(v.distanceCm||0))last.endCm=v.endCm;else out.push(v);}return out;
}
export function summarizeProfiles(segments){const totals={};for(const e of segments)totals[e.id]=(totals[e.id]||0)+(e.endCm-e.startCm)/100;return Object.entries(totals).map(([id,m])=>profileOptions[id].label+' · '+m.toFixed(2)+' м').join(' | ');}

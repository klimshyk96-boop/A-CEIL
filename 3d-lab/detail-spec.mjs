// All dimensions in mm. Drawing dimensions are distinguished from traced/illustrative geometry.
export const catalog=Object.freeze({
 shadow:{name:'Тіньовий ALUTAT UD',width:null,height:31.55,gap:6,notes:'Зазор 6 мм · висота 31,55 мм · позначений розмір 5,95 мм. Контур наближено відтворено з розрізу.',edge:true,dimensions:'6 / 31,55 мм',colors:['black']},
 floating:{name:'Парящий Fly-Apply',width:40,height:50,gap:25,notes:'40 × 50 мм · монтажна частина 16 мм · розмір 25 мм. Зазор 25 мм прийнято як номінальний; переріз та оптика наближені.',edge:true,led:true,dimensions:'40 × 50 мм',colors:['black','white']},
 cornice:{name:'Прихований карниз',width:112.4,height:39.7,opening:86,notes:'112,4 × 39,7 мм · отвір 86 мм · паз 16,8 мм · 33/33/20 мм за кресленням. Бокові пази та бігунки схематичні.',led:true,dimensions:'112,4 × 39,7 мм',colors:['white','black']},
 gamma:{name:'Світлова лінія Gamma 35',width:47.4,height:35.6,opening:33,notes:'47,4 × 35,6 мм · отвір 33 мм · дві LED-стрічки, гарпунні пази та матовий розсіювач. Товщини стінок наближені.',led:true,dimensions:'47,4 × 35,6 мм',colors:['white']},
 classic:{name:'Класичний профіль + вставка',width:null,height:null,gap:8,notes:'Матова ПВХ-вставка з м’яким кантом у площині полотна. Ширина 8 мм — демонстраційна, не паспортна.',edge:true,dimensions:'Демо',colors:['white','black']},
 magnetic:{name:'Вмонтований магнітний трек',width:30,height:45,opening:24,notes:'Чорна ніша, контактні шини та окремі світлові модулі. 30 × 45 мм і отвір 24 мм — демонстраційні, не паспортні розміри.',led:true,dimensions:'Демо 30 мм',colors:['black']},
 recessed:{name:'Втоплений накладний трек',width:36,height:20,opening:30,notes:'Накладний шинопровід втоплено в площину стелі; поворотні світильники виступають. Розміри демонстраційні.',led:true,dimensions:'Демо',colors:['black','white']},
 surface:{name:'Накладний шинопровід',width:32,height:18,notes:'Шинопровід нижче полотна, адаптери та поворотні циліндричні світильники. Розміри демонстраційні.',led:true,dimensions:'Демо',colors:['black','white']},
 barrel:{name:'Накладна бочка VIDEX GU10',width:80,height:84,tiltMax:45,notes:'Ø80 × 84 мм · GU10 · поворот до 45°. Діаметр внутрішнього обідка та оптика відтворені приблизно за фото.',led:true,dimensions:'Ø80 × 84 мм',colors:['black','white']},
 fingerprint:{name:'Кругла магнітна решітка · Відбиток',width:150,height:2.5,opening:125,platform:170,notes:'Видима Ø150 мм · отвір Ø125 мм · прихована платформа 170 мм · виступ 2–3 мм (модель 2,5 мм). Прорізи відтрасовані з фото.',dimensions:'Ø150 × 2,5 мм',colors:['white','black']},
 spot:{name:'Втоплений точковий світильник',width:85,notes:'Чорний тонкий обідок, заглиблена лінза. Діаметр 85 мм — демонстраційний, не виміряний.',led:true,dimensions:'Демо Ø85',colors:['black','white']},
 vent:{name:'Магнітна вентиляційна решітка',width:240,height:75,notes:'Прямокутна пласка решітка, геометрична діагональна перфорація за фото. 240 × 75 мм — демонстраційні.',dimensions:'Демо',colors:['white','black']},
 magnetic_linear:{name:'Магнітний модуль · лінійка',notes:'Матовий розсіювач, окремий корпус і крайові пази. Розміри ілюстративні.',dimensions:'Демо',led:true,colors:['black','white']},
 magnetic_grille:{name:'Магнітний модуль · решітка',notes:'Окремі заглиблені лінзи й чорні антиблікові комірки. Розміри ілюстративні.',dimensions:'Демо',led:true,colors:['black','white']},
 magnetic_spot:{name:'Магнітний модуль · прожектор',notes:'Адаптер, поворотний вузол та циліндрична оптика. Розміри ілюстративні.',dimensions:'Демо',led:true,colors:['black','white']},
 chandelier:{name:'Кільцева кришталева люстра',width:600,notes:'Золотисте кільце, підвіси та грановані прозорі елементи за фото. Діаметр 600 мм — демонстраційний.',led:true,dimensions:'Демо Ø600',colors:['gold']}
});
const cross=(a,b)=>a.x*b.z-a.z*b.x;
export function insetPolygon(p,gap){
 if(!Array.isArray(p)||p.length<3||!Number.isFinite(gap)||gap<0)throw Error('Invalid inset');
 const s=Math.sign(p.reduce((sum,a,i)=>sum+cross(a,p[(i+1)%p.length]),0));if(!s)throw Error('Degenerate polygon');
 const edge=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<1e-9)throw Error('Zero edge');return {x:dx/d,z:dz/d,nx:-dz/d*s,nz:dx/d*s}};
 return p.map((b,i)=>{const a=edge(p[(i+p.length-1)%p.length],b),c=edge(b,p[(i+1)%p.length]);const q={x:b.x+a.nx*gap,z:b.z+a.nz*gap},r={x:b.x+c.nx*gap,z:b.z+c.nz*gap};const den=cross(a,c);if(Math.abs(den)<1e-8){if(a.x*c.x+a.z*c.z<0)throw Error('Reversed edge');return q;}const t=cross({x:r.x-q.x,z:r.z-q.z},c)/den;const v={x:q.x+a.x*t,z:q.z+a.z*t};if(Math.hypot(v.x-b.x,v.z-b.z)>Math.max(gap*8,1e-8))throw Error('Sharp corner');return v;});
}
export const corners={
 inside:[{x:0,z:0},{x:1000,z:0},{x:1000,z:1000},{x:0,z:1000}],
 outside:[{x:0,z:0},{x:1000,z:0},{x:1000,z:1000},{x:450,z:1000},{x:450,z:450},{x:0,z:450}]
};

import { KINDS } from "./kinds.mjs";
import { buildPerson } from "./person.mjs";
import { Body } from "./solve.mjs";
const k=structuredClone(KINDS.uncle), b=new Body(await buildPerson("uncle",k),k.height);
const r=(a)=>a.map(x=>+x.toFixed(3));
console.log("rest sole",b.sole,"top",b.top,"ears",r(b.ear.l),r(b.ear.r),"mouth",r(b.mouth),"palm n",r(b.palm.l.n.toArray()),r(b.palm.r.n.toArray()));
const spec={hips:[0,0.5,-0.05],hipsRot:[-8,0,0],spine:[10,0,0],foot_l:{at:[0.13,0.38]},foot_r:{at:[-0.13,0.38]},
 hand_l:{space:"thigh_l",at:b.lap("l",0.7),point:[0,-1,0],palm:[0,0,-1]},hand_r:{space:"thigh_r",at:b.lap("r",0.7),point:[0,-1,0],palm:[0,0,-1]}};
const up=b.settle(spec,{y:0.45,maxZ:0.2}); spec.hips[1]+=up; const o=b.solve(spec,"sit"); const all=b.skin(o);
console.log("hip lift",up,"lowest",Math.min(...all.map(v=>v[1])),"highest",Math.max(...all.map(v=>v[1])),"NaN",all.filter(v=>v.some(Number.isNaN)).length);
for(const n of ["pelvis","calf_l","foot_l","lowerarm_l","hand_l","hand_r","head"]) console.log(n,r(o.pos.get(n).toArray()));
console.log("warnings",[...b.warn]);

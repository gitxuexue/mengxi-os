import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../web/src/journey/campaign-core.mjs';
import {GOALS,labGoal,defaults} from '../web/src/journey/campaign-labs.mjs';
const catalog=JSON.parse(fs.readFileSync(new URL('../data/generated/catalog.json',import.meta.url)));
const E=catalog.entries,byId=new Map(E.map(e=>[e.id,e]));
const byLab=new Map(catalog.labs.map(l=>[l.id,l]));
function workshopIfRequired(s,e){return s.active?.stage==='experiment'?C.completeLab(s,byLab.get(e.lab),GOALS[e.lab].solution,E):s}
assert.equal(Object.keys(GOALS).length,28);
let workshops=C.fresh();
for(const l of catalog.labs){assert.ok(!labGoal(l,defaults(l)).pass,l.id);assert.ok(labGoal(l,GOALS[l.id].solution).pass,l.id);
 assert.throws(()=>C.completeLab(workshops,l,defaults(l),E));
 workshops=C.completeLab(workshops,l,GOALS[l.id].solution,E);
 const again=C.completeLab(workshops,l,GOALS[l.id].solution,E);assert.equal(again.coins,workshops.coins);assert.equal(again.xp,workshops.xp);
}
assert.equal(Object.keys(workshops.labSolved).length,28);assert.deepEqual(C.restore(workshops,E),workshops);

assert.equal(E.length,619);assert.equal(C.REGIONS.length,8);
let modes={};
for(const e of E){
 const q=C.challenge(e,E);assert.equal(q.options.length,4,e.id);assert.ok(q.answer>=0&&q.answer<4,e.id);modes[q.mode]=(modes[q.mode]||0)+1;
 if(q.mode==='source')assert.equal(q.options[q.answer].id,e.id);
 if(q.mode==='link'){assert.ok(e.entities.some(z=>z.id===q.target),e.id);q.options.forEach((x,i)=>assert.equal(byId.get(x.id).entities.some(z=>z.id===q.target),i===q.answer,e.id));}
}
assert.ok(modes.link>300&&modes.source>100);
let s=C.fresh('scribe'),e=E.find(x=>x.engine==='strategy');
assert.equal(C.isOpen(s,'scilab'),false);
assert.throws(()=>C.start(s,E.find(e=>e.engine==='scilab'),'desk'));
assert.throws(()=>C.start(s,e,'bad'));
assert.equal(C.cost('scribe','desk').ink,0);
assert.equal(C.cost('maker','sponsor').coins,1);
assert.equal(C.cost('traveler','field').energy,1);
assert.equal(C.cost('maker','desk',{records:8}).ink,0);
assert.equal(C.cost('scribe','field',{fieldwork:8}).energy,1);
const q=C.challenge(e,E),init=s;
s=C.start(s,e,'desk');assert.equal(init.active,null);
s=C.answer(s,e,E,(q.answer+1)%4);assert.equal(s.active.stage,'review');
s=C.retry(s);s=C.answer(s,e,E,q.answer);assert.equal(s.active.score,1);
const reward=C.reward(s,e,'archive');s=C.publish(s,e,E,'archive');assert.equal(s.coins,init.coins+reward.coins);
assert.equal(C.total(s),1);assert.throws(()=>C.start(s,e,'desk'));
assert.deepEqual(C.restore(JSON.parse(JSON.stringify(s)),E),s);
let c=C.commission(s);assert.throws(()=>C.commission(c));assert.ok(C.commission(C.rest(c)).coins>c.coins);
let exp=C.fresh('traveler'),trail=catalog.trails.find(t=>C.expeditionPlan(exp,t,E));assert.ok(trail);
exp=C.signExpedition(exp,trail,E);assert.throws(()=>C.signExpedition(exp,trail,E));
const target=exp.expedition.targets.slice();assert.ok(target.every(id=>trail.entries.includes(id)));
let late=exp;for(let i=0;i<5;i++)late=C.rest(late);assert.equal(C.expeditionStatus(late).expired,true);assert.equal(C.abandonExpedition(late).expedition,null);
for(const id of target){const x=byId.get(id);exp=C.start(exp,x,'field');exp=C.answer(exp,x,E,C.challenge(x,E).answer);exp=workshopIfRequired(exp,x);exp=C.publish(exp,x,E,'market');}
assert.equal(C.expeditionStatus(exp).ready,true);exp=C.resolveExpedition(exp,'workshop');assert.ok(exp.expeditionsDone[trail.id]);assert.throws(()=>C.resolveExpedition(exp,'workshop'));assert.equal(C.expeditionPlan(exp,trail,E),null);
assert.deepEqual(C.restore(JSON.parse(JSON.stringify(exp)),E),exp);
for(const guild of C.GUILDS){
 let p=C.fresh(guild),sealMilestone=false;for(const k of C.REGIONS){
   assert.ok(C.isOpen(p,k));for(const x of E.filter(e=>e.engine===k)){
    if(p.energy<2)p=C.rest(p);
    const routes=C.ROUTES.filter(r=>C.canPay(p,C.cost(p.guild,r,p.skill)));assert.ok(routes.length);
    const route=routes[(C.total(p))%routes.length];p=C.start(p,x,route);
    p=C.answer(p,x,E,C.challenge(x,E).answer);
    p=workshopIfRequired(p,x);p=C.publish(p,x,E,C.PUBLISH[C.total(p)%3]);
    if(C.seals(p,E).length===8&&!sealMilestone){assert.ok(C.ending(p,E));sealMilestone=true;}
   }
 }
 assert.equal(C.total(p),619);assert.equal(C.seals(p,E).length,8);assert.equal(C.ending(p,E).all,true);assert.ok(p.badge.includes('all'));
 // All thematic contracts are available once the entire corpus is filed.
 for(const t of catalog.trails){assert.ok(C.expeditionPlan(p,t,E));p=C.signExpedition(p,t,E);assert.ok(C.expeditionStatus(p).ready);p=C.resolveExpedition(p,'archive');}
 assert.equal(Object.keys(p.expeditionsDone).length,24);
}
console.log('Campaign rules: 619 unique evidence challenges',modes,'3 full-role journeys, all 8 regions, 24 thematic contracts and 28 validated workshop objectives, save restoration, economy, milestones and retry verified.');

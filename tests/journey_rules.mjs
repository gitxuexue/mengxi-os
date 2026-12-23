import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildJourney,createJourney,nextStep,markRead,answerStep,advanceChapter,getQuestion,getProgress,getRequiredLab,completeLab,restoreJourney,JOURNEY_VERSION,NEW_LABS,QUESTION_TYPES} from '../docs/journey-core.mjs';
import {GOALS,labGoal} from '../docs/campaign-labs.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/data/'+n+'.json',import.meta.url),'utf8'));
const catalog=load('catalog'),zh=load('vernacular'),en=load('english'),bank=load('journey-questions');
const course=buildJourney(catalog,zh,en,bank);
assert.equal(Object.keys(bank).length,619);
const mechanisms=new Set();
for(const [id,row] of Object.entries(bank)){
 const entry=course.entries[id];assert.ok(entry);assert.equal(row.entryId,id);assert.equal(row.source,entry.source_url);
 assert.ok(row.originalBasis.length>0&&row.originalBasis.every(quote=>entry.text.includes(quote)));
 for(const mode of ['recall','review','exam','final']){
   const q=getQuestion({kind:'quiz',entryId:id,mode},course,'zh'),eq=getQuestion({kind:'quiz',entryId:id,mode},course,'en');mechanisms.add(q.type);
   assert.equal(q.answerId,eq.answerId);assert.equal(q.type,eq.type);assert.equal(new Set(q.options.map(x=>x.text)).size,4);
   assert.ok(![q.stem,eq.stem].some(s=>s.includes('_____')));assert.equal(row.variants[mode].choiceEntries[0],id);
   assert.ok(row.variants[mode].choiceEntries.every(c=>c===null||course.entries[c]));
 }
}
assert.equal(mechanisms.size,4);
assert.equal(Object.values(bank).filter(q=>q.origin==='authored').length,619);

assert.equal(course.order.length,619);
assert.equal(new Set(course.order).size,619);
assert.equal(course.chapters.length,8);
assert.equal(course.steps.filter(s=>s.kind==='lab').length,28);assert.ok(course.steps.filter(s=>s.kind==='lab').every(s=>s.type==='workshop_mission'));mechanisms.add('workshop_mission');assert.deepEqual([...mechanisms].sort(),[...QUESTION_TYPES].sort());
assert.equal(course.steps.filter(s=>s.kind==='learn').length,619);
assert.equal(course.finalEntries.length,80);assert.equal(new Set(course.finalEntries).size,80);assert.equal(course.steps.filter(s=>s.mode==='final').length,80);
for(const mode of ['recall','review','exam'])assert.equal(course.steps.filter(s=>s.kind==='quiz'&&s.mode===mode).length,619);
for(const c of course.chapters)for(const l of c.lessons)assert.ok(l.entryIds.length>=6&&l.entryIds.length<=10);
for(const [i,step] of course.steps.entries())if(step.kind==='lab'){
 const lab=course.labs[step.labId];assert.equal(course.order.find(id=>lab.entries.includes(id)),step.entryId);
 assert.ok(course.steps.slice(0,i).some(s=>s.entryId===step.entryId&&s.kind==='quiz'&&s.mode==='recall'));
 assert.ok(!course.steps.slice(0,i).some(s=>s.labId===step.labId));
}
let s=createJourney(),count=0,wrongCount=0,previousMode=new Set(),lastProgress=getProgress(s,course);
assert.throws(()=>advanceChapter(s,course));assert.throws(()=>answerStep(s,course,'MX001'));assert.throws(()=>completeLab(s,course,{}));
while(nextStep(s,course).kind!=='complete'){
 const step=nextStep(s,course);assert.ok(++count<5000);const p=getProgress(s,course);
 assert.ok(p.masteryRate>=0&&p.masteryRate<=1);assert.ok(p.firstPassRate>=0&&p.firstPassRate<=1);assert.ok(p.read>=lastProgress.read&&p.mastered>=lastProgress.mastered);lastProgress=p;
 if(step.kind==='learn'){s=markRead(s,course);}
 else if(step.kind==='quiz'){
  const q=getQuestion(step,course,'zh'),en=getQuestion(step,course,'en');
  assert.equal(new Set(q.options.map(a=>a.text)).size,4);assert.equal(new Set(en.options.map(a=>a.text)).size,4);
  assert.equal(q.answerId,en.answerId);assert.deepEqual(q.options.map(a=>a.id),en.options.map(a=>a.id));
  for(const x of [q,en])assert.ok(x.prompt&&x.stem&&x.explanation&&x.options.every(o=>o.text.trim()));
  // Inject mistakes in every mode and repeat one remediation mistake; retain
  // first-attempt statistics and block chapter completion until corrected.
  if(!previousMode.has(step.mode)||step.retry&&step.mode==='exam'&&wrongCount===3){
   previousMode.add(step.mode);wrongCount++;s=answerStep(s,course,q.options.find(o=>o.id!==q.answerId).id);
   assert.equal(nextStep(s,course).kind,'correction');assert.throws(()=>advanceChapter(s,course));assert.ok(restoreJourney(JSON.parse(JSON.stringify(s)),course));
  }else{s=answerStep(s,course,en.answerId);}
 }else if(step.kind==='correction'){s=markRead(s,course);assert.ok(restoreJourney(JSON.parse(JSON.stringify(s)),course));}
 else if(step.kind==='lab'){const lab=getRequiredLab(s,course);assert.equal(lab.id,step.labId);assert.equal(labGoal(lab,GOALS[lab.id].solution).pass,true);assert.throws(()=>completeLab(s,course,{}));s=completeLab(s,course,GOALS[lab.id].solution);}
 else if(step.kind==='chapter'){s=advanceChapter(s,course);assert.ok(restoreJourney(JSON.parse(JSON.stringify(s)),course));}
 else assert.fail('unexpected step '+step.kind);
 if(count%79===0){const restored=restoreJourney(JSON.parse(JSON.stringify(s)),course);assert.ok(restored);assert.deepEqual(nextStep(restored,course),nextStep(s,course));assert.deepEqual(getProgress(restored,course),getProgress(s,course));s=restored;}
}
const p=getProgress(s,course);assert.equal(p.read,619);assert.equal(p.recalled,619);assert.equal(p.reviewed,619);assert.equal(p.mastered,619);assert.equal(p.labsCompleted,28);assert.equal(p.chaptersCompleted,8);assert.equal(p.lessonsCompleted,p.totalLessons);assert.equal(p.masteryRate,1);assert.equal(p.finalPassed,80);assert.equal(p.correct,619*3+80);assert.equal(p.attempts,p.correct+wrongCount);assert.equal(p.firstPassRate,(619*3+80-4)/(619*3+80));assert.ok(p.complete);assert.equal(p.achievements.length,12);assert.ok(p.achievements.every(a=>a.earned));assert.deepEqual(getProgress(restoreJourney(s,course),course),p);
assert.equal(restoreJourney({...createJourney(),cursor:course.steps.length},course),null);
let state=createJourney();const first=nextStep(state,course);assert.equal(first.kind,'learn');state=markRead(state,course);assert.equal(nextStep(state,course).entryId,first.entryId);
console.log(JSON.stringify({entries:p.total,chapters:p.chaptersCompleted,lessons:p.lessonsCompleted,labs:p.labsCompleted,questions:p.correct,wrongCount,attempts:p.attempts,steps:count,firstPassRate:p.firstPassRate,mastered:p.mastered}));

// Reconstruct genuine V3 prefixes using its old 24-lab step plan. Numeric
// cursor, pending indices and correction must migrate even across all four
// inserted lab anchors (and a fully completed old save).
const legacyCatalog={...catalog,labs:catalog.labs.filter(l=>!NEW_LABS.includes(l.id))};
const legacy=buildJourney(legacyCatalog,zh,en,bank);
assert.equal(legacy.steps.length,course.steps.length-4);
const oldSnapshots=[];
function oldSnapshot(label,old){oldSnapshots.push({label,raw:{...JSON.parse(JSON.stringify(old)),v:1}});}
let old=createJourney(),oldN=0;
while(nextStep(old,legacy).kind!=='complete'){
 const n=nextStep(old,legacy);oldN++;
 if(oldN===1||oldN===300||oldN===1700)oldSnapshot('prefix-'+oldN,old);
 if(n.kind==='learn'||n.kind==='correction'){old=markRead(old,legacy);if(old.correction===null&&old.pending.length===1&&oldN<10)oldSnapshot('pending',old);}
 else if(n.kind==='quiz'){
  const q=getQuestion(n,legacy,'zh');
  if(oldN===2){old=answerStep(old,legacy,q.options.find(o=>o.id!==q.answerId).id);oldSnapshot('correction',old);}
  else old=answerStep(old,legacy,q.answerId);
 }else if(n.kind==='lab')old=completeLab(old,legacy,GOALS[n.labId].solution);
 else old=advanceChapter(old,legacy);
}
oldSnapshot('fully-complete',old);
const checks=[];
for(const {label,raw} of oldSnapshots){
 const u=restoreJourney(raw,course);assert.ok(u,label);assert.equal(u.v,JOURNEY_VERSION);const oldP=getProgress({...raw,catchup:[]},legacy),p=getProgress(u,course);
 for(const k of ['read','recalled','reviewed','mastered','masteryRate','chaptersCompleted','lessonsCompleted','correct','attempts','firstPassRate','finalPassed','finalFirstPassRate','labsCompleted'])assert.equal(p[k],oldP[k],label+':'+k);
 assert.deepEqual(u.result,raw.result);assert.deepEqual(u.read,raw.read);assert.deepEqual(u.labs,raw.labs);
 assert.equal(u.pending.length,raw.pending.length);
 if(raw.correction!==null){assert.equal(nextStep(u,course).kind,'correction');assert.equal(nextStep(u,course).entryId,legacy.steps[raw.correction].entryId);}
 const r=restoreJourney(u,course);assert.ok(r,label+' v4 restore');assert.deepEqual(getProgress(r,course),p);
 let resumed=u;if(label==='fully-complete'){
   assert.equal(p.catchup,4);assert.equal(p.complete,false);
   while(nextStep(resumed,course).kind==='lab'){
     const lab=getRequiredLab(resumed,course);assert.ok(NEW_LABS.includes(lab.id));assert.throws(()=>advanceChapter(resumed,course));
     resumed=completeLab(resumed,course,GOALS[lab.id].solution);
     assert.ok(restoreJourney(resumed,course));
   }
   assert.equal(getProgress(resumed,course).labsCompleted,28);assert.equal(getProgress(resumed,course).correct,raw.correct);assert.equal(getProgress(resumed,course).complete,true);assert.ok(getProgress(resumed,course).achievements.every(a=>a.earned));
 }
 checks.push({label,catchup:p.catchup,resumes:nextStep(u,course).kind});
}
console.log(JSON.stringify({migration:checks,mechanisms:[...mechanisms],badges:p.achievements.length,questions:Object.keys(bank).length}));

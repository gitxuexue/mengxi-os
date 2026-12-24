import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildJourney,createJourney,nextStep,markRead,answerStep,advanceChapter,getQuestion,getProgress,getRequiredLab,completeLab,restoreJourney,JOURNEY_RELEASE,QUESTION_TYPES} from '../web/src/journey/journey-core.mjs';
import {GOALS,labGoal} from '../web/src/journey/campaign-labs.mjs';
const load=n=>JSON.parse(readFileSync(new URL((['catalog','journey-questions'].includes(n)?'../data/generated/':'../docs/data/')+n+'.json',import.meta.url),'utf8'));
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

// Every testing release starts fresh. Reject any previous edition even if its
// shape happens to match the current state machine.
assert.equal(restoreJourney({...createJourney(),release:"4.2.0"},course),null);
assert.equal(restoreJourney({...createJourney(),v:1},course),null);
assert.equal(restoreJourney({...createJourney(),release:undefined},course),null);
assert.equal(createJourney().release,JOURNEY_RELEASE);
console.log(JSON.stringify({release:JOURNEY_RELEASE,mechanisms:[...mechanisms],badges:p.achievements.length,questions:Object.keys(bank).length}));

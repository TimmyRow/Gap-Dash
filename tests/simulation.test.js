import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, stepRun, seededRandom, difficulty, readBest, writeBest, PLAYER_Y, STEP } from '../src/simulation.js';

test('a centered first pass awards exactly 15 points once', () => {
  const run = createRun(seededRandom(42));
  while (run.cleared === 0 && !run.dead && run.time < 10) stepRun(run,{});
  assert.equal(run.dead,false); assert.equal(run.score,15); assert.equal(run.cleared,1);
  for(let i=0;i<30;i++) stepRun(run,{});
  assert.equal(run.score,15);
});
test('a wall hit ends the run without awarding points', () => {
  const run = createRun(); run.nextWall=100;
  run.walls=[{y:PLAYER_Y-30,center:100,gap:110,height:26,passed:false,perfect:true}];
  stepRun(run,{}); assert.equal(run.dead,true); assert.equal(run.score,0);
  const time=run.time; stepRun(run,{}); assert.equal(run.time,time);
});
test('an off-center safe pass earns 10 points', () => {
  const run=createRun(); run.nextWall=100; run.x=270;
  run.walls=[{y:560,center:240,gap:150,height:26,passed:false,perfect:true}];
  for(let i=0;i<60;i++) stepRun(run,{});
  assert.equal(run.dead,false); assert.equal(run.score,10); assert.equal(run.streak,0);
});
test('keyboard and pointer movement have the same speed cap',()=>{
  const a=createRun(),b=createRun(); stepRun(a,{direction:1}); stepRun(b,{target:480});
  assert.equal(a.x,b.x);
  for(let i=0;i<120;i++) stepRun(a,{direction:1});
  assert.ok(a.x<=461);
});
test('seeded gaps remain reachable across long runs and difficulty caps',()=>{
  for(let seed=1;seed<=20;seed++){
    const run=createRun(seededRandom(seed));
    while(run.time<120 && !run.dead){
      const next=run.walls.find(w=>!w.passed);
      stepRun(run,{target:next?.center??240});
    }
    assert.equal(run.dead,false,`seed ${seed} should be navigable`); assert.ok(run.cleared>70);
  }
  assert.deepEqual(difficulty(100),difficulty(1000));
});
test('new runs reset score, walls and difficulty',()=>{
  const run=createRun(); for(let i=0;i<120;i++)stepRun(run,{});
  const fresh=createRun(); assert.equal(fresh.time,0); assert.equal(fresh.score,0); assert.equal(fresh.walls.length,0);
});
test('unavailable or invalid browser storage cannot break a run',()=>{
  for(const value of ['NaN','-2','Infinity','2.2','oops'])assert.equal(readBest({getItem:()=>value}),0);
  assert.equal(readBest(null),0); assert.equal(writeBest(null,150),false);
  const storage={value:'100',getItem(){return this.value},setItem(_k,v){this.value=v}};
  assert.equal(readBest(storage),100); assert.equal(writeBest(storage,150),true); assert.equal(readBest(storage),150);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {builtins} from '../src/data.js';
import {SideGame, mazeRoute, warmupRules} from '../src/games.js';

const words = builtins[0].words;
const game = mode => {
  const engine = new SideGame(words,{timePerQuestion:0,feedbackMs:0},null,mode,() => .5);
  engine.start(100);
  return engine;
};
const play = (engine,side,now,correct = true) => {
  const {answer} = engine.players[side].question;
  engine.answer(side,correct ? answer : (answer + 1) % 4,now);
  engine.tick(now);
};

test('跳一跳短跳保命，冲刺莲台补命，落在裂台即使答对也掉命',() => {
  const jumping = game('jump');
  assert.deepEqual(jumping.jumpPlan(0),{steps:1,platform:'solid',miss:1,landingCost:0});
  jumping.selectJump(0,'long');
  play(jumping,0,150,false);
  assert.equal(jumping.state[0].lives,1);
  assert.equal(jumping.state[0].progress,0);
  assert.equal(jumping.jumpPlan(0).steps,1);
  jumping.selectJump(0,'long');
  play(jumping,0,200);
  assert.equal(jumping.state[0].progress,3);
  assert.equal(jumping.state[0].lives,2);
  play(jumping,0,300);
  assert.equal(jumping.state[0].progress,4);
  assert.equal(jumping.jumpPlan(0,'long').landingCost,1);
  jumping.selectJump(0,'long');
  play(jumping,0,400);
  assert.equal(jumping.state[0].progress,6);
  assert.equal(jumping.state[0].lives,1);
  play(jumping,0,500,false);
  assert.equal(jumping.summary().players[0].lives,0);
  assert.equal(jumping.summary().winner,1);
  assert.equal(jumping.summary().players[0].wrong,2);
  assert.ok(jumping.summary().players[0].missed.length);
});

test('跳一跳电脑会按把握选莲台，但不冲刺到裂台',() => {
  for (const [accuracy,choice] of [[.45,'short'],[.85,'long']]) {
    const bot = {accuracy,minMs:1000,maxMs:1000};
    const jumping = new SideGame(words,{timePerQuestion:0,feedbackMs:0},bot,'jump',() => .5);
    jumping.start(100);
    assert.equal(jumping.state[1].jumpChoice,choice);
    jumping.state[1].progress = 4;
    jumping.deal(1,200);
    assert.equal(jumping.state[1].jumpChoice,'short');
  }
});

test('跳一跳冲刺超时扣两命，抵达终点不越界',() => {
  const jumping = new SideGame(words,{timePerQuestion:5,feedbackMs:0},null,'jump',() => .5);
  jumping.start(100);
  jumping.selectJump(0,'long');
  jumping.tick(5100);
  assert.equal(jumping.state[0].lives,1);
  assert.equal(jumping.players[0].timeouts,1);
  jumping.tick(5101);
  jumping.state[0].progress = 11;
  jumping.selectJump(0,'short');
  play(jumping,0,5102);
  assert.equal(jumping.summary().players[0].progress,12);
  assert.equal(jumping.summary().winner,0);
});

test('挖宝藏每次答对只挖一格，找到三颗宝石才获胜',() => {
  const digging = game('dig');
  play(digging,0,200,false);
  assert.equal(digging.state[0].opened.length,0);
  for (let step = 1; step <= 12 && digging.status === 'fighting'; step++) {
    play(digging,0,200 + step);
    assert.equal(digging.state[0].opened.length,step);
    assert.equal(new Set(digging.state[0].opened).size,step);
  }
  assert.equal(digging.state[0].progress,3);
  assert.equal(digging.summary().winner,0);
});

test('挖宝藏线索只数四邻，选中的地块不会因答错或重复选择而开启',() => {
  const engine = game('dig');
  const first = engine.state[0].surveyed.find(cell => engine.digClue(0,cell) > 0);
  const col = first % 4, row = Math.floor(first / 4);
  const neighbors = [row > 0 ? first - 4 : -1,row < 2 ? first + 4 : -1,
    col > 0 ? first - 1 : -1,col < 3 ? first + 1 : -1];
  assert.equal(engine.digClue(0,first),neighbors.filter(cell => engine.state[0].gems.has(cell)).length);
  engine.selectDig(0,first);
  play(engine,0,200,false);
  assert.equal(engine.digTarget(0),first);
  assert.deepEqual(engine.state[0].opened,[]);
  play(engine,0,300);
  assert.deepEqual(engine.state[0].opened,[first]);
  assert.equal(engine.state[0].progress,0);
  engine.selectDig(0,first);
  assert.notEqual(engine.digTarget(0),first);
  assert.deepEqual(engine.state[1].opened,[]);
});

test('挖宝藏 1 万局：两边地图不同，默认地块从来不是宝石',() => {
  let seed = 127;
  const rng = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 10000; i++) {
    const engine = new SideGame(words,{},null,'dig',rng);
    const [left,right] = engine.state;
    assert.equal(left.gems.size,3);
    assert.equal(right.gems.size,3);
    assert.ok([...left.gems].some(cell => !right.gems.has(cell)));
    assert.ok(!left.gems.has(engine.digTarget(0)));
    assert.ok(!right.gems.has(engine.digTarget(1)));
  }
});

test('挖宝藏不限题量、无人作答时按 75 秒整局时限结束',() => {
  const engine = new SideGame(words,{timePerQuestion:0,questionLimit:0},null,'dig',() => .5);
  engine.start(100);
  assert.deepEqual(engine.tick(75099),[]);
  assert.equal(engine.tick(75100)[0].type,'timeup');
  assert.equal(engine.status,'ko');
  assert.equal(engine.summary().winner,null);
});

test('挖宝藏电脑推理会避开已知无宝石的地块，错题不触发同局重练',() => {
  const bot = {accuracy:.95,minMs:1000,maxMs:1000};
  const engine = new SideGame(words,{timePerQuestion:0,feedbackMs:0},bot,'dig',() => .5);
  engine.start(100);
  const {surveyed} = engine.state[1];
  const knownEmpty = index => surveyed.includes(index) || surveyed.some(clue => !engine.digClue(1,clue) &&
    Math.abs(clue % 4 - index % 4) + Math.abs(Math.floor(clue / 4) - Math.floor(index / 4)) === 1);
  for (let i = 1; i <= 8; i++) {
    assert.equal(engine.players[0].question.retry,false);
    play(engine,0,100 + i,false);
  }
  while (engine.status === 'fighting') {
    assert.ok(!knownEmpty(engine.digTarget(1)));
    engine.tick(engine.botAnswerAt);
    engine.tick(engine.now);
  }
  assert.equal(engine.summary().winner,1);
});

test('叠高塔落点需有支撑，失稳不加层也不记为学科错题',() => {
  const engine = game('stack');
  engine.selectStack(0,1);
  play(engine,0,200);
  assert.deepEqual(engine.stackPreview(0),{position:1,width:1,stable:true});
  play(engine,0,300);
  engine.selectStack(0,0);
  assert.equal(engine.stackPreview(0).stable,false);
  play(engine,0,400);
  assert.equal(engine.state[0].progress,2);
  assert.equal(engine.state[0].stackStable,false);
  assert.equal(engine.summary().players[0].missed.length,0);
  play(engine,0,500);
  assert.equal(engine.state[0].progress,3);
});

test('拔河两侧拉力可抵消，赛车先到终点获胜',() => {
  const tug = game('tug'), race = game('race');
  play(tug,1,200);
  play(tug,0,300);
  assert.equal(tug.pull,0);
  assert.equal(tug.tugReversal,false);
  for (let i = 0; i < 5; i++) play(tug,1,400+i);
  assert.equal(tug.summary().winner,1);
  const reversal = game('tug');
  play(reversal,0,200);
  play(reversal,1,300);
  play(reversal,1,400);
  assert.equal(reversal.tugLeader,1);
  assert.equal(reversal.tugReversal,true);
  play(reversal,1,500);
  assert.equal(reversal.tugReversal,false);
  play(reversal,0,600);
  assert.equal(reversal.tugLeader,1);
  assert.equal(reversal.tugReversal,false);
  play(race,0,200);
  play(race,0,300);
  assert.equal(race.state[0].progress,22);
  assert.equal(race.nextStride(0),14);
  assert.equal(race.state[1].progress,0);
  while (race.status === 'fighting') play(race,0,race.now+1);
  assert.equal(race.state[0].progress,100);
  assert.equal(race.summary().winner,0);
});

test('赛车直道喷氮、弯道漂移补氮，喷氮答错也会消耗资源',() => {
  const race = game('race');
  assert.deepEqual(race.racePlan(0),{curve:false,drift:false,boost:false,advance:10});
  race.selectResource(0,'boost');
  play(race,0,200);
  assert.equal(race.state[0].progress,22);
  assert.equal(race.state[0].nitro,0);
  assert.equal(race.racePlan(0).curve,true);
  race.selectResource(0,'boost');
  assert.equal(race.state[0].gear,'steady');
  race.selectResource(0,'drift');
  assert.equal(race.racePlan(0).advance,16);
  play(race,0,300);
  assert.equal(race.state[0].progress,38);
  assert.equal(race.state[0].nitro,1);
  race.selectResource(0,'boost');
  assert.ok(race.racePlan(0).advance < race.racePlan(0,'steady').advance);
  play(race,0,400,false);
  assert.equal(race.state[0].progress,38);
  assert.equal(race.state[0].nitro,0);
  assert.equal(race.state[1].nitro,1);
});

test('赛车电脑在直道用氮气，在弯道会切到漂移',() => {
  const bot = {accuracy:.9,minMs:1000,maxMs:2000};
  const race = new SideGame(words,{timePerQuestion:0,feedbackMs:0},bot,'race',() => .5);
  race.start(100);
  assert.equal(race.state[1].gear,'boost');
  play(race,1,200);
  assert.equal(race.state[1].gear,'drift');
  play(race,1,300);
  assert.equal(race.state[1].nitro,1);
});

test('打地鼠局时独立于每题时间，暂停不计时，时间到不收答案',() => {
  const mole = game('mole');
  play(mole,0,200,true);
  play(mole,1,300,false);
  mole.pause(1000);
  assert.equal(mole.remaining(10000),44100);
  mole.resume(11000);
  assert.equal(mole.remaining(55099),1);
  assert.equal(mole.answer(1,mole.players[1].question.answer,55100).type,'timeup');
  assert.equal(mole.summary().winner,0);
  assert.equal(mole.summary().elapsed,45000);
  assert.equal(mole.summary().players[1].correct,0);
  const tied = game('mole');
  tied.tick(45100);
  assert.equal(tied.summary().winner,null);
});

test('地鼠冒头只增加命中分数，不锁住伏地时的正确答案',() => {
  const mole = game('mole');
  play(mole,0,200);
  assert.equal(mole.state[0].progress,1);
  play(mole,0,1120);
  assert.equal(mole.state[0].progress,3);
  assert.equal(mole.state[0].molePoints,2);
  play(mole,0,2200,false);
  assert.equal(mole.state[0].progress,3);
});

test('飞机根据机型用不同弹药，打错武器会耗弹但不算学科错题',() => {
  const shoot = game('shoot');
  assert.equal(shoot.flightTarget(0),'light');
  shoot.selectResource(0,'pierce');
  play(shoot,0,200);
  assert.equal(shoot.state[0].progress,0);
  assert.equal(shoot.state[0].ammo,0);
  assert.equal(shoot.players[0].correct,1);
  play(shoot,0,300);
  assert.equal(shoot.flightTarget(0),'armor');
  play(shoot,0,400,false);
  assert.equal(shoot.state[0].ammo,1);
  const armor = game('shoot');
  play(armor,0,200);
  armor.selectResource(0,'pierce');
  play(armor,0,300);
  assert.equal(armor.state[0].progress,3);
  assert.equal(armor.state[0].ammo,0);
  const light = game('shoot');
  light.selectResource(0,'burst');
  play(light,0,200);
  assert.equal(light.state[0].progress,2);
});

test('气球串分未入账不计入胜负，答错散串，稳爆可收下整串',() => {
  const balloon = game('balloon');
  balloon.selectResource(0,'chain');
  play(balloon,0,200);
  assert.equal(balloon.state[0].pending,2);
  assert.equal(balloon.score(0),0);
  play(balloon,0,300,false);
  assert.equal(balloon.state[0].pending,0);
  balloon.selectResource(0,'chain');
  play(balloon,0,400);
  play(balloon,0,500);
  assert.equal(balloon.state[0].pending,0);
  assert.equal(balloon.score(0),3);
});

test('拔河扎稳能挡一格，猛拉消耗体力，失手会倒滑',() => {
  const tug = game('tug');
  tug.selectResource(1,'brace');
  play(tug,1,200);
  tug.selectResource(0,'power');
  play(tug,0,300);
  assert.equal(tug.pull,-1);
  assert.equal(tug.state[0].stamina,1);
  assert.equal(tug.state[1].guard,false);
  tug.selectResource(0,'power');
  play(tug,0,400,false);
  assert.equal(tug.pull,0);
  assert.equal(tug.state[0].stamina,0);
  tug.selectResource(0,'power');
  assert.equal(tug.state[0].tugChoice,'pull');
  tug.selectResource(0,'brace');
  play(tug,0,500);
  assert.equal(tug.state[0].stamina,1);
  assert.equal(tug.state[0].guard,true);
});

test('钓鱼深水先咬钩，线松时收竿加三条，失误不会得分',() => {
  const fish = game('fish');
  fish.selectResource(0,'deep');
  play(fish,0,200);
  assert.deepEqual(fish.fishOptions(0),['slack','reel']);
  assert.equal(fish.state[0].fishChoice,null);
  assert.equal(fish.state[0].line,'loose');
  assert.equal(fish.state[0].progress,0);
  fish.selectResource(0,'slack');
  play(fish,0,300);
  assert.equal(fish.state[0].line,'free');
  assert.equal(fish.state[0].progress,0);
  fish.selectResource(0,'deep');
  play(fish,0,400);
  play(fish,0,500,false);
  assert.equal(fish.state[0].line,'free');
  assert.equal(fish.state[0].progress,0);
  fish.selectResource(0,'deep');
  play(fish,0,600);
  fish.selectResource(0,'reel');
  play(fish,0,700);
  assert.equal(fish.state[0].progress,3);
  fish.rng = () => .1;
  fish.selectResource(0,'deep');
  play(fish,0,800);
  assert.equal(fish.state[0].line,'tight');
  fish.selectResource(0,'slack');
  play(fish,0,900);
  assert.equal(fish.state[0].progress,5);
  assert.equal(fish.summary().winner,0);
});

test('飞机、钓鱼和高塔只在答对时增加成绩，并按各自目标结算',() => {
  for (const [mode,target] of [['shoot',6],['fish',5],['stack',8]]) {
    const engine = game(mode);
    play(engine,0,150,false);
    assert.equal(engine.state[0].progress,0,mode);
    for (let i = 1; i <= target; i++) {
      assert.equal(engine.status,'fighting',mode);
      play(engine,0,200 + i);
      assert.equal(engine.state[0].progress,i,mode);
    }
    const {winner,players} = engine.summary();
    assert.equal(winner,0,mode);
    assert.equal(players[0].progress,target,mode);
    assert.equal(players[0].missed.length,1,mode);
  }
});

test('迷宫只有答对才能走完八个路口',() => {
  const engine = game('maze');
  play(engine,0,150,false);
  assert.equal(engine.state[0].progress,0);
  assert.equal(engine.state[0].lives,2);
  for (let i = 0; i < mazeRoute.length - 1; i++) {
    assert.equal(new Set(engine.players[0].question.directions).size,4);
    play(engine,0,200+i);
    assert.equal(engine.state[0].progress,i+1);
  }
  assert.equal(engine.state[0].progress,mazeRoute.length-1);
  assert.equal(engine.summary().winner,0);
});

test('迷宫方向不泄露正确答案，三次猜错即告负',() => {
  let seed = 4;
  const rng = () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2**32;
  const engine = new SideGame(words,{timePerQuestion:0,feedbackMs:0},null,'maze',rng);
  engine.start(100);
  const observed = new Set();
  for (let i = 0; i < 24; i++) {
    const {directions,answer} = engine.nextQuestion(0);
    observed.add(directions[answer]);
  }
  assert.equal(observed.size,4);
  for (let i = 0; i < 3; i++) play(engine,0,200+i,false);
  assert.equal(engine.state[0].progress,0);
  assert.equal(engine.summary().winner,1);
});

test('迷宫选岔路不能绕题，地图只排除一次错项，补给恢复一次机会',() => {
  const mapped = game('maze'), supplied = game('maze');
  for (const engine of [mapped,supplied]) {
    play(engine,0,200);
    assert.deepEqual(engine.forkOptions(0),['supply','map']);
    engine.selectFork(0,engine === mapped ? 'map' : 'supply');
    play(engine,0,300,false);
    assert.equal(engine.state[0].progress,1);
    assert.equal(engine.state[0].lives,2);
    play(engine,0,400);
    assert.equal(engine.state[0].progress,2);
  }
  const {available,answer} = mapped.players[0].question;
  assert.equal(available.length,3);
  assert.ok(available.includes(answer));
  play(mapped,0,500);
  assert.equal(mapped.players[0].question.available,undefined);
  assert.equal(supplied.state[0].lives,3);
});

test('快问快答暂停时停止计时，并按答对数决胜',() => {
  const engine = game('blitz');
  play(engine,0,200);
  play(engine,1,300,false);
  engine.pause(1000);
  assert.equal(engine.remaining(12000),29100);
  engine.resume(12000);
  assert.equal(engine.answer(1,engine.players[1].question.answer,41100).type,'timeup');
  assert.equal(engine.summary().winner,0);
  assert.equal(engine.summary().elapsed,30000);
});

test('连连看保留错配的卡片，消除的选项不可再次作答',() => {
  const engine = game('match');
  const {question} = engine.players[0];
  const wrong = question.available.find(i => i !== question.answer);
  assert.equal(engine.answer(0,wrong,200).type,'wrong');
  engine.tick(200);
  assert.equal(engine.players[0].question.prompt,question.prompt);
  play(engine,0,300);
  assert.equal(engine.answer(0,question.answer,400),undefined);
  assert.equal(engine.state[0].progress,0);
  for (let i = 0; i < 8 && engine.status === 'fighting'; i++) play(engine,0,500 + i);
  assert.equal(engine.summary().winner,0);
  assert.equal(engine.summary().players[0].progress,2);
  assert.equal(engine.summary().players[0].missed.length,1);
});

test('连连看允许先配最后一张卡，不会消除前面未选的题卡',() => {
  const engine = game('match');
  const start = engine.players[0].started;
  const last = engine.state[0].pairs.length - 1;
  engine.selectPair(0,last);
  assert.equal(engine.players[0].started,start);
  assert.equal(engine.players[0].question.prompt,engine.state[0].pairs[last].prompt);
  const {answer} = engine.players[0].question;
  play(engine,0,200);
  assert.equal(engine.state[0].pairIndex,0);
  assert.equal(engine.players[0].question.available.includes(answer),false);
  engine.selectPair(0,last);
  assert.equal(engine.state[0].pairIndex,0);
});

test('棋盘答对才掷骰，最后一步不会越过终点',() => {
  const engine = game('board');
  play(engine,0,200,false);
  assert.equal(engine.state[0].roll,undefined);
  assert.equal(engine.state[0].progress,0);
  play(engine,0,300);
  assert.equal(engine.state[0].roll,4);
  assert.equal(engine.state[0].progress,4);
  for (let i = 0; i < 3; i++) play(engine,0,400 + i);
  assert.equal(engine.summary().winner,0);
  assert.equal(engine.summary().players[0].progress,15);
});

test('棋盘答对才消耗岔路，快线和补给格效果分别生效',() => {
  const engine = game('board');
  play(engine,0,200);
  engine.selectFork(0,'fast');
  play(engine,0,300,false);
  assert.equal(engine.state[0].progress,4);
  assert.deepEqual(engine.forkOptions(0),['steady','fast']);
  play(engine,0,400);
  assert.equal(engine.state[0].roll,6);
  assert.equal(engine.state[0].boardBonus,1);
  assert.equal(engine.state[0].progress,11);
  assert.deepEqual(engine.forkOptions(0),[]);
});

test('气球爆破连续答对三次得双倍分，错答后重新累计，在局时结束时结算',() => {
  const engine = game('balloon');
  for (let i = 0; i < 3; i++) play(engine,0,200 + i);
  play(engine,0,210,false);
  play(engine,0,220);
  assert.equal(engine.state[0].progress,5);
  assert.equal(engine.tick(30100)[0].type,'timeup');
  assert.equal(engine.summary().winner,0);
});

test('贪吃蛇答错缩短而不掉头，长到七节就获胜',() => {
  const engine = game('snake');
  play(engine,0,200);
  play(engine,0,201,false);
  assert.equal(engine.state[0].head,1);
  assert.equal(engine.state[0].progress,0);
  for (let i = 0; i < 6; i++) play(engine,0,300 + i);
  assert.equal(engine.summary().winner,0);
});

test('贪吃蛇可选空格且分辨撞墙和撞身，正确学科答案不因碰撞进入错题本',() => {
  const engine = game('snake');
  assert.equal(engine.snakeMoves(0).find(move => move.direction === 'up').hazard,'碰墙');
  engine.selectResource(0,'down');
  play(engine,0,200);
  assert.deepEqual(engine.state[0].body,[4,0]);
  assert.equal(engine.snakeMoves(0).find(move => move.direction === 'up').hazard,'碰到身体');
  engine.selectResource(0,'up');
  play(engine,0,300);
  assert.deepEqual(engine.state[0].body,[4]);
  assert.equal(engine.state[0].head,4);
  assert.equal(engine.summary().players[0].missed.length,0);
});

test('跑酷连击可以冲刺，错题不倒退到已到达的检查点之前',() => {
  const engine = game('runner');
  for (let i = 0; i < 3; i++) play(engine,0,200 + i);
  assert.equal(engine.state[0].progress,4);
  play(engine,0,203,false);
  assert.equal(engine.state[0].progress,4);
  for (let i = 0; i < 6; i++) play(engine,0,300 + i);
  assert.equal(engine.summary().winner,0);
});

test('跑酷看高栏和低门选动作，动作不符会撞栏，稳跑补体力',() => {
  const runner = game('runner');
  assert.equal(runner.runnerObstacle(0),'leap');
  runner.selectResource(0,'leap');
  play(runner,0,200);
  assert.equal(runner.state[0].progress,3);
  assert.equal(runner.runnerObstacle(0),'slide');
  runner.selectResource(0,'leap');
  play(runner,0,300);
  assert.equal(runner.state[0].progress,2);
  assert.equal(runner.state[0].stamina,0);
  runner.selectResource(0,'slide');
  assert.equal(runner.state[0].runChoice,'steady');
  play(runner,0,400);
  assert.equal(runner.state[0].stamina,1);
  assert.equal(runner.state[0].checkpoint,4);
});

test('塔防答对造塔，挡过五波获胜；错题先消耗塔再损坏城墙',() => {
  const engine = game('defense');
  play(engine,0,200);
  play(engine,0,201,false);
  assert.equal(engine.state[0].towers,0);
  assert.equal(engine.state[0].lives,3);
  play(engine,0,202,false);
  assert.equal(engine.state[0].lives,2);
  for (let i = 0; i < 9; i++) play(engine,0,300 + i);
  assert.equal(engine.summary().players[0].progress,5);
  assert.equal(engine.summary().winner,0);
});

test('塔防修墙消耗一次正确作答，不等同于造塔或直接推进波次',() => {
  const engine = game('defense');
  play(engine,0,200,false);
  engine.selectResource(0,'repair');
  play(engine,0,300);
  const state = engine.state[0];
  assert.equal(state.lives,3);
  assert.equal(state.progress,0);
  assert.equal(state.towers,0);
  engine.selectResource(0,'repair');
  play(engine,0,400);
  assert.equal(state.lives,3);
  assert.equal(state.towers,1);
  play(engine,0,500);
  assert.equal(state.progress,1);
});

test('小游戏按自定义局时或题量结算，使用玩法成绩而非生命值',() => {
  const timed = new SideGame(words,{roundSeconds:20,feedbackMs:0},null,'blitz');
  timed.start(0);
  play(timed,1,100);
  assert.equal(timed.remaining(19999),1);
  assert.equal(timed.tick(20000)[0].type,'timeup');
  assert.equal(timed.summary().winner,1);
  const limited = new SideGame(words,{questionLimit:1,feedbackMs:0},null,'stack');
  limited.start(0);
  play(limited,0,100,false);
  play(limited,1,200);
  assert.equal(limited.summary().winner,1);
});

test('新手热身不限单题，每方最多五题、整局最多二十秒',() => {
  const engine = new SideGame(words,warmupRules,null,'blitz');
  engine.start(100);
  assert.deepEqual(engine.tick(15100),[]);
  assert.equal(engine.config.questionLimit,5);
  assert.equal(engine.tick(20100)[0].type,'timeup');
  assert.equal(engine.summary().elapsed,20000);
});

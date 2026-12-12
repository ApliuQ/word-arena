import test from 'node:test';
import assert from 'node:assert/strict';
import {TwentyFourRound,solve24,twentyFourLevels} from '../src/learning/twenty-four.js';
import {atlasSupplies,fundAtlas,getLearningBest,recordLearningBest} from '../src/storage.js';
import {pizzaLevels,requiredSlices} from '../src/learning/fraction-pizza.js';
import {buildFacility,claimSupplies,createAtlas,Expedition,litSubjects,pendingSupplies,rank,recordExpedition,regions} from '../src/learning/atlas.js';
import {gradeSubjects,loadCurriculum} from '../src/curriculum.js';
import {activeOutfit,equipOutfit} from '../src/learning/atlas-outfit.js';
import {robotLevels,runRobot} from '../src/learning/robot.js';
import {chapterOpen,chapters,claimMission,clearChapter,logMission,missionFor} from '../src/learning/atlas-campaign.js';
import {circuitLevels,initialCircuit,readCircuit} from '../src/learning/circuit.js';
import {checkChange,denominations,marketLevels,minimumPieces,totalChange} from '../src/learning/market.js';
import {clues,matches,nonogramLevels,runs} from '../src/learning/nonogram.js';
import {clockLevels,dialValue,hourAngle,shiftTime,targetTime} from '../src/learning/clock.js';
import {coordinates,destination,geoLevels,latLabel,lonLabel} from '../src/learning/geography.js';
import {practiceClock} from '../src/learning/session.js';
import {displayYear,firstInversion,timelineLevels} from '../src/learning/timeline.js';
import {leverLevels,leverTorques} from '../src/learning/lever.js';
import {spellMarks,spellingLevels} from '../src/learning/spelling.js';
import {elementLevels,matchElement} from '../src/learning/elements.js';
import {typingProgress} from '../src/learning/typing.js';
import {boardSize,placementError,silhouette,tileCells,traceSilhouette,vertices} from '../src/learning/tangram-geometry.js';
import {tangramLevels} from '../src/learning/tangram-levels.js';
import {rhythmLevels} from '../src/learning/rhythm-charts.js';
import {RhythmTake,RhythmTransport,schedule} from '../src/learning/rhythm-timing.js';
import {foodWebLevels} from '../src/learning/food-web-levels.js';
import {checkWeb,linkIssue,traceFood} from '../src/learning/food-web-rules.js';
import {idiomRoutes} from '../src/learning/idiom-chain-routes.js';
import {canFinish,chainOptions,chainProgress,nextHint} from '../src/learning/idiom-chain-rules.js';
import {poetryLevels} from '../src/learning/poetry-flight-verses.js';
import {availableVerses,submitVerse,suggestedVerse} from '../src/learning/poetry-flight-rules.js';
import {listeningLevels,listeningSignal,stationSignals} from '../src/learning/listening-levels.js';
import {listeningCues} from '../src/learning/listening-cues.js';
import {listeningAudio} from '../src/learning/listening-audio.js';
import {characters,strokeLevels} from '../src/learning/stroke-order-levels.js';
import {strokeChoices,strokeIssue} from '../src/learning/stroke-order-rules.js';

test('辨音录音无法启动时返回可重试状态，主动停止仍视作取消',async t => {
  let expire;
  const timer = t.mock.method(globalThis,'setTimeout',callback => {expire = callback;});
  const originalAudio = globalThis.AudioContext;
  globalThis.AudioContext = class {
    resume() {return new Promise(() => {});}
  };
  try {
    const audio = listeningAudio();
    const stalled = audio.play(['ship'],false,1);
    assert.equal(timer.mock.callCount(),1);
    expire();
    assert.equal(await stalled,'unavailable');
    const interrupted = audio.play(['ship'],false,1);
    audio.stop();
    assert.equal(await interrupted,'cancelled');
  } finally {
    if (originalAudio === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = originalAudio;
  }
});

test('描红核对每一笔的先后、方向和折笔，不把短划或反写算成成功',() => {
  const codes = {横:1,竖:2,撇:3,捺:4,竖钩:2,竖折:5,横撇:5,横折:5};
  const standards = {十:'12',人:'34',土:'121',山:'252',水:'2534',木:'1234',中:'2512',田:'25121',回:'252511'};
  for (const {characters:letters,tolerance} of Object.values(strokeLevels)) {
    assert.equal(letters.length,3);
    for (const value of letters) {
      const {strokes} = characters[value];
      assert.equal(strokes.map(([name]) => codes[name]).join(''),standards[value],value);
      for (const [i,[,points]] of strokes.entries()) {
        assert.equal(strokeIssue(points,points,tolerance),null);
        assert.equal(strokeIssue(points.map(([x,y]) => [x + 4,y - 3]),points,tolerance),null);
        assert.equal(strokeIssue([...points].reverse(),points,tolerance),'reverse');
        assert.equal(strokeIssue(points.slice(0,1),points,tolerance),'short');
        assert.deepEqual(strokeChoices(strokes,i).map(choice => choice.index).sort((a,b) => a-b),
          strokes.slice(i).map((_,offset) => i + offset));
      }
    }
  }
  const corner = characters.回.strokes[1][1];
  assert.equal(strokeIssue([corner[0],corner[2]],corner,11),'shape');
  assert.equal(strokeIssue([[9,28],corner[1],corner[2]],corner,11),'start');
});

test('辨音信号的三种指令保留正确词与先后，所有播放素材都有两种语速',() => {
  assert.deepEqual(listeningSignal(['ship','sheep'],'word',1),['sheep']);
  assert.deepEqual(listeningSignal(['ship','chip'],'phrase',1),['The code word is chip.']);
  assert.deepEqual(listeningSignal(['sink','think'],'order',1),['think','sink']);
  const ranges = Object.values(listeningCues).flat();
  assert.ok(ranges.every(([start,length],i) => length > 0 && (!i || start >= ranges[i-1][0] + ranges[i-1][1])));
  for (const {kind,stations} of Object.values(listeningLevels)) {
    assert.equal(stations.length,3);
    for (const station of stations) {
      assert.equal(station.pairs.length,3);
      const deck = stationSignals(station,() => .25);
      assert.deepEqual(new Set(deck.map(({pair}) => pair)),new Set(station.pairs));
      for (const {pair,answer} of deck) {
        assert.equal(answer,0);
        assert.notEqual(pair[0],pair[1]);
        for (const line of [...pair.slice(0,2),...listeningSignal(pair,kind,0),...listeningSignal(pair,kind,1)]) {
          assert.equal(listeningCues[line].length,2);
        }
      }
      assert.ok(stationSignals(station,() => .75).every(({answer}) => answer === 1));
    }
  }
});

test('飞花令接受原诗一联和标点，区分字位、未收录与重复诗篇',() => {
  const {entry} = submitVerse('举头望明月， 低头思故乡。',['月','tail'],[],true);
  assert.equal(entry.title,'静夜思');
  assert.equal(submitVerse('举头望明月',['月','head'],[],true).issue,'prompt');
  assert.equal(submitVerse('床前明月光','月',[entry],true).issue,'poem');
  assert.equal(submitVerse('举头望明月','月',[entry],false).issue,'repeat');
  assert.equal(submitVerse('疑是地上霜，举头望明月','月',[],true).issue,'unlisted');
  assert.equal(submitVerse(' 。 ','月',[],true).issue,'empty');
});

test('飞花令每档三席，各令有至少两种答案，提示可沿合法路线接完',() => {
  for (const {tables,unique} of Object.values(poetryLevels)) {
    assert.equal(tables.length,3);
    for (const prompts of tables) {
      assert.equal(prompts.length,3);
      assert.ok(prompts.every(prompt => availableVerses(prompt,[],unique).length >= 2));
      const used = [];
      for (const [i,prompt] of prompts.entries()) {
        const entry = suggestedVerse(prompts.slice(i),used,unique);
        assert.deepEqual(submitVerse(entry.parts[0],prompt,used,unique),{entry});
        used.push(entry);
      }
    }
  }
});

test('成语驿路九关均有解；不允许同音代替同字、重复使用或跳过词义驿站',() => {
  for (const [id,{routes}] of Object.entries(idiomRoutes)) {
    assert.equal(routes.length,3);
    for (const route of routes) {
      const {cards,stops} = route, words = cards.map(([word]) => word);
      assert.equal(new Set(words).size,words.length);
      assert.equal(stops.length,['easy','medium','hard'].indexOf(id));
      assert.ok(cards.every(([word,meaning]) => word.length === 4 && meaning));
      assert.ok(stops.every(({accepts}) => accepts.every(word => words.includes(word))));
      const path = [];
      while (!canFinish(route,path)) {
        const hint = nextHint(route,path);
        assert.ok(chainOptions(route,path).includes(hint));
        path.push(hint);
        assert.ok(path.length <= cards.length);
      }
      assert.equal(new Set(path).size,path.length);
      assert.equal(chainProgress(route,path),stops.length);
    }
  }
  assert.equal(nextHint(idiomRoutes.easy.routes[0],['意味深长','长驱直入']),null);
  const route = idiomRoutes.hard.routes[0];
  assert.equal(canFinish(route,['快人快语']),false);
  assert.equal(chainProgress(route,['万众一心','马到成功']),1);
  assert.deepEqual(chainOptions({start:'一本正经',cards:[['精益求精',''],['经久不息','']]},[]),['经久不息']);
});

test('九个生态站的食物网可接通，中断只沿失去来源的路径传递',() => {
  for (const {sites} of Object.values(foodWebLevels)) {
    assert.equal(sites.length,3);
    for (const site of sites) {
      const {nodes,remove,protect,double} = site;
      const all = nodes.flatMap(({id,foods}) => foods.map(food => [food,id]));
      for (const [from,to] of all) {
        assert.equal(linkIssue(site,[],from,to),null);
        assert.equal(linkIssue(site,[],to,from),'backward');
        assert.equal(linkIssue(site,all,from,to),'duplicate');
        assert.equal(linkIssue(site,[],from,from),'self');
      }
      assert.equal(checkWeb(site,[]).passed,false);
      assert.equal(checkWeb(site,all).passed,true);
      if (double) assert.equal(checkWeb(site,all.filter(([,to],i) => i !== all.findIndex(([,target]) => target === double))).passed,false);
      if (!remove) continue;
      const fed = traceFood(site,all,remove);
      const backup = all.find(([from,to]) => to === protect && fed.has(from));
      assert.ok(backup);
      assert.ok(!fed.has(remove));
      assert.ok(nodes.filter(node => node.foods.includes(remove)).every(node => !fed.has(node.id)));
      const partial = all.filter(edge => edge !== backup);
      assert.equal(checkWeb(site,partial).passed,true);
      assert.equal(checkWeb(site,partial,true).passed,false);
      assert.equal(checkWeb(site,all,true).passed,true);
    }
  }
});

test('节拍路线的拍点、偏早偏晚、休止与通过条件按时间判定',() => {
  for (const {charts} of Object.values(rhythmLevels)) {
    assert.equal(charts.length,3);
    for (const chart of charts) {
      const timings = schedule(chart), {notes,window,center,duration} = timings;
      assert.ok(notes.every((time,i) => time >= 0 && time < duration && (i === 0 || time - notes[i - 1] > 2 * window)));
      const performance = new RhythmTake(timings);
      assert.equal(performance.tap(-2 * window),'ignored');
      const delta = (window + center) / 2;
      notes.forEach((time,i) => {
        const drift = i === 1 ? -delta : i === 2 ? delta : 0;
        assert.equal(performance.tap(time + drift),i === 1 ? 'early' : i === 2 ? 'late' : 'center');
      });
      assert.equal(performance.result().loss,2);
      assert.equal(performance.result().passed,true);
      const extra = new RhythmTake(timings);
      notes.forEach(time => {
        assert.equal(extra.tap(time),'center');
        assert.equal(extra.tap(time + 1),'extra');
      });
      assert.equal(extra.result().passed,false);
      const missed = new RhythmTake(timings);
      assert.equal(missed.result().counts.miss,notes.length);
      assert.equal(missed.result().passed,false);
    }
  }
});

test('节拍暂停冻结录入时间，续拍的一拍准备时间不影响评分',() => {
  const timings = schedule(rhythmLevels.easy.charts[0]);
  const clock = new RhythmTransport(timings,100);
  clock.pause(200);
  assert.deepEqual(clock.phase(20000),{kind:'paused',elapsed:100 - timings.countIn});
  clock.resume(20000);
  assert.equal(clock.phase(20001).kind,'countIn');
  const playingAt = 20000 + timings.countIn;
  assert.ok(Math.abs(clock.phase(playingAt).elapsed - 100) < .001);
  clock.pause(playingAt);
  clock.resume(30000);
  assert.equal(clock.phase(30001).kind,'rejoin');
  assert.ok(Math.abs(clock.phase(30000 + timings.beatMs).elapsed - 100) < .001);
  assert.equal(clock.phase(30001 + timings.beatMs + timings.duration).kind,'done');
});

test('七巧板九幅图可拼成，分割线不是边界，旋转不能替代平行四边形翻面',() => {
  const areas = {large:16,medium:8,small:4,square:8,slant:8};
  for (const {rounds} of Object.values(tangramLevels)) {
    assert.equal(rounds.length,3);
    for (const {tiles} of rounds) {
      const target = silhouette(tiles), placed = new Set();
      assert.equal(target.size,tiles.reduce((sum,[shape]) => sum + areas[shape],0));
      for (const [shape,x,y,turn,flip] of tiles) {
        const pose = {x,y,turn,flip};
        assert.ok(vertices(shape,pose).every(point => point.every(n => n >= 0 && n <= boardSize)));
        const cells = tileCells(shape,pose);
        assert.equal(placementError(cells,target,placed),null);
        cells.forEach(cell => placed.add(cell));
        assert.equal(placementError(cells,target,placed),'overlap');
        assert.equal(placementError(tileCells(shape,{...pose,x:-2}),target,placed),'outside');
      }
    }
  }
  const {rounds:[square]} = tangramLevels.hard;
  assert.equal((traceSilhouette(silhouette(square.tiles)).match(/M/g) ?? []).length,16);
  const flipped = tileCells('slant',{x:0,y:0,flip:true});
  assert.ok([0,1,2,3].every(turn => tileCells('slant',{x:0,y:0,turn}).join() !== flipped.join()));
});

test('抄录检查精确比较大小写、空格和标点，并定位第一个错误',() => {
  assert.deepEqual(typingProgress('I ran.','I '),{prefix:2,error:false,done:false});
  assert.deepEqual(typingProgress('I ran.','I ran?'),{prefix:5,error:true,done:false});
  assert.deepEqual(typingProgress('I ran.','i ran.'),{prefix:0,error:true,done:false});
  assert.deepEqual(typingProgress('I ran.','I ran.'),{prefix:6,error:false,done:true});
});

test('元素档案柜的原子序数与化学符号一一配对，区分大小写',() => {
  const all = Object.values(elementLevels).flatMap(({boards}) => boards.flat());
  assert.equal(new Set(all.map(([number]) => number)).size,all.length);
  assert.equal(new Set(all.map(([,symbol]) => symbol)).size,all.length);
  for (const {boards} of Object.values(elementLevels)) for (const board of boards) {
    for (const [number,symbol] of board) {
      assert.ok(matchElement(number,symbol,board));
      assert.equal(matchElement(number,symbol.toLowerCase(),board),false);
      assert.equal(matchElement(number,board.find(([other]) => other !== number)[1],board),false);
    }
  }
});

test('拼写塔先标记准确位置，重复字母只能使用一次',() => {
  assert.deepEqual(spellMarks('apple','ppppp'),['miss','exact','exact','miss','miss']);
  assert.deepEqual(spellMarks('book','oooo'),['miss','exact','exact','miss']);
  assert.deepEqual(spellMarks('book','obok'),['near','near','exact','exact']);
  for (const [i,{words}] of Object.values(spellingLevels).entries()) {
    assert.equal(words.length,3);
    for (const [word] of words) assert.deepEqual(spellMarks(word,word),Array(i + 4).fill('exact'));
  }
});

test('杠杆实验三档每项只有一个平衡点，挑战累加两个左力矩',() => {
  assert.deepEqual(leverTorques([2,3,2,2],4),[8,8]);
  for (const {tasks} of Object.values(leverLevels)) {
    assert.equal(tasks.length,3);
    for (const task of tasks) {
      assert.equal([1,2,3,4].filter(slot => {
        const [left,right] = leverTorques(task,slot);
        return left === right;
      }).length,1);
    }
  }
});

test('时序档案馆三档各有三页，校对识别最早颠倒处及公元前数字的方向',() => {
  assert.equal(displayYear([221,'秦统一六国',true]),'公元前 221 年');
  assert.equal(firstInversion([[221,'甲',true],[1046,'乙',true],[960,'丙']]),1);
  assert.equal(firstInversion([[1046,'乙',true],[221,'甲',true],[960,'丙']]),-1);
  for (const {rounds} of Object.values(timelineLevels)) {
    assert.equal(rounds.length,3);
    for (const round of rounds) {
      assert.ok(firstInversion(round) > 0);
      const chronology = round.map(([year,,bce]) => bce ? -year : year);
      assert.equal(new Set(chronology).size,round.length);
      assert.equal(firstInversion(round.toSorted(([a,,aBce],[b,,bBce]) => (aBce ? -a : a) - (bBce ? -b : b))),-1);
    }
  }
});

test('逐格拨针跨过整点时向前进位或向后借位',() => {
  for (const [hour,minute,step,expected] of [
    [12,59,1,[1,0]],[1,0,-1,[12,59]],[11,59,1,[12,0]],[12,0,-1,[11,59]],
    [9,58,1,[9,59]],[9,1,-1,[9,0]],[12,20,60,[1,20]],[1,20,-60,[12,20]],
  ]) {
    const result = shiftTime(hour,minute,step);
    assert.deepEqual([result.hour,result.minute],expected);
  }
});

test('练习计时不计入暂停和确认重开的时间，重开后重新计时',() => {
  let now = 0;
  const clock = practiceClock(() => now);
  now = 800;
  clock.pause(true);
  now = 5000;
  clock.pause(true);
  assert.equal(clock.seconds(),1);
  clock.pause(false);
  now = 5201;
  assert.equal(clock.seconds(),2);
  clock.reset();
  assert.equal(clock.seconds(),1);
});

test('经纬领航路线正确跨越赤道或本初子午线，落点位于该档经纬网',() => {
  assert.deepEqual(geoLevels.easy.tasks.map(destination),[[30,60],[-30,-30],[0,90]]);
  assert.deepEqual(geoLevels.medium.tasks.map(destination),[[30,30],[60,-60],[-30,0]]);
  assert.deepEqual(geoLevels.hard.tasks.map(destination),[[40,60],[-40,-60],[0,80]]);
  assert.equal(latLabel(0),'赤道 0°');
  assert.equal(lonLabel(-60),'西经 60°');
  for (const {tasks,step} of Object.values(geoLevels)) {
    const {lats,lons} = coordinates(step);
    for (const task of tasks) {
      for (const [lat,lon] of [destination(task),...(task.start ? [task.start] : [])]) {
        assert.ok(lats.includes(lat));
        assert.ok(lons.includes(lon));
      }
    }
  }
});

test('钟楼跨小时和十二点折返，时针随分钟移动且表盘从顶部顺时针读数',() => {
  assert.deepEqual(clockLevels.hard.orders.map(targetTime),[{hour:5,minute:6},{hour:12,minute:13},{hour:1,minute:12}]);
  assert.deepEqual(targetTime({hour:12,minute:0}),{hour:12,minute:0});
  assert.equal(hourAngle(9,30),285);
  assert.equal(hourAngle(12,30),15);
  assert.deepEqual([[0,-1],[1,0],[0,1],[-1,0]].map(([x,y]) => dialValue(x,y,60)),[0,15,30,45]);
  assert.equal(dialValue(-1,-1,12),11);
});

test('数织以连续格数作为线索，三档题目各有唯一解',() => {
  assert.deepEqual(runs('##x###.#'),[2,3,1]);
  assert.deepEqual(runs('xx..'),[0]);
  for (const [id,{pattern}] of Object.entries(nonogramLevels)) {
    const expected = clues(pattern), size = pattern.length;
    assert.ok(matches(pattern.map(row => row.replaceAll('.','x')),expected),id);
    assert.equal(matches(pattern.map(row => row.replaceAll('#','.')),expected),false,id);
    const lines = Array.from({length:2 ** size},(_,n) => n.toString(2).padStart(size,'0').replaceAll('1','#').replaceAll('0','.'));
    const options = nums => lines.filter(line => runs(line).join() === nums.join());
    const rows = expected.rows.map(options);
    const count = (row,columns) => row === size ? 1 : rows[row].reduce((sum,line) => {
      const next = columns.map((choices,column) => choices.filter(choice => choice[row] === line[column]));
      return sum + (next.every(choices => choices.length) ? count(row + 1,next) : 0);
    },0);
    assert.equal(count(0,expected.columns.map(options)),1,id);
  }
});

test('零钱小铺每单都有库存内的找零方案，不足、超额和超库存均不能提交',() => {
  const feasible = (order,i = 0,pieces = []) => i === denominations.length ? checkChange(order,pieces) === 'exact' :
    Array.from({length:(order.stock[i] ?? 0) + 1},(_,count) => count).some(count => feasible(order,i + 1,[...pieces,count]));
  for (const {orders} of Object.values(marketLevels)) for (const order of orders) assert.ok(feasible(order),order.name);
  const {orders:[order]} = marketLevels.easy;
  assert.equal(checkChange(order,[0,0,1,0,0,0,0]),'exact');
  assert.equal(checkChange(order,[0,0,0,1,0,0,0]),'short');
  assert.equal(checkChange(order,[0,0,1,1,0,0,0]),'over');
  assert.equal(checkChange(order,[0,0,2,0,0,0,0]),'stock');
  assert.equal(totalChange([0,0,0,1,1,1,1]),180);
});

test('最少张枚数考虑库存，且不能复用同一枚零钱',() => {
  assert.deepEqual(marketLevels.medium.orders.map(minimumPieces),[2,5,4]);
  assert.deepEqual(marketLevels.hard.orders.map(minimumPieces),[4,3,3]);
  assert.equal(minimumPieces({paid:40,price:0,stock:[0,0,0,0,0,1,1]}),Infinity);
});

test('电路必须经双向对接的导线和灯泡返回电池，断开的开关阻止导通',() => {
  for (const [id,{board}] of Object.entries(circuitLevels)) {
    const start = initialCircuit(board);
    const solution = start.map(() => 0);
    assert.equal(readCircuit(board,start,true).lit,false,id);
    const {lit,active} = readCircuit(board,solution,true);
    assert.equal(lit,true,id);
    assert.equal(active.size,board.flat().filter(tile => tile && (id !== 'hard' || tile !== board[1][2])).length);
    assert.equal(readCircuit(board,solution,false).lit,id === 'easy');
  }
  const {board} = circuitLevels.easy;
  assert.deepEqual(readCircuit(board,initialCircuit(board),true).breakAt,{index:0,port:1});
  assert.deepEqual(readCircuit(circuitLevels.medium.board,Array(12).fill(0),false).breakAt,{index:2,port:3});
  assert.equal(readCircuit(board.map(row => [...row]).map((row,i) => i === 1 ? [row[0],null,row[2]] : row),[0,0,0,0,0,0],true).lit,false);
});

test('星环纪事从已点亮的信标开启，首次击败守卫解锁下一章，委托每天可领一次',async () => {
  const day = '2026-12-5', nextDay = '2026-12-6';
  const baseline = createAtlas();
  assert.equal(chapterOpen(baseline,0,1,'math'),false);
  const atlas = logMission(recordExpedition(baseline,{grade:1,subject:'math',difficulty:'scout',correct:4,day}),day,'survey');
  assert.equal(chapterOpen(atlas,0,1,'math'),true);
  assert.equal(chapterOpen(atlas,1,1,'math'),false);
  assert.equal(claimMission(atlas,day),atlas);
  const {items} = await loadCurriculum(1,'math');
  const voyage = new Expedition(items,'scout',() => .6,atlas,chapters[0]);
  const correct = () => voyage.answer(voyage.round.question.answer);
  correct();
  assert.equal(voyage.guardian.hp,4);
  voyage.advance();
  voyage.guardian.stance = 'guard';
  correct();
  assert.equal(voyage.guardian.hull,7);
  assert.equal(voyage.guardian.charged,true);
  voyage.advance();
  voyage.guardian.stance = 'strike';
  correct();
  assert.equal(voyage.won,true);
  assert.equal(voyage.round.done,false);
  const cleared = clearChapter(atlas,0,day);
  assert.equal(chapterOpen(cleared,1,1,'math'),true);
  assert.equal(clearChapter(cleared,0,day).crystals,cleared.crystals);
  const claimed = claimMission(cleared,day);
  assert.equal(claimed.crystals,cleared.crystals + 3);
  assert.equal(claimMission(claimed,day),claimed);
  assert.equal(missionFor(claimed,nextDay).claimed,false);
  assert.equal(claimMission(claimed,nextDay),claimed);
  const failed = new Expedition(items,'scout',() => .6,atlas,chapters[2]);
  for (let i = 0; i < 4; i++) {
    failed.answer((failed.round.question.answer + 1) % 4);
    failed.advance();
  }
  assert.equal(failed.guardian.hull,0);
  assert.equal(failed.finished,true);
  assert.equal(failed.won,false);
});

test('积木机器人按顺序运行，转向不移动，重复前进仍检查每格',() => {
  const f = 'forward', l = 'left', r = 'right', twice = 'repeat';
  assert.equal(runRobot(robotLevels.easy,[f,f,f,f]).status,'success');
  const medium = runRobot(robotLevels.medium,[f,f,r,f,f,l,f,f]);
  assert.equal(medium.status,'success');
  assert.deepEqual(medium.steps.slice(2,4),[{x:3,y:1,facing:1},{x:3,y:1,facing:2}]);
  assert.equal(runRobot(robotLevels.hard,[twice,f,r,twice,l,twice,r,f]).status,'success');
  assert.equal(runRobot(robotLevels.hard,[twice,twice]).status,'wall');
  assert.deepEqual(runRobot(robotLevels.hard,[twice,twice]).blocked,{index:1,x:5,y:1});
  assert.equal(runRobot(robotLevels.easy,[twice]).status,'invalid');
  assert.equal(runRobot(robotLevels.easy,[f]).status,'short');
});

test('24 点难度与题库匹配，包括必须经过分数的题',() => {
  for (const [level,{puzzles}] of Object.entries(twentyFourLevels)) {
    for (const puzzle of puzzles) {
      assert.ok(solve24(puzzle,level),puzzle.join(','));
      if (level !== 'easy') assert.equal(solve24(puzzle,level === 'hard' ? 'medium' : 'easy'),null);
    }
  }
  assert.equal(solve24([1,1,1,1]),null);
});

test('24 点精确处理分数、撤销、禁止除零和同牌重复使用',() => {
  const round = new TwentyFourRound([3,3,8,8]);
  assert.equal(round.play(0,'+',0),null);
  assert.deepEqual(round.play(2,'÷',0),{n:8,d:3,text:'(8 ÷ 3)'});
  assert.deepEqual(round.play(0,'−',2),{n:1,d:3,text:'(3 − (8 ÷ 3))'});
  assert.equal(round.solved,false);
  assert.equal(round.play(0,'÷',1).n,24);
  assert.equal(round.solved,true);
  round.undo();
  assert.equal(round.solved,false);
  const zero = new TwentyFourRound([1,1,3,4]);
  zero.play(0,'−',1);
  assert.equal(zero.play(0,'÷',2),null);
  assert.equal(zero.cards.length,3);
});

test('学习游戏只保存各难度更快的成绩',() => {
  assert.equal(getLearningBest('24','easy'),null);
  assert.equal(recordLearningBest('24','easy',17),true);
  assert.equal(recordLearningBest('24','easy',21),false);
  assert.equal(recordLearningBest('24','easy',0),false);
  assert.equal(recordLearningBest('24','easy',12),true);
  assert.equal(getLearningBest('24','easy'),12);
  assert.equal(getLearningBest('24','medium'),null);
  assert.equal(getLearningBest('pizza','easy'),null);
});

test('分数披萨三档订单按等分、等值转换和同分母加减计算',() => {
  assert.deepEqual(pizzaLevels.easy.orders.map(requiredSlices),[1,2,3,3,5]);
  assert.deepEqual(pizzaLevels.medium.orders.map(requiredSlices),[3,6,6,4,10]);
  assert.deepEqual(pizzaLevels.hard.orders.map(requiredSlices),[7,5,7,7,9]);
  for (const {orders} of Object.values(pizzaLevels)) for (const order of orders) {
    const count = requiredSlices(order);
    assert.ok(Number.isInteger(count) && count > 0 && count < order[2]);
  }
});

test('星图覆盖全部年级，只有达标远征可点亮信标并解锁跨学科建设',() => {
  assert.deepEqual(regions.flatMap(region => region.grades),Object.keys(gradeSubjects).map(Number));
  const initial = createAtlas();
  const expedition = {grade:2,subject:'math',difficulty:'scout',day:'2026-12-5',previousDay:'2026-12-4'};
  assert.equal(recordExpedition(initial,{...expedition,correct:2}),initial);
  assert.equal(recordExpedition(initial,{...expedition,subject:'physics',correct:4}),initial);
  let atlas = recordExpedition(initial,{...expedition,correct:4});
  assert.equal(atlas.crystals,6);
  assert.equal(litSubjects(atlas,2),1);
  atlas = buildFacility(atlas,2);
  assert.equal(atlas.camps[2],1);
  atlas = recordExpedition(atlas,{...expedition,difficulty:'summit',correct:8});
  assert.equal(rank(atlas),2);
  assert.equal(buildFacility(atlas,2),atlas);
  atlas = recordExpedition(atlas,{...expedition,subject:'chinese',correct:3,day:'2026-12-6',previousDay:'2026-12-5'});
  assert.equal(atlas.daily.streak,2);
  atlas = buildFacility(atlas,2);
  assert.equal(atlas.camps[2],2);
  assert.equal(litSubjects(atlas,1),0);
  atlas = recordExpedition(atlas,{...expedition,correct:4,day:'2026-12-8',previousDay:'2026-12-7'});
  assert.equal(atlas.daily.streak,1);
  assert.equal(atlas.beacons['2.math'].difficulty,3);
});

test('一次远征使用所选学科的不同题目，结算前不能判胜',async () => {
  const {items} = await loadCurriculum(1,'math');
  const voyage = new Expedition(items,'scout',() => .6);
  const seen = new Set();
  for (let turn = 0; turn < 4; turn++) {
    assert.equal(voyage.won,false);
    const {word,answer} = voyage.round.question;
    assert.ok(items.includes(word));
    assert.equal(seen.has(word),false);
    seen.add(word);
    voyage.round.answer(answer);
    assert.equal(voyage.round.answer(answer),undefined);
    voyage.round.advance();
  }
  assert.equal(voyage.correct,4);
  assert.equal(voyage.won,true);
});

test('营地补给每玩法每天一次，领取后不会重复兑换',() => {
  const before = atlasSupplies(), atlas = {...createAtlas(),claimedSupplies:before};
  assert.equal(fundAtlas('arena.fish','2026-12-5'),true);
  assert.equal(fundAtlas('arena.fish','2026-12-5'),false);
  assert.equal(fundAtlas('learning.pizza','2026-12-5'),true);
  assert.equal(fundAtlas('arena.fish','2026-12-6'),true);
  assert.equal(pendingSupplies(atlas,atlasSupplies()),3);
  const supplied = claimSupplies(atlas,atlasSupplies());
  assert.equal(supplied.crystals,3);
  assert.equal(claimSupplies(supplied,atlasSupplies()),supplied);
});

test('远征行囊按营地解锁，伙伴和棱镜可以拦截不同的错误答案',async () => {
  const initial = {...createAtlas(),crystals:20};
  assert.equal(equipOutfit(initial,'instrument','prism',1),initial);
  assert.equal(equipOutfit(initial,'companion','nonexistent',3),initial);
  let atlas = equipOutfit(initial,'companion','firefly',1);
  atlas = equipOutfit(atlas,'instrument','prism',2);
  assert.equal(atlas.crystals,9);
  atlas = equipOutfit(atlas,'companion','',2);
  assert.equal(activeOutfit(atlas,'companion'),'');
  atlas = equipOutfit(atlas,'companion','firefly',2);
  assert.equal(atlas.crystals,9);
  const {items} = await loadCurriculum(1,'math');
  const voyage = new Expedition(items,'scout',() => .6,atlas);
  const {answer,options} = voyage.round.question;
  const wrong = options.findIndex((_,i) => i !== answer);
  assert.equal(voyage.answer(wrong),true);
  assert.equal(voyage.round.feedback,null);
  assert.equal(voyage.usePrism(),true);
  assert.equal(voyage.blocked.size,2);
  assert.equal(voyage.usePrism(),false);
  assert.equal(voyage.answer(wrong),false);
  assert.equal(voyage.answer(answer),true);
  assert.equal(voyage.correct,1);
  voyage.advance();
  assert.equal(voyage.blocked.size,0);
  const nextWrong = voyage.round.question.options.findIndex((_,i) => i !== voyage.round.question.answer);
  assert.equal(voyage.answer(nextWrong),true);
  assert.equal(voyage.round.feedback.correct,false);
});

import {Battle} from './engine.js';

export const games = {
  arena:{name:'擂台对战',icon:'⚔️',rule:'连击、护盾与必杀技'},
  jump:{name:'跳一跳',icon:'🐸',rule:'选短跳或冲刺再答题。莲台补命，裂台冲刺落地也掉命。先到第 12 步获胜。'},
  dig:{name:'挖宝藏',icon:'',rule:'数字只数上下左右的宝石。选地块，答对才挖；找齐三颗或 75 秒到时按宝石数结算。'},
  tug:{name:'拔河',icon:'🪢',rule:'稳拉一格；猛拉花体力拉两格；扎稳可回体力并抵消一格。先拉到五格获胜。'},
  mole:{name:'打地鼠',icon:'🐹',rule:'敲中正确地鼠得一分；等到「冒头」时击中得两分（默认 45 秒）。'},
  race:{name:'赛车',icon:'🏎️',rule:'选挡位再答题：弯道漂移补氮气，直道用氮气冲刺。先到终点获胜。'},
  shoot:{name:'飞机射击',icon:'✈️',rule:'单发答对击落一架并回弹；轻型机用连射，装甲机用穿甲。先击落六架。'},
  maze:{name:'迷宫寻路',icon:'🧭',rule:'方向每题打乱，答对才前进；岔口可选补给或地图'},
  stack:{name:'叠高塔',icon:'🧱',rule:'选好落点再答题，方块重心落在下层内才站稳；叠满八层获胜'},
  fish:{name:'钓鱼',icon:'🎣',rule:'浅钓每题一条；深水先钩鱼，线紧要放线，线松要收竿。成功算三条，失误脱钩。先到五条。'},
  blitz:{name:'限时快问快答',icon:'⚡',rule:'在局时内每答对一题得一分（默认 30 秒）'},
  match:{name:'答题连连看',icon:'🧩',rule:'可先挑任意未消除的题卡，再找答案配对；消完两组获胜。'},
  board:{name:'大富翁棋盘',icon:'🎲',rule:'答对再掷骰；补给格多走一步，岔口可选稳路或快线'},
  balloon:{name:'气球爆破',icon:'🎈',rule:'稳爆立刻得分；攒串多一点但暂不计分，下一题稳爆才入账，答错整串清零。'},
  snake:{name:'答题贪吃蛇',icon:'🐍',rule:'先选安全方向再答题；碰墙、碰身体或吃错，缩短一节'},
  runner:{name:'跑酷闯关',icon:'🏃',rule:'稳跑回体力；高栏跳跃、低门滑铲可冲三格；失误最多退到检查点。'},
  defense:{name:'答题塔防',icon:'🏰',rule:'答对分配资源造塔或修城墙；错答先损塔，挡住五波获胜'},
};
export const warmupRules = {timePerQuestion:0,questionLimit:5,roundSeconds:20,speakInBattle:false};
export const scoreRoundSeconds = {mole:45,blitz:30,balloon:30};
export const jumpPlatform = step => step === 12 ? 'finish' : [3,8,11].includes(step) ? 'bonus' :
  [2,6,10].includes(step) ? 'cracked' : 'solid';

export const mazeRoute = [[0,0],[1,0],[1,1],[2,1],[3,1],[3,2],[2,2],[2,3],[3,3]];
export const mazeBranch = [2,0];
const snakeRoute = [0,1,2,3,7,11,15,14,13,12,8,4];
export const snakeDirections = {up:[0,-1],right:[1,0],down:[0,1],left:[-1,0]};
export const boardRoute = [[0,0],[1,0],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3],[4,4],
  [3,4],[2,4],[1,4],[0,4],[0,3],[0,2],[0,1]];
const mazeDirections = ['↑ 上','→ 右','↓ 下','← 左'];
const digAdjacent = (a,b) => Math.abs(a % 4 - b % 4) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) === 1;
export const boardEffect = step => step === 5 || step === 10 ? 1 : 0;

const shuffle = (n,rng) => {
  const cells = Array.from({length:n},(_,i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i],cells[j]] = [cells[j],cells[i]];
  }
  return cells;
};

export class SideGame extends Battle {
  constructor(words,config,bot,mode,rng = Math.random) {
    if (!Object.hasOwn(games,mode) || mode === 'arena') throw new Error('未知游戏');
    super(words,{...config,...(mode === 'dig' ? {retryWrong:false} : {}),mathFormat:'choice',shields:0},bot,rng);
    this.mode = mode;
    this.target = {jump:12,dig:3,tug:5,race:100,shoot:6,maze:mazeRoute.length - 1,stack:8,fish:5,
      match:2,board:boardRoute.length - 1,snake:6,runner:12,defense:5}[mode] ?? 0;
    const seconds = scoreRoundSeconds[mode];
    this.duration = mode === 'dig' ? 75000 : seconds ? (this.config.roundSeconds || seconds) * 1000 : 0;
    this.state = [0,1].map(() => ({progress:0,lives:3,opened:[]}));
    if (mode === 'race') for (const state of this.state) Object.assign(state,{nitro:1,gear:'steady'});
    if (mode === 'snake') for (const state of this.state) Object.assign(state,{head:0,body:[0]});
    if (mode === 'tug') for (const state of this.state) Object.assign(state,{stamina:2,guard:false,tugChoice:'pull'});
    if (mode === 'fish') for (const state of this.state) Object.assign(state,{line:'free',fishChoice:'shallow'});
    if (mode === 'runner') for (const state of this.state) Object.assign(state,{checkpoint:0,stamina:2,runChoice:'steady'});
    if (mode === 'defense') for (const state of this.state) Object.assign(state,{towers:0,clears:0});
    if (mode === 'dig') for (const [side,state] of this.state.entries()) {
      let gems = shuffle(12,rng).slice(0,3);
      if (side && gems.every(cell => this.state[0].gems.has(cell))) gems = gems.map(cell => (cell + 1) % 12);
      state.gems = new Set(gems);
      state.order = shuffle(12,rng);
      const ground = state.order.filter(cell => !state.gems.has(cell));
      const positive = ground.find(cell => this.digClue(side,cell) > 0);
      state.surveyed = [positive,ground.find(cell => this.digClue(side,cell) === 0) ?? ground.find(cell => cell !== positive)];
    }
    if (mode === 'stack') for (const state of this.state) state.blocks = [];
    if (mode === 'shoot') for (const state of this.state) Object.assign(state,{ammo:2,shot:'single'});
    if (mode === 'balloon') for (const state of this.state) Object.assign(state,{pending:0,pop:'bank'});
    this.pull = 0;
  }
  remaining(now) {
    if (this.status === 'paused') now = this.pausedAt;
    return Math.max(0,this.duration - (now - this.started - this.pausedTotal));
  }
  tick(now) {
    if (this.duration && this.status === 'fighting' && !this.remaining(now)) {
      this.now = this.started + this.pausedTotal + this.duration;
      this.finishByScore();
      return [{type:'timeup',side:0}];
    }
    return super.tick(now);
  }
  answer(side,choice,now) {
    if (this.duration && this.status === 'fighting' && !this.remaining(now)) return this.tick(now)[0];
    return super.answer(side,choice,now);
  }
  nextQuestion(side) {
    if (this.mode === 'maze') {
      const question = super.nextQuestion(side);
      const directions = shuffle(mazeDirections.length,this.rng).map(i => mazeDirections[i]);
      if (this.state[side].progress === 2 && this.state[side].mazeRoute === 'map') {
        const wrong = directions.findIndex((_,i) => i !== question.answer);
        return {...question,directions,available:directions.flatMap((_,i) => i === wrong ? [] : [i])};
      }
      return {...question,directions};
    }
    if (this.mode !== 'match') return super.nextQuestion(side);
    const state = this.state[side];
    if (!state.pairs || state.matchedPairs.size === state.pairs.length) {
      const pairs = [];
      const prompts = new Set(), answers = new Set();
      for (let attempt = 0; attempt < 12 && pairs.length < 4; attempt++) {
        const question = super.nextQuestion(side);
        const answer = question.options[question.answer];
        const image = question.optionImages?.[question.answer];
        const promptKey = question.promptImage?.id ?? question.prompt;
        const answerKey = image?.id ?? answer;
        if (prompts.has(promptKey) || answers.has(answerKey)) continue;
        prompts.add(promptKey);
        answers.add(answerKey);
        pairs.push({...question,label:answer,image});
      }
      state.pairs = pairs;
      state.pairOrder = shuffle(pairs.length,this.rng);
      state.pairIndex = 0;
      state.matchedPairs = new Set();
    }
    return this.pairQuestion(side);
  }
  pairQuestion(side) {
    const {pairs,pairOrder,pairIndex,matchedPairs} = this.state[side];
    return {...pairs[pairIndex],options:pairOrder.map(i => pairs[i].label),optionImages:pairOrder.map(i => pairs[i].image),
      answer:pairOrder.indexOf(pairIndex),available:pairOrder.flatMap((i,j) => matchedPairs.has(i) ? [] : [j])};
  }
  selectPair(side,index) {
    const player = this.players[side], state = this.state[side];
    if (this.mode !== 'match' || this.status !== 'fighting' || player.phase !== 'answering' ||
        side === 1 && this.bot || !state.pairs[index] || state.matchedPairs.has(index)) return;
    state.pairIndex = index;
    player.question = this.pairQuestion(side);
  }
  nextStride(side,combo = this.players[side].combo) {
    return this.racePlan(side,this.state[side].gear,combo).advance;
  }
  racePlan(side,gear = this.state[side].gear,combo = this.players[side].combo) {
    const {progress,nitro} = this.state[side];
    const curve = progress % 40 >= 20;
    const drift = gear === 'drift';
    const boost = gear === 'boost' && nitro > 0;
    const adjustment = drift ? (curve ? 4 : -4) : boost ? (curve ? -4 : 12) : 0;
    const advance = Math.min(this.target - progress,10 + 2 * Math.min(combo,5) + adjustment);
    return {curve,drift,boost,advance};
  }
  jumpPlan(side,choice = this.state[side].jumpChoice ?? 'short') {
    const {progress} = this.state[side];
    const steps = Math.min(this.target - progress,choice === 'short' ? 1 : jumpPlatform(progress + 3) === 'bonus' ? 3 : 2);
    const platform = jumpPlatform(progress + steps);
    return {steps,platform,miss:choice === 'long' ? 2 : 1,landingCost:choice === 'long' && platform === 'cracked' ? 1 : 0};
  }
  selectJump(side,choice) {
    if (this.mode !== 'jump' || this.status !== 'fighting' || this.players[side].phase !== 'answering' ||
        (side === 1 && this.bot) || !['short','long'].includes(choice)) return;
    this.state[side].jumpChoice = choice;
  }
  deal(side,now) {
    super.deal(side,now);
    const automated = side === 1 && this.bot;
    this.targetResources(side,automated);
    if (this.mode === 'mole' && automated && this.bot.accuracy >= .8 && !this.moleSurfaced(side,this.botAnswerAt)) {
      const delay = this.botAnswerAt - now;
      const beat = delay % 3000;
      const next = now + delay - beat + (beat < 900 ? 900 : 3900);
      const player = this.players[side];
      if ((!player.limitMs || next < now + player.limitMs) && next < this.started + this.pausedTotal + this.duration) {
        this.botAnswerAt = next;
      }
    }
    if (this.mode === 'dig' && side === 1 && this.bot) this.state[side].digChoice = this.digBotTarget(side);
    const computer = side === 1 && this.bot;
    if (this.mode === 'tug') {
      const state = this.state[side];
      state.tugChoice = computer ? state.stamina && (this.pull >= 3 || this.bot.accuracy >= .75) ? 'power' :
        !state.stamina && this.pull < 3 ? 'brace' : 'pull' : 'pull';
    }
    if (this.mode === 'fish') {
      const state = this.state[side];
      state.fishChoice = state.line !== 'free' ? computer ? state.line === 'tight' ? 'slack' : 'reel' : null :
        computer && this.bot.accuracy >= .8 && state.progress <= 2 ? 'deep' : 'shallow';
    }
    if (this.mode === 'runner') {
      const state = this.state[side];
      state.runChoice = computer && state.stamina && this.bot.accuracy >= .6 ? this.runnerObstacle(side) : 'steady';
    }
    if (this.mode === 'race') {
      const state = this.state[side];
      const {curve} = this.racePlan(side,'steady');
      state.gear = side === 1 && this.bot ? curve ? 'drift' :
        state.nitro && (this.bot.accuracy >= .7 || state.progress + 22 >= this.target) ? 'boost' : 'steady' : 'steady';
    }
    if (this.mode !== 'jump') return;
    const state = this.state[side];
    state.jumpChoice = 'short';
    if (side !== 1 || !this.bot) return;
    const {steps,platform,landingCost} = this.jumpPlan(side,'long');
    const trailing = state.progress < this.state[0].progress;
    if (steps > 1 && state.lives > landingCost && (platform === 'finish' ||
        (!landingCost && (state.lives >= 2 || platform === 'bonus') &&
          this.bot.accuracy >= (trailing || platform === 'bonus' ? .5 : .75)))) state.jumpChoice = 'long';
  }
  digClue(side,index) {
    return [...this.state[side].gems].filter(cell => digAdjacent(index,cell)).length;
  }
  digTarget(side) {
    const {opened,order,digChoice,surveyed} = this.state[side];
    return digChoice ?? surveyed.find(cell => !opened.includes(cell)) ?? order.find(cell => !opened.includes(cell));
  }
  digBotTarget(side) {
    const {opened,order,gems,surveyed} = this.state[side];
    const found = opened.filter(cell => gems.has(cell));
    const clues = [...new Set([...opened,...surveyed])].filter(cell => !found.includes(cell));
    const candidates = order.filter(cell => !clues.includes(cell) && !found.includes(cell));
    if (!candidates.length) return this.digTarget(side);
    const known = clues.map(cell => [cell,this.digClue(side,cell)]);
    const counts = new Map(candidates.map(cell => [cell,0]));
    const enumerate = (index,picks) => {
      if (picks.length === this.target) {
        if (known.every(([cell,count]) => picks.filter(pick => digAdjacent(cell,pick)).length === count)) {
          for (const pick of picks) if (counts.has(pick)) counts.set(pick,counts.get(pick) + 1);
        }
        return;
      }
      for (let i = index; i <= candidates.length - (this.target - picks.length); i++) enumerate(i + 1,[...picks,candidates[i]]);
    };
    enumerate(0,found);
    const ranked = candidates.filter(cell => counts.get(cell) > 0).sort((a,b) => counts.get(b) - counts.get(a));
    return ranked[Math.floor(this.rng() * Math.min(ranked.length,this.bot.accuracy >= .8 ? 1 : this.bot.accuracy >= .6 ? 2 : 3))] ??
      this.digTarget(side);
  }
  selectDig(side,cell) {
    if (this.mode !== 'dig' || this.status !== 'fighting' || this.players[side].phase !== 'answering' ||
        !this.state[side].order.includes(cell) || this.state[side].opened.includes(cell)) return;
    this.state[side].digChoice = cell;
  }
  stackPreview(side) {
    const {blocks,stackChoice} = this.state[side];
    const base = blocks.at(-1) ?? {position:0,width:3};
    const position = stackChoice ?? base.position;
    const width = blocks.length % 2 === 0 ? 3 : 1;
    return {position,width,stable:Math.abs(position - base.position) < base.width / 2};
  }
  selectStack(side,position) {
    if (this.mode !== 'stack' || this.status !== 'fighting' || this.players[side].phase !== 'answering' ||
        ![-1,0,1].includes(position)) return;
    this.state[side].stackChoice = position;
  }
  forkOptions(side) {
    const state = this.state[side];
    if (this.mode === 'maze' && state.progress === 1) return ['supply','map'];
    if (this.mode === 'board' && state.progress >= 4 && state.progress < this.target && !state.boardForkUsed) return ['steady','fast'];
    return [];
  }
  selectFork(side,choice) {
    if (this.status !== 'fighting' || this.players[side].phase !== 'answering' || !this.forkOptions(side).includes(choice)) return;
    this.state[side].forkChoice = choice;
  }
  snakeMoves(side) {
    const {head,body} = this.state[side], x = head % 4, y = Math.floor(head / 4);
    return Object.entries(snakeDirections).map(([direction,[dx,dy]]) => {
      const col = x + dx, row = y + dy, cell = row * 4 + col;
      const hazard = col < 0 || row < 0 || col > 3 || row > 3 ? '碰墙' : body.includes(cell) ? '碰到身体' : '';
      return {direction,cell,hazard};
    });
  }
  moleSurfaced(side,now = this.now) {
    const beat = (now - this.players[side].started) % 3000;
    return beat >= 900 && beat < 2100;
  }
  flightTarget(side) {
    return this.state[side].progress % 3 === 1 ? 'armor' : 'light';
  }
  targetResources(side,computer) {
    const state = this.state[side];
    if (this.mode === 'shoot') state.shot = computer && state.ammo >= 2 && this.bot.accuracy >= .7 ?
      this.flightTarget(side) === 'armor' ? 'pierce' : 'burst' : 'single';
    if (this.mode === 'balloon') state.pop = computer && this.bot.accuracy >= .8 &&
      !state.pending && this.remaining(this.now) > 6000 ? 'chain' : 'bank';
  }
  snakeMove(side,moves = this.snakeMoves(side)) {
    const {head,snakeChoice} = this.state[side];
    if (snakeChoice) return moves.find(move => move.direction === snakeChoice);
    const next = snakeRoute[(snakeRoute.indexOf(head) + 1) % snakeRoute.length];
    return moves.find(move => !move.hazard && move.cell === next) ?? moves.find(move => !move.hazard) ?? moves[0];
  }
  selectResource(side,choice) {
    if (this.status !== 'fighting' || this.players[side].phase !== 'answering') return;
    const state = this.state[side];
    if (side !== 1 || !this.bot) {
      if (this.mode === 'tug' && (choice === 'pull' || choice === 'brace' || choice === 'power' && state.stamina)) state.tugChoice = choice;
      if (this.mode === 'fish' && this.fishOptions(side).includes(choice)) state.fishChoice = choice;
      if (this.mode === 'runner' && (choice === 'steady' || state.stamina && ['leap','slide'].includes(choice))) state.runChoice = choice;
    }
    if (this.mode === 'race' && (side !== 1 || !this.bot) &&
        (choice === 'steady' || choice === 'drift' || choice === 'boost' && state.nitro)) state.gear = choice;
    if (this.mode === 'snake' && Object.hasOwn(snakeDirections,choice)) state.snakeChoice = choice;
    if (this.mode === 'defense' && (choice === 'tower' || (choice === 'repair' && state.lives < 3))) state.defenseChoice = choice;
    if (side !== 1 || !this.bot) {
      if (this.mode === 'shoot' && (choice === 'single' || state.ammo >= 2 && ['burst','pierce'].includes(choice))) state.shot = choice;
      if (this.mode === 'balloon' && (choice === 'bank' || choice === 'chain')) state.pop = choice;
    }
  }
  fishOptions(side) {
    return this.state[side].line === 'free' ? ['shallow','deep'] : ['slack','reel'];
  }
  runnerObstacle(side) {
    return this.state[side].progress % 4 < 2 ? 'leap' : 'slide';
  }
  moveRope(side,amount) {
    this.pull = Math.max(-this.target,Math.min(this.target,this.pull + (side === 0 ? -amount : amount)));
    if (this.pull) {
      const leader = this.pull < 0 ? 0 : 1;
      this.tugReversal = this.tugLeader != null && this.tugLeader !== leader;
      this.tugLeader = leader;
    } else this.tugReversal = false;
    if (Math.abs(this.pull) === this.target) this.finish(this.pull < 0 ? 0 : 1);
  }
  onCorrect(side) {
    const state = this.state[side], combo = this.players[side].combo;
    if (this.mode === 'race') {
      const {curve,drift,boost,advance} = this.racePlan(side,state.gear,combo - 1);
      state.progress += advance;
      if (boost) state.nitro--;
      if (drift && curve) state.nitro = Math.min(2,state.nitro + 1);
      state.raceMove = (drift ? curve ? '漂移补氮' : '直道漂移减速' :
        boost ? curve ? '弯道冲刺打滑' : '氮气冲刺' : '正常加速') + ' · +' + advance + '%';
    }
    if (this.mode === 'jump') {
      const {steps,platform,landingCost} = this.jumpPlan(side);
      const bonus = platform === 'bonus' && state.lives < 3 ? 1 : 0;
      state.progress += steps;
      state.lives += bonus - landingCost;
      state.jumpFeedback = '跳了 ' + steps + ' 步' + (bonus ? ' · 莲台补 1 命' :
        landingCost ? ' · 裂台碎裂，失去 1 命' : '');
      if (!state.lives) this.finish(1 - side);
    }
    if (this.mode === 'dig') {
      const index = this.digTarget(side);
      state.opened.push(index);
      state.digChoice = null;
      if (state.gems.has(index)) state.progress++;
    }
    if (this.mode === 'stack') {
      const block = this.stackPreview(side);
      state.stackStable = block.stable;
      if (block.stable) {
        state.blocks.push(block);
        state.progress++;
      }
      state.stackChoice = null;
    }
    if (this.mode === 'tug') {
      const other = this.state[1 - side];
      if (state.tugChoice === 'brace') {
        state.stamina = Math.min(2,state.stamina + 1);
        state.guard = true;
        state.tugMove = '扎稳：下次抵消一格';
      } else {
        const power = state.tugChoice === 'power';
        if (power) state.stamina--;
        const distance = (power ? 2 : 1) - Number(other.guard);
        state.tugMove = (other.guard ? '对手扎稳 · ' : '') + '拉动 ' + distance + ' 格';
        other.guard = false;
        this.moveRope(side,distance);
      }
    }
    if (this.mode === 'fish') {
      const {fishChoice,line} = state;
      if (fishChoice === 'shallow') {
        state.progress++;
        state.fishMove = '咬钩，钓到 1 条';
      } else if (fishChoice === 'deep') {
        state.line = this.rng() < .5 ? 'tight' : 'loose';
        state.fishMove = '大鱼咬钩，' + (state.line === 'tight' ? '线紧' : '线松');
      } else if (fishChoice === 'slack' && line === 'tight' || fishChoice === 'reel' && line === 'loose') {
        state.line = 'free';
        state.progress = Math.min(this.target,state.progress + 3);
        state.fishMove = (fishChoice === 'slack' ? '放线卸力' : '适时收竿') + '，大鱼算 3 条';
      } else {
        state.line = 'free';
        state.fishMove = fishChoice === 'reel' ? '线太紧，断线了' :
          fishChoice === 'slack' ? '放线过多，鱼脱钩了' : '还没选动作，鱼脱钩了';
      }
    }
    if (this.mode === 'match') {
      state.matchedPairs.add(state.pairIndex);
      if (state.matchedPairs.size === state.pairs.length) state.progress++;
      else state.pairIndex = state.pairs.findIndex((_,i) => !state.matchedPairs.has(i));
    }
    if (this.mode === 'board') {
      const die = 1 + Math.floor(this.rng() * 6);
      const fork = this.forkOptions(side).length && state.forkChoice;
      state.roll = fork === 'steady' ? 1 + Math.ceil(die / 2) : fork === 'fast' ? die % 2 ? 1 : 6 : die;
      if (this.forkOptions(side).length) state.boardForkUsed = true;
      const landing = Math.min(this.target,state.progress + state.roll);
      state.boardBonus = boardEffect(landing);
      state.progress = Math.min(this.target,landing + state.boardBonus);
    }
    if (this.mode === 'maze' && state.progress === 1) {
      state.mazeRoute = state.forkChoice ?? 'supply';
      if (state.mazeRoute === 'supply') state.lives = Math.min(3,state.lives + 1);
    }
    if (this.mode === 'mole') {
      state.molePoints = this.moleSurfaced(side) ? 2 : 1;
      state.progress += state.molePoints;
    }
    if (this.mode === 'shoot') {
      const armor = this.flightTarget(side) === 'armor';
      if (state.shot === 'single') {
        state.ammo = Math.min(2,state.ammo + 1);
        state.progress++;
        state.shotMove = '单发命中';
      } else {
        state.ammo -= 2;
        const hit = state.shot === 'pierce' ? armor : !armor;
        if (hit) state.progress = Math.min(this.target,state.progress + 2);
        state.shotMove = hit ? '连续击落' : armor ? '连射被装甲挡住' : '穿甲打空，敌机散开';
      }
    }
    if (this.mode === 'balloon') {
      const points = combo >= 3 ? 2 : 1;
      if (state.pop === 'chain') {
        state.pending += points + 1;
        state.popMove = '串分 +' + (points + 1) + '（未入账）';
      } else {
        state.progress += points + state.pending;
        state.popMove = '+' + (points + state.pending) + (state.pending ? '（收下整串）' : combo >= 3 ? '（连击奖励）' : '（答对）');
        state.pending = 0;
      }
    }
    if (this.mode === 'snake') {
      const move = this.snakeMove(side);
      state.snakeHazard = move.hazard;
      state.snakeChoice = null;
      if (move.hazard) {
        if (state.body.length > 1) state.body.pop();
      } else {
        state.head = move.cell;
        state.body.unshift(move.cell);
      }
      state.progress = state.body.length - 1;
    }
    if (this.mode === 'runner') {
      const previous = state.progress;
      let stride = combo >= 3 ? 2 : 1;
      if (state.runChoice === 'steady') {
        state.stamina = Math.min(2,state.stamina + 1);
        state.runMove = '稳跑回体力';
      } else {
        state.stamina--;
        const clears = state.runChoice === this.runnerObstacle(side);
        stride = clears ? 3 : -1;
        state.runMove = clears ? '越障冲刺' : '动作不符，撞上障碍';
      }
      state.progress = Math.max(state.checkpoint,Math.min(this.target,state.progress + stride));
      state.advance = state.progress - previous;
      state.checkpoint = Math.floor(state.progress / 4) * 4;
    }
    if (this.mode === 'defense') {
      if (state.defenseChoice === 'repair' && state.lives < 3) {
        state.lives++;
        state.defenseAction = '修好一段城墙';
      } else {
        state.defenseAction = '建成一座防御塔';
        state.towers++;
        if (++state.clears === 2) {
          state.clears = 0;
          state.towers--;
          state.progress++;
          state.defenseAction = '成功守住这一波';
        }
      }
      state.defenseChoice = null;
    }
    if (['blitz','maze'].includes(this.mode)) state.progress++;
    if (this.target && state.progress >= this.target) this.finish(side);
    return {type:'correct',side};
  }
  onMiss(side,timeout) {
    const state = this.state[side];
    if (this.mode === 'tug') {
      if (state.tugChoice === 'power') {
        state.stamina--;
        state.tugMove = '猛拉失手，倒滑一格';
        this.moveRope(1 - side,1);
      } else state.tugMove = '未能发力';
    }
    if (this.mode === 'fish') {
      state.fishMove = state.line === 'free' ? '空竿' : '鱼脱钩了';
      state.line = 'free';
    }
    if (this.mode === 'race') {
      const {boost} = this.racePlan(side);
      if (boost) state.nitro--;
      state.raceMove = (timeout ? '错过换挡时机' : '赛车减速') + (boost ? ' · 消耗 1 格氮气' : '');
    }
    if (this.mode === 'maze' && --state.lives === 0) this.finish(1 - side);
    if (this.mode === 'jump') {
      const lost = Math.min(state.lives,this.jumpPlan(side).miss);
      state.lives -= lost;
      state.jumpFeedback = (timeout ? '起跳超时' : '跳跃失败') + ' · 失去 ' + lost + ' 命';
      if (!state.lives) this.finish(1 - side);
    }
    if (this.mode === 'snake') {
      if (state.body.length > 1) state.body.pop();
      state.progress = state.body.length - 1;
    }
    if (this.mode === 'runner') {
      if (state.runChoice !== 'steady') state.stamina--;
      const previous = state.progress;
      state.progress = Math.max(state.checkpoint,state.progress - 1);
      state.advance = state.progress - previous;
      state.runMove = '撞上障碍';
    }
    if (this.mode === 'defense') {
      if (state.towers > 0) {
        state.towers--;
        state.defenseAction = '防御塔挡下一击';
      } else {
        state.defenseAction = '城墙受损';
        if (--state.lives === 0) this.finish(1 - side);
      }
    }
    if (this.mode === 'shoot') {
      if (state.shot !== 'single') state.ammo -= 2;
      state.shotMove = '未击中';
    }
    if (this.mode === 'balloon') {
      state.popMove = state.pending ? '整串散了，未入账' : '未爆破';
      state.pending = 0;
    }
    return {type:timeout ? 'timeout' : 'wrong',side};
  }
  super() {}
  score(side) {
    if (this.mode === 'tug') return side === 0 ? -this.pull : this.pull;
    if (this.mode === 'match') return this.players[side].correct;
    return this.state[side].progress;
  }
  summary() {
    const summary = super.summary();
    summary.players = summary.players.map((player,i) => ({...player,
      hp:['jump','maze'].includes(this.mode) ? Math.round(this.config.maxHp * this.state[i].lives / 3) : player.hp,
      ...(['jump','maze','defense'].includes(this.mode) ? {lives:this.state[i].lives} : {}),
      ...(this.mode === 'defense' ? {towers:this.state[i].towers} : {}),
      progress:this.mode === 'tug' ? Math.max(0,i === 0 ? -this.pull : this.pull) : this.state[i].progress}));
    return summary;
  }
}

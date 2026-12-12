import {academies, difficulties, grades, heroes, modeLabels, pictogram, rewardHeroes} from './data.js';
import {Battle, ClassroomRound, campaignChapters, canPlay, chapterSize, earnedStars, levelCount, levelProfile} from './engine.js';
import {allLists, badges, dayKey, deleteList, exportLists, fundAtlas, getArenaSession, getBestScores, getLearningBest, getProfile, getProgress, getRecords, getSettings, getWrongBook,
  importLists, parseWords, putArenaSession, putSettings, recordLearningBest, recordRewards, recordSolo, saveList, unlockHero, userLists} from './storage.js';
import {play, setMuted, setVolume, speak, startMusic, stopMusic, stopSpeech, unlockAudio} from './audio.js';
import {arenas, explainQuestion, mathFormats, practiceSummary, questionKey, usesNumbers} from './practice.js';
import {boardEffect, boardRoute, games, jumpPlatform, scoreRoundSeconds, SideGame, mazeBranch, mazeRoute, warmupRules} from './games.js';
import {curriculumKey, gradeLabel, gradeStages, gradeSubjects, loadCurriculum, loadGrade, subjects, validCurriculum} from './curriculum.js';
import {portrait} from './portraits.js';
import {arenaArt} from './arena-art.js';
import {duelFinisher,duelPortrait} from './duel-art.js';

const app = document.getElementById('app');
let settings = getSettings(), dispose = () => {}, route = '', draftDirty = false, arena = 'word', game = 'arena';
let grade = null, subject = null, unit = '', pack = null, revision = 0;
let setupStep = 0, campaignPage = -1, botHero = null, activeMatch = null, completed = null;
const screens = {home,setup,lists,levels,battle,result,classroom,learning};
const learningGames = {
  '24':{name:'24 点',rule:'用四张数字牌算出 24',style:'make-panel',load:() => import('./learning/twenty-four.js')},
  pizza:{name:'分数披萨',rule:'按分数给披萨加配料',style:'pizza-panel',load:() => import('./learning/fraction-pizza.js')},
  atlas:{name:'星图远征',rule:'点亮信标，修复学习世界',style:'atlas-panel',load:() => import('./learning/atlas.js')},
  robot:{name:'积木机器人',rule:'编排指令，引导机器人到达信标',style:'robot-panel',load:() => import('./learning/robot.js')},
  circuit:{name:'电路工坊',rule:'旋转导线，点亮闭合回路',style:'circuit-panel',load:() => import('./learning/circuit.js')},
  market:{name:'零钱小铺',rule:'经营小铺，用有限零钱找零',style:'market-panel',load:() => import('./learning/market.js')},
  nonogram:{name:'像素数织',rule:'用行列数字推理，拼出像素图',style:'nonogram-panel',load:() => import('./learning/nonogram.js')},
  clock:{name:'钟楼校时',rule:'拨动表盘，推算时间',style:'clock-panel',load:() => import('./learning/clock.js')},
  geography:{name:'经纬领航',rule:'用经纬网定位航站',style:'geo-panel',load:() => import('./learning/geography.js')},
  timeline:{name:'时序档案馆',rule:'考证历史事件的先后，修复时间轴',style:'timeline-panel',load:() => import('./learning/timeline.js')},
  lever:{name:'支点实验室',rule:'移动砝码，让杠杆平衡',style:'lever-panel',load:() => import('./learning/lever.js')},
  spelling:{name:'单词拼写塔',rule:'根据中文线索和字母反馈拼出英语单词',style:'spell-panel',load:() => import('./learning/spelling.js')},
  elements:{name:'元素档案柜',rule:'把化学符号归入正确的元素档案',style:'elements-panel',load:() => import('./learning/elements.js')},
  typing:{name:'键盘抄录站',rule:'抄录英文原文，练习大小写与标点',style:'typing-panel',load:() => import('./learning/typing.js')},
  tangram:{name:'七巧板图坊',rule:'旋转和翻转拼板，填满几何剪影',style:'tangram-panel',load:() => import('./learning/tangram.js')},
  rhythm:{name:'节拍邮差',rule:'按拍点投递，练习重音、休止和半拍',style:'rhythm-panel',load:() => import('./learning/rhythm.js')},
  'food-web':{name:'生态接力站',rule:'搭建食物网，观察食物中断时能量如何传递',style:'food-panel',load:() => import('./learning/food-web.js')},
  'idiom-chain':{name:'成语驿路',rule:'用成语首尾接龙，经过指定词义的驿站',style:'idiom-panel',load:() => import('./learning/idiom-chain.js')},
  'poetry-flight':{name:'飞花茶席',rule:'写下合乎令字与字位的古诗词',style:'poetry-panel',load:() => import('./learning/poetry-flight.js')},
  listening:{name:'辨音信号站',rule:'听辨近音词，接通正确的英语频道',style:'listening-panel',load:() => import('./learning/listening.js')},
  'stroke-order':{name:'墨迹学堂',rule:'在田字格描红，练习落笔方向和笔顺',style:'stroke-panel',load:() => import('./learning/stroke-order.js')},
};
const listFor = id => allLists().find(l => l.id === id);
const listsFilter = ['全部','小学','初中','我的'];
const filtered = filter => allLists().filter(list => filter === '全部' || (filter === '我的' ? !list.builtin : list.grade === filter));
const selectableHeroes = [...heroes,...rewardHeroes];
const heroFor = id => selectableHeroes.find(h => h.id === Number(id)) || heroes[0];
const pct = value => Math.round(value * 100) + '%';
const recordLine = ({wins = 0,losses = 0,ties = 0} = {}) =>
  wins + ' 胜 ' + losses + ' 负' + (ties ? ' ' + ties + ' 平' : '');
const saveKey = () => grade && subject ? curriculumKey(grade,subject) : arena;
const currentMatch = match => match?.saveKey === saveKey() && match.game === game && match.unit === unit;
const arenaName = () => grade && subject ? gradeLabel(grade) + ' · ' + subjects[subject] : arenas[arena].name;
const customWords = () => !grade && arena === 'word';
const numberFormat = () => game === 'arena' && (grade ? grade <= 2 && subject === 'math' : usesNumbers(arena));
const contents = level => grade ? unit || pack?.[subject]?.units.join(' · ') || '教材配套练习' : practiceSummary(arena,level);

function el(tag, attributes, ...children) {
  const node = document.createElement(tag);
  for (const [key,value] of Object.entries(attributes || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2),value);
    else if (key === 'class') node.className = value;
    else node.setAttribute(key,value === true ? '' : String(value));
  }
  node.append(...children.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return node;
}
function button(label, action, options = {}) {
  return el('button',{type:'button',onclick:event => {play('tap'); action(event);},...options},label);
}
function questionImage(image,text) {
  return image ? el('img',{class:'question-image',src:'./src/pictures/' + image.id + '.svg',
    width:64,height:64,alt:image.alt}) : text;
}
function field(label, control) {
  return el('label',{class:'field'},el('span',null,label),control);
}
function picker(label, entries, selected, onChange) {
  const select = el('select',{onchange:event => onChange(event.target.value)},
    entries.map(([value,text]) => el('option',{value,selected:String(value) === String(selected)},text)));
  return field(label,select);
}
function textField(label, value, onInput, options = {}) {
  const input = el('input',{type:'text',value,oninput:event => onInput(event.target.value),...options});
  return field(label,input);
}
function store(next) {
  settings = {...settings,...next};
  putSettings(settings);
}
function config(next) {
  store({config:{...settings.config,...next}});
}
function toast(message) {
  app.querySelector('.toast')?.remove();
  const note = el('div',{class:'toast',role:'status'},message);
  app.append(note);
  setTimeout(() => note.remove(),2500);
}
function fullScreen() {
  const root = document.documentElement;
  const task = document.fullscreenElement
    ? document.exitFullscreen?.()
    : document.webkitFullscreenElement ? document.webkitExitFullscreen?.()
      : root.requestFullscreen ? root.requestFullscreen() : root.webkitRequestFullscreen?.();
  task?.catch?.(() => toast('当前环境无法开启全屏'));
}
function toolbar() {
  const mute = button(settings.muted ? '开启声音' : '静音',() => {
    store({muted:!settings.muted});
    setMuted(settings.muted);
    mute.textContent = settings.muted ? '开启声音' : '静音';
  });
  const music = button(settings.bgm ? '关音乐' : '开音乐',() => {
    store({bgm:!settings.bgm});
    if (settings.bgm && route === 'battle') startMusic();
    else stopMusic();
    music.textContent = settings.bgm ? '关音乐' : '开音乐';
  });
  return el('div',{class:'tools'},mute,music,button('全屏',fullScreen));
}
function questionSettings() {
  return [
    picker('每方题目数量',[[0,'不限'],...[5,10,20,30].map(n => [n,String(n)])],
      settings.config.questionLimit,value => config({questionLimit:Number(value)})),
    picker('每题限时',[[5,'5 秒'],[8,'8 秒'],[10,'10 秒'],[15,'15 秒'],[0,'不限时']],
      settings.config.timePerQuestion,value => config({timePerQuestion:Number(value)})),
    ...(Object.hasOwn(scoreRoundSeconds,game) ? [picker('计分玩法的局时',[[0,'玩法默认'],...[20,30,45,60].map(n => [n,n + ' 秒'])],
      settings.config.roundSeconds,value => config({roundSeconds:Number(value)}))] : []),
  ];
}
function showSettings() {
  dialog('游戏设置',body => {
    const level = el('output',null,settings.volume + '%');
    body.append(field(['音量 ',level],el('input',{type:'range',min:0,max:100,value:settings.volume,oninput:event => {
      const volume = Number(event.target.value);
      store({volume});
      setVolume(volume);
      level.textContent = volume + '%';
    }})),...questionSettings(),picker('答题震动',[[1,'开'],[0,'关']],Number(settings.vibration),
      value => store({vibration:value === '1'})));
  });
}
function showProfile() {
  const {coins,stars,...profile} = getProfile();
  dialog('成长档案',body => body.append(el('p',null,'⭐ ' + stars + ' 星 · 🪙 ' + coins + ' 金币'),
    el('p',null,'赢得每日挑战 ' + profile.dailyWins + ' 次'),
    el('ul',{class:'badges'},badges.map(([,name,test]) => el('li',null,test({...profile,stars}) ? '🏅 ' + name : '未获得 · ' + name))),
    el('p',{class:'muted'},'答对和获胜可获得金币；在选英雄时用金币解锁星光学院角色。')));
}
function header(title, back = () => go('home')) {
  return el('header',{class:'bar'},button('← 返回',back),el('h1',null,title),toolbar());
}
function paint() {
  revision++;
  dispose();
  dispose = () => {};
  stopSpeech();
  app.replaceChildren();
  const screen = el('main',{class:'screen screen-' + route});
  app.append(screen);
  screens[route](screen);
}
function go(name, query = '') {
  draftDirty = false;
  const args = new URLSearchParams(query);
  if (grade) {
    args.set('grade',grade);
    if (subject) args.set('subject',subject);
    if (subject && unit) args.set('unit',unit);
  } else if (arena !== 'word') args.set('arena',arena);
  if (game !== 'arena') args.set('game',game);
  const hash = '#' + name + (args.size ? '?' + args : '');
  if (location.hash !== hash) history.pushState(null,'',hash);
  route = name;
  paint();
}
function editRoute(query) {
  const args = new URLSearchParams(query);
  if (game !== 'arena') args.set('game',game);
  history.replaceState(null,'','#lists' + (args.size ? '?' + args : ''));
}
function fromHash() {
  const [name, query = ''] = location.hash.slice(1).split('?');
  const args = new URLSearchParams(query);
  const nextGrade = Object.hasOwn(gradeSubjects,args.get('grade')) ? Number(args.get('grade')) : null;
  const nextSubject = validCurriculum(nextGrade,args.get('subject')) ? args.get('subject') : null;
  const nextArena = !nextGrade && Object.hasOwn(arenas,args.get('arena')) ? args.get('arena') : 'word';
  game = Object.hasOwn(games,args.get('game')) ? args.get('game') : 'arena';
  if (arena !== nextArena || nextGrade !== grade || nextSubject !== subject) campaignPage = -1;
  if (grade !== nextGrade) pack = null;
  grade = nextGrade;
  subject = nextSubject;
  unit = subject ? args.get('unit') || '' : '';
  arena = nextArena;
  if (name === 'setup') {
    setupStep = args.get('step') === 'heroes' ? 1 : 0;
    if (['bot','human'].includes(args.get('kind'))) store({opponent:args.get('kind')});
  }
  route = Object.hasOwn(screens,name) && (name !== 'lists' || customWords()) &&
    (!grade || subject || name === 'home' || name === 'learning') ? name : 'home';
  paint();
}
function setSetupStep(step) {
  setupStep = step;
  go('setup',step ? 'step=heroes' : '');
}
function heroArt(hero, large = false, duel = false) {
  return el('div',{class:'hero-art' + (large ? ' hero-large' : ''),style:'--hero:' + hero.color,'aria-hidden':true},
    duel ? duelPortrait(hero,large) : portrait(hero.id));
}
function showGuide() {
  dialog('新手指南',(body,close) => {
    body.append(el('ol',{class:'guide-steps'},
      el('li',null,el('strong',null,'选题库'),el('p',null,'先选年级，再选学科；同一个题库可换不同玩法。')),
      el('li',null,el('strong',null,'选玩法和对手'),el('p',null,'支持同屏双人、挑战电脑和单人闯关。第一次可以从热身开始。')),
      el('li',null,el('strong',null,'试着作答'),el('p',null,'点答案，或用左侧 A / S / D / F、右侧 J / K / L / ;。按空格或 Esc 暂停。'))),
    el('p',{class:'muted'},'热身最多 5 题、整局 20 秒，不计正式成绩或奖励。未选题库时用二年级数学。'),
    button('开始热身',() => {
      close();
      const returnHash = location.hash || '#home';
      if (!grade || !subject) {
        grade = 2;
        subject = 'math';
        unit = '';
        pack = null;
        campaignPage = -1;
      }
      game = 'blitz';
      begin(null,'warmup',difficulties[0],15,'热身伙伴 · 霜',null,null,returnHash);
    },{class:'primary'}));
  });
}
function home(screen) {
  const profile = getProfile();
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const legacy = !grade && (arena !== 'word' || params.has('custom'));
  const steps = ['年级','学科','单元','玩法','模式'];
  const requested = params.has('step') ? Number(params.get('step')) : params.has('game') ? 3 : 2;
  const validStep = Number.isInteger(requested) && requested >= 0 && requested < steps.length ? requested : 2;
  const step = Math.min(validStep,!grade ? 0 : !subject ? 1 : 4);
  const chooseStep = next => {
    go('home','step=' + next);
    app.querySelector('.wizard-heading')?.focus();
  };
  const start = opponent => {
    store({opponent});
    botHero = null;
    setSetupStep(0);
  };
  const choose = (label,selected,action,disabled = false) => button(label,action,
    {class:selected ? 'selected' : '', 'aria-pressed':String(selected),disabled});
  const selectGrade = nextGrade => {
    if (grade !== nextGrade) pack = null;
    grade = nextGrade;
    subject = null;
    unit = '';
    game = 'arena';
    arena = 'word';
    campaignPage = -1;
    chooseStep(1);
  };
  const modes = [['human','双人对战','和身边的同学一起玩'],['bot','挑战电脑','马上与电脑对战'],
    ['campaign','单人闯关','从当前解锁的关卡开始']];
  const launchMode = kind => {
    if (kind === 'campaign') {
      const {unlocked} = getProgress(saveKey());
      const opponents = heroes.filter(hero => hero.id !== settings.hero1);
      const hero = opponents[(unlocked - 1) % opponents.length];
      return begin(null,kind,levelProfile(unlocked),hero.id,'第 ' + unlocked + ' 关 · ' + hero.name,unlocked,null,location.hash || '#home');
    }
    const bot = kind === 'bot' ? difficulties.find(item => item.id === settings.difficulty) ?? difficulties[0] : null;
    const hero = heroes.find(item => item.id !== settings.hero1);
    return begin(null,kind,bot,bot ? hero.id : settings.hero2,bot ? '电脑 · ' + bot.name : settings.name2,null,null,location.hash || '#home');
  };
  const random = items => items[Math.floor(Math.random() * items.length)];
  const optionsForUnits = bank => {
    const counts = new Map([['',new Set(bank.items.map(questionKey)).size]]);
    const byTopic = new Map();
    for (const item of bank.items) {
      if (!byTopic.has(item.topic)) byTopic.set(item.topic,new Set());
      byTopic.get(item.topic).add(questionKey(item));
    }
    for (const topic of bank.units) counts.set(topic,byTopic.get(topic)?.size ?? 0);
    return counts;
  };
  const quickStart = async ({currentTarget:quick}) => {
    quick.disabled = true;
    quick.textContent = '正在准备…';
    const token = revision;
    try {
      const nextGrade = step > 0 ? grade : random(gradeStages.flatMap(([,grades]) => grades));
      const nextPack = nextGrade === grade && pack ? pack : await loadGrade(nextGrade);
      if (token !== revision) return;
      const nextSubject = step > 1 ? subject : random(gradeSubjects[nextGrade].filter(id => nextPack[id]));
      const units = optionsForUnits(nextPack[nextSubject]);
      const nextUnit = step > 2 && units.get(unit) >= 4 ? unit :
        random([...units.keys()].filter(key => units.get(key) >= 4));
      const nextGame = step > 3 ? game : random(Object.keys(games));
      grade = nextGrade;
      pack = nextPack;
      subject = nextSubject;
      unit = nextUnit;
      game = nextGame;
      arena = 'word';
      campaignPage = -1;
      await launchMode(random(modes)[0]);
    } catch {
      if (token === revision) toast('无法读取题库，请重试');
    } finally {
      quick.disabled = false;
      quick.textContent = '快速开始';
    }
  };
  const homeActions = () => {
    const book = getWrongBook(saveKey());
    const bookTitle = customWords() ? '错词本' : '错题本';
    const date = dayKey(), dailyGames = ['blitz','fish','jump','match','board','stack','shoot','balloon','snake','runner','defense','dig'];
    const day = Math.floor(Date.UTC(...date.split('-').map((part,i) => Number(part) - Number(i === 1))) / 86400000);
    const dailyGame = dailyGames[(day % dailyGames.length + dailyGames.length) % dailyGames.length];
    return [
      grade ? button('课堂模式',() => go('classroom')) : null,
      button(bookTitle + ' ' + book.length,() => wrongBook(book,bookTitle)),
      button('每日挑战 · ' + (profile.daily === date ? '已完成' : games[dailyGame].name),() => {
        game = dailyGame;
        const selected = customWords() ? listFor(settings.listId) : null;
        const list = selected && canPlay(selected.words) ? selected : allLists()[0];
        begin(list,'bot',difficulties[1],15,'每日挑战 · 霜',null,date);
      },{disabled:profile.daily === date}),
    ];
  };
  const gameCards = onChoose => {
    const best = getBestScores(saveKey());
    return el('div',{class:'arena-picker game-picker','aria-label':'选择玩法'},Object.entries(games).map(([id,info]) =>
      button([el('img',{src:'./docs/screenshots/' + id + '.webp',alt:info.name + '实测画面',loading:'lazy',decoding:'async'}),
        el('strong',null,info.name),el('small',null,info.rule),
        el('small',{class:'game-best'},'最佳成绩：' + (best[id] ?? '—') + (best[id] !== undefined && id === 'arena' ? ' 题答对' : ''))],
        () => onChoose(id),{'data-game':id,'aria-pressed':String(game === id)})));
  };
  const gamesMenu = () => {
    return el('section',{class:'game-menu'},
      el('h2',null,'选择玩法'),
      el('div',{class:'game-start',role:'group','aria-label':'开始' + games[game].name},
        el('strong',null,'当前：' + games[game].name),
        button('双人对战',() => start('human'),{class:'primary'}),
        button('挑战电脑',() => start('bot')),
        button('单人闯关',() => {campaignPage = -1; go('levels');})),
      gameCards(id => {game = id; go('home',customWords() ? 'custom' : '');}),
      el('div',{class:'home-actions'},homeActions()));
  };
  const selection = el('div',{class:'curriculum-selection'});
  const learningTitle = el('h2',{tabindex:-1},'学习游戏');
  const learningMenu = el('section',{class:'learning-menu',hidden:true},learningTitle,
    el('div',{class:'actions center'},Object.entries(learningGames).map(([id,{name,rule}]) =>
      button([el('strong',null,name),el('span',null,rule)],() => go('learning','play=' + id),
        {class:'learning-entry','data-learning':id}))));
  const extras = el('div',{class:'actions'});
  const advanced = el('details',{class:'wizard-advanced'},el('summary',null,'高级选项'),
    el('div',{class:'actions'},button('设置',showSettings),button('新手指南',showGuide),
      button('成长档案 · ⭐ ' + profile.stars + ' · 🪙 ' + profile.coins,showProfile),
      button('英语自定义词表',() => {grade = subject = pack = null; arena = 'word'; go('lists');}),
      button('原二年级综合',() => {grade = subject = pack = null; arena = 'grade2'; go('home');})),extras);
  const labels = [grade && gradeLabel(grade),subject && subjects[subject],unit || '全部单元',games[game].name];
  const heading = el('h2',{class:'wizard-heading',tabindex:-1},'选择' + steps[step]);
  screen.append(el('div',{class:'home-decoration','aria-hidden':true},heroArt(heroes[0],true),heroArt(heroes[15],true)),
    el('section',{class:'home-body'},
      el('h1',null,'乐学星球'),
      legacy ? [button('← 返回开局向导',() => {arena = 'word'; game = 'arena'; go('home');}),
        el('h2',null,arenaName()),gamesMenu()] : el('section',{class:'wizard panel'},
        el('nav',{class:'wizard-steps','aria-label':'开局步骤'},steps.map((label,i) =>
          i < step ? button(labels[i],() => chooseStep(i)) : el('span',{'aria-current':i === step ? 'step' : null},label))),
        heading,button('快速开始',quickStart,{class:'primary wizard-quick'}),
        el('p',{class:'muted wizard-hint'},'已选内容不变，随机补齐剩下的选项。'),
        selection,
        step > 0 ? button('← 上一步',() => chooseStep(step - 1),{class:'wizard-back'}) : null),
      el('div',{class:'wizard-secondary'},button('直接玩学习游戏',event => {
        learningMenu.hidden = !learningMenu.hidden;
        event.currentTarget.setAttribute('aria-expanded',String(!learningMenu.hidden));
        if (!learningMenu.hidden) learningTitle.focus();
      },{'data-learning-jump':'','aria-expanded':'false'}),advanced),
      learningMenu));
  if (legacy) return;
  if (!step) {
    const groups = gradeStages.map(([label,grades]) => {
      const options = grades.map(id => choose(gradeLabel(id),grade === id,() => selectGrade(id)));
      return el('section',null,el('h3',null,label),el('div',{class:'wizard-choices'},options));
    });
    selection.append(el('div',{class:'wizard-grades'},groups));
    return;
  }
  const render = () => {
    const bank = pack[subject];
    if (bank && unit && !bank.units.includes(unit)) {
      unit = '';
      const crumb = screen.querySelector('.wizard-steps button:nth-child(3)');
      if (crumb) crumb.textContent = '全部单元';
    }
    if (bank) extras.replaceChildren(...homeActions(),button('关卡地图',() => {campaignPage = -1; go('levels');}),
      button('双人详细设置',() => start('human')),button('人机详细设置',() => start('bot')));
    if (step === 1 || !bank) {
      selection.replaceChildren(el('div',{class:'wizard-choices'},gradeSubjects[grade].map(id =>
        choose(subjects[id],subject === id,() => {
          subject = id;
          unit = '';
          game = 'arena';
          campaignPage = -1;
          chooseStep(2);
        },!pack[id]))));
      return;
    }
    if (step === 2) selection.replaceChildren(el('div',{class:'wizard-choices'},[...optionsForUnits(bank)].map(([topic,count]) =>
      choose([el('strong',null,topic || '全部单元'),el('small',null,count + ' 题' + (count < 4 ? ' · 题量不足' : ''))],
        unit === topic,() => {unit = topic; game = 'arena'; chooseStep(3);},count < 4))));
    if (step === 3) selection.replaceChildren(gameCards(id => {game = id; chooseStep(4);}));
    if (step === 4) selection.replaceChildren(el('div',{class:'wizard-choices'},modes.map(([kind,label,description]) =>
      button([el('strong',null,label),el('small',null,description)],() => launchMode(kind),{'data-mode':kind}))));
  };
  if (pack) render();
  else {
    selection.textContent = '正在加载题库…';
    const token = revision;
    loadGrade(grade).then(data => {
      if (token !== revision) return;
      pack = data;
      render();
    }).catch(error => {
      if (token === revision) selection.replaceChildren(error.message === '题库加载超时' ? '题库加载超时，请重试。' :
        '无法加载该年级题库。',button('重试',paint,{'data-bank-retry':''}));
    });
  }
}
function learning(screen) {
  const query = new URLSearchParams(location.hash.split('?')[1]);
  const requested = query.get('play');
  const id = Object.hasOwn(learningGames,requested) ? requested : '24';
  const {name,style,load} = learningGames[id];
  let hasUnfinishedProgress;
  screen.append(header('学习游戏 · ' + name,() => {
    if (!hasUnfinishedProgress?.()) {go('home'); return;}
    dialog('离开本轮？',(body,close) => body.append(el('p',null,'本轮尚未完成，离开会丢弃本轮进度。'),
      el('div',{class:'actions'},button('继续游戏',close,{autofocus:true,'data-keep-learning':''}),
        button('离开并丢弃',() => {close(); go('home');},{'data-leave-learning':''}))));
  }));
  const panel = el('section',{class:'panel ' + style},'正在加载' + name + '…');
  screen.append(panel);
  const token = revision;
  const failed = () => {
    if (token === revision) panel.replaceChildren(el('p',{role:'status'},'无法加载' + name + '。'),
      button('重新加载页面',() => location.reload()));
  };
  const timer = setTimeout(failed,12000);
  dispose = () => clearTimeout(timer);
  load().then(({mount}) => {
    if (token !== revision) return;
    dispose = mount(panel,{el,button,picker,sendSupply:() => fundAtlas('learning.' + id),getBest:level => getLearningBest(id,level),
      recordBest:(level,score) => recordLearningBest(id,level,score),
      guardExit:predicate => {hasUnfinishedProgress = predicate;}});
  }).catch(failed).finally(() => clearTimeout(timer));
}
function classroom(screen) {
  screen.append(header(arenaName() + ' · 课堂模式'));
  const area = el('section',{class:'panel classroom-content'},'正在加载题库…');
  screen.append(area);
  if (!grade || !subject) {
    area.textContent = '请先在首页选择教材年级和学科。';
    return;
  }
  const token = revision;
  Promise.all([loadCurriculum(grade,subject),import('./learning/session.js')]).then(([bank,{learningSession}]) => {
    if (token !== revision) return;
    let teams = 2, count = 12, selectedUnit = bank.units.includes(unit) ? unit : '', round, body;
    const teamName = i => ['一','二','三','四'][i] + '队';
    const eligible = () => selectedUnit ? bank.items.filter(item => item.topic === selectedUnit) : bank.items;
    const restart = () => {
      round = new ClassroomRound(eligible(),teams,count);
      drawRound();
    };
    const start = () => {
      if (!eligible().length) return;
      body = learningSession(area,{el,button},restart);
      restart();
    };
    function setup() {
      round = null;
      const available = el('p',{class:'muted',role:'status'});
      const launch = button('开始课堂答题',start,{class:'primary','data-classroom-start':''});
      const update = () => {
        const size = Math.min(count,eligible().length);
        launch.disabled = !size;
        available.textContent = size ? '本局实际使用 ' + size + ' 题（不重复）。' : '这个单元没有题目，请选择其他单元。';
      };
      area.replaceChildren(el('h2',null,'教师设置'),
        el('p',null,'按队轮流作答；答对得 1 分。可用触控或按 A、S、D、F 选答案。'),
        el('div',{class:'classroom-settings'},
          picker('分组',[[2,'2 队'],[3,'3 队'],[4,'4 队']],teams,value => {teams = Number(value);}),
          picker('单元',[['','全部单元'],...bank.units.map(topic => [topic,topic])],selectedUnit,value => {selectedUnit = value; update();}),
          picker('题量',[[4,'4 题'],[8,'8 题'],[12,'12 题'],[20,'20 题'],[30,'30 题']],count,value => {count = Number(value); update();})),
        available,launch);
      update();
    }
    function drawRound() {
      const {scores,question,feedback,team,turn,limit,done} = round;
      const active = el('h2',{tabindex:'-1'},done ? '课堂成绩' : teamName(team) + ' 作答 · 第 ' + (turn + 1) + ' / ' + limit + ' 题');
      const scoresNode = el('ol',{class:'classroom-scores','aria-label':'各队得分'},scores.map((score,i) =>
        el('li',{class:!done && i === team ? 'active-team' : null},teamName(i) + '：' + score + ' 分')));
      if (done) {
        const best = Math.max(...scores);
        const winners = scores.flatMap((score,i) => score === best ? [teamName(i)] : []);
        area.replaceChildren(active,scoresNode,el('p',null,winners.join('、') + (winners.length === 1 ? '获胜' : '并列')),
          button('再来一局',start,{class:'primary','data-classroom-replay':''}),button('更改课堂设置',() => {
            setup();
            area.querySelector('select').focus();
          },{'data-classroom-settings':''}));
        active.focus();
        return;
      }
      const answers = question.options.map((option,i) => button(
        [el('span',{'aria-hidden':'true'},'ASDF'[i] + ' · '),questionImage(question.optionImages?.[i],option)],
        () => answer(i),{disabled:!!feedback,class:feedback && i === question.answer ? 'correct' :
          feedback?.choice === i ? 'incorrect' : null}));
      const next = feedback ? button(turn + 1 === limit ? '查看成绩' : '下一队',() => {round.advance(); drawRound();},{class:'primary'}) : null;
      const pictureInstruction = question.promptImage ? '看图选词' : question.optionImages ? '看词选图' : null;
      body.replaceChildren(active,scoresNode,...(pictureInstruction ? [el('small',null,pictureInstruction)] : []),
        el('p',{class:'classroom-prompt'},questionImage(question.promptImage,question.prompt)),
        el('div',{class:'options classroom-options'},answers));
      if (feedback) body.append(el('p',{class:'classroom-feedback',role:'status'},
        feedback.correct ? '答对！' : '正确答案：' + question.options[question.answer],el('small',null,explainQuestion(question))),next);
      (next ?? active).focus();
    }
    function answer(index) {
      if (!body?.hidden && round?.answer(index)) drawRound();
    }
    const keydown = event => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.matches('select,input,textarea')) return;
      const index = ['a','s','d','f'].indexOf(event.key.toLowerCase());
      if (index >= 0) answer(index);
    };
    window.addEventListener('keydown',keydown);
    dispose = () => window.removeEventListener('keydown',keydown);
    setup();
  }).catch(() => {
    if (token === revision) area.replaceChildren('无法加载教材题库。',button('重试',paint));
  });
}
function wordListCard(list, action) {
  return button([el('strong',null,list.name),el('span',{class:'muted'},[list.grade,list.unit,list.words.length + ' 词'].filter(Boolean).join(' · ')),
    list.builtin ? el('small',{class:'pill'},'内置') : null],() => action(list),{class:'list-card'});
}
function tabs(labels, selected, cb) {
  return el('div',{class:'tabs'},labels.map(label => button(label,() => cb(label),
    {class:label === selected ? 'selected' : '', 'aria-pressed':String(label === selected)})));
}
function showWords(list) {
  dialog(list.name, body => {
    body.append(el('div',{class:'word-preview'},list.words.map(word =>
      el('div',{class:'word-row'},el('strong',null,word.en),el('span',null,word.zh),button('🔊',() => speak(word.en),{'aria-label':'朗读 ' + word.en})))));
  });
}
function dialog(title, render) {
  const modal = el('dialog',{'aria-label':title});
  const close = () => modal.close();
  const content = el('div',{class:'dialog-body'});
  modal.append(el('h2',null,title),content,button('关闭',close,{class:'dialog-close'}));
  modal.addEventListener('close',() => modal.remove());
  app.append(modal);
  render(content,close);
  modal.showModal();
}
function selectHero(label, id, onSelect) {
  const initial = heroFor(id);
  const heroCard = hero => [heroArt(hero,game === 'arena',game === 'arena'),el('div',null,el('h3',null,hero.name),
    game === 'arena' ? el('small',{class:'muted'},hero.academy + ' · 必杀：' + duelFinisher(hero)) : null)];
  const figure = el('div',{class:'hero-figure'},heroCard(initial));
  const choices = el('div',{class:'hero-choices'});
  const select = group => {
    choices.replaceChildren(tabs([...academies,rewardHeroes[0].academy],group,select),
      el('div',{class:'hero-grid'},selectableHeroes.filter(h => h.academy === group).map(h => {
        const profile = getProfile(), locked = h.cost && !profile.unlocked.includes(h.id);
        const pick = () => {
          id = h.id;
          onSelect(id);
          figure.replaceChildren(...heroCard(h));
          select(group);
        };
        return button([h.icon,' ',h.name,locked ? ' · ' + h.cost + ' 金币' : ''],() => {
          if (!locked) pick();
          else dialog('解锁 ' + h.name,(body,close) => body.append(el('p',null,'需要 ' + h.cost + ' 金币，你现在有 ' + getProfile().coins + ' 金币。'),
            button('确认解锁',() => {if (unlockHero(h.id)) {close(); pick();}},{disabled:profile.coins < h.cost})));
        },{class:h.id === id ? 'selected' : '', 'aria-pressed':String(h.id === id), 'aria-label':h.name + (locked ? '，未解锁，需要 ' + h.cost + ' 金币' : '')});
      })));
  };
  select(initial.academy);
  return el('section',{class:'panel hero-picker'},el('h2',null,label),figure,choices);
}
function setup(screen) {
  const isWord = customWords();
  if (game === 'arena') screen.classList.add('duel-lobby');
  screen.append(header(arenaName() + ' · ' + (setupStep ? '选择英雄' : '对战设置'),
    () => setupStep ? setSetupStep(0) : go('home')));
  let chosen = isWord ? listFor(settings.listId) || allLists()[0] : null;
  if (!setupStep) {
    let filter = '全部';
    const chooser = el('div',null);
    const feedback = el('p',{class:'muted'});
    const peek = button('预览词表',() => showWords(chosen));
    const next = button('下一步 · 选择英雄',() => setSetupStep(1),{class:'primary'});
    const render = () => {
      const cards = filtered(filter).map(list => {
        const card = wordListCard(list,item => {
          chosen = item;
          store({listId:item.id});
          render();
        });
        card.classList.toggle('selected',list.id === chosen.id);
        return card;
      });
      chooser.replaceChildren(tabs(listsFilter,filter,item => {filter = item; render();}),
        el('div',{class:'list-grid'},cards.length ? cards : el('p',{class:'muted'},'这个分类还没有词表')));
      next.disabled = !canPlay(chosen.words);
      feedback.textContent = chosen.name + ' · ' + (next.disabled ? '至少需要 4 个不同的英文和中文词条' : chosen.words.length + ' 词');
    };
    if (isWord) render();
    screen.append(el('div',{class:'setup-columns'},
      isWord ? el('section',{class:'panel'},el('h2',null,'选词表'),chooser,el('div',{class:'actions'},peek,
        button('管理词表',() => go('lists','back=setup'))),feedback)
        : el('section',{class:'panel'},el('h2',null,'练习内容'),el('p',null,contents())),
      el('section',{class:'panel config'},el('h2',null,'对战规则'),
        isWord ? picker('题型',Object.entries(modeLabels),settings.config.mode,value => config({mode:value})) :
          numberFormat() ? mathFormatPicker() : el('p',{class:'muted'},'作答方式：四选一'),
        game === 'arena' ? picker('对战时长',[[1200,'短局'],[2000,'标准'],[3000,'长局']],settings.config.maxHp,value => config({maxHp:Number(value)})) :
          el('p',null,games[game].rule),
        ...questionSettings(),
        isWord || arena === 'grade2' ? picker('对战中读词',[[0,'关'],[1,'开']],Number(settings.config.speakInBattle),value => config({speakInBattle:value === '1'})) : null,
        next)));
    return;
  }
  const chooseBot = () => {
    const pool = heroes.filter(h => h.id !== settings.hero1 && h.id !== botHero);
    botHero = pool[Math.floor(Math.random() * pool.length)].id;
  };
  if (botHero === null || botHero === settings.hero1) chooseBot();
  const opponent = el('div',null);
  function drawOpponent() {
    const computer = settings.opponent === 'bot';
    const filters = tabs(['同学','电脑'],computer ? '电脑' : '同学',label => {
      store({opponent:label === '电脑' ? 'bot' : 'human'});
      drawOpponent();
    });
    if (!computer) {
      opponent.replaceChildren(filters,game === 'arena' ? picker('双人作答方式',
        [['parallel','同屏同时作答'],['turns','轮流作答（适合共用手机）']],settings.turnBased ? 'turns' : 'parallel',
        value => store({turnBased:value === 'turns'})) : null,selectHero('玩家二',settings.hero2,hero2 => store({hero2})),
        textField('玩家二昵称',settings.name2,name2 => store({name2}),{maxlength:14}));
      return;
    }
    const hero = heroFor(botHero);
    const records = getRecords(saveKey());
    opponent.replaceChildren(filters,el('div',{class:'panel'},el('h2',null,'电脑 · ' + hero.name),heroArt(hero,game === 'arena',game === 'arena'),
      game === 'arena' ? el('p',{class:'muted'},hero.academy + ' · 必杀：' + duelFinisher(hero)) : null,
      button('换一个',() => {chooseBot(); drawOpponent();}),
      el('div',{class:'difficulty'},difficulties.map(item => {
        return button([el('strong',null,item.name),el('span',null,item.description),
          el('small',null,'通常 ' + item.minMs / 1000 + '–' + item.maxMs / 1000 + ' 秒 · 约 ' + pct(item.accuracy) + ' 答对'),
          el('small',null,recordLine(records[item.id]))],
          () => {store({difficulty:item.id}); drawOpponent();},{class:item.id === settings.difficulty ? 'selected' : ''});
      }))));
  }
  drawOpponent();
  screen.append(el('div',{class:'setup-columns'},
    el('div',null,selectHero('玩家一',settings.hero1,hero1 => {
      store({hero1});
      if (hero1 === botHero) {chooseBot(); if (settings.opponent === 'bot') drawOpponent();}
    }),textField('玩家一昵称',settings.name1,name1 => store({name1}),{maxlength:14})),
    opponent),
    el('div',{class:'actions center'},button('开战',() => {
      if (isWord && !canPlay(chosen.words)) {toast('当前词表无法开战'); return;}
      const bot = settings.opponent === 'bot' ? difficulties.find(d => d.id === settings.difficulty) : null;
      begin(chosen,bot ? 'bot' : 'human',bot,bot ? botHero : settings.hero2,
        bot ? '电脑 · ' + bot.name : settings.name2);
    },{class:'primary'})));
}
function mathFormatPicker() {
  return picker('数学作答方式',Object.entries(mathFormats),settings.mathFormat,mathFormat => store({mathFormat}));
}
function createMatch(list, kind, bot, hero2, name2, level, bank, daily, legacyItems) {
  const isWord = customWords();
  return {arena,game,list,kind,bot,level,daily,unit,saveKey:saveKey(),name:arenaName(),isWord,
    items:bank?.items ?? (isWord ? list.words : legacyItems),
    topic:bank ? bank.units.slice(0,2).join(' · ') : isWord ? list.name : contents(level),heroes:[heroFor(settings.hero1),heroFor(hero2)],
    names:[settings.name1 || '玩家一',name2 || '玩家二'],
    config:{...settings.config,arena,grade:game === 'arena' ? grade : null,curriculum:!!bank,mathFormat:numberFormat() ? settings.mathFormat : 'choice',
      ...(game === 'arena' ? {retryWrong:false} : {}),
      turnBased:game === 'arena' && kind === 'human' && settings.turnBased,
      ...(['arena','dig'].includes(game) ? {retryWrong:false} : {}),
      ...(kind === 'campaign' ? {speakInBattle:false} : {}),
      ...(daily ? {timePerQuestion:8,questionLimit:20,roundSeconds:0} : {}),
      ...(kind === 'warmup' ? warmupRules : {})}};
}
function replayInfo({items,list,...match}) {
  return {...match,listId:list?.id};
}
function returnHomeAfterMatch(match) {
  if (match.returnHash) {
    history.pushState(null,'',match.returnHash);
    fromHash();
  } else go('home',match.isWord ? 'custom' : '');
}
async function replayMatch(match) {
  if (match.items) {activeMatch = match; go('battle'); return;}
  const token = ++revision;
  try {
    const list = match.isWord ? listFor(match.listId) : null;
    const items = match.isWord ? list?.words :
      grade ? (await loadCurriculum(grade,subject,match.level,unit)).items :
      (await import('./legacy-practice.js')).practiceItems(match.arena,match.level);
    if (token !== revision) return;
    if (!items || (match.isWord ? !canPlay(items) : new Set(items.map(questionKey)).size < 4)) {
      toast('原题库已变更，请返回首页开始新的一局');
      return;
    }
    activeMatch = {...match,list,items};
    go('battle');
  } catch {
    if (token === revision) toast('无法读取原题库，请联网后重试');
  }
}
async function begin(list, kind, bot, hero2, name2, level, daily, returnHash) {
  const token = ++revision;
  let bank, legacyItems;
  try {
    if (grade) bank = await loadCurriculum(grade,subject,level,unit);
    else if (!customWords()) {
      const {practiceItems} = await import('./legacy-practice.js');
      if (token !== revision) return;
      legacyItems = practiceItems(arena,level);
    }
  } catch {
    if (token === revision) toast('无法读取题库，请联网后重试');
    return;
  }
  if (token !== revision) return;
  if (bank && new Set(bank.items.map(questionKey)).size < 4) {
    toast('当前单元不足 4 道不同题目，请选择其他单元或全部单元');
    return;
  }
  activeMatch = createMatch(list,kind,bot,hero2,name2,level,bank,daily,legacyItems);
  if (returnHash) activeMatch.returnHash = returnHash;
  go('battle');
}
function levels(screen) {
  const isWord = customWords();
  if (game === 'arena') screen.classList.add('duel-lobby');
  const progress = getProgress(saveKey());
  if (campaignPage < 0) campaignPage = Math.floor((progress.unlocked - 1) / chapterSize);
  const playable = isWord ? allLists().filter(l => canPlay(l.words)) : [];
  const list = playable.find(l => l.id === settings.listId) || playable[0] || null;
  const page = campaignPage;
  const chapters = campaignChapters(progress);
  const current = chapters[page];
  const book = getWrongBook(saveKey());
  const bookTitle = isWord ? '错词本' : '错题本';
  const changePage = n => {
    campaignPage = n;
    paint();
    app.querySelector('.campaign-map button[aria-current=step]')?.focus();
  };
  const left = el('div',{class:'panel campaign-tools'},
    isWord ? picker('闯关词表',playable.map(l => [l.id,l.name]),list.id,listId => {store({listId}); paint();}) :
      numberFormat() ? mathFormatPicker() : el('p',null,contents()),
    el('div',{class:'level-avatar'},heroArt(heroFor(settings.hero1),false,game === 'arena'),button('更换英雄',() => {
      dialog('选择闯关英雄',(body,close) => {
        let selected = settings.hero1;
        body.append(selectHero('玩家一',selected,id => {selected = id;}),
          button('确认',() => {store({hero1:selected}); close(); paint();},{class:'primary'}));
      });
    })),
    button(bookTitle + ' ' + book.length,() => wrongBook(book,bookTitle)));
  const entries = current.levels.map(level => {
    const locked = level > progress.unlocked, stars = progress.stars[level] || 0;
    const next = level === progress.unlocked && !stars;
    const difficulty = levelProfile(level);
    const i = (level - 1) % heroes.length;
    const hero = heroes[i].id === settings.hero1 ? heroes[(i + 25) % heroes.length] : heroes[i];
    return button([el('strong',null,'第 ' + level + ' 关'),
      game === 'arena' ? el('small',{class:'duel-rival'},heroArt(hero,false,true),hero.name) : null,
      level % chapterSize === 0 ? el('small',{class:'pill'},'首领关') : null,
      next ? el('small',{class:'level-next'},'推荐下一关') : null,
      el('small',null,'电脑正确率约 ' + pct(difficulty.accuracy)),
      !isWord && !grade ? el('small',null,contents(level)) : null,
      el('span',{class:'stars'},locked ? '🔒 未解锁' : '★'.repeat(stars) + '☆'.repeat(3 - stars))],() => {
      begin(list,'campaign',difficulty,hero.id,'第 ' + level + ' 关 · ' + hero.name,level);
    },{class:'level' + (locked ? ' locked' : next ? ' level-current' : ''),disabled:locked});
  });
  const map = el('section',{class:'panel campaign-map','aria-label':'关卡地图'},
    el('h2',null,'关卡地图'),
    el('p',{class:'muted'},'打赢电脑即可过关。正确率达到 90%，且剩余生命至少一半，可获三星。'),
    !progress.stars[progress.unlocked] ? el('p',{class:'level-next'},'下一站：第 ' + progress.unlocked + ' 关') : null,
    el('nav',{class:'chapter-picker','aria-label':'选择章节'},chapters.map((chapter,i) => button([
      el('strong',null,'第 ' + (i + 1) + ' 章'),
      el('small',null,chapter.locked ? '🔒 未解锁' : '通关 ' + chapter.cleared + ' / ' + chapterSize),
    ],() => changePage(i),{class:i === page ? 'selected' : '', 'aria-current':i === page ? 'step' : null}))),
    el('p',{class:'chapter-status'},'第 ' + current.levels[0] + ' 至 ' + current.levels.at(-1) + ' 关 · ⭐ ' +
      current.stars + ' / ' + chapterSize * 3 + ' · 已通关 ' + current.cleared + ' / ' + chapterSize),
    el('div',{class:'level-grid'},entries),
    el('div',{class:'actions center'},button('上一章',() => changePage(page - 1),{disabled:page === 0}),
      button('下一章',() => changePage(page + 1),{disabled:page === chapters.length - 1})));
  screen.append(header(arenaName() + ' · 单人闯关'),left,map);
}
function reviewRow(item, note) {
  const isMath = item.kind === 'math';
  const isSubject = item.kind === 'subject';
  return el('div',{class:'word-row'},el('strong',null,isMath ? item.expression + ' =' : isSubject ? item.prompt : item.en),
    el('span',null,(isMath ? item.result : isSubject ? item.answer : item.zh) + note),
    isMath || isSubject ? null : button('🔊',() => speak(item.en),{'aria-label':'朗读 ' + item.en}),
    el('details',{class:'review-explanation'},
      el('summary',null,'查看解析'),
      el('p',null,explainQuestion({word:item}))));
}
function wrongBook(words,title) {
  const sorted = [...words].sort((a,b) => b.wrong - a.wrong || questionKey(a).localeCompare(questionKey(b)));
  dialog(title + '（' + words.length + ' 个）',body => {
    const content = el('div',{class:'word-preview'});
    const nav = el('div',{class:'actions'});
    const draw = (page = 0, focus = null) => {
      const size = 8, pages = Math.max(1,Math.ceil(sorted.length / size));
      content.replaceChildren(...(sorted.length ? sorted.slice(page * size,(page + 1) * size).map(word =>
        reviewRow(word,' · 错 ' + word.wrong + ' 次')) : ['还没有记录，继续保持！']));
      const previous = button('上一页',() => draw(page - 1,'previous'),{disabled:page === 0});
      const next = button('下一页',() => draw(page + 1,'next'),{disabled:page + 1 === pages});
      nav.replaceChildren(previous,el('span',{role:'status'},'第 ' + (page + 1) + ' / ' + pages + ' 页'),next);
      if (focus) (focus === 'previous' && !previous.disabled || next.disabled ? previous : next).focus();
    };
    body.append(el('p',{class:'muted'},'答错或超时的题记在这里，错得多的排前面。'),content,nav);
    draw();
  });
}
function lists(screen) {
  screen.classList.add('duel-lobby');
  const args = new URLSearchParams(location.hash.split('?')[1] || '');
  const back = () => {
    if (draftDirty && !confirm('放弃未保存的修改？')) return;
    if (args.get('back') === 'setup') setSetupStep(0);
    else go('home','custom=1');
  };
  const body = el('div',null);
  const baseQuery = args.get('back') === 'setup' ? 'back=setup' : '';
  const query = (key, value) => [baseQuery,value ? key + '=' + encodeURIComponent(value) : ''].filter(Boolean).join('&');
  let filter = '全部';
  screen.append(header('词表管理',back),body);
  const browse = () => {
    draftDirty = false;
    editRoute(baseQuery);
    const file = el('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async event => {
      const entry = event.target.files[0];
      if (!entry) return;
      try {
        const {added,skipped} = importLists(await entry.text());
        browse();
        toast('已导入 ' + added + ' 份，跳过 ' + skipped + ' 份');
      } catch (error) {toast(error.message || '读取文件失败');}
    }});
    const cards = filtered(filter).map(list => wordListCard(list,editor));
    body.replaceChildren(el('div',{class:'panel'},
      tabs(listsFilter,filter,value => {filter = value; browse();}),
      el('div',{class:'list-grid'},cards.length ? cards : el('p',{class:'muted'},'这个分类还没有词表')),
      el('div',{class:'actions'},
        button('＋ 新建词表',() => editor(),{class:'primary'}),
        button('导出全部',() => {
          if (!userLists().length) {toast('没有可导出的用户词表'); return;}
          const href = URL.createObjectURL(new Blob([exportLists()],{type:'application/json'}));
          const a = el('a',{href,download:'单词擂台词表-' + new Date().toISOString().slice(0,10).replaceAll('-','') + '.json'});
          a.click();
          setTimeout(() => URL.revokeObjectURL(href),1000);
        }),button('导入',() => file.click()),file)));
  };
  function editor(original, copy = false) {
    const readonly = original?.builtin && !copy;
    editRoute(original && !copy ? query('id',original.id) : query('mode','new'));
    const draft = {id:copy ? null : original?.id,name:original ? original.name + (copy ? '（副本）' : '') : '',
      grade:original?.grade || '小学',unit:original?.unit || ''};
    draftDirty = copy;
    const update = (key,value) => {draft[key] = value; draftDirty = true;};
    const value = original?.words.map(w => w.en + '\t' + w.zh).join('\n') || '';
    const input = el('textarea',{rows:15,readonly,placeholder:'hurt 伤害\noften,经常\nhardly ever\t几乎从不'},value);
    const preview = el('div',{class:'preview'});
    const snapshot = () => {
      if (readonly || (original && input.value === value)) {
        return {words:original.words,errors:[],duplicates:[]};
      }
      const result = parseWords(input.value);
      const prior = new Map(original?.words.map(w => [w.en.toLowerCase(),w.pic]));
      for (const word of result.words) {
        const pic = prior.get(word.en.toLowerCase());
        if (pic) word.pic = pic;
      }
      return result;
    };
    const redraw = () => {
      const {words,errors,duplicates} = snapshot();
      preview.replaceChildren(el('h3',null,'识别 ' + words.length + ' 个词'),
        duplicates.length ? el('p',{class:'muted'},duplicates.length + ' 个重复已合并：' + duplicates.join('、')) : null,
        errors.length ? el('div',{class:'error'},errors.map(({line,text,reason}) => el('p',null,'第 ' + line + ' 行：' + text + ' — ' + reason))) : null,
        !canPlay(words) ? el('p',{class:'muted'},'至少要 4 个不同的英文和中文词条才能用于对战。') : null,
        el('div',{class:'word-preview'},words.map(word => el('div',{class:'word-row'},el('strong',null,word.en),
          el('span',null,word.zh),button('🔊',() => speak(word.en),{'aria-label':'朗读 ' + word.en})))));
    };
    input.addEventListener('input',() => {draftDirty = true; redraw();});
    const cancel = () => {
      if (!draftDirty || confirm('放弃未保存的修改？')) browse();
    };
    body.replaceChildren(el('section',{class:'panel'},
      el('h2',null,readonly ? '内置词表' : original && !copy ? '编辑词表' : '新建词表'),
      readonly ? el('p',{class:'muted'},'内置词表不能直接修改，可以复制一份。') : null,
      el('div',{class:'meta-grid'},
        textField('名称',draft.name,v => update('name',v),{readonly,maxlength:80}),
        readonly ? el('div',null,'学段：' + draft.grade) : picker('学段',grades.map(g => [g,g]),draft.grade,v => update('grade',v)),
        textField('单元',draft.unit,v => update('unit',v),{readonly,maxlength:80})),
      el('div',{class:'editor-grid'},
        field('每行一个：英文 + 中文，可用空格、逗号、Tab，支持从 Excel 粘贴两列。',input),preview),
      el('div',{class:'actions'},
        readonly ? button('复制一份来改',() => editor(original,true),{class:'primary'}) : button('保存',() => {
          const {words,errors} = snapshot();
          if (!draft.name.trim()) {toast('请给词表填写名称');return;}
          if (!words.length || errors.length) {toast('请填写词条并修正问题行');return;}
          saveList({...draft,name:draft.name.trim(),unit:draft.unit.trim(),words});
          browse();
          toast('已保存');
        },{class:'primary'}),
        original && !original.builtin && !copy ? button('删除',() => {
          if (confirm('删除「' + original.name + '」？删除后无法恢复。')) {deleteList(original.id); browse(); toast('已删除');}
        },{class:'danger'}) : null,button(readonly ? '返回列表' : '取消',cancel))));
    redraw();
  }
  const item = listFor(args.get('id'));
  if (item) editor(item);
  else if (args.get('mode') === 'new') editor();
  else browse();
}

function gameBoard(match,engine) {
  const mode = match.game;
  const totals = {shoot:'击落',maze:'路口',stack:'层',fish:'条鱼',match:'组',board:'格',runner:'格',defense:'波'};
  const board = el('section',{class:'game-board game-' + mode,'aria-label':games[mode].name});
  const clock = el('strong',{class:'game-clock'});
  const compactClock = el('strong',{class:'game-clock compact-clock'});
  const forkLabels = {maze:{supply:'补给 · +1 机会',map:'地图 · 少 1 选项'},
    board:{steady:'稳路 · 2–4 格',fast:'快线 · 1 或 6 格'}};
  const resourceLabels = {snake:{up:'↑ 上',right:'→ 右',down:'↓ 下',left:'← 左'},
    defense:{tower:'造塔',repair:'修城墙'},race:{steady:'稳行',drift:'漂移',boost:'氮气'},
    tug:{pull:'稳拉',power:'猛拉',brace:'扎稳'},fish:{shallow:'浅水',deep:'深水',slack:'放线',reel:'收竿'},
    runner:{steady:'稳跑',leap:'跳跃',slide:'滑铲'},
    shoot:{single:'单发',burst:'连射',pierce:'穿甲'},balloon:{bank:'稳爆',chain:'攒串'}};
  const platformLabels = {solid:'石台',bonus:'莲台',cracked:'裂台',finish:'终点'};
  const scenes = engine.state.map((state,i) => {
    const detail = el('span',{class:'game-progress'});
    const manual = !match.bot || i === 0;
    const score = Object.hasOwn(scoreRoundSeconds,mode) ? el('div',{class:'stage-score','aria-hidden':true},
      el('span',null,games[mode].icon),el('strong',null,'0')) : null;
    const field = el('div',{class:mode === 'board' ? 'game-field board-track' : 'game-field',
      'aria-hidden':mode !== 'dig' || !manual ? true : null});
    const cells = mode === 'dig' ? Array.from({length:12},(_,cell) => manual ?
      button('？',() => engine.selectDig(i,cell)) : el('span')) :
      mode === 'jump' ? Array.from({length:4},() => el('span',{class:'jump-platform'},el('small'))) :
      mode === 'maze' || mode === 'snake' ? Array.from({length:16},() => el('span')) :
      mode === 'runner' ? Array.from({length:engine.target + 1},(_,i) => el('span',null,i === engine.target ? '旗' :
        i === 0 ? '始' : i % 4 === 0 ? '★' : (i - 1) % 4 < 2 ? '▴' : '⌂')) :
      mode === 'board' ? boardRoute.map(([x,y],i) => el('span',{
        style:'grid-column:' + (x + 1) + ';grid-row:' + (y + 1),class:boardEffect(i) ? 'board-bonus' : '',
      },i === 0 ? '始' : i === engine.target ? '终' : boardEffect(i) ? '+1' : i)) :
      Object.hasOwn(totals,mode) ? Array.from({length:engine.target},() => el('span')) : [];
    const marker = el('span',{class:'game-marker'},mode === 'jump' ? '🐸' : '🏎️');
    const jumpControls = mode === 'jump' && manual ? ['short','long'].map(choice =>
      button('',() => engine.selectJump(i,choice),{'data-jump':choice})) : [];
    const jumpStatus = mode === 'jump' ? el('small',{class:'jump-status',role:'status'}) : null;
    const stackGuide = mode === 'stack' ? el('strong',{class:'stack-guide'}) : null;
    const stackChoices = mode === 'stack' && manual ? ['左','中','右'].map((name,j) =>
      button(name,() => engine.selectStack(i,j - 1),{'aria-label':'方块落在' + name + '侧'})) : [];
    const forkButtons = manual ? Object.entries(forkLabels[mode] ?? {}).map(([choice,label]) =>
      button(label,() => engine.selectFork(i,choice),{'data-fork':choice})) : [];
    const fork = forkButtons.length ? el('div',{class:'route-fork',hidden:true},forkButtons) : null;
    const resourceButtons = manual ? Object.entries(resourceLabels[mode] ?? {}).map(([choice,label]) =>
      button(label,() => engine.selectResource(i,choice),{'data-resource':choice})) : [];
    const resourceGuide = Object.hasOwn(resourceLabels,mode) || mode === 'mole' ? el('small',{class:'resource-guide'}) : null;
    for (const cell of cells) field.append(cell);
    if (mode === 'race') field.append(marker);
    return {state,detail,field,cells,marker,stackGuide,stackChoices,manual,fork,forkButtons,resourceButtons,resourceGuide,
      jumpControls,jumpStatus,score,
      panel:el('div',{class:'game-lane'},
      el('strong',null,match.names[i]),detail,mode === 'dig' && manual ? el('small',{class:'dig-keys'},i ? '作答：J K L ;' : '作答：A S D F') : null,
      mode === 'tug' ? null : score ?? field,
      jumpControls.length ? el('div',{class:'jump-controls'},jumpControls) : null,jumpStatus,stackGuide,
      stackChoices.length ? el('div',{class:'stack-choices'},stackChoices) : null,fork,resourceGuide,
      resourceButtons.length ? el('div',{class:'resource-actions'},resourceButtons) : null)};
  });
  const rope = el('div',{class:'game-rope','aria-hidden':true},el('span',null,'🚩'));
  const ropeStatus = el('strong',{class:'rope-status',role:'status'});
  board.append(el('div',{class:'game-heading'},el('strong',null,games[mode].name),el('span',null,games[mode].rule),
    engine.duration ? clock : null));
  if (mode === 'tug') board.append(rope,ropeStatus);
  board.append(el('div',{class:'game-lanes'},scenes.map(scene => scene.panel)));
  function render(now) {
    if (engine.duration) {
      const seconds = Math.ceil((engine.status === 'ready' ? engine.duration : engine.remaining(now)) / 1000);
      const text = '剩 ' + seconds + ' 秒';
      if (clock.textContent !== text) for (const timer of [clock,compactClock]) {
        timer.textContent = text;
        timer.classList.toggle('clock-ending',seconds <= 5);
      }
    }
    if (mode === 'tug') {
      const distance = Math.abs(engine.pull);
      const leader = match.names[engine.tugLeader];
      const point = distance >= engine.target - 2;
      const text = !distance ? '旗帜回到中线' : point ? '赛点 · ' + leader + '还差 ' + (engine.target - distance) + ' 格' :
        engine.tugReversal ? '反超！' + leader + '拉过中线' : leader + '领先';
      rope.style.setProperty('--pull',(engine.pull * 8) + '%');
      rope.classList.toggle('rope-highlight',point || engine.tugReversal);
      if (ropeStatus.textContent !== text) ropeStatus.textContent = text;
    }
    for (const [i,{state,detail,cells,marker,stackGuide,stackChoices,manual,fork,forkButtons,resourceButtons,resourceGuide,panel,
      jumpControls,jumpStatus,score}] of scenes.entries()) {
      const {progress,lives,opened} = state;
      const {phase,feedback} = engine.players[i];
      if (score && score.lastElementChild.textContent !== String(progress)) score.lastElementChild.textContent = progress;
      detail.textContent = mode === 'snake' ? (progress + 1) + ' / ' + (engine.target + 1) + ' 节' :
        mode === 'defense' ? '已守住 ' + progress + ' / ' + engine.target + ' 波 · 塔 ' + state.towers + ' · 城墙 ' + lives + ' / 3' :
        mode === 'balloon' ? progress + ' 分' + (feedback ? ' · ' + state.popMove : '') :
        mode === 'jump' ? progress + ' / ' + engine.target + ' 步 · ' + lives + ' 条命' :
        mode === 'maze' ? progress + ' / ' + engine.target + ' 路口 · 剩余 ' + lives + ' 次机会' +
          (progress === 2 && state.mazeRoute === 'map' ? ' · 地图排除一项' : '') :
        mode === 'runner' ? progress + ' / ' + engine.target + ' 格' +
          (progress < engine.target ? ' · 前方：' + (engine.runnerObstacle(i) === 'leap' ? '跨栏' : '低门') : ' · 到达终点') :
        mode === 'race' ? progress + '%' + (progress < engine.target ? engine.nextStride(i) === engine.target - progress ?
          ' · 冲刺！答对即到终点' : ' · 答对前进 ' + engine.nextStride(i) + '%' : '') :
        mode === 'dig' ? progress + ' / 3 宝石' :
        engine.duration ? progress + ' 分' : Object.hasOwn(totals,mode) ? progress + ' / ' + engine.target + ' ' + totals[mode] +
          (mode === 'board' && state.roll ? ' · 🎲 ' + state.roll + ' 点' + (state.boardBonus ? ' · 补给 +1 格' : '') : '') +
          (mode === 'fish' && feedback ? ' · ' + state.fishMove : '') :
          Math.max(0,(i === 0 ? -1 : 1) * engine.pull) + ' / 5';
      if (fork) {
        fork.hidden = !engine.forkOptions(i).length;
        for (const btn of forkButtons) {
          btn.setAttribute('aria-pressed',state.forkChoice === btn.dataset.fork);
          btn.disabled = phase !== 'answering' || engine.status !== 'fighting';
        }
      }
      if (mode === 'mole') {
        const surfaced = phase === 'answering' && engine.status === 'fighting' && engine.moleSurfaced(i,now);
        panel.classList.toggle('mole-surfaced',surfaced);
        const text = feedback?.correct ? '命中 · +' + state.molePoints + ' 分' :
          surfaced ? '冒头！命中 +2 分' : '伏地 · 命中 +1 分';
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
      }
      if (mode === 'shoot' || mode === 'balloon') {
        const shooting = mode === 'shoot';
        const text = shooting ? (feedback ? state.shotMove : engine.flightTarget(i) === 'armor' ? '装甲机' : '轻型机') +
          ' · 弹药 ' + state.ammo + '/2' :
          '未入账 ' + state.pending + ' 分' + (feedback?.correct ? '' : ' · 只比入账分');
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
        for (const btn of resourceButtons) {
          btn.setAttribute('aria-pressed',(shooting ? state.shot : state.pop) === btn.dataset.resource);
          btn.disabled = engine.status !== 'fighting' || phase !== 'answering' ||
            shooting && state.ammo < 2 && btn.dataset.resource !== 'single';
        }
      }
      if (mode === 'tug' || mode === 'fish' || mode === 'runner') {
        const selected = {tug:state.tugChoice,fish:state.fishChoice,runner:state.runChoice}[mode];
        const text = mode === 'fish' ?
          (state.line === 'tight' ? '线紧 · 要放线' : state.line === 'loose' ? '线松 · 可收竿' : '浅水稳 · 深水有大鱼') :
          '体力 ' + state.stamina + '/2' + (mode === 'tug' && state.guard ? ' · 已扎稳' : '') +
            (feedback ? ' · ' + (mode === 'tug' ? state.tugMove : state.runMove) : '');
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
        const options = mode === 'fish' ? engine.fishOptions(i) : null;
        for (const btn of resourceButtons) {
          const key = btn.dataset.resource;
          btn.hidden = Boolean(options && !options.includes(key));
          btn.setAttribute('aria-pressed',selected === key);
          btn.disabled = engine.status !== 'fighting' || phase !== 'answering' ||
            !state.stamina && ['power','leap','slide'].includes(key);
        }
      }
      if (mode === 'snake') {
        const moves = engine.snakeMoves(i), selected = engine.snakeMove(i,moves);
        const text = feedback ? feedback.correct ? state.snakeHazard ? state.snakeHazard + '，没有吃到食物' : '吃到食物，长一节' :
          '没有吃到正确食物，最多缩短一节' : selected.hazard ? '这个方向会' + selected.hazard : '箭头所指的空格可以走';
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
        for (const btn of resourceButtons) {
          const move = moves.find(move => move.direction === btn.dataset.resource);
          btn.setAttribute('aria-pressed',move === selected);
          btn.classList.toggle('unsafe',!!move.hazard);
          btn.disabled = phase !== 'answering' || engine.status !== 'fighting';
          const label = resourceLabels.snake[move.direction] + ' · ' + (move.hazard || '安全');
          if (btn.textContent !== label) btn.textContent = label;
        }
        for (const [index,cell] of cells.entries()) {
          cell.classList.toggle('snake-body',state.body.includes(index));
          cell.classList.toggle('snake-head',state.head === index);
          cell.classList.toggle('snake-next',!selected.hazard && selected.cell === index);
        }
      } else if (mode === 'defense') {
        const text = feedback ? state.defenseAction : progress < engine.target ?
          '第 ' + (progress + 1) + ' 波：再造 ' + (2 - state.clears) + ' 座塔可击退' : '五波已守完';
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
        for (const btn of resourceButtons) {
          btn.setAttribute('aria-pressed',(state.defenseChoice ?? 'tower') === btn.dataset.resource);
          btn.disabled = phase !== 'answering' || engine.status !== 'fighting' ||
            (btn.dataset.resource === 'repair' && lives >= 3);
        }
        for (const [index,cell] of cells.entries()) {
          cell.classList.toggle('scored',index < progress);
          cell.classList.toggle('wave-current',index === progress);
        }
      } else if (mode === 'race') {
        const text = feedback ? state.raceMove : progress === engine.target ? '到达终点' :
          (engine.racePlan(i).curve ? '前方弯道' : '前方直道') + ' · 氮气 ' + state.nitro + '/2';
        if (resourceGuide.textContent !== text) resourceGuide.textContent = text;
        for (const btn of resourceButtons) {
          btn.setAttribute('aria-pressed',state.gear === btn.dataset.resource);
          btn.disabled = phase !== 'answering' || engine.status !== 'fighting' ||
            (btn.dataset.resource === 'boost' && !state.nitro);
        }
      } else if (mode === 'runner') {
        for (const [index,cell] of cells.entries()) {
          cell.classList.toggle('scored',index <= state.checkpoint);
          cell.classList.toggle('runner-at',index === progress);
          cell.classList.toggle('runner-next',index === progress + 1);
        }
      } else if (mode === 'maze') {
        const route = mazeRoute.map(([x,y],step) => {
          const [col,row] = step === 2 && state.mazeRoute === 'map' ? mazeBranch : [x,y];
          return row * 4 + col;
        });
        for (const [index,cell] of cells.entries()) {
          const step = route.indexOf(index);
          cell.classList.toggle('maze-fork-tile',progress === 1 && (step === 2 || index === mazeBranch[1] * 4 + mazeBranch[0]));
          cell.classList.toggle('visited',step >= 0 && step <= progress);
          cell.classList.toggle('at',step === progress);
          cell.classList.toggle('exit',step === engine.target);
        }
      } else if (mode === 'board') {
        for (const [step,cell] of cells.entries()) {
          cell.classList.toggle('at',step === progress);
          cell.classList.toggle('exit',step === engine.target);
        }
      } else if (mode === 'stack') {
        const preview = engine.stackPreview(i);
        const text = feedback?.correct && !state.stackStable ? '答对了，但重心偏出，未加层' :
          (preview.width === 3 ? '宽块' : '窄块') + (preview.stable ? ' · 落点稳' : ' · 落点会翻');
        if (stackGuide.textContent !== text) stackGuide.textContent = text;
        for (const [j,btn] of stackChoices.entries()) {
          btn.setAttribute('aria-pressed',j - 1 === preview.position);
          btn.disabled = phase !== 'answering' || engine.status !== 'fighting';
        }
        for (const [j,cell] of cells.entries()) {
          const block = state.blocks[j] ?? (j === progress ? preview : null);
          cell.classList.toggle('scored',j < progress);
          cell.classList.toggle('stack-preview',j === progress);
          cell.classList.toggle('stack-unstable',j === progress && !preview.stable);
          if (block) {
            cell.style.setProperty('--block-width',block.width === 3 ? '44%' : '24%');
            cell.style.setProperty('--block-shift',block.position * 16 + '%');
          }
        }
      } else if (Object.hasOwn(totals,mode)) {
        for (const [index,cell] of cells.entries()) cell.classList.toggle('scored',index < progress);
      }
      if (mode === 'jump') {
        const canJump = phase === 'answering' && engine.status === 'fighting';
        const plan = engine.jumpPlan(i);
        for (const [offset,cell] of cells.entries()) {
          const step = progress + offset, platform = jumpPlatform(step);
          cell.hidden = step > engine.target;
          cell.dataset.platform = platform;
          cell.classList.toggle('jump-landing',canJump && offset === plan.steps);
          const label = step === 0 ? '起点' : platformLabels[platform];
          const text = step + ' · ' + label;
          if (cell.firstElementChild.textContent !== text) cell.firstElementChild.textContent = text;
        }
        if (marker.parentElement !== cells[0]) cells[0].append(marker);
        for (const btn of jumpControls) {
          const choice = btn.dataset.jump, {steps,platform,miss,landingCost} = engine.jumpPlan(i,choice);
          const text = (choice === 'short' ? '短跳' : '冲刺') + ' +' + steps + ' · ' + platformLabels[platform] +
            '（错 −' + miss + ' 命' + (landingCost ? '，落地 −1 命' : platform === 'bonus' ? '，落地补命' : '') + '）';
          if (btn.textContent !== text) btn.textContent = text;
          btn.disabled = !canJump || !steps;
          btn.setAttribute('aria-pressed',(state.jumpChoice ?? 'short') === choice);
        }
        const text = feedback ? state.jumpFeedback : canJump ?
          (state.jumpChoice === 'long' ? '冲刺' : '短跳') + '落点：第 ' + (progress + plan.steps) + ' 步 · ' + platformLabels[plan.platform] : '';
        if (jumpStatus.textContent !== text) jumpStatus.textContent = text;
      }
      if (mode === 'race') {
        marker.style.setProperty('--position',(progress / engine.target * 100) + '%');
        marker.classList.toggle('race-boost',engine.players[i].combo >= 2);
      }
      if (mode === 'dig') for (const [index,cell] of cells.entries()) {
        const dug = opened.includes(index), gem = dug && state.gems.has(index);
        const clue = !gem && (dug || state.surveyed.includes(index)) ? engine.digClue(i,index) : null;
        const selected = index === engine.digTarget(i);
        const label = gem ? '' : String(clue ?? '？');
        if (gem && !cell.firstElementChild) cell.replaceChildren(el('span',{class:'dig-gem','aria-hidden':true}));
        else if (!gem && cell.textContent !== label) cell.textContent = label;
        cell.classList.toggle('dug',dug);
        cell.classList.toggle('dig-clue',clue != null);
        cell.classList.toggle('dig-target',selected);
        if (manual) {
          cell.disabled = dug || phase !== 'answering' || engine.status !== 'fighting';
          cell.setAttribute('aria-pressed',selected);
          cell.setAttribute('aria-label','第 ' + (Math.floor(index / 4) + 1) + ' 行第 ' + (index % 4 + 1) +
            ' 列：' + (gem ? '已找到宝石' : clue != null ? '相邻宝石 ' + clue + ' 颗' : '未勘察'));
        }
      }
    }
  }
  function animate(event) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const {marker,field,cells,state,score} = scenes[event.side];
    if (score && event.type === 'correct') {
      score.animate([{scale:1},{scale:1.08},{scale:1}],{duration:320});
    }
    if (mode === 'jump' && ['correct','wrong','timeout'].includes(event.type)) {
      render(engine.now);
      marker.animate([{translate:'0 0'},{translate:'0 ' + (event.type === 'correct' ? '-1.25rem' : '1rem')},{translate:'0 0'}],{duration:350});
    } else if (mode === 'stack' && (event.type !== 'correct' || !state.stackStable)) {
      field.animate([{rotate:'0deg'},{rotate:'-5deg'},{rotate:'5deg'},{rotate:'0deg'}],{duration:320});
    } else if ((mode === 'shoot' || mode === 'fish' || mode === 'stack') && event.type === 'correct') {
      cells[state.progress - 1]?.animate([{scale:'.25',translate:'0 -.55rem'},{scale:'1',translate:'0 0'}],{duration:260});
    } else if (mode === 'balloon' && event.type === 'correct') {
      const answer = screenOption(event.side,engine.players[event.side].question.answer);
      answer?.animate([{scale:'1'},{scale:'1.12'},{scale:'1'}],{duration:280});
    } else if (mode === 'board' && event.type === 'correct') {
      cells[state.progress].animate([{scale:.7},{scale:1.2},{scale:1}],{duration:360});
    }
  }
  function screenOption(side,choice) {
    return app.querySelectorAll('.side-' + side + ' .options button')[choice];
  }
  render(0);
  return {board,render,animate,compactClock};
}
function battle(screen) {
  if (!currentMatch(activeMatch)) {
    const previous = getArenaSession('match');
    if (currentMatch(previous)) {
      screen.append(header(previous.name,() => returnHomeAfterMatch(previous)),el('section',{class:'panel'},el('h2',null,'本局未继续'),
        el('p',null,'刷新后不会恢复已答题目，可使用原玩法、题库、对手和规则重新开始。'),
        button('按原设置重开',() => replayMatch(previous),{class:'primary','data-replay-match':''})));
      return;
    }
    if (grade) {
      screen.append(header(arenaName()),el('p',{class:'panel'},'请先从首页开始一局。'));
      return;
    }
    if (arena !== 'word') {
      screen.append(header(arenaName()),el('p',{class:'panel'},'正在准备题库…'));
      begin(null,'human',null,settings.hero2,settings.name2);
      return;
    }
    const selected = listFor(settings.listId);
    const list = selected && canPlay(selected.words) ? selected : allLists()[0];
    activeMatch = createMatch(list,'human',null,settings.hero2,settings.name2);
  }
  const match = activeMatch;
  putArenaSession('match',replayInfo(match));
  const mini = match.game !== 'arena';
  const engine = mini ? new SideGame(match.items,match.config,match.bot,match.game) : new Battle(match.items,match.config,match.bot);
  screen.classList.add('stage-battle');
  const timedDuel = !!engine.duration && match.kind === 'human' && match.game !== 'dig';
  if (match.game === 'dig') screen.classList.add('dig-duel');
  const turns = engine.turn !== null;
  const privateAnswers = !mini && match.kind === 'human' && !turns;
  if (!mini && match.kind === 'human') screen.classList.add('local-arena');
  if (timedDuel) screen.classList.add('timed-duel');
  const sceneChoices = ['shoot','mole','balloon','fish','maze'].includes(match.game);
  if (sceneChoices) screen.classList.add('scene-duel');
  const scene = mini ? gameBoard(match,engine) : null;
  if (!mini) screen.classList.add('duel-screen');
  const art = arenaArt(match.game,match.heroes);
  const {config:rules} = match;
  const {maxHp,superCharge} = rules;
  const overlay = el('div',{class:'battle-overlay'});
  const notice = el('div',{class:'battle-notice','aria-live':'polite'});
  const exit = () => {
    if (match.returnHash) returnHomeAfterMatch(match);
    else if (match.kind === 'bot' && !match.daily) setSetupStep(0);
    else go(match.kind === 'campaign' ? 'levels' : 'home',match.isWord ? 'custom' : '');
  };
  let frame, koTimer, active = true;
  let started = performance.now() + 3000, lastCount = 4, lastStatus = '';
  function enterNumber(side,key) {
    const player = engine.players[side];
    if (engine.status !== 'fighting' || (side === 1 && match.bot) ||
        player.phase !== 'answering' || player.question.mode !== 'number') return false;
    const input = sides[side].numberInput;
    if (/^\d$/.test(key)) {
      if (input.value.length < 3) input.value = input.value === '0' ? key : input.value + key;
    } else if (key === 'Backspace') input.value = input.value.slice(0,-1);
    else if (key === 'Delete') input.value = '';
    else if (key === 'Enter' && input.value) playEvent(engine.answer(side,Number(input.value),performance.now()));
    return true;
  }
  function drawPause(confirm = false) {
    const primary = confirm ? button('确认重开',() => go('battle'),{class:'primary','data-battle-confirm':''}) :
      button('继续',pause,{class:'primary','data-battle-resume':''});
    overlay.replaceChildren(el('section',{class:'panel pause',role:'dialog','aria-modal':'true',
      'aria-label':confirm ? '确认重开' : '对战暂停'},
    el('h2',null,confirm ? '确认重开本局？' : '对战暂停'),
    confirm ? el('p',null,'本局进度会清除，已保存的成绩不受影响。') : null,
    el('div',{class:'actions center'},primary,
      confirm ? button('取消',() => drawPause(),{'data-battle-cancel':''}) :
        button('重新开始',() => drawPause(true),{'data-battle-restart':''}),
      confirm ? null : button('退出',exit))));
    (confirm ? overlay.querySelector('[data-battle-cancel]') : primary).focus();
  }
  function pause() {
    const now = performance.now();
    if (overlay.dataset.pause === 'true') {
      if (engine.status === 'ready') {
        started += now - Number(overlay.dataset.at);
        lastCount = 4;
      } else {
        engine.resume(now);
        overlay.hidden = true;
        if (settings.bgm) startMusic();
      }
      overlay.dataset.pause = 'false';
      bar.inert = fight.inert = false;
      pauseButton.focus();
    } else if (engine.status === 'fighting' || engine.status === 'ready') {
      engine.pause(now);
      overlay.dataset.pause = 'true';
      overlay.dataset.at = now;
      overlay.hidden = false;
      bar.inert = fight.inert = true;
      drawPause();
      stopMusic();
      stopSpeech();
    }
  }
  const pauseButton = button('暂停',pause,{'aria-label':'暂停对战（空格或 Escape）'});
  const sides = match.heroes.map((hero,side) => {
    const art = heroArt(hero,false,!mini);
    const hp = el('div',{class:'hp-fill'});
    const hpLabel = el('strong',{class:'hp-label'});
    const shield = el('span',{class:'shields'});
    const combo = el('span',{class:'combo'});
    const energy = mini ? null : el('span',{class:'duel-energy'});
    const feedback = el('p',{class:'feedback','aria-live':'polite'});
    const runnerMove = game === 'runner' ? el('p',{class:'runner-move',hidden:true,'aria-live':'polite'}) : null;
    const prompt = el('div',{class:game === 'match' ? 'prompt pair-prompts' : 'prompt',tabindex:turns ? -1 : null});
    const clock = el('span',{class:'clock'});
    const retry = el('span',{class:'retry'});
    const options = [0,1,2,3].map(i => button('—',() => playEvent(engine.answer(side,i,performance.now())),{disabled:true}));
    const choices = el('div',{class:'options ' + game + '-options'},options);
    const computer = side === 1 && !!match.bot;
    const numberInput = el('input',{class:'number-input',type:'text',inputmode:'none',readonly:true,placeholder:'？',
      'aria-label':match.names[side] + '的数字答案',disabled:true});
    const numberButtons = computer ? [] : ['7','8','9','4','5','6','1','2','3','Backspace','0','Enter']
      .map(key => button(key === 'Enter' ? '提交' : key === 'Backspace' ? '⌫' : key,() => enterNumber(side,key),
        {disabled:true,'aria-label':key === 'Backspace' ? '删除一位' : key === 'Enter' ? '提交数字答案' : key}));
    const keypad = el('div',{class:'numeric-pad','data-side':side,hidden:true},numberInput,
      computer ? null : el('div',{class:'number-buttons'},numberButtons));
    const guide = el('small',null,computer ? '电脑自动答题' : '');
    const superMove = button('必杀技',() => playEvent(engine.super(side,performance.now())),{class:'super',disabled:true});
    const heading = el('div',{class:'fighter-header',style:'--hero:' + hero.color},art,el('div',{class:'fighter-meta'},
      el('h2',null,match.names[side]),el('span',null,hero.name),mini ? null : el('div',{class:'hp',role:'meter','aria-label':'生命值','aria-valuemin':0,'aria-valuemax':maxHp},hp,hpLabel),
      el('div',{class:'fighter-tags'},mini ? null : shield,energy,combo)));
    const panel = el('section',{class:'fighter side-' + side,style:'--hero:' + hero.color,hidden:turns && side !== engine.turn,
      'aria-label':mini ? null : match.names[side] + '答题区'},
      mini ? heading : null,
      el('section',{class:'question'},el('div',{class:'question-meta'},retry,clock),prompt,choices,keypad,feedback,runnerMove),
      el('div',{class:'fighter-foot'},mini ? null : superMove,guide));
    return {panel,heading,art,hp,hpLabel,shield,energy,combo,feedback,prompt,clock,retry,choices,options,
      keypad,numberInput,numberButtons,guide,superMove,runnerMove,question:null,phase:null};
  });
  const bar = el('header',{class:'bar battle-bar'},pauseButton,
    timedDuel ? scene.compactClock : null,
    el('div',{class:'battle-topic'},el('strong',null,match.name),el('span',{class:'muted'},
      ' · ' + match.topic + ' · ' + (match.isWord ? modeLabels[rules.mode] :
        numberFormat() ? mathFormats[rules.mathFormat] : subject === 'word' && grade ? '识词 · 看图与文字' : '四选一'))),
    toolbar());
  const turnStatus = el('strong',{'aria-live':'polite'});
  const turnHp = el('span');
  const nextTurn = button('下一位／结算',event => {
    const now = performance.now();
    playEvent(engine.advanceTurn(now));
    if (engine.status !== 'fighting') return;
    render(now);
    if (event.detail === 0) sides[engine.turn].prompt.focus({preventScroll:true});
  },{class:'primary','data-next-turn':'',hidden:true});
  const help = !mini && !match.bot ? el('p',{class:'duel-help'},turns ?
    (rules.mathFormat === 'number' ? '轮到你时，用数字键和 Enter 作答，或点屏幕数字键。' :
      '轮到你时，用 A S D F 或点选项作答。') + '看完反馈后点交接。' :
    (rules.mathFormat === 'number' ? '玩家一用数字键，玩家二用小键盘；都可点屏幕数字键。' :
      '点选项即可作答；键盘：玩家一 A S D F，玩家二 J K L ;。')) : null;
  const arenaStage = !mini ? el('section',{class:'game-board illustrated-stage','aria-label':'擂台场景'},art.stage) : null;
  if (mini && art) {
    scene.board.classList.add('illustrated-stage');
    scene.board.querySelector('.game-heading').after(art.stage);
  }
  const hud = mini ? null : el('div',{class:'duel-hud'},sides[0].heading,el('span',{class:'duel-versus','aria-hidden':'true'},'VS'),sides[1].heading);
  const fight = el('div',{class:'battle-content'},hud,scene?.board ?? arenaStage,
    mini ? null : notice,
    turns ? el('div',{class:'turn-status'},turnStatus,turnHp) : null,help,
    timedDuel ? el('p',{class:'narrow-duel-tip'},'长题可横屏并排作答。') : null,
    el('div',{class:'fight-grid' + (match.bot ? ' duel-bot' : turns ? ' duel-turns' : '')},sides.map(side => side.panel)),
    turns ? nextTurn : null,mini ? null : el('p',{class:'duel-rules'},'连对提高伤害 · 答错给对手回血 · 三连可放必杀'));
  screen.append(bar);
  screen.append(fight,overlay);
  function render(now) {
    art?.update(engine);
    scene?.render(now);
    if (turns) {
      const activeName = '当前：' + match.names[engine.turn];
      if (turnStatus.textContent !== activeName) turnStatus.textContent = activeName;
      const hpText = engine.players.map((player,i) => match.names[i] + '生命 ' + player.hp).join(' · ');
      if (turnHp.textContent !== hpText) turnHp.textContent = hpText;
      nextTurn.hidden = engine.status !== 'fighting' || engine.players[engine.turn].phase !== 'feedback';
    }
    for (const [i,ui] of sides.entries()) {
      const player = engine.players[i], q = player.question;
      const computer = i === 1 && !!match.bot;
      const numeric = q?.mode === 'number';
      if (turns) ui.panel.hidden = i !== engine.turn;
      const disabled = engine.status !== 'fighting' || player.phase !== 'answering' || computer;
      ui.hp.style.width = (100 * player.hp / maxHp) + '%';
      ui.hp.classList.toggle('low',player.hp < maxHp / 4);
      ui.hp.parentElement?.setAttribute('aria-valuenow',player.hp);
      ui.hpLabel.textContent = player.hp + ' / ' + maxHp;
      ui.shield.textContent = '◆'.repeat(player.shields);
      ui.combo.textContent = player.combo >= 2 ? '连击 ×' + player.combo : '';
      const meter = '●'.repeat(player.charge) + '○'.repeat(superCharge - player.charge);
      if (ui.energy) ui.energy.textContent = '能量 ' + meter;
      ui.superMove.textContent = (player.charge === superCharge ? '释放必杀 ' : '必杀蓄力 ') + meter;
      ui.superMove.disabled = mini || !engine.canUseSuper(i) || computer;
      ui.clock.textContent = player.phase === 'done' ? '答题结束' : player.limitMs && q
        ? Math.max(0,Math.ceil((player.limitMs - (now - player.started)) / 1000)) + ' 秒' : '不限时';
      if (q && q !== ui.question) {
        ui.question = q;
        if (game === 'match') {
          const {pairs,pairIndex,matchedPairs} = engine.state[i];
          const focused = ui.prompt.contains(document.activeElement);
          ui.prompt.replaceChildren(...pairs.map((pair,j) => button(questionImage(pair.promptImage,pair.prompt),() => {
            engine.selectPair(i,j);
          },{
            'data-pair':j,class:j === pairIndex ? 'pair-active' : '',hidden:matchedPairs.has(j),
            'aria-current':j === pairIndex ? 'true' : null,'aria-pressed':j === pairIndex,
          })));
          if (focused && !disabled) ui.prompt.querySelector('.pair-active')?.focus();
        } else ui.prompt.replaceChildren(questionImage(q.promptImage,q.prompt));
        ui.prompt.classList.toggle('picture',q.mode === 'pic2en');
        const isMath = q.word.kind === 'math';
        const isSubject = q.word.kind === 'subject';
        ui.prompt.classList.toggle('math-prompt',isMath);
        ui.prompt.classList.toggle('subject-prompt',isSubject);
        ui.retry.textContent = q.promptImage ? '看图选词' : q.optionImages?.some(Boolean) ?
          (game === 'match' ? '图文配对' : '看词选图') : q.retry ? (isMath || isSubject ? '错题再挑战' : '错词再挑战') :
          isSubject ? (match.arena === 'grade2' ? subjects[q.word.subject] + ' · ' : '') + q.word.topic :
          q.word.topic || (match.arena === 'grade2' ? (isMath ? (q.word.operation === '×' ? '乘法口诀' : '加减法') : '英语') : '');
        ui.choices.hidden = numeric;
        ui.keypad.hidden = !numeric;
        ui.numberInput.value = '';
        if (!computer) {
          ui.guide.textContent = turns ? (numeric ? '数字键 + Enter · W 必杀' : 'A S D F · W 必杀') :
            mini ? (i === 0 ? 'A S D F' : 'J K L ;') :
            numeric ? (i === 0 ? '数字键 + Enter · W 必杀' : '小键盘 + Enter，或点输入框 · P 必杀') :
              (i === 0 ? 'A S D F · W 必杀' : 'J K L ; · P 必杀');
        }
        const {directions} = q;
        const longChoices = sceneChoices && isSubject && q.options.some(option => option.length > 12);
        ui.panel.classList.toggle('long-choices',longChoices);
        for (const [j,option] of ui.options.entries()) {
          const content = questionImage(q.optionImages?.[j],q.options[j]);
          if (sceneChoices) option.replaceChildren(el('span',{class:'scene-option-label'},content));
          else option.replaceChildren(content ?? '');
          option.className = q.optionImages?.[j] || (!q.word.vocabulary && q.mode === 'en2pic') ?
            'picture' : isSubject ? 'subject-option' : '';
          option.hidden = !!q.available && !q.available.includes(j);
          if (directions) {
            option.dataset.direction = directions[j];
          }
          option.setAttribute('aria-label',(directions ? directions[j] + '：' : '') + (q.options[j] ?? ''));
        }
        if (q.word.en && rules.speakInBattle && (i === 0 || !match.bot)) speak(q.word.en,true);
      }
      if (ui.phase !== player.phase || q !== ui.drawnQuestion) {
        ui.phase = player.phase;
        ui.drawnQuestion = q;
        if (game === 'match') for (const card of ui.prompt.querySelectorAll('[data-pair]')) card.disabled = disabled;
        if (ui.runnerMove) {
          ui.runnerMove.hidden = !player.feedback;
          if (player.feedback) {
            const {advance} = engine.state[i];
            ui.runnerMove.textContent = player.feedback.correct ?
              (player.combo >= 3 ? '连击冲刺' : '跨过障碍') + '，前进 ' + advance + ' 格' :
              (player.feedback.choice == null ? '来不及跨越' : '撞上障碍') +
              (advance ? '，退后 1 格' : '，留在检查点');
          }
        }
        if (privateAnswers && player.feedback) {
          ui.feedback.textContent = player.feedback.choice === null ? '作答超时' : '已提交 · 错题在结算中查看';
          if (numeric) ui.numberInput.value = '';
        } else if (player.feedback) {
          ui.feedback.replaceChildren(...(player.feedback.correct ? ['答对！'] : [
            (player.feedback.choice === null ? '上次作答超时' : game === 'match' ? '配对不符，原卡保留' : '上次作答错误') +
              ' · 正确答案：' + (numeric ? q.answer : q.options[q.answer]),
            el('span',{class:'explanation'},explainQuestion(q)),
          ]));
        } else if (!ui.feedback.querySelector('.explanation')) ui.feedback.replaceChildren();
        if (numeric && computer && player.feedback?.choice != null) ui.numberInput.value = player.feedback.choice;
        for (const [j,option] of ui.options.entries()) {
          option.classList.toggle('correct',!privateAnswers && !numeric && !!player.feedback && j === q?.answer);
          option.classList.toggle('incorrect',!privateAnswers && !numeric && !!player.feedback && j === player.feedback.choice && !player.feedback.correct);
          if (game === 'mole' || game === 'shoot') option.classList.toggle('target-selected',j === player.feedback?.choice);
        }
      }
      for (const option of ui.options) option.disabled = numeric || disabled || option.hidden;
      for (const key of ui.numberButtons) key.disabled = !numeric || disabled;
      ui.numberInput.disabled = !numeric || disabled;
    }
  }
  function playEvent(event) {
    if (!event) return;
    art?.effect(event,engine);
    scene?.animate(event);
    play(event.type);
    if (event.shield) play('shield');
    const from = sides[event.side], to = sides[1 - event.side];
    const action = ['correct','wrong','timeout'].includes(event.type);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (action && settings.vibration && !(event.side === 1 && match.bot)) {
      navigator.vibrate?.(event.type === 'correct' ? 18 : [35,25,35]);
    }
    if (event.type === 'correct' && engine.players[event.side].combo >= 2 && !reduced) {
      from.combo.animate([{scale:1.3},{scale:1}],{duration:300});
    }
    if (!mini && !reduced && (event.type === 'correct' || event.type === 'super')) {
      from.art.animate([{transform:'scale(1)'},{transform:'scale(1.24)'},{transform:'scale(1)'}],{duration:400});
      to.panel.animate([{transform:'translateX(0)'},{transform:'translateX(5px)'},{transform:'translateX(-5px)'},{transform:'translateX(0)'}],{duration:260});
    }
    notice.textContent = event.shield ? '护盾挡住致命一击！' : event.type === 'super' ? duelFinisher(match.heroes[event.side]) + '！ −' + event.damage :
      event.damage ? '伤害 −' + event.damage : event.heal ? '对手回复 +' + event.heal : '';
    if (notice.textContent && !reduced) notice.animate([{opacity:1},{opacity:0}],{duration:640,fill:'forwards'});
    if (engine.status === 'ko' && !koTimer) {
      render(engine.now);
      art?.finish(engine.winner);
      stopMusic();
      if (engine.winner === 0 && match.kind !== 'human' && match.kind !== 'warmup') play('victory');
      overlay.hidden = false;
      overlay.replaceChildren(el('strong',{class:'countdown ko'},mini ? '结束！' :
        engine.players.some(player => player.hp === 0) ? 'K.O.' : engine.winner == null ? '平局' : '按剩余生命判定'));
      koTimer = setTimeout(() => {
        if (!active) return;
        const summary = engine.summary(), stars = earnedStars(summary,maxHp);
        recordSolo(match,summary,stars);
        completed = {match,summary,rewards:recordRewards(match,summary,stars)};
        putArenaSession('result',{...completed,match:replayInfo(match)});
        go('result');
      },1050);
    }
  }
  function tick(now) {
    if (engine.status === 'ready' && overlay.dataset.pause !== 'true') {
      const countdown = Math.ceil((started - now) / 1000);
      if (countdown <= 0) {
        engine.start(now);
        overlay.hidden = true;
        if (settings.bgm) startMusic();
        play('start');
      } else if (lastCount !== countdown || lastStatus !== 'ready') {
        lastCount = countdown;
        overlay.replaceChildren(el('strong',{class:'countdown'},countdown));
        play('count');
      }
    }
    if (overlay.dataset.pause === 'true') lastStatus = 'paused';
    else lastStatus = engine.status;
    if (engine.status === 'fighting') {
      for (const event of engine.tick(now)) playEvent(event);
      render(now);
    }
    if (engine.status !== 'ko') frame = requestAnimationFrame(tick);
  }
  const keydown = event => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        /^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(event.target.tagName) && event.key === ' ') return;
    const key = event.key.toLowerCase();
    if (key === ' ' || key === 'escape') {
      event.preventDefault();
      if (overlay.querySelector('[data-battle-confirm]')) drawPause();
      else pause();
      return;
    }
    if (/^\d$/.test(key) || ['Enter','Backspace','Delete'].includes(event.key)) {
      const pad = event.target.closest?.('.numeric-pad');
      if (event.key === 'Enter' && /^(BUTTON|SELECT)$/.test(event.target.tagName)) return;
      const side = turns ? engine.turn : pad ? Number(pad.dataset.side) :
        !match.bot && event.code?.startsWith('Numpad') ? 1 : 0;
      if (enterNumber(side,event.key)) event.preventDefault();
      return;
    }
    const left = ['a','s','d','f'].indexOf(key), right = ['j','k','l',';'].indexOf(key);
    const now = performance.now();
    if (left >= 0) playEvent(engine.answer(turns ? engine.turn : 0,left,now));
    else if (turns && key === 'w') playEvent(engine.super(engine.turn,now));
    else if (turns) return;
    else if (right >= 0 && !match.bot) playEvent(engine.answer(1,right,now));
    else if (key === 'w') playEvent(engine.super(0,now));
    else if (key === 'p' && !match.bot) playEvent(engine.super(1,now));
  };
  const pauseWhenHidden = () => {
    if (document.hidden && overlay.dataset.pause !== 'true') pause();
  };
  window.addEventListener('keydown',keydown);
  document.addEventListener('visibilitychange',pauseWhenHidden);
  frame = requestAnimationFrame(tick);
  dispose = () => {
    active = false;
    cancelAnimationFrame(frame);
    clearTimeout(koTimer);
    window.removeEventListener('keydown',keydown);
    document.removeEventListener('visibilitychange',pauseWhenHidden);
    stopMusic();
  };
}
function result(screen) {
  const last = completed ?? getArenaSession('result');
  if (!currentMatch(last?.match)) {
    screen.append(header('对战结果'),el('div',{class:'panel'},'暂无对战结果。',button('回主页',() => go('home'))));
    return;
  }
  const {match,summary,rewards} = last, won = summary.winner === 0, campaign = match.kind === 'campaign';
  const stars = campaign ? earnedStars(summary,match.config.maxHp) : 0;
  const title = match.kind === 'warmup' ? '热身完成' :
    summary.winner === null ? '平局' : match.kind === 'human' ? match.names[summary.winner] + ' 获胜' : won ? '你赢了' : '惜败';
  const metric = {jump:'跳跃步数',dig:'找到宝石',tug:'拉旗格数',mole:'得分',race:'赛程进度',shoot:'击落数',
    maze:'通过路口',stack:'叠塔层数',fish:'钓鱼条数',blitz:'得分',match:'配对组数',board:'前进格数',
    balloon:'得分',snake:'蛇身节数',runner:'前进格数',defense:'守住波数'};
  const stats = player => [
    ['答对',player.correct],['答错',player.wrong],['超时',player.timeouts],['正确率',pct(player.accuracy)],
    ['最高连击',player.best],...(game === 'arena' ? [['总伤害',player.damage],['剩余生命',player.hp]] :
      [[metric[game],game === 'race' ? player.progress + '%' : game === 'snake' ? player.progress + 1 : player.progress]]),
    ...(['jump','maze'].includes(game) ? [[game === 'jump' ? '剩余命数' : '剩余机会',
      player.lives ?? Math.round(player.hp * 3 / match.config.maxHp)]] : []),
    ...(game === 'defense' && player.lives != null ? [['剩余城墙',player.lives],['防御塔',player.towers]] : []),
  ];
  const review = player => {
    const recovered = new Set(player.recovered.map(questionKey));
    return el('div',{class:'word-preview'},player.missed.length ? player.missed.map(word =>
      reviewRow(word,recovered.has(questionKey(word)) ? ' · 已答对' : '')) :
      !(player.correct + player.wrong) ? (player.timeouts ? '本局没有完成作答。' : '本局未作答。') :
        player.accuracy === 1 ? '全对，太强了！' : '没有错题可回顾。');
  };
  const cards = summary.players.map((player,i) => el('section',{class:'panel stats'},
    heroArt(match.heroes[i],false,match.game === 'arena'),el('h2',null,match.names[i]),el('dl',null,stats(player).map(([label,val]) =>
      el('div',null,el('dt',null,label),el('dd',null,val)))),el('h3',null,match.isWord ? '这局错的词' : '这局的错题'),review(player)));
  screen.append(header(match.name + ' · ' + games[game].name + '结果',() => returnHomeAfterMatch(match)),
    el('div',{class:'result-title'},el('h2',null,title),
    campaign ? el('p',{class:'stars'},'★'.repeat(stars) + '☆'.repeat(3 - stars)) : null,
    match.kind === 'warmup' ? el('p',{class:'muted'},'热身不计正式成绩或奖励。') :
      el('p',{class:'game-best'},'获得 ⭐ ' + rewards.stars + ' 星 · 🪙 ' + rewards.coins + ' 金币',
        rewards.dailyWon ? ' · 每日挑战完成' : '',rewards.supplied ? ' · 已给星图远征送出补给' : ''),
    rewards.earned.length ? el('p',{class:'game-best'},'🏅 新徽章：' + rewards.earned.join('、')) : null,
    el('p',{class:'muted'},'用时 ' + Math.floor(summary.elapsed / 60000) + ' 分 ' + Math.floor(summary.elapsed / 1000 % 60) + ' 秒'),
    match.kind === 'bot' && !match.daily ? el('p',null,match.bot.name + ' · ' + recordLine(getRecords(match.saveKey)[match.bot.id])) : null),
    el('div',{class:'result-grid'},cards),el('div',{class:'actions center'},
      button(won || match.kind === 'warmup' ? '再来一次' : '重试',() => replayMatch(match),{class:'primary'}),
      campaign && won && match.level < levelCount ? button('下一关',() => {
        const next = match.level + 1;
        const i = (next - 1) % heroes.length;
        const hero = heroes[i].id === settings.hero1 ? heroes[(i + 25) % heroes.length] : heroes[i];
        const list = match.isWord ? match.list ?? listFor(match.listId) : null;
        if (match.isWord && !canPlay(list?.words ?? [])) {toast('原词表已变更，请先返回选关'); return;}
        begin(list,'campaign',levelProfile(next),hero.id,'第 ' + next + ' 关 · ' + hero.name,next,null,match.returnHash);
      }) : null,
      match.daily || match.kind === 'warmup' ? null : campaign ? button('回选关',() => {campaignPage = -1; go('levels');}) :
        button(match.kind === 'bot' ? '换难度' : '换设置',() => setSetupStep(match.kind === 'bot' ? 1 : 0)),
      button('回主页',() => returnHomeAfterMatch(match))));
}

setMuted(settings.muted);
setVolume(settings.volume);
document.addEventListener('pointerdown',unlockAudio,{capture:true});
document.addEventListener('keydown',unlockAudio,{capture:true});
window.addEventListener('hashchange',fromHash);
window.addEventListener('beforeunload',event => {
  if (draftDirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});
fromHash();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register(new URL('../sw.js',import.meta.url)).catch(() => {});
}

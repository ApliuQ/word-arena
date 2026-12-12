import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {difficulties} from '../src/data.js';
import {games} from '../src/games.js';
import {tangramLevels} from '../src/learning/tangram-levels.js';
import {rhythmLevels} from '../src/learning/rhythm-charts.js';
import {schedule} from '../src/learning/rhythm-timing.js';
import {foodWebLevels} from '../src/learning/food-web-levels.js';
import {traceFood} from '../src/learning/food-web-rules.js';
import {idiomRoutes} from '../src/learning/idiom-chain-routes.js';
import {canFinish,nextHint} from '../src/learning/idiom-chain-rules.js';
import {poetryLevels} from '../src/learning/poetry-flight-verses.js';
import {suggestedVerse} from '../src/learning/poetry-flight-rules.js';
import {characters,strokeLevels} from '../src/learning/stroke-order-levels.js';
import {strokeChoices} from '../src/learning/stroke-order-rules.js';

const origin = process.env.SITE_URL ?? 'http://localhost:5173';
const chrome = process.env.CHROME_URL ?? 'http://localhost:9335';
const output = resolve(process.argv[2] ?? 'screenshots');
const only = process.env.SMOKE_GAME;
const classroomOnly = only === 'classroom';
const learningOnly = only === '24';
const pizzaOnly = only === 'pizza';
const atlasOnly = only === 'atlas';
const robotOnly = only === 'robot';
const circuitOnly = only === 'circuit';
const marketOnly = only === 'market';
const nonogramOnly = only === 'nonogram';
const clockOnly = only === 'clock';
const geographyOnly = only === 'geography';
const timelineOnly = only === 'timeline';
const leverOnly = only === 'lever';
const spellingOnly = only === 'spelling';
const elementsOnly = only === 'elements';
const typingOnly = only === 'typing';
const tangramOnly = only === 'tangram';
const rhythmOnly = only === 'rhythm';
const foodWebOnly = only === 'food-web';
const idiomOnly = only === 'idiom-chain';
const poetryOnly = only === 'poetry-flight';
const listeningOnly = only === 'listening';
const strokeOnly = only === 'stroke-order';
const learningControlsOnly = only === 'learning-controls';
const arenaEdgesOnly = only === 'arena-edges';
const arenaRecoveryOnly = only === 'arena-recovery';
const homeNavOnly = only === 'home-nav';
const arenaBotsOnly = only === 'arena-bots';
const arenaTurnsOnly = only === 'arena-turns';
const arenaReviewOnly = only === 'arena-review';
const sceneLabelsOnly = only === 'scene-labels';
const pictureOnly = only === 'word-picture';
const arcadeOnly = only === 'arcade-picture';
const illustratedArcade = ['dig','mole','maze','stack','blitz','match','board','balloon','snake','runner','defense'];
const modes = classroomOnly || learningOnly || pizzaOnly || atlasOnly || robotOnly || circuitOnly || marketOnly || nonogramOnly ||
  clockOnly || geographyOnly || timelineOnly || leverOnly || spellingOnly || elementsOnly || typingOnly || tangramOnly || rhythmOnly || foodWebOnly || idiomOnly || poetryOnly || listeningOnly || strokeOnly || learningControlsOnly || arenaEdgesOnly || arenaRecoveryOnly || homeNavOnly || arenaBotsOnly || arenaTurnsOnly || arenaReviewOnly || sceneLabelsOnly || pictureOnly || arcadeOnly ?
    [] : only ? only.split(',') : Object.keys(games);
const viewports = {
  phone:[learningControlsOnly || poetryOnly || listeningOnly || strokeOnly || pictureOnly ? 320 : 390,
    learningControlsOnly || poetryOnly || listeningOnly || strokeOnly || pictureOnly ? 640 : 844,true],
  tablet:[1024,768,true],desktop:[1440,900,false],
  ...(homeNavOnly || arcadeOnly ? {compact:[320,640,true]} : {}),
};
const learningMethod = (name,override) => override ?? (name === 'desktop' ? 'keyboard' : 'touch');
const profile = JSON.stringify({mathFormat:'choice',muted:true,bgm:false,vibration:false,config:{
  questionLimit:5,timePerQuestion:0,roundSeconds:20,
}});
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
await mkdir(output,{recursive:true});

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve,reject) => {
    socket.addEventListener('open',resolve,{once:true});
    socket.addEventListener('error',reject,{once:true});
  });
  const pending = new Map(), errors = [];
  let sequence = 0;
  socket.addEventListener('message',({data}) => {
    const {id,method,params,result,error} = JSON.parse(data);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    clearTimeout(request.timer);
    if (error) request.reject(new Error(error.message));
    else request.resolve(result);
  });
  const send = (method,params = {}) => new Promise((resolve,reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('Chrome 命令超时：' + method));
    },15000);
    pending.set(id,{resolve,reject,timer});
    socket.send(JSON.stringify({id,method,params}));
  });
  const evaluate = async (fn,...args) => {
    const expression = '(' + fn + ')(...' + JSON.stringify(args) + ')';
    const result = await send('Runtime.evaluate',{expression,returnByValue:true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  async function wait(fn,...args) {
    for (let i = 0; i < 140; i++) {
      const result = await evaluate(fn,...args).catch(error => {
        if (!/context|Inspected target navigated/.test(error.message)) throw error;
      });
      if (result) return result;
      await delay(65);
    }
    throw new Error('等待失败：' + fn + ' ' + JSON.stringify(args));
  }
  return {send,evaluate,wait,errors,close:() => socket.close()};
}

const prefix = 'word-arena.sync.';
function buttonFor(side,correct) {
  const panel = document.querySelector('.side-' + side);
  const prompt = panel?.querySelector('.pair-active, .prompt:not(.pair-prompts)')?.textContent;
  if (!prompt) return null;
  const values = (prompt.match(/\d+/g) ?? []).map(Number);
  if (values.length !== 2) throw new Error('无法识别两项算式：' + prompt);
  const answer = prompt.includes('−') ? values[0] - values[1] : values[0] + values[1];
  const buttons = [...panel.querySelectorAll('.options button')];
  const index = buttons.findIndex(button => !button.disabled && !button.hidden &&
    (Number(button.textContent.replace(/[^\d-]/g,'')) === answer) === correct);
  return index < 0 ? null : {index};
}

async function checkClassroom(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?classroom-regression#classroom?grade=2&subject=math&unit=' + encodeURIComponent('表内除法')});
  await wait(() => document.querySelector('.classroom-settings'));
  await evaluate(() => {
    const controls = document.querySelectorAll('.classroom-settings select');
    for (const [index,value] of [[0,'4'],[2,'4']]) {
      controls[index].value = value;
      controls[index].dispatchEvent(new Event('change'));
    }
  });
  await use('[data-classroom-start]',method);
  const heading = () => document.querySelector('.learning-session-body h2').textContent;
  const pressAnswer = async index => {
    const key = 'asdf'[index], code = 'Key' + key.toUpperCase();
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  };
  await pressAnswer(0);
  await use('.learning-session-body .primary',method);
  await checkPracticeSession(cdp,use,method,heading,'一队 作答 · 第 1 / 4 题',name);
  await use('[data-session-pause]',method);
  await pressAnswer(0);
  assert.equal(await evaluate(() => !!document.querySelector('.classroom-feedback')),false);
  await use('[data-session-resume]',method);
  assert.ok(await evaluate(() => [...document.querySelectorAll('.classroom-scores li')].every(node => node.textContent.endsWith('0 分'))));
  const viewport = await send('Page.getLayoutMetrics');
  for (let turn = 0; turn < 4; turn++) {
    const {label,index} = await evaluate(turn => {
      const panel = document.querySelector('.classroom-content');
      const prompt = panel.querySelector('.classroom-prompt').textContent;
      if (!prompt.includes('÷')) throw new Error('出现了非除法题：' + prompt);
      const [a,b] = prompt.match(/\d+/g).map(Number);
      const options = [...panel.querySelectorAll('.classroom-options button')];
      const answer = options.findIndex(button => +button.textContent.split(' · ')[1] === a/b);
      return {label:panel.querySelector('.active-team').textContent,index:turn === 3 ? (answer + 1) % 4 : answer};
    },turn);
    assert.match(label,new RegExp('^' + '一二三四'[turn] + '队'));
    assert.ok(index >= 0);
    if (turn === 0) {
      assert.ok(await evaluate(() => !document.querySelector('.classroom-content').textContent.includes('null') &&
        document.documentElement.scrollWidth <= window.innerWidth + 1));
      const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:true,clip:{
        x:0,y:0,width:viewport.cssLayoutViewport.clientWidth,
        height:viewport.cssContentSize.height,scale:1,
      }});
      await writeFile(resolve(output,'classroom-' + name + '.png'),Buffer.from(data,'base64'));
    }
    if (turn % 2 === 0) {
      const key = 'asdf'[index], code = 'Key' + key.toUpperCase();
      await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
    } else {
      const point = await evaluate(index => {
        const button = document.querySelectorAll('.classroom-options button')[index];
        button.scrollIntoView({block:'center'});
        const r = button.getBoundingClientRect();
        return {x:r.x + r.width / 2,y:r.y + r.height / 2};
      },index);
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    assert.match(await wait(() => document.querySelector('.classroom-feedback')?.textContent),turn === 3 ? /正确答案/ : /^答对/);
    await evaluate(() => document.querySelector('.classroom-content .primary').click());
  }
  assert.equal(await evaluate(() => document.querySelector('.classroom-content > p').textContent),'一队、二队、三队并列');
  await use('[data-classroom-replay]',method);
  assert.equal(await evaluate(heading),'一队 作答 · 第 1 / 4 题');
  await use('.screen-classroom header button:first-child',method);
  await wait(() => document.querySelector('.screen-home'));
  await send('Page.navigate',{url:origin + '/?classroom-small#classroom?grade=2&subject=science&unit=' + encodeURIComponent('四季变化')});
  await wait(() => document.querySelector('.classroom-settings'));
  await evaluate(() => {
    const count = document.querySelectorAll('.classroom-settings select')[2];
    count.value = '30';
    count.dispatchEvent(new Event('change'));
  });
  assert.match(await evaluate(() => document.querySelector('.classroom-content [role=status]').textContent),/实际使用 12 题/);
  await use('[data-classroom-start]',method);
  assert.equal(await evaluate(heading),'一队 作答 · 第 1 / 12 题');
  console.log(name + ' · classroom：选单元、四队轮流、触控、键盘、截图、暂停、重开、并列结算、返回和少量题库正常');
}

async function checkWordPictures(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const args = '?grade=3&subject=word&unit=' + encodeURIComponent('Our animal friends');
  for (const [screen,selector] of [['battle','.side-0'],['classroom','.classroom-content']]) {
    for (const [random,type] of [[.1,'pic2en'],[.9,'en2pic']]) {
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`Math.random = () => ${random}`});
      const route = screen === 'battle' ? 'setup' + args + '&step=heroes&kind=human' : screen + args;
      await send('Page.navigate',{url:origin + '/?picture-check=' + type + '#' + route});
      await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
      const launch = screen === 'classroom' ? '[data-classroom-start]' : '.screen-setup > .actions .primary';
      await wait(launch => document.querySelector(launch + ':not(:disabled)'),launch);
      await use(launch,method);
      const prompt = selector + ' :is(.prompt,.classroom-prompt)';
      const options = selector + ' .options button:not(:disabled)';
      const animals = {cat:'猫',dog:'狗',fish:'鱼',bird:'鸟',rabbit:'兔子',duck:'鸭',bear:'熊',monkey:'猴子'};
      let found = false;
      for (let turn = 0; turn < 5 && !found; turn++) {
        await wait(options => document.querySelectorAll(options).length === 4,options);
        const choice = await evaluate((prompt,options,animals,type,screen) => {
          const node = document.querySelector(prompt);
          const buttons = [...document.querySelectorAll(options)];
          const fromPicture = type === 'pic2en';
          const images = document.querySelectorAll(fromPicture ? prompt + ' img' : options + ' img');
          if (images.length !== (fromPicture ? 1 : 4)) {
            if (images.length) throw Error('图片数错误：' + images.length);
            return null;
          }
          const expected = fromPicture ? Object.keys(animals).find(word => animals[word] === images[0].alt)
            : animals[node.textContent.trim()];
          const index = buttons.findIndex(button => (fromPicture ?
            button.textContent.replace(screen === 'classroom' ? /^[ASDF] · / : /^$/,'').trim() :
            button.querySelector('img').alt) === expected);
          if (index < 0) throw Error('图文选项不匹配');
          return index;
        },prompt,options,animals,type,screen);
        if (choice !== null) {
          await wait((prompt,options) => {
            const images = [...document.querySelectorAll(prompt + ' img,' + options + ' img')];
            return images.every(img => img.complete && img.naturalWidth && img.getBoundingClientRect().width >= 30);
          },prompt,options);
          assert.ok(await evaluate(options => {
            return document.documentElement.scrollWidth <= innerWidth &&
              [...document.querySelectorAll(options)].every(button => button.getBoundingClientRect().bottom <= innerHeight);
          },options),screen + ' · ' + type + ' 首屏');
          const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
          await writeFile(resolve(output,screen + '-' + type + '-' + name + '.png'),Buffer.from(data,'base64'));
          if (screen === 'classroom' || method === 'touch') await use(options + ':nth-child(' + (choice + 1) + ')',method);
          else {
            const key = 'asdf'[choice], code = 'Key' + key.toUpperCase();
            await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
            await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
          }
          const feedback = await wait(screen => document.querySelector(screen === 'classroom' ?
            '.classroom-feedback' : '.side-0 .feedback')?.textContent,screen);
          assert.match(feedback,screen === 'classroom' ? /^答对/ : /^已提交/);
          if (screen === 'battle') await wait(() => document.querySelector('.arena-art .art-burst b')?.textContent.startsWith('−'));
          found = true;
        } else {
          await use(options,method);
          if (screen === 'classroom') await use('.classroom-content .primary',method);
          else await wait(options => !document.querySelector(options),options);
        }
      }
      assert.ok(found,screen + ' · ' + type);
    }
  }
  console.log(name + ' · word-picture：擂台与课堂两种图片题加载、首屏和作答正常');
}

async function checkArcadePictures(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const unit = encodeURIComponent('Our animal friends');
  const layoutFailures = [];
  for (const game of illustratedArcade) {
    for (const [random,fromPicture] of [[.1,true],[.9,false]]) {
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`Math.random = () => ${random}`});
      await send('Page.navigate',{url:origin + '/?arcade-picture=' + game + random +
        '#setup?grade=3&subject=word&unit=' + unit + '&game=' + game + '&step=heroes&kind=human'});
      await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
      const launch = '.screen-setup > .actions .primary';
      await wait(launch => document.querySelector(launch + ':not(:disabled)'),launch);
      const fixture = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
        const {word:bank} = await loadGrade(3);
        const animals = ['cat','dog','fish','bird','rabbit','duck','bear','monkey'];
        const items = bank.items.filter(item => item.topic === 'Our animal friends' && animals.includes(item.vocabulary?.en));
        if (items.length < 4) throw Error('需要四个以上的真实教材词条');
        bank.items.splice(0,bank.items.length,...items);
      })`,awaitPromise:true});
      assert.equal(fixture.exceptionDetails,undefined,game);
      await use(launch,method);
      const option = '.side-0 .options button:not(:disabled)';
      const choice = await wait((option,fromPicture) => {
        const buttons = [...document.querySelectorAll(option)];
        if (buttons.length !== 4) return null;
        const prompt = document.querySelector('.side-0 .pair-active, .side-0 .prompt:not(.pair-prompts)');
        const source = prompt.querySelector('img');
        const vocabulary = {cat:'猫',dog:'狗',fish:'鱼',bird:'鸟',rabbit:'兔子',duck:'鸭',bear:'熊',monkey:'猴子'};
        const images = fromPicture ? [source] : buttons.map(button => button.querySelector('img'));
        if (!images.every(image => image?.complete && image.naturalWidth)) return null;
        if (!images.every(image => image.getBoundingClientRect().width >= 25)) throw Error('图片太小');
        const answer = fromPicture ? Object.keys(vocabulary).find(word => vocabulary[word] === source.alt)
          : vocabulary[prompt.textContent.trim()];
        const index = buttons.findIndex(button => (fromPicture ? button.textContent.trim() : button.querySelector('img').alt) === answer);
        if (index < 0) throw Error('图文选项不匹配');
        return {index};
      },option,fromPicture);
      assert.equal(await evaluate(() => document.querySelectorAll('.arcade-art [data-actor]').length),2,game);
      const {bottom,height,width,viewportWidth} = await evaluate(option => ({
        bottom:Math.ceil(Math.max(...[...document.querySelectorAll(option)].map(button => button.getBoundingClientRect().bottom))),
        height:innerHeight,width:document.documentElement.scrollWidth,viewportWidth:innerWidth,
      }),option);
      if (bottom > height || width > viewportWidth) layoutFailures.push({game,fromPicture,bottom,height,width,viewportWidth});
      await use(option + ':nth-child(' + (choice.index + 1) + ')',method);
      assert.equal(await wait(() => document.querySelector('.side-0 .feedback')?.textContent),'答对！',game);
      await wait(() => document.querySelector('.arcade-art .art-burst:not(.art-miss)'));
      await evaluate(() => scrollTo(0,0));
      const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
      await writeFile(resolve(output,game + '-' + (fromPicture ? 'pic2en' : 'en2pic') + '-' + name + '.png'),Buffer.from(data,'base64'));
    }
    console.log(name + ' · ' + game + '：两种英语图片题均已正确作答，场景命中特效可见');
  }
  assert.deepEqual(layoutFailures,[],'图片选项应在首屏内且无横向溢出');
}

async function checkTwentyFour(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?learning-regression#home?grade=2'});
  await wait(() => document.querySelector('[data-learning-jump]'));
  await use('[data-learning-jump]',method);
  await wait(() => document.querySelector('[data-learning="24"]'));
  await evaluate(() => document.querySelector('[data-learning="24"]').click());
  await wait(() => document.querySelector('[data-card="3"]'));
  const key = async (key,code) => {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  };
  const touch = async selector => {
    const point = await evaluate(selector => {
      const button = document.querySelector(selector);
      button.scrollIntoView({block:'center'});
      const r = button.getBoundingClientRect();
      return {x:r.x + r.width / 2,y:r.y + r.height / 2};
    },selector);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
  await writeFile(resolve(output,'24-' + name + '.png'),Buffer.from(data,'base64'));
  await key('1','Digit1');
  await touch('[data-op="+"]');
  await key('2','Digit2');
  await use('[data-session-pause]',method);
  await key('Backspace','Backspace');
  assert.equal(await evaluate(() => document.querySelectorAll('[data-card]').length),3);
  await use('[data-session-resume]',method);
  await key('Backspace','Backspace');
  assert.equal(await evaluate(() => document.querySelectorAll('[data-card]').length),4);
  const merge = async (first,op,second) => {
    await use('[data-card="' + first + '"]',method);
    await use('[data-op="' + op + '"]',method);
    await use('[data-card="' + second + '"]',method);
  };
  for (const [a,op,b] of [[0,'+',1],[0,'+',1],[0,'+',1]]) await merge(a,op,b);
  const read = () => document.querySelectorAll('[data-card]').length;
  assert.match(await evaluate(() => document.querySelector('.learning-session-body [role=status]').textContent),/还没有得到 24：.* = 11。/);
  assert.match(await evaluate(() => document.querySelector('.learning-session-body').textContent),/四张原始牌均已用完/);
  await checkPracticeSession(cdp,use,method,read,4,name);
  await touch('[data-card="0"]');
  await key('+','Equal');
  await touch('[data-card="1"]');
  await key('1','Digit1');
  await touch('[data-op="+"]');
  await key('3','Digit3');
  await touch('[data-card="0"]');
  await key('*','Digit8');
  await touch('[data-card="1"]');
  assert.match(await wait(() => {
    const status = document.querySelector('.learning-session-body [role=status]')?.textContent;
    return status?.startsWith('成功！') && status;
  }),/新纪录.*补给/);
  await evaluate(() => { window.beforeLearningReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeLearningReload &&
    document.querySelector('.make-panel .game-best')?.textContent),/最佳：\d+ 秒/);
  for (const [id,moves] of Object.entries({
    medium:[[0,'+',1],[2,'÷',0],[0,'÷',1]],
    hard:[[1,'÷',2],[0,'−',2],[0,'÷',1]],
  })) {
    await level(id);
    for (const [a,op,b] of moves) await merge(a,op,b);
    assert.match(await evaluate(() => document.querySelector('.learning-session-body [role=status]').textContent),/成功！.*新纪录/);
    await checkPracticeReturn(cdp,use,method,'24');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：\d+ 秒/);
  }
  console.log(name + ' · 24：三档通关、错算、撤销、暂停、重开、返回、重载存档正常');
}

async function checkLearningLoads({send,evaluate,wait}) {
  await send('Page.navigate',{url:origin + '/?learning-loads#home'});
  await wait(() => navigator.serviceWorker.controller && document.querySelector('[data-learning="24"]'));
  const deadline = () => document.querySelector('.make-cards,.pizza-art');
  for (let i = 0; i < 12; i++) {
    const id = i % 2 ? 'pizza' : '24';
    await evaluate(() => document.querySelector('[data-learning-jump]').click());
    await evaluate(id => document.querySelector('[data-learning="' + id + '"]').click(),id);
    await wait(deadline);
    assert.equal(await evaluate(() => !!document.querySelector('.pizza-art')),id === 'pizza');
    await evaluate(() => document.querySelector('.screen-learning header button').click());
  }
  const modules = ['/src/learning/twenty-four.js','/src/learning/fraction-pizza.js','/src/learning/session.js'];
  await send('Runtime.evaluate',{expression:`Promise.all(${JSON.stringify(modules)}.map(async path => {
    for (let i = 0; i < 100; i++) {
      if (await caches.match(path)) return;
      await new Promise(resolve => setTimeout(resolve,50));
    }
    throw Error('按需缓存缺少 ' + path);
  }))`,awaitPromise:true}).then(result => assert.equal(result.exceptionDetails,undefined));
  await send('Network.enable');
  const offline = {offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1};
  await send('Network.emulateNetworkConditions',offline);
  try {
    for (const id of ['24','pizza']) {
      await send('Page.navigate',{url:origin + '/?learning-offline=' + id + '#learning?play=' + id});
      await wait(() => document.querySelector('.learning-session-body .game-best'));
      assert.equal(await evaluate(() => !!document.querySelector('.pizza-art')),id === 'pizza');
    }
  } finally {
    await send('Network.emulateNetworkConditions',{...offline,offline:false});
  }
  console.log('desktop · learning-loads：Service Worker 接管后交替打开 12 次，两款游戏均可离线重新加载');
}

async function checkPizza(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?pizza-regression#home'});
  await wait(() => document.querySelector('[data-learning-jump]'));
  await use('[data-learning-jump]',method);
  await wait(() => document.querySelector('[data-learning="pizza"]'));
  await evaluate(() => document.querySelector('[data-learning="pizza"]').click());
  await wait(() => document.querySelector('.pizza-art'));
  await use('[data-submit]',method);
  assert.match(await evaluate(() => document.querySelector('.learning-session-body').textContent),/还需调整：已加 0 \/ 2，目标 1 \/ 2；还差 1 片/);
  await use('[data-continue]',method);
  await use('[data-piece="0"]',method);
  await use('[data-piece="1"]',method);
  await use('[data-submit]',method);
  assert.match(await evaluate(() => document.querySelector('.learning-session-body').textContent),/已加 2 \/ 2，目标 1 \/ 2；多加了 1 片/);
  await use('[data-continue]',method);
  await checkPracticeSession(cdp,use,method,() => document.querySelector('.pizza-progress').textContent,'已加料 0 / 2 片',name);
  const space = async selector => {
    await evaluate(selector => document.querySelector(selector).focus(),selector);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space'});
  };
  const point = await evaluate(() => {
    const picture = document.querySelector('.pizza-art'), bounds = picture.getBoundingClientRect();
    return {x:bounds.x + bounds.width * .72,y:bounds.y + bounds.height * .5};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.match(await wait(() => document.querySelector('.pizza-progress').textContent),/1 \/ 2/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await capturePracticePage(cdp,'pizza',name);
  await space('[data-submit]');
  await space('[data-continue]');
  for (const count of [2,3,3,5]) {
    for (let index = 0; index < count; index++) await space('[data-piece="' + index + '"]');
    await space('[data-submit]');
    await space('[data-continue]');
  }
  assert.match(await wait(() => document.querySelector('[data-replay]') && document.querySelector('.pizza-panel').textContent),/完成全部 5 份订单！.*新纪录.*补给/);
  await evaluate(() => { window.beforeLearningReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeLearningReload &&
    document.querySelector('.pizza-panel .game-best')?.textContent),/最佳：\d+ 秒/);
  for (const [id,counts] of Object.entries({medium:[3,6,6,4,10],hard:[7,5,7,7,9]})) {
    await level(id);
    for (const count of counts) {
      for (let i = 0; i < count; i++) await use('[data-piece="' + i + '"]',method);
      await use('[data-submit]',method);
      await use('[data-continue]',method);
    }
    assert.match(await evaluate(() => document.querySelector('.learning-session-body').textContent),/完成全部 5 份订单！.*新纪录/);
    await checkPracticeReturn(cdp,use,method,'pizza');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：\d+ 秒/);
  }
  console.log(name + ' · pizza：三档通关、错单返工、暂停、重开、返回、重载存档正常');
}

async function checkAtlas(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  const click = selector => evaluate(selector => document.querySelector(selector).click(),selector);
  await send('Page.navigate',{url:origin + '/?atlas-regression#home'});
  await wait(() => document.querySelector('[data-learning-jump]'));
  await use('[data-learning-jump]',method);
  await wait(() => document.querySelector('[data-learning="atlas"]'));
  await click('[data-learning="atlas"]');
  await wait(() => document.querySelector('.atlas-map'));
  assert.equal(await evaluate(() => document.querySelectorAll('[data-region]').length),3);
  assert.ok(await evaluate(() => !document.querySelector('.atlas-story').open &&
    !document.querySelector('.atlas-mission').open && document.querySelector('[data-atlas-guide]').textContent.includes('选一门学科')));
  await wait(() => document.querySelector('.atlas-illustration')?.naturalWidth > 0);
  const capture = async label => {
    assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 &&
      !document.querySelector('.atlas-panel').textContent.includes('null')));
    const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
    await writeFile(resolve(output,'atlas-' + label + '-' + name + '.png'),Buffer.from(data,'base64'));
  };
  await capture('map');
  await capturePracticePage(cdp,'atlas-first-voyage',name);
  await click('[data-subject="math"]');
  await click('[data-launch]');
  const answerAtlas = async (turn,wrong = false,preferred = false) => {
    await wait(() => document.querySelector('[data-answer]'));
    const answer = await evaluate(() => {
      const prompt = document.querySelector('.atlas-question').textContent;
      const arithmetic = prompt.match(/(\d+)\s*([+−])\s*(\d+)/);
      const increase = prompt.match(/比 (\d+) 大 (\d+)/);
      if (!arithmetic && !increase) throw new Error('无法解答一年级数学题：' + prompt);
      const result = arithmetic ? +arithmetic[1] + (arithmetic[2] === '+' ? 1 : -1) * arithmetic[3] :
        +increase[1] + +increase[2];
      return [...document.querySelectorAll('[data-answer]')].findIndex(button => +button.textContent.split(' · ')[1] === result);
    });
    assert.ok(answer >= 0);
    const choice = wrong ? (answer + 1) % 4 : answer;
    if (preferred ? method === 'keyboard' : turn % 2) {
      const key = 'asdf'[choice], code = 'Key' + key.toUpperCase();
      await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
    } else {
      const point = await evaluate(i => {
        const node = document.querySelector('[data-answer="' + i + '"]');
        node.scrollIntoView({block:'center'});
        const rect = node.getBoundingClientRect();
        return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
      },choice);
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    assert.match(await wait(() => document.querySelector('.atlas-feedback')?.textContent),wrong ? /^正确答案：/ : /^正确！/);
  };
  const pause = selector => use('[data-session-' + selector + ']',method);
  const progress = () => [...document.querySelectorAll('.learning-session-body > p')].find(p => p.textContent.startsWith('航程')).textContent;
  await answerAtlas(0,true,true);
  await use('[data-advance]',method);
  const beforePause = await evaluate(progress);
  await pause('pause');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'a',code:'KeyA'});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'a',code:'KeyA'});
  assert.equal(await evaluate(() => !!document.querySelector('.atlas-feedback')),false);
  await pause('restart');
  await pause('cancel');
  assert.equal(await evaluate(() => document.querySelector('.learning-session-body').hidden),true);
  await pause('resume');
  assert.equal(await evaluate(progress),beforePause);
  for (let turn = 1; turn < 4; turn++) {
    await answerAtlas(turn,true,true);
    await use('[data-advance]',method);
  }
  assert.equal(await wait(() => document.querySelector('.atlas-result')?.textContent),'本次航线暂未点亮');
  await use('[data-map]',method);
  await use('[data-launch]',method);
  await wait(() => document.querySelector('[data-answer]'));
  await answerAtlas(0,false,true);
  await use('[data-advance]',method);
  await pause('restart');
  await pause('confirm');
  await wait(() => document.querySelector('[data-answer]'));
  assert.match(await evaluate(progress),/航程 1 \/ 4 · 已答对 0 题/);
  for (let turn = 0; turn < 4; turn++) {
    await answerAtlas(turn);
    if (!turn) await capture('feedback');
    await click('[data-advance]');
  }
  assert.equal(await wait(() => document.querySelector('.atlas-result')?.textContent),'信标已点亮！');
  assert.match(await evaluate(() => document.querySelector('[data-atlas-guide]').textContent),/营地查看补给.*第一位守卫/);
  await click('[data-map]');
  assert.ok(await evaluate(() => document.querySelector('.atlas-story').open && !document.querySelector('.atlas-mission').open));
  await click('[data-camp]');
  assert.equal(await evaluate(() => document.querySelector('[data-chapter="1"]').disabled),true);
  await click('[data-chapter="0"]');
  for (let turn = 0; turn < 3; turn++) {
    await wait(() => document.querySelector('[data-stance]'));
    await click('[data-stance="' + (turn === 1 ? 'guard' : 'strike') + '"]');
    await answerAtlas(turn);
    if (turn === 1) {
      assert.match(await evaluate(() => document.querySelector('.atlas-combat').textContent),/屏障展开/);
      await capturePracticePage(cdp,'atlas-guardian',name);
    }
    await click('[data-advance]');
  }
  assert.equal(await wait(() => document.querySelector('.atlas-result')?.textContent),'守卫已击退！');
  assert.match(await evaluate(() => document.querySelector('[data-atlas-guide]').textContent),/每日航海委托/);
  await click('[data-map]');
  assert.ok(await evaluate(() => document.querySelector('.atlas-mission').open));
  assert.equal(await evaluate(() => document.querySelector('[data-chapter="1"]').disabled),false);
  await click('[data-mission]');
  for (const [id,count] of [['explore',6],['summit',8]]) {
    await evaluate(id => {
      const select = [...document.querySelectorAll('.atlas-section select')].find(select => select.querySelector('[value="scout"]'));
      select.value = id;
      select.dispatchEvent(new Event('change'));
    },id);
    await use('[data-launch]',method);
    for (let turn = 0; turn < count; turn++) {
      await answerAtlas(turn,false,true);
      await use('[data-advance]',method);
    }
    assert.equal(await wait(() => document.querySelector('.atlas-result')?.textContent),'信标已点亮！');
    await use('[data-map]',method);
  }
  for (const chapter of [1,2]) {
    await use('[data-chapter="' + chapter + '"]',method);
    for (let turn = 0; turn < 3; turn++) {
      await wait(() => document.querySelector('[data-stance]'));
      await use('[data-stance="' + (turn === 1 && chapter === 1 ? 'guard' : 'strike') + '"]',method);
      await answerAtlas(turn,false,true);
      await use('[data-advance]',method);
    }
    assert.equal(await wait(() => document.querySelector('.atlas-result')?.textContent),'守卫已击退！');
    await use('[data-map]',method);
  }
  await use('[data-launch]',method);
  await wait(() => document.querySelector('[data-exit-voyage]'));
  await use('[data-exit-voyage]',method);
  assert.ok(await wait(() => document.querySelector('.atlas-map')));
  await evaluate(() => { window.beforeAtlasReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeAtlasReload &&
    document.querySelector('[data-subject="math"][aria-label="数学，已点亮"]') &&
    document.querySelector('.atlas-panel')?.textContent),/已建造：瞭望台/);
  assert.equal(await evaluate(() => !!document.querySelector('[data-chapter-clear="0"]')),true);
  assert.equal(await evaluate(() => document.querySelectorAll('[data-chapter-clear]').length),3);
  assert.match(await evaluate(() => document.querySelector('[data-mission]').textContent),/今日奖励已领取/);
  if (!only) {
    await click('[data-claim-supply]');
    assert.equal(await evaluate(() => !!document.querySelector('[data-claim-supply]')),false);
    assert.match(await evaluate(() => document.querySelector('.atlas-panel').textContent),/补给已入库/);
  }
  console.log(name + ' · atlas：三档远征、三章守卫、失败、暂停、重开、返回、每日委托与重载正常');
}

async function checkRobot(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?robot-regression#learning?play=robot'});
  await wait(() => document.querySelector('.robot-grid'));
  const status = () => document.querySelector('.learning-session-body [role="status"]').textContent;
  await use('[data-command="forward"]',method);
  await use('[data-robot-run]',method);
  assert.match(await evaluate(status),/未到达信标/);
  await checkPracticeSession(cdp,use,method,() => document.querySelectorAll('.robot-program li').length,0,name);
  const point = await evaluate(() => {
    const node = document.querySelector('[data-command="forward"]');
    node.scrollIntoView({block:'center'});
    const {x,y,width,height} = node.getBoundingClientRect();
    return {x:x + width / 2,y:y + height / 2};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(() => document.querySelectorAll('.robot-program li').length === 1);
  const space = async selector => {
    await evaluate(selector => document.querySelector(selector).focus(),selector);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space'});
  };
  for (let i = 0; i < 3; i++) await space('[data-command="forward"]');
  await space('[data-robot-run]');
  assert.match(await evaluate(status),/4 条指令.*新纪录.*补给/);
  await space('[data-trace-back]');
  assert.match(await evaluate(() => document.querySelector('.robot-grid').getAttribute('aria-label')),/第 5 列/);
  await space('[data-trace-next]');
  assert.match(await evaluate(() => document.querySelector('.robot-grid').getAttribute('aria-label')),/第 6 列/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await capturePracticePage(cdp,'robot',name);
  await evaluate(() => { window.beforeRobotReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeRobotReload && document.querySelector('.robot-panel .game-best')?.textContent),/最佳：4 条指令/);
  const f = 'forward', l = 'left', r = 'right', repeat = 'repeat';
  const add = id => use('[data-command="' + id + '"]',method);
  await level('medium');
  for (let i = 0; i < 3; i++) await add(f);
  await use('[data-robot-run]',method);
  assert.match(await evaluate(status),/撞墙了：第 3 条/);
  assert.equal(await evaluate(() => document.querySelector('.robot-grid .robot-blocked').textContent),'×');
  assert.match(await evaluate(() => document.querySelector('.robot-program .robot-blocked').textContent),/3 · 前进（撞墙）/);
  await capturePracticePage(cdp,'robot-blocked',name);
  await use('[data-trace-back]',method);
  assert.equal(await evaluate(() => !!document.querySelector('.robot-blocked')),false);
  await use('[data-trace-next]',method);
  assert.equal(await evaluate(() => !!document.querySelector('.robot-grid .robot-blocked')),true);
  await add(r);
  await use('[data-move-command="3"]',method);
  assert.match(await evaluate(() => document.querySelector('.robot-program li:nth-child(3) span').textContent),/右转/);
  for (const id of [f,l,f,f]) await add(id);
  await use('[data-robot-run]',method);
  assert.match(await evaluate(status),/到达信标！用了 8 条指令/);
  await checkPracticeReturn(cdp,use,method,'robot');
  await level('medium');
  assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：8 条指令/);
  await level('hard');
  for (const id of [repeat,f,r,repeat,l,repeat,r,f]) await add(id);
  await use('[data-robot-run]',method);
  assert.match(await evaluate(status),/到达信标！用了 8 条指令/);
  await checkPracticeReturn(cdp,use,method,'robot');
  await level('hard');
  assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：8 条指令/);
  console.log(name + ' · robot：三档通关、撞墙、指令上移与回看、暂停、重开、返回与存档正常');
}

async function checkCircuit(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?circuit-regression#learning?play=circuit'});
  await wait(() => document.querySelector('.circuit-grid'));
  const status = () => document.querySelector('.learning-session-body [role="status"]')?.textContent;
  const test = () => evaluate(() => document.querySelector('[data-circuit-test]').click());
  await test();
  assert.match(await evaluate(status),/回路不通/);
  assert.equal(await evaluate(() => document.querySelector('.circuit-break').dataset.circuitTile),'0');
  assert.equal(await evaluate(() => document.querySelector('.circuit-break-mark').textContent),'×');
  await use('[data-circuit-tile="1"]',method);
  await checkPracticeSession(cdp,use,method,() => document.querySelector('.game-best').textContent,
    '操作 0 步 · 本难度最佳：—',name);
  const point = await evaluate(() => {
    const node = document.querySelector('[data-circuit-tile="1"]');
    node.scrollIntoView({block:'center'});
    const {x,y,width,height} = node.getBoundingClientRect();
    return {x:x + width / 2,y:y + height / 2};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(() => document.querySelector('.circuit-panel .game-best')?.textContent.startsWith('操作 1 步'));
  await evaluate(() => document.querySelector('[data-circuit-tile="5"]').focus());
  for (let i = 0; i < 3; i++) {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space'});
  }
  await test();
  assert.match(await evaluate(status),/灯亮了！共 4 步.*新纪录.*补给/);
  assert.equal(await evaluate(() => document.querySelector('[data-circuit-test]').disabled),true);
  assert.equal(await evaluate(() => document.querySelectorAll('.circuit-tile.powered').length),6);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await evaluate(() => window.scrollTo(0,0));
  await capturePracticePage(cdp,'circuit',name);
  await evaluate(() => { window.beforeCircuitReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeCircuitReload && document.querySelector('.circuit-panel .game-best')?.textContent),/最佳：4 步/);
  for (const [id,rotations,switchIndex,steps] of [
    ['medium',[[1,1],[3,2],[7,1],[8,3]],2,8],
    ['hard',[[0,1],[1,1],[3,1],[9,1],[10,2],[12,1],[14,2]],13,10],
  ]) {
    await level(id);
    const tile = index => '[data-circuit-tile="' + index + '"]';
    for (const [index,count] of rotations) for (let i = 0; i < count; i++) await use(tile(index),method);
    await use('[data-circuit-test]',method);
    assert.match(await evaluate(status),/开关断开/);
    assert.equal(await evaluate(() => Number(document.querySelector('.circuit-break').dataset.circuitTile)),switchIndex);
    await use(tile(switchIndex),method);
    await use('[data-circuit-test]',method);
    assert.match(await evaluate(status),new RegExp('灯亮了！共 ' + steps + ' 步'));
    assert.equal(await evaluate(() => !!document.querySelector('.circuit-break-mark')),false);
    await checkPracticeReturn(cdp,use,method,'circuit');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),new RegExp('最佳：' + steps + ' 步'));
  }
  console.log(name + ' · circuit：三档通关、开关断路、暂停、重开、返回与存档正常');
}

async function capturePracticePage({send,evaluate},game,name) {
  await evaluate(() => window.scrollTo(0,0));
  const {cssContentSize} = await send('Page.getLayoutMetrics');
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:true,
    clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1}});
  await writeFile(resolve(output,game + '-' + name + '.png'),Buffer.from(data,'base64'));
}

function practiceControls(cdp) {
  const {send,evaluate} = cdp;
  const use = async (selector,method) => {
    const point = await evaluate((selector,method) => {
      const node = document.querySelector(selector);
      if (!node || node.disabled || !node.getClientRects().length) throw new Error('控件不可操作：' + selector);
      if (method === 'keyboard') node.focus();
      node.scrollIntoView({block:method === 'touch' ? 'center' : 'nearest'});
      const {x,y,width,height} = node.getBoundingClientRect();
      return {x:x + width / 2,y:y + height / 2};
    },selector,method);
    if (method === 'touch') {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else {
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space'});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space'});
    }
  };
  const level = id => evaluate(id => {
    const select = document.querySelector('.learning-session-body select');
    select.value = id;
    select.dispatchEvent(new Event('change'));
  },id);
  return {use,level};
}

async function checkPracticeSession(cdp,use,method,read,initial,name) {
  const {send,evaluate} = cdp;
  const before = await evaluate(read);
  assert.notEqual(before,initial);
  const [width,height,mobile] = viewports[name];
  await send('Emulation.setDeviceMetricsOverride',{width:Math.min(width,360),height,deviceScaleFactor:1,mobile});
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  assert.equal(await evaluate(read),before);
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  const hidden = () => document.querySelector('.learning-session-body').hidden;
  await use('[data-session-pause]',method);
  assert.equal(await evaluate(hidden),true);
  await use('[data-session-restart]',method);
  await use('[data-session-cancel]',method);
  assert.equal(await evaluate(hidden),true);
  await use('[data-session-resume]',method);
  assert.equal(await evaluate(hidden),false);
  assert.equal(await evaluate(read),before);
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  assert.equal(await evaluate(read),initial);
}

async function checkPracticeReturn(cdp,use,method,id) {
  const {wait} = cdp;
  await use('.screen-learning header button:first-child',method);
  await wait(() => document.querySelector('[data-learning-jump]') &&
    !document.querySelector('.curriculum-selection')?.textContent.startsWith('正在加载'));
  await use('[data-learning-jump]',method);
  await wait(id => document.querySelector('[data-learning="' + id + '"]')?.getClientRects().length,id);
  await use('[data-learning="' + id + '"]',method);
  await wait(() => document.querySelector('.learning-session-body .game-best'));
}

async function checkMarket(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?market-regression#learning?play=market'});
  await wait(() => document.querySelector('.market-tray'));
  assert.equal(await evaluate(() => document.querySelector('[data-market-check]').disabled),true);
  await evaluate(() => {
    for (let i = 0; i < 3; i++) document.querySelector('[data-market-add="2"]').click();
  });
  assert.match(await evaluate(() => document.querySelector('.market-total').textContent),/2\.00 元/);
  await use('[data-market-remove="2"]',method);
  await use('[data-market-add="3"]',method);
  await use('[data-market-check]',method);
  assert.match(await evaluate(() => document.querySelector('.market-message').textContent),/找少了.*实付减去标价/);
  assert.match(await evaluate(() => document.querySelector('.market-total').textContent),/应找：2\.00 元.*已给：1\.00 元.*还差：1\.00 元/);
  await checkPracticeSession(cdp,use,method,() => document.querySelector('[data-market-actual]').textContent,'已给：0.00 元',name);
  const point = await evaluate(() => {
    const node = document.querySelector('[data-market-add="2"]');
    node.scrollIntoView({block:'center'});
    const {x,y,width,height} = node.getBoundingClientRect();
    return {x:x + width / 2,y:y + height / 2};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(() => document.querySelector('.market-total')?.textContent.includes('2.00'));
  const press = async selector => {
    await evaluate(selector => document.querySelector(selector).focus(),selector);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space'});
  };
  const submit = () => press('[data-market-check]');
  const next = () => press('[data-market-next]');
  await submit();
  assert.match(await evaluate(() => document.querySelector('.market-message').textContent),/找零正确/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await evaluate(() => window.scrollTo(0,0));
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
  await writeFile(resolve(output,'market-' + name + '.png'),Buffer.from(data,'base64'));
  await next();
  await press('[data-market-add="2"]');
  await press('[data-market-add="3"]');
  await press('[data-market-add="3"]');
  await submit();
  await next();
  await press('[data-market-add="1"]');
  await press('[data-market-add="2"]');
  await submit();
  await next();
  const result = () => document.querySelector('.learning-session-body [role="status"]').textContent;
  assert.match(await evaluate(result),/6 张／枚零钱，试错 0 次.*新纪录.*补给/);
  await evaluate(() => { window.beforeMarketReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeMarketReload && document.querySelector('.market-panel .game-best')?.textContent),/最佳：6 张／枚/);
  const solved = {medium:[[3,4],[2,3,4,5,6],[1,2,3,5]],hard:[[2,2,5,5],[1,2,5],[1,4,5]]};
  await level('hard');
  for (const i of [2,3,3,5,5]) await use('[data-market-add="' + i + '"]',method);
  await use('[data-market-check]',method);
  assert.match(await evaluate(() => document.querySelector('.market-message').textContent),/金额正确，但用了 5 张／枚/);
  assert.equal(await evaluate(() => Boolean(document.querySelector('[data-market-next]'))),false);
  for (const [id,orders] of Object.entries(solved)) {
    await level(id);
    for (const order of orders) {
      for (const i of order) await use('[data-market-add="' + i + '"]',method);
      await use('[data-market-check]',method);
      await use('[data-market-next]',method);
    }
    assert.match(await evaluate(result),/试错 0 次.*新纪录/);
    await checkPracticeReturn(cdp,use,method,'market');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：\d+ 张／枚/);
  }
  console.log(name + ' · market：三档通关、错答反馈、暂停、重开、返回与存档正常');
}

async function checkNonogram(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?nonogram-regression#learning?play=nonogram'});
  await wait(() => document.querySelector('.nonogram-grid'));
  await use('[data-pixel="0-0"]',method);
  assert.match(await evaluate(() => document.querySelector('.nonogram-grid tbody tr th').getAttribute('aria-label')),/符合线索/);
  await use('.screen-learning header button:first-child',method);
  await wait(() => document.querySelector('dialog[open] [data-keep-learning]'));
  await use('dialog[open] [data-keep-learning]',method);
  assert.ok(await evaluate(() => document.querySelector('[data-pixel="0-0"].painted') && !document.querySelector('dialog[open]')));
  await use('.screen-learning header button:first-child',method);
  await wait(() => document.querySelector('dialog[open] [data-leave-learning]'));
  await use('dialog[open] [data-leave-learning]',method);
  await wait(() => document.querySelector('[data-learning-jump]'));
  await use('[data-learning-jump]',method);
  await use('[data-learning="nonogram"]',method);
  await wait(() => document.querySelector('.nonogram-grid'));
  assert.equal(await evaluate(() => document.querySelectorAll('.nonogram-cell.painted').length),0);
  await use('[data-pixel="0-0"]',method);
  await use('[data-nonogram-check]',method);
  assert.match(await evaluate(() => document.querySelector('.nonogram-status').textContent),/已符合.*行、.*列/);
  await checkPracticeSession(cdp,use,method,() => document.querySelectorAll('.nonogram-cell.painted').length,0,name);
  const point = await evaluate(() => {
    const node = document.querySelector('[data-pixel="0-2"]');
    node.scrollIntoView({block:'center'});
    const {x,y,width,height} = node.getBoundingClientRect();
    return {x:x + width / 2,y:y + height / 2};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(() => document.querySelector('[data-pixel="0-2"].painted'));
  assert.match(await evaluate(() => document.querySelector('.nonogram-grid tbody tr th').getAttribute('aria-label')),/符合线索/);
  const press = async (key,code) => {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  };
  await press('ArrowDown','ArrowDown');
  assert.equal(await evaluate(() => document.activeElement.getAttribute('data-pixel')),'1-2');
  await press(' ','Space');
  assert.equal(await evaluate(() => document.querySelectorAll('.nonogram-cell.painted').length),2);
  await evaluate(() => {
    document.querySelector('[data-pencil="cross"]').click();
    document.querySelector('[data-pixel="0-0"]').click();
  });
  assert.match(await evaluate(() => document.querySelector('[data-pixel="0-0"]').textContent),/×/);
  await evaluate(() => {
    document.querySelector('[data-pencil="fill"]').click();
    for (const id of ['1-1','1-3','2-0','2-1','2-2','2-3','2-4','3-1','3-2','3-3','4-2']) {
      document.querySelector('[data-pixel="' + id + '"]').click();
    }
    document.querySelector('[data-nonogram-check]').focus();
  });
  await press(' ','Space');
  assert.match(await evaluate(() => document.querySelector('.nonogram-status').textContent),/拼图完成！核对 1 次.*新纪录.*补给/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await evaluate(() => window.scrollTo(0,0));
  await capturePracticePage(cdp,'nonogram',name);
  await evaluate(() => { window.beforeNonogramReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeNonogramReload && document.querySelector('.nonogram-panel .game-best')?.textContent),/最佳：核对 1 次/);
  const patterns = {
    medium:['...#...','...##..','...###.','...####','.......','#######','.#####.'],
    hard:['....#....','....#....','..#####..','.#######.','.##.#.##.','.#######.','.##...##.','..#####..','...#.#...'],
  };
  for (const [id,pattern] of Object.entries(patterns)) {
    await level(id);
    for (const [row,line] of pattern.entries()) {
      for (let col = 0; col < line.length; col++) if (line[col] === '#') await use('[data-pixel="' + row + '-' + col + '"]',method);
    }
    await use('[data-nonogram-check]',method);
    assert.match(await evaluate(() => document.querySelector('.nonogram-status').textContent),/拼图完成！核对 1 次/);
    await checkPracticeReturn(cdp,use,method,'nonogram');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：核对 1 次/);
  }
  console.log(name + ' · nonogram：三档通关、线索核对、暂停、重开、返回与存档正常');
}

async function checkClock(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?clock-regression#learning?play=clock'});
  await wait(() => document.querySelector('.clock-face'));
  const touchDial = async position => {
    const point = await evaluate(position => {
      const node = document.querySelector('.clock-face');
      node.scrollIntoView({block:'center'});
      const {x,y,width,height} = node.getBoundingClientRect(), angle = position * Math.PI / 6;
      return {x:x + width * (.5 + .38 * Math.sin(angle)),y:y + height * (.5 - .38 * Math.cos(angle))};
    },position);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  const click = selector => evaluate(selector => document.querySelector(selector).click(),selector);
  const time = () => document.querySelector('.clock-adjust strong').textContent;
  const boundary = async (selector,expected) => {
    await use(selector,method);
    assert.equal(await evaluate(time),expected);
  };
  await use('[data-clock-hand="minute"]',method);
  await boundary('[data-clock-less]','11:59');
  await boundary('[data-clock-more]','12:00');
  await use('[data-clock-hand="hour"]',method);
  await boundary('[data-clock-more]','1:00');
  await use('[data-clock-hand="minute"]',method);
  await boundary('[data-clock-less]','12:59');
  await evaluate(() => document.querySelector('.clock-face').focus());
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight'});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight'});
  assert.equal(await evaluate(time),'1:00');
  await use('[data-clock-hand="hour"]',method);
  await boundary('[data-clock-less]','12:00');
  await use('[data-clock-more]',method);
  await use('[data-clock-check]',method);
  assert.match(await evaluate(() => document.querySelector('.clock-status').textContent),/时针不对/);
  await checkPracticeSession(cdp,use,method,time,'12:00',name);
  await touchDial(7);
  assert.equal(await evaluate(time),'7:00');
  await click('[data-clock-check]');
  assert.match(await evaluate(() => document.querySelector('.clock-status').textContent),/校时正确/);
  await click('[data-clock-next]');
  await evaluate(() => document.querySelector('.clock-face').focus());
  for (let i = 0; i < 3; i++) {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft'});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft'});
  }
  await click('[data-clock-hand="minute"]');
  await touchDial(6);
  assert.equal(await evaluate(time),'9:30');
  await click('[data-clock-check]');
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await evaluate(() => window.scrollTo(0,0));
  const {cssContentSize} = await send('Page.getLayoutMetrics');
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:true,
    clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1}});
  await writeFile(resolve(output,'clock-' + name + '.png'),Buffer.from(data,'base64'));
  await click('[data-clock-next]');
  await click('[data-clock-check]');
  await click('[data-clock-next]');
  assert.match(await evaluate(() => document.querySelector('.clock-status').textContent),/完成 3 项校时，核对 3 次.*补给/);
  await evaluate(() => { window.beforeClockReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeClockReload && document.querySelector('.clock-panel .game-best')?.textContent),/最佳：核对 3 次/);
  for (const [id,orders] of Object.entries({medium:[[2,15],[6,45],[8,25]],hard:[[5,6],[12,13],[1,12]]})) {
    await level(id);
    for (const [hour,minute] of orders) {
      if (name === 'phone') {
        if (hour !== 12) await touchDial(hour);
        await use('[data-clock-hand="minute"]',method);
        await touchDial(minute / 5);
      } else {
        const adjust = async (value,range) => {
          const delta = value > range / 2 ? value - range : value;
          for (let i = 0; i < Math.abs(delta); i++) await use(delta > 0 ? '[data-clock-more]' : '[data-clock-less]',method);
        };
        await adjust((hour + (minute > 30 ? 1 : 0)) % 12,12);
        await use('[data-clock-hand="minute"]',method);
        await adjust(minute,60);
      }
      assert.equal(await evaluate(time),hour + ':' + String(minute).padStart(2,'0'));
      await use('[data-clock-check]',method);
      await use('[data-clock-next]',method);
    }
    assert.match(await evaluate(() => document.querySelector('.clock-status').textContent),/完成 3 项校时，核对 3 次/);
    await checkPracticeReturn(cdp,use,method,'clock');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：核对 3 次/);
  }
  console.log(name + ' · clock：三档通关、错答反馈、暂停、重开、返回与存档正常');
}

async function checkGeography(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await send('Page.navigate',{url:origin + '/?geography-regression#learning?play=geography'});
  await wait(() => document.querySelector('.geo-grid'));
  await use('[data-coordinate="0,0"]',method);
  await use('[data-geo-check]',method);
  assert.match(await evaluate(() => document.querySelector('.geo-status').textContent),/向北.*向东/);
  await checkPracticeSession(cdp,use,method,() => document.querySelector('.geo-status').textContent,
    'N 北纬 · S 南纬 · E 东经 · W 西经',name);
  const click = selector => evaluate(selector => document.querySelector(selector).click(),selector);
  const point = await evaluate(() => {
    const node = document.querySelector('[data-coordinate="30,60"]');
    node.scrollIntoView({block:'center'});
    const {x,y,width,height} = node.getBoundingClientRect();
    return {x:x + width / 2,y:y + height / 2};
  });
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait(() => document.querySelector('[data-coordinate="30,60"][aria-pressed="true"]'));
  await click('[data-geo-check]');
  assert.match(await evaluate(() => document.querySelector('.geo-status').textContent),/北纬 30°、东经 60°/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await evaluate(() => window.scrollTo(0,0));
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
  await writeFile(resolve(output,'geography-' + name + '.png'),Buffer.from(data,'base64'));
  await click('[data-geo-next]');
  await evaluate(() => document.querySelector('[data-coordinate="0,0"]').focus());
  for (const [key,code] of [['ArrowDown','ArrowDown'],['ArrowLeft','ArrowLeft'],[' ','Space']]) {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  }
  assert.equal(await evaluate(() => document.querySelector('[aria-pressed="true"].geo-point').dataset.coordinate),'-30,-30');
  await click('[data-geo-check]');
  await click('[data-geo-next]');
  await click('[data-coordinate="0,90"]');
  await click('[data-geo-check]');
  await click('[data-geo-next]');
  const result = () => document.querySelector('.learning-session-body [role="status"]').textContent;
  assert.match(await evaluate(result),/完成 3 项定位，核对 3 次.*补给/);
  await evaluate(() => { window.beforeGeoReload = true; });
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeGeoReload && document.querySelector('.geo-panel .game-best')?.textContent),/最佳：核对 3 次/);
  for (const [id,targets] of Object.entries({medium:['30,30','60,-60','-30,0'],hard:['40,60','-40,-60','0,80']})) {
    await level(id);
    const step = id === 'medium' ? 30 : 20;
    assert.match(await evaluate(() => document.querySelector('.geo-directions').textContent),
      new RegExp('纬度 \\+' + step + '°.*纬度 −' + step + '°.*经度 −' + step + '°.*经度 \\+' + step + '°'));
    const start = '.geo-start';
    assert.equal(await evaluate(selector => document.querySelector(selector).textContent,start),'起');
    await use(start,method);
    assert.equal(await evaluate(selector => document.querySelector(selector).textContent,start),'起◆');
    for (const target of targets) {
      await use('[data-coordinate="' + target + '"]',method);
      await use('[data-geo-check]',method);
      await use('[data-geo-next]',method);
    }
    assert.match(await evaluate(result),/完成 3 项定位，核对 3 次/);
    await checkPracticeReturn(cdp,use,method,'geography');
    await level(id);
    assert.match(await evaluate(() => document.querySelector('.game-best').textContent),/最佳：核对 3 次/);
  }
  console.log(name + ' · geography：三档通关、错答反馈、暂停、重开、返回与存档正常');
}

async function checkTimeline(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const file = i => '[data-timeline-file="' + i + '"]';
  const check = '[data-timeline-check]';
  const status = () => document.querySelector('.timeline-panel .learning-session-body [role="status"]')?.textContent;
  await send('Page.navigate',{url:origin + '/?timeline#learning?play=timeline'});
  await wait(() => document.querySelector('[data-timeline-title]'));
  await use(file(0),method);
  await checkPracticeSession(cdp,use,method,status,'已收录 0 / 3 条档案',name);
  for (const [id,orders] of Object.entries({
    easy:[[1,0,2],[2,0,1],[0,2,1]],
    medium:[[1,3,0,2],[1,3,0,2],[2,0,3,1]],
    hard:[[1,0,4,3,2],[0,3,1,2,4],[0,3,2,1,4]],
  })) {
    await level(id);
    for (const [page,order] of orders.entries()) {
      if (id === 'easy' && page === 0) {
        for (const i of [0,1,2]) await use(file(i),method);
        await use(check,method);
        assert.match(await evaluate(status),/第 1 与第 2 条时间先后颠倒/);
        assert.deepEqual(await evaluate(() => Array.from(document.querySelectorAll('.timeline-inversion'),node => node.dataset.timelinePosition)),['0','1']);
        await use('[data-timeline-position="1"] button:first-child',method);
        assert.match(await evaluate(() => document.querySelector('[data-timeline-position="0"]').textContent),/秦统一六国/);
        assert.equal(await evaluate(() => document.activeElement.closest('li')?.dataset.timelinePosition),'0');
        assert.equal(await evaluate(() => document.activeElement.matches('button:not(:disabled)')),true);
        assert.equal(await evaluate(() => document.querySelectorAll('.timeline-inversion').length),0);
      } else {
        for (const i of order) await use(file(i),method);
      }
      await use(check,method);
      assert.match(await evaluate(status),/顺序正确/);
      if (id === 'hard' && page === 0) await capturePracticePage(cdp,'timeline',name);
      await use('[data-timeline-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('完成 3 页史册，共校对 ' + (id === 'easy' ? 4 : 3) + ' 次'));
    await checkPracticeReturn(cdp,use,method,'timeline');
  }
  await evaluate(() => {window.beforeTimelineReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeTimelineReload &&
    document.querySelector('.timeline-panel .game-best')?.textContent),/校对 4 次/);
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(name + ' · timeline：三档通关、错序调整、暂停、重开、返回和刷新存档正常');
}

async function checkLever(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const slot = value => '[data-lever-slot="' + value + '"]';
  const status = () => document.querySelector('.lever-panel .learning-session-body [role="status"]')?.textContent;
  await send('Page.navigate',{url:origin + '/?lever#learning?play=lever'});
  await wait(() => document.querySelector('[data-lever-title]'));
  await use(slot(2),method);
  await checkPracticeSession(cdp,use,method,status,'锁扣已扣好 · 右侧砝码位于第 1 格',name);
  for (const [id,slots] of Object.entries({easy:[3,2,3],medium:[3,2,4],hard:[4,3,3]})) {
    await level(id);
    for (const [index,target] of slots.entries()) {
      if (id === 'easy' && index === 0) {
        await use('[data-lever-check]',method);
        assert.match(await evaluate(status),/左侧下降，右砝码往外移/);
      }
      await use(slot(target),method);
      await use('[data-lever-check]',method);
      assert.match(await evaluate(status),/横杆平衡/);
      if (id === 'hard' && index === 0) await capturePracticePage(cdp,'lever',name);
      await use('[data-lever-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('完成 3 项实验，共释放 ' + (id === 'easy' ? 4 : 3) + ' 次'));
    await checkPracticeReturn(cdp,use,method,'lever');
  }
  await evaluate(() => {window.beforeLeverReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeLeverReload && document.querySelector('.lever-panel .game-best')?.textContent),/释放 4 次/);
  console.log(name + ' · lever：三档通关、力矩反馈、暂停、重开、返回和刷新存档正常');
}

async function checkSpelling(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const status = () => document.querySelector('.spell-panel .learning-session-body [role="status"]')?.textContent;
  const key = async value => {
    if (method === 'touch') return use('[data-spell-key="' + value + '"]',method);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:value,code:value.length === 1 ? 'Key' + value.toUpperCase() : value});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:value,code:value.length === 1 ? 'Key' + value.toUpperCase() : value});
  };
  const submit = async guess => {
    for (const letter of guess) await key(letter);
    await key('Enter');
  };
  await send('Page.navigate',{url:origin + '/?spelling#learning?play=spelling'});
  await wait(() => document.querySelector('[data-spell-title]'));
  await key('b');
  await checkPracticeSession(cdp,use,method,status,'还可提交 6 次',name);
  for (const [id,words] of Object.entries({easy:['book','fish','milk'],medium:['apple','plant','clock'],hard:['banana','pencil','rabbit']})) {
    await level(id);
    if (method === 'keyboard') await evaluate(() => document.activeElement.blur());
    for (const [i,word] of words.entries()) {
      if (id === 'easy' && i === 0) {
        await key('x');
        await key('Backspace');
        await submit('oooo');
        assert.equal(await evaluate(() => document.querySelectorAll('.spell-row .spell-exact').length),2);
        await capturePracticePage(cdp,'spelling',name);
      }
      await submit(word);
      assert.equal(await evaluate(status),'拼对了：' + word);
      await use('[data-spell-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('拼出 3 / 3 个单词，共提交 ' + (id === 'easy' ? 4 : 3) + ' 次'));
    await checkPracticeReturn(cdp,use,method,'spelling');
  }
  await evaluate(() => {window.beforeSpellingReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeSpellingReload && document.querySelector('.spell-panel .game-best')?.textContent),/提交 4 次/);
  console.log(name + ' · spelling：三档通关、重复字母反馈、退格、暂停、重开和刷新存档正常');
}

async function checkElements(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const number = value => '[data-element-number="' + value + '"]';
  const symbol = value => '[data-element-symbol="' + value + '"]';
  const status = () => document.querySelector('.elements-panel .learning-session-body [role="status"]')?.textContent;
  await send('Page.navigate',{url:origin + '/?elements#learning?play=elements'});
  await wait(() => document.querySelector('[data-elements-title]'));
  await use(number(1),method);
  await checkPracticeSession(cdp,use,method,status,'已归位 0 / 4，请选择元素。',name);
  for (const [id,boards] of Object.entries({
    easy:[{1:'H',6:'C',7:'N',8:'O'},{9:'F',15:'P',16:'S',17:'Cl'}],
    medium:[{11:'Na',12:'Mg',13:'Al',19:'K'},{20:'Ca',26:'Fe',29:'Cu',30:'Zn'}],
    hard:[{2:'He',5:'B',10:'Ne',14:'Si',18:'Ar'},{24:'Cr',25:'Mn',28:'Ni',47:'Ag',53:'I'}],
  })) {
    await level(id);
    for (const [index,board] of boards.entries()) {
      for (const [atomicNumber,label] of Object.entries(board)) {
        await use(number(atomicNumber),method);
        if (id === 'easy' && label === 'H') {
          await use(symbol('O'),method);
          assert.equal(await evaluate(status),'氢不是 O，请再试。');
          assert.equal(await evaluate(() => document.querySelector('.element-mismatch').dataset.elementSymbol),'O');
        }
        await use(symbol(label),method);
        assert.match(await evaluate(status),new RegExp('的符号是 ' + label + '。'));
        assert.equal(await evaluate(() => document.querySelectorAll('.element-symbols button,.element-empty').length),Object.keys(board).length);
        assert.match(await evaluate(() => document.querySelector('.element-latest').textContent),new RegExp('→ ' + label + ' ✓'));
        if (id === 'medium' && index === 0 && label === 'Na') await capturePracticePage(cdp,'elements',name);
      }
      await use('[data-elements-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('共试配 ' + ({easy:9,medium:8,hard:10})[id] + ' 次'));
    await checkPracticeReturn(cdp,use,method,'elements');
  }
  await evaluate(() => {window.beforeElementsReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeElementsReload &&
    document.querySelector('.elements-panel .game-best')?.textContent),/试配 9 次/);
  console.log(name + ' · elements：三档通关、错配反馈、暂停、重开和刷新存档正常');
}

async function checkTyping(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const input = '[data-typing-input]';
  const status = () => document.querySelector('.typing-panel .learning-session-body [role="status"]')?.textContent;
  const focus = async () => {
    if (method === 'touch') await use(input,method);
    else await evaluate(selector => document.querySelector(selector).focus(),input);
  };
  const press = async key => {
    const windowsVirtualKeyCode = key === 'Backspace' ? 8 : 13;
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key});
  };
  await send('Page.navigate',{url:origin + '/?typing#learning?play=typing'});
  await wait(() => document.querySelector('[data-typing-title]'));
  await focus();
  await send('Input.insertText',{text:'r'});
  await checkPracticeSession(cdp,use,method,status,'已正确录入 0 / 8 个字符',name);
  for (const id of ['easy','medium','hard']) {
    await level(id);
    for (let line = 0; line < 5; line++) {
      await focus();
      const target = await evaluate(() => document.querySelector('.typing-reference').getAttribute('aria-label'));
      if (id === 'easy' && line === 0) {
        await send('Input.insertText',{text:'R'});
        assert.match(await evaluate(status),/第 1 个字符不一致/);
        assert.equal(await evaluate(() => document.querySelector('[data-typing-next]').disabled),true);
        await press('Backspace');
      }
      for (const character of target) {
        await send('Input.insertText',{text:character});
        if (id === 'medium' && line === 2 && character === ',') await capturePracticePage(cdp,'typing',name);
      }
      assert.equal(await evaluate(status),'本行一致。');
      if (method === 'keyboard') await press('Enter');
      else await use('[data-typing-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('录入 5 行.*无错字通过 ' + (id === 'easy' ? 4 : 5) + ' / 5 行'));
    await checkPracticeReturn(cdp,use,method,'typing');
  }
  await evaluate(() => {window.beforeTypingReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeTypingReload && document.querySelector('.typing-panel .game-best')?.textContent),/最佳：\d+ 秒/);
  console.log(name + ' · typing：三档通关、错字定位、回改、暂停、重开和刷新存档正常');
}

async function checkTangram(name,cdp,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const control = id => '[data-tangram-control="' + id + '"]';
  const status = () => document.querySelector('.tangram-panel .learning-session-body [role="status"]')?.textContent;
  const pose = () => document.querySelector('[data-tangram-pose]').dataset.tangramPose.split(',').map(Number);
  const key = async (key,code = key) => {
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  };
  const move = async (x,y) => {
    if (method === 'keyboard') {
      const [a,b] = await evaluate(pose);
      for (let i = 0; i < Math.abs(x - a); i++) await key(x > a ? 'ArrowRight' : 'ArrowLeft');
      for (let i = 0; i < Math.abs(y - b); i++) await key(y > b ? 'ArrowDown' : 'ArrowUp');
    } else {
      const point = await evaluate((x,y) => {
        const svg = document.querySelector('.tangram-board-image');
        svg.scrollIntoView({block:'center'});
        const {left,top,width,height} = svg.getBoundingClientRect(), view = svg.viewBox.baseVal;
        return {x:left + (x - view.x) / view.width * width,y:top + (y - view.y) / view.height * height};
      },x,y);
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    assert.deepEqual((await evaluate(pose)).slice(0,2),[x,y]);
  };
  const place = () => method === 'keyboard' ? key('Enter') : use(control('place'),method);
  await send('Page.navigate',{url:origin + '/?tangram#learning?play=tangram'});
  await wait(() => document.querySelector('[data-tangram-title]'));
  const initial = await evaluate(status);
  await use(control('hint'),method);
  assert.ok(await evaluate(() => document.querySelector('.tangram-reference')));
  await checkPracticeSession(cdp,use,method,status,initial,name);
  for (const [id,{rounds}] of Object.entries(tangramLevels)) {
    await level(id);
    for (const [index,{tiles}] of rounds.entries()) {
      for (const [i,[,x,y,turn,flip]] of tiles.entries()) {
        await use('[data-tangram-piece="' + i + '"]',method);
        if (id === 'easy' && index === 0 && i === 0) {
          await move(0,0);
          await place();
          assert.match(await evaluate(status),/超出了目标轮廓/);
        }
        if (id === 'easy' && index === 0 && i === 1) {
          await move(2,2);
          await keyOrControl('r','KeyR','turn');
          await keyOrControl('r','KeyR','turn');
          await place();
          assert.match(await evaluate(status),/重叠/);
        }
        await move(x,y);
        const [, , currentTurn] = await evaluate(pose);
        for (let j = 0; j < (turn - currentTurn + 4) % 4; j++) await keyOrControl('r','KeyR','turn');
        if (flip) await keyOrControl('f','KeyF','flip');
        await place();
        if (id === 'hard' && index === 2 && i === 4) await capturePracticePage(cdp,'tangram',override ? name + '-' + method : name);
      }
      assert.equal(await evaluate(status),'轮廓已完整填满！');
      await use('[data-tangram-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('完成 3 幅图。超界或重叠 ' + (id === 'easy' ? 2 : 0) + ' 次，使用参考 0 次'));
    await checkPracticeReturn(cdp,use,method,'tangram');
  }
  await evaluate(() => {window.beforeTangramReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeTangramReload && document.querySelector('.tangram-panel .game-best')?.textContent),/失误与参考共 2 次/);
  console.log(name + ' · tangram：三档九图通关、翻面、超界与重叠拒绝、暂停、重开和存档正常');

  function keyOrControl(keyValue,code,id) {
    return method === 'keyboard' ? key(keyValue,code) : use(control(id),method);
  }
}

async function checkRhythm(name,cdp,browser,browserContextId,targetId,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const start = '[data-rhythm-start]', next = '[data-rhythm-next]';
  const status = () => document.querySelector('.rhythm-panel .learning-session-body [role="status"]')?.textContent;
  const started = async () => {
    await evaluate(selector => {
      document.querySelector(selector).addEventListener('click',() => {window.rhythmPressed = performance.now();},{capture:true,once:true});
    },start);
    await use(start,method);
    await wait(() => document.querySelector('[data-rhythm-tap]'));
  };
  const tapEach = async (notes,countIn,capture) => {
    const point = method === 'touch' ? await evaluate(() => {
      const button = document.querySelector('[data-rhythm-tap]');
      button.scrollIntoView({block:'center'});
      const {x,y,width,height} = button.getBoundingClientRect();
      return {x:x + width / 2,y:y + height / 2};
    }) : null;
    for (const [i,at] of notes.entries()) {
      for (;;) {
        const remaining = await evaluate(ms => window.rhythmPressed + ms - performance.now(),countIn + at);
        if (remaining <= 8) break;
        await delay(Math.min(remaining - 4,250));
      }
      if (method === 'touch') {
        await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else {
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
      }
      if (capture && i === 0) {
        const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
        await writeFile(resolve(output,'rhythm-' + name + (override ? '-' + method : '') + '.png'),Buffer.from(data,'base64'));
      }
    }
  };
  await send('Page.navigate',{url:origin + '/?rhythm#learning?play=rhythm'});
  await wait(selector => document.querySelector(selector),start);
  assert.equal(await evaluate(() => document.querySelector('.rhythm-panel .learning-session-body').textContent.includes('null')),false);
  await started();
  const [width,height,mobile] = viewports[name];
  await send('Emulation.setDeviceMetricsOverride',{width:Math.min(width,360),height,deviceScaleFactor:1,mobile});
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  await use('[data-session-pause]',method);
  assert.equal(await evaluate(() => document.querySelector('.learning-session-body').hidden),true);
  await use('[data-session-resume]',method);
  assert.equal(await evaluate(() => document.activeElement.matches('[data-rhythm-tap]')),true);
  if (name === 'desktop') {
    const {targetId:other} = await browser.send('Target.createTarget',{url:'about:blank',browserContextId});
    try {
      await browser.send('Target.activateTarget',{targetId:other});
      await wait(() => document.hidden && document.querySelector('[data-rhythm-start]')?.textContent === '继续这条路线');
      await browser.send('Target.activateTarget',{targetId});
      await wait(() => !document.hidden);
      assert.match(await evaluate(status),/切换页面时已暂停/);
      await use(start,method);
      assert.equal(await evaluate(() => document.activeElement.matches('[data-rhythm-tap]')),true);
    } finally {await browser.send('Target.closeTarget',{targetId:other});}
  }
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  assert.equal(await evaluate(() => document.activeElement.matches('[data-rhythm-start]')),true);
  await started();
  if (name === 'desktop') {
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await wait(() => document.querySelector('.rhythm-ticker')?.textContent === '第 1 小节 · 第 1 拍');
    const space = {key:' ',code:'Space',windowsVirtualKeyCode:32};
    await send('Input.dispatchKeyEvent',{type:'keyDown',...space});
    await send('Input.dispatchKeyEvent',{type:'keyDown',autoRepeat:true,...space});
    await send('Input.dispatchKeyEvent',{type:'keyUp',...space});
    assert.ok(await evaluate(() => [...document.querySelectorAll('.rhythm-token')].every(node => node.hidden)));
    await send('Emulation.setEmulatedMedia',{features:[]});
  } else await delay(3800);
  await wait(() => document.querySelector('.rhythm-counts'));
  assert.match(await evaluate(status),/未通过/);
  if (name === 'desktop') assert.match(await evaluate(() => document.querySelector('.rhythm-counts').textContent),/漏投 7 · 多投 0$/);
  await use(next,method);
  assert.match(await evaluate(() => document.querySelector('[data-rhythm-title]').textContent),/路线 1 \/ 3/);
  for (const [id,{charts}] of Object.entries(rhythmLevels)) {
    if (id !== 'easy') await level(id);
    for (const [index,chart] of charts.entries()) {
      const {countIn,notes} = schedule(chart);
      await started();
      await tapEach(notes,countIn,id === 'hard' && index === 0);
      await wait(() => document.querySelector('.rhythm-counts'));
      assert.match(await evaluate(status),/路线通过/);
      await use(next,method);
    }
    assert.match(await evaluate(status),new RegExp('通过 3 条路线.*重试 ' + Number(id === 'easy') + ' 次'));
    await checkPracticeReturn(cdp,use,method,'rhythm');
  }
  await evaluate(() => {window.beforeRhythmReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeRhythmReload && document.querySelector('.rhythm-panel .game-best')?.textContent),/损失 \d+ 分/);
  console.log(name + ' · rhythm：三档九条邮路通关、有效投递、失败重试、暂停、重开和存档正常');
}

async function checkFoodWeb(name,cdp,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const pick = id => use('[data-food-node="' + id + '"]',method);
  const connectEdge = async ([from,to]) => {await pick(from); await pick(to);};
  const check = () => use('[data-food-check]',method);
  const status = () => document.querySelector('.food-panel .learning-session-body [role="status"]')?.textContent;
  await send('Page.navigate',{url:origin + '/?food-web#learning?play=food-web'});
  await wait(() => document.querySelector('[data-food-heading]'));
  if (override && name === 'phone') assert.equal(await evaluate(() =>
    getComputedStyle(document.querySelector('.food-cards')).gridTemplateColumns.split(' ').length),2);
  await connectEdge(['hopper','grass']);
  assert.match(await evaluate(status),/方向反了/);
  await connectEdge(['grass','hopper']);
  await use('[data-session-pause]',method);
  assert.equal(await evaluate(() => document.querySelector('.learning-session-body').hidden),true);
  await use('[data-session-resume]',method);
  assert.equal(await evaluate(() => document.querySelectorAll('.food-route').length),1);
  await use('[data-food-remove="0"]',method);
  assert.equal(await evaluate(() => document.querySelectorAll('.food-route').length),0);
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  for (const [id,{sites}] of Object.entries(foodWebLevels)) {
    if (id !== 'easy') await level(id);
    for (const [position,site] of sites.entries()) {
      const all = site.nodes.flatMap(({id,foods}) => foods.map(food => [food,id]));
      let backup;
      if (site.remove) {
        const reachable = traceFood(site,all,site.remove);
        backup = all.find(([from,to]) => to === site.protect && reachable.has(from));
      }
      for (const edge of all) if (edge !== backup) await connectEdge(edge);
      await check();
      if (backup) {
        assert.match(await evaluate(status),/先预测/);
        await use('[data-food-predict="no"]',method);
        assert.match(await evaluate(status),/已撤去/);
        await check();
        assert.match(await evaluate(status),/暂无可达食物/);
        await connectEdge(backup);
        assert.ok(await evaluate(() => document.querySelector('.food-broken') &&
          document.querySelector('[data-food-state="removed"] button').disabled));
        if (position === 0) {
          await evaluate(() => document.querySelector('.food-cards').scrollIntoView({block:'start'}));
          const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
          await writeFile(resolve(output,'food-web-' + name + (override ? '-' + method : '') + '.png'),Buffer.from(data,'base64'));
        }
        await check();
      }
      assert.match(await evaluate(status),/食物网接通|仍能沿箭头获得能量/);
      assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await use('[data-food-next]',method);
    }
    assert.match(await evaluate(status),new RegExp('失误 ' + (id === 'hard' ? 3 : 0) + ' 次'));
    await checkPracticeReturn(cdp,use,method,'food-web');
  }
  await evaluate(() => {window.beforeFoodReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeFoodReload && document.querySelector('.food-panel .game-best')?.textContent),/失误 0 次/);
  console.log(name + ' · food-web：三档九站、方向纠错、拆线、食物中断、暂停与存档正常');
}

async function checkIdiomChain(name,cdp,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const pick = word => use('[data-idiom-card="' + word + '"]',method);
  const status = () => document.querySelector('.idiom-panel .learning-session-body [role="status"]')?.textContent;
  await send('Page.navigate',{url:origin + '/?idiom-chain#learning?play=idiom-chain'});
  await wait(() => document.querySelector('[data-idiom-title]'));
  if (override && name === 'phone') assert.equal(await evaluate(() =>
    getComputedStyle(document.querySelector('.idiom-cards')).gridTemplateColumns.split(' ').length),2);
  await pick('大功告成');
  assert.match(await evaluate(status),/现在要接「意」/);
  await pick('意味深长');
  await pick('长驱直入');
  assert.match(await evaluate(status),/没有后继/);
  assert.ok(await evaluate(() => document.activeElement.matches('[data-idiom-undo]')));
  await use('[data-idiom-hint]',method);
  assert.match(await evaluate(status),/走不到终点/);
  await use('[data-idiom-undo]',method);
  assert.match(await evaluate(status),/已撤回「长驱直入」/);
  await use('[data-session-pause]',method);
  await use('[data-session-resume]',method);
  assert.match(await evaluate(() => document.querySelector('[data-idiom-tail]').textContent),/长$/);
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  for (const [id,{routes}] of Object.entries(idiomRoutes)) {
    if (id !== 'easy') await level(id);
    for (const [index,route] of routes.entries()) {
      const path = [];
      while (!canFinish(route,path)) {
        const word = nextHint(route,path);
        assert.ok(word);
        if (override && method === 'touch' && id === 'hard' && index === 0) await evaluate(word => {
          document.querySelector('[data-idiom-card="' + word + '"]').addEventListener('click',() => {
            window.idiomCardScroll = scrollY;
          },{capture:true,once:true});
        },word);
        await pick(word);
        path.push(word);
        if (override && method === 'touch' && id === 'hard' && index === 0 &&
            await evaluate(() => document.activeElement.matches('[data-idiom-tail]'))) {
          assert.ok(await evaluate(() => Math.abs(scrollY - window.idiomCardScroll) <= 1),'接牌后卡区不应跳回规则区');
        }
        if (id === 'hard' && index === 0 && path.length === 4) {
          await evaluate(() => document.querySelector('[data-idiom-title]').scrollIntoView({block:'start'}));
          const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
          await writeFile(resolve(output,'idiom-chain-' + name + (override ? '-' + method : '') + '.png'),Buffer.from(data,'base64'));
        }
      }
      assert.equal(await evaluate(() => document.querySelectorAll('[data-idiom-visited]').length),route.stops.length);
      await use('[data-idiom-finish]',method);
      assert.match(await evaluate(status),/全部经过/);
      assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await use('[data-idiom-next]',method);
    }
    assert.match(await evaluate(status),/共用 0 次/);
    await checkPracticeReturn(cdp,use,method,'idiom-chain');
  }
  await evaluate(() => {window.beforeIdiomReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforeIdiomReload && document.querySelector('.idiom-panel .game-best')?.textContent),/试错、撤回与提示 0 次/);
  console.log(name + ' · idiom-chain：三档九关、歧路撤回、词义驿站与刷新存档正常');
}

async function checkPoetry(name,cdp,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const input = '[data-poetry-input]';
  const status = () => document.querySelector('.poetry-panel .learning-session-body [role="status"]')?.textContent;
  const enter = async () => {
    const key = {key:'Enter',code:'Enter',windowsVirtualKeyCode:13};
    await send('Input.dispatchKeyEvent',{type:'keyDown',text:'\r',...key});
    await send('Input.dispatchKeyEvent',{type:'keyUp',...key});
  };
  const write = async text => {
    await use(input,method);
    await evaluate(selector => document.querySelector(selector).select(),input);
    await send('Input.insertText',{text});
    assert.equal(await evaluate(selector => document.querySelector(selector).value,input),text);
  };
  const submit = () => method === 'keyboard' ? enter() : use('[data-poetry-submit]',method);
  await send('Page.navigate',{url:origin + '/?poetry#learning?play=poetry-flight'});
  await wait(selector => document.querySelector(selector),input);
  if (name === 'desktop') await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.ok(await evaluate(() => !document.querySelector('.poetry-panel .learning-session-body').textContent.includes('null')));
  await write('上下求索');
  await submit();
  assert.match(await evaluate(status),/未收录.*不扣次数/);
  await evaluate(selector => document.querySelector(selector).select(),input);
  await send('Input.imeSetComposition',{text:'床前明月光',selectionStart:5,selectionEnd:5});
  await enter();
  assert.match(await evaluate(status),/未收录/);
  await send('Input.insertText',{text:'床前明月光'});
  await use('[data-session-pause]',method);
  assert.equal(await evaluate(() => document.querySelector('.learning-session-body').hidden),true);
  await use('[data-session-resume]',method);
  assert.equal(await evaluate(selector => document.querySelector(selector).value,input),'床前明月光');
  for (let i = 0; i < 3; i++) {await write('春眠不觉晓'); await submit();}
  assert.match(await evaluate(status),/三次未合令/);
  await use('[data-poetry-retry]',method);
  for (let i = 0; i < 3; i++) await use('[data-poetry-hint]',method);
  await use('[data-poetry-copy]',method);
  assert.match(await evaluate(status),/合令/);
  await use('[data-poetry-undo]',method);
  assert.equal(await evaluate(() => document.querySelector('.poetry-cards')),null);
  assert.equal(await evaluate(selector => document.activeElement.matches(selector),input),true);
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  for (const [id,{tables,unique}] of Object.entries(poetryLevels)) {
    if (id !== 'easy') await level(id);
    for (const [index,prompts] of tables.entries()) {
      const used = [];
      for (const [i] of prompts.entries()) {
        if (id === 'hard' && index === 0 && i === 2) {
          await write(used[0].parts[0]);
          await submit();
          assert.match(await evaluate(status),/不能重复使用同一篇诗词/);
        }
        const entry = suggestedVerse(prompts.slice(i),used,unique);
        await write(entry.parts[0] + '。');
        await submit();
        assert.match(await evaluate(status),/^合令！/);
        if (id === 'hard' && index === 0 && i === 1) {
          assert.ok(await evaluate(() => !document.querySelector('.poetry-panel .learning-session-body').textContent.includes('null')));
          assert.equal(await evaluate(() => getComputedStyle(document.querySelector('.poetry-cards li:last-child')).animationName),
            name === 'desktop' ? 'none' : 'poetry-file');
          await delay(240);
          await capturePracticePage(cdp,'poetry-flight',override ? name + '-' + method : name);
        }
        used.push(entry);
        await use('[data-poetry-next]',method);
      }
    }
    assert.match(await evaluate(status),/接成九令；错令、提示与收回共 0 次/);
    assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await checkPracticeReturn(cdp,use,method,'poetry-flight');
  }
  await evaluate(() => {window.beforePoetryReload = true;});
  await send('Page.reload',{ignoreCache:true});
  assert.match(await wait(() => !window.beforePoetryReload && document.querySelector('.poetry-panel .game-best')?.textContent),/共 0 次/);
  if (name === 'desktop') await send('Emulation.setEmulatedMedia',{features:[]});
  console.log(name + ' · poetry-flight：三档九席通关、组合输入、错令重试、提示、收回、暂停、重开和存档正常（' + method + '）');
}

async function checkListening(name,cdp,override) {
  const {send,evaluate,wait} = cdp;
  const {use,level} = practiceControls(cdp);
  const method = learningMethod(name,override);
  const navigate = () => send('Page.navigate',{url:origin + '/?listening-regression#learning?play=listening'});
  const start = '[data-listening-play]';
  const choice = n => '[data-listening-choice="' + n + '"]';
  const status = () => document.querySelector('.listening-status')?.textContent;
  const heading = () => document.querySelector('[data-listening-title]').textContent;
  const feedback = () => document.querySelector('.listening-feedback')?.textContent;
  const playSignal = async () => {
    await use(start,method);
    const outcome = await wait(() => {
      const message = document.querySelector('.listening-status')?.textContent;
      return /选择频道|声音未能播放|播放已停止/.test(message) ? message : null;
    });
    assert.match(outcome,/选择频道/);
  };
  const select = async n => {
    if (method === 'touch') {await use(choice(n),method); return;}
    const key = String(n + 1), code = 'Digit' + key;
    await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
  };
  await navigate();
  await wait(selector => document.querySelector(selector),start);
  assert.equal(await evaluate(selector => document.querySelector(selector).disabled,choice(0)),true);
  const mute = '.screen-learning .tools button:first-child';
  if (!await evaluate(selector => document.querySelector(selector).textContent.includes('开启'),mute)) await use(mute,method);
  await use(start,method);
  assert.match(await evaluate(status),/声音已关闭/);
  await use(mute,method);
  await playSignal();
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  await use(start,method);
  await use('[data-session-pause]',method);
  await use('[data-session-resume]',method);
  assert.equal(await evaluate(selector => document.querySelector(selector).disabled,choice(0)),true);
  await use('[data-listening-speed]',method);
  assert.equal(await evaluate(() => document.querySelector('[data-listening-speed]').getAttribute('aria-pressed')),'true');
  await playSignal();
  await use('[data-session-restart]',method);
  await use('[data-session-confirm]',method);
  await use('[data-listening-speed]',method);

  await evaluate(() => {
    window.__listeningRandom = Math.random;
    Math.random = () => .25;
  });
  for (const [id,initial] of [['easy','海湾电台'],['medium','月台广播'],['hard','夜航频道']]) {
    await level(id);
    assert.match(await evaluate(heading),new RegExp(initial));
    if (id === 'easy') {
      await playSignal(); await select(1);
      assert.match(await evaluate(feedback),/接错频道/);
      await use('[data-listening-model="1"]',method);
      await wait(() => document.querySelector('.listening-status')?.textContent.includes('对比播放完毕'));
      await use('[data-listening-next]',method);
      await playSignal(); await select(1);
      assert.match(await evaluate(feedback),/误接两次/);
      await use('[data-listening-retry]',method);
      await use('[data-session-restart]',method);
      await use('[data-session-confirm]',method);
    }
    for (let i = 0; i < 9; i++) {
      await playSignal(); await select(0);
      assert.match(await evaluate(feedback),/接通正确/);
      if (id === 'hard' && i === 1) await capturePracticePage(cdp,'listening',override ? name + '-' + method : name);
      await use('[data-listening-next]',method);
    }
    assert.match(await evaluate(heading),/三个站点已联通/);
    assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await evaluate(() => {Math.random = window.__listeningRandom; window.beforeListeningReload = true;});
  await send('Page.reload',{ignoreCache:true});
  await wait(() => !window.beforeListeningReload && document.querySelector('[data-listening-play]'));
  await level('hard');
  assert.match(await evaluate(() => document.querySelector('.listening-panel .game-best').textContent),/误接 0 次/);
  await checkPracticeReturn(cdp,use,method,'listening');
  console.log(name + ' · listening：三档九站通关、音频播放、误接重试、暂停、重开和存档正常（' + method + '）');
}

async function checkStrokeOrder(name,cdp,method) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  const mode = method === 'keyboard' ? 'order' : 'trace';
  const control = method === 'touch' ? 'touch' : 'keyboard';
  if (method === 'mouse') await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  const set = (kind,id) => evaluate((kind,id) => {
    const select = document.querySelector('.stroke-' + kind + ' select');
    select.value = id;
    select.dispatchEvent(new Event('change'));
  },kind,id);
  const choice = i => '[data-stroke-choice="' + i + '"]';
  const status = () => document.querySelector('.stroke-feedback')?.textContent;
  const title = () => document.querySelector('[data-stroke-title]')?.textContent;
  const activate = async (selector,method = control) => {
    await evaluate(selector => document.querySelector(selector).scrollIntoView({block:'center'}),selector);
    await delay(100);
    await use(selector,method);
    await delay(90);
  };
  async function trace(points) {
    await evaluate(() => document.querySelector('[data-stroke-board]').scrollIntoView({block:'center'}));
    await delay(100);
    const path = await evaluate(points => {
      const board = document.querySelector('[data-stroke-board]');
      const {x,y,width,height} = board.querySelector('svg').getBoundingClientRect();
      return points.map(([a,b]) => {
        const point = {x:x + width * a / 100,y:y + height * b / 100};
        if (!board.contains(document.elementFromPoint(point.x,point.y))) throw new Error(JSON.stringify(point));
        return point;
      });
    },points);
    if (method === 'touch') {
      await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[path[0]]});
      for (let i = 1; i < path.length; i++) {
        const a = path[i-1], b = path[i];
        const slices = Math.ceil(Math.hypot(b.x - a.x,b.y - a.y) / 15) || 1;
        for (let j = 1; j <= slices; j++) {
          const at = j / slices;
          const point = {x:a.x + (b.x - a.x) * at,y:a.y + (b.y - a.y) * at};
          await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
        }
      }
      await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else {
      await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...path[0]});
      for (const point of path.slice(1)) {
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,...point});
        await delay(30);
      }
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,...path.at(-1)});
    }
    await delay(100);
  }
  await send('Page.navigate',{url:origin + '/?stroke-regression#learning?play=stroke-order'});
  await wait(() => document.querySelector('.stroke-board'));
  await set('mode',mode);
  const first = characters.十.strokes[0][1];
  for (let i = 0; i < 3; i++) {
    if (mode === 'trace') {
      await trace(i === 0 ? [...first].reverse() : first.slice(0,1));
      assert.match(await evaluate(status),i ? /没写完/ : /方向反了/);
    } else {
      await activate(choice(1));
      assert.match(await evaluate(status),/还没轮到/);
    }
  }
  assert.match(await evaluate(status),/连续三次/);
  await activate('[data-stroke-retry]');
  if (mode === 'trace') await trace(first);
  else await activate(choice(0));
  assert.match(await evaluate(status),/写对了：横/);
  await activate('[data-session-pause]');
  await wait(() => document.querySelector('[data-session-resume]'));
  await activate('[data-session-resume]');
  assert.match(await evaluate(status),/写对了：横/);
  await activate('[data-session-restart]');
  await activate('[data-session-confirm]');
  assert.match(await evaluate(title),/十 · shí · 1 \/ 3/);
  for (const [id,{characters:letters}] of Object.entries(strokeLevels)) {
    await set('difficulty',id);
    for (const value of letters) {
      assert.ok((await evaluate(title)).startsWith(value + ' · '));
      const strokes = characters[value].strokes;
      for (const [i,[,points]] of strokes.entries()) {
        if (mode === 'trace') {
          if (id === 'hard' && value === '回' && i === 1) {
            await trace([points[0],points.at(-1)]);
            assert.match(await evaluate(status),/笔形没有对上/);
            await activate('[data-stroke-hint]');
            assert.equal(await evaluate(() => document.querySelectorAll('.stroke-current').length),1);
            await capturePracticePage(cdp,'stroke-order',name + '-in-play');
          }
          await trace(points);
        } else {
          const options = strokeChoices(strokes,i);
          await activate(choice(options.findIndex(x => x.index === i)));
        }
        assert.match(await evaluate(status),/写对了|已写好/,value + ' · ' + (i + 1) + ' 笔');
      }
      await activate('[data-stroke-next]');
    }
    assert.match(await evaluate(title),mode === 'trace' ? /描红册已完成/ : /笔顺册已完成/);
    assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }
  await evaluate(() => {window.beforeStrokeReload = true;});
  await send('Page.reload',{ignoreCache:true});
  await wait(() => !window.beforeStrokeReload && document.querySelector('.stroke-board'));
  await set('mode',mode);
  await set('difficulty','hard');
  assert.match(await evaluate(() => document.querySelector('.stroke-panel .game-best').textContent),
    mode === 'trace' ? /共 2 次/ : /共 0 次/);
  await checkPracticeReturn(cdp,use,control,'stroke-order');
  console.log(name + ' · stroke-order：三档九字、失败重写、暂停、重开和成绩存档正常（' + method + '）');
}

async function checkArenaEdges(cdp,browser,browserContextId,targetId) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
  await evaluate((prefix,profile) => {
    const settings = JSON.parse(profile);
    settings.config.roundSeconds = 0;
    localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
  },prefix,profile);
  await send('Page.navigate',{url:origin + '/?arena-edges#setup?grade=7&subject=geography&game=mole&step=heroes&kind=human'});
  const launch = '.screen-setup > .actions .primary';
  await wait(selector => document.querySelector(selector),launch);
  const fixture = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
    const {geography:bank} = await loadGrade(7);
    bank.units.push('空单元测试','两题单元测试');
    bank.items.push(...bank.items.slice(0,2).map(item => ({...item,topic:'两题单元测试'})));
  })`,awaitPromise:true});
  assert.equal(fixture.exceptionDetails,undefined);
  const setupHash = '#setup?grade=7&subject=geography&game=mole&step=heroes&kind=human';
  for (const unit of ['空单元测试','两题单元测试']) {
    await evaluate((hash,unit) => location.hash = hash + '&unit=' + encodeURIComponent(unit),setupHash,unit);
    await wait((selector,unit) => new URLSearchParams(location.hash.split('?')[1]).get('unit') === unit &&
      document.querySelector(selector),launch,unit);
    await use(launch,'touch');
    assert.match(await wait(() => document.querySelector('.toast')?.textContent),/不足 4 道不同题目/);
    assert.ok(await evaluate(() => document.querySelector('.screen-setup') && !document.querySelector('.screen-battle')));
  }
  await evaluate(hash => location.hash = hash,setupHash);
  await wait(selector => !document.querySelector('.toast') && document.querySelector(selector),launch);
  await use(launch,'touch');
  const answerable = () => document.querySelector('.side-0 .options button:not(:disabled)');
  await wait(answerable);
  await evaluate(() => scrollTo(0,0));
  const fits = () => [...document.querySelectorAll('.options button')].every(button => {
    const rect = button.getBoundingClientRect();
    return rect.right <= innerWidth && rect.bottom <= innerHeight && rect.height >= 44;
  });
  assert.ok(await evaluate(fits),'320 × 640 下地理首题的选项需要滚动');
  await wait(() => document.querySelector('.compact-clock').textContent === '剩 45 秒' &&
    [...document.querySelectorAll('.options button')].every(button => getComputedStyle(button).opacity === '1'));
  const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
  await writeFile(resolve(output,'mole-narrow.png'),Buffer.from(data,'base64'));
  const timer = () => document.querySelector('.compact-clock').textContent;
  const {targetId:other} = await browser.send('Target.createTarget',{url:'about:blank',browserContextId});
  try {
    await browser.send('Target.activateTarget',{targetId:other});
    await wait(() => document.hidden && document.querySelector('[data-battle-resume]'));
    const paused = await evaluate(timer);
    await delay(1150);
    await browser.send('Target.activateTarget',{targetId});
    await wait(() => !document.hidden);
    assert.equal(await evaluate(timer),paused);
    assert.ok(await evaluate(() => document.querySelector('.battle-content').inert));
    await use('[data-battle-resume]','touch');
    await wait(text => document.querySelector('.compact-clock').textContent !== text,paused);
  } finally {await browser.send('Target.closeTarget',{targetId:other});}
  const correct = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
    const {geography:bank} = await loadGrade(7);
    const panel = document.querySelector('.side-0');
    const prompt = panel.querySelector('.prompt').textContent;
    const item = bank.items.find(item => item.prompt === prompt);
    const target = [...panel.querySelectorAll('.options button')].find(button => button.getAttribute('aria-label') === item.answer);
    for (let i = 0; i < 8; i++) target.click();
  })`,awaitPromise:true});
  assert.equal(correct.exceptionDetails,undefined);
  await wait(() => document.querySelector('.side-0 .feedback')?.textContent === '答对！');
  assert.equal(await evaluate(() => document.querySelector('.game-progress').textContent),'1 分');
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:430,deviceScaleFactor:1,mobile:true});
  await evaluate(() => scrollTo(0,document.documentElement.scrollHeight));
  assert.equal(await evaluate(() => {
    const pause = document.querySelector('.battle-bar > button').getBoundingClientRect();
    return pause.top >= 0 && pause.bottom < innerHeight && scrollY > 0;
  }),true);
  await use('.battle-bar > button:first-child','touch');
  await wait(() => document.querySelector('[data-battle-resume]'));
  await send('Emulation.setDeviceMetricsOverride',{width:640,height:320,deviceScaleFactor:1,mobile:true});
  assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    document.querySelector('.game-heading .game-clock').offsetWidth > 0));
  assert.equal(await evaluate(() => document.querySelector('.game-progress').textContent),'1 分');
  console.log('phone · arena-edges：320×640 七年级地理选项无需滚屏，暂停常驻、真实后台暂停、转屏、连点与空/两题单元限制正常');
}

async function checkArenaRecovery(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp), method = name === 'phone' ? 'touch' : 'keyboard';
  await evaluate((prefix,profile) => {
    const settings = JSON.parse(profile);
    settings.config.questionLimit = 0;
    localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
  },prefix,profile);
  const query = 'grade=2&subject=math&unit=' + encodeURIComponent('两位数加法');
  await send('Page.navigate',{url:origin + '/?arena-recovery#setup?' + query + '&game=shoot&step=heroes&kind=bot'});
  const launch = '.screen-setup > .actions .primary';
  await wait(selector => document.querySelector(selector),launch);
  await use(launch,method);
  const answer = async () => {
    const {index} = await wait(buttonFor,0,true);
    await use('.side-0 .options button:nth-child(' + (index + 1) + ')',method);
    await wait(() => document.querySelector('.side-0 .feedback')?.textContent === '答对！' &&
      !document.querySelector('.side-0 .options button:not(:disabled)'));
  };
  await answer();
  await wait(() => document.querySelector('.game-progress').textContent === '1 / 6 击落');
  await send('Page.reload',{ignoreCache:true});
  await wait(() => document.querySelector('[data-replay-match]'));
  assert.match(await evaluate(() => document.querySelector('.screen-battle .panel').textContent),/不会恢复已答题目/);
  await use('[data-replay-match]',method);
  await wait(buttonFor,0,true);
  assert.equal(await evaluate(() => document.querySelector('.game-progress').textContent),'0 / 6 击落');
  assert.match(await evaluate(() => document.querySelector('.side-1 h2').textContent),/电脑/);
  for (let i = 0; i < 6; i++) await answer();
  const result = () => document.querySelector('.result-title')?.textContent;
  const settled = await wait(result);
  assert.match(settled,/你赢了.*1 胜 0 负/);
  const profileBefore = await evaluate(prefix => localStorage.getItem(prefix + 'profile'),prefix);
  await evaluate(() => {window.beforeResultReload = true;});
  await send('Page.reload',{ignoreCache:true});
  await wait(() => !window.beforeResultReload && document.querySelector('.result-title'));
  assert.equal(await evaluate(result),settled);
  assert.equal(await evaluate(prefix => localStorage.getItem(prefix + 'profile'),prefix),profileBefore);
  await capturePracticePage(cdp,'restored-result',name);
  await use('.screen-result > .actions button.primary',method);
  await wait(buttonFor,0,true);
  assert.match(await evaluate(() => document.querySelector('.side-1 h2').textContent),/电脑/);

  const homeHash = '#home?' + query + '&game=race';
  await send('Page.navigate',{url:origin + '/?arena-warmup' + homeHash});
  await wait(() => document.querySelector('.game-picker'));
  const beginWarmup = async () => {
    await use('.wizard-advanced summary',method);
    await evaluate(() => [...document.querySelectorAll('.home-body button')].find(button => button.textContent === '新手指南').click());
    await evaluate(() => document.querySelector('dialog .primary').click());
    await wait(buttonFor,0,true);
  };
  await beginWarmup();
  await use('.battle-bar > button:first-child',method);
  await evaluate(() => [...document.querySelectorAll('.pause button')].find(button => button.textContent === '退出').click());
  assert.equal(await evaluate(() => decodeURIComponent(location.hash)),decodeURIComponent(homeHash));
  await wait(() => document.querySelector('.game-picker'));
  await beginWarmup();
  for (let i = 0; i < 5; i++) await answer();
  await delay(13000);
  assert.match(await wait(result),/热身完成.*不计正式成绩或奖励/);
  await use(name === 'desktop' ? '.screen-result header button:first-child' : '.screen-result > .actions button:last-child',method);
  await wait(() => document.querySelector('.game-picker'));
  assert.equal(await evaluate(() => decodeURIComponent(location.hash)),decodeURIComponent(homeHash));
  const best = await evaluate(prefix => JSON.parse(localStorage.getItem(prefix + '2.math.best')),prefix);
  assert.deepEqual(best,{shoot:6});
  assert.equal(await evaluate(prefix => localStorage.getItem(prefix + 'profile'),prefix),profileBefore);
  console.log(name + ' · arena-recovery：原设置重开、结算重载不重复领奖、热身退出/完成还原玩法并隔离正式成绩');
}

async function checkHomeNavigation(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  const method = name === 'desktop' ? 'keyboard' : 'touch';
  const step = async label => {
    await wait(label => document.querySelector('.wizard-heading')?.textContent === '选择' + label &&
      document.querySelector('.curriculum-selection button'),label);
    assert.deepEqual(await evaluate(() => ({
      current:document.querySelector('.wizard-steps [aria-current=step]').textContent,
      quick:document.querySelector('.wizard-quick').textContent,
      back:!!document.querySelector('.wizard-back'),
    })),{current:label,quick:'快速开始',back:label !== '年级'});
  };
  const snapshot = async id => {
    await evaluate(() => scrollTo(0,0));
    const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:false});
    await writeFile(resolve(output,id + '-' + name + '.png'),Buffer.from(data,'base64'));
  };
  const home = origin + '/?home-nav#home';
  await send('Page.navigate',{url:home});
  await step('年级');
  const brand = await evaluate(() => [document.title,document.querySelector('.home-body h1').textContent]);
  const manifest = await fetch(await evaluate(() => document.querySelector('link[rel=manifest]').href)).then(response => response.json());
  assert.deepEqual([...brand,manifest.name,manifest.short_name],Array(4).fill('乐学星球'));
  assert.ok(await evaluate(() => document.querySelector('[data-learning-jump]').getBoundingClientRect().bottom < innerHeight));
  await use('.wizard-advanced summary',method);
  assert.ok(await evaluate(() => ['英语自定义词表','原二年级综合','设置'].every(label =>
    [...document.querySelectorAll('.wizard-advanced button')].some(button => button.textContent === label && button.getClientRects().length))));
  await use('.wizard-advanced summary',method);
  await snapshot('home-wizard');
  await use('[data-learning-jump]',method);
  assert.equal(await evaluate(() => document.activeElement.textContent),'学习游戏');
  await use('[data-learning="24"]',method);
  await wait(() => document.querySelector('.make-cards'));

  await send('Page.navigate',{url:home});
  const choices = ['.wizard-grades section:first-child .wizard-choices button:nth-child(2)',
    '.wizard-choices button:nth-child(2)','.wizard-choices button:first-child','[data-game="race"]','[data-mode="human"]'];
  const labels = ['年级','学科','单元','玩法','模式'];
  const answering = () => document.querySelector('.side-0 .options button:not(:disabled)');
  for (const [index,label] of labels.entries()) {
    await step(label);
    if (index === 3) {
      for (const id of Object.keys(games)) {
        await evaluate(id => document.querySelector('[data-game="' + id + '"]').scrollIntoView({block:'center'}),id);
        assert.ok(await wait(id => {
          const image = document.querySelector('[data-game="' + id + '"] img');
          return image.loading === 'lazy' && image.naturalWidth > 0;
        },id),id);
      }
      await snapshot('home-games');
    }
    await use(choices[index],method);
  }
  await wait(buttonFor,0,true);
  assert.match(await evaluate(() => location.hash),/grade=2&subject=math&game=race/);
  assert.ok(await evaluate(() => document.querySelector('.game-race')));
  const {index:answer} = await wait(buttonFor,0,true);
  await use('.side-0 .options button:nth-child(' + (answer + 1) + ')','touch');
  await wait(() => parseInt(document.querySelector('.game-progress').textContent,10) > 0);
  await snapshot('stage-race');
  await use('.battle-bar > button:first-child',method);
  await evaluate(() => [...document.querySelectorAll('.pause button')].find(button => button.textContent === '退出').click());
  await step('模式');
  await use('.wizard-back',method);
  await step('玩法');
  await use('.wizard-steps button:first-child',method);
  await step('年级');
  for (const [index,label] of labels.entries()) {
    await step(label);
    await use('.wizard-quick',method);
    await wait(answering);
    const hash = await evaluate(() => location.hash);
    assert.match(hash,/#battle\?.*grade=\d+&subject=\w+/);
    if (index > 0) assert.match(hash,/grade=2/);
    if (index > 1) assert.match(hash,/subject=math(?:&|$)/);
    if (index > 3) assert.match(hash,/game=race/);
    await use('.battle-bar > button:first-child',method);
    await evaluate(() => [...document.querySelectorAll('.pause button')].find(button => button.textContent === '退出').click());
    await step(label);
    if (index < 4) await use(choices[index],method);
  }
  const failures = [];
  for (const id of Object.keys(games)) {
    await send('Page.navigate',{url:origin + '/?stage-fold#battle?arena=math&game=' + id});
    await wait(answering);
    await evaluate(() => scrollTo(0,0));
    const layout = await evaluate(() => {
      const stage = document.querySelector('.game-board').getBoundingClientRect();
      const content = [...document.querySelectorAll('.prompt,.options button:not([hidden])')];
      return {stage:Math.round(stage.height),width:document.documentElement.scrollWidth,viewport:innerWidth,
        bottom:Math.round(Math.max(...content.map(node => node.getBoundingClientRect().bottom))),height:innerHeight};
    });
    if (layout.width > layout.viewport || layout.bottom > layout.height || layout.stage < (name === 'desktop' ? 240 : 120)) {
      failures.push({id,...layout});
    }
    await snapshot('stage-' + id);
  }
  assert.deepEqual(failures,[],'场景、题目与选项应在首屏内，且无横向溢出');
  console.log(name + ' · home-nav：五步选择、面包屑、返回、逐步快速开始、17 张玩法截图及高级选项正常');
  console.log(name + ' · stage-fold：17 种玩法首屏显示场景、题目和选项，无横向溢出');
}

async function checkSceneLabels(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  if (name === 'phone') await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  const launch = '.screen-setup > .actions .primary';
  const unit = encodeURIComponent('聚落与环境');
  for (const id of ['shoot','mole','balloon','fish','maze']) {
    await send('Page.navigate',{url:origin + '/?scene-labels=' + id +
      '#setup?grade=7&subject=geography&unit=' + unit + '&game=' + id + '&step=heroes&kind=human'});
    await wait(selector => document.querySelector(selector),launch);
    const fixture = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
      const {geography:bank} = await loadGrade(7);
      const longItems = bank.items.filter(item => item.topic === '聚落与环境' &&
        item.options.every(option => option.length >= 20));
      if (longItems.length < 4) throw new Error('需要至少四道实际长选项题');
      bank.items.splice(0,bank.items.length,...longItems);
    })`,awaitPromise:true});
    assert.equal(fixture.exceptionDetails,undefined,id);
    await use(launch,name === 'phone' ? 'touch' : 'keyboard');
    await wait(() => document.querySelectorAll('.options button:not(:disabled)').length === 8);
    const geometry = await evaluate(() => {
      const board = document.querySelector('.game-board').getBoundingClientRect();
      let wrapped = false;
      const labels = [...document.querySelectorAll('.scene-option-label')];
      const fits = labels.every(label => {
        const button = label.closest('button').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(label);
        const lines = [...range.getClientRects()];
        wrapped ||= lines.length > 1;
        return label.textContent.length >= 20 && button.height >= 44 &&
          button.top >= board.bottom && lines.every(line => line.left >= button.left &&
          line.right <= button.right + 1 && line.top >= button.top && line.bottom <= button.bottom);
      });
      return {fits,wrapped,width:document.documentElement.scrollWidth,viewport:innerWidth};
    });
    assert.ok(geometry.fits && geometry.width <= geometry.viewport,id + '：' + JSON.stringify(geometry));
    if (name === 'phone') assert.ok(geometry.wrapped,id);
    const answer = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
      const {geography:bank} = await loadGrade(7);
      const panel = document.querySelector('.side-0');
      const item = bank.items.find(item => item.prompt === panel.querySelector('.prompt').textContent);
      return [...panel.querySelectorAll('.scene-option-label')].findIndex(label => label.textContent === item.answer);
    })`,awaitPromise:true,returnByValue:true});
    const index = answer.result.value;
    assert.ok(index >= 0,id);
    await use('.side-0 .options button:nth-child(' + (index + 1) + ')',name === 'phone' ? 'touch' : 'keyboard');
    await wait(() => document.querySelector('.side-0 .options button.correct'));
    await capturePracticePage(cdp,id + '-geography',name);
    console.log(name + ' · ' + id + '：七年级地理长选项完整显示、无横向溢出，答题命中');
  }
}

async function checkArenaTurns(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  if (name === 'phone') await send('Emulation.setDeviceMetricsOverride',{width:320,height:640,deviceScaleFactor:1,mobile:true});
  await evaluate((prefix,profile) => {
    const settings = JSON.parse(profile);
    settings.config.maxHp = 1200;
    settings.config.questionLimit = 5;
    localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
  },prefix,profile);
  await send('Page.navigate',{url:origin + '/?arena-turns#setup?arena=math&game=arena&step=heroes&kind=human'});
  const launch = '.screen-setup > .actions .primary';
  await wait(selector => document.querySelector(selector),launch);
  await evaluate(() => {
    const option = document.querySelector('option[value="turns"]');
    option.parentElement.value = option.value;
    option.parentElement.dispatchEvent(new Event('change'));
  });
  await use(launch,'touch');
  const handoff = '[data-next-turn]:not([hidden])';
  for (let question = 0; question < 10; question++) {
    const side = question % 2;
    await wait(side => document.querySelector('.fighter:not([hidden])')?.classList.contains('side-' + side) &&
      document.querySelector('.fighter:not([hidden]) .options button:not(:disabled)'),side);
    assert.equal(await evaluate(() => document.querySelectorAll('.fighter:not([hidden])').length),1);
    assert.ok(await evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (!question) await capturePracticePage(cdp,'arena-turns',name);
    const {index} = await evaluate(buttonFor,side,side === 0);
    if (side === 0) await use('.side-0 .options button:nth-child(' + (index + 1) + ')','touch');
    else {
      const key = 'asdf'[index];
      await send('Input.dispatchKeyEvent',{type:'keyDown',key,code:'Key' + key.toUpperCase()});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key,code:'Key' + key.toUpperCase()});
    }
    await wait(selector => document.querySelector(selector),handoff);
    if (question === 1) assert.match(await evaluate(() => document.querySelector('.side-1 .feedback').textContent),/正确答案/);
    await use(handoff,side === 0 ? 'touch' : 'keyboard');
  }
  assert.equal(await wait(() => document.querySelector('.result-title h2')?.textContent),'玩家一 获胜');
  console.log(name + ' · arena-turns：触屏、键盘、错题反馈、轮流交接和结算正常');
}

async function checkArenaReview(name,cdp) {
  const {send,evaluate,wait} = cdp;
  const {use} = practiceControls(cdp);
  const method = name === 'phone' ? 'touch' : 'keyboard';
  const launch = '.screen-setup > .actions .primary';
  await evaluate((prefix,profile) => {
    const settings = JSON.parse(profile);
    settings.config.timePerQuestion = 10;
    localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
  },prefix,profile);
  await send('Page.navigate',{url:origin + '/?arena-review#setup?grade=2&subject=science&game=arena&step=heroes&kind=human'});
  await wait(selector => document.querySelector(selector),launch);
  const fixture = await send('Runtime.evaluate',{expression:`import('/src/curriculum.js').then(async ({loadGrade}) => {
    const {science:{items}} = await loadGrade(2);
    const long = items.filter(item => item.prompt.length + item.options.join('').length > 90).slice(0,6);
    if (long.length < 6) throw Error('长题不足');
    items.splice(0,items.length,...long);
    window.arenaOptions = long;
  })`,awaitPromise:true});
  assert.equal(fixture.exceptionDetails,undefined);
  await use(launch,method);
  await wait(() => document.querySelectorAll('.options button:not(:disabled)').length === 8);
  assert.ok(await evaluate(() => {
    const stage = document.querySelector('.duel-screen .battle-content');
    const actors = stage?.querySelectorAll('.game-board [data-actor]');
    return actors?.length === 2 && stage.querySelectorAll('.duel-hud [role="meter"]').length === 2 &&
      stage.querySelectorAll('.fight-grid .question').length === 2;
  }),'血条、角色与答题区应位于同一个擂台舞台');
  if (name === 'phone') {
    assert.ok(await evaluate(() => [...document.querySelectorAll('.duel-screen button')].every(button => {
      const {width,height} = button.getBoundingClientRect();
      return !width || (width >= 44 && height >= 44);
    })),'手机上的可见擂台按钮至少为 44 × 44 px');
  }
  assert.ok(await evaluate(() => [...document.querySelectorAll('.clock')].every(clock => parseInt(clock.textContent,10) > 10)));
  const miss = async side => {
    const n = await evaluate(side => {
      const lane = document.querySelector('.side-' + side);
      const item = window.arenaOptions.find(item => item.prompt === lane.querySelector('.prompt').textContent);
      return [...lane.querySelectorAll('.options button')].findIndex(button => button.textContent !== item.answer) + 1;
    },side);
    await use('.side-' + side + ' .options button:nth-child(' + n + ')',method);
  };
  await miss(0);
  assert.ok(await evaluate(() => document.querySelector('.side-1 .options button:not(:disabled)')));
  assert.equal(await wait(() => document.querySelector('.side-0 .feedback').textContent),'已提交 · 错题在结算中查看');
  assert.equal(await evaluate(() => document.querySelectorAll('.options .correct,.options .incorrect,.explanation').length),0);
  await miss(1);
  await wait(() => document.querySelector('.side-1 .feedback').textContent);
  await evaluate(() => scrollTo(0,0));
  assert.ok(await evaluate(() => [...document.querySelectorAll('.super')].every(button => {
    const {top,bottom} = button.getBoundingClientRect();
    return top >= 0 && bottom < innerHeight;
  })));
  await capturePracticePage(cdp,'arena-long-answer',name);
  await evaluate(prefix => {
    const settings = JSON.parse(localStorage.getItem(prefix + 'settings'));
    settings.mathFormat = 'number';
    localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
  },prefix);
  await send('Page.navigate',{url:origin + '/?arena-keypad#setup?grade=2&subject=math&game=arena&step=heroes&kind=human'});
  await wait(selector => document.querySelector(selector),launch);
  await use(launch,method);
  const digit = '.side-0 .number-buttons button[aria-label="7"]:not(:disabled)';
  await wait(selector => document.querySelector(selector),digit);
  await use(digit,'keyboard');
  assert.equal(await evaluate(() => document.querySelector('.side-0 .number-input').value),'7');
  await use('.side-0 .number-buttons button:last-child','keyboard');
  assert.equal(await wait(() => document.querySelector('.side-0 .feedback').textContent),'已提交 · 错题在结算中查看');
  await send('Page.navigate',{url:origin + '/?bank-retry#home'});
  await wait(() => document.querySelector('.screen-home'));
  await send('Network.enable');
  await send('Network.setBypassServiceWorker',{bypass:true});
  await send('Fetch.enable',{patterns:[{urlPattern:origin + '/src/grades/grade-7.js'}]});
  const load = await send('Runtime.evaluate',{expression:`history.pushState(null,'','#home?grade=7&subject=math');
    dispatchEvent(new HashChangeEvent('hashchange'));`});
  assert.equal(load.exceptionDetails,undefined);
  assert.ok(await evaluate(() => document.querySelector('.curriculum-selection').textContent.includes('正在加载题库…')));
  const retry = '[data-bank-retry]';
  await wait(selector => document.querySelector(selector),retry);
  assert.match(await evaluate(() => document.body.textContent),/题库加载超时，请重试/);
  await use(retry,method);
  await wait(() => document.querySelector('.wizard-choices button'));
  await send('Fetch.disable');
  await send('Network.setBypassServiceWorker',{bypass:false});
  console.log(name + ' · arena-review：长题时限、双方答案隔离、必杀首屏、数字键 Enter、题库挂起后重试正常');
}

async function checkArenaBots(name,cdp) {
  const {send,evaluate,wait,errors} = cdp;
  const {use} = practiceControls(cdp);
  const method = name === 'phone' ? 'touch' : 'keyboard';
  const gamesToCheck = process.env.SMOKE_BOT_GAMES?.split(',') ?? Object.keys(games);
  for (const id of gamesToCheck) {
    assert.ok(Object.hasOwn(games,id),id);
    for (const difficulty of difficulties) {
      await evaluate((prefix,profile,id) => {
        const settings = JSON.parse(profile);
        Object.assign(settings.config,{questionLimit:0,roundSeconds:0});
        settings.difficulty = id;
        localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
      },prefix,profile,difficulty.id);
      const query = 'grade=2&subject=math&unit=' + encodeURIComponent('两位数加法') + '&game=' + id;
      const attempt = '?bot=' + id + '-' + difficulty.id;
      const {errorText} = await send('Page.navigate',{url:origin + '/' + attempt + '#setup?' + query + '&step=heroes&kind=bot'});
      const launch = '.screen-setup > .actions .primary';
      try {
        assert.equal(errorText,undefined);
        await wait((search,selector) => location.search === search && document.querySelector(selector),attempt,launch);
      } catch (error) {
        const screen = await evaluate(() => ({url:location.href,ready:document.readyState,text:document.body?.innerText.slice(0,400)}));
        throw new Error(id + ' · ' + difficulty.name + '：对战设置未就绪 · ' + JSON.stringify({screen,errors}),{cause:error});
      }
      assert.match(await evaluate(() => document.querySelector('.difficulty .selected strong').textContent),new RegExp(difficulty.name));
      await use(launch,method);
      const result = () => document.querySelector('.result-title h2')?.textContent;
      const press = async key => {
        const code = 'Key' + key.toUpperCase();
        await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
      };
      const step = async () => {
        const deadline = Date.now() + 70000;
        while (Date.now() < deadline) {
          const title = await evaluate(result);
          if (title) return title;
          if (id === 'arena' && await evaluate(() => document.querySelector('.side-0 .super:not(:disabled)'))) {
            await press('w');
            continue;
          }
          const option = await evaluate(buttonFor,0,true);
          if (option) {
            if (method === 'keyboard') await press('asdf'[option.index]);
            else await use('.side-0 .options button:nth-child(' + (option.index + 1) + ')',method);
            await wait(() => document.querySelector('.result-title') ||
              document.querySelector('.side-0 .feedback')?.textContent === '答对！' &&
              !document.querySelector('.side-0 .options button:not(:disabled)'));
          } else await delay(65);
        }
        throw new Error('70 秒内未到结算页：' + await evaluate(() => document.querySelector('.battle-content')?.innerText));
      };
      try {assert.equal(await step(),'你赢了');}
      catch (error) {throw new Error(id + ' · ' + difficulty.name + '：' + error.message,{cause:error});}
      console.log(name + ' · ' + id + ' · ' + difficulty.name + '：获胜');
    }
  }
  console.log(name + ' · arena-bots：' + gamesToCheck.length + ' 种玩法 × ' + difficulties.length + ' 档全部获胜');
}

async function check(name,[width,height,mobile],browser) {
  const created = await browser.send('Target.createBrowserContext');
  const browserContextId = created.browserContextId;
  const {targetId} = await browser.send('Target.createTarget',{url:'about:blank',browserContextId});
  const tab = (await (await fetch(chrome + '/json/list')).json()).find(target => target.id === targetId);
  const cdp = await connect(tab.webSocketDebuggerUrl);
  const {send,evaluate,wait} = cdp;
  let mode;
  try {
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
    await send('Emulation.setTouchEmulationEnabled',{enabled:true});
    await send('Page.navigate',{url:origin + '/?regression#home?arena=math'});
    await wait(() => document.querySelector('.game-picker')?.children.length);
    await evaluate((prefix,profile) => localStorage.setItem(prefix + 'settings',profile),prefix,profile);
    if (arenaEdgesOnly) {
      mode = 'arena-edges';
      await checkArenaEdges(cdp,browser,browserContextId,targetId);
    }
    if (pictureOnly) {
      mode = 'word-picture';
      await checkWordPictures(name,cdp);
    }
    if (arcadeOnly) {
      mode = 'arcade-picture';
      await checkArcadePictures(name,cdp);
    }
    if (arenaRecoveryOnly) {
      mode = 'arena-recovery';
      await checkArenaRecovery(name,cdp);
    }
    if (homeNavOnly) {
      mode = 'home-nav';
      await checkHomeNavigation(name,cdp);
    }
    if (arenaBotsOnly) {
      mode = 'arena-bots';
      await checkArenaBots(name,cdp);
    }
    if (arenaTurnsOnly) {
      mode = 'arena-turns';
      await checkArenaTurns(name,cdp);
    }
    if (arenaReviewOnly) {
      mode = 'arena-review';
      await checkArenaReview(name,cdp);
    }
    if (!only || sceneLabelsOnly) {
      mode = 'scene-labels';
      await checkSceneLabels(name,cdp);
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
      await send('Emulation.setEmulatedMedia',{features:[]});
    }
    for (const [round,id] of modes.entries()) {
      mode = id;
      assert.ok(Object.hasOwn(games,mode),mode);
      const board = mode === 'arena' ? null : mode === 'board' ? '.board-track' : '.game-' + mode;
      const args = '?arena=math&game=' + mode;
      const url = origin + '/?regression=' + mode + '#' + 'battle' + args;
      if (mode === 'balloon') await evaluate(prefix => {
        const settings = JSON.parse(localStorage.getItem(prefix + 'settings'));
        settings.config.questionLimit = 10;
        localStorage.setItem(prefix + 'settings',JSON.stringify(settings));
      },prefix);
      await send('Page.navigate',{url});
      await wait((board) => document.querySelector('.screen-battle .battle-content') &&
        (!board || document.querySelector(board)) && !document.querySelector('.side-0 .options button').disabled,board);
      const perform = async (side,correct,method) => {
        const button = await evaluate(buttonFor,side,correct);
        if (!button) return false;
        const {index} = button;
        if (method === 'keyboard') {
          const key = ['asdf','jkl;'][side][index];
          const code = key === ';' ? 'Semicolon' : 'Key' + key.toUpperCase();
          await send('Input.dispatchKeyEvent',{type:'keyDown',key,code});
          await send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
        } else {
          const point = await evaluate((side,index) => {
            const button = document.querySelectorAll('.side-' + side + ' .options button')[index];
            button.scrollIntoView({block:'center'});
            const r = button.getBoundingClientRect();
            return {x:r.x + r.width / 2,y:r.y + r.height / 2};
          },side,index);
          await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
          await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        }
        return true;
      };
      assert.ok(await perform(0,false,'keyboard'));
      const missed = (side,mode) => mode === 'arena' ?
        document.querySelector('.side-' + side + ' .feedback')?.textContent.includes('已提交') :
        document.querySelector('.side-' + side + ' .explanation')?.textContent;
      const submitted = (side,mode) => document.querySelector('.side-' + side + ' .feedback')?.textContent ===
        (mode === 'arena' ? '已提交 · 错题在结算中查看' : '答对！');
      await wait(missed,0,mode);
      if (mode === 'mole' || mode === 'shoot') assert.equal(await evaluate(() =>
        document.querySelector('.side-0 .target-selected').matches('.incorrect')),true);
      if (mode === 'maze') assert.match(await evaluate(() => document.querySelector('.game-lane .game-progress').textContent),
        /0 \/ 8 路口 · 剩余 2 次机会/);
      const {use} = practiceControls(cdp);
      const controlMethod = name === 'phone' ? 'touch' : 'keyboard';
      if (mode === 'fish') assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/空竿/);
      if (mode === 'match') {
        assert.match(await evaluate(() => document.querySelector('.side-0 .feedback').textContent),/配对不符，原卡保留/);
        assert.equal(await evaluate(() => document.querySelector('.side-0 .pair-active').getAttribute('aria-current')),'true');
      }
      await use('.battle-bar > button:first-child',controlMethod);
      const pausedPrompt = await evaluate(() => document.querySelector('.side-0 .prompt').textContent);
      await use('[data-battle-restart]',controlMethod);
      await use('[data-battle-cancel]',controlMethod);
      assert.equal(await evaluate(() => document.querySelector('.battle-content').inert),true);
      assert.ok(await evaluate(() => [...document.querySelectorAll('.prompt,.options,.numeric-pad')].every(node =>
        getComputedStyle(node).visibility === 'hidden')));
      assert.equal(await evaluate(() => document.querySelector('.side-0 .prompt').textContent),pausedPrompt);
      await use('[data-battle-resume]',controlMethod);
      assert.equal(await evaluate(() => document.querySelector('.battle-content').inert),false);
      if (round === 0) {
        await use('.battle-bar > button:first-child',controlMethod);
        await use('[data-battle-restart]',controlMethod);
        await use('[data-battle-confirm]',controlMethod);
        await wait(buttonFor,0,false);
        assert.equal(await evaluate(() => !!document.querySelector('.side-0 .explanation')),false);
        assert.ok(await perform(0,false,'keyboard'));
        await wait(missed,0,mode);
      }
      assert.ok(await perform(1,false,'touch'));
      await wait(missed,1,mode);
      await wait(buttonFor,0,true);
      if (mode === 'dig') {
        assert.ok(await evaluate(() => [...document.querySelectorAll('.game-dig .game-field button')].every(cell => {
          const {width,height} = cell.getBoundingClientRect();
          return width >= 44 && height >= 44;
        })));
        await evaluate(() => scrollTo(0,0));
        assert.ok(await evaluate(() => [...document.querySelectorAll('.dig-keys')].every(node => node.getBoundingClientRect().bottom < innerHeight)));
        await use('.game-lane:first-child button.dig-clue:not(.dig-target)',controlMethod);
        await wait(() => document.querySelector('.game-lane:first-child .dig-clue.dig-target[aria-pressed=true]'));
      }
      if (mode === 'stack') {
        await use('.game-lane:first-child .stack-choices button:last-child',controlMethod);
        await wait(() => document.querySelector('.game-lane:first-child .stack-preview').style.getPropertyValue('--block-shift') === '16%');
      }
      if (mode === 'match') {
        const last = '.side-0 [data-pair]:last-child';
        await use(last,controlMethod);
        await wait(selector => document.querySelector(selector)?.matches('.pair-active'),last);
      }
      if (mode === 'snake') {
        const lane = '.game-lane:first-child';
        assert.match(await evaluate(lane => document.querySelector(lane + ' [data-resource=up]').textContent,lane),/碰墙/);
        await use(lane + ' [data-resource=down]',controlMethod);
        await wait(lane => document.querySelector(lane + ' [data-resource=down][aria-pressed=true]'),lane);
      }
      if (mode === 'defense') {
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/城墙 2 \/ 3/);
        await use('.game-lane:first-child [data-resource=repair]',controlMethod);
        await wait(() => document.querySelector('.game-lane:first-child [data-resource=repair][aria-pressed=true]'));
      }
      assert.ok(await perform(0,true,'touch'));
      await wait(submitted,0,mode);
      if (mode === 'match') {
        await wait(() => document.querySelector('.side-0 [data-pair]:last-child[hidden]'));
        assert.equal(await evaluate(() => document.querySelector('.side-0 [data-pair="0"]').hidden),false);
      }
      if (mode === 'dig') assert.equal(await evaluate(() => document.querySelectorAll('.game-lane:first-child .dug.dig-clue').length),1);
      if (mode === 'stack') assert.equal(await evaluate(() => document.querySelector('.game-lane:first-child .scored').style.getPropertyValue('--block-shift')),'16%');
      if (mode === 'fish') assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/咬钩/);
      if (mode === 'snake') assert.equal(await evaluate(() => [...document.querySelector('.game-lane:first-child .game-field').children]
        .findIndex(cell => cell.classList.contains('snake-head'))),4);
      if (mode === 'defense') {
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/0 \/ 5 波 · 塔 0 · 城墙 3 \/ 3/);
        assert.match(await evaluate(() => document.querySelector('.resource-guide').textContent),/修好一段城墙/);
      }
      await wait(buttonFor,1,true);
      assert.ok(await perform(1,true,'keyboard'));
      await wait(submitted,1,mode);
      if (mode === 'mole' || mode === 'shoot') assert.equal(await evaluate(() =>
        document.querySelector('.side-1 .target-selected').matches('.correct')),true);
      if (mode === 'mole') {
        await wait(buttonFor,0,true);
        await wait(() => document.querySelector('.game-lane:first-child.mole-surfaced'));
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.resource-guide').textContent === '命中 · +2 分');
      }
      if (mode === 'shoot') {
        await wait(buttonFor,0,true);
        await wait(() => document.querySelector('.resource-guide').textContent.includes('装甲机'));
        await use('.game-lane:first-child [data-resource=pierce]',controlMethod);
        assert.ok(await perform(0,true,'touch'));
        await wait(() => document.querySelector('.resource-guide').textContent === '连续击落 · 弹药 0/2');
      }
      if (mode === 'balloon') {
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/\+1（答对）/);
        for (let combo = 2; combo <= 3; combo++) {
          await wait(buttonFor,0,true);
          assert.ok(await perform(0,true,'keyboard'));
          await wait(() => document.querySelector('.side-0 .feedback')?.textContent === '答对！');
        }
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/4 分 · \+2（连击奖励）/);
        await wait(buttonFor,0,true);
        await use('.game-lane:first-child [data-resource=chain]',controlMethod);
        assert.ok(await perform(0,true,'touch'));
        await wait(() => document.querySelector('.resource-guide').textContent.includes('未入账 3 分'));
        await wait(buttonFor,0,true);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.game-progress').textContent.includes('9 分 · +5（收下整串）'));
      }
      if (mode === 'jump') {
        const long = '.game-lane:first-child [data-jump=long]';
        const short = '.game-lane:first-child [data-jump=short]';
        await wait(buttonFor,0,true);
        assert.match(await evaluate(selector => document.querySelector(selector).textContent,short),/短跳 \+1 · 裂台（错 −1 命）/);
        await use(long,controlMethod);
        await wait(() => document.querySelector('.game-jump .jump-landing')?.dataset.platform === 'bonus');
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.jump-status')?.textContent === '跳了 2 步 · 莲台补 1 命');
        await wait(selector => document.querySelector(selector + '[aria-pressed=true]:not(:disabled)'),short);
        await use(long,controlMethod);
        await wait(() => document.querySelector('.game-lane:first-child [data-jump=long][aria-pressed=true]'));
        assert.ok(await evaluate(() => [...document.querySelectorAll('.game-lane:first-child .jump-platform:not([hidden])')].every(cell =>
          cell.getBoundingClientRect().width >= 24 && cell.getBoundingClientRect().height >= 32)));
      }
      if (mode === 'race') {
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/答对前进 12%/);
        const lane = '.game-lane:first-child';
        await wait(buttonFor,0,true);
        await use(lane + ' [data-resource=boost]',controlMethod);
        await wait(lane => document.querySelector(lane + ' [data-resource=boost][aria-pressed=true]'),lane);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(lane => document.querySelector(lane + ' .resource-guide').textContent.includes('氮气冲刺 · +24%'),lane);
        await wait(buttonFor,0,true);
        assert.match(await evaluate(lane => document.querySelector(lane + ' .resource-guide').textContent,lane),/前方弯道 · 氮气 0\/2/);
        await use(lane + ' [data-resource=drift]',controlMethod);
        assert.ok(await perform(0,true,'touch'));
        await wait(lane => document.querySelector(lane + ' .resource-guide').textContent.includes('漂移补氮 · +18%'),lane);
      }
      if (mode === 'runner') {
        assert.match(await evaluate(() => document.querySelector('.game-progress').textContent),/前方：跨栏/);
        assert.match(await evaluate(() => document.querySelector('.side-0 .runner-move').textContent),/前进 1 格/);
        await wait(buttonFor,0,true);
        await use('.game-lane:first-child [data-resource=leap]',controlMethod);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.resource-guide').textContent.includes('体力 1/2 · 越障冲刺'));
      }
      if (mode === 'fish') {
        await wait(buttonFor,0,true);
        await use('.game-lane:first-child [data-resource=deep]',controlMethod);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.game-progress').textContent.includes('大鱼咬钩'));
        await wait(buttonFor,0,true);
        const action = await evaluate(() => document.querySelector('.resource-guide').textContent.includes('线紧') ? 'slack' : 'reel');
        await use('.game-lane:first-child [data-resource=' + action + ']',controlMethod);
        assert.ok(await perform(0,true,'touch'));
        await wait(() => document.querySelector('.game-progress').textContent.includes('4 / 5 条鱼'));
      }
      if (mode === 'board') assert.equal(await evaluate(() => document.querySelectorAll('.board-track .board-bonus').length),4);
      if (mode === 'maze') {
        await wait(buttonFor,0,true);
        await use('.game-lane:first-child [data-fork=map]',controlMethod);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelector('.game-progress').textContent.includes('地图排除一项'));
        await wait(() => document.querySelectorAll('.side-0 .options button[hidden]').length === 1);
        assert.ok(await perform(0,true,'keyboard'));
        await wait(() => document.querySelectorAll('.side-0 .options button:not(:disabled)').length === 4);
      }
      if (mode === 'tug') {
        assert.match(await evaluate(() => document.querySelector('.rope-status').textContent),/中线/);
        await wait(buttonFor,1,true);
        assert.ok(await perform(1,true,'keyboard'));
        await wait(() => document.querySelector('.rope-status')?.textContent.startsWith('反超'));
        await wait(buttonFor,1,true);
        await use('.game-lane:nth-child(2) [data-resource=brace]',controlMethod);
        assert.ok(await perform(1,true,'keyboard'));
        await wait(() => document.querySelector('.game-lane:nth-child(2) .resource-guide').textContent.includes('已扎稳'));
        await wait(buttonFor,0,true);
        await use('.game-lane:first-child [data-resource=power]',controlMethod);
        assert.ok(await perform(0,true,'touch'));
        await wait(() => document.querySelector('.resource-guide').textContent.includes('对手扎稳 · 拉动 1 格'));
      }
      assert.equal(await evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),true,'横向溢出');
      await evaluate(() => scrollTo(0,0));
      const metrics = await send('Page.getLayoutMetrics');
      const {data} = await send('Page.captureScreenshot',{captureBeyondViewport:true,clip:{
        x:0,y:0,width,height:Math.max(height,Math.ceil(metrics.cssContentSize.height)),scale:1,
      }});
      await writeFile(resolve(output,mode + '-' + name + '.png'),Buffer.from(data,'base64'));
      if (mode === 'arena') await evaluate(() => {
        const observer = new MutationObserver(() => {
          const label = document.querySelector('.battle-overlay .ko')?.textContent;
          if (label) {window.arenaEndLabel = label; observer.disconnect();}
        });
        observer.observe(document.querySelector('.battle-overlay'),{childList:true});
      });
      for (let i = 0; i < 15; i++) {
        if (await evaluate(() => Boolean(document.querySelector('.result-title')))) break;
        for (const side of [0,1]) await perform(side,side === 0,i % 2 ? 'touch' : 'keyboard');
        await delay(725);
      }
      await wait(() => document.querySelector('.result-title h2')?.textContent);
      if (mode === 'balloon') await evaluate((prefix,profile) => localStorage.setItem(prefix + 'settings',profile),prefix,profile);
      if (mode === 'jump') assert.deepEqual(await evaluate(() => [...document.querySelectorAll('.stats:first-child dt')]
        .slice(-2).map(node => node.textContent)),['跳跃步数','剩余命数']);
      if (mode === 'arena') assert.equal(await evaluate(() => window.arenaEndLabel),'按剩余生命判定');
      if (round === 0) {
        assert.match(await evaluate(() => {
          const details = document.querySelector('.stats .review-explanation');
          details.querySelector('summary').click();
          return details.open ? details.querySelector('p').textContent : '';
        }),/竖式先算个位|从左到右/);
      }
      await send('Page.navigate',{url:origin + '/?regression=after-' + mode + '#home' + args});
      await wait(() => document.querySelector('.game-picker'));
      await send('Page.reload',{ignoreCache:true});
      await wait(() => document.querySelector('.game-picker'));
      const saved = await evaluate((prefix,mode) => ({
        best:JSON.parse(localStorage.getItem(prefix + 'math.best') ?? '{}')[mode],
        wrong:JSON.parse(localStorage.getItem(prefix + 'math.wrongbook') ?? '[]').length,
        entries:Object.keys(JSON.parse(localStorage.getItem(prefix + 'profile') ?? '{}').played ?? {}).length,
        card:document.querySelector('.game-picker button[aria-pressed=true] .game-best')?.textContent,
      }),prefix,mode);
      assert.ok(Number.isFinite(saved.best));
      assert.ok(saved.wrong > 0);
      assert.equal(saved.entries,round + 1);
      assert.match(saved.card,new RegExp('最佳成绩：' + saved.best + '(?!\\d)'));
      if (mode === 'jump' || mode === 'blitz') {
        await use('.wizard-advanced summary','keyboard');
        await evaluate(() => [...document.querySelectorAll('.wizard-advanced button')].find(button => button.textContent === '设置').click());
        await wait(() => document.querySelector('dialog[open]'));
        assert.equal(await evaluate(() => document.querySelector('dialog[open]').textContent.includes('计分玩法的局时')),mode === 'blitz');
        await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape'});
      }
      if (round === 0) {
        assert.match(await evaluate(() => {
          [...document.querySelectorAll('.home-actions button')].find(button =>
            button.textContent.startsWith('错题本')).click();
          const details = document.querySelector('dialog[open] .review-explanation');
          details.querySelector('summary').click();
          return details.open ? details.querySelector('p').textContent : '';
        }),/竖式先算个位|从左到右/);
      }
      console.log(name + ' · ' + mode + '：触控、键盘、截图、结算、重载存档正常');
    }
    if (!only || classroomOnly) {
      mode = 'classroom';
      await checkClassroom(name,cdp);
    }
    if (!only || learningOnly) {
      mode = '24';
      await checkTwentyFour(name,cdp);
    }
    if (!only || pizzaOnly) {
      mode = 'pizza';
      await checkPizza(name,cdp);
    }
    if ((!only || pizzaOnly) && name === 'desktop') {
      mode = 'learning-loads';
      await checkLearningLoads(cdp);
    }
    if (!only || atlasOnly) {
      mode = 'atlas';
      await checkAtlas(name,cdp);
    }
    if (!only || robotOnly) {
      mode = 'robot';
      await checkRobot(name,cdp);
    }
    if (!only || circuitOnly) {
      mode = 'circuit';
      await checkCircuit(name,cdp);
    }
    if (!only || marketOnly) {
      mode = 'market';
      await checkMarket(name,cdp);
    }
    if (!only || nonogramOnly) {
      mode = 'nonogram';
      await checkNonogram(name,cdp);
    }
    if (!only || clockOnly) {
      mode = 'clock';
      await checkClock(name,cdp);
    }
    if (!only || geographyOnly) {
      mode = 'geography';
      await checkGeography(name,cdp);
    }
    if (!only || timelineOnly) {
      mode = 'timeline';
      await checkTimeline(name,cdp);
    }
    if (!only || leverOnly) {
      mode = 'lever';
      await checkLever(name,cdp);
    }
    if (!only || spellingOnly) {
      mode = 'spelling';
      await checkSpelling(name,cdp);
    }
    if (!only || elementsOnly) {
      mode = 'elements';
      await checkElements(name,cdp);
    }
    if (!only || typingOnly) {
      mode = 'typing';
      await checkTyping(name,cdp);
    }
    if (!only || tangramOnly) {
      mode = 'tangram';
      await checkTangram(name,cdp);
    }
    if (!only || rhythmOnly) {
      mode = 'rhythm';
      await checkRhythm(name,cdp,browser,browserContextId,targetId);
    }
    if (!only || foodWebOnly) {
      mode = 'food-web';
      await checkFoodWeb(name,cdp);
    }
    if (!only || idiomOnly) {
      mode = 'idiom-chain';
      await checkIdiomChain(name,cdp);
    }
    if (!only || poetryOnly) {
      mode = 'poetry-flight';
      await checkPoetry(name,cdp);
      if (poetryOnly && name !== 'desktop') await checkPoetry(name,cdp,'keyboard');
    }
    if (!only || listeningOnly) {
      mode = 'listening';
      await checkListening(name,cdp);
      if (listeningOnly && name !== 'desktop') await checkListening(name,cdp,'keyboard');
    }
    if (!only || strokeOnly) {
      mode = 'stroke-order';
      await checkStrokeOrder(name,cdp,name === 'desktop' ? 'mouse' : 'touch');
      await checkStrokeOrder(name,cdp,'keyboard');
    }
    if (learningControlsOnly) {
      for (const method of ['touch','keyboard']) {
        mode = 'tangram/' + method;
        await checkTangram(name,cdp,method);
        mode = 'rhythm/' + method;
        await checkRhythm(name,cdp,browser,browserContextId,targetId,method);
        mode = 'food-web/' + method;
        await checkFoodWeb(name,cdp,method);
        mode = 'idiom-chain/' + method;
        await checkIdiomChain(name,cdp,method);
        console.log(name + ' · learning-controls：四款游戏逐档通关（' + method + '）');
      }
    }
    assert.deepEqual(cdp.errors,[]);
  } catch (error) {
    throw new Error(name + ' · ' + (mode ?? '初始化') + '：' + error.message,{cause:error});
  } finally {
    cdp.close();
    await browser.send('Target.closeTarget',{targetId});
    await browser.send('Target.disposeBrowserContext',{browserContextId});
  }
}

const version = await (await fetch(chrome + '/json/version')).json();
const browser = await connect(version.webSocketDebuggerUrl);
try {
  const selected = process.env.SMOKE_VIEWPORT ? [process.env.SMOKE_VIEWPORT] :
    learningControlsOnly ? ['phone','tablet'] : arenaEdgesOnly ? ['phone'] :
      homeNavOnly ? ['phone','compact','desktop'] : Object.keys(viewports);
  for (const name of selected) assert.ok(viewports[name],name);
  const outcomes = await Promise.allSettled(selected.map(name => check(name,viewports[name],browser)));
  const failures = outcomes.flatMap(outcome => outcome.status === 'rejected' ? [outcome.reason] : []);
  if (failures.length) throw new AggregateError(failures,'Chrome 回归失败');
  if (modes.length) console.log('Chrome：' + selected.length + ' 种尺寸 × ' + modes.length + ' 种玩法，均使用两种输入方式');
  if (!only || classroomOnly) console.log('Chrome：课堂模式覆盖 ' + selected.length + ' 种尺寸');
  if (!only || learningOnly) console.log('Chrome：24 点覆盖 ' + selected.length + ' 种尺寸');
  if (!only || pizzaOnly) console.log('Chrome：分数披萨覆盖 ' + selected.length + ' 种尺寸');
  if (!only || atlasOnly) console.log('Chrome：星图远征覆盖 ' + selected.length + ' 种尺寸');
  if (!only || robotOnly) console.log('Chrome：积木机器人覆盖 ' + selected.length + ' 种尺寸');
  if (!only || circuitOnly) console.log('Chrome：电路工坊覆盖 ' + selected.length + ' 种尺寸');
  if (!only || marketOnly) console.log('Chrome：零钱小铺覆盖 ' + selected.length + ' 种尺寸');
  if (!only || nonogramOnly) console.log('Chrome：像素数织覆盖 ' + selected.length + ' 种尺寸');
  if (!only || clockOnly) console.log('Chrome：钟楼校时覆盖 ' + selected.length + ' 种尺寸');
  if (!only || geographyOnly) console.log('Chrome：经纬领航覆盖 ' + selected.length + ' 种尺寸');
  if (!only || timelineOnly) console.log('Chrome：时序档案馆覆盖 ' + selected.length + ' 种尺寸');
  if (!only || leverOnly) console.log('Chrome：支点实验室覆盖 ' + selected.length + ' 种尺寸');
  if (!only || spellingOnly) console.log('Chrome：单词拼写塔覆盖 ' + selected.length + ' 种尺寸');
  if (!only || elementsOnly) console.log('Chrome：元素档案柜覆盖 ' + selected.length + ' 种尺寸');
  if (!only || typingOnly) console.log('Chrome：键盘抄录站覆盖 ' + selected.length + ' 种尺寸');
  if (!only || tangramOnly) console.log('Chrome：七巧板图坊覆盖 ' + selected.length + ' 种尺寸');
  if (!only || rhythmOnly) console.log('Chrome：节拍邮差覆盖 ' + selected.length + ' 种尺寸');
  if (!only || foodWebOnly) console.log('Chrome：生态接力站覆盖 ' + selected.length + ' 种尺寸');
  if (!only || idiomOnly) console.log('Chrome：成语驿路覆盖 ' + selected.length + ' 种尺寸');
  if (!only || poetryOnly) console.log('Chrome：飞花茶席覆盖 ' + selected.length + ' 种尺寸');
  if (!only || listeningOnly) console.log('Chrome：辨音信号站覆盖 ' + selected.length + ' 种尺寸');
  if (!only || strokeOnly) console.log('Chrome：墨迹学堂覆盖 ' + selected.length + ' 种尺寸');
  if (learningControlsOnly) console.log('Chrome：四款学习游戏在 ' + selected.length + ' 种尺寸均完成触控、键盘及逐档通关');
} finally {
  browser.close();
}

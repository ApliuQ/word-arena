import {arcadeArt,arcadeMotion,arcadeState} from './arcade-art.js';
import {drawDuel,duelFinisher,duelPortrait} from './duel-art.js';

const svg = 'http://www.w3.org/2000/svg';
const group = (x,y,content,mirror = false) =>
  `<g transform="translate(${x} ${y})${mirror ? ' scale(-1 1)' : ''}">${content}</g>`;
const actor = (name,x,y,content,mirror) => `<g data-actor="${name}">${group(x,y,content,mirror)}</g>`;
const peaks = '<path fill="#35466a" d="M0 92 66 36l46 39 71-57 72 66 62-50 63 41 62-54 70 61 59-39 69 53v44H0Z"/>';
const sun = '<circle cx="446" cy="36" r="21" fill="#ffe7a3"/>';
const frog = '<ellipse cy="6" rx="24" ry="10" fill="#246844"/><ellipse cy="-5" rx="20" ry="15" fill="#6ec96a"/><ellipse cy="3" rx="13" ry="8" fill="#d4ed90"/><circle cx="-11" cy="-17" r="8" fill="#98dc74"/><circle cx="11" cy="-17" r="8" fill="#98dc74"/><path d="M-11-19h.1m22 0h.1" stroke="#123743" stroke-width="5" stroke-linecap="round"/><path d="M-7-6q7 7 14 0" fill="none" stroke="#246844" stroke-width="2"/>';
const lily = '<path fill="#48a97c" stroke="#236e67" stroke-width="2" d="M3 0 20-10C8-23-32-13-32 0s40 23 54 9Z"/>';
const driver = color => `<path fill="#152436" d="M-32 7h64v9h-64z"/><path fill="${color}" stroke="#101e35" stroke-width="2" d="M-34 8v-10l13-8 13-16h27L32-9l11 6V8Z"/><path fill="#c7eef7" d="M-10-12l6-10h20l7 10z"/><circle cx="-23" cy="9" r="8" fill="#101e35"/><circle cx="29" cy="9" r="8" fill="#101e35"/><path stroke="#aec1d0" stroke-width="4" stroke-linecap="round" d="M-23 9h.1m52 0h.1"/><path fill="#ffea8a" d="M34-4h8v5h-8z"/>`;
const fighter = color => `<ellipse cy="40" rx="32" ry="5" fill="#14223b"/><path d="M-9 10-22 36h14L4 18l11 15 16 2L17 9" fill="#25314b" stroke="#0d1423" stroke-width="3"/><path d="M-25 37h18m20 0h20" stroke="${color}" stroke-width="7" stroke-linecap="round"/><path d="M-13-14 11-15 17 12-13 15Z" fill="${color}" stroke="#1b233c" stroke-width="2"/><path d="M8-8 24-2l11-12M-8-8-16 4 3 8" fill="none" stroke="#ffd2a1" stroke-width="8" stroke-linecap="round"/><path d="M35-15h.1M3 8h.1" stroke="${color}" stroke-width="13" stroke-linecap="round"/><circle cy="-25" r="13" fill="#ffd2a1"/><path d="M-14-24q-5-20 13-20 18 0 17 12L6-24l-4-8-8 10Z" fill="#303451"/><circle cx="7" cy="-25" r="1.6" fill="#20223a"/>`;
const plane = '<path d="M-38 2h65q23-15 28 0L28 9h-66l-9-7Z" fill="#60cce7"/><path d="M-13 5-26 24h12L14 5M-24 1-36-12h-8l6 14" fill="#298bb9"/><path d="M16 0q10-14 20 0" fill="#e1f7fa"/><circle cx="33" cy="5" r="2" fill="#fff3a9"/>';
const fish = color => `<path d="M20 0 35-12v24L20 0" fill="${color}"/><ellipse rx="24" ry="13" fill="${color}"/><path d="M4-8 13 0 4 7" fill="none" stroke="#ffffff90" stroke-width="3"/><circle cx="-13" cy="-2" r="2" fill="#13304c"/>`;
const ripples = '<path d="M22 100h63m25 14h86m80-19h65m53 23h70m67-18h85" fill="none" stroke="#92eee8" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>';
const flag = '<path d="M0 15v-48" stroke="#ffe9b0" stroke-width="3"/><path d="M0-32h26v18H0" fill="#e7eef7"/><path d="M0-32h9v9H0m9 0h9v9H9m9-18h8v9h-8" fill="#233550"/>';

const art = {
  jump:() => sun + peaks + '<path d="M0 78h640v62H0" fill="#235f75"/>' + ripples +
    [70,153,236,319,402,485,568].map((x,i) => group(x,i%2 ? 104 : 116,lily)).join('') +
    '<path d="M70 97Q114 34 153 89m415 8Q524 34 485 89" fill="none" stroke="#c4f9b4" stroke-width="2" stroke-dasharray="3 5"/>' +
    actor(0,70,106,frog) + actor(1,568,106,frog,true),
  race:() => sun + peaks + '<path d="M0 69h640v71H0" fill="#333d52"/><path d="M0 103h640" stroke="#f8dc9e" stroke-width="2" stroke-dasharray="19 15"/><path d="M0 70h640M0 137h640" stroke="#e2d9c2" stroke-width="3"/>' +
    group(588,98,flag) + actor(0,54,91,driver('#ff9662')) + actor(1,54,123,driver('#65d3f0')),
  tug:() => sun + peaks + '<path d="M0 104q175-18 320 0t320-1v37H0" fill="#466147"/><path d="M320 100v39" stroke="#b5c598" stroke-dasharray="4 4" stroke-width="2"/>' +
    actor('rope',320,82,'<path d="M-185 0Q0 9 185 0" fill="none" stroke="#e5bc75" stroke-width="7"/><path d="M-185 0Q0 9 185 0" fill="none" stroke="#90674f" stroke-width="2" stroke-dasharray="3 4"/><path fill="#ffcd70" d="M-8 3h16v26L0 22l-8 7Z"/>') +
    actor(0,100,94,fighter('#ff9962')) + group(49,100,fighter('#c46651')) +
    actor(1,540,94,fighter('#68d8f1'),true) + group(596,100,fighter('#548bb6'),true),
  shoot:() => '<circle cx="486" cy="31" r="19" fill="#b8c2f4"/><path fill="#3f4c7f" d="M0 95q26-21 61-9 29-32 73 5 49-28 88 16H0zm390 19q27-20 48-11 31-37 74-12 52-33 128 5v28H390Z"/><path d="M259 51h40m58 13h-28" stroke="#ffe4a4" stroke-width="3" stroke-dasharray="7 6"/><g fill="none" stroke="#ff9b9b" stroke-width="2"><circle cx="320" cy="58" r="22"/><circle cx="320" cy="58" r="13"/><path d="M320 28v13m0 35v13m-30-31h13m34 0h13"/></g>' +
    actor(0,148,68,plane) + actor(1,492,84,plane,true),
  fish:() => sun + peaks + '<path d="M0 60h640v80H0" fill="#256680"/>' + ripples +
    actor(0,108,61,'<path d="M-46-2h91l-16 19h-57Z" fill="#d18349" stroke="#ffcc82" stroke-width="2"/><path d="M-6-3Q22-44 55-23v42" fill="none" stroke="#fbdea2" stroke-width="2"/><circle cx="55" cy="20" r="4" fill="#ffa285"/>') +
    actor(1,532,61,'<path d="M-46-2h91l-16 19h-57Z" fill="#af7654" stroke="#ffcc82" stroke-width="2"/><path d="M-6-3Q22-44 55-23v42" fill="none" stroke="#fbdea2" stroke-width="2"/><circle cx="55" cy="20" r="4" fill="#ffa285"/>',true) +
    group(213,105,fish('#e0a564'),true) + group(360,119,fish('#8de2c6')) + group(441,95,fish('#c7a1ef')),
};

export function arenaArt(mode,heroes) {
  const duel = mode === 'arena';
  const arcade = Object.hasOwn(arcadeArt,mode);
  const draw = duel ? () => drawDuel(heroes) : arcade ? arcadeArt[mode] : art[mode];
  if (!draw) return null;
  const stage = document.createElement('div');
  stage.className = 'arena-art art-' + mode + (arcade ? ' arcade-art' : '');
  stage.setAttribute('aria-hidden','true');
  const picture = document.createElementNS(svg,'svg');
  picture.setAttribute('viewBox',duel ? '0 0 960 330' : '0 0 640 140');
  if (duel) picture.setAttribute('preserveAspectRatio','xMidYMax slice');
  picture.innerHTML = draw();
  stage.append(picture);
  const actors = [...picture.querySelectorAll('[data-actor]')];
  const props = [0,1].map(side => [...picture.querySelectorAll('[data-prop^="' + side + '-"]')]);
  const previous = [];
  let last = '';
  function update(engine) {
    if (arcade) {
      for (const [side,state] of engine.state.entries()) {
        const {progress,opened,body,head,mazeRoute,blocks,towers} = state;
        const key = mode === 'snake' ? head + ':' + body.join() :
          mode === 'dig' ? opened.length : mode === 'defense' ? towers : progress;
        if (previous[side] === key) continue;
        previous[side] = key;
        const view = arcadeState(mode,{progress,opened,body,head,mazeRoute,blocks,towers});
        actors[side].style.translate = (view.x ?? 0) + 'px ' + (view.y ?? 0) + 'px';
        props[side].forEach((node,index) => {
          const prop = view.props?.[index];
          node.setAttribute('visibility',prop ? 'visible' : 'hidden');
          if (!prop) return;
          node.style.translate = (prop.x ?? 0) + 'px ' + (prop.y ?? 0) + 'px';
          if (prop.scale) node.style.scale = prop.scale + ' 1';
        });
      }
      return;
    }
    const state = mode === 'tug' ? [engine.pull] : engine.state?.map(player => player.progress);
    if (!state || state.join() === last) return;
    last = state.join();
    if (mode === 'race') actors.forEach((node,i) => {node.style.translate = state[i] / engine.target * 505 + 'px';});
    if (mode === 'tug') actors.forEach(node => {node.style.translate = engine.pull * 10 + 'px';});
  }
  function effect(event,engine) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {update(engine);return;}
    const {side,type,damage,heal} = event;
    const hit = type === 'correct' || type === 'super';
    if (!hit && type !== 'wrong' && type !== 'timeout') return;
    const dir = side ? -1 : 1;
    const own = picture.querySelector('[data-actor="' + side + '"]');
    const other = picture.querySelector('[data-actor="' + (1-side) + '"]');
    const [dx,dy,tint] = arcadeMotion[mode] ?? [];
    const motion = duel && hit ? [{transform:'translate(0,0)'},{offset:.20,transform:`translateX(${-dir * 12}px)`},
      {offset:.44,transform:`translate(${dir * (type === 'super' ? 105 : 69)}px,-8px)`},{transform:'translate(0,0)'}] :
      arcade ? [{transform:'translate(0,0)',opacity:1},
      {transform:`translate(${dir * (hit ? dx : -10)}px,${hit ? dy : 5}px)`,opacity:hit && mode === 'balloon' ? .12 : 1},
      {transform:'translate(0,0)',opacity:1}] :
      hit && mode === 'jump' ? [{transform:'translate(0,0)'},{transform:`translate(${dir * 45}px,-30px)`},{transform:'translate(0,0)'}] :
      [{transform:'translateX(0)'},{transform:`translateX(${dir * (hit ? 21 : -9)}px)`},{transform:'translateX(0)'}];
    own?.animate(motion,{duration:350,easing:'ease-out'});
    if (hit && duel) {
      other.animate([{transform:'translateX(0)',offset:0},{transform:'translateX(0)',offset:.34},
        {transform:`translateX(${dir * 14}px)`,filter:'brightness(2.1)',offset:.46},{transform:'translateX(0)'}],
        {duration:350});
      if (type === 'super') {
        stage.querySelector('.duel-cut-in')?.remove();
        const cut = document.createElement('div');
        cut.className = 'duel-cut-in';
        cut.dataset.side = side;
        cut.style.setProperty('--hero',heroes[side].color);
        const caption = document.createElement('strong');
        caption.textContent = duelFinisher(heroes[side]);
        cut.append(duelPortrait(heroes[side],true,side),caption);
        stage.append(cut);
        cut.animate([{opacity:0,transform:`translateX(${-dir * 60}px)`},
          {opacity:1,transform:'translateX(0)',offset:.16},{opacity:1,offset:.72},{opacity:0}],{duration:720})
          .finished.then(() => cut.remove());
      }
    }
    if (!hit) picture.animate([{translate:'0'},{translate:'-3px'},{translate:'3px'},{translate:'0'}],{duration:230});
    const burst = document.createElement('span');
    burst.className = 'art-burst' + (!hit ? ' art-miss' : '');
    if (duel && event.shield) burst.classList.add('duel-block');
    if (duel && heal) burst.classList.add('duel-heal');
    const at = mode === 'shoot' && hit ? 50 : mode === 'race' ? 8 + engine.state[side].progress / engine.target * 79 :
      duel && (hit || heal) ? (side ? 23 : 77) : side ? 77 : 23;
    if (arcade && own) {
      update(engine);
      const bounds = stage.getBoundingClientRect(), target = own.getBoundingClientRect();
      burst.style.left = target.x + target.width / 2 - bounds.x + 'px';
      burst.style.top = target.y + target.height / 2 - bounds.y + 'px';
      if (hit) burst.style.color = tint;
    } else {
      burst.style.left = at + '%';
      burst.style.top = mode === 'race' ? (side ? 83 : 59) + '%' : '59%';
    }
    if (arcade && hit && engine.players[side].combo >= 2) {
      own.animate([{filter:'drop-shadow(0 0 10px ' + tint + ')'},{filter:'none'}],{duration:430});
    }
    if (hit && ['race','shoot','defense'].includes(mode)) {
      const shot = document.createElement('i');
      shot.className = 'art-trail';
      burst.append(shot);
      shot.animate([{opacity:0,transform:`translateX(${-dir * 30}px) scaleX(.2)`},
        {opacity:1,transform:'translateX(0) scaleX(1)'},{opacity:0}],{duration:260});
    }
    for (let i = 0; i < 9; i++) {
      const spark = document.createElement('i');
      burst.append(spark);
      const angle = i * Math.PI * 2 / 9;
      const distance = 22 + (i % 3) * 12;
      spark.animate([{opacity:1,transform:'translate(0,0) scale(1.5)'},
        {opacity:0,transform:`translate(${Math.cos(angle)*distance}px,${Math.sin(angle)*distance}px) scale(.2)`}],{duration:470});
    }
    const label = document.createElement('b');
    label.textContent = damage ? '−' + damage : heal ? '+' + heal : hit ? (engine.players[side].combo >= 2 ? '×' + engine.players[side].combo : '✦') : '×';
    burst.append(label);
    stage.append(burst);
    label.animate([{opacity:1,translate:'0 0'},{opacity:1,offset:.5},{opacity:0,translate:'0 -28px'}],
      {duration:630}).finished.then(() => burst.remove());
  }
  function finish(winner) {
    if (winner == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    picture.querySelector('[data-actor="' + winner + '"]')?.animate([
      {translate:'0 0'},{translate:'0 -9px',filter:'drop-shadow(0 0 9px #ffe6a0)'},{translate:'0 0'},
    ],{duration:430,iterations:2});
    picture.querySelector('[data-actor="' + (1-winner) + '"]')?.animate([{opacity:1},{opacity:.35}],{duration:530,fill:'forwards'});
  }
  return {stage,update,effect,finish};
}

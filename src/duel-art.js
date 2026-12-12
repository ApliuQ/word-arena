const shift = (x,y,art) => `<g transform="translate(${x} ${y})">${art}</g>`;
const repeat = (count,draw) => Array.from({length:count},(_,i) => draw(i)).join('');
const finishers = ['烈焰破阵','极光突刺','落雷回响','重装冲击','苍林回旋','星轨爆发'];

const familyOf = hero => Math.min(5,Math.floor(hero.id / 10));
export const duelFinisher = hero => finishers[familyOf(hero)];

const tower = (width,height) => `<path d="M0 0v-${height}l-5-5  ${width / 2 + 5}-${width * .82} ${width / 2 + 5} ${width * .82}-5 5V0z" fill="#313652" stroke="#575e80"/>
  ${repeat(Math.floor(height / 15),i => `<path d="M${width * .5 - 2} ${-9-i*15}v-5q2-5 4 0v5z" fill="${i%3===0 ? '#edc488' : '#9b7890'}"/>`)}`;
const courtyard = side => `<g transform="${side ? 'translate(960 0) scale(-1 1)' : ''}">
    <path d="M0 124 222 203v58L0 231Z" fill="#24283f" stroke="#5d5375" stroke-width="2"/>
    <path d="M0 135 222 206M0 162l222 60M0 194l222 46" stroke="#c17e68" stroke-opacity=".7" stroke-width="3"/>
    ${repeat(4,i => shift(20+i*50,148+i*17,`<path d="M-6 40v-58H6v62z" fill="#454362" stroke="#716384"/><path d="M-11-22h22v6h-22z" fill="#b68570"/>
      <circle cy="-27" r="5" fill="#ffe2a0"/><path d="M-5-19H5v34l-5 5-5-5z" fill="${side ? '#386a8a' : '#8c4c58'}"/>
      <path d="m0-13 3 7-3 6-3-6z" fill="#edd29a"/>`))}
    ${repeat(57,i => `<circle cx="${(i*43)%216}" cy="${147+Math.floor(i/19)*22+((i*43)%216)*.29}" r="${i%4===0 ? 1.65 : .8}" fill="${i%2 ? '#facb83' : '#dc936d'}"/>`)}
  </g>`;

function scenery() {
  return `<defs>
    <linearGradient id="duel-sky" x2="0" y2="1"><stop stop-color="#101936"/><stop offset="1" stop-color="#5b517c"/></linearGradient>
    <linearGradient id="duel-floor" x2="0" y2="1"><stop stop-color="#262d54"/><stop offset="1" stop-color="#101629"/></linearGradient>
    <radialGradient id="duel-moon"><stop stop-color="#fff0c2" stop-opacity=".55"/><stop offset="1" stop-color="#eedeb0" stop-opacity="0"/></radialGradient>
  </defs>
  <path fill="url(#duel-sky)" d="M0 0h960v330H0z"/>
  ${repeat(72,i => `<circle cx="${(i*137+5)%960}" cy="${(i*i*7+15)%173}" r="${i%8===0 ? 1.4 : .7}" fill="#dadfff" opacity="${.32+i%3*.2}"/>`)}
  <circle cx="720" cy="76" r="72" fill="url(#duel-moon)"/><circle cx="720" cy="76" r="30" fill="#f4dcac"/>
  <path d="M709 58q12-8 13 4t12 9q6 13-4 15l-14-6-8 4-11-8z" fill="#d8b791" opacity=".6"/>
  <path d="M0 181 100 126l63 35 87-56 83 64 71-51 60 32 49-25 71 45 96-61 60 43 74-27 135 50v105H0z" fill="#35395b"/>
  <path d="M160 210q190-38 205-63l37-4 65 19 109-13q77 25 223 66v54H160Z" fill="#292e4c"/>
  <path d="M331 185h298v50H331Z" fill="#333956" stroke="#6c6787"/>
  ${[[340,188,25,63],[372,190,29,82],[411,187,32,74],[450,189,33,111],[493,186,24,69],[525,188,30,86],[569,189,23,60],[600,188,25,70]].map(([x,y,width,height])=>shift(x,y,tower(width,height))).join('')}
  <path d="M430 196q15 7 13 22t-36 23m34-45q17 9 14 22t-32 23" fill="none" stroke="#7aa0c6" stroke-width="2" opacity=".65"/>
  ${courtyard(0)}${courtyard(1)}
  <path fill="url(#duel-floor)" d="M0 237Q480 201 960 237v93H0z" stroke="#867695"/>
  <path d="M0 283q480-55 960 0M0 319q480-57 960 0M137 330l179-103m507 103L644 227M480 224v106" fill="none" stroke="#7b6d98" stroke-opacity=".7"/>
  <ellipse cx="480" cy="284" rx="107" ry="17" fill="#121d3b" stroke="#b49a81" stroke-width="2"/>
  <path d="m480 273 11 11-11 11-11-11z" fill="#657aa6" stroke="#e5be8a"/>`;
}

function combatant(hero,side) {
  const family = familyOf(hero);
  const tint = hero.color;
  const hair = ['#a73152','#a3d3ed','#b77d39','#282b50','#4b744f','#9262a3'][family];
  const gear = [
    `<path d="M-61-60q-12-35 5-47 0 17 10 20 8-26 21-33-5 17 5 31" fill="${tint}" stroke="#452b4d" stroke-width="3"/>`,
    '<path d="M-41-36 67 34m-9 3 13 1-2-13" fill="none" stroke="#cbd7e8" stroke-width="5"/><path d="m-50-47-20-37 36 16 15 33z" fill="#84daee" stroke="#c5f4ff" stroke-width="2"/>',
    `<path d="m-60-61 20-31-4 22 19-3-27 34 6-20z" fill="${tint}" stroke="#fff1aa" stroke-width="2"/>`,
    `<path d="M-61-92h31v34h-31z" rx="8" fill="${tint}" stroke="#283151" stroke-width="4"/><path d="M-56-74h21M-49-87v25" stroke="#fff1cd" stroke-width="2"/>`,
    `<path d="M-64 21q26-40 16-101m1 14q-19 0-26-19 24 0 27 11 2-22 24-24 0 18-24 24" fill="#91b88b" stroke="${tint}" stroke-width="4"/>`,
    `<path d="m-58-93 5 12 13 2-10 8 3 13-11-7-12 7 3-13-10-8 14-2z" fill="${tint}" stroke="#fff1cd" stroke-width="2"/>`,
  ][family];
  return `<g transform="scale(${side ? -1 : 1} 1)">
    <path d="M-1-121q-27 17-27 58-4 21-39 44 30 13 71-11l23-74z" fill="${tint}" opacity=".36" stroke="${tint}" stroke-width="2"/>
    <path d="m-19-51-19 39-16 10-3 12h32l15-15 16-32 16 27-6 16h35l5-10-13-12-13-37z" fill="#262a45" stroke="#141a31" stroke-width="5"/>
    <path d="m-51 0 23-11 13 10-12 10h-30zm71 4 15-11 18 7 2 9H16z" fill="${tint}" stroke="#252944" stroke-width="3"/>
    <path d="m-29-25-8 17m69-11 6 11" stroke="#f2c18e" stroke-width="4"/>
    <path d="M-27-109q20-16 43-7l22 20-13 50q-19 11-49-2l-15-35z" fill="${tint}" stroke="#242844" stroke-width="5"/>
    <path d="m-30-97 18 22 29-28 16 11-22 32-15-7-10 19-9-4 4-23z" fill="#17213d"/>
    <path d="M-24-51q22 9 51 2" stroke="#f9d4aa" stroke-width="5"/><circle cx="6" cy="-48" r="6" fill="#ffeeab" stroke="#292846"/>
    ${gear}
    <path d="m-29-101-21 13 11 11 14-5m47-16 14 4 15-16 14 11-13 24q-14 10-31-1" fill="#edb996" stroke="#282743" stroke-width="4"/>
    <path d="m-49-84-11-2-7-11 9-9 15 2 5 14zM48-105l7-15 18 2 4 11-12 14z" fill="${tint}" stroke="#222c47" stroke-width="4"/>
    <path d="m-59-99 10 4m107-17 12 2" stroke="#ffefc4" stroke-width="3" stroke-linecap="round"/>
    <path d="M-17-144q13-22 39-13 20 8 17 31-5 15-13 20-20 8-36-10-8-6-9-18z" fill="#f0bd99" stroke="#27253f" stroke-width="3"/>
    <path d="M-16-121q-20-11-12-33l-10-3q10-12 36-10l-12-9q20-5 36 8l-2-10q15 2 24 21l8 2-11 11-12-8-14 18 2-12-17 11 2-14-11 18-7-1z" fill="${hair}" stroke="#232944" stroke-width="3"/>
    <path d="M-21-152q11-10 31-9m8 5 9-6" fill="none" stroke="${tint}" stroke-width="3"/>
    <path d="M14-128l7-2 5 1m5-3 7-3M21-116q9 2 14-4" fill="none" stroke="#342539" stroke-width="2.5" stroke-linecap="round"/>
    <ellipse cx="-10" cy="-131" rx="3.5" ry="5" fill="${tint}"/>
  </g>`;
}

export function drawDuel(heroes) {
  return scenery() + heroes.map((hero,side) => {
    const x = side ? 744 : 216;
    return shift(x,284,`<ellipse rx="83" ry="13" fill="${hero.color}" opacity=".21"/>
      <ellipse rx="66" ry="10" fill="none" stroke="${hero.color}" stroke-width="2"/>
      <g data-actor="${side}">${combatant(hero,side)}</g>`);
  }).join('');
}

export function duelPortrait(hero,full = false,side = 0) {
  const picture = document.createElementNS('http://www.w3.org/2000/svg','svg');
  picture.setAttribute('viewBox',full ? '-90 -185 180 205' : '-42 -178 90 90');
  picture.innerHTML = combatant(hero,side);
  return picture;
}

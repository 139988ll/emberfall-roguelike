/**
 * Emberfall — Roguelike Deckbuilder (TypeScript entry point)
 *
 * This file is the TypeScript source of the game's core logic: card/enemy/
 * relic/character data, the seeded RNG, run/map generation, turn-based
 * card combat, rewards, shop, campfire and events, plus all rendering.
 *
 * `index.html` ships the same logic inlined as plain JavaScript so the
 * game runs offline by simply opening the file (no build step, no
 * network, no CDN). Keep the two in sync when editing gameplay.
 *
 * Seeded runs: open `index.html?seed=emberfall` — the same seed always
 * produces the same map, enemies, rewards and shuffles.
 * Keyboard: 1-9/0 play a card, E ends the turn, Enter confirms.
 */

/* ================= TYPES ================= */
type CardType = "attack" | "skill" | "power";
type Rarity = "common" | "uncommon" | "rare";
type NodeType = "battle" | "elite" | "shop" | "rest" | "event" | "boss";

interface CardEffect {
  dmg?: number; hits?: number; block?: number; draw?: number;
  energy?: number; str?: number; weak?: number; vuln?: number;
  poison?: number; heal?: number; exhaust?: boolean;
  [key: string]: unknown;
}
interface CardDef {
  n: string;          // display name
  t: CardType;
  c: number;          // energy cost
  r: Rarity;
  a: string;          // icon
  x: string;          // rules text
  fx: CardEffect;
}
interface EnemyMove {
  k: "atk" | "block" | "buff" | "debuff" | "poison";
  v: number | string;
  n?: number; hits?: number; label?: string;
}
interface EnemyDef {
  n: string; s: string; hp: number;
  elite?: number; boss?: number;
  moves: EnemyMove[];
}
interface RelicDef { id: string; n: string; x: string }
interface CharacterDef {
  id: string; n: string; face: string; hp: number; gold: number;
  desc: string; relic: string; deck: string[];
}
interface MapNode { type: NodeType; done: boolean }
interface GameState {
  char: CharacterDef; hp: number; maxhp: number; gold: number;
  deck: string[]; relics: RelicDef[]; floor: number; kills: number;
  map: MapNode[][]; screen: string;
  [key: string]: any;
}
interface BattleState {
  key: string; name: string; sprite: string; hp: number; maxhp: number;
  block: number; str: number; weak: number; vuln: number; poison: number;
  moves: EnemyMove[]; moveIdx: number; elite: boolean; boss: boolean;
  drawPile: string[]; hand: string[]; discard: string[]; exhaust: string[];
  energy: number; maxEnergy: number; pBlock: number; pStr: number;
  pWeak: number; pVuln: number; pPoison: number;
  turn: number; played: number; over: boolean;
  log: { t: string; cls: string }[];
  [key: string]: any;
}
interface EventOption {
  label: string;
  can?: (g: GameState) => boolean;
  fx: (g: GameState) => string;
}
interface EventDef { title: string; text: string; opts: EventOption[] }

"use strict";
/* ================= DATA ================= */
const CARDS: Record<string, CardDef> = {
 strike:{n:"Strike",t:"attack",c:1,r:"common",a:"⚔️",x:"Deal 6 damage.",fx:{dmg:6}},
 heavy:{n:"Heavy Blow",t:"attack",c:2,r:"common",a:"🪓",x:"Deal 14 damage.",fx:{dmg:14}},
 twin:{n:"Twin Fangs",t:"attack",c:1,r:"common",a:"🗡️",x:"Deal 4 damage twice.",fx:{dmg:4,hits:2}},
 cleave:{n:"Cleave",t:"attack",c:1,r:"common",a:"🌙",x:"Deal 8 damage.",fx:{dmg:8}},
 defend:{n:"Defend",t:"skill",c:1,r:"common",a:"🛡️",x:"Gain 5 Block.",fx:{block:5}},
 brace:{n:"Brace",t:"skill",c:2,r:"common",a:"🧱",x:"Gain 11 Block.",fx:{block:11}},
 jab:{n:"Quick Jab",t:"attack",c:0,r:"common",a:"👊",x:"Deal 3 damage. Draw 1 card.",fx:{dmg:3,draw:1}},
 poison:{n:"Venom Dart",t:"attack",c:1,r:"common",a:"☠️",x:"Deal 3 damage. Apply 3 Poison.",fx:{dmg:3,poison:3}},
 weaken:{n:"Sap Strength",t:"skill",c:1,r:"common",a:"🌀",x:"Apply 2 Weak.",fx:{weak:2}},
 expose:{n:"Expose",t:"skill",c:1,r:"common",a:"🎯",x:"Apply 2 Vulnerable.",fx:{vuln:2}},
 flex:{n:"Flex",t:"skill",c:0,r:"uncommon",a:"💪",x:"Gain 2 Strength.",fx:{str:2}},
 draw2:{n:"Battle Trance",t:"skill",c:1,r:"uncommon",a:"🧘",x:"Draw 3 cards.",fx:{draw:3}},
 surge:{n:"Adrenaline",t:"skill",c:0,r:"uncommon",a:"⚡",x:"Gain 1 Energy. Draw 1 card. Exhaust.",fx:{energy:1,draw:1,exhaust:1}},
 upper:{n:"Uppercut",t:"attack",c:2,r:"uncommon",a:"🥊",x:"Deal 12 damage. Apply 1 Weak and 1 Vulnerable.",fx:{dmg:12,weak:1,vuln:1}},
 flurry:{n:"Flurry",t:"attack",c:1,r:"uncommon",a:"🌪️",x:"Deal 3 damage 3 times.",fx:{dmg:3,hits:3}},
 ironwall:{n:"Iron Wall",t:"skill",c:1,r:"uncommon",a:"🏰",x:"Gain 7 Block. Draw 1 card.",fx:{block:7,draw:1}},
 blood:{n:"Bloodletting",t:"skill",c:0,r:"uncommon",a:"🩸",x:"Lose 3 HP. Gain 2 Energy.",fx:{selfDmg:3,energy:2}},
 toxic:{n:"Toxic Cloud",t:"skill",c:1,r:"uncommon",a:"☁️",x:"Apply 5 Poison.",fx:{poison:5}},
 siphon:{n:"Soul Siphon",t:"attack",c:1,r:"uncommon",a:"👻",x:"Deal 7 damage. Heal 3 HP.",fx:{dmg:7,heal:3}},
 shieldbash:{n:"Shield Bash",t:"attack",c:1,r:"uncommon",a:"🔰",x:"Deal damage equal to your Block.",fx:{dmgBlock:1}},
 rampage:{n:"Rampage",t:"attack",c:1,r:"uncommon",a:"🔥",x:"Deal 8 damage. Gain 1 Strength.",fx:{dmg:8,str:1}},
 focus:{n:"Inner Focus",t:"power",c:1,r:"uncommon",a:"🔮",x:"Gain 1 Strength. Gain 4 Block.",fx:{str:1,block:4}},
 venomblade:{n:"Venom Blade",t:"attack",c:1,r:"uncommon",a:"🐍",x:"Deal 5 damage. Apply 2 Poison. Draw 1.",fx:{dmg:5,poison:2,draw:1}},
 whirl:{n:"Whirlwind",t:"attack",c:2,r:"rare",a:"🌀",x:"Deal 6 damage 3 times.",fx:{dmg:6,hits:3}},
 execute:{n:"Execute",t:"attack",c:2,r:"rare",a:"💀",x:"Deal 22 damage.",fx:{dmg:22}},
 demon:{n:"Demon Form",t:"power",c:2,r:"rare",a:"😈",x:"Gain 3 Strength.",fx:{str:3}},
 fortress:{n:"Fortress",t:"power",c:2,r:"rare",a:"🏯",x:"Gain 16 Block. Draw 2 cards.",fx:{block:16,draw:2}},
 catalyst:{n:"Catalyst",t:"skill",c:1,r:"rare",a:"🧪",x:"Double the enemy's Poison.",fx:{doublePoison:1}},
 nightmare:{n:"Nightmare",t:"skill",c:1,r:"rare",a:"🌑",x:"Apply 3 Weak and 3 Vulnerable.",fx:{weak:3,vuln:3}},
 phoenix:{n:"Phoenix Heart",t:"skill",c:2,r:"rare",a:"🦅",x:"Heal 10 HP. Gain 8 Block. Exhaust.",fx:{heal:10,block:8,exhaust:1}},
 bladeDance:{n:"Blade Dance",t:"attack",c:1,r:"rare",a:"💃",x:"Deal 4 damage 4 times.",fx:{dmg:4,hits:4}},
 offering:{n:"Offering",t:"skill",c:0,r:"rare",a:"🕯️",x:"Lose 4 HP. Gain 2 Energy. Draw 3 cards. Exhaust.",fx:{selfDmg:4,energy:2,draw:3,exhaust:1}},
 juggernaut:{n:"Juggernaut",t:"attack",c:2,r:"rare",a:"🦏",x:"Deal 10 damage. Gain 8 Block.",fx:{dmg:10,block:8}},
 plague:{n:"Plague",t:"skill",c:2,r:"rare",a:"🦠",x:"Apply 8 Poison. Apply 1 Weak.",fx:{poison:8,weak:1}},
 finisher:{n:"Finisher",t:"attack",c:1,r:"uncommon",a:"🏁",x:"Deal 5 damage for each card played this turn.",fx:{dmgPerPlayed:5}},
 secondWind:{n:"Second Wind",t:"skill",c:1,r:"common",a:"🍃",x:"Gain 6 Block. Heal 2 HP.",fx:{block:6,heal:2}},
};
const REWARD_POOL=Object.keys(CARDS).filter(k=>!["strike","defend"].includes(k));
const ENEMIES: Record<string, EnemyDef> = {
 slime:{n:"Acid Slime",s:"🟢",hp:34,moves:[{k:"atk",v:7},{k:"atk",v:7},{k:"debuff",v:"weak",n:1,label:"Spits acid (Weak)"}]},
 cultist:{n:"Ember Cultist",s:"🧙",hp:46,moves:[{k:"buff",v:"str",n:2,label:"Chants (+2 Str)"},{k:"atk",v:6},{k:"atk",v:9}]},
 goblin:{n:"Goblin Sneak",s:"👺",hp:38,moves:[{k:"atk",v:5,hits:2},{k:"atk",v:9},{k:"block",v:8,label:"Hides (+8 Block)"}]},
 skeleton:{n:"Bone Archer",s:"💀",hp:42,moves:[{k:"atk",v:8},{k:"debuff",v:"vuln",n:1,label:"Marks you (Vuln)"},{k:"atk",v:11}]},
 spider:{n:"Venom Spider",s:"🕷️",hp:40,moves:[{k:"poison",v:3,label:"Bites (3 Poison)"},{k:"atk",v:6},{k:"atk",v:8}]},
 knight:{n:"Fallen Knight",s:"♞",hp:68,elite:1,moves:[{k:"atk",v:11},{k:"block",v:12,label:"Raises shield (+12)"},{k:"atk",v:7,hits:2},{k:"buff",v:"str",n:2,label:"Rallies (+2 Str)"}]},
 golem:{n:"Stone Golem",s:"🗿",hp:82,elite:1,moves:[{k:"block",v:14,label:"Hardens (+14 Block)"},{k:"atk",v:14},{k:"atk",v:18}]},
 witch:{n:"Hex Witch",s:"🧹",hp:58,elite:1,moves:[{k:"debuff",v:"weak",n:2,label:"Hexes (2 Weak)"},{k:"poison",v:4,label:"Brews poison (4)"},{k:"atk",v:12}]},
 dragon:{n:"Ember Dragon",s:"🐲",hp:135,boss:1,moves:[{k:"atk",v:13},{k:"buff",v:"str",n:2,label:"Enrages (+2 Str)"},{k:"atk",v:8,hits:2},{k:"atk",v:20},{k:"block",v:16,label:"Scales harden (+16)"}]},
};
const RELICS: RelicDef[] = [
 {id:"anchor",n:"⚓ Anchor",x:"Start each combat with 8 Block."},
 {id:"lantern",n:"🏮 Lantern",x:"Gain 1 extra Energy on turn 1."},
 {id:"bloodvial",n:"🧴 Blood Vial",x:"Heal 4 HP after each combat."},
 {id:"whetstone",n:"🪨 Whetstone",x:"Start each combat with 1 Strength."},
 {id:"coinpurse",n:"👛 Coin Purse",x:"Gain 30% more Gold."},
 {id:"feather",n:"🪶 Swift Feather",x:"Draw 1 extra card each turn."},
 {id:"thorn",n:"🌵 Thorn Armor",x:"Attackers take 3 damage."},
 {id:"snakeoil",n:"🐍 Snake Oil",x:"Your Poison applies +1 extra stack."},
 {id:"heart",n:"❤️ Ember Heart",x:"+12 Max HP, heal 12."},
 {id:"dice",n:"🎲 Loaded Dice",x:"Card rewards offer 4 choices."},
];
const CHARS: CharacterDef[] = [
 {id:"knight",n:"Ser Aldric",face:"🛡️",hp:78,gold:99,desc:"A steadfast knight. Balanced deck, high HP, starts with the Anchor relic.",relic:"anchor",deck:["strike","strike","strike","strike","defend","defend","defend","defend","heavy","brace"]},
 {id:"rogue",n:"Vex the Rogue",face:"🗡️",hp:64,gold:120,desc:"A poison-and-flurry rogue. Lower HP, fast multi-hit cards, starts with Snake Oil.",relic:"snakeoil",deck:["strike","strike","strike","defend","defend","defend","twin","poison","jab","venomblade"]},
 {id:"mage",n:"Lyra the Pyromancer",face:"🔥",hp:68,gold:110,desc:"A glass-cannon mage. Draw and energy tricks, starts with the Lantern.",relic:"lantern",deck:["strike","strike","strike","defend","defend","defend","cleave","draw2","surge","flex"]},
];
const EVENTS: EventDef[] = [
 {title:"A Wandering Shrine",text:"An ancient shrine hums with ember light. An offering bowl sits empty.",opts:[
   {label:"Offer 30 Gold — heal 14 HP",can:g=>g.gold>=30,fx:g=>{g.gold-=30;heal(14);return "Warmth floods through you. +14 HP."}},
   {label:"Pray — gain a random card",fx:g=>{const c=pick(REWARD_POOL);g.deck.push(c);return "The shrine grants you: "+CARDS[c].n}},
   {label:"Leave",fx:()=>"You walk on."}]},
 {title:"The Cursed Chest",text:"A chest whispers your name. Something valuable — or dangerous — is inside.",opts:[
   {label:"Open it — gain a Relic, lose 7 HP",fx:g=>{g.hp-=7;const r=gainRelic();return "Thorns bite! -7 HP. Inside: "+(r?r.n:"nothing new")}},
   {label:"Smash it — gain 60 Gold",fx:g=>{g.gold+=60;return "Coins spill out. +60 Gold."}},
   {label:"Leave it",fx:()=>"Some doors stay shut."}]},
 {title:"A Lost Merchant",text:"\"Spare some coin for a fellow traveler? I'll make it worth your while.\"",opts:[
   {label:"Give 40 Gold — gain a random Relic",can:g=>g.gold>=40,fx:g=>{g.gold-=40;const r=gainRelic();return r?"He hands you: "+r.n:"He thanks you warmly."}},
   {label:"Trade stories — heal 8 HP",fx:()=>{heal(8);return "Laughter is good medicine. +8 HP."}},
   {label:"Move on",fx:()=>"The road calls."}]},
 {title:"Ember Spring",text:"A spring of glowing water bubbles between black stones.",opts:[
   {label:"Drink deeply — heal 18 HP",fx:()=>{heal(18);return "Sweet and warm. +18 HP."}},
   {label:"Bathe your blade — gain a rare card",fx:g=>{const rares=REWARD_POOL.filter(k=>CARDS[k].r==="rare");const c=pick(rares);g.deck.push(c);return "Your arsenal grows: "+CARDS[c].n}},
   {label:"Fill a flask — +45 Gold worth",fx:g=>{g.gold+=45;return "You sell it later. +45 Gold."}}]},
];
/* ================= STATE ================= */

/* ================= SEEDED RNG ================= */
const _params=new URLSearchParams(location.search);
let SEED=_params.get("seed");
if(!SEED){SEED=Math.random().toString(36).slice(2,10);
 try{const u=new URL(location.href);u.searchParams.set("seed",SEED);history.replaceState(null,"",u)}catch(e){}}
let _rngState=0;
function reseed(){
 let h=2166136261>>>0;const str=String(SEED);
 for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}
 _rngState=h>>>0||1;
}
function rng(){ /* mulberry32 */
 _rngState=(_rngState+0x6D2B79F5)>>>0;let t=_rngState;
 t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
 return ((t^(t>>>14))>>>0)/4294967296;
}
reseed();
function fitStage(){
 const st=document.getElementById("stage");if(!st)return;
 const scale=Math.min(innerWidth/1280,innerHeight/720,1);
 st.style.transform="scale("+scale+")";
}
addEventListener("resize",fitStage);
let G: GameState = null as unknown as GameState; // set by newRun()
let B: BattleState = null as unknown as BattleState; // set by startBattle()
const $=id=>document.getElementById(id);
const app=$("app");
const rnd=(a,b)=>a+Math.floor(rng()*(b-a+1));
const pick=a=>a[Math.floor(rng()*a.length)];
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function hasRelic(id){return G&&G.relics.some(r=>r.id===id)}
function heal(n){G.hp=Math.min(G.maxhp,G.hp+n)}
function gainRelic(){const left=RELICS.filter(r=>!hasRelic(r.id));if(!left.length)return null;const r=pick(left);G.relics.push(r);if(r.id==="heart"){G.maxhp+=12;heal(12)}return r}
function newRun(ch){
 reseed();
 G={char:ch,hp:ch.hp,maxhp:ch.hp,gold:ch.gold,deck:ch.deck.slice(),relics:[],floor:0,kills:0,map:[],screen:"map"};
 const r=RELICS.find(x=>x.id===ch.relic);G.relics.push(r);
 genMap();renderMap();
}
function genMap(){
 const rows=11;G.map=[];
 for(let i=0;i<rows;i++){
  const count=i===0?3:rnd(2,3);const row=[];
  for(let j=0;j<count;j++){
   let type;
   if(i===0)type="battle";
   else if(i===rows-2)type="rest";
   else{const roll=rng();
    if(roll<.42)type="battle";else if(roll<.55)type="elite";else if(roll<.68)type="event";
    else if(roll<.80)type="shop";else if(roll<.90)type="rest";else type="battle";}
   row.push({type,done:false});
  }
  G.map.push(row);
 }
 G.map.push([{type:"boss",done:false}]);
}
const NODE_ICON: Record<NodeType, [string, string]> = {battle:["⚔️","Battle"],elite:["💀","Elite"],shop:["🛒","Shop"],rest:["🔥","Rest"],event:["❓","Event"],boss:["🐲","BOSS"]};
function topbar(){
 const pct=Math.max(0,G.hp/G.maxhp*100);
 return `<div class="topbar">
  <span class="stat">${G.char.face} <b>${esc(G.char.n)}</b></span>
  <span class="stat">❤️ ${G.hp}/${G.maxhp} <span class="hpbar"><span class="hpfill" style="width:${pct}%"></span></span></span>
  <span class="stat">🪙 <b>${G.gold}</b> Gold</span>
  <span class="stat">🗺️ Floor <b>${G.floor+1}</b></span>
  <span class="stat">🃏 Deck <b>${G.deck.length}</b></span>
  <span class="stat" title="Same seed = same run. Share via ?seed=${esc(SEED)}">🌱 Seed <b>${esc(SEED)}</b></span>
  <span class="relicrow">${G.relics.map(r=>`<span class="relic" title="${esc(r.x)}">${r.n}</span>`).join("")}</span>
 </div>`;
}
function renderMenu(){
 G=null;B=null;
 app.innerHTML=`<h1 class="title">🔥 EMBERFALL 🔥</h1>
 <p class="subtitle">A roguelike deckbuilder — climb the burning spire, slay the Ember Dragon.</p>
 <div class="chars">${CHARS.map((c,i)=>`
  <div class="charcard" onclick="newRun(CHARS[${i}])">
   <div class="face">${c.face}</div><h2>${c.n}</h2>
   <p>❤️ ${c.hp} HP &nbsp; 🪙 ${c.gold} Gold</p><p class="mt">${c.desc}</p>
   <p class="mt"><button class="btn">Begin the Climb</button></p>
  </div>`).join("")}</div>
 <p class="center mt" style="opacity:.8">Seed: <b>${esc(SEED)}</b> (same seed = same run, share with ?seed=${esc(SEED)}) · Keys: 1-9/0 play card · E end turn · Enter confirm.<br>How to play: pick a path on the map → fight with cards (3 Energy per turn) → draft new cards, buy relics, rest at campfires → kill the Dragon on the top floor.</p>`;
}
function renderMap(msg){
 G.screen="map";
 const rows=G.map.map((row,i)=>{
  const avail=i===G.floor;
  return `<div class="maprow">${row.map((nd,j)=>{
   const [icon,label]=NODE_ICON[nd.type];
   return `<div class="node ${nd.type==="boss"?"boss":""} ${avail?"avail":""} ${nd.done||i<G.floor?"done":""}"
     ${avail?`onclick="enterNode(${i},${j})"`:""} title="${label}">${icon}<small>${label}</small></div>`;
  }).join("")}</div>`;
 }).reverse().join("");
 app.innerHTML=topbar()+`<div class="mapwrap">
  <h2 class="center" style="color:var(--gold)">🗺️ The Burning Spire — choose your path</h2>
  ${msg?`<p class="center mt" style="color:#a7e8b5">${esc(msg)}</p>`:""}
  ${rows}
  <p class="center" style="opacity:.75">Glowing nodes are reachable. Elites guard relics. The Dragon waits at the top.</p>
  <div class="decklist">${G.deck.map(k=>`<span class="mini">${CARDS[k].a} ${CARDS[k].n}</span>`).join("")}</div>
 </div>`;
}
function enterNode(i,j){
 const nd=G.map[i][j];nd.done=true;
 if(nd.type==="battle")startBattle(false,false);
 else if(nd.type==="elite")startBattle(true,false);
 else if(nd.type==="boss")startBattle(false,true);
 else if(nd.type==="shop")renderShop();
 else if(nd.type==="rest")renderRest();
 else if(nd.type==="event")renderEvent();
}
function advance(msg){G.floor++;if(G.hp<=0)return gameOver(false);renderMap(msg)}
/* ================= BATTLE ================= */
function startBattle(elite,boss){
 let key;
 if(boss)key="dragon";
 else if(elite)key=pick(["knight","golem","witch"]);
 else{const pool=["slime","cultist","goblin","skeleton","spider"];key=pick(pool)}
 const base=ENEMIES[key];
 const scale=1+G.floor*0.035;
 const hp=Math.round(base.hp*scale)+rnd(-3,5);
 B={key,name:base.n,sprite:base.s,hp,maxhp:hp,block:0,str:0,weak:0,vuln:0,poison:0,
    moves:base.moves,moveIdx:rnd(0,base.moves.length-1),elite,boss,
    drawPile:shuffle(G.deck),hand:[],discard:[],exhaust:[],
    energy:3,maxEnergy:3,pBlock:hasRelic("anchor")?8:0,pStr:hasRelic("whetstone")?1:0,
    pWeak:0,pVuln:0,pPoison:0,turn:1,played:0,over:false,log:[]};
 blog(`⚔️ ${B.name} appears! (HP ${B.hp})`,"sys");
 if(hasRelic("lantern")){B.energy+=1;blog("🏮 Lantern: +1 Energy this turn.","good")}
 drawCards(5+(hasRelic("feather")?1:0));
 renderBattle();
}
function blog(t,cls){B.log.push({t,cls:cls||""});if(B.log.length>60)B.log.shift()}
function drawCards(n){
 for(let i=0;i<n;i++){
  if(B.hand.length>=10){blog("Hand is full (10).","sys");break}
  if(!B.drawPile.length){
   if(!B.discard.length)break;
   B.drawPile=shuffle(B.discard);B.discard=[];blog("🔀 Shuffled discard into draw pile.","sys");
  }
  B.hand.push(B.drawPile.pop());
 }
}
function intentText(){
 const m=B.moves[B.moveIdx%B.moves.length];
 if(m.k==="atk"){let v=m.v+B.str;if(B.weak>0)v=Math.floor(v*0.75);return{txt:`⚔️ Attacks for ${v}${m.hits?" × "+m.hits:""}`,buff:false}}
 return{txt:"✨ "+(m.label||"Preparing something"),buff:true};
}
function badges(o,isPlayer){
 let h="";
 if(o.block>0)h+=`<span class="badge block">🛡️ ${o.block} Block</span>`;
 if(o.str>0)h+=`<span class="badge str">💪 ${o.str} Strength</span>`;
 if(o.weak>0)h+=`<span class="badge bad">🌀 ${o.weak} Weak</span>`;
 if(o.vuln>0)h+=`<span class="badge bad">🎯 ${o.vuln} Vulnerable</span>`;
 if(o.poison>0)h+=`<span class="badge bad">☠️ ${o.poison} Poison</span>`;
 return h||`<span class="badge" style="opacity:.5">—</span>`;
}
function cardHTML(k,idx,playable){
 const c=CARDS[k];
 return `<div class="card ${c.t} ${playable?"":"disabled"}" ${idx!==null?`onclick="playCard(${idx})"`:""}>
  <div class="cost">${c.c}</div>${idx!==null?`<div class="keyhint">${(idx+1)%10}</div>`:""}<div class="cname">${c.n}</div>
  <div class="ctype">${c.t}</div><div class="cart">${c.a}</div>
  <div class="ctext">${c.x}</div><div class="rarity r-${c.r}">◆ ${c.r.toUpperCase()} ◆</div></div>`;
}
function renderBattle(anim){
 const it=intentText();
 const pObj={block:B.pBlock,str:B.pStr,weak:B.pWeak,vuln:B.pVuln,poison:B.pPoison};
 app.innerHTML=topbar()+`
 <div class="battle">
  <div class="fighter">
   <div class="sprite" id="pSprite">${G.char.face}</div>
   <div class="nameplate">${esc(G.char.n)}</div>
   <div>❤️ ${G.hp}/${G.maxhp}</div><div class="badges">${badges(pObj,true)}</div>
  </div>
  <div style="font-size:34px;opacity:.7">⚔️</div>
  <div class="fighter">
   <div class="sprite" id="eSprite">${B.sprite}</div>
   <div class="nameplate">${B.name}${B.elite?" ⭐":""}${B.boss?" 👑":""}</div>
   <div class="intent ${it.buff?"buff":""}">${it.txt}</div>
   <div>❤️ ${Math.max(0,B.hp)}/${B.maxhp} <span class="hpbar"><span class="hpfill" style="width:${Math.max(0,B.hp/B.maxhp*100)}%"></span></span></div>
   <div class="badges">${badges(B,false)}</div>
  </div>
 </div>
 <div class="controls">
  <span class="energy"><span class="orb">●</span> Energy <b>${B.energy}</b>/${B.maxEnergy} &nbsp;·&nbsp; Turn ${B.turn}</span>
  <span class="pile">🂠 Draw ${B.drawPile.length} &nbsp; 🗑️ Discard ${B.discard.length} &nbsp; 🔥 Exhaust ${B.exhaust.length}</span>
  <button class="btn big" onclick="endTurn()" ${B.over?"disabled":""}>End Turn ▶</button>
 </div>
 <div class="hand">${B.hand.map((k,i)=>cardHTML(k,i,B.energy>=CARDS[k].c&&!B.over)).join("")||'<p style="opacity:.7">No cards in hand.</p>'}</div>
 <div class="log" id="log">${B.log.map(l=>`<div class="${l.cls}">${esc(l.t)}</div>`).join("")}</div>`;
 const lg=$("log");if(lg)lg.scrollTop=lg.scrollHeight;
 if(anim){const el=$(anim.id);if(el){el.classList.add(anim.cls);setTimeout(()=>el.classList.remove(anim.cls),380)}}
}
function floatText(txt,cls,x,y){
 const d=document.createElement("div");d.className="floatdmg "+(cls||"");d.textContent=txt;
 d.style.left=(x||innerWidth*0.68)+"px";d.style.top=(y||190)+"px";
 document.body.appendChild(d);setTimeout(()=>d.remove(),1000);
}
function damageEnemy(raw){
 let v=raw+B.pStr;
 if(B.vuln>0)v=Math.floor(v*1.5);
 const blocked=Math.min(B.block,v);B.block-=blocked;const dealt=v-blocked;B.hp-=dealt;
 blog(`You deal ${dealt} damage${blocked?` (${blocked} blocked)`:""}.`);
 floatText("-"+dealt,"");
 return dealt;
}
function damagePlayer(raw){
 let v=raw;
 if(B.pVuln>0)v=Math.floor(v*1.5);
 const blocked=Math.min(B.pBlock,v);B.pBlock-=blocked;const dealt=v-blocked;G.hp-=dealt;
 blog(`${B.name} deals ${dealt} damage to you${blocked?` (${blocked} blocked)`:""}.`,"hurt");
 floatText("-"+dealt,"",innerWidth*0.24,190);
 if(hasRelic("thorn")&&dealt>=0){B.hp-=3;blog("🌵 Thorns reflect 3 damage.","good")}
}
function playCard(i){
 if(B.over)return;
 const k=B.hand[i],c=CARDS[k];
 if(B.energy<c.c)return;
 B.energy-=c.c;B.hand.splice(i,1);B.played++;
 const f=c.fx;blog(`▶ You play ${c.n}.`,"sys");
 let anim=null;
 if(f.dmg||f.dmgBlock||f.dmgPerPlayed){
  anim={id:"eSprite",cls:"hit"};
  const base=f.dmgBlock?B.pBlock:(f.dmgPerPlayed?f.dmgPerPlayed*(B.played-1):f.dmg);
  const hits=f.hits||1;
  for(let h=0;h<hits;h++)damageEnemy(base);
 }
 if(f.block){B.pBlock+=f.block;blog(`🛡️ Gain ${f.block} Block.`,"good");floatText("+"+f.block+"🛡️","blk",innerWidth*0.24,190)}
 if(f.str){B.pStr+=f.str;blog(`💪 Gain ${f.str} Strength.`,"good")}
 if(f.weak){B.weak+=f.weak;blog(`🌀 Enemy gains ${f.weak} Weak.`)}
 if(f.vuln){B.vuln+=f.vuln;blog(`🎯 Enemy gains ${f.vuln} Vulnerable.`)}
 if(f.poison){const p=f.poison+(hasRelic("snakeoil")?1:0);B.poison+=p;blog(`☠️ Enemy gains ${p} Poison.`)}
 if(f.doublePoison){B.poison*=2;blog(`🧪 Poison doubled to ${B.poison}!`,"good")}
 if(f.heal){heal(f.heal);blog(`💚 Heal ${f.heal} HP.`,"good");floatText("+"+f.heal,"heal",innerWidth*0.24,190)}
 if(f.selfDmg){G.hp-=f.selfDmg;blog(`🩸 You lose ${f.selfDmg} HP.`,"hurt")}
 if(f.energy){B.energy+=f.energy;blog(`⚡ Gain ${f.energy} Energy.`,"good")}
 if(f.draw)drawCards(f.draw);
 if(f.exhaust)B.exhaust.push(k);else B.discard.push(k);
 if(G.hp<=0){B.over=true;renderBattle(anim);setTimeout(()=>gameOver(false),650);return}
 if(B.hp<=0){B.over=true;renderBattle(anim);setTimeout(winBattle,650);return}
 renderBattle(anim);
 const ps=$("pSprite");if(ps&&(f.dmg||f.dmgBlock)){ps.classList.add("atk");setTimeout(()=>ps.classList.remove("atk"),380)}
}
function endTurn(){
 if(B.over)return;
 B.discard.push(...B.hand);B.hand=[];
 /* enemy poison ticks */
 if(B.poison>0){B.hp-=B.poison;blog(`☠️ Poison deals ${B.poison} damage to ${B.name}.`,"good");B.poison=Math.max(0,B.poison-1);
  if(B.hp<=0){B.over=true;renderBattle({id:"eSprite",cls:"hit"});setTimeout(winBattle,650);return}}
 /* enemy acts */
 const m=B.moves[B.moveIdx%B.moves.length];B.moveIdx++;
 B.block=0;
 let anim={id:"pSprite",cls:"hit"};
 if(m.k==="atk"){const hits=m.hits||1;for(let h=0;h<hits;h++){let v=m.v+B.str;if(B.weak>0)v=Math.floor(v*0.75);damagePlayer(v)}}
 else if(m.k==="block"){B.block+=m.v;blog(`${B.name} gains ${m.v} Block.`);anim={id:"eSprite",cls:"atkL"}}
 else if(m.k==="buff"){B.str+=m.n;blog(`${B.name} gains ${m.n} Strength!`,"hurt");anim={id:"eSprite",cls:"atkL"}}
 else if(m.k==="debuff"){if(m.v==="weak")B.pWeak+=m.n;else B.pVuln+=m.n;blog(`${B.name} applies ${m.n} ${m.v==="weak"?"Weak":"Vulnerable"} to you.`,"hurt")}
 else if(m.k==="poison"){B.pPoison+=m.v;blog(`${B.name} poisons you (${m.v}).`,"hurt")}
 if(B.hp<=0){B.over=true;renderBattle(anim);setTimeout(winBattle,650);return}
 if(G.hp<=0){B.over=true;renderBattle(anim);setTimeout(()=>gameOver(false),650);return}
 /* new turn */
 B.turn++;B.played=0;B.energy=B.maxEnergy;B.pBlock=0;
 if(B.pPoison>0){G.hp-=B.pPoison;blog(`☠️ Poison deals ${B.pPoison} damage to you.`,"hurt");B.pPoison=Math.max(0,B.pPoison-1);
  if(G.hp<=0){B.over=true;renderBattle();setTimeout(()=>gameOver(false),650);return}}
 if(B.weak>0)B.weak--;if(B.vuln>0)B.vuln--;
 if(B.pWeak>0)B.pWeak--;if(B.pVuln>0)B.pVuln--;
 drawCards(5+(hasRelic("feather")?1:0));
 blog(`— Turn ${B.turn} —`,"sys");
 renderBattle(anim);
 const es=$("eSprite");if(es&&m.k==="atk"){es.classList.add("atkL");setTimeout(()=>es.classList.remove("atkL"),380)}
}
function winBattle(){
 G.kills++;
 let gold=B.boss?0:Math.round(rnd(14,26)*(B.elite?2.2:1)*(hasRelic("coinpurse")?1.3:1));
 G.gold+=gold;
 let relicMsg="";
 if(B.elite){const r=gainRelic();if(r)relicMsg=`<p>⭐ Elite slain! You claim the relic <b>${r.n}</b> — ${r.x}</p>`}
 if(hasRelic("bloodvial"))heal(4);
 if(B.boss){gameOver(true);return}
 const n=hasRelic("dice")?4:3;
 const offers=shuffle(REWARD_POOL).slice(0,n);
 app.innerHTML=topbar()+`<div class="panel"><h2>🏆 Victory!</h2>
  <p>${B.name} is defeated. You gain <b style="color:var(--gold)">🪙 ${gold} Gold</b>.${hasRelic("bloodvial")?" 🧴 Blood Vial heals 4 HP.":""}</p>
  ${relicMsg}<p class="mt">Choose a card to add to your deck:</p>
  <div class="choices">${offers.map(k=>`<div onclick="takeCard('${k}')">${cardHTML(k,null,true)}</div>`).join("")}</div>
  <button class="btn ghost" onclick="advance('You skip the card and climb on.')">Skip card</button></div>`;
}
function takeCard(k){G.deck.push(k);advance("Added "+CARDS[k].n+" to your deck.")}
/* ================= SHOP / REST / EVENT ================= */
let shopStock=null;
function renderShop(){
 if(!shopStock){
  shopStock={cards:shuffle(REWARD_POOL).slice(0,3).map(k=>({k,price:CARDS[k].r==="rare"?rnd(95,130):CARDS[k].r==="uncommon"?rnd(55,80):rnd(35,55),sold:false})),
             relic:pick(RELICS.filter(r=>!hasRelic(r.id)))||null,relicPrice:rnd(120,160),relicSold:false,
             healPrice:40,healSold:false,removePrice:60,removeSold:false};
 }
 const s=shopStock;
 app.innerHTML=topbar()+`<div class="panel"><h2>🛒 The Ember Market</h2>
 <p>"Fine wares for a doomed climber!" &nbsp; You have <b style="color:var(--gold)">🪙 ${G.gold}</b></p>
 <div class="shopgrid">${s.cards.map((it,i)=>`<div class="shopitem">
   <div style="${it.sold?"opacity:.3":""}">${cardHTML(it.k,null,true)}</div>
   <div class="price">🪙 ${it.price}</div>
   <button class="btn" ${it.sold||G.gold<it.price?"disabled":""} onclick="buyCard(${i})">${it.sold?"Sold":"Buy"}</button></div>`).join("")}
  ${s.relic?`<div class="shopitem"><div style="font-size:64px;padding:26px 10px;${s.relicSold?"opacity:.3":""}">${s.relic.n.split(" ")[0]}</div>
   <div>${s.relic.n}</div><p style="font-size:13px;max-width:170px">${s.relic.x}</p>
   <div class="price">🪙 ${s.relicPrice}</div>
   <button class="btn" ${s.relicSold||G.gold<s.relicPrice?"disabled":""} onclick="buyRelic()">${s.relicSold?"Sold":"Buy"}</button></div>`:""}
 </div>
 <p>
  <button class="btn" ${s.healSold||G.gold<s.healPrice?"disabled":""} onclick="buyHeal()">💚 Heal 20 HP — 🪙 ${s.healPrice}</button>
  <button class="btn" ${s.removeSold||G.gold<s.removePrice||G.deck.length<=5?"disabled":""} onclick="buyRemove()">✂️ Remove a random basic card — 🪙 ${s.removePrice}</button>
 </p>
 <p class="mt"><button class="btn big" onclick="shopStock=null;advance('You leave the market.')">Leave Shop ▶</button></p></div>`;
}
function buyCard(i){const it=shopStock.cards[i];if(G.gold<it.price||it.sold)return;G.gold-=it.price;it.sold=true;G.deck.push(it.k);renderShop()}
function buyRelic(){const s=shopStock;if(G.gold<s.relicPrice||s.relicSold)return;G.gold-=s.relicPrice;s.relicSold=true;G.relics.push(s.relic);if(s.relic.id==="heart"){G.maxhp+=12;heal(12)}renderShop()}
function buyHeal(){const s=shopStock;if(G.gold<s.healPrice||s.healSold)return;G.gold-=s.healPrice;s.healSold=true;heal(20);renderShop()}
function buyRemove(){const s=shopStock;if(G.gold<s.removePrice||s.removeSold)return;
 const idxs=G.deck.map((k,i)=>["strike","defend"].includes(k)?i:-1).filter(i=>i>=0);
 const idx=idxs.length?pick(idxs):rnd(0,G.deck.length-1);
 G.deck.splice(idx,1);G.gold-=s.removePrice;s.removeSold=true;renderShop()}
function renderRest(){
 const healAmt=Math.round(G.maxhp*0.3);
 app.innerHTML=topbar()+`<div class="panel"><h2>🔥 Campfire</h2>
 <p style="font-size:64px">🏕️</p><p>The fire crackles. The spire can wait a moment.</p>
 <div class="choices">
  <button class="btn big" onclick="heal(${healAmt});advance('You rest and recover ${healAmt} HP.')">💤 Rest — heal ${healAmt} HP</button>
  <button class="btn big" onclick="restCard()">🃏 Meditate — gain a random card</button>
  <button class="btn big" onclick="restGold()">🔨 Forage — gain 45 Gold</button>
 </div></div>`;
}
function restCard(){const c=pick(REWARD_POOL);G.deck.push(c);advance("Meditation reveals: "+CARDS[c].n)}
function restGold(){G.gold+=45;advance("You forage and sell scraps. +45 Gold.")}
let curEvent=null;
function renderEvent(result){
 if(!curEvent)curEvent=pick(EVENTS);
 const ev=curEvent;
 app.innerHTML=topbar()+`<div class="panel"><h2>❓ ${ev.title}</h2>
 <p style="font-size:17px">${ev.text}</p>
 ${result?`<p class="mt" style="color:#a7e8b5;font-size:17px">${esc(result)}</p>
   <p class="mt"><button class="btn big" onclick="curEvent=null;advance('')">Continue ▶</button></p>`
 :`<div class="choices" style="flex-direction:column;align-items:center">
   ${ev.opts.map((o,i)=>`<button class="btn big" ${o.can&&!o.can(G)?"disabled":""} onclick="chooseEvent(${i})">${o.label}</button>`).join("")}
  </div>`}</div>`;
}
function chooseEvent(i){
 const msg=curEvent.opts[i].fx(G);
 if(G.hp<=0){curEvent=null;gameOver(false);return}
 renderEvent(msg);
}
function gameOver(won){
 app.innerHTML=`<h1 class="title">${won?"👑 VICTORY 👑":"💀 YOU DIED 💀"}</h1>
 <div class="panel" style="max-width:640px;margin:20px auto">
  <p style="font-size:70px">${won?"🐲🏆":G.char.face}</p>
  <p style="font-size:18px">${won
    ?"The Ember Dragon crashes into the ash. Dawn breaks over a free spire — and it is yours, "+esc(G.char.n)+"."
    :"The spire claims another climber. "+esc(G.char.n)+" falls on floor "+(G.floor+1)+", but embers remember."}</p>
  <p class="mt">⚔️ Enemies slain: <b>${G.kills}</b> &nbsp; 🗺️ Floors climbed: <b>${G.floor+1}</b> &nbsp;
     🃏 Final deck: <b>${G.deck.length} cards</b> &nbsp; 🏺 Relics: <b>${G.relics.length}</b> &nbsp; 🪙 Gold: <b>${G.gold}</b></p>
  <div class="decklist">${G.deck.map(k=>`<span class="mini">${CARDS[k].a} ${CARDS[k].n}</span>`).join("")}</div>
  <p class="mt"><button class="btn big" onclick="renderMenu()">🔄 Play Again</button></p>
 </div>`;
}

/* ================= KEYBOARD ================= */
document.addEventListener("keydown",e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 const tag=(e.target&&e.target.tagName)||"";
 if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT")return;
 const inBattle=!!document.querySelector(".hand")&&B&&!B.over;
 if(/^[0-9]$/.test(e.key)){
  const idx=e.key==="0"?9:parseInt(e.key,10)-1;
  if(inBattle){if(idx<B.hand.length){e.preventDefault();playCard(idx)}return}
  const items=document.querySelectorAll(".charcard,.node.avail,.choices>div,.choices>button:not(:disabled)");
  if(items[idx]){e.preventDefault();items[idx].click()}
  return;
 }
 if(e.key==="e"||e.key==="E"){if(inBattle){e.preventDefault();endTurn()}return}
 if(e.key==="Enter"){
  e.preventDefault();
  if(inBattle){endTurn();return}
  const btn=document.querySelector(".btn.big:not(:disabled)")||document.querySelector(".node.avail");
  if(btn)btn.click();
 }
});
fitStage();
renderMenu();
if(_params.get("autostart")==="1"){newRun(CHARS[0]);enterNode(0,0)}

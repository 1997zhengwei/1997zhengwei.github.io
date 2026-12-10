/* ONE TOWN, ONE MASTER - Data tables
   All player-visible strings are English. */
(function (global) {
  'use strict';

  // ---- Weapons: 15 unique looks, counter styles, sounds and ultimates ----
  var WEAPONS = [
    { id:'wood',      name:'Wooden Sword',       glyph:'sword',    color:0xb98a54, accent:0xe8d3a0, len:1.05, kind:'slash',   sfx:'sword',   ult:'Wood Storm',       desc:'A plain blade. Fast and honest.' },
    { id:'longsword', name:'Long Sword',         glyph:'sword',    color:0xd8e2ea, accent:0x7fd4ff, len:1.30, kind:'flurry',  sfx:'sword',   ult:'Azure Cut',        desc:'Sharp steel sings through the air.' },
    { id:'saber',     name:'Great Saber',        glyph:'saber',    color:0xb44a3a, accent:0xffb35c, len:1.20, kind:'heavy',   sfx:'heavy',   ult:'Mountain Split',   desc:'One blow breaks the guard.' },
    { id:'spear',     name:'Long Spear',         glyph:'spear',    color:0xc9a06a, accent:0xffe08a, len:1.70, kind:'thrust',  sfx:'spear',   ult:'Thousand Thrusts', desc:'Reaches before the enemy does.' },
    { id:'staff',     name:'Demon Staff',        glyph:'staff',    color:0x8a5a3a, accent:0xffd36a, len:1.45, kind:'multi',   sfx:'staff',   ult:'Wheel of Dharma',  desc:'Three strikes in one breath.' },
    { id:'hammer',    name:'Sky Hammer',         glyph:'hammer',   color:0x6b7280, accent:0xffcf4d, len:1.15, kind:'smash',   sfx:'hammer',  ult:'Skyfall',          desc:'The ground remembers every hit.' },
    { id:'fan',       name:'Folding Fan',        glyph:'fan',      color:0xf2e6d0, accent:0xe05a7a, len:0.65, kind:'flurry',  sfx:'fan',     ult:'Petal Gale',       desc:'A flurry disguised as a dance.' },
    { id:'rod',       name:'Fishing Rod',        glyph:'rod',      color:0xa87c50, accent:0x8fe3d0, len:1.90, kind:'thrust',  sfx:'rod',     ult:'Dragon Hook',      desc:'The catch always fights back.' },
    { id:'dogstick',  name:"Beggar's Staff",     glyph:'staff',    color:0x7a5c3a, accent:0xffcf8a, len:1.25, kind:'multi',   sfx:'staff',   ult:"Beggar's Waltz",   desc:'Old, scarred, surprisingly quick.' },
    { id:'abacus',    name:'Abacus',             glyph:'abacus',   color:0x8b4a2b, accent:0xffd76a, len:0.60, kind:'flurry',  sfx:'abacus',  ult:'Perfect Balance',  desc:'Every bead counts. Loudly.' },
    { id:'scallion',  name:'Giant Scallion',     glyph:'scallion', color:0x9fd45a, accent:0xe8ffb0, len:0.85, kind:'multi',   sfx:'scallion',ult:'Green Terror',     desc:'It smells like victory.' },
    { id:'bench',     name:'Wooden Bench',       glyph:'bench',    color:0x9a6a3c, accent:0xffc27a, len:1.10, kind:'heavy',   sfx:'bench',   ult:'Sit Down',         desc:'A chair. Also a verdict.' },
    { id:'teapot',    name:'Tea Kettle',         glyph:'teapot',   color:0x4a8f7a, accent:0xffe6a0, len:0.70, kind:'thrust',  sfx:'teapot',  ult:'Boiling Point',    desc:'Steel-hot tea, no cup.' },
    { id:'broom',     name:'Straw Broom',        glyph:'broom',    color:0xc8a45c, accent:0xfff0b0, len:1.35, kind:'multi',   sfx:'broom',   ult:'Clean Sweep',      desc:'Sweeps floors and fighters.' },
    { id:'star',      name:'Flying Immortal',    glyph:'sword',    color:0xfff0a8, accent:0x9ad8ff, len:1.45, kind:'flurry',  sfx:'sword',   ult:'Starfall',         desc:'A blade that returns to its master.' },
    {"id":"kite","name":"Swallow Kite","glyph":"kite","color":1416344,"accent":16765028,"len":1.4,"kind":"glide","sfx":"fan","ult":"Tailwind","desc":"A paper swallow with a streaming tail."},
    {"id":"spool","name":"Ribbon Reel","glyph":"spool","color":15024745,"accent":5424823,"len":1.0,"kind":"whirl","sfx":"rod","ult":"Silk Spiral","desc":"Three silk ribbons chase a lacquered wheel."},
    {"id":"bell","name":"Bronze Chime","glyph":"bell","color":13145155,"accent":3573119,"len":1.05,"kind":"peal","sfx":"bell","ult":"Last Toll","desc":"A bronze bell with a jade clapper."},
    {"id":"brush","name":"Ink Brush","glyph":"brush","color":9520415,"accent":16761943,"len":1.65,"kind":"sweep","sfx":"broom","ult":"Ink Wash","desc":"A bamboo brush dipped in midnight ink."},
    {"id":"parasol","name":"Peony Parasol","glyph":"parasol","color":15223136,"accent":16765556,"len":1.18,"kind":"spin","sfx":"fan","ult":"Peony Wheel","desc":"A crimson canopy with gilded bamboo ribs."},
    {"id":"lotus","name":"Lotus Lantern","glyph":"lotus","color":15755679,"accent":16762442,"len":1.15,"kind":"bloom","sfx":"teapot","ult":"Lantern Bloom","desc":"A golden flame cradled in pink lotus petals."}
  ];

  // ---- Attack pattern library: every move has a readable windup ----
  // windup: telegraph time before the strike lands (the dodge window ends here)
  // strike: active hit frames; recovery: the punish window for COUNTER
  var PATTERNS = {
    slash:   { name:'Slash',         windup:0.62, strike:0.14, recovery:0.62, dmg:9,  tell:0xe5483c, arc:1 },
    chop:    { name:'Chop',          windup:0.78, strike:0.15, recovery:0.70, dmg:12, tell:0xe5483c, arc:1 },
    heavy:   { name:'Heavy Blow',    windup:1.05, strike:0.18, recovery:0.85, dmg:16, tell:0xff8a3c, arc:1 },
    thrust:  { name:'Thrust',        windup:0.55, strike:0.12, recovery:0.50, dmg:8,  tell:0xe5483c, arc:0 },
    sweep:   { name:'Sweep',         windup:0.72, strike:0.18, recovery:0.66, dmg:10, tell:0xe5483c, arc:2 },
    feint:   { name:'Feint',         windup:0.70, strike:0.14, recovery:0.58, dmg:10, tell:0xffcf4d, arc:1, feint:true },
    delay:   { name:'Delayed Cut',   windup:1.15, strike:0.16, recovery:0.58, dmg:12, tell:0xff8a3c, arc:1, delay:true },
    combo2:  { name:'Double Turn',   windup:0.60, strike:0.13, recovery:0.34, dmg:8,  tell:0xe5483c, arc:1, combo:2 },
    combo3:  { name:'Triple Rain',   windup:0.55, strike:0.12, recovery:0.30, dmg:7,  tell:0xe5483c, arc:1, combo:3 },
    master:  { name:'Master Stroke', windup:0.52, strike:0.13, recovery:0.42, dmg:14, tell:0xffcf4d, arc:1, feint:true, combo:2 }
  };

  // ---- Masters. tier: normal | elite | hidden | grand ----
  // skin/hair numeric so the 3D actor builder can tint materials directly.
  var MASTERS = [
    { id:'swordsman',  name:'Village Swordsman',   tier:'normal', zone:'market',   weapon:'longsword', hp:3, dmg:9,  moves:['slash','thrust'],            robe:0x3f6fa8, skin:0xf0c9a0, hair:0x2b2b33, body:'lean',   quote:'Every village has one.' },
    { id:'monk',       name:'Temple Monk',         tier:'normal', zone:'temple',   weapon:'staff',     hp:3, dmg:9,  moves:['sweep','chop'],              robe:0xd98a4a, skin:0xe0b48a, hair:0x1f1f24, body:'stocky', quote:'The bowl is empty. So is my mind.' },
    { id:'saber',      name:'Street Saber',        tier:'normal', zone:'arena',    weapon:'saber',     hp:3, dmg:10, moves:['chop','slash'],              robe:0x8c3b32, skin:0xd8a878, hair:0x1c1c1c, body:'wide',   quote:'Step aside, or get stepped over.' },
    { id:'veggie',     name:'Vegetable Aunt',      tier:'hidden', zone:'market',   weapon:'scallion',  hp:4, dmg:9,  moves:['sweep','combo2'],           robe:0x4e9b6a, skin:0xe8bd8a, hair:0x3a2a1a, body:'round',  hidden:true, quote:'Fresh greens! Also, prepare to die.' },
    { id:'waiter',     name:'Tea House Waiter',    tier:'normal', zone:'teahouse', weapon:'teapot',    hp:2, dmg:8,  moves:['thrust','slash'],            robe:0x6f9fc4, skin:0xf0c89a, hair:0x2a2018, body:'slim',   quote:'Tea for one, coming right up — on your head.' },
    { id:'blacksmith', name:'Iron Smith',          tier:'elite',  zone:'smith',    weapon:'hammer',    hp:4, dmg:14, moves:['heavy','chop'],             robe:0x5a5f66, skin:0xc98f60, hair:0x1a1a1a, body:'huge',   quote:'Everything yields to iron. Even you.' },
    { id:'butcher',    name:'Pig Butcher',         tier:'elite',  zone:'market',   weapon:'saber',     hp:4, dmg:13, moves:['chop','combo2'],            robe:0xd05a4a, skin:0xd8a070, hair:0x222222, body:'huge',   quote:'I have chopped bigger things than you.' },
    { id:'drunk',      name:'Drunk Fist Master',   tier:'hidden', zone:'tavern',   weapon:'fan',       hp:5, dmg:12, moves:['feint','sweep','combo2'],   robe:0x9a6cc4, skin:0xdca878, hair:0x2a1a18, body:'round',  hidden:true, quote:'I am not drunk. The world is.' },
    { id:'beggar',     name:'Old Beggar',          tier:'hidden', zone:'bridge',   weapon:'dogstick',  hp:5, dmg:11, moves:['feint','delay','sweep'],   robe:0x7a6a52, skin:0xc89870, hair:0xdddddd, body:'thin',   hidden:true, quote:'Spare a coin? Or spare a move.' },
    { id:'scallion',   name:'Scallion Seller',     tier:'hidden', zone:'market',   weapon:'scallion',  hp:4, dmg:10, moves:['combo3','slash'],          robe:0x7fb85c, skin:0xeac08c, hair:0x332a1a, body:'lean',   hidden:true, quote:'Buy one. Or get sliced by one.' },
    { id:'benchboy',   name:'Bench Kid',           tier:'hidden', zone:'arena',    weapon:'bench',     hp:4, dmg:11, moves:['heavy','sweep'],           robe:0xe0a54a, skin:0xf0c898, hair:0x1a1a1a, body:'small',  hidden:true, quote:'Sit down. Permanently.' },
    { id:'abacusman',  name:'Abacus Accountant',   tier:'elite',  zone:'market',   weapon:'abacus',    hp:4, dmg:11, moves:['combo3','feint'],          robe:0x4a6a8a, skin:0xe6bd90, hair:0x222222, body:'slim',   quote:'Let us settle the account.' },
    { id:'sweeper',    name:'Old Street Sweeper',  tier:'hidden', zone:'street',   weapon:'broom',     hp:5, dmg:10, moves:['delay','sweep','combo2'], robe:0x8a8a6a, skin:0xd0a078, hair:0xcccccc, body:'thin',   hidden:true, quote:'A clean street is a quiet street.' },
    { id:'fisher',     name:'Old River Fisher',    tier:'elite',  zone:'dock',     weapon:'rod',       hp:4, dmg:12, moves:['thrust','delay'],          robe:0x4d8296, skin:0xc89870, hair:0xdddddd, body:'lean',   quote:'I have hooked bigger fish.' },
    { id:'teahost',    name:'Tea House Owner',     tier:'elite',  zone:'teahouse', weapon:'fan',       hp:4, dmg:11, moves:['feint','combo2'],          robe:0x3f7f6a, skin:0xe8bd8a, hair:0x2a2018, body:'lean',   quote:'Tea is war by other means.' },
    { id:'carry',      name:'Market Porter',       tier:'normal', zone:'market',   weapon:'bench',     hp:3, dmg:9,  moves:['chop','sweep'],           robe:0x9a7a52, skin:0xd8a878, hair:0x222222, body:'wide',   quote:'Mind the load. And your head.' },
    { id:'scribe',     name:'Temple Scribe',       tier:'normal', zone:'temple',   weapon:'abacus',    hp:3, dmg:8,  moves:['thrust','combo2'],        robe:0xd8d0b0, skin:0xe8c29a, hair:0x222222, body:'slim',   quote:'The ledger never lies.' },
    { id:'boatman',    name:'Bridge Boatman',      tier:'normal', zone:'bridge',   weapon:'rod',       hp:3, dmg:9,  moves:['thrust','sweep'],          robe:0x5a8a9a, skin:0xc89870, hair:0x2a2a2a, body:'lean',   quote:'Cross the bridge. If you can.' },
    { id:'guard',      name:'Arena Guard',         tier:'elite',  zone:'arena',    weapon:'spear',     hp:5, dmg:13, moves:['thrust','combo2','delay'], robe:0x9a4a3a, skin:0xd8a878, hair:0x1a1a1a, body:'wide',   quote:'No one leaves the ring untested.' },
    { id:'abbot',      name:'Ancient Abbot',       tier:'grand',  zone:'temple',   weapon:'staff',     hp:6, dmg:15, moves:['delay','feint','combo3'], robe:0xc8823c, skin:0xe0b48a, hair:0xeeeeee, body:'wide',   quote:'You have come far. Come closer.' },
    { id:'champion',   name:'Arena Champion',      tier:'grand',  zone:'arena',    weapon:'star',      hp:7, dmg:16, moves:['master','delay','combo3'], robe:0xb03a3a, skin:0xd8a878, hair:0x1a1a1a, body:'wide', quote:'Twenty wins. No losses. Your turn.' },
    { id:'nameless',   name:'Nameless Sword',      tier:'grand',  zone:'street',   weapon:'star',      hp:8, dmg:17, moves:['master','feint','combo3','delay'], robe:0x2f3f5f, skin:0xe8c29a, hair:0x111111, body:'lean', quote:'Draw. That is all.' },
    {"id":"kitemaster","name":"Swallow Maker","tier":"normal","zone":"kite","weapon":"kite","hp":3,"moves":["sweep","slash"],"robe":1416344,"skin":15711373,"hair":3418672,"body":"slim","quote":"The wind has already picked a side.","home":[-4,2]},
    {"id":"spoolmaster","name":"Silk Spinner","tier":"normal","zone":"kite","weapon":"spool","hp":3,"moves":["combo2","thrust"],"robe":15024745,"skin":15711373,"hair":3418672,"body":"round","quote":"Try untangling this.","home":[4,-2]},
    {"id":"bellmaster","name":"Bell Keeper","tier":"elite","zone":"bell","weapon":"bell","hp":4,"moves":["heavy","chop"],"robe":13145155,"skin":15711373,"hair":3418672,"body":"wide","quote":"One more note before sundown.","home":[-5,1]},
    {"id":"brushmaster","name":"Ink Painter","tier":"normal","zone":"bell","weapon":"brush","hp":3,"moves":["sweep","thrust"],"robe":9520415,"skin":15711373,"hair":3418672,"body":"thin","quote":"Hold still for the last stroke.","home":[5,1]},
    {"id":"parasolmaster","name":"Parasol Dancer","tier":"elite","zone":"fair","weapon":"parasol","hp":4,"moves":["feint","sweep"],"robe":15223136,"skin":15711373,"hair":3418672,"body":"slim","quote":"Rain or shine, I dance.","home":[4,2]},
    {"id":"lotusmaster","name":"Wick Tender","tier":"normal","zone":"fair","weapon":"lotus","hp":3,"moves":["slash","delay"],"robe":15755679,"skin":15711373,"hair":3418672,"body":"stocky","quote":"Keep an eye on the flame.","home":[-4,-2]}
  ];

  var ZONES = [
    { id:'market',   name:'Old Market',     x:0,    z:6,    r:14, color:0xd8c9a8, label:'MARKET' },
    { id:'teahouse', name:'Tea House',      x:-16,  z:-4,   r:11, color:0xc8d8c0, label:'TEA HOUSE' },
    { id:'tavern',   name:'Wine Shop',      x:17,   z:-2,   r:10, color:0xd8b8a0, label:'WINE SHOP' },
    { id:'smith',    name:'Iron Smith',    x:16,   z:15,   r:9,  color:0xb8bcc0, label:'SMITHY' },
    { id:'dock',     name:'River Dock',    x:-2,   z:27,   r:12, color:0xa8c8d8, label:'RIVER DOCK' },
    { id:'bamboo',   name:'Bamboo Grove',  x:-24,  z:22,   r:13, color:0xa8c8a0, label:'BAMBOO' },
    { id:'temple',   name:'Ancient Temple',x:-20,  z:-22,  r:12, color:0xd8c8a8, label:'TEMPLE' },
    { id:'arena',    name:'Central Ring',  x:4,    z:-14,  r:11, color:0xd8c0b0, label:'ARENA' },
    { id:'bridge',   name:'Stone Bridge',  x:-10,  z:14,   r:8,  color:0xc8c8c8, label:'BRIDGE' },
    { id:'street',   name:'Stone Lane',    x:8,    z:24,   r:10, color:0xd8d0bc, label:'LANE' },
    {"id":"kite","name":"Kite Terrace","x":-44,"z":-3,"r":10,"color":15255439,"label":"KITE TERRACE"},
    {"id":"bell","name":"Bell Court","x":0,"z":-45,"r":10,"color":15255439,"label":"BELL COURT"},
    {"id":"fair","name":"Lantern Fair","x":43,"z":-3,"r":10,"color":15255439,"label":"LANTERN FAIR"}
  ];

  var COMBO_WORDS = ['NICE','GREAT','MASTER','UNTOUCHABLE','LEGENDARY'];

  global.GAME_DATA = {
    WEAPONS: WEAPONS,
    PATTERNS: PATTERNS,
    MASTERS: MASTERS,
    ZONES: ZONES,
    COMBO_WORDS: COMBO_WORDS,
    weapon: function (id) { return WEAPONS.filter(function (w) { return w.id === id; })[0] || WEAPONS[0]; },
    pattern: function (id) { return PATTERNS[id] || PATTERNS.slash; },
    zoneById: function (id) { return ZONES.filter(function (z) { return z.id === id; })[0] || ZONES[0]; }
  };
})(window);

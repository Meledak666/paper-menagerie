// THE PAPER MENAGERIE — card catalogue: four origami families, 30 creatures,
// 10 fold-spells and 3 legendaries. Every card is an original name, an
// original paper animal and a rule the engine in engine.js implements.
"use strict";

const FAMILIES = {
  crane:  { name: "Crane",  suit: "▲", color: "#1d6fb8", soft: "#dceefb", role: "Swift strikers" },
  fox:    { name: "Fox",    suit: "◆", color: "#c73e1d", soft: "#fbe3da", role: "Bold attackers" },
  turtle: { name: "Turtle", suit: "⬢", color: "#1e7a4f", soft: "#dcf2e4", role: "Patient guards" },
  moth:   { name: "Moth",   suit: "●", color: "#5b3a9e", soft: "#e8defa", role: "Strange tricks" },
};

// kw keywords: swift (attacks at once), guard (hero is safe behind it),
// bloom N (heal your hero), thorn (reflect 1), echo (draw a card),
// unfold (death folds into a 2/1 Paper Crane), pierce (excess hits hero),
// mend N (heal your other creatures), ink (gain 1 ink next turn).
const CREATURES = [
  // id, name, family, cost, atk, hp, art, keywords, flavour
  ["c01","Pond Skimmer Crane","crane",1,2,1,"crane",["swift"],"It lands before the ripple does."],
  ["c02","Letterwing Sparrow","crane",1,1,2,"bird",["echo"],"Every fold remembers an address."],
  ["c03","Dawn Patrol Heron","crane",2,3,2,"heron",[],"First light, first strike."],
  ["c04","Kite-Dancer Ibis","crane",2,2,3,"bird",["swift"],"The string is only a suggestion."],
  ["c05","Storm Ledger Albatross","crane",4,4,4,"heron",["echo"],"It counts every wave it crosses."],
  ["c06","Thousand-Crane Herald","crane",5,5,4,"crane",["swift","echo"],"One wish, folded a thousand ways."],
  ["c07","Summit Roc of Washi","crane",7,7,6,"roc",["pierce"],"Its shadow is a weather report."],
  ["f01","Ember-Tail Kit","fox",1,2,1,"fox",[],"Born from the corner of a love letter."],
  ["f02","Shrine Gate Fox","fox",2,3,2,"fox",["thorn"],"Trespassers get folded."],
  ["f03","Nine-Crease Vixen","fox",3,4,3,"fox",["swift"],"Count the tails. Count again."],
  ["f04","Lantern-Thief Fox","fox",3,3,4,"fox",["ink"],"It steals light and leaves ink."],
  ["f05","Wildfire Origami Wolf","fox",5,6,4,"wolf",["pierce"],"Paper burns fastest when it runs."],
  ["f06","The Vermillion Matriarch","fox",6,6,6,"fox",["thorn","echo"],"Every shrine path bends toward her."],
  ["t01","Pebbleback Hatchling","turtle",1,1,3,"turtle",["guard"],"Small shell, enormous opinion."],
  ["t02","Moss-Garden Tortoise","turtle",2,1,5,"turtle",["guard","bloom2"],"It carries the garden with it."],
  ["t03","Riverstone Snapper","turtle",3,3,5,"turtle",["guard"],"The river negotiates. It does not."],
  ["t04","Teahouse Guardian","turtle",4,2,7,"turtle",["guard","mend2"],"Tea is served. Nobody leaves early."],
  ["t05","Boulderback Elder","turtle",6,4,9,"turtle",["guard","thorn"],"Mountains ask it for directions."],
  ["t06","The Island That Walks","turtle",8,6,11,"turtle",["guard","bloom4"],"Sailors map it. Then it moves."],
  ["m01","Dustwing Moth","moth",1,1,1,"moth",["unfold"],"Death is just another fold."],
  ["m02","Moon-Reader Moth","moth",2,2,2,"moth",["echo"],"It reads by eating the light."],
  ["m03","Velvet Hour Moth","moth",3,3,3,"moth",["unfold","ink"],"Dusk, delivered on schedule."],
  ["m04","Mirror-Dust Butterfly","moth",4,4,3,"moth",["swift","unfold"],"You are chasing your own reflection."],
  ["m05","The Pale Cartographer","moth",5,4,6,"moth",["echo","mend2"],"It maps rooms that do not exist yet."],
  ["m06","Eclipse Moth Sovereign","moth",7,6,7,"moth",["unfold","thorn"],"When it opens its wings, noon apologises."],
  ["x01","Frog of the First Rain","turtle",2,2,3,"frog",["bloom2"],"Every pond applauds at once."],
  ["x02","Paper Dragon Pup","fox",4,5,3,"dragon",["swift"],"It has not learned to be careful."],
  ["x03","Koi of Two Rivers","crane",3,3,4,"koi",["mend2"],"Upstream is a state of mind."],
  ["x04","Inkwell Octopus","moth",4,3,5,"octopus",["ink","echo"],"Eight arms, all of them writing."],
  ["x05","The Unfinished Dragon","fox",8,9,7,"dragon",["pierce","thorn"],"One fold from legend. One fold from ruin."],
];

const SPELLS = [
  // id, name, family, cost, kind, amount, text
  ["s01","Scissor Gust","crane",2,"damage",3,"Deal 3 damage to a creature."],
  ["s02","Mountain Crease","fox",1,"buff",2,"Give a creature +2/+0."],
  ["s03","Valley Crease","turtle",1,"shield",3,"Give a creature +0/+3."],
  ["s04","Fresh Sheet","moth",2,"draw",2,"Draw 2 cards."],
  ["s05","Rain of Paper Cranes","crane",4,"rain",2,"Deal 2 damage to every enemy creature."],
  ["s06","Unfolding","moth",3,"transform",0,"Turn a creature into a 1/1 Blank Sheet."],
  ["s07","Golden Repair","turtle",3,"healhero",6,"Heal your hero for 6."],
  ["s08","Double Fold","fox",3,"copybuff",0,"A creature gains +2/+2 and Swift."],
  ["s09","Ink Flood","moth",0,"ink",2,"Gain 2 ink this turn."],
  ["s10","The Final Cut","fox",5,"destroy",0,"Destroy a creature. Its fold is final."],
];

const LEGENDARIES = [
  ["L1","SENBAZURU","crane",6,7,7,"roc",["swift","echo","bloom4"],"Wish of a Thousand Wings — the wish itself, airborne."],
  ["L2","ORIHIME","fox",6,6,8,"fox",["guard","thorn","mend2"],"Matriarch of the Red Gate — none pass uninvited."],
  ["L3","GENBU","turtle",7,5,12,"turtle",["guard","bloom4","unfold"],"Of the Walking Island — an island that chose a side."],
];

const CARD_BY_ID = {};
for (const [id,name,fam,cost,atk,hp,art,kw,flavour] of CREATURES.concat(LEGENDARIES)) {
  CARD_BY_ID[id] = { id, name, fam, cost, atk, hp, art, kw, flavour, type: "creature" };
}
for (const [id,name,fam,cost,kind,amount,text] of SPELLS) {
  CARD_BY_ID[id] = { id, name, fam, cost, kind, amount, text, type: "spell", art: "spell", kw: [] };
}

const KEYWORD_TEXT = {
  swift: "SWIFT — attacks the turn it is folded.",
  guard: "GUARD — your hero cannot be attacked while it stands.",
  thorn: "THORN — attackers take 1 damage back.",
  echo: "ECHO — draw a card when folded.",
  unfold: "UNFOLD — on death, folds into a 2/1 Paper Crane.",
  pierce: "PIERCE — excess damage strikes the hero.",
  ink: "INK — gain 1 extra ink next turn.",
  bloom2: "BLOOM — heal your hero for 2.",
  bloom4: "BLOOM — heal your hero for 4.",
  mend2: "MEND — heal your other creatures for 2.",
};

const LANES = [
  { id: "garden", name: "GARDEN", glyph: "❀", hint: "Valley folds love the garden" },
  { id: "river",  name: "RIVER",  glyph: "≈", hint: "The current carries swift things" },
  { id: "summit", name: "SUMMIT", glyph: "▲", hint: "Mountain folds crown the summit" },
];

const OPPONENTS = [
  { name: "Madame Crease", title: "Depth I · Keeper of Sharp Edges", hp: 25, art: "fox",
    taunt: "Mind the edges, darling. They mind you.",
    deck: ["f01","m01","t01","c01","f02","f02","m02","x01","c03","c03","f03","t03","s01","s02","m03","c04","x03","f04","s04","t02","c05","x02","f05","s08","m04","t04"] },
  { name: "Baron Blankpage", title: "Depth II · He Who Erases", hp: 29, art: "moth",
    taunt: "Everything you fold, I can unfold.",
    deck: ["m01","m02","c02","t01","m03","m03","s06","x04","m04","t03","s01","c05","m05","s05","f03","x02","t04","s10","c06","m06","f05","s04","x03","t05","s08","c04"] },
  { name: "THE UNFOLDER", title: "Depth III · End of Every Crease", hp: 35, art: "dragon",
    taunt: "Paper remembers being a tree. I remember everything.",
    deck: ["f02","c03","m02","t03","x02","f03","s01","m04","c05","f05","t05","s05","m06","c06","x05","s10","s08","t04","f06","c07","m05","x04","s06","f04","t06","s01"] },
];

function playerDeckIds() {
  return ["c01","c01","f01","t01","m01","c02","f02","t02","x01","c03","m02",
          "f03","x03","t03","s01","s02","s03","c04","m03","s04","x04","f04",
          "t04","c05","s07","m04","s09","x02"];
}

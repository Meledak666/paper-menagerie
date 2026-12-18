// THE PAPER MENAGERIE — duel engine. Pure rules, no DOM: heroes, ink,
// three lanes, the rotating Mountain/Valley crease, keywords and spells.
// The AI in ai.js and the table in main.js both drive this same engine,
// so a simulated duel and a played duel obey identical laws.
"use strict";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uidCounter = 1;

class Duel {
  constructor(opts) {
    this.rng = mulberry32(opts.seed || 1);
    this.depth = opts.depth || 0;
    this.difficulty = opts.difficulty || "sharp";
    this.turn = 1;
    this.active = "player";
    this.over = null; // "player" | "enemy"
    this.log = [];
    this.stats = { played: 0, damageDealt: 0, creaturesLost: 0, spellsCast: 0 };
    const foe = OPPONENTS[Math.min(this.depth, OPPONENTS.length - 1)];
    const bonus = this.difficulty === "master" ? 4 : this.difficulty === "gentle" ? -3 : 0;
    this.player = this.makeSide("You, the Folder", opts.playerHp || 20, opts.playerDeck);
    this.enemy = this.makeSide(foe.name, foe.hp + bonus + Math.max(0, this.depth - 2) * 3, foe.deck);
    this.enemy.title = foe.title;
    this.enemy.taunt = foe.taunt;
    this.enemy.art = foe.art;
    for (let i = 0; i < 4; i++) this.draw(this.player);
    for (let i = 0; i < 5; i++) this.draw(this.enemy);
    this.startTurn("player", true);
  }

  makeSide(name, hp, deckIds) {
    const deck = deckIds.map((id) => ({ uid: uidCounter++, cardId: id }));
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return {
      name, hp, maxHp: hp, deck, hand: [], ink: 0, inkMax: 0, inkBonus: 0,
      board: [null, null, null], fatigue: 0,
    };
  }

  side(who) { return who === "player" ? this.player : this.enemy; }
  foeOf(who) { return who === "player" ? this.enemy : this.player; }
  cardOf(inst) { return CARD_BY_ID[inst.cardId]; }

  // The crease rotates every full round: one lane is a Mountain fold
  // (+2 attack), the next a Valley fold (+2 health), the third rests.
  creaseFor(lane, turn) {
    const t = (turn === undefined ? this.turn : turn) - 1;
    if (lane === t % 3) return "mountain";
    if (lane === (t + 1) % 3) return "valley";
    return "rest";
  }

  effectiveAtk(creature, lane) {
    return creature.atk + (this.creaseFor(lane) === "mountain" ? 2 : 0);
  }
  effectiveMaxHp(creature, lane) {
    return creature.maxHp + (this.creaseFor(lane) === "valley" ? 2 : 0);
  }

  draw(side) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      side.hp -= side.fatigue;
      this.note(`${side.name} reaches for a blank page and takes ${side.fatigue}.`);
      this.checkOver();
      return null;
    }
    const inst = side.deck.pop();
    if (side.hand.length < 8) side.hand.push(inst);
    return inst;
  }

  note(text) {
    this.log.push(text);
    if (this.log.length > 40) this.log.shift();
  }

  startTurn(who, first) {
    const side = this.side(who);
    this.active = who;
    side.inkMax = Math.min(10, side.inkMax + 1);
    side.ink = side.inkMax + side.inkBonus;
    side.inkBonus = 0;
    for (const c of side.board) if (c) c.ready = true;
    if (!first) this.draw(side);
    if (who === "player" && !first) this.turn += 1;
    this.checkOver();
  }

  endTurn() {
    if (this.over) return;
    if (this.active === "player") this.startTurn("enemy");
    else this.startTurn("player");
  }

  canAfford(who, inst) { return this.cardOf(inst).cost <= this.side(who).ink; }

  playCreature(who, handIndex, lane) {
    const side = this.side(who);
    const inst = side.hand[handIndex];
    if (!inst || side.board[lane]) return { ok: false, why: "That lane is taken." };
    const card = this.cardOf(inst);
    if (card.type !== "creature") return { ok: false, why: "That is a spell." };
    if (card.cost > side.ink) return { ok: false, why: "Not enough ink." };
    side.ink -= card.cost;
    side.hand.splice(handIndex, 1);
    const creature = {
      uid: inst.uid, cardId: inst.cardId, atk: card.atk, hp: card.hp,
      maxHp: card.hp, ready: card.kw.includes("swift"), justFolded: true,
      kw: card.kw.slice(),
    };
    side.board[lane] = creature;
    if (who === "player") this.stats.played += 1;
    this.note(`${side.name} folds ${card.name} into the ${LANES[lane].name}.`);
    this.applyOnPlay(who, creature, lane);
    this.checkOver();
    return { ok: true, creature };
  }

  applyOnPlay(who, creature, lane) {
    const side = this.side(who);
    for (const kw of creature.kw) {
      if (kw === "echo") this.draw(side);
      else if (kw === "ink") side.inkBonus += 1;
      else if (kw.startsWith("bloom")) {
        const n = Number(kw.slice(5));
        side.hp = Math.min(side.maxHp, side.hp + n);
      } else if (kw === "mend2") {
        side.board.forEach((c, i) => {
          if (c && i !== lane) c.hp = Math.min(this.effectiveMaxHp(c, i), c.hp + 2);
        });
      }
    }
  }

  // Spell targets: {lane, who} for a creature, {hero: who}, or null.
  castSpell(who, handIndex, target) {
    const side = this.side(who);
    const foe = this.foeOf(who);
    const inst = side.hand[handIndex];
    if (!inst) return { ok: false, why: "No such card." };
    const card = this.cardOf(inst);
    if (card.type !== "spell") return { ok: false, why: "That is a creature." };
    if (card.cost > side.ink) return { ok: false, why: "Not enough ink." };
    const targetCreature = target && target.lane !== undefined
      ? this.side(target.who).board[target.lane] : null;
    const needsCreature = ["damage", "buff", "shield", "transform", "copybuff", "destroy"].includes(card.kind);
    if (needsCreature && !targetCreature) return { ok: false, why: "Choose a creature." };
    side.ink -= card.cost;
    side.hand.splice(handIndex, 1);
    if (who === "player") this.stats.spellsCast += 1;
    this.note(`${side.name} casts ${card.name}.`);
    const events = [];
    if (card.kind === "damage") events.push(...this.hurtCreature(target.who, target.lane, card.amount));
    else if (card.kind === "buff") targetCreature.atk += card.amount;
    else if (card.kind === "shield") { targetCreature.maxHp += card.amount; targetCreature.hp += card.amount; }
    else if (card.kind === "copybuff") {
      targetCreature.atk += 2; targetCreature.maxHp += 2; targetCreature.hp += 2;
      targetCreature.ready = true;
      if (!targetCreature.kw.includes("swift")) targetCreature.kw.push("swift");
    } else if (card.kind === "draw") { for (let i = 0; i < card.amount; i++) this.draw(side); }
    else if (card.kind === "rain") {
      for (let lane = 0; lane < 3; lane++) {
        if (foe.board[lane]) events.push(...this.hurtCreature(who === "player" ? "enemy" : "player", lane, card.amount));
      }
    } else if (card.kind === "transform") {
      const owner = this.side(target.who);
      owner.board[target.lane] = {
        uid: targetCreature.uid, cardId: "blank", atk: 1, hp: 1, maxHp: 1,
        ready: false, justFolded: true, kw: [],
      };
      CARD_BY_ID.blank = CARD_BY_ID.blank || {
        id: "blank", name: "Blank Sheet", fam: "moth", cost: 0, atk: 1, hp: 1,
        art: "blank", kw: [], flavour: "It used to be something.", type: "creature",
      };
    } else if (card.kind === "healhero") side.hp = Math.min(side.maxHp, side.hp + card.amount);
    else if (card.kind === "ink") side.ink += card.amount;
    else if (card.kind === "destroy") events.push(...this.hurtCreature(target.who, target.lane, 99));
    this.checkOver();
    return { ok: true, events };
  }

  legalAttacks(who, lane) {
    const side = this.side(who);
    const foe = this.foeOf(who);
    const attacker = side.board[lane];
    if (!attacker || !attacker.ready || this.over) return [];
    const out = [];
    if (foe.board[lane]) out.push({ kind: "creature", lane });
    const guardUp = foe.board.some((c) => c && c.kw.includes("guard"));
    if (!foe.board[lane] && !guardUp) out.push({ kind: "hero" });
    if (foe.board[lane] && !guardUp && attacker.kw.includes("swift") && attacker.justFolded) {
      // A swift creature may still choose the open hero beside its lane rival
      // only when the lane is empty; the rule above already covers that.
    }
    return out;
  }

  attack(who, lane, target) {
    const side = this.side(who);
    const foeWho = who === "player" ? "enemy" : "player";
    const foe = this.foeOf(who);
    const attacker = side.board[lane];
    const legal = this.legalAttacks(who, lane);
    if (!legal.some((t) => t.kind === target.kind)) return { ok: false, why: "That attack is not legal." };
    const power = this.effectiveAtk(attacker, lane);
    attacker.ready = false;
    attacker.justFolded = false;
    const events = [];
    if (target.kind === "hero") {
      foe.hp -= power;
      if (who === "player") this.stats.damageDealt += power;
      this.note(`${this.cardOf(attacker).name} strikes ${foe.name} for ${power}.`);
      events.push({ type: "heroHit", who: foeWho, amount: power });
    } else {
      const defender = foe.board[lane];
      const counter = this.effectiveAtk(defender, lane);
      this.note(`${this.cardOf(attacker).name} duels ${this.cardOf(defender).name} in the ${LANES[lane].name}.`);
      events.push(...this.hurtCreature(foeWho, lane, power, attacker.kw.includes("pierce") ? who : null));
      if (side.board[lane] === attacker) {
        events.push(...this.hurtCreature(who, lane, counter));
        if (defender.kw.includes("thorn") && side.board[lane] === attacker) {
          events.push(...this.hurtCreature(who, lane, 1));
        }
      }
    }
    this.checkOver();
    return { ok: true, events };
  }

  hurtCreature(who, lane, amount, pierceFrom) {
    const side = this.side(who);
    const creature = side.board[lane];
    if (!creature || amount <= 0) return [];
    const events = [{ type: "creatureHit", who, lane, amount }];
    creature.hp -= amount;
    if (creature.hp <= 0) {
      const excess = -creature.hp;
      side.board[lane] = null;
      if (who === "player") this.stats.creaturesLost += 1;
      this.note(`${this.cardOf(creature).name} unfolds into scrap.`);
      events.push({ type: "death", who, lane, cardId: creature.cardId });
      if (pierceFrom && excess > 0) {
        side.hp -= excess;
        events.push({ type: "heroHit", who, amount: excess });
      }
      if (creature.kw.includes("unfold")) {
        side.board[lane] = {
          uid: uidCounter++, cardId: "craneToken", atk: 2, hp: 1, maxHp: 1,
          ready: false, justFolded: true, kw: ["swift"],
        };
        CARD_BY_ID.craneToken = CARD_BY_ID.craneToken || {
          id: "craneToken", name: "Paper Crane", fam: "crane", cost: 0, atk: 2,
          hp: 1, art: "crane", kw: ["swift"], flavour: "Folded from a fallen friend.",
          type: "creature",
        };
        events.push({ type: "unfold", who, lane });
      }
    }
    this.checkOver();
    return events;
  }

  checkOver() {
    if (this.over) return;
    if (this.enemy.hp <= 0) this.over = "player";
    else if (this.player.hp <= 0) this.over = "enemy";
  }

  intentText() {
    // A readable promise of the enemy's next turn, computed from its hand:
    // the strongest play it can afford and any lethal it can see.
    const foe = this.enemy;
    const nextInk = Math.min(10, foe.inkMax + 1) + foe.inkBonus;
    const affordable = foe.hand
      .map((inst) => this.cardOf(inst))
      .filter((c) => c.cost <= nextInk)
      .sort((a, b) => (b.atk || b.amount || 0) - (a.atk || a.amount || 0));
    const boardPower = foe.board.reduce(
      (sum, c, lane) => sum + (c && !this.player.board[lane] ? this.effectiveAtk(c, lane) : 0), 0);
    if (boardPower >= this.player.hp && boardPower > 0) return "⚠ LETHAL next turn — block a lane or heal!";
    if (affordable.length === 0) return "Intent: holding ink, watching your folds.";
    const top = affordable[0];
    return top.type === "creature"
      ? `Intent: fold ${top.name} (${top.cost} ink, ${top.atk}/${top.hp}) next turn.`
      : `Intent: cast ${top.name} (${top.cost} ink) next turn.`;
  }
}

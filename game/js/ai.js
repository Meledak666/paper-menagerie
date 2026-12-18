// THE PAPER MENAGERIE — opponent brain. The rival reads the same board
// the player sees: it hunts lethal first, trades up where the crease
// favours it, guards its hero when behind, and never wastes a spell.
// Difficulty changes how far ahead it looks, never the rules it obeys.
"use strict";

function creatureValue(duel, who, lane) {
  const c = duel.side(who).board[lane];
  if (!c) return 0;
  let v = duel.effectiveAtk(c, lane) * 1.4 + Math.min(c.hp, duel.effectiveMaxHp(c, lane));
  if (c.kw.includes("guard")) v += 2.2;
  if (c.kw.includes("unfold")) v += 1.6;
  if (c.kw.includes("thorn")) v += 1.1;
  if (c.kw.includes("pierce")) v += 1.2;
  return v;
}

function laneScoreForPlay(duel, who, card, lane) {
  const foe = duel.foeOf(who);
  const rival = foe.board[lane];
  let score = card.atk * 1.3 + card.hp - card.cost * 0.4;
  if (duel.creaseFor(lane) === "mountain") score += card.atk >= 3 ? 2.4 : 1.2;
  if (duel.creaseFor(lane) === "valley") score += 1.4;
  if (!rival) score += 2.6;                       // open lane = hero damage
  else if (card.atk + (duel.creaseFor(lane) === "mountain" ? 2 : 0) >= rival.hp) score += 2.0;
  else score -= 1.0;
  if (card.kw.includes("guard") && duel.side(who).hp <= 10) score += 2.5;
  if (card.kw.includes("swift") && !rival) score += 1.8;
  return score;
}

// Returns a list of actions for the enemy turn. main.js animates them
// one by one; the headless simulation applies them instantly.
function planEnemyTurn(duel) {
  const actions = [];
  const who = "enemy";
  const side = duel.enemy;
  const sharp = duel.difficulty !== "gentle";

  // 1. Cast removal / buffs that change a trade this turn.
  for (let guard = 0; guard < 8 && !duel.over; guard++) {
    let acted = false;
    for (let i = 0; i < side.hand.length; i++) {
      const card = duel.cardOf(side.hand[i]);
      if (card.type !== "spell" || card.cost > side.ink) continue;
      if (card.kind === "rain") {
        const targets = duel.player.board.filter((c) => c && c.hp <= card.amount).length;
        if (targets >= 2 || (sharp && duel.player.board.filter(Boolean).length >= 3)) {
          actions.push({ type: "spell", hand: i, target: null });
          duel.castSpell(who, i, null); acted = true; break;
        }
      } else if (card.kind === "damage" || card.kind === "destroy" || card.kind === "transform") {
        let bestLane = -1, bestVal = card.kind === "damage" ? 3.4 : 5.2;
        duel.player.board.forEach((c, lane) => {
          if (!c) return;
          const kills = card.kind !== "damage" || c.hp <= card.amount;
          const v = creatureValue(duel, "player", lane);
          if (kills && v > bestVal) { bestVal = v; bestLane = lane; }
        });
        if (bestLane >= 0) {
          actions.push({ type: "spell", hand: i, target: { who: "player", lane: bestLane } });
          duel.castSpell(who, i, { who: "player", lane: bestLane }); acted = true; break;
        }
      } else if (card.kind === "healhero" && side.hp <= 8) {
        actions.push({ type: "spell", hand: i, target: null });
        duel.castSpell(who, i, null); acted = true; break;
      } else if (card.kind === "ink" || card.kind === "draw") {
        actions.push({ type: "spell", hand: i, target: null });
        duel.castSpell(who, i, null); acted = true; break;
      } else if (card.kind === "buff" || card.kind === "copybuff" || card.kind === "shield") {
        let bestLane = -1, bestVal = 0;
        side.board.forEach((c, lane) => {
          if (!c) return;
          const v = creatureValue(duel, who, lane) + (c.ready ? 2 : 0);
          if (v > bestVal) { bestVal = v; bestLane = lane; }
        });
        if (bestLane >= 0 && (card.kind !== "shield" || side.board[bestLane].hp <= 3)) {
          actions.push({ type: "spell", hand: i, target: { who, lane: bestLane } });
          duel.castSpell(who, i, { who, lane: bestLane }); acted = true; break;
        }
      }
    }
    if (!acted) break;
  }

  // 2. Fold creatures, best lane first, while ink lasts.
  for (let guard = 0; guard < 6 && !duel.over; guard++) {
    let best = null;
    side.hand.forEach((inst, i) => {
      const card = duel.cardOf(inst);
      if (card.type !== "creature" || card.cost > side.ink) return;
      for (let lane = 0; lane < 3; lane++) {
        if (side.board[lane]) continue;
        const score = laneScoreForPlay(duel, who, card, lane) + (sharp ? 0 : duel.rng() * 2);
        if (!best || score > best.score) best = { i, lane, score };
      }
    });
    if (!best) break;
    actions.push({ type: "play", hand: best.i, lane: best.lane });
    duel.playCreature(who, best.i, best.lane);
  }

  // 3. Attack: lethal first, then favourable trades, then the hero.
  for (let lane = 0; lane < 3 && !duel.over; lane++) {
    const legal = duel.legalAttacks(who, lane);
    if (legal.length === 0) continue;
    const attacker = side.board[lane];
    const power = duel.effectiveAtk(attacker, lane);
    const rival = duel.player.board[lane];
    let choice = legal[0];
    if (legal.some((t) => t.kind === "hero")) {
      choice = { kind: "hero" };
      if (rival && sharp && power >= rival.hp && creatureValue(duel, "player", lane) > power + 3) {
        choice = { kind: "creature", lane };
      }
    } else if (rival && sharp) {
      const kills = power >= rival.hp;
      const dies = duel.effectiveAtk(rival, lane) >= attacker.hp;
      const myVal = creatureValue(duel, who, lane);
      const foeVal = creatureValue(duel, "player", lane);
      if (!kills && dies && foeVal < myVal - 1 && duel.difficulty === "master") continue;
      if (!kills && dies && side.hp > 12 && foeVal < 4) continue;
    }
    actions.push({ type: "attack", lane, target: choice });
    duel.attack(who, lane, choice);
  }
  return actions;
}

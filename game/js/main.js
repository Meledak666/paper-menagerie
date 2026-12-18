// THE PAPER MENAGERIE — table, screens and input. Renders the duel the
// engine owns, animates folds and lunges, stages the four screenshots
// from real game states, and keeps a three-depth run between duels.
"use strict";

const app = document.getElementById("app");
const fx = document.getElementById("fx");
document.getElementById("backdrop").innerHTML = backdropSvg();

const G = {
  screen: "title", difficulty: "sharp", mode: "run", seed: 20261218,
  depth: 0, playerHp: 20, deck: playerDeckIds(), duel: null,
  selectedHand: -1, selectedLane: -1, busy: false, overlay: null,
  runStats: { damage: 0, played: 0, spells: 0, turns: 0 },
  rewardChoices: [], message: "",
};

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
function saveBest() {
  try {
    const prev = JSON.parse(localStorage.getItem("paper-menagerie") || "{}");
    const best = Math.max(prev.bestDepth || 0, G.depth + (G.screen === "win" ? 1 : 0));
    localStorage.setItem("paper-menagerie", JSON.stringify({ bestDepth: best, wins: (prev.wins || 0) + (G.screen === "win" ? 1 : 0) }));
  } catch (e) { /* private mode: the game simply forgets */ }
}
function bestLine() {
  try {
    const prev = JSON.parse(localStorage.getItem("paper-menagerie") || "{}");
    if (prev.bestDepth) return `Best run: Depth ${prev.bestDepth} · Crowns won: ${prev.wins || 0}`;
  } catch (e) { /* ignore */ }
  return "Three depths. One sheet of paper. No second chances.";
}
function toast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2100);
}

// ---------- card rendering ----------
function keywordLine(card) {
  if (card.type === "spell") return esc(card.text);
  const words = card.kw.map((kw) => KEYWORD_TEXT[kw] ? KEYWORD_TEXT[kw].split(" — ")[0] : kw.toUpperCase());
  return words.length ? `<b>${words.join(" · ")}</b>` : "A steady fold. No tricks, all heart.";
}
function cardHtml(card, opts) {
  opts = opts || {};
  const fam = FAMILIES[card.fam];
  const atk = opts.atk !== undefined ? opts.atk : card.atk;
  const hp = opts.hp !== undefined ? opts.hp : card.hp;
  const stats = card.type === "creature"
    ? `<div class="stats"><div class="atk" title="Attack">${atk}</div><div class="hp ${opts.hurt ? "hurt-hp" : ""}" title="Health">${hp}</div></div>` : "";
  return `<div class="card ${card.type === "spell" ? "spell" : ""} ${card.id[0] === "L" ? "legendary" : ""} ${opts.cls || ""}"
    style="--fam:${fam.color};--soft:${fam.soft};${opts.style || ""}" ${opts.attrs || ""}
    title="${esc(card.name)} — ${esc(keywordLine(card).replace(/<[^>]+>/g, ""))}">
    <div class="cost" title="Ink cost">${card.cost}</div>
    <div class="suit" title="${fam.name} family">${fam.suit}</div>
    <div class="cname">${esc(card.name)}</div>
    <div class="artbox">${origamiSvg(card.art, fam.color)}</div>
    <div class="ctext">${keywordLine(card)}</div>
    <div class="flavour">${esc(card.flavour || fam.role)}</div>
    ${stats}${opts.extra || ""}</div>`;
}
function creatureHtml(duel, who, lane) {
  const c = duel.side(who).board[lane];
  if (!c) return `<div class="empty">${LANES[lane].glyph}</div>`;
  const card = duel.cardOf(c);
  const ready = who === "player" && c.ready && duel.active === "player" && !duel.over;
  const cls = ["creature", "small", ready ? "ready" : "", who === "player" && !c.ready ? "sleeping" : "",
    G.selectedLane === lane && who === "player" ? "selected" : ""].join(" ");
  return cardHtml(card, {
    cls, atk: duel.effectiveAtk(c, lane), hp: c.hp,
    hurt: c.hp < duel.effectiveMaxHp(c, lane),
    attrs: `data-action="creature" data-who="${who}" data-lane="${lane}"`,
    extra: ready ? `<div class="ready-tag">READY</div>` : "",
  });
}

// ---------- screens ----------
function renderTitle() {
  const picks = LEGENDARIES.map((l) => cardHtml(CARD_BY_ID[l[0]], { cls: "small" })).join("");
  const diffs = [["gentle", "GENTLE"], ["sharp", "SHARP"], ["master", "MASTER"]]
    .map(([id, label]) => `<button class="diff-btn ${G.difficulty === id ? "on" : ""}" data-action="difficulty" data-id="${id}">${label}</button>`).join("");
  app.innerHTML = `<div class="title-wrap">
    <div class="game-logo"><div class="the">THE</div><h1>PAPER<br>MENAGERIE</h1>
      <div class="sub">— Duel of the Folding Court —</div></div>
    <div class="title-cards">${picks}</div>
    <div class="title-menu">
      <button class="btn" data-action="start" data-mode="run">▶ &nbsp;BEGIN THE RUN</button>
      <button class="btn secondary" data-action="start" data-mode="quick">QUICK DUEL</button>
      <button class="btn secondary" data-action="start" data-mode="daily">DAILY FOLD</button>
      <button class="btn gold" data-action="overlay" data-id="help">HOW TO PLAY</button>
      <button class="btn gold" data-action="overlay" data-id="codex">CODEX · 43 CARDS</button>
    </div>
    <div class="diff-row">${diffs}</div>
    <div class="title-note">${esc(bestLine())} &nbsp;·&nbsp; Mountain lane +2 ATK · Valley lane +2 HP · the crease rotates every round</div>
  </div>${overlayHtml()}`;
}

function renderDraft() {
  const cards = LEGENDARIES.map((l) =>
    cardHtml(CARD_BY_ID[l[0]], { attrs: `data-action="draft" data-id="${l[0]}"` })).join("");
  app.innerHTML = `<div class="center-wrap">
    <div class="big-title">CHOOSE YOUR LEGEND</div>
    <div class="subtitle">One legendary joins your deck for the whole run. Choose the fold you trust.</div>
    <div class="pick-row">${cards}</div>
    <div class="subtitle">Depth I awaits: Madame Crease, Keeper of Sharp Edges · 25 life</div>
  </div>`;
}

function heroBar(duel, who) {
  const side = duel.side(who);
  const isEnemy = who === "enemy";
  const art = isEnemy ? (side.art || "fox") : "crane";
  const color = isEnemy ? "#c73e1d" : "#1d6fb8";
  const pips = "●".repeat(Math.max(0, side.ink)) + "○".repeat(Math.max(0, side.inkMax - side.ink));
  const right = isEnemy
    ? `<div class="intent ${duel.intentText().includes("LETHAL") ? "danger" : ""}">${esc(duel.intentText())}</div>
       <div class="enemy-hand">${side.hand.map(() => `<div class="card back"><div class="back-glyph">✿</div></div>`).join("")}</div>`
    : `<div class="ink-box">INK ${side.ink}/${side.inkMax} <span class="pips">${pips}</span></div>
       <div class="turn-banner">ROUND ${duel.turn} · DEPTH ${["I", "II", "III", "IV", "V"][Math.min(G.depth, 4)]}</div>`;
  return `<div class="hero-bar">
    <div class="hero-plate" data-action="hero" data-who="${who}" title="${esc(side.name)}">
      <div class="portrait">${origamiSvg(art, color)}</div>
      <div><div class="hero-name">${esc(side.name)}</div>
      <div class="hero-title">${esc(isEnemy ? side.title : "Folder of the Menagerie · deck " + side.deck.length)}</div></div>
      <div class="life">${side.hp}<small>LIFE</small></div>
    </div>${right}</div>`;
}

function renderBattle() {
  const duel = G.duel;
  const lanes = LANES.map((lane, i) => {
    const crease = duel.creaseFor(i);
    const tag = crease === "mountain" ? "▲ MOUNTAIN FOLD · +2 ATK"
      : crease === "valley" ? "▼ VALLEY FOLD · +2 HP" : "— resting fold —";
    const selCard = G.selectedHand >= 0 ? duel.cardOf(duel.player.hand[G.selectedHand]) : null;
    const enemyTargetable = (G.selectedLane === i && duel.enemy.board[i]) ||
      (selCard && selCard.type === "spell" && duel.enemy.board[i]);
    const playerTargetable = selCard && selCard.type === "spell" && duel.player.board[i];
    const playTargetable = selCard && selCard.type === "creature" && !duel.player.board[i];
    return `<div class="lane ${crease}">
      <div class="slot ${enemyTargetable ? "targetable" : ""}" data-action="slot" data-who="enemy" data-lane="${i}">${creatureHtml(duel, "enemy", i)}</div>
      <div class="lane-head">${lane.glyph} ${lane.name} <span class="crease-tag">${tag}</span></div>
      <div class="vs-line">— ⚔ —</div>
      <div class="slot ${playTargetable || playerTargetable ? "targetable" : ""}" data-action="slot" data-who="player" data-lane="${i}">${creatureHtml(duel, "player", i)}</div>
    </div>`;
  }).join("");
  const hand = duel.player.hand.map((inst, i) => {
    const card = duel.cardOf(inst);
    const playable = duel.active === "player" && !G.busy && card.cost <= duel.player.ink;
    const rot = (i - (duel.player.hand.length - 1) / 2) * 3.2;
    return cardHtml(card, {
      cls: `small deal-in ${playable ? "playable" : "unplayable"} ${G.selectedHand === i ? "selected" : ""}`,
      style: `transform:rotate(${rot}deg);animation-delay:${i * 0.06}s`,
      attrs: `data-action="hand" data-index="${i}"`,
      extra: `<div class="key-hint">${i + 1}</div>`,
    });
  }).join("");
  const log = duel.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join("");
  app.innerHTML = `<div class="battle">
    ${heroBar(duel, "enemy")}
    <div class="board">${lanes}</div>
    ${heroBar(duel, "player")}
    <div class="hand-row">
      <div class="hand">${hand || `<div class="subtitle">Your hand is empty — end the turn and draw.</div>`}</div>
      <div class="side-panel">
        <div class="log-box">${log}</div>
        <button class="btn end-btn" data-action="end-turn" ${G.busy || duel.over ? "disabled" : ""}>END TURN ⏎</button>
        <div style="display:flex;gap:8px">
          <button class="btn secondary" style="flex:1" data-action="overlay" data-id="help">HELP</button>
          <button class="btn secondary" style="flex:1" data-action="overlay" data-id="codex">CODEX</button>
          <button class="btn secondary" style="flex:1" data-action="mute">${Sound.muted ? "🔇" : "🔊"}</button>
        </div>
      </div>
    </div>
  </div>${overlayHtml()}`;
}

function statsPlate() {
  const s = G.runStats;
  return `<div class="paper stats-plate">
    Depths conquered <b>${Math.min(G.depth + (G.screen === "win" ? 1 : 0), 3)} / 3</b> ·
    Damage dealt <b>${s.damage}</b> · Creatures folded <b>${s.played}</b><br>
    Spells cast <b>${s.spells}</b> · Rounds fought <b>${s.turns}</b> ·
    Life remaining <b>${Math.max(0, G.playerHp)}</b></div>`;
}
function renderReward() {
  const cards = G.rewardChoices.map((id) =>
    cardHtml(CARD_BY_ID[id], { attrs: `data-action="reward" data-id="${id}"` })).join("");
  app.innerHTML = `<div class="center-wrap">
    <div class="big-title">THE COURT BOWS TO YOU</div>
    <div class="subtitle">${esc(G.message)} You mend 4 life. Draft one card into your deck:</div>
    <div class="pick-row">${cards}</div>${statsPlate()}
  </div>`;
}
function renderEnd(won) {
  const legend = cardHtml(CARD_BY_ID[G.deck.find((id) => id[0] === "L") || "L1"], { cls: "small" });
  app.innerHTML = `<div class="center-wrap">
    <div class="big-title ${won ? "" : "loss"}">${won ? "THE MENAGERIE<br>IS YOURS" : "THE PAPER<br>TAKES YOU"}</div>
    <div class="subtitle">${won
      ? "The Unfolder unfolds at last. A thousand cranes rise over the folding court."
      : esc(G.message || "Your last crease gives way. The menagerie folds you into its archive.")}</div>
    <div class="title-cards">${legend}</div>
    ${statsPlate()}
    <div class="title-menu">
      ${won ? `<button class="btn gold" data-action="endless">▶ &nbsp;ENDLESS DEPTHS</button>` : ""}
      <button class="btn" data-action="start" data-mode="run">↻ &nbsp;NEW RUN</button>
      <button class="btn secondary" data-action="title">TITLE</button>
    </div>
  </div>`;
}

function overlayHtml() {
  if (!G.overlay) return "";
  if (G.overlay === "help") {
    return `<div class="overlay" data-action="close-overlay"><div class="paper sheet">
      <h2>How to fold a victory</h2>
      <p>You are the Folder. Across three lanes — <b>Garden, River, Summit</b> — your origami
      creatures duel the court's. Reduce the rival hero's <b>life</b> to zero before yours runs out.
      Win three depths to crown the run; your life and drafted cards carry between duels.</p>
      <ul>
        <li><b>Ink</b> pays for cards and grows by 1 each round (max 10). Click a hand card, then a glowing lane.</li>
        <li><b>The crease rotates:</b> each round one lane is a <b>Mountain fold (+2 attack)</b>,
        the next a <b>Valley fold (+2 health)</b>. Plan plays around next round's fold.</li>
        <li><b>Combat:</b> click a READY creature, then its lane rival — or the enemy hero when the lane is open.
        A <b>GUARD</b> creature shields its hero. Creatures rest the turn they are folded, unless <b>SWIFT</b>.</li>
        <li><b>Read the intent:</b> the rival's next play is announced at the top. Counter it before it lands.</li>
        <li><b>Keywords:</b> ${Object.values(KEYWORD_TEXT).join(" ")}</li>
        <li><b>Keys:</b> 1–8 hand card · Q/W/E lane · Space end turn · H help · M mute.</li>
      </ul>
      <button class="btn" data-action="close-overlay">BACK TO THE TABLE</button></div></div>`;
  }
  const fams = Object.values(FAMILIES).map((f) =>
    `<span style="color:${f.color}">${f.suit} ${f.name} — ${f.role}</span>`).join("");
  const grid = Object.values(CARD_BY_ID)
    .filter((c) => c.id !== "blank" && c.id !== "craneToken")
    .map((c) => cardHtml(c, { cls: "small" })).join("");
  return `<div class="overlay" data-action="close-overlay"><div class="paper sheet">
    <h2>The Codex — every fold in the menagerie</h2>
    <div class="fam-legend">${fams}</div>
    <p>30 creatures, 10 fold-spells, 3 legendaries. Families are told apart by colour <i>and</i> suit shape.</p>
    <div class="codex-grid">${grid}</div>
    <p style="margin-top:14px"><button class="btn" data-action="close-overlay">CLOSE CODEX</button></p>
  </div></div>`;
}

function render() {
  if (G.screen === "title") renderTitle();
  else if (G.screen === "draft") renderDraft();
  else if (G.screen === "battle") renderBattle();
  else if (G.screen === "reward") renderReward();
  else if (G.screen === "win") renderEnd(true);
  else if (G.screen === "loss") renderEnd(false);
}

// ---------- fx ----------
function burst(x, y, colors, n) {
  for (let i = 0; i < (n || 14); i++) {
    const s = document.createElement("div");
    s.className = "spark";
    s.style.left = x + "px"; s.style.top = y + "px";
    s.style.background = colors[i % colors.length];
    s.style.setProperty("--dx", (Math.random() * 220 - 110) + "px");
    s.style.setProperty("--dy", (Math.random() * 200 - 130) + "px");
    fx.appendChild(s);
    setTimeout(() => s.remove(), 750);
  }
}
function damageNumber(x, y, text, heal) {
  const el = document.createElement("div");
  el.className = "dmg-num" + (heal ? " heal" : "");
  el.textContent = text;
  el.style.left = x + "px"; el.style.top = y + "px";
  fx.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}
function confettiRain() {
  const colors = ["#c73e1d", "#d9a441", "#1d6fb8", "#1e7a4f", "#5b3a9e", "#fff8e7"];
  for (let i = 0; i < 90; i++) {
    const c = document.createElement("div");
    c.className = "confetti";
    c.style.left = Math.random() * 100 + "vw";
    c.style.top = -30 - Math.random() * 160 + "px";
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = 2.2 + Math.random() * 2 + "s";
    fx.appendChild(c);
    setTimeout(() => c.remove(), 4600);
  }
}
function centerOf(selector) {
  const el = document.querySelector(selector);
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// ---------- run flow ----------
function startRun(mode) {
  G.mode = mode;
  G.depth = 0;
  G.playerHp = 20;
  G.deck = playerDeckIds();
  G.runStats = { damage: 0, played: 0, spells: 0, turns: 0 };
  G.seed = mode === "daily"
    ? Number(new Date().toISOString().slice(0, 10).replace(/-/g, ""))
    : Math.floor(Math.random() * 1e9);
  G.screen = "draft";
  Sound.fold();
  render();
}
function startDuel() {
  G.duel = new Duel({
    seed: G.seed + G.depth * 7919, depth: G.depth,
    difficulty: G.difficulty, playerHp: G.playerHp, playerDeck: G.deck,
  });
  G.selectedHand = -1; G.selectedLane = -1; G.busy = false;
  G.screen = "battle";
  Sound.deal();
  toast(`${G.duel.enemy.name} — “${G.duel.enemy.taunt}”`);
  render();
}
function finishDuel() {
  const duel = G.duel;
  G.runStats.damage += duel.stats.damageDealt;
  G.runStats.played += duel.stats.played;
  G.runStats.spells += duel.stats.spellsCast;
  G.runStats.turns += duel.turn;
  G.playerHp = Math.max(0, duel.player.hp);
  if (duel.over === "enemy") {
    G.screen = "loss";
    G.message = `${duel.enemy.name} folds your final sheet. Depth ${["I", "II", "III"][Math.min(G.depth, 2)]} keeps its crown — this time.`;
    Sound.lose(); saveBest(); render();
    return;
  }
  Sound.win(); confettiRain();
  if (G.depth >= 2 && G.mode !== "endless") {
    G.screen = "win"; saveBest(); render();
    return;
  }
  G.playerHp = Math.min(24, G.playerHp + 4);
  const pool = CREATURES.map((c) => c[0]).concat(SPELLS.map((s) => s[0]))
    .filter((id) => CARD_BY_ID[id].cost >= 3);
  const rng = mulberry32(G.seed + G.depth * 131);
  G.rewardChoices = [];
  while (G.rewardChoices.length < 3) {
    const id = pool[Math.floor(rng() * pool.length)];
    if (!G.rewardChoices.includes(id)) G.rewardChoices.push(id);
  }
  G.message = `${duel.enemy.name} is folded away.`;
  G.screen = "reward";
  saveBest(); render();
}

// ---------- actions ----------
function afterPlayerAction() {
  G.selectedHand = -1; G.selectedLane = -1;
  render();
  if (G.duel.over) { G.busy = true; setTimeout(finishDuel, 900); }
}
function enemyTurn() {
  const duel = G.duel;
  G.busy = true; G.selectedHand = -1; G.selectedLane = -1;
  duel.endTurn();
  render();
  toast(`${duel.enemy.name} folds…`);
  setTimeout(() => {
    const before = duel.player.hp;
    const actions = planEnemyTurn(duel);
    actions.forEach((a, i) => setTimeout(() => {
      Sound[a.type === "attack" ? "attack" : a.type === "spell" ? "spell" : "fold"]();
      const lane = a.lane !== undefined ? a.lane : (a.target && a.target.lane);
      if (lane !== undefined && lane !== null) {
        const p = centerOf(`.slot[data-who="enemy"][data-lane="${lane}"] .card`);
        burst(p.x, p.y, ["#c73e1d", "#d9a441", "#fff8e7"], 10);
      }
    }, i * 260));
    setTimeout(() => {
      if (duel.player.hp < before) {
        const p = centerOf(`.hero-plate[data-who="player"] .life`);
        damageNumber(p.x - 20, p.y - 30, "-" + (before - duel.player.hp));
        Sound.hurt();
      }
      if (duel.over) { render(); setTimeout(finishDuel, 800); return; }
      duel.endTurn();
      G.busy = false;
      Sound.turn();
      render();
      toast(`Round ${duel.turn} — the crease turns. Your fold.`);
    }, Math.max(500, actions.length * 260 + 350));
    render();
  }, 650);
}

function onHand(index) {
  const duel = G.duel;
  if (G.busy || duel.active !== "player" || duel.over) return;
  const inst = duel.player.hand[index];
  if (!inst) return;
  const card = duel.cardOf(inst);
  if (card.cost > duel.player.ink) { toast(`Needs ${card.cost} ink — you have ${duel.player.ink}.`); return; }
  Sound.select();
  if (card.type === "spell" && ["draw", "rain", "healhero", "ink"].includes(card.kind)) {
    const res = duel.castSpell("player", index, null);
    if (res.ok) { Sound.spell(); afterPlayerAction(); }
    return;
  }
  G.selectedHand = G.selectedHand === index ? -1 : index;
  G.selectedLane = -1;
  render();
  if (G.selectedHand >= 0) {
    toast(card.type === "creature" ? `Fold ${card.name} into which lane? (Q/W/E)` : `Cast ${card.name} on which creature?`);
  }
}
function onSlot(who, lane) {
  const duel = G.duel;
  if (G.busy || duel.active !== "player" || duel.over) return;
  if (G.selectedHand >= 0) {
    const card = duel.cardOf(duel.player.hand[G.selectedHand]);
    if (card.type === "creature" && who === "player") {
      const res = duel.playCreature("player", G.selectedHand, lane);
      if (!res.ok) { toast(res.why); return; }
      Sound.fold();
      afterPlayerAction();
      const p = centerOf(`.slot[data-who="player"][data-lane="${lane}"] .card`);
      burst(p.x, p.y, ["#d9a441", "#fff8e7", FAMILIES[card.fam].color], 16);
      return;
    }
    if (card.type === "spell") {
      const res = duel.castSpell("player", G.selectedHand, { who, lane });
      if (!res.ok) { toast(res.why); return; }
      Sound.spell();
      afterPlayerAction();
      const p = centerOf(`.slot[data-who="${who}"][data-lane="${lane}"] .card`);
      burst(p.x, p.y, ["#5b3a9e", "#d9a441", "#fff8e7"], 18);
      return;
    }
  }
  if (who === "player") {
    const c = duel.player.board[lane];
    if (c && c.ready) {
      G.selectedLane = G.selectedLane === lane ? -1 : lane;
      Sound.select(); render();
      if (G.selectedLane >= 0) {
        toast(duel.enemy.board[lane]
          ? `${duel.cardOf(c).name} will duel its lane rival — click it to strike.`
          : `${duel.cardOf(c).name} has an open lane — click the enemy hero!`);
      }
    } else if (c) toast(`${duel.cardOf(c).name} is resting until next round.`);
  } else if (G.selectedLane === lane && duel.enemy.board[lane]) {
    doAttack(lane, { kind: "creature", lane });
  }
}
function doAttack(lane, target) {
  const duel = G.duel;
  const attackerEl = document.querySelector(`.slot[data-who="player"][data-lane="${lane}"] .card`);
  if (attackerEl) attackerEl.classList.add("lunge-up");
  Sound.attack();
  setTimeout(() => {
    const res = duel.attack("player", lane, target);
    if (!res.ok) { toast(res.why); G.selectedLane = -1; render(); return; }
    afterPlayerAction();
    const sel = target.kind === "hero" ? `.hero-plate[data-who="enemy"] .life`
      : `.slot[data-who="enemy"][data-lane="${lane}"]`;
    const p = centerOf(sel);
    burst(p.x, p.y, ["#c73e1d", "#e8bc55", "#fff8e7"], 20);
    const hit = res.events.find((e) => e.type === "heroHit" || e.type === "creatureHit");
    if (hit) damageNumber(p.x - 16, p.y - 40, "-" + hit.amount);
    if (res.events.some((e) => e.type === "death")) Sound.death();
  }, 300);
}
function onHero(who) {
  const duel = G.duel;
  if (G.busy || !duel || duel.active !== "player") return;
  if (who === "enemy" && G.selectedLane >= 0) {
    const legal = duel.legalAttacks("player", G.selectedLane);
    if (legal.some((t) => t.kind === "hero")) doAttack(G.selectedLane, { kind: "hero" });
    else toast(duel.enemy.board.some((c) => c && c.kw.includes("guard"))
      ? "A GUARD creature shields the hero — remove it first."
      : "That lane is blocked by its rival creature.");
  }
}

app.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  Sound.ensure();
  if (action === "difficulty") { G.difficulty = el.dataset.id; Sound.select(); render(); }
  else if (action === "start") startRun(el.dataset.mode);
  else if (action === "title") { G.screen = "title"; render(); }
  else if (action === "draft") {
    G.deck.push(el.dataset.id);
    Sound.win(); confettiRain();
    setTimeout(startDuel, 350);
  } else if (action === "reward") {
    G.deck.push(el.dataset.id);
    G.depth += 1;
    startDuel();
  } else if (action === "endless") {
    G.mode = "endless"; G.depth = 3; G.playerHp = Math.min(24, G.playerHp + 6);
    startDuel();
  } else if (action === "overlay") { G.overlay = el.dataset.id; Sound.select(); render(); }
  else if (action === "close-overlay") {
    if (ev.target === el || el.tagName === "BUTTON") { G.overlay = null; render(); }
  } else if (action === "mute") { Sound.muted = !Sound.muted; render(); }
  else if (action === "hand") onHand(Number(el.dataset.index));
  else if (action === "slot" || action === "creature") onSlot(el.dataset.who, Number(el.dataset.lane));
  else if (action === "hero") onHero(el.dataset.who);
  else if (action === "end-turn") { if (!G.busy && G.duel && !G.duel.over) enemyTurn(); }
});

document.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (key === "m") { Sound.muted = !Sound.muted; if (G.screen === "battle") render(); return; }
  if (key === "h") { G.overlay = G.overlay === "help" ? null : "help"; render(); return; }
  if (key === "escape") { G.overlay = null; G.selectedHand = -1; G.selectedLane = -1; render(); return; }
  if (G.screen !== "battle" || G.busy) return;
  if (/^[1-8]$/.test(key)) onHand(Number(key) - 1);
  else if (key === "q") onSlot("player", 0);
  else if (key === "w") onSlot("player", 1);
  else if (key === "e") onSlot("player", 2);
  else if (key === " " || key === "enter") { ev.preventDefault(); if (!G.duel.over) enemyTurn(); }
});

// ---------- screenshot staging: real states, honestly labelled ----------
// ?shot=battle|title|win|loss builds a genuine mid-game position with the
// engine itself, so every screenshot is a render of the game's own code.
function stageShot(kind) {
  fx.innerHTML = "";
  document.getElementById("toast").classList.remove("show");
  if (kind === "title") { G.screen = "title"; render(); return; }
  G.deck = playerDeckIds().concat(["L1"]);
  G.depth = kind === "battle" ? 1 : 2;
  G.playerHp = kind === "loss" ? 0 : 14;
  G.runStats = { damage: 31, played: 14, spells: 5, turns: 17 };
  if (kind === "win") { G.screen = "win"; render(); confettiRain(); return; }
  if (kind === "loss") {
    G.message = "THE UNFOLDER folds your final sheet at Depth III. The menagerie keeps your legend in its archive.";
    G.screen = "loss"; render(); return;
  }
  const duel = new Duel({ seed: 424242, depth: 1, difficulty: "sharp", playerHp: 14, playerDeck: G.deck });
  duel.turn = 6;
  duel.player.hp = 14; duel.enemy.hp = 11;
  duel.player.inkMax = 6; duel.player.ink = 4;
  duel.enemy.inkMax = 6; duel.enemy.ink = 0;
  const place = (who, lane, id, hp, ready) => {
    const card = CARD_BY_ID[id];
    duel.side(who).board[lane] = {
      uid: 9000 + lane + (who === "enemy" ? 100 : 0), cardId: id,
      atk: card.atk, hp: hp || card.hp, maxHp: card.hp,
      ready: !!ready, justFolded: false, kw: card.kw.slice(),
    };
  };
  place("enemy", 0, "m04", 2); place("enemy", 1, "t03", 4); place("enemy", 2, "f03", 3);
  place("player", 0, "c03", 2, true); place("player", 1, "t04", 6, true); place("player", 2, "L1", 5, true);
  duel.player.hand = ["s01", "f05", "m03", "s05", "c06", "t02"].map((id, i) => ({ uid: 9500 + i, cardId: id }));
  duel.enemy.hand = ["x05", "s10", "m06", "c07", "f06"].map((id, i) => ({ uid: 9600 + i, cardId: id }));
  duel.log = [
    "Baron Blankpage folds Mirror-Dust Butterfly into the GARDEN.",
    "You fold SENBAZURU into the SUMMIT. ECHO draws a card.",
    "Teahouse Guardian mends your other creatures for 2.",
    "Round 6 — SUMMIT is the Mountain fold: +2 attack there.",
  ];
  G.duel = duel;
  G.screen = "battle";
  G.selectedLane = 2;
  render();
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
else render();

// Test hooks: the playtest harness drives the real UI and reads this state.
window.__menagerie = G;
window.__stageShot = stageShot;

             
                   
                
           
              
          
              
              
                 
           
       
                   
           
             
            
                    
import { ANTE_BASE_SCORES, RANK_META, SUIT_META } from "./types.js";
import { HAND_DEFINITIONS } from "./hand-evaluator.js";
import {
  ALL_CONSUMABLES,
  ARTIFACT_MAP,
  ARTIFACTS,
  BOOSTER_PACK_MAP,
  BOOSTER_PACKS,
  BOSS_MAP,
  CONSUMABLE_MAP,
  DAO_FRUITS,
  FORBIDDEN_ARTS,
  MANUALS,
  SECT_MAP,
  SKIP_TAGS,
  TALISMANS,
  TRIBULATION_BOSSES,
  VOUCHER_MAP,
  VOUCHERS
} from "./data/content.js";
import { resolveScorePipeline } from "./scoring-engine.js";
import { SeededRng } from "./rng.js";

const SUITS                = ["water", "wood", "fire", "metal"];
const RANKS             = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const ENHANCEMENTS                = ["jade", "cinnabar", "chaos", "glass", "iron", "stone", "gold", "lucky"];
const SEALS         = ["spirit_stone", "retrigger", "manual", "talisman"];

function createStandardDeck(startUid = 1)                                          {
  const deck               = [];
  let uid = startUid;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `c_${uid++}`,
        suit,
        rank,
        enhancement: "none",
        edition: "base",
        seal: "none",
        bonusQi: 0
      });
    }
  }
  return { deck, nextUid: uid };
}

function emptyHandRecord(defaultValue        )                              {
  const rec = {}                               ;
  for (const key of Object.keys(HAND_DEFINITIONS)                 ) {
    rec[key] = defaultValue;
  }
  return rec;
}

function clampDemon(v        )         {
  return Math.max(0, Math.min(10, Math.round(v)));
}

function applyDiscount(basePrice        , discountPercent        )         {
  return Math.max(1, Math.floor((basePrice * (100 - discountPercent)) / 100));
}

export function getEffectiveArtifactLimit(state          )         {
  const voidCount = state.artifacts.filter((a) => a.edition === "void").length;
  return state.maxArtifactSlots + voidCount;
}

export function getBlindTargetScore(
  ante        ,
  blindIndex           ,
  bossId               ,
  stake             = 1
)         {
  const rawBase = ANTE_BASE_SCORES[ante] ?? Math.round(260000 * Math.pow(2.8, ante - 8));
  const stakeScale = stake >= 6 ? 1.38 : stake >= 3 ? 1.18 : 1.0;
  const base = Math.round(rawBase * stakeScale);
  if (blindIndex === 0) return base;
  if (blindIndex === 1) return Math.round(base * 1.5);
  const mult = bossId && BOSS_MAP[bossId] ? BOSS_MAP[bossId].scoreMultiplier : 2.0;
  return Math.round(base * mult);
}

function rollStakeStickers(
  stake            ,
  rng           
)                                                                    {
  const out                                                                    = {};
  // 绑定与残破互斥（与 Balatro 规则一致），灵租可独立叠加
  if (stake >= 7 && rng.chance(0.25)) {
    out.perishableTurns = 5;
  } else if (stake >= 4 && rng.chance(0.25)) {
    out.binding = true;
  }
  if (stake >= 8 && rng.chance(0.25)) {
    out.rental = true;
  }
  return out;
}

function pickBossForAnte(ante        , rng           )         {
  if (ante >= 8) {
    const finishers = TRIBULATION_BOSSES.filter((b) => b.finisher);
    return rng.pick(finishers).id;
  }
  const eligible = TRIBULATION_BOSSES.filter((b) => !b.finisher && b.minAnte <= ante);
  return rng.pick(eligible).id;
}

function pickVoucherForAnte(state          , rng           )                {
  const eligible = VOUCHERS.filter(
    (v) => !state.vouchers.includes(v.id) && (!v.requires || state.vouchers.includes(v.requires))
  );
  if (eligible.length === 0) return null;
  return rng.pick(eligible).id;
}

function rollSkipTags(rng           )                   {
  const shuffled = rng.shuffle(SKIP_TAGS);
  return [shuffled[0].id, shuffled[1].id];
}

function rollEdition(rng           , rateMult        , allowVoid = false)          {
  const r = rng.nextFloat();
  if (allowVoid && r < 0.01 * rateMult) return "void";
  if (r < 0.03 * rateMult) return "purple_qi";
  if (r < 0.09 * rateMult) return "cyan_lotus";
  if (r < 0.16 * rateMult) return "golden_glow";
  return "base";
}

export function createNewRun(options    
                
                  
                     
                   
 )           {
  const seed = (options?.seed?.trim() || `DAO-${Date.now().toString(36).toUpperCase()}`);
  const sectId = options?.sectId && SECT_MAP[options.sectId] ? options.sectId : "sect_qingyun";
  const sect = SECT_MAP[sectId];
  const stake             = options?.stake && options.stake >= 1 && options.stake <= 8 ? options.stake : 1;
  const maxAnte = options?.maxAnte ?? 8;

  const rng = new SeededRng(seed);
  const created = createStandardDeck(1);
  let deck = created.deck;
  let nextUid = created.nextUid;

  // 太古剑冢：移除二/三/四品凡胎牌（精简至 40 张）
  if (sect.removeLowRanks) {
    deck = deck.filter((c) => c.rank >= 5);
  }
  // 五行道院：随机将 4 张初始牌化为混沌厚土万能牌
  if (sect.startingChaosCards && sect.startingChaosCards > 0) {
    const picked = rng.shuffle(deck).slice(0, sect.startingChaosCards);
    picked.forEach((c) => { c.enhancement = "chaos"; });
  }

  const artifacts                     = [];
  let nextArtifactUid = 1;
  if (sect.startingArtifactId && ARTIFACT_MAP[sect.startingArtifactId]) {
    artifacts.push({
      instanceId: `a_${nextArtifactUid++}`,
      defId: sect.startingArtifactId,
      edition: "base",
      state: {}
    });
  }

  const activeBossId = pickBossForAnte(1, rng);
  const stakeDiscardPenalty = stake >= 5 ? 1 : 0;

  const state           = {
    seed,
    rngState: rng.getState(),
    sectId,
    stake,
    endlessMode: false,
    highestHandScore: 0,
    maxAnte,
    ante: 1,
    blindIndex: 0,
    phase: "realm_select",
    spiritStones: 4 + (sect.bonusSpiritStones ?? 0),
    interestCap: 5 + (sect.bonusInterestCap ?? 0),
    innerDemon: clampDemon(sect.startingDemon ?? 0),
    baseHands: Math.max(2, 4 + (sect.bonusHands ?? 0)),
    baseDiscards: Math.max(1, 3 + (sect.bonusDiscards ?? 0) - stakeDiscardPenalty),
    handsLeft: 0,
    discardsLeft: 0,
    maxHandSize: 8 + (sect.bonusHandSize ?? 0),
    maxArtifactSlots: 5 + (sect.bonusArtifactSlots ?? 0),
    maxConsumableSlots: 2 + (sect.bonusConsumableSlots ?? 0),
    shopSlots: 2,
    discountPercent: sect.discountPercent ?? 0,
    rerollBaseCost: 5,
    editionRateMult: 1,
    roundScore: 0,
    targetScore: getBlindTargetScore(1, 0, activeBossId, stake),
    deck,
    drawPile: [],
    hand: [],
    discardPile: [],
    artifacts,
    consumables: [...(sect.startingConsumables ?? [])],
    daoFruits: [],
    vouchers: [],
    handLevels: emptyHandRecord(1),
    handPlayCounts: emptyHandRecord(0),
    discoveredSecrets: [],
    activeBossId,
    bossDisabled: false,
    playedHandTypesThisRound: [],
    handsPlayedThisRound: 0,
    breakthroughChoices: [],
    shopItems: [],
    shopVoucherId: null,
    shopVoucherSold: false,
    shopBoosters: [],
    openBooster: null,
    rerollCost: 5,
    freeRerollsThisShop: 0,
    pendingSkipTag: null,
    skipTagsForAnte: rollSkipTags(rng),
    consumablesUsed: 0,
    lastConsumableId: null,
    skipsCount: 0,
    nextCardUid: nextUid,
    nextArtifactUid
  };

  state.shopVoucherId = pickVoucherForAnte(state, rng);
  state.rngState = rng.getState();
  return state;
}

function applyBossCardDebuffs(state          , cards              )       {
  const bossId = state.blindIndex === 2 && !state.bossDisabled ? state.activeBossId : null;
  for (const c of cards) {
    c.debuffed = false;
    c.faceDown = false;
    if (!bossId) continue;
    if (bossId === "boss_final_jade_leaf") {
      c.debuffed = true;
    } else if (bossId === "boss_seal_fire" && (c.suit === "fire" || c.enhancement === "chaos") && c.enhancement !== "stone") {
      c.debuffed = true;
    } else if (bossId === "boss_seal_water" && (c.suit === "water" || c.enhancement === "chaos") && c.enhancement !== "stone") {
      c.debuffed = true;
    } else if (bossId === "boss_seal_wood" && (c.suit === "wood" || c.enhancement === "chaos") && c.enhancement !== "stone") {
      c.debuffed = true;
    } else if (bossId === "boss_seal_metal" && (c.suit === "metal" || c.enhancement === "chaos") && c.enhancement !== "stone") {
      c.debuffed = true;
    } else if (bossId === "boss_seal_immortal" && RANK_META[c.rank].isImmortal && c.enhancement !== "stone") {
      c.debuffed = true;
    }
  }
}

function drawUpToHandSize(state          , rng           , isInitialDraw         )       {
  const need = Math.max(0, state.maxHandSize - state.hand.length);
  for (let i = 0; i < need; i++) {
    const card = state.drawPile.pop();
    if (!card) break;
    if (state.blindIndex === 2 && state.activeBossId === "boss_demon_veil" && !state.bossDisabled && rng.chance(1 / 3)) {
      card.faceDown = true;
    }
    state.hand.push(card);
  }

  if (isInitialDraw && state.innerDemon >= 5 && state.hand.length > 0) {
    const veilCount = state.innerDemon >= 8 ? 2 : 1;
    const candidates = rng.shuffle(state.hand.filter((c) => !c.faceDown));
    for (let i = 0; i < Math.min(veilCount, candidates.length); i++) {
      candidates[i].faceDown = true;
    }
  }

  // 自动按品阶降序排列（同 Balatro 扑克顺序感：14祖 > 13尊 > 12真 > 11散 > 10 > ... > 2）
  const suitOrder                              = { water: 0, wood: 1, fire: 2, metal: 3 };
  state.hand.sort((a, b) => b.rank - a.rank || suitOrder[a.suit] - suitOrder[b.suit]);
}

export function startCurrentBlind(state          )           {
  if (state.phase !== "realm_select") {
    throw new Error(`Cannot start blind in phase ${state.phase}`);
  }
  const rng = new SeededRng(state.rngState);

  state.roundScore = 0;
  state.bossDisabled = false;
  state.playedHandTypesThisRound = [];
  state.handsPlayedThisRound = 0;
  for (const a of state.artifacts) {
    a.disabled = a.perishableTurns !== undefined && a.perishableTurns <= 0;
  }

  const isBoss = state.blindIndex === 2 && Boolean(state.activeBossId);
  if (isBoss && state.activeBossId === "boss_final_cerulean_demon") {
    state.innerDemon = clampDemon(state.innerDemon + 3);
  }
  if (isBoss && state.activeBossId === "boss_final_amber_lock" && state.artifacts.length > 1) {
    state.artifacts = rng.shuffle(state.artifacts);
  }
  if (isBoss && state.activeBossId === "boss_final_crimson_heart" && state.artifacts.length > 0) {
    rng.pick(state.artifacts).disabled = true;
  }

  state.targetScore = getBlindTargetScore(state.ante, state.blindIndex, state.activeBossId, state.stake);
  const minusHand = isBoss && state.activeBossId === "boss_minus_hand" ? 1 : 0;
  state.handsLeft = Math.max(1, state.baseHands - minusHand);

  const demonDiscardPenalty = state.innerDemon >= 8 ? 1 : 0;
  state.discardsLeft = isBoss && state.activeBossId === "boss_zero_discards"
    ? 0
    : Math.max(1, state.baseDiscards - demonDiscardPenalty);

  const roundCards = state.deck.map((c) => ({ ...c, debuffed: false, faceDown: false }));
  applyBossCardDebuffs(state, roundCards);

  state.drawPile = rng.shuffle(roundCards);
  state.hand = [];
  state.discardPile = [];

  drawUpToHandSize(state, rng, true);

  state.phase = "player_turn";
  state.rngState = rng.getState();
  return state;
}

export function skipCurrentBlind(state          )                                     {
  if (state.phase !== "realm_select") {
    throw new Error(`Cannot skip blind in phase ${state.phase}`);
  }
  if (state.blindIndex === 2) {
    throw new Error("天劫 Boss 不可跳过！");
  }

  const rng = new SeededRng(state.rngState);
  const tagId = state.skipTagsForAnte[state.blindIndex];
  let summary = "";

  if (tagId === "tag_stones") {
    state.spiritStones += 12;
    summary = "灵脉奇遇：获得 +12 灵石";
  } else if (tagId === "tag_purify") {
    state.innerDemon = clampDemon(state.innerDemon - 3);
    state.spiritStones += 6;
    summary = "灵泉洗心：心魔 -3，灵石 +6";
  } else if (tagId === "tag_manual") {
    const basicHands = (Object.keys(HAND_DEFINITIONS)                 ).filter((k) => !HAND_DEFINITIONS[k].secret);
    const picked = rng.shuffle(basicHands).slice(0, 2);
    for (const h of picked) state.handLevels[h] = (state.handLevels[h] ?? 1) + 1;
    summary = `古洞传承：${picked.map((h) => HAND_DEFINITIONS[h].name).join("、")} 升至新阶`;
  } else if (tagId === "tag_demon_pact") {
    state.spiritStones += 18;
    state.innerDemon = clampDemon(state.innerDemon + 2);
    summary = "魔渊秘宝：获得 +18 灵石，心魔 +2";
  }

  state.skipsCount += 1;
  state.blindIndex = (state.blindIndex + 1)             ;
  state.targetScore = getBlindTargetScore(state.ante, state.blindIndex, state.activeBossId, state.stake);
  state.rngState = rng.getState();
  return { tagId, summary };
}

export function reorderHand(state          , fromIndex        , toIndex        )       {
  if (fromIndex < 0 || fromIndex >= state.hand.length) return;
  if (toIndex < 0 || toIndex >= state.hand.length) return;
  const [moved] = state.hand.splice(fromIndex, 1);
  state.hand.splice(toIndex, 0, moved);
}

export function reorderArtifacts(state          , fromIndex        , toIndex        )       {
  if (fromIndex < 0 || fromIndex >= state.artifacts.length) return;
  if (toIndex < 0 || toIndex >= state.artifacts.length) return;
  const [moved] = state.artifacts.splice(fromIndex, 1);
  state.artifacts.splice(toIndex, 0, moved);
}

export function discardCards(state          , cardIds          )                                                    {
  if (state.phase !== "player_turn") {
    throw new Error(`Cannot discard in phase ${state.phase}`);
  }
  if (state.discardsLeft <= 0) {
    throw new Error("没有剩余弃牌次数");
  }
  if (cardIds.length === 0 || cardIds.length > 5) {
    throw new Error("每次弃牌需选择 1–5 张灵牌");
  }

  const rng = new SeededRng(state.rngState);
  const idSet = new Set(cardIds);
  const toDiscard = state.hand.filter((c) => idSet.has(c.id));
  if (toDiscard.length === 0) {
    throw new Error("未找到选中的手牌");
  }

  state.discardsLeft -= 1;
  state.hand = state.hand.filter((c) => !idSet.has(c.id));
  state.discardPile.push(...toDiscard);

  for (const art of state.artifacts) {
    const rule = ARTIFACT_MAP[art.defId]?.rule;
    if (rule?.kind === "scaling" && rule.discardPenalty) {
      art.state.mult = Math.max(0, (art.state.mult ?? 0) - rule.discardPenalty);
    }
  }

  let generatedTalisman                    ;
  for (const card of toDiscard) {
    if (card.seal === "talisman" && !card.debuffed && state.consumables.length < state.maxConsumableSlots) {
      const tal = rng.pick(TALISMANS);
      state.consumables.push(tal.id);
      generatedTalisman = tal.id;
    }
  }

  drawUpToHandSize(state, rng, false);
  if (state.hand.length === 0) {
    state.phase = "defeat";
  }
  state.rngState = rng.getState();
  return { discarded: toDiscard.length, generatedTalisman };
}

function generateShopStock(state          , rng           )             {
  const ownedArtIds = new Set(state.artifacts.map((a) => a.defId));
  const pool = ARTIFACTS.filter((a) => !ownedArtIds.has(a.id));
  const artCount = Math.max(2, state.shopSlots);
  const pickedArts = rng.shuffle(pool.length >= artCount ? pool : ARTIFACTS).slice(0, artCount);

  const items             = pickedArts.map((a, idx) => {
    const edition = rollEdition(rng, state.editionRateMult, true);
    const stickers = rollStakeStickers(state.stake, rng);
    const editionMarkup = edition === "base" ? 0 : edition === "golden_glow" ? 2 : edition === "cyan_lotus" ? 3 : 4;
    const basePrice = stickers.rental ? 1 : applyDiscount(a.cost + editionMarkup, state.discountPercent);
    return {
      uid: `shop_a_${state.ante}_${state.blindIndex}_${idx}_${rng.nextInt(100, 999)}`,
      kind: "artifact",
      defId: a.id,
      edition,
      ...stickers,
      price: basePrice,
      sold: false
    };
  });

  const availableManuals = MANUALS.filter(
    (m) => !HAND_DEFINITIONS[m.handType ].secret || state.discoveredSecrets.includes(m.handType )
  );
  const forbChance = Math.min(0.95, 0.4 * (SECT_MAP[state.sectId]?.forbiddenRateMult ?? 1));
  const consumableCandidates = [
    ...TALISMANS,
    ...availableManuals,
    ...(rng.chance(forbChance) ? FORBIDDEN_ARTS : [])
  ];
  const pickedCons = rng.shuffle(consumableCandidates).slice(0, 2);
  for (let i = 0; i < pickedCons.length; i++) {
    const c = pickedCons[i];
    items.push({
      uid: `shop_c_${state.ante}_${state.blindIndex}_${i}_${rng.nextInt(100, 999)}`,
      kind: "consumable",
      defId: c.id,
      price: applyDiscount(c.cost, state.discountPercent),
      sold: false
    });
  }

  return items;
}

function generateShopBoosters(state          , rng           )                     {
  const picked = rng.shuffle(BOOSTER_PACKS).slice(0, 2);
  return picked.map((p, idx) => ({
    uid: `pack_${state.ante}_${state.blindIndex}_${idx}_${rng.nextInt(100, 999)}`,
    packId: p.id,
    price: applyDiscount(p.cost, state.discountPercent),
    opened: false
  }));
}

function enterShopAfterCashOut(state          , rng           )       {
  // 二重·红阶炼心(Stake >= 2)：外劫无基础赏金
  const blindReward = state.blindIndex === 0 ? (state.stake >= 2 ? 0 : 3) : state.blindIndex === 1 ? 4 : 5;
  const handsBonus = state.handsLeft;
  const interest = Math.min(state.interestCap, Math.floor(state.spiritStones / 5));

  let goldCardsBonus = 0;
  for (const hCard of state.hand) {
    if (hCard.debuffed) continue;
    if (hCard.enhancement === "gold") goldCardsBonus += 3;
    if (hCard.seal === "manual" && state.consumables.length < state.maxConsumableSlots) {
      const lastHand = state.playedHandTypesThisRound[state.playedHandTypesThisRound.length - 1] ?? "high_card";
      state.consumables.push(`m_${lastHand}`);
    }
  }

  // 结算所有 round_end_economy 法宝 + 残破(Stake 7)倒计时 + 灵租(Stake 8)扣租
  let artifactStones = 0;
  let rentalCost = 0;
  for (const art of state.artifacts) {
    const wasExpired = art.perishableTurns !== undefined && art.perishableTurns <= 0;
    if (!wasExpired) {
      art.disabled = false;
      const def = ARTIFACT_MAP[art.defId];
      for (const rule of [def?.rule, def?.extraRule]) {
        if (rule?.kind !== "round_end_economy") continue;
        if (rule.stones) artifactStones += rule.stones;
        if (rule.demonDelta) state.innerDemon = clampDemon(state.innerDemon + rule.demonDelta);
        if (rule.randomTalisman && state.consumables.length < state.maxConsumableSlots) {
          state.consumables.push(rng.pick(TALISMANS).id);
        }
        if (rule.randomManual && state.consumables.length < state.maxConsumableSlots) {
          const basicManuals = MANUALS.filter((m) => !HAND_DEFINITIONS[m.handType ].secret);
          state.consumables.push(rng.pick(basicManuals).id);
        }
      }
    }
    if (art.perishableTurns !== undefined && art.perishableTurns > 0) {
      art.perishableTurns -= 1;
      if (art.perishableTurns <= 0) art.disabled = true;
    }
    if (art.rental) {
      rentalCost += 3;
    }
  }

  const total = blindReward + handsBonus + interest + goldCardsBonus + artifactStones - rentalCost;
  state.spiritStones = Math.max(0, state.spiritStones + total);
  state.lastCashOut = {
    blindReward,
    handsBonus,
    interest,
    goldCardsBonus: goldCardsBonus + artifactStones - rentalCost,
    total
  };

  state.rerollCost = state.rerollBaseCost;
  state.freeRerollsThisShop = state.daoFruits.includes("fruit_free_reroll") ? 2 : 0;
  state.shopItems = generateShopStock(state, rng);
  state.shopBoosters = generateShopBoosters(state, rng);
  state.openBooster = null;
  state.phase = "shop";
}

export function playHand(state          , cardIds          )                 {
  if (state.phase !== "player_turn") {
    throw new Error(`Cannot play hand in phase ${state.phase}`);
  }
  if (state.handsLeft <= 0) {
    throw new Error("没有剩余出招次数");
  }
  if (cardIds.length === 0 || cardIds.length > 5) {
    throw new Error("每次出招需选择 1–5 张灵牌");
  }

  const handMap = new Map(state.hand.map((c) => [c.id, c]));
  const playedCards               = [];
  const playedSet = new Set        ();
  for (const id of cardIds) {
    const card = handMap.get(id);
    if (card && !playedSet.has(id)) {
      playedCards.push(card);
      playedSet.add(id);
    }
  }
  if (playedCards.length === 0) {
    throw new Error("未找到有效的出招灵牌");
  }

  const heldCards = state.hand.filter((c) => !playedSet.has(c.id));
  state.handsLeft -= 1;

  const scoreRes = resolveScorePipeline(state, playedCards, heldCards);

  const shatteredSet = new Set(scoreRes.shatteredCardIds);
  if (shatteredSet.size > 0) {
    state.deck = state.deck.filter((c) => !shatteredSet.has(c.id));
  }

  state.hand = heldCards;
  state.discardPile.push(...playedCards.filter((c) => !shatteredSet.has(c.id)));

  const rng = new SeededRng(state.rngState);

  if (state.roundScore >= state.targetScore) {
    if (state.blindIndex === 2) {
      if (state.ante >= state.maxAnte && !state.endlessMode) {
        state.phase = "victory";
      } else {
        const availableFruits = DAO_FRUITS.filter((f) => !state.daoFruits.includes(f.id));
        const pool = availableFruits.length >= 2 ? availableFruits : DAO_FRUITS;
        state.breakthroughChoices = rng.shuffle(pool).slice(0, 2).map((f) => f.id);
        state.phase = "breakthrough";
      }
    } else {
      enterShopAfterCashOut(state, rng);
    }
  } else if (state.handsLeft <= 0) {
    state.phase = "defeat";
  } else {
    drawUpToHandSize(state, rng, false);
    if (state.hand.length === 0) {
      state.phase = "defeat";
    }
  }

  state.rngState = rng.getState();
  return {
    ...scoreRes,
    phaseAfter: state.phase
  };
}

/** 差异化 B：破境成功选择 1 枚永久道果（覆盖 M2 全 16 枚道果） */
export function selectBreakthroughFruit(state          , fruitId        )           {
  if (state.phase !== "breakthrough") {
    throw new Error(`Cannot select dao fruit in phase ${state.phase}`);
  }
  if (!state.breakthroughChoices.includes(fruitId)) {
    throw new Error(`Invalid dao fruit choice: ${fruitId}`);
  }

  state.daoFruits.push(fruitId);
  switch (fruitId) {
    case "fruit_hand_size": state.maxHandSize += 1; break;
    case "fruit_extra_hand": state.baseHands += 1; break;
    case "fruit_extra_discard": state.baseDiscards += 1; break;
    case "fruit_interest_cap": state.interestCap += 3; state.spiritStones += 8; break;
    case "fruit_artifact_slot": state.maxArtifactSlots += 1; break;
    case "fruit_consumable_slot": state.maxConsumableSlots += 1; break;
    case "fruit_all_hands_up":
      for (const ht of Object.keys(HAND_DEFINITIONS)                 ) {
        if (!HAND_DEFINITIONS[ht].secret) state.handLevels[ht] = (state.handLevels[ht] ?? 1) + 1;
      }
      break;
    case "fruit_pure_heart": state.innerDemon = 0; break;
    case "fruit_demon_seed": state.innerDemon = clampDemon(state.innerDemon + 3); state.spiritStones += 15; break;
    case "fruit_shop_expand": state.shopSlots = Math.min(4, state.shopSlots + 1); state.spiritStones += 6; break;
    case "fruit_gold_rain": state.spiritStones += 25; break;
    case "fruit_immortal_qi":
      for (const c of state.deck) {
        if (RANK_META[c.rank].isImmortal) c.bonusQi += 15;
      }
      break;
    default:
      break;
  }

  state.breakthroughChoices = [];
  const rng = new SeededRng(state.rngState);
  enterShopAfterCashOut(state, rng);
  state.rngState = rng.getState();
  return state;
}

function triggerShopBuyScaling(state          )       {
  for (const art of state.artifacts) {
    const rule = ARTIFACT_MAP[art.defId]?.rule;
    if (rule?.kind === "scaling" && rule.trigger === "shop_buy") {
      if (rule.deltaMult) art.state.mult = (art.state.mult ?? 0) + rule.deltaMult;
      if (rule.deltaQi) art.state.qi = (art.state.qi ?? 0) + rule.deltaQi;
    }
  }
}

export function buyShopItem(state          , itemUid        )                                   {
  if (state.phase !== "shop") return { ok: false, reason: "当前不在坊市中" };
  const item = state.shopItems.find((s) => s.uid === itemUid && !s.sold);
  if (!item) return { ok: false, reason: "商品不存在或已售罄" };
  if (state.spiritStones < item.price) return { ok: false, reason: "灵石不足" };

  if (item.kind === "artifact") {
    const extraSlot = item.edition === "void" ? 1 : 0;
    if (state.artifacts.length >= getEffectiveArtifactLimit(state) + extraSlot) {
      return { ok: false, reason: "本命法宝栏已满，请先出售 1 件法宝" };
    }
    state.spiritStones -= item.price;
    item.sold = true;
    state.artifacts.push({
      instanceId: `a_${state.nextArtifactUid++}`,
      defId: item.defId,
      edition: item.edition ?? "base",
      binding: item.binding,
      perishableTurns: item.perishableTurns,
      rental: item.rental,
      state: {}
    });
    triggerShopBuyScaling(state);
    return { ok: true };
  }

  const cDef = CONSUMABLE_MAP[item.defId];
  if (!cDef) return { ok: false, reason: "未知消耗品" };

  if (cDef.kind === "manual" && cDef.handType) {
    state.spiritStones -= item.price;
    item.sold = true;
    state.handLevels[cDef.handType] = (state.handLevels[cDef.handType] ?? 1) + 1;
    state.consumablesUsed += 1;
    state.lastConsumableId = cDef.id;
    triggerShopBuyScaling(state);
    return { ok: true };
  }

  if (state.consumables.length >= state.maxConsumableSlots) {
    return { ok: false, reason: "符箓/消耗槽已满" };
  }
  state.spiritStones -= item.price;
  item.sold = true;
  state.consumables.push(item.defId);
  triggerShopBuyScaling(state);
  return { ok: true };
}

/** 购买本大境界的「洞天秘传」（Voucher） */
export function buyShopVoucher(state          )                                   {
  if (state.phase !== "shop") return { ok: false, message: "当前不在坊市中" };
  if (!state.shopVoucherId || state.shopVoucherSold) return { ok: false, message: "本境洞天秘传已售罄" };
  const v = VOUCHER_MAP[state.shopVoucherId];
  if (!v) return { ok: false, message: "未知洞天秘传" };

  const price = applyDiscount(v.cost, state.discountPercent);
  if (state.spiritStones < price) return { ok: false, message: `灵石不足（需 ${price} 灵石）` };

  state.spiritStones -= price;
  state.shopVoucherSold = true;
  state.vouchers.push(v.id);

  switch (v.id) {
    case "v_shop_slot_1": state.shopSlots = Math.max(state.shopSlots, 3); break;
    case "v_shop_slot_2": state.shopSlots = Math.max(state.shopSlots, 4); break;
    case "v_discount_1": state.discountPercent = Math.max(state.discountPercent, 25); break;
    case "v_discount_2": state.discountPercent = Math.max(state.discountPercent, 50); break;
    case "v_interest_1": state.interestCap = Math.max(state.interestCap, 10); break;
    case "v_interest_2": state.interestCap = Math.max(state.interestCap, 20); break;
    case "v_hands_1":
    case "v_hands_2": state.baseHands += 1; break;
    case "v_discards_1":
    case "v_discards_2": state.baseDiscards += 1; break;
    case "v_handsize_1":
    case "v_handsize_2": state.maxHandSize += 1; break;
    case "v_reroll_1": state.rerollBaseCost = Math.max(1, state.rerollBaseCost - 2); state.rerollCost = Math.min(state.rerollCost, state.rerollBaseCost); break;
    case "v_reroll_2": state.rerollBaseCost = Math.max(1, state.rerollBaseCost - 2); state.rerollCost = Math.min(state.rerollCost, state.rerollBaseCost); break;
    case "v_edition_1": state.editionRateMult = Math.max(state.editionRateMult, 2); break;
    case "v_edition_2": state.editionRateMult = Math.max(state.editionRateMult, 4); break;
  }

  triggerShopBuyScaling(state);
  return { ok: true, message: `参悟洞天秘传「${v.name}」：${v.description}` };
}

/** 开启坊市中的秘境卡包（Booster Pack） */
export function openShopBooster(state          , boosterUid        )                                   {
  if (state.phase !== "shop") return { ok: false, message: "当前不在坊市中" };
  if (state.openBooster) return { ok: false, message: "请先选完当前已开启的秘境卡包" };
  const offer = state.shopBoosters.find((b) => b.uid === boosterUid && !b.opened);
  if (!offer) return { ok: false, message: "卡包不存在或已开启" };
  if (state.spiritStones < offer.price) return { ok: false, message: "灵石不足" };

  const def = BOOSTER_PACK_MAP[offer.packId];
  if (!def) return { ok: false, message: "未知卡包类型" };

  state.spiritStones -= offer.price;
  offer.opened = true;
  triggerShopBuyScaling(state);

  const rng = new SeededRng(state.rngState);
  const options                  = [];

  if (def.kind === "artifact") {
    const owned = new Set(state.artifacts.map((a) => a.defId));
    const pool = ARTIFACTS.filter((a) => !owned.has(a.id));
    const picks = rng.shuffle(pool.length >= def.choices ? pool : ARTIFACTS).slice(0, def.choices);
    picks.forEach((a, i) => {
      const stickers = rollStakeStickers(state.stake, rng);
      options.push({
        uid: `bo_${i}_${a.id}`,
        kind: "artifact",
        defId: a.id,
        edition: rollEdition(rng, state.editionRateMult, true),
        ...stickers
      });
    });
  } else if (def.kind === "talisman") {
    rng.shuffle(TALISMANS).slice(0, def.choices).forEach((t, i) => {
      options.push({ uid: `bo_${i}_${t.id}`, kind: "consumable", defId: t.id });
    });
  } else if (def.kind === "manual") {
    const avail = MANUALS.filter((m) => !HAND_DEFINITIONS[m.handType ].secret || state.discoveredSecrets.includes(m.handType ));
    rng.shuffle(avail).slice(0, def.choices).forEach((m, i) => {
      options.push({ uid: `bo_${i}_${m.id}`, kind: "consumable", defId: m.id });
    });
  } else if (def.kind === "forbidden") {
    rng.shuffle(FORBIDDEN_ARTS).slice(0, def.choices).forEach((f, i) => {
      options.push({ uid: `bo_${i}_${f.id}`, kind: "consumable", defId: f.id });
    });
  } else if (def.kind === "spirit_card") {
    for (let i = 0; i < def.choices; i++) {
      const card             = {
        id: `c_${state.nextCardUid++}`,
        suit: rng.pick(SUITS),
        rank: rng.pick(RANKS),
        enhancement: rng.chance(0.75) ? rng.pick(ENHANCEMENTS) : "none",
        edition: rollEdition(rng, state.editionRateMult * 2, false),
        seal: rng.chance(0.35) ? rng.pick(SEALS) : "none",
        bonusQi: rng.chance(0.3) ? 10 : 0
      };
      options.push({ uid: `bo_${i}_${card.id}`, kind: "spirit_card", card });
    }
  }

  state.openBooster = {
    packId: def.id,
    packName: def.name,
    picksRemaining: def.picks,
    options
  };
  state.rngState = rng.getState();
  return { ok: true, message: `已开启「${def.name}」，请任选 ${def.picks} 项` };
}

/** 从已开启的秘境卡包中选择 1 项奖励 */
export function pickBoosterOption(state          , optionUid        )                                   {
  if (!state.openBooster) return { ok: false, message: "当前没有已开启的秘境卡包" };
  const idx = state.openBooster.options.findIndex((o) => o.uid === optionUid);
  if (idx === -1) return { ok: false, message: "选项不存在" };
  const opt = state.openBooster.options[idx];

  let message = "";
  if (opt.kind === "artifact" && opt.defId) {
    const extraSlot = opt.edition === "void" ? 1 : 0;
    if (state.artifacts.length >= getEffectiveArtifactLimit(state) + extraSlot) {
      return { ok: false, message: "本命法宝栏已满，请先出售 1 件法宝或跳过卡包" };
    }
    state.artifacts.push({
      instanceId: `a_${state.nextArtifactUid++}`,
      defId: opt.defId,
      edition: opt.edition ?? "base",
      binding: opt.binding,
      perishableTurns: opt.perishableTurns,
      rental: opt.rental,
      state: {}
    });
    message = `秘匣得宝：「${ARTIFACT_MAP[opt.defId]?.name ?? opt.defId}」`;
  } else if (opt.kind === "consumable" && opt.defId) {
    const cDef = CONSUMABLE_MAP[opt.defId];
    if (cDef?.kind === "manual" && cDef.handType) {
      state.handLevels[cDef.handType] = (state.handLevels[cDef.handType] ?? 1) + 1;
      state.consumablesUsed += 1;
      state.lastConsumableId = cDef.id;
      message = `玉匣参悟：「${HAND_DEFINITIONS[cDef.handType].name}」升至 Lv.${state.handLevels[cDef.handType]}`;
    } else {
      if (state.consumables.length >= state.maxConsumableSlots) {
        return { ok: false, message: "符箓/消耗槽已满，请先使用或跳过卡包" };
      }
      state.consumables.push(opt.defId);
      message = `收入囊中：「${cDef?.name ?? opt.defId}」`;
    }
  } else if (opt.kind === "spirit_card" && opt.card) {
    state.deck.push(opt.card);
    message = `灵牌入库：「${SUIT_META[opt.card.suit].name}·${RANK_META[opt.card.rank].title}」`;
  }

  state.openBooster.options.splice(idx, 1);
  state.openBooster.picksRemaining -= 1;
  if (state.openBooster.picksRemaining <= 0) {
    state.openBooster = null;
  }
  return { ok: true, message };
}

export function skipBoosterPack(state          )       {
  state.openBooster = null;
}

export function sellArtifact(state          , instanceId        )         {
  const idx = state.artifacts.findIndex((a) => a.instanceId === instanceId);
  if (idx === -1) return 0;
  if (state.artifacts[idx].binding) return -1; // 道契绑定法宝不可出售
  const [removed] = state.artifacts.splice(idx, 1);
  const baseCost = removed.rental ? 1 : (ARTIFACT_MAP[removed.defId]?.cost ?? 4);
  const refund = Math.max(1, Math.floor(baseCost / 2));
  state.spiritStones += refund;

  // 第 8 境终劫「碧落枯荣劫」：出售 1 件本命法宝立即破除全牌封禁！
  if (state.phase === "player_turn" && state.blindIndex === 2 && state.activeBossId === "boss_final_jade_leaf" && !state.bossDisabled) {
    state.bossDisabled = true;
    for (const c of [...state.hand, ...state.drawPile, ...state.discardPile]) {
      c.debuffed = false;
    }
  }
  return refund;
}

/** 飞升通关后开启「无尽仙界模式」（Ante 9+ 指数挑战） */
export function enterEndlessMode(state          )           {
  if (state.phase !== "victory") {
    throw new Error(`Cannot enter endless mode in phase ${state.phase}`);
  }
  state.endlessMode = true;
  const rng = new SeededRng(state.rngState);
  const availableFruits = DAO_FRUITS.filter((f) => !state.daoFruits.includes(f.id));
  const pool = availableFruits.length >= 2 ? availableFruits : DAO_FRUITS;
  state.breakthroughChoices = rng.shuffle(pool).slice(0, 2).map((f) => f.id);
  state.phase = "breakthrough";
  state.rngState = rng.getState();
  return state;
}

export function rerollShop(state          )                                   {
  if (state.phase !== "shop") return { ok: false, reason: "当前不在坊市中" };
  if (state.freeRerollsThisShop > 0) {
    state.freeRerollsThisShop -= 1;
  } else {
    if (state.spiritStones < state.rerollCost) {
      return { ok: false, reason: `灵石不足（刷新需 ${state.rerollCost} 灵石）` };
    }
    state.spiritStones -= state.rerollCost;
    state.rerollCost += 1;
  }
  const rng = new SeededRng(state.rngState);
  state.shopItems = generateShopStock(state, rng);
  state.rngState = rng.getState();
  return { ok: true };
}

export function useConsumable(
  state          ,
  consumableIndex        ,
  selectedCardIds           = []
)                                   {
  const defId = state.consumables[consumableIndex];
  if (!defId) return { ok: false, message: "消耗品不存在" };
  const def = CONSUMABLE_MAP[defId];
  if (!def) return { ok: false, message: "未知消耗品定义" };

  const minSel = def.minSelect ?? 0;
  const maxSel = def.maxSelect ?? 0;
  if (minSel > 0 && (selectedCardIds.length < minSel || selectedCardIds.length > maxSel)) {
    return { ok: false, message: `请选择 ${minSel}–${maxSel} 张灵牌` };
  }

  const rng = new SeededRng(state.rngState);
  const targets = selectedCardIds
    .map((id) => state.hand.find((c) => c.id === id))
    .filter((c)                  => Boolean(c));
  const syncDeckCard = (card            ) => {
    const inDeck = state.deck.find((d) => d.id === card.id);
    if (inDeck) {
      inDeck.suit = card.suit;
      inDeck.rank = card.rank;
      inDeck.enhancement = card.enhancement;
      inDeck.edition = card.edition;
      inDeck.seal = card.seal;
      inDeck.bonusQi = card.bonusQi;
    }
  };

  let message = `已施展「${def.name}」`;

  if (def.kind === "manual" && def.handType) {
    state.handLevels[def.handType] = (state.handLevels[def.handType] ?? 1) + 1;
    message = `${def.name}：${HAND_DEFINITIONS[def.handType].name} 升至 Lv.${state.handLevels[def.handType]}`;
  } else if (defId === "t_jade") {
    targets.forEach((c) => { c.enhancement = "jade"; syncDeckCard(c); });
  } else if (defId === "t_cinnabar") {
    targets.forEach((c) => { c.enhancement = "cinnabar"; syncDeckCard(c); });
  } else if (defId === "t_chaos") {
    targets.forEach((c) => { c.enhancement = "chaos"; syncDeckCard(c); });
  } else if (defId === "t_glass") {
    targets.forEach((c) => { c.enhancement = "glass"; syncDeckCard(c); });
  } else if (defId === "t_iron") {
    targets.forEach((c) => { c.enhancement = "iron"; syncDeckCard(c); });
  } else if (defId === "t_stone") {
    targets.forEach((c) => { c.enhancement = "stone"; syncDeckCard(c); });
  } else if (defId === "t_gold") {
    targets.forEach((c) => { c.enhancement = "gold"; syncDeckCard(c); });
  } else if (defId === "t_lucky") {
    targets.forEach((c) => { c.enhancement = "lucky"; syncDeckCard(c); });
  } else if (defId === "t_upgrade_rank") {
    targets.forEach((c) => { if (c.rank < 14) c.rank = (c.rank + 1)            ; syncDeckCard(c); });
  } else if (defId === "t_purge") {
    const purgeIds = new Set(targets.map((t) => t.id));
    state.hand = state.hand.filter((c) => !purgeIds.has(c.id));
    state.deck = state.deck.filter((c) => !purgeIds.has(c.id));
  } else if (defId === "t_wealth") {
    const bonus = Math.min(20, state.spiritStones);
    state.spiritStones += bonus;
    message = `点石成金：获得 +${bonus} 灵石`;
  } else if (defId === "t_purify") {
    state.innerDemon = clampDemon(state.innerDemon - 2);
    state.spiritStones += 4;
    message = `清心符：心魔 -2（当前 ${state.innerDemon}），灵石 +4`;
  } else if (defId === "t_suit_shift" && targets.length > 0) {
    const targetSuit = targets.length === 1 ? SUIT_META[targets[0].suit].generates : targets[0].suit;
    targets.forEach((c) => { c.suit = targetSuit; syncDeckCard(c); });
    message = `洗灵根符：已转为「${SUIT_META[targetSuit].name}」灵根`;
  } else if (defId === "t_suit_water" || defId === "t_suit_wood" || defId === "t_suit_fire" || defId === "t_suit_metal") {
    const suit = defId.replace("t_suit_", "")               ;
    targets.forEach((c) => { c.suit = suit; syncDeckCard(c); });
    message = `${def.name}：已转为「${SUIT_META[suit].name}」灵根`;
  } else if (defId === "t_transform" && targets.length === 2) {
    const [left, right] = targets;
    left.suit = right.suit;
    left.rank = right.rank;
    left.enhancement = right.enhancement;
    left.edition = right.edition;
    left.seal = right.seal;
    left.bonusQi = right.bonusQi;
    syncDeckCard(left);
    message = "移花接木：左侧灵牌已完美复刻右侧灵牌";
  } else if (defId === "t_temperance") {
    const sum = state.artifacts.reduce((acc, a) => acc + Math.max(1, Math.floor((ARTIFACT_MAP[a.defId]?.cost ?? 4) / 2)), 0);
    const gain = Math.min(35, sum);
    state.spiritStones += gain;
    message = `法宝聚财符：获得 +${gain} 灵石`;
  } else if (defId === "t_wheel") {
    const eligible = state.artifacts.filter((a) => a.edition === "base");
    if (eligible.length === 0) return { ok: false, message: "没有可点化的基础法宝" };
    if (rng.chance(1 / 3)) {
      const picked = rng.pick(eligible);
      picked.edition = rng.pick(["golden_glow", "cyan_lotus", "purple_qi"]);
      message = `天机轮盘大吉！「${ARTIFACT_MAP[picked.defId]?.name}」获器韵异象！`;
    } else {
      message = "天机轮盘未中（惜哉）";
    }
  } else if (defId === "t_echo_last") {
    if (!state.lastConsumableId || state.lastConsumableId === "t_echo_last") {
      return { ok: false, message: "尚无可复刻的上一张符箓/功法" };
    }
    state.consumables.splice(consumableIndex, 1);
    state.consumables.push(state.lastConsumableId);
    state.consumablesUsed += 1;
    state.rngState = rng.getState();
    return { ok: true, message: `玄影复刻：已生成「${CONSUMABLE_MAP[state.lastConsumableId]?.name}」` };
  } else if (defId === "t_conjure_artifact") {
    if (state.artifacts.length >= getEffectiveArtifactLimit(state)) {
      return { ok: false, message: "本命法宝栏已满" };
    }
    const owned = new Set(state.artifacts.map((a) => a.defId));
    const pool = ARTIFACTS.filter((a) => !owned.has(a.id) && (a.rarity === "mortal" || a.rarity === "spirit"));
    const picked = rng.pick(pool.length > 0 ? pool : ARTIFACTS);
    state.artifacts.push({ instanceId: `a_${state.nextArtifactUid++}`, defId: picked.id, edition: "base", state: {} });
    message = `聚宝招仙：召唤法宝「${picked.name}」`;
  } else if (defId === "f_blood_pact") {
    const eligible = state.artifacts.filter((a) => a.edition === "base");
    if (eligible.length === 0) return { ok: false, message: "没有可附魔的基础法宝" };
    const picked = rng.pick(eligible);
    picked.edition = "purple_qi";
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = `血祭禁术：「${ARTIFACT_MAP[picked.defId]?.name}」获紫气东来(×1.5)，心魔 +2`;
  } else if (defId === "f_void_vessel") {
    const eligible = state.artifacts.filter((a) => a.edition === "base");
    if (eligible.length === 0) return { ok: false, message: "没有可附魔的基础法宝" };
    const picked = rng.pick(eligible);
    picked.edition = "void";
    state.maxHandSize = Math.max(5, state.maxHandSize - 1);
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = `虚空秘卷：「${ARTIFACT_MAP[picked.defId]?.name}」化为虚空藏器(+1槽)，手牌上限-1，心魔+2`;
  } else if (defId === "f_retrigger_seal" && targets.length === 1) {
    targets[0].seal = "retrigger";
    syncDeckCard(targets[0]);
    state.innerDemon = clampDemon(state.innerDemon + 1);
    message = "重霄道印卷：铭刻重霄印成功，心魔 +1";
  } else if (defId === "f_gold_seal" && targets.length === 1) {
    targets[0].seal = "spirit_stone";
    syncDeckCard(targets[0]);
    state.innerDemon = clampDemon(state.innerDemon + 1);
    message = "灵石道印卷：铭刻灵石印成功，心魔 +1";
  } else if (defId === "f_manual_seal" && targets.length === 1) {
    targets[0].seal = "manual";
    syncDeckCard(targets[0]);
    state.innerDemon = clampDemon(state.innerDemon + 1);
    message = "悟道印秘卷：铭刻悟道印成功，心魔 +1";
  } else if (defId === "f_talisman_seal" && targets.length === 1) {
    targets[0].seal = "talisman";
    syncDeckCard(targets[0]);
    state.innerDemon = clampDemon(state.innerDemon + 1);
    message = "画符印秘卷：铭刻画符印成功，心魔 +1";
  } else if (defId === "f_soul_duplicate" && targets.length === 1) {
    const src = targets[0];
    const clone             = { ...src, id: `c_${state.nextCardUid++}`, bonusQi: src.bonusQi + 15 };
    state.deck.push(clone);
    state.hand.push({ ...clone });
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = "分魂秘术：复制灵牌并赋予 +15 灵力，心魔 +2";
  } else if (defId === "f_black_hole") {
    for (const ht of Object.keys(HAND_DEFINITIONS)                 ) {
      state.handLevels[ht] = (state.handLevels[ht] ?? 1) + 1;
    }
    state.innerDemon = clampDemon(state.innerDemon + 3);
    message = "太初混沌劫：全部 12 阶道法神通 +1 级，心魔 +3";
  } else if (defId === "f_unify_suit") {
    const suit = rng.pick(SUITS);
    state.hand.forEach((c) => { c.suit = suit; syncDeckCard(c); });
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = `万象归一：全部手牌同化为「${SUIT_META[suit].name}」，心魔 +2`;
  } else if (defId === "f_unify_rank") {
    const rank = rng.pick(RANKS);
    state.hand.forEach((c) => { c.rank = rank; syncDeckCard(c); });
    state.maxHandSize = Math.max(5, state.maxHandSize - 1);
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = `同阶夺舍：全部手牌化为「${RANK_META[rank].title}」，手牌上限 -1，心魔 +2`;
  } else if (defId === "f_immortal_crown") {
    if (state.hand.length > 0) {
      const victim = rng.pick(state.hand);
      state.hand = state.hand.filter((c) => c.id !== victim.id);
      state.deck = state.deck.filter((c) => c.id !== victim.id);
    }
    for (let i = 0; i < 3; i++) {
      const added             = {
        id: `c_${state.nextCardUid++}`,
        suit: rng.pick(SUITS),
        rank: rng.pick([11, 12, 13]              ),
        enhancement: rng.pick(["jade", "cinnabar", "glass", "iron"]),
        edition: "base",
        seal: "none",
        bonusQi: 0
      };
      state.deck.push(added);
    }
    state.innerDemon = clampDemon(state.innerDemon + 2);
    message = "血脉飞仙术：献祭 1 张手牌，注入 3 张强化仙位牌，心魔 +2";
  } else if (defId === "f_artifact_clone") {
    if (state.artifacts.length === 0) return { ok: false, message: "没有可复制的本命法宝" };
    const src = rng.pick(state.artifacts);
    state.artifacts.push({
      instanceId: `a_${state.nextArtifactUid++}`,
      defId: src.defId,
      edition: src.edition === "void" ? "base" : src.edition,
      state: { ...src.state }
    });
    state.innerDemon = clampDemon(state.innerDemon + 3);
    message = `祭宝分身：复制「${ARTIFACT_MAP[src.defId]?.name}」入栏，心魔 +3`;
  }

  state.consumables.splice(consumableIndex, 1);
  state.consumablesUsed += 1;
  state.lastConsumableId = defId;
  state.rngState = rng.getState();
  return { ok: true, message };
}

export function leaveShop(state          )           {
  if (state.phase !== "shop") {
    throw new Error(`Cannot leave shop in phase ${state.phase}`);
  }
  const rng = new SeededRng(state.rngState);
  state.openBooster = null;

  if (state.blindIndex === 2) {
    state.ante += 1;
    state.blindIndex = 0;
    state.activeBossId = pickBossForAnte(state.ante, rng);
    state.skipTagsForAnte = rollSkipTags(rng);
    state.shopVoucherId = pickVoucherForAnte(state, rng);
    state.shopVoucherSold = false;
  } else {
    state.blindIndex = (state.blindIndex + 1)             ;
  }

  state.targetScore = getBlindTargetScore(state.ante, state.blindIndex, state.activeBossId, state.stake);
  state.phase = "realm_select";
  state.rngState = rng.getState();
  return state;
}

export { ALL_CONSUMABLES };

             
                   
               
              
          
                 
           
             
            
                    
import { RANK_META } from "./types.js";
import { evaluateDaoHand, getHandStatsAtLevel, HAND_DEFINITIONS } from "./hand-evaluator.js";
import { ARTIFACT_MAP, BOSS_MAP, SECT_MAP } from "./data/content.js";
import { SeededRng } from "./rng.js";

function clampDemon(value        )         {
  return Math.max(0, Math.min(10, Math.round(value)));
}

/**
 * 对齐 Balatro 官方大数显示规范：
 * - < 1e11（千亿以下）：千分位常规数字
 * - >= 1e11（千亿及以上）：科学计数法（如 1.23e11）
 * - IEEE-754 浮点溢出（> 1.797e308 -> Infinity / NaN）：显示 naneinf
 */
export function formatDaoScore(value        )         {
  if (!Number.isFinite(value) || Number.isNaN(value)) return "naneinf";
  if (Math.abs(value) >= 1e11) {
    return value.toExponential(2).replace("e+", "e");
  }
  return Math.round(value).toLocaleString("en-US");
}

export function formatDaoMult(value        )         {
  if (!Number.isFinite(value) || Number.isNaN(value)) return "naneinf";
  if (Math.abs(value) >= 1e11) {
    return value.toExponential(2).replace("e+", "e");
  }
  const rounded = Number(value.toFixed(2));
  return Number.isInteger(rounded) ? rounded.toLocaleString("en-US") : String(rounded);
}

function getArtifactRules(defId        )                 {
  const def = ARTIFACT_MAP[defId];
  if (!def) return [];
  const rules                 = [];
  if (def.rule) rules.push(def.rule);
  if (def.extraRule) rules.push(def.extraRule);
  return rules;
}

function applyCardEdition(
  edition         ,
  sourceId        ,
  labelPrefix        ,
  ctx                                                    
)       {
  if (edition === "golden_glow") {
    ctx.qi += 50;
    ctx.events.push({
      step: "card_score",
      sourceId,
      label: `${labelPrefix}·金光 +50灵力`,
      deltaQi: 50,
      currentQi: ctx.qi,
      currentMult: ctx.mult
    });
  } else if (edition === "cyan_lotus") {
    ctx.mult += 10;
    ctx.events.push({
      step: "card_score",
      sourceId,
      label: `${labelPrefix}·青莲 +10悟道`,
      deltaMult: 10,
      currentQi: ctx.qi,
      currentMult: ctx.mult
    });
  } else if (edition === "purple_qi") {
    ctx.mult = Number((ctx.mult * 1.5).toFixed(4));
    ctx.events.push({
      step: "card_score",
      sourceId,
      label: `${labelPrefix}·紫气东来 ×1.5`,
      xMult: 1.5,
      currentQi: ctx.qi,
      currentMult: ctx.mult
    });
  }
}

function isPairFamily(ht             )          {
  return ht === "pair" || ht === "two_pair" || ht === "full_house" || ht === "flush_house";
}

function isFlushFamily(ht             )          {
  return ht === "flush" || ht === "straight_flush" || ht === "flush_house" || ht === "flush_five";
}

function getResourceValue(state          , resource        , handType             )         {
  switch (resource) {
    case "discardsLeft": return state.discardsLeft;
    case "handsLeft": return state.handsLeft;
    case "spiritStones": return state.spiritStones;
    case "emptyArtifactSlots": {
      const voidCount = state.artifacts.filter((a) => a.edition === "void").length;
      return Math.max(0, state.maxArtifactSlots + voidCount - state.artifacts.length);
    }
    case "deckSizeAbove52": return Math.max(0, state.deck.length - 52);
    case "deckMissingBelow52": return Math.max(0, 52 - state.deck.length);
    case "enhancedInDeck": return state.deck.filter((c) => c.enhancement !== "none").length;
    case "stoneJadeInDeck": return state.deck.filter((c) => c.enhancement === "stone" || c.enhancement === "jade").length;
    case "daoFruits": return state.daoFruits.length;
    case "vouchers": return state.vouchers.length;
    case "consumablesUsed": return state.consumablesUsed;
    case "handPlayCount": return state.handPlayCounts[handType] ?? 0;
    case "skipsCount": return state.skipsCount;
    default: return 0;
  }
}

function applyBonus(
  ctx                                                    ,
  step                    ,
  sourceId        ,
  label        ,
  qi         ,
  mult         ,
  xMult         
)       {
  const parts           = [];
  if (qi && qi !== 0) {
    ctx.qi += qi;
    parts.push(`+${qi}灵力`);
  }
  if (mult && mult !== 0) {
    ctx.mult += mult;
    parts.push(`+${mult}悟道`);
  }
  if (xMult && xMult > 1) {
    ctx.mult = Number((ctx.mult * xMult).toFixed(4));
    parts.push(`×${Number(xMult.toFixed(2))}道韵`);
  }
  if (parts.length > 0) {
    ctx.events.push({
      step,
      sourceId,
      label: `${label} ${parts.join(" ")}`,
      deltaQi: qi,
      deltaMult: mult,
      xMult: xMult && xMult > 1 ? xMult : undefined,
      currentQi: ctx.qi,
      currentMult: ctx.mult
    });
  }
}

/** 触发单件法宝在 Step 6（从左到右）的独立结算规则，支持被复制法宝调用 */
function triggerIndependentArtifact(
  defId        ,
  artifact                  ,
  state          ,
  handType             ,
  playedCount        ,
  synergyLinks        ,
  ctx                                                    ,
  labelOverride         
)       {
  const def = ARTIFACT_MAP[defId];
  const label = labelOverride ?? def?.name ?? defId;
  const rules = getArtifactRules(defId);

  for (const rule of rules) {
    switch (rule.kind) {
      case "flat":
        applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        break;
      case "hand_match":
        if (rule.hands.includes(handType)) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        }
        break;
      case "synergy_per_link":
        if (synergyLinks > 0) {
          const dq = rule.qi ? rule.qi * synergyLinks : undefined;
          const dm = rule.mult ? rule.mult * synergyLinks : undefined;
          const xm = rule.xMultPerLink ? Number((1 + rule.xMultPerLink * synergyLinks).toFixed(4)) : undefined;
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, dq, dm, xm);
        }
        break;
      case "synergy_resonance":
        if (synergyLinks >= rule.minLinks) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, `${label}(阵鸣)`, rule.qi, rule.mult, rule.xMult);
        }
        break;
      case "demon_threshold": {
        const okMax = rule.maxDemon === undefined || state.innerDemon <= rule.maxDemon;
        const okMin = rule.minDemon === undefined || state.innerDemon >= rule.minDemon;
        if (okMax && okMin) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        }
        break;
      }
      case "demon_linear":
        if (state.innerDemon > 0) {
          const dq = rule.qiPerDemon ? rule.qiPerDemon * state.innerDemon : undefined;
          const dm = rule.multPerDemon ? rule.multPerDemon * state.innerDemon : undefined;
          const xm = rule.xMultPerDemon ? Number((1 + rule.xMultPerDemon * state.innerDemon).toFixed(4)) : undefined;
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, `${label}(心魔${state.innerDemon})`, dq, dm, xm);
        }
        break;
      case "per_resource": {
        const val = getResourceValue(state, rule.resource, handType);
        if (val > 0) {
          const dq = rule.qiPer ? rule.qiPer * val : undefined;
          const dm = rule.multPer ? rule.multPer * val : undefined;
          const xm = rule.xMultPer ? Number((1 + rule.xMultPer * val).toFixed(4)) : undefined;
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, dq, dm, xm);
        }
        break;
      }
      case "last_hand":
        if (state.handsLeft === 0) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        }
        break;
      case "first_hand":
        if (state.handsPlayedThisRound === 1) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        }
        break;
      case "max_cards_played":
        if (playedCount <= rule.maxCards) {
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, rule.qi, rule.mult, rule.xMult);
        }
        break;
      case "scaling": {
        const q = artifact.state.qi ?? 0;
        const m = artifact.state.mult ?? 0;
        const xm = artifact.state.xMult ? Number((1 + artifact.state.xMult).toFixed(4)) : undefined;
        applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, q || undefined, m || undefined, xm);
        break;
      }
      case "special": {
        if (rule.id === "saint_jade_tablet" && state.innerDemon === 0 && state.handsLeft > 0) {
          const xm = Number((1 + state.handsLeft * 0.4).toFixed(4));
          applyBonus(ctx, "artifact_trigger", artifact.instanceId, label, undefined, undefined, xm);
        }
        break;
      }
      default:
        break;
    }
  }
}

/**
 * 严格 7 步确定性结算管道（覆盖 M2 全 84 法宝 / 18 天劫 Boss / 16 破境道果 / 五行相生 / 正魔心魔）
 */
export function resolveScorePipeline(
  state          ,
  playedCards              ,
  heldCards              
)                                     {
  const rng = new SeededRng(state.rngState);
  const events               = [];

  // Step 1: 牌型定阶
  const evalRes = evaluateDaoHand(playedCards);
  const handType = evalRes.handType;
  const handDef = HAND_DEFINITIONS[handType];
  if (handDef.secret && !state.discoveredSecrets.includes(handType)) {
    state.discoveredSecrets.push(handType);
  }

  const level = state.handLevels[handType] ?? 1;
  const baseStats = getHandStatsAtLevel(handType, level);
  const ctx = { qi: baseStats.qi, mult: baseStats.mult, events };

  events.push({
    step: "hand_identified",
    label: `${handDef.name} Lv.${level}`,
    currentQi: ctx.qi,
    currentMult: ctx.mult
  });

  // Step 2: 天劫 Boss 前置检定
  if (state.blindIndex === 2 && state.activeBossId && !state.bossDisabled) {
    const boss = BOSS_MAP[state.activeBossId];
    if (state.activeBossId === "boss_five_only" && playedCards.length < 5) {
      events.push({
        step: "boss_blocked",
        sourceId: boss.id,
        label: `${boss.name}：必须出满 5 张灵牌！`,
        currentQi: 0,
        currentMult: 0
      });
      state.rngState = rng.getState();
      return {
        allowed: false,
        blockedReason: `${boss.name}：必须出满 5 张灵牌`,
        handType,
        synergyLinks: 0,
        finalQi: 0,
        finalMult: 0,
        handScore: 0,
        roundScore: state.roundScore,
        targetScore: state.targetScore,
        shatteredCardIds: [],
        events
      };
    }
    if (
      state.activeBossId === "boss_no_repeat" &&
      state.playedHandTypesThisRound.includes(handType)
    ) {
      events.push({
        step: "boss_blocked",
        sourceId: boss.id,
        label: `${boss.name}：不可重复打出「${handDef.name}」！`,
        currentQi: 0,
        currentMult: 0
      });
      state.rngState = rng.getState();
      return {
        allowed: false,
        blockedReason: `${boss.name}：不可重复打出「${handDef.name}」`,
        handType,
        synergyLinks: 0,
        finalQi: 0,
        finalMult: 0,
        handScore: 0,
        roundScore: state.roundScore,
        targetScore: state.targetScore,
        shatteredCardIds: [],
        events
      };
    }
    if (state.activeBossId === "boss_degrade_hand" && (state.handLevels[handType] ?? 1) > 1) {
      state.handLevels[handType] = Math.max(1, state.handLevels[handType] - 1);
      events.push({
        step: "boss_blocked",
        sourceId: boss.id,
        label: `散功魔劫：「${handDef.name}」降至 Lv.${state.handLevels[handType]}`,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
    }
  }

  state.playedHandTypesThisRound.push(handType);
  state.handsPlayedThisRound += 1;
  state.handPlayCounts[handType] = (state.handPlayCounts[handType] ?? 0) + 1;

  // 破境道果基础被动（冰心玉露 / 大道悟心）
  if (state.daoFruits.includes("fruit_pure_heart")) {
    applyBonus(ctx, "element_synergy", "fruit_pure_heart", "冰心玉露果", 15);
  }
  if (state.daoFruits.includes("fruit_base_mult")) {
    applyBonus(ctx, "element_synergy", "fruit_base_mult", "大道悟心果", undefined, 6);
  }

  // 成长型法宝前置累积
  for (const art of state.artifacts) {
    if (art.disabled) continue;
    for (const rule of getArtifactRules(art.defId)) {
      if (rule.kind !== "scaling") continue;
      const shouldGrow =
        rule.trigger === "play" ||
        (rule.trigger === "play_demon_ge_4" && state.innerDemon >= 4) ||
        (rule.trigger === "play_synergy" && evalRes.synergyLinks > 0) ||
        (rule.trigger === "play_pair" && isPairFamily(handType)) ||
        (rule.trigger === "play_flush" && isFlushFamily(handType)) ||
        (rule.trigger === "play_straight" && (handType === "straight" || handType === "straight_flush"));

      if (shouldGrow) {
        if (rule.deltaQi) art.state.qi = (art.state.qi ?? 0) + rule.deltaQi;
        if (rule.deltaMult) art.state.mult = (art.state.mult ?? 0) + rule.deltaMult;
        if (rule.deltaXMult) art.state.xMult = Number(((art.state.xMult ?? 0) + rule.deltaXMult).toFixed(4));
        if (rule.demonDelta) {
          state.innerDemon = clampDemon(state.innerDemon + rule.demonDelta);
          events.push({
            step: "demon_effect",
            sourceId: art.instanceId,
            label: `${ARTIFACT_MAP[art.defId]?.name ?? art.defId} 催动魔气：心魔 +${rule.demonDelta}`,
            deltaDemon: rule.demonDelta,
            currentQi: ctx.qi,
            currentMult: ctx.mult
          });
        }
      }
    }
  }

  // Step 3: 差异化 A — 五行相生排阵（五行道院每段额外 +6 灵力）
  const sectSynergyBonus = SECT_MAP[state.sectId]?.synergyBonusQi ?? 0;
  const perLinkQi = (state.daoFruits.includes("fruit_wuxing_boost") ? 22 : 12) + sectSynergyBonus;
  const resonanceMult = state.daoFruits.includes("fruit_wuxing_mult") ? 1.5 : 1.25;
  if (evalRes.synergyLinks > 0) {
    const gainQi = evalRes.synergyLinks * perLinkQi;
    ctx.qi += gainQi;
    events.push({
      step: "element_synergy",
      label: `五行相生 ×${evalRes.synergyLinks}段 +${gainQi}灵力`,
      deltaQi: gainQi,
      currentQi: ctx.qi,
      currentMult: ctx.mult
    });
    if (evalRes.isFiveElementResonance) {
      ctx.mult = Number((ctx.mult * resonanceMult).toFixed(4));
      events.push({
        step: "element_synergy",
        label: `五行阵鸣（相生≥3段）×${resonanceMult}道韵`,
        xMult: resonanceMult,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
    }
  }

  // 检测全局重触发类法宝（悬空重鸣铃 / 仙乐震天鼓）
  const hasRetriggerFirst = state.artifacts.some(
    (a) => !a.disabled && getArtifactRules(a.defId).some((r) => r.kind === "retrigger_first_card")
  );
  const hasRetriggerImmortal = state.artifacts.some(
    (a) => !a.disabled && getArtifactRules(a.defId).some((r) => r.kind === "retrigger_immortal_cards")
  );

  // Step 4: 计分灵牌逐张结算（从左到右）
  const scoringSet = new Set(evalRes.scoringCardIds);
  const scoringCards = playedCards.filter((c) => scoringSet.has(c.id));
  const shatteredCardIds           = [];

  for (let cIdx = 0; cIdx < scoringCards.length; cIdx++) {
    const card = scoringCards[cIdx];
    if (card.debuffed) {
      events.push({
        step: "card_score",
        sourceId: card.id,
        label: `${RANK_META[card.rank].title}（天劫封禁）`,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
      continue;
    }

    if (state.blindIndex === 2 && state.activeBossId === "boss_greed_tax" && !state.bossDisabled && state.spiritStones > 0) {
      state.spiritStones -= 1;
      events.push({
        step: "card_score",
        sourceId: card.id,
        label: "散财雷劫 -1灵石",
        deltaStones: -1,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
    }

    let triggers = 1;
    if (card.seal === "retrigger") triggers += 1;
    if (cIdx === 0 && hasRetriggerFirst) triggers += 1;
    if (hasRetriggerImmortal && RANK_META[card.rank].isImmortal && card.enhancement !== "stone") triggers += 1;

    for (let t = 0; t < triggers; t++) {
      const cardLabel = card.enhancement === "stone" ? "镇山石" : `${RANK_META[card.rank].short}品`;
      const baseQi = card.enhancement === "stone" ? 50 : RANK_META[card.rank].baseQi + card.bonusQi;
      ctx.qi += baseQi;
      events.push({
        step: "card_score",
        sourceId: card.id,
        label: `${cardLabel}${t > 0 ? "·重触发" : ""} +${baseQi}灵力`,
        deltaQi: baseQi,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });

      if (card.enhancement === "jade") {
        applyBonus(ctx, "card_score", card.id, `${cardLabel}·灵玉`, 30);
      } else if (card.enhancement === "cinnabar") {
        applyBonus(ctx, "card_score", card.id, `${cardLabel}·朱砂`, undefined, 4);
      } else if (card.enhancement === "glass") {
        applyBonus(ctx, "card_score", card.id, `${cardLabel}·琉璃`, undefined, undefined, 2);
      } else if (card.enhancement === "lucky") {
        if (rng.chance(0.2)) {
          applyBonus(ctx, "card_score", card.id, `${cardLabel}·气运大吉`, undefined, 20);
        }
        if (rng.chance(1 / 15)) {
          state.spiritStones += 20;
          events.push({
            step: "card_score",
            sourceId: card.id,
            label: `${cardLabel}·气运横财 +20灵石`,
            deltaStones: 20,
            currentQi: ctx.qi,
            currentMult: ctx.mult
          });
        }
      }

      applyCardEdition(card.edition, card.id, cardLabel, ctx);

      if (card.seal === "spirit_stone") {
        state.spiritStones += 3;
        events.push({
          step: "card_score",
          sourceId: card.id,
          label: `${cardLabel}·灵石印 +3灵石`,
          deltaStones: 3,
          currentQi: ctx.qi,
          currentMult: ctx.mult
        });
      }

      // 声明式 onCardScored 法宝钩子（从左到右）
      for (const art of state.artifacts) {
        if (art.disabled) continue;
        const aName = ARTIFACT_MAP[art.defId]?.name ?? art.defId;
        for (const rule of getArtifactRules(art.defId)) {
          if (rule.kind === "card_suit" && card.enhancement !== "stone") {
            if (card.enhancement === "chaos" || rule.suits.includes(card.suit)) {
              applyBonus(ctx, "artifact_trigger", art.instanceId, aName, rule.qi, rule.mult, rule.xMult);
            }
          } else if (rule.kind === "card_rank" && card.enhancement !== "stone") {
            const rankOk =
              (rule.immortalOnly && RANK_META[card.rank].isImmortal) ||
              (rule.ranks !== undefined && rule.ranks.includes(card.rank));
            if (rankOk) {
              applyBonus(ctx, "artifact_trigger", art.instanceId, aName, rule.qi, rule.mult, rule.xMult);
            }
          } else if (rule.kind === "card_enhancement") {
            if (rule.enhancements.includes(card.enhancement)) {
              applyBonus(ctx, "artifact_trigger", art.instanceId, aName, rule.qi, rule.mult, rule.xMult);
            }
          } else if (rule.kind === "card_edition") {
            if (card.edition !== "base") {
              applyBonus(ctx, "artifact_trigger", art.instanceId, aName, rule.qi, rule.mult, rule.xMult);
            }
          } else if (rule.kind === "demon_threshold" && rule.perCardQi) {
            const okMax = rule.maxDemon === undefined || state.innerDemon <= rule.maxDemon;
            const okMin = rule.minDemon === undefined || state.innerDemon >= rule.minDemon;
            if (okMax && okMin) {
              applyBonus(ctx, "artifact_trigger", art.instanceId, aName, rule.perCardQi);
            }
          } else if (rule.kind === "special" && rule.id === "dark_mirror_heart" && state.innerDemon >= 3) {
            applyBonus(ctx, "artifact_trigger", art.instanceId, aName, undefined, 4);
          }
        }
      }
    }

    if (card.enhancement === "glass" && rng.chance(0.25)) {
      shatteredCardIds.push(card.id);
      events.push({
        step: "card_shatter",
        sourceId: card.id,
        label: "琉璃剑牌灵气过载碎裂！",
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
    }
  }

  // Step 5: 留存手牌触发（玄铁牌 + 留手类法宝）
  for (const hCard of heldCards) {
    if (hCard.debuffed) continue;
    const triggers = hCard.seal === "retrigger" ? 2 : 1;
    for (let t = 0; t < triggers; t++) {
      if (hCard.enhancement === "iron") {
        applyBonus(ctx, "held_card", hCard.id, "留手玄铁牌", undefined, undefined, 1.5);
      }
      for (const art of state.artifacts) {
        if (art.disabled) continue;
        const aName = ARTIFACT_MAP[art.defId]?.name ?? art.defId;
        for (const rule of getArtifactRules(art.defId)) {
          if (rule.kind !== "held_rank") continue;
          if (art.defId === "peaceful_zither" && state.innerDemon > 2) continue;
          if (art.defId === "hellfire_pearl" && state.innerDemon < 3) continue;
          const rankOk = !rule.ranks || (hCard.enhancement !== "stone" && rule.ranks.includes(hCard.rank));
          const suitOk = !rule.suit || (hCard.enhancement !== "stone" && (hCard.suit === rule.suit || hCard.enhancement === "chaos"));
          const enhOk = !rule.enhancement || hCard.enhancement === rule.enhancement;
          if (rankOk && suitOk && enhOk) {
            applyBonus(ctx, "held_card", art.instanceId, `${aName}(留手)`, rule.qi, rule.mult, rule.xMult);
          }
        }
      }
    }
  }

  // Step 6: 本命法宝栏严格从左向右触发（含灵犀分身镜复制右侧 / 太虚回响镜复制最左）
  for (let i = 0; i < state.artifacts.length; i++) {
    const art = state.artifacts[i];
    if (art.disabled) {
      events.push({
        step: "artifact_trigger",
        sourceId: art.instanceId,
        label: `${ARTIFACT_MAP[art.defId]?.name ?? art.defId}（赤心封印中）`,
        currentQi: ctx.qi,
        currentMult: ctx.mult
      });
      continue;
    }

    const rules = getArtifactRules(art.defId);
    if (rules.some((r) => r.kind === "copy_right")) {
      const right = state.artifacts[i + 1];
      if (right && !right.disabled && !getArtifactRules(right.defId).some((r) => r.kind === "copy_right" || r.kind === "copy_leftmost")) {
        triggerIndependentArtifact(
          right.defId,
          right,
          state,
          handType,
          playedCards.length,
          evalRes.synergyLinks,
          ctx,
          `灵犀分身镜→${ARTIFACT_MAP[right.defId]?.name ?? right.defId}`
        );
      }
    } else if (rules.some((r) => r.kind === "copy_leftmost")) {
      const leftmost = state.artifacts[0];
      if (leftmost && leftmost.instanceId !== art.instanceId && !leftmost.disabled && !getArtifactRules(leftmost.defId).some((r) => r.kind === "copy_right" || r.kind === "copy_leftmost")) {
        triggerIndependentArtifact(
          leftmost.defId,
          leftmost,
          state,
          handType,
          playedCards.length,
          evalRes.synergyLinks,
          ctx,
          `太虚回响镜→${ARTIFACT_MAP[leftmost.defId]?.name ?? leftmost.defId}`
        );
      }
    } else {
      triggerIndependentArtifact(
        art.defId,
        art,
        state,
        handType,
        playedCards.length,
        evalRes.synergyLinks,
        ctx
      );
    }

    applyCardEdition(art.edition, art.instanceId, ARTIFACT_MAP[art.defId]?.name ?? art.defId, ctx);
  }

  // 破境道果天魔道种 ×1.2 最终乘区
  if (state.daoFruits.includes("fruit_demon_seed")) {
    applyBonus(ctx, "demon_effect", "fruit_demon_seed", "天魔道种果", undefined, undefined, 1.2);
  }

  // Step 7: 最终定分 & 赤心封宝劫换封下一件法宝
  const finalQi = Math.max(0, Math.round(ctx.qi));
  const finalMult = Math.max(1, Number(ctx.mult.toFixed(2)));
  const handScore = Math.floor(finalQi * finalMult);
  state.roundScore += handScore;
  if (handScore > state.highestHandScore) {
    state.highestHandScore = handScore;
  }

  events.push({
    step: "final_score",
    label: `本招道行：${finalQi} × ${finalMult} = ${handScore.toLocaleString()}`,
    currentQi: finalQi,
    currentMult: finalMult
  });

  if (state.blindIndex === 2 && state.activeBossId === "boss_final_crimson_heart" && !state.bossDisabled && state.artifacts.length > 0) {
    for (const a of state.artifacts) a.disabled = false;
    rng.pick(state.artifacts).disabled = true;
  }

  state.rngState = rng.getState();

  return {
    allowed: true,
    handType,
    synergyLinks: evalRes.synergyLinks,
    finalQi,
    finalMult,
    handScore,
    roundScore: state.roundScore,
    targetScore: state.targetScore,
    shatteredCardIds,
    events
  };
}

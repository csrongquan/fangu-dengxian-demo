             
           
              
              
                 
                 
            
                    
import { SUIT_META } from "./types.js";

export const HAND_DEFINITIONS                                      = {
  high_card: {
    id: "high_card",
    name: "吐纳",
    manualName: "《吐纳诀》",
    baseQi: 5,
    baseMult: 1,
    levelQi: 10,
    levelMult: 1
  },
  pair: {
    id: "pair",
    name: "两仪",
    manualName: "《两仪剑经》",
    baseQi: 10,
    baseMult: 2,
    levelQi: 15,
    levelMult: 1
  },
  two_pair: {
    id: "two_pair",
    name: "双生",
    manualName: "《双生莲诀》",
    baseQi: 20,
    baseMult: 2,
    levelQi: 20,
    levelMult: 1
  },
  three_kind: {
    id: "three_kind",
    name: "三才",
    manualName: "《三才阵典》",
    baseQi: 30,
    baseMult: 3,
    levelQi: 20,
    levelMult: 2
  },
  straight: {
    id: "straight",
    name: "行气顺脉",
    manualName: "《周天行气录》",
    baseQi: 30,
    baseMult: 4,
    levelQi: 30,
    levelMult: 3
  },
  flush: {
    id: "flush",
    name: "纯元一气",
    manualName: "《纯元心经》",
    baseQi: 35,
    baseMult: 4,
    levelQi: 15,
    levelMult: 2
  },
  full_house: {
    id: "full_house",
    name: "阴阳合璧",
    manualName: "《阴阳造化诀》",
    baseQi: 40,
    baseMult: 4,
    levelQi: 25,
    levelMult: 2
  },
  four_kind: {
    id: "four_kind",
    name: "四象归一",
    manualName: "《四象镇天功》",
    baseQi: 60,
    baseMult: 7,
    levelQi: 30,
    levelMult: 3
  },
  straight_flush: {
    id: "straight_flush",
    name: "剑气长虹",
    manualName: "《青冥剑气篇》",
    baseQi: 100,
    baseMult: 8,
    levelQi: 40,
    levelMult: 4
  },
  five_kind: {
    id: "five_kind",
    name: "五行归宗",
    manualName: "《五行混元典》",
    baseQi: 120,
    baseMult: 12,
    levelQi: 35,
    levelMult: 3,
    secret: true
  },
  flush_house: {
    id: "flush_house",
    name: "太极生灭",
    manualName: "《太极真解》",
    baseQi: 140,
    baseMult: 14,
    levelQi: 40,
    levelMult: 4,
    secret: true
  },
  flush_five: {
    id: "flush_five",
    name: "大道无极",
    manualName: "《太初无极经》",
    baseQi: 160,
    baseMult: 16,
    levelQi: 50,
    levelMult: 3,
    secret: true
  }
};

export function getHandStatsAtLevel(handType             , level        )                               {
  const def = HAND_DEFINITIONS[handType];
  const lv = Math.max(1, level);
  return {
    qi: def.baseQi + def.levelQi * (lv - 1),
    mult: def.baseMult + def.levelMult * (lv - 1)
  };
}

const ALL_SUITS                = ["water", "wood", "fire", "metal"];

function cardMatchesSuit(card            , suit             )          {
  if (card.enhancement === "stone") return false;
  if (card.enhancement === "chaos" && !card.debuffed) return true;
  return card.suit === suit;
}

function findFlushSuit(cards              , minLen = 5)                     {
  if (cards.length < minLen) return null;
  for (const suit of ALL_SUITS) {
    if (cards.every((c) => cardMatchesSuit(c, suit))) {
      return suit;
    }
  }
  return null;
}

function isStraightCards(cards              )          {
  if (cards.length < 5) return false;
  const ranks = [...new Set(cards.map((c) => c.rank))].sort((a, b) => a - b);
  if (ranks.length !== 5) return false;
  // 常规连续 5 阶
  if (ranks[4] - ranks[0] === 4) return true;
  // 道祖(14)下接 二-三-四-五 成起手顺脉
  if (
    ranks[0] === 2 &&
    ranks[1] === 3 &&
    ranks[2] === 4 &&
    ranks[3] === 5 &&
    ranks[4] === 14
  ) {
    return true;
  }
  return false;
}

/**
 * 差异化 A：按玩家实际出牌顺序（从左到右）计算五行相生排阵段数
 * 水 -> 木 -> 火 -> 金 -> 水；混沌牌(chaos)视为任意灵根可桥接相生
 */
export function evaluateElementSynergy(scoringCards              )   
                       
                                        
                                  
  {
  const active = scoringCards.filter((c) => c.enhancement !== "stone" && !c.debuffed);
  let links = 0;
  const pairs                          = [];

  for (let i = 0; i < active.length - 1; i++) {
    const left = active[i];
    const right = active[i + 1];
    const leftWild = left.enhancement === "chaos";
    const rightWild = right.enhancement === "chaos";

    if (leftWild || rightWild || SUIT_META[left.suit].generates === right.suit) {
      links += 1;
      pairs.push([left.id, right.id]);
    }
  }

  return {
    synergyLinks: links,
    synergyPairs: pairs,
    isFiveElementResonance: links >= 3
  };
}

/**
 * 识别 1-5 张出牌构成的最高道法神通与计分牌 ID（保持玩家从左到右的出牌顺序）
 */
export function evaluateDaoHand(playedCards              )                 {
  if (playedCards.length === 0) {
    return {
      handType: "high_card",
      scoringCardIds: [],
      synergyLinks: 0,
      synergyPairs: [],
      isFiveElementResonance: false
    };
  }

  const stoneCards = playedCards.filter((c) => c.enhancement === "stone");
  const normalCards = playedCards.filter((c) => c.enhancement !== "stone");

  if (normalCards.length === 0) {
    return {
      handType: "high_card",
      scoringCardIds: stoneCards.map((c) => c.id),
      synergyLinks: 0,
      synergyPairs: [],
      isFiveElementResonance: false
    };
  }

  const byRank = new Map                        ();
  for (const card of normalCards) {
    const list = byRank.get(card.rank) ?? [];
    list.push(card);
    byRank.set(card.rank, list);
  }

  const groups = [...byRank.entries()].sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return b[0] - a[0];
  });

  const counts = groups.map((g) => g[1].length);
  const isFlush = findFlushSuit(normalCards, 5) !== null;
  const isStraight = isStraightCards(normalCards);

  let handType              = "high_card";
  let coreScoringSet = new Set        ();

  if (counts[0] === 5 && isFlush) {
    handType = "flush_five";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 3 && counts[1] === 2 && isFlush) {
    handType = "flush_house";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 5) {
    handType = "five_kind";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (isFlush && isStraight) {
    handType = "straight_flush";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 4) {
    handType = "four_kind";
    groups[0][1].forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 3 && counts[1] === 2) {
    handType = "full_house";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (isFlush) {
    handType = "flush";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (isStraight) {
    handType = "straight";
    normalCards.forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 3) {
    handType = "three_kind";
    groups[0][1].forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 2 && counts[1] === 2) {
    handType = "two_pair";
    groups[0][1].forEach((c) => coreScoringSet.add(c.id));
    groups[1][1].forEach((c) => coreScoringSet.add(c.id));
  } else if (counts[0] === 2) {
    handType = "pair";
    groups[0][1].forEach((c) => coreScoringSet.add(c.id));
  } else {
    handType = "high_card";
    // 吐纳只计最高阶的那 1 张灵牌
    const highest = [...normalCards].sort((a, b) => b.rank - a.rank)[0];
    coreScoringSet.add(highest.id);
  }

  // 镇山石必定参与计分
  stoneCards.forEach((c) => coreScoringSet.add(c.id));

  // 按玩家出牌顺序保留计分牌
  const scoringCards = playedCards.filter((c) => coreScoringSet.has(c.id));
  const synergy = evaluateElementSynergy(scoringCards);

  return {
    handType,
    scoringCardIds: scoringCards.map((c) => c.id),
    ...synergy
  };
}

             
                 
                
              
              
          
             
           
             
                     
            
                     
import { HAND_DEFINITIONS } from "../hand-evaluator.js";
import { ARTIFACT_MAP, ARTIFACTS } from "./artifacts.js";

export { ARTIFACTS, ARTIFACT_MAP };

/** M2 完整 22 张修仙符箓（覆盖全部 8 灵材淬炼、道印、经济、洗灵根、正道清心） */
export const TALISMANS                  = [
  { id: "t_jade", kind: "talisman", name: "灵玉符", cost: 3, minSelect: 1, maxSelect: 2,
    description: "将至多 2 张选中灵牌淬炼为「灵玉牌（+30 灵力）」" },
  { id: "t_cinnabar", kind: "talisman", name: "朱砂符", cost: 3, minSelect: 1, maxSelect: 2,
    description: "将至多 2 张选中灵牌淬炼为「朱砂牌（+4 悟道）」" },
  { id: "t_chaos", kind: "talisman", name: "混沌符", cost: 3, minSelect: 1, maxSelect: 1,
    description: "将 1 张选中灵牌化为「混沌厚土牌（全灵根+桥接相生）」" },
  { id: "t_glass", kind: "talisman", name: "琉璃剑符", cost: 3, minSelect: 1, maxSelect: 1,
    description: "将 1 张选中灵牌淬炼为「琉璃剑牌（×2 道韵，1/4碎裂）」" },
  { id: "t_iron", kind: "talisman", name: "玄铁符", cost: 3, minSelect: 1, maxSelect: 1,
    description: "将 1 张选中灵牌淬炼为「玄铁牌（留手触发 ×1.5 道韵）」" },
  { id: "t_stone", kind: "talisman", name: "镇山符", cost: 3, minSelect: 1, maxSelect: 1,
    description: "将 1 张选中灵牌化为「镇山石（+50 灵力，必定计分）」" },
  { id: "t_gold", kind: "talisman", name: "聚宝符", cost: 3, minSelect: 1, maxSelect: 1,
    description: "将 1 张选中灵牌淬炼为「聚宝牌（回合末留手 +3 灵石）」" },
  { id: "t_lucky", kind: "talisman", name: "气运符", cost: 3, minSelect: 1, maxSelect: 2,
    description: "将至多 2 张选中灵牌淬炼为「气运牌（概率+20悟道/灵石）」" },
  { id: "t_upgrade_rank", kind: "talisman", name: "淬骨符", cost: 3, minSelect: 1, maxSelect: 2,
    description: "将至多 2 张选中灵牌品阶 +1（道祖保持不变）" },
  { id: "t_purge", kind: "talisman", name: "斩念符", cost: 3, minSelect: 1, maxSelect: 2,
    description: "永久销毁至多 2 张选中废牌，压缩牌库" },
  { id: "t_wealth", kind: "talisman", name: "点石成金符", cost: 3, minSelect: 0, maxSelect: 0,
    description: "立即获得等同当前灵石数的灵石（最多 +20）" },
  { id: "t_purify", kind: "talisman", name: "清心符", cost: 3, minSelect: 0, maxSelect: 0, demonDelta: -2,
    description: "消除 2 点心魔，并获得 +4 灵石" },
  { id: "t_suit_shift", kind: "talisman", name: "洗灵根符", cost: 3, minSelect: 1, maxSelect: 3,
    description: "选中 2–3 张时转为第 1 张的灵根；仅选 1 张时转为其相生下家" },
  { id: "t_suit_water", kind: "talisman", name: "玄水引灵符", cost: 3, minSelect: 1, maxSelect: 3,
    description: "将至多 3 张选中灵牌转为「玄水」灵根" },
  { id: "t_suit_wood", kind: "talisman", name: "青木生机符", cost: 3, minSelect: 1, maxSelect: 3,
    description: "将至多 3 张选中灵牌转为「青木」灵根" },
  { id: "t_suit_fire", kind: "talisman", name: "赤火焚天符", cost: 3, minSelect: 1, maxSelect: 3,
    description: "将至多 3 张选中灵牌转为「赤火」灵根" },
  { id: "t_suit_metal", kind: "talisman", name: "庚金剑气符", cost: 3, minSelect: 1, maxSelect: 3,
    description: "将至多 3 张选中灵牌转为「庚金」灵根" },
  { id: "t_transform", kind: "talisman", name: "移花接木符", cost: 3, minSelect: 2, maxSelect: 2,
    description: "选中 2 张灵牌，将左侧牌完全转化为右侧牌的复制品" },
  { id: "t_temperance", kind: "talisman", name: "法宝聚财符", cost: 3, minSelect: 0, maxSelect: 0,
    description: "立即获得所有本命法宝总售价的灵石（上限 +35）" },
  { id: "t_wheel", kind: "talisman", name: "天机轮盘符", cost: 3, minSelect: 0, maxSelect: 0,
    description: "1/3 概率为随机 1 件基础法宝赋予金光/青莲/紫气异象" },
  { id: "t_echo_last", kind: "talisman", name: "玄影复刻符", cost: 3, minSelect: 0, maxSelect: 0,
    description: "生成本局上一张使用过的符箓或功法玉简（槽未满时）" },
  { id: "t_conjure_artifact", kind: "talisman", name: "聚宝招仙符", cost: 4, minSelect: 0, maxSelect: 0,
    description: "随机召唤 1 件凡品/灵品法宝入栏（法宝槽未满时）" }
];

/** 12 部功法玉简（与 12 阶神通一一对应） */
export const MANUALS                  = (Object.keys(HAND_DEFINITIONS)                 ).map((ht) => {
  const def = HAND_DEFINITIONS[ht];
  return {
    id: `m_${ht}`,
    kind: "manual",
    name: def.manualName,
    cost: 3,
    minSelect: 0,
    maxSelect: 0,
    handType: ht,
    description: `永久提升「${def.name}」等级 +1（+${def.levelQi} 灵力 / +${def.levelMult} 悟道）`
  };
});

/** M2 完整 12 张上古禁术（高回报改命 + 累积心魔） */
export const FORBIDDEN_ARTS                  = [
  { id: "f_blood_pact", kind: "forbidden", name: "血祭禁术", cost: 4, minSelect: 0, maxSelect: 0, demonDelta: 2,
    description: "随机为 1 件普通法宝赋予「紫气东来（×1.5 道韵）」，心魔 +2" },
  { id: "f_void_vessel", kind: "forbidden", name: "虚空秘卷", cost: 4, minSelect: 0, maxSelect: 0, demonDelta: 2,
    description: "随机为 1 件法宝赋予「虚空藏器（+1 法宝槽）」，手牌上限 -1，心魔 +2" },
  { id: "f_retrigger_seal", kind: "forbidden", name: "重霄道印卷", cost: 4, minSelect: 1, maxSelect: 1, demonDelta: 1,
    description: "为 1 张选中灵牌铭刻「重霄印（额外触发 1 次）」，心魔 +1" },
  { id: "f_soul_duplicate", kind: "forbidden", name: "分魂秘术", cost: 4, minSelect: 1, maxSelect: 1, demonDelta: 2,
    description: "复制 1 张选中灵牌入库并永久 +15 灵力，心魔 +2" },
  { id: "f_black_hole", kind: "forbidden", name: "太初混沌劫", cost: 5, minSelect: 0, maxSelect: 0, demonDelta: 3,
    description: "永久提升全部 12 阶道法神通等级 +1，心魔 +3" },
  { id: "f_unify_suit", kind: "forbidden", name: "万象归一术", cost: 4, minSelect: 0, maxSelect: 0, demonDelta: 2,
    description: "将当前全部手牌同化为同一种随机灵根，心魔 +2" },
  { id: "f_unify_rank", kind: "forbidden", name: "同阶夺舍卷", cost: 4, minSelect: 0, maxSelect: 0, demonDelta: 2,
    description: "将当前全部手牌转为同一随机品阶，手牌上限 -1，心魔 +2" },
  { id: "f_gold_seal", kind: "forbidden", name: "灵石道印卷", cost: 4, minSelect: 1, maxSelect: 1, demonDelta: 1,
    description: "为 1 张选中灵牌铭刻「灵石印（计分 +3 灵石）」，心魔 +1" },
  { id: "f_manual_seal", kind: "forbidden", name: "悟道印秘卷", cost: 4, minSelect: 1, maxSelect: 1, demonDelta: 1,
    description: "为 1 张选中灵牌铭刻「悟道印（留手产功法玉简）」，心魔 +1" },
  { id: "f_talisman_seal", kind: "forbidden", name: "画符印秘卷", cost: 4, minSelect: 1, maxSelect: 1, demonDelta: 1,
    description: "为 1 张选中灵牌铭刻「画符印（弃掉产符箓）」，心魔 +1" },
  { id: "f_immortal_crown", kind: "forbidden", name: "血脉飞仙术", cost: 4, minSelect: 0, maxSelect: 0, demonDelta: 2,
    description: "随机销毁 1 张手牌，并往牌库注入 3 张强化仙位牌（散仙/真仙/仙尊），心魔 +2" },
  { id: "f_artifact_clone", kind: "forbidden", name: "祭宝分身禁咒", cost: 5, minSelect: 0, maxSelect: 0, demonDelta: 3,
    description: "复制随机 1 件现有法宝（槽位满时自动破界），心魔 +3" }
];

export const ALL_CONSUMABLES                  = [...TALISMANS, ...MANUALS, ...FORBIDDEN_ARTS];
export const CONSUMABLE_MAP                                = Object.fromEntries(
  ALL_CONSUMABLES.map((c) => [c.id, c])
);

/** M2 完整 16 个洞天秘传（8 条 2 阶升级链） */
export const VOUCHERS               = [
  { id: "v_shop_slot_1", name: "多宝阁扩建", tier: 1, cost: 10, description: "坊市货架永久 +1（2 → 3）" },
  { id: "v_shop_slot_2", name: "万宝仙楼", tier: 2, requires: "v_shop_slot_1", cost: 10, description: "坊市货架再 +1（3 → 4）" },

  { id: "v_discount_1", name: "坊市贵宾牌", tier: 1, cost: 10, description: "坊市所有商品永久享 75 折" },
  { id: "v_discount_2", name: "宗门长老令", tier: 2, requires: "v_discount_1", cost: 10, description: "坊市所有商品永久享 5 折" },

  { id: "v_interest_1", name: "小聚灵阵", tier: 1, cost: 10, description: "聚灵利息上限提升至 10 灵石" },
  { id: "v_interest_2", name: "太古聚灵泉", tier: 2, requires: "v_interest_1", cost: 10, description: "聚灵利息上限提升至 20 灵石" },

  { id: "v_hands_1", name: "灵脉贯通", tier: 1, cost: 10, description: "每劫出招次数永久 +1" },
  { id: "v_hands_2", name: "周天不息", tier: 2, requires: "v_hands_1", cost: 10, description: "每劫出招次数再 +1" },

  { id: "v_discards_1", name: "洗髓易筋", tier: 1, cost: 10, description: "每劫弃牌次数永久 +1" },
  { id: "v_discards_2", name: "返璞归真", tier: 2, requires: "v_discards_1", cost: 10, description: "每劫弃牌次数再 +1" },

  { id: "v_handsize_1", name: "神识外放", tier: 1, cost: 10, description: "手牌上限永久 +1" },
  { id: "v_handsize_2", name: "元神出窍", tier: 2, requires: "v_handsize_1", cost: 10, description: "手牌上限再 +1" },

  { id: "v_reroll_1", name: "坊市熟客", tier: 1, cost: 10, description: "坊市基础刷新费永久 -2 灵石" },
  { id: "v_reroll_2", name: "仙市大掌柜", tier: 2, requires: "v_reroll_1", cost: 10, description: "坊市基础刷新费再 -2 灵石（最低 1）" },

  { id: "v_edition_1", name: "灵光聚宝诀", tier: 1, cost: 10, description: "金光/青莲/紫气异象出现概率 ×2" },
  { id: "v_edition_2", name: "仙品天成录", tier: 2, requires: "v_edition_1", cost: 10, description: "金光/青莲/紫气异象出现概率 ×4" }
];

export const VOUCHER_MAP                             = Object.fromEntries(
  VOUCHERS.map((v) => [v.id, v])
);

/** M2 5 类秘境卡包（Booster Packs） */
export const BOOSTER_PACKS                   = [
  { id: "pack_artifact", kind: "artifact", name: "灵宝秘匣", cost: 6, choices: 3, picks: 1,
    description: "开启后从 3 件本命法宝中任选 1 件直接纳为己用" },
  { id: "pack_talisman", kind: "talisman", name: "玄符锦囊", cost: 4, choices: 3, picks: 1,
    description: "开启后从 3 张修仙符箓中任选 1 张收入囊中" },
  { id: "pack_manual", kind: "manual", name: "藏经玉匣", cost: 4, choices: 3, picks: 1,
    description: "开启后从 3 部功法玉简中任选 1 部立即参悟升级" },
  { id: "pack_forbidden", kind: "forbidden", name: "魔渊禁盒", cost: 5, choices: 3, picks: 1,
    description: "开启后从 3 张上古禁术中任选 1 张收入囊中" },
  { id: "pack_spirit_card", kind: "spirit_card", name: "灵脉牌匣", cost: 4, choices: 4, picks: 1,
    description: "开启后从 4 张附带灵材/器韵/道印的灵牌中任选 1 张加入牌库" }
];

export const BOOSTER_PACK_MAP                                 = Object.fromEntries(
  BOOSTER_PACKS.map((p) => [p.id, p])
);

/** M2 完整 18 个大境界天劫 Boss（13 常规天劫 + 第 8 境 5 个终极飞升大天劫） */
export const TRIBULATION_BOSSES                       = [
  // === 常规 13 天劫 ===
  { id: "boss_seal_fire", name: "灭炎天劫", minAnte: 1, scoreMultiplier: 2.0, description: "所有「赤火」灵牌在本劫中被封禁失效" },
  { id: "boss_seal_water", name: "枯海天劫", minAnte: 1, scoreMultiplier: 2.0, description: "所有「玄水」灵牌在本劫中被封禁失效" },
  { id: "boss_seal_wood", name: "凋木天劫", minAnte: 1, scoreMultiplier: 2.0, description: "所有「青木」灵牌在本劫中被封禁失效" },
  { id: "boss_seal_metal", name: "断金天劫", minAnte: 1, scoreMultiplier: 2.0, description: "所有「庚金」灵牌在本劫中被封禁失效" },
  { id: "boss_seal_immortal", name: "镇仙天劫", minAnte: 1, scoreMultiplier: 2.0, description: "所有仙位牌（散仙/真仙/仙尊）在本劫中失效" },
  { id: "boss_no_repeat", name: "心魔叠障", minAnte: 1, scoreMultiplier: 2.0, description: "本劫内不可重复打出同一种道法神通" },
  { id: "boss_five_only", name: "五岳压顶", minAnte: 2, scoreMultiplier: 2.0, description: "每次出招必须打满 5 张灵牌，否则判定 0 分" },
  { id: "boss_demon_veil", name: "迷心雾劫", minAnte: 2, scoreMultiplier: 2.0, description: "抽到的灵牌有 1/3 概率呈「心魔覆面」暗牌" },
  { id: "boss_greed_tax", name: "散财雷劫", minAnte: 2, scoreMultiplier: 2.0, description: "每打出 1 张计分灵牌扣除 1 灵石（最低扣至 0）" },
  { id: "boss_zero_discards", name: "封脉死劫", minAnte: 3, scoreMultiplier: 2.0, description: "本劫开局弃牌次数归 0" },
  { id: "boss_minus_hand", name: "断臂重劫", minAnte: 3, scoreMultiplier: 2.0, description: "本劫开局出招次数 -1（保底 1）" },
  { id: "boss_heavy_wall", name: "太古天壁", minAnte: 3, scoreMultiplier: 3.5, description: "无特殊禁制，但天劫目标道行高达 3.5 倍" },
  { id: "boss_degrade_hand", name: "散功魔劫", minAnte: 4, scoreMultiplier: 2.0, description: "每次出招后使所出神通等级临时 -1（最低 Lv.1）" },

  // === 第 8 境 5 个终极飞升大天劫（Finisher Bosses） ===
  { id: "boss_final_purple_bell", name: "【终劫】紫霄天钟", minAnte: 8, scoreMultiplier: 3.5, finisher: true,
    description: "终极飞升劫：天劫目标高达 3.5 倍，正面硬撼大道！" },
  { id: "boss_final_amber_lock", name: "【终劫】琥珀锁宝劫", minAnte: 8, scoreMultiplier: 2.2, finisher: true,
    description: "终极飞升劫：开劫时随机打乱你的本命法宝站位" },
  { id: "boss_final_crimson_heart", name: "【终劫】赤心封宝劫", minAnte: 8, scoreMultiplier: 2.2, finisher: true,
    description: "终极飞升劫：每次出招随机封印 1 件本命法宝至下招" },
  { id: "boss_final_jade_leaf", name: "【终劫】碧落枯荣劫", minAnte: 8, scoreMultiplier: 2.0, finisher: true,
    description: "终极飞升劫：全部灵牌失效，直至你在本劫中出售 1 件本命法宝破劫！" },
  { id: "boss_final_cerulean_demon", name: "【终劫】苍穹心魔劫", minAnte: 8, scoreMultiplier: 2.2, finisher: true,
    description: "终极飞升劫：入劫强制心魔 +3，正魔终极拷问！" }
];

export const BOSS_MAP                                     = Object.fromEntries(
  TRIBULATION_BOSSES.map((b) => [b.id, b])
);

/** M2 完整 16 枚破境道果（差异化 B） */
export const DAO_FRUITS                = [
  { id: "fruit_hand_size", name: "神识扩容果", description: "手牌上限永久 +1" },
  { id: "fruit_extra_hand", name: "灵海奔涌果", description: "每劫出招次数永久 +1" },
  { id: "fruit_extra_discard", name: "吐故纳新果", description: "每劫弃牌次数永久 +1" },
  { id: "fruit_interest_cap", name: "聚灵宝树果", description: "聚灵利息上限永久 +3，并立即 +8 灵石" },
  { id: "fruit_wuxing_boost", name: "五行通明果", description: "每段五行相生额外 +10 灵力" },
  { id: "fruit_free_reroll", name: "坊市贵客令", description: "每次进入坊市获得 2 次免费刷新" },
  { id: "fruit_artifact_slot", name: "丹田拓海果", description: "本命法宝栏上限永久 +1" },
  { id: "fruit_consumable_slot", name: "乾坤锦囊果", description: "符箓/禁术消耗槽永久 +1" },
  { id: "fruit_all_hands_up", name: "天道灌顶果", description: "全部基础 9 阶道法神通立即 +1 级" },
  { id: "fruit_pure_heart", name: "冰心玉露果", description: "心魔立即清零，且后续每次出招基础 +15 灵力" },
  { id: "fruit_demon_seed", name: "天魔道种果", description: "心魔 +3，立即获得 +15 灵石且每次出招额外 ×1.2 道韵" },
  { id: "fruit_shop_expand", name: "多宝洞天果", description: "坊市货架永久 +1，立即获得 +6 灵石" },
  { id: "fruit_wuxing_mult", name: "大阵天鸣果", description: "五行阵鸣倍率由 ×1.25 永久提升至 ×1.5" },
  { id: "fruit_gold_rain", name: "灵矿天降果", description: "立即获得 +25 灵石" },
  { id: "fruit_immortal_qi", name: "仙骨重塑果", description: "牌库中所有仙位牌（散仙/真仙/仙尊）永久 +15 灵力" },
  { id: "fruit_base_mult", name: "大道悟心果", description: "每次出招基础永久额外 +6 悟道" }
];

export const DAO_FRUIT_MAP                              = Object.fromEntries(
  DAO_FRUITS.map((f) => [f.id, f])
);

/** M3 完整 8 个开局宗门（各自独立牌库/槽位/经济/心魔/五行机制） */
export const SECTS            = [
  { id: "sect_qingyun", name: "青云剑宗", unlockHint: "初始可用",
    description: "名门正派，剑意绵长：每劫出招 +1，初始灵石 +4",
    bonusHands: 1, bonusSpiritStones: 4 },
  { id: "sect_danding", name: "丹鼎阁", unlockHint: "初始可用",
    description: "炼丹绘符圣地：每劫弃牌 +1、符箓消耗槽 +1，擅长五行排阵",
    bonusDiscards: 1, bonusConsumableSlots: 1 },
  { id: "sect_xuesha", name: "血煞魔宗", unlockHint: "初始可用",
    description: "以魔证道：法宝槽 +1、开局自带「血河魔幡」与 3 心魔，但每劫出招 -1",
    bonusArtifactSlots: 1, bonusHands: -1, startingDemon: 3, startingArtifactId: "blood_demon_banner" },
  { id: "sect_wanbao", name: "万宝楼", unlockHint: "财大气粗流",
    description: "天下商盟：初始 +20 灵石，聚灵利息上限 +3，靠雄厚灵石碾压坊市",
    bonusSpiritStones: 20, bonusInterestCap: 3 },
  { id: "sect_wuxing", name: "五行道院", unlockHint: "五行排阵专精",
    description: "生克造化：开局自带 4 张「混沌厚土」万能牌，每段五行相生额外 +6 灵力",
    startingChaosCards: 4, synergyBonusQi: 6 },
  { id: "sect_tianji", name: "天机阁", unlockHint: "符箓秘传专精",
    description: "算尽天机：消耗槽 +2、坊市永久 75 折，开局携带「天机轮盘符」与「清心符」",
    bonusConsumableSlots: 2, discountPercent: 25, startingConsumables: ["t_wheel", "t_purify"] },
  { id: "sect_jianzhong", name: "太古剑冢", unlockHint: "精简高阶剑修流",
    description: "去芜存菁：牌库移除所有二/三/四品凡胎牌（精简至 40 张），开局自带「仙剑匣」",
    removeLowRanks: true, startingArtifactId: "immortal_sword_box" },
  { id: "sect_youming", name: "幽冥鬼宗", unlockHint: "禁术大牌手流",
    description: "九幽通灵：手牌上限 +2（10 张），自带「血祭禁术」与 2 心魔，坊市禁术概率翻倍",
    bonusHandSize: 2, startingDemon: 2, startingConsumables: ["f_blood_pact"], forbiddenRateMult: 2 }
];

export const SECT_MAP                          = Object.fromEntries(
  SECTS.map((s) => [s.id, s])
);

/** M3 八重天道试炼（白→金 8 级飞升难度，逐级叠加限制） */
export const STAKES             = [
  { level: 1, name: "一重·白阶凡尘", color: "#E2E8F0", description: "基础标准难度，体验完整八境飞升" },
  { level: 2, name: "二重·红阶炼心", color: "#F87171", description: "外劫（小盲注）不再发放基础过关赏金" },
  { level: 3, name: "三重·绿阶重劫", color: "#34D399", description: "各境界天劫目标道行提升 ×1.18" },
  { level: 4, name: "四重·黑阶绑定", color: "#94A3B8", description: "坊市与卡包法宝 25% 概率附带「道契绑定（不可出售）」" },
  { level: 5, name: "五重·蓝阶断脉", color: "#38BDF8", description: "每劫基础弃牌次数 -1（保底 1 次）" },
  { level: 6, name: "六重·紫阶天威", color: "#C084FC", description: "各境界天劫目标道行大幅提升至 ×1.38" },
  { level: 7, name: "七重·橙阶残破", color: "#FB923C", description: "法宝 25% 概率附带「残破（渡过 5 劫后永久失效）」" },
  { level: 8, name: "八重·金阶登仙", color: "#FACC15", description: "最高难度：法宝 25% 概率附带「灵租（售价 1 灵石，每劫末扣 3 灵石）」" }
];

export const STAKE_MAP                               = Object.fromEntries(
  STAKES.map((s) => [s.level, s])
)                                ;

/** 跳过外劫/内劫的机缘 Tag */
export const SKIP_TAGS               = [
  { id: "tag_stones", name: "灵脉奇遇", description: "跳过本劫，立即获得 +12 灵石" },
  { id: "tag_purify", name: "灵泉洗心", description: "跳过本劫，消除 3 点心魔并获得 +6 灵石" },
  { id: "tag_manual", name: "古洞传承", description: "跳过本劫，随机将 2 种基础神通等级 +1" },
  { id: "tag_demon_pact", name: "魔渊秘宝", description: "跳过本劫，立即获得 +18 灵石，但心魔 +2" }
];

export const SKIP_TAG_MAP                             = Object.fromEntries(
  SKIP_TAGS.map((t) => [t.id, t])
);

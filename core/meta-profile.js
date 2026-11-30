                                                                    
import {
  ARTIFACTS,
  CONSUMABLE_MAP,
  DAO_FRUITS,
  FORBIDDEN_ARTS,
  MANUALS,
  TALISMANS,
  TRIBULATION_BOSSES,
  VOUCHERS
} from "./data/content.js";

function addUnique(list          , id                           )       {
  if (!id) return;
  if (!list.includes(id)) list.push(id);
}

export function createEmptyMetaProfile()              {
  return {
    version: "1.0",
    totalRuns: 0,
    totalWins: 0,
    highestHandScore: 0,
    highestAnte: 1,
    sectBestStake: {},
    discovered: {
      artifacts: [],
      talismans: [],
      manuals: [],
      forbidden: [],
      vouchers: [],
      bosses: [],
      daoFruits: []
    },
    history: []
  };
}

/** 实时从当前 RunState 同步已见过的法宝/符箓/功法/禁术/秘传/天劫/道果到藏经阁图鉴 */
export function syncDiscoveryFromRun(profile             , state          )              {
  for (const a of state.artifacts) addUnique(profile.discovered.artifacts, a.defId);
  for (const item of state.shopItems) {
    if (item.kind === "artifact") addUnique(profile.discovered.artifacts, item.defId);
    else {
      const c = CONSUMABLE_MAP[item.defId];
      if (c?.kind === "talisman") addUnique(profile.discovered.talismans, c.id);
      else if (c?.kind === "manual") addUnique(profile.discovered.manuals, c.id);
      else if (c?.kind === "forbidden") addUnique(profile.discovered.forbidden, c.id);
    }
  }
  for (const cid of state.consumables) {
    const c = CONSUMABLE_MAP[cid];
    if (c?.kind === "talisman") addUnique(profile.discovered.talismans, c.id);
    else if (c?.kind === "manual") addUnique(profile.discovered.manuals, c.id);
    else if (c?.kind === "forbidden") addUnique(profile.discovered.forbidden, c.id);
  }
  for (const v of state.vouchers) addUnique(profile.discovered.vouchers, v);
  addUnique(profile.discovered.vouchers, state.shopVoucherId);
  addUnique(profile.discovered.bosses, state.activeBossId);
  for (const f of state.daoFruits) addUnique(profile.discovered.daoFruits, f);
  for (const f of state.breakthroughChoices) addUnique(profile.discovered.daoFruits, f);

  if (state.highestHandScore > profile.highestHandScore) {
    profile.highestHandScore = state.highestHandScore;
  }
  if (state.ante > profile.highestAnte) {
    profile.highestAnte = state.ante;
  }
  return profile;
}

/** 记录单局飞升或陨落战绩，并更新宗门最高通关天道试炼等级 */
export function recordRunCompletion(
  profile             ,
  state          ,
  outcome                      
)              {
  syncDiscoveryFromRun(profile, state);
  profile.totalRuns += 1;
  if (outcome === "victory") {
    profile.totalWins += 1;
    const prevBest = profile.sectBestStake[state.sectId] ?? 0;
    if (state.stake > prevBest) {
      profile.sectBestStake[state.sectId] = state.stake              ;
    }
  }

  profile.history.unshift({
    timestamp: new Date().toISOString(),
    seed: state.seed,
    sectId: state.sectId,
    stake: state.stake,
    outcome,
    reachedAnte: state.ante,
    endless: state.endlessMode,
    highestHandScore: state.highestHandScore,
    artifactCount: state.artifacts.length
  });
  profile.history = profile.history.slice(0, 20);
  return profile;
}

export function getCodexSummary(profile             )   
                              
                              
                            
                              
                             
                           
                              
                          
                       
                  
  {
  const artifacts                   = [profile.discovered.artifacts.length, ARTIFACTS.length];
  const talismans                   = [profile.discovered.talismans.length, TALISMANS.length];
  const manuals                   = [profile.discovered.manuals.length, MANUALS.length];
  const forbidden                   = [profile.discovered.forbidden.length, FORBIDDEN_ARTS.length];
  const vouchers                   = [profile.discovered.vouchers.length, VOUCHERS.length];
  const bosses                   = [profile.discovered.bosses.length, TRIBULATION_BOSSES.length];
  const daoFruits                   = [profile.discovered.daoFruits.length, DAO_FRUITS.length];

  const totalDiscovered =
    artifacts[0] + talismans[0] + manuals[0] + forbidden[0] + vouchers[0] + bosses[0] + daoFruits[0];
  const totalCatalog =
    artifacts[1] + talismans[1] + manuals[1] + forbidden[1] + vouchers[1] + bosses[1] + daoFruits[1];
  const percent = totalCatalog > 0 ? Math.round((totalDiscovered / totalCatalog) * 100) : 0;

  return {
    artifacts,
    talismans,
    manuals,
    forbidden,
    vouchers,
    bosses,
    daoFruits,
    totalDiscovered,
    totalCatalog,
    percent
  };
}

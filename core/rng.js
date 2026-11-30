/**
 * 确定性伪随机引擎（Mulberry32），支持 Seed 复现与无损存档状态恢复
 */

export function hashSeed(seed        )         {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x9e3779b9 : h;
}

export class SeededRng {
          state        ;

  constructor(seedOrState                 ) {
    this.state = typeof seedOrState === "number"
      ? (seedOrState >>> 0) || 1
      : hashSeed(seedOrState);
  }

  getState()         {
    return this.state >>> 0;
  }

  setState(nextState        )       {
    this.state = (nextState >>> 0) || 1;
  }

  /** 返回 [0, 1) 均匀分布浮点数 */
  nextFloat()         {
    let t = (this.state += 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** 返回 [min, max] 闭区间整数 */
  nextInt(min        , max        )         {
    if (max <= min) return min;
    return min + Math.floor(this.nextFloat() * (max - min + 1));
  }

  /** 按概率 p (0..1) 判定是否命中 */
  chance(probability        )          {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.nextFloat() < probability;
  }

  /** 从非空数组中随机挑选 1 个元素 */
  pick   (items              )    {
    if (items.length === 0) {
      throw new Error("Cannot pick from an empty array");
    }
    return items[this.nextInt(0, items.length - 1)];
  }

  /** Fisher-Yates 原地洗牌并返回新数组副本 */
  shuffle   (items              )      {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }
}

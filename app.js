/* 策定九州 · 离线抽卡台账 PWA (零依赖 / 纯事件重放引擎) */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const RULE_VERSION = 1;
  const APP_VERSION = '2.2.0';
  const KAIHUANG_STORAGE_KEY = 'jz_kaihuang_v1';
  const AUTO_FREE_DRAW_COUNT = 2;
  const WEAPON_BLUEPRINT_COSTS = [1, 1, 1, 2, 2, 3]; // unlock(0), 0->1, 1->2, 2->3, 3->4, 4->5
  const WUPO_LEVEL_LABELS = ['未激活', '激活', '1级', '2级', '3级'];
  const STORAGE_KEY = 'jz_gacha_ledger_v1';
  const UI_PREF_KEY = 'jz_gacha_ui_pref_v1';
  const SYNC_CFG_KEY = 'jz_gacha_sync_cfg_v1';
  const GIST_FILENAME = 'jz_gacha_ledger.json';

  const STEP_COST = [10, 10, 20, 20, 30]; // 0->1..4->5
  const CUM_CARDS = [0, 1, 2, 4, 6, 9];
  const GOLD_PER_SHARD = 48;
  const GOLD_PER_DAY = 15;
  const JADE_PER_DAY = 190;
  const EMPEROR_REF = 400;
  const CORE_REF = 60;
  const WISH_REF = 100;
  const ZHULU_REF = 300;
  const FACTION_ORDER = ['魏', '蜀', '吴', '群'];
  const TOP5_TEAMS = new Set(['1队盾', '2队弓', '3队骑', '4队盾', '5队盾']);

  const DEFAULT_QUEUE = [
    { hero: '周瑜', targetStar: 5, label: '2队弓 · 满书主目标', reserveNote: '含手头通用自选' },
    { hero: '于吉', targetStar: 3, label: '4队盾 · 最便宜破3节点' },
    { hero: '孙坚', targetStar: 3, label: '5队盾 · 仅缺9卷破3' },
    { hero: '张角', targetStar: 3, label: '4队盾 · 吃专属后补', extraBoxName: '张角' },
    { hero: '左慈', targetStar: 4, label: '4队盾 · 低成本破4节点' },
    { hero: '关羽', targetStar: 3, label: '1队盾 · 补齐1队破3' },
    { hero: '小乔', targetStar: 4, label: '2队弓 · 双核冲4主线' },
    { hero: '张飞', targetStar: 4, label: '1队盾 · 1队主力破4' },
  ];

  const DEFAULT_ROSTER_SUPPLEMENTS = [
    {
      id: 1043,
      name: '夏侯惇',
      faction: '魏',
      tier: '核心',
      team: '待编队',
      owned: false,
      bodyStar: 0,
      bodyShards: 0,
      hasBook: false,
      bookStar: 0,
      bookShards: 0,
      hasWeapon: false,
      weaponStar: 0,
      wupoLevel: 0,
      note: 'S10逐鹿英豪新核心（盾A/弓B/骑S）',
    },
  ];

  // S10 全部 17 个可升级建筑精确消耗表 [Wood, Metal]（源自 Season/s10/BuildingUpgrade.lua）
  const S10_BUILD_COSTS = [{"bt":1,"name":"君主殿","maxLv":18,"costs":[[3000,0],[12000,0],[21000,0],[30000,0],[39000,0],[58500,0],[97500,97500],[200000,200000],[400000,400000],[610000,610000],[820000,820000],[1040000,1040000],[1280000,1280000],[1520000,1520000],[2000000,2000000],[2600000,2600000],[3200000,3200000],[8000000,8000000]]},{"bt":3,"name":"研学馆","maxLv":5,"costs":[[18600,43400],[260000,520000],[560000,1120000],[1150000,2300000],[2300000,4600000]]},{"bt":39,"name":"军事府","maxLv":18,"costs":[[2400,0],[9600,0],[16800,0],[24000,0],[31200,0],[46800,46800],[78000,78000],[117000,117000],[240000,240000],[370000,370000],[500000,490000],[630000,630000],[770000,770000],[910000,910000],[1240000,1240000],[1580000,1580000],[1920000,1920000],[3800000,3800000]]},{"bt":5,"name":"募兵所","maxLv":18,"costs":[[1200,0],[4800,0],[8400,0],[12000,0],[15600,0],[32800,14000],[54600,23400],[97500,39000],[200000,80000],[300000,120000],[400000,160000],[520000,210000],[640000,260000],[760000,310000],[1040000,410000],[1320000,520000],[1600000,630000],[3200000,1300000]]},{"bt":6,"name":"校场","maxLv":18,"costs":[[2000,0],[8000,0],[14000,0],[20000,0],[26000,0],[46800,31200],[78000,52000],[195000,130000],[400000,270000],[610000,410000],[820000,540000],[1040000,700000],[1280000,850000],[1520000,1000000],[2000000,1380000],[2600000,1750000],[3200000,2120000],[6400000,4300000]]},{"bt":25,"name":"盾兵营","maxLv":18,"costs":[[1600,0],[6400,0],[11200,0],[16000,0],[20800,0],[31200,31200],[52000,52000],[104000,104000],[210000,210000],[320000,320000],[430000,430000],[560000,560000],[680000,680000],[800000,800000],[1100000,1100000],[1400000,1400000],[1700000,1700000],[3400000,3400000]]},{"bt":26,"name":"弓兵营","maxLv":18,"costs":[[1600,0],[6400,0],[11200,0],[16000,0],[20800,0],[31200,31200],[52000,52000],[104000,104000],[210000,210000],[320000,320000],[430000,430000],[560000,560000],[680000,680000],[800000,800000],[1100000,1100000],[1400000,1400000],[1700000,1700000],[3400000,3400000]]},{"bt":28,"name":"骑兵营","maxLv":18,"costs":[[1600,0],[6400,0],[11200,0],[16000,0],[20800,0],[31200,31200],[52000,52000],[104000,104000],[210000,210000],[320000,320000],[430000,430000],[560000,560000],[680000,680000],[800000,800000],[1100000,1100000],[1400000,1400000],[1700000,1700000],[3400000,3400000]]},{"bt":32,"name":"木工坊","maxLv":18,"costs":[[300,0],[1200,0],[2100,0],[3000,0],[3900,0],[4680,7020],[7800,11700],[9700,24400],[20000,50000],[30000,75000],[40000,100000],[50000,125000],[60000,150000],[70000,175000],[95000,237500],[120000,300000],[145000,362500],[174000,435000]]},{"bt":31,"name":"石作坊","maxLv":18,"costs":[[300,0],[1200,0],[2100,0],[3000,0],[3900,0],[7020,4680],[11700,7800],[24400,9700],[50000,20000],[75000,30000],[100000,40000],[125000,50000],[150000,60000],[175000,70000],[237500,95000],[300000,120000],[362500,145000],[435000,174000]]},{"bt":30,"name":"磨坊","maxLv":18,"costs":[[300,0],[1200,0],[2100,0],[3000,0],[3900,0],[5850,5850],[9800,9800],[19500,19500],[40000,40000],[60000,60000],[80000,80000],[100000,100000],[120000,120000],[140000,140000],[190000,190000],[240000,240000],[290000,290000],[348000,348000]]},{"bt":23,"name":"木料仓","maxLv":18,"costs":[[100,0],[400,0],[700,0],[1000,0],[1300,0],[1560,2340],[2600,3900],[3250,8125],[7000,17500],[10000,25000],[13000,32500],[16500,41250],[20000,50000],[23500,58750],[31500,78750],[40000,100000],[48500,121250],[58200,145500]]},{"bt":10,"name":"石料库","maxLv":18,"costs":[[100,0],[400,0],[700,0],[1000,0],[1300,0],[2340,1560],[3900,2600],[8125,3250],[17500,7000],[25000,10000],[32500,13000],[41250,16500],[50000,20000],[58750,23500],[78750,31500],[100000,40000],[121250,48500],[145500,58200]]},{"bt":11,"name":"粮谷仓","maxLv":18,"costs":[[100,0],[400,0],[700,0],[1000,0],[1300,0],[1950,1950],[3250,3250],[6500,6500],[14000,14000],[20000,20000],[26000,26000],[33000,33000],[40000,40000],[47000,47000],[63000,63000],[80000,80000],[97000,97000],[116400,116400]]},{"bt":24,"name":"民居","maxLv":18,"costs":[[300,0],[1200,0],[2100,0],[3000,0],[3900,0],[5850,5850],[9750,9750],[24400,24400],[50000,50000],[75000,75000],[100000,100000],[125000,125000],[150000,150000],[175000,175000],[237500,237500],[300000,300000],[362500,362500],[435000,435000]]},{"bt":8,"name":"钱庄","maxLv":18,"costs":[[100,0],[400,0],[700,0],[1000,0],[1300,0],[1950,1950],[3250,3250],[8125,8125],[17500,17500],[25000,25000],[32500,32500],[41250,41250],[50000,50000],[58750,58750],[78750,78750],[100000,100000],[121250,121250],[145500,145500]]},{"bt":40,"name":"城防","maxLv":18,"costs":[[400,0],[1600,0],[2800,0],[4000,0],[5200,0],[6240,9360],[10400,15600],[19500,32500],[40800,68000],[62500,104000],[82000,137000],[105000,175000],[128000,213000],[150000,250000],[205000,340000],[260000,433000],[315000,525000],[630000,1050000]]}];

  // S10 武将 1→50 级升级经验表（源自 StreamingAssets/script/autocode/HeroUpgrade.lua）
  const S10_HERO_EXP = [0, 100, 200, 300, 400, 500, 600, 800, 1000, 1300, 1600, 2000, 2400, 2800, 3200, 4400, 5600, 6800, 8400, 9800, 11200, 12600, 14000, 15400, 16800, 18200, 19600, 21000, 22400, 23800, 27600, 31400, 35200, 39000, 42800, 46600, 65600, 87600, 112600, 142000, 172000, 202000, 232000, 262000, 295000, 330000, 370000, 420000, 480000, 550000, 0];

  // S10 资源地 1→15 级经验/衰减线/体力（源自 ResourceGround.lua + S10-11 开荒节奏表）
  const S10_GROUND_EXP = {
    1:  { exp: 100,   expLimit: 1,  energy: 30, power: 10,  zone: '内城', defaultMinLv: 1,  note: '3块→3级' },
    2:  { exp: 200,   expLimit: 1,  energy: 30, power: 20,  zone: '内城', defaultMinLv: 0,  note: '跨级跳过' },
    3:  { exp: 400,   expLimit: 3,  energy: 30, power: 30,  zone: '外城', defaultMinLv: 0,  note: '跨级跳过' },
    4:  { exp: 800,   expLimit: 6,  energy: 30, power: 50,  zone: '外城', defaultMinLv: 3,  note: '4级校场' },
    5:  { exp: 1200,  expLimit: 8,  energy: 30, power: 100, zone: '内城', defaultMinLv: 7,  note: '盾/弓' },
    6:  { exp: 1600,  expLimit: 10, energy: 30, power: 150, zone: '内城', defaultMinLv: 11, note: '7级校场' },
    7:  { exp: 2300,  expLimit: 14, energy: 30, power: 200, zone: '内城', defaultMinLv: 15, note: '内城高产' },
    8:  { exp: 3500,  expLimit: 24, energy: 30, power: 240, zone: '外城', defaultMinLv: 22, note: '8本+4军事府' },
    9:  { exp: 4700,  expLimit: 27, energy: 30, power: 270, zone: '外城', defaultMinLv: 27, note: '外城过渡' },
    10: { exp: 5900,  expLimit: 30, energy: 30, power: 300, zone: '外城', defaultMinLv: 31, note: '二阶弓+姜181' },
    11: { exp: 8200,  expLimit: 34, energy: 30, power: 320, zone: '内城', defaultMinLv: 36, note: '7军事府+姜181' },
    12: { exp: 10500, expLimit: 37, energy: 30, power: 340, zone: '内城', defaultMinLv: 38, note: '二阶满+姜191' },
    13: { exp: 12800, expLimit: 41, energy: 30, power: 360, zone: '内城', defaultMinLv: 40, note: '三阶满+姜201' },
    14: { exp: 15200, expLimit: 43, energy: 30, power: 380, zone: '内城', defaultMinLv: 41, note: '12军事府+姜208' },
    15: { exp: 17600, expLimit: 44, energy: 30, power: 400, zone: '内城', defaultMinLv: 42, note: '终局冲级' },
  };

  // S10 周六同盟贡献商店 UnionCon（源自 Season/s10/DiscountStore.lua）
  const S10_CONTRIB_SHOP = {
    orderPrice: 2800,
    orderCount: 2,
    packPrice: 420,
    packAmount: 30000,
    maxPacksPerRes: 10,
  };

  function defaultLandMinLv() {
    const m = {};
    for (let lv = 1; lv <= 15; lv++) m[lv] = S10_GROUND_EXP[lv].defaultMinLv;
    return m;
  }

  function normalizeLandMinLv(raw) {
    const def = defaultLandMinLv();
    const out = {};
    let hasPositive = false;
    for (let lv = 1; lv <= 15; lv++) {
      const v = raw && raw[lv] !== undefined && raw[lv] !== '' ? Math.floor(Number(raw[lv])) : def[lv];
      out[lv] = Number.isFinite(v) ? Math.max(0, Math.min(50, v)) : def[lv];
      if (out[lv] > 0) hasPositive = true;
    }
    if (!hasPositive) out[1] = 1;
    return out;
  }

  function planLandLevelingRoute(minLvMap, opts) {
    const o = opts || {};
    const startLv = Math.max(1, Math.min(49, Math.floor(Number(o.startLv) || 1)));
    const targetLv = Math.max(startLv, Math.min(50, Math.floor(Number(o.targetLv) || 42)));
    const crossLevelEnabled = o.crossLevelEnabled !== false;
    const crossLevelUnlockLv = Math.max(1, Math.min(50, Math.floor(Number(o.crossLevelUnlockLv) || 3)));
    const minLv = normalizeLandMinLv(minLvMap);

    let curLv = startLv;
    let curExp = 0;
    let maxBeaten = 0;
    const steps = [];
    let totalTiles = 0;
    let totalEnergy = 0;
    let guard = 0;

    while (curLv < targetLv && guard++ < 200) {
      const enabled = [];
      for (let lv = 1; lv <= 15; lv++) {
        if (minLv[lv] > 0 && curLv >= minLv[lv]) enabled.push(lv);
      }

      let pick = null;
      let fallback = false;
      if (!enabled.length) {
        pick = 1;
        fallback = true;
      } else if (crossLevelEnabled && curLv >= crossLevelUnlockLv) {
        pick = enabled[enabled.length - 1];
      } else {
        const seq = enabled.filter((lv) => lv <= maxBeaten + 1);
        pick = seq.length ? seq[seq.length - 1] : enabled[0];
      }

      // Compute next level threshold where a higher land unlocks (or cross-level unlocks)
      let nextJumpLv = null;
      for (let lv = pick + 1; lv <= 15; lv++) {
        if (minLv[lv] > curLv && (nextJumpLv === null || minLv[lv] < nextJumpLv)) {
          nextJumpLv = minLv[lv];
        }
      }
      if (crossLevelEnabled && curLv < crossLevelUnlockLv && (nextJumpLv === null || crossLevelUnlockLv < nextJumpLv)) {
        nextJumpLv = crossLevelUnlockLv;
      }
      const stopLv = Math.min(targetLv, nextJumpLv || targetLv);

      const g = S10_GROUND_EXP[pick];
      const fromLv = curLv;
      let tiles = 0;
      while (curLv < stopLv && tiles < 500) {
        tiles++;
        curExp += g.exp;
        while (curLv < 50 && S10_HERO_EXP[curLv] > 0 && curExp >= S10_HERO_EXP[curLv]) {
          curExp -= S10_HERO_EXP[curLv];
          curLv++;
        }
      }

      maxBeaten = Math.max(maxBeaten, pick);
      totalTiles += tiles;
      totalEnergy += tiles * g.energy;
      steps.push({
        fromLv,
        toLv: curLv,
        landLv: pick,
        tiles,
        energy: tiles * g.energy,
        power: g.power,
        expPerTile: g.exp,
        totalExp: tiles * g.exp,
        overflowExp: curExp,
        zone: g.zone,
        note: g.note,
        expLimit: g.expLimit,
        overExpLimit: curLv > g.expLimit,
        fallback,
        sweepHint: fromLv < 3 ? '内城开荒' : (fromLv < 7 ? '外城换地打(6章前无扫荡)' : '扫荡/翻高地'),
      });
    }

    return {
      startLv,
      targetLv: curLv,
      crossLevelEnabled,
      crossLevelUnlockLv,
      steps,
      totalTiles,
      totalEnergy,
    };
  }

  function calcBuildUpgradePlan(cfg, nowDate) {
    const c = cfg || {};
    const bt = Number(c.bt) || 1;
    const bObj = S10_BUILD_COSTS.find((b) => b.bt === bt) || S10_BUILD_COSTS[0];
    const fromLv = Math.max(0, Math.min(bObj.maxLv - 1, Math.floor(Number(c.fromLv) || 0)));
    const toLv = Math.max(fromLv + 1, Math.min(bObj.maxLv, Math.floor(Number(c.toLv) || (fromLv + 1))));

    let totalW = 0;
    let totalM = 0;
    let maxSingleW = 0;
    let maxSingleM = 0;
    for (let lv = fromLv + 1; lv <= toLv; lv++) {
      const pair = bObj.costs[lv - 1] || [0, 0];
      totalW += pair[0];
      totalM += pair[1];
      if (pair[0] > maxSingleW) maxSingleW = pair[0];
      if (pair[1] > maxSingleM) maxSingleM = pair[1];
    }

    const curW = Math.max(0, Number(c.curW) || 0) * 10000;
    const curM = Math.max(0, Number(c.curM) || 0) * 10000;
    const rateW = Math.max(0, Number(c.rateW) || 0) * 10000; // per hour
    const rateM = Math.max(0, Number(c.rateM) || 0) * 10000;
    const boxSize = Math.max(0, Number(c.boxSize) || 5) * 10000;
    const choiceBoxes = Math.max(0, Math.floor(Number(c.choiceBoxes) || 0));
    const woodBoxes = Math.max(0, Math.floor(Number(c.woodBoxes) || 0));
    const metalBoxes = Math.max(0, Math.floor(Number(c.metalBoxes) || 0));

    const baseNeedW = Math.max(0, totalW - curW - woodBoxes * boxSize);
    const baseNeedM = Math.max(0, totalM - curM - metalBoxes * boxSize);

    // Saturday Contribution Store (UnionCon): 2x 聚义令=5600, wood/metal 420 contrib per 30k (max 10 packs each)
    const useContribShop = !!c.useContribShop;
    const contribPts = Math.max(0, Math.floor(Number(c.contribPts) || 0));
    const buyTwoOrders = c.buyTwoOrders !== false;
    const orderCost = (useContribShop && buyTwoOrders) ? (S10_CONTRIB_SHOP.orderPrice * S10_CONTRIB_SHOP.orderCount) : 0;
    const availContrib = useContribShop ? Math.max(0, contribPts - orderCost) : 0;
    const totalShopPacks = useContribShop ? Math.floor(availContrib / S10_CONTRIB_SHOP.packPrice) : 0;
    const packAmt = S10_CONTRIB_SHOP.packAmount;
    const maxShopPerRes = S10_CONTRIB_SHOP.maxPacksPerRes;

    // Optimize (shopW, shopM, boxW, boxM) to minimize max(tW, tM)
    let bestShopW = 0;
    let bestShopM = 0;
    let bestWBox = 0;
    let bestMBox = 0;
    let bestMin = Infinity;
    let bestUsed = Infinity;

    const maxShopW = useContribShop ? Math.min(maxShopPerRes, totalShopPacks, Math.ceil(baseNeedW / packAmt)) : 0;
    for (let sw = 0; sw <= maxShopW; sw++) {
      const remShopPacks = totalShopPacks - sw;
      const sm = useContribShop ? Math.min(maxShopPerRes, remShopPacks, Math.ceil(baseNeedM / packAmt)) : 0;
      const needW = Math.max(0, baseNeedW - sw * packAmt);
      const needM = Math.max(0, baseNeedM - sm * packAmt);

      const maxUsefulW = boxSize > 0 ? Math.ceil(needW / boxSize) : 0;
      const maxUsefulM = boxSize > 0 ? Math.ceil(needM / boxSize) : 0;

      if (boxSize <= 0 || choiceBoxes <= 0 || (needW === 0 && needM === 0)) {
        const tW = needW === 0 ? 0 : (rateW > 0 ? (needW / rateW) * 60 : Infinity);
        const tM = needM === 0 ? 0 : (rateM > 0 ? (needM / rateM) * 60 : Infinity);
        const wait = Math.max(tW, tM);
        const used = sw + sm;
        if (wait < bestMin - 1e-6 || (Math.abs(wait - bestMin) <= 1e-6 && used < bestUsed)) {
          bestMin = wait;
          bestShopW = sw;
          bestShopM = sm;
          bestWBox = 0;
          bestMBox = 0;
          bestUsed = used;
        }
      } else {
        for (let k = 0; k <= Math.min(choiceBoxes, maxUsefulW); k++) {
          const rW = Math.max(0, needW - k * boxSize);
          const mBoxes = Math.min(choiceBoxes - k, maxUsefulM);
          const rM = Math.max(0, needM - mBoxes * boxSize);
          const tW = rW === 0 ? 0 : (rateW > 0 ? (rW / rateW) * 60 : Infinity);
          const tM = rM === 0 ? 0 : (rateM > 0 ? (rM / rateM) * 60 : Infinity);
          const wait = Math.max(tW, tM);
          const used = sw + sm + k + mBoxes;
          if (wait < bestMin - 1e-6 || (Math.abs(wait - bestMin) <= 1e-6 && used < bestUsed)) {
            bestMin = wait;
            bestShopW = sw;
            bestShopM = sm;
            bestWBox = k;
            bestMBox = mBoxes;
            bestUsed = used;
          }
        }
      }
    }

    const remW = Math.max(0, baseNeedW - bestShopW * packAmt - bestWBox * boxSize);
    const remM = Math.max(0, baseNeedM - bestShopM * packAmt - bestMBox * boxSize);
    const leftoverChoice = Math.max(0, choiceBoxes - bestWBox - bestMBox);
    const shopContribUsed = useContribShop ? (orderCost + (bestShopW + bestShopM) * S10_CONTRIB_SHOP.packPrice) : 0;
    const contribLeft = useContribShop ? Math.max(0, contribPts - shopContribUsed) : 0;

    let wait14Min = 0;
    if (c.day1Before14 && bestMin > 0) {
      const ref = nowDate instanceof Date ? nowDate : new Date();
      const bj = new Date(ref.getTime() + 8 * 3600 * 1000);
      const curMinOfDay = bj.getUTCHours() * 60 + bj.getUTCMinutes();
      if (curMinOfDay < 14 * 60) {
        wait14Min = 14 * 60 - curMinOfDay;
      }
    }

    const totalWaitMin = Number.isFinite(bestMin) ? Math.ceil(bestMin) + wait14Min : Infinity;
    const minWoodWh = maxSingleW > 1500000 ? Math.ceil((maxSingleW - 1000000) / 500000) : 1;
    const minMetalWh = maxSingleM > 1500000 ? Math.ceil((maxSingleM - 1000000) / 500000) : 1;

    return {
      name: bObj.name,
      fromLv,
      toLv,
      totalW,
      totalM,
      remW,
      remM,
      bestWBox,
      bestMBox,
      leftoverChoice,
      useContribShop,
      buyTwoOrders,
      orderCost,
      shopW: bestShopW,
      shopM: bestShopM,
      shopContribUsed,
      contribLeft,
      prodWaitMin: Number.isFinite(bestMin) ? Math.ceil(bestMin) : Infinity,
      wait14Min,
      totalWaitMin,
      minWoodWh,
      minMetalWh,
      maxSingleW,
      maxSingleM,
    };
  }

  // S10/S11 开荒全流程清单（融合 S10 全部 20 章 NewbieTask 主线任务 + 用户双队打地节奏表 + DP最优建筑顺序 + 首日14:00起产 + 6章解锁扫荡 + 精确科技顺序）
  const KAIHUANG_STAGES = [
    { id: 's1', title: '阶段一 · 第1~5章（1~5本 · 1~7级）' },
    { id: 's2', title: '阶段二 · 第6~8章（6~8本 · 7~22级）' },
    { id: 's3', title: '阶段三 · 第9~12章（8~10本 · 22~36级）' },
    { id: 's4', title: '阶段四 · 第13~14章（11~12本 · 36~40级）' },
    { id: 's5', title: '阶段五 · 第15~17章（13~15本 · 40~42级）' },
    { id: 's6', title: '阶段六 · 第18~20章（16~18本 · 冲满收尾）' },
  ];

  const KAIHUANG_STEPS = [
    // 阶段一：第 1~5 章（严格按 S10 NewbieTask Rank 与 BuildingReliance 前置）
    { id: 'c1_land', stage: 's1', cat: 'land', lv: '1章·前段', title: '建木工坊/木料仓/校场，打3块1级地+林场1级', detail: '300经验升3级。', subs: ['木工坊 1级', '木料仓 1级', '校场 1级（上阵主将）', '打3块内城1级地（升到3级）', '内城林场 1级'] },
    { id: 'c1_b2', stage: 's1', cat: 'build', lv: '1章·升2本', title: '升君主殿2级', detail: '1章末尾收尾。', subs: ['君主殿 2级'] },
    { id: 'c2_b', stage: 's1', cat: 'build', lv: '2章·升建筑', title: '建募兵所、磨坊、粮谷仓', detail: '建完正好够3本繁荣度。', subs: ['募兵所 1级', '磨坊 1级', '粮谷仓 1级'] },
    { id: 'c2_tech', stage: 's1', cat: 'tech', lv: '2章·养成', title: '扩建3块内城地1级，研习典籍', detail: '', subs: ['3块内城地 1级', '1将升3级 + 任意技能2级', '典籍研习 1次'] },
    { id: 'c3_b3', stage: 's1', cat: 'build', lv: '3章·升3本', title: '升君主殿3级，校场2级，解锁共鸣', detail: '共鸣后全队等级同步。', subs: ['君主殿 3级', '校场 2级（上阵2将）', '解锁共鸣'] },
    { id: 'c3_land', stage: 's1', cat: 'land', lv: '3章·收尾', title: '4块内城地升2级 + 建荟英楼', detail: '优先升2块林场补木头。', subs: ['2块林场 2级', '另外2块内城地 2级', '建造荟英楼'] },
    { id: 'c4_b4', stage: 's1', cat: 'build', lv: '4章·升4本', title: '升3级后冲君主殿4级、校场4级', detail: '解锁第2队。', subs: ['募兵所/磨坊/木工坊 3级', '君主殿 4级', '校场 4级（开2队）'] },
    { id: 'c45_land', stage: 's1', cat: 'land', lv: '4章·3→7级', title: '双队各2将打外城4级地（盾/弓），换地冲7级', detail: '50势/块；6章前无扫荡，换打外城4级地升7级；天赋：伐异·埋伏·兵势·守卫。', subs: ['占3块外城4级地（150势过4章）', '换打外城4级地冲到 7级', '2队带兵 2000', '4块内城地 3级'] },
    { id: 'c4_rush7', stage: 's1', cat: 'land', lv: '5章·300势', title: '外城补到6块4级地（凑300势力）', detail: '50势/块，补满300势过5章主线。', subs: ['外城凑满 6块4级地（300势力）'] },
    { id: 'c5_tech', stage: 's1', cat: 'tech', lv: '5章·养成', title: '共鸣10级、天赋4次、林场4级', detail: '', subs: ['共鸣 10级', '天赋学习 4次', '1块林场 4级'] },
    { id: 'c5_land', stage: 's1', cat: 'land', lv: '5章·7级', title: '7级打内城5级地（盾/弓）', detail: '1200经验/块，2100/小时。', subs: ['内城5级地（盾/弓）'] },
    { id: 'c5_tt', stage: 's1', cat: 'tuntian', lv: '5章·省令', title: '建四方馆1级 + 屯田开屯立刻取消', detailPaid: '退回令牌，首屯留给8级地。', detailFree: '退回令牌，免费令全留8级地。', subs: ['四方馆 1级', '低级地开屯触发任务', '立刻放地/取消退令'] },
    { id: 'c5_b5', stage: 's1', cat: 'build', lv: '5章·升5本', title: '3兵营4级 → 君主殿5级 → 布告栏1级', detail: '布告栏5本解锁，建完点陈情。', subs: ['盾兵营/弓兵营/骑兵营 4级', '君主殿 5级', '布告栏 1级', '完成陈情 1次'] },

    // 阶段二：第 6~8 章（严格按解锁前置：石作坊+石料库→研学馆；民居+钱庄→军事府）
    { id: 'c6_b6', stage: 's2', cat: 'build', lv: '6章·升6本', title: '600势力+凑28万升君主殿6级（不用点城防）', detail: '外城5级地100势/块；繁荣度28.4万≥28万。', subs: ['外城凑 600势力（约6块5级地）', '共鸣 15级 + 技能总级 20 + 白波1', '募兵所/校场/弓兵营/骑兵营 5级', '木料仓/粮谷仓 5级 + 磨坊/木工坊 4级', '君主殿 6级'] },
    { id: 'c6_acad', stage: 's2', cat: 'build', lv: '6章·研学馆', title: '先建石作坊1和石料库1，解锁研学馆1', detail: '石作坊与石料库都建好才解锁研学馆。', subs: ['石作坊 1级', '石料库 1级', '研学馆 1级'] },
    { id: 'c6_tech', stage: 's2', cat: 'tech', lv: '6章·科技', title: '研学馆起挂一阶弓/骑（≥2级）', detail: '一阶耗木+石（主力4项3.6万木+3.6万石）。', subs: ['研学馆科技总级 ≥2'] },
    { id: 'c6_land', stage: 's2', cat: 'land', lv: '6章·解扫荡', title: '扩建2块5级石场 → 解锁扫荡1次', detail: '6章末尾正式解锁扫荡功能。', subs: ['2块内城石场 5级', '扫荡内城地 1次（解锁扫荡）'] },
    { id: 'c67_sweep', stage: 's2', cat: 'sweep', lv: '6~7章·扫荡', title: '扫荡内城5级地冲11级', detail: '等7级校场再开6级地。', subs: ['扫荡5级地到 11级'] },
    { id: 'c7_b7', stage: 's2', cat: 'build', lv: '7章·升7本', title: '升君主殿7级，秒升校场7级（3将满编）', detail: '共6名武将，共鸣等级同步。', subs: ['石料库 5级 + 石作坊 4级 + 盾兵营 5级', '君主殿 7级', '校场 7级（上阵6名武将）'] },
    { id: 'c7_tech', stage: 's2', cat: 'tech', lv: '7章·养成', title: '共鸣18级、破贼第3章、技能总级40', detail: '', subs: ['共鸣 18级', '破贼平寇第3章', '技能总级 40'] },
    { id: 'c78_land', stage: 's2', cat: 'land', lv: '7~8章·11→15级', title: '11级打6级地（1500势）→ 15级打7级地', detail: '外城6级150势/块，7级200势/块。', subs: ['11级打内城6级地（扩1块6级）', '外城凑 1500势力（约10块6级）', '扫荡6级地到 15级', '打内城7级地'] },
    { id: 'c8_b8', stage: 's2', cat: 'build', lv: '8章·升8本', title: '升君主殿8级 → 民居1+钱庄1 → 军事府4', detail: '民居与钱庄都建好才解锁军事府；实达47.65万无城防。', subs: ['募兵所/木料仓/石料库/粮谷仓 7级', '弓兵营/骑兵营/盾兵营 7级', '木工坊/石作坊/磨坊 6级', '君主殿 8级', '民居 1级 + 钱庄 1级', '军事府 4级（+1800兵）'] },
    { id: 'c8_sweep', stage: 's2', cat: 'sweep', lv: '8章·扫荡7级', title: '扫荡7级地冲22级，凑2500势+7级铜矿', detail: '外城7级地200势/块。', subs: ['扫荡7级地到 22级', '外城凑 2500势力（约13块7级）', '2队带兵 8500', '扩建1块内城铜矿 7级'] },

    // 阶段三：第 9~12 章
    { id: 'c89_land', stage: 's3', cat: 'land', lv: '9章·22级', title: '22级打外城8级地（凑4200势力）', detail: '3500经验/块，3900/小时，240势/块。', subs: ['外城换占约18块8级地（4320势）'] },
    { id: 'c78_tt', stage: 's3', cat: 'tuntian', lv: '8级地·首屯', title: '首次真屯田：外城8级地', detailPaid: '石场+林场约1:1。', detailFree: '全屯短板石/木，禁屯粮铜。', subs: ['外城8级石场/林场开屯'] },
    { id: 'c9_tech', stage: 's3', cat: 'tech', lv: '9章·养成', title: '科技20级、破贼第5章、技能总级60', detail: '一阶弓/骑攻防各5级即达20级。', subs: ['弓攻Ⅰ/骑攻Ⅰ/弓防Ⅰ/骑防Ⅰ 各5级（共20级）', '破贼平寇第5章', '技能总级 60'] },
    { id: 'c9_clout', stage: 's3', cat: 'build', lv: '9章·59万繁荣', title: '凑59万繁荣度（8本零城防精确点法）', detail: '8本军事府上限4级；以下全升完实达59.2万。', subs: ['民居 1→7级 + 钱庄 1→7级', '募兵所/木料仓/石料库/木工坊/石作坊 升8级', '磨坊 7级 + 弓兵营/骑兵营/盾兵营 7→8级'] },
    { id: 'c910_b9', stage: 's3', cat: 'build', lv: '10章·升9本', title: '直冲君主殿9级 → 军事府7/研学馆2/弓兵营9', detail: '9章已凑够59万；9本解锁军事府5~7级。', subs: ['2队带兵 10000 + 技能总级 80', '君主殿 9级', '军事府 4→7级 + 研学馆 2级', '弓兵营 9级（二阶弓）'] },
    { id: 'c910_land', stage: 's3', cat: 'sweep', lv: '10章·27级', title: '扫荡8级冲27级，打外城9级+内城转换', detail: '4700经验/块，270势/块。', subs: ['扫荡8级地到 27级', '打外城9级地', '1块内城地 8级', '内城资源地转换 1次'] },
    { id: 'c10_land', stage: 's3', cat: 'land', lv: '10章·31级', title: '扫荡9级冲31级，打外城10级地', detail: '二阶弓 + 草丛埋伏 + 姜维武力≥181。', subs: ['扫荡9级地到 31级', '打外城10级地'] },
    { id: 'c11_tech', stage: 's3', cat: 'tech', lv: '11章·养成', title: '科技35级、破贼第7章、技能100、8000势力', detail: '外城约27块10级地达8000势力。', subs: ['盾攻Ⅰ/盾防Ⅰ/集火减伤Ⅰ 各5级（累计35级）', '破贼平寇第7章 + 技能总级 100', '外城凑 8000势力（约27块10级地）'] },
    { id: 'c11_clout', stage: 's3', cat: 'build', lv: '11章·74万繁荣', title: '凑74万繁荣度（9本零城防精确点法）', detail: '9本军事府上限7级；以下补完实达74.8万。', subs: ['募兵所/骑兵营(二阶骑)/木工坊/石作坊 升9级', '木料仓/石料库 升9级 + 磨坊/粮谷仓 升8级'] },
    { id: 'c1112_b10', stage: 's3', cat: 'build', lv: '12章·升10本', title: '直冲君主殿10级 → 校场10级/军事府9级', detail: '11章已凑够74万；10本解锁校场10（开3队）与军事府8~9级。', subs: ['君主殿 10级', '校场 7→10级（上阵9将，共鸣同步）', '军事府 7→9级'] },
    { id: 'c12_tech', stage: 's3', cat: 'tech', lv: '12章·养成', title: '共鸣30级、天赋12次、内城地9级', detail: '', subs: ['共鸣 30级', '天赋学习 12次', '1块内城地 9级'] },
    { id: 'c1012_sweep', stage: 's3', cat: 'sweep', lv: '12章·扫荡', title: '扫荡外城10级地冲36级', detail: '5900经验/块。', subs: ['扫荡10级地到 36级'] },
    { id: 'c1012_tt', stage: 's3', cat: 'tuntian', lv: '中期·屯田', title: '中期屯田：主石辅木，禁屯铜', detailPaid: '屯10~11级石场为主，缺粮补1~2次。', detailFree: '全屯10~11级短板石/木。', subs: ['屯10~11级石场/林场'] },

    // 阶段四：第 13~14 章
    { id: 'c13_land', stage: 's4', cat: 'land', lv: '13章·36级', title: '36级打内城11级地', detail: '二阶骑弓 + ≥7级军事府 + 姜维武力≥181。', subs: ['内城11级地（8200经验/块）'] },
    { id: 'c13_b11', stage: 's4', cat: 'build', lv: '13章·升11本', title: '凑91万升君主殿11级 → 秒升军事府11级', detail: '10本军事府上限9级；以下补完达91.0万（不点城防）。', subs: ['募兵所/木工坊/石作坊/木料仓/石料库 升10级', '盾兵营/民居/钱庄/磨坊/粮谷仓 升9级（凑满91万）', '君主殿 11级', '军事府 9→11级'] },
    { id: 'c13_tech', stage: 's4', cat: 'tech', lv: '13章·科技', title: '二阶科技满(70级)，10000势力，16000兵', detail: '提前过14/17章科技门槛，满足12级地前置。', subs: ['二阶弓骑/盾/集火全满（70级）', '外城凑 10000势力（约32~34块）', '破贼第10章 + 2队带兵 16000'] },
    { id: 'c1314_sweep', stage: 's4', cat: 'sweep', lv: '13~14章·38级', title: '扫荡11级冲38级，打内城12级地', detail: '二阶满 + 9~11级军事府 + 姜维武力≥191。', subs: ['扫荡11级地到 38级', '打内城12级地（10500经验/块）'] },
    { id: 'c14_b12', stage: 's4', cat: 'build', lv: '14章·升12本', title: '凑110万升君主殿12级 → 研学馆3/军事府12/三阶兵', detail: '全程不点城防（实达110.0万）。', subs: ['募兵所/木工坊/石作坊/磨坊/木料仓/石料库/粮谷仓 升11级', '弓兵营/骑兵营 升11级 + 盾兵营/民居/钱庄 升10级', '君主殿 12级', '军事府 12级 + 研学馆 3级', '弓兵营 12级 + 骑兵营 12级（三阶兵）'] },
    { id: 'c14_tech', stage: 's4', cat: 'tech', lv: '14章·收尾', title: '破贼12、8块10级内城地、起挂三阶', detail: '', subs: ['切挂三阶弓/骑科技', '8块内城地 10级', '破贼平寇第12章'] },

    // 阶段五：第 15~17 章
    { id: 'c15_sweep', stage: 's5', cat: 'sweep', lv: '15章·扫荡', title: '三阶弓/骑满(90级)，扫荡12级冲40级', detail: '', subs: ['三阶弓/骑攻防全满（90级）', '扫荡12级地到 40级'] },
    { id: 'c15_land', stage: 's5', cat: 'land', lv: '15章·40级', title: '40级打内城13级地', detail: '三阶兵 + 三阶满 + 姜维武力≥201；后可转贾诩/司马懿。', subs: ['打内城13级地（12800经验/块）'] },
    { id: 'c15_b13', stage: 's5', cat: 'build', lv: '15章·升13本', title: '补齐131万升君主殿13级 → 军事府13/校场13（4队）', detail: '不点城防需补1.8万繁荣；外城11/12级地320/340势/块。', subs: ['募兵所/木工坊/石作坊/木料仓/石料库 升12级', '盾兵营 升11级（凑满131万）', '君主殿 13级 + 军事府 13级 + 校场 13级', '外城凑 12000势力 + 破贼14 + 2队18500兵'] },
    { id: 'c16_b14', stage: 's5', cat: 'build', lv: '16章·升14本', title: '凑154万升君主殿14级，12500势力，8块11级地', detail: '低级外城地翻高1级净增20势。', subs: ['募兵所/木工坊/石作坊/磨坊/木料仓/石料库/粮谷仓 升13级', '君主殿 14级', '8块内城地 11级 + 12500势力 + 破贼16'] },
    { id: 'c1617_land', stage: 's5', cat: 'land', lv: '16~17章·41级', title: '扫荡13冲41，打14级地，冲42开15', detail: '≥12级军事府 + 姜维武力≥208。', subs: ['扫荡13级地到 41级', '打内城14级地（15200经验/块）', '扫荡14级地到 42级尝试15级地'] },
    { id: 'c17_b15', stage: 's5', cat: 'build', lv: '17章·升15本', title: '凑180万升君主殿15级 → 研学馆4/军事府15/四阶兵', detail: '全程不点城防。', subs: ['军事府/募兵所/木工坊/石作坊/磨坊/木料仓/石料库/粮谷仓 14级', '弓兵营/骑兵营 14级 + 盾兵营 13级 + 钱庄 12级', '君主殿 15级', '军事府 15级 + 研学馆 4级', '弓兵营 15级 + 骑兵营 15级（四阶兵）'] },
    { id: 'c17_tech', stage: 's5', cat: 'tech', lv: '17章·收尾', title: '破贼18、外城13000势力', detail: '科技早已到70级。', subs: ['外城翻占12/13级地至 13000势力', '破贼平寇第18章'] },

    // 阶段六：第 18~20 章
    { id: 'c1820_tt', stage: 's6', cat: 'tuntian', lv: '18~20章·屯田', title: '后期屯田：备18本与研学馆5级石料', detailPaid: '全屯12~14级，石55%:木45%。', detailFree: '全屯短板最高级地，动态平衡库存。', subs: ['囤足800万木石（18本）', '囤足460万石料（研学馆5级）'] },
    { id: 'c18_b16', stage: 's6', cat: 'build', lv: '18章·升16本', title: '补齐209万升君主殿16级，13500势力', detail: '不点城防需补2.35万繁荣；外城13/14级地360/380势/块。', subs: ['募兵所/木工坊/石作坊/木料仓/石料库 15级', '盾兵营 14级 + 磨坊/粮谷仓 15级', '君主殿 16级', '8块内城地 12级 + 13500势力 + 破贼22'] },
    { id: 'c19_b17', stage: 's6', cat: 'build', lv: '19章·升17本', title: '凑241万升君主殿17级，14000势力', detail: '约37~40块外城12~14级地。', subs: ['军事府/募兵所/木工坊/石作坊/磨坊/木料仓/石料库/粮谷仓 16级', '校场/盾兵营/民居/钱庄 15级', '君主殿 17级', '8块内城地 13级 + 14000势力 + 破贼26'] },
    { id: 'c20_b18', stage: 's6', cat: 'build', lv: '20章·升18本', title: '凑276万升君主殿18级（全程零城防）', detail: '木料仓/石料库≥14级，防卡800万木石。', subs: ['军事府/募兵所/木工坊/石作坊/磨坊/木料仓/石料库/粮谷仓 17级', '弓兵营/骑兵营/盾兵营 17级', '民居 16级 + 钱庄 16级', '君主殿 18级'] },
    { id: 'c20_end', stage: 's6', cat: 'tech', lv: '20章·收尾', title: '弓兵营18、研学馆5、2项一阶辅助满100', detail: '合计2500木+7500石秒满，别点高价军事Ⅳ/Ⅴ。', subs: ['弓兵营 18级 + 研学馆 5级', '2项一阶辅助各5级（凑满100）', '破贼第30章 + 2队带兵 24000'] },
  ];

  /* ================= Utilities (Beijing UTC+8) ================= */
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function nowBeijing(dateObj) {
    const ms = dateObj ? dateObj.getTime() : Date.now();
    return new Date(ms + 8 * 3600000);
  }

  function fmtDate(d) {
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function fmtDateTime(d) {
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${fmtDate(d)} ${hh}:${mm}`;
  }

  function addDaysStr(dateStr, delta) {
    const parts = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + delta));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function diffDaysStr(fromStr, toStr) {
    const a = fromStr.split('-').map(Number);
    const b = toStr.split('-').map(Number);
    const t1 = Date.UTC(a[0], a[1] - 1, a[2]);
    const t2 = Date.UTC(b[0], b[1] - 1, b[2]);
    return Math.round((t2 - t1) / 86400000);
  }

  function genId() {
    return 'ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ================= Hero Math ================= */
  function heroProgressNum(owned, star, shards) {
    if (!owned) return null;
    if (star >= 5) return 5;
    const need = STEP_COST[star] || 30;
    return Math.floor((star + shards / need) * 100 + 1e-6) / 100;
  }

  function heroRedCards(h) {
    const bodyRed = h.owned ? h.bodyStar : 0;
    const bookRed = h.hasBook ? h.bookStar : 0;
    const red = bodyRed + bookRed;
    const bodyCards = h.owned ? 1 + (CUM_CARDS[h.bodyStar] || 0) + Math.floor(h.bodyShards / 10) : 0;
    const bookCards = h.hasBook ? 1 + (CUM_CARDS[h.bookStar] || 0) + Math.floor(h.bookShards / 10) : 0;
    return { red, cards: bodyCards + bookCards, bodyCards, bookCards };
  }

  function shardsNeededTo(curStar, curShards, targetStar) {
    if (curStar >= targetStar) return 0;
    let total = 0;
    for (let s = curStar; s < targetStar && s < 5; s++) {
      total += STEP_COST[s];
    }
    return Math.max(0, total - curShards);
  }

  function isHeroAllMaxed(bodyOwned, bodyStar, hasBook, bookStar, hasWeapon, weaponStar) {
    return !!(
      bodyOwned && Number(bodyStar) >= 5 &&
      hasBook && Number(bookStar) >= 5 &&
      hasWeapon && Number(weaponStar) >= 5
    );
  }

  function calcUpgradeGap(h, cx, pvBody, pvBook, pvWpHas, pvWp, pvWupo) {
    let bodyShards = 0;
    const curBodyOwned = !!(h && h.owned);
    const curBodyStar = curBodyOwned ? Math.max(0, Math.min(5, Number(h.bodyStar) || 0)) : 0;
    const curBodySh = curBodyOwned ? Math.max(0, Number(h.bodyShards) || 0) : 0;
    if (pvBody > curBodyStar || (!curBodyOwned && pvBody >= 0)) {
      if (!curBodyOwned) {
        bodyShards = Math.max(0, 10 - curBodySh) + shardsNeededTo(0, 0, pvBody);
      } else if (pvBody > curBodyStar) {
        bodyShards = shardsNeededTo(curBodyStar, curBodySh, pvBody);
      }
    }

    let bookShards = 0;
    const curHasBook = !!(h && h.hasBook);
    const curBookStar = curHasBook ? Math.max(0, Math.min(5, Number(h.bookStar) || 0)) : 0;
    const curBookSh = curHasBook ? Math.max(0, Number(h.bookShards) || 0) : 0;
    if (!curHasBook) {
      bookShards = Math.max(0, 10 - curBookSh) + shardsNeededTo(0, 0, pvBook);
    } else if (pvBook > curBookStar) {
      bookShards = shardsNeededTo(curBookStar, curBookSh, pvBook);
    }

    let wpBlueprints = 0;
    const curHasWp = !!(h && h.hasBook && h.hasWeapon);
    const curWpIdx = curHasWp ? Math.max(0, Math.min(5, Number(h.weaponStar) || 0)) : -1;
    const tgtWpIdx = pvWpHas ? Math.max(0, Math.min(5, Number(pvWp) || 0)) : -1;
    if (tgtWpIdx > curWpIdx) {
      for (let idx = curWpIdx + 1; idx <= tgtWpIdx; idx++) {
        wpBlueprints += WEAPON_BLUEPRINT_COSTS[idx] || 1;
      }
    }

    let wupoTokens = 0;
    const hasWupo = !!(cx && cx.wupo);
    if (hasWupo) {
      const costs = (cx.wupo && Array.isArray(cx.wupo.costs) && cx.wupo.costs.length >= 4) ? cx.wupo.costs : [1, 1, 2, 3];
      const curWupo = Math.max(0, Math.min(4, Number(h && h.wupoLevel) || 0));
      const tgtWupo = Math.max(0, Math.min(4, Number(pvWupo) || 0));
      if (tgtWupo > curWupo) {
        for (let lv = curWupo; lv < tgtWupo; lv++) {
          wupoTokens += Number(costs[lv]) || 1;
        }
      }
    }

    const belowCurrent = (
      (curBodyOwned && pvBody < curBodyStar) ||
      (curHasBook && pvBook < curBookStar) ||
      (tgtWpIdx < curWpIdx) ||
      (hasWupo && pvWupo < Math.max(0, Math.min(4, Number(h && h.wupoLevel) || 0)))
    );

    return { bodyShards, bookShards, wpBlueprints, wupoTokens, belowCurrent };
  }

  function tryUpgradeHeroPart(h, part) {
    const isBody = part === 'body';
    if (isBody) {
      if (!h.owned) return false;
      let upgraded = false;
      while (h.bodyStar < 5 && h.bodyShards >= STEP_COST[h.bodyStar]) {
        h.bodyShards -= STEP_COST[h.bodyStar];
        h.bodyStar += 1;
        upgraded = true;
      }
      return upgraded;
    }
    if (!h.hasBook) return false;
    let upgraded = false;
    while (h.bookStar < 5 && h.bookShards >= STEP_COST[h.bookStar]) {
      h.bookShards -= STEP_COST[h.bookStar];
      h.bookStar += 1;
      upgraded = true;
    }
    return upgraded;
  }

  function createEmptyLedger(todayStr) {
    const t = todayStr || fmtDate(nowBeijing());
    return {
      schemaVersion: SCHEMA_VERSION,
      ruleVersion: RULE_VERSION,
      appVersion: APP_VERSION,
      baseSnapshot: {
        asOf: `${t} 00:00`,
        asOfDate: t,
        seasonName: '未命名赛季',
        seasonStartDate: t,
        pools: {
          main: { emperorPity: 0, corePity: 0, lastEmperor: null, lastCore: null },
          directed: { pity: 0, target: '未设置' },
          wish: { pity: null, target: '未设置' },
          zhulu: { draws: 0, claimed200: false, claimed300: false, claimed500: false, note: '逐鹿300/500抽' },
        },
        goldContract: 0,
        goldIncludedOnAsOfDate: false,
        yuanbao: 0,
        jade: 0,
        jadeIncludedOnAsOfDate: true,
        dailyDraws: {},
        boxes: { universalCore: 0, exclusiveBook: {} },
        heroes: [],
        historyDrops: [],
      },
      events: [],
      redoStack: [],
      goldDays: {},
      jadeDays: {},
      autoDrawSlots: {},
      settings: {
        autoGoldEnabled: true,
        autoJadeEnabled: true,
        autoFreeDrawsEnabled: true,
        stopGoldFromDate: '',
        lastExportEventId: null,
        lastExportAt: '',
      },
    };
  }

  /* ================= Pure Event Replay Engine ================= */
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const SLOT_KEY_RE = /^\d{4}-\d{2}-\d{2}_(00|12)$/;
  const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,24}$/;

  function syncGoldDays(ledger, todayStr) {
    if (!ledger.settings || !ledger.settings.autoGoldEnabled) return [];
    const start = ledger.baseSnapshot.asOfDate;
    if (!start || !DATE_RE.test(start) || !DATE_RE.test(todayStr) || start >= todayStr) return [];
    const stop = ledger.settings.stopGoldFromDate || '';
    const added = [];
    let cur = addDaysStr(start, 1);
    let guard = 0;
    while (cur <= todayStr && guard < 3650) {
      if (stop && cur >= stop) break;
      if (!(cur in ledger.goldDays)) {
        ledger.goldDays[cur] = 'auto';
        added.push(cur);
      }
      cur = addDaysStr(cur, 1);
      guard++;
    }
    return added;
  }

  function syncJadeDays(ledger, todayStr) {
    if (!ledger.settings || ledger.settings.autoJadeEnabled === false) return [];
    if (!ledger.jadeDays || typeof ledger.jadeDays !== 'object') ledger.jadeDays = {};
    const start = ledger.baseSnapshot.asOfDate;
    if (!start || !DATE_RE.test(start) || !DATE_RE.test(todayStr) || start >= todayStr) return [];
    const added = [];
    let cur = addDaysStr(start, 1);
    let guard = 0;
    while (cur <= todayStr && guard < 3650) {
      if (!(cur in ledger.jadeDays)) {
        ledger.jadeDays[cur] = 'auto';
        added.push(cur);
      }
      cur = addDaysStr(cur, 1);
      guard++;
    }
    return added;
  }

  function syncAutoDrawSlots(ledger, nowDateTimeStr) {
    if (!ledger.settings || !ledger.settings.autoFreeDrawsEnabled) return [];
    if (!ledger.autoDrawSlots || typeof ledger.autoDrawSlots !== 'object') ledger.autoDrawSlots = {};
    const asOf = (ledger.baseSnapshot && ledger.baseSnapshot.asOf) || '';
    const startDate = (ledger.baseSnapshot && ledger.baseSnapshot.asOfDate) || asOf.slice(0, 10);
    const endDate = (nowDateTimeStr || '').slice(0, 10);
    if (!startDate || !endDate || !DATE_RE.test(startDate) || !DATE_RE.test(endDate) || startDate > endDate) return [];
    const added = [];
    let cur = startDate;
    let guard = 0;
    while (cur <= endDate && guard < 3650) {
      for (const slot of [{ suffix: '00', time: '00:00' }, { suffix: '12', time: '12:00' }]) {
        const slotAt = `${cur} ${slot.time}`;
        if (slotAt > asOf && slotAt <= nowDateTimeStr) {
          const key = `${cur}_${slot.suffix}`;
          if (!(key in ledger.autoDrawSlots)) {
            ledger.autoDrawSlots[key] = 'auto';
            added.push(key);
          }
        }
      }
      cur = addDaysStr(cur, 1);
      guard++;
    }
    return added;
  }

  function applyDropToHero(heroMap, heroName, part, amount, autoUpgrade, isFullCard) {
    const h = heroMap[heroName];
    if (!h) return false;
    const addAmt = Math.max(0, Number(amount) || 0);
    let unlocked = false;
    if (part === 'body') {
      const total = Math.max(0, Number(h.bodyShards) || 0) + addAmt;
      if (!h.owned) {
        if (isFullCard || total >= 10) {
          h.owned = true;
          h.bodyStar = 0;
          h.bodyShards = Math.max(0, total - 10);
          unlocked = true;
        } else {
          h.bodyShards = total;
        }
      } else {
        h.bodyShards = total;
      }
      if (autoUpgrade) tryUpgradeHeroPart(h, 'body');
    } else if (part === 'book') {
      const total = Math.max(0, Number(h.bookShards) || 0) + addAmt;
      if (!h.hasBook) {
        if (isFullCard || total >= 10) {
          h.hasBook = true;
          h.bookStar = 0;
          h.bookShards = Math.max(0, total - 10);
          unlocked = true;
        } else {
          h.bookShards = total;
        }
      } else {
        h.bookShards = total;
      }
      if (autoUpgrade) tryUpgradeHeroPart(h, 'book');
    }
    return unlocked;
  }

  function planBookUpgrade(h, targetStar, boxes, useUniversal, extraBoxName) {
    if (!h) {
      return { done: false, rawGap: 0, useUniversalCount: 0, useExclusiveCount: 0, boxCnt: 0, afterBox: 0, needGold: 0 };
    }
    const done = !!(h.hasBook && h.bookStar >= targetStar);
    if (done) {
      return { done: true, rawGap: 0, useUniversalCount: 0, useExclusiveCount: 0, boxCnt: 0, afterBox: 0, needGold: 0 };
    }
    const rawGap = h.hasBook
      ? shardsNeededTo(h.bookStar, h.bookShards, targetStar)
      : Math.max(0, 10 - (Number(h.bookShards) || 0)) + shardsNeededTo(0, 0, targetStar);
    const availUniv = useUniversal ? Math.max(0, (boxes && boxes.universalCore) || 0) : 0;
    const useUniversalCount = Math.min(availUniv, Math.ceil(rawGap / 10));
    const remAfterUniv = Math.max(0, rawGap - useUniversalCount * 10);
    const availExcl = extraBoxName ? Math.max(0, (boxes && boxes.exclusiveBook && boxes.exclusiveBook[extraBoxName]) || 0) : 0;
    const useExclusiveCount = Math.min(availExcl, Math.ceil(remAfterUniv / 10));
    const afterBox = Math.max(0, rawGap - useUniversalCount * 10 - useExclusiveCount * 10);
    return {
      done: false,
      rawGap,
      useUniversalCount,
      useExclusiveCount,
      boxCnt: useUniversalCount + useExclusiveCount,
      afterBox,
      needGold: afterBox * GOLD_PER_SHARD,
    };
  }

  function computeState(ledger, nowDateOrDateTime) {
    const snap = clone(ledger.baseSnapshot);
    const rawNow = nowDateOrDateTime || fmtDateTime(nowBeijing());
    const today = rawNow.slice(0, 10);
    const nowDt = rawNow.length >= 16 ? rawNow.slice(0, 16) : `${today} 23:59`;
    const events = Array.isArray(ledger.events) ? ledger.events : [];
    const goldDays = ledger.goldDays || {};
    const autoDrawSlots = ledger.autoDrawSlots || {};

    const heroMap = {};
    for (const h of snap.heroes) {
      if (!h.hasBook) { h.hasWeapon = false; h.weaponStar = 0; }
      heroMap[h.name] = h;
    }
    if (snap.heroes.length > 0) {
      for (const sup of DEFAULT_ROSTER_SUPPLEMENTS) {
        if (!heroMap[sup.name]) {
          const item = clone(sup);
          snap.heroes.push(item);
          heroMap[item.name] = item;
        }
      }
    }

    const pools = snap.pools;
    if (pools.zhulu && pools.zhulu.claimed500 === undefined) pools.zhulu.claimed500 = false;
    const dailyDraws = snap.dailyDraws || {};
    let gold = snap.goldContract || 0;
    let yuanbao = Number(snap.yuanbao) || 0;
    let jade = Number(snap.jade) || 0;
    const jadeDays = ledger.jadeDays || {};
    const boxes = snap.boxes || { universalCore: 0, exclusiveBook: {} };
    if (!boxes.exclusiveBook) boxes.exclusiveBook = {};

    const historyDrops = (snap.historyDrops || []).slice();

    // Gold days up to `today` (respecting goldIncludedOnAsOfDate for base date!)
    const baseGoldIncluded = snap.goldIncludedOnAsOfDate !== false;
    const goldDayKeys = Object.keys(goldDays).sort();
    for (const d of goldDayKeys) {
      if (!DATE_RE.test(d) || d > today) continue;
      const st = goldDays[d];
      if (d > snap.asOfDate) {
        if (st === 'auto' || st === 'confirmed') gold += GOLD_PER_DAY;
      } else if (d === snap.asOfDate) {
        if (baseGoldIncluded) {
          if (st === 'skipped') gold -= GOLD_PER_DAY;
        } else {
          if (st === 'auto' || st === 'confirmed') gold += GOLD_PER_DAY;
        }
      }
    }

    // Jade days up to `today` (+190/day after midnight)
    const baseJadeIncluded = snap.jadeIncludedOnAsOfDate !== false;
    const jadeDayKeys = Object.keys(jadeDays).sort();
    for (const d of jadeDayKeys) {
      if (!DATE_RE.test(d) || d > today) continue;
      const st = jadeDays[d];
      if (d > snap.asOfDate) {
        if (st === 'auto' || st === 'confirmed') jade += JADE_PER_DAY;
      } else if (d === snap.asOfDate) {
        if (baseJadeIncluded) {
          if (st === 'skipped') jade -= JADE_PER_DAY;
        } else {
          if (st === 'auto' || st === 'confirmed') jade += JADE_PER_DAY;
        }
      }
    }

    // Build chronological timeline: anchor batchId drops to their parent draw timestamp so cross-noon/midnight drops never swallow auto +2
    const parentDrawMap = {};
    events.forEach((ev, idx) => {
      if (ev && ev.type === 'draw' && ev.id) {
        parentDrawMap[ev.id] = { at: ev.at || '', origIdx: idx };
      }
    });

    const timeline = [];
    events.forEach((ev, idx) => {
      if (!ev) return;
      let sortAt = ev.at || '';
      let sortIdx = idx;
      if (ev.type === 'drop' && ev.batchId && parentDrawMap[ev.batchId]) {
        sortAt = parentDrawMap[ev.batchId].at;
        sortIdx = parentDrawMap[ev.batchId].origIdx + 0.5;
      }
      if (sortAt && sortAt > nowDt) return;
      timeline.push({ ...ev, _sortAt: sortAt, _origIdx: sortIdx });
    });

    const baseAsOf = snap.asOf || '';
    for (const key of Object.keys(autoDrawSlots)) {
      if (!SLOT_KEY_RE.test(key)) continue;
      const st = autoDrawSlots[key];
      if (st !== 'auto' && st !== 'confirmed') continue;
      const d = key.slice(0, 10);
      const hh = key.slice(11, 13);
      const at = `${d} ${hh}:00`;
      if (at > baseAsOf && at <= nowDt) {
        timeline.push({
          type: 'draw',
          pool: 'main',
          count: AUTO_FREE_DRAW_COUNT,
          at,
          _sortAt: at,
          _origIdx: -1,
        });
      }
    }
    timeline.sort((a, b) => {
      const cmp = (a._sortAt || '').localeCompare(b._sortAt || '');
      if (cmp !== 0) return cmp;
      return a._origIdx - b._origIdx;
    });

    // Replay events in chronological order
    for (const ev of timeline) {
      const evDate = (ev._sortAt || ev.at || '').slice(0, 10) || today;

      if (ev.type === 'draw') {
        const n = Math.max(0, Number(ev.count) || 0);
        if (ev.pool === 'main') {
          pools.main.emperorPity += n;
          pools.main.corePity += n;
          dailyDraws[evDate] = (dailyDraws[evDate] || 0) + n;
        } else if (ev.pool === 'directed') {
          pools.directed.pity += n;
        } else if (ev.pool === 'wish') {
          pools.wish.pity = (pools.wish.pity == null ? 0 : pools.wish.pity) + n;
        } else if (ev.pool === 'zhulu') {
          pools.zhulu.draws += n;
        }
      } else if (ev.type === 'drop') {
        const pool = ev.pool || 'main';
        const addDraws = ev.addDraws != null
          ? Math.max(0, Math.floor(Number(ev.addDraws) || 0))
          : (ev.addOne ? 1 : 0);
        const tail = Math.max(0, Math.floor(Number(ev.tail) || 0));
        const hName = ev.hero;
        const part = ev.part || 'book';
        const dropTier = ev.dropTier || 'core';
        const defaultNote = addDraws > 1
          ? `共${addDraws}抽·第${Math.max(1, addDraws - tail)}抽出(余${tail})`
          : (addDraws === 1 ? '新增1抽出货' : `批内出货(余${tail})`);

        if (pool === 'main') {
          if (addDraws > 0) {
            pools.main.emperorPity += addDraws;
            pools.main.corePity += addDraws;
            dailyDraws[evDate] = (dailyDraws[evDate] || 0) + addDraws;
          }
          // Exact interval calculation:
          //   interval = pity_before_reset - tail
          const empInt = Math.max(1, pools.main.emperorPity - tail);
          const coreInt = Math.max(1, pools.main.corePity - tail);
          if (dropTier === 'emperor') {
            pools.main.lastEmperor = { name: `${hName}${part === 'body' ? '本体' : '兵书'}`, interval: empInt, at: ev.at };
            pools.main.emperorPity = tail;
            pools.main.corePity = tail;
            historyDrops.push({ at: ev.at, pool: 'main', type: 'emperor', hero: hName, part, interval: empInt, coreInterval: coreInt, note: ev.note || defaultNote });
          } else {
            pools.main.lastCore = { name: `${hName}${part === 'body' ? '本体' : '兵书'}`, interval: coreInt, at: ev.at };
            pools.main.corePity = tail;
            historyDrops.push({ at: ev.at, pool: 'main', type: 'core', hero: hName, part, interval: coreInt, note: ev.note || defaultNote });
          }
        } else if (pool === 'directed') {
          if (addDraws > 0) pools.directed.pity += addDraws;
          if (ev.resetDirected) pools.directed.pity = tail;
          historyDrops.push({ at: ev.at, pool: 'directed', type: 'core', hero: hName, part, interval: null, note: ev.note || (addDraws > 1 ? defaultNote : '定向池出货') });
        } else if (pool === 'wish') {
          if (addDraws > 0) pools.wish.pity = (pools.wish.pity == null ? 0 : pools.wish.pity) + addDraws;
          if (ev.resetWish) pools.wish.pity = tail;
          historyDrops.push({ at: ev.at, pool: 'wish', type: dropTier, hero: hName, part, interval: null, note: ev.note || (addDraws > 1 ? defaultNote : '心愿100出货') });
        } else if (pool === 'zhulu') {
          if (addDraws > 0) pools.zhulu.draws += addDraws;
          historyDrops.push({ at: ev.at, pool: 'zhulu', type: dropTier, hero: hName, part, interval: null, note: ev.note || (addDraws > 1 ? defaultNote : '逐鹿池出货') });
        }

        applyDropToHero(heroMap, hName, part, 10, !!ev.autoUpgrade, true);
      } else if (ev.type === 'shard') {
        const addMain = Math.max(0, Math.floor(Number(ev.addMainDraws) || 0));
        if (addMain > 0) {
          pools.main.emperorPity += addMain;
          pools.main.corePity += addMain;
          dailyDraws[evDate] = (dailyDraws[evDate] || 0) + addMain;
        }
        const buyShards = Math.max(0, Number(ev.buyShards != null ? ev.buyShards : ev.amount) || 0);
        const availUniv = Math.max(0, boxes.universalCore || 0);
        const reqUniv = ev.useUniversalCount != null ? Math.max(0, Math.floor(Number(ev.useUniversalCount) || 0)) : (ev.useUniversalCore ? 1 : 0);
        const usedUniv = Math.min(availUniv, reqUniv);
        boxes.universalCore = availUniv - usedUniv;

        let usedExcl = 0;
        if (ev.useExclusiveBook) {
          const availExcl = Math.max(0, boxes.exclusiveBook[ev.useExclusiveBook] || 0);
          const reqExcl = ev.useExclusiveCount != null ? Math.max(0, Math.floor(Number(ev.useExclusiveCount) || 0)) : 1;
          usedExcl = Math.min(availExcl, reqExcl);
          boxes.exclusiveBook[ev.useExclusiveBook] = availExcl - usedExcl;
        }
        const totalAdd = ev.useUniversalCount != null || ev.useExclusiveCount != null
          ? buyShards + usedUniv * 10 + usedExcl * 10
          : Math.max(0, Number(ev.amount) || 0);
        if (ev.goldDelta) gold += Number(ev.goldDelta) || 0;
        applyDropToHero(heroMap, ev.hero, ev.part || 'book', totalAdd, !!ev.autoUpgrade, false);
      } else if (ev.type === 'gold_adjust') {
        gold += Number(ev.delta) || 0;
      } else if (ev.type === 'currency_adjust') {
        const d = Number(ev.delta) || 0;
        if (ev.kind === 'yuanbao') yuanbao = Math.max(0, yuanbao + d);
        else if (ev.kind === 'jade') jade = Math.max(0, jade + d);
      } else if (ev.type === 'directed_set') {
        if (ev.targetHero) pools.directed.target = String(ev.targetHero);
      } else if (ev.type === 'box_adjust') {
        if (ev.kind === 'universalCore') {
          boxes.universalCore = Math.max(0, (boxes.universalCore || 0) + (Number(ev.delta) || 0));
        } else if (ev.kind === 'exclusiveBook' && ev.hero) {
          boxes.exclusiveBook[ev.hero] = Math.max(0, (boxes.exclusiveBook[ev.hero] || 0) + (Number(ev.delta) || 0));
        }
      } else if (ev.type === 'box_open') {
        const cnt = Math.max(1, Math.min(50, Math.floor(Number(ev.count) || 1)));
        const part = ev.part === 'body' ? 'body' : 'book';
        const reqUniv = Math.max(0, Math.floor(Number(ev.useUniversalCount) || 0));
        if (reqUniv > 0) {
          const availUniv = Math.max(0, boxes.universalCore || 0);
          boxes.universalCore = availUniv - Math.min(availUniv, reqUniv);
        }
        const reqExcl = Math.max(0, Math.floor(Number(ev.useExclusiveCount) || 0));
        if (reqExcl > 0 && ev.hero) {
          const availExcl = Math.max(0, boxes.exclusiveBook[ev.hero] || 0);
          boxes.exclusiveBook[ev.hero] = availExcl - Math.min(availExcl, reqExcl);
        }
        applyDropToHero(heroMap, ev.hero, part, cnt * 10, !!ev.autoUpgrade, true);
      } else if (ev.type === 'zhulu_claim') {
        if (ev.milestone === 200 && !pools.zhulu.claimed200 && pools.zhulu.draws >= 200) {
          pools.zhulu.claimed200 = true;
        }
        if (ev.milestone === 300 && !pools.zhulu.claimed300 && pools.zhulu.draws >= 300) {
          pools.zhulu.claimed300 = true;
          if (ev.addUniversalBox) boxes.universalCore = (boxes.universalCore || 0) + 1;
        }
        if (ev.milestone === 500 && !pools.zhulu.claimed500 && pools.zhulu.draws >= 500) {
          pools.zhulu.claimed500 = true;
          if (ev.addUniversalBox) boxes.universalCore = (boxes.universalCore || 0) + 1;
        }
      } else if (ev.type === 'hero_calibrate') {
        const h = heroMap[ev.hero];
        if (h) {
          const clampInt = (v, lo, hi) => {
            const n = Math.floor(Number(v));
            return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
          };
          h.owned = !!ev.owned;
          h.bodyStar = h.owned ? clampInt(ev.bodyStar, 0, 5) : 0;
          h.bodyShards = clampInt(ev.bodyShards, 0, 9999);
          h.hasBook = !!ev.hasBook;
          h.bookStar = h.hasBook ? clampInt(ev.bookStar, 0, 5) : 0;
          h.bookShards = clampInt(ev.bookShards, 0, 9999);
          if (!h.hasBook) {
            h.hasWeapon = false;
            h.weaponStar = 0;
          } else {
            if (typeof ev.hasWeapon === 'boolean') h.hasWeapon = ev.hasWeapon;
            if (ev.weaponStar !== undefined) h.weaponStar = h.hasWeapon ? clampInt(ev.weaponStar, 0, 5) : 0;
          }
          if (ev.wupoLevel !== undefined) h.wupoLevel = clampInt(ev.wupoLevel, 0, 4);
        }
      } else if (ev.type === 'wish_set') {
        pools.wish.pity = ev.pity === null || ev.pity === '' ? null : Math.max(0, Number(ev.pity) || 0);
      }
    }

    // Aggregates
    const last7Days = [];
    let last7Sum = 0;
    for (let i = 6; i >= 0; i--) {
      const ds = addDaysStr(today, -i);
      const val = dailyDraws[ds] || 0;
      last7Days.push({ date: ds, label: ds.slice(5), count: val });
      last7Sum += val;
    }
    const todayDraws = dailyDraws[today] || 0;
    const avg7 = Math.round((last7Sum / 7) * 10) / 10;
    const seasonDay = snap.seasonStartDate ? Math.max(1, diffDaysStr(snap.seasonStartDate, today) + 1) : 1;

    // Hero totals
    let empRed = 0, empCards = 0, coreRed = 0, coreCards = 0;
    const factionStats = { 魏: { red: 0, cards: 0 }, 蜀: { red: 0, cards: 0 }, 吴: { red: 0, cards: 0 }, 群: { red: 0, cards: 0 } };
    for (const h of snap.heroes) {
      const rc = heroRedCards(h);
      if (h.tier === '皇') { empRed += rc.red; empCards += rc.cards; }
      else { coreRed += rc.red; coreCards += rc.cards; }
      if (factionStats[h.faction]) {
        factionStats[h.faction].red += rc.red;
        factionStats[h.faction].cards += rc.cards;
      }
    }

    // Three dragons (刘备/曹操/孙权 满5星兵书)
    const dragonNames = ['孙权', '刘备', '曹操'];
    const dragons = dragonNames.map((name) => {
      const h = heroMap[name];
      if (!h) return { name, progress: 0, gapShards: 90, gapCards: 9, done: false };
      const gap = h.hasBook ? shardsNeededTo(h.bookStar, h.bookShards, 5) : 100;
      return {
        name,
        progress: h.hasBook ? heroProgressNum(true, h.bookStar, h.bookShards) : 0,
        star: h.hasBook ? h.bookStar : 0,
        shards: h.hasBook ? h.bookShards : 0,
        gapShards: gap,
        gapCards: Math.ceil(gap / 10),
        done: h.hasBook && h.bookStar >= 5,
      };
    });
    const dragonGapShards = dragons.reduce((s, d) => s + d.gapShards, 0);
    const dragonDoneCount = dragons.filter((d) => d.done).length;

    // Zhou Yu 4->5 book goal (two paths, unified with upgrade queue)
    const zy = heroMap['周瑜'];
    const zyPlan = planBookUpgrade(zy, 5, boxes, true, null);
    const zyRawGapShards = zyPlan.rawGap;
    const zyUnivShards = Math.min(zyRawGapShards, zyPlan.useUniversalCount * 10);
    const zyNeedShardsPure = zyPlan.afterBox;
    const zyNeedGoldPure = zyPlan.needGold;
    const zyGapGoldPure = Math.max(0, zyNeedGoldPure - gold);
    const zyDaysPure = Math.ceil(zyGapGoldPure / GOLD_PER_DAY);

    const zyNeedShardsPlus10 = Math.max(0, zyNeedShardsPure - 10);
    const zyNeedGoldPlus10 = zyNeedShardsPlus10 * GOLD_PER_SHARD;
    const zyGapGoldPlus10 = Math.max(0, zyNeedGoldPlus10 - gold);
    const zyDaysPlus10 = Math.ceil(zyGapGoldPlus10 / GOLD_PER_DAY);

    // Upgrade queue: progressive/cumulative, auto-removing completed goals and auto-replenishing from TOP5 cores if <6 remain
    const simBoxes = {
      universalCore: Number(boxes.universalCore) || 0,
      exclusiveBook: { ...(boxes.exclusiveBook || {}) },
    };
    let cumNeedGold = 0;
    let queueCompletedRemoved = 0;
    const activeHeroSet = new Set();
    const queue = [];

    const pushQueueEntry = (q) => {
      const h = heroMap[q.hero];
      if (!h) return;
      const plan = planBookUpgrade(h, q.targetStar, simBoxes, q.hero === '周瑜', q.extraBoxName);
      if (plan.done) {
        queueCompletedRemoved += 1;
        return;
      }
      if (plan.useUniversalCount > 0) {
        simBoxes.universalCore = Math.max(0, simBoxes.universalCore - plan.useUniversalCount);
      }
      if (plan.useExclusiveCount > 0 && q.extraBoxName && simBoxes.exclusiveBook[q.extraBoxName]) {
        simBoxes.exclusiveBook[q.extraBoxName] = Math.max(0, simBoxes.exclusiveBook[q.extraBoxName] - plan.useExclusiveCount);
      }
      cumNeedGold += plan.needGold;
      const stepGapGold = Math.max(0, plan.needGold - gold);
      const cumGapGold = Math.max(0, cumNeedGold - gold);
      const canNow = gold >= cumNeedGold;
      const canNowSingle = gold >= plan.needGold;
      activeHeroSet.add(q.hero);
      queue.push({
        ...q,
        curStar: h.hasBook ? h.bookStar : 0,
        curShards: h.hasBook ? h.bookShards : 0,
        rawGap: plan.rawGap,
        afterBox: plan.afterBox,
        boxCnt: plan.boxCnt,
        useUniversalCount: plan.useUniversalCount,
        useExclusiveCount: plan.useExclusiveCount,
        needGold: plan.needGold,
        cumNeedGold,
        stepGapGold,
        gapGold: cumGapGold,
        days: Math.ceil(cumGapGold / GOLD_PER_DAY),
        done: false,
        canNow,
        canNowSingle,
        conflictsZhouYu: canNowSingle && !canNow && q.hero !== '周瑜' && zyGapGoldPure > 0,
      });
    };

    for (const q of DEFAULT_QUEUE) {
      pushQueueEntry(q);
    }

    if (queue.length < 6) {
      const candidates = Object.values(heroMap)
        .filter((h) => h && h.owned && h.tier === '核心' && TOP5_TEAMS.has(h.team) && h.hasBook && h.bookStar < 5 && !activeHeroSet.has(h.name))
        .map((h) => {
          const nextStar = h.bookStar + 1;
          const extraName = (simBoxes.exclusiveBook && simBoxes.exclusiveBook[h.name] > 0) ? h.name : null;
          const preview = planBookUpgrade(h, nextStar, simBoxes, false, extraName);
          return { hero: h.name, targetStar: nextStar, label: `${h.team} · 自动续接破${nextStar}`, extraBoxName: extraName, sortGold: preview.needGold };
        })
        .sort((a, b) => a.sortGold - b.sortGold);
      for (const c of candidates) {
        if (queue.length >= 6) break;
        pushQueueEntry(c);
      }
    }

    const todayAutoSlots = ['00', '12'].map((hh) => {
      const key = `${today}_${hh}`;
      const at = `${today} ${hh}:00`;
      return {
        key,
        label: hh === '00' ? '0点' : '12点',
        at,
        status: autoDrawSlots[key] || 'none',
        afterBase: at > baseAsOf,
        passed: at <= nowDt,
      };
    });

    return {
      today,
      seasonName: snap.seasonName,
      seasonStartDate: snap.seasonStartDate,
      seasonDay,
      pools,
      gold,
      yuanbao,
      jade,
      todayGoldStatus: goldDays[today] || 'none',
      todayJadeStatus: jadeDays[today] || 'none',
      todayAutoSlots,
      dailyDraws,
      last7Days,
      last7Sum,
      todayDraws,
      avg7,
      boxes,
      heroes: snap.heroes,
      heroMap,
      totals: {
        empRed, empCards, coreRed, coreCards,
        totalRed: empRed + coreRed,
        totalCards: empCards + coreCards,
        factionStats,
      },
      dragons,
      dragonGapShards,
      dragonGapCards: Math.ceil(dragonGapShards / 10),
      dragonDoneCount,
      zhouyu: {
        exists: !!zy,
        curStar: zy && zy.hasBook ? zy.bookStar : 0,
        curShards: zy && zy.hasBook ? zy.bookShards : 0,
        rawGapShards: zyRawGapShards,
        univShards: zyUnivShards,
        needGoldPure: zyNeedGoldPure,
        gapGoldPure: zyGapGoldPure,
        daysPure: zyDaysPure,
        needGoldPlus10: zyNeedGoldPlus10,
        gapGoldPlus10: zyGapGoldPlus10,
        daysPlus10: zyDaysPlus10,
      },
      queue,
      queueCompletedRemoved,
      historyDrops,
    };
  }

  /* ================= Markdown Export Generators ================= */
  function generateBroadcastMd(state, lastEv) {
    const dt = nowBeijing();
    const ts = fmtDateTime(dt);
    const titleSuffix = lastEv ? describeEventShort(lastEv) : '当前快照';
    const goldNote = state.todayGoldStatus === 'skipped'
      ? '今日标记未购（已冲回15）'
      : (state.todayGoldStatus === 'confirmed' ? '今日已确认 +15' : '今日跨日预记 +15');
    const lastEmp = state.pools.main.lastEmperor
      ? `${state.pools.main.lastEmperor.name} ${state.pools.main.lastEmperor.interval} 抽`
      : '暂无';
    const lastCore = state.pools.main.lastCore
      ? `${state.pools.main.lastCore.name} ${state.pools.main.lastCore.interval} 抽`
      : '暂无';
    return [
      `**${ts} · 北京时间（UTC+8）｜抽卡记录更新（${titleSuffix}）**`,
      ``,
      `| 核心看板 | 最新状态 | 变动 / 参考 |`,
      `|---|---|---|`,
      `| **三皇水位** | **${state.pools.main.emperorPity}** | 距 400 参考线 \`${EMPEROR_REF - state.pools.main.emperorPity}\` 抽（上次：${lastEmp}） |`,
      `| **共享核心水位** | **${state.pools.main.corePity}** | 距 60 参考线 \`${CORE_REF - state.pools.main.corePity}\` 抽（上次：${lastCore}） |`,
      `| **金契余额** | **${state.gold} 枚** | ${goldNote} |`,
      ``,
      `### 抽卡统计`,
      `- 当日累计：\`${state.todayDraws}\` 抽｜近 7 天：\`${state.last7Sum}\` 抽（日均 \`${state.avg7.toFixed(1)}\` 抽/天）｜赛季第 \`${state.seasonDay}\` 天`,
      `- 独立池：定向 \`${state.pools.directed.pity}\`｜心愿 \`${state.pools.wish.pity == null ? '待同步' : state.pools.wish.pity}\`｜S10逐鹿 \`${state.pools.zhulu.draws}\``,
      ``,
      `### 养成与当前目标`,
      `- 总养成：\`${state.totals.totalRed} 红 / ${state.totals.totalCards} 张\`（皇 ${state.totals.empRed} 红 ${state.totals.empCards} 张 · 核心 ${state.totals.coreRed} 红 ${state.totals.coreCards} 张）`,
      `- 周瑜兵书（${state.zhouyu.curStar}→5 星）：尚缺 \`${state.zhouyu.gapGoldPure}\` 金契（约 ${state.zhouyu.daysPure} 天）；叠加 S10 300 抽通用书 10 卷仅缺 \`${state.zhouyu.gapGoldPlus10}\` 金契（约 ${state.zhouyu.daysPlus10} 天）`,
    ].join('\n');
  }

  function describeEventShort(ev) {
    if (!ev) return '';
    const pMap = { main: '大池', directed: '定向', wish: '心愿', zhulu: '逐鹿' };
    if (ev.type === 'draw') return `${pMap[ev.pool] || ''} +${ev.count}`;
    if (ev.type === 'drop') {
      let suffix = '';
      if (ev.addDraws > 1) {
        suffix = `(共${ev.addDraws}抽·第${Math.max(1, ev.addDraws - (ev.tail || 0))}抽出)`;
      } else if (ev.addDraws === 1 || ev.addOne) {
        suffix = '(+1抽)';
      } else if (ev.tail > 0) {
        suffix = `(余${ev.tail})`;
      }
      return `${pMap[ev.pool] || ''} 出${ev.hero}${ev.part === 'body' ? '本体' : '兵书'}${suffix}`;
    }
    if (ev.type === 'shard') {
      const partLbl = ev.part === 'body' ? '将符' : '残卷';
      const drawPart = ev.addMainDraws ? `(+${ev.addMainDraws}抽)` : '';
      const goldPart = ev.goldDelta ? `(${ev.goldDelta}金契)` : '';
      return `${ev.source === 'tavern' ? '散片 ' : ''}${ev.hero}${partLbl}+${ev.amount}${drawPart}${goldPart}`;
    }
    if (ev.type === 'gold_adjust') return `金契 ${ev.delta >= 0 ? '+' : ''}${ev.delta}`;
    if (ev.type === 'currency_adjust') {
      const lbl = ev.kind === 'yuanbao' ? '元宝' : '玉';
      return `${lbl} ${ev.delta >= 0 ? '+' : ''}${ev.delta}${ev.note ? `(${ev.note})` : ''}`;
    }
    if (ev.type === 'directed_set') return `定向改为 ${ev.targetHero || '未设置'}`;
    if (ev.type === 'box_open') {
      const parts = [];
      if (ev.useExclusiveCount > 0) parts.push(`扣专属×${ev.useExclusiveCount}`);
      if (ev.useUniversalCount > 0) parts.push(`扣通用×${ev.useUniversalCount}`);
      return `开箱 ${ev.hero}${ev.part === 'body' ? '本体' : '兵书'}×${ev.count || 1}${parts.length ? `(${parts.join('+')})` : ''}`;
    }
    if (ev.type === 'box_adjust') {
      return `箱子 ${ev.kind === 'universalCore' ? '通用核心' : `${ev.hero}专属书`} ${ev.delta >= 0 ? '+' : ''}${ev.delta}`;
    }
    if (ev.type === 'hero_calibrate') return `校准 ${ev.hero}`;
    if (ev.type === 'zhulu_claim') return `领取逐鹿${ev.milestone}抽`;
    if (ev.type === 'wish_set') return `心愿设为${ev.pity == null ? '待同步' : ev.pity}`;
    return ev.type;
  }

  function generateDeltaMd(ledger, state) {
    const lastId = ledger.settings && ledger.settings.lastExportEventId;
    let startIdx = 0;
    if (lastId) {
      const idx = ledger.events.findIndex((e) => e.id === lastId);
      if (idx >= 0) startIdx = idx + 1;
    }
    const delta = ledger.events.slice(startIdx);
    const lines = [`### 增量流水（共 ${delta.length} 笔，截至 ${fmtDateTime(nowBeijing())}）`];
    if (delta.length === 0) {
      lines.push('- 无新增记录');
    } else {
      for (const ev of delta) {
        lines.push(`- \`${ev.at}\` ｜ ${describeEventShort(ev)}`);
      }
    }
    lines.push('', generateBroadcastMd(state, delta[delta.length - 1] || null));
    return lines.join('\n');
  }

  function computeLedgerHash(lgr) {
    if (!lgr || typeof lgr !== 'object') return '';
    const canon = {
      baseSnapshot: lgr.baseSnapshot || null,
      events: Array.isArray(lgr.events) ? lgr.events : [],
      goldDays: lgr.goldDays || {},
      autoDrawSlots: lgr.autoDrawSlots || {},
      settings: {
        autoGoldEnabled: !!(lgr.settings && lgr.settings.autoGoldEnabled),
        autoFreeDrawsEnabled: !(lgr.settings && lgr.settings.autoFreeDrawsEnabled === false),
        stopGoldFromDate: (lgr.settings && lgr.settings.stopGoldFromDate) || '',
      },
    };
    const s = JSON.stringify(canon);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function validateLedger(obj) {
    if (!obj || typeof obj !== 'object') return 'JSON 顶层不是对象';
    if (!obj.baseSnapshot || typeof obj.baseSnapshot !== 'object') return '缺少 baseSnapshot';
    const bs = obj.baseSnapshot;
    if (!bs.pools || typeof bs.pools !== 'object' || !bs.pools.main) return '缺少 baseSnapshot.pools.main';
    if (!Array.isArray(bs.heroes)) return 'baseSnapshot.heroes 不是数组';
    if (!Array.isArray(obj.events)) return 'events 不是数组';
    if (typeof bs.pools.main.emperorPity !== 'number' || !Number.isFinite(bs.pools.main.emperorPity) ||
        typeof bs.pools.main.corePity !== 'number' || !Number.isFinite(bs.pools.main.corePity)) {
      return '大卡池水位必须是有效数字';
    }
    for (const h of bs.heroes) {
      if (!h || typeof h !== 'object' || typeof h.name !== 'string' || !h.name.trim()) return '武将数据缺少名称';
      if (h.id !== undefined && h.id !== null && !SAFE_ID_RE.test(String(h.id))) return `武将 ID 非法: ${String(h.id).slice(0, 16)}`;
    }
    if (obj.goldDays && typeof obj.goldDays === 'object') {
      for (const k of Object.keys(obj.goldDays)) {
        if (!DATE_RE.test(k)) return `goldDays 日期键非法: ${k.slice(0, 16)}`;
      }
    }
    if (obj.autoDrawSlots && typeof obj.autoDrawSlots === 'object') {
      for (const k of Object.keys(obj.autoDrawSlots)) {
        if (!SLOT_KEY_RE.test(k)) return `autoDrawSlots 节点键非法: ${k.slice(0, 20)}`;
      }
    }
    return null;
  }

  function normalizeLedger(raw) {
    const obj = clone(raw);
    obj.schemaVersion = SCHEMA_VERSION;
    obj.ruleVersion = RULE_VERSION;
    obj.appVersion = APP_VERSION;
    if (!Array.isArray(obj.redoStack)) obj.redoStack = [];
    if (!obj.goldDays || typeof obj.goldDays !== 'object') obj.goldDays = {};
    if (!obj.jadeDays || typeof obj.jadeDays !== 'object') obj.jadeDays = {};
    if (!obj.autoDrawSlots || typeof obj.autoDrawSlots !== 'object') obj.autoDrawSlots = {};
    if (!obj.settings || typeof obj.settings !== 'object') obj.settings = {};
    if (typeof obj.settings.autoGoldEnabled !== 'boolean') obj.settings.autoGoldEnabled = true;
    if (typeof obj.settings.autoJadeEnabled !== 'boolean') obj.settings.autoJadeEnabled = true;
    if (typeof obj.settings.autoFreeDrawsEnabled !== 'boolean') obj.settings.autoFreeDrawsEnabled = true;
    if (typeof obj.settings.stopGoldFromDate !== 'string') obj.settings.stopGoldFromDate = '';
    if (typeof obj.settings.lastExportAt !== 'string') obj.settings.lastExportAt = '';
    if (obj.settings.lastExportEventId === undefined) obj.settings.lastExportEventId = null;
    if (!obj.baseSnapshot.dailyDraws || typeof obj.baseSnapshot.dailyDraws !== 'object') obj.baseSnapshot.dailyDraws = {};
    if (!obj.baseSnapshot.boxes || typeof obj.baseSnapshot.boxes !== 'object') obj.baseSnapshot.boxes = { universalCore: 0, exclusiveBook: {} };
    if (!obj.baseSnapshot.boxes.exclusiveBook || typeof obj.baseSnapshot.boxes.exclusiveBook !== 'object') obj.baseSnapshot.boxes.exclusiveBook = {};
    if (!Array.isArray(obj.baseSnapshot.historyDrops)) obj.baseSnapshot.historyDrops = [];
    if (!obj.syncMeta || typeof obj.syncMeta !== 'object') obj.syncMeta = { rev: 0, updatedAt: '', source: '', hash: '' };
    if (typeof obj.syncMeta.rev !== 'number' || !Number.isFinite(obj.syncMeta.rev)) obj.syncMeta.rev = 0;
    if (typeof obj.syncMeta.updatedAt !== 'string') obj.syncMeta.updatedAt = '';
    if (typeof obj.syncMeta.source !== 'string') obj.syncMeta.source = '';
    obj.syncMeta.hash = computeLedgerHash(obj);
    return obj;
  }

  function decideSyncAction(localRev, remoteRev, lastSyncedRev, localHash, remoteHash) {
    const l = Number(localRev) || 0;
    const r = Number(remoteRev) || 0;
    const s = Number(lastSyncedRev) || 0;
    const hashDiff = !!(localHash && remoteHash && localHash !== remoteHash);
    if (l < s || r < s) return hashDiff ? 'conflict' : (r > l ? 'pull' : (l > r ? 'push' : 'noop'));
    const localDirty = l > s;
    const remoteNew = r > s;
    if (localDirty && remoteNew) return 'conflict';
    if (remoteNew && !localDirty) return 'pull';
    if (localDirty && !remoteNew) return 'push';
    if (hashDiff) return 'conflict';
    return 'noop';
  }

  function deleteEventCascade(lgr, id) {
    const removedIds = new Set([id]);
    for (const e of lgr.events) {
      if (e.batchId && removedIds.has(e.batchId)) removedIds.add(e.id);
    }
    lgr.events = lgr.events.filter((e) => !removedIds.has(e.id));
    lgr.redoStack = [];
    return removedIds.size;
  }

  function getPortraitSrc(heroId) {
    if (!heroId) return '';
    if (typeof window !== 'undefined' && window.__EMBEDDED_PORTRAITS__ && window.__EMBEDDED_PORTRAITS__[String(heroId)]) {
      return window.__EMBEDDED_PORTRAITS__[String(heroId)];
    }
    return `./portraits/${heroId}.webp`;
  }

  function getFxSrc(name) {
    if (!name) return '';
    if (typeof window !== 'undefined' && window.__EMBEDDED_FX__ && window.__EMBEDDED_FX__[name]) {
      return window.__EMBEDDED_FX__[name];
    }
    return `./fx/${name}.webp`;
  }

  function getCardUiSrc(name) {
    if (!name) return '';
    if (typeof window !== 'undefined' && window.__EMBEDDED_CARD_UI__ && window.__EMBEDDED_CARD_UI__[name]) {
      return window.__EMBEDDED_CARD_UI__[name];
    }
    return `./card_ui/${name}.webp`;
  }

  function renderCardSlotsHtml(opts) {
    const o = opts || {};
    const owned = o.owned !== false;
    const hasBook = !!o.hasBook;
    const bkStar = hasBook ? Math.max(0, Math.min(5, Number(o.bookStar) || 0)) : 0;
    const hasWeapon = !!o.hasWeapon;
    const wpStar = hasWeapon ? Math.max(0, Math.min(5, Number(o.weaponStar) || 0)) : 0;
    const hasWupo = !!o.hasWupo;
    const wupoLv = hasWupo ? Math.max(0, Math.min(4, Number(o.wupoLevel) || 0)) : 0;
    const wpBgKey = hasWupo && wupoLv >= 1 ? 'slot_wp_bg_act' : 'slot_wp_bg';
    const wpTrackHtml = hasWupo && wupoLv >= 2
      ? `<img class="ig-wupo-track" src="${getCardUiSrc('wupo_bar_bg')}" alt="" />`
        + (wupoLv >= 2 ? `<img class="ig-wupo-bar b1" src="${getCardUiSrc('wupo_bar_lit')}" alt="" />` : '')
        + (wupoLv >= 3 ? `<img class="ig-wupo-bar b2" src="${getCardUiSrc('wupo_bar_lit')}" alt="" />` : '')
        + (wupoLv >= 4 ? `<img class="ig-wupo-bar b3" src="${getCardUiSrc('wupo_bar_lit')}" alt="" />` : '')
      : '';
    return `<div class="ig-slot-row ig-slot-wp ${!hasBook ? 'is-locked' : (!owned ? 'is-unowned' : '')}">`
      + `<img class="ig-slot-bg" src="${getCardUiSrc(wpBgKey)}" alt="" />`
      + `<img class="ig-slot-ico wp" src="${getCardUiSrc('ico_wp')}" alt="" />`
      + `<img class="ig-sock-base" src="${getCardUiSrc('sock_wp_base')}" alt="" />`
      + (wpStar >= 1 ? `<img class="ig-sock-star" src="${getCardUiSrc('sock_s' + wpStar)}" alt="" />` : '')
      + wpTrackHtml
      + `</div>`
      + `<div class="ig-slot-row ig-slot-bk ${!hasBook ? 'is-locked' : (!owned ? 'is-unowned' : '')}">`
      + `<img class="ig-slot-bg" src="${getCardUiSrc('slot_bk_bg')}" alt="" />`
      + `<img class="ig-slot-ico bk" src="${getCardUiSrc('ico_bk')}" alt="" />`
      + `<img class="ig-sock-base" src="${getCardUiSrc('sock_bk_base')}" alt="" />`
      + (bkStar >= 1 ? `<img class="ig-sock-star" src="${getCardUiSrc('sock_s' + bkStar)}" alt="" />` : '')
      + `</div>`;
  }

  function renderCardStarsHtml(litStars) {
    const lit = Math.max(0, Math.min(5, Number(litStars) || 0));
    let out = '';
    for (let i = 0; i < 5; i++) {
      out += `<img class="ig-star" src="${getCardUiSrc(i < lit ? 'star_on' : 'star_off')}" alt="" />`;
    }
    return out;
  }

  function renderInGameCardClipHtml(opts) {
    const o = opts || {};
    const facMap = { '魏': 'wei', '蜀': 'shu', '吴': 'wu', '群': 'qun' };
    const facKey = facMap[o.faction] || 'qun';
    const season = Number(o.season) || 1;
    const seasonKey = season === 2 ? 'season_s2' : (season === 3 ? 'season_s3' : (season >= 4 ? 'season_ex' : ''));
    const owned = o.owned !== false;
    const litStars = owned ? Math.max(0, Math.min(5, Number(o.bodyStar) || 0)) : 0;
    const rimSrc = getFxSrc('card_gold_rim');
    const causticSrc = getFxSrc('gold_caustic');
    const maskSrc = getFxSrc('card_halo_mask');
    const causticStyle = `background-image:url('${causticSrc}');-webkit-mask-image:url('${maskSrc}');mask-image:url('${maskSrc}');`;
    const rimStyle = `background-image:url('${rimSrc}');`;
    const slotsId = o.isDetail ? ' id="pvCardSlots"' : '';
    const starsId = o.isDetail ? ' id="pvCardStars"' : '';
    const safeName = escHtml(o.name || '');
    const safeFac = escHtml(o.faction || '');
    return `<div class="hcard-clip">`
      + `<img class="ig-portrait" src="${getPortraitSrc(o.id)}" alt="${safeName}" ${o.isDetail ? '' : 'loading="lazy" '}onerror="this.style.opacity='0.22'" />`
      + `<img class="ig-frame" src="${getCardUiSrc('frame_orange')}" alt="" />`
      + `<div class="burn-rim-tex" style="${rimStyle}"></div>`
      + `<div class="burn-caustic-flow" style="${causticStyle}"></div>`
      + `<img class="ig-fac-ribbon" src="${getCardUiSrc('fac_ribbon')}" alt="" />`
      + `<img class="ig-fac-crest" src="${getCardUiSrc('fac_' + facKey)}" alt="${safeFac}" />`
      + (seasonKey ? `<img class="ig-season" src="${getCardUiSrc(seasonKey)}" alt="" />` : '')
      + `<div class="ig-slots"${slotsId}>${renderCardSlotsHtml({
        owned,
        hasBook: !!o.hasBook,
        bookStar: o.bookStar,
        hasWeapon: !!o.hasWeapon,
        weaponStar: o.weaponStar,
        hasWupo: !!o.hasWupo,
        wupoLevel: o.wupoLevel,
      })}</div>`
      + `<div class="ig-stars"${starsId}>${renderCardStarsHtml(litStars)}</div>`
      + `<div class="ig-name ${!owned ? 'is-unowned' : ''}">${owned ? `50 ${safeName}` : safeName}</div>`
      + `</div>`;
  }

  // Node.js export for unit tests
  const CoreAPI = {
    SCHEMA_VERSION,
    RULE_VERSION,
    APP_VERSION,
    STEP_COST,
    CUM_CARDS,
    GOLD_PER_SHARD,
    GOLD_PER_DAY,
    AUTO_FREE_DRAW_COUNT,
    WEAPON_BLUEPRINT_COSTS,
    WUPO_LEVEL_LABELS,
    heroProgressNum,
    heroRedCards,
    shardsNeededTo,
    isHeroAllMaxed,
    calcUpgradeGap,
    planBookUpgrade,
    computeLedgerHash,
    createEmptyLedger,
    syncGoldDays,
    syncAutoDrawSlots,
    computeState,
    validateLedger,
    normalizeLedger,
    decideSyncAction,
    deleteEventCascade,
    generateBroadcastMd,
    generateDeltaMd,
    describeEventShort,
    getCardUiSrc,
    renderCardSlotsHtml,
    renderCardStarsHtml,
    renderInGameCardClipHtml,
    KAIHUANG_STAGES,
    KAIHUANG_STEPS,
    S10_BUILD_COSTS,
    S10_HERO_EXP,
    S10_GROUND_EXP,
    S10_CONTRIB_SHOP,
    defaultLandMinLv,
    planLandLevelingRoute,
    calcBuildUpgradePlan,
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CoreAPI;
  }
  if (typeof window === 'undefined') return;

  /* ================= Browser UI Application ================= */
  let ledger = loadLedger();
  let syncCfg = loadSyncCfg();
  let syncState = 'idle'; // idle | syncing | synced | pending | conflict | error
  let syncPushTimer = null;
  let syncInFlight = false;
  let syncRequeueMode = null;
  let activeHeroModalName = null;
  let dirtyTabs = { draw: true, heroes: true, plan: true, guide: true, history: true, settings: true };
  let kaihuangState = null;
  let guideFilterCat = 'ALL';
  let guideActiveTool = null; // null | 'team' | 'calc' | 'land'
  const guideExpandedSteps = new Set();
  const guideStageToggle = {};
  let guideHideDone = false;
  let uiPref = loadUiPref();
  let activeTab = uiPref.tab || 'draw';
  let lastNonSettingsTab = activeTab === 'settings' ? 'draw' : activeTab;
  let activePool = uiPref.pool || 'main';
  let activeFaction = 'ALL';
  let activeRoleFilter = uiPref.heroRoleFilter || 'ALL';
  let heroSortBy = uiPref.heroSortBy || 'default';
  let heroSortDir = uiPref.heroSortDir || 'desc';
  let heroViewMode = uiPref.heroViewMode || 'grid';
  let lastRenderedHeroOrder = [];
  let activeHistFilter = 'ALL';
  let zyMode = uiPref.zyMode || 'pure'; // 'pure' | 'plus10'
  let currentState = null;
  let heroCodex = (typeof window !== 'undefined' && window.__EMBEDDED_HERO_CODEX__) ? window.__EMBEDDED_HERO_CODEX__ : null;

  function getAvatarSrc(heroId) {
    if (!heroId) return '';
    if (typeof window !== 'undefined' && window.__EMBEDDED_AVATARS__ && window.__EMBEDDED_AVATARS__[String(heroId)]) {
      return window.__EMBEDDED_AVATARS__[String(heroId)];
    }
    return `./avatars/${heroId}.webp`;
  }

  function avatarImgHtml(heroId, name, cls) {
    const src = getAvatarSrc(heroId);
    const ch = escHtml((name || '?').slice(0, 1));
    if (!src) return `<span class="hero-avatar-fallback">${ch}</span>`;
    return `<img class="${cls || 'hero-avatar'}" src="${src}" alt="${ch}" loading="lazy" onerror="this.style.display='none'" />`;
  }

  function getWeaponFullSrc(heroId) {
    if (typeof window !== 'undefined' && window.__EMBEDDED_WEAPON_IMG__ && window.__EMBEDDED_WEAPON_IMG__[String(heroId)]) {
      return window.__EMBEDDED_WEAPON_IMG__[String(heroId)];
    }
    return `./weapon_img/${heroId}.webp`;
  }

  function getCodexIconSrc(key) {
    if (!key) return '';
    if (typeof window !== 'undefined' && window.__EMBEDDED_CODEX_ICONS__ && window.__EMBEDDED_CODEX_ICONS__[key]) {
      return window.__EMBEDDED_CODEX_ICONS__[key];
    }
    return `./icons_codex/${key}.webp`;
  }

  function codexIconHtml(key, extraCls) {
    const src = getCodexIconSrc(key);
    if (!src) return '';
    return `<img class="codex-icon ${extraCls || ''}" src="${src}" alt="" loading="lazy" onerror="this.style.display='none'" />`;
  }

  function loadHeroCodex() {
    if (heroCodex) return;
    fetch('./hero_codex.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          heroCodex = d;
          dirtyTabs.heroes = true;
          if (activeTab === 'heroes') renderHeroesTab();
          if (activeHeroModalName && !document.getElementById('modalBackdrop').classList.contains('hidden')) {
            openHeroDetailModal(activeHeroModalName);
          }
        }
      })
      .catch(() => {});
  }

  function loadSyncCfg() {
    try {
      const c = JSON.parse(localStorage.getItem(SYNC_CFG_KEY) || '{}');
      return {
        gistId: typeof c.gistId === 'string' ? c.gistId.trim() : '',
        token: typeof c.token === 'string' ? c.token.trim() : '',
        autoSync: c.autoSync !== false,
        lastSyncedRev: Number(c.lastSyncedRev) || 0,
        lastSyncAt: typeof c.lastSyncAt === 'string' ? c.lastSyncAt : '',
        lastError: typeof c.lastError === 'string' ? c.lastError : '',
      };
    } catch {
      return { gistId: '', token: '', autoSync: true, lastSyncedRev: 0, lastSyncAt: '', lastError: '' };
    }
  }
  function saveSyncCfg() {
    try { localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(syncCfg)); } catch {}
  }
  function isSyncConfigured() {
    return !!(syncCfg.gistId && syncCfg.token);
  }
  function updateSyncIndicator() {
    const dot = document.getElementById('saveIndicator');
    const badge = document.getElementById('syncBadge');
    const stText = document.getElementById('syncStatusText');
    if (dot) {
      dot.className = 'save-dot';
      if (!isSyncConfigured()) {
        dot.textContent = '离线已保存';
      } else if (syncState === 'syncing') {
        dot.textContent = '☁ 同步中…';
        dot.classList.add('syncing');
      } else if (syncState === 'pending') {
        dot.textContent = '☁ 待同步';
        dot.classList.add('pending');
      } else if (syncState === 'conflict') {
        dot.textContent = '☁ 冲突';
        dot.classList.add('error');
      } else if (syncState === 'error') {
        dot.textContent = '☁ 同步失败';
        dot.classList.add('error');
      } else {
        dot.textContent = '☁ 已同步';
      }
    }
    if (badge) {
      badge.className = 'badge ' + (!isSyncConfigured() ? 'badge-muted' : (syncState === 'synced' || syncState === 'idle' ? 'badge-green' : (syncState === 'conflict' || syncState === 'error' ? 'badge-red' : 'badge-gold')));
      badge.textContent = !isSyncConfigured() ? '未配置' : (syncState === 'syncing' ? '同步中' : syncState === 'pending' ? '待上传' : syncState === 'conflict' ? '有冲突' : syncState === 'error' ? '失败' : '已连接');
    }
    if (stText && isSyncConfigured()) {
      const localRev = (ledger.syncMeta && ledger.syncMeta.rev) || 0;
      const errPart = syncCfg.lastError ? ` · 错误：${escHtml(syncCfg.lastError)}` : '';
      stText.innerHTML = `上次同步：${escHtml(syncCfg.lastSyncAt || '尚未同步')} · 本机 r${localRev} / 已同步 r${syncCfg.lastSyncedRev}${errPart}`;
    }
  }

  function bumpLocalRev() {
    if (!ledger.syncMeta || typeof ledger.syncMeta !== 'object') ledger.syncMeta = { rev: 0, updatedAt: '', source: '', hash: '' };
    ledger.syncMeta.rev = (Number(ledger.syncMeta.rev) || 0) + 1;
    ledger.syncMeta.updatedAt = new Date().toISOString();
    ledger.syncMeta.source = 'mobile-pwa';
    ledger.syncMeta.hash = computeLedgerHash(ledger);
    if (isSyncConfigured()) {
      syncState = 'pending';
      updateSyncIndicator();
      if (syncCfg.autoSync) scheduleSyncPush();
    }
  }

  function scheduleSyncPush() {
    clearTimeout(syncPushTimer);
    syncPushTimer = setTimeout(() => {
      if (isSyncConfigured() && syncCfg.autoSync && navigator.onLine !== false) {
        syncWithGist({ mode: 'auto', silent: true });
      }
    }, 2000);
  }

  async function fetchRemoteGist() {
    const resp = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncCfg.gistId)}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${syncCfg.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const files = data.files || {};
    const fObj = files[GIST_FILENAME];
    if (!fObj) throw new Error(`Gist 中缺少 ${GIST_FILENAME}`);
    let content = fObj.content;
    if (fObj.truncated && fObj.raw_url) {
      const rr = await fetch(fObj.raw_url, { cache: 'no-store' });
      if (!rr.ok) throw new Error(`拉取大文件失败 HTTP ${rr.status}`);
      content = await rr.text();
    }
    const parsed = JSON.parse(content);
    const err = validateLedger(parsed);
    if (err) throw new Error(`云端格式异常: ${err}`);
    return normalizeLedger(parsed);
  }

  async function pushRemoteGist(obj) {
    const body = {
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(obj, null, 2),
        },
      },
    };
    const resp = await fetch(`https://api.github.com/gists/${encodeURIComponent(syncCfg.gistId)}`, {
      method: 'PATCH',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${syncCfg.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return true;
  }

  function openSyncConflictModal(remoteLedger) {
    const localSt = computeState(ledger, fmtDate(nowBeijing()));
    const remoteSt = computeState(remoteLedger, fmtDate(nowBeijing()));
    const lRev = (ledger.syncMeta && ledger.syncMeta.rev) || 0;
    const rRev = (remoteLedger.syncMeta && remoteLedger.syncMeta.rev) || 0;
    openModal('发现双端台账分叉（请二选一）', `
      <div style="font-size:12px;line-height:1.7;margin-bottom:10px;">
        <div><strong>本机 (r${lRev})</strong>：三皇 ${escHtml(localSt.pools.main.emperorPity)} / 核心 ${escHtml(localSt.pools.main.corePity)} / 金契 ${escHtml(localSt.gold)} / 流水 ${ledger.events.length} 笔</div>
        <div><strong>云端 (r${rRev})</strong>：三皇 ${escHtml(remoteSt.pools.main.emperorPity)} / 核心 ${escHtml(remoteSt.pools.main.corePity)} / 金契 ${escHtml(remoteSt.gold)} / 流水 ${remoteLedger.events.length} 笔</div>
      </div>
      <div class="btn-grid-2">
        <button class="btn btn-outline" id="mUseRemote">用云端覆盖本机</button>
        <button class="btn btn-primary" id="mUseLocal">用本机覆盖云端</button>
      </div>
    `, (body) => {
      body.querySelector('#mUseRemote').onclick = () => {
        const prevBackup = clone(ledger);
        try { localStorage.setItem(STORAGE_KEY + '_prev_bak', JSON.stringify(prevBackup)); } catch {}
        ledger = remoteLedger;
        if (!persistLedger()) {
          ledger = prevBackup;
          showToast('本机存储写入失败，已回滚');
          return;
        }
        syncCfg.lastSyncedRev = rRev;
        syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
        syncCfg.lastError = '';
        syncState = 'synced';
        saveSyncCfg();
        closeModal();
        render();
        showToast('已采用云端台账');
      };
      body.querySelector('#mUseLocal').onclick = async () => {
        closeModal();
        if (!ledger.syncMeta) ledger.syncMeta = { rev: 0, updatedAt: '', source: '', hash: '' };
        ledger.syncMeta.rev = Math.max(lRev, rRev) + 1;
        ledger.syncMeta.updatedAt = new Date().toISOString();
        ledger.syncMeta.source = 'mobile-conflict-win';
        ledger.syncMeta.hash = computeLedgerHash(ledger);
        persistLedger();
        await syncWithGist({ mode: 'push', silent: false });
      };
    });
  }

  async function syncWithGist(opts) {
    const mode = (opts && opts.mode) || 'auto';
    const silent = !!(opts && opts.silent);
    if (!isSyncConfigured()) {
      if (!silent) showToast('请先在设置填入 Gist ID 与 Token');
      return;
    }
    if (syncInFlight) {
      if (mode === 'push' || mode === 'auto') syncRequeueMode = mode;
      return;
    }
    if (navigator.onLine === false) {
      syncState = 'pending';
      updateSyncIndicator();
      if (!silent) showToast('当前离线，连网后将自动同步');
      return;
    }
    syncInFlight = true;
    syncRequeueMode = null;
    syncState = 'syncing';
    updateSyncIndicator();
    try {
      const remote = await fetchRemoteGist();
      const lRev = (ledger.syncMeta && ledger.syncMeta.rev) || 0;
      const rRev = (remote.syncMeta && remote.syncMeta.rev) || 0;
      const lHash = computeLedgerHash(ledger);
      const rHash = computeLedgerHash(remote);

      if (mode === 'pull') {
        const prevBackup = clone(ledger);
        try { localStorage.setItem(STORAGE_KEY + '_prev_bak', JSON.stringify(prevBackup)); } catch {}
        ledger = remote;
        if (!persistLedger()) {
          ledger = prevBackup;
          throw new Error('本机存储写入失败，已回滚');
        }
        adoptRemoteKaihuang(remote);
        syncCfg.lastSyncedRev = rRev;
        syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
        syncCfg.lastError = '';
        syncState = 'synced';
        saveSyncCfg();
        render();
        if (!silent) showToast(`已拉取云端 (r${rRev})`);
      } else if (mode === 'push') {
        if (!ledger.syncMeta) ledger.syncMeta = { rev: 0, updatedAt: '', source: '', hash: '' };
        if (ledger.syncMeta.rev <= rRev) {
          ledger.syncMeta.rev = rRev + 1;
          ledger.syncMeta.updatedAt = new Date().toISOString();
          ledger.syncMeta.source = 'mobile-push';
          ledger.syncMeta.hash = computeLedgerHash(ledger);
          persistLedger();
        }
        const pushSnap = clone(ledger);
        const sentRev = pushSnap.syncMeta.rev;
        await pushRemoteGist(pushSnap);
        syncCfg.lastSyncedRev = sentRev;
        syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
        syncCfg.lastError = '';
        const curRevNow = (ledger.syncMeta && ledger.syncMeta.rev) || 0;
        syncState = curRevNow > sentRev ? 'pending' : 'synced';
        saveSyncCfg();
        updateSyncIndicator();
        if (curRevNow > sentRev && syncCfg.autoSync) scheduleSyncPush();
        if (!silent) showToast(`已上传云端 (r${sentRev})`);
      } else {
        const action = decideSyncAction(lRev, rRev, syncCfg.lastSyncedRev, lHash, rHash);
        if (action === 'pull') {
          const prevBackup = clone(ledger);
          try { localStorage.setItem(STORAGE_KEY + '_prev_bak', JSON.stringify(prevBackup)); } catch {}
          ledger = remote;
          if (!persistLedger()) {
            ledger = prevBackup;
            throw new Error('本机存储写入失败，已回滚');
          }
          adoptRemoteKaihuang(remote);
          syncCfg.lastSyncedRev = rRev;
          syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
          syncCfg.lastError = '';
          syncState = 'synced';
          saveSyncCfg();
          render();
          if (!silent) showToast(`已同步云端最新 (r${rRev})`);
        } else if (action === 'push') {
          const pushSnap = clone(ledger);
          const sentRev = (pushSnap.syncMeta && pushSnap.syncMeta.rev) || 0;
          await pushRemoteGist(pushSnap);
          syncCfg.lastSyncedRev = sentRev;
          syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
          syncCfg.lastError = '';
          const curRevNow = (ledger.syncMeta && ledger.syncMeta.rev) || 0;
          syncState = curRevNow > sentRev ? 'pending' : 'synced';
          saveSyncCfg();
          updateSyncIndicator();
          if (curRevNow > sentRev && syncCfg.autoSync) scheduleSyncPush();
          if (!silent) showToast(`已上传至云端 (r${sentRev})`);
        } else if (action === 'conflict') {
          syncState = 'conflict';
          syncCfg.lastError = '';
          updateSyncIndicator();
          openSyncConflictModal(remote);
        } else {
          syncCfg.lastSyncedRev = Math.max(syncCfg.lastSyncedRev, lRev, rRev);
          syncCfg.lastSyncAt = fmtDateTime(nowBeijing());
          syncCfg.lastError = '';
          syncState = 'synced';
          saveSyncCfg();
          updateSyncIndicator();
          if (!silent) showToast('云端与本机已一致');
        }
      }
    } catch (e) {
      syncState = 'error';
      syncCfg.lastError = e && e.message ? e.message : '网络异常';
      saveSyncCfg();
      updateSyncIndicator();
      if (!silent) showToast(`同步失败：${syncCfg.lastError}`);
    } finally {
      syncInFlight = false;
      if (syncRequeueMode && isSyncConfigured() && syncCfg.autoSync && navigator.onLine !== false) {
        const nextMode = syncRequeueMode;
        syncRequeueMode = null;
        scheduleSyncPush();
        if (nextMode === 'push') syncWithGist({ mode: 'push', silent: true });
      }
    }
  }

  function loadUiPref() {
    try {
      return JSON.parse(localStorage.getItem(UI_PREF_KEY) || '{}');
    } catch { return {}; }
  }
  function saveUiPref() {
    try {
      localStorage.setItem(UI_PREF_KEY, JSON.stringify({
        tab: activeTab,
        pool: activePool,
        zyMode,
        heroRoleFilter: activeRoleFilter,
        heroSortBy,
        heroSortDir,
        heroViewMode,
      }));
    } catch {}
  }

  function loadLedger() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!validateLedger(parsed)) {
          return normalizeLedger(parsed);
        }
      }
    } catch {}
    if (window.__EMBEDDED_INITIAL_LEDGER__) {
      return normalizeLedger(window.__EMBEDDED_INITIAL_LEDGER__);
    }
    return normalizeLedger(createEmptyLedger());
  }

  function persistLedger() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
      const dot = document.getElementById('saveIndicator');
      if (dot && !isSyncConfigured()) dot.textContent = '离线已保存';
      return true;
    } catch (e) {
      showToast('本地存储已满或被禁用，请及时导出 JSON');
      return false;
    }
  }

  function commitEvent(ev) {
    ledger.events.push({ id: genId(), at: fmtDateTime(nowBeijing()), ...ev });
    ledger.redoStack = [];
    bumpLocalRev();
    persistLedger();
    render();
    if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
  }

  function undo() {
    if (!ledger.events.length) return;
    const popped = ledger.events.pop();
    ledger.redoStack.push(popped);
    bumpLocalRev();
    persistLedger();
    render();
    showToast(`已撤销：${describeEventShort(popped)}`);
  }

  function redo() {
    if (!ledger.redoStack.length) return;
    const ev = ledger.redoStack.pop();
    ledger.events.push(ev);
    bumpLocalRev();
    persistLedger();
    render();
    showToast(`已重做：${describeEventShort(ev)}`);
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  function openModal(title, html, onMount) {
    document.getElementById('modalTitle').textContent = title;
    const body = document.getElementById('modalBody');
    body.ontouchstart = null;
    body.ontouchend = null;
    body.ontouchcancel = null;
    body.scrollTop = 0;
    body.innerHTML = html;
    document.getElementById('modalBackdrop').classList.remove('hidden');
    if (onMount) onMount(body);
  }

  function closeModal() {
    activeHeroModalName = null;
    const body = document.getElementById('modalBody');
    if (body) {
      body.ontouchstart = null;
      body.ontouchend = null;
      body.ontouchcancel = null;
    }
    document.getElementById('modalBackdrop').classList.add('hidden');
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(successMsg || '已复制'),
        () => fallbackCopy(text, successMsg)
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }
  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(successMsg || '已复制'); }
    catch { showToast('复制失败，请手动复制'); }
    document.body.removeChild(ta);
  }

  /* ================= Rendering ================= */
  function renderActiveTab() {
    if (activeTab === 'draw') { renderDrawTab(); dirtyTabs.draw = false; }
    else if (activeTab === 'heroes') { renderHeroesTab(); dirtyTabs.heroes = false; }
    else if (activeTab === 'plan') { renderPlanTab(); dirtyTabs.plan = false; }
    else if (activeTab === 'guide') { renderGuideTab(); dirtyTabs.guide = false; }
    else if (activeTab === 'history') { renderHistoryTab(); dirtyTabs.history = false; }
    else if (activeTab === 'settings') { renderSettingsTab(); dirtyTabs.settings = false; }
  }

  function render() {
    const now = nowBeijing();
    const today = fmtDate(now);
    const nowDt = fmtDateTime(now);
    const newlyAddedGold = syncGoldDays(ledger, today);
    const newlyAddedJade = syncJadeDays(ledger, today);
    const newlyAddedAuto = syncAutoDrawSlots(ledger, nowDt);
    if (newlyAddedGold.length > 0 || newlyAddedJade.length > 0 || newlyAddedAuto.length > 0) {
      persistLedger();
      const msgs = [];
      if (newlyAddedGold.length > 0) msgs.push(`预记 ${newlyAddedGold.length} 天金契(+${newlyAddedGold.length * GOLD_PER_DAY})`);
      if (newlyAddedJade.length > 0) msgs.push(`预记 ${newlyAddedJade.length} 天玉(+${newlyAddedJade.length * JADE_PER_DAY})`);
      if (newlyAddedAuto.length > 0) msgs.push(`记入 ${newlyAddedAuto.length} 个免费节点(+${newlyAddedAuto.length * AUTO_FREE_DRAW_COUNT}抽)`);
      showToast(`已自动${msgs.join('，')}`);
    }

    currentState = computeState(ledger, nowDt);
    document.getElementById('seasonBadge').textContent = `${currentState.seasonName} · 第${currentState.seasonDay}天`;
    document.getElementById('clockText').textContent = `北京时间 ${nowDt.slice(5)}`;

    // Tabs visibility
    document.querySelectorAll('.tab-view').forEach((el) => el.classList.toggle('active', el.id === `tab-${activeTab}`));
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.tab === activeTab));
    const gearBtn = document.getElementById('btnOpenSettings');
    if (gearBtn) gearBtn.classList.toggle('active', activeTab === 'settings');
    document.getElementById('drawDock').classList.toggle('hidden', activeTab !== 'draw');

    dirtyTabs = { draw: true, heroes: true, plan: true, guide: true, history: true, settings: true };
    renderActiveTab();
    updateSyncIndicator();
  }

  function renderDrawTab() {
    const s = currentState;
    document.querySelectorAll('.pool-tab').forEach((b) => b.classList.toggle('active', b.dataset.pool === activePool));

    const poolEl = document.getElementById('poolContent');
    const dropRow = document.getElementById('dropBtnsRow');

    if (activePool === 'main') {
      const empGap = EMPEROR_REF - s.pools.main.emperorPity;
      const coreGap = CORE_REF - s.pools.main.corePity;
      const empPct = Math.min(100, (s.pools.main.emperorPity / EMPEROR_REF) * 100);
      const corePct = Math.min(100, (s.pools.main.corePity / CORE_REF) * 100);
      const lastE = s.pools.main.lastEmperor ? `上次：${s.pools.main.lastEmperor.name} ${s.pools.main.lastEmperor.interval}抽` : '上次：暂无';
      const lastC = s.pools.main.lastCore ? `上次：${s.pools.main.lastCore.name} ${s.pools.main.lastCore.interval}抽` : '上次：暂无';
      poolEl.innerHTML = `
        <div class="pity-grid">
          <div class="pity-card emperor">
            <div class="pity-label">三皇水位</div>
            <div class="pity-value">${s.pools.main.emperorPity}</div>
            <div class="pity-meta">${empGap >= 0 ? `距400参考线 ${empGap}抽` : `已超400线 +${-empGap}抽`}</div>
            <div class="pity-last">${escHtml(lastE)}</div>
            <div class="progress-track"><div class="progress-fill fill-gold" style="width:${empPct}%"></div></div>
          </div>
          <div class="pity-card core">
            <div class="pity-label">共享核心水位</div>
            <div class="pity-value">${s.pools.main.corePity}</div>
            <div class="pity-meta">${coreGap >= 0 ? `距60参考线 ${coreGap}抽` : `已超60线 +${-coreGap}抽`}</div>
            <div class="pity-last">${escHtml(lastC)}</div>
            <div class="progress-track"><div class="progress-fill fill-purple" style="width:${corePct}%"></div></div>
          </div>
        </div>`;
      dropRow.classList.add('cols-3');
      dropRow.innerHTML = `
        <button class="drop-btn drop-btn-core" id="btnDropCore">出核心</button>
        <button class="drop-btn drop-btn-emp" id="btnDropEmperor">出三皇</button>
        <button class="drop-btn drop-btn-cyan" id="btnDropShard">散碎片</button>`;
      document.getElementById('btnDropCore').onclick = () => openDropModal('main', 'core');
      document.getElementById('btnDropEmperor').onclick = () => openDropModal('main', 'emperor');
      document.getElementById('btnDropShard').onclick = () => openShardModal();
    } else if (activePool === 'directed') {
      dropRow.classList.remove('cols-3');
      const rawDirTarget = String(s.pools.directed.target || '周瑜');
      const matchedDirHero = s.heroes.find((h) => rawDirTarget === h.name || rawDirTarget.startsWith(h.name));
      const curDirHero = matchedDirHero ? matchedDirHero.name : '周瑜';
      const dirCandidates = s.heroes
        .filter((h) => h.name !== '袁绍')
        .slice()
        .sort((a, b) => {
          const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
          const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
          if (ta !== tb) return ta - tb;
          return (b.bodyStar + b.bookStar) - (a.bodyStar + a.bookStar);
        });
      const dirOpts = dirCandidates.map((h) => `<option value="${escHtml(h.name)}" ${h.name === curDirHero ? 'selected' : ''}>${escHtml(h.name)}（${h.tier === '皇' ? '皇·' : ''}${h.faction}·${h.team}）</option>`).join('');
      poolEl.innerHTML = `
        <div class="pity-grid">
          <div class="pity-card single directed">
            <div class="pity-label">定向卡池水位（与大卡池物理隔离）</div>
            <div class="pity-value">${s.pools.directed.pity}</div>
            <div class="pity-meta">当前定向武将</div>
            <select class="dir-target-select" id="selDirectedTarget" aria-label="选择定向武将">${dirOpts}</select>
          </div>
        </div>`;
      const selDir = document.getElementById('selDirectedTarget');
      if (selDir) {
        selDir.onchange = () => {
          const nextHero = selDir.value;
          if (!nextHero || nextHero === curDirHero) return;
          commitEvent({ type: 'directed_set', targetHero: nextHero });
          showToast(`定向武将已切换为：${nextHero}`);
        };
      }
      dropRow.innerHTML = `
        <button class="drop-btn drop-btn-core" id="btnDropDirBook">出兵书</button>
        <button class="drop-btn drop-btn-emp" id="btnDropDirBody">出本体</button>`;
      document.getElementById('btnDropDirBook').onclick = () => openDropModal('directed', 'all', curDirHero, 'book', { resetDirDefault: true });
      document.getElementById('btnDropDirBody').onclick = () => openDropModal('directed', 'all', curDirHero, 'body', { resetDirDefault: true });
    } else if (activePool === 'wish') {
      dropRow.classList.add('cols-3');
      const wp = s.pools.wish.pity;
      const pct = wp == null ? 0 : Math.min(100, (wp / WISH_REF) * 100);
      poolEl.innerHTML = `
        <div class="pity-grid">
          <div class="pity-card single wish">
            <div class="pity-label">心愿招募（100抽必出 · 跨赛季保留）</div>
            <div class="pity-value">${wp == null ? '待同步' : wp}</div>
            <div class="pity-meta">锁定目标：${escHtml(s.pools.wish.target || '孙权兵书')} ${wp != null ? `· 距100差 ${Math.max(0, WISH_REF - wp)}抽` : '· 可在设置补录起始值'}</div>
            <div class="progress-track"><div class="progress-fill fill-cyan" style="width:${pct}%"></div></div>
          </div>
        </div>`;
      dropRow.innerHTML = `
        <button class="drop-btn drop-btn-cyan" id="btnWishDrop">心愿目标</button>
        <button class="drop-btn drop-btn-core" id="btnWishOffDrop">歪出/其他</button>
        <button class="drop-btn drop-btn-emp" id="btnWishInitQuick">补录水位</button>`;
      document.getElementById('btnWishDrop').onclick = () => openDropModal('wish', 'all', '孙权', 'book', { resetWishDefault: true });
      document.getElementById('btnWishOffDrop').onclick = () => openDropModal('wish', 'all', null, 'body', { resetWishDefault: false });
      document.getElementById('btnWishInitQuick').onclick = () => {
        openModal('补录心愿起始水位', `
          <input type="number" class="modal-input" id="mWishVal" min="0" max="100" value="${wp == null ? 0 : wp}" />
          <button class="btn btn-primary btn-full" id="mWishSave">确认设置</button>
        `, (body) => {
          body.querySelector('#mWishSave').onclick = () => {
            const v = Number(body.querySelector('#mWishVal').value);
            commitEvent({ type: 'wish_set', pity: isNaN(v) ? null : v });
            closeModal();
          };
        });
      };
    } else {
      dropRow.classList.remove('cols-3');
      const zd = s.pools.zhulu.draws;
      const c300 = !!s.pools.zhulu.claimed300;
      const c500 = !!s.pools.zhulu.claimed500;
      const pct = Math.min(100, (zd / 500) * 100);
      poolEl.innerHTML = `
        <div class="pity-grid">
          <div class="pity-card single zhulu">
            <div class="pity-label">S10 逐鹿英豪卡池（300 / 500抽节点）</div>
            <div class="pity-value">${zd}</div>
            <div class="pity-meta">300抽 ${c300 ? '✅已领' : '⏳未领'} · 500抽 ${c500 ? '✅已领' : '⏳未领'}</div>
            <div class="progress-track"><div class="progress-fill fill-green" style="width:${pct}%"></div></div>
          </div>
        </div>`;
      dropRow.innerHTML = `
        <button class="drop-btn drop-btn-green" id="btnZhuluDrop">逐鹿出货</button>
        <button class="drop-btn drop-btn-emp" id="btnZhuluClaim">${(c300 && c500) ? '300/500抽已领' : (c300 ? '领500抽节点' : '领300/500抽')}</button>`;
      document.getElementById('btnZhuluDrop').onclick = () => openDropModal('zhulu', 'all');
      document.getElementById('btnZhuluClaim').onclick = () => {
        const zdNow = s.pools.zhulu.draws;
        const can300 = zdNow >= 300 && !c300;
        const can500 = zdNow >= 500 && !c500;
        openModal('领取逐鹿累计抽数节点', `
          <div class="hint-text" style="margin-bottom:10px;">当前逐鹿累计 <strong>${zdNow}</strong> 抽（300抽 / 500抽节点分别领取）。</div>
          <button class="btn btn-primary btn-full" id="mClaim300" style="margin-bottom:8px;" ${can300 ? '' : 'disabled'}>${c300 ? '300抽已领' : '领300抽(+1通用书)'}</button>
          <label class="kh-calc-chk" style="margin-bottom:6px;"><input type="checkbox" id="mClaim500Box" checked /><span>500抽同时计入 +1 通用核心自选</span></label>
          <button class="btn btn-primary btn-full" id="mClaim500" ${can500 ? '' : 'disabled'}>${c500 ? '500抽已领' : '领500抽奖励'}</button>
        `, (body) => {
          body.querySelector('#mClaim300').onclick = () => { if (!can300) return; commitEvent({ type: 'zhulu_claim', milestone: 300, addUniversalBox: true }); closeModal(); showToast('通用核心自选 +1（可直接点周瑜）'); };
          body.querySelector('#mClaim500').onclick = () => {
            if (!can500) return;
            const addBox = !!body.querySelector('#mClaim500Box').checked;
            commitEvent({ type: 'zhulu_claim', milestone: 500, addUniversalBox: addBox });
            closeModal();
            showToast(addBox ? '逐鹿500抽已领（通用核心自选 +1）' : '逐鹿500抽已领');
          };
        });
      };
    }

    // Stats card + today's 00:00 / 12:00 auto-draw slot toggles (main pool ONLY)
    const showAutoDrawStrip = activePool === 'main';
    const slotPillsHtml = showAutoDrawStrip ? (s.todayAutoSlots || []).map((sl) => {
      if (!sl.afterBase) {
        return `<button type="button" class="slot-pill" disabled>${sl.label}(基线)</button>`;
      }
      if (!sl.passed) {
        return `<button type="button" class="slot-pill" disabled>${sl.label}待到</button>`;
      }
      const isOn = sl.status === 'auto' || sl.status === 'confirmed';
      return `<button type="button" class="slot-pill ${isOn ? 'on' : 'off'}" data-autoslot="${sl.key}" data-slotlabel="${sl.label}">${isOn ? `${sl.label}+2` : `${sl.label}已退(0)`}</button>`;
    }).join('') : '';
    document.getElementById('drawStatsCard').innerHTML = `
      <div class="stats-top">
        <div>今日 <strong>${s.todayDraws}</strong> 抽</div>
        <div>近7天 <strong>${s.last7Sum}</strong> 抽</div>
        <div>日均 <strong>${s.avg7.toFixed(1)}</strong></div>
      </div>
      ${showAutoDrawStrip ? `
      <div class="auto-draw-strip">
        <span>0点/12点各+2抽</span>
        <div class="auto-draw-pills">${slotPillsHtml}</div>
      </div>` : ''}`;
    document.querySelectorAll('#drawStatsCard [data-autoslot]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.autoslot;
        const lbl = btn.dataset.slotlabel;
        if (!ledger.autoDrawSlots) ledger.autoDrawSlots = {};
        const cur = ledger.autoDrawSlots[key];
        const isOn = cur === 'auto' || cur === 'confirmed';
        ledger.autoDrawSlots[key] = isOn ? 'skipped' : 'confirmed';
        bumpLocalRev();
        persistLedger();
        render();
        showToast(isOn ? `已回退 ${lbl} -2 抽` : `已恢复 ${lbl} +2 抽`);
      };
    });

    // Gold + Yuanbao + Jade card
    const isSkipped = s.todayGoldStatus === 'skipped';
    const isNone = s.todayGoldStatus === 'none';
    const isJadeOff = s.todayJadeStatus === 'skipped' || s.todayJadeStatus === 'none';
    document.getElementById('goldCard').innerHTML = `
      <div class="gold-row">
        <div>
          <span class="gold-num">${s.gold}</span>
          <span style="font-size:11px;color:var(--muted);margin-left:4px;">金契 · 约可换 ${Math.floor(s.gold / GOLD_PER_SHARD)} 碎片</span>
        </div>
        <div class="gold-actions">
          <button type="button" id="btnOpenBoxFromDraw" class="mini-btn">📦 开箱</button>
          <button id="btnToggleTodayGold" class="status-toggle ${isSkipped || isNone ? 'off' : 'on'}">
            ${isSkipped ? '今日未购(0)' : (isNone ? '今日未记(0)' : '今日+15')}
          </button>
        </div>
      </div>
      <div class="res-strip">
        <span class="res-pill">元宝 <strong>${s.yuanbao}</strong></span>
        <span class="res-pill">玉 <strong>${s.jade}</strong></span>
        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" id="btnToggleTodayJade" class="status-toggle ${isJadeOff ? 'off' : 'on'}" style="padding:2px 7px;font-size:10.5px;">
            ${isJadeOff ? '玉未领(0)' : '玉今日+190'}
          </button>
          <button type="button" id="btnQuickCurrency" class="mini-btn">±记元宝/玉</button>
        </div>
      </div>`;
    document.getElementById('btnOpenBoxFromDraw').onclick = () => openBoxModal();
    document.getElementById('btnToggleTodayGold').onclick = () => {
      ledger.goldDays[s.today] = (isSkipped || isNone) ? 'confirmed' : 'skipped';
      bumpLocalRev();
      persistLedger();
      render();
      showToast((isSkipped || isNone) ? '已记录今日 +15 金契' : '已冲回今日 -15 金契');
    };
    document.getElementById('btnToggleTodayJade').onclick = () => {
      if (!ledger.jadeDays) ledger.jadeDays = {};
      ledger.jadeDays[s.today] = isJadeOff ? 'confirmed' : 'skipped';
      bumpLocalRev();
      persistLedger();
      render();
      showToast(isJadeOff ? '已记录今日 +190 玉' : '已回退今日 -190 玉');
    };
    document.getElementById('btnQuickCurrency').onclick = () => openCurrencyModal();

    // Zhou Yu target card
    const zy = s.zhouyu;
    if (zy.exists) {
      const gapG = zyMode === 'pure' ? zy.gapGoldPure : zy.gapGoldPlus10;
      const days = zyMode === 'pure' ? zy.daysPure : zy.daysPlus10;
      const needG = zyMode === 'pure' ? zy.needGoldPure : zy.needGoldPlus10;
      const pct = needG === 0 ? 100 : Math.min(100, (s.gold / needG) * 100);
      document.getElementById('targetCard').innerHTML = `
        <div class="target-head">
          <strong>周瑜兵书 ${zy.curStar}★ → 5★</strong>
          <button class="mode-switch" id="btnToggleZyMode">${zyMode === 'pure' ? '纯金契口径 ⇄' : '叠加S10送10卷 ⇄'}</button>
        </div>
        <div class="progress-track"><div class="progress-fill fill-gold" style="width:${pct}%"></div></div>
        <div class="target-sub">
          手头通用自选 ${s.boxes.universalCore || 0} 张（抵 ${zy.univShards} 卷） · ${gapG === 0 ? '<strong style="color:var(--green)">已够当场满书！</strong>' : `还差 <strong>${gapG}</strong> 金契（约 <strong>${days}</strong> 天）`}
        </div>`;
      document.getElementById('btnToggleZyMode').onclick = () => {
        zyMode = zyMode === 'pure' ? 'plus10' : 'pure';
        saveUiPref();
        renderDrawTab();
      };
    } else {
      document.getElementById('targetCard').innerHTML = `<div class="target-sub">当前为空白模板，可在「设置」导入「初始台账_20270101.json」。</div>`;
    }

    // Last op bar
    const lastEv = ledger.events[ledger.events.length - 1];
    document.getElementById('lastOpText').textContent = lastEv ? `上笔：${describeEventShort(lastEv)} (${lastEv.at.slice(11, 16)})` : `基准：${ledger.baseSnapshot.asOf}`;
    document.getElementById('btnUndo').disabled = ledger.events.length === 0;
    document.getElementById('btnRedo').disabled = ledger.redoStack.length === 0;
  }

  function openShardModal() {
    const s = currentState;
    if (!s.heroes.length) {
      showToast('当前无可选武将，请先导入台账');
      return;
    }
    const sorted = s.heroes.slice().sort((a, b) => {
      const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
      const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
      if (ta !== tb) return ta - tb;
      if ((a.tier === '皇') !== (b.tier === '皇')) return a.tier === '皇' ? -1 : 1;
      return b.bodyStar + b.bookStar - (a.bodyStar + a.bookStar);
    });
    const opts = sorted.map((h) => `<option value="${escHtml(h.name)}" ${h.name === '周瑜' ? 'selected' : ''}>${escHtml(h.name)}（${h.faction}·${h.team}）</option>`).join('');
    openModal('酒肆散碎片（不重置水位）', `
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">选择武将</div>
      <select class="modal-input" id="mShHero">${opts}</select>
      <div class="pick-grid" style="grid-template-columns:1fr 1fr;">
        <button type="button" class="pick-btn active purple" data-spart="book">兵书残卷</button>
        <button type="button" class="pick-btn" data-spart="body">本体将符</button>
      </div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:5px;">碎片数量</div>
      <div class="pick-grid" style="grid-template-columns:repeat(4,1fr);">
        <button type="button" class="pick-btn active" data-scnt="1">+1</button>
        <button type="button" class="pick-btn" data-scnt="2">+2</button>
        <button type="button" class="pick-btn" data-scnt="3">+3</button>
        <button type="button" class="pick-btn" data-scnt="5">+5</button>
      </div>
      <input type="number" class="modal-input" id="mShAmt" min="1" max="100" value="1" />
      <label class="field-row" style="border:none;">
        <span>同时记 +1 抽（不重置水位）</span>
        <input type="checkbox" id="mShAddDraw" />
      </label>
      <label class="field-row" style="border:none;">
        <span>满碎片时自动解锁/进阶</span>
        <input type="checkbox" id="mShAutoUp" checked />
      </label>
      <button class="btn btn-primary btn-full mt-8" id="mShConfirm">确认记录散碎片</button>
    `, (body) => {
      let part = 'book';
      const amtInput = body.querySelector('#mShAmt');
      body.querySelectorAll('[data-spart]').forEach((btn) => {
        btn.onclick = () => {
          part = btn.dataset.spart;
          body.querySelectorAll('[data-spart]').forEach((b) => b.classList.remove('active', 'purple'));
          btn.classList.add('active');
          if (part === 'book') btn.classList.add('purple');
        };
      });
      body.querySelectorAll('[data-scnt]').forEach((btn) => {
        btn.onclick = () => {
          amtInput.value = btn.dataset.scnt;
          body.querySelectorAll('[data-scnt]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
        };
      });
      body.querySelector('#mShConfirm').onclick = () => {
        const hero = body.querySelector('#mShHero').value;
        const amount = Math.floor(Number(amtInput.value));
        if (!hero || !Number.isFinite(amount) || amount < 1 || amount > 100) {
          showToast('请输入 1~100 之间的碎片数');
          return;
        }
        const addMainDraws = body.querySelector('#mShAddDraw').checked ? 1 : 0;
        const autoUpgrade = body.querySelector('#mShAutoUp').checked;
        commitEvent({
          type: 'shard',
          pool: 'main',
          source: 'tavern',
          hero,
          part,
          amount,
          addMainDraws,
          autoUpgrade,
        });
        closeModal();
        showToast(`已记录：${hero}${part === 'body' ? '将符' : '残卷'}+${amount}${addMainDraws ? '（+1抽）' : ''}`);
      };
    });
  }

  function openBoxModal(preHero, prePart) {
    const s = currentState;
    if (!s.heroes.length) {
      showToast('当前无可选武将，请先导入台账');
      return;
    }
    const sortHeroes = (arr) => arr.slice().sort((a, b) => {
      const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
      const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
      if (ta !== tb) return ta - tb;
      if ((a.tier === '皇') !== (b.tier === '皇')) return a.tier === '皇' ? -1 : 1;
      return b.bodyStar + b.bookStar - (a.bodyStar + a.bookStar);
    });

    // Build box list: stocked exclusive boxes first, then stocked universal core box, then external boxes
    const boxChoices = [];
    const exclEntries = Object.entries(s.boxes.exclusiveBook || {})
      .filter(([hn, v]) => v > 0 && s.heroMap[hn])
      .sort((a, b) => b[1] - a[1]);
    for (const [hn, cnt] of exclEntries) {
      boxChoices.push({
        id: `excl:${hn}`,
        label: `📦 ${hn}专属兵书箱（库存 ${cnt}）`,
        kind: 'exclusive',
        fixedHero: hn,
        lockPart: 'book',
        maxStock: cnt,
      });
    }
    const univCnt = Math.max(0, s.boxes.universalCore || 0);
    if (univCnt > 0) {
      boxChoices.push({
        id: 'univ',
        label: `📦 通用核心自选箱（库存 ${univCnt}）`,
        kind: 'universal',
        heroesFilter: (h) => h.tier !== '皇',
        lockPart: null,
        maxStock: univCnt,
      });
    }
    boxChoices.push({
      id: 'ext_core',
      label: '🎁 活动核心自选箱（不扣库存）',
      kind: 'ext_core',
      heroesFilter: (h) => h.tier !== '皇',
      lockPart: null,
      maxStock: 0,
    });
    boxChoices.push({
      id: 'ext_emp',
      label: '👑 皇将/三皇自选箱（不扣库存）',
      kind: 'ext_emp',
      heroesFilter: (h) => h.tier === '皇',
      lockPart: null,
      maxStock: 0,
    });

    let defaultBoxId = boxChoices[0].id;
    if (preHero && s.heroMap[preHero]) {
      const ph = s.heroMap[preHero];
      if (prePart !== 'body' && boxChoices.some((b) => b.id === `excl:${preHero}`)) {
        defaultBoxId = `excl:${preHero}`;
      } else if (ph.tier === '皇') {
        defaultBoxId = 'ext_emp';
      } else if (univCnt > 0) {
        defaultBoxId = 'univ';
      } else {
        defaultBoxId = 'ext_core';
      }
    }

    const boxOptsHtml = boxChoices.map((b) => `<option value="${escHtml(b.id)}" ${b.id === defaultBoxId ? 'selected' : ''}>${escHtml(b.label)}</option>`).join('');

    openModal('开启自选箱 / 活动箱', `
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">选择要开启的箱子</div>
      <select class="modal-input" id="mBoxType">${boxOptsHtml}</select>
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">选择对应武将</div>
      <select class="modal-input" id="mBoxHero"></select>
      <div class="hint-text" id="mBoxHeroHint" style="margin:-4px 0 8px;display:none;"></div>
      <div class="pick-grid" style="grid-template-columns:1fr 1fr;">
        <button type="button" class="pick-btn ${prePart !== 'body' ? 'active purple' : ''}" id="mBPartBook" data-bpart="book">兵书（每箱+10残卷）</button>
        <button type="button" class="pick-btn ${prePart === 'body' ? 'active' : ''}" id="mBPartBody" data-bpart="body">本体（每箱+10将符）</button>
      </div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:5px;">开启数量</div>
      <div class="pick-grid" style="grid-template-columns:repeat(3,1fr);">
        <button type="button" class="pick-btn active" data-bcnt="1">×1</button>
        <button type="button" class="pick-btn" data-bcnt="2">×2</button>
        <button type="button" class="pick-btn" data-bcnt="3">×3</button>
      </div>
      <input type="number" class="modal-input" id="mBoxCnt" min="1" max="20" value="1" />
      <div id="mBoxSummary" class="box-deduct-panel" style="margin:6px 0 8px;font-size:12px;line-height:1.5;"></div>
      <label class="field-row" style="border:none;">
        <span>满碎片时自动解锁/升星</span>
        <input type="checkbox" id="mBoxAutoUp" checked />
      </label>
      <button class="btn btn-primary btn-full mt-8" id="mBoxConfirm">确认开箱记录</button>
    `, (body) => {
      let part = prePart === 'body' ? 'body' : 'book';
      const boxSel = body.querySelector('#mBoxType');
      const heroSel = body.querySelector('#mBoxHero');
      const heroHint = body.querySelector('#mBoxHeroHint');
      const cntInput = body.querySelector('#mBoxCnt');
      const summaryEl = body.querySelector('#mBoxSummary');
      const btnBook = body.querySelector('#mBPartBook');
      const btnBody = body.querySelector('#mBPartBody');

      const getBox = () => boxChoices.find((b) => b.id === boxSel.value) || boxChoices[0];
      const getSafeCnt = () => {
        const n = Math.floor(Number(cntInput.value));
        return Number.isFinite(n) ? Math.max(1, Math.min(20, n)) : 1;
      };

      const applyPartUI = (box) => {
        if (box.lockPart === 'book') {
          part = 'book';
          btnBody.disabled = true;
          btnBook.disabled = false;
        } else {
          btnBody.disabled = false;
          btnBook.disabled = false;
        }
        btnBook.classList.toggle('active', part === 'book');
        btnBook.classList.toggle('purple', part === 'book');
        btnBody.classList.toggle('active', part === 'body');
      };

      const refreshSummary = () => {
        const box = getBox();
        const hero = heroSel.value;
        const cnt = getSafeCnt();
        const partLbl = part === 'body' ? '将符' : '残卷';
        const uExcl = box.kind === 'exclusive' ? Math.min(box.maxStock, cnt) : 0;
        const uUniv = box.kind === 'universal' ? Math.min(box.maxStock, cnt) : 0;
        const extCnt = Math.max(0, cnt - uExcl - uUniv);
        const deductTxt = [];
        if (uExcl > 0) deductTxt.push(`扣${escHtml(hero)}专属库存×${uExcl}`);
        if (uUniv > 0) deductTxt.push(`扣通用核心库存×${uUniv}`);
        if (extCnt > 0) deductTxt.push(`外部/临时箱×${extCnt}（不扣库存）`);
        summaryEl.innerHTML = `将增加 <strong>${escHtml(hero)}</strong> ${partLbl} <strong>+${cnt * 10}</strong><br/><span class="kh-dim">${deductTxt.join(' + ')}</span>`;
      };

      const refreshBox = () => {
        const box = getBox();
        const prevHero = heroSel.value || preHero || '';
        let candidates = [];
        if (box.kind === 'exclusive') {
          const fh = s.heroMap[box.fixedHero];
          if (fh) candidates = [fh];
          heroHint.style.display = '';
          heroHint.textContent = `该专属箱仅对应 ${box.fixedHero} 兵书`;
        } else {
          candidates = sortHeroes(s.heroes.filter(box.heroesFilter));
          heroHint.style.display = 'none';
        }
        heroSel.innerHTML = candidates.map((h) => `<option value="${escHtml(h.name)}">${escHtml(h.name)}（${h.tier === '皇' ? '皇·' : ''}${h.faction}·${h.team}）</option>`).join('');
        if (prevHero && candidates.some((h) => h.name === prevHero)) {
          heroSel.value = prevHero;
        }
        applyPartUI(box);
        refreshSummary();
      };

      boxSel.onchange = refreshBox;
      heroSel.onchange = refreshSummary;
      cntInput.oninput = () => {
        const c = String(getSafeCnt());
        body.querySelectorAll('[data-bcnt]').forEach((b) => b.classList.toggle('active', b.dataset.bcnt === c));
        refreshSummary();
      };
      body.querySelectorAll('[data-bpart]').forEach((btn) => {
        btn.onclick = () => {
          const box = getBox();
          if (box.lockPart === 'book' && btn.dataset.bpart === 'body') return;
          part = btn.dataset.bpart;
          applyPartUI(box);
          refreshSummary();
        };
      });
      body.querySelectorAll('[data-bcnt]').forEach((btn) => {
        btn.onclick = () => {
          cntInput.value = btn.dataset.bcnt;
          body.querySelectorAll('[data-bcnt]').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          refreshSummary();
        };
      });
      refreshBox();

      body.querySelector('#mBoxConfirm').onclick = () => {
        const box = getBox();
        const hero = heroSel.value;
        const h = s.heroMap[hero];
        const cnt = Math.floor(Number(cntInput.value));
        if (!hero || !h || !Number.isFinite(cnt) || cnt < 1 || cnt > 20) {
          showToast('请输入 1~20 之间的开箱数量');
          return;
        }
        const useExclusiveCount = box.kind === 'exclusive' ? Math.min(box.maxStock, cnt) : 0;
        const useUniversalCount = box.kind === 'universal' ? Math.min(box.maxStock, cnt) : 0;
        const autoUpgrade = body.querySelector('#mBoxAutoUp').checked;
        commitEvent({
          type: 'box_open',
          hero,
          part,
          count: cnt,
          useExclusiveCount,
          useUniversalCount,
          autoUpgrade,
        });
        closeModal();
        showToast(`已开箱：${hero}${part === 'body' ? '本体' : '兵书'}×${cnt}`);
      };
    });
  }

  function openBoxAdjustModal() {
    const s = currentState;
    const renderAdjust = (body) => {
      const st = currentState;
      const exclEntries = Object.entries(st.boxes.exclusiveBook || {}).filter(([, v]) => v > 0);
      const coreHeroes = st.heroes.filter((h) => h.tier !== '皇').sort((a, b) => {
        const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
        const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return b.bodyStar + b.bookStar - (a.bodyStar + a.bookStar);
      });
      const opts = coreHeroes.map((h) => `<option value="${escHtml(h.name)}">${escHtml(h.name)}（${h.faction}·${h.team}）</option>`).join('');
      body.innerHTML = `
        <div class="box-deduct-panel" style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span>通用核心自选箱：<strong>${st.boxes.universalCore || 0}</strong> 个</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="mini-btn" id="mUnivMinus" ${(st.boxes.universalCore || 0) <= 0 ? 'disabled' : ''}>-1</button>
              <button type="button" class="mini-btn" id="mUnivPlus">+1</button>
            </div>
          </div>
        </div>
        <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">调整核心专属兵书箱库存</div>
        <select class="modal-input" id="mAdjExclHero">${opts}</select>
        <div class="btn-grid-2" style="margin-bottom:10px;">
          <button type="button" class="btn btn-outline" id="mExclMinus">该武将专属 -1</button>
          <button type="button" class="btn btn-primary" id="mExclPlus">该武将专属 +1</button>
        </div>
        <div class="hint-text">当前专属箱库存：${exclEntries.length ? exclEntries.map(([k, v]) => `${escHtml(k)}×${v}`).join('、') : '暂无'}</div>
      `;
      body.querySelector('#mUnivMinus').onclick = () => { commitEvent({ type: 'box_adjust', kind: 'universalCore', delta: -1 }); renderAdjust(body); };
      body.querySelector('#mUnivPlus').onclick = () => { commitEvent({ type: 'box_adjust', kind: 'universalCore', delta: 1 }); renderAdjust(body); };
      body.querySelector('#mExclMinus').onclick = () => {
        const hero = body.querySelector('#mAdjExclHero').value;
        if (!hero) return;
        commitEvent({ type: 'box_adjust', kind: 'exclusiveBook', hero, delta: -1 });
        renderAdjust(body);
      };
      body.querySelector('#mExclPlus').onclick = () => {
        const hero = body.querySelector('#mAdjExclHero').value;
        if (!hero) return;
        commitEvent({ type: 'box_adjust', kind: 'exclusiveBook', hero, delta: 1 });
        renderAdjust(body);
      };
    };
    if (!s.heroes.length) {
      showToast('当前无可选武将，请先导入台账');
      return;
    }
    openModal('管理箱子库存', '', renderAdjust);
  }

  function openDropModal(pool, defaultTier, preHero, prePart, opts) {
    const o = opts || {};
    const s = currentState;
    const candidates = defaultTier === 'all'
      ? s.heroes.slice()
      : (defaultTier === 'emperor'
        ? s.heroes.filter((h) => h.tier === '皇' && h.name !== '袁绍')
        : s.heroes.filter((h) => h.tier !== '皇'));
    if (!candidates.length) {
      showToast('当前无可选武将，请先导入台账');
      return;
    }

    const lastEv = ledger.events[ledger.events.length - 1];
    const recentBatchEv = lastEv && lastEv.type === 'draw' && lastEv.pool === pool ? lastEv : null;
    const recentBatch = recentBatchEv ? Number(recentBatchEv.count) : 0;

    const sortedCandidates = candidates.slice().sort((a, b) => {
      const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
      const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
      if (ta !== tb) return ta - tb;
      if (defaultTier === 'all' && (a.tier === '皇') !== (b.tier === '皇')) return a.tier === '皇' ? -1 : 1;
      return b.bodyStar + b.bookStar - (a.bodyStar + a.bookStar);
    });

    const optsHtml = sortedCandidates.map((h) => `<option value="${escHtml(h.name)}" ${h.name === preHero ? 'selected' : ''}>${escHtml(h.name)}（${h.tier === '皇' ? '皇·' : ''}${h.faction}·${h.team}）</option>`).join('');

    openModal(`${pool === 'main' ? (defaultTier === 'emperor' ? '大卡池 · 出三皇' : '大卡池 · 出核心') : (pool === 'directed' ? '定向池出货' : pool === 'wish' ? '心愿池出货' : '逐鹿池出货')}`, `
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">选择武将</div>
      <select class="modal-input" id="mDropHero">${optsHtml}</select>
      <div class="pick-grid" style="grid-template-columns:1fr 1fr;">
        <button type="button" class="pick-btn ${prePart !== 'body' ? 'active purple' : ''}" data-part="book">兵书（+10残卷）</button>
        <button type="button" class="pick-btn ${prePart === 'body' ? 'active' : ''}" data-part="body">本体（+10将符）</button>
      </div>
      ${recentBatch > 0 ? `
        <div class="pick-grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px;">
          <button type="button" class="pick-btn active" data-dmode="batch">归入刚记的+${recentBatch}抽</button>
          <button type="button" class="pick-btn" data-dmode="new">直接新记抽数</button>
        </div>
      ` : ''}
      <div id="mNewBatchWrap" style="${recentBatch > 0 ? 'display:none;' : ''}">
        <div style="font-size:12px;color:var(--muted);margin-bottom:5px;">这次一共抽了多少抽？</div>
        <div class="pick-grid" style="grid-template-columns:repeat(3,1fr);">
          <button type="button" class="pick-btn" data-btotal="1">1抽</button>
          <button type="button" class="pick-btn active" data-btotal="5">5抽</button>
          <button type="button" class="pick-btn" data-btotal="10">10抽</button>
        </div>
        <input type="number" class="modal-input" id="mBatchTotal" min="1" max="100" value="5" placeholder="输入本次总抽数 (1~100)" />
      </div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:5px;">第几抽出的？</div>
      <div class="pick-grid" style="grid-template-columns:repeat(5,1fr);" id="mHitGrid"></div>
      <input type="number" class="modal-input" id="mHitIdx" min="1" max="${recentBatch > 0 ? recentBatch : 5}" value="${recentBatch > 0 ? recentBatch : 5}" placeholder="输入第几抽出货" />
      <div id="mDropPreview" class="box-deduct-panel" style="margin:4px 0 8px;font-size:12px;line-height:1.5;"></div>
      <label class="field-row" style="border:none;">
        <span>满碎片时自动进阶升星</span>
        <input type="checkbox" id="mAutoUp" checked />
      </label>
      ${pool === 'wish' ? `<label class="field-row" style="border:none;"><span>重置心愿水位为 0</span><input type="checkbox" id="mResetWish" ${o.resetWishDefault !== false ? 'checked' : ''} /></label>` : ''}
      ${pool === 'directed' ? `<label class="field-row" style="border:none;"><span>重置定向水位为 0</span><input type="checkbox" id="mResetDir" ${o.resetDirDefault !== false ? 'checked' : ''} /></label>` : ''}
      <button class="btn btn-primary btn-full mt-8" id="mDropConfirm">确认出货记录</button>
    `, (body) => {
      let part = prePart || 'book';
      let mode = recentBatch > 0 ? 'batch' : 'new';
      let batchTotal = 5;
      let hitIdx = recentBatch > 0 ? recentBatch : 5;
      const newWrap = body.querySelector('#mNewBatchWrap');
      const totalInput = body.querySelector('#mBatchTotal');
      const hitInput = body.querySelector('#mHitIdx');
      const hitGrid = body.querySelector('#mHitGrid');
      const previewEl = body.querySelector('#mDropPreview');
      const heroSel = body.querySelector('#mDropHero');

      const getActiveTotal = () => (mode === 'batch' ? recentBatch : batchTotal);

      const rebuildHitGrid = () => {
        const tot = getActiveTotal();
        if (hitIdx > tot) hitIdx = tot;
        if (hitIdx < 1) hitIdx = 1;
        hitInput.max = String(tot);
        hitInput.value = String(hitIdx);
        if (tot <= 10) {
          let html = '';
          for (let i = 1; i <= tot; i++) {
            html += `<button type="button" class="pick-btn ${i === hitIdx ? 'active' : ''}" data-hit="${i}">第${i}</button>`;
          }
          hitGrid.style.display = 'grid';
          hitGrid.innerHTML = html;
          hitGrid.querySelectorAll('[data-hit]').forEach((btn) => {
            btn.onclick = () => {
              hitIdx = Number(btn.dataset.hit);
              hitInput.value = String(hitIdx);
              hitGrid.querySelectorAll('[data-hit]').forEach((b) => b.classList.toggle('active', Number(b.dataset.hit) === hitIdx));
              updatePreview();
            };
          });
        } else {
          hitGrid.style.display = 'none';
          hitGrid.innerHTML = '';
        }
      };

      const updatePreview = () => {
        const tot = getActiveTotal();
        const safeHit = Math.max(1, Math.min(tot, hitIdx));
        const tail = tot - safeHit;
        const pickedHero = s.heroMap[heroSel.value];
        const resolvedTier = defaultTier === 'all' ? (pickedHero && pickedHero.tier === '皇' ? 'emperor' : 'core') : defaultTier;
        const addDraws = mode === 'new' ? tot : 0;
        if (pool === 'main') {
          const curEmp = s.pools.main.emperorPity;
          const curCore = s.pools.main.corePity;
          const nextEmpBefore = curEmp + addDraws;
          const nextCoreBefore = curCore + addDraws;
          const interval = Math.max(1, (resolvedTier === 'emperor' ? nextEmpBefore : nextCoreBefore) - tail);
          const resetTxt = resolvedTier === 'emperor'
            ? `三皇/核心水位均重置为 <strong>${tail}</strong>`
            : `核心水位重置为 <strong>${tail}</strong>，三皇水位 → <strong>${nextEmpBefore}</strong>`;
          previewEl.innerHTML = `预计：${mode === 'new' ? `本次 <strong>+${tot}</strong> 抽，` : `批内+${tot}抽中，`}<strong>第 ${safeHit} 抽</strong>出货（余 ${tail}，间隔 ${interval} 抽）<br/>→ ${resetTxt}`;
        } else if (pool === 'directed') {
          const nextP = s.pools.directed.pity + addDraws;
          previewEl.innerHTML = `预计：${mode === 'new' ? `+${tot} 抽，` : ''}第 ${safeHit} 抽出货（余 ${tail}）→ 定向水位 ${body.querySelector('#mResetDir').checked ? tail : nextP}`;
        } else if (pool === 'wish') {
          const baseP = s.pools.wish.pity == null ? 0 : s.pools.wish.pity;
          previewEl.innerHTML = `预计：${mode === 'new' ? `+${tot} 抽，` : ''}第 ${safeHit} 抽出货（余 ${tail}）→ 心愿水位 ${body.querySelector('#mResetWish').checked ? tail : baseP + addDraws}`;
        } else {
          previewEl.innerHTML = `预计：${mode === 'new' ? `逐鹿总抽数 <strong>+${tot}</strong>，` : ''}第 ${safeHit} 抽出货 → ${s.pools.zhulu.draws + addDraws} 抽`;
        }
      };

      body.querySelectorAll('[data-part]').forEach((btn) => {
        btn.onclick = () => {
          part = btn.dataset.part;
          body.querySelectorAll('[data-part]').forEach((b) => b.classList.remove('active', 'purple'));
          btn.classList.add('active');
          if (part === 'book') btn.classList.add('purple');
          updatePreview();
        };
      });
      body.querySelectorAll('[data-dmode]').forEach((btn) => {
        btn.onclick = () => {
          mode = btn.dataset.dmode;
          body.querySelectorAll('[data-dmode]').forEach((b) => b.classList.toggle('active', b.dataset.dmode === mode));
          newWrap.style.display = mode === 'new' ? '' : 'none';
          hitIdx = getActiveTotal();
          rebuildHitGrid();
          updatePreview();
        };
      });
      body.querySelectorAll('[data-btotal]').forEach((btn) => {
        btn.onclick = () => {
          batchTotal = Number(btn.dataset.btotal);
          totalInput.value = String(batchTotal);
          body.querySelectorAll('[data-btotal]').forEach((b) => b.classList.toggle('active', Number(b.dataset.btotal) === batchTotal));
          hitIdx = batchTotal;
          rebuildHitGrid();
          updatePreview();
        };
      });
      totalInput.oninput = () => {
        const v = Math.floor(Number(totalInput.value));
        if (Number.isFinite(v) && v >= 1) {
          batchTotal = Math.max(1, Math.min(100, v));
          body.querySelectorAll('[data-btotal]').forEach((b) => b.classList.toggle('active', Number(b.dataset.btotal) === batchTotal));
          if (hitIdx > batchTotal) hitIdx = batchTotal;
          rebuildHitGrid();
          updatePreview();
        }
      };
      hitInput.oninput = () => {
        const v = Math.floor(Number(hitInput.value));
        if (Number.isFinite(v)) {
          hitIdx = Math.max(1, Math.min(getActiveTotal(), v));
          hitGrid.querySelectorAll('[data-hit]').forEach((b) => b.classList.toggle('active', Number(b.dataset.hit) === hitIdx));
          updatePreview();
        }
      };
      heroSel.onchange = updatePreview;
      const rwEl = body.querySelector('#mResetWish');
      if (rwEl) rwEl.onchange = updatePreview;
      const rdEl = body.querySelector('#mResetDir');
      if (rdEl) rdEl.onchange = updatePreview;

      rebuildHitGrid();
      updatePreview();

      body.querySelector('#mDropConfirm').onclick = () => {
        const hero = heroSel.value;
        if (!hero) return;
        const pickedHero = s.heroMap[hero];
        const resolvedTier = defaultTier === 'all' ? (pickedHero && pickedHero.tier === '皇' ? 'emperor' : 'core') : defaultTier;
        const tot = getActiveTotal();
        const safeHit = Math.max(1, Math.min(tot, Math.floor(Number(hitInput.value) || hitIdx)));
        const tail = tot - safeHit;
        const addDraws = mode === 'new' ? tot : 0;
        const autoUpgrade = body.querySelector('#mAutoUp').checked;
        const resetWish = pool === 'wish' && body.querySelector('#mResetWish').checked;
        const resetDirected = pool === 'directed' && body.querySelector('#mResetDir').checked;
        commitEvent({
          type: 'drop',
          pool,
          dropTier: resolvedTier,
          hero,
          part,
          addDraws,
          addOne: addDraws === 1,
          tail,
          batchId: mode === 'batch' && recentBatchEv ? recentBatchEv.id : null,
          autoUpgrade,
          resetWish,
          resetDirected,
        });
        closeModal();
        showToast(`已记录：${hero}${part === 'body' ? '本体' : '兵书'}（第${safeHit}抽，余${tail}）`);
      };
    });
  }

  function renderPlanTab() {
    const s = currentState;
    const t = s.totals;
    const exclParts = Object.entries(s.boxes.exclusiveBook || {}).filter(([, v]) => v > 0).map(([k, v]) => `${escHtml(k)}×${v}`);
    const boxSummaryText = (s.boxes.universalCore || 0) > 0 || exclParts.length
      ? `通用核心×${s.boxes.universalCore || 0}${exclParts.length ? ` · 专属：${exclParts.join('、')}` : ''}`
      : '无库存箱';
    document.getElementById('heroSummaryCard').innerHTML = `
      <div class="summary-grid">
        <div class="summary-box"><div class="num" style="color:var(--gold)">${t.totalRed}红/${t.totalCards}张</div><div class="lbl">总养成(${s.heroes.length}将)</div></div>
        <div class="summary-box"><div class="num">${t.empRed}/${t.empCards}</div><div class="lbl">皇将</div></div>
        <div class="summary-box"><div class="num">${t.coreRed}/${t.coreCards}</div><div class="lbl">核心</div></div>
      </div>
      <div class="box-strip">
        <span class="box-strip-text">📦 ${boxSummaryText}</span>
        <div class="box-strip-actions">
          <button type="button" class="mini-btn" id="btnOpenBoxFromHeroes">开箱</button>
          <button type="button" class="mini-btn" id="btnManageBoxes">±管箱</button>
        </div>
      </div>`;
    document.getElementById('btnOpenBoxFromHeroes').onclick = () => openBoxModal();
    document.getElementById('btnManageBoxes').onclick = () => openBoxAdjustModal();

    document.getElementById('dragonsCard').innerHTML = `
      <div class="card-title"><span>三龙进度（满5星兵书）</span><span class="badge badge-gold">${s.dragonDoneCount}/3 · 缺 ${s.dragonGapCards} 张</span></div>
      ${s.dragons.map((d) => {
        const pct = Math.min(100, (d.progress / 5) * 100);
        const dh = s.heroMap[d.name];
        return `<div class="dragon-row">
          <span class="dragon-name">${avatarImgHtml(dh && dh.id, d.name, 'hero-avatar-sm')}<span>${escHtml(d.name)}</span></span>
          <div class="progress-track" style="margin:0"><div class="progress-fill fill-gold" style="width:${pct}%"></div></div>
          <span style="text-align:right;font-variant-numeric:tabular-nums">${d.progress.toFixed(2)} (缺${d.gapCards})</span>
        </div>`;
      }).join('')}`;

    document.getElementById('upgradeQueueCard').innerHTML = `
      <div class="card-title"><span>当前进阶队列（全兵书 · 递进）</span><span class="badge badge-muted">金契 ${s.gold}${s.queueCompletedRemoved > 0 ? ` · 已移${s.queueCompletedRemoved}达标` : ''}</span></div>
      ${s.queue.length ? s.queue.map((q) => `
        <div class="queue-item">
          <div>
            <strong>${escHtml(q.hero)}</strong> ${q.curStar}★→${q.targetStar}★
            ${q.conflictsZhouYu ? '<span class="badge badge-red">占周瑜储备</span>' : (!q.done && !q.canNow && q.canNowSingle ? '<span class="badge badge-muted">单步够</span>' : '')}
            ${q.done ? '<span class="badge badge-green">已达标</span>' : (q.canNow ? '<span class="badge badge-green">可进阶</span>' : '')}
            <div style="font-size:10px;color:var(--muted)">${escHtml(q.label)}${q.boxCnt ? ` · 含专属×${q.boxCnt}` : ''}${!q.done ? ` · 本步${q.needGold}/累计${q.cumNeedGold}金契` : ''}</div>
          </div>
          <div style="text-align:right;font-variant-numeric:tabular-nums">
            ${q.done ? '✓' : (q.canNow ? `<button class="mini-btn" data-up="${escHtml(q.hero)}" data-need="${q.needGold}" data-shards="${q.afterBox}" data-univ="${q.useUniversalCount}" data-excl="${q.useExclusiveCount}" data-box="${escHtml(q.extraBoxName || '')}">换${q.afterBox}卷</button>` : `<span style="color:var(--muted)">差${q.gapGold}金契(${q.days}天)</span>`)}
          </div>
        </div>
      `).join('') : '<div class="hint-text">暂无数据</div>'}`;

    document.querySelectorAll('#upgradeQueueCard [data-up]').forEach((btn) => {
      btn.onclick = () => {
        const hero = btn.dataset.up;
        const buyShards = Number(btn.dataset.shards);
        const need = Number(btn.dataset.need);
        const useUniversalCount = Number(btn.dataset.univ) || 0;
        const useExclusiveCount = Number(btn.dataset.excl) || 0;
        const box = btn.dataset.box;
        if (s.gold < need) { showToast('金契不足'); return; }
        openModal(`确认进阶：${escHtml(hero)}`, `
          <div style="font-size:13px;line-height:1.6;margin-bottom:12px;">
            将消耗 <strong>${need}</strong> 金契兑换 <strong>${buyShards}</strong> 残卷${useUniversalCount > 0 ? ` + 通用核心自选 ×${useUniversalCount}` : ''}${useExclusiveCount > 0 && box ? ` + ${escHtml(box)}专属自选 ×${useExclusiveCount}` : ''}，并自动升星。
          </div>
          <button class="btn btn-primary btn-full" id="mDoUp">确认并提交事务</button>
        `, (body) => {
          body.querySelector('#mDoUp').onclick = () => {
            commitEvent({
              type: 'shard',
              hero,
              part: 'book',
              buyShards,
              amount: buyShards + useUniversalCount * 10 + useExclusiveCount * 10,
              goldDelta: -need,
              useUniversalCount,
              useExclusiveCount,
              useExclusiveBook: useExclusiveCount > 0 ? box : null,
              autoUpgrade: true,
            });
            closeModal();
            showToast(`${hero} 兵书已进阶`);
          };
        });
      };
    });

    const stratEl = document.getElementById('strategyCard');
    if (stratEl) {
      stratEl.innerHTML = `
        <div class="card-title"><span>当前养成策略（S10 · 每日+${JADE_PER_DAY}玉）</span><span class="badge badge-gold">全兵书优先</span></div>
        <div class="strategy-list">
          <div class="strategy-row"><strong>S10 逐鹿池</strong>：夏侯惇 1+1 已到手，靠每日 +${JADE_PER_DAY} 玉打折抽补满 300 抽领全核心通用书 10 卷给周瑜，不碰 400/500。</div>
          <div class="strategy-row"><strong>定向 / 心愿 / 大池</strong>：定向锁周瑜（提前出省 480 金契）；心愿 100% 锁孙权兵书冲一龙；剩余元宝与免费抽全投大池。</div>
          <div class="strategy-row"><strong>上位替代 & 红线</strong>：仅投前五队；张辽/周泰/张宁未达 2+2 不上场；不碰武魄池、四皇皮肤池、袁绍池与原价 648。</div>
        </div>`;
    }
  }

  function renderHeroesTab() {
    const s = currentState;
    const t = s.totals;
    const barEl = document.getElementById('heroBoxBar');
    if (barEl) {
      barEl.innerHTML = `
        <div class="hero-box-bar">
          <div class="hero-box-summary">武将 Box · 共 <strong>${s.heroes.length}</strong> 将 · <strong>${t.totalRed}</strong>红/${t.totalCards}张</div>
          <div style="display:flex;gap:5px;flex-shrink:0;">
            <button type="button" class="mini-btn" id="btnOpenBoxFromBox">📦 开箱</button>
            <button type="button" class="mini-btn" id="btnOpenCalibFromBox">🛠 校准</button>
          </div>
        </div>`;
      barEl.querySelector('#btnOpenBoxFromBox').onclick = () => openBoxModal();
      barEl.querySelector('#btnOpenCalibFromBox').onclick = () => openCalibrateModal();
    }

    document.querySelectorAll('#factionFilter .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.faction === activeFaction);
      c.onclick = () => { activeFaction = c.dataset.faction; renderHeroesTab(); };
    });

    const roleSel = document.getElementById('heroRoleSelect');
    if (roleSel) {
      roleSel.value = activeRoleFilter;
      roleSel.onchange = (e) => { activeRoleFilter = e.target.value; saveUiPref(); renderHeroesTab(); };
    }

    const sortSel = document.getElementById('heroSortSelect');
    const sortDirBtn = document.getElementById('btnSortDir');
    if (sortSel) {
      sortSel.value = heroSortBy;
      sortSel.onchange = (e) => { heroSortBy = e.target.value; saveUiPref(); renderHeroesTab(); };
    }
    if (sortDirBtn) {
      sortDirBtn.textContent = heroSortDir === 'asc' ? '↑' : '↓';
      sortDirBtn.onclick = () => {
        heroSortDir = heroSortDir === 'asc' ? 'desc' : 'asc';
        saveUiPref();
        renderHeroesTab();
      };
    }
    const viewModeBtn = document.getElementById('btnHeroViewMode');
    if (viewModeBtn) {
      viewModeBtn.textContent = heroViewMode === 'grid' ? '列表' : '卡册';
      viewModeBtn.onclick = () => {
        heroViewMode = heroViewMode === 'grid' ? 'list' : 'grid';
        saveUiPref();
        renderHeroesTab();
      };
    }

    const teamRank = (teamStr) => {
      const m = String(teamStr || '').match(/^(\d)队/);
      return m ? Number(m[1]) : 99;
    };

    let list = s.heroes.slice();
    if (activeFaction !== 'ALL') list = list.filter((h) => h.faction === activeFaction);
    if (activeRoleFilter !== 'ALL') {
      list = list.filter((h) => {
        const cx = heroCodex && heroCodex[String(h.id)];
        const grade = (cx && cx.soldierGradeText) || '';
        if (activeRoleFilter === 'TOP5') return TOP5_TEAMS.has(h.team);
        if (activeRoleFilter === 'SHIELD_S') return grade.includes('盾S');
        if (activeRoleFilter === 'ARCHER_S') return grade.includes('弓S');
        if (activeRoleFilter === 'CAV_S') return grade.includes('骑S');
        if (activeRoleFilter === 'EMPEROR') return h.tier === '皇';
        if (activeRoleFilter === 'WUPO') return !!(cx && cx.wupo);
        if (activeRoleFilter === 'UNMAX_BOOK') return !h.hasBook || h.bookStar < 5;
        if (activeRoleFilter === 'UNOWNED') return !h.owned;
        return true;
      });
    }

    const dir = heroSortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const ca = heroCodex && heroCodex[String(a.id)];
      const cb = heroCodex && heroCodex[String(b.id)];
      if (heroSortBy === 'default') {
        const fa = FACTION_ORDER.indexOf(a.faction);
        const fb = FACTION_ORDER.indexOf(b.faction);
        if (fa !== fb) return fa - fb;
        if ((a.tier === '皇') !== (b.tier === '皇')) return a.tier === '皇' ? -1 : 1;
        return (heroRedCards(b).red - heroRedCards(a).red);
      }
      if (heroSortBy === 'red') return dir * (heroRedCards(a).red - heroRedCards(b).red);
      if (heroSortBy === 'body') {
        const va = a.owned ? a.bodyStar * 100 + a.bodyShards : -1;
        const vb = b.owned ? b.bodyStar * 100 + b.bodyShards : -1;
        return dir * (va - vb);
      }
      if (heroSortBy === 'book') {
        const va = a.hasBook ? a.bookStar * 100 + a.bookShards : -1;
        const vb = b.hasBook ? b.bookStar * 100 + b.bookShards : -1;
        return dir * (va - vb);
      }
      if (heroSortBy === 'bookGap') {
        const ga = a.hasBook ? shardsNeededTo(a.bookStar, a.bookShards, 5) : 100;
        const gb = b.hasBook ? shardsNeededTo(b.bookStar, b.bookShards, 5) : 100;
        return dir * (ga - gb);
      }
      if (heroSortBy === 'team') {
        const ta = teamRank(a.team);
        const tb = teamRank(b.team);
        if (ta !== tb) return dir * (ta - tb);
        return (heroRedCards(b).red - heroRedCards(a).red);
      }
      if (heroSortBy === 'season') {
        const sa = (ca && ca.season) || 99;
        const sb = (cb && cb.season) || 99;
        return dir * (sa - sb);
      }
      if (heroSortBy === 'mainAttr') {
        const ma = ca ? calcPreviewAttrs(ca, a.owned ? a.bodyStar : 0, a.hasBook ? a.bookStar : 0) : null;
        const mb = cb ? calcPreviewAttrs(cb, b.owned ? b.bodyStar : 0, b.hasBook ? b.bookStar : 0) : null;
        const va = ma ? ma[ma.mainKey] : 0;
        const vb = mb ? mb[mb.mainKey] : 0;
        return dir * (va - vb);
      }
      return 0;
    });

    lastRenderedHeroOrder = list.map((h) => h.name);
    const countBadge = document.getElementById('heroCountBadge');
    if (countBadge) countBadge.textContent = `${list.length}/${s.heroes.length}`;

    const heroListEl = document.getElementById('heroList');
    heroListEl.classList.toggle('hero-grid', heroViewMode === 'grid');

    if (s.heroes.length === 0) {
      heroListEl.innerHTML = `<div class="empty-roster-card">
        <div style="margin-bottom:8px;">当前为空白台账模板，尚未导入武将数据</div>
        <button type="button" class="btn btn-primary" id="btnGoImportFromHeroes" style="padding:7px 14px;font-size:12px;">前往设置导入台账</button>
      </div>`;
      const goBtn = document.getElementById('btnGoImportFromHeroes');
      if (goBtn) goBtn.onclick = () => { activeTab = 'settings'; saveUiPref(); render(); };
      return;
    }
    if (list.length === 0) {
      heroListEl.innerHTML = `<div class="empty-roster-card">
        <div style="margin-bottom:8px;">没有符合当前筛选条件的武将</div>
        <button type="button" class="btn btn-outline" id="btnResetHeroFilters" style="padding:6px 12px;font-size:12px;">重置筛选</button>
      </div>`;
      const rstBtn = document.getElementById('btnResetHeroFilters');
      if (rstBtn) rstBtn.onclick = () => { activeFaction = 'ALL'; activeRoleFilter = 'ALL'; saveUiPref(); renderHeroesTab(); };
      return;
    }

    if (heroViewMode === 'grid') {
      heroListEl.innerHTML = list.map((h) => {
        const cx = heroCodex && heroCodex[String(h.id)];
        const hasWupo = !!(cx && cx.wupo);
        const maxed = isHeroAllMaxed(h.owned, h.bodyStar, h.hasBook, h.bookStar, !!h.hasWeapon, h.weaponStar || 0);
        return `<div class="hero-card ${maxed ? 'is-maxed' : ''} ${!h.owned ? 'unowned' : ''}" data-hero="${escHtml(h.name)}">`
          + renderInGameCardClipHtml({
            id: h.id,
            name: h.name,
            faction: h.faction,
            season: cx ? cx.season : 1,
            owned: !!h.owned,
            bodyStar: h.bodyStar,
            hasBook: !!h.hasBook,
            bookStar: h.bookStar,
            hasWeapon: !!h.hasWeapon,
            weaponStar: h.weaponStar || 0,
            hasWupo,
            wupoLevel: h.wupoLevel || 0,
            isDetail: false,
          })
          + `</div>`;
      }).join('');
      heroListEl.querySelectorAll('.hero-card').forEach((el) => {
        el.onclick = () => openHeroDetailModal(el.dataset.hero);
      });
    } else {
      heroListEl.innerHTML = list.map((h) => {
        const rc = heroRedCards(h);
        const bStr = h.owned ? `${h.bodyStar}红${h.bodyShards}符` : '未招募';
        const kStr = h.hasBook ? `${h.bookStar}星${h.bookShards}卷` : '无书';
        const cx = heroCodex && heroCodex[String(h.id)];
        const gradeTag = cx && cx.soldierGradeText ? ` · ${cx.soldierGradeText}` : '';
        const hasWupo = !!(cx && cx.wupo);
        const maxed = isHeroAllMaxed(h.owned, h.bodyStar, h.hasBook, h.bookStar, !!h.hasWeapon, h.weaponStar || 0);
        const extraTags = [];
        if (maxed) extraTags.push('<span class="mini-tag max">全满</span>');
        if (h.hasWeapon) extraTags.push(`<span class="mini-tag wp">专武${h.weaponStar || 0}★</span>`);
        if (hasWupo && (h.wupoLevel || 0) > 0) extraTags.push(`<span class="mini-tag wupo">武魄${WUPO_LEVEL_LABELS[h.wupoLevel || 0]}</span>`);
        else if (hasWupo) extraTags.push('<span class="mini-tag wupo">可开武魄</span>');
        return `<div class="hero-item ${maxed ? 'max-burn' : ''}" data-hero="${escHtml(h.name)}">
          <div class="hero-left">
            ${avatarImgHtml(h.id, h.name, 'hero-avatar')}
            <div style="min-width:0;">
              <div class="hero-name">${escHtml(h.name)}<span class="badge ${h.tier === '皇' ? 'badge-gold' : 'badge-muted'}">${escHtml(h.faction)}·${escHtml(h.tier)}</span></div>
              <div class="hero-sub">${escHtml(h.team)}${escHtml(gradeTag)}</div>
              ${extraTags.length ? `<div class="hero-tag-row">${extraTags.join('')}</div>` : ''}
            </div>
          </div>
          <div class="hero-right">
            <div class="hero-red">${rc.red}红 / ${rc.cards}张</div>
            <div class="hero-parts">${bStr} · ${kStr}</div>
          </div>
        </div>`;
      }).join('');
      heroListEl.querySelectorAll('.hero-item').forEach((el) => {
        el.onclick = () => openHeroDetailModal(el.dataset.hero);
      });
    }
  }

  function fmtTokenVal(v, isPct) {
    if (v == null || Number.isNaN(Number(v))) return '-';
    const n = Number(v);
    if (isPct) return `${(Math.round(n * 10000) / 100).toString()}%`;
    return (Math.round(n * 100) / 100).toString();
  }

  function renderStarGlyphs(filled, total, cls) {
    const lit = Math.max(0, Math.min(total, Number(filled) || 0));
    let out = '';
    for (let i = 0; i < total; i++) {
      out += `<img class="ig-detail-star" src="${getCardUiSrc(i < lit ? 'star_on' : 'star_off')}" alt="" />`;
    }
    return `<span class="star-glyphs ${cls}">${out}</span>`;
  }

  function renderWupoGlyphs(level) {
    if (level <= 0) return '<span class="star-dim" style="font-size:10.5px;">未激活</span>';
    let dots = '';
    for (let i = 1; i <= 4; i++) {
      dots += i <= level ? '◆' : '<span class="star-dim">◇</span>';
    }
    return `<span class="star-glyphs wupo">${dots} <span style="font-size:10px;">${WUPO_LEVEL_LABELS[level]}</span></span>`;
  }

  function renderDynamicTokenDesc(rawDesc, tokens, levelIdx, showRangeWhenLocked) {
    const safeDesc = rawDesc || '';
    if (!safeDesc && Array.isArray(tokens) && tokens.length) {
      return tokens.map((tk) => {
        if (Array.isArray(tk.values) && tk.values.length >= 2) {
          const valStr = showRangeWhenLocked
            ? escHtml(tk.display || fmtTokenVal(tk.values[0], tk.isPct))
            : `<strong class="dyn-val">${escHtml(fmtTokenVal(tk.values[Math.max(0, Math.min(tk.values.length - 1, levelIdx))], tk.isPct))}</strong>`;
          return `${escHtml(tk.field)}: ${valStr}`;
        }
        return `${escHtml(tk.field)}: ${escHtml(tk.display || '')}`;
      }).join('；');
    }
    let html = escHtml(safeDesc);
    if (!Array.isArray(tokens) || showRangeWhenLocked) return html;
    let searchFrom = 0;
    for (const tk of tokens) {
      if (!tk || !tk.display || !String(tk.display).includes('→') || !Array.isArray(tk.values) || tk.values.length < 2) continue;
      const needle = escHtml(tk.display);
      const pos = html.indexOf(needle, searchFrom);
      if (pos >= 0) {
        const clamped = Math.max(0, Math.min(tk.values.length - 1, levelIdx));
        const rep = `<strong class="dyn-val">${escHtml(fmtTokenVal(tk.values[clamped], tk.isPct))}</strong>`;
        html = html.slice(0, pos) + rep + html.slice(pos + needle.length);
        searchFrom = pos + rep.length;
      }
    }
    return html;
  }

  function renderSkillRangeToLevelDesc(rawDesc, tokens, targetLv) {
    let html = escHtml(rawDesc || '');
    if (!Array.isArray(tokens)) return html;
    let searchFrom = 0;
    for (const tk of tokens) {
      if (!tk || !tk.display || !String(tk.display).includes('→') || !Array.isArray(tk.values) || tk.values.length < 2) continue;
      const needle = escHtml(tk.display);
      const pos = html.indexOf(needle, searchFrom);
      if (pos >= 0) {
        const idx = Math.max(0, Math.min(tk.values.length - 1, (Number(targetLv) || 1) - 1));
        const v0 = fmtTokenVal(tk.values[0], tk.isPct);
        const vL = fmtTokenVal(tk.values[idx], tk.isPct);
        const rep = (idx === 0 || v0 === vL)
          ? `<strong class="dyn-val">${escHtml(v0)}</strong>`
          : `<strong class="dyn-val">${escHtml(v0)}→${escHtml(vL)}</strong>`;
        html = html.slice(0, pos) + rep + html.slice(pos + needle.length);
        searchFrom = pos + rep.length;
      }
    }
    return html;
  }

  function renderDynamicWupoDesc(rawDesc, wupoLevel) {
    const html = escHtml(rawDesc || '');
    if (wupoLevel <= 0) return html;
    const idx = Math.max(0, Math.min(3, wupoLevel - 1));
    return html.replace(/[+\-]?\d+(?:\.\d+)?%?(?:\/[+\-]?\d+(?:\.\d+)?%?){3}/g, (match) => {
      const parts = match.split('/');
      return `<strong class="dyn-val wupo-val">${parts[idx] || match}</strong>`;
    });
  }

  function calcPreviewAttrs(cx, bodyStar, bookStar) {
    const white = cx.lv50White || {};
    const mainKey = cx.forceType === '智力' ? 'brain' : (cx.forceType === '统率' ? 'com' : 'force');
    const starPts = (cx.starAttrPoints || [10, 10, 10, 10, 10]).slice(0, bodyStar).reduce((a, b) => a + b, 0);
    const bookPts = (cx.star2AttrPoints || [0, 20, 0, 30, 0]).slice(0, bookStar).reduce((a, b) => a + b, 0);
    const add = starPts + bookPts;
    return {
      force: (Number(white.force) || 0) + (mainKey === 'force' ? add : 0),
      brain: (Number(white.brain) || 0) + (mainKey === 'brain' ? add : 0),
      com: (Number(white.com) || 0) + (mainKey === 'com' ? add : 0),
      buildAtk: Number(white.buildAtk) || 0,
      addPts: add,
      mainKey,
    };
  }

  function openCalibrateModal(preHero) {
    const s = currentState;
    if (!s.heroes.length) {
      showToast('当前无可选武将，请先导入台账');
      return;
    }
    const sorted = s.heroes.slice().sort((a, b) => {
      const ta = TOP5_TEAMS.has(a.team) ? 0 : 1;
      const tb = TOP5_TEAMS.has(b.team) ? 0 : 1;
      if (ta !== tb) return ta - tb;
      if ((a.tier === '皇') !== (b.tier === '皇')) return a.tier === '皇' ? -1 : 1;
      return b.bodyStar + b.bookStar - (a.bodyStar + a.bookStar);
    });
    let selectedName = (preHero && s.heroMap[preHero]) ? preHero : sorted[0].name;
    const heroOpts = sorted.map((x) => `<option value="${escHtml(x.name)}" ${x.name === selectedName ? 'selected' : ''}>${escHtml(x.name)}（${x.tier === '皇' ? '皇·' : ''}${x.faction}·${x.team}）</option>`).join('');

    const renderCalibForm = (body) => {
      const h = s.heroMap[selectedName];
      const cx = heroCodex && heroCodex[String(h.id)];
      body.innerHTML = `
        <div style="font-size:12px;color:var(--muted);margin-bottom:5px;">选择要校准的武将</div>
        <select class="modal-input" id="cHeroSel">${heroOpts}</select>
        <label class="field-row"><span>已招募本体</span><input type="checkbox" id="cOwned" ${h.owned ? 'checked' : ''} /></label>
        <label class="field-row"><span>本体红度 (0-5)</span><input type="number" id="cBStar" min="0" max="5" value="${h.bodyStar}" /></label>
        <label class="field-row"><span>剩余将符</span><input type="number" id="cBSh" min="0" max="999" value="${h.bodyShards}" /></label>
        <label class="field-row"><span>已解锁兵书</span><input type="checkbox" id="cHasBook" ${h.hasBook ? 'checked' : ''} /></label>
        <label class="field-row"><span>兵书星级 (0-5)</span><input type="number" id="cKStar" min="0" max="5" value="${h.bookStar}" /></label>
        <label class="field-row"><span>剩余残卷</span><input type="number" id="cKSh" min="0" max="999" value="${h.bookShards}" /></label>
        <label class="field-row"><span>已解锁专武${!h.hasBook ? ' <small class="kh-dim">（需先解锁兵书）</small>' : ''}</span><input type="checkbox" id="cHasWp" ${h.hasBook && h.hasWeapon ? 'checked' : ''} ${h.hasBook ? '' : 'disabled'} /></label>
        <label class="field-row"><span>专武星级 (0-5)</span><input type="number" id="cWpStar" min="0" max="5" value="${h.hasBook && h.hasWeapon ? (h.weaponStar || 0) : 0}" ${h.hasBook ? '' : 'disabled'} /></label>
        ${cx && cx.wupo ? `
          <label class="field-row"><span>武魄等级</span>
            <select id="cWupoLvl" class="sort-select" style="flex:0 0 145px;">
              ${WUPO_LEVEL_LABELS.map((lbl, idx) => `<option value="${idx}" ${(h.wupoLevel || 0) === idx ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
          </label>
        ` : ''}
        <button class="btn btn-primary btn-full mt-8" id="cSave">保存校准</button>
      `;
      const selEl = body.querySelector('#cHeroSel');
      selEl.value = selectedName;
      selEl.onchange = () => { selectedName = selEl.value; renderCalibForm(body); };

      const cHasBookEl = body.querySelector('#cHasBook');
      const cHasWpEl = body.querySelector('#cHasWp');
      const cWpStarEl = body.querySelector('#cWpStar');
      const syncWpLock = () => {
        const ok = !!cHasBookEl.checked;
        cHasWpEl.disabled = !ok;
        cWpStarEl.disabled = !ok;
        if (!ok) {
          cHasWpEl.checked = false;
          cWpStarEl.value = '0';
        }
      };
      cHasBookEl.onchange = syncWpLock;
      syncWpLock();

      body.querySelector('#cSave').onclick = () => {
        const hasBook = !!cHasBookEl.checked;
        const hasWeapon = hasBook && !!cHasWpEl.checked;
        const weaponStar = hasWeapon ? Number(cWpStarEl.value) : 0;
        const ev = {
          type: 'hero_calibrate',
          hero: selectedName,
          owned: body.querySelector('#cOwned').checked,
          bodyStar: Number(body.querySelector('#cBStar').value),
          bodyShards: Number(body.querySelector('#cBSh').value),
          hasBook,
          bookStar: Number(body.querySelector('#cKStar').value),
          bookShards: Number(body.querySelector('#cKSh').value),
          hasWeapon,
          weaponStar,
        };
        const elWupoSel = body.querySelector('#cWupoLvl');
        if (elWupoSel) ev.wupoLevel = Number(elWupoSel.value);
        commitEvent(ev);
        closeModal();
        showToast(`${selectedName} 已校准`);
      };
    };

    openModal('武将库存校准', '', renderCalibForm);
  }

  function openHeroDetailModal(name) {
    const h = currentState.heroMap[name];
    if (!h) return;
    const cx = heroCodex && heroCodex[String(h.id)];
    const order = lastRenderedHeroOrder.length ? lastRenderedHeroOrder : currentState.heroes.map((x) => x.name);
    const orderIdx = order.indexOf(name);
    const hasPrev = orderIdx > 0;
    const hasNext = orderIdx >= 0 && orderIdx < order.length - 1;

    let pvBody = h.owned ? Math.max(0, Math.min(5, Number(h.bodyStar) || 0)) : 0;
    let pvBook = h.hasBook ? Math.max(0, Math.min(5, Number(h.bookStar) || 0)) : 0;
    let pvWp = (h.hasBook && h.hasWeapon) ? Math.max(0, Math.min(5, Number(h.weaponStar) || 0)) : 0;
    let pvWupo = cx && cx.wupo ? Math.max(0, Math.min(4, Number(h.wupoLevel) || 0)) : 0;
    let pvSkillLv = 10; // 1..10: 显示 1级→L级 区间
    let expandAll = false;

    const codexItems = [];
    if (cx) {
      for (const sk of (cx.skills || [])) {
        const key = `sk_${sk.slot}`;
        const rawName = String(sk.name || '');
        const shortLbl = rawName.length > 4 ? rawName.slice(0, 4) : rawName;
        const typeBadge = sk.slot === 4 ? '兵书' : (sk.isBook ? '兵书技能' : (sk.tag === '主动技能' ? '主动' : (sk.tag === '被动技能' ? '被动' : (sk.tag || '技能'))));
        codexItems.push({
          key,
          kind: sk.slot === 4 ? 'book' : (sk.isBook ? 'bookSkill' : 'skill'),
          shortLbl,
          typeBadge,
          title: rawName,
          iconKey: sk.isBook ? `bk_${h.id}` : `sk_${h.id}_${sk.slot}`,
          isBook: !!sk.isBook,
          raw: sk,
        });
      }
      if (cx.weapon) {
        const wName = String(cx.weapon.name || '专武');
        codexItems.push({
          key: 'weapon',
          kind: 'weapon',
          shortLbl: wName.length > 4 ? wName.slice(0, 4) : wName,
          typeBadge: '专武',
          title: wName,
          iconKey: `wp_${h.id}`,
          isBook: false,
          raw: cx.weapon,
        });
      }
      if (cx.wupo) {
        const pName = String(cx.wupo.name || '武魄');
        codexItems.push({
          key: 'wupo',
          kind: 'wupo',
          shortLbl: pName.length > 4 ? pName.slice(0, 4) : pName,
          typeBadge: '武魄',
          title: pName,
          iconKey: 'wupo_emblem',
          isBook: false,
          raw: cx.wupo,
        });
      }
    }
    let selectedItemKey = codexItems.length ? codexItems[0].key : '';

    function getItemBadge(it) {
      if (it.kind === 'book') return `${pvBook}星`;
      if (it.kind === 'weapon') return `${pvWp}星`;
      if (it.kind === 'wupo') return pvWupo === 0 ? '未激' : WUPO_LEVEL_LABELS[pvWupo];
      if (it.raw && it.raw.levelMax === 1) return '固定';
      if (it.kind === 'skill') return pvSkillLv === 1 ? '1级' : `1→${pvSkillLv}`;
      return `${(it.raw && it.raw.levelMax) || 10}级`;
    }

    function buildLevelGrowthHtml(it) {
      if (expandAll || it.kind === 'skill') return '';
      if ((it.kind === 'book' || it.kind === 'weapon') && Array.isArray(it.raw.tokens)) {
        const scaling = it.raw.tokens.filter((tk) => {
          if (!tk || !Array.isArray(tk.values) || tk.values.length < 6) return false;
          return tk.values[0] !== tk.values[5];
        });
        if (!scaling.length) return '';
        const curIdx = it.kind === 'book' ? pvBook : pvWp;
        const rows = scaling.slice(0, 4).map((tk) => {
          const chips = tk.values.slice(0, 6).map((v, i) => `<span class="gchip ${i === curIdx ? 'active' : ''}">${i}★:${escHtml(fmtTokenVal(v, tk.isPct))}</span>`).join('');
          return `<div class="growth-row">${chips}</div>`;
        }).join('');
        return `<div class="growth-box"><div class="growth-title">每星提升（0→5星）</div>${rows}</div>`;
      }
      if (it.kind === 'wupo') {
        const groups = String(it.raw.desc || '').match(/[+\-]?\d+(?:\.\d+)?%?(?:\/[+\-]?\d+(?:\.\d+)?%?){3}/g) || [];
        if (!groups.length) return '';
        const lbls = ['激活', '1级', '2级', '3级'];
        const rows = groups.slice(0, 4).map((g) => {
          const parts = g.split('/');
          const chips = parts.map((v, i) => `<span class="gchip wupo ${pvWupo === i + 1 ? 'active' : ''}">${lbls[i]}:${escHtml(v)}</span>`).join('');
          return `<div class="growth-row">${chips}</div>`;
        }).join('');
        return `<div class="growth-box"><div class="growth-title">每级提升（激活→3级）</div>${rows}</div>`;
      }
      return '';
    }

    function buildSkillCardHtml(it) {
      const growthHtml = buildLevelGrowthHtml(it);
      if (it.kind === 'book') {
        const extraBookSkills = codexItems.filter((x) => x.kind === 'bookSkill');
        const extraHtml = extraBookSkills.map((ex) => `
          <div class="book-extra-sub">
            <div class="skill-head" style="margin-bottom:3px;">
              <div class="skill-head-left">${codexIconHtml(ex.iconKey, 'codex-icon-book')}<span>${escHtml(ex.title)}</span></div>
              <span class="badge badge-gold">兵书技能${ex.raw.levelMax === 1 ? ' · 固定' : ''}</span>
            </div>
            <div class="skill-desc">${escHtml(ex.raw.desc)}</div>
          </div>`).join('');
        return `<div class="skill-card book">
          <div class="skill-head">
            <div class="skill-head-left">${codexIconHtml(it.iconKey, 'codex-icon-book')}<span>${escHtml(it.title)}</span></div>
            <span class="badge badge-gold">兵书 · ${pvBook}星</span>
          </div>
          <div class="skill-desc">${renderDynamicTokenDesc(it.raw.desc, it.raw.tokens, pvBook, false)}</div>
          ${growthHtml}
          ${extraHtml}
        </div>`;
      }
      if (it.kind === 'weapon') {
        return `<div class="skill-card weapon">
          <div class="skill-head">
            <div class="skill-head-left">${codexIconHtml(it.iconKey, 'codex-icon-wp')}<span>${escHtml(it.title)}</span></div>
            <span class="badge badge-gold">专武 · ${pvWp}星</span>
          </div>
          <div class="skill-desc">${renderDynamicTokenDesc(it.raw.desc, it.raw.tokens, pvWp, false)}</div>
          ${growthHtml}
        </div>`;
      }
      if (it.kind === 'wupo') {
        const costs = (it.raw.costs || [1, 1, 2, 3]).join('/');
        const tokIcoKey = it.raw.tokenName === '至尊令' ? 'wupo_zhizun' : 'wupo_yingjie';
        const tokSrc = getCodexIconSrc(tokIcoKey);
        return `<div class="skill-card" style="border-color: rgba(242, 109, 109, 0.55);">
          <div class="skill-head">
            <div class="skill-head-left">${codexIconHtml('wupo_emblem', 'codex-icon-wupo')}<span>${escHtml(it.title)}</span></div>
            <span class="badge badge-red"><img class="wupo-token-ico" src="${tokSrc}" alt="" />${escHtml(it.raw.tokenName)}(${costs})</span>
          </div>
          <div class="skill-desc">${renderDynamicWupoDesc(it.raw.desc, pvWupo)}</div>
          ${growthHtml}
          <div class="hint-text" style="margin-top:4px;">共需 7 个令牌，仅大地图生效</div>
        </div>`;
      }
      const isScalingSkill = it.kind === 'skill' && it.raw.levelMax > 1;
      const skillBadgeTxt = it.raw.levelMax === 1 ? '固定' : (pvSkillLv === 1 ? '1级' : `1→${pvSkillLv}级`);
      return `<div class="skill-card ${it.isBook ? 'book' : ''}">
        <div class="skill-head">
          <div class="skill-head-left">${codexIconHtml(it.iconKey, it.isBook ? 'codex-icon-book' : '')}<span>${escHtml(it.title)}</span></div>
          <span class="badge ${it.isBook ? 'badge-gold' : 'badge-muted'}">${escHtml(it.typeBadge)} · ${skillBadgeTxt}</span>
        </div>
        ${isScalingSkill && !expandAll ? `
          <div class="skill-lv-slider-row">
            <span>技能等级</span>
            <input type="range" class="sk-inline-slider" data-skslider="1" min="1" max="${it.raw.levelMax || 10}" step="1" value="${pvSkillLv}" />
            <strong class="sk-inline-lv">${skillBadgeTxt}</strong>
          </div>` : ''}
        <div class="skill-desc">${isScalingSkill ? renderSkillRangeToLevelDesc(it.raw.desc, it.raw.tokens, pvSkillLv) : escHtml(it.raw.desc)}</div>
        ${growthHtml}
      </div>`;
    }

    function buildGapText() {
      const effHasBook = !!(h.hasBook || pvBook > 0);
      const effHasWp = effHasBook;
      const gap = calcUpgradeGap(h, cx, pvBody, pvBook, effHasWp, effHasWp ? pvWp : 0, pvWupo);
      const parts = [];
      if (gap.bodyShards > 0) parts.push(`本体${gap.bodyShards}符`);
      if (gap.bookShards > 0) parts.push(`兵书${gap.bookShards}卷`);
      if (gap.wpBlueprints > 0) parts.push(`专武${gap.wpBlueprints}图`);
      if (gap.wupoTokens > 0) parts.push(`武魄${gap.wupoTokens}令`);
      if (parts.length) return `距当前还需：<strong>${parts.join(' · ')}</strong>`;
      if (gap.belowCurrent) return '预览低于当前库存';
      return '与当前库存一致';
    }

    function buildGradePillsHtml(gradeText) {
      const str = String(gradeText || '');
      const keyMap = { '盾': 'dun', '弓': 'gong', '骑': 'qi' };
      const parts = [];
      for (const name of ['盾', '弓', '骑']) {
        const m = str.match(new RegExp(name + '([SABC])'));
        const g = m ? m[1] : 'C';
        const gl = g.toLowerCase();
        const bgUrl = getCardUiSrc(`syx_${gl}`);
        const icoUrl = getCardUiSrc(`soldier_${keyMap[name]}_${gl}`);
        parts.push(`<div class="ig-grade-pill g-${gl}" style="background-image:url('${bgUrl}')"><span class="ig-grade-left"><img class="ig-grade-ico" src="${icoUrl}" alt="" /><span>${name}兵</span></span><span class="ig-grade-letter">${g}</span></div>`);
      }
      return parts.join('');
    }

    function buildCodexHtml() {
      if (!cx) return '<div class="hint-text">暂未加载该武将图鉴数据。</div>';
      const effHasBook = !!(h.hasBook || pvBook > 0);
      const effHasWp = effHasBook;
      const pa = calcPreviewAttrs(cx, pvBody, pvBook);
      const maxed = isHeroAllMaxed(true, pvBody, effHasBook, pvBook, effHasWp, effHasWp ? pvWp : 0);

      const weaponIt = codexItems.find((it) => it.kind === 'weapon') || null;
      const bookIt = codexItems.find((it) => it.kind === 'book') || null;
      const wupoIt = codexItems.find((it) => it.kind === 'wupo') || null;
      const activeSkills = codexItems.filter((it) => it.kind === 'skill');
      const displayExpandItems = codexItems.filter((it) => it.kind !== 'bookSkill');

      const renderBookStars = (unlocked, star) => {
        if (!unlocked) return '<span class="ig-book-star-num">未开</span>';
        const n = Math.max(0, Math.min(5, Number(star) || 0));
        if (n === 0) return '<span class="ig-book-star-num">0★</span>';
        return Array.from({ length: n }, () => `<img class="ig-book-star-img" src="${getCardUiSrc('star_on')}" alt="" />`).join('');
      };
      const renderWpStars = (unlocked, star) => {
        if (!unlocked) return '';
        const n = Math.max(0, Math.min(5, Number(star) || 0));
        if (n === 0) return '';
        return Array.from({ length: n }, () => `<img class="ig-wp-star-img" src="${getCardUiSrc('star_on')}" alt="" />`).join('');
      };

      const wpFullSrc = getWeaponFullSrc(h.id);
      const wpFallbackSrc = getCodexIconSrc(`wp_${h.id}`);
      const wpCardHtml = weaponIt ? `
        <button type="button" class="ig-wp-card ${!effHasWp ? 'is-locked' : ''} ${(!expandAll && selectedItemKey === 'weapon') ? 'active' : ''}" data-citem="weapon" id="igWpCard">
          <span class="ig-wp-tag">专属</span>
          <img class="ig-wp-ico" src="${wpFullSrc}" alt="${escHtml(weaponIt.title)}" onerror="this.onerror=null;this.src='${wpFallbackSrc}'" />
          ${!effHasWp ? `<span class="ig-wp-lock" id="igWpLock"><img class="ig-wp-lock-img" src="${getCardUiSrc('wp_lock')}" alt="未解锁" /></span>` : ''}
          <span class="ig-wp-stars" id="igWpStars">${renderWpStars(effHasWp, pvWp)}</span>
          <span class="ig-wp-hex" id="igWpLv">${effHasWp ? `+${pvWp}` : '未开书'}</span>
          <span class="ig-wp-name">${escHtml(weaponIt.title)}</span>
        </button>` : `<div class="ig-wp-card is-locked"><span class="ig-wp-name">无专武</span></div>`;

      const wupoBarHtml = wupoIt ? `
        <button type="button" class="ig-wupo-redbar ${pvWupo === 0 ? 'is-locked' : 'is-activated'} ${(!expandAll && selectedItemKey === 'wupo') ? 'active' : ''}" data-citem="wupo" id="igWupoBar" title="${escHtml(wupoIt.title)}（${WUPO_LEVEL_LABELS[pvWupo]}）">
          <img class="ig-wupo-track-img" src="${getCardUiSrc('wupo_bar_bg')}" alt="" />
          <img class="ig-wupo-seg-img s1" src="${getCardUiSrc('wupo_bar_lit')}" alt="" style="${pvWupo >= 2 ? '' : 'display:none;'}" />
          <img class="ig-wupo-seg-img s2" src="${getCardUiSrc('wupo_bar_lit')}" alt="" style="${pvWupo >= 3 ? '' : 'display:none;'}" />
          <img class="ig-wupo-seg-img s3" src="${getCardUiSrc('wupo_bar_lit')}" alt="" style="${pvWupo >= 4 ? '' : 'display:none;'}" />
        </button>` : '';

      const ornateBookSvg = `<svg class="ig-book-ornate" viewBox="0 0 64 64" fill="none">
        <rect x="2" y="2" width="60" height="60" stroke="#9b7d42" stroke-width="1.6"/>
        <path d="M2 12H12V2M52 2V12H62M62 52H52V62M12 62V52H2" stroke="#c9a555" stroke-width="1.6"/>
        <circle cx="32" cy="32" r="29" stroke="#e4c36d" stroke-width="2.4"/>
        <circle cx="32" cy="32" r="25.5" stroke="#6c5222" stroke-width="1.4"/>
        <path d="M26 3L32 8L38 3" stroke="#f0d484" stroke-width="1.6" fill="#5e461d"/>
      </svg>`;

      const rowBtns = [
        ...activeSkills.map((it) => {
          const lvBadge = it.raw.levelMax === 1 ? '固定' : (pvSkillLv === 10 ? '10' : (pvSkillLv === 1 ? '1' : `1→${pvSkillLv}`));
          return `<button type="button" class="ig-sk-btn ${(!expandAll && it.key === selectedItemKey) ? 'active' : ''}" data-citem="${it.key}" title="${escHtml(it.title)}">
            ${codexIconHtml(it.iconKey, 'ig-sk-ico')}
            <span class="ig-sk-lv" data-cbadge="${it.key}">${lvBadge}</span>
          </button>`;
        }),
        ...(bookIt ? [`<button type="button" class="ig-sk-btn is-book-circle ${!effHasBook ? 'is-locked' : ''} ${(!expandAll && bookIt.key === selectedItemKey) ? 'active' : ''}" data-citem="${bookIt.key}" title="${escHtml(bookIt.title)}">
          ${codexIconHtml(bookIt.iconKey, 'ig-book-img')}
          ${ornateBookSvg}
          <span class="ig-book-star-wrap" data-cbadge="${bookIt.key}">${renderBookStars(effHasBook, pvBook)}</span>
        </button>`] : []),
      ].join('');

      const tagBgUrl = getCardUiSrc('tag_pill_bg');
      const tagsHtml = Array.isArray(cx.tags) && cx.tags.length
        ? `<div class="ig-tag-row">${cx.tags.map((tg) => `<span class="ig-tag-pill" style="background-image:url('${tagBgUrl}')">${escHtml(tg)}</span>`).join('')}</div>`
        : '';

      const gr = cx.growth || {};
      const fmtG = (v) => (v != null && Number.isFinite(Number(v))) ? `(+${Number(v).toFixed(2)})` : '';

      const panelHtml = expandAll
        ? displayExpandItems.map(buildSkillCardHtml).join('')
        : (codexItems.find((x) => x.key === selectedItemKey) ? buildSkillCardHtml(codexItems.find((x) => x.key === selectedItemKey)) : '');

      return `
        <div class="ig-detail-head">
          <div class="portrait-frame ${maxed ? 'is-maxed' : ''}" id="pvPortraitFrame">
            ${renderInGameCardClipHtml({
              id: h.id,
              name: h.name,
              faction: cx.belong,
              season: cx.season,
              owned: true,
              bodyStar: pvBody,
              hasBook: effHasBook,
              bookStar: pvBook,
              hasWeapon: effHasWp,
              weaponStar: effHasWp ? pvWp : 0,
              hasWupo: !!cx.wupo,
              wupoLevel: pvWupo,
              isDetail: true,
            })}
          </div>
          <div class="ig-detail-head-info">
            <div class="star-lines">
              <div class="star-line"><span class="star-line-lbl">本体</span><span id="pvStarBody">${renderStarGlyphs(pvBody, 5, 'body')}</span></div>
              <div class="star-line"><span class="star-line-lbl">兵书</span><span id="pvStarBook">${renderStarGlyphs(pvBook, 5, 'book')}</span></div>
              <div class="star-line"><span class="star-line-lbl">专武</span><span id="pvStarWp">${renderStarGlyphs(effHasWp ? pvWp : 0, 5, 'wp')}</span></div>
              ${cx.wupo ? `<div class="star-line"><span class="star-line-lbl">武魄</span><span id="pvStarWupo">${renderWupoGlyphs(pvWupo)}</span></div>` : ''}
            </div>
            <div class="ig-grade-row">${buildGradePillsHtml(cx.soldierGradeText)}</div>
            ${tagsHtml}
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:var(--muted);">
              <span>主属性：${escHtml(cx.forceType)}</span>
              <span class="badge badge-gold" id="pvAddPts">+${pa.addPts}点</span>
            </div>
          </div>
        </div>

        <div class="pv-box" style="margin-bottom:9px;">
          <div class="slider-row"><span>本体</span><input type="range" id="pvBody" min="0" max="5" step="1" value="${pvBody}" /><strong id="pvBodyVal">${pvBody}红</strong></div>
          <div class="slider-row"><span>兵书</span><input type="range" id="pvBook" min="0" max="5" step="1" value="${pvBook}" /><strong id="pvBookVal">${pvBook}星</strong></div>
          <div class="slider-row"><span>专武</span><input type="range" id="pvWp" min="0" max="5" step="1" value="${effHasBook ? pvWp : 0}" ${effHasBook ? '' : 'disabled'} /><strong id="pvWpVal">${effHasBook ? `${pvWp}星` : '未开兵书'}</strong></div>
          ${cx.wupo ? `<div class="slider-row"><span>武魄</span><input type="range" id="pvWupo" min="0" max="4" step="1" value="${pvWupo}" /><strong id="pvWupoVal">${WUPO_LEVEL_LABELS[pvWupo]}</strong></div>` : ''}
          <div class="pv-gap-bar">
            <span id="pvGapText">${buildGapText()}</span>
            <button type="button" class="mini-btn" id="btnResetPreview">重置</button>
          </div>
        </div>

        <div class="ig-detail-mid">
          <div class="ig-mid-left">
            ${wpCardHtml}
            ${wupoBarHtml}
          </div>
          <div class="ig-attr-rows">
            <div class="ig-attr-line ${pa.mainKey === 'force' ? 'is-main' : ''}"><span class="ig-attr-ico"><svg class="ig-attr-svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20.7 3.3a1 1 0 0 0-1.4 0l-9.9 9.9-2.1-2.1-1.4 1.4 1.8 1.8-4.4 4.4 1.4 1.4 4.4-4.4 1.8 1.8 1.4-1.4-2.1-2.1 9.9-9.9a1 1 0 0 0 0-1.4z"/></svg></span><span class="ig-attr-lbl">武力</span><span class="ig-attr-val" id="pvForce">${pa.force.toFixed(2)}</span><span class="ig-attr-grow">${fmtG(gr.force)}</span></div>
            <div class="ig-attr-line ${pa.mainKey === 'brain' ? 'is-main' : ''}"><span class="ig-attr-ico"><svg class="ig-attr-svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a6 6 0 0 0-4 10.5V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.5A6 6 0 0 0 12 3zm-2 16h4v1.5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V19z"/></svg></span><span class="ig-attr-lbl">智力</span><span class="ig-attr-val" id="pvBrain">${pa.brain.toFixed(2)}</span><span class="ig-attr-grow">${fmtG(gr.brain)}</span></div>
            <div class="ig-attr-line ${pa.mainKey === 'com' ? 'is-main' : ''}"><span class="ig-attr-ico"><svg class="ig-attr-svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6c0 5.5 3.4 9.7 8 11 4.6-1.3 8-5.5 8-11V5l-8-3zm0 3.1l5 1.9V11c0 3.9-2.2 7.1-5 8.3V5.1z"/></svg></span><span class="ig-attr-lbl">统率</span><span class="ig-attr-val" id="pvCom">${pa.com.toFixed(2)}</span><span class="ig-attr-grow">${fmtG(gr.com)}</span></div>
            <div class="ig-attr-line"><span class="ig-attr-ico"><svg class="ig-attr-svg" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h3v3h2V4h3v3h2V4h3v3h3v13H4V4zm5 12h6v-3a3 3 0 0 0-6 0v3z"/></svg></span><span class="ig-attr-lbl">攻城</span><span class="ig-attr-val" id="pvBuild">${pa.buildAtk.toFixed(2)}</span><span class="ig-attr-grow">${fmtG(gr.buildAtk)}</span></div>
          </div>
        </div>

        <div class="ig-skill-bar-wrap">
          <div class="ig-skill-row" id="codexIconBar">${rowBtns}</div>
          <div class="ig-sk-subbar"><button type="button" class="mini-btn" id="btnToggleExpandAll">${expandAll ? '收起' : '展开全部'}</button></div>
        </div>

        <div id="codexSkillPanel">${panelHtml}</div>
      `;
    }

    function renderDetail(body) {
      body.innerHTML = `
        <div class="hero-nav-bar">
          <button type="button" class="mini-btn" id="btnPrevHero" ${hasPrev ? '' : 'disabled'}>‹ 上一位</button>
          <span class="hero-nav-idx">${orderIdx >= 0 ? `${orderIdx + 1} / ${order.length}` : ''}</span>
          <button type="button" class="mini-btn" id="btnNextHero" ${hasNext ? '' : 'disabled'}>下一位 ›</button>
        </div>
        <div id="detailTabContent">${buildCodexHtml()}</div>
      `;

      const prevBtn = body.querySelector('#btnPrevHero');
      const nextBtn = body.querySelector('#btnNextHero');
      if (prevBtn && hasPrev) prevBtn.onclick = () => openHeroDetailModal(order[orderIdx - 1]);
      if (nextBtn && hasNext) nextBtn.onclick = () => openHeroDetailModal(order[orderIdx + 1]);

      // Horizontal swipe to switch hero (strict threshold, ignore interactive controls)
      let touchStartX = null;
      let touchStartY = null;
      let touchStartTime = 0;
      body.ontouchstart = (e) => {
        if (e.target && e.target.closest && e.target.closest('input, select, button, .pv-box, .codex-icon-bar, .ig-equip-tray')) {
          touchStartX = null;
          return;
        }
        const t = e.touches && e.touches[0];
        if (!t) return;
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchStartTime = Date.now();
      };
      body.ontouchend = (e) => {
        if (touchStartX == null) return;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        const dt = Date.now() - touchStartTime;
        touchStartX = null;
        if (dt < 450 && Math.abs(dx) > 125 && Math.abs(dx) > Math.abs(dy) * 2.8) {
          if (dx < 0 && hasNext) openHeroDetailModal(order[orderIdx + 1]);
          else if (dx > 0 && hasPrev) openHeroDetailModal(order[orderIdx - 1]);
        }
      };

      if (cx) {
        const bindInlineSkillSlider = () => {
          const panel = body.querySelector('#codexSkillPanel');
          if (!panel) return;
          panel.querySelectorAll('[data-skslider]').forEach((inp) => {
            inp.oninput = (e) => {
              pvSkillLv = Number(e.target.value) || 1;
              const lbl = pvSkillLv === 1 ? '1级' : `1→${pvSkillLv}级`;
              const lvEl = panel.querySelector('.sk-inline-lv');
              if (lvEl) lvEl.textContent = lbl;
              const badgeEl = panel.querySelector('.skill-head .badge');
              if (badgeEl) {
                const cur = codexItems.find((x) => x.key === selectedItemKey);
                if (cur) badgeEl.textContent = `${cur.typeBadge} · ${lbl}`;
              }
              const cur = codexItems.find((x) => x.key === selectedItemKey);
              const descEl = panel.querySelector('.skill-desc');
              if (cur && descEl) {
                descEl.innerHTML = renderSkillRangeToLevelDesc(cur.raw.desc, cur.raw.tokens, pvSkillLv);
              }
              body.querySelectorAll('[data-cbadge]').forEach((el) => {
                const it = codexItems.find((x) => x.key === el.dataset.cbadge);
                if (it && it.kind === 'skill') {
                  el.textContent = it.raw.levelMax === 1 ? '固定' : (pvSkillLv === 10 ? '10' : (pvSkillLv === 1 ? '1' : `1→${pvSkillLv}`));
                }
              });
            };
          });
        };

        const updateSkillPanel = () => {
          const panel = body.querySelector('#codexSkillPanel');
          if (!panel) return;
          const displayExpandItems = codexItems.filter((it) => it.kind !== 'bookSkill');
          if (expandAll) {
            panel.innerHTML = displayExpandItems.map(buildSkillCardHtml).join('');
          } else {
            const cur = codexItems.find((x) => x.key === selectedItemKey);
            panel.innerHTML = cur ? buildSkillCardHtml(cur) : '';
          }
          bindInlineSkillSlider();
          const wupoIt = codexItems.find((it) => it.kind === 'wupo') || null;
          const effHasBook = !!(h.hasBook || pvBook > 0);
          const effHasWp = effHasBook;
          const wpCardEl = body.querySelector('#igWpCard');
          if (wpCardEl) {
            wpCardEl.classList.toggle('is-locked', !effHasWp);
            const wpLvEl = body.querySelector('#igWpLv');
            if (wpLvEl) wpLvEl.textContent = effHasWp ? `+${pvWp}` : '未开书';
            const wpStarsEl = body.querySelector('#igWpStars');
            if (wpStarsEl) {
              const wn = effHasWp ? Math.max(0, Math.min(5, Number(pvWp) || 0)) : 0;
              wpStarsEl.innerHTML = wn > 0 ? Array.from({ length: wn }, () => `<img class="ig-wp-star-img" src="${getCardUiSrc('star_on')}" alt="" />`).join('') : '';
            }
            const wpLockEl = body.querySelector('#igWpLock');
            if (!effHasWp && !wpLockEl) {
              const span = document.createElement('span');
              span.className = 'ig-wp-lock';
              span.id = 'igWpLock';
              span.innerHTML = `<img class="ig-wp-lock-img" src="${getCardUiSrc('wp_lock')}" alt="未解锁" />`;
              wpCardEl.appendChild(span);
            } else if (effHasWp && wpLockEl) {
              wpLockEl.remove();
            }
          }
          const wupoBarEl = body.querySelector('#igWupoBar');
          if (wupoBarEl) {
            wupoBarEl.classList.toggle('is-locked', pvWupo === 0);
            wupoBarEl.classList.toggle('is-activated', pvWupo > 0);
            const s1 = wupoBarEl.querySelector('.ig-wupo-seg-img.s1');
            const s2 = wupoBarEl.querySelector('.ig-wupo-seg-img.s2');
            const s3 = wupoBarEl.querySelector('.ig-wupo-seg-img.s3');
            if (s1) s1.style.display = pvWupo >= 2 ? '' : 'none';
            if (s2) s2.style.display = pvWupo >= 3 ? '' : 'none';
            if (s3) s3.style.display = pvWupo >= 4 ? '' : 'none';
            if (wupoIt) wupoBarEl.title = `${wupoIt.title}（${WUPO_LEVEL_LABELS[pvWupo]}）`;
          }
          body.querySelectorAll('[data-cbadge]').forEach((el) => {
            const it = codexItems.find((x) => x.key === el.dataset.cbadge);
            if (!it) return;
            if (it.kind === 'book') {
              const bn = Math.max(0, Math.min(5, Number(pvBook) || 0));
              el.innerHTML = !effHasBook
                ? '<span class="ig-book-star-num">未开</span>'
                : (bn === 0
                  ? '<span class="ig-book-star-num">0★</span>'
                  : Array.from({ length: bn }, () => `<img class="ig-book-star-img" src="${getCardUiSrc('star_on')}" alt="" />`).join(''));
            } else {
              el.textContent = it.raw.levelMax === 1 ? '固定' : (pvSkillLv === 10 ? '10' : (pvSkillLv === 1 ? '1' : `1→${pvSkillLv}`));
            }
          });
          body.querySelectorAll('.ig-sk-btn').forEach((btnEl) => {
            const it = codexItems.find((x) => x.key === btnEl.dataset.citem);
            if (!it) return;
            const locked = it.kind === 'book' && !effHasBook;
            btnEl.classList.toggle('is-locked', locked);
          });
        };

        const updatePreviewInPlace = () => {
          const effHasBook = !!(h.hasBook || pvBook > 0);
          if (!effHasBook) pvWp = 0;
          const effHasWp = effHasBook;
          const wpSlider = body.querySelector('#pvWp');
          if (wpSlider) {
            wpSlider.disabled = !effHasBook;
            if (!effHasBook) wpSlider.value = '0';
          }
          const pa = calcPreviewAttrs(cx, pvBody, pvBook);
          const maxed = isHeroAllMaxed(true, pvBody, effHasBook, pvBook, effHasWp, effHasWp ? pvWp : 0);
          const frame = body.querySelector('#pvPortraitFrame');
          if (frame) frame.classList.toggle('is-maxed', maxed);
          const pvSlots = body.querySelector('#pvCardSlots');
          if (pvSlots) {
            pvSlots.innerHTML = renderCardSlotsHtml({
              owned: true,
              hasBook: effHasBook,
              bookStar: pvBook,
              hasWeapon: effHasWp,
              weaponStar: effHasWp ? pvWp : 0,
              hasWupo: !!cx.wupo,
              wupoLevel: pvWupo,
            });
          }
          const pvStars = body.querySelector('#pvCardStars');
          if (pvStars) pvStars.innerHTML = renderCardStarsHtml(pvBody);
          const setTxt = (id, v) => { const el = body.querySelector(id); if (el) el.textContent = v; };
          const setHtml = (id, v) => { const el = body.querySelector(id); if (el) el.innerHTML = v; };
          setTxt('#pvBodyVal', `${pvBody}红`);
          setTxt('#pvBookVal', `${pvBook}星`);
          setTxt('#pvWpVal', effHasBook ? `${pvWp}星` : '未开兵书');
          setTxt('#pvWupoVal', WUPO_LEVEL_LABELS[pvWupo]);
          setTxt('#pvAddPts', `+${pa.addPts}点`);
          setTxt('#pvForce', pa.force.toFixed(2));
          setTxt('#pvBrain', pa.brain.toFixed(2));
          setTxt('#pvCom', pa.com.toFixed(2));
          setTxt('#pvBuild', pa.buildAtk.toFixed(2));
          setHtml('#pvStarBody', renderStarGlyphs(pvBody, 5, 'body'));
          setHtml('#pvStarBook', renderStarGlyphs(pvBook, 5, 'book'));
          setHtml('#pvStarWp', renderStarGlyphs(effHasWp ? pvWp : 0, 5, 'wp'));
          if (cx.wupo) setHtml('#pvStarWupo', renderWupoGlyphs(pvWupo));
          setHtml('#pvGapText', buildGapText());
          updateSkillPanel();
        };

        bindInlineSkillSlider();
        body.querySelector('#pvBody').oninput = (e) => { pvBody = Number(e.target.value); updatePreviewInPlace(); };
        body.querySelector('#pvBook').oninput = (e) => { pvBook = Number(e.target.value); updatePreviewInPlace(); };
        body.querySelector('#pvWp').oninput = (e) => {
          if (!(h.hasBook || pvBook > 0)) { pvWp = 0; return; }
          pvWp = Number(e.target.value);
          updatePreviewInPlace();
        };
        const elWupoSlider = body.querySelector('#pvWupo');
        if (elWupoSlider) elWupoSlider.oninput = (e) => { pvWupo = Number(e.target.value); updatePreviewInPlace(); };

        const resetBtn = body.querySelector('#btnResetPreview');
        if (resetBtn) {
          resetBtn.onclick = () => {
            pvSkillLv = 10;
            pvBody = h.owned ? Math.max(0, Math.min(5, Number(h.bodyStar) || 0)) : 0;
            pvBook = h.hasBook ? Math.max(0, Math.min(5, Number(h.bookStar) || 0)) : 0;
            pvWp = (h.hasBook && h.hasWeapon) ? Math.max(0, Math.min(5, Number(h.weaponStar) || 0)) : 0;
            pvWupo = cx.wupo ? Math.max(0, Math.min(4, Number(h.wupoLevel) || 0)) : 0;
            body.querySelector('#pvBody').value = String(pvBody);
            body.querySelector('#pvBook').value = String(pvBook);
            body.querySelector('#pvWp').value = String(pvWp);
            if (elWupoSlider) elWupoSlider.value = String(pvWupo);
            updatePreviewInPlace();
          };
        }

        body.querySelectorAll('[data-citem]').forEach((btn) => {
          btn.onclick = () => {
            selectedItemKey = btn.dataset.citem;
            if (expandAll) {
              expandAll = false;
              const expBtn = body.querySelector('#btnToggleExpandAll');
              if (expBtn) expBtn.textContent = '展开全部';
            }
            body.querySelectorAll('[data-citem]').forEach((b) => b.classList.toggle('active', b.dataset.citem === selectedItemKey));
            updateSkillPanel();
          };
        });

        const expBtn = body.querySelector('#btnToggleExpandAll');
        if (expBtn) {
          expBtn.onclick = () => {
            expandAll = !expandAll;
            expBtn.textContent = expandAll ? '收起' : '展开全部';
            body.querySelectorAll('[data-citem]').forEach((b) => b.classList.toggle('active', !expandAll && b.dataset.citem === selectedItemKey));
            updateSkillPanel();
          };
        }
      }
    }

    activeHeroModalName = h.name;
    openModal(`武将详情：${h.name}`, '', renderDetail);
  }

  /* ================= v1.7.0 开荒清单页 ================= */
  function defaultKaihuangCalc() {
    return {
      bt: 1,
      fromLv: 8,
      toLv: 9,
      curW: 0,
      curM: 0,
      rateW: 5,
      rateM: 5,
      choiceBoxes: 0,
      boxSize: 5,
      woodBoxes: 0,
      metalBoxes: 0,
      day1Before14: false,
      useContribShop: false,
      contribPts: 16000,
      buyTwoOrders: false,
    };
  }

  function defaultKaihuangLandPlan() {
    return {
      startLv: 1,
      targetLv: 42,
      crossLevelEnabled: true,
      crossLevelUnlockLv: 3,
      minLv: defaultLandMinLv(),
    };
  }

  function defaultKaihuangState() {
    return {
      boughtOrder: true,
      checked: {},
      deleted: {},
      subChecked: {},
      undoStack: [],
      calc: defaultKaihuangCalc(),
      landPlan: defaultKaihuangLandPlan(),
      updatedAt: 0,
    };
  }

  function normalizeKaihuangRaw(p) {
    const checked = {};
    const deleted = {};
    const subChecked = {};
    if (p.checked && typeof p.checked === 'object') {
      for (const k of Object.keys(p.checked)) { if (p.checked[k]) checked[k] = true; }
    }
    if (p.deleted && typeof p.deleted === 'object') {
      for (const k of Object.keys(p.deleted)) { if (p.deleted[k]) deleted[k] = true; }
    }
    if (p.subChecked && typeof p.subChecked === 'object') {
      for (const k of Object.keys(p.subChecked)) { if (p.subChecked[k]) subChecked[k] = true; }
    }
    const undoStack = Array.isArray(p.undoStack)
      ? p.undoStack.filter((u) => u && (u.action === 'delete_stage' ? Array.isArray(u.items) : !!u.id)).slice(-40)
      : [];
    const mergedCalc = p.calc && typeof p.calc === 'object' ? { ...defaultKaihuangCalc(), ...p.calc } : defaultKaihuangCalc();
    if (p.calc && !p.calc.useContribShop && Number(p.calc.contribPts) === 14000) {
      mergedCalc.contribPts = 16000;
    }
    return {
      boughtOrder: p.boughtOrder !== false,
      checked,
      deleted,
      subChecked,
      undoStack,
      calc: mergedCalc,
      landPlan: p.landPlan && typeof p.landPlan === 'object'
        ? {
            ...defaultKaihuangLandPlan(),
            ...p.landPlan,
            minLv: normalizeLandMinLv(p.landPlan.minLv),
          }
        : defaultKaihuangLandPlan(),
      updatedAt: Number(p.updatedAt) || 0,
    };
  }

  function adoptRemoteKaihuang(remoteLedger) {
    if (!remoteLedger || !remoteLedger.kaihuang || typeof remoteLedger.kaihuang !== 'object') return;
    const remoteTs = Number(remoteLedger.kaihuang.updatedAt) || 0;
    const cur = loadKaihuangState();
    if (remoteTs > (Number(cur.updatedAt) || 0)) {
      kaihuangState = normalizeKaihuangRaw(remoteLedger.kaihuang);
      try {
        localStorage.setItem(KAIHUANG_STORAGE_KEY, JSON.stringify(kaihuangState));
      } catch {}
      dirtyTabs.guide = true;
    }
  }

  function loadKaihuangState() {
    if (kaihuangState) return kaihuangState;
    let localObj = null;
    try {
      const raw = localStorage.getItem(KAIHUANG_STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') localObj = normalizeKaihuangRaw(p);
      }
    } catch {}
    let remoteObj = null;
    try {
      if (ledger && ledger.kaihuang && typeof ledger.kaihuang === 'object') {
        remoteObj = normalizeKaihuangRaw(ledger.kaihuang);
      }
    } catch {}
    if (remoteObj && (!localObj || remoteObj.updatedAt > localObj.updatedAt)) {
      kaihuangState = remoteObj;
      try { localStorage.setItem(KAIHUANG_STORAGE_KEY, JSON.stringify(kaihuangState)); } catch {}
      return kaihuangState;
    }
    kaihuangState = localObj || defaultKaihuangState();
    return kaihuangState;
  }

  function saveKaihuangState() {
    const ks = loadKaihuangState();
    ks.updatedAt = Date.now();
    try {
      localStorage.setItem(KAIHUANG_STORAGE_KEY, JSON.stringify(ks));
    } catch {}
    try {
      if (ledger && typeof ledger === 'object') {
        ledger.kaihuang = {
          boughtOrder: ks.boughtOrder,
          checked: { ...ks.checked },
          deleted: { ...ks.deleted },
          subChecked: { ...(ks.subChecked || {}) },
          calc: { ...ks.calc },
          landPlan: { ...ks.landPlan, minLv: { ...(ks.landPlan && ks.landPlan.minLv) } },
          updatedAt: ks.updatedAt,
        };
        persistLedger();
        if (typeof isSyncConfigured === 'function' && isSyncConfigured() && syncCfg && syncCfg.autoSync) {
          scheduleSyncPush();
        }
      }
    } catch {}
  }

  function khToggleSub(stepId, idx) {
    const ks = loadKaihuangState();
    if (!ks.subChecked) ks.subChecked = {};
    const key = `${stepId}:${idx}`;
    if (ks.subChecked[key]) delete ks.subChecked[key];
    else ks.subChecked[key] = true;
    const step = KAIHUANG_STEPS.find((x) => x.id === stepId);
    if (step && Array.isArray(step.subs) && step.subs.length > 0 && !ks.checked[stepId]) {
      const allDone = step.subs.every((_, i) => !!ks.subChecked[`${stepId}:${i}`]);
      if (allDone) {
        ks.checked[stepId] = true;
        ks.undoStack.push({ action: 'check', id: stepId, prev: false });
        if (ks.undoStack.length > 40) ks.undoStack.shift();
        showToast('当前任务全部勾完，已进入下一步');
      }
    }
    saveKaihuangState();
    renderGuideTab();
  }

  function khToggleCheck(id) {
    const ks = loadKaihuangState();
    const prev = !!ks.checked[id];
    const next = !prev;
    if (next) ks.checked[id] = true;
    else delete ks.checked[id];
    ks.undoStack.push({ action: next ? 'check' : 'uncheck', id, prev });
    if (ks.undoStack.length > 40) ks.undoStack.shift();
    saveKaihuangState();
    renderGuideTab();
  }

  function khDeleteItem(id) {
    const ks = loadKaihuangState();
    if (ks.deleted[id]) return;
    const prevChecked = !!ks.checked[id];
    ks.deleted[id] = true;
    ks.checked[id] = true;
    ks.undoStack.push({ action: 'delete', id, prevChecked });
    if (ks.undoStack.length > 40) ks.undoStack.shift();
    saveKaihuangState();
    renderGuideTab();
    showToast('已划掉并自动标为完成，可点顶部「撤销」恢复');
  }

  function khDeleteStage(stageId) {
    const ks = loadKaihuangState();
    const targets = KAIHUANG_STEPS.filter((it) => it.stage === stageId && !ks.deleted[it.id]);
    if (!targets.length) return;
    const items = targets.map((it) => ({ id: it.id, prevChecked: !!ks.checked[it.id] }));
    for (const it of targets) {
      ks.deleted[it.id] = true;
      ks.checked[it.id] = true;
    }
    ks.undoStack.push({ action: 'delete_stage', stageId, items });
    if (ks.undoStack.length > 40) ks.undoStack.shift();
    saveKaihuangState();
    renderGuideTab();
    showToast(`已划掉整个阶段（${targets.length}项）并标为完成，可点「撤销」恢复`);
  }

  function khUndo() {
    const ks = loadKaihuangState();
    const last = ks.undoStack.pop();
    if (!last) return;
    if (last.action === 'delete_stage' && Array.isArray(last.items)) {
      for (const it of last.items) {
        delete ks.deleted[it.id];
        if (it.prevChecked) ks.checked[it.id] = true;
        else delete ks.checked[it.id];
      }
      showToast(`已恢复整个阶段（${last.items.length}项）`);
    } else if (last.action === 'delete') {
      delete ks.deleted[last.id];
      if (last.prevChecked) ks.checked[last.id] = true;
      else delete ks.checked[last.id];
      showToast('已恢复删去的条目');
    } else if (last.action === 'check' || last.action === 'uncheck') {
      if (last.prev) ks.checked[last.id] = true;
      else delete ks.checked[last.id];
      showToast(last.prev ? '已撤销取消打勾' : '已撤销打勾');
    }
    saveKaihuangState();
    renderGuideTab();
  }

  function bindSwipeDelete(wrapEl, fgEl, itemId) {
    let startX = null;
    let startY = null;
    let curDx = 0;
    let isHorizontal = false;
    let moved = false;

    const resetPos = () => {
      fgEl.classList.remove('is-dragging');
      fgEl.style.transform = 'translateX(0px)';
    };

    const onStart = (x, y) => {
      startX = x;
      startY = y;
      curDx = 0;
      isHorizontal = false;
      moved = false;
      fgEl.classList.add('is-dragging');
    };

    const onMove = (x, y, ev) => {
      if (startX == null) return;
      const dx = x - startX;
      const dy = y - startY;
      if (!isHorizontal) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          startX = null;
          resetPos();
          return;
        }
        if (dx > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          isHorizontal = true;
        } else if (dx < -8) {
          startX = null;
          resetPos();
          return;
        }
      }
      if (isHorizontal) {
        moved = true;
        curDx = Math.max(0, Math.min(220, dx));
        fgEl.style.transform = `translateX(${curDx}px)`;
        if (ev && ev.cancelable) ev.preventDefault();
      }
    };

    const onEnd = () => {
      if (startX == null) return;
      const finalDx = curDx;
      startX = null;
      if (isHorizontal && finalDx >= 76) {
        fgEl.classList.remove('is-dragging');
        fgEl.style.transform = 'translateX(105%)';
        wrapEl.style.maxHeight = `${wrapEl.offsetHeight || 96}px`;
        requestAnimationFrame(() => wrapEl.classList.add('is-removing'));
        setTimeout(() => khDeleteItem(itemId), 190);
      } else {
        resetPos();
      }
    };

    // Touch events (mobile)
    fgEl.addEventListener('touchstart', (e) => {
      if (!e.touches || !e.touches[0]) return;
      onStart(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    fgEl.addEventListener('touchmove', (e) => {
      if (!e.touches || !e.touches[0]) return;
      onMove(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });
    fgEl.addEventListener('touchend', onEnd);
    fgEl.addEventListener('touchcancel', () => { startX = null; resetPos(); });

    // Mouse events (desktop preview)
    fgEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      onStart(e.clientX, e.clientY);
      const mm = (ev) => onMove(ev.clientX, ev.clientY, ev);
      const mu = () => {
        window.removeEventListener('mousemove', mm);
        window.removeEventListener('mouseup', mu);
        onEnd();
      };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    });

    fgEl.addEventListener('click', (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
        return;
      }
      if (e.target && e.target.closest('.kh-sub-list')) return;
      if (e.target && e.target.closest('.kh-check')) {
        e.stopPropagation();
        khToggleCheck(itemId);
        return;
      }
      const step = KAIHUANG_STEPS.find((x) => x.id === itemId);
      if (step && Array.isArray(step.subs) && step.subs.length) {
        if (guideExpandedSteps.has(itemId)) guideExpandedSteps.delete(itemId);
        else guideExpandedSteps.add(itemId);
        renderGuideTab();
      } else {
        khToggleCheck(itemId);
      }
    });
  }

  function fmtDurationMin(mins) {
    if (!Number.isFinite(mins)) return '∞（请填时产）';
    if (mins <= 0) return '现在即可升级';
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    const parts = [];
    if (d > 0) parts.push(`${d}天`);
    if (h > 0) parts.push(`${h}小时`);
    if (m > 0 || !parts.length) parts.push(`${m}分`);
    return parts.join('');
  }

  function fmtWan(n) {
    const v = n / 10000;
    return v >= 100 ? v.toFixed(1).replace(/\.0$/, '') + '万' : v.toFixed(2).replace(/\.?0+$/, '') + '万';
  }

  function openGuideMoreModal(ks, deletedCount) {
    openModal('开荒清单管理', `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${deletedCount > 0 ? `<button type="button" class="btn btn-primary btn-full" id="mKhRestoreAll">恢复已划掉条目（${deletedCount}项）</button>` : '<div class="hint-text" style="margin:0;">当前没有已划掉的条目。</div>'}
        <div style="font-size:12px;color:var(--muted);line-height:1.5;margin-top:4px;">重置将清空所有打勾与划掉记录，恢复为完整的 ${KAIHUANG_STEPS.length} 条开荒步骤（不影响抽卡台账数据）。</div>
        <button type="button" class="btn btn-danger-outline btn-full" id="mKhDoReset">重置开荒清单</button>
      </div>
    `, (body) => {
      const rBtn = body.querySelector('#mKhRestoreAll');
      if (rBtn) {
        rBtn.onclick = () => {
          ks.deleted = {};
          saveKaihuangState();
          closeModal();
          renderGuideTab();
          showToast('已恢复全部划掉条目');
        };
      }
      body.querySelector('#mKhDoReset').onclick = () => {
        const keepOrder = ks.boughtOrder;
        kaihuangState = defaultKaihuangState();
        kaihuangState.boughtOrder = keepOrder;
        saveKaihuangState();
        closeModal();
        renderGuideTab();
        showToast('开荒清单已重置');
      };
    });
  }

  function renderGuideTab() {
    const ks = loadKaihuangState();
    if (!ks.calc) ks.calc = defaultKaihuangCalc();
    if (!ks.landPlan) ks.landPlan = defaultKaihuangLandPlan();
    ks.landPlan.minLv = normalizeLandMinLv(ks.landPlan.minLv);
    const headerEl = document.getElementById('guideHeaderCard');
    const listEl = document.getElementById('guideList');
    if (!headerEl || !listEl) return;

    const activeSteps = KAIHUANG_STEPS.filter((it) => !ks.deleted[it.id]);
    const totalCount = KAIHUANG_STEPS.length;
    const doneCount = KAIHUANG_STEPS.filter((it) => ks.checked[it.id] || ks.deleted[it.id]).length;
    const deletedCount = totalCount - activeSteps.length;
    const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
    const curIdx = KAIHUANG_STEPS.findIndex((it) => !ks.deleted[it.id] && !ks.checked[it.id]);
    const currentStep = curIdx >= 0 ? KAIHUANG_STEPS[curIdx] : null;
    const nextStep = curIdx >= 0
      ? KAIHUANG_STEPS.slice(curIdx + 1).find((it) => !ks.deleted[it.id] && !ks.checked[it.id]) || null
      : null;
    const currentDetail = currentStep
      ? (currentStep.detailPaid ? (ks.boughtOrder ? currentStep.detailPaid : currentStep.detailFree) : currentStep.detail)
      : '';
    const bOpts = S10_BUILD_COSTS.map((b) => `<option value="${b.bt}" ${Number(ks.calc.bt) === b.bt ? 'selected' : ''}>${escHtml(b.name)}(1-${b.maxLv})</option>`).join('');

    headerEl.innerHTML = `
      <div class="kh-team-card">
        <div class="kh-head-row">
          <span class="kh-title">S10-11 开荒</span>
          <div class="kh-tuntian-switch" role="group" aria-label="屯田令开关">
            <button type="button" class="kh-tt-btn ${ks.boughtOrder ? 'active' : ''}" id="btnKhPaid">已购屯田令</button>
            <button type="button" class="kh-tt-btn ${!ks.boughtOrder ? 'active' : ''}" id="btnKhFree">免费</button>
          </div>
        </div>
        <div class="kh-toolbar">
          <div class="kh-progress-bar" style="flex:1;min-width:0;">
            <span style="flex-shrink:0;font-variant-numeric:tabular-nums;"><strong style="color:var(--gold);">${doneCount}</strong>/${totalCount}（${pct}%）</span>
            <div class="progress-track" style="flex:1;margin:0;"><div class="progress-fill fill-gold" style="width:${pct}%"></div></div>
          </div>
          <div class="kh-toolbar-btns">
            <button type="button" class="mini-btn" id="btnKhUndo" ${ks.undoStack.length ? '' : 'disabled'}>↶ 撤销</button>
            <button type="button" class="mini-btn" id="btnKhMore">更多</button>
          </div>
        </div>
        ${currentStep ? `
          <div class="kh-current-card">
            <div class="kh-current-top">
              <div class="kh-current-meta">
                <span class="kh-current-tag">📌 当前任务</span>
                <span class="kh-lv">${escHtml(currentStep.lv)}</span>
              </div>
              <div class="kh-current-btns">
                <button type="button" class="mini-btn" id="btnKhCurDone">✓ 完成</button>
                <button type="button" class="mini-btn" id="btnKhCurSkip">划掉</button>
              </div>
            </div>
            <div class="kh-current-title">${escHtml(currentStep.title)}</div>
            ${currentDetail ? `<div class="kh-current-detail">${escHtml(currentDetail)}</div>` : ''}
            ${Array.isArray(currentStep.subs) && currentStep.subs.length ? `
              <div class="kh-sub-list">
                ${currentStep.subs.map((sub, i) => {
                  const sk = `${currentStep.id}:${i}`;
                  const sd = !!(ks.subChecked && ks.subChecked[sk]);
                  return `<label class="kh-sub-item ${sd ? 'is-sub-done' : ''}"><input type="checkbox" data-substep="${currentStep.id}" data-subidx="${i}" ${sd ? 'checked' : ''} /><span>${escHtml(sub)}</span></label>`;
                }).join('')}
              </div>
            ` : ''}
            ${nextStep ? `<div class="kh-next-preview">下一步：${escHtml(nextStep.lv)} · ${escHtml(nextStep.title)}</div>` : ''}
          </div>
        ` : `<div class="kh-current-card kh-current-done">🎉 全部开荒任务已完成！</div>`}
        <div class="kh-tool-tabs" role="tablist" aria-label="开荒工具">
          <button type="button" class="kh-tool-tab ${guideActiveTool === 'team' ? 'is-active' : ''}" data-khtool="team">阵容速查</button>
          <button type="button" class="kh-tool-tab ${guideActiveTool === 'calc' ? 'is-active' : ''}" data-khtool="calc">⏱ 升本计时</button>
          <button type="button" class="kh-tool-tab ${guideActiveTool === 'land' ? 'is-active' : ''}" data-khtool="land">🗺 打地规划</button>
        </div>
        ${guideActiveTool === 'team' ? `
          <div class="kh-team-box">
            <div><strong>1队</strong>：诸葛亮 + 姜维(主1) + 庞统(主2) · 13级地后可转贾诩/司马懿</div>
            <div><strong>2队</strong>：马超/典韦/曹操(主2副1) · 天赋：伐异·埋伏·兵势·守卫</div>
            <div><strong>科技</strong>：一阶木+石(6章起挂)，二/三阶木+石+铜，收尾点一阶辅助</div>
            <div><strong>贡献商店</strong>：周六先换石30万+木30万+铜冲本，周日再买2个聚义令(5600)</div>
            <div class="kh-jw-strip">
              <span class="kh-jw-pill">10-11地 ≥181武</span>
              <span class="kh-jw-pill">12地 ≥191武</span>
              <span class="kh-jw-pill">13地 ≥201武</span>
              <span class="kh-jw-pill">14地 ≥208武</span>
              <span class="kh-jw-pill">首日14:00起产</span>
              <span class="kh-jw-pill">6章解扫荡</span>
              <span class="kh-jw-pill">5章放地省令</span>
            </div>
          </div>
        ` : ''}
        ${guideActiveTool === 'calc' ? `
          <div class="kh-calc-panel" id="khCalcPanel">
            <div class="kh-calc-presets">
              <button type="button" class="mini-btn" data-khpre="1,8,9">8→9本</button>
              <button type="button" class="mini-btn" data-khpre="1,11,12">11→12本</button>
              <button type="button" class="mini-btn" data-khpre="1,14,15">14→15本</button>
              <button type="button" class="mini-btn" data-khpre="1,17,18">17→18本</button>
              <button type="button" class="mini-btn" data-khpre="3,4,5">研学馆4→5</button>
            </div>
            <div class="kh-calc-grid">
              <label><span>目标建筑</span><select id="khCBt">${bOpts}</select></label>
              <label><span>当前→目标级</span><div class="kh-pair"><input type="number" id="khCFrom" min="0" max="17" value="${ks.calc.fromLv}" /><span>→</span><input type="number" id="khCTo" min="1" max="18" value="${ks.calc.toLv}" /></div></label>
              <label><span>当前木材(万)</span><input type="number" step="0.1" id="khCW" value="${ks.calc.curW}" /></label>
              <label><span>当前石料(万)</span><input type="number" step="0.1" id="khCM" value="${ks.calc.curM}" /></label>
              <label><span>木时产(万/h)</span><input type="number" step="0.1" id="khCRW" value="${ks.calc.rateW}" /></label>
              <label><span>石时产(万/h)</span><input type="number" step="0.1" id="khCRM" value="${ks.calc.rateM}" /></label>
              <label><span>自选资源箱(个)</span><input type="number" min="0" id="khCChoice" value="${ks.calc.choiceBoxes}" /></label>
              <label><span>单箱额度(万)</span><input type="number" step="0.5" min="0" id="khCBoxSz" value="${ks.calc.boxSize}" /></label>
              <label><span>专用木箱(个)</span><input type="number" min="0" id="khCWBox" value="${ks.calc.woodBoxes}" /></label>
              <label><span>专用石箱(个)</span><input type="number" min="0" id="khCMBox" value="${ks.calc.metalBoxes}" /></label>
            </div>
            <label class="kh-calc-chk"><input type="checkbox" id="khC14" ${ks.calc.day1Before14 ? 'checked' : ''} /><span>首日未到 14:00（叠加距今日 14:00 起产等待）</span></label>
            <div class="kh-shop-box">
              <label class="kh-calc-chk"><input type="checkbox" id="khCShop" ${ks.calc.useContribShop ? 'checked' : ''} /><span>计入周六同盟贡献商店（420贡献/3万，木/石各限30万）</span></label>
              <div class="kh-shop-row" id="khCShopRow" style="${ks.calc.useContribShop ? '' : 'display:none;'}">
                <label><span>可用贡献(2天)</span><input type="number" step="100" min="0" id="khCContrib" value="${ks.calc.contribPts}" /></label>
                <label class="kh-calc-chk" style="margin-top:14px;"><input type="checkbox" id="khCOrders" ${ks.calc.buyTwoOrders ? 'checked' : ''} /><span>含周日买2个聚义令(-5600)</span></label>
              </div>
            </div>
            <div class="kh-calc-res" id="khCalcResult"></div>
          </div>
        ` : ''}
        ${guideActiveTool === 'land' ? `
          <div class="kh-land-panel" id="khLandPanel">
            <div class="kh-land-top">
              <div class="kh-pair" style="font-size:11px;color:var(--muted);">
                <span>Lv</span><input type="number" id="khLStart" min="1" max="49" value="${ks.landPlan.startLv}" style="width:44px;" />
                <span>→</span><input type="number" id="khLTarget" min="2" max="50" value="${ks.landPlan.targetLv}" style="width:44px;" />
              </div>
              <label class="kh-calc-chk"><input type="checkbox" id="khLCross" ${ks.landPlan.crossLevelEnabled !== false ? 'checked' : ''} /><span>跨级打地</span></label>
              <div class="kh-pair" style="font-size:10.5px;color:var(--muted);">
                <span>解锁</span><input type="number" id="khLUnlock" min="1" max="50" value="${ks.landPlan.crossLevelUnlockLv}" style="width:40px;" /><span>级</span>
              </div>
              <button type="button" class="mini-btn" id="btnKhLReset">恢复S10-11</button>
            </div>
            <div class="hint-text" style="margin:0;font-size:10.5px;">输入各级地所需最低武将等级（<strong>0=跳过</strong>），修改即自动重算路线并保存：</div>
            <div class="kh-land-grid">
              ${Array.from({ length: 15 }, (_, i) => i + 1).map((lv) => `
                <label class="kh-land-cell">
                  <span>${lv}级地<em class="kh-dim">(${S10_GROUND_EXP[lv].zone[0]})</em></span>
                  <input type="number" min="0" max="50" data-landlv="${lv}" value="${ks.landPlan.minLv[lv]}" placeholder="跳过" />
                </label>
              `).join('')}
            </div>
            <div class="kh-land-res" id="khLandResult"></div>
          </div>
        ` : ''}
      </div>`;

    headerEl.querySelector('#btnKhPaid').onclick = () => { ks.boughtOrder = true; saveKaihuangState(); renderGuideTab(); };
    headerEl.querySelector('#btnKhFree').onclick = () => { ks.boughtOrder = false; saveKaihuangState(); renderGuideTab(); };
    headerEl.querySelectorAll('[data-khtool]').forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.khtool;
        guideActiveTool = guideActiveTool === key ? null : key;
        renderGuideTab();
      };
    });
    headerEl.querySelector('#btnKhUndo').onclick = khUndo;
    headerEl.querySelector('#btnKhMore').onclick = () => openGuideMoreModal(ks, deletedCount);
    const curDoneBtn = headerEl.querySelector('#btnKhCurDone');
    if (curDoneBtn && currentStep) curDoneBtn.onclick = () => khToggleCheck(currentStep.id);
    const curSkipBtn = headerEl.querySelector('#btnKhCurSkip');
    if (curSkipBtn && currentStep) curSkipBtn.onclick = () => khDeleteItem(currentStep.id);
    headerEl.querySelectorAll('[data-substep]').forEach((cb) => {
      cb.onchange = () => khToggleSub(cb.dataset.substep, Number(cb.dataset.subidx));
    });

    if (guideActiveTool === 'calc') {
      const resEl = headerEl.querySelector('#khCalcResult');
      const shopRowEl = headerEl.querySelector('#khCShopRow');
      const updateCalc = () => {
        const useShop = !!headerEl.querySelector('#khCShop').checked;
        if (shopRowEl) shopRowEl.style.display = useShop ? '' : 'none';
        ks.calc = {
          bt: Number(headerEl.querySelector('#khCBt').value) || 1,
          fromLv: Number(headerEl.querySelector('#khCFrom').value) || 0,
          toLv: Number(headerEl.querySelector('#khCTo').value) || 1,
          curW: Number(headerEl.querySelector('#khCW').value) || 0,
          curM: Number(headerEl.querySelector('#khCM').value) || 0,
          rateW: Number(headerEl.querySelector('#khCRW').value) || 0,
          rateM: Number(headerEl.querySelector('#khCRM').value) || 0,
          choiceBoxes: Number(headerEl.querySelector('#khCChoice').value) || 0,
          boxSize: Number(headerEl.querySelector('#khCBoxSz').value) || 0,
          woodBoxes: Number(headerEl.querySelector('#khCWBox').value) || 0,
          metalBoxes: Number(headerEl.querySelector('#khCMBox').value) || 0,
          day1Before14: !!headerEl.querySelector('#khC14').checked,
          useContribShop: useShop,
          contribPts: Number(headerEl.querySelector('#khCContrib').value) || 0,
          buyTwoOrders: !!headerEl.querySelector('#khCOrders').checked,
        };
        saveKaihuangState();
        const r = calcBuildUpgradePlan(ks.calc);
        const whNote = (r.minWoodWh > 1 || r.minMetalWh > 1)
          ? `<div class="kh-dim" style="margin-top:3px;">📦 防卡仓要求：木料仓 ≥ <strong>${r.minWoodWh}级</strong> · 石料库 ≥ <strong>${r.minMetalWh}级</strong></div>`
          : '';
        const shopLeftNote = r.contribLeft >= 420
          ? `；结余 ${r.contribLeft} 贡献（可补铜币/粮草 ${Math.floor(r.contribLeft / 420)}份 或 2小时研究加速 ${Math.floor(r.contribLeft / 560)}个${!r.buyTwoOrders ? '，周日留5600买2令' : ''}）`
          : `（结余 ${r.contribLeft} 贡献）`;
        const shopNote = r.useContribShop
          ? `<div>贡献商店兑换：木材 <strong>${r.shopW}</strong>份(${r.shopW * 3}万) + 石料 <strong>${r.shopM}</strong>份(${r.shopM * 3}万)${r.buyTwoOrders ? ' + 周日聚义令×2(5600)' : ''}${shopLeftNote}</div>`
          : '';
        const boxNote = (r.bestWBox > 0 || r.bestMBox > 0 || r.leftoverChoice > 0)
          ? `<div>自选箱最优分配：开木 <strong>${r.bestWBox}</strong> 个 + 开石 <strong>${r.bestMBox}</strong> 个${r.leftoverChoice > 0 ? `（结余 ${r.leftoverChoice} 个）` : ''}</div>`
          : '';
        const d14Note = r.wait14Min > 0 ? `（含距14:00起产等待 ${fmtDurationMin(r.wait14Min)}）` : '';
        resEl.innerHTML = `
          <div><strong>${escHtml(r.name)} ${r.fromLv}→${r.toLv}</strong> 需木 <strong>${fmtWan(r.totalW)}</strong> · 石 <strong>${fmtWan(r.totalM)}</strong> <span class="kh-dim">（仅计木/石主瓶颈）</span></div>
          ${shopNote}
          ${boxNote}
          <div>补齐后仍缺：木 <strong>${fmtWan(r.remW)}</strong> · 石 <strong>${fmtWan(r.remM)}</strong></div>
          <div style="margin-top:3px;">预计升级等待：<strong style="color:var(--gold);font-size:13px;">${fmtDurationMin(r.totalWaitMin)}</strong> ${d14Note}</div>
          ${whNote}`;
      };
      ['#khCBt', '#khCFrom', '#khCTo', '#khCW', '#khCM', '#khCRW', '#khCRM', '#khCChoice', '#khCBoxSz', '#khCWBox', '#khCMBox', '#khC14', '#khCShop', '#khCContrib', '#khCOrders'].forEach((sel) => {
        const el = headerEl.querySelector(sel);
        if (el) { el.oninput = updateCalc; el.onchange = updateCalc; }
      });
      headerEl.querySelectorAll('[data-khpre]').forEach((btn) => {
        btn.onclick = () => {
          const [bt, f, t] = btn.dataset.khpre.split(',').map(Number);
          headerEl.querySelector('#khCBt').value = String(bt);
          headerEl.querySelector('#khCFrom').value = String(f);
          headerEl.querySelector('#khCTo').value = String(t);
          updateCalc();
        };
      });
      updateCalc();
    }

    if (guideActiveTool === 'land') {
      const landResEl = headerEl.querySelector('#khLandResult');
      const updateLand = () => {
        const minLv = {};
        headerEl.querySelectorAll('[data-landlv]').forEach((inp) => {
          const lv = Number(inp.dataset.landlv);
          const v = inp.value === '' ? 0 : Number(inp.value);
          minLv[lv] = Number.isFinite(v) ? Math.max(0, Math.min(50, Math.floor(v))) : 0;
        });
        ks.landPlan = {
          startLv: Math.max(1, Math.min(49, Number(headerEl.querySelector('#khLStart').value) || 1)),
          targetLv: Math.max(2, Math.min(50, Number(headerEl.querySelector('#khLTarget').value) || 42)),
          crossLevelEnabled: !!headerEl.querySelector('#khLCross').checked,
          crossLevelUnlockLv: Math.max(1, Math.min(50, Number(headerEl.querySelector('#khLUnlock').value) || 3)),
          minLv: normalizeLandMinLv(minLv),
        };
        saveKaihuangState();
        const plan = planLandLevelingRoute(ks.landPlan.minLv, ks.landPlan);
        const rowsHtml = plan.steps.map((s) => `
          <div class="kh-land-row">
            <div class="kh-land-main">
              <strong>Lv${s.fromLv}→${s.toLv}</strong>
              <span class="kh-land-act">打 <strong style="color:var(--gold);">${s.tiles}</strong> 块 <strong>${s.landLv}级地</strong>(${s.zone})</span>
              <span class="kh-dim">${s.energy}体</span>
            </div>
            <div class="kh-land-sub">
              <span>+${s.expPerTile}经验 · 外城+${s.power}势/块 · ${s.sweepHint}</span>
              ${s.overExpLimit ? `<span class="kh-warn-badge">超衰减线&gt;${s.expLimit}</span>` : ''}
            </div>
          </div>`).join('');
        landResEl.innerHTML = `
          <div class="kh-land-sum">
            总计打 <strong>${plan.totalTiles}</strong> 块地 · 耗 <strong style="color:var(--gold);">${plan.totalEnergy}</strong> 体力
            <span class="kh-dim">（${plan.crossLevelEnabled ? `跨级@${plan.crossLevelUnlockLv}级起` : '逐级推进'}）</span>
          </div>
          ${rowsHtml || '<div class="kh-dim">当前起始等级已达目标等级。</div>'}`;
      };
      ['#khLStart', '#khLTarget', '#khLCross', '#khLUnlock'].forEach((sel) => {
        const el = headerEl.querySelector(sel);
        if (el) { el.oninput = updateLand; el.onchange = updateLand; }
      });
      headerEl.querySelectorAll('[data-landlv]').forEach((el) => {
        el.oninput = updateLand;
        el.onchange = updateLand;
      });
      const rstLand = headerEl.querySelector('#btnKhLReset');
      if (rstLand) {
        rstLand.onclick = () => {
          ks.landPlan = defaultKaihuangLandPlan();
          saveKaihuangState();
          renderGuideTab();
          showToast('已恢复 S10-11 默认打地门槛');
        };
      }
      updateLand();
    }

    document.querySelectorAll('#guideFilterBar .chip[data-gcat]').forEach((c) => {
      c.classList.toggle('active', c.dataset.gcat === guideFilterCat);
      c.onclick = () => { guideFilterCat = c.dataset.gcat; renderGuideTab(); };
    });
    const hideDoneBtn = document.getElementById('btnKhHideDone');
    if (hideDoneBtn) {
      hideDoneBtn.classList.toggle('active', guideHideDone);
      hideDoneBtn.onclick = () => { guideHideDone = !guideHideDone; renderGuideTab(); };
    }

    const catLabelMap = { land: '打地/扩建', sweep: '扫荡', build: '建筑', tuntian: '屯田', tech: '科技/主线' };
    const filtered = activeSteps.filter((it) => {
      if (guideFilterCat !== 'ALL' && it.cat !== guideFilterCat) return false;
      if (guideHideDone && ks.checked[it.id]) return false;
      return true;
    });
    if (!filtered.length) {
      listEl.innerHTML = `<div class="kh-empty">${guideHideDone ? '当前筛选下的待办已全部完成！' : '当前筛选下暂无待办条目，可切换筛选或点右上「更多」恢复。'}</div>`;
      return;
    }

    let html = '';
    for (const st of KAIHUANG_STAGES) {
      const stageItems = filtered.filter((it) => it.stage === st.id);
      if (!stageItems.length) continue;
      const stageDone = stageItems.filter((it) => ks.checked[it.id]).length;
      const allStageDone = stageDone === stageItems.length;
      const isCollapsed = (st.id in guideStageToggle) ? guideStageToggle[st.id] : allStageDone;
      html += `<div class="kh-stage-head ${allStageDone ? 'is-stage-done' : ''}">
        <button type="button" class="kh-stage-toggle" data-togstage="${st.id}">
          <span class="kh-stage-arrow">${isCollapsed ? '▸' : '▾'}</span>
          <span>${allStageDone ? '✓ ' : ''}${escHtml(st.title)}</span>
        </button>
        <div class="kh-stage-right">
          <span class="kh-stage-count">${stageDone}/${stageItems.length}</span>
          ${!allStageDone ? `<button type="button" class="mini-btn kh-stage-del" data-delstage="${st.id}">划掉本阶段</button>` : ''}
        </div>
      </div>`;
      if (isCollapsed) continue;
      for (const it of stageItems) {
        const done = !!ks.checked[it.id];
        const detail = it.cat === 'tuntian' ? (ks.boughtOrder ? it.detailPaid : it.detailFree) : it.detail;
        const hasSubs = Array.isArray(it.subs) && it.subs.length > 0;
        const subDoneCount = hasSubs ? it.subs.filter((_, i) => !!(ks.subChecked && ks.subChecked[`${it.id}:${i}`])).length : 0;
        const isExpanded = hasSubs && guideExpandedSteps.has(it.id);
        html += `<div class="kh-item-wrap" data-khwrap="${it.id}">
          <div class="kh-item-bg">✓ 划掉完成</div>
          <div class="kh-item-fg ${done ? 'is-done' : ''}" data-khfg="${it.id}">
            <button type="button" class="kh-check" aria-label="切换完成">${done ? '✓' : ''}</button>
            <div class="kh-item-body">
              <div class="kh-item-top">
                <span class="kh-lv">${escHtml(it.lv)}</span>
                <span class="kh-tag ${it.cat}">${catLabelMap[it.cat] || ''}</span>
                <span class="kh-item-title">${escHtml(it.title)}</span>
                ${hasSubs ? `<span class="kh-sub-badge">${subDoneCount}/${it.subs.length} ${isExpanded ? '▾' : '▸'}</span>` : ''}
              </div>
              ${detail ? `<div class="kh-item-detail">${escHtml(detail)}</div>` : ''}
              ${isExpanded ? `
                <div class="kh-sub-list kh-item-sublist">
                  ${it.subs.map((sub, i) => {
                    const sk = `${it.id}:${i}`;
                    const sd = !!(ks.subChecked && ks.subChecked[sk]);
                    return `<label class="kh-sub-item ${sd ? 'is-sub-done' : ''}"><input type="checkbox" data-listsubstep="${it.id}" data-listsubidx="${i}" ${sd ? 'checked' : ''} /><span>${escHtml(sub)}</span></label>`;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        </div>`;
      }
    }
    listEl.innerHTML = html;

    listEl.querySelectorAll('.kh-item-wrap').forEach((wrapEl) => {
      const fgEl = wrapEl.querySelector('.kh-item-fg');
      if (fgEl) bindSwipeDelete(wrapEl, fgEl, wrapEl.dataset.khwrap);
    });
    listEl.querySelectorAll('[data-listsubstep]').forEach((cb) => {
      cb.onchange = () => khToggleSub(cb.dataset.listsubstep, Number(cb.dataset.listsubidx));
    });
    listEl.querySelectorAll('[data-togstage]').forEach((btn) => {
      btn.onclick = () => {
        const sid = btn.dataset.togstage;
        const stageItems = filtered.filter((it) => it.stage === sid);
        const allDone = stageItems.length > 0 && stageItems.every((it) => ks.checked[it.id]);
        const curCollapsed = (sid in guideStageToggle) ? guideStageToggle[sid] : allDone;
        guideStageToggle[sid] = !curCollapsed;
        renderGuideTab();
      };
    });
    listEl.querySelectorAll('[data-delstage]').forEach((btn) => {
      btn.onclick = () => khDeleteStage(btn.dataset.delstage);
    });
  }

  function renderHistoryTab() {
    const s = currentState;
    const maxV = Math.max(1, ...s.last7Days.map((d) => d.count));
    document.getElementById('chart7dCard').innerHTML = `
      <div class="card-title"><span>近 7 天大卡池抽数</span><span style="font-size:11px;color:var(--muted)">合计 ${s.last7Sum} · 日均 ${s.avg7.toFixed(1)}</span></div>
      <div class="bar-chart">
        ${s.last7Days.map((d) => `
          <div class="bar-col">
            <span class="bar-val">${d.count}</span>
            <div class="bar-rect" style="height:${Math.max(4, Math.round((d.count / maxV) * 58))}px"></div>
            <span class="bar-lbl">${d.label.slice(3)}</span>
          </div>
        `).join('')}
      </div>`;

    document.querySelectorAll('#historyFilter .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.filter === activeHistFilter);
      c.onclick = () => { activeHistFilter = c.dataset.filter; renderHistoryTab(); };
    });

    const items = [];
    // New events first
    for (let i = ledger.events.length - 1; i >= 0; i--) {
      const ev = ledger.events[i];
      if (activeHistFilter === 'main' && ev.pool !== 'main') continue;
      if (activeHistFilter === 'drop' && ev.type !== 'drop') continue;
      if (activeHistFilter === 'other' && !['directed', 'wish', 'zhulu'].includes(ev.pool)) continue;
      if (activeHistFilter === 'resource' && !['shard', 'box_open', 'gold_adjust', 'currency_adjust', 'directed_set', 'hero_calibrate', 'box_adjust', 'zhulu_claim', 'wish_set'].includes(ev.type)) continue;
      items.push({ ev, live: true });
    }
    // Append historical baseline drops when showing all/main/drop
    if (['ALL', 'main', 'drop'].includes(activeHistFilter)) {
      const baseDrops = (ledger.baseSnapshot.historyDrops || []).slice().reverse();
      for (const bd of baseDrops) {
        items.push({ bd, live: false });
      }
    }

    document.getElementById('historyList').innerHTML = items.length ? items.map((it) => {
      if (it.live) {
        const ev = it.ev;
        return `<div class="hist-item">
          <div>
            <div class="hist-title">${escHtml(describeEventShort(ev))}</div>
            <div class="hist-meta">${escHtml(ev.at)}</div>
          </div>
          <button class="mini-btn" data-del="${escHtml(ev.id)}">删除</button>
        </div>`;
      }
      const bd = it.bd;
      return `<div class="hist-item">
        <div>
          <div class="hist-title">${bd.type === 'emperor' ? '⭐' : '◆'} ${escHtml(bd.hero)}${bd.part === 'body' ? '本体' : '兵书'} <span class="badge ${bd.type === 'emperor' ? 'badge-gold' : 'badge-muted'}">${escHtml(bd.interval)}抽</span></div>
          <div class="hist-meta">${escHtml(bd.at)} · ${escHtml(bd.note || '历史归档')}</div>
        </div>
        <span style="font-size:10px;color:var(--muted)">基线</span>
      </div>`;
    }).join('') : '<div class="hint-text" style="text-align:center;padding:20px;">暂无符合筛选的记录</div>';

    document.querySelectorAll('#historyList [data-del]').forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.del;
        const removed = deleteEventCascade(ledger, id);
        bumpLocalRev();
        persistLedger();
        render();
        showToast(removed > 1 ? `已级联删除 ${removed} 笔关联记录` : '已删除并重算');
      };
    });
  }

  function renderSettingsTab() {
    document.getElementById('inputGistId').value = syncCfg.gistId || '';
    document.getElementById('inputGistToken').value = syncCfg.token || '';
    document.getElementById('chkAutoSync').checked = !!syncCfg.autoSync;
    document.getElementById('exportHint').textContent = ledger.settings.lastExportAt ? `上次导出/回流：${ledger.settings.lastExportAt}` : '尚未导出过备份';
    document.getElementById('chkAutoFreeDraws').checked = !!(ledger.settings && ledger.settings.autoFreeDrawsEnabled !== false);
    document.getElementById('chkAutoGold').checked = !!ledger.settings.autoGoldEnabled;
    const chkJade = document.getElementById('chkAutoJade');
    if (chkJade) chkJade.checked = ledger.settings.autoJadeEnabled !== false;
    document.getElementById('inputStopGoldDate').value = ledger.settings.stopGoldFromDate || '';
    document.getElementById('inputSeasonName').value = ledger.baseSnapshot.seasonName || '';
    document.getElementById('inputSeasonStart').value = ledger.baseSnapshot.seasonStartDate || '';
    document.getElementById('inputWishInit').value = currentState.pools.wish.pity == null ? '' : currentState.pools.wish.pity;
    document.getElementById('versionText').textContent = `schema v${SCHEMA_VERSION} · rule v${RULE_VERSION} · app v${APP_VERSION}`;
    document.getElementById('btnResetInitial').style.display = window.__EMBEDDED_INITIAL_LEDGER__ ? 'inline-block' : 'none';
  }

  function openCurrencyModal() {
    const s = currentState;
    openModal('记录 / 校准 元宝与玉', `
      <div class="hint-text" style="margin-bottom:8px;">当前：元宝 <strong>${s.yuanbao}</strong> · 玉 <strong>${s.jade}</strong>（玉每天过0点自动+190）</div>
      <div class="pick-grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px;">
        <button type="button" class="pick-btn active" data-ckind="yuanbao">元宝</button>
        <button type="button" class="pick-btn" data-ckind="jade">玉</button>
      </div>
      <div class="pick-grid" style="grid-template-columns:1fr 1fr;margin-bottom:8px;">
        <button type="button" class="pick-btn active" data-cmode="delta">增减记录</button>
        <button type="button" class="pick-btn" data-cmode="set">直接设为当前值</button>
      </div>
      <input type="number" class="modal-input" id="mCurVal" placeholder="如 +240 或 -1800" />
      <input type="text" class="modal-input" id="mCurNote" placeholder="备注（可选，如 月卡/抽卡）" />
      <button type="button" class="btn btn-primary btn-full" id="mCurOk">确认记录</button>
    `, (body) => {
      let kind = 'yuanbao';
      let mode = 'delta';
      const valEl = body.querySelector('#mCurVal');
      const noteEl = body.querySelector('#mCurNote');
      const refreshPh = () => {
        valEl.placeholder = mode === 'delta'
          ? (kind === 'yuanbao' ? '增减元宝，如 +240 或 -1800' : '增减玉，如 +190 或 -6480')
          : (kind === 'yuanbao' ? `当前元宝总量（现为 ${s.yuanbao}）` : `当前玉总量（现为 ${s.jade}）`);
      };
      body.querySelectorAll('[data-ckind]').forEach((b) => {
        b.onclick = () => {
          kind = b.dataset.ckind;
          body.querySelectorAll('[data-ckind]').forEach((x) => x.classList.toggle('active', x.dataset.ckind === kind));
          refreshPh();
        };
      });
      body.querySelectorAll('[data-cmode]').forEach((b) => {
        b.onclick = () => {
          mode = b.dataset.cmode;
          body.querySelectorAll('[data-cmode]').forEach((x) => x.classList.toggle('active', x.dataset.cmode === mode));
          refreshPh();
        };
      });
      body.querySelector('#mCurOk').onclick = () => {
        const num = Number(valEl.value);
        if (!Number.isFinite(num) || valEl.value.trim() === '') {
          showToast('请输入有效数字');
          return;
        }
        const curVal = kind === 'yuanbao' ? s.yuanbao : s.jade;
        const delta = mode === 'set' ? Math.round(num) - curVal : Math.round(num);
        if (delta === 0) { closeModal(); return; }
        commitEvent({ type: 'currency_adjust', kind, delta, note: noteEl.value.trim() });
        closeModal();
        showToast(`${kind === 'yuanbao' ? '元宝' : '玉'} ${delta >= 0 ? '+' : ''}${delta}`);
      };
    });
  }

  /* ================= Event Bindings ================= */
  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        if (activeTab !== 'settings') lastNonSettingsTab = activeTab;
        saveUiPref();
        render();
      };
    });
    const gearBtn = document.getElementById('btnOpenSettings');
    if (gearBtn) {
      gearBtn.onclick = () => {
        if (activeTab === 'settings') {
          activeTab = lastNonSettingsTab || 'draw';
        } else {
          lastNonSettingsTab = activeTab;
          activeTab = 'settings';
        }
        saveUiPref();
        render();
      };
    }

    document.querySelectorAll('.pool-tab').forEach((btn) => {
      btn.onclick = () => { activePool = btn.dataset.pool; saveUiPref(); render(); };
    });

    document.querySelectorAll('#quickDrawsRow [data-add]').forEach((btn) => {
      btn.onclick = () => {
        const cnt = Number(btn.dataset.add);
        commitEvent({ type: 'draw', pool: activePool, count: cnt });
      };
    });

    document.getElementById('btnCustomAdd').onclick = () => {
      openModal('自定义抽数', `
        <div class="pick-grid" style="grid-template-columns:repeat(4,1fr);">
          <button class="pick-btn" data-q="3">+3</button>
          <button class="pick-btn" data-q="4">+4</button>
          <button class="pick-btn" data-q="10">+10</button>
          <button class="pick-btn" data-q="20">+20</button>
        </div>
        <input type="number" class="modal-input" id="mCustomCnt" min="1" max="500" placeholder="输入抽数（例如 28）" />
        <button class="btn btn-primary btn-full" id="mCustomOk">记入当前卡池</button>
      `, (body) => {
        body.querySelectorAll('[data-q]').forEach((b) => {
          b.onclick = () => { commitEvent({ type: 'draw', pool: activePool, count: Number(b.dataset.q) }); closeModal(); };
        });
        body.querySelector('#mCustomOk').onclick = () => {
          const v = Number(body.querySelector('#mCustomCnt').value);
          if (!Number.isFinite(v) || v < 1 || v > 500) { showToast('请输入 1~500 之间的抽数'); return; }
          commitEvent({ type: 'draw', pool: activePool, count: Math.round(v) });
          closeModal();
        };
      });
    };

    document.getElementById('btnUndo').onclick = undo;
    document.getElementById('btnRedo').onclick = redo;
    document.getElementById('modalClose').onclick = closeModal;
    document.getElementById('modalBackdrop').onclick = (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    };

    // Header sync indicator click
    document.getElementById('saveIndicator').onclick = () => {
      if (!isSyncConfigured()) {
        activeTab = 'settings';
        saveUiPref();
        render();
        showToast('请先配置私密 Gist ID 与 Token');
      } else {
        syncWithGist({ mode: 'auto', silent: false });
      }
    };

    // Sync settings
    document.getElementById('btnSyncSaveAndRun').onclick = () => {
      const nextGistId = document.getElementById('inputGistId').value.trim();
      if (nextGistId !== syncCfg.gistId) {
        syncCfg.lastSyncedRev = 0;
        syncCfg.lastSyncAt = '';
      }
      syncCfg.gistId = nextGistId;
      syncCfg.token = document.getElementById('inputGistToken').value.trim();
      syncCfg.autoSync = document.getElementById('chkAutoSync').checked;
      syncCfg.lastError = '';
      saveSyncCfg();
      updateSyncIndicator();
      if (isSyncConfigured()) {
        syncWithGist({ mode: 'auto', silent: false });
      } else {
        showToast('请填写完整的 Gist ID 与 Token');
      }
    };
    document.getElementById('btnSyncPull').onclick = () => syncWithGist({ mode: 'pull', silent: false });
    document.getElementById('btnSyncPush').onclick = () => syncWithGist({ mode: 'push', silent: false });
    document.getElementById('btnSyncClear').onclick = () => {
      syncCfg = { gistId: '', token: '', autoSync: true, lastSyncedRev: 0, lastSyncAt: '', lastError: '' };
      saveSyncCfg();
      syncState = 'idle';
      renderSettingsTab();
      updateSyncIndicator();
      showToast('已清除本机云同步配置');
    };
    document.getElementById('chkAutoSync').onchange = (e) => {
      syncCfg.autoSync = e.target.checked;
      saveSyncCfg();
    };

    // Settings
    document.getElementById('btnCopyBroadcast').onclick = () => {
      const md = generateBroadcastMd(currentState, ledger.events[ledger.events.length - 1] || null);
      copyText(md, '已复制标准播报 Markdown');
    };
    document.getElementById('btnCopyDelta').onclick = () => {
      const md = generateDeltaMd(ledger, currentState);
      copyText(md, '已复制增量流水 Markdown');
      if (ledger.events.length) {
        ledger.settings.lastExportEventId = ledger.events[ledger.events.length - 1].id;
        ledger.settings.lastExportAt = fmtDateTime(nowBeijing());
        persistLedger();
        renderSettingsTab();
      }
    };
    document.getElementById('btnExportJson').onclick = () => {
      ledger.settings.lastExportAt = fmtDateTime(nowBeijing());
      persistLedger();
      const blob = new Blob([JSON.stringify(ledger, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `策定九州台账_${fmtDate(nowBeijing())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出 JSON 备份');
      renderSettingsTab();
    };
    document.getElementById('inputImportJson').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const err = validateLedger(parsed);
          if (err) {
            showToast(`导入拒绝：${err}`);
            e.target.value = '';
            return;
          }
          const incoming = normalizeLedger(parsed);
          const nextState = computeState(incoming, fmtDate(nowBeijing()));
          openModal('确认导入 JSON（覆盖前预览）', `
            <div style="font-size:13px;line-height:1.7;">
              <div>三皇水位：${escHtml(currentState.pools.main.emperorPity)} → <strong>${escHtml(nextState.pools.main.emperorPity)}</strong></div>
              <div>共享核心：${escHtml(currentState.pools.main.corePity)} → <strong>${escHtml(nextState.pools.main.corePity)}</strong></div>
              <div>金契余额：${escHtml(currentState.gold)} → <strong>${escHtml(nextState.gold)}</strong></div>
              <div>武将总数：${escHtml(currentState.heroes.length)} → <strong>${escHtml(nextState.heroes.length)}</strong>（${escHtml(nextState.totals.totalRed)}红/${escHtml(nextState.totals.totalCards)}张）</div>
              <div>事件流水：${escHtml(ledger.events.length)} → <strong>${escHtml(incoming.events.length)}</strong> 笔</div>
            </div>
            <button class="btn btn-primary btn-full mt-8" id="mConfirmImport">确认导入并覆盖</button>
          `, (body) => {
            body.querySelector('#mConfirmImport').onclick = () => {
              const backup = clone(ledger);
              try {
                try { localStorage.setItem(STORAGE_KEY + '_prev_bak', JSON.stringify(backup)); } catch {}
                ledger = incoming;
                computeState(ledger, fmtDateTime(nowBeijing()));
                bumpLocalRev();
                if (!persistLedger()) {
                  ledger = backup;
                  render();
                  showToast('导入失败：本地存储写入异常，已回滚');
                  return;
                }
                render();
                closeModal();
                showToast('导入成功');
              } catch (ex) {
                ledger = backup;
                render();
                showToast('导入失败，已自动回滚旧台账');
              }
            };
          });
        } catch {
          showToast('JSON 解析失败');
        }
        e.target.value = '';
      };
      reader.readAsText(file);
    };

    document.getElementById('chkAutoFreeDraws').onchange = (e) => {
      ledger.settings.autoFreeDrawsEnabled = e.target.checked;
      bumpLocalRev();
      persistLedger();
      render();
      showToast(e.target.checked ? '已开启 0点/12点 自动 +2 抽' : '已关闭 0点/12点 自动 +2 抽');
    };
    document.getElementById('btnManageAutoDraws').onclick = () => {
      const renderSlotsModal = (body) => {
        const slots = Object.keys(ledger.autoDrawSlots || {}).sort().reverse().slice(0, 14);
        body.innerHTML = slots.length ? slots.map((k) => {
          const st = ledger.autoDrawSlots[k];
          const isSkip = st === 'skipped';
          const lbl = `${k.slice(0, 10)} ${k.slice(11, 13) === '00' ? '00:00' : '12:00'}`;
          return `<div class="field-row"><span>${escHtml(lbl)}</span><button type="button" class="status-toggle ${isSkip ? 'off' : 'on'}" data-adslot="${escHtml(k)}">${isSkip ? '已回退(0)' : '已计(+2)'}</button></div>`;
        }).join('') : '<div class="hint-text">暂无基线之后的 0点/12点 自动节点</div>';
        body.querySelectorAll('[data-adslot]').forEach((b) => {
          b.onclick = () => {
            const k = b.dataset.adslot;
            const cur = ledger.autoDrawSlots[k];
            ledger.autoDrawSlots[k] = cur === 'skipped' ? 'confirmed' : 'skipped';
            bumpLocalRev();
            persistLedger();
            render();
            renderSlotsModal(body);
          };
        });
      };
      openModal('核对 / 回退近期 0点 / 12点 抽卡', '', renderSlotsModal);
    };

    document.getElementById('chkAutoGold').onchange = (e) => {
      ledger.settings.autoGoldEnabled = e.target.checked;
      bumpLocalRev();
      persistLedger();
      render();
    };
    const chkJadeEl = document.getElementById('chkAutoJade');
    if (chkJadeEl) {
      chkJadeEl.onchange = (e) => {
        ledger.settings.autoJadeEnabled = e.target.checked;
        bumpLocalRev();
        persistLedger();
        render();
      };
    }
    const btnJadeDays = document.getElementById('btnManageJadeDays');
    if (btnJadeDays) {
      btnJadeDays.onclick = () => {
        const renderJadeModal = (body) => {
          const days = Object.keys(ledger.jadeDays || {}).sort().reverse().slice(0, 14);
          body.innerHTML = days.length ? days.map((d) => {
            const st = ledger.jadeDays[d];
            return `<div class="field-row"><span>${escHtml(d)}</span><button type="button" class="status-toggle ${st === 'skipped' ? 'off' : 'on'}" data-jday="${escHtml(d)}">${st === 'skipped' ? '未领(0)' : '已计(+190)'}</button></div>`;
          }).join('') : '<div class="hint-text">暂无跨日记录</div>';
          body.querySelectorAll('[data-jday]').forEach((b) => {
            b.onclick = () => {
              const d = b.dataset.jday;
              if (!ledger.jadeDays) ledger.jadeDays = {};
              ledger.jadeDays[d] = ledger.jadeDays[d] === 'skipped' ? 'confirmed' : 'skipped';
              bumpLocalRev();
              persistLedger();
              render();
              renderJadeModal(body);
              showToast(`${d} 玉状态已更新`);
            };
          });
        };
        openModal('核对近期玉（每天+190，点击切换）', '', renderJadeModal);
      };
    }
    const btnAdjCur = document.getElementById('btnAdjustCurrency');
    if (btnAdjCur) btnAdjCur.onclick = () => openCurrencyModal();
    document.getElementById('inputStopGoldDate').onchange = (e) => {
      ledger.settings.stopGoldFromDate = e.target.value;
      bumpLocalRev();
      persistLedger();
      render();
    };
    document.getElementById('btnManageGoldDays').onclick = () => {
      const renderGoldModal = (body) => {
        const days = Object.keys(ledger.goldDays || {}).sort().reverse().slice(0, 14);
        body.innerHTML = days.length ? days.map((d) => {
          const st = ledger.goldDays[d];
          return `<div class="field-row"><span>${escHtml(d)}</span><button type="button" class="status-toggle ${st === 'skipped' ? 'off' : 'on'}" data-gday="${escHtml(d)}">${st === 'skipped' ? '未购(0)' : '已计(+15)'}</button></div>`;
        }).join('') : '<div class="hint-text">暂无跨日记录</div>';
        body.querySelectorAll('[data-gday]').forEach((b) => {
          b.onclick = () => {
            const d = b.dataset.gday;
            ledger.goldDays[d] = ledger.goldDays[d] === 'skipped' ? 'confirmed' : 'skipped';
            bumpLocalRev();
            persistLedger();
            render();
            renderGoldModal(body);
            showToast(`${d} 金契状态已更新`);
          };
        });
      };
      openModal('核对近期金契（点击切换）', '', renderGoldModal);
    };
    document.getElementById('btnAdjustGold').onclick = () => {
      openModal('手动修正金契', `
        <input type="number" class="modal-input" id="mGoldDelta" placeholder="增减值，如 -480 或 +15" />
        <button class="btn btn-primary btn-full" id="mGoldOk">确认修正</button>
      `, (body) => {
        body.querySelector('#mGoldOk').onclick = () => {
          const d = Number(body.querySelector('#mGoldDelta').value);
          if (!d) return;
          commitEvent({ type: 'gold_adjust', delta: d });
          closeModal();
        };
      });
    };
    document.getElementById('btnSaveSettings').onclick = () => {
      ledger.baseSnapshot.seasonName = document.getElementById('inputSeasonName').value.trim() || '未命名赛季';
      ledger.baseSnapshot.seasonStartDate = document.getElementById('inputSeasonStart').value || fmtDate(nowBeijing());
      const wRaw = document.getElementById('inputWishInit').value.trim();
      const targetWish = wRaw === '' ? null : Number(wRaw);
      if (targetWish !== currentState.pools.wish.pity) {
        commitEvent({ type: 'wish_set', pity: targetWish });
      } else {
        bumpLocalRev();
        persistLedger();
        render();
      }
      showToast('赛季设置已保存');
    };
    const btnCalibSet = document.getElementById('btnOpenCalibrateFromSettings');
    if (btnCalibSet) btnCalibSet.onclick = () => openCalibrateModal();
    document.getElementById('btnResetDemo').onclick = () => {
      if (!confirm('确定恢复为空白模板？请先导出 JSON 备份。')) return;
      ledger = normalizeLedger(createEmptyLedger());
      bumpLocalRev();
      persistLedger();
      render();
      showToast('已恢复空白模板');
    };
    document.getElementById('btnResetInitial').onclick = () => {
      if (!window.__EMBEDDED_INITIAL_LEDGER__) return;
      if (!confirm('确定恢复内置 2027-01-01 初始台账？未导出流水将被清空。')) return;
      ledger = normalizeLedger(window.__EMBEDDED_INITIAL_LEDGER__);
      bumpLocalRev();
      persistLedger();
      render();
      showToast('已恢复内置初始台账');
    };

    const getCurSlotKey = () => {
      const n = nowBeijing();
      return `${fmtDate(n)}_${n.getUTCHours() >= 12 ? '12' : '00'}`;
    };
    let lastSeenSlot = getCurSlotKey();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        render();
        if (isSyncConfigured() && syncCfg.autoSync) syncWithGist({ mode: 'auto', silent: true });
      }
    });
    window.addEventListener('online', () => {
      if (isSyncConfigured() && syncCfg.autoSync) syncWithGist({ mode: 'auto', silent: true });
    });
    setInterval(() => {
      const n = nowBeijing();
      const clk = document.getElementById('clockText');
      if (clk) clk.textContent = `北京时间 ${fmtDateTime(n).slice(5)}`;
      const curSlot = getCurSlotKey();
      if (curSlot !== lastSeenSlot) { lastSeenSlot = curSlot; render(); }
    }, 60000);
  }

  // Register Service Worker only on HTTP/HTTPS (skip file://)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    let swRefreshed = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swRefreshed) return;
      swRefreshed = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
        if (reg && reg.update) reg.update().catch(() => {});
      }).catch(() => {});
    });
  }

  bindEvents();
  render();
  loadHeroCodex();
  if (isSyncConfigured() && syncCfg.autoSync && navigator.onLine !== false) {
    syncWithGist({ mode: 'auto', silent: true });
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);

const assert = require('node:assert/strict');
const test = require('node:test');
const meta = require('../assets/scripts/MetaCore.ts');

const {
  createMeta,
  normalizeMeta,
  ensureMetaDay,
  computeCombatMods,
  combatPowerEstimate,
  drawBox,
  enhanceCost,
  enhanceArtifact,
  fuseArtifacts,
  cultivationCost,
  upgradeCultivation,
  upgradeTalent,
  resetTalents,
  unlockCodex,
  codexBonusPct,
  CODEX_ENTRIES,
  claimSignin,
  claimDailyTasks,
  claimWeeklyTasks,
  claimAchievement,
  refreshAchievements,
  claimNewbieGoal,
  grantMainBattle,
  grantDungeonBattle,
  canEnterDungeon,
  canStartDailyTide,
  startDailyTide,
  grantDailyTide,
  claimChest,
  collectOffline,
  sweepLevel,
  artifactMainValue,
  QUALITIES,
  TALENTS,
  ACHIEVEMENTS,
  NEWBIE_GOALS,
  DAILY_TASKS,
  TALENT_TIER_COST,
  BOX_COST_TEN,
  dateKeyOf,
  weekKeyOf,
  pad2,
} = meta;

function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fakeBattle(overrides = {}) {
  return {
    victory: true,
    mode: 'main',
    level: 1,
    mainId: 'shoot_01',
    wave: 6,
    waveCount: 6,
    wavesCleared: 6,
    hpPct: 100,
    time: 80,
    kills: 50,
    evolved: true,
    synthesized: true,
    synthId: 'synth_feather',
    synthName: '羽星归路符',
    refreshesUsed: 0,
    ultUses: 2,
    manualUltUses: 0,
    seed: 1,
    codexSeen: ['enemy:melee', 'enemy:ranged', 'elite:elite_shield', 'boss:suipu'],
    ...overrides,
  };
}

test('date/week helpers', () => {
  const t = new Date(2026, 11, 27, 10, 30, 0).getTime();
  assert.equal(dateKeyOf(t), '2026-12-27');
  assert.equal(pad2(3), '03');
  assert.match(weekKeyOf(t), /^\d{4}-W\d{2}$/);
});

test('create/normalize meta: defaults, invalid values, corrupted JSON', () => {
  const m = createMeta();
  assert.equal(m.coins, 0);
  assert.equal(m.artifacts.length, 0);
  const raw = {
    coins: -10,
    jade: 'abc',
    artifacts: [
      { uid: 3, slot: 'brush', quality: 2, level: 999, subs: [{ stat: 'allDmgPct', value: 3 }, { stat: 'bogus', value: 1 }] },
      { uid: 4, slot: 'nope', quality: 1, level: 1, subs: [] },
    ],
    talents: { qijin: 99, bogus: 3 },
    cultivation: { shoot_01: 50, bogus: 2 },
    codex: { 'body:shoot_01': true, bogus: true },
    box: { pityPurple: 99, pityOrange: -5, freeAdUsed: 10 },
    daily: { dateKey: '2026-01-01', battles: 3, claimed: true },
  };
  const n = normalizeMeta(raw);
  assert.equal(n.coins, 0);
  assert.equal(n.jade, 0);
  assert.equal(n.artifacts.length, 1);
  assert.equal(n.artifacts[0].level, QUALITIES[2].maxLevel);
  assert.equal(n.artifacts[0].subs.length, 1);
  assert.equal(n.talents.qijin, 5);
  assert.equal(n.cultivation.shoot_01, 20);
  assert.equal(n.codex['body:shoot_01'], true);
  assert.equal(n.box.pityPurple, 9);
  assert.equal(n.box.pityOrange, 0);
  assert.equal(n.box.freeAdUsed, 3);
  assert.equal(normalizeMeta(null).coins, 0);
  assert.equal(normalizeMeta('garbage').artifacts.length, 0);
});

test('box gacha: jade cost, free-ad daily cap, probability & 10/80 pity', () => {
  const m = createMeta();
  const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
  m.jade = BOX_COST_TEN;
  const ten = drawBox(m, 10, 'jade', now, seededRand(42));
  assert.equal(ten.ok, true);
  assert.equal(ten.artifacts.length, 10);
  assert.equal(m.jade, 0);
  assert.equal(drawBox(m, 1, 'jade', now, seededRand(1)).ok, false);

  // 广告免费抽：每日 3 次（仅用于 UI 模拟/测试；正式版本需接入广告回调后发放）
  for (let i = 0; i < 3; i++) {
    const r = drawBox(m, 1, 'freeAd', now, seededRand(100 + i));
    assert.equal(r.ok, true, `free ad draw ${i}`);
  }
  assert.equal(drawBox(m, 1, 'freeAd', now, seededRand(5)).ok, false);
  assert.equal(drawBox(m, 10, 'freeAd', now, seededRand(5)).ok, false);

  // 必出保底：极端只出白情况下 10 抽内必出紫+、80 抽内必出橙+
  const p = createMeta();
  p.jade = 60 * 100;
  const lowRand = () => 0.001;
  let firstPurpleIndex = -1;
  let firstOrangeIndex = -1;
  for (let i = 1; i <= 80; i++) {
    const res = drawBox(p, 1, 'jade', now, lowRand);
    assert.equal(res.ok, true);
    const q = res.artifacts[0].quality;
    if (firstPurpleIndex < 0 && q >= 3) firstPurpleIndex = i;
    if (firstOrangeIndex < 0 && q >= 4) firstOrangeIndex = i;
  }
  assert.ok(firstPurpleIndex > 0 && firstPurpleIndex <= 10, `purple within 10, got ${firstPurpleIndex}`);
  assert.ok(firstOrangeIndex > 0 && firstOrangeIndex <= 80, `orange within 80, got ${firstOrangeIndex}`);

  // 概率分布（Pity 会略提高期望，粗检区间）
  const d = createMeta();
  d.jade = 60 * 2000;
  const counts = [0, 0, 0, 0, 0, 0];
  const rand = seededRand(20261227);
  for (let i = 0; i < 2000; i++) {
    const res = drawBox(d, 1, 'jade', now, rand);
    counts[res.artifacts[0].quality]++;
  }
  assert.ok(counts[0] > 600 && counts[0] < 950, `white count ${counts[0]}`);
  assert.ok(counts[1] > 450 && counts[1] < 750, `green count ${counts[1]}`);
  assert.ok(counts[3] + counts[4] + counts[5] > 150, `purple+ count ${counts[3] + counts[4] + counts[5]}`);
});

test('artifact enhance + 3-in-1 fusion cost and upgrade rules', () => {
  const m = createMeta();
  const a = { uid: 10, slot: 'brush', quality: 0, level: 0, subs: [{ stat: 'allDmgPct', value: 2 }] };
  m.artifacts.push(a);
  m.nextArtifactUid = 11;
  assert.equal(artifactMainValue(a), 5);
  const cost1 = enhanceCost(a);
  assert.deepEqual(cost1, { coins: 50, mat: 1 });
  m.coins = 10000;
  m.artifactMat = 100;
  assert.equal(enhanceArtifact(m, 10).ok, true);
  assert.equal(a.level, 1);
  assert.equal(m.coins, 9950);
  assert.equal(m.artifactMat, 99);
  assert.equal(artifactMainValue(a), Math.round(5 * 1.08 * 10) / 10);
  assert.equal(m.stats.enhances, 1);
  assert.equal(m.daily.upgrades, 1);
  // 强化到上限
  a.level = QUALITIES[0].maxLevel;
  assert.equal(enhanceArtifact(m, 10).ok, false);
  assert.equal(enhanceCost(a), null);

  // 3 合 1：3 件白色符笔(等级 1/0/2) -> 1 件绿色符笔，返还 50% 投入
  const f = createMeta();
  f.coins = 2000;
  f.artifactMat = 100;
  f.nextArtifactUid = 100;
  f.artifacts.push(
    { uid: 1, slot: 'brush', quality: 0, level: 0, subs: [] },
    { uid: 2, slot: 'brush', quality: 0, level: 1, subs: [] },
    { uid: 3, slot: 'brush', quality: 0, level: 2, subs: [] },
    { uid: 4, slot: 'seal', quality: 0, level: 0, subs: [] },
  );
  // 投入：lvl1: 50c/1m; lvl2: 50+100=150c, (1+1)=2m -> 合计 200c/3m -> 返还 100c/1m
  const res = fuseArtifacts(f, 'brush', 0, seededRand(7));
  assert.equal(res.ok, true);
  assert.equal(res.artifact.quality, 1);
  assert.equal(res.artifact.slot, 'brush');
  assert.equal(f.artifacts.filter((x) => x.slot === 'brush').length, 1);
  assert.equal(f.artifacts.filter((x) => x.slot === 'seal').length, 1);
  assert.equal(f.coins, 2000 - 500 + 100);
  assert.equal(f.artifactMat, 100 - 20 + 1);
  assert.equal(f.stats.fusions, 1);
  assert.equal(f.weekly.fusions, 1);
  assert.equal(fuseArtifacts(f, 'brush', 0, seededRand(7)).ok, false);
  assert.equal(fuseArtifacts(f, 'seal', 5, seededRand(7)).ok, false);
});

test('cultivation: 1-20 levels, tiered coin/book costs, caps', () => {
  assert.deepEqual(cultivationCost(1), { coins: 100, books: 1 });
  assert.deepEqual(cultivationCost(6), { coins: 300, books: 2 });
  assert.deepEqual(cultivationCost(11), { coins: 600, books: 3 });
  assert.deepEqual(cultivationCost(16), { coins: 1000, books: 5 });
  assert.equal(cultivationCost(0), null);
  assert.equal(cultivationCost(21), null);
  const m = createMeta();
  assert.equal(upgradeCultivation(m, 'shoot_01').ok, false);
  m.coins = 100000;
  m.skillBooks = 100;
  for (let i = 1; i <= 20; i++) {
    assert.equal(upgradeCultivation(m, 'shoot_01').ok, true, `level ${i}`);
  }
  assert.equal(upgradeCultivation(m, 'shoot_01').ok, false);
  assert.equal(m.cultivation.shoot_01, 20);
  const mods = computeCombatMods(m);
  assert.equal(mods.bodyDmgPct.shoot_01, 60);
});

test('talents: tier costs 20/40/60/80/100, max 5, reset refunds all', () => {
  const m = createMeta();
  m.jade = 1000;
  const t = TALENTS.find((x) => x.id === 'fuli');
  assert.ok(t);
  let costSum = 0;
  for (let i = 0; i < 5; i++) {
    assert.equal(upgradeTalent(m, 'fuli').ok, true);
    costSum += TALENT_TIER_COST[i];
  }
  assert.equal(m.talents.fuli, 5);
  assert.equal(upgradeTalent(m, 'fuli').ok, false);
  assert.equal(m.jade, 1000 - costSum); // 1000 - 300 = 700
  const before = m.jade;
  const reset = resetTalents(m);
  assert.equal(reset.refund, costSum);
  assert.equal(m.jade, before + costSum);
  assert.equal(m.talents.fuli, undefined);
  // 悟道先机
  m.jade = 1000;
  upgradeTalent(m, 'wudao');
  upgradeTalent(m, 'wudao');
  const mods = computeCombatMods(m);
  assert.equal(mods.extraCandidates, 1);
  assert.equal(mods.extraCandidatePicks, 2);
});

test('codex: 33 entries, first unlock bonus +0.25% capped +8%', () => {
  assert.equal(CODEX_ENTRIES.length, 33);
  const m = createMeta();
  assert.equal(codexBonusPct(m), 0);
  const added = unlockCodex(m, ['body:shoot_01', 'body:shoot_01', 'bogus:1']);
  assert.deepEqual(added, ['body:shoot_01']);
  assert.equal(codexBonusPct(m), 0.25);
  unlockCodex(m, CODEX_ENTRIES.map((e) => e.id));
  assert.equal(codexBonusPct(m), 8);
  assert.equal(Object.keys(m.codex).length, 33);
});

test('signin: 7-day sequence, once per day, day 7 orange artifact', () => {
  const m = createMeta();
  const base = new Date(2026, 11, 27, 9, 0, 0).getTime();
  const day = (i) => base + i * 86400000;
  assert.equal(claimSignin(m, day(0), seededRand(1)).ok, true);
  assert.equal(m.jade, 50);
  assert.equal(claimSignin(m, day(0), seededRand(1)).ok, false);
  for (let i = 1; i < 7; i++) assert.equal(claimSignin(m, day(i), seededRand(1)).ok, true);
  assert.equal(m.signin.day, 7);
  assert.equal(m.coins, 500);
  assert.equal(m.artifactMat, 20 + 30);
  assert.equal(m.jade, 50 + 80);
  assert.equal(m.skillBooks, 10);
  const orange = m.artifacts.find((a) => a.quality === 4);
  assert.ok(orange, 'day 7 gives orange artifact');
  assert.equal(artifactsLen(m) >= 1, true);
  assert.equal(claimSignin(m, day(8), seededRand(1)).ok, false);
});
function artifactsLen(m) {
  return m.artifacts.length;
}

test('main battle rewards: clear + first clear, consolation, stats, codex, achievements, newbie goal', () => {
  const m = createMeta();
  const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
  const r1 = grantMainBattle(m, fakeBattle({ level: 1 }), now);
  assert.equal(r1.coins, 110 + 150);
  assert.equal(r1.jade, 10 + 30);
  assert.equal(m.coins, 260);
  assert.equal(m.jade, 40);
  assert.equal(m.stats.clearedMax, 1);
  assert.equal(m.stats.clearCount, 1);
  assert.equal(m.stats.tideCompletedDays, 0);
  assert.ok(m.codex['body:shoot_01']);
  assert.ok(m.codex['evo:shoot_01']);
  assert.ok(m.codex['synth:synth_feather']);
  assert.ok(m.codex['enemy:melee']);
  assert.ok(m.codex['boss:suipu']);
  // 重复通关不再有首通奖励
  const r1b = grantMainBattle(m, fakeBattle({ level: 1 }), now);
  assert.equal(r1b.coins, 110);
  assert.equal(r1b.jade, 10);
  // 失败安慰金币按已清波数折算，无符玉
  const fail = grantMainBattle(m, fakeBattle({ victory: false, level: 2, wavesCleared: 2, waveCount: 6, hpPct: 0 }), now);
  assert.equal(fail.coins, Math.floor(((100 + 20) * 2) / 6));
  assert.equal(fail.jade, 0);
  // 通关第 3 关 → 成就初入符墟 + 新手第 1 天目标
  grantMainBattle(m, fakeBattle({ level: 3 }), now);
  assert.equal(m.achievements.first3, 'unlocked');
  const jadeBefore = m.jade;
  const ach = claimAchievement(m, 'first3');
  assert.equal(ach.ok, true);
  assert.equal(ach.jade, 30);
  assert.equal(m.jade, jadeBefore + 30);
  assert.equal(claimAchievement(m, 'first3').ok, false);
  const goal = claimNewbieGoal(m, 1, seededRand(2));
  assert.equal(goal.ok, true);
  assert.equal(m.jade, jadeBefore + 30 + 40);
  assert.equal(m.artifactMat, 10);
  assert.equal(claimNewbieGoal(m, 1).ok, false);
});

test('daily tasks, weekly tasks and resets on new day/week', () => {
  const m = createMeta();
  const day1 = new Date(2026, 11, 27, 12, 0, 0).getTime();
  ensureMetaDay(m, day1);
  // 完成日常：2 场战斗、300 击杀、1 次符潮、3 次大招、1 次强化
  grantMainBattle(m, fakeBattle({ victory: true, level: 1, kills: 150, ultUses: 2 }), day1);
  grantMainBattle(m, fakeBattle({ victory: true, level: 2, kills: 150, ultUses: 1 }), day1);
  m.dailyTide.dateKey = '';
  ensureMetaDay(m, day1);
  assert.equal(startDailyTide(m, day1).ok, true);
  grantDailyTide(m, fakeBattle({ mode: 'daily', level: 0, kills: 30, ultUses: 0 }), day1);
  m.artifacts.push({ uid: 1, slot: 'brush', quality: 0, level: 0, subs: [] });
  m.coins = 1000;
  m.artifactMat = 100;
  assert.equal(enhanceArtifact(m, 1).ok, true);
  const c = claimDailyTasks(m, day1);
  assert.equal(c.ok, true);
  assert.equal(c.reward.jade, 30);
  assert.equal(c.reward.coins, 500);
  assert.equal(c.reward.skillBooks, 2);
  assert.equal(claimDailyTasks(m, day1).ok, false);
  // 次日重置
  const day2 = day1 + 86400000;
  ensureMetaDay(m, day2);
  assert.equal(m.daily.claimed, false);
  assert.equal(m.daily.battles, 0);
  assert.equal(m.dailyTide.freeUsed, false);
  assert.equal(m.dailyTide.firstRewardClaimed, false);

  // 周常
  const w = createMeta();
  ensureMetaDay(w, day1);
  for (let lv = 1; lv <= 8; lv++) {
    grantMainBattle(w, fakeBattle({ level: lv, kills: 250, victory: true }), day1);
  }
  w.weekly.fusions = 3;
  const wr = claimWeeklyTasks(w, day1);
  assert.equal(wr.ok, true, wr.msg);
  assert.equal(wr.reward.jade, 80);
  assert.equal(wr.reward.artifactMat, 30);
  assert.equal(claimWeeklyTasks(w, day1).ok, false);
});

test('daily tide meta: once per day free, first reward idempotent, best time kept', () => {
  const m = createMeta();
  const day1 = new Date(2026, 11, 27, 12, 0, 0).getTime();
  ensureMetaDay(m, day1);
  assert.equal(canStartDailyTide(m, day1), true);
  assert.equal(startDailyTide(m, day1).ok, true);
  assert.equal(startDailyTide(m, day1).ok, false);
  assert.equal(canStartDailyTide(m, day1), false);
  const r1 = grantDailyTide(m, fakeBattle({ mode: 'daily', level: 0, time: 95, hpPct: 70 }), day1);
  assert.equal(r1.jade, 20);
  assert.equal(r1.coins, 200);
  assert.equal(m.jade, 20);
  assert.equal(m.coins, 200);
  const r2 = grantDailyTide(m, fakeBattle({ mode: 'daily', level: 0, time: 88, hpPct: 60 }), day1);
  assert.equal(r2.jade, 0);
  assert.equal(r2.coins, 0);
  assert.equal(m.dailyTide.bestTime, 88);
  assert.equal(m.stats.tideCompletedDays, 1);
  assert.equal(m.achievements.tideStar, 'unlocked');
  const r3 = grantDailyTide(m, fakeBattle({ mode: 'daily', level: 0, time: 99, hpPct: 99 }), day1);
  assert.equal(r3.jade, 0);
  assert.equal(m.dailyTide.bestTime, 88, 'worse time must not overwrite best');
  // 次日重置
  const day2 = day1 + 86400000;
  ensureMetaDay(m, day2);
  assert.equal(canStartDailyTide(m, day2), true);
  const r4 = grantDailyTide(m, fakeBattle({ mode: 'daily', level: 0, time: 90 }), day2);
  assert.equal(r4.jade, 20);
  assert.equal(m.stats.tideCompletedDays, 2);
});

test('dungeons: 3 free/day per type, failure does not consume, reward scales by tier', () => {
  const m = createMeta();
  const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
  ensureMetaDay(m, now);
  assert.equal(canEnterDungeon(m, 'artifact', now), true);
  // 失败不扣次数不发奖
  const fail = grantDungeonBattle(m, 'artifact', 1, false, now);
  assert.equal(fail.coins, 0);
  assert.equal(m.dungeons.artifactUsed, 0);
  for (let i = 0; i < 3; i++) {
    const r = grantDungeonBattle(m, 'artifact', 1, true, now, 30, 1);
    assert.equal(r.coins, 150);
    assert.equal(r.artifactMat, 8);
  }
  assert.equal(m.dungeons.artifactUsed, 3);
  assert.equal(canEnterDungeon(m, 'artifact', now), false);
  const extra = grantDungeonBattle(m, 'artifact', 1, true, now);
  assert.equal(extra.coins, 0);
  // 另一副本独立
  const s = grantDungeonBattle(m, 'skill', 2, true, now);
  assert.equal(s.coins, 150);
  assert.equal(s.skillBooks, Math.floor(2 * 1.1));
  assert.equal(m.dungeons.skillUsed, 1);
});

test('combat mods aggregate artifacts/cultivation/talents/codex', () => {
  const m = createMeta();
  const mods0 = computeCombatMods(m);
  assert.equal(mods0.allDmgPct, 0);
  assert.equal(mods0.initialEnergy, 0);
  assert.equal(combatPowerEstimate(mods0), 100);
  m.artifacts.push(
    { uid: 1, slot: 'brush', quality: 2, level: 0, subs: [{ stat: 'allDmgPct', value: 3 }, { stat: 'shootDmgPct', value: 2 }] },
    { uid: 2, slot: 'seal', quality: 0, level: 0, subs: [{ stat: 'critChancePct', value: 1 }] },
    { uid: 3, slot: 'jade', quality: 0, level: 0, subs: [{ stat: 'summonDmgPct', value: 2 }] },
  );
  m.cultivation.shoot_01 = 10; // +30%
  m.talents.fuli = 2; // +4%
  m.talents.yuxian = 3; // -3%
  m.talents.wudao = 2;
  unlockCodex(m, ['body:shoot_01', 'body:shoot_02']); // +0.5%
  const mods = computeCombatMods(m);
  // 符笔主属性 round(5*1.55)=7.8 + 副属性 3 + 天赋 4 = 14.8；图鉴单独 +0.5
  assert.ok(Math.abs(mods.allDmgPct - (Math.round(5 * 1.55 * 10) / 10 + 3 + 4)) < 1e-6, `allDmgPct=${mods.allDmgPct}`);
  assert.equal(mods.codexAllDmgPct, 0.5);
  assert.ok(Math.abs(mods.critChancePct - (2 + 1)) < 1e-6);
  assert.ok(Math.abs(mods.initialEnergy - 6) < 1e-6);
  assert.equal(mods.bodyDmgPct.shoot_01, 30 + 2);
  assert.equal(mods.bodyDmgPct.summon_01, 2);
  assert.equal(mods.damageTakenPct, 3);
  assert.equal(mods.extraCandidates, 1);
  assert.equal(mods.extraCandidatePicks, 2);
  assert.ok(combatPowerEstimate(mods) > 100);
});

test('chest / offline / sweep', () => {
  const m = createMeta();
  const now = new Date(2026, 11, 27, 12, 0, 0).getTime();
  ensureMetaDay(m, now);
  const c1 = claimChest(m, now);
  assert.equal(c1.ok, true);
  assert.equal(c1.coins, 80);
  assert.equal(claimChest(m, now + 1000).ok, false);
  assert.equal(claimChest(m, now + 4 * 3600 * 1000).ok, true);

  const o = createMeta();
  o.stats.clearedMax = 10;
  o.lastSeenAt = now - 20 * 3600 * 1000;
  const off = collectOffline(o, now);
  assert.equal(off.hours, 8);
  assert.ok(off.coins > 0 && off.mat > 0);
  assert.equal(o.lastSeenAt, now);
  assert.equal(collectOffline(o, now).coins, 0);

  const s = createMeta();
  s.stats.clearedMax = 5;
  ensureMetaDay(s, now);
  assert.equal(sweepLevel(s, 3, now).ok, true);
  assert.equal(sweepLevel(s, 3, now).ok, false);
  assert.equal(sweepLevel(s, 6, now).ok, false);
  const day2 = now + 86400000;
  ensureMetaDay(s, day2);
  assert.equal(sweepLevel(s, 3, day2).ok, true);
});

test('achievements list matches doc (10 items, total 670 jade)', () => {
  assert.equal(ACHIEVEMENTS.length, 10);
  const total = ACHIEVEMENTS.reduce((sum, a) => sum + a.jade, 0);
  assert.equal(total, 670);
  assert.equal(NEWBIE_GOALS.length, 7);
  assert.equal(DAILY_TASKS.length, 5);
  const m = createMeta();
  assert.deepEqual(refreshAchievements(m), []);
  assert.equal(Object.keys(m.achievements).length, 0);
});

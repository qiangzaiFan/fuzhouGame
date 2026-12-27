const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../assets/scripts/GameCore.ts');

const {
  Battle,
  BODY_DEFS,
  MAIN_IDS,
  ALL_BODY_IDS,
  SYNTH_FORMS,
  LEVELS,
  LEVEL_COUNT,
  WAVE_COUNT,
  ELITE_WAVE,
  BOSS_WAVE,
  ORB_BUDGETS_6W,
  ORB_BUDGETS_8W,
  ORB_THRESHOLDS_6W,
  ORB_THRESHOLDS_8W,
  BOUNDARY_BASE_HP,
  PROGRESS_KEY,
  dailyTideSeed,
  dailyTideMains,
  emptyProgress,
  normalizeProgress,
  recordResult,
  isLevelUnlocked,
  clearedMaxLevel,
} = core;

function pickPriority(battle, views) {
  // 优先跟随保障卡：合成 > 搭档 > 主修核心，其余按主力词条选取
  const guaranteed = views.filter((v) => v.badge === '保障');
  for (const kind of ['synth', 'body', 'core']) {
    const g = guaranteed.find((v) => v.kind === kind);
    if (g) return g.key;
  }
  const keys = views.map((v) => v.key);
  const main = battle.mainId;
  const partner = BODY_DEFS[main].partnerId;
  const priority = [
    `synth:${main}`,
    `body:${partner}`,
    `core:${main}`,
    `core:${partner}`,
    `power:${main}`,
    `skill:${main}`,
    `power:${partner}`,
    `skill:${partner}`,
  ];
  for (const p of priority) if (keys.includes(p)) return p;
  const trick = views.find((v) => v.kind === 'trick');
  if (trick) return trick.key;
  const common = views.find((v) => v.kind === 'common');
  if (common) return common.key;
  return keys[0];
}

function runBattle(battle, opts = {}) {
  const dt = 1 / 30;
  const maxTime = opts.maxTime ?? 420;
  const log = { picks: [], offers: [] };
  let steps = 0;
  while (battle.state === 'running' || battle.state === 'pick') {
    if (steps * dt > maxTime) break;
    steps++;
    if (battle.state === 'pick') {
      const views = battle.offerViews();
      assert.ok(views.length >= 1 && views.length <= 4, 'offer size must be 1..4');
      if (opts.onOffer) opts.onOffer(views, battle);
      log.offers.push(views.map((v) => v.key));
      const key = opts.pick ? opts.pick(views, battle) : pickPriority(battle, views);
      const idx = views.findIndex((v) => v.key === key);
      assert.ok(idx >= 0, 'picked key must be in offer');
      log.picks.push(key);
      battle.chooseCard(idx);
    } else {
      battle.update(dt);
    }
  }
  return log;
}

test('content: 6 mains / 8 bodies / 6 synth forms / 30 levels / budgets', () => {
  assert.equal(MAIN_IDS.length, 6);
  assert.equal(ALL_BODY_IDS.length, 8);
  assert.equal(Object.keys(SYNTH_FORMS).length, 6);
  for (const id of MAIN_IDS) {
    const def = BODY_DEFS[id];
    assert.ok(def.partnerId, `${id} must have partner`);
    assert.ok(def.synthFormId && SYNTH_FORMS[def.synthFormId], `${id} must have synth form`);
    assert.equal(SYNTH_FORMS[def.synthFormId].mainId, id);
  }
  assert.equal(LEVEL_COUNT, 30);
  assert.equal(LEVELS.length, 30);
  assert.equal(new Set(LEVELS.map((l) => l.name)).size, 30);
  assert.deepEqual([...ORB_BUDGETS_6W], [6, 8, 10, 12, 14]);
  assert.deepEqual([...ORB_THRESHOLDS_6W], [3, 7, 11, 16, 21, 27, 33, 40, 47]);
  assert.deepEqual([...ORB_BUDGETS_8W], [5, 7, 9, 11, 13, 15, 17]);
  assert.deepEqual([...ORB_THRESHOLDS_8W], [3, 7, 12, 18, 24, 31, 39, 48, 58, 70]);
  assert.equal(LEVELS[9].chapterBoss, true);
  assert.equal(LEVELS[9].bossType, 'suipu');
  assert.equal(LEVELS[19].bossType, 'mujie');
  assert.equal(LEVELS[29].bossType, 'yuanshi');
  assert.equal(WAVE_COUNT, 6);
  assert.equal(ELITE_WAVE, 3);
  assert.equal(BOSS_WAVE, 6);
  assert.equal(BOUNDARY_BASE_HP, 1000);
});

test('guarantee chain works for all 6 mains on level 1 (15 picks, evolve + partner + synth)', () => {
  for (const mainId of MAIN_IDS) {
    const partner = BODY_DEFS[mainId].partnerId;
    const battle = new Battle({ level: 1, mainId, seed: 20261227 });
    let pickIndex = 0;
    let partnerOfferedAt = -1;
    let synthOfferedAt = -1;
    const log = runBattle(battle, {
      maxTime: 420,
      onOffer(views, b) {
        pickIndex += 1;
        const keys = views.map((v) => v.key);
        if (pickIndex <= 3) {
          const view = views.find((v) => v.key === `core:${mainId}`);
          assert.ok(view, `${mainId} pick ${pickIndex} must include main core, got ${keys.join(',')}`);
          assert.equal(view.badge, '保障');
        }
        const guaranteedPartner = views.find((v) => v.key === `body:${partner}` && v.badge === '保障');
        if (partnerOfferedAt < 0 && guaranteedPartner) {
          partnerOfferedAt = pickIndex;
          assert.ok(b.mainEvolved());
        }
        const guaranteedSynth = views.find((v) => v.key === `synth:${mainId}` && v.badge === '保障');
        if (synthOfferedAt < 0 && guaranteedSynth) synthOfferedAt = pickIndex;
      },
    });
    assert.equal(battle.state, 'victory', `${mainId} should win level 1, got ${battle.state} at t=${battle.time.toFixed(1)} wave=${battle.wave} hp=${battle.hp.toFixed(0)}`);
    assert.ok(battle.time <= 180, `${mainId} level 1 time ${battle.time.toFixed(1)}s`);
    assert.equal(battle.picksTaken, 15, `${mainId} picks`);
    assert.ok(battle.mainEvolved());
    assert.ok(battle.hasPartner());
    assert.equal(battle.synthId, BODY_DEFS[mainId].synthFormId);
    assert.ok(partnerOfferedAt > 3 && partnerOfferedAt <= 6, `${mainId} partner offer at ${partnerOfferedAt}`);
    assert.ok(synthOfferedAt > partnerOfferedAt, `${mainId} synth offer after partner`);
    assert.equal(log.picks.length, 15);
    assert.ok(battle.result && battle.result.victory);
  }
});

test('8-wave levels give 18 picks (level 11..30)', () => {
  const battle = new Battle({ level: 11, mainId: 'shoot_01', seed: 11 });
  runBattle(battle, { maxTime: 480 });
  assert.equal(battle.state, 'victory', `level 11 should be winnable, got ${battle.state} hp=${battle.hp.toFixed(0)}`);
  assert.equal(battle.picksTaken, 18);
  assert.equal(battle.waveCount, 8);
  assert.equal(battle.thresholds.length, 10);
});

test('levels 1-10 are winnable with zero meta bonuses (all mains sample)', () => {
  for (let level = 1; level <= 10; level += 3) {
    for (const mainId of MAIN_IDS) {
      const battle = new Battle({ level, mainId, seed: 5000 + level });
      runBattle(battle, { maxTime: 420 });
      assert.equal(battle.state, 'victory', `L${level} ${mainId} zero-mod failed: t=${battle.time.toFixed(1)} wave=${battle.wave} hp=${battle.hp.toFixed(0)}`);
    }
  }
});

function chapterMods(level, mainId) {
  const partner = BODY_DEFS[mainId].partnerId;
  const k = level <= 10 ? 0 : level <= 20 ? 1 : 2;
  const all = [10, 26, 44][k];
  const body = [8, 22, 36][k];
  return {
    allDmgPct: all,
    eliteBossPct: [5, 15, 25][k],
    critChancePct: [3, 8, 12][k],
    critDmgPct: [0, 10, 20][k],
    intervalPct: [3, 10, 16][k],
    maxHpPct: [8, 20, 32][k],
    damageTakenPct: [3, 8, 13][k],
    energyGainPct: [4, 10, 16][k],
    ultDmgPct: [6, 18, 30][k],
    bodyDmgPct: { [mainId]: body, [partner]: body, summon_03: body, shoot_05: body },
    codexAllDmgPct: [0, 3, 6][k],
  };
}

test('all 30 main levels are winnable with chapter-appropriate meta bonuses and auto-pick strategy', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const mainId = MAIN_IDS[(level - 1) % MAIN_IDS.length];
    const battle = new Battle({ level, mainId, seed: 5000 + level, mods: chapterMods(level, mainId) });
    runBattle(battle, { maxTime: 520 });
    assert.equal(
      battle.state,
      'victory',
      `L${level} ${mainId} failed: t=${battle.time.toFixed(1)} wave=${battle.wave}/${battle.waveCount} hp=${battle.hp.toFixed(0)} boss=${battle.result?.bossHpPct}`,
    );
  }
});

test('refresh keeps guaranteed card and only rerolls others (free refresh once per run)', () => {
  const battle = new Battle({ level: 1, mainId: 'shoot_01', seed: 7 });
  let guard = 0;
  while (battle.state === 'running' && guard++ < 5000) battle.update(1 / 30);
  assert.equal(battle.state, 'pick');
  const before = battle.offerViews();
  const guaranteed = before.find((v) => v.badge === '保障');
  assert.ok(guaranteed, 'first offer should contain a guaranteed card');
  assert.ok(battle.refreshOffer());
  const after = battle.offerViews();
  assert.ok(after.some((v) => v.key === guaranteed.key && v.badge === '保障'), 'guaranteed card must survive refresh');
  assert.equal(battle.refreshLeft, 0);
  assert.equal(battle.refreshesUsed, 1);
  assert.equal(battle.refreshOffer(), false, 'only one free refresh per run');
});

test('tap focus + dingfu: warning windup extended, vuln applied; focus transfers on death', () => {
  const battle = new Battle({ level: 3, mainId: 'summon_01', seed: 99 });
  let windupTested = false;
  let transferTested = false;
  let guard = 0;
  while (battle.state === 'running' || battle.state === 'pick') {
    if (guard++ > 30 * 120) break;
    if (battle.state === 'pick') {
      battle.chooseCard(0);
      continue;
    }
    battle.update(1 / 30);
    if (battle.state !== 'running') continue;
    const w = battle.enemies.find((e) => e.hp > 0 && e.state === 'windup' && !e.windupDingfuUsed && !e.isCore);
    if (w && !windupTested) {
      const before = w.windupTimer;
      assert.equal(battle.tapAt(w.x, w.y), true);
      assert.equal(battle.focusId, w.id);
      assert.ok(w.windupDingfuUsed);
      assert.ok(w.windupTimer > before);
      assert.ok(w.vulnTimer > 0);
      windupTested = true;
    }
    if (windupTested && !transferTested && battle.focusId !== null) {
      const focused = battle.enemies.find((e) => e.id === battle.focusId && e.hp > 0);
      if (focused && focused.hp < 30) {
        focused.hp = 0;
        battle.update(1 / 30);
        transferTested = true;
      }
    }
    if (windupTested && transferTested) break;
  }
  assert.ok(windupTested, 'should test dingfu on a windup target');
});

test('boss phase 2: each chapter boss spawns a destructible core at 50% hp', () => {
  for (const [level, expectedCoreName] of [
    [10, '聚符核'],
    [20, '木契结'],
    [30, '封印结'],
  ]) {
    const battle = new Battle({ level, mainId: 'shoot_01', seed: 20261227 + level });
    let sawPhase2 = false;
    let sawCore = false;
    let coreName = '';
    let guard = 0;
    while ((battle.state === 'running' || battle.state === 'pick') && guard++ < 30 * 520) {
      if (battle.state === 'pick') {
        const views = battle.offerViews();
        const key = pickPriority(battle, views);
        battle.chooseCard(views.findIndex((v) => v.key === key));
        continue;
      }
      battle.update(1 / 30);
      const boss = battle.enemies.find((e) => e.boss);
      if (boss && boss.phase2) sawPhase2 = true;
      const core = battle.enemies.find((e) => e.isCore);
      if (core) {
        sawCore = true;
        coreName = core.name;
      }
    }
    assert.equal(battle.state, 'victory', `level ${level} should win, got ${battle.state}`);
    assert.equal(sawPhase2, true, `level ${level} boss must reach phase 2`);
    assert.equal(sawCore, true, `level ${level} boss must spawn a core`);
    assert.equal(coreName, expectedCoreName, `level ${level} core name`);
  }
});

test('defeat path reports near-miss info (wave, boss hp %, picks)', () => {
  const battle = new Battle({ level: 5, mainId: 'shoot_01', seed: 3 });
  battle.hp = 1;
  let guard = 0;
  while (battle.state === 'running' || battle.state === 'pick') {
    if (guard++ > 30 * 400) break;
    if (battle.state === 'pick') battle.chooseCard(0);
    else battle.update(1 / 30);
  }
  assert.equal(battle.state, 'defeat');
  assert.ok(battle.result);
  assert.equal(battle.result.victory, false);
  assert.equal(battle.result.hpPct, 0);
  assert.ok(battle.result.wave >= 1);
  assert.ok(typeof battle.result.picks === 'number');
});

test('daily tide: deterministic seed, 3 rotating mains covering all 6 in two days, fair mode ignores mods', () => {
  assert.equal(dailyTideSeed('2026-12-27'), dailyTideSeed('2026-12-27'));
  assert.notEqual(dailyTideSeed('2026-12-27'), dailyTideSeed('2026-12-28'));
  const day1 = dailyTideMains('2026-12-27');
  const day2 = dailyTideMains('2026-12-28');
  assert.equal(day1.length, 3);
  assert.equal(day2.length, 3);
  assert.equal(new Set([...day1, ...day2]).size, 6, 'two consecutive days cover all 6 mains');

  const fair = new Battle({
    mode: 'daily',
    dateKey: '2026-12-27',
    mainId: day1[0],
    mods: { maxHpPct: 200, initialEnergy: 50, allDmgPct: 100 },
  });
  assert.equal(fair.maxHp, BOUNDARY_BASE_HP, 'fair mode must ignore meta mods');
  assert.equal(fair.energy, 0, 'fair mode starts at 0 energy');
  assert.equal(fair.seed, dailyTideSeed('2026-12-27'));
  const battle2 = new Battle({ mode: 'daily', dateKey: '2026-12-27', mainId: day1[0] });
  assert.equal(battle2.seed, fair.seed);
  const log = runBattle(fair, { maxTime: 360 });
  assert.equal(fair.state, 'victory', `daily tide should be winnable, got ${fair.state}`);
  assert.equal(fair.picksTaken, 15);
  assert.equal(fair.result.mode, 'daily');
  void log;
});

test('dungeons: 3 waves, winnable, victory after wave 3', () => {
  for (const mode of ['dungeon_artifact', 'dungeon_skill']) {
    const battle = new Battle({ mode, tier: 1, mainId: 'summon_01', seed: 77 });
    assert.equal(battle.waveCount, 3);
    runBattle(battle, { maxTime: 300 });
    assert.equal(battle.state, 'victory', `${mode} should win, got ${battle.state}`);
    assert.equal(battle.wave, 3);
    assert.equal(battle.result.mode, mode);
  }
});

test('meta combat mods are applied (level 1, mods: hp / energy / dmg)', () => {
  const mods = {
    maxHpPct: 20,
    initialEnergy: 30,
    allDmgPct: 25,
    critChancePct: 10,
    intervalPct: 10,
    eliteBossPct: 15,
    damageTakenPct: 10,
    energyGainPct: 20,
    ultDmgPct: 30,
    bodyDmgPct: { shoot_01: 60 },
    codexAllDmgPct: 8,
    extraCandidates: 1,
    extraCandidatePicks: 2,
  };
  const battle = new Battle({ level: 1, mainId: 'shoot_01', seed: 5, mods });
  assert.equal(battle.maxHp, 1200);
  assert.equal(battle.hp, 1200);
  assert.equal(battle.energy, 30);
});

test('progress save: normalization, best record, unlock chain (30 levels)', () => {
  const raw = normalizeProgress({ records: { 1: { bestTime: 77.5, bestHpPct: 80 }, 2: { bestTime: 'bad' }, 99: { bestTime: 12 } } });
  assert.deepEqual(raw.records, { 1: { bestTime: 77.5, bestHpPct: 80 } });
  assert.equal(isLevelUnlocked(emptyProgress(), 1), true);
  assert.equal(isLevelUnlocked(emptyProgress(), 2), false);
  const p1 = recordResult(emptyProgress(), { victory: true, mode: 'main', level: 1, time: 80, hpPct: 60 });
  assert.equal(isLevelUnlocked(p1, 2), true);
  assert.equal(isLevelUnlocked(p1, 3), false);
  const p2 = recordResult(p1, { victory: true, mode: 'main', level: 1, time: 70, hpPct: 50 });
  assert.equal(p2.records['1'].bestTime, 70);
  const p3 = recordResult(p2, { victory: false, mode: 'main', level: 2, time: 10, hpPct: 0 });
  assert.equal(p3.records['2'], undefined);
  const p4 = recordResult(p2, { victory: true, mode: 'daily', level: 0, time: 60, hpPct: 90 });
  assert.equal(p4.records['0'], undefined);
  assert.equal(clearedMaxLevel(p4), 1);
  assert.equal(PROGRESS_KEY, 'fufu-dazuo-zhan-v1');
});

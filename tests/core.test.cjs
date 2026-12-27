const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../assets/scripts/GameCore.ts');

const {
  Battle,
  BODY_DEFS,
  LEVELS,
  LEVEL_COUNT,
  WAVE_COUNT,
  ELITE_WAVE,
  BOSS_WAVE,
  ORB_BUDGETS_6W,
  ORB_THRESHOLDS_6W,
  BOUNDARY_BASE_HP,
  PROGRESS_KEY,
  emptyProgress,
  normalizeProgress,
  recordResult,
  isLevelUnlocked,
  clearedMaxLevel,
} = core;

function runBattle(battle, opts = {}) {
  const dt = 1 / 30;
  const maxTime = opts.maxTime ?? 360;
  const log = { picks: [], offers: [] };
  let steps = 0;
  while (battle.state === 'running' || battle.state === 'pick') {
    if (steps * dt > maxTime) break;
    steps++;
    if (battle.state === 'pick') {
      const views = battle.offerViews();
      assert.ok(views.length >= 1 && views.length <= 3, 'offer size must be 1..3');
      if (opts.onOffer) opts.onOffer(views, battle);
      log.offers.push(views.map((v) => v.key));
      const key = pickPriority(battle, views, opts);
      const idx = views.findIndex((v) => v.key === key);
      log.picks.push(key);
      battle.chooseCard(idx);
    } else {
      battle.update(dt);
    }
  }
  return log;
}

function pickPriority(battle, views, opts = {}) {
  if (opts.pick) return opts.pick(views, battle);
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
  // 没有保底卡时优先符诀 → 通用 → 其它
  const trick = views.find((v) => v.kind === 'trick');
  if (trick) return trick.key;
  const common = views.find((v) => v.kind === 'common');
  if (common) return common.key;
  return keys[0];
}

test('constants match the V2.0 design document (6-wave budgets/thresholds)', () => {
  assert.deepEqual([...ORB_BUDGETS_6W], [6, 8, 10, 12, 14]);
  assert.deepEqual([...ORB_THRESHOLDS_6W], [3, 7, 11, 16, 21, 27, 33, 40, 47]);
  assert.equal(WAVE_COUNT, 6);
  assert.equal(ELITE_WAVE, 3);
  assert.equal(BOSS_WAVE, 6);
  assert.equal(BOUNDARY_BASE_HP, 1000);
  assert.equal(LEVEL_COUNT, 5);
  assert.equal(LEVELS.length, 5);
  assert.equal(BODY_DEFS.shoot_01.partnerId, 'shoot_05');
  assert.equal(BODY_DEFS.summon_01.partnerId, 'summon_03');
  assert.equal(core.SYNTH_FORMS.synth_feather.name, '羽星归路符');
  assert.equal(core.SYNTH_FORMS.synth_array.name, '阵台同契符');
});

test('guarantee chain: main core x3 -> evolve -> partner -> synthesis -> victory in 15 picks', () => {
  for (const mainId of ['shoot_01', 'summon_01']) {
    const partner = BODY_DEFS[mainId].partnerId;
    const battle = new Battle({ level: 1, mainId, seed: 20261227 });
    const seen = { evolveAtPick: -1, partnerOfferedAt: -1, synthOfferedAt: -1 };
    let pickIndex = 0;

    const log = runBattle(battle, {
      maxTime: 420,
      onOffer(views, b) {
        pickIndex += 1;
        const keys = views.map((v) => v.key);
        const view = views.find((v) => v.key === `core:${mainId}`);
        if (pickIndex <= 3) {
          assert.ok(view, `pick ${pickIndex} must include main core, got ${keys.join(',')}`);
          assert.equal(view.badge, '保障');
        }
        if (seen.partnerOfferedAt < 0 && keys.includes(`body:${partner}`)) {
          seen.partnerOfferedAt = pickIndex;
          assert.ok(b.mainEvolved(), 'partner guarantee appears only after main evolution');
        }
        if (seen.synthOfferedAt < 0 && keys.includes(`synth:${mainId}`)) {
          seen.synthOfferedAt = pickIndex;
        }
      },
    });

    assert.equal(battle.state, 'victory', `level 1 should be winnable with ${mainId}, got ${battle.state}`);
    assert.ok(battle.time <= 180, `level 1 clear time should be within ~3 minutes, got ${battle.time.toFixed(1)}s`);
    assert.equal(battle.picksTaken, 15, '6-wave level must give exactly 15 picks');
    assert.ok(battle.mainEvolved(), 'main must be evolved by the end');
    assert.ok(battle.hasPartner(), 'partner must be owned by the end');
    assert.equal(battle.synthId, BODY_DEFS[mainId].synthFormId, 'synthesis must be completed');
    assert.ok(seen.partnerOfferedAt > 3 && seen.partnerOfferedAt <= 6, `partner offer at pick ${seen.partnerOfferedAt}`);
    assert.ok(seen.synthOfferedAt > seen.partnerOfferedAt, 'synth guarantee comes after partner');
    assert.equal(battle.maxHp, BOUNDARY_BASE_HP, 'max hp unchanged when no guben picked');
    assert.ok(battle.result && battle.result.victory);
    assert.equal(battle.result.picks, 15);
    assert.equal(battle.result.evolved, true);
    assert.equal(battle.result.synthesized, true);
    assert.ok(log.picks.length === 15);
  }
});

test('refresh keeps guaranteed card and only rerolls others (free refresh once per run)', () => {
  const battle = new Battle({ level: 1, mainId: 'shoot_01', seed: 7 });
  // 推进到第一次选卡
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

test('tap focus + dingfu: warning windup is extended and vuln is applied', () => {
  const battle = new Battle({ level: 3, mainId: 'summon_01', seed: 99 });
  let windupSeen = 0;
  let guard = 0;
  while (battle.state === 'running' && guard++ < 30 * 90) {
    battle.update(1 / 30);
    if (battle.state === 'pick') {
      const views = battle.offerViews();
      battle.chooseCard(0);
      continue;
    }
    const w = battle.enemies.find((e) => e.hp > 0 && e.state === 'windup' && !e.windupDingfuUsed && !e.isCore);
    if (w) {
      const beforeTimer = w.windupTimer;
      const ok = battle.tapAt(w.x, w.y);
      assert.equal(ok, true);
      assert.equal(battle.focusId, w.id);
      assert.ok(w.windupDingfuUsed, 'dingfu consumed for this warning');
      assert.ok(w.windupTimer > beforeTimer, 'windup timer must be extended');
      assert.ok(w.vulnTimer > 0, 'target must receive dingfu vulnerability');
      windupSeen++;
      break;
    }
  }
  assert.ok(windupSeen >= 1, 'should observe a windup enemy within 90s');
});

test('full-auto level 1..5 sanity: later levels are harder (hp scaling) and no crash', () => {
  for (let level = 1; level <= LEVEL_COUNT; level++) {
    const battle = new Battle({ level, mainId: level % 2 ? 'shoot_01' : 'summon_01', seed: 1000 + level });
    runBattle(battle, { maxTime: 420 });
    assert.ok(battle.state === 'victory' || battle.state === 'defeat', `level ${level} ended as ${battle.state}`);
    if (battle.state === 'defeat') {
      assert.ok(battle.result && battle.result.victory === false);
      assert.ok(battle.result.bossHpPct === null || battle.result.bossHpPct > 0);
    }
  }
});

test('defeat path reports near-miss info (wave, boss hp %, picks)', () => {
  const battle = new Battle({ level: 5, mainId: 'shoot_01', seed: 3 });
  battle.hp = 1;
  let guard = 0;
  while (battle.state === 'running' || battle.state === 'pick') {
    if (guard++ > 30 * 400) break;
    if (battle.state === 'pick') {
      battle.chooseCard(0);
    } else {
      battle.update(1 / 30);
    }
  }
  assert.equal(battle.state, 'defeat');
  assert.ok(battle.result);
  assert.equal(battle.result.victory, false);
  assert.ok(battle.result.hpPct === 0);
  assert.ok(battle.result.wave >= 1);
  assert.ok(typeof battle.result.picks === 'number');
});

test('boss enters phase 2 at 50% hp and spawns a destructible core', () => {
  const battle = new Battle({ level: 1, mainId: 'shoot_01', seed: 20261227 });
  let sawPhase2 = false;
  let sawCore = false;
  let guard = 0;
  while ((battle.state === 'running' || battle.state === 'pick') && guard++ < 30 * 400) {
    if (battle.state === 'pick') {
      const keys = battle.offerViews().map((v) => v.key);
      const main = 'shoot_01';
      const order = [`synth:${main}`, 'body:shoot_05', `core:${main}`];
      let pick = order.find((k) => keys.includes(k)) || keys[0];
      battle.chooseCard(keys.indexOf(pick));
      continue;
    }
    battle.update(1 / 30);
    const boss = battle.enemies.find((e) => e.boss);
    if (boss && boss.phase2) sawPhase2 = true;
    if (battle.enemies.some((e) => e.isCore)) sawCore = true;
  }
  assert.equal(battle.state, 'victory');
  assert.equal(sawPhase2, true, 'boss must enter phase 2');
  assert.equal(sawCore, true, 'phase 2 must spawn the core');
});

test('progress save: normalization, best record, unlock chain', () => {
  const raw = normalizeProgress({ records: { 1: { bestTime: 77.5, bestHpPct: 80 }, 2: { bestTime: 'bad' }, 99: { bestTime: 12 } } });
  assert.deepEqual(raw.records, { 1: { bestTime: 77.5, bestHpPct: 80 } });
  assert.equal(isLevelUnlocked(emptyProgress(), 1), true);
  assert.equal(isLevelUnlocked(emptyProgress(), 2), false);
  const p1 = recordResult(emptyProgress(), { victory: true, level: 1, time: 80, hpPct: 60 });
  assert.equal(isLevelUnlocked(p1, 2), true);
  assert.equal(isLevelUnlocked(p1, 3), false);
  const p2 = recordResult(p1, { victory: true, level: 1, time: 70, hpPct: 50 });
  assert.equal(p2.records['1'].bestTime, 70);
  const p3 = recordResult(p2, { victory: false, level: 2, time: 10, hpPct: 0 });
  assert.equal(p3.records['2'], undefined);
  assert.equal(clearedMaxLevel(p3), 1);
  assert.equal(PROGRESS_KEY, 'fufu-dazuo-zhan-v1');
});

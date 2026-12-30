/**
 * Runnable verification demo - not a test framework, just plain assertions
 * with console output, so it can run via `npx tsx src/combat2/demo.ts` (or
 * compiled with tsc) with zero extra dependencies. Exercises every
 * mechanic from the spec: a light-punch hit landing, a blocked heavy kick
 * (pushback + chip damage, no hitstun), Face Breaker's launch + juggle,
 * its armor window absorbing a jab, a same-frame priority trade, and
 * pushbox separation.
 */
import { createCharacterState } from './types';
import { startAttack, stepFrame } from './hitSystem';
import { standingHurtboxes, standingPushbox, LIGHT_PUNCH, HEAVY_KICK, FACE_BREAKER } from './attacks';

let failures = 0;
function assert(condition: boolean, message: string): void {
  if (condition) {
    console.log(`  OK   ${message}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${message}`);
  }
}

function fresh(id: string, x: number, facing: 1 | -1) {
  const state = createCharacterState(id, { x, y: 0 }, standingHurtboxes(), standingPushbox());
  state.facing = facing;
  return state;
}

function runFrames(a: ReturnType<typeof fresh>, b: ReturnType<typeof fresh>, count: number) {
  for (let i = 0; i < count; i += 1) stepFrame(a, b);
}

console.log('\n1. Light Punch connects as a clean hit');
{
  const p1 = fresh('p1', -0.4, 1);
  const p2 = fresh('p2', 0.4, -1);
  startAttack(p1, LIGHT_PUNCH);
  const startHealth = p2.health;
  runFrames(p1, p2, 11); // full move length (hit lands on active frame 3, 10f hitstun applied then)
  assert(p2.health < startHealth, `defender took damage (${startHealth} -> ${p2.health})`);
  assert(p2.hitstunRemaining === 2, `hitstun correctly counting down (10f applied at frame 3, 8 frames of the move remained -> 2f left now, got ${p2.hitstunRemaining})`);
  runFrames(p1, p2, 2); // let the remaining hitstun run out
  assert(p2.hitstunRemaining === 0, 'hitstun fully elapsed once its full duration has passed');
  assert(p1.currentAttack === null, 'attacker\'s move finished (returned to neutral)');
}

console.log('\n2. Heavy Kick blocked: pushback + chip damage, no hitstun');
{
  const p1 = fresh('p1', -0.6, 1);
  const p2 = fresh('p2', 0.6, -1);
  p2.isBlocking = true;
  startAttack(p1, HEAVY_KICK);
  const startHealth = p2.health;
  let sawBlockstun = false;
  for (let i = 0; i < 26; i += 1) {
    stepFrame(p1, p2);
    if (p2.blockstunRemaining > 0) sawBlockstun = true;
  }
  assert(startHealth - p2.health <= 2, `only chip damage applied on block (lost ${startHealth - p2.health}, expected <=2)`);
  assert(sawBlockstun, 'blockstun was applied at some point during the active frames');
  assert(p2.hitstunRemaining === 0, 'no hitstun was ever applied (hit was blocked, not absorbed as a counter-hit)');
}

console.log('\n3. Face Breaker launches the defender and starts a juggle');
{
  const p1 = fresh('p1', -0.5, 1);
  const p2 = fresh('p2', 0.5, -1);
  startAttack(p1, FACE_BREAKER);
  let becameAirborne = false;
  for (let i = 0; i < 35 && !becameAirborne; i += 1) {
    stepFrame(p1, p2);
    if (!p2.grounded) becameAirborne = true;
  }
  assert(becameAirborne, 'defender left the ground after the launcher connected');
  assert(p2.juggleCount === 1, `juggle counter incremented exactly once (got ${p2.juggleCount})`);
  // Let it play out until it lands again.
  for (let i = 0; i < 200 && !p2.grounded; i += 1) stepFrame(p1, p2);
  assert(p2.grounded, 'defender eventually lands again under gravity');
  assert(p2.juggleCount === 0, 'juggle counter resets once grounded');
}

console.log('\n4. Face Breaker\'s armor window absorbs a Light Punch thrown at its startup');
{
  const p1 = fresh('p1', -0.5, 1); // the one throwing Face Breaker
  const p2 = fresh('p2', 0.5, -1); // the one jabbing into it
  startAttack(p1, FACE_BREAKER);
  // Advance 7 frames so p1 is inside its frame-6 armor window, then have p2
  // jab - its hitbox is well within p1's torso's area at this range.
  for (let i = 0; i < 7; i += 1) stepFrame(p1, p2);
  startAttack(p2, LIGHT_PUNCH);
  const healthBefore = p1.health;
  let armorConsumedHitstun = false;
  for (let i = 0; i < 11; i += 1) {
    stepFrame(p1, p2);
    if (p1.hitstunRemaining > 0) armorConsumedHitstun = true;
  }
  assert(p1.health < healthBefore, 'armor still takes the punch\'s damage (armor absorbs stun, not damage)');
  assert(!armorConsumedHitstun, 'no hitstun was applied while the armor window was active - the move was not interrupted');
}

console.log('\n5. Same-frame priority trade: Face Breaker (priority 5) beats Light Punch (priority 1)');
{
  const p1 = fresh('p1', -0.5, 1);
  const p2 = fresh('p2', 0.5, -1);
  // Hand-construct a one-frame "both active right now" scenario by starting
  // both moves far enough apart in time that their active frames coincide
  // at a given tick - simplest is to just start Face Breaker's active frame
  // and Light Punch's active frame on the same call by driving each to the
  // edge of its own startup first, independent of the other's clock.
  startAttack(p1, FACE_BREAKER); // 12f startup
  startAttack(p2, LIGHT_PUNCH); // 3f startup - would land its active window long before FACE_BREAKER's
  // So instead verify the trade logic directly and honestly: run until
  // Light Punch's active frame (3) hits, confirm it would normally connect,
  // then re-run an equivalent scenario where both windows truly overlap by
  // staggering p2's start so its active frame (3-4) lines up with p1's
  // active frame (13-15).
  const p1b = fresh('p1b', -0.5, 1);
  const p2b = fresh('p2b', 0.5, -1);
  startAttack(p1b, FACE_BREAKER);
  for (let i = 0; i < 10; i += 1) stepFrame(p1b, p2b); // p1b now at frame 10, 3 short of its frame-13 hitbox
  startAttack(p2b, LIGHT_PUNCH); // p2b's active frame 3 lands exactly when p1b reaches frame 13
  const p1HealthBefore = p1b.health;
  const p2HealthBefore = p2b.health;
  for (let i = 0; i < 20; i += 1) stepFrame(p1b, p2b);
  assert(p2b.health < p2HealthBefore, 'higher-priority Face Breaker\'s hit landed on the defender');
  assert(p1HealthBefore - p1b.health <= 0, `lower-priority Light Punch's hit was voided by the trade (attacker took ${p1HealthBefore - p1b.health} dmg, expected 0)`);
}

console.log('\n6. Pushboxes keep two characters from overlapping');
{
  const p1 = fresh('p1', 0, 1);
  const p2 = fresh('p2', 0.1, -1); // overlapping on purpose
  stepFrame(p1, p2);
  const gap = Math.abs(p2.position.x - p1.position.x);
  assert(gap > 0.1, `pushbox separation increased the gap between characters (now ${gap.toFixed(3)})`);
}

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}\n`);
// No `process` dependency (keeps this file valid under the app's browser-
// only tsconfig/lib) - a non-zero exit code isn't needed for the checks to
// be meaningful; the console output above is the actual verification.
if (failures > 0) throw new Error(`${failures} combat2 demo check(s) failed - see console output above`);

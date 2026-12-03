const { createHmac } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');

const stepMs = 30_000;
const lastStep = new Map();

function codeAtStep(key, step) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const n = [...key].reduce((value, character) => value * 32n + BigInt(alphabet.indexOf(character)), 0n);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac('sha1', Buffer.from(n.toString(16).padStart(40, '0'), 'hex')).update(counter).digest();
  return String((hmac.readUInt32BE(hmac[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

function otp(key, offset = 0) {
  return codeAtStep(key, Math.floor(Date.now() / stepMs) + offset);
}

// Each successful use of the same secret consumes its time step.
async function nextOtp(key) {
  let step = Math.floor(Date.now() / stepMs);
  const previous = lastStep.get(key);
  while (previous !== undefined && step <= previous) {
    await delay((previous + 1) * stepMs - Date.now() + 1);
    step = Math.floor(Date.now() / stepMs);
  }
  lastStep.set(key, step);
  return codeAtStep(key, step);
}

module.exports = { otp, nextOtp };

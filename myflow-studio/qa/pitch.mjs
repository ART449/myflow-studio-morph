import assert from 'node:assert/strict';
import {detectPitch, nearestScale} from '../src/audioUtils.js';
import {ESCALAS} from '../src/constants.js';

for (const rate of [44100, 48000]) {
  for (const hz of [0, 82.41, 110, 220, 440, 880]) {
    const analyser = {fftSize:2048, getFloatTimeDomainData(x) {
      for (let i = 0; i < x.length; i++) x[i] = 0.2 * Math.sin(2 * Math.PI * hz * i / rate);
    }};
    const {pitchHz} = detectPitch(analyser, rate);
    console.log(rate, hz, pitchHz.toFixed(3));
    assert(Math.abs(pitchHz - hz) < 0.5);
  }
}
assert.equal(nearestScale(63, ESCALAS.menor), 63);
assert.equal(nearestScale(63, ESCALAS.mayor), 62);

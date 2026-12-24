const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

function level(wav, hz) {
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  const rate = wav.readUInt32LE(24), step = 2 * wav.readUInt16LE(22);
  const count = Math.floor((wav.length - 44) / step);
  assert(count > rate / 2);
  // Integrate magnitudes over 100 ms windows. Mic and recorder have independent clocks.
  const size = Math.floor(rate / 10);
  let x = 0, y = 0, sum = 0;
  for (let i = 0; i < count; i++) {
    const value = wav.readInt16LE(44 + step * i) / 32768;
    const angle = 2 * Math.PI * i * hz / rate;
    x += value * Math.cos(angle);
    y += value * Math.sin(angle);
    if ((i+1) % size === 0) {
      sum += Math.hypot(x, y);
      x = y = 0;
    }
  }
  return 2 * sum / (size * Math.floor(count / size));
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  });
  try {
    const p = await browser.newPage({viewport:{width:390, height:844}});
    const errors = [];

    p.on('pageerror', e => { errors.push(e.message); console.error(e); });
    p.on('dialog', async d => { errors.push(d.message()); await d.dismiss(); });
    await p.route('https://**', r => r.abort());
    p.setDefaultTimeout(15000);
    await p.addInitScript(() => {
      const getMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async constraints => {
        if (!constraints.audio) return getMedia(constraints);
        const ctx = new AudioContext();
        const mic = ctx.createMediaStreamDestination();
        const oscillator = ctx.createOscillator();
        oscillator.frequency.value = 220;
        const gain = ctx.createGain();
        gain.gain.value = 0.15;
        oscillator.connect(gain).connect(mic);
        oscillator.start();
        await ctx.resume();
        window.testMic = { ctx, oscillator, gain, mic };
        return mic.stream;
      };
    });
    await p.goto('http://127.0.0.1:8775/');
    await p.click('#btnStart');
    await p.click('#btnWarm');
    await p.click('#btnWarm');
    await p.waitForFunction(() => document.querySelector('#pitchNote').textContent.includes('A3'));
    await p.locator('#faderCol input').press('End');
    await p.waitForFunction(() => document.querySelector('#label').textContent.includes('PRODUCIDO'));
    await p.locator('#faderCol input').press('Home');
    await p.click('#btnBeat');
    await p.fill('textarea', 'test');
    await p.getByText('Generar beat', {exact:false}).last().click();
    await p.getByText('Probar').click();
    await p.getByText('Detener').last().waitFor();
    await p.click('.beatClose');
    async function download(text) {

      const [file] = await Promise.all([p.waitForEvent("download"), p.getByText(text).click({timeout:4000})]);
      return fs.readFileSync(await file.path());
    }
    for (const mix of [true, false]) {
      await p.click('#btnRec');
      await p.waitForSelector('#btnRec.recording');
      await p.waitForTimeout(1800);
      await p.click('#btnRec');
      await p.waitForSelector('#clipVid');
      if (process.env.QA_CAPTURE) await p.screenshot({path:process.env.QA_CAPTURE});
      const wav = await download('Descargar WAV');
      const amplitude = level(wav, 733);
      const video = await download('Guardar video');
      const mic = level(wav, 220);
      console.log({mix, mic, amplitude, bytes: wav.length, video: video.length});
      assert(mic > .03);
      assert(video.length > 1000);
      assert(mix ? amplitude > .04 : amplitude < .01);
      if (mix) {
        await p.getByText('Otra').click();
        await p.click('#btnBeat');
        await p.getByText('Detener').last().click();
        await p.click('.beatClose');
      } else {
        await p.getByText('Editar audio').click();
        await p.getByText('Procesar').click();
        await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Procesado'));
        assert((await download('Exportar WAV')).length > 44);
      }
    }
    assert.deepEqual(errors, []);
    console.log('PASS');
  } finally { await browser.close(); }
})();

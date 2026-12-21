// Synthesise once per session. Overlapping impacts share a soft peak limit.
export function crashSound(rate: number) {
  const samples = new Float32Array(Math.ceil(rate * 1.65));
  const tau = 2 * Math.PI;
  function hit(start: number, force: number, pitch: number) {
    let rumble = 0,
      grit = 0;
    const offset = Math.round(start * rate);
    for (let i = 0; i < rate * 0.72 && offset + i < samples.length; i++) {
      const t = i / rate;
      const noise = Math.random() * 2 - 1;
      rumble += (noise - rumble) * Math.min(1, (tau * 320) / rate);
      grit += (noise - grit) * Math.min(1, (tau * 3400) / rate);
      // A low thump and a higher crack that carries on phone speakers.
      const thud = Math.sin(
        tau * pitch * (47 * t + 2.8 * (1 - Math.exp(-44 * t))),
      );
      const metal =
        Math.sin(tau * pitch * 337 * t) +
        0.65 * Math.sin(tau * pitch * 713 * t) +
        0.42 * Math.sin(tau * pitch * 1247 * t);
      samples[offset + i] +=
        force *
        Math.min(1, t * 800) *
        ((thud + rumble * 4) * Math.exp(-10 * t) +
          grit * 2.1 * Math.exp(-23 * t) +
          metal * 0.26 * Math.exp(-6 * t));
    }
  }
  hit(0, 1, 1);
  hit(0.108, 0.74, 0.76);
  hit(0.286, 0.59, 1.18);
  for (const delay of [0.41, 0.48, 0.61, 0.79, 0.92, 1.09])
    hit(delay, 0.34 * (1.23 - delay), 1.4 + Math.random());
  let phase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    phase +=
      (tau * (1240 - 540 * t + 48 * Math.sin(69 * t) + 24 * Math.random())) /
      rate;
    const scrape =
      (Math.sin(phase) + 0.5 * Math.sin(phase * 1.039) + Math.random() - 0.5) *
      Math.min(1, t * 5) *
      Math.exp(-4 * t);
    samples[i] =
      0.9 *
      Math.tanh(samples[i] + 0.52 * scrape) *
      Math.min(1, (samples.length - i) / (0.03 * rate));
  }
  return samples;
}

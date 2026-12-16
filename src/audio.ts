// A small original electric-piano loop. Audio is only created on user input.
export function playLoop(meter: { current: AnalyserNode | null }) {
  const ctx = new AudioContext()
  const beat = 60 / 86
  const mix = ctx.createGain()
  mix.gain.value = 0.38
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 256
  analyser.smoothingTimeConstant = 0.55
  meter.current = analyser
  mix.connect(analyser).connect(ctx.destination)
  const delay = ctx.createDelay()
  delay.delayTime.value = 0.75 * beat
  const send = ctx.createGain()
  send.gain.value = 0.21
  send.connect(delay).connect(mix)
  const buffer = ctx.createBuffer(1, ctx.sampleRate / 5, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function note(midi: number, t: number, life: number, vol: number, accent = false) {
    const key = ctx.createOscillator(),
      env = ctx.createGain()
    key.type = accent ? 'triangle' : 'sine'
    key.frequency.value = 440 * Math.pow(2, (midi - 69) / 12)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(vol, t + 0.024)
    env.gain.exponentialRampToValueAtTime(0.0001, t + life)
    key.connect(env).connect(mix)
    if (midi > 60) env.connect(send)
    key.start(t)
    key.stop(t + life)
  }
  function hat(t: number, snare: boolean) {
    const noise = ctx.createBufferSource(),
      env = ctx.createGain(),
      filter = ctx.createBiquadFilter()
    noise.buffer = buffer
    filter.type = snare ? 'bandpass' : 'highpass'
    filter.frequency.value = snare ? 1600 : 7800
    env.gain.setValueAtTime(snare ? 0.085 : 0.045, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + (snare ? 0.17 : 0.085))
    noise.connect(filter).connect(env).connect(mix)
    noise.start(t)
    noise.stop(t + 0.2)
  }
  function kick(t: number) {
    const drum = ctx.createOscillator(),
      env = ctx.createGain()
    drum.frequency.setValueAtTime(130, t)
    drum.frequency.exponentialRampToValueAtTime(49, t + 0.1)
    env.gain.setValueAtTime(0.35, t)
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
    drum.connect(env).connect(mix)
    drum.start(t)
    drum.stop(t + 0.45)
  }
  const chords = [
    [41, 57, 60, 64, 67],
    [40, 55, 59, 62, 65],
    [38, 53, 57, 60, 64],
    [36, 52, 55, 59, 62],
  ]
  const tune = [
    76, 0, 79, 81, 0, 79, 0, 72, 0, 71, 0, 74, 76, 0, 0, 0, 72, 0, 76, 0, 77, 0, 76, 72, 71, 0, 67, 0, 0, 0,
    0, 72,
  ]
  let step = 0,
    next = ctx.currentTime + 0.04
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.04
    while (next < ctx.currentTime + 0.28) {
      const i = step % 8,
        t = next + (i % 2 ? 0.045 : 0)
      const [bass, ...keys] = chords[Math.floor(step / 8) % 4]
      if (i === 0 || i === 5) {
        kick(t)
        note(bass, t, beat * 3, 0.18)
        keys.forEach((k, j) => note(k, t + j * 0.017, i ? 1.2 : 3.4, i ? 0.044 : 0.11))
      }
      hat(t, i === 2 || i === 6)
      const melody = tune[step % 32]
      if (melody) note(melody, t, 1.4, 0.067, true)
      step++
      next += beat / 2
    }
  }
  void ctx.resume()
  schedule()
  const timer = window.setInterval(schedule, 100)
  return () => {
    meter.current = null
    clearInterval(timer)
    mix.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.038)
    setTimeout(() => void ctx.close(), 240)
  }
}

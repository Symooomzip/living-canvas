// Repeating ink and paper textures. A fixed seed keeps the print stable across reloads.
export function preparePrint() {
  let seed = 1285
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  const size = 512
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  // Hand the texture over as a short blob: link, not a data: URL. These variables are
  // inherited by every element, and with a megabyte-long data: string each URL change
  // (the Projects carousel updates the hash on every slide) re-parsed it everywhere,
  // stalling a frame for ~400 ms.
  const tile = (prop: string) => {
    const data = atob(canvas.toDataURL().split(',')[1])
    const bytes = new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i)
    const link = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
    document.documentElement.style.setProperty(prop, `url("${link}")`)
  }
  const image = ctx.createImageData(size, size)
  const pixels = image.data
  for (let i = 0; i < pixels.length; i += 4) {
    const shade = random() * 255
    pixels.set([shade, shade, shade, 255], i)
  }
  ctx.putImageData(image, 0, 0)
  ctx.lineWidth = 0.55
  for (let i = 0; i < 1300; i++) {
    const x = random() * size,
      y = random() * size
    ctx.beginPath()
    ctx.strokeStyle = random() > 0.5 ? '#ffffffac' : '#00000085'
    ctx.moveTo(x, y)
    ctx.lineTo(x + 14 * random() - 7, y + 11 * random() - 5.5)
    ctx.stroke()
  }
  tile('--paper')
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 5500; i++) {
    const x = random() * size,
      y = random() * size,
      cluster = i % 8 === 0
    const n = cluster ? 12 : 1
    for (let j = 0; j < n; j++) {
      const w = cluster ? random() ** 3 * 2 + 0.24 : random() * 0.95
      ctx.globalAlpha = random() * 0.83 + 0.07
      ctx.fillRect(x + random() * 9, y + random() * 12, w, w * (random() + 0.5))
    }
  }
  tile('--ink')
}

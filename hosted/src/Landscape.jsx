import { memo, useEffect, useRef } from 'react'

// A still, seeded illustration. Redraw only when the canvas changes size.
function paint(canvas) {
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  if (!w || !h) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  let seed = 7723
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }

  const horizon = h * 0.76
  const sunX = w * 0.755
  const sunY = h * 0.534
  const unit = Math.min(w / 1230, h / 325)
  function wash(y1, y2, stops) {
    const g = ctx.createLinearGradient(0, y1, 0, y2)
    stops.forEach(([offset, color]) => g.addColorStop(offset, color))
    return g
  }
  function oval(x, y, a, b, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function shape(points, color) {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }

  // Peach sky, a low saffron sun, and fine streaks of cloud.
  ctx.fillStyle = wash(0, horizon, [[0,'#fff9ef00'],[0.45,'#ffe8d6'],[0.83,'#ffcfaf'],[1,'#ffdcc5']])
  ctx.fillRect(0, 0, w, horizon)
  const halo = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.86)
  halo.addColorStop(0, '#ffbb729e')
  halo.addColorStop(1, '#ffe3bf00')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, w, horizon)
  const radius = Math.min(w * 0.056, h * 0.114)
  oval(sunX, sunY, radius, radius, wash(sunY-radius, sunY+radius, [[0,'#ff864b'],[1,'#ffb365']]))
  for (let i = 0; i < 44; i++) {
    const x = random() * w
    const y = (0.27 + random() * 0.39) * h
    oval(x, y, random() * w * 0.095, random() * h * 0.006, '#fff8ec4a')
  }

  // Interpolate the art-directed ridgelines, then add finer crags.
  function ridge(heights, top, base, roughness, end = horizon + 1) {
    const ripple = Array.from({length: 8}, (_, i) => {
      const samples = Array.from({length: 2 ** (i+3) + 1}, () => random() - 0.5)
      return { samples, weight: 0.65 ** i }
    })
    function interpolate(values, u) {
      const n = u * (values.length - 1)
      const i = Math.min(Math.floor(n), values.length - 2)
      return values[i] + (values[i + 1] - values[i]) * (n - i)
    }
    const points = [[0, end]]
    for (let x = 0; x <= w; x++) {
      const u = x / w
      let y = interpolate(heights, u)
      for (const layer of ripple) y += roughness * layer.weight * interpolate(layer.samples, u)
      points.push([x, Math.min(h * y, end)])
    }
    points.push([w, end])
    shape(points, wash(h * Math.min(...heights), end, [[0, top],[1, base]]))
    return x => points[Math.round(x) + 1][1]
  }
  ridge([.35,.44,.32,.43,.49,.44,.57,.5,.58,.6,.55,.62,.59,.47,.44,.38,.33], '#e1b5b3', '#ffd5bd', .064)
  ridge([.48,.41,.51,.47,.56,.59,.57,.63,.56,.64,.68,.64,.66,.57,.54,.47,.39], '#c3aaca', '#f6c8bb', .065)
  ridge([.47,.49,.54,.59,.6,.63,.66,.69,.66,.65,.71,.7,.68,.65,.58,.54,.52], '#9d9cca', '#e5c1c2', .05)
  ridge([.47,.54,.58,.62,.68,.69,.73,.76,.75,.71,.75,.76,.75,.68,.66,.56,.49], '#707fc0', '#b6afd2', .03)
  ridge([.59,.64,.69,.72,.74,.76,.77,.78,.77,.79,.76,.75,.75,.74,.69,.61,.55], '#596cb1', '#979fcd', .023)

  // Water and broken reflections.
  ctx.fillStyle = wash(horizon, h, [[0,'#ffe0c9'],[0.32,'#e6c9c9'],[1,'#a0addb']])
  ctx.fillRect(0, horizon, w, h - horizon)
  for (let i = 0; i < w * 0.9; i++) {
    const y = random()
    const x = random() * w
    const bright = Math.abs(x - sunX) < w * (0.032 + 0.042 * random())
    ctx.fillStyle = bright ? '#fff0bcaa' : random() < 0.5 ? '#fff5e853' : '#6667a023'
    ctx.fillRect(x, horizon + y * (h - horizon), (random() + 0.08) * w * 0.037, random() + 0.22)
  }
  // Stepped banks with trees and a small domed pavilion.
  function tree(x, y, size, color) {
    ctx.fillStyle = color
    ctx.fillRect(x - size * .045, y - size * .8, size * .09, size * .85)
    for (let i = 0; i < 28; i++) {
      const angle = random() * Math.PI * 2
      const d = random() * size * 0.47
      const r = size * (0.09 + random() * 0.14)
      oval(x + Math.cos(angle)*d, y - size * 0.71 + Math.sin(angle)*d*.72, r, r*.85, color)
    }
  }
  function pavilion(x, y, size, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    ctx.fillStyle = color
    ctx.fillRect(-18,-4,36,6)
    ctx.fillRect(-16,-7,32,4)
    for (const i of [-13,-5,3,11]) ctx.fillRect(i, -24, 2, 18)
    ctx.fillRect(-16,-25,32,3)
    shape([[-20,-25],[-12,-28],[12,-28],[20,-25]], color)
    ctx.beginPath()
    ctx.moveTo(-11,-27)
    ctx.bezierCurveTo(-12,-37,-3,-36,0,-43)
    ctx.bezierCurveTo(3,-36,12,-37,11,-27)
    ctx.fill()
    ctx.fillRect(-.65,-48,1.3,7)
    oval(0,-43,1.8,1.8,color)
    ctx.restore()
  }
  const bank = ridge([.62,.68,.74,.76,.81,.84,.9,.96,1.03,1.08,1.02,.95,.9,.88,.8,.76,.68], '#465da5','#727fc2',.018, h)
  const size = Math.max(.54, unit)
  for (let i=0; i<330; i++) {
    const x = (random() < .6 ? random() * .38 : 1-random()*.21) * w
    const d = Math.abs(x/w-.55)
    tree(x, bank(x), (2 + random()**3 * 41*d) * size, '#475ea1')
  }
  const px = w * .157
  pavilion(px, bank(px) + 3, size, '#354984')
  tree(px - size*37, bank(px-size*37), size*34, '#394f8d')
  const front = ridge([.72,.74,.84,.9,.93,1,1.04,1.1,1.12,1.08,1.1,1.07,1.01,.97,.89,.82,.72], '#2f468a','#526ab0',.033,h)
  for (let i=0; i<285; i++) {
    const x = (random() < .53 ? random() * .31 : 1-random()*.225) * w
    const edge = (Math.abs(x/w-.5)*2)**5
    tree(x, front(x)+4, size*(7 + random()**3 * edge * 74), '#304984')
  }
  // A flock in the clear sky.
  for (const [u, v, s, a] of [[.19,.31,1,-.1],[.216,.36,.63,.15],[.233,.26,.8,-.17],[.255,.32,.6,.25],[.267,.235,.46,-.22]]) {
    ctx.save()
    ctx.translate(u*w, v*h)
    ctx.rotate(a)
    ctx.scale(s*size, s*size)
    ctx.beginPath()
    ctx.moveTo(-10,-4)
    ctx.quadraticCurveTo(-3,-4,0,1)
    ctx.quadraticCurveTo(4,-4,10,-3)
    ctx.quadraticCurveTo(3,-2,0,4)
    ctx.quadraticCurveTo(-4,-2,-10,-4)
    ctx.fillStyle = '#495278'
    ctx.fill()
    ctx.restore()
  }
  // A small grain tile keeps the paper texture inexpensive on large screens.
  const tile = document.createElement('canvas')
  tile.width = tile.height = 160
  const tc = tile.getContext('2d')
  const grain = tc.createImageData(160,160)
  for (let i=0; i<grain.data.length; i+=4) {
    grain.data[i] = grain.data[i+1] = grain.data[i+2] = random() < .5 ? 0 : 255
    grain.data[i+3] = random()*15
  }
  tc.putImageData(grain,0,0)
  ctx.fillStyle = ctx.createPattern(tile,'repeat')
  ctx.fillRect(0,0,w,h)
}

export default memo(function Landscape() {
  const canvas = useRef(null)
  useEffect(() => {
    const observer = new ResizeObserver(() => paint(canvas.current))
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [])
  return <canvas ref={canvas} className="landscape" aria-hidden="true" />
})

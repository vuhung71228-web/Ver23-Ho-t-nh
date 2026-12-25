"use client"

import { useEffect, useMemo, useRef } from "react"
import { cn } from "@/lib/utils"

export type UltTitleMode = "side" | "slash"

export interface UltTitleOverlayProps {
  mode: UltTitleMode
  unitName: string
  skillName: string
  title: string
  color: string
  secondaryColor?: string
  side: "player" | "enemy"
  durMs?: number
  reducedMotion?: boolean
  showParticles?: boolean
  /** Deterministic progress [0..1] for inspection/preview frame capture */
  progress?: number | null
  /** Optional class override when embedded in preview cards instead of combat arena */
  className?: string
  /** Optional compact sizing override */
  compact?: boolean
}

interface RGB {
  r: number
  g: number
  b: number
}

interface Particle {
  xFrac: number
  yFrac: number
  vx: number
  vy: number
  size: number
  phase: number
  freq: number
  birth: number
  life: number
  swayAmp: number
  bright: number
  bokeh: boolean
}

interface BurstSpark {
  angle: number
  speed: number
  len: number
  life: number
  bright: number
  sideSign: number
}

const BLEED_X = 72
const BLEED_Y = 48

const DEFAULT_ACCENT: RGB = { r: 242, g: 184, b: 78 }
const DEFAULT_LIGHT: RGB = { r: 255, g: 242, b: 206 }
const WHITE: RGB = { r: 255, g: 254, b: 250 }

function parseColor(hex: string | undefined, fallback: RGB): RGB {
  if (!hex) return fallback
  const s = hex.trim().replace(/^#/, "")
  if (s.length === 3) {
    const r = parseInt(s[0] + s[0], 16)
    const g = parseInt(s[1] + s[1], 16)
    const b = parseInt(s[2] + s[2], 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b }
  }
  if (s.length >= 6) {
    const r = parseInt(s.slice(0, 2), 16)
    const g = parseInt(s.slice(2, 4), 16)
    const b = parseInt(s.slice(4, 6), 16)
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b }
  }
  return fallback
}

function rgba(c: RGB, a: number): string {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t))
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function seg(u: number, start: number, end: number): number {
  return clamp01((u - start) / Math.max(0.0001, end - start))
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4)
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function easeInCubic(t: number): number {
  return t * t * t
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2
}

function splitGraphemes(text: string): string[] {
  const normalized = text.normalize("NFC")
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segm = new Intl.Segmenter("vi", { granularity: "grapheme" })
    return Array.from(segm.segment(normalized), (s) => s.segment)
  }
  return Array.from(normalized)
}

function hashSeed(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function makeRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function buildParticles(count: number, seed: number, isSide: boolean): Particle[] {
  const rng = makeRng(seed)
  const list: Particle[] = []
  for (let i = 0; i < count; i++) {
    const bokeh = i < Math.floor(count * 0.28)
    if (isSide) {
      list.push({
        xFrac: rng() * 0.85,
        yFrac: 0.14 + rng() * 0.72,
        vx: (bokeh ? 10 : 22) + rng() * (bokeh ? 24 : 52),
        vy: -(bokeh ? 8 : 14) - rng() * (bokeh ? 18 : 34),
        size: bokeh ? 2.6 + rng() * 2.8 : 0.9 + rng() * 1.9,
        phase: rng() * Math.PI * 2,
        freq: 3.4 + rng() * 5.2,
        birth: 0.04 + rng() * 0.44,
        life: 0.34 + rng() * 0.38,
        swayAmp: 2.5 + rng() * 6.5,
        bright: bokeh ? 0.22 + rng() * 0.22 : 0.65 + rng() * 0.35,
        bokeh,
      })
    } else {
      list.push({
        xFrac: 0.06 + rng() * 0.88,
        yFrac: 0.18 + rng() * 0.66,
        vx: (rng() - 0.5) * 34,
        vy: -(bokeh ? 8 : 16) - rng() * (bokeh ? 16 : 36),
        size: bokeh ? 2.6 + rng() * 3.0 : 0.9 + rng() * 2.0,
        phase: rng() * Math.PI * 2,
        freq: 3.2 + rng() * 5.4,
        birth: 0.04 + rng() * 0.44,
        life: 0.34 + rng() * 0.38,
        swayAmp: 2.5 + rng() * 7.0,
        bright: bokeh ? 0.2 + rng() * 0.22 : 0.68 + rng() * 0.32,
        bokeh,
      })
    }
  }
  return list
}

function buildBurstSparks(count: number, seed: number): BurstSpark[] {
  const rng = makeRng(seed + 9173)
  const list: BurstSpark[] = []
  for (let i = 0; i < count; i++) {
    const sideSign = i % 2 === 0 ? 1 : -1
    list.push({
      angle: (rng() - 0.5) * 0.32,
      speed: 65 + rng() * 115,
      len: 10 + rng() * 18,
      life: 0.18 + rng() * 0.14,
      bright: 0.65 + rng() * 0.35,
      sideSign,
    })
  }
  return list
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  coreR: number,
  accent: RGB,
  alpha: number,
  rotateRad = 0,
) {
  if (alpha <= 0.005 || (rx <= 0.6 && ry <= 0.6)) return
  ctx.save()
  ctx.translate(cx, cy)
  if (rotateRad !== 0) ctx.rotate(rotateRad)

  // Soft outer luminous halo
  const haloR = Math.max(rx, ry) * 0.92
  if (haloR > 1.5) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, haloR)
    g.addColorStop(0, rgba(mixRgb(accent, WHITE, 0.78), alpha * 0.85))
    g.addColorStop(0.2, rgba(mixRgb(accent, WHITE, 0.22), alpha * 0.46))
    g.addColorStop(0.5, rgba(accent, alpha * 0.14))
    g.addColorStop(1, rgba(accent, 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(0, 0, haloR, 0, Math.PI * 2)
    ctx.fill()
  }

  // Horizontal tapered needle spike
  if (rx > 1.5) {
    const gx = ctx.createLinearGradient(-rx, 0, rx, 0)
    gx.addColorStop(0, rgba(accent, 0))
    gx.addColorStop(0.28, rgba(accent, alpha * 0.72))
    gx.addColorStop(0.5, rgba(WHITE, alpha))
    gx.addColorStop(0.72, rgba(accent, alpha * 0.72))
    gx.addColorStop(1, rgba(accent, 0))
    ctx.fillStyle = gx
    const t = Math.max(0.85, coreR * 0.34)
    ctx.beginPath()
    ctx.moveTo(-rx, 0)
    ctx.quadraticCurveTo(0, -t, rx, 0)
    ctx.quadraticCurveTo(0, t, -rx, 0)
    ctx.fill()
  }

  // Vertical tapered needle spike
  if (ry > 1.5) {
    const gy = ctx.createLinearGradient(0, -ry, 0, ry)
    gy.addColorStop(0, rgba(accent, 0))
    gy.addColorStop(0.28, rgba(accent, alpha * 0.72))
    gy.addColorStop(0.5, rgba(WHITE, alpha))
    gy.addColorStop(0.72, rgba(accent, alpha * 0.72))
    gy.addColorStop(1, rgba(accent, 0))
    ctx.fillStyle = gy
    const t = Math.max(0.85, coreR * 0.34)
    ctx.beginPath()
    ctx.moveTo(0, -ry)
    ctx.quadraticCurveTo(t, 0, 0, ry)
    ctx.quadraticCurveTo(-t, 0, 0, -ry)
    ctx.fill()
  }

  // Subtle diagonal micro-rays for jewel-like luxury flare
  const diagR = Math.min(rx, ry) * 0.42
  if (diagR > 4) {
    ctx.strokeStyle = rgba(mixRgb(accent, WHITE, 0.55), alpha * 0.42)
    ctx.lineWidth = Math.max(0.7, coreR * 0.16)
    ctx.beginPath()
    ctx.moveTo(-diagR, -diagR)
    ctx.lineTo(diagR, diagR)
    ctx.moveTo(diagR, -diagR)
    ctx.lineTo(-diagR, diagR)
    ctx.stroke()
  }

  // Crisp inner diamond crystal core
  if (coreR > 0.6) {
    ctx.fillStyle = rgba(WHITE, Math.min(1, alpha * 1.2))
    ctx.beginPath()
    ctx.moveTo(0, -coreR * 1.1)
    ctx.lineTo(coreR * 0.8, 0)
    ctx.lineTo(0, coreR * 1.1)
    ctx.lineTo(-coreR * 0.8, 0)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}

function drawMicroDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  accent: RGB,
  alpha: number,
) {
  if (alpha <= 0.01 || r <= 0.3) return
  ctx.save()
  // Soft tiny glow behind diamond
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 3.4)
  g.addColorStop(0, rgba(mixRgb(accent, WHITE, 0.5), alpha * 0.55))
  g.addColorStop(1, rgba(accent, 0))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(cx, cy, r * 3.4, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = rgba(mixRgb(accent, WHITE, 0.72), alpha)
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r * 1.15, cy)
  ctx.lineTo(cx, cy + r)
  ctx.lineTo(cx - r * 1.15, cy)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawEmber(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  accent: RGB,
  alpha: number,
  bokeh: boolean,
) {
  if (alpha <= 0.01) return
  // Fast layered arc glow (avoids allocating 26+ radial gradients every single frame!)
  if (bokeh) {
    ctx.fillStyle = rgba(accent, alpha * 0.16)
    ctx.beginPath()
    ctx.arc(x, y, r * 2.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rgba(mixRgb(accent, WHITE, 0.25), alpha * 0.42)
    ctx.beginPath()
    ctx.arc(x, y, r * 1.25, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fillStyle = rgba(accent, alpha * 0.22)
    ctx.beginPath()
    ctx.arc(x, y, r * 2.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rgba(mixRgb(accent, WHITE, 0.55), alpha * 0.65)
    ctx.beginPath()
    ctx.arc(x, y, r * 1.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rgba(WHITE, alpha)
    ctx.beginPath()
    ctx.arc(x, y, r * 0.68, 0, Math.PI * 2)
    ctx.fill()
    if (r > 1.45 && alpha > 0.35) {
      const spike = r * 2.4
      ctx.strokeStyle = rgba(WHITE, alpha * 0.58)
      ctx.lineWidth = 0.7
      ctx.beginPath()
      ctx.moveTo(x - spike, y)
      ctx.lineTo(x + spike, y)
      ctx.moveTo(x, y - spike)
      ctx.lineTo(x, y + spike)
      ctx.stroke()
    }
  }
}

export function UltTitleOverlay({
  mode,
  unitName,
  skillName,
  title,
  color,
  secondaryColor,
  side,
  durMs = 1850,
  reducedMotion = false,
  showParticles = true,
  progress = null,
  className,
  compact = false,
}: UltTitleOverlayProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const innerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const mistRef = useRef<HTMLDivElement | null>(null)
  const metaRef = useRef<HTMLDivElement | null>(null)
  const titleWrapRef = useRef<HTMLDivElement | null>(null)
  const faceRowRef = useRef<HTMLDivElement | null>(null)
  const glowRefs = useRef<Array<HTMLSpanElement | null>>([])
  const faceRefs = useRef<Array<HTMLSpanElement | null>>([])

  const renderFnRef = useRef<((rawU: number) => void) | null>(null)
  const latestURef = useRef<number>(progress ?? (reducedMotion ? 0.55 : 0))
  const isControlledRef = useRef<boolean>(progress !== null)
  isControlledRef.current = progress !== null

  const displayTitle = useMemo(() => (title || skillName).trim().toUpperCase(), [title, skillName])
  const metaLine = useMemo(() => `${unitName} · ${skillName}`.toUpperCase(), [unitName, skillName])
  const graphemes = useMemo(() => splitGraphemes(displayTitle), [displayTitle])
  const accent = useMemo(() => parseColor(color, DEFAULT_ACCENT), [color])
  const light = useMemo(() => parseColor(secondaryColor, DEFAULT_LIGHT), [secondaryColor])
  const seed = useMemo(() => hashSeed(`${displayTitle}-${mode}-${side}`), [displayTitle, mode, side])
  const particles = useMemo(
    () => buildParticles(mode === "slash" ? 26 : 20, seed, mode === "side"),
    [seed, mode],
  )
  const burstSparks = useMemo(() => buildBurstSparks(mode === "slash" ? 12 : 9, seed), [seed, mode])

  const isEnemy = side === "enemy"
  const effectiveDurMs = Math.max(1500, durMs)

  // Sculpted liquid-metal static gradient (avoids per-frame background-clip:text CPU rasterization!)
  const faceGradient = useMemo(() => {
    const baseTop = "#fffefb"
    const baseUpper = rgba(mixRgb(light, WHITE, 0.38), 1)
    const baseMid = rgba(mixRgb(accent, light, 0.48), 1)
    const baseLow = rgba(mixRgb(accent, { r: 62, g: 36, b: 14 }, 0.14), 1)
    return `linear-gradient(180deg, ${baseTop} 6%, ${baseUpper} 34%, ${baseMid} 64%, ${baseLow} 100%)`
  }, [accent, light])

  const glowShadow = useMemo(() => {
    return `0 2px 6px rgba(0,0,0,0.92), 0 0 12px ${rgba(accent, 0.52)}`
  }, [accent])

  // Build render function (stable for a given config; decoupled from `progress` ticks!)
  useEffect(() => {
    const inner = innerRef.current
    const canvas = canvasRef.current
    if (!inner || !canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let metrics = {
      cssW: 320,
      cssH: 140,
      dpr: 1,
      inLeft: BLEED_X,
      inRight: 320 - BLEED_X,
      inTop: BLEED_Y,
      inBot: 140 - BLEED_Y,
      inW: 320 - BLEED_X * 2,
      tLeft: BLEED_X + 24,
      tRight: 320 - BLEED_X - 24,
      tTop: BLEED_Y + 18,
      tBot: 140 - BLEED_Y - 8,
      tW: 160,
      tH: 28,
      tCenterX: 160,
    }

    const measureLayout = () => {
      const canvasRect = canvas.getBoundingClientRect()
      const cssW = Math.max(120, Math.round(canvasRect.width))
      const cssH = Math.max(80, Math.round(canvasRect.height))
      const dpr = Math.min(1.25, window.devicePixelRatio || 1)
      const pxW = Math.round(cssW * dpr)
      const pxH = Math.round(cssH * dpr)
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW
        canvas.height = pxH
      }
      const innerRect = inner.getBoundingClientRect()
      const titleRect = faceRowRef.current?.getBoundingClientRect()
      const inLeft = innerRect.left - canvasRect.left
      const inRight = innerRect.right - canvasRect.left
      const inTop = innerRect.top - canvasRect.top
      const inBot = innerRect.bottom - canvasRect.top
      const inW = innerRect.width
      const tLeft = titleRect ? titleRect.left - canvasRect.left : inLeft + 24
      const tRight = titleRect ? titleRect.right - canvasRect.left : inRight - 24
      const tTop = titleRect ? titleRect.top - canvasRect.top : inTop + 18
      const tBot = titleRect ? titleRect.bottom - canvasRect.top : inBot - 8
      const tW = titleRect ? titleRect.width : Math.max(80, inW - 48)
      const tH = titleRect ? titleRect.height : 28
      metrics = {
        cssW,
        cssH,
        dpr,
        inLeft,
        inRight,
        inTop,
        inBot,
        inW,
        tLeft,
        tRight,
        tTop,
        tBot,
        tW,
        tH,
        tCenterX: (tLeft + tRight) * 0.5,
      }
    }

    measureLayout()

    const n = graphemes.length
    const centerIdx = (n - 1) / 2

    const renderFrame = (rawU: number) => {
      latestURef.current = rawU
      const u = clamp01(rawU)
      const isStatic = reducedMotion && !isControlledRef.current

      // Read cached geometry — ZERO forced synchronous layout per frame!
      const { cssW, cssH, dpr, inW, tLeft, tRight, tTop, tBot, tW, tH, tCenterX } = metrics

      // Smooth final release window (keeps scrim rich while exit particles shine, then completely dark at 0.995)
      const tailFade = isStatic ? 0 : easeInCubic(seg(u, 0.88, 0.995))
      const masterAlpha = isStatic ? 1 : 1 - tailFade

      // Atmospheric soft feathered scrim (zero box edges)
      if (mistRef.current) {
        const mistIn = isStatic ? 1 : easeOutCubic(seg(u, 0.0, 0.16))
        const mistOut = isStatic ? 0 : easeInCubic(seg(u, 0.78, 0.97))
        const mistAlpha = mistIn * (1 - mistOut)
        mistRef.current.style.opacity = mistAlpha.toFixed(3)
        if (mode === "slash") {
          const sx = isStatic ? 1 : (0.45 + 0.55 * easeOutExpo(seg(u, 0.0, 0.20))) * (1 - mistOut * 0.45)
          mistRef.current.style.transform = `scale3d(${sx.toFixed(4)}, 1, 1)`
        } else {
          const sx = isStatic ? 1 : (0.22 + 0.78 * easeOutExpo(seg(u, 0.02, 0.24))) * (1 - mistOut * 0.65)
          mistRef.current.style.transform = `scale3d(${sx.toFixed(4)}, 1, 1)`
        }
      }

      // Synchronized double liquid-metal specular wave across the longer charge-up hold
      let sweepX = -0.35
      let waveActive = 0
      if (isStatic) {
        sweepX = 0.5
        waveActive = 0.5
      } else if (u >= 0.25 && u <= 0.49) {
        const wt = easeInOutSine(seg(u, 0.25, 0.49))
        sweepX = mode === "side" && isEnemy ? 1.24 - 1.48 * wt : -0.24 + 1.48 * wt
        waveActive = Math.sin(seg(u, 0.25, 0.49) * Math.PI)
      } else if (u > 0.49 && u <= 0.70) {
        const wt = easeInOutSine(seg(u, 0.49, 0.70))
        sweepX = mode === "side" && isEnemy ? -0.22 + 1.46 * wt : 1.22 - 1.46 * wt
        waveActive = Math.sin(seg(u, 0.49, 0.70) * Math.PI) * 0.8
      }

      // Meta subtitle choreography (lifts / pulls back during exit!)
      if (metaRef.current) {
        const mIn = isStatic ? 1 : easeOutQuart(seg(u, 0.09, 0.28))
        const mOut = isStatic ? 0 : easeInCubic(seg(u, 0.70, 0.83))
        const mAlpha = mIn * (1 - mOut) * 0.94
        metaRef.current.style.opacity = mAlpha.toFixed(3)
        if (mode === "slash") {
          const ty = isStatic ? 0 : (1 - mIn) * 5 - mOut * 10
          metaRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`
        } else {
          const dir = isEnemy ? 1 : -1
          const tx = isStatic ? 0 : (1 - mIn) * 14 * dir - mOut * 22 * dir
          metaRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0)`
        }
      }

      // Title container GPU transform-only shift + pure numeric wipeFrac for Canvas light curtain (zero maskImage repaint!)
      let wipeFrac = 1
      let exitWipeFrac = 0
      if (titleWrapRef.current) {
        if (mode === "side") {
          const revealWipe = isStatic ? 1 : easeOutCubic(seg(u, 0.045, 0.28))
          exitWipeFrac = isStatic ? 0 : easeInCubic(seg(u, 0.70, 0.91))
          wipeFrac = revealWipe * (1 - exitWipeFrac)
          const dir = isEnemy ? 1 : -1
          const tx = isStatic ? 0 : exitWipeFrac * 12 * dir
          titleWrapRef.current.style.transform = `translate3d(${tx.toFixed(2)}px, ${(-exitWipeFrac * 2).toFixed(2)}px, 0)`
          titleWrapRef.current.style.opacity = masterAlpha.toFixed(3)
        } else {
          const ty = isStatic ? 0 : -easeInCubic(seg(u, 0.76, 0.95)) * 4
          titleWrapRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0)`
          titleWrapRef.current.style.opacity = masterAlpha.toFixed(3)
        }
      }

      // Per-grapheme buttery GPU enter + staggered dramatic exit!
      const maxSpread = compact ? 3.8 : 6.0
      for (let i = 0; i < n; i++) {
        const gEl = glowRefs.current[i]
        const fEl = faceRefs.current[i]
        if (!gEl && !fEl) continue

        let tx = 0
        let ty = 0
        let sc = 1
        let op = 1

        if (!isStatic) {
          if (mode === "slash") {
            const dist = Math.abs(i - centerIdx)
            const normDist = centerIdx > 0 ? dist / centerIdx : 0
            // Enter: outer to center converge
            const start = 0.06 + normDist * 0.06
            const end = start + 0.16
            const p = easeOutQuart(seg(u, start, end))
            const dirFromCenter = i < centerIdx ? -1 : i > centerIdx ? 1 : 0
            // Exit: dramatic outer-wing-first lift & scatter upward (center holds longest!)
            const exStart = 0.71 + (1 - normDist) * 0.085
            const exEnd = exStart + 0.13
            const exP = easeInCubic(seg(u, exStart, exEnd))
            const exOp = 1 - easeInCubic(seg(u, exStart, exEnd))

            tx = dirFromCenter * ((1 - p) * (maxSpread + normDist * (compact ? 11 : 19)) + exP * (compact ? 12 : 18) * (0.45 + normDist * 0.75))
            ty = (1 - p) * 2.8 - exP * (compact ? 14 : 20)
            sc = 1 + (1 - p) * 0.11 + exP * 0.12
            op = easeOutCubic(seg(u, start, start + 0.085)) * exOp
          } else {
            const ordered = isEnemy ? n - 1 - i : i
            const frac = n > 1 ? ordered / (n - 1) : 0
            // Enter: pull out from spire
            const start = 0.045 + frac * 0.145
            const end = start + 0.15
            const p = easeOutQuart(seg(u, start, end))
            const dir = isEnemy ? 1 : -1
            // Exit: reverse pull straight BACK into the spire (far edge leaves first!)
            const exStart = 0.70 + (1 - frac) * 0.095
            const exEnd = exStart + 0.125
            const exP = easeInCubic(seg(u, exStart, exEnd))
            const exOp = 1 - easeInCubic(seg(u, exStart, exEnd))

            tx = ((1 - p) * (compact ? 9 : 15) + exP * (compact ? 20 : 30)) * dir
            ty = (1 - p) * 1.6 - exP * 3.5
            sc = 1 + (1 - p) * 0.07 - exP * 0.08
            op = easeOutCubic(seg(u, start, start + 0.085)) * exOp
          }
        }

        const tr = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`
        if (gEl) {
          gEl.style.transform = tr
          gEl.style.opacity = op.toFixed(3)
        }
        if (fEl) {
          fEl.style.transform = tr
          fEl.style.opacity = op.toFixed(3)
        }
      }

      // ── HIGH-DPI ADDITIVE CANVAS VFX LAYER ─────────────────────────────────
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssW, cssH)
      ctx.globalCompositeOperation = "lighter"

      if (mode === "slash") {
        const cx = tCenterX
        const ruleY = tBot + (compact ? 4 : 6)
        const topY = tTop - (compact ? 15 : 19)
        const halfSpan = Math.min(inW * 0.49, tW * 0.54 + (compact ? 26 : 36))

        // Subtle golden sun-ray fan during Beat 0 ignition
        if (!isStatic && u < 0.24) {
          const rayT = seg(u, 0.0, 0.24)
          const rayA = Math.sin(rayT * Math.PI) * 0.24
          const rayLen = (compact ? 58 : 88) * (0.4 + 0.6 * easeOutExpo(rayT))
          ctx.save()
          ctx.translate(cx, ruleY)
          for (let r = 0; r < 6; r++) {
            const ang = (r / 6) * Math.PI * 2 + 0.28
            const gx = Math.cos(ang) * rayLen
            const gy = Math.sin(ang) * rayLen * 0.52
            const gr = ctx.createLinearGradient(0, 0, gx, gy)
            gr.addColorStop(0, rgba(mixRgb(accent, WHITE, 0.5), rayA))
            gr.addColorStop(1, rgba(accent, 0))
            ctx.strokeStyle = gr
            ctx.lineWidth = r % 2 === 0 ? 1.8 : 1.0
            ctx.beginPath()
            ctx.moveTo(0, 0)
            ctx.lineTo(gx, gy)
            ctx.stroke()
          }
          ctx.restore()
        }

        // Upper whisper-thin crown hairline + center tiny diamond jewel (retracts cleanly on exit!)
        const topRuleIn = isStatic ? 1 : easeOutExpo(seg(u, 0.10, 0.30))
        const topRuleOut = isStatic ? 1 : 1 - easeInCubic(seg(u, 0.70, 0.89))
        const topRuleP = topRuleIn * topRuleOut
        if (topRuleP > 0.01) {
          const hw = halfSpan * 0.48 * topRuleP
          const ta = Math.min(1, topRuleIn * 1.1) * topRuleOut * 0.48
          const gt = ctx.createLinearGradient(cx - hw, topY, cx + hw, topY)
          gt.addColorStop(0, rgba(accent, 0))
          gt.addColorStop(0.42, rgba(accent, ta))
          gt.addColorStop(0.5, rgba(WHITE, ta * 1.15))
          gt.addColorStop(0.58, rgba(accent, ta))
          gt.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gt
          ctx.fillRect(cx - hw, topY - 0.5, hw * 2, 1)
          drawMicroDiamond(ctx, cx, topY, (compact ? 1.8 : 2.2) * (0.6 + 0.4 * topRuleOut), accent, ta * 1.55)
        }

        // Beat 0: Anamorphic dual-layer lens slash tearing outward
        const slashOut = isStatic ? 0 : easeOutExpo(seg(u, 0.0, 0.14))
        const slashFade = isStatic ? 0 : 1 - easeOutCubic(seg(u, 0.1, 0.29))
        const slashAlpha = slashOut * slashFade
        if (slashAlpha > 0.01) {
          const bladeHalf = (halfSpan + 48) * slashOut
          // Soft wide bloom blade
          const gw = ctx.createLinearGradient(cx - bladeHalf, ruleY, cx + bladeHalf, ruleY)
          gw.addColorStop(0, rgba(accent, 0))
          gw.addColorStop(0.24, rgba(accent, slashAlpha * 0.34))
          gw.addColorStop(0.5, rgba(light, slashAlpha * 0.58))
          gw.addColorStop(0.76, rgba(accent, slashAlpha * 0.34))
          gw.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gw
          const bloomH = (compact ? 7 : 10) * (0.4 + 0.6 * slashFade)
          ctx.beginPath()
          ctx.moveTo(cx - bladeHalf, ruleY)
          ctx.quadraticCurveTo(cx, ruleY - bloomH, cx + bladeHalf, ruleY)
          ctx.quadraticCurveTo(cx, ruleY + bloomH, cx - bladeHalf, ruleY)
          ctx.fill()

          // Razor white-hot inner blade
          const gb = ctx.createLinearGradient(cx - bladeHalf, ruleY, cx + bladeHalf, ruleY)
          gb.addColorStop(0, rgba(accent, 0))
          gb.addColorStop(0.22, rgba(accent, slashAlpha * 0.9))
          gb.addColorStop(0.5, rgba(WHITE, slashAlpha))
          gb.addColorStop(0.78, rgba(accent, slashAlpha * 0.9))
          gb.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gb
          const thick = 2.4 * (0.45 + 0.55 * slashFade)
          ctx.beginPath()
          ctx.moveTo(cx - bladeHalf, ruleY)
          ctx.quadraticCurveTo(cx, ruleY - thick, cx + bladeHalf, ruleY)
          ctx.quadraticCurveTo(cx, ruleY + thick, cx - bladeHalf, ruleY)
          ctx.fill()

          // Expanding elliptical shockwave ring
          const ringT = easeOutExpo(seg(u, 0.0, 0.22))
          const ringA = (1 - ringT) * 0.62
          if (ringA > 0.01) {
            ctx.strokeStyle = rgba(mixRgb(accent, WHITE, 0.52), ringA)
            ctx.lineWidth = 1.5 * (1 - ringT * 0.62)
            ctx.beginPath()
            ctx.ellipse(
              cx,
              ruleY,
              (8 + ringT * (compact ? 58 : 88)),
              (4 + ringT * (compact ? 24 : 36)),
              0,
              0,
              Math.PI * 2,
            )
            ctx.stroke()
          }
        }

        // Beat 0 ballistic horizontal sparks shooting off center
        if (showParticles && !isStatic && u < 0.34) {
          for (const sp of burstSparks) {
            const st = seg(u, 0.01, sp.life)
            if (st <= 0 || st >= 1) continue
            const dist = easeOutQuart(st) * sp.speed * (compact ? 0.72 : 1)
            const x1 = cx + sp.sideSign * Math.cos(sp.angle) * dist
            const y1 = ruleY + Math.sin(sp.angle) * dist * 0.6
            const tail = sp.len * (1 - st * 0.7)
            const x0 = x1 - sp.sideSign * Math.cos(sp.angle) * tail
            const y0 = y1 - Math.sin(sp.angle) * tail * 0.6
            const sa = (1 - st) * sp.bright * 0.92
            const gs = ctx.createLinearGradient(x0, y0, x1, y1)
            gs.addColorStop(0, rgba(accent, 0))
            gs.addColorStop(0.55, rgba(accent, sa * 0.72))
            gs.addColorStop(1, rgba(WHITE, sa))
            ctx.strokeStyle = gs
            ctx.lineWidth = 1.65 * (1 - st * 0.38)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(x0, y0)
            ctx.lineTo(x1, y1)
            ctx.stroke()
            ctx.fillStyle = rgba(WHITE, sa)
            ctx.beginPath()
            ctx.arc(x1, y1, 1.35 * (1 - st * 0.4), 0, Math.PI * 2)
            ctx.fill()
          }
        }

        // Persistent crisp bottom hairline + closing diamonds & retracting spark comets on exit!
        const ruleP = isStatic ? 1 : easeOutExpo(seg(u, 0.05, 0.27))
        const ruleRetract = isStatic ? 1 : 1 - easeInCubic(seg(u, 0.70, 0.93))
        const drawHalf = halfSpan * ruleP * ruleRetract
        if (drawHalf > 2) {
          const rAlpha = Math.min(1, ruleP * 1.25) * (isStatic ? 1 : 1 - easeInCubic(seg(u, 0.89, 0.99)))
          // Wide soft under-glow ribbon
          const gg = ctx.createLinearGradient(cx - drawHalf, ruleY, cx + drawHalf, ruleY)
          gg.addColorStop(0, rgba(accent, 0))
          gg.addColorStop(0.25, rgba(accent, rAlpha * 0.24))
          gg.addColorStop(0.5, rgba(mixRgb(accent, WHITE, 0.35), rAlpha * 0.48))
          gg.addColorStop(0.75, rgba(accent, rAlpha * 0.24))
          gg.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gg
          ctx.fillRect(cx - drawHalf, ruleY - 3, drawHalf * 2, 6)

          // Crisp razor hairline left
          const gl = ctx.createLinearGradient(cx - drawHalf, ruleY, cx, ruleY)
          gl.addColorStop(0, rgba(accent, 0))
          gl.addColorStop(0.16, rgba(accent, rAlpha * 0.92))
          gl.addColorStop(0.84, rgba(light, rAlpha))
          gl.addColorStop(1, rgba(WHITE, rAlpha))
          ctx.fillStyle = gl
          ctx.fillRect(cx - drawHalf, ruleY - 0.7, drawHalf, 1.4)

          // Crisp razor hairline right
          const gr = ctx.createLinearGradient(cx, ruleY, cx + drawHalf, ruleY)
          gr.addColorStop(0, rgba(WHITE, rAlpha))
          gr.addColorStop(0.16, rgba(light, rAlpha))
          gr.addColorStop(0.84, rgba(accent, rAlpha * 0.92))
          gr.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gr
          ctx.fillRect(cx, ruleY - 0.7, drawHalf, 1.4)

          // Racing spark comet heads drawing the rule outward on Beat 1
          if (!isStatic && u > 0.04 && u < 0.31) {
            const headAlpha = (1 - seg(u, 0.18, 0.31)) * 1.0
            drawFourPointStar(ctx, cx - drawHalf * 0.88, ruleY, 16, 6.5, 2.2, accent, headAlpha)
            drawFourPointStar(ctx, cx + drawHalf * 0.88, ruleY, 16, 6.5, 2.2, accent, headAlpha)
          }

          // Retracting spark comet heads zipping INWARD along the closing rule on Beat 3!
          if (!isStatic && u >= 0.70 && u < 0.93) {
            const retA = Math.sin(seg(u, 0.70, 0.93) * Math.PI) * 1.0
            drawFourPointStar(ctx, cx - drawHalf, ruleY, 14, 6.5, 2.1, accent, retA)
            drawFourPointStar(ctx, cx + drawHalf, ruleY, 14, 6.5, 2.1, accent, retA)
          }

          // Flanking faceted micro-diamond finials (flash & slide inward into center on exit!)
          const capP = isStatic ? 1 : easeOutCubic(seg(u, 0.16, 0.30))
          const capPop = isStatic ? 1 : 1 + Math.sin(seg(u, 0.16, 0.30) * Math.PI) * 0.4 + Math.sin(seg(u, 0.70, 0.82) * Math.PI) * 0.65
          const capA = capP * rAlpha * 0.95
          drawMicroDiamond(ctx, cx - drawHalf * 0.82, ruleY, (compact ? 2.5 : 3.0) * capPop, accent, capA)
          drawMicroDiamond(ctx, cx + drawHalf * 0.82, ruleY, (compact ? 2.5 : 3.0) * capPop, accent, capA)
        }

        // Focal central 4-point diamond star flare (flares briefly on absorption, then razor-collapses!)
        const ignite = isStatic ? 0 : Math.sin(seg(u, 0.0, 0.15) * Math.PI)
        const breathe = isStatic ? 0.38 : 0.25 + Math.sin(seg(u, 0.24, 0.70) * Math.PI * 2) * 0.28
        const exitSurge = isStatic ? 0 : Math.sin(seg(u, 0.84, 0.94) * Math.PI)
        const collapseT = isStatic ? 0 : easeInCubic(seg(u, 0.90, 0.995))
        const collapse = 1 - collapseT
        const starRx = ((compact ? 17 : 22) + ignite * (compact ? 58 : 82) + breathe * 14 + exitSurge * 36) * (0.3 + 0.7 * collapse)
        const starRy = ((compact ? 13 : 17) + ignite * (compact ? 26 : 36) + breathe * 8 + exitSurge * 12) * collapse
        const starCore = ((compact ? 3.4 : 4.2) + ignite * 3.4 + breathe * 1.1 + exitSurge * 2.4) * collapse
        const starAlpha = Math.min(1, easeOutCubic(seg(u, 0.0, 0.04)) * collapse * (0.94 + breathe * 0.15 + exitSurge * 0.35))
        drawFourPointStar(ctx, cx, ruleY, starRx, starRy, starCore, accent, starAlpha)

        // Closing implosion shockwave ring + final glint streak right as the title vanishes!
        if (!isStatic && u >= 0.83 && u < 0.995) {
          const it = seg(u, 0.83, 0.995)
          const rShrink = (1 - easeOutCubic(it)) * (compact ? 42 : 62) + 2
          const ia = Math.sin(it * Math.PI) * 0.72
          ctx.strokeStyle = rgba(mixRgb(accent, WHITE, 0.6), ia)
          ctx.lineWidth = 1.45 * (1 - it * 0.5)
          ctx.beginPath()
          ctx.ellipse(cx, ruleY, rShrink, rShrink * 0.44, 0, 0, Math.PI * 2)
          ctx.stroke()

          // Final horizontal pinpoint flash streak right before black
          const ft = seg(u, 0.89, 0.99)
          const fa = Math.sin(ft * Math.PI) * 0.88
          if (fa > 0.02) {
            const fh = (compact ? 52 : 76) * (1 - ft * 0.85)
            const gf = ctx.createLinearGradient(cx - fh, ruleY, cx + fh, ruleY)
            gf.addColorStop(0, rgba(accent, 0))
            gf.addColorStop(0.5, rgba(WHITE, fa))
            gf.addColorStop(1, rgba(accent, 0))
            ctx.fillStyle = gf
            ctx.fillRect(cx - fh, ruleY - 0.8, fh * 2, 1.6)
          }
        }

        // Ascending luminous dissolve dust rising straight off the vanishing wings (u = 0.71 -> 0.96)
        if (showParticles && !isStatic && u >= 0.70 && u < 0.98) {
          for (let i = 0; i < 16; i++) {
            const frac = i / 15
            const distFromMid = Math.abs(frac - 0.5) * 2 // 1 = outer wing, 0 = center
            const pBirth = 0.71 + (1 - distFromMid) * 0.085 + (i % 3) * 0.012
            const pt = seg(u, pBirth, pBirth + 0.16)
            if (pt <= 0 || pt >= 1) continue
            const baseX = tLeft + tW * frac
            const dirOut = frac < 0.5 ? -1 : 1
            const px = baseX + dirOut * easeOutCubic(pt) * (14 + distFromMid * 18)
            const py = tTop + tH * (0.28 + (i % 4) * 0.16) - easeOutQuart(pt) * (compact ? 28 : 40)
            const pa = Math.sin(pt * Math.PI) * 0.92
            drawEmber(ctx, px, py, 1.2 + (i % 3) * 0.45, accent, pa, false)
          }
        }

        // Synchronized twin sparkle glints riding directly on the sweeping specular wave crest
        if (!isStatic && waveActive > 0.08 && sweepX > 0.03 && sweepX < 0.97) {
          const wx = tLeft + tW * sweepX
          const wy = tTop + tH * 0.34
          drawFourPointStar(ctx, wx, wy, 17, 11, 2.0, accent, waveActive * 0.74 * masterAlpha)
          drawFourPointStar(ctx, wx - 18, wy + tH * 0.32, 8, 6, 1.15, light, waveActive * 0.46 * masterAlpha)
        }

        // Two-layer ambient bokeh + crisp twinkling embers
        if (showParticles && !isStatic) {
          for (const p of particles) {
            const pt = seg(u, p.birth, p.birth + p.life)
            if (pt <= 0 || pt >= 1) continue
            const px = tLeft - 26 + p.xFrac * (tW + 52) + p.vx * pt + Math.sin(pt * p.freq + p.phase) * p.swayAmp
            const py = tBot + 14 - (p.yFrac * (tH + 40)) + p.vy * pt
            const twinkle = p.bokeh ? 0.82 + 0.18 * Math.sin(pt * 6 + p.phase) : 0.6 + 0.4 * Math.sin(pt * 15 + p.phase)
            const pa = Math.sin(pt * Math.PI) * p.bright * twinkle * masterAlpha
            drawEmber(ctx, px, py, p.size, accent, pa, p.bokeh)
          }
        }
      } else {
        // ── MẪU 2: Asymmetric Vertical Energy Spire + Forged Pull ─────────────
        const dir = isEnemy ? -1 : 1
        const spireOffset = compact ? 15 : 20
        const spireX = isEnemy ? tRight + spireOffset : tLeft - spireOffset
        const midY = (tTop + tBot) * 0.5 - (compact ? 2 : 3)
        const ruleY = tBot + (compact ? 4 : 6)
        const maxSpireH = Math.max(compact ? 64 : 84, tH + (compact ? 38 : 50))

        const spireIn = isStatic ? 1 : easeOutExpo(seg(u, 0.0, 0.12))
        const exitSurgeSide = isStatic ? 0 : Math.sin(seg(u, 0.85, 0.95) * Math.PI)
        const spireCollapse = isStatic ? 1 : 1 - easeInCubic(seg(u, 0.90, 0.995))
        const spireHalfH = maxSpireH * 0.5 * spireIn * (1 + exitSurgeSide * 0.24) * spireCollapse
        const spireAlpha = Math.min(1, easeOutCubic(seg(u, 0.0, 0.04)) * spireCollapse * (1 + exitSurgeSide * 0.3))

        if (spireAlpha > 0.01) {
          // Tall atmospheric ambient pillar halo
          const haloR = maxSpireH * (0.72 + exitSurgeSide * 0.18)
          const gh = ctx.createRadialGradient(spireX, midY, 0, spireX, midY, haloR)
          gh.addColorStop(0, rgba(mixRgb(accent, WHITE, 0.42), spireAlpha * 0.56))
          gh.addColorStop(0.32, rgba(accent, spireAlpha * 0.25))
          gh.addColorStop(0.68, rgba(accent, spireAlpha * 0.08))
          gh.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gh
          ctx.beginPath()
          ctx.arc(spireX, midY, haloR, 0, Math.PI * 2)
          ctx.fill()

          // Twin delicate echo hairlines flanking the spire during ignite
          if (!isStatic && u < 0.25) {
            const ea = (1 - seg(u, 0.07, 0.25)) * 0.42
            const sep = 4 + seg(u, 0.0, 0.25) * 7
            for (const s of [-1, 1]) {
              const gx = spireX + s * sep
              const ge = ctx.createLinearGradient(gx, midY - spireHalfH * 0.72, gx, midY + spireHalfH * 0.72)
              ge.addColorStop(0, rgba(accent, 0))
              ge.addColorStop(0.5, rgba(light, ea))
              ge.addColorStop(1, rgba(accent, 0))
              ctx.fillStyle = ge
              ctx.fillRect(gx - 0.5, midY - spireHalfH * 0.72, 1, spireHalfH * 1.44)
            }
          }

          // Razor-sharp tapered vertical needle core
          const gs = ctx.createLinearGradient(spireX, midY - spireHalfH, spireX, midY + spireHalfH)
          gs.addColorStop(0, rgba(accent, 0))
          gs.addColorStop(0.22, rgba(accent, spireAlpha * 0.92))
          gs.addColorStop(0.5, rgba(WHITE, spireAlpha))
          gs.addColorStop(0.78, rgba(accent, spireAlpha * 0.92))
          gs.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gs
          const needleW = (compact ? 2.6 : 3.2) * (0.55 + 0.45 * spireCollapse + exitSurgeSide * 0.35)
          ctx.beginPath()
          ctx.moveTo(spireX, midY - spireHalfH)
          ctx.quadraticCurveTo(spireX + needleW, midY, spireX, midY + spireHalfH)
          ctx.quadraticCurveTo(spireX - needleW, midY, spireX, midY - spireHalfH)
          ctx.fill()
        }

        // Beat 0 shockwave ring centered on the spire focal point
        if (!isStatic && u < 0.22) {
          const rt = easeOutExpo(seg(u, 0.0, 0.20))
          const ra = (1 - rt) * 0.65
          if (ra > 0.01) {
            ctx.strokeStyle = rgba(mixRgb(accent, WHITE, 0.5), ra)
            ctx.lineWidth = 1.4 * (1 - rt * 0.6)
            ctx.beginPath()
            ctx.arc(spireX, midY, 5 + rt * (compact ? 32 : 46), 0, Math.PI * 2)
            ctx.stroke()
          }
        }

        // Beat 0 directional energy streaks launching toward the enemy side
        if (showParticles && !isStatic && u < 0.30) {
          for (const sp of burstSparks) {
            const st = seg(u, 0.01, sp.life)
            if (st <= 0 || st >= 1) continue
            const dist = easeOutQuart(st) * sp.speed * (compact ? 0.85 : 1.1)
            const x1 = spireX + dir * Math.cos(sp.angle) * dist
            const y1 = midY + Math.sin(sp.angle) * dist * 1.15
            const tail = sp.len * (1 - st * 0.65)
            const x0 = x1 - dir * Math.cos(sp.angle) * tail
            const y0 = y1 - Math.sin(sp.angle) * tail * 1.15
            const sa = (1 - st) * sp.bright * 0.88
            const gs = ctx.createLinearGradient(x0, y0, x1, y1)
            gs.addColorStop(0, rgba(accent, 0))
            gs.addColorStop(0.55, rgba(accent, sa * 0.72))
            gs.addColorStop(1, rgba(WHITE, sa))
            ctx.strokeStyle = gs
            ctx.lineWidth = 1.6 * (1 - st * 0.38)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(x0, y0)
            ctx.lineTo(x1, y1)
            ctx.stroke()
            ctx.fillStyle = rgba(WHITE, sa)
            ctx.beginPath()
            ctx.arc(x1, y1, 1.3 * (1 - st * 0.4), 0, Math.PI * 2)
            ctx.fill()
          }
        }

        // 4-point cross-flare jewel star anchored on spire midpoint (pulses as it absorbs the title, then closes!)
        const ignite = isStatic ? 0 : Math.sin(seg(u, 0.0, 0.15) * Math.PI)
        const breathe = isStatic ? 0.38 : 0.25 + Math.sin(seg(u, 0.24, 0.70) * Math.PI * 2) * 0.26
        drawFourPointStar(
          ctx,
          spireX,
          midY,
          ((compact ? 14 : 18) + ignite * 30 + breathe * 8 + exitSurgeSide * 26) * spireCollapse,
          ((compact ? 22 : 28) + ignite * 34 + breathe * 12 + exitSurgeSide * 30) * (0.25 + 0.75 * spireCollapse),
          ((compact ? 3.2 : 4.0) + ignite * 2.5 + breathe * 0.9 + exitSurgeSide * 2.1) * spireCollapse,
          accent,
          spireAlpha,
        )

        // Closing implosion ring on the spire right as the energy finishes pulling in!
        if (!isStatic && u >= 0.84 && u < 0.995) {
          const it = seg(u, 0.84, 0.995)
          const rShrink = (1 - easeOutCubic(it)) * (compact ? 36 : 52) + 2
          const ia = Math.sin(it * Math.PI) * 0.74
          ctx.strokeStyle = rgba(mixRgb(accent, WHITE, 0.62), ia)
          ctx.lineWidth = 1.45 * (1 - it * 0.5)
          ctx.beginPath()
          ctx.arc(spireX, midY, rShrink, 0, Math.PI * 2)
          ctx.stroke()
        }

        // Tapered horizontal bottom rule extending out on Beat 1 AND zipping straight back into spire on Beat 3!
        const ruleStartX = spireX + dir * 2
        const ruleTargetLen = tW + (compact ? 42 : 58)
        const ruleP = isStatic ? 1 : easeOutExpo(seg(u, 0.05, 0.29))
        const ruleRetract = isStatic ? 1 : 1 - easeInCubic(seg(u, 0.70, 0.93))
        const ruleLen = ruleTargetLen * ruleP * ruleRetract
        const ruleEndX = ruleStartX + dir * ruleLen

        if (ruleLen > 2) {
          const rAlpha = Math.min(1, ruleP * 1.25) * (isStatic ? 1 : 1 - easeInCubic(seg(u, 0.89, 0.99)))
          // Soft glow band under bottom rule
          const gg = ctx.createLinearGradient(ruleStartX, ruleY, ruleEndX, ruleY)
          gg.addColorStop(0, rgba(mixRgb(accent, WHITE, 0.3), rAlpha * 0.48))
          gg.addColorStop(0.6, rgba(accent, rAlpha * 0.2))
          gg.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gg
          ctx.fillRect(Math.min(ruleStartX, ruleEndX), ruleY - 3, ruleLen, 6)

          // Razor horizontal rule
          const gr = ctx.createLinearGradient(ruleStartX, ruleY, ruleEndX, ruleY)
          gr.addColorStop(0, rgba(WHITE, rAlpha))
          gr.addColorStop(0.16, rgba(light, rAlpha * 0.96))
          gr.addColorStop(0.74, rgba(accent, rAlpha * 0.82))
          gr.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gr
          ctx.fillRect(Math.min(ruleStartX, ruleEndX), ruleY - 0.7, ruleLen, 1.4)

          // Racing comet spark head drawing the rule outward on Beat 1
          if (!isStatic && u > 0.04 && u < 0.32) {
            const headAlpha = (1 - seg(u, 0.19, 0.32)) * 1.0
            const headX = ruleStartX + dir * ruleLen * 0.9
            drawFourPointStar(ctx, headX, ruleY, 17, 6.5, 2.2, accent, headAlpha)
          }

          // Returning comet spark head zipping BACK into the spire on Beat 3!
          if (!isStatic && u >= 0.70 && u < 0.93) {
            const retA = Math.sin(seg(u, 0.70, 0.93) * Math.PI) * 1.0
            drawFourPointStar(ctx, ruleEndX, ruleY, 16, 6.5, 2.2, accent, retA)
          }
        }

        // Glowing vertical forge curtain sweeping BOTH ways: reveal (0.05..0.30) & dramatic reverse seal (0.70..0.92)!
        const showEnterCurtain = !isStatic && u > 0.05 && u < 0.30
        const showExitCurtain = !isStatic && u >= 0.70 && u < 0.92
        if (showEnterCurtain || showExitCurtain) {
          const wt = showEnterCurtain ? seg(u, 0.05, 0.30) : seg(u, 0.70, 0.92)
          const edgeAlpha = Math.sin(wt * Math.PI) * (showExitCurtain ? 0.95 : 0.82)
          const edgeX = isEnemy ? tRight - tW * wipeFrac : tLeft + tW * wipeFrac
          const eTop = tTop - 6
          const eBot = ruleY + 3
          // Soft curtain bloom
          const gb = ctx.createLinearGradient(edgeX - 11, 0, edgeX + 11, 0)
          gb.addColorStop(0, rgba(accent, 0))
          gb.addColorStop(0.5, rgba(accent, edgeAlpha * 0.48))
          gb.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = gb
          ctx.fillRect(edgeX - 11, eTop, 22, eBot - eTop)

          // Crisp vertical energy edge
          const ge = ctx.createLinearGradient(edgeX, eTop, edgeX, eBot)
          ge.addColorStop(0, rgba(accent, 0))
          ge.addColorStop(0.5, rgba(mixRgb(accent, WHITE, 0.76), edgeAlpha))
          ge.addColorStop(1, rgba(accent, 0))
          ctx.fillStyle = ge
          ctx.fillRect(edgeX - 1.6, eTop, 3.2, eBot - eTop)
        }

        // Reverse vacuum sparks pulled BACK into the spire during Beat 3 exit!
        if (showParticles && !isStatic && u >= 0.70 && u < 0.96) {
          for (let i = 0; i < 12; i++) {
            const birth = 0.70 + (i / 12) * 0.14
            const pt = seg(u, birth, birth + 0.13)
            if (pt <= 0 || pt >= 1) continue
            const startFrac = 0.25 + ((i * 37) % 100) / 130
            const xStart = isEnemy ? tRight - tW * startFrac : tLeft + tW * startFrac
            const x1 = xStart + (spireX - xStart) * easeInCubic(pt)
            const x0 = x1 + dir * (10 + 12 * (1 - pt))
            const y = tTop + tH * (0.18 + (i % 5) * 0.16) + (midY - (tTop + tH * 0.5)) * pt
            const sa = Math.sin(pt * Math.PI) * 0.92
            const gs = ctx.createLinearGradient(x0, y, x1, y)
            gs.addColorStop(0, rgba(accent, 0))
            gs.addColorStop(1, rgba(WHITE, sa))
            ctx.strokeStyle = gs
            ctx.lineWidth = 1.4
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(x0, y)
            ctx.lineTo(x1, y)
            ctx.stroke()
            ctx.fillStyle = rgba(WHITE, sa)
            ctx.beginPath()
            ctx.arc(x1, y, 1.25, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        // Synchronized sparkle glint riding the sweeping specular wave crest
        if (!isStatic && waveActive > 0.08 && sweepX > 0.03 && sweepX < 0.97) {
          const wx = tLeft + tW * sweepX
          const wy = tTop + tH * 0.34
          drawFourPointStar(ctx, wx, wy, 16, 11, 1.9, accent, waveActive * 0.72 * masterAlpha)
        }

        // Two-layer ambient bokeh + crisp embers sweeping outward from spire
        if (showParticles && !isStatic) {
          for (const p of particles) {
            const pt = seg(u, p.birth, p.birth + p.life)
            if (pt <= 0 || pt >= 1) continue
            const baseX = spireX + dir * (12 + p.xFrac * (tW + 30))
            const px = baseX + dir * p.vx * pt
            const py = tBot + 14 - p.yFrac * (tH + 40) + p.vy * pt + Math.sin(pt * p.freq + p.phase) * p.swayAmp
            const twinkle = p.bokeh ? 0.82 + 0.18 * Math.sin(pt * 6 + p.phase) : 0.6 + 0.4 * Math.sin(pt * 15 + p.phase)
            const pa = Math.sin(pt * Math.PI) * p.bright * twinkle * masterAlpha
            drawEmber(ctx, px, py, p.size, accent, pa, p.bokeh)
          }
        }
      }

      ctx.restore()
    }

    renderFnRef.current = renderFrame
    // Draw immediately on mount / config change using latest known progress
    renderFrame(latestURef.current)

    const ro = new ResizeObserver(() => {
      measureLayout()
      renderFnRef.current?.(latestURef.current)
    })
    ro.observe(inner)
    if (faceRowRef.current) ro.observe(faceRowRef.current)

    return () => {
      ro.disconnect()
      renderFnRef.current = null
    }
  }, [accent, burstSparks, compact, graphemes.length, isEnemy, light, mode, particles, reducedMotion, showParticles])

  // Deterministic preview scrubbing — zero ResizeObserver teardown, zero canvas reallocation!
  useEffect(() => {
    if (progress === null) return
    latestURef.current = progress
    renderFnRef.current?.(progress)
  }, [progress])

  // Live 60fps playback when progress is uncontrolled
  useEffect(() => {
    if (progress !== null) return
    if (reducedMotion) {
      latestURef.current = 0.55
      renderFnRef.current?.(0.55)
      return
    }
    let rafId = 0
    const startTs = performance.now()
    const tick = (now: number) => {
      const u = (now - startTs) / effectiveDurMs
      latestURef.current = u
      renderFnRef.current?.(u)
      if (u < 1) {
        rafId = requestAnimationFrame(tick)
      }
    }
    latestURef.current = 0
    renderFnRef.current?.(0)
    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [effectiveDurMs, progress, reducedMotion])

  // Ultra-soft feathered elliptical scrims — zero visible rectangular borders!
  const mistStyle: React.CSSProperties =
    mode === "slash"
      ? {
          left: -58,
          right: -58,
          top: -30,
          bottom: -30,
          background: `radial-gradient(ellipse 52% 62% at 50% 54%, rgba(3, 5, 12, 0.86) 0%, ${rgba(accent, 0.08)} 34%, rgba(3, 5, 12, 0.42) 58%, transparent 100%)`,
          transformOrigin: "center",
        }
      : {
          left: isEnemy ? -64 : -34,
          right: isEnemy ? -34 : -64,
          top: -32,
          bottom: -32,
          background: isEnemy
            ? `radial-gradient(ellipse 68% 64% at 78% 54%, rgba(3, 5, 12, 0.86) 0%, ${rgba(accent, 0.14)} 28%, rgba(3, 5, 12, 0.42) 56%, transparent 100%)`
            : `radial-gradient(ellipse 68% 64% at 22% 54%, rgba(3, 5, 12, 0.86) 0%, ${rgba(accent, 0.14)} 28%, rgba(3, 5, 12, 0.42) 56%, transparent 100%)`,
          transformOrigin: isEnemy ? "right center" : "left center",
        }

  const titleFontStyle: React.CSSProperties = {
    fontFamily: "var(--font-serif)",
    fontWeight: 700,
    lineHeight: 1.28,
    letterSpacing: compact ? "0.055em" : "0.068em",
    paddingTop: "0.14em",
    paddingBottom: "0.14em",
    whiteSpace: "nowrap",
  }

  return (
    <div
      ref={rootRef}
      aria-live="polite"
      data-mode={mode}
      data-side={side}
      className={cn(
        "pointer-events-none select-none z-40 overflow-visible",
        className ??
          (mode === "slash"
            ? "absolute top-2 sm:top-3 left-1/2 -translate-x-1/2 w-[96%] sm:w-auto sm:min-w-[480px] max-w-[780px]"
            : cn(
                "absolute top-2.5 sm:top-3.5 max-w-[calc(100%-16px)] sm:max-w-[60%]",
                isEnemy ? "right-2.5 sm:right-5" : "left-2.5 sm:left-5",
              )),
      )}
    >
      <div
        ref={innerRef}
        className={cn(
          "relative overflow-visible",
          mode === "slash"
            ? compact
              ? "px-8 py-2 text-center"
              : "px-8 sm:px-14 py-2.5 sm:py-3.5 text-center"
            : isEnemy
              ? compact
                ? "pl-10 pr-8 py-2 text-right"
                : "pl-12 sm:pl-16 pr-8 sm:pr-10 py-2 sm:py-3 text-right"
              : compact
                ? "pr-10 pl-8 py-2 text-left"
                : "pr-12 sm:pr-16 pl-8 sm:pl-10 py-2 sm:py-3 text-left",
        )}
      >
        {/* Ultra-feathered atmospheric scrim (no rectangular edges) */}
        <div
          ref={mistRef}
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{ ...mistStyle, opacity: 0 }}
        />

        {/* Text stack */}
        <div
          className={cn(
            "relative z-10 inline-flex flex-col",
            mode === "slash"
              ? "items-center"
              : isEnemy
                ? "items-end"
                : "items-start",
          )}
        >
          <div
            ref={metaRef}
            className={cn(
              "font-bold uppercase tracking-[0.22em]",
              compact ? "text-[8.5px]" : "text-[8px] sm:text-[10px]",
            )}
            style={{
              color: rgba(mixRgb(light, WHITE, 0.35), 0.96),
              textShadow: "0 1px 6px rgba(0,0,0,0.98)",
              opacity: 0,
            }}
          >
            {metaLine}
          </div>

          <div
            ref={titleWrapRef}
            className="relative grid"
            style={{
              justifyItems: mode === "slash" ? "center" : isEnemy ? "end" : "start",
            }}
          >
            {/* Soft colored glow/shadow layer */}
            <div
              aria-hidden="true"
              className={cn(
                "col-start-1 row-start-1 flex items-baseline uppercase",
                compact
                  ? "text-[18px] sm:text-[20px]"
                  : "text-[clamp(13px,3.6vw,24px)]",
              )}
              style={titleFontStyle}
            >
              {graphemes.map((ch, i) => (
                <span
                  key={i}
                  ref={(el) => {
                    glowRefs.current[i] = el
                  }}
                  className="inline-block will-change-transform"
                  style={{
                    color: "transparent",
                    textShadow: glowShadow,
                    opacity: 0,
                  }}
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              ))}
            </div>

            {/* Crisp liquid-metal specular glyph layer */}
            <div
              ref={faceRowRef}
              className={cn(
                "col-start-1 row-start-1 flex items-baseline uppercase",
                compact
                  ? "text-[18px] sm:text-[20px]"
                  : "text-[clamp(13px,3.6vw,24px)]",
              )}
              style={titleFontStyle}
            >
              {graphemes.map((ch, i) => (
                <span
                  key={i}
                  ref={(el) => {
                    faceRefs.current[i] = el
                  }}
                  className="inline-block will-change-transform"
                  style={{
                    backgroundImage: faceGradient,
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                    opacity: 0,
                  }}
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Expanded high-DPI additive VFX Canvas (zero clipping on star halos, spires, or embers) */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none z-20"
          style={{
            position: "absolute",
            left: -BLEED_X,
            top: -BLEED_Y,
            width: `calc(100% + ${BLEED_X * 2}px)`,
            height: `calc(100% + ${BLEED_Y * 2}px)`,
          }}
        />
      </div>
    </div>
  )
}

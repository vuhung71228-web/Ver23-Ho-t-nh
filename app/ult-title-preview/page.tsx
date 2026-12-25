"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, Pause, Play, RotateCcw } from "lucide-react"
import { UltTitleOverlay } from "@/components/game/ult-title-overlay"

const LOOP_MS = 3350
const ANIM_MS = 2950

function ArenaMock({
  accentLeft,
  accentRight,
  activeSide,
  unitLeft,
  unitRight,
}: {
  accentLeft: string
  accentRight: string
  activeSide: "player" | "enemy"
  unitLeft: string
  unitRight: string
}) {
  return (
    <div className="pointer-events-none absolute inset-x-6 bottom-3.5 flex items-end justify-between">
      <div className="flex items-end gap-2.5">
        <div
          className="relative h-12 w-20 rounded-lg border px-2 pb-1.5 flex items-end"
          style={{
            borderColor: activeSide === "player" ? accentLeft : "rgba(255,255,255,0.12)",
            background:
              activeSide === "player"
                ? `radial-gradient(circle at 50% 90%, ${accentLeft}26, rgba(10,14,24,0.86) 72%)`
                : "rgba(10,14,24,0.65)",
            boxShadow: activeSide === "player" ? `0 0 22px ${accentLeft}35` : "none",
          }}
        >
          <span className="text-[9px] font-bold tracking-wider uppercase text-[#f8e7be]">
            {unitLeft}
          </span>
        </div>
        <div className="h-12 w-16 rounded-lg border border-white/10 bg-[#0b101d]/50" />
      </div>

      <div className="flex items-end gap-2.5">
        <div className="h-12 w-16 rounded-lg border border-white/10 bg-[#0b101d]/50" />
        <div
          className="relative h-12 w-20 rounded-lg border px-2 pb-1.5 flex items-end justify-end"
          style={{
            borderColor: activeSide === "enemy" ? accentRight : "rgba(255,255,255,0.12)",
            background:
              activeSide === "enemy"
                ? `radial-gradient(circle at 50% 90%, ${accentRight}28, rgba(10,14,24,0.86) 72%)`
                : "rgba(10,14,24,0.65)",
            boxShadow: activeSide === "enemy" ? `0 0 22px ${accentRight}38` : "none",
          }}
        >
          <span className="text-[9px] font-bold tracking-wider uppercase text-[#f8d0cc]">
            {unitRight}
          </span>
        </div>
      </div>
    </div>
  )
}

export default function UltTitlePreviewPage() {
  const [playing, setPlaying] = useState(true)
  const [progress, setProgress] = useState<number>(0)
  const [captureMode, setCaptureMode] = useState(false)

  useEffect(() => {
    const win = window as unknown as {
      __setUltPreviewProgress?: (u: number | null) => void
    }
    win.__setUltPreviewProgress = (u) => {
      if (u === null) {
        setCaptureMode(false)
        setPlaying(true)
      } else {
        setCaptureMode(true)
        setPlaying(false)
        setProgress(Math.max(0, Math.min(1, u)))
      }
    }
    return () => {
      delete win.__setUltPreviewProgress
    }
  }, [])

  useEffect(() => {
    if (!playing || captureMode) return
    let raf = 0
    let start = performance.now()
    const tick = (now: number) => {
      const elapsed = (now - start) % LOOP_MS
      const u = Math.min(1, elapsed / ANIM_MS)
      setProgress(u)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, captureMode])

  const sec = (progress * (ANIM_MS / 1000)).toFixed(2)
  const beatLabel =
    progress < 0.15
      ? "NHỊP 1 · CHỚP SAO & GỒNG CHIÊU"
      : progress < 0.30
        ? "NHỊP 2 · RÈN CHỮ & KÉO TIA"
        : progress < 0.70
          ? "NHỊP 3 · ÁNH KIM LỎNG & TÀN LỬA"
          : "NHỊP 4 · THU TIA & TAN SÁNG"

  return (
    <main className="min-h-screen bg-[#070a12] text-[#f5eedc] px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto max-w-[1040px]">
        <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2.5">
              {!captureMode && (
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 rounded-md border border-[#c79a4b]/35 bg-[#121626] px-2 py-1 text-[11px] font-semibold text-[#f8de7e] hover:border-[#e2b154]"
                >
                  <ArrowLeft className="size-3.5" /> Về game
                </Link>
              )}
              <h1 className="font-fantasy text-base sm:text-lg font-bold tracking-wide text-[#f8de7e]">
                Bản nâng cấp hoạt ảnh chữ Chiêu Cuối (Canvas + GPU 60fps)
              </h1>
            </div>
            <p className="text-[11px] text-[#98a3b8] mt-0.5">
              Chữ tách từng ký tự mượt bằng GPU (không giật layout), tia chớp additive &amp; tàn lửa bay đa tầng, ánh kim lỏng quét trong từng nét.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md border border-[#e2b154]/40 bg-[#151a2a] px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#f8de7e] tabular-nums">
              {sec}s · {beatLabel}
            </span>
            {!captureMode && (
              <>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141928] px-2.5 py-1 text-[11px] font-semibold hover:border-[#e2b154]/60 cursor-pointer"
                >
                  {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                  {playing ? "Tạm dừng" : "Phát"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgress(0)
                    setPlaying(true)
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#141928] px-2.5 py-1 text-[11px] font-semibold hover:border-[#e2b154]/60 cursor-pointer"
                >
                  <RotateCcw className="size-3.5" /> Phát lại
                </button>
              </>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Card 1: Mẫu 1 (Center) */}
          <section className="rounded-xl border border-[#e2b154]/30 bg-[#0b0f1b] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/6">
              <span className="text-[11px] font-extrabold tracking-wide text-[#f8eed6]">
                1. MẪU 1 — CHÉM SÁNG &amp; TỤ CHỮ (GIỮA)
              </span>
              <span className="rounded bg-[#e2b154]/20 border border-[#e2b154]/45 px-1.5 py-0.5 text-[9px] font-bold text-[#f8de7e]">
                60FPS GPU
              </span>
            </div>
            <div
              className="relative h-[184px] overflow-hidden"
              style={{
                background:
                  "radial-gradient(ellipse 60% 70% at 22% 96%, rgba(242,184,78,0.16), transparent 65%), radial-gradient(ellipse 50% 60% at 78% 96%, rgba(232,85,78,0.12), transparent 65%), #090d18",
              }}
            >
              <UltTitleOverlay
                mode="slash"
                unitName="Borin Thạch Phủ"
                skillName="Lốc Xoáy"
                title="Song Phủ Liệt Địa Trảm"
                color="#f2b238"
                secondaryColor="#fff0c0"
                side="player"
                durMs={ANIM_MS}
                progress={progress}
                compact
                className="absolute top-6 left-1/2 -translate-x-1/2 w-[96%]"
              />
              <ArenaMock
                accentLeft="#f2b238"
                accentRight="#e8554e"
                activeSide="player"
                unitLeft="BORIN"
                unitRight="GROM"
              />
            </div>
          </section>

          {/* Card 2: Mẫu 2 Ally (Left) */}
          <section className="rounded-xl border border-[#e2b154]/30 bg-[#0b0f1b] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/6">
              <span className="text-[11px] font-extrabold tracking-wide text-[#f8eed6]">
                2. MẪU 2 — LỆCH BÊN PHE TA (TRÁI → PHẢI)
              </span>
              <span className="rounded bg-[#e2b154]/20 border border-[#e2b154]/45 px-1.5 py-0.5 text-[9px] font-bold text-[#f8de7e]">
                MẶC ĐỊNH
              </span>
            </div>
            <div
              className="relative h-[184px] overflow-hidden"
              style={{
                background:
                  "radial-gradient(ellipse 60% 70% at 20% 96%, rgba(242,184,78,0.18), transparent 65%), radial-gradient(ellipse 50% 60% at 80% 96%, rgba(232,85,78,0.1), transparent 65%), #090d18",
              }}
            >
              <UltTitleOverlay
                mode="side"
                unitName="Borin Thạch Phủ"
                skillName="Lốc Xoáy"
                title="Song Phủ Liệt Địa Trảm"
                color="#f2b238"
                secondaryColor="#fff0c0"
                side="player"
                durMs={ANIM_MS}
                progress={progress}
                compact
                className="absolute top-6 left-4 max-w-[92%]"
              />
              <ArenaMock
                accentLeft="#f2b238"
                accentRight="#e8554e"
                activeSide="player"
                unitLeft="BORIN"
                unitRight="GROM"
              />
            </div>
          </section>

          {/* Card 3: Mẫu 2 Enemy Flipped (Right) */}
          <section className="rounded-xl border border-[#e8554e]/35 bg-[#0b0f1b] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/6">
              <span className="text-[11px] font-extrabold tracking-wide text-[#f8eed6]">
                3. MẪU 2 — ĐỊCH / BOSS TỰ LẬT PHẢI
              </span>
              <span className="rounded bg-[#e8554e]/20 border border-[#e8554e]/45 px-1.5 py-0.5 text-[9px] font-bold text-[#ffada8]">
                ĐỐI XỨNG
              </span>
            </div>
            <div
              className="relative h-[184px] overflow-hidden"
              style={{
                background:
                  "radial-gradient(ellipse 50% 60% at 20% 96%, rgba(242,184,78,0.08), transparent 65%), radial-gradient(ellipse 60% 70% at 80% 96%, rgba(232,85,78,0.2), transparent 65%), #090d18",
              }}
            >
              <UltTitleOverlay
                mode="side"
                unitName="Grom Răng Sói"
                skillName="Lốc Xoáy"
                title="Sói Tuyệt Nguyệt Nha"
                color="#ef5a52"
                secondaryColor="#ffd8d5"
                side="enemy"
                durMs={ANIM_MS}
                progress={progress}
                compact
                className="absolute top-6 right-4 max-w-[92%]"
              />
              <ArenaMock
                accentLeft="#f2b238"
                accentRight="#ef5a52"
                activeSide="enemy"
                unitLeft="BORIN"
                unitRight="GROM"
              />
            </div>
          </section>

          {/* Card 4: Mẫu 1 Celestial/Ice accent check */}
          <section className="rounded-xl border border-[#56d6f5]/35 bg-[#0b0f1b] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/6">
              <span className="text-[11px] font-extrabold tracking-wide text-[#f8eed6]">
                4. MẪU 1 — MÀU HỆ BĂNG / THIÊN GIỚI
              </span>
              <span className="rounded bg-[#56d6f5]/20 border border-[#56d6f5]/45 px-1.5 py-0.5 text-[9px] font-bold text-[#aef0ff]">
                ĐA NGUYÊN TỐ
              </span>
            </div>
            <div
              className="relative h-[184px] overflow-hidden"
              style={{
                background:
                  "radial-gradient(ellipse 60% 70% at 22% 96%, rgba(86,214,245,0.18), transparent 65%), radial-gradient(ellipse 50% 60% at 78% 96%, rgba(154,116,255,0.14), transparent 65%), #090d18",
              }}
            >
              <UltTitleOverlay
                mode="slash"
                unitName="Seraphina"
                skillName="Tinh Hà Thẩm Phán"
                title="Thiên Khung Cực Quang"
                color="#56d6f5"
                secondaryColor="#e0faff"
                side="player"
                durMs={ANIM_MS}
                progress={progress}
                compact
                className="absolute top-6 left-1/2 -translate-x-1/2 w-[96%]"
              />
              <ArenaMock
                accentLeft="#56d6f5"
                accentRight="#9a74ff"
                activeSide="player"
                unitLeft="SERAPH"
                unitRight="BOSS"
              />
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

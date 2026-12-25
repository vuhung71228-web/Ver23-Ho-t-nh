"use client"

import { Castle, ChevronRight, Lock, Skull, Target, Trophy } from "lucide-react"
import { useGameSelector } from "@/lib/game/state/store"
import { INDIE_ART } from "./indie-art"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"

export type ChallengeModeId = "raid" | "tower" | "training"

interface ModesHubProps {
  onSelectMode: (mode: ChallengeModeId) => void
}

interface ModeDef {
  id: ChallengeModeId
  title: string
  subtitle: string
  eyebrow: string
  art: string
  accent: string
  iconBg: string
  icon: React.ElementType
}

const MODE_DEFS: ModeDef[] = [
  {
    id: "raid",
    title: "Đột Kích Boss",
    subtitle: "Khiêu chiến quái chủ theo ngày, săn mảnh hiếm & trang bị đặc biệt.",
    eyebrow: "Pháo Đài Hắc Ám",
    art: INDIE_ART.spireCitadel,
    accent: "text-[#f29e92]",
    iconBg: "bg-[#e05d4e]/20 border-[#e05d4e]/50",
    icon: Skull,
  },
  {
    id: "tower",
    title: "Tháp Vô Tận",
    subtitle: "Leo tầng liên tiếp không hồi đầy giữa các trận, lập kỷ lục tối thượng.",
    eyebrow: "Tháp Aetheria",
    art: INDIE_ART.combatBridge,
    accent: "text-[#9cd0f5]",
    iconBg: "bg-[#7ab6e8]/20 border-[#7ab6e8]/50",
    icon: Castle,
  },
  {
    id: "training",
    title: "Phòng Tập",
    subtitle: "Thử nghiệm đội hình, kỹ năng & hệ tộc tự do không mất tài nguyên.",
    eyebrow: "Thao Trường Tự Do",
    art: INDIE_ART.forgeVault,
    accent: "text-[#f8de7e]",
    iconBg: "bg-[#e2b154]/20 border-[#e2b154]/50",
    icon: Target,
  },
]

export function ModesHub({ onSelectMode }: ModesHubProps) {
  const towerState = useGameSelector(s => s.towerState)
  const towerRecord = useGameSelector(s => s.towerRecord ?? 0)
  const raidState = useGameSelector(s => (s as { raidState?: { attemptsLeft?: number } }).raidState)
  const isInTower = !!towerState
  const { playSound } = useSound()

  return (
    <div className="flex h-full min-h-0 flex-col justify-center overflow-hidden px-3 py-3 sm:px-6 sm:py-5">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 sm:gap-5 [@media(max-height:520px)]:gap-2">
        {/* Heading */}
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#ead9ae]/85">
              Biên Giới Aetheria
            </p>
            <h2 className="font-fantasy text-xl font-bold tracking-[0.02em] text-[#fbf5e6] [text-shadow:0_2px_10px_rgba(0,0,0,0.75)] sm:text-2xl [@media(max-height:520px)]:text-base">
              Chọn Chế Độ Thử Thách
            </h2>
          </div>
          {isInTower && (
            <div className="flex items-center gap-1.5 rounded-full border border-[#7ab6e8]/55 bg-[#152438]/90 px-3 py-1 text-[11px] font-medium text-[#d7ebfc]">
              <Lock className="size-3 text-[#7ab6e8]" />
              <span>Đang leo Tháp · Tầng {towerState.floor}</span>
            </div>
          )}
        </div>

        {/* 3 Painterly Full-Height Mode Portals */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4 [@media(max-height:520px)]:grid-cols-3 [@media(max-height:520px)]:gap-2.5">
          {MODE_DEFS.map(mode => {
            const Icon = mode.icon
            const disabled = isInTower && mode.id !== "tower"
            const statusText =
              mode.id === "tower"
                ? towerState
                  ? `Đang ở Tầng ${towerState.floor}`
                  : towerRecord > 0
                  ? `Kỷ lục · Tầng ${towerRecord}`
                  : "Chưa có kỷ lục"
                : mode.id === "raid"
                ? typeof raidState?.attemptsLeft === "number"
                  ? `Còn ${raidState.attemptsLeft} lượt hôm nay`
                  : "Làm mới mỗi ngày"
                : "Không giới hạn lượt"

            return (
              <button
                key={mode.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (disabled) return
                  playSound("ui_click")
                  onSelectMode(mode.id)
                }}
                className={cn(
                  "rpg-mode-card group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#f1e5c6]/32 text-left transition-[transform,border-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f8de7e]/75",
                  "min-h-[112px] sm:min-h-[290px] lg:min-h-[340px] [@media(max-height:520px)]:min-h-[195px]",
                  disabled
                    ? "cursor-not-allowed opacity-45 grayscale-[0.45]"
                    : "cursor-pointer hover:-translate-y-1 hover:border-[#f8de7e]/70 hover:shadow-[0_20px_48px_-14px_rgba(0,0,0,0.85)]",
                )}
              >
                {/* Painted backdrop */}
                <img decoding="async"
                  src={mode.art}
                  alt=""
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                />
                {/* Vertical atmospheric scrim */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(13,20,30,0.42) 0%, rgba(13,20,30,0.68) 54%, rgba(10,16,25,0.95) 100%)",
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#f8de7e]/50 to-transparent" />

                {/* Top eyebrow */}
                <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 pt-3 sm:px-4 sm:pt-4 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:pt-2.5">
                  <span
                    className={cn(
                      "grid size-8 place-items-center rounded-lg border sm:size-10 [@media(max-height:520px)]:size-7",
                      mode.iconBg,
                    )}
                  >
                    <Icon className={cn("size-4 sm:size-5 [@media(max-height:520px)]:size-3.5", mode.accent)} />
                  </span>
                  {disabled && <Lock className="size-4 text-[#cfd7e0]/80" />}
                </div>

                {/* Bottom copy */}
                <div className="relative z-10 flex flex-col gap-1.5 px-3.5 pb-3.5 pt-6 sm:px-4 sm:pb-4 sm:pt-12 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:pb-2.5 [@media(max-height:520px)]:pt-4">
                  <p className={cn("text-[10px] font-semibold uppercase tracking-[0.16em]", mode.accent)}>
                    {mode.eyebrow}
                  </p>
                  <h3 className="font-fantasy text-base font-bold text-[#fbf5e6] [text-shadow:0_2px_6px_rgba(0,0,0,0.85)] sm:text-xl [@media(max-height:520px)]:text-sm">
                    {mode.title}
                  </h3>
                  <p className="line-clamp-2 text-[11.5px] leading-snug text-[#d4dce6]/92 sm:text-xs [@media(max-height:520px)]:text-[10.5px]">
                    {mode.subtitle}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between border-t border-[#f1e5c6]/20 pt-2 text-[11px] font-medium [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:pt-1.5">
                    <span className="flex items-center gap-1.5 text-[#ead9ae] tabular-nums">
                      {mode.id === "tower" && towerRecord > 0 && (
                        <Trophy className="size-3 text-[#f8de7e]" />
                      )}
                      {statusText}
                    </span>
                    <span className="flex items-center gap-0.5 font-semibold text-[#fbf5e6] transition-transform group-hover:translate-x-0.5">
                      {disabled ? "Khóa" : "Vào"}
                      {!disabled && <ChevronRight className="size-3.5 text-[#f8de7e]" />}
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

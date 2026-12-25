"use client"

import { useMemo, useState } from "react"
import {
  Backpack, BookOpen, CalendarDays, ChevronDown, ChevronUp, Compass,
  Crosshair, Eye, Globe, Lock, MoreHorizontal, Plus, Scroll, ScrollText,
  Shield, ShoppingBag, Sparkles, Swords, Users, X,
} from "lucide-react"
import {
  useGameSelector,
  useGameActions,
  getUnlockedTeamSlots,
  getTeamSlotUnlockStage,
  evaluateWinStreakEligibility,
  streakGoldMultiplier,
} from "@/lib/game/state/store"
import { getEnemyLevel } from "@/lib/game/engine/combat"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { computeSynergies } from "@/lib/game/data/factions"
import { RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { resolveHeroAvatarSrc, getHeroAvatarImgClass, isEmblemAvatarSrc } from "@/lib/game/avatar/resolve-avatar"
import { getHeroEquipCount } from "@/lib/game/hero-filter"
import { useSound } from "@/hooks/use-sound"
import { cn } from "@/lib/utils"
import type { ActiveEvent, BattleRow, Rarity } from "@/lib/game/types"

const EMPTY_EVENTS: ActiveEvent[] = []

export type LobbyNavTarget =
  | "heroes_hub"
  | "recruit"
  | "shop"
  | "inventory"
  | "modes"
  | "quests"
  | "events"
  | "codex"
  | "battlelog"
  | "community"
  | "tower"

export type LobbyOverlayKind = "formation" | "scout" | "synergy"

interface RpgLobbyHubProps {
  onNavigate: (target: LobbyNavTarget) => void
  onOpenOverlay: (overlay: LobbyOverlayKind, slot?: number | null) => void
  claimableCount: number
}

const RARITY_FRAME: Record<Rarity, string> = {
  common:       "border-[#b8b1a1]/45 shadow-[0_6px_18px_rgba(0,0,0,0.45)]",
  rare:         "border-[#6eb5eb]/70 shadow-[0_6px_22px_rgba(56,130,210,0.35)]",
  epic:         "border-[#b983f7]/75 shadow-[0_6px_22px_rgba(155,95,220,0.38)]",
  legendary:    "border-[#f0be59]/85 shadow-[0_8px_26px_rgba(226,177,84,0.42)]",
  mythic:       "border-[#f27c6c]/85 shadow-[0_8px_26px_rgba(224,93,78,0.45)]",
  celestial:    "border-[#fff2b8]/90 shadow-[0_8px_30px_rgba(255,235,160,0.52)]",
  transcendent: "border-[#c48be8]/90 shadow-[0_8px_30px_rgba(196,139,232,0.52)]",
  divine:       "border-[#f4d078]/92 shadow-[0_8px_30px_rgba(244,208,120,0.55)]",
  primordial:   "border-[#ff7eb3]/90 shadow-[0_8px_30px_rgba(255,110,165,0.52)]",
}

const ROLE_SHORT: Record<string, string> = {
  warrior:  "Đấu Sĩ",
  mage:     "Pháp Sư",
  assassin: "Sát Thủ",
  tank:     "Vệ Binh",
  marksman: "Xạ Thủ",
  support:  "Trợ Thủ",
}

const EVENT_LABELS: Record<string, string> = {
  blood_moon:   "Trăng Máu",
  war_economy:  "Chiến Tranh",
  black_market: "Chợ Đen",
}

export function RpgLobbyHub({
  onNavigate,
  onOpenOverlay,
  claimableCount,
}: RpgLobbyHubProps) {
  const team = useGameSelector(s => s.team)
  const heroes = useGameSelector(s => s.heroes)
  const teamRowsRaw = useGameSelector(s => s.teamRows)
  const teamReserveRaw = useGameSelector(s => s.teamReserve)
  const currentStage = useGameSelector(s => s.currentStage)
  const highestStage = useGameSelector(s => s.highestStage)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const cachedEnemyTeam = useGameSelector(s => s.cachedEnemyTeam)
  const activeEvents = useGameSelector(s => s.activeEvents ?? EMPTY_EVENTS)
  const battleHistoryCount = useGameSelector(s => (s.battleHistory ?? []).length)
  const statPoints = useGameSelector(s => s.statPoints)
  const skillPoints = useGameSelector(s => s.skillPoints)
  const towerState = useGameSelector(s => s.towerState)
  const winStreak = useGameSelector(s => s.winStreak ?? 0)
  const { dispatch, startCombat, startWatchCombat } = useGameActions()
  const { playSound } = useSound()

  const [moreMenuOpen, setMoreMenuOpen] = useState(false)

  const isInTower = !!towerState
  const unlockedSlots = getUnlockedTeamSlots(clearedStage)
  const teamRows: BattleRow[] = teamRowsRaw?.length === 6 ? teamRowsRaw : Array(6).fill("back")
  const teamHeroes = useMemo(
    () => team.map(id => (id ? heroes.find(h => h.uid === id) ?? null : null)),
    [team, heroes],
  )
  const teamTpls = useMemo(
    () => teamHeroes.filter((h): h is NonNullable<typeof h> => !!h).map(h => HEROES_BY_ID[h.templateId]).filter(Boolean),
    [teamHeroes],
  )
  const synergies = useMemo(() => computeSynergies(teamTpls), [teamTpls])

  const filledIndices = team.map((id, i) => (id ? i : -1)).filter(i => i >= 0)
  const hasTeam = filledIndices.length > 0
  const hasFront = filledIndices.some(i => teamRows[i] === "front")
  const canWatch = clearedStage > 0 && currentStage <= clearedStage

  const frontSlots = useMemo(() => [0, 1, 2, 3, 4, 5].filter(i => teamRows[i] === "front"), [teamRows])
  const backSlots = useMemo(() => [0, 1, 2, 3, 4, 5].filter(i => teamRows[i] === "back"), [teamRows])

  const activeHeroLevels = useMemo(() => {
    const reserveIds = teamReserveRaw ?? []
    return heroes
      .filter(h => team.includes(h.uid) || reserveIds.includes(h.uid))
      .map(h => h.level)
  }, [heroes, team, teamReserveRaw])

  const streakElig = useMemo(
    () =>
      evaluateWinStreakEligibility({
        stage: currentStage,
        clearedStage,
        enemyLevel: getEnemyLevel(currentStage),
        teamHeroLevels: activeHeroLevels,
      }),
    [currentStage, clearedStage, activeHeroLevels],
  )

  const stageTierDesc =
    currentStage <= 8 ? "Quái Thường"
    : currentStage <= 28 ? "Quái Hiếm"
    : currentStage <= 65 ? "Sử Thi"
    : currentStage <= 115 ? "Huyền Thoại"
    : currentStage <= 180 ? "Thần Thoại"
    : currentStage <= 250 ? "Thiên Giới"
    : "Hỗn Mang"

  const upgradePoints = statPoints + skillPoints
  const curMult = streakGoldMultiplier(winStreak)

  const utilityItems: Array<{
    id: LobbyNavTarget
    label: string
    icon: React.ElementType
    tone: string
    badge?: number
    subtleDot?: boolean
  }> = [
    { id: "quests", label: "Nhiệm Vụ", icon: Scroll, tone: "text-[#f8de7e]", badge: claimableCount > 0 ? claimableCount : undefined },
    { id: "events", label: "Sự Kiện", icon: CalendarDays, tone: "text-[#f29e92]", badge: activeEvents.length > 0 ? activeEvents.length : undefined },
    { id: "codex", label: "Thư Viện", icon: BookOpen, tone: "text-[#e7cf96]" },
    { id: "battlelog", label: "Nhật Ký", icon: ScrollText, tone: "text-[#e88174]", subtleDot: battleHistoryCount > 0 },
    { id: "community", label: "Cộng Đồng", icon: Globe, tone: "text-[#8ac4f0]" },
  ]

  const dockItems: Array<{
    id: LobbyNavTarget
    label: string
    icon: React.ElementType
    iconTint: string
    badge?: number
    highlight?: boolean
  }> = [
    { id: "heroes_hub", label: "Anh Hùng", icon: Users, iconTint: "text-[#8ac4f0]", badge: upgradePoints > 0 ? upgradePoints : undefined },
    { id: "recruit", label: "Triệu Hồi", icon: Sparkles, iconTint: "text-[#f8de7e]" },
    { id: "shop", label: "Cửa Hàng", icon: ShoppingBag, iconTint: "text-[#f3d184]" },
    { id: "inventory", label: "Kho Đồ", icon: Backpack, iconTint: "text-[#78d2a2]" },
    { id: "modes", label: "Chế Độ", icon: Compass, iconTint: isInTower ? "text-[#f8de7e]" : "text-[#e89588]", highlight: isInTower },
  ]

  const renderSlotToken = (slotIdx: number, row: BattleRow) => {
    const owned = teamHeroes[slotIdx]
    const isLocked = slotIdx >= unlockedSlots
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    const avatarSrc = owned ? resolveHeroAvatarSrc(owned.templateId, false) : null
    const equipCount = owned ? getHeroEquipCount(owned) : 0
    const unlockStage = isLocked ? getTeamSlotUnlockStage(slotIdx) : null

    if (isLocked) {
      return (
        <div
          key={slotIdx}
          title={`Mở khóa sau tầng ${unlockStage}`}
          className="rpg-stage-slot rpg-stage-slot--locked relative flex flex-col items-center justify-end pb-1.5 text-[#a99e8d]/65"
        >
          <div className="mb-1 flex flex-col items-center gap-0.5 opacity-60">
            <Lock className="size-3.5 sm:size-4" />
            <span className="font-mono text-[9.5px] font-bold tabular-nums">T{unlockStage}</span>
          </div>
          <div className="octo-lobby-pedestal h-3.5 w-12 sm:h-4 sm:w-16 opacity-45" />
        </div>
      )
    }

    if (!owned || !tpl) {
      return (
        <button
          key={slotIdx}
          type="button"
          onClick={() => {
            playSound("ui_click")
            onOpenOverlay("formation", slotIdx)
          }}
          title={`Thêm tướng vào ${row === "front" ? "hàng trước" : "hàng sau"} (Ô ${slotIdx + 1})`}
          className="rpg-stage-slot rpg-stage-slot--empty group relative flex flex-col items-center justify-end pb-1.5 text-[#ead9ae]/80 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="mb-1 flex flex-col items-center gap-0.5 transition-transform group-hover:scale-110">
            <Plus className="size-4 text-[#efd07e] sm:size-5" />
            <span className="font-mono text-[9px] font-bold [text-shadow:0_1px_4px_rgba(0,0,0,0.95)]">Ô {slotIdx + 1}</span>
          </div>
          <div className="octo-lobby-pedestal h-3.5 w-12 sm:h-4 sm:w-16 transition-colors group-hover:border-[#efd07e]/75" />
        </button>
      )
    }

    const isSvgEmblem = isEmblemAvatarSrc(avatarSrc, owned.templateId)

    return (
      <button
        key={slotIdx}
        type="button"
        onClick={() => {
          playSound("ui_click")
          onOpenOverlay("formation", slotIdx)
        }}
        title={`${tpl.name} · Lv.${owned.level} · Nhấn để chỉnh đội hình`}
        className="group relative flex flex-col items-center justify-end px-0.5 pt-1 pb-0.5 transition-transform duration-150 hover:-translate-y-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#efd07e]/70 rounded-lg"
      >
        {/* Full-body pixel hero standing directly on the bridge floor */}
        <div className="relative flex h-[62px] w-[58px] items-end justify-center sm:h-[92px] sm:w-[86px] md:h-[104px] md:w-[96px] [@media(max-height:520px)]:!h-[58px] [@media(max-height:520px)]:!w-[56px]">
          {/* Soft elliptical ground contact shadow & subtle floor ring on hover */}
          <span
            aria-hidden
            className="octo-sprite-shadow pointer-events-none absolute bottom-0 left-1/2 h-3.5 w-[74%] -translate-x-1/2 rounded-full transition-all duration-150 group-hover:w-[84%]"
          />
          <span
            aria-hidden
            className="octo-floor-ring pointer-events-none absolute -bottom-1 left-1/2 h-7 w-[92%] -translate-x-1/2 opacity-0 transition-opacity duration-150 group-hover:opacity-100 border border-[#efd07e]/75 shadow-[0_0_12px_rgba(239,208,126,0.45)]"
          />

          {/* Level & equip micro tags floating unobtrusively */}
          <span className="absolute left-0 top-0 z-20 rounded-[3px] border border-[#efd07e]/45 bg-[#120e0b]/90 px-1 font-mono text-[8.5px] font-bold leading-[1.25] text-[#f8de7e] tabular-nums shadow sm:text-[9.5px]">
            {owned.level}
          </span>
          {equipCount > 0 && (
            <span className="absolute right-0 top-0 z-20 rounded-[3px] border border-[#6ec89a]/45 bg-[#120e0b]/90 px-1 font-mono text-[8px] font-bold leading-[1.25] text-[#88dcb0] shadow sm:text-[9px]">
              {equipCount}/3
            </span>
          )}

          {avatarSrc ? (
            <img decoding="async"
              src={avatarSrc}
              alt={tpl.name}
              draggable={false}
              className={cn(
                "relative z-10 h-full w-full object-contain object-bottom transition-transform duration-200 group-hover:scale-105",
                isSvgEmblem ? "opacity-90" : "pixel-sprite octo-sprite-drop octo-sprite-idle",
                row === "back" && "scale-[0.94]",
              )}
              style={{ animationDelay: `${(slotIdx * 0.35).toFixed(2)}s` }}
            />
          ) : (
            <div className="relative z-10 grid size-10 place-items-center text-xs font-bold text-[#ead9ae]">
              {tpl.name.slice(0, 2)}
            </div>
          )}
        </div>

        {/* Crisp minimal nameplate resting directly beneath boots */}
        <div className="relative z-20 -mt-1 max-w-[74px] sm:max-w-[96px] rounded-[4px] border border-[#ceac6c]/38 bg-[#120e0b]/88 px-1.5 py-[1px] text-center shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
          <p className={cn("truncate text-[9px] font-bold leading-tight sm:text-[10px]", RARITY_TEXT_CLASS[tpl.rarity] ?? "text-[#fbf5e6]")}>
            {tpl.name.split(" ")[0]}
          </p>
        </div>
      </button>
    )
  }

  const renderCampaignControls = (compact = false) => (
    <div className={cn(
      "flex items-center gap-2",
      compact ? "w-full justify-between" : "justify-end sm:gap-2 [@media(max-height:520px)]:gap-1.5",
    )}>
      {/* Stage stepper plate */}
      <div className="rpg-plate flex h-9 shrink-0 items-center gap-0.5 px-1 [@media(max-height:520px)]:h-8">
        <button
          type="button"
          aria-label="Giảm tầng"
          disabled={currentStage <= 1}
          onClick={() => {
            playSound("ui_click")
            dispatch({ type: "SET_STAGE", stage: currentStage - 1 })
          }}
          className="grid size-7 place-items-center rounded-[4px] text-[#f4e8c9] hover:bg-[#f1e5c6]/14 disabled:opacity-35 cursor-pointer"
        >
          <ChevronDown className="size-3.5" />
        </button>
        <span className="min-w-[58px] px-1 text-center font-mono text-xs font-bold text-[#fbf5e6] tabular-nums sm:min-w-[66px]">
          Tầng {currentStage}
        </span>
        <button
          type="button"
          aria-label="Tăng tầng"
          disabled={currentStage >= clearedStage + 1}
          onClick={() => {
            playSound("ui_click")
            dispatch({ type: "SET_STAGE", stage: currentStage + 1 })
          }}
          className="grid size-7 place-items-center rounded-[4px] text-[#f4e8c9] hover:bg-[#f1e5c6]/14 disabled:opacity-35 cursor-pointer"
        >
          <ChevronUp className="size-3.5" />
        </button>
      </div>

      {canWatch && hasFront && (
        <button
          type="button"
          onClick={() => {
            playSound("ui_click")
            startWatchCombat()
          }}
          disabled={!hasTeam}
          className="btn-cyan flex h-9 items-center gap-1 rounded-[7px] px-3 text-xs font-bold tracking-[0.02em] whitespace-nowrap shrink-0 cursor-pointer [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-2.5"
        >
          <Eye className="size-3.5" />
          <span className="hidden min-[440px]:inline">Xem AI</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          if (!hasTeam || !hasFront) {
            playSound("ui_click")
            onOpenOverlay("formation", null)
            return
          }
          playSound("ui_click")
          startCombat()
        }}
        className={cn(
          "btn-gold rpg-cta-gold flex h-9 items-center justify-center gap-1.5 px-5 font-fantasy text-xs font-bold tracking-[0.08em] whitespace-nowrap shrink-0 sm:h-10 sm:px-6 sm:text-[13px] [@media(max-height:520px)]:h-8 [@media(max-height:520px)]:px-4 cursor-pointer",
          compact && "flex-1",
        )}
      >
        <Swords className="size-4" />
        <span>{!hasTeam || !hasFront ? "XẾP ĐỘI" : "XUẤT TRẬN"}</span>
      </button>
    </div>
  )

  return (
    <div className="relative flex flex-1 min-h-0 flex-col justify-between overflow-hidden select-none">
      {/* ── Soft directional atmospheric readability scrims (keeps center bridge vista vivid!) ── */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 58% at 50% 42%, rgba(12,18,28,0.02) 0%, rgba(10,16,26,0.44) 100%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[48%]"
        style={{
          background:
            "linear-gradient(0deg, rgba(10,15,24,0.90) 0%, rgba(12,18,28,0.50) 56%, transparent 100%)",
        }}
      />

      {/* ── UPPER LAYER: Floating Stage Emblem (Left) & Compact Utility Rail (Right) ── */}
      <div className="relative z-10 flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5 [@media(max-height:520px)]:px-3 [@media(max-height:520px)]:pt-1.5">
        {/* Top-left: Crafted crest campaign plaque */}
        <div className="rpg-campaign-plaque min-w-0 max-w-[60%] rounded-r-lg py-1.5 pl-3 pr-4 sm:max-w-md [@media(max-height:520px)]:py-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f4dfaa] [text-shadow:0_1px_6px_rgba(0,0,0,0.9)] sm:text-[11px]">
              Chiến Dịch · Tầng {currentStage}
            </span>
            {activeEvents.slice(0, 1).map(ae => (
              <button
                key={ae.eventId}
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  onNavigate("events")
                }}
                className="text-[10px] font-semibold text-[#ffada1] underline-offset-2 hover:underline [text-shadow:0_1px_6px_rgba(0,0,0,0.92)] cursor-pointer"
              >
                {EVENT_LABELS[ae.eventId] ?? ae.eventId}
              </button>
            ))}
          </div>

          <h2 className="font-fantasy text-xl font-bold leading-tight tracking-[0.03em] text-[#fdf7e7] [text-shadow:0_3px_12px_rgba(0,0,0,0.92)] sm:text-3xl [@media(max-height:520px)]:text-lg">
            Tháp Aetheria
          </h2>

          <p className="mt-0.5 truncate text-[11px] font-medium text-[#e4dfd3]/92 [text-shadow:0_1px_6px_rgba(0,0,0,0.92)] sm:text-xs [@media(max-height:520px)]:text-[10.5px]">
            {stageTierDesc} · Kỷ lục T{highestStage}
            {winStreak > 0 && streakElig.eligible
              ? ` · Chuỗi ×${winStreak}${curMult > 1 ? ` (×${curMult.toFixed(2)})` : ""}`
              : currentStage <= clearedStage
              ? " · Đã vượt (Xem AI)"
              : ""}
          </p>

          {isInTower && (
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                onNavigate("tower")
              }}
              className="rpg-plate mt-2 inline-flex items-center gap-1.5 border-[#7ab6e8]/65 px-3 py-1 text-[11px] font-semibold text-[#e2f2ff] shadow-lg cursor-pointer"
            >
              <Lock className="size-3 text-[#7ab6e8]" />
              Tiếp tục Tháp Vô Tận · Tầng {towerState.floor}
            </button>
          )}
        </div>

        {/* Top-right: Beveled RPG utility icon tiles */}
        <div className="relative flex shrink-0 flex-col items-end gap-1.5">
          {/* Desktop & mobile landscape: compact crisp single row */}
          <div className="hidden sm:flex [@media(max-height:520px)]:flex items-center gap-1.5 [@media(max-height:520px)]:gap-1">
            {utilityItems.map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isInTower}
                  onClick={() => {
                    if (isInTower) return
                    playSound("ui_click")
                    onNavigate(item.id)
                  }}
                  title={isInTower ? "Hoàn tất hoặc rời Tháp Vô Tận trước" : item.label}
                  className={cn(
                    "rpg-util-tile group relative flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold text-[#f3edde] [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1",
                    isInTower
                      ? "cursor-not-allowed opacity-40"
                      : "cursor-pointer hover:-translate-y-0.5",
                  )}
                >
                  <Icon className={cn("size-3.5 shrink-0", item.tone)} />
                  <span className="hidden lg:inline whitespace-nowrap">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="grid min-w-[16px] h-4 place-items-center rounded-[4px] bg-[#d94d3f] px-1 font-mono text-[9.5px] font-bold text-white leading-none tabular-nums shadow">
                      {item.badge}
                    </span>
                  )}
                  {item.badge === undefined && item.subtleDot && (
                    <span className="size-1.5 rounded-full bg-[#7ab6e8]" />
                  )}
                </button>
              )
            })}
          </div>

          {/* Narrow portrait phone: Quests + Events + More button */}
          <div className="flex sm:hidden [@media(max-height:520px)]:hidden items-center gap-1">
            {utilityItems.slice(0, 2).map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isInTower}
                  onClick={() => {
                    if (isInTower) return
                    playSound("ui_click")
                    onNavigate(item.id)
                  }}
                  aria-label={item.label}
                  className={cn(
                    "rpg-util-tile relative grid size-9 place-items-center",
                    isInTower ? "opacity-40" : "cursor-pointer",
                  )}
                >
                  <Icon className={cn("size-4", item.tone)} />
                  {item.badge !== undefined && (
                    <span className="absolute -right-0.5 -top-0.5 grid min-w-[15px] h-[15px] place-items-center rounded-[4px] bg-[#d94d3f] px-0.5 font-mono text-[9px] font-bold text-white leading-none shadow">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setMoreMenuOpen(o => !o)
              }}
              aria-label="Mở rộng menu"
              className="rpg-util-tile relative grid size-9 place-items-center text-[#f2ece0] cursor-pointer"
            >
              {moreMenuOpen ? <X className="size-4" /> : <MoreHorizontal className="size-4" />}
            </button>
          </div>

          {moreMenuOpen && (
            <div className="absolute right-0 top-10 z-40 flex min-w-[160px] flex-col gap-1 rounded-xl border border-[#f1e5c6]/32 bg-[#16120e]/98 p-1.5 shadow-2xl sm:hidden">
              {utilityItems.slice(2).map(item => {
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isInTower}
                    onClick={() => {
                      if (isInTower) return
                      playSound("ui_click")
                      setMoreMenuOpen(false)
                      onNavigate(item.id)
                    }}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#f2ece0]",
                      isInTower ? "opacity-40" : "hover:bg-[#f1e5c6]/10",
                    )}
                  >
                    <Icon className={cn("size-4 shrink-0", item.tone)} />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── CENTER-LOWER LIVE SQUAD SHOWCASE (Open Bridge Vista Above!) ── */}
      <div className="rpg-lobby-stage relative z-10 flex flex-1 min-h-0 flex-col items-center justify-end gap-2 px-2 pb-2 sm:gap-2.5 sm:px-5 sm:pb-4 [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:pb-1.5">
        {/* Squad formation strip standing cleanly over the lower bridge */}
        <div className="flex w-full max-w-4xl flex-col items-center gap-1.5 [@media(max-height:520px)]:gap-1">
          <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:gap-4 [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:gap-3">
            {/* Back row */}
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#b8ddf5]/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.92)]">
                <Crosshair className="size-2.5" />
                <span>Hàng Sau</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {backSlots.map(idx => renderSlotToken(idx, "back"))}
                {backSlots.length === 0 && (
                  <span className="text-[10.5px] italic text-[#cfd7e0]/75 px-2">Trống</span>
                )}
              </div>
            </div>

            <div className="hidden h-12 w-px bg-gradient-to-b from-transparent via-[#f1e5c6]/35 to-transparent sm:block [@media(max-height:520px)]:block [@media(max-height:520px)]:h-10" />

            {/* Front row */}
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#f6e3ad]/95 [text-shadow:0_1px_4px_rgba(0,0,0,0.92)]">
                <Swords className="size-2.5" />
                <span>Hàng Trước</span>
                {hasTeam && !hasFront && (
                  <span className="ml-0.5 text-[#ffada1] normal-case tracking-normal">· Cần ≥1</span>
                )}
              </div>
              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {frontSlots.map(idx => renderSlotToken(idx, "front"))}
                {frontSlots.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("ui_click")
                      onOpenOverlay("formation", 0)
                    }}
                    className="rounded-lg border border-dashed border-[#f2c878]/65 bg-[#e2b154]/14 px-2.5 py-2 text-[10.5px] font-semibold text-[#f8de7e] cursor-pointer"
                  >
                    Đặt tướng trước
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Beveled tactical quick-actions right beneath squad */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                onOpenOverlay("formation", null)
              }}
              className="rpg-plate inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#f5eedc] cursor-pointer whitespace-nowrap"
            >
              <Shield className="size-3 text-[#f8de7e]" />
              Đội Hình ({filledIndices.length}/{unlockedSlots})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                onOpenOverlay("scout")
              }}
              className={cn(
                "rpg-plate inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap",
                cachedEnemyTeam ? "rpg-plate--danger text-[#ffd4ce]" : "text-[#f5eedc]",
              )}
            >
              <Eye className="size-3 text-[#f29e92]" />
              {cachedEnemyTeam ? "Xem Địch" : "Thám Thính"}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                onOpenOverlay("synergy")
              }}
              className="rpg-plate inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#f5eedc] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="size-3 text-[#78d2a2]" />
              Hệ Tộc ({synergies.length})
            </button>
          </div>
        </div>

        {/* Portrait-only Campaign Action Row: floats cleanly ABOVE the bottom 5-tab nav dock */}
        <div className="flex w-full max-w-md items-center pt-1 sm:hidden [@media(max-height:520px)]:!hidden">
          {renderCampaignControls(true)}
        </div>
      </div>

      {/* ── BOTTOM RPG COMMAND DOCK (Single-row desktop/landscape; clean 5-tab bar on portrait) ── */}
      <footer className="rpg-lobby-dock relative z-20 shrink-0 border-t border-[#f1e5c6]/26 px-2 py-1.5 sm:px-4 sm:py-2 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2">
          {/* Primary 5 destinations */}
          <nav
            aria-label="Điều hướng chính"
            className="grid w-full grid-cols-5 gap-1 sm:flex sm:w-auto sm:items-center sm:gap-1.5 [@media(max-height:520px)]:flex [@media(max-height:520px)]:w-auto [@media(max-height:520px)]:items-center [@media(max-height:520px)]:gap-1"
          >
            {dockItems.map(item => {
              const Icon = item.icon
              const disabled = isInTower && item.id !== "modes"
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return
                    playSound("ui_click")
                    onNavigate(item.id)
                  }}
                  className={cn(
                    "rpg-dock-btn group flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 sm:flex-row sm:gap-1.5 sm:px-3.5 sm:py-2 [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:gap-1.5 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 whitespace-nowrap shrink-0",
                    item.highlight ? "rpg-dock-btn--active text-[#ebf6ff]" : "text-[#f2ecde]",
                    disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer hover:-translate-y-0.5",
                  )}
                >
                  <Icon className={cn("size-4 shrink-0 sm:size-4 [@media(max-height:520px)]:size-3.5", item.iconTint)} />
                  <span className="font-sans text-[10px] font-semibold tracking-[0.02em] sm:text-xs [@media(max-height:520px)]:text-[11px]">
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="absolute right-1 top-0.5 grid min-w-[15px] h-[15px] place-items-center rounded-[4px] bg-[#d94d3f] px-1 font-mono text-[9px] font-bold text-white leading-none tabular-nums shadow sm:static sm:ml-0.5">
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Desktop & mobile landscape campaign cluster */}
          <div className="hidden shrink-0 sm:flex [@media(max-height:520px)]:flex">
            {renderCampaignControls(false)}
          </div>
        </div>
      </footer>
    </div>
  )
}

"use client"

import { useGameSelector, usePersistableState } from "@/lib/game/state/store"
import { checkObjectiveCompletion } from "@/lib/game/data/quests"
import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowLeft, Backpack, BookOpen, Brain, CalendarDays, Castle, Compass,
  Feather, GitBranch, Globe, Lock, Scroll, ScrollText, ShoppingBag,
  Skull, Sparkles, Target, Users,
} from "lucide-react"
import { Header } from "./header"
import { CombatScreen } from "./combat-screen"
import { AetheriaArtMonogram, AetheriaArtTitle } from "./aetheria-logo"
import { RpgLobbyHub, type LobbyNavTarget, type LobbyOverlayKind } from "./rpg-lobby-hub"
import { ModesHub, type ChallengeModeId } from "./modes-hub"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import { getMusicMuted, getMusicVolume, useMusicPlayer, useSound } from "@/hooks/use-sound"
import { getSharedPortalAudio } from "@/lib/game/audio/portal-audio"
import type { ActiveEvent } from "@/lib/game/types"

const lobbyMistBridgeBg = "/assets/images/lobby_mist_bridge_bg_1796961599947.jpg"
const EMPTY_EVENTS: ActiveEvent[] = []

function TabLoading() {
  return (
    <div className="flex flex-1 items-center justify-center py-16">
      <div className="flex flex-col items-center gap-3">
        <div className="game-spinner" />
        <span className="text-xs text-[#d7cfc0] font-medium tracking-wide">Đang mở bản đồ khu vực...</span>
      </div>
    </div>
  )
}

function retryImport<T>(loader: () => Promise<T>, retries = 2): Promise<T> {
  return loader().catch((err: unknown) => {
    const isChunkErr =
      err instanceof Error &&
      (err.name === "ChunkLoadError" || /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(err.message))

    if (retries > 0) {
      return new Promise<T>((resolve, reject) => {
        setTimeout(() => {
          retryImport(loader, retries - 1).then(resolve, reject)
        }, retries === 2 ? 350 : 900)
      })
    }

    if (isChunkErr && typeof window !== "undefined") {
      try {
        const key = "aetheria_chunk_reload_at"
        const last = Number(sessionStorage.getItem(key) || "0")
        const now = Date.now()
        if (now - last > 10_000) {
          sessionStorage.setItem(key, String(now))
          window.location.reload()
          return new Promise<T>(() => {})
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
    throw err
  })
}

class TabErrorBoundary extends Component<
  { resetKey: string; onBack?: () => void; children: ReactNode },
  { hasError: boolean; isChunkError: boolean }
> {
  state = { hasError: false, isChunkError: false }

  static getDerivedStateFromError(error: Error) {
    const isChunkError =
      error.name === "ChunkLoadError" ||
      /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module/i.test(error.message)
    return { hasError: true, isChunkError }
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, isChunkError: false })
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled via fallback UI
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="font-fantasy text-base font-bold text-[#f8de7e]">
          {this.state.isChunkError ? "Dữ liệu khu vực vừa được cập nhật" : "Không thể tải khu vực này"}
        </p>
        <p className="max-w-md text-xs text-[#cfc7b8]">
          {this.state.isChunkError
            ? "Phiên bản mới đã sẵn sàng. Hãy tải lại trang để đồng bộ bản đồ mới nhất."
            : "Đã xảy ra sự cố tạm thời khi mở khu vực này. Bạn có thể thử tải lại."}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, isChunkError: false })}
            className="rounded-lg border border-[#c79a4b]/50 bg-[#1a2436] px-3.5 py-1.5 text-xs font-semibold text-[#f4ecd8] hover:border-[#f8de7e] cursor-pointer"
          >
            Thử lại
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-gold rpg-cta-gold rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer"
          >
            Tải lại trang
          </button>
          {this.props.onBack && (
            <button
              type="button"
              onClick={this.props.onBack}
              className="rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-[#d7cfc0] hover:text-white cursor-pointer"
            >
              Về Sảnh
            </button>
          )}
        </div>
      </div>
    )
  }
}

const RecruitTab      = dynamic(() => retryImport(() => import("./tabs/recruit-tab")).then(m => m.RecruitTab),           { loading: TabLoading, ssr: false })
const ShopTab         = dynamic(() => retryImport(() => import("./tabs/shop-tab")).then(m => m.ShopTab),                 { loading: TabLoading, ssr: false })
const InventoryTab    = dynamic(() => retryImport(() => import("./tabs/inventory-tab")).then(m => m.InventoryTab),       { loading: TabLoading, ssr: false })
const HeroesTab       = dynamic(() => retryImport(() => import("./tabs/heroes-tab")).then(m => m.HeroesTab),             { loading: TabLoading, ssr: false })
const StatsTab        = dynamic(() => retryImport(() => import("./tabs/stats-tab")).then(m => m.StatsTab),               { loading: TabLoading, ssr: false })
const SkillTreeTab    = dynamic(() => retryImport(() => import("./tabs/skill-tree-tab")).then(m => m.SkillTreeTab),      { loading: TabLoading, ssr: false })
const QuestTab        = dynamic(() => retryImport(() => import("./tabs/quest-tab")).then(m => m.QuestTab),               { loading: TabLoading, ssr: false })
const BlessingPactTab = dynamic(() => retryImport(() => import("./tabs/blessing-pact-tab")).then(m => m.BlessingPactTab),{ loading: TabLoading, ssr: false })
const RaidTab         = dynamic(() => retryImport(() => import("./tabs/raid-tab")).then(m => m.RaidTab),                 { loading: TabLoading, ssr: false })
const TowerTab        = dynamic(() => retryImport(() => import("./tabs/tower-tab")).then(m => m.TowerTab),               { loading: TabLoading, ssr: false })
const EventTab        = dynamic(() => retryImport(() => import("./tabs/event-tab")).then(m => m.EventTab),               { loading: TabLoading, ssr: false })
const CommunityTab    = dynamic(() => retryImport(() => import("./tabs/community-tab")).then(m => m.CommunityTab),       { loading: TabLoading, ssr: false })
const CodexTab        = dynamic(() => retryImport(() => import("./tabs/codex-tab")).then(m => m.CodexTab),               { loading: TabLoading, ssr: false })
const BattleLogTab    = dynamic(() => retryImport(() => import("./tabs/battle-log-tab")).then(m => m.BattleLogTab),      { loading: TabLoading, ssr: false })
const TrainingTab     = dynamic(() => retryImport(() => import("./tabs/training-tab")).then(m => m.TrainingTab),         { loading: TabLoading, ssr: false })

const BattleFormationOverlay = dynamic(() => retryImport(() => import("./tabs/battle-tab")).then(m => m.BattleFormationOverlay), { ssr: false })
const BattleScoutOverlay     = dynamic(() => retryImport(() => import("./tabs/battle-tab")).then(m => m.BattleScoutOverlay),     { ssr: false })
const BattleSynergyOverlay   = dynamic(() => retryImport(() => import("./tabs/battle-tab")).then(m => m.BattleSynergyOverlay),   { ssr: false })

type ViewId =
  | "lobby"
  | "heroes_hub"
  | "recruit"
  | "shop"
  | "inventory"
  | "modes"
  | "raid"
  | "tower"
  | "training"
  | "quests"
  | "events"
  | "codex"
  | "battlelog"
  | "community"

type HeroesSubTab = "roster" | "stats" | "skilltree" | "blessings"

const HEROES_SUB_TABS: Array<{
  id: HeroesSubTab
  label: string
  shortLabel: string
  icon: React.ElementType
  tint: string
}> = [
  { id: "roster",    label: "Tướng",          shortLabel: "Tướng",   icon: Users,     tint: "text-[#8ac4f0]" },
  { id: "stats",     label: "Chỉ Số",         shortLabel: "Chỉ Số",  icon: Brain,     tint: "text-[#f8de7e]" },
  { id: "skilltree", label: "Kỹ Năng",        shortLabel: "Kỹ Năng", icon: GitBranch, tint: "text-[#78d2a2]" },
  { id: "blessings", label: "Phúc & Khế Ước", shortLabel: "Khế Ước", icon: Feather,   tint: "text-[#c3a0f7]" },
]

const CHALLENGE_SUB_TABS: Array<{
  id: ChallengeModeId
  label: string
  shortLabel: string
  icon: React.ElementType
  tint: string
}> = [
  { id: "raid",     label: "Đột Kích",    shortLabel: "Đột Kích", icon: Skull,  tint: "text-[#f29e92]" },
  { id: "tower",    label: "Tháp Vô Tận", shortLabel: "Tháp",     icon: Castle, tint: "text-[#8ac4f0]" },
  { id: "training", label: "Phòng Tập",   shortLabel: "Tập",      icon: Target, tint: "text-[#f8de7e]" },
]

const VIEW_META: Record<Exclude<ViewId, "lobby">, { label: string; icon: React.ElementType; color: string; tabBg: string }> = {
  heroes_hub: { label: "Anh Hùng",          icon: Users,        color: "text-[#8ac4f0]", tabBg: "tab-bg-heroes" },
  recruit:    { label: "Triệu Hồi",         icon: Sparkles,     color: "text-[#f8de7e]", tabBg: "tab-bg-recruit" },
  shop:       { label: "Cửa Hàng",          icon: ShoppingBag,  color: "text-[#f3d184]", tabBg: "tab-bg-shop" },
  inventory:  { label: "Kho Đồ",            icon: Backpack,     color: "text-[#78d2a2]", tabBg: "tab-bg-inventory" },
  modes:      { label: "Chế Độ Thử Thách",  icon: Compass,      color: "text-[#f8de7e]", tabBg: "tab-bg-battle" },
  raid:       { label: "Đột Kích Boss",     icon: Skull,        color: "text-[#f29e92]", tabBg: "tab-bg-raid" },
  tower:      { label: "Tháp Vô Tận",       icon: Castle,       color: "text-[#8ac4f0]", tabBg: "tab-bg-tower" },
  training:   { label: "Phòng Tập",         icon: Target,       color: "text-[#f8de7e]", tabBg: "tab-bg-battle" },
  quests:     { label: "Nhiệm Vụ",          icon: Scroll,       color: "text-[#f8de7e]", tabBg: "tab-bg-quests" },
  events:     { label: "Sự Kiện",           icon: CalendarDays, color: "text-[#f29e92]", tabBg: "tab-bg-quests" },
  codex:      { label: "Thư Viện",          icon: BookOpen,     color: "text-[#e7cf96]", tabBg: "tab-bg-heroes" },
  battlelog:  { label: "Nhật Ký",           icon: ScrollText,   color: "text-[#e88174]", tabBg: "tab-bg-battle" },
  community:  { label: "Cộng Đồng",         icon: Globe,        color: "text-[#8ac4f0]", tabBg: "tab-bg-stats" },
}

export function GameShell({ onRequestLogout }: { onRequestLogout?: () => void }) {
  const [activeView, setActiveView] = useState<ViewId>("lobby")
  const [heroesSubTab, setHeroesSubTab] = useState<HeroesSubTab>("roster")
  const [lobbyOverlay, setLobbyOverlay] = useState<LobbyOverlayKind | null>(null)
  const [overlaySlot, setOverlaySlot] = useState<number | null>(null)

  const { startMusic, stopMusic } = useMusicPlayer()
  const { playSound } = useSound()
  const seenEventKeysRef = useRef<Set<string> | null>(null)
  const audioUnlockedRef = useRef(false)
  const lobbyAfterSfxUnsubRef = useRef<(() => void) | null>(null)

  const hasCombat = useGameSelector(s => !!s.combat)
  const statPoints = useGameSelector(s => s.statPoints)
  const skillPoints = useGameSelector(s => s.skillPoints)
  const towerState = useGameSelector(s => s.towerState)
  const isInTower = !!towerState
  const activeEvents = useGameSelector(s => s.activeEvents ?? EMPTY_EVENTS)
  const persistState = usePersistableState()

  const claimableCount = useMemo(() => {
    const qs = persistState.questState
    return qs
      ? (qs.active ?? []).filter(q => !q.completed && checkObjectiveCompletion(q.objective, persistState, qs)).length
      : 0
  }, [persistState])

  const getMusicMode = useCallback((view: ViewId, hSub: HeroesSubTab) => {
    if (view === "recruit") return "sanctuary" as const
    if (view === "heroes_hub" && (hSub === "blessings" || hSub === "skilltree")) return "sanctuary" as const
    if (view === "shop" || view === "inventory" || view === "quests") return "tavern" as const
    if (view === "tower" || view === "raid" || view === "events" || view === "training" || view === "modes") return "tower" as const
    return "lobby" as const
  }, [])

  const activeViewRef = useRef<ViewId>(activeView)
  const heroesSubTabRef = useRef<HeroesSubTab>(heroesSubTab)
  const hasCombatRef = useRef<boolean>(hasCombat)
  activeViewRef.current = activeView
  heroesSubTabRef.current = heroesSubTab
  hasCombatRef.current = hasCombat

  const handleLogoutWithAudioStop = useCallback(() => {
    if (lobbyAfterSfxUnsubRef.current) {
      lobbyAfterSfxUnsubRef.current()
      lobbyAfterSfxUnsubRef.current = null
    }
    stopMusic()
    const portalAudio = getSharedPortalAudio()
    portalAudio.syncSettings(getMusicMuted(), getMusicVolume())
    portalAudio.primeOnGesture()
    portalAudio.triggerLogoutSequence()
    onRequestLogout?.()
  }, [stopMusic, onRequestLogout])

  useEffect(() => {
    const portalAudio = getSharedPortalAudio()
    const syncPortalAudio = () => {
      portalAudio.syncSettings(getMusicMuted(), getMusicVolume())
    }
    syncPortalAudio()
    window.addEventListener("aetheria-audio-changed", syncPortalAudio)

    let mounted = true
    if (portalAudio.isTransitionSfxPlaying()) {
      audioUnlockedRef.current = true
      lobbyAfterSfxUnsubRef.current = portalAudio.whenTransitionSfxDone(() => {
        lobbyAfterSfxUnsubRef.current = null
        if (mounted && !hasCombatRef.current) {
          startMusic(getMusicMode(activeViewRef.current, heroesSubTabRef.current))
        }
      })
    }

    return () => {
      mounted = false
      window.removeEventListener("aetheria-audio-changed", syncPortalAudio)
      if (lobbyAfterSfxUnsubRef.current) {
        lobbyAfterSfxUnsubRef.current()
        lobbyAfterSfxUnsubRef.current = null
      }
    }
  }, [getMusicMode, startMusic])

  useEffect(() => {
    const unlock = () => {
      if (audioUnlockedRef.current) return
      audioUnlockedRef.current = true
      if (!hasCombat) {
        startMusic(getMusicMode(activeView, heroesSubTab))
      }
      window.removeEventListener("pointerdown", unlock, true)
    }
    window.addEventListener("pointerdown", unlock, true)
    return () => window.removeEventListener("pointerdown", unlock, true)
  }, [activeView, heroesSubTab, getMusicMode, hasCombat, startMusic])

  useEffect(() => {
    if (!audioUnlockedRef.current || hasCombat) return
    startMusic(getMusicMode(activeView, heroesSubTab))
  }, [activeView, heroesSubTab, getMusicMode, hasCombat, startMusic])

  useEffect(() => {
    const keys = activeEvents.map((e, i) => String((e as { id?: string; title?: string }).id ?? (e as { title?: string }).title ?? i))
    if (seenEventKeysRef.current === null) {
      seenEventKeysRef.current = new Set(keys)
      return
    }
    const prev = seenEventKeysRef.current
    const hasNew = keys.some(k => !prev.has(k))
    seenEventKeysRef.current = new Set(keys)
    if (hasNew) {
      playSound("event_notify")
    }
  }, [activeEvents, playSound])

  // Preserve tower-run lock: keep active runs centered inside TowerTab
  useEffect(() => {
    if (isInTower && activeView !== "tower" && !hasCombat) {
      setLobbyOverlay(null)
      setActiveView("tower")
    }
  }, [isInTower, activeView, hasCombat])

  const handleNavigate = useCallback((target: LobbyNavTarget | ViewId) => {
    if (isInTower && target !== "tower") return
    setLobbyOverlay(null)
    setActiveView(target)
  }, [isInTower])

  const handleBack = useCallback(() => {
    if (isInTower) return
    playSound("ui_click")
    if (activeView === "raid" || activeView === "tower" || activeView === "training") {
      setActiveView("modes")
    } else {
      setActiveView("lobby")
    }
  }, [isInTower, activeView, playSound])

  const handleOpenOverlay = useCallback((overlay: LobbyOverlayKind, slot: number | null = null) => {
    if (isInTower) return
    setOverlaySlot(slot)
    setLobbyOverlay(overlay)
  }, [isInTower])

  const isChallengeSubView = activeView === "raid" || activeView === "tower" || activeView === "training"

  const renderScreenLeftSlot = () => {
    if (activeView === "lobby") {
      return (
        <div className="flex items-center gap-2 min-w-0">
          <AetheriaArtMonogram className="sm:hidden" />
          <AetheriaArtTitle
            variant="compact"
            subtitle="Biên Niên Sử 2D"
            className="hidden sm:flex items-start"
          />
        </div>
      )
    }

    const meta = VIEW_META[activeView]
    const Icon = meta.icon
    const backLabel = isChallengeSubView ? "Chế Độ" : "Sảnh"

    return (
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
        <button
          type="button"
          onClick={handleBack}
          disabled={isInTower}
          title={isInTower ? "Hoàn tất hoặc rời Tháp Vô Tận trước" : `Quay lại ${backLabel}`}
          className={cn(
            "flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-[border-color,background-color] whitespace-nowrap",
            isInTower
              ? "border-[#7ab6e8]/40 bg-[#15263a]/70 text-[#b8daf5]/70 cursor-not-allowed"
              : "border-[#f1e5c6]/30 bg-[#1a2738]/78 text-[#f7f0de] hover:border-[#f8de7e]/65 hover:bg-[#243449] cursor-pointer",
          )}
        >
          {isInTower ? <Lock className="size-3 text-[#7ab6e8]" /> : <ArrowLeft className="size-3.5 text-[#f8de7e]" />}
          <span className="hidden min-[420px]:inline">{isInTower ? "Khóa" : backLabel}</span>
        </button>

        {activeView === "heroes_hub" ? (
          <nav
            aria-label="Phân mục Anh Hùng"
            className="hidden sm:flex [@media(max-height:520px)]:flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
          >
            {HEROES_SUB_TABS.map(sub => {
              const SubIcon = sub.icon
              const active = heroesSubTab === sub.id
              const badge =
                sub.id === "stats" && statPoints > 0
                  ? statPoints
                  : sub.id === "skilltree" && skillPoints > 0
                  ? skillPoints
                  : undefined
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    playSound("ui_click")
                    setHeroesSubTab(sub.id)
                  }}
                  className={cn(
                    "relative flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-[border-color,background-color,color] whitespace-nowrap cursor-pointer",
                    active
                      ? "border-[#f8de7e]/75 bg-[#e2b154]/22 text-[#fff8e6]"
                      : "border-[#f1e5c6]/16 bg-[#131e2c]/62 text-[#cad4df] hover:border-[#f1e5c6]/42 hover:text-[#faf4e4]",
                  )}
                >
                  <SubIcon className={cn("size-3 shrink-0", sub.tint)} />
                  <span className="hidden md:inline">{sub.label}</span>
                  <span className="md:hidden">{sub.shortLabel}</span>
                  {badge !== undefined && (
                    <span className="grid min-w-[15px] h-[15px] place-items-center rounded-full bg-[#e05d4e] px-1 font-mono text-[9px] font-bold text-white leading-none tabular-nums">
                      {badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        ) : isChallengeSubView ? (
          <nav
            aria-label="Chuyển chế độ thử thách"
            className="hidden sm:flex [@media(max-height:520px)]:flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar py-0.5"
          >
            {CHALLENGE_SUB_TABS.map(sub => {
              const SubIcon = sub.icon
              const active = activeView === sub.id
              const disabled = isInTower && sub.id !== "tower"
              return (
                <button
                  key={sub.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return
                    playSound("ui_click")
                    setActiveView(sub.id)
                  }}
                  className={cn(
                    "flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-[border-color,background-color,color] whitespace-nowrap",
                    active
                      ? "border-[#f8de7e]/75 bg-[#e2b154]/22 text-[#fff8e6]"
                      : "border-[#f1e5c6]/16 bg-[#131e2c]/62 text-[#cad4df] hover:border-[#f1e5c6]/42 hover:text-[#faf4e4]",
                    disabled ? "cursor-not-allowed opacity-35" : "cursor-pointer",
                  )}
                >
                  <SubIcon className={cn("size-3 shrink-0", sub.tint)} />
                  <span className="hidden sm:inline">{sub.label}</span>
                  <span className="sm:hidden">{sub.shortLabel}</span>
                </button>
              )
            })}
          </nav>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span className="hidden min-[420px]:grid size-6 shrink-0 place-items-center rounded-full border border-[#f1e5c6]/28 bg-[#223144]/68">
              <Icon className={cn("size-3.5", meta.color)} />
            </span>
            <h1 className="font-fantasy text-xs sm:text-base font-bold tracking-[0.015em] text-[#faf4e4] truncate">
              {meta.label}
            </h1>
          </div>
        )}
        {(activeView === "heroes_hub" || isChallengeSubView) && (
          <h1 className="font-fantasy text-xs font-bold tracking-[0.015em] text-[#faf4e4] truncate sm:hidden [@media(max-height:520px)]:!hidden">
            {activeView === "heroes_hub" ? "Anh Hùng" : meta.label}
          </h1>
        )}
      </div>
    )
  }

  const renderMobilePortraitSubBar = () => {
    if (activeView === "heroes_hub") {
      return (
        <nav
          aria-label="Phân mục Anh Hùng"
          className="flex sm:hidden [@media(max-height:520px)]:!hidden shrink-0 items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#f1e5c6]/18 bg-[#101925]/92 px-2 py-1.5"
        >
          {HEROES_SUB_TABS.map(sub => {
            const SubIcon = sub.icon
            const active = heroesSubTab === sub.id
            const badge =
              sub.id === "stats" && statPoints > 0
                ? statPoints
                : sub.id === "skilltree" && skillPoints > 0
                ? skillPoints
                : undefined
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setHeroesSubTab(sub.id)
                }}
                className={cn(
                  "flex h-7 flex-1 shrink-0 items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap cursor-pointer",
                  active
                    ? "border-[#f8de7e]/75 bg-[#e2b154]/22 text-[#fff8e6]"
                    : "border-[#f1e5c6]/16 bg-[#131e2c]/65 text-[#cad4df]",
                )}
              >
                <SubIcon className={cn("size-3 shrink-0", sub.tint)} />
                <span>{sub.shortLabel}</span>
                {badge !== undefined && (
                  <span className="grid min-w-[14px] h-[14px] place-items-center rounded-full bg-[#e05d4e] px-0.5 font-mono text-[9px] font-bold text-white leading-none">
                    {badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      )
    }
    if (isChallengeSubView) {
      return (
        <nav
          aria-label="Chuyển chế độ thử thách"
          className="flex sm:hidden [@media(max-height:520px)]:!hidden shrink-0 items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#f1e5c6]/18 bg-[#101925]/92 px-2 py-1.5"
        >
          {CHALLENGE_SUB_TABS.map(sub => {
            const SubIcon = sub.icon
            const active = activeView === sub.id
            const disabled = isInTower && sub.id !== "tower"
            return (
              <button
                key={sub.id}
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (disabled) return
                  playSound("ui_click")
                  setActiveView(sub.id)
                }}
                className={cn(
                  "flex h-7 flex-1 shrink-0 items-center justify-center gap-1 rounded-full border px-2 text-[11px] font-semibold whitespace-nowrap",
                  active
                    ? "border-[#f8de7e]/75 bg-[#e2b154]/22 text-[#fff8e6]"
                    : "border-[#f1e5c6]/16 bg-[#131e2c]/65 text-[#cad4df]",
                  disabled ? "opacity-35" : "cursor-pointer",
                )}
              >
                <SubIcon className={cn("size-3 shrink-0", sub.tint)} />
                <span>{sub.label}</span>
              </button>
            )
          })}
        </nav>
      )
    }
    return null
  }

  const renderScreenBody = () => {
    switch (activeView) {
      case "heroes_hub":
        if (heroesSubTab === "stats") return <StatsTab />
        if (heroesSubTab === "skilltree") return <SkillTreeTab />
        if (heroesSubTab === "blessings") return <BlessingPactTab />
        return <HeroesTab />
      case "recruit":   return <RecruitTab />
      case "shop":      return <ShopTab />
      case "inventory": return <InventoryTab />
      case "modes":     return <ModesHub onSelectMode={(m) => handleNavigate(m)} />
      case "raid":      return <RaidTab />
      case "tower":     return <TowerTab />
      case "training":  return <TrainingTab />
      case "quests":    return <QuestTab />
      case "events":    return <EventTab />
      case "codex":     return <CodexTab />
      case "battlelog": return <BattleLogTab />
      case "community": return <CommunityTab />
      default:          return null
    }
  }

  const activeMeta = activeView !== "lobby" ? VIEW_META[activeView] : null

  return (
    <div className="game-root rpg-shell-root relative flex flex-col h-dvh overflow-hidden w-full">
      {/* ── FULL-BLEED PAINTERLY CANYON BRIDGE BACKDROP ── */}
      {!hasCombat && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden">
          <img decoding="async"
            src={lobbyMistBridgeBg}
            alt=""
            className={cn(
              "h-full w-full object-cover object-center transition-opacity duration-300",
              activeView === "lobby" ? "opacity-100" : "opacity-85",
            )}
          />
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              background:
                activeView === "lobby"
                  ? "linear-gradient(180deg, rgba(12, 20, 30, 0.34) 0%, rgba(14, 22, 34, 0.14) 38%, rgba(10, 16, 25, 0.56) 100%)"
                  : "linear-gradient(180deg, rgba(10, 16, 26, 0.68) 0%, rgba(12, 19, 30, 0.64) 50%, rgba(9, 15, 24, 0.78) 100%)",
            }}
          />
        </div>
      )}

      {/* ── MAIN LOBBY OR FRAMED RPG SCREEN ── */}
      <div className={cn("relative z-10 flex flex-1 min-w-0 min-h-0 flex-col", hasCombat && "hidden")}>
        <Header
          variant={activeView === "lobby" ? "lobby" : "screen"}
          leftSlot={renderScreenLeftSlot()}
          onRequestLogout={onRequestLogout ? handleLogoutWithAudioStop : undefined}
        />

        {activeView === "lobby" ? (
          <RpgLobbyHub
            onNavigate={handleNavigate}
            onOpenOverlay={handleOpenOverlay}
            claimableCount={claimableCount}
          />
        ) : (
          <main className="game-content rpg-mode-screen flex-1 min-h-0 overflow-hidden">
            {renderMobilePortraitSubBar()}
            {activeView === "modes" ? (
              <ModesHub onSelectMode={(m) => handleNavigate(m)} />
            ) : (
              <div className="w-full max-w-[1680px] mx-auto flex-1 min-h-0 flex flex-col px-1.5 sm:px-2.5 lg:px-4 py-1 sm:py-1.5">
                <div
                  className={cn("tab-panel tab-bg-base", activeMeta?.tabBg)}
                  key={activeView === "heroes_hub" ? `heroes-${heroesSubTab}` : activeView}
                >
                  {!hasCombat && (
                    <TabErrorBoundary
                      resetKey={activeView === "heroes_hub" ? `heroes-${heroesSubTab}` : activeView}
                      onBack={() => setActiveView("lobby")}
                    >
                      {renderScreenBody()}
                    </TabErrorBoundary>
                  )}
                </div>
              </div>
            )}
          </main>
        )}
      </div>

      {/* ── LOBBY TACTICAL OVERLAYS (Zero page scroll!) ── */}
      {!hasCombat && lobbyOverlay && (
        <TabErrorBoundary resetKey={`overlay-${lobbyOverlay}`} onBack={() => setLobbyOverlay(null)}>
          {lobbyOverlay === "formation" && (
            <BattleFormationOverlay
              initialSlot={overlaySlot}
              onClose={() => setLobbyOverlay(null)}
            />
          )}
          {lobbyOverlay === "scout" && (
            <BattleScoutOverlay onClose={() => setLobbyOverlay(null)} />
          )}
          {lobbyOverlay === "synergy" && (
            <BattleSynergyOverlay onClose={() => setLobbyOverlay(null)} />
          )}
        </TabErrorBoundary>
      )}

      {hasCombat && <CombatScreen />}
    </div>
  )
}

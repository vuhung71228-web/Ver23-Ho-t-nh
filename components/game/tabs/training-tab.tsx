"use client"

import { useMemo, useState } from "react"
import { computeHeroStats, useGameActions, useGameSelector } from "@/lib/game/state/store"
import { HEROES, HEROES_BY_ID } from "@/lib/game/data/heroes"
import { computeSynergies, ROLE_LABEL, SYNERGY_BY_TRAIT, TRAIT_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { DEFAULT_TRAINING_CONFIG, TRAINING_MAX_LEVEL, TRAINING_MIN_LEVEL } from "@/lib/game/training"
import {
  DEFAULT_HERO_FILTER,
  filterAndSortHeroes,
  getHeroEquipCount,
  type HeroFilterState,
} from "@/lib/game/hero-filter"
import { HeroCard } from "@/components/game/hero-card"
import { HeroFilterBar } from "@/components/game/hero-filter-bar"
import { RealmBanner } from "@/components/game/realm-banner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RpgLayerModal } from "@/components/game/rpg-layer"
import type { BattleRow, Origin, OwnedHero, Trait, TrainingRoomConfig } from "@/lib/game/types"
import {
  ArrowLeftRight,
  Bot,
  Check,
  Crosshair,
  Infinity as InfinityIcon,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Wand2,
  X,
} from "lucide-react"

function fmtCompactHp(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v % 1_000 === 0 ? 0 : 1)}K`
  return `${v}`
}

export function TrainingTab() {
  const { startTrainingCombat } = useGameActions()
  const { playSound } = useSound()

  const heroes = useGameSelector(s => s.heroes)
  const mainTeam = useGameSelector(s => s.team)
  const mainTeamRows = useGameSelector(s => s.teamRows)
  const inventory = useGameSelector(s => s.inventory)
  const playerStats = useGameSelector(s => s.playerStats)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)

  const [trainingTeam, setTrainingTeam] = useState<(string | null)[]>(() => [...mainTeam])
  const [trainingRows, setTrainingRows] = useState<BattleRow[]>(() => [...mainTeamRows])
  const [pickerSlot, setPickerSlot] = useState<number | null>(null)
  const [swapSource, setSwapSource] = useState<number | null>(null)
  const [dragSource, setDragSource] = useState<number | null>(null)
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null)
  const [heroFilter, setHeroFilter] = useState<HeroFilterState>(DEFAULT_HERO_FILTER)

  const [config, setConfig] = useState<TrainingRoomConfig>(() => ({
    dummy: { ...DEFAULT_TRAINING_CONFIG.dummy },
    bot: { ...DEFAULT_TRAINING_CONFIG.bot },
    noCooldown: false,
    teamLevelOverride: null,
    slotLevels: {},
  }))
  const [levelInput, setLevelInput] = useState("100")
  const [spawnInitialBot, setSpawnInitialBot] = useState(true)
  const [botSearch, setBotSearch] = useState("")
  const [activePanel, setActivePanel] = useState<null | "team" | "enemy" | "settings">(null)

  const teamHeroes = useMemo(
    () => trainingTeam.map(id => (id ? heroes.find(h => h.uid === id) ?? null : null)),
    [trainingTeam, heroes],
  )
  const activeHeroes = useMemo(
    () => teamHeroes.filter((h): h is OwnedHero => !!h),
    [teamHeroes],
  )

  const hasTeam = activeHeroes.length > 0
  const hasFront = useMemo(
    () => trainingTeam.some((id, i) => id && trainingRows[i] === "front"),
    [trainingTeam, trainingRows],
  )

  const availableOrigins = useMemo(() => {
    const set = new Set<Origin>()
    for (const h of heroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (tpl) tpl.origins.forEach(o => set.add(o))
    }
    return Array.from(set)
  }, [heroes])

  const filteredHeroes = useMemo(
    () => filterAndSortHeroes(heroes, heroFilter),
    [heroes, heroFilter],
  )

  const filteredBotTemplates = useMemo(() => {
    const q = botSearch.trim().toLowerCase()
    if (!q) return HEROES
    return HEROES.filter(h =>
      h.name.toLowerCase().includes(q) ||
      (ROLE_LABEL[h.role] ?? h.role).toLowerCase().includes(q) ||
      (RARITY_LABEL[h.rarity] ?? h.rarity).toLowerCase().includes(q),
    )
  }, [botSearch])

  const synergies = useMemo(() => {
    const tpls = activeHeroes.map(h => HEROES_BY_ID[h.templateId]).filter(Boolean)
    return computeSynergies(tpls)
  }, [activeHeroes])

  // Live preview of auto-calibrated Bot strength matching selected squad
  const botPreview = useMemo(() => {
    const count = Math.max(1, Math.min(6, activeHeroes.length || 1))
    if (activeHeroes.length === 0) {
      return { botCount: 1, totalHp: 2000, avgDef: 60, avgRes: 60, avgSpd: 105 }
    }
    const lvlOverride = config.teamLevelOverride ?? null
    const prog = lvlOverride !== null ? undefined : { clearedStage, accountLevel }
    let totalHp = 0
    let totalDef = 0
    let totalRes = 0
    let totalSpd = 0
    for (const h of activeHeroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (!tpl) continue
      const sample = lvlOverride !== null ? { ...h, level: lvlOverride } : h
      const s = computeHeroStats(sample, tpl, inventory, prog)
      totalHp += s.hp + (playerStats.hpBonus ?? 0)
      totalDef += s.def + (playerStats.defenseBonus ?? 0)
      totalRes += s.res
      totalSpd += s.spd + (playerStats.speedBonus ?? 0)
    }
    const n = activeHeroes.length
    return {
      botCount: count,
      totalHp,
      avgDef: Math.round(totalDef / n),
      avgRes: Math.round(totalRes / n),
      avgSpd: Math.round(totalSpd / n),
    }
  }, [activeHeroes, inventory, playerStats, clearedStage, accountLevel, config.teamLevelOverride])

  const backSlots = [0, 1, 2, 3, 4, 5].filter(i => trainingRows[i] === "back")
  const frontSlots = [0, 1, 2, 3, 4, 5].filter(i => trainingRows[i] === "front")

  const setSlot = (slot: number, uid: string | null) => {
    setTrainingTeam(prev => {
      const next = [...prev]
      if (uid) {
        for (let i = 0; i < next.length; i++) {
          if (i !== slot && next[i] === uid) next[i] = null
        }
      }
      next[slot] = uid
      return next
    })
    if (uid) {
      const owned = heroes.find(h => h.uid === uid)
      const tpl = owned ? HEROES_BY_ID[owned.templateId] : undefined
      if (tpl?.range === "melee") {
        setTrainingRows(prev => {
          const next = [...prev]
          next[slot] = "front"
          return next
        })
      }
    }
  }

  const executeSwap = (fromSlot: number, toSlot: number) => {
    if (fromSlot === toSlot) {
      setSwapSource(null)
      return
    }
    const nextTeam = [...trainingTeam]
    const nextRows = [...trainingRows]
    const aUid = nextTeam[fromSlot]
    const bUid = nextTeam[toSlot]
    nextTeam[fromSlot] = bUid
    nextTeam[toSlot] = aUid

    const aTpl = bUid ? HEROES_BY_ID[heroes.find(h => h.uid === bUid)?.templateId ?? ""] : null
    const bTpl = aUid ? HEROES_BY_ID[heroes.find(h => h.uid === aUid)?.templateId ?? ""] : null
    if (aTpl?.range === "melee") nextRows[fromSlot] = "front"
    if (bTpl?.range === "melee") nextRows[toSlot] = "front"

    playSound("item_equip")
    setTrainingTeam(nextTeam)
    setTrainingRows(nextRows)
    setSwapSource(null)
  }

  const handleToggleRow = (slot: number) => {
    const owned = teamHeroes[slot]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    if (tpl?.range === "melee") return
    playSound("ui_click")
    setTrainingRows(prev => {
      const next = [...prev]
      next[slot] = next[slot] === "front" ? "back" : "front"
      return next
    })
  }

  const handleSyncMainTeam = () => {
    playSound("ui_click")
    setTrainingTeam([...mainTeam])
    setTrainingRows([...mainTeamRows])
    setSwapSource(null)
  }

  const handleAutoArrange = () => {
    playSound("ui_click")
    const sorted = [...filteredHeroes].sort((a, b) => b.level - a.level).slice(0, 6)
    const nextTeam: (string | null)[] = Array(6).fill(null)
    const nextRows: BattleRow[] = Array(6).fill("back")
    sorted.forEach((h, idx) => {
      const tpl = HEROES_BY_ID[h.templateId]
      nextTeam[idx] = h.uid
      const preferFront = tpl?.range === "melee" || tpl?.role === "tank" || tpl?.role === "warrior"
      nextRows[idx] = preferFront ? "front" : "back"
    })
    if (nextTeam.some(Boolean) && !nextTeam.some((id, idx) => id && nextRows[idx] === "front")) {
      nextRows[0] = "front"
    }
    setTrainingTeam(nextTeam)
    setTrainingRows(nextRows)
    setPickerSlot(null)
    setSwapSource(null)
  }

  const handleClearTeam = () => {
    playSound("ui_click")
    setTrainingTeam(Array(6).fill(null))
    setSwapSource(null)
  }

  const updateDummyNumber = (field: "hpMax" | "def" | "res", raw: string, minVal: number) => {
    const parsed = Number.parseInt(raw, 10)
    setConfig(prev => ({
      ...prev,
      dummy: {
        ...prev.dummy,
        [field]: Number.isFinite(parsed) ? Math.max(minVal, parsed) : minVal,
      },
    }))
  }

  const selectedBotTpl = config.bot.heroTemplateId !== "random"
    ? HEROES_BY_ID[config.bot.heroTemplateId]
    : undefined

  function SlotCard({ i }: { i: number }) {
    const owned = teamHeroes[i]
    const row = trainingRows[i]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    const isMelee = tpl?.range === "melee"
    const equipCount = owned ? getHeroEquipCount(owned) : 0
    const isSwapPicked = swapSource === i
    const isDragTarget = dragOverSlot === i

    return (
      <div
        className="flex flex-col gap-1"
        draggable={!!owned}
        onDragStart={(e) => {
          if (!owned) return
          setDragSource(i)
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", String(i))
        }}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = "move"
          if (!isDragTarget) setDragOverSlot(i)
        }}
        onDragLeave={() => {
          if (isDragTarget) setDragOverSlot(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOverSlot(null)
          if (dragSource !== null) {
            executeSwap(dragSource, i)
            setDragSource(null)
          }
        }}
        onDragEnd={() => {
          setDragSource(null)
          setDragOverSlot(null)
        }}
      >
        {owned ? (
          <div
            className={cn(
              "relative min-h-[118px] rounded-md border transition-all p-1 border-[#f1e5c6]/38 bg-[#1b2736]/56 flex",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              isSwapPicked && "border-amber-300 ring-2 ring-amber-300/75 bg-amber-400/12",
              swapSource !== null && !isSwapPicked && "border-emerald-300/70 hover:border-emerald-200",
              isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            <HeroCard
              hero={owned}
              compact
              vertical
              showStats={false}
              onClick={() => {
                if (swapSource !== null) {
                  if (isSwapPicked) {
                    playSound("ui_click")
                    setSwapSource(null)
                  } else {
                    executeSwap(swapSource, i)
                  }
                  return
                }
                playSound("ui_click")
                setPickerSlot(pickerSlot === i ? null : i)
              }}
            />
            {equipCount > 0 && (
              <span
                title={`Đang trang bị ${equipCount}/3 món`}
                className={cn(
                  "absolute top-1 right-6 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border pointer-events-none",
                  equipCount === 3
                    ? "bg-emerald-950/90 border-emerald-400/60 text-emerald-300"
                    : "bg-amber-950/90 border-amber-400/50 text-amber-200",
                )}
              >
                ⚙{equipCount}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                playSound("ui_click")
                setSlot(i, null)
                if (isSwapPicked) setSwapSource(null)
              }}
              title="Gỡ tướng khỏi đội"
              aria-label="Gỡ tướng khỏi đội"
              className="absolute top-1 right-1 z-20 size-4.5 rounded bg-rose-950/90 border border-rose-400/50 text-rose-200 hover:bg-rose-700 grid place-items-center cursor-pointer"
            >
              <X className="size-2.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (swapSource !== null) {
                executeSwap(swapSource, i)
                return
              }
              playSound("ui_click")
              setPickerSlot(pickerSlot === i ? null : i)
            }}
            className={cn(
              "min-h-[118px] rounded-md border transition-all p-1.5 border-[#f1e5c6]/22 hover:border-[#f1e5c6]/50 bg-[#121a25]/52 hover:bg-[#192534]/60 cursor-pointer",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              swapSource !== null && "border-emerald-300/70 hover:bg-emerald-400/12",
              isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            <div className="h-full grid place-items-center text-[#c7d0da]/85">
              <div className="text-center">
                <span aria-hidden className="block size-2.5 mx-auto mb-2 rotate-45 border border-[#f1e5c6]/42" />
                <p className="text-[10.5px] font-medium tracking-wide">
                  {swapSource !== null ? "Đặt vào đây" : `+ Ô ${i + 1}`}
                </p>
              </div>
            </div>
          </button>
        )}

        {owned && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleToggleRow(i)}
              title={isMelee ? "Cận chiến: chỉ hàng trước" : "Chuyển hàng Trước / Sau"}
              className={cn(
                "flex-1 text-[10px] rounded px-1 py-0.5 flex items-center justify-center gap-0.5 transition-colors font-medium whitespace-nowrap cursor-pointer",
                row === "front"
                  ? "bg-orange-500/20 border border-orange-500/50 text-orange-300"
                  : "bg-blue-500/20 border border-blue-500/50 text-blue-300",
                isMelee && "opacity-60 cursor-not-allowed",
              )}
            >
              {row === "front" ? (
                <><Swords className="size-2.5 shrink-0" /> Trước</>
              ) : (
                <><Crosshair className="size-2.5 shrink-0" /> Sau</>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setSwapSource(isSwapPicked ? null : i)
              }}
              title="Đổi vị trí với ô khác"
              aria-label="Đổi vị trí"
              className={cn(
                "px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer",
                isSwapPicked
                  ? "bg-amber-400/28 border-amber-300 text-amber-100"
                  : "bg-[#192534]/75 border-[#f1e5c6]/28 text-[#dce2ea] hover:border-[#f5e7c2]/65",
              )}
            >
              <ArrowLeftRight className="size-2.5" />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col gap-2.5 min-h-0 overflow-hidden">
      {/* Slim Top Command Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f1e5c6]/24 bg-[#121c28]/82 px-3 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-8 rounded-lg border border-amber-400/50 bg-amber-500/15 grid place-items-center shrink-0">
            <Target className="size-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h1 className="font-fantasy text-sm sm:text-base font-bold text-[#f6ebd0] truncate">
              Phòng Tập Chiến Thuật
            </h1>
            <p className="text-[10.5px] text-[#aebacb] truncate">
              {config.noCooldown ? "Vô hạn năng lượng · Không hồi chiêu" : "Luật hồi chiêu thường"} ·{" "}
              {config.teamLevelOverride != null ? `Cấp cố định ${config.teamLevelOverride}` : "Cấp gốc"}
            </p>
          </div>
        </div>

        <Button
          size="sm"
          disabled={!hasTeam}
          onClick={() => {
            playSound("ui_click")
            startTrainingCombat(trainingTeam, trainingRows, config, spawnInitialBot)
          }}
          className="h-9 px-4 text-xs sm:text-sm font-sans font-bold btn-gold rpg-cta-gold shrink-0 disabled:opacity-45"
        >
          <Swords className="size-4 mr-1.5" />
          Vào Phòng Tập
        </Button>
      </div>

      {/* Layer 1: Zero-scroll VS Arena Overview */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-2.5 overflow-y-auto md:overflow-hidden">
        {/* Ally side */}
        <button
          type="button"
          onClick={() => { playSound("ui_click"); setActivePanel("team") }}
          className="md:col-span-6 rpg-shop-tile border-[#e2b154]/40 flex flex-col justify-between p-3.5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-fantasy text-sm sm:text-base font-bold text-[#f8de7e] flex items-center gap-1.5">
              <Swords className="size-4" /> Đội Ta ({activeHeroes.length}/6)
            </span>
            <span className="rpg-plate px-2.5 py-1 text-[10.5px] font-semibold text-[#f5eedc]">Chỉnh đội →</span>
          </div>

          <div className="my-auto py-4 grid grid-cols-3 sm:grid-cols-6 md:grid-cols-3 gap-2.5">
            {[0, 1, 2, 3, 4, 5].map(i => {
              const h = teamHeroes[i]
              const tpl = h ? HEROES_BY_ID[h.templateId] : null
              return (
                <div
                  key={i}
                  className={cn(
                    "rounded-lg border p-2 text-center",
                    h && tpl ? "border-[#e2b154]/40 bg-[#152031]" : "border-dashed border-white/15 bg-[#0f1622]/70",
                  )}
                >
                  <p className="text-[9.5px] uppercase tracking-wider text-[#9fb0c4]">
                    {trainingRows[i] === "front" ? "Trước" : "Sau"} {i + 1}
                  </p>
                  <p className={cn("mt-0.5 text-[11px] font-bold truncate", tpl ? RARITY_TEXT_CLASS[tpl.rarity] : "text-[#6f7d8f]")}>
                    {tpl ? tpl.name.split(" ")[0] : "Trống"}
                  </p>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
            <span className="rounded border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-emerald-200 font-semibold">
              {synergies.length} Hệ Tộc kích hoạt
            </span>
            {!hasFront && hasTeam && (
              <span className="rounded border border-amber-400/45 bg-amber-500/12 px-2 py-0.5 text-amber-200">
                Chưa có hàng trước
              </span>
            )}
          </div>
        </button>

        {/* Enemy side */}
        <button
          type="button"
          onClick={() => { playSound("ui_click"); setActivePanel("enemy") }}
          className="md:col-span-6 rpg-shop-tile border-[#7ab6e8]/45 flex flex-col justify-between p-3.5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-fantasy text-sm sm:text-base font-bold text-[#a8d0ee] flex items-center gap-1.5">
              <Bot className="size-4" /> Đối Thủ & Bù Nhìn
            </span>
            <span className="rpg-plate px-2.5 py-1 text-[10.5px] font-semibold text-[#d9ecfb]">Cấu hình →</span>
          </div>

          <div className="my-auto py-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg border border-[#7ab6e8]/30 bg-[#121c2b] p-2.5 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-[#9fc9eb] font-semibold">Tướng Tập Bot</p>
              <p className="font-bold text-[#f4ecd8] truncate">
                {selectedBotTpl ? selectedBotTpl.name : "Ngẫu nhiên (Cân bằng)"}
              </p>
              <p className="text-[10.5px] font-mono text-[#a8d0ee]">
                {spawnInitialBot ? `${botPreview.botCount} bot · ${botPreview.totalHp.toLocaleString()} HP` : "Đang tắt tự triệu hồi"}
              </p>
            </div>
            <div className="rounded-lg border border-[#c79a4b]/30 bg-[#191a26] p-2.5 space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-[#e8cf97] font-semibold">Bù Nhìn Thử Đòn</p>
              <p className="font-bold font-mono text-[#f8de7e]">{fmtCompactHp(config.dummy.hpMax)} HP</p>
              <p className="text-[10.5px] text-[#cbd5e1]">
                Giáp {config.dummy.def} · Kháng {config.dummy.res} · {config.dummy.row === "front" ? "Trước" : "Sau"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10.5px] text-[#b9c6d6]">
            <span>Tự hồi máu bù nhìn: <strong className={config.dummy.autoHeal ? "text-emerald-300" : "text-rose-300"}>{config.dummy.autoHeal ? "Bật" : "Tắt"}</strong></span>
          </div>
        </button>
      </div>

      {/* Bottom slim launcher strip */}
      <div className="shrink-0 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => { playSound("ui_click"); setActivePanel("team") }}
          className="rpg-plate flex h-10 items-center justify-center gap-1.5 text-xs font-semibold text-[#f8de7e] cursor-pointer"
        >
          <Swords className="size-3.5" /> Đội Ta ({activeHeroes.length}/6)
        </button>
        <button
          type="button"
          onClick={() => { playSound("ui_click"); setActivePanel("enemy") }}
          className="rpg-plate flex h-10 items-center justify-center gap-1.5 text-xs font-semibold text-[#a8d0ee] cursor-pointer"
        >
          <Bot className="size-3.5" /> Bot & Bù Nhìn
        </button>
        <button
          type="button"
          onClick={() => { playSound("ui_click"); setActivePanel("settings") }}
          className="rpg-plate flex h-10 items-center justify-center gap-1.5 text-xs font-semibold text-[#f5eedc] cursor-pointer"
        >
          <SlidersHorizontal className="size-3.5 text-[#e2b154]" /> Luật & Cấp
        </button>
      </div>

      {/* LAYER 2 MODAL: TEAM FORMATION */}
      {activePanel === "team" && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-4xl"
          title={`Chọn Tướng Ra Sân (${activeHeroes.length}/6)`}
          subtitle="Kéo/nhấn để đổi vị trí hàng trước & hàng sau"
          icon={<Swords className="size-4 text-[#f4d27d]" />}
          onClose={() => { setPickerSlot(null); setActivePanel(null) }}
          headerRight={
            <div className="flex items-center gap-1">
              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-[#a6d4f4]" onClick={handleSyncMainTeam}>
                <ArrowLeftRight className="size-3 mr-1" /> Đồng bộ
              </Button>
              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-[#f2e2b8]" onClick={handleAutoArrange} disabled={heroes.length === 0}>
                <Wand2 className="size-3 mr-1" /> Tự xếp
              </Button>
              {hasTeam && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-[#f2a49a]" onClick={handleClearTeam}>
                  <Trash2 className="size-3" />
                </Button>
              )}
            </div>
          }
          footer={
            <Button size="sm" className="btn-gold rpg-cta-gold px-5" onClick={() => { setPickerSlot(null); setActivePanel(null) }}>
              Hoàn tất
            </Button>
          }
        >
          <div className="space-y-3">
            {swapSource !== null && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[11px] text-amber-200">
                <span>Đổi vị trí Ô {swapSource + 1}</span>
                <button type="button" onClick={() => setSwapSource(null)} className="px-2 py-0.5 rounded bg-amber-950/60 border border-amber-400/40 text-[10px] cursor-pointer">
                  Hủy
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#9acde8]/55 bg-[#121c28]/55 p-2.5">
                <p className="text-[10px] text-[#b4dbf4] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                  <Crosshair className="size-3 text-[#8ec8ee]" /> Hàng Sau
                </p>
                <div className="grid grid-cols-3 gap-2 min-h-[110px]">
                  {backSlots.map(i => <SlotCard key={i} i={i} />)}
                  {backSlots.length === 0 && (
                    <p className="col-span-3 text-center text-xs text-[#b4bfcc]/75 py-8 italic">Trống</p>
                  )}
                </div>
              </div>

              <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#ecd9a8]/58 bg-[#121c28]/55 p-2.5">
                <p className="text-[10px] text-[#f3e5c0] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                  <Swords className="size-3 text-[#ecd8a4]" /> Hàng Trước
                </p>
                <div className="grid grid-cols-3 gap-2 min-h-[110px]">
                  {frontSlots.map(i => <SlotCard key={i} i={i} />)}
                  {frontSlots.length === 0 && (
                    <p className="col-span-3 text-center text-xs text-[#b4bfcc]/75 py-8 italic">Trống</p>
                  )}
                </div>
              </div>
            </div>

            {pickerSlot !== null ? (
              <div className="p-2.5 rounded-xl bg-[#121624] border border-[#c79a4b]/50 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="font-sans font-bold text-xs sm:text-sm text-[#f5eedc]">
                    Chọn tướng cho Ô {pickerSlot + 1} · {trainingRows[pickerSlot] === "front" ? "Hàng trước" : "Hàng sau"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {trainingTeam[pickerSlot] && (
                      <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => { playSound("ui_click"); setSlot(pickerSlot, null) }}>
                        Bỏ trống
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-emerald-300" onClick={() => { playSound("ui_click"); setPickerSlot(null) }}>
                      <Check className="size-3 mr-1" /> Xong
                    </Button>
                  </div>
                </div>
                <HeroFilterBar
                  value={heroFilter}
                  onChange={setHeroFilter}
                  totalCount={heroes.length}
                  matchedCount={filteredHeroes.length}
                  availableOrigins={availableOrigins}
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[280px] overflow-y-auto pr-1">
                  {filteredHeroes.map(h => {
                    const inSlotIdx = trainingTeam.indexOf(h.uid)
                    const isCurrentSlot = inSlotIdx === pickerSlot
                    const equipCount = getHeroEquipCount(h)
                    return (
                      <div key={h.uid} className="relative">
                        <HeroCard
                          hero={h}
                          compact
                          showStats={false}
                          selected={isCurrentSlot}
                          onClick={() => {
                            playSound("item_equip")
                            setSlot(pickerSlot, h.uid)
                            const nextEmpty = trainingTeam.findIndex((id, idx) => idx !== pickerSlot && !id)
                            setPickerSlot(nextEmpty >= 0 ? nextEmpty : null)
                          }}
                        />
                        {equipCount > 0 && (
                          <span className="absolute top-1.5 right-1.5 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border bg-amber-950/95 border-amber-400/50 text-amber-200 pointer-events-none">
                            ⚙{equipCount}/3
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7.5 px-3 text-xs border-[#c79a4b]/45 text-[#e8cf97]"
                  onClick={() => {
                    playSound("ui_click")
                    const firstEmpty = trainingTeam.findIndex(id => !id)
                    setPickerSlot(firstEmpty >= 0 ? firstEmpty : 0)
                  }}
                >
                  <Search className="size-3 mr-1" /> Chọn tướng vào ô
                </Button>
              </div>
            )}
          </div>
        </RpgLayerModal>
      )}

      {/* LAYER 2 MODAL: ENEMY BOT & DUMMY */}
      {activePanel === "enemy" && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-3xl"
          title="Cấu Hình Bot & Bù Nhìn"
          subtitle="Tùy chỉnh đối thủ AI và bù nhìn thử sát thương"
          icon={<Bot className="size-4 text-[#7ab6e8]" />}
          onClose={() => setActivePanel(null)}
          footer={
            <Button size="sm" className="btn-gold rpg-cta-gold px-5" onClick={() => setActivePanel(null)}>
              Lưu cấu hình
            </Button>
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Bot setup */}
            <div className="rounded-xl border border-[#7ab6e8]/35 bg-[#121a28] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-fantasy text-sm font-bold text-[#c8e3f9] flex items-center gap-1.5">
                  <Bot className="size-4 text-[#7ab6e8]" /> Tướng Tập Bot
                </span>
                <button
                  type="button"
                  onClick={() => { playSound("ui_click"); setSpawnInitialBot(v => !v) }}
                  className={cn(
                    "px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer",
                    spawnInitialBot ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200" : "border-white/15 bg-white/5 text-slate-300",
                  )}
                >
                  {spawnInitialBot ? "Bật" : "Tắt"}
                </button>
              </div>

              <div className="rounded-lg border border-[#7ab6e8]/25 bg-[#0e1522] px-2.5 py-2 space-y-1 text-[11px] tabular-nums">
                <div className="flex justify-between text-slate-200">
                  <span>Số bot dự kiến</span>
                  <span className="font-mono font-bold text-amber-300">{botPreview.botCount} tướng</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Tổng Máu</span>
                  <span className="font-mono font-bold text-emerald-300">{botPreview.totalHp.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Giáp / Kháng / Tốc</span>
                  <span className="font-mono">{botPreview.avgDef} · {botPreview.avgRes} · {botPreview.avgSpd}</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-200 truncate">
                  Địch: {selectedBotTpl ? selectedBotTpl.name : "Ngẫu nhiên"}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { playSound("ui_click"); setConfig(prev => ({ ...prev, bot: { heroTemplateId: "random" } })) }}
                  className="h-6 px-2 text-[10px]"
                >
                  <Shuffle className="size-3 mr-1" /> Ngẫu nhiên
                </Button>
              </div>

              <div className="relative">
                <Search className="size-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={botSearch}
                  onChange={(e) => setBotSearch(e.target.value)}
                  placeholder="Tìm tướng đối thủ..."
                  className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] pl-7 pr-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {filteredBotTemplates.map(h => {
                  const sel = config.bot.heroTemplateId === h.id
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => { playSound("ui_click"); setConfig(prev => ({ ...prev, bot: { heroTemplateId: h.id } })) }}
                      className={cn(
                        "text-left rounded-lg border px-2 py-1.5 cursor-pointer bg-[#101626]",
                        sel ? "border-amber-400 ring-1 ring-amber-400/50" : "border-white/10 hover:border-[#7ab6e8]/55",
                      )}
                    >
                      <p className={cn("text-[11px] font-bold truncate", RARITY_TEXT_CLASS[h.rarity])}>{h.name}</p>
                      <p className="text-[9.5px] text-slate-300 truncate">{ROLE_LABEL[h.role] || h.role} · {RARITY_LABEL[h.rarity] || h.rarity}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Dummy setup */}
            <div className="rounded-xl border border-[#c79a4b]/35 bg-[#151824] p-3 space-y-2.5">
              <span className="font-fantasy text-sm font-bold text-amber-200 flex items-center gap-1.5">
                <Target className="size-4 text-amber-300" /> Bù Nhìn Mặc Định
              </span>

              <div className="space-y-1">
                <label className="text-[10.5px] font-semibold text-slate-300 block">Máu Tối Đa</label>
                <input
                  type="number"
                  min={100}
                  step={1000}
                  value={config.dummy.hpMax}
                  onChange={(e) => updateDummyNumber("hpMax", e.target.value, 100)}
                  className="w-full h-7.5 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono text-white"
                />
                <div className="flex flex-wrap gap-1">
                  {[10_000, 50_000, 200_000, 1_000_000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, hpMax: val } }))}
                      className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer",
                        config.dummy.hpMax === val ? "border-amber-400 bg-amber-500/20 text-amber-200" : "border-white/10 bg-white/5 text-slate-300",
                      )}
                    >
                      {fmtCompactHp(val)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-300 block">Giáp Vật Lý</label>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={config.dummy.def}
                    onChange={(e) => updateDummyNumber("def", e.target.value, 0)}
                    className="w-full h-7.5 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-300 block">Kháng Phép</label>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={config.dummy.res}
                    onChange={(e) => updateDummyNumber("res", e.target.value, 0)}
                    className="w-full h-7.5 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-300 block">Vị trí</label>
                  <div className="grid grid-cols-2 gap-1">
                    {(["front", "back"] as BattleRow[]).map(row => (
                      <button
                        key={row}
                        type="button"
                        onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, row } }))}
                        className={cn(
                          "h-7.5 rounded-md border text-[10.5px] font-semibold cursor-pointer",
                          config.dummy.row === row ? "border-amber-400 bg-amber-500/20 text-amber-100" : "border-white/15 bg-[#0e1322] text-slate-300",
                        )}
                      >
                        {row === "front" ? "Trước" : "Sau"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10.5px] font-semibold text-slate-300 block">Tự hồi máu</label>
                  <button
                    type="button"
                    onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, autoHeal: !prev.dummy.autoHeal } }))}
                    className={cn(
                      "w-full h-7.5 rounded-md border text-[10.5px] font-semibold cursor-pointer",
                      config.dummy.autoHeal ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200" : "border-rose-400/50 bg-rose-500/15 text-rose-200",
                    )}
                  >
                    {config.dummy.autoHeal ? "Bật" : "Tắt"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </RpgLayerModal>
      )}

      {/* LAYER 2 MODAL: RULES & LEVEL OVERRIDE + SYNERGIES */}
      {activePanel === "settings" && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-md"
          title="Luật Tập & Cấp Độ Đội Hình"
          subtitle="Không ảnh hưởng đội hình chiến dịch thật"
          icon={<SlidersHorizontal className="size-4 text-[#e2b154]" />}
          onClose={() => setActivePanel(null)}
        >
          <div className="space-y-3 text-xs">
            <button
              type="button"
              onClick={() => { playSound("ui_click"); setConfig(prev => ({ ...prev, noCooldown: !prev.noCooldown })) }}
              className={cn(
                "w-full h-9 rounded-md border px-3 flex items-center justify-between font-semibold cursor-pointer",
                config.noCooldown ? "border-[#7ab6e8] bg-[#7ab6e8]/20 text-[#e4f1fc]" : "border-white/15 bg-[#0e1322] text-slate-200",
              )}
            >
              <span className="flex items-center gap-1.5">
                <InfinityIcon className={cn("size-4", config.noCooldown ? "text-[#7ab6e8]" : "text-slate-400")} />
                Tắt hồi chiêu · Miễn năng lượng
              </span>
              <span>{config.noCooldown ? "Bật" : "Tắt"}</span>
            </button>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Cấp độ đội hình</span>
                <span className="font-mono font-bold text-amber-300">
                  {config.teamLevelOverride != null ? `Cấp ${config.teamLevelOverride}` : "Cấp gốc"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={TRAINING_MIN_LEVEL}
                  max={TRAINING_MAX_LEVEL}
                  value={levelInput}
                  onChange={(e) => setLevelInput(e.target.value)}
                  className="flex-1 min-w-0 h-8 rounded-md border border-white/15 bg-[#0e1322] px-2 font-mono text-white"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-2.5 border-amber-400/45 bg-amber-500/15 text-amber-100"
                  onClick={() => {
                    playSound("ui_click")
                    const n = Number.parseInt(levelInput, 10)
                    if (Number.isFinite(n)) {
                      const clamped = Math.max(TRAINING_MIN_LEVEL, Math.min(TRAINING_MAX_LEVEL, n))
                      setLevelInput(String(clamped))
                      setConfig(prev => ({ ...prev, teamLevelOverride: clamped }))
                    }
                  }}
                >
                  Đặt
                </Button>
                <Button size="sm" variant="ghost" className="h-8 px-2 text-slate-300" onClick={() => setConfig(prev => ({ ...prev, teamLevelOverride: null }))}>
                  Gốc
                </Button>
              </div>
              <div className="flex flex-wrap gap-1">
                {[1, 20, 50, 100, 150, 200].map(lv => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => {
                      playSound("ui_click")
                      setLevelInput(String(lv))
                      setConfig(prev => ({ ...prev, teamLevelOverride: lv }))
                    }}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10.5px] font-mono border cursor-pointer",
                      config.teamLevelOverride === lv ? "border-amber-400 bg-amber-500/20 text-amber-200" : "border-white/10 bg-white/5 text-slate-300",
                    )}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <p className="font-semibold text-emerald-200 flex items-center gap-1.5">
                <Sparkles className="size-3.5 text-emerald-300" /> Hệ Tộc Kích Hoạt ({synergies.length})
              </p>
              {synergies.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic">Chưa kích hoạt hệ tộc nào.</p>
              ) : (
                synergies.map(s => {
                  const traitName = SYNERGY_BY_TRAIT[s.trait as Trait]?.name ?? TRAIT_LABEL[s.trait as Trait] ?? s.trait
                  return (
                    <div key={s.trait} className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-2">
                      <p className="font-bold text-amber-300">{traitName} ×{s.count}</p>
                      <p className="text-[10.5px] text-slate-200 mt-0.5">{s.tier.description}</p>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </RpgLayerModal>
      )}
    </div>
  )
}

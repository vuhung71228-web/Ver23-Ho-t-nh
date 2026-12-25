"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  useGameSelector,
  useGameActions,
  applyBannerGateToRates,
  getUnlockedSummonMaxRarity,
  SUMMON_GATE_STAGE,
  SUMMON_COST_GEM,
  SUMMON_COST_GOLD,
  MAX_HERO_ROSTER,
} from "@/lib/game/state/store"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { HEROES_BY_RARITY, HEROES_BY_ID } from "@/lib/game/data/heroes"
import {
  HERO_GACHA_RATES,
  HERO_GACHA_RATES_GOLD,
  RARITY_LABEL,
  RARITY_ORDER,
  RARITY_TEXT_CLASS,
  rarityRank,
} from "@/lib/game/data/rarity"
import type { Rarity } from "@/lib/game/types"
import { Gem, Sparkles, Coins, Star, ShieldAlert, Lock, Info } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RollRevealModal } from "@/components/game/roll-reveal-modal"
import { preloadGemCathedralAssets } from "@/components/game/gem-single-summon-cutscene"
import { preloadGoldTavernAssets } from "@/components/game/gold-single-summon-cutscene"
import { RealmBanner } from "@/components/game/realm-banner"
import { INDIE_ART, IndieCornerOrnaments } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc } from "@/lib/game/avatar/resolve-avatar"
import { RpgLayerModal } from "@/components/game/rpg-layer"
import type { RollResult } from "@/components/game/roll-reveal-modal"

export function RecruitTab() {
  const gems = useGameSelector(s => s.gems)
  const gold = useGameSelector(s => s.gold)
  const { playSound } = useSound()
  const [bannerTab, setBannerTab] = useState<"gem" | "gold">("gem")

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="recruit"
        compact
        title="Đài Triệu Hồi Tinh Tú"
        icon={<Sparkles className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#141724]/90 p-0.5">
              <button
                type="button"
                onClick={() => { playSound("ui_click"); setBannerTab("gem") }}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                  bannerTab === "gem"
                    ? "bg-[#7ab6e8]/22 text-[#b8dcf7] border border-[#7ab6e8]/55"
                    : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                )}
              >
                <Gem className="size-3.5 text-[#7ab6e8]" />
                Vực Tinh Tú
              </button>
              <button
                type="button"
                onClick={() => { playSound("ui_click"); setBannerTab("gold") }}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                  bannerTab === "gold"
                    ? "bg-[#e2b154]/24 text-[#f8de7e] border border-[#e2b154]/55"
                    : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                )}
              >
                <Coins className="size-3.5 text-[#e2b154]" />
                Quán Lữ Hành
              </button>
            </div>
            <span className="rounded-md border border-[#7ab6e8]/40 bg-[#7ab6e8]/15 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#a8d0ee]">
              {gems.toLocaleString()}💎
            </span>
            <span className="rounded-md border border-[#e2b154]/40 bg-[#e2b154]/15 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#f8de7e]">
              {gold.toLocaleString()}🪙
            </span>
          </div>
        }
      />

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {bannerTab === "gem" ? <GemBanner /> : <GoldBanner />}
      </div>
    </div>
  )
}

// ── Pity bar component ────────────────────────────────────────────────────────
function PityBar({ current, hard, label, color }: { current: number; hard: number; label: string; color: string }) {
  const pct = Math.min(100, Math.round((current / hard) * 100))
  const isSoftPity = current >= Math.round(hard * 0.75)
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className={cn("font-medium truncate pr-2", isSoftPity ? "text-[#f8de7e]" : "text-[#cbd5e1]")}>
          {isSoftPity && "⚡ "}Bảo hiểm {label}
        </span>
        <span className={cn("font-mono font-bold shrink-0 tabular-nums", isSoftPity ? "text-[#f8de7e]" : "text-[#f8f1e0]")}>
          {current} / {hard}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[#0c111a] border border-[#c79a4b]/25 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

function GemBanner() {
  const gems = useGameSelector(s => s.gems)
  const luckBuff = useGameSelector(s => s.luckBuff)
  const gachaPity = useGameSelector(s => s.gachaPity)
  const heroes = useGameSelector(s => s.heroes)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const { rollHero } = useGameActions()
  const { playSound } = useSound()
  const displayRarities = RARITY_ORDER.filter((r) => HERO_GACHA_RATES[r] > 0)
  const maxSummonRarity = getUnlockedSummonMaxRarity(clearedStage)
  const maxSummonRank = rarityRank(maxSummonRarity)
  const canRollMythic = maxSummonRank >= rarityRank("mythic")
  const gatedRates = applyBannerGateToRates(HERO_GACHA_RATES, maxSummonRarity)
  const pity = gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 }

  const [rollResults, setRollResults] = useState<RollResult[] | null>(null)
  const [lastRollCount, setLastRollCount] = useState<1 | 10>(1)
  const [portalBgOk, setPortalBgOk] = useState(true)
  const [ratesOpen, setRatesOpen] = useState(false)
  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)

  useEffect(() => {
    preloadGemCathedralAssets()
  }, [])

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newHeroes = heroes.filter(h => !prevUidsRef.current.has(h.uid))
    if (newHeroes.length === 0) return
    setRollResults(newHeroes.map(h => {
      const tpl = HEROES_BY_ID[h.templateId]
      const tid = tpl?.id ?? h.templateId
      return {
        id: tid,
        name: tpl?.name ?? "???",
        rarity: tpl?.rarity ?? "common",
        avatarSrc: resolveHeroAvatarSrc(tid) ?? undefined,
      }
    }))
  }, [heroes])

  const handleRoll = (count: 1 | 10) => {
    if (heroes.length + count > MAX_HERO_ROSTER) {
      toast.error(
        `Kho tướng đã đầy (${heroes.length}/${MAX_HERO_ROSTER})! Hãy hi sinh hoặc bán bớt tướng ở tab Anh Hùng trước khi triệu hồi.`,
      )
      return
    }
    if (count === 1) {
      playSound("ui_click")
    } else {
      playSound("summon")
    }
    setLastRollCount(count)
    prevUidsRef.current = new Set(heroes.map(h => h.uid))
    waitingRef.current = true
    rollHero(count)
  }

  const totalHeroPool = RARITY_ORDER.reduce((a, r) => a + (HEROES_BY_RARITY[r]?.length || 0), 0)

  return (
    <>
      {rollResults && (
        <RollRevealModal
          results={rollResults}
          mode="hero"
          bannerSource="gem"
          rollCount={lastRollCount}
          onClose={() => setRollResults(null)}
        />
      )}

      {/* Layer 1: Full-frame Atmospheric Summon Altar */}
      <div className="relative flex flex-1 min-h-0 flex-col justify-between gap-2.5 rounded-xl border border-[#7ab6e8]/38 bg-[#101622] p-2.5 sm:p-3 overflow-hidden">
        <div className="relative flex-1 min-h-0 rounded-xl border border-[#c79a4b]/45 overflow-hidden flex flex-col justify-between p-3.5 sm:p-5 bg-[#121622]">
          {portalBgOk && (
            <img decoding="async"
              src={INDIE_ART.tavernAltar}
              alt="Đền Đài Triệu Hồi Tinh Tú"
              referrerPolicy="no-referrer"
              onError={() => setPortalBgOk(false)}
              className="absolute inset-0 w-full h-full object-cover opacity-86"
            />
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-[#0b101a]/95 via-[#0f1624]/42 to-[#0b101a]/48 pointer-events-none"
          />
          <IndieCornerOrnaments tone="azure" />

          {/* Floating top info row */}
          <div className="relative z-10 flex items-start justify-between gap-2 flex-wrap">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rpg-plate inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold text-[#cbe5fa]">
                <ShieldAlert className="size-3 text-[#7ab6e8]" />
                Cổng Ải {clearedStage}: Tối đa {RARITY_LABEL[maxSummonRarity]}
              </span>
              {luckBuff && (
                <span className="rpg-plate inline-flex items-center gap-1 border-yellow-400/50 px-2.5 py-1 text-[10.5px] font-semibold text-yellow-200">
                  ✨ May Mắn +{[0, 25, 50, 75][luckBuff.tier]}% · {luckBuff.rollsLeft} lượt
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setRatesOpen(true)
              }}
              className="rpg-plate flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#f5eedc] cursor-pointer"
            >
              <Info className="size-3.5 text-[#7ab6e8]" />
              <span>Tỉ lệ & Bảo hiểm</span>
            </button>
          </div>

          {/* Center-bottom portal title */}
          <div className="relative z-10 text-center max-w-md mx-auto">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8dc8f7] [text-shadow:0_1px_4px_rgba(0,0,0,0.85)] mb-0.5">
              Nghi Thức Triệu Hồi Tinh Tú
            </p>
            <p className="font-fantasy text-2xl sm:text-3xl font-bold text-[#fbf5e6] [text-shadow:0_3px_12px_rgba(0,0,0,0.92)]">
              Vực Tinh Tú
            </p>
            <p className="text-xs text-[#e0d9ca]/92 italic mt-0.5 [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
              {totalHeroPool} anh hùng chờ lệnh triệu hồi · Bảo đảm Sử Thi+ ở lượt ×10.
            </p>
          </div>
        </div>

        {/* Pity strip */}
        <div className="rounded-lg border border-[#e8cfa0]/22 bg-[#141d2b]/90 px-3 py-2 grid sm:grid-cols-2 gap-2.5 shrink-0">
          <PityBar
            current={pity.gemSinceLegendary}
            hard={200}
            label="Huyền Thoại"
            color="bg-rarity-legendary"
          />
          <PityBar
            current={pity.gemSinceMythic}
            hard={2000}
            label={canRollMythic ? "Thần Thoại" : `Thần Thoại (Ải ${SUMMON_GATE_STAGE.mythic})`}
            color="bg-rarity-mythic"
          />
        </div>

        {/* Primary summon buttons */}
        <div className="grid grid-cols-2 gap-2 shrink-0">
          <Button
            size="lg"
            variant="outline"
            className="font-sans font-bold h-10 sm:h-11 text-xs sm:text-sm border-[#7ab6e8]/55 bg-[#16283d] hover:bg-[#1e3550] text-[#dceffc]"
            onClick={() => handleRoll(1)}
            disabled={gems < SUMMON_COST_GEM.single}
          >
            <Gem className="size-4 mr-1.5 text-[#7ab6e8]" />
            Triệu hồi ×1 ({SUMMON_COST_GEM.single}💎)
          </Button>
          <Button
            size="lg"
            className="font-sans font-bold h-10 sm:h-11 text-xs sm:text-sm btn-cyan"
            onClick={() => handleRoll(10)}
            disabled={gems < SUMMON_COST_GEM.ten}
          >
            <Gem className="size-4 mr-1.5" />
            Triệu hồi ×10 ({SUMMON_COST_GEM.ten}💎)
          </Button>
        </div>
      </div>

      {/* Layer 2: Rates & Pity Rules Modal */}
      {ratesOpen && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-lg"
          title="Tỉ lệ rơi & Bảo hiểm — Vực Tinh Tú"
          subtitle={`Bể tướng: ${totalHeroPool} anh hùng · Đã mở đến bậc ${RARITY_LABEL[maxSummonRarity]}`}
          icon={<Sparkles className="size-4 text-[#7ab6e8]" />}
          onClose={() => setRatesOpen(false)}
        >
          <div className="space-y-1.5">
            {displayRarities.map((r) => {
              const isLocked = rarityRank(r) > maxSummonRank
              const unlockStage = r === "mythic" ? SUMMON_GATE_STAGE.mythic : SUMMON_GATE_STAGE.celestial
              return (
                <div
                  key={r}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-lg border border-white/10 bg-[#141d2b]",
                    isLocked && "opacity-55",
                  )}
                >
                  <span className={cn("font-sans font-bold text-xs flex items-center gap-1.5", RARITY_TEXT_CLASS[r])}>
                    {RARITY_LABEL[r]}
                    {isLocked && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#e2b154]">
                        <Lock className="size-2.5" /> Ải {unlockStage}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#e5edf5] tabular-nums">
                    {isLocked ? "0.00%" : `${(gatedRates[r] * 100).toFixed(2)}%`}
                  </span>
                </div>
              )
            })}
          </div>
          <div className="mt-3 rounded-lg border border-[#e8cfa0]/20 bg-[#111926] p-3 space-y-1 text-[11px] text-[#b9c6d6]">
            <p className="font-bold text-[#f4d27d]">Quy tắc Cổng & Bảo hiểm</p>
            <p>• Ải &lt; 10: tối đa Huyền Thoại · Ải 10+: mở Thần Thoại · Ải 25+: mở Thiên Giới+</p>
            <p>• Lượt 150–199: tăng tỉ lệ Huyền Thoại · Lượt 200: chắc chắn nhận</p>
            <p>• Lượt 1500–1999: tăng tỉ lệ Thần Thoại (sau Ải 10) · Lượt 2000: chắc chắn nhận</p>
            <p>• Triệu hồi 10: lượt cuối chắc chắn Sử Thi+</p>
            <p>• Tướng trùng hoàn trả đá quý theo độ hiếm</p>
          </div>
        </RpgLayerModal>
      )}
    </>
  )
}

function GoldBanner() {
  const gold = useGameSelector(s => s.gold)
  const luckBuff = useGameSelector(s => s.luckBuff)
  const gachaPity2 = useGameSelector(s => s.gachaPity)
  const heroes = useGameSelector(s => s.heroes)
  const { rollHeroGold } = useGameActions()
  const { playSound } = useSound()
  const goldRarities: Rarity[] = ["common", "rare", "epic"]
  const pity = gachaPity2 ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 }

  const [rollResults, setRollResults] = useState<RollResult[] | null>(null)
  const [lastRollCount, setLastRollCount] = useState<1 | 10>(1)
  const [enteringTavern, setEnteringTavern] = useState(false)
  const [veilOpaque, setVeilOpaque] = useState(false)
  const [ratesOpen, setRatesOpen] = useState(false)
  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)
  const enterTimerRef = useRef<number | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const safetyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    preloadGoldTavernAssets()
    return () => {
      if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current)
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
      if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newHeroes = heroes.filter(h => !prevUidsRef.current.has(h.uid))
    if (newHeroes.length === 0) {
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current)
        safetyTimerRef.current = null
      }
      setVeilOpaque(false)
      setEnteringTavern(false)
      return
    }
    setRollResults(newHeroes.map(h => {
      const tpl = HEROES_BY_ID[h.templateId]
      const tid = tpl?.id ?? h.templateId
      return {
        id: tid,
        name: tpl?.name ?? "???",
        rarity: tpl?.rarity ?? "common",
        avatarSrc: resolveHeroAvatarSrc(tid) ?? undefined,
      }
    }))
  }, [heroes])

  const handleSceneReady = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current)
      safetyTimerRef.current = null
    }
    setVeilOpaque(false)
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
    hideTimerRef.current = window.setTimeout(() => {
      setEnteringTavern(false)
    }, 380)
  }, [])

  const handleRoll = (count: 1 | 10) => {
    if (enteringTavern) return
    if (heroes.length + count > MAX_HERO_ROSTER) {
      toast.error(
        `Kho tướng đã đầy (${heroes.length}/${MAX_HERO_ROSTER})! Hãy hi sinh hoặc bán bớt tướng ở tab Anh Hùng trước khi triệu hồi.`,
      )
      return
    }
    playSound("ui_click")
    setEnteringTavern(true)
    setVeilOpaque(false)
    if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current)
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
    if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setVeilOpaque(true)
      })
    })

    enterTimerRef.current = window.setTimeout(() => {
      setLastRollCount(count)
      prevUidsRef.current = new Set(heroes.map(h => h.uid))
      waitingRef.current = true
      rollHeroGold(count)
    }, 360)

    safetyTimerRef.current = window.setTimeout(() => {
      handleSceneReady()
    }, 5200)
  }

  const transitionVeil = enteringTavern ? (
    <div
      aria-hidden
      className={cn(
        "fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#05070a] transition-opacity duration-300 ease-out select-none",
        veilOpaque ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
      )}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(226,177,84,0.14) 0%, rgba(16,22,26,0.45) 45%, rgba(5,7,10,0.96) 80%)",
        }}
      />
      <p className="relative z-10 font-fantasy text-sm sm:text-base tracking-[0.22em] uppercase text-[#e8cf97]/85 animate-pulse">
        Bước vào Quán Lữ Hành...
      </p>
    </div>
  ) : null

  return (
    <>
      {transitionVeil && typeof document !== "undefined" ? createPortal(transitionVeil, document.body) : transitionVeil}
      {rollResults && (
        <RollRevealModal
          results={rollResults}
          mode="hero"
          bannerSource="gold"
          rollCount={lastRollCount}
          onSceneReady={handleSceneReady}
          onClose={() => {
            setRollResults(null)
            setVeilOpaque(false)
            setEnteringTavern(false)
          }}
        />
      )}

      {/* Layer 1: Full-frame Tavern Summon Portal */}
      <div className="relative flex flex-1 min-h-0 flex-col justify-between gap-2.5 rounded-xl border border-[#e2b154]/40 bg-[#121520] p-2.5 sm:p-3 overflow-hidden">
        <div className="relative flex-1 min-h-0 rounded-xl border border-[#c79a4b]/45 overflow-hidden flex flex-col justify-between p-3.5 sm:p-5 bg-[#151824]">
          <img decoding="async"
            src={INDIE_ART.tavernAltar}
            alt="Quán Lữ Hành"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-84 pointer-events-none select-none"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0d1018]/95 via-[#18151d]/44 to-[#0d1018]/42 pointer-events-none" />
          <IndieCornerOrnaments tone="brass" />

          <div className="relative z-10 flex items-start justify-between gap-2 flex-wrap">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rpg-plate inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold text-[#f8de7e]">
                <Star className="size-3" />
                Tối đa bậc Sử Thi
              </span>
              {luckBuff && (
                <span className="rpg-plate inline-flex items-center gap-1 border-yellow-400/50 px-2.5 py-1 text-[10.5px] font-semibold text-yellow-200">
                  ✨ May Mắn +{[0, 25, 50, 75][luckBuff.tier]}% · {luckBuff.rollsLeft} lượt
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setRatesOpen(true)
              }}
              className="rpg-plate flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#f5eedc] cursor-pointer"
            >
              <Info className="size-3.5 text-[#f4d27d]" />
              <span>Tỉ lệ & Bảo hiểm</span>
            </button>
          </div>

          <div className="relative z-10 text-center max-w-md mx-auto">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#e2b154] mb-0.5">
              Chiêu Mộ Bằng Vàng
            </p>
            <p className="font-fantasy text-2xl sm:text-3xl font-bold text-[#fbf5e6] [text-shadow:0_3px_12px_rgba(0,0,0,0.92)]">
              Quán Lữ Hành
            </p>
            <p className="text-xs text-[#dfd6c3]/92 italic mt-0.5 [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
              Những lữ khách ghé quán sẵn sàng nhập đoàn với chi phí vàng hợp lý.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-[#e8cfa0]/22 bg-[#141d2b]/90 px-3 py-2 shrink-0">
          <PityBar
            current={pity.goldSinceEpic}
            hard={50}
            label="Sử Thi (tăng từ lượt 35)"
            color="bg-rarity-epic"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 shrink-0">
          <Button
            size="lg"
            variant="outline"
            className="font-sans font-bold h-10 sm:h-11 text-xs sm:text-sm border-[#e2b154]/55 bg-[#2a2213] hover:bg-[#382d19] text-[#f8e7bc]"
            onClick={() => handleRoll(1)}
            disabled={gold < SUMMON_COST_GOLD.single || enteringTavern}
          >
            <Coins className="size-4 mr-1.5 text-[#e2b154]" />
            ×1 ({SUMMON_COST_GOLD.single.toLocaleString()}🪙)
          </Button>
          <Button
            size="lg"
            className="font-sans font-bold h-10 sm:h-11 text-xs sm:text-sm btn-emerald"
            onClick={() => handleRoll(10)}
            disabled={gold < SUMMON_COST_GOLD.ten || enteringTavern}
          >
            <Coins className="size-4 mr-1.5" />
            ×10 ({SUMMON_COST_GOLD.ten.toLocaleString()}🪙)
          </Button>
        </div>
      </div>

      {/* Layer 2: Gold Banner Rates Modal */}
      {ratesOpen && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-md"
          title="Tỉ lệ rơi — Quán Lữ Hành"
          subtitle="Chiêu mộ bằng vàng · Giới hạn tối đa Sử Thi"
          icon={<Coins className="size-4 text-[#f4d27d]" />}
          onClose={() => setRatesOpen(false)}
        >
          <div className="space-y-1.5">
            {goldRarities.map((r) => (
              <div
                key={r}
                className="flex items-center justify-between px-3 py-2 rounded-lg border border-white/10 bg-[#141d2b]"
              >
                <span className={cn("font-sans font-bold text-sm", RARITY_TEXT_CLASS[r])}>
                  {RARITY_LABEL[r]}
                </span>
                <span className="font-mono text-sm font-bold text-[#e5edf5] tabular-nums">
                  {(HERO_GACHA_RATES_GOLD[r] * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-[#e2b154]/30 bg-[#e2b154]/10 p-2.5 text-xs text-[#f2ebd8]">
            ⚠️ Không thể triệu hồi Huyền Thoại trở lên từ Quán Lữ Hành.
          </div>
          <div className="mt-2.5 text-[11px] text-[#b9c6d6] space-y-1">
            <p>• Lượt 35–49: tăng tỉ lệ Sử Thi (+7%/lượt)</p>
            <p>• Lượt 50: chắc chắn Sử Thi (tỉ lệ gốc 7%)</p>
            <p>• Triệu hồi 10: lượt cuối chắc chắn Hiếm+</p>
            <p>• Tướng trùng hoàn trả vàng theo độ hiếm</p>
          </div>
        </RpgLayerModal>
      )}
    </>
  )
}

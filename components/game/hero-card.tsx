"use client"

import { memo, useCallback, useState } from "react"
import { cn } from "@/lib/utils"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ORIGIN_LABEL, ROLE_LABEL } from "@/lib/game/data/factions"
import {
  RARITY_BG_CLASS,
  RARITY_GLOW,
  RARITY_LABEL,
  RARITY_TEXT_CLASS,
} from "@/lib/game/data/rarity"
import { computeHeroStats, resolveHeroProgressionSeal, useGameSelector } from "@/lib/game/state/store"
import type { HeroTemplate, OwnedHero } from "@/lib/game/types"
import type { HeroProgressionContext } from "@/lib/game/progression"
import { Sword, Shield, Sparkles, Zap, Crosshair, Heart, Lock } from "lucide-react"
import { useAvatar } from "@/hooks/use-avatar"
import { getHeroAvatarImgClass, isEmblemAvatarSrc } from "@/lib/game/avatar/resolve-avatar"

const ROLE_ICON = {
  warrior: Sword, assassin: Zap, mage: Sparkles,
  marksman: Crosshair, tank: Shield, support: Heart,
}
const ROLE_COLOR: Record<string, string> = {
  warrior:  "text-[#e8a87c]", mage:     "text-[#7ab6e8]",
  assassin: "text-[#e8a87c]", tank:     "text-[#6ec89a]",
  marksman: "text-[#6ec89a]", support:  "text-[#e2b154]",
}

const RARITY_SHEEN: Record<string, string | null> = {
  common: null, rare: null, epic: null,
  legendary:    "rgba(226, 177, 84, 0.38)",
  mythic:       "rgba(224, 93, 78, 0.42)",
  celestial:    "rgba(122, 182, 232, 0.42)",
  transcendent: "rgba(196, 139, 232, 0.45)",
  divine:       "rgba(244, 208, 120, 0.48)",
  primordial:   "rgba(224, 93, 78, 0.50)",
}

function HeroCardStatsGrid({
  hero,
  tpl,
  progression,
}: {
  hero: OwnedHero
  tpl: HeroTemplate
  progression: HeroProgressionContext
}) {
  const inventory = useGameSelector(s => s.inventory)
  const stats = computeHeroStats(hero, tpl, inventory, progression)
  return (
    <div className="mt-2 grid grid-cols-3 gap-1 relative z-10">
      <Stat label="Máu"  value={stats.hp}  color="text-[#78cca1]" />
      <Stat label="Công" value={stats.atk} color="text-[#e8a87c]" />
      <Stat label="Phép" value={stats.mag} color="text-[#7ab6e8]" />
      <Stat label="Giáp" value={stats.def} color="text-[#78cca1]" />
      <Stat label="Tốc"  value={stats.spd} color="text-[#e9e1cf]" />
      <Stat label="Chí"  value={`${stats.crit}%`} color="text-[#f8de7e]" />
    </div>
  )
}

export const HeroCard = memo(function HeroCard({
  hero, onClick, onSelectUid, selected, compact = false, vertical = false, showStats = true, badge,
}: {
  hero: OwnedHero
  onClick?: () => void
  onSelectUid?: (uid: string) => void
  selected?: boolean
  compact?: boolean
  vertical?: boolean
  showStats?: boolean
  badge?: React.ReactNode
}) {
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const tpl = HEROES_BY_ID[hero.templateId]
  const [imgError, setImgError] = useState(false)
  const avatarSrc = useAvatar(tpl ? {
    templateId: hero.templateId, name: tpl.name, role: tpl.role,
    rarity: tpl.rarity, origins: tpl.origins, isEnemy: false, flavor: tpl.flavor,
  } : null)

  const handleClick = useCallback(() => {
    if (onSelectUid) onSelectUid(hero.uid)
    else onClick?.()
  }, [onSelectUid, onClick, hero.uid])

  if (!tpl) return null
  const progression = { clearedStage, accountLevel }
  const seal = resolveHeroProgressionSeal(hero, tpl.rarity, progression)
  const showFullStats = !vertical && showStats && !compact
  const Icon = ROLE_ICON[tpl.role] || Sword
  const sheenColor = RARITY_SHEEN[tpl.rarity]
  const isHighRarity = !!sheenColor
  const isEmblem = isEmblemAvatarSrc(avatarSrc, tpl.id)

  if (vertical) {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={cn(
          "hero-card group w-full h-full text-center relative rounded-xl border transition-transform duration-150 overflow-hidden p-1.5 flex flex-col items-center justify-between gap-1 cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b154]/70",
          RARITY_BG_CLASS[tpl.rarity],
          RARITY_GLOW[tpl.rarity],
          selected && "ring-2 ring-[#e2b154] ring-offset-1 ring-offset-[#111420] border-[#e2b154]!",
          isHighRarity && "holo-sheen",
        )}
      >
        <span
          className={cn("absolute top-0 left-[12%] right-[12%] h-[2px] opacity-80 pointer-events-none", RARITY_TEXT_CLASS[tpl.rarity])}
          style={{ background: "currentColor", borderRadius: "9999px" }}
        />

        {badge && <div className="absolute top-1 right-1 z-20">{badge}</div>}

        <span
          title={ROLE_LABEL[tpl.role]}
          className="absolute top-1.5 left-1.5 z-20 size-4 rounded bg-[#141724]/95 border border-[#c79a4b]/35 grid place-items-center pointer-events-none"
        >
          <Icon className={cn("size-2.5", ROLE_COLOR[tpl.role] ?? "text-[#d7cfc0]")} />
        </span>

        <div className="relative z-10 flex items-end justify-center pt-1 h-16 w-full">
          <span
            aria-hidden
            className="octo-sprite-shadow pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-11 -translate-x-1/2 rounded-full"
          />
          {avatarSrc && !imgError ? (
            <img decoding="async" loading="lazy"
              width={56}
              height={64}
              src={avatarSrc}
              alt={tpl.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={
                isEmblem
                  ? "relative z-10 size-11 object-contain opacity-90 transition-transform duration-200 group-hover:scale-105"
                  : getHeroAvatarImgClass(tpl.id, "relative z-10 h-full w-auto max-w-full octo-sprite-drop transition-transform duration-200 group-hover:scale-110")
              }
            />
          ) : (
            <Icon className={cn("relative z-10 size-6 mb-2", RARITY_TEXT_CLASS[tpl.rarity])} />
          )}
        </div>

        <div className="relative z-10 w-full">
          <div className="hero-nameplate rounded-md px-1 py-0.5 mb-0.5">
            <h4 className={cn(
              "font-fantasy font-bold text-[10px] leading-[1.15] line-clamp-2 text-center [text-shadow:0_1px_2px_rgba(0,0,0,0.88)]",
              RARITY_TEXT_CLASS[tpl.rarity],
            )}>
              {tpl.name}
            </h4>
          </div>
          <p className="text-[10px] font-semibold leading-tight mt-0.5 flex flex-wrap items-center justify-center gap-x-1 gap-y-0">
            <span className={cn("opacity-90 whitespace-nowrap", RARITY_TEXT_CLASS[tpl.rarity])}>
              {RARITY_LABEL[tpl.rarity]}
            </span>
            <span className="text-[#c79a4b]/55">·</span>
            <span className="font-mono font-bold text-[#e8cf97] tabular-nums whitespace-nowrap">Cấp {hero.level}</span>
            {seal.isSealed && (
              <span
                title={`Phong ấn sức mạnh ở mức ${RARITY_LABEL[seal.effectiveRarity]} — vượt ải & nâng cấp để giải ấn`}
                className="inline-flex items-center text-amber-300"
              >
                <Lock className="size-2.5" />
              </span>
            )}
          </p>
        </div>

        {selected && (
          <span className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#c79a4b] via-[#e8cf97] to-[#7ab6e8]" />
        )}
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        "hero-card group w-full text-left relative rounded-xl border transition-transform duration-150 overflow-hidden cursor-pointer",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b154]/70",
        compact ? "p-2" : "p-2.5",
        RARITY_BG_CLASS[tpl.rarity],
        RARITY_GLOW[tpl.rarity],
        selected && "ring-2 ring-[#e2b154] ring-offset-1 ring-offset-[#111420] border-[#e2b154]!",
        isHighRarity && "holo-sheen",
      )}
    >
      {/* Top chromatic accent */}
      <span
        className={cn("absolute top-0 left-[10%] right-[10%] h-[2px] opacity-75 pointer-events-none", RARITY_TEXT_CLASS[tpl.rarity])}
        style={{ background: "currentColor", borderRadius: "9999px" }}
      />

      {isHighRarity && !compact && (
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none rounded-xl opacity-35"
          style={{
            background: `radial-gradient(circle at 92% 8%, ${sheenColor}, transparent 56%)`,
          }}
        />
      )}

      {badge && <div className="absolute -top-1.5 -right-1.5 z-10">{badge}</div>}

      <div className={cn("flex items-end relative z-10", compact ? "gap-2" : "gap-2.5")}>
        {/* Frameless full-body pixel sprite on ground shadow */}
        <div className={cn(
          "shrink-0 relative flex items-end justify-center",
          compact ? "h-12 w-11" : "h-16 w-14",
        )}>
          <span
            aria-hidden
            className="octo-sprite-shadow pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-[82%] -translate-x-1/2 rounded-full"
          />
          {avatarSrc && !imgError ? (
            <img decoding="async" loading="lazy"
              width={compact ? 44 : 56}
              height={compact ? 48 : 64}
              src={avatarSrc}
              alt={tpl.name}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={
                isEmblem
                  ? "relative z-10 size-full object-contain opacity-90 transition-transform duration-200 group-hover:scale-105"
                  : getHeroAvatarImgClass(tpl.id, "relative z-10 octo-sprite-drop transition-transform duration-200 group-hover:scale-110")
              }
            />
          ) : (
            <Icon className={cn("relative z-10 size-6 mb-2", RARITY_TEXT_CLASS[tpl.rarity])} />
          )}
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="hero-nameplate flex items-center gap-1 rounded-md px-1.5 py-0.5 mb-1">
            <Icon className={cn("size-3 shrink-0", ROLE_COLOR[tpl.role] ?? "text-[#d7cfc0]")} />
            <h4 className={cn(
              "font-fantasy font-bold leading-tight [text-shadow:0_1px_2px_rgba(0,0,0,0.88)]",
              compact ? "text-xs line-clamp-2" : "text-sm truncate",
              RARITY_TEXT_CLASS[tpl.rarity],
            )}>
              {tpl.name}
            </h4>
          </div>

          <div className="flex items-center gap-1 text-[10.5px] flex-wrap">
            <span className={cn("font-bold truncate", RARITY_TEXT_CLASS[tpl.rarity])}>
              {RARITY_LABEL[tpl.rarity]}
            </span>
            <span className="text-[#c79a4b]/60">·</span>
            <span className="font-mono tabular-nums text-[#e8cf97] font-bold shrink-0">Cấp {hero.level}</span>
            {hero.level >= 50 && (
              <span className="text-[10px] text-[#e2b154] font-extrabold">★</span>
            )}
            {seal.isSealed && (
              <span
                title={`Sức mạnh bị phong ấn ở bậc ${RARITY_LABEL[seal.effectiveRarity]} theo tiến trình`}
                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-300/95"
              >
                <Lock className="size-2.5" />
                {RARITY_LABEL[seal.effectiveRarity]}
              </span>
            )}
          </div>

          {!compact && (
            <p className="text-[11px] text-[#d7cfc0]/80 italic truncate mt-0.5 leading-tight">
              {tpl.title}
            </p>
          )}
        </div>
      </div>

      {/* Role & Origin clean inline metadata */}
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 relative z-10 text-[10px] leading-tight">
          <span className={cn("font-semibold whitespace-nowrap", ROLE_COLOR[tpl.role] ?? "text-[#e8cf97]")}>
            {ROLE_LABEL[tpl.role]}
          </span>
          <span className="text-[#c79a4b]/45">·</span>
          <span className="text-[#cfc7b8] truncate">
            {tpl.origins.map((o) => ORIGIN_LABEL[o]).join(" / ")}
          </span>
          <span className="text-[#c79a4b]/45">·</span>
          <span className="text-[#a8b5c8] whitespace-nowrap">
            {tpl.range === "melee" ? "Cận Chiến" : "Tầm Xa"}
          </span>
        </div>
      )}

      {/* Color-coded stats grid */}
      {showFullStats && <HeroCardStatsGrid hero={hero} tpl={tpl} progression={progression} />}

      {selected && (
        <span className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#c79a4b] via-[#e8cf97] to-[#7ab6e8]" />
      )}
    </button>
  )
})

function Stat({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="flex items-center justify-between gap-0.5 px-1.5 py-0.5 rounded-md bg-[#121522]/90 border border-[#c79a4b]/20">
      <span className={cn("text-[10px] font-bold", color)}>{label}</span>
      <span className="font-mono text-[10px] text-[#f5eedc] tabular-nums font-semibold">{value}</span>
    </div>
  )
}

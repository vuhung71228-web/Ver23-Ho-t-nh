"use client"

import { useState, useRef, useEffect } from "react"
import {
  useGameSelector,
  useGameActions,
  useDayClock,
  getEventPriceMultiplier,
  applyBannerGateToRates,
  getUnlockedSummonMaxRarity,
  DIG_COST_GOLD,
  SUMMON_GATE_STAGE,
} from "@/lib/game/state/store"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DIG_RATES,
  RARITY_BG_CLASS,
  RARITY_LABEL,
  RARITY_ORDER,
  RARITY_TEXT_CLASS,
  rarityRank,
} from "@/lib/game/data/rarity"
import { ITEMS_BY_ID, PREMIUM_SHOP_TIERS, getPremiumTier, type PremiumShopTier } from "@/lib/game/data/items"
import type { ActiveEvent } from "@/lib/game/types"

const EMPTY_EVENTS: ActiveEvent[] = []
import { getItemInstancePrice } from "@/lib/game/equip-roll"
import type { ShopKind, ShopStockItem } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RollRevealModal } from "@/components/game/roll-reveal-modal"
import { RealmBanner } from "@/components/game/realm-banner"
import { ItemArtwork, resolveItemArtworkSrc } from "@/components/game/item-artwork"
import { ItemDetailPanel, ItemDescriptionPlaque } from "@/components/game/item-detail-panel"
import { INDIE_ART, IndieCornerOrnaments } from "@/components/game/indie-art"
import { RpgLayerModal } from "@/components/game/rpg-layer"
import type { RollResult } from "@/components/game/roll-reveal-modal"
import {
  Coins,
  Sword as SwordIcon,
  Shield as ShieldIcon,
  Gem as GemIcon,
  FlaskConical,
  Pickaxe,
  Zap,
  ShoppingBag,
  Lock,
  Sparkles,
  Info,
  Layers,
} from "lucide-react"

export function ShopTab() {
  const gold = useGameSelector(s => s.gold)
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="shop"
        compact
        title="Chợ Hoàng Gia & Lò Rèn"
        icon={<ShoppingBag className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="rounded-md border border-amber-400/45 bg-amber-950/75 px-2 py-0.5 text-[11px]">
              <span className="font-mono font-extrabold text-amber-300">{gold.toLocaleString()}🪙</span>
            </div>
            <div className="rounded-md border border-[#6ec89a]/45 bg-[#122a21]/85 px-2 py-0.5 text-[11px]">
              <span className="text-[#cfc7b8]">N{currentDay} ·</span>{" "}
              <span className="font-mono font-extrabold text-[#6ec89a] tabular-nums">{countdown}</span>
            </div>
          </div>
        }
      />

      <Tabs defaultValue="weapon" onValueChange={() => playSound("ui_click")} className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
        <TabsList className="flex flex-nowrap overflow-x-auto no-scrollbar max-w-full justify-start h-auto gap-1 bg-card/65 ornate-border p-1 shrink-0">
          <TabsTrigger value="weapon" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <SwordIcon className="size-3.5 mr-1" />
            Vũ Khí
          </TabsTrigger>
          <TabsTrigger value="armor" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <ShieldIcon className="size-3.5 mr-1" />
            Giáp
          </TabsTrigger>
          <TabsTrigger value="trinket" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <GemIcon className="size-3.5 mr-1" />
            Trang Sức
          </TabsTrigger>
          <TabsTrigger value="potion" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <FlaskConical className="size-3.5 mr-1" />
            Thuốc
          </TabsTrigger>
          <TabsTrigger value="dig" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <Pickaxe className="size-3.5 mr-1" />
            Đào Cổ Vật
          </TabsTrigger>
          <TabsTrigger value="premium" className="font-sans font-semibold text-xs h-7 px-2.5 shrink-0">
            <Sparkles className="size-3.5 mr-1" />
            Huyền Bảo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weapon" className="flex-1 min-h-0 overflow-hidden mt-0">
          <ShopGrid kind="weapon" title="Cửa Hàng Vũ Khí" />
        </TabsContent>
        <TabsContent value="armor" className="flex-1 min-h-0 overflow-hidden mt-0">
          <ShopGrid kind="armor" title="Cửa Hàng Giáp" />
        </TabsContent>
        <TabsContent value="trinket" className="flex-1 min-h-0 overflow-hidden mt-0">
          <ShopGrid kind="trinket" title="Cửa Hàng Trang Sức" />
        </TabsContent>
        <TabsContent value="potion" className="flex-1 min-h-0 overflow-hidden mt-0">
          <ShopGrid kind="potion" title="Cửa Hàng Thuốc" />
        </TabsContent>
        <TabsContent value="dig" className="flex-1 min-h-0 overflow-hidden mt-0">
          <DigSite />
        </TabsContent>
        <TabsContent value="premium" className="flex-1 min-h-0 overflow-hidden mt-0">
          <PremiumShop />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function getSlotTag(item: NonNullable<(typeof ITEMS_BY_ID)[string]>) {
  return item.kind === "equip"
    ? item.slot === "weapon"
      ? "Vũ Khí"
      : item.slot === "armor"
      ? "Giáp"
      : "Trang Sức"
    : item.kind === "potion"
    ? "Dược Phẩm"
    : item.kind === "artifact"
    ? "Cổ Vật"
    : "Vật Liệu"
}

function ShopGrid({ kind, title }: { kind: ShopKind; title: string }) {
  const stock = useGameSelector(s => s.shopStock?.[kind])
  const gold = useGameSelector(s => s.gold)
  const { buyShopItem } = useGameActions()
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()
  const _activeEvents = useGameSelector(s => s.activeEvents ?? EMPTY_EVENTS)
  const state = { activeEvents: _activeEvents } as any
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)

  if (!stock) {
    return (
      <div className="h-full grid place-items-center rounded-xl border border-[#e8cfa0]/20 bg-[#121a26]/70 text-sm text-muted-foreground">
        Đang tải cửa hàng...
      </div>
    )
  }

  const items = stock.items
  const priceMult = getEventPriceMultiplier(state)
  const selectedStock = selectedIdx !== null ? items[selectedIdx] ?? null : null

  return (
    <div className="flex h-full min-h-0 flex-col rounded-xl border border-[#e8cfa0]/26 bg-[#101824]/82 overflow-hidden">
      {/* Slim header bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#e8cfa0]/18 bg-[#162131]/80 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShoppingBag className="size-3.5 text-[#f4d27d] shrink-0" />
          <span className="font-fantasy text-xs sm:text-sm font-bold text-[#fbf3df] truncate">{title}</span>
          <span className="hidden sm:inline text-[10.5px] text-[#9fb0c4]">· Nhấn vật phẩm để xem chi tiết & mua</span>
        </div>
        <span className="shrink-0 text-[10.5px] text-[#b9c6d6] font-mono tabular-nums">
          N{currentDay} · {countdown}
        </span>
      </div>

      {/* Compact single-frame shelf grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
          {items.map((si, idx) => (
            <ShopItemTile
              key={`${si.itemId}-${idx}`}
              stockItem={si}
              gold={gold}
              priceMult={priceMult}
              onInspect={() => {
                playSound("ui_click")
                setSelectedIdx(idx)
              }}
            />
          ))}
          {items.length === 0 && (
            <p className="col-span-full text-center text-muted-foreground py-10 text-sm">
              Hết hàng — chờ làm mới kho để nhận hàng mới.
            </p>
          )}
        </div>
      </div>

      {/* Layer 2: Item Inspection & Purchase Modal */}
      {selectedStock && selectedIdx !== null && (
        <ShopItemDetailModal
          stockItem={selectedStock}
          gold={gold}
          priceMult={priceMult}
          onClose={() => setSelectedIdx(null)}
          onBuy={() => {
            playSound("buy")
            setTimeout(() => playSound("coin"), 85)
            buyShopItem(kind, selectedIdx)
            const nextStock = selectedStock.stock - 1
            if (nextStock <= 0) setSelectedIdx(null)
          }}
        />
      )}
    </div>
  )
}

function ShopItemTile({
  stockItem,
  gold,
  priceMult = 1,
  onInspect,
}: {
  stockItem: ShopStockItem
  gold: number
  priceMult?: number
  onInspect: () => void
}) {
  const item = ITEMS_BY_ID[stockItem.itemId]
  if (!item) return null
  const soldOut = stockItem.stock <= 0
  const hasInnate = !!stockItem.innate
  const finalPrice = Math.round(getItemInstancePrice(item, stockItem) * priceMult)
  const canAfford = gold >= finalPrice && !soldOut
  const isPriceInflated = priceMult > 1

  return (
    <button
      type="button"
      onClick={onInspect}
      className={cn(
        "rpg-shop-tile group flex flex-col items-center p-2.5 sm:p-3 text-center cursor-pointer",
        RARITY_BG_CLASS[item.rarity],
        soldOut && "opacity-50",
      )}
    >
      {/* Top badges */}
      <div className="absolute left-1.5 top-1.5 flex items-center gap-1">
        <span className={cn(
          "rounded-[3px] px-1 py-[1px] font-mono text-[9.5px] font-bold tabular-nums",
          soldOut
            ? "bg-red-950/90 text-red-300 border border-red-400/35"
            : stockItem.stock <= 1
            ? "bg-[#1a150b]/90 text-amber-300 border border-amber-400/35"
            : "bg-[#0d1420]/90 text-[#c9d6e4] border border-white/12",
        )}>
          {soldOut ? "Hết" : `×${stockItem.stock}`}
        </span>
      </div>
      {hasInnate && (
        <span
          className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-[4px] border border-amber-400/55 bg-amber-500/20"
          title="Có nội tại ngẫu nhiên"
        >
          <Zap className="size-3 text-amber-300" />
        </span>
      )}

      {/* Artwork focal centerpiece */}
      <div className="mt-2 mb-1.5 transition-transform duration-150 group-hover:scale-[1.06]">
        <ItemArtwork item={item} size="lg" />
      </div>

      {/* Name + rarity */}
      <h4 className={cn("font-fantasy text-xs sm:text-[13px] font-bold leading-snug line-clamp-2 min-h-[2.2em]", RARITY_TEXT_CLASS[item.rarity])}>
        {item.name}
      </h4>
      <div className="mt-0.5 text-[9.5px] uppercase tracking-wider text-[#b7c4d3]">
        <span className={cn("font-bold", RARITY_TEXT_CLASS[item.rarity])}>{RARITY_LABEL[item.rarity]}</span>
        <span className="mx-1 opacity-40">·</span>
        <span>{getSlotTag(item)}</span>
      </div>

      {/* Price strip */}
      <div className={cn(
        "mt-2 w-full rounded-md border px-2 py-1 flex items-center justify-center gap-1 font-mono text-xs font-bold tabular-nums",
        soldOut
          ? "border-white/10 bg-[#0d1420]/70 text-[#8894a3]"
          : canAfford
          ? "border-[#e2b154]/45 bg-[#241d10]/85 text-[#f8de7e]"
          : "border-[#e05d4e]/35 bg-[#211317]/80 text-[#f1a095]",
      )}>
        <Coins className="size-3.5 shrink-0" />
        <span>{finalPrice.toLocaleString()}</span>
        {isPriceInflated && <span className="text-[9px] text-[#ff8f80]">+25%</span>}
      </div>
    </button>
  )
}

function ShopItemDetailModal({
  stockItem,
  gold,
  priceMult = 1,
  onClose,
  onBuy,
}: {
  stockItem: ShopStockItem
  gold: number
  priceMult?: number
  onClose: () => void
  onBuy: () => void
}) {
  const item = ITEMS_BY_ID[stockItem.itemId]
  if (!item) return null
  const soldOut = stockItem.stock <= 0
  const finalPrice = Math.round(getItemInstancePrice(item, stockItem) * priceMult)
  const canAfford = gold >= finalPrice && !soldOut
  const isPriceInflated = priceMult > 1

  return (
    <RpgLayerModal
      depth={1}
      maxWidth="max-w-lg"
      onClose={onClose}
      backLabel="Kệ hàng"
      title={
        <span className={RARITY_TEXT_CLASS[item.rarity]}>{item.name}</span>
      }
      subtitle={`${RARITY_LABEL[item.rarity]} · ${getSlotTag(item)} · Còn ${stockItem.stock}`}
      headerRight={
        <span className="rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
          {gold.toLocaleString()}🪙
        </span>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-rarity-legendary font-bold tabular-nums">
            <Coins className="size-4 text-[#f4d27d]" />
            <span className="font-mono text-base">{finalPrice.toLocaleString()}</span>
            {isPriceInflated && (
              <span className="text-[10.5px] text-[#f28f82] font-semibold">(+25%)</span>
            )}
          </div>
          <Button
            className={cn(
              "px-5 h-9 text-xs font-bold",
              canAfford ? "btn-gold rpg-cta-gold" : "",
            )}
            disabled={!canAfford}
            onClick={onBuy}
          >
            {soldOut ? "Đã hết hàng" : gold < finalPrice ? "Không đủ vàng" : "Mua ngay"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className={cn("flex items-center gap-3 rounded-xl border p-3", RARITY_BG_CLASS[item.rarity])}>
          <ItemArtwork item={item} size="lg" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className={cn("font-fantasy text-base font-bold leading-tight", RARITY_TEXT_CLASS[item.rarity])}>
              {item.name}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className={cn("font-bold uppercase tracking-wider", RARITY_TEXT_CLASS[item.rarity])}>
                {RARITY_LABEL[item.rarity]}
              </span>
              <span className="text-[#c79a4b]/50">·</span>
              <span className="text-[#c8d2df]">{getSlotTag(item)}</span>
              {stockItem.innate && (
                <>
                  <span className="text-[#c79a4b]/50">·</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
                    <Zap className="size-3" /> Nội tại
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <ItemDescriptionPlaque description={item.description} />

        <ItemDetailPanel
          item={item}
          innate={stockItem.innate}
          rolledStats={stockItem.rolledStats}
          rolledStatMult={stockItem.rolledStatMult}
          rolledPrice={stockItem.rolledPrice}
          hideDescription
        />
      </div>
    </RpgLayerModal>
  )
}

function DigSite() {
  const gold = useGameSelector(s => s.gold)
  const inventory = useGameSelector(s => s.inventory)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const { digArtifact } = useGameActions()
  const { playSound } = useSound()
  const [digging, setDigging] = useState(false)
  const [digReveal, setDigReveal] = useState<RollResult[] | null>(null)
  const [ratesOpen, setRatesOpen] = useState(false)
  const maxDigRarity = getUnlockedSummonMaxRarity(clearedStage)
  const maxDigRank = rarityRank(maxDigRarity)
  const gatedDigRates = applyBannerGateToRates(DIG_RATES, maxDigRarity)

  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newItems: RollResult[] = inventory
      .filter(i => !prevUidsRef.current.has(i.uid))
      .flatMap(i => {
        const item = ITEMS_BY_ID[i.itemId]
        if (!item || item.kind !== "artifact") return []
        return Array.from({ length: i.quantity }, () => ({
          id: item.id,
          name: item.name,
          rarity: item.rarity,
          avatarSrc: resolveItemArtworkSrc(item),
        }))
      })
    setDigReveal(newItems.length > 0 ? newItems : [{ id: "nothing", name: "Không tìm thấy gì", rarity: "common" as const }])
  }, [inventory])

  const handleDig = (count: 1 | 10 | 100) => {
    prevUidsRef.current = new Set(inventory.map(i => i.uid))
    waitingRef.current = true
    setDigging(true)
    playSound("dig_pickaxe")
    setTimeout(() => {
      digArtifact(count)
      setDigging(false)
    }, count === 1 ? 900 : 400)
  }

  return (
    <>
      {digReveal && <RollRevealModal results={digReveal} mode="dig" onClose={() => setDigReveal(null)} />}

      {/* Layer 1: Full-frame Excavation Altar */}
      <div className="flex h-full min-h-0 flex-col justify-between gap-2.5 rounded-xl border border-[#c79a4b]/42 bg-[#121723] p-2.5 sm:p-3 overflow-hidden">
        <div
          className={cn(
            "relative flex-1 min-h-0 rounded-xl border border-[#c79a4b]/45 flex items-end justify-center p-4 overflow-hidden bg-[#151824]",
            digging && "dig-site-active",
          )}
        >
          <img decoding="async" loading="lazy"
            src={INDIE_ART.forgeVault}
            alt="Khu Khai Quật Cổ Vật"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none select-none"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0e121c]/95 via-[#121724]/45 to-transparent pointer-events-none" />
          <IndieCornerOrnaments tone="jade" />
          {digging && <div className="dig-site-dust" />}

          {/* Floating Rates button (Layer 2 trigger) */}
          <button
            type="button"
            onClick={() => {
              playSound("ui_click")
              setRatesOpen(true)
            }}
            className="rpg-plate absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-[#f5eedc] cursor-pointer"
          >
            <Info className="size-3.5 text-[#78d2a2]" />
            <span>Tỉ lệ khai quật</span>
          </button>

          <div className="text-center z-10 max-w-md">
            <Pickaxe
              className={cn(
                "size-10 sm:size-12 mx-auto text-[#e2b154]",
                digging && "dig-pickaxe-anim",
              )}
            />
            <p className="font-fantasy text-xl sm:text-2xl font-bold mt-1.5 text-[#f8f1e0] [text-shadow:0_2px_8px_rgba(0,0,0,0.85)]">
              {digging ? "Đang khai quật..." : "Khu Khai Quật Cổ Vật"}
            </p>
            <p className="mt-1 text-xs text-[#dfd6c3]/90 italic [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
              Đào sâu vào lòng đất để săn cổ vật truyền thuyết — bậc tối đa hiện tại: <span className={cn("font-bold not-italic", RARITY_TEXT_CLASS[maxDigRarity])}>{RARITY_LABEL[maxDigRarity]}</span>.
            </p>
          </div>
        </div>

        <div className="grid shrink-0 grid-cols-3 gap-2">
          {([1, 10, 100] as const).map((count) => (
            <Button
              key={count}
              size="lg"
              className={cn(
                "font-sans font-bold text-xs sm:text-sm h-10 sm:h-11 px-2",
                count === 100 ? "btn-gold rpg-cta-gold" : count === 10 ? "btn-emerald" : "btn-cyan"
              )}
              disabled={gold < DIG_COST_GOLD * count || digging}
              onClick={() => handleDig(count)}
            >
              <Coins className="size-3.5 sm:size-4 mr-1 shrink-0" />
              <span className="truncate">
                {count === 1 ? `Đào (${DIG_COST_GOLD})` : `×${count} (${(DIG_COST_GOLD * count).toLocaleString()})`}
              </span>
            </Button>
          ))}
        </div>
      </div>

      {/* Layer 2: Drop rates modal */}
      {ratesOpen && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-md"
          title="Tỉ lệ khai quật cổ vật"
          subtitle={`Bậc tối đa mở khóa: ${RARITY_LABEL[maxDigRarity]} (Ải ${clearedStage})`}
          icon={<Pickaxe className="size-4 text-[#e2b154]" />}
          onClose={() => setRatesOpen(false)}
        >
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-white/10 bg-[#141d2b]">
              <span className="text-[#aebacb]">Không có gì</span>
              <span className="font-mono font-bold text-[#e5edf5]">{(gatedDigRates.nothing * 100).toFixed(0)}%</span>
            </div>
            {RARITY_ORDER.map((r) => {
              const isLocked = rarityRank(r) > maxDigRank
              const unlockStage = r === "mythic" ? SUMMON_GATE_STAGE.mythic : SUMMON_GATE_STAGE.celestial
              return (
                <div
                  key={r}
                  className={cn(
                    "flex items-center justify-between px-3 py-2 rounded-lg border border-white/10 bg-[#141d2b]",
                    isLocked && "opacity-55",
                  )}
                >
                  <span className={cn("font-sans font-bold flex items-center gap-1.5", RARITY_TEXT_CLASS[r])}>
                    {RARITY_LABEL[r]}
                    {isLocked && (
                      <span className="text-[10px] font-semibold text-amber-300">
                        🔒 Ải {unlockStage}
                      </span>
                    )}
                  </span>
                  <span className="font-mono font-bold text-[#e5edf5]">
                    {isLocked ? "0.0%" : `${(gatedDigRates[r] * 100).toFixed(1)}%`}
                  </span>
                </div>
              )
            })}
          </div>
        </RpgLayerModal>
      )}
    </>
  )
}

// ============================================================
// Premium Shop — Cửa Hàng Huyền Bảo (2-layer)
// ============================================================
const PREMIUM_TIER_STYLES: Record<
  PremiumShopTier,
  { border: string; text: string; glow: string }
> = {
  1: { border: "border-[#e2b154]/60", text: "text-[#e2b154]", glow: "from-[#e2b154]/14 to-[#e8a87c]/10" },
  2: { border: "border-[#f08c6c]/60", text: "text-[#f08c6c]", glow: "from-[#f08c6c]/14 to-[#e2b154]/10" },
  3: { border: "border-[#7ab6e8]/60", text: "text-[#7ab6e8]", glow: "from-[#7ab6e8]/14 to-[#6ec89a]/10" },
  4: { border: "border-[#b58ce8]/60", text: "text-[#b58ce8]", glow: "from-[#b58ce8]/14 to-[#7ab6e8]/10" },
  5: { border: "border-[#e8a87c]/65", text: "text-[#e8a87c]", glow: "from-[#e8a87c]/18 to-[#e2b154]/10" },
}

function formatTierReq(minStage: number, minLevel: number, minTower: number) {
  const parts = [`Ải ${minStage}`, `Cấp ${minLevel}`]
  if (minTower > 0) parts.push(`Tháp ${minTower}`)
  return parts.join(" + ")
}

function PremiumShop() {
  const level = useGameSelector(s => s.level)
  const towerRecord = useGameSelector(s => s.towerRecord ?? 0)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const gold = useGameSelector(s => s.gold)
  const premiumShopStock = useGameSelector(s => s.premiumShopStock)
  const { buyPremiumShopItem } = useGameActions()
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [tiersModalOpen, setTiersModalOpen] = useState(false)

  const tier = getPremiumTier(level, towerRecord, clearedStage)

  const renderTiersList = () => (
    <div className="space-y-2 text-sm">
      {PREMIUM_SHOP_TIERS.map((def) => {
        const met =
          clearedStage >= def.minStage &&
          level >= def.minLevel &&
          towerRecord >= def.minTower
        return (
          <div
            key={def.tier}
            className={cn(
              "flex flex-col gap-1 px-3 py-2 rounded-lg border text-xs",
              met
                ? "border-[#6ec89a]/50 bg-[#6ec89a]/10 text-[#6ec89a]"
                : "border-white/12 bg-[#141d2b] text-[#aebacb]",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                {met ? "✅" : "🔒"} {def.label} — {formatTierReq(def.minStage, def.minLevel, def.minTower)}
              </span>
              <span className={cn("font-mono text-[10.5px] shrink-0", met ? "text-[#6ec89a]" : "text-[#8fa0b3]")}>
                {met
                  ? "Đạt"
                  : `Ải ${Math.min(clearedStage, def.minStage)}/${def.minStage} · Lv ${Math.min(level, def.minLevel)}/${def.minLevel}${def.minTower > 0 ? ` · Tháp ${Math.min(towerRecord, def.minTower)}/${def.minTower}` : ""}`}
              </span>
            </div>
            <span className="text-[#9eb0c3] italic">{def.summary}</span>
          </div>
        )
      })}
    </div>
  )

  if (tier === null) {
    return (
      <>
        <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 rounded-xl border border-[#c79a4b]/35 bg-[#101824]/86 p-4 text-center">
          <div className="size-16 rounded-2xl bg-gradient-to-br from-[#e2b154]/20 via-[#2a212e]/60 to-[#141724] border-2 border-[#c79a4b]/50 shadow-[0_0_24px_rgba(226,177,84,0.28)] flex items-center justify-center orb-float">
            <Lock className="size-7 text-[#e2b154]" />
          </div>
          <div className="space-y-1 max-w-md">
            <h3 className="font-fantasy text-xl font-bold text-[#f4ecd8]">Cửa Hàng Huyền Bảo</h3>
            <p className="text-xs sm:text-sm text-[#c7cfda]">
              Kho báu tối thượng từ Huyền Thoại đến Nguyên Thủy. Mở khóa khi đạt{" "}
              <span className="font-bold text-[#f4d27d]">
                {formatTierReq(PREMIUM_SHOP_TIERS[0].minStage, PREMIUM_SHOP_TIERS[0].minLevel, PREMIUM_SHOP_TIERS[0].minTower)}
              </span>.
            </p>
            <p className="font-mono text-[11px] text-[#9fb0c4]">
              Tiến độ hiện tại: Ải {clearedStage}/{PREMIUM_SHOP_TIERS[0].minStage} · Cấp {level}/{PREMIUM_SHOP_TIERS[0].minLevel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound("ui_click")
              setTiersModalOpen(true)
            }}
            className="rpg-plate flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#f8de7e] cursor-pointer"
          >
            <Layers className="size-3.5" />
            Xem điều kiện 5 bậc Huyền Bảo
          </button>
        </div>

        {tiersModalOpen && (
          <RpgLayerModal
            depth={1}
            maxWidth="max-w-lg"
            title="Điều kiện mở 5 bậc Huyền Bảo"
            subtitle="Hàng làm mới đồng bộ mỗi ngày game (10 phút)"
            icon={<Sparkles className="size-4 text-[#e2b154]" />}
            onClose={() => setTiersModalOpen(false)}
          >
            {renderTiersList()}
          </RpgLayerModal>
        )}
      </>
    )
  }

  const stock = premiumShopStock
  const tierDef = PREMIUM_SHOP_TIERS[tier - 1]
  const style = PREMIUM_TIER_STYLES[tier]
  const selectedStock = selectedIdx !== null && stock ? stock.items[selectedIdx] ?? null : null

  return (
    <div className={cn("flex h-full min-h-0 flex-col rounded-xl border-2 bg-[#101824]/86 overflow-hidden", style.border)}>
      <div className={cn("flex shrink-0 items-center justify-between gap-2 border-b border-white/12 bg-gradient-to-r px-3 py-2", style.glow)}>
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className={cn("size-4 shrink-0", style.text)} />
          <span className={cn("font-fantasy text-xs sm:text-sm font-bold truncate", style.text)}>
            Huyền Bảo · {tierDef.label}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline font-mono text-[10.5px] text-[#c8d2df] tabular-nums">
            N{currentDay} · {countdown}
          </span>
          <button
            type="button"
            onClick={() => {
              playSound("ui_click")
              setTiersModalOpen(true)
            }}
            className="rpg-plate flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold text-[#f5eedc] cursor-pointer"
          >
            <Layers className="size-3 text-[#e2b154]" />
            <span>5 Bậc</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
        {!stock ? (
          <div className="py-10 text-center text-muted-foreground text-sm">
            Đang đồng bộ kho hàng Huyền Bảo...
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-2.5">
            {stock.items.map((si, idx) => (
              <ShopItemTile
                key={`premium-${si.itemId}-${idx}`}
                stockItem={si}
                gold={gold}
                onInspect={() => {
                  playSound("ui_click")
                  setSelectedIdx(idx)
                }}
              />
            ))}
            {stock.items.length === 0 && (
              <p className="col-span-full text-center text-muted-foreground py-10 text-sm">
                Đã hết hàng hôm nay — tự động làm mới sau {countdown}.
              </p>
            )}
          </div>
        )}
      </div>

      {selectedStock && selectedIdx !== null && (
        <ShopItemDetailModal
          stockItem={selectedStock}
          gold={gold}
          onClose={() => setSelectedIdx(null)}
          onBuy={() => {
            playSound("buy")
            setTimeout(() => playSound("coin"), 85)
            buyPremiumShopItem(selectedIdx)
            if (selectedStock.stock - 1 <= 0) setSelectedIdx(null)
          }}
        />
      )}

      {tiersModalOpen && (
        <RpgLayerModal
          depth={1}
          maxWidth="max-w-lg"
          title="5 bậc Cửa Hàng Huyền Bảo"
          subtitle={`Đang mở: ${tierDef.label} · Ải ${clearedStage} · Cấp ${level} · Tháp ${towerRecord}`}
          icon={<Sparkles className="size-4 text-[#e2b154]" />}
          onClose={() => setTiersModalOpen(false)}
        >
          {renderTiersList()}
        </RpgLayerModal>
      )}
    </div>
  )
}

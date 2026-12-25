"use client"

import { useEffect } from "react"
import { ArrowLeft, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"

export interface RpgLayerModalProps {
  open?: boolean
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  onClose: () => void
  /** Stacking depth so nested layers (Layer 2 -> Layer 3 -> Layer 4) always sit cleanly on top */
  depth?: 1 | 2 | 3
  maxWidth?: string
  /** Fixed max height so modal stays framed inside viewport with zero outer scroll */
  heightClass?: string
  /** Optional back button label when drilling back to a previous layer */
  backLabel?: string
  /** Optional header right slot (e.g., Gold, Filter count, Reset button) */
  headerRight?: React.ReactNode
  /** Optional pinned footer slot (e.g., primary Mua / Xác nhận / Hoàn tất CTA) */
  footer?: React.ReactNode
  /** Allow inner scroll inside body only when list genuinely overflows */
  bodyScroll?: boolean
  className?: string
  bodyClassName?: string
  children: React.ReactNode
}

const DEPTH_Z: Record<1 | 2 | 3, string> = {
  1: "z-50",
  2: "z-[60]",
  3: "z-[70]",
}

const DEPTH_BACKDROP: Record<1 | 2 | 3, string> = {
  1: "rpg-layer-backdrop bg-[#080605]/84",
  2: "rpg-layer-backdrop bg-[#060504]/76",
  3: "rpg-layer-backdrop bg-[#040302]/70",
}

/**
 * Reusable stacked RPG overlay layer (Layer 2/3/4).
 * Always locks outer viewport, supports Esc to pop top layer, and keeps
 * painted brass-slate aesthetics without looking like a plain web dialog.
 */
export function RpgLayerModal({
  open = true,
  title,
  subtitle,
  icon,
  onClose,
  depth = 1,
  maxWidth = "max-w-4xl",
  heightClass = "max-h-[90dvh]",
  backLabel,
  headerRight,
  footer,
  bodyScroll = true,
  className,
  bodyClassName,
  children,
}: RpgLayerModalProps) {
  const { playSound } = useSound()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        playSound("ui_click")
        onClose()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose, playSound])

  if (!open) return null

  return (
    <div
      className={cn(
        "rpg-layer-backdrop fixed inset-0 flex items-center justify-center p-2 sm:p-4",
        DEPTH_Z[depth],
        DEPTH_BACKDROP[depth],
      )}
      onClick={() => {
        playSound("ui_click")
        onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "rpg-layer-panel relative flex w-full flex-col overflow-hidden rounded-xl border border-[#d8b46c]/45 shadow-[0_28px_80px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,244,209,0.2)]",
          maxWidth,
          heightClass,
          className,
        )}
      >
        {/* Top gilded hairline */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#f6d98f]/85 to-transparent"
        />

        {/* Locked header */}
        <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-[#e8cfa0]/22 bg-gradient-to-b from-[#1c2838]/95 to-[#141e2b]/95 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {backLabel && (
              <button
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  onClose()
                }}
                className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-[#e8cfa0]/30 bg-[#233245]/85 px-2 text-[11px] font-semibold text-[#f5eedc] hover:border-[#f4d27d]/70 hover:bg-[#2a3b52] cursor-pointer"
              >
                <ArrowLeft className="size-3.5 text-[#f4d27d]" />
                <span className="hidden sm:inline">{backLabel}</span>
              </button>
            )}
            {icon && <span className="shrink-0">{icon}</span>}
            <div className="min-w-0">
              <div className="font-fantasy text-sm font-bold leading-tight text-[#fbf3df] truncate sm:text-base">
                {title}
              </div>
              {subtitle && (
                <div className="text-[10.5px] leading-tight text-[#b9c6d6] truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              aria-label="Đóng"
              onClick={() => {
                playSound("ui_click")
                onClose()
              }}
              className="grid size-7 shrink-0 place-items-center rounded-md border border-[#e8cfa0]/28 bg-[#202e40]/85 text-[#ebe3d0] transition-colors hover:border-[#f4d27d]/70 hover:bg-[#2a3b52] hover:text-white cursor-pointer sm:size-8"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className={cn(
            "relative z-10 flex-1 min-h-0",
            bodyScroll ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden flex flex-col",
            bodyClassName ?? "p-3 sm:p-4",
          )}
        >
          {children}
        </div>

        {/* Optional pinned footer */}
        {footer && (
          <div className="relative z-10 flex shrink-0 items-center justify-end gap-2 border-t border-[#e8cfa0]/20 bg-[#101824]/95 px-3 py-2 sm:px-4 sm:py-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

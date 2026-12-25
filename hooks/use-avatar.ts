"use client"

import { useMemo } from "react"
import { getAvatar, svgToDataUrl, type AvatarRequest } from "@/lib/game/avatar/avatar-cache"
import { resolveHeroSpriteSrc } from "@/lib/game/avatar/resolve-avatar"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import type { Role } from "@/lib/game/types"

/**
 * Hook that returns an img src for a unit's full-body Octopath pixel sprite
 * (falling back to template avatarUrl / legacy cache only for unknown non-hero IDs).
 */
export function useAvatar(req: AvatarRequest | null): string | null {
  return useMemo(() => {
    if (!req) return null
    const tpl = HEROES_BY_ID[req.templateId]
    if (tpl) return resolveHeroSpriteSrc(tpl.id, tpl.role)
    if (req.templateId.startsWith("h_")) return resolveHeroSpriteSrc(req.templateId, req.role as Role | undefined)
    const svg = getAvatar(req)
    return svg ? svgToDataUrl(svg) : null
  }, [req?.templateId, req?.role, req?.isEnemy]) // eslint-disable-line react-hooks/exhaustive-deps
}

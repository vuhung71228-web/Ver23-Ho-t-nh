import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { getAvatar, svgToDataUrl } from "@/lib/game/avatar/avatar-cache"
import type { Role } from "@/lib/game/types"

/**
 * 28 bespoke full-body Octopath HD-2D chunky retro pixel art sprites
 * stored as trimmed lossless transparent WebPs under /public/sprites/heroes/.
 */
export const BESPOKE_PIXEL_SPRITES = new Set<string>([
  "h_borin",
  "h_lyrra",
  "h_grom",
  "h_mirelle",
  "h_otto",
  "h_zara",
  "h_thalas",
  "h_ravi",
  "h_ember",
  "h_priestess",
  "h_kael",
  "h_nyx",
  "h_ozric",
  "h_vex",
  "h_morgath",
  "h_seraphine",
  "h_drakthar",
  "h_velka",
  "h_silvanir",
  "h_kazumi",
  "h_zerathus",
  "h_orin",
  "h_xara",
  "h_tianlong",
  "h_aurion",
  "h_morwen",
  "h_aetherion",
  "h_yggdra",
])

const ROLE_SPRITE_POOL: Record<Role, string[]> = {
  warrior:  ["h_kael", "h_borin", "h_grom", "h_ravi", "h_drakthar", "h_orin", "h_aetherion"],
  tank:     ["h_otto", "h_morgath", "h_tianlong", "h_yggdra"],
  mage:     ["h_mirelle", "h_thalas", "h_ozric", "h_velka", "h_zerathus"],
  marksman: ["h_lyrra", "h_ember", "h_vex", "h_silvanir"],
  assassin: ["h_zara", "h_nyx", "h_kazumi", "h_xara", "h_morwen"],
  support:  ["h_priestess", "h_seraphine", "h_aurion"],
}

function stableHash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** True when a hero templateId has its own unique hand-cut pixel sprite. */
export function isBespokePixelSprite(templateId: string): boolean {
  return BESPOKE_PIXEL_SPRITES.has(templateId)
}

/** True when an image src points to one of the full-body transparent pixel sprites. */
export function isPixelSpriteSrc(src: string | null | undefined): boolean {
  return Boolean(src && src.startsWith("/sprites/heroes/"))
}

/**
 * Resolves a full-body transparent Octopath pixel art sprite for any hero.
 * Bespoke heroes return their exact sprite; remaining expansion heroes map
 * deterministically to a role-matched pixel sprite so no hero falls back to
 * an old framed white icon emblem.
 */
export function resolveHeroSpriteSrc(templateId: string, role?: Role): string {
  if (BESPOKE_PIXEL_SPRITES.has(templateId)) {
    return `/sprites/heroes/${templateId}.webp`
  }
  const tpl = HEROES_BY_ID[templateId]
  const resolvedRole: Role = role ?? tpl?.role ?? "warrior"
  const pool = ROLE_SPRITE_POOL[resolvedRole] ?? ROLE_SPRITE_POOL.warrior
  const pick = pool[stableHash(templateId) % pool.length]
  return `/sprites/heroes/${pick}.webp`
}

/**
 * Synchronously resolves an image src for a hero templateId.
 * Priority: full-body Octopath pixel sprite -> template.avatarUrl -> legacy SVG cache.
 */
export function resolveHeroAvatarSrc(templateId: string, isEnemy = false): string | null {
  const tpl = HEROES_BY_ID[templateId]
  if (tpl) return resolveHeroSpriteSrc(tpl.id, tpl.role)
  if (BESPOKE_PIXEL_SPRITES.has(templateId)) return `/sprites/heroes/${templateId}.webp`
  if (!tpl) return null
  const svg = getAvatar({
    templateId,
    name: templateId,
    role: "warrior",
    rarity: "common",
    origins: ["human"],
    flavor: "",
    isEnemy,
  })
  return svg ? svgToDataUrl(svg) : null
}

/**
 * Returns optimal Tailwind object-fit / pixel-rendering classes for hero sprites
 * and legacy avatar slots.
 */
export function getHeroAvatarImgClass(templateId?: string, extra?: string): string {
  const base =
    templateId && HEROES_BY_ID[templateId]
      ? "size-full object-contain object-bottom pixel-sprite"
      : templateId === "h_florenwalker"
        ? "size-full object-cover object-[50%_18%]"
        : "size-full object-contain object-bottom pixel-sprite"
  return extra ? `${base} ${extra}` : base
}

/**
 * Returns true when an avatar asset is a monochrome line-art emblem baked on a
 * pure white background (SVG data URLs or /avatars/cache/*.webp excluding full-color cutouts).
 */
export function isEmblemAvatarSrc(src: string | null | undefined, templateId?: string): boolean {
  if (!src || isPixelSpriteSrc(src)) return false
  if (src.startsWith("data:image/svg+xml")) return true
  if (src.startsWith("/avatars/cache/") && templateId !== "h_florenwalker") return true
  return false
}

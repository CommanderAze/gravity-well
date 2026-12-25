import React, { useMemo, useState } from 'react'
import { useEditorStore } from '../store/useEditorStore'
import { BODY_TYPES } from '../utils/bodyRegistry'
import { InfoTip } from './InfoTip'
import type { BodyCategory, SymmetryMode } from '../types/scenario'

const CATEGORIES: { id: BodyCategory; label: string }[] = [
  { id: 'star', label: 'STARS' },
  { id: 'planet', label: 'PLANETS' },
  { id: 'moon', label: 'MOONS' },
  { id: 'asteroid', label: 'ASTEROIDS' },
  { id: 'special', label: 'SPECIAL' },
]

const SYMMETRY_OPTIONS: { id: SymmetryMode; label: string; tip: string }[] = [
  { id: 'none', label: 'OFF', tip: 'Place single gravity well only (no automatic mirroring)' },
  { id: 'rotational-2', label: '2-WAY', tip: 'Auto-mirror every placed body 180° across origin (ideal for 1v1)' },
  { id: 'rotational-3', label: '3-WAY', tip: 'Auto-place 3 copies at 120° intervals around origin (ideal for 3P FFA)' },
  { id: 'rotational-4', label: '4-WAY', tip: 'Auto-place 4 copies at 90° intervals around origin (ideal for 2v2 / 4P)' },
  { id: 'rotational-6', label: '6-WAY', tip: 'Auto-place 6 copies at 60° intervals around origin (ideal for 3v3 / 6P)' },
  { id: 'mirror-x', label: 'MIR-X', tip: 'Auto-mirror left ↔ right across the vertical center axis (X=0)' },
  { id: 'mirror-y', label: 'MIR-Y', tip: 'Auto-mirror top ↕ bottom across the horizontal center axis (Y=0)' },
]

export const BottomPaletteDeck: React.FC = () => {
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState<BodyCategory | 'all'>('all')

  const tool = useEditorStore((s) => s.tool)
  const placingFillingName = useEditorStore((s) => s.placingFillingName)
  const setPlacingFillingName = useEditorStore((s) => s.setPlacingFillingName)
  const symmetry = useEditorStore((s) => s.symmetry)
  const setSymmetry = useEditorStore((s) => s.setSymmetry)
  const assets = useEditorStore((s) => s.assets)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const combined = [...assets.customBodyTypes, ...BODY_TYPES]
    return combined.filter((b) => {
      if (activeCategory !== 'all' && b.category !== activeCategory) return false
      if (!q) return true
      return (
        b.label.toLowerCase().includes(q) ||
        b.fillingName.toLowerCase().includes(q) ||
        (b.sourceMod?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [search, activeCategory, assets.customBodyTypes])

  return (
    <section
      data-tour="palette"
      className="h-44 shrink-0 bg-black border-t border-[#5bc8f5]/45 px-2.5 py-2 flex gap-3 select-none overflow-hidden"
    >
      {/* Left Column: symmetry axis pills + search filter */}
      <div className="w-60 shrink-0 flex flex-col justify-between pr-3 border-r border-[#5bc8f5]/35">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 font-atlantis text-[10px] font-bold uppercase tracking-[0.16em] text-[#59c8f4]">
              <span className="atl-pip-gold" />
              MACRO // SYMMETRY
            </div>
            <InfoTip text="Automatically mirrors every new planet or star you place around the map center (0, 0). Great for balanced multiplayer sectors." />
          </div>

          <div className="text-[9px] font-atlantis uppercase tracking-[0.18em] text-[#c4be54] mb-1.5">
            ::PLACEMENT AXIS
          </div>
          <div className="grid grid-cols-4 gap-1">
            {SYMMETRY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.tip}
                onClick={() => setSymmetry(opt.id)}
                className={`px-1.5 py-1 font-atlantis text-[9px] font-bold tracking-wider cursor-pointer ${
                  symmetry === opt.id ? 'atl-capsule' : 'atl-capsule-dim'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="FILTER SUBSET..."
            title="Search gravity wells by planet name, category, or mod name"
            className="w-full atl-input px-2.5 py-1 text-[11px] font-atlantis tracking-wider placeholder:text-[#4fa5cc]/50"
          />
          <div className="flex items-center justify-between font-atlantis text-[8.5px] uppercase tracking-[0.14em] text-[#59c8f4]/80">
            <span>{assets.found ? `DB: ${assets.loadedIconCount} ICONS` : 'OFFLINE'}</span>
            <span className="text-[#c4be54]" title="Hold Shift while clicking the map to stamp multiple planets in a row">
              SHIFT = MULTI
            </span>
          </div>
        </div>
      </div>

      {/* Right Main Area: Dynamic SUBSET // <CATEGORY> Title + Clean Pure-Black Gravity Wells Matrix */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#5bc8f5]/30">
          <div className="flex items-center gap-2 font-atlantis text-[10px] font-bold uppercase tracking-[0.16em] text-[#59c8f4]">
            <span className="atl-pip-gold" />
            SUBSET // {activeCategory === 'all' ? 'ALL' : CATEGORIES.find((c) => c.id === activeCategory)?.label} ({filtered.length})
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              title="Show all gravity well types (stars, planets, moons, asteroids, specials, and mod wells)"
              onClick={() => setActiveCategory('all')}
              className={`px-2.5 py-0.5 font-atlantis text-[9px] font-bold tracking-[0.14em] uppercase cursor-pointer ${
                activeCategory === 'all' ? 'atl-capsule' : 'atl-capsule-dim'
              }`}
            >
              ALL
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                title={`Filter gravity well palette to ${c.label.toLowerCase()} only`}
                onClick={() => setActiveCategory(c.id)}
                className={`px-2.5 py-0.5 font-atlantis text-[9px] font-bold tracking-[0.14em] uppercase cursor-pointer ${
                  activeCategory === c.id ? 'atl-capsule' : 'atl-capsule-dim'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pure-Black Recessed Atlantis Cells Grid — roomy columns so names never truncate */}
        <div className="flex-1 overflow-y-auto grid grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-1.5 content-start pr-1">
          {filtered.map((body) => {
            const isActive = tool === 'place' && placingFillingName === body.fillingName
            const iconSrc = assets.icons[body.fillingName]
            return (
              <button
                key={body.fillingName}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-gravitywell-filling', body.fillingName)
                  e.dataTransfer.effectAllowed = 'copy'
                }}
                onClick={() => setPlacingFillingName(body.fillingName)}
                title={`${body.label} (${body.category}) — Drag onto map or click to place`}
                className={`flex items-center gap-2 px-2 py-1 text-left cursor-grab active:cursor-grabbing min-w-0 ${
                  isActive ? 'atl-key-active' : 'atl-key'
                }`}
              >
                {iconSrc ? (
                  <img
                    src={iconSrc}
                    alt=""
                    className="w-6 h-6 object-contain shrink-0 rounded-full bg-black border border-[#6cd6ff]/50 p-0.5"
                  />
                ) : (
                  <span
                    className="w-5 h-5 rounded-full shrink-0 border border-[#6cd6ff]/60"
                    style={{
                      background: `radial-gradient(circle at 35% 35%, #fff, ${body.color} 55%, #000)`,
                    }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold tracking-wide truncate leading-tight text-[#e8faff]">
                    {body.label}
                  </div>
                  <div className="text-[8.5px] font-atlantis uppercase tracking-wider text-[#c4be54] truncate">
                    {body.sourceMod ? body.sourceMod : body.category}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

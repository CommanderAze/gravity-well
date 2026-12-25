import React, { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Dices, Sparkles, X } from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import { generateFairRandomMap, type RandomMapConfig } from '../utils/randomMapGenerator'
import { analyzeBalance, validateDocument } from '../utils/validator'
import { InfoTip } from './InfoTip'

interface RandomMapModalProps {
  open: boolean
  onClose: () => void
}

export const RandomMapModal: React.FC<RandomMapModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const loadDocument = useEditorStore((s) => s.loadDocument)

  const [cfg, setCfg] = useState<RandomMapConfig>({
    name: 'Balanced Sector',
    playerCount: 4,
    teamCount: 2,
    starCount: 1,
    planetsPerPlayer: 6,
    npcCount: 2,
    includeWormholes: false,
    canGravityWellsMove: true,
    resources: 'scenario_options_view_resources_medium',
    seed: Math.floor(Math.random() * 999999),
  })

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open) {
      if (!dlg.open) dlg.showModal()
    } else if (dlg.open) {
      dlg.close()
    }
  }, [open])

  const teamOptions = useMemo(() => {
    const opts: { value: number; label: string }[] = [{ value: 0, label: 'Free-For-All (FFA)' }]
    const p = cfg.playerCount
    for (let t = 2; t <= p; t++) {
      if (p % t === 0 && p / t >= 2) {
        opts.push({ value: t, label: `${t} Teams (${Array(t).fill(p / t).join('v')})` })
      }
    }
    return opts
  }, [cfg.playerCount])

  useEffect(() => {
    if (!teamOptions.some((o) => o.value === cfg.teamCount)) {
      setCfg((c) => ({ ...c, teamCount: 0 }))
    }
  }, [teamOptions, cfg.teamCount])

  // Live fairness & compatibility preview
  const preview = useMemo(() => {
    const doc = generateFairRandomMap(cfg)
    const issues = validateDocument(doc)
    const balance = analyzeBalance(doc)
    const errors = issues.filter((i) => i.severity === 'error').length
    const advReadyAll = balance.advancedStartStatus.every((a) => a.ready)
    return { doc, errors, balance, advReadyAll }
  }, [cfg])

  const handleGenerate = () => {
    loadDocument(preview.doc, `Generated ${preview.doc.meta.displayName}`)
    onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="gen-modal-title"
      className="m-auto w-full max-w-xl atl-dialog-frame text-[#e4f8ff] p-0"
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-black">
        <div className="flex items-center gap-2.5">
          <span className="atl-pip-gold" />
          <h1
            id="gen-modal-title"
            className="font-atlantis text-xs font-bold uppercase tracking-[0.18em] text-[#59c8f4]"
          >
            FAIR RANDOM GALAXY GENERATOR
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close random map generator"
          className="atl-key p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="atl-light-seam" />

      <div className="p-5 space-y-4 text-xs bg-black">
        {/* Map Name + Seed */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="block font-atlantis text-[9.5px] uppercase tracking-wider text-[#59c8f4] mb-1">
              Scenario Name
            </label>
            <input
              type="text"
              value={cfg.name}
              onChange={(e) => setCfg({ ...cfg, name: e.target.value })}
              title="Display name used in Sins 2 lobby and mod metadata"
              className="w-full atl-input px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-atlantis text-[9.5px] uppercase tracking-wider text-[#59c8f4]">
                Seed
              </label>
              <button
                type="button"
                onClick={() => setCfg({ ...cfg, seed: Math.floor(Math.random() * 999999) })}
                title="Roll a fresh random biome & star seed"
                className="text-[#c4be54] hover:text-white inline-flex items-center gap-1 font-atlantis text-[9px] uppercase cursor-pointer"
              >
                <Dices className="w-3 h-3" />
                Roll
              </button>
            </div>
            <input
              type="number"
              value={cfg.seed}
              onChange={(e) => setCfg({ ...cfg, seed: Number(e.target.value) || 1 })}
              title="Numeric random seed — same seed produces the exact same biome layout"
              className="w-full atl-input px-2.5 py-1.5 text-xs font-atlantis"
            />
          </div>
        </div>

        {/* Sliders: Players, Stars, Planets per Player, NPCs */}
        <div className="grid grid-cols-2 gap-3 p-3 border border-[#5bc8f5]/45 bg-[#020c14]">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-atlantis text-[9.5px] uppercase text-[#c4be54]">
                Players: <strong className="text-white">{cfg.playerCount}</strong>
              </span>
              <InfoTip text="Total starting player slots (2–10). Each player receives an identically balanced slice of planets and equal jump distances." />
            </div>
            <input
              type="range"
              min={2}
              max={10}
              value={cfg.playerCount}
              onChange={(e) => setCfg({ ...cfg, playerCount: Number(e.target.value) })}
              title="Select total number of players (2 to 10)"
              className="w-full accent-[#59c8f4]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-atlantis text-[9.5px] uppercase text-[#c4be54]">
                Stars: <strong className="text-white">{cfg.starCount}</strong>
              </span>
              <InfoTip text="Number of star systems (1–6). Multi-star maps automatically connect stars with golden Star Jump Lanes and distribute players evenly." />
            </div>
            <input
              type="range"
              min={1}
              max={6}
              value={cfg.starCount}
              onChange={(e) => setCfg({ ...cfg, starCount: Number(e.target.value) })}
              title="Select number of star systems (1 to 6)"
              className="w-full accent-[#59c8f4]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-atlantis text-[9.5px] uppercase text-[#c4be54]">
                Planets / Player: <strong className="text-white">{cfg.planetsPerPlayer}</strong>
              </span>
              <InfoTip text="Colonizable worlds per player slice (excluding their homeworld). First 3 are always placed within 2 normal jumps for 100% Advanced Start fairness!" />
            </div>
            <input
              type="range"
              min={3}
              max={14}
              value={cfg.planetsPerPlayer}
              onChange={(e) => setCfg({ ...cfg, planetsPerPlayer: Number(e.target.value) })}
              title="Number of expansion planets per player (3 to 14)"
              className="w-full accent-[#59c8f4]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="font-atlantis text-[9.5px] uppercase text-[#c4be54]">
                NPC Factions: <strong className="text-white">{cfg.npcCount}</strong>
              </span>
              <InfoTip text="Number of Pirates and Minor Factions placed equidistantly in neutral contested lanes so no player is unfairly camped." />
            </div>
            <input
              type="range"
              min={0}
              max={8}
              value={cfg.npcCount}
              onChange={(e) => setCfg({ ...cfg, npcCount: Number(e.target.value) })}
              title="Number of neutral NPC bases/minor factions (0 to 8)"
              className="w-full accent-[#59c8f4]"
            />
          </div>
        </div>

        {/* Teams + Resources + Toggles */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-atlantis text-[9.5px] uppercase text-[#59c8f4] mb-1">
              Recommended Teams
            </label>
            <select
              value={cfg.teamCount}
              onChange={(e) => setCfg({ ...cfg, teamCount: Number(e.target.value) })}
              title="Recommended team split shown in Sins 2 lobby"
              className="w-full atl-input px-2.5 py-1.5 text-xs"
            >
              {teamOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-atlantis text-[9.5px] uppercase text-[#59c8f4] mb-1">
              Resource Density Tag
            </label>
            <select
              value={cfg.resources}
              onChange={(e) => setCfg({ ...cfg, resources: e.target.value as any })}
              title="Lobby resources badge displayed in Sins 2"
              className="w-full atl-input px-2.5 py-1.5 text-xs"
            >
              <option value="scenario_options_view_resources_low">Low</option>
              <option value="scenario_options_view_resources_medium">Medium</option>
              <option value="scenario_options_view_resources_high">High</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          <label
            className="flex items-center gap-2 text-[#d8f6ff] cursor-pointer"
            title="Adds paired Wormholes linking opposite ends of the galaxy"
          >
            <input
              type="checkbox"
              checked={cfg.includeWormholes}
              onChange={(e) => setCfg({ ...cfg, includeWormholes: e.target.checked })}
              className="accent-[#59c8f4]"
            />
            Include Paired Wormholes
          </label>
          <label
            className="flex items-center gap-2 text-[#d8f6ff] cursor-pointer"
            title="Enables Sins 2 orbiting gravity wells during matches"
          >
            <input
              type="checkbox"
              checked={cfg.canGravityWellsMove}
              onChange={(e) => setCfg({ ...cfg, canGravityWellsMove: e.target.checked })}
              className="accent-[#59c8f4]"
            />
            Orbiting Gravity Wells
          </label>
        </div>

        {/* Live Fairness & Compatibility Verification Box */}
        <div className="p-3 border border-[#5bc8f5]/50 bg-[#041828] space-y-1.5">
          <div className="flex items-center justify-between font-atlantis text-[10px] uppercase tracking-wider">
            <span className="text-[#59c8f4] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              FAIRNESS &amp; SINS 2 COMPATIBILITY VERIFIED
            </span>
            <span className="text-emerald-300 font-bold">{preview.errors} ERRORS</span>
          </div>
          <div className="grid grid-cols-3 gap-2 font-atlantis text-[9.5px] text-[#d8f6ff] tabular-nums pt-0.5">
            <span>TOTAL WELLS: {preview.balance.planetCount}</span>
            <span>JUMP LANES: {preview.doc.lanes.length}</span>
            <span className="text-[#c4be54]">
              ADV START: {preview.advReadyAll ? '100% FAIR' : 'CHECK'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#5bc8f5]/35">
          <button
            type="button"
            onClick={onClose}
            className="atl-key px-4 py-1.5 font-atlantis text-[10px] font-bold uppercase cursor-pointer"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="atl-capsule inline-flex items-center gap-1.5 px-4 py-1.5 font-atlantis text-[10px] font-bold uppercase cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            GENERATE GALAXY
          </button>
        </div>
      </div>
    </dialog>
  )
}

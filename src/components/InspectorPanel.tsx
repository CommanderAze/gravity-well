import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Crosshair,
  Radar,
  Scale,
  Settings2,
  ShieldAlert,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import {
  ARTIFACT_OPTIONS,
  BODY_TYPES,
  getBodyDef,
  isStarNode,
  PLAYER_COLORS,
} from '../utils/bodyRegistry'
import { analyzeBalance, validateDocument } from '../utils/validator'
import { getParentOrbitColorMap } from '../utils/mapRenderer'
import { InfoTip } from './InfoTip'
import type { NpcFillingType } from '../types/scenario'

interface InspectorPanelProps {
  onFocusNode: (nodeId: number) => void
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({ onFocusNode }) => {
  const [tab, setTab] = useState<'node' | 'scenario' | 'checks'>('node')

  const doc = useEditorStore((s) => s.doc)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const updateNode = useEditorStore((s) => s.updateNode)
  const deleteNode = useEditorStore((s) => s.deleteNode)
  const duplicateSelectedNode = useEditorStore((s) => s.duplicateSelectedNode)
  const startPickParent = useEditorStore((s) => s.startPickParent)
  const pickingParentForNodeId = useEditorStore((s) => s.pickingParentForNodeId)
  const updateMeta = useEditorStore((s) => s.updateMeta)
  const assets = useEditorStore((s) => s.assets)

  const selectedNode = useMemo(
    () => doc.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [doc.nodes, selectedNodeId]
  )

  // Eligible parent nodes (any Star or Planet that is not the node itself or a descendant — prevents cycles!)
  const validParents = useMemo(() => {
    if (!selectedNode) return []
    const descendants = new Set<number>([selectedNode.id])
    let added = true
    while (added) {
      added = false
      for (const n of doc.nodes) {
        if (n.parent_id !== null && descendants.has(n.parent_id) && !descendants.has(n.id)) {
          descendants.add(n.id)
          added = true
        }
      }
    }
    return doc.nodes
      .filter((n) => !descendants.has(n.id))
      .sort((a, b) => {
        const sa = isStarNode(a.filling_name) ? 0 : 1
        const sb = isStarNode(b.filling_name) ? 0 : 1
        return sa - sb || a.id - b.id
      })
  }, [doc.nodes, selectedNode])
  const allBodyTypes = useMemo(
    () => [...assets.customBodyTypes, ...BODY_TYPES],
    [assets.customBodyTypes]
  )
  const allArtifacts = useMemo(
    () => [...assets.customArtifacts, ...ARTIFACT_OPTIONS],
    [assets.customArtifacts]
  )

  const issues = useMemo(() => validateDocument(doc), [doc])
  const balance = useMemo(() => analyzeBalance(doc), [doc])
  const parentOrbitColors = useMemo(() => getParentOrbitColorMap(doc.nodes), [doc.nodes])

  const errorCount = issues.filter((i) => i.severity === 'error').length
  const warnCount = issues.filter((i) => i.severity === 'warning').length

  const teamOptions = useMemo(() => {
    const opts: { value: number; label: string }[] = [{ value: 0, label: 'Free-For-All (FFA)' }]
    const p = doc.meta.playerCount
    for (let t = 2; t <= p; t++) {
      if (p % t === 0 && p / t >= 2) {
        opts.push({ value: t, label: `${t} Teams (${Array(t).fill(p / t).join('v')})` })
      }
    }
    return opts
  }, [doc.meta.playerCount])

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateMeta({ logoDataUrl: reader.result })
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <aside
      data-tour="inspector"
      className="w-80 shrink-0 bg-black border-l-2 border-[#5bc8f5] flex flex-col h-full p-2 gap-2"
    >
      {/* Right Column Top Matrix Keys */}
      <div className="space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => setTab('node')}
          title="Inspect and edit the currently selected star, planet, moon, asteroid, or fixture"
          className={`w-full px-3 py-1.5 font-atlantis text-[10px] font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer ${
            tab === 'node' ? 'atl-key-active' : 'atl-key'
          }`}
        >
          <span className="atl-pip-gold" />
          NODE DETAILS
        </button>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setTab('scenario')}
            title="Edit scenario display name, players, teams, skybox, orbiting toggle, author, and mod.io logo"
            className={`px-2 py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'scenario' ? 'atl-key-active' : 'atl-key'
            }`}
          >
            {tab === 'scenario' && <span className="atl-pip-gold" />}
            MAP CONFIG
          </button>
          <button
            type="button"
            onClick={() => setTab('checks')}
            title="Pre-export validation checks, Advanced Start fairness check, and jump-distance balance telemetry"
            className={`px-2 py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.1em] flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'checks' ? 'atl-key-active' : 'atl-key'
            }`}
          >
            {tab === 'checks' && <span className="atl-pip-gold" />}
            DIAGNOSTICS
            {(errorCount > 0 || warnCount > 0) && (
              <span className="px-1 bg-[#c4be54] text-black text-[9px] font-extrabold">
                {errorCount + warnCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Glowing thin divider */}
      <div className="atl-light-seam shrink-0" />

      {/* Tab Body on Pure Black */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-3.5 text-xs">
        {tab === 'node' && (
          <>
            {!selectedNode ? (
              <div className="text-center py-12 text-slate-500 space-y-2">
                <p>Select any star, planet, or gravity well on the canvas to customize all properties.</p>
              </div>
            ) : (
              (() => {
                const def = getBodyDef(selectedNode.filling_name)
                const isStar = def.category === 'star'
                const icon = assets.icons[selectedNode.filling_name]
                const ownershipMode =
                  typeof selectedNode.ownership?.player_index === 'number'
                    ? 'player'
                    : selectedNode.ownership?.npc_filling_name
                      ? 'npc'
                      : 'none'
                const activeNpcDef = selectedNode.ownership?.npc_filling_name
                  ? assets.npcs.find((n) => n.name === selectedNode.ownership?.npc_filling_name)
                  : undefined

                return (
                  <div className="space-y-3.5">
                    {/* Node Header (Atlantis telemetry card) */}
                    <div className="flex items-center gap-2.5 p-2 bg-black border border-[#6cd6ff]/70">
                      {icon ? (
                        <img
                          src={icon}
                          alt=""
                          className="w-10 h-10 object-contain rounded-full bg-black border border-[#5bc8f5]/50 shrink-0 p-0.5"
                        />
                      ) : (
                        <div
                          className="w-9 h-9 rounded-full shrink-0 border border-[#6cd6ff]/60"
                          style={{ background: def.color }}
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-atlantis text-xs font-bold text-white uppercase tracking-wider truncate">
                          {selectedNode.design_name || def.label}
                        </div>
                        <div className="font-atlantis text-[9px] text-[#59c8f4] uppercase tracking-wider truncate">
                          ID:{String(selectedNode.id).padStart(3, '0')} // {selectedNode.filling_name}
                        </div>
                      </div>
                    </div>

                    {/* Clone / Purge quick buttons */}
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={duplicateSelectedNode}
                        title="Duplicate Node (Ctrl+D)"
                        className="atl-key py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3 h-3 text-[#72e6ff]" />
                        CLONE
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNode(selectedNode.id)}
                        title="Delete Node (Del)"
                        className="atl-key py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 hover:border-rose-400 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3 text-rose-400" />
                        PURGE
                      </button>
                    </div>

                    {/* Design Name & Exact Coordinates */}
                    <div className="space-y-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Design Name (Optional Label)
                        </label>
                        <input
                          type="text"
                          value={selectedNode.design_name || ''}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              design_name: e.target.value || undefined,
                            })
                          }
                          placeholder="e.g. Choke Point Alpha"
                          title="Optional designer label shown on the map canvas and stored as design_name in galaxy_chart.json"
                          className="w-full atl-input px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Pos X</label>
                          <input
                            type="number"
                            value={Math.round(selectedNode.position[0])}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                position: [Number(e.target.value) || 0, selectedNode.position[1]],
                              })
                            }
                            title="Horizontal galaxy chart X coordinate (0 is map center)"
                            className="w-full atl-input px-2 py-1 text-xs font-atlantis"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Pos Y</label>
                          <input
                            type="number"
                            value={Math.round(selectedNode.position[1])}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                position: [selectedNode.position[0], Number(e.target.value) || 0],
                              })
                            }
                            title="Vertical galaxy chart Y coordinate (0 is map center)"
                            className="w-full atl-input px-2 py-1 text-xs font-atlantis"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-0.5">Rotation°</label>
                          <input
                            type="number"
                            value={Math.round(((selectedNode.rotation ?? 0) * 180) / Math.PI)}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                rotation: ((Number(e.target.value) || 0) * Math.PI) / 180,
                              })
                            }
                            title="Initial gravity well orientation angle in degrees"
                            className="w-full atl-input px-2 py-1 text-xs font-atlantis"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Body Type */}
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-400">
                        Gravity Well Filling ({allBodyTypes.length} available)
                      </label>
                      <select
                        value={selectedNode.filling_name}
                        onChange={(e) => updateNode(selectedNode.id, { filling_name: e.target.value })}
                        title="Choose the Sins 2 filling pool (star, planet biome, moon, asteroid, fixture, or loaded mod filling)"
                        className="w-full atl-input px-2.5 py-1.5 text-xs"
                      >
                        {!allBodyTypes.some((b) => b.fillingName === selectedNode.filling_name) && (
                          <option value={selectedNode.filling_name}>{selectedNode.filling_name}</option>
                        )}
                        {allBodyTypes.map((b) => (
                          <option key={b.fillingName} value={b.fillingName}>
                            {b.label} ({b.category}){b.sourceMod ? ` [${b.sourceMod}]` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Parent Node — unlocked for ALL nodes including satellite stars and moons orbiting planets! */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                          {selectedNode.parent_id !== null &&
                            parentOrbitColors.has(selectedNode.parent_id) && (
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: parentOrbitColors.get(selectedNode.parent_id),
                                }}
                              />
                            )}
                          Orbits Parent Node (Hierarchy)
                        </label>
                        <InfoTip text="Choose which Star or Planet this gravity well orbits. Each parent has its own orbit ring color on the canvas! Satellite Stars can orbit a central Star/Black Hole, and Moons/Asteroids can orbit a Planet." />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={selectedNode.parent_id ?? ''}
                          onChange={(e) =>
                            updateNode(selectedNode.id, {
                              parent_id: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          title="Assign which star or planet this gravity well orbits (or None to make it a root system center)"
                          className="flex-1 min-w-0 atl-input px-2.5 py-1.5 text-xs"
                        >
                          <option value="">None (Root System Center)</option>
                          {validParents.map((p) => {
                            const pDef = getBodyDef(p.filling_name)
                            return (
                              <option key={p.id} value={p.id}>
                                {isStarNode(p.filling_name) ? '★' : '●'} #{p.id} —{' '}
                                {p.design_name || pDef.label}
                              </option>
                            )
                          })}
                        </select>
                        <button
                          type="button"
                          onClick={() => startPickParent(selectedNode.id)}
                          title="Click Pick, then click any Star or Planet on the map to assign it as this node's parent"
                          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 font-atlantis text-[9.5px] font-bold uppercase cursor-pointer ${
                            pickingParentForNodeId === selectedNode.id
                              ? 'atl-key-active'
                              : 'atl-key'
                          }`}
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          Pick
                        </button>
                      </div>
                    </div>

                    {/* Ownership */}
                    {!isStar && (
                      <div className="space-y-2 p-2.5 bg-black border border-[#5bc8f5]/45">
                        <label className="flex items-center gap-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#c4be54]">
                          <span className="atl-pip-gold" />
                          OWNERSHIP SUBROUTINE
                        </label>
                        <div className="grid grid-cols-3 gap-1">
                          {(['none', 'player', 'npc'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              title={
                                mode === 'none'
                                  ? 'Neutral unowned gravity well (colonizable during the match)'
                                  : mode === 'player'
                                    ? 'Assign this planet as owned by a player slot at game start'
                                    : 'Assign this gravity well to an NPC faction (Pirates, Minor Factions, Guardians, or Mod NPCs)'
                              }
                              onClick={() => {
                                if (mode === 'none') updateNode(selectedNode.id, { ownership: undefined })
                                else if (mode === 'player')
                                  updateNode(selectedNode.id, {
                                    ownership: { player_index: 0 },
                                    has_artifact: false,
                                    artifact_name: undefined,
                                  })
                                else
                                  updateNode(selectedNode.id, {
                                    ownership: {
                                      npc_filling_name: assets.npcs[0]?.name || 'pirate',
                                      npc_filling_type: (assets.npcs[0]?.type ||
                                        'enemy_faction') as NpcFillingType,
                                    },
                                  })
                              }}
                              className={`rounded py-1 text-[11px] font-medium capitalize cursor-pointer ${
                                ownershipMode === mode
                                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                                  : 'bg-slate-950 text-slate-400 border border-slate-800'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>

                        {ownershipMode === 'player' && (
                          <div className="grid grid-cols-5 gap-1 pt-1">
                            {Array.from({ length: doc.meta.playerCount }).map((_, idx) => {
                              const active = selectedNode.ownership?.player_index === idx
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  title={`Assign this gravity well to Player ${idx + 1} at match start`}
                                  onClick={() =>
                                    updateNode(selectedNode.id, {
                                      ownership: { ...selectedNode.ownership, player_index: idx },
                                    })
                                  }
                                  className={`rounded py-1 text-[11px] font-bold cursor-pointer border ${
                                    active
                                      ? 'text-slate-950 border-white'
                                      : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600'
                                  }`}
                                  style={
                                    active
                                      ? { backgroundColor: PLAYER_COLORS[idx % PLAYER_COLORS.length] }
                                      : undefined
                                  }
                                >
                                  P{idx + 1}
                                </button>
                              )
                            })}
                          </div>
                        )}

                        {ownershipMode === 'npc' && (
                          <div className="space-y-2">
                            <select
                              value={selectedNode.ownership?.npc_filling_name || 'pirate'}
                              title="Select which NPC faction owns this gravity well at game start (includes vanilla & active mod NPCs)"
                              onChange={(e) => {
                                const found = assets.npcs.find((n) => n.name === e.target.value)
                                updateNode(selectedNode.id, {
                                  ownership: {
                                    ...selectedNode.ownership,
                                    npc_filling_name: e.target.value,
                                    npc_filling_type: (found?.type ||
                                      'enemy_faction') as NpcFillingType,
                                  },
                                })
                              }}
                              className="w-full atl-input px-2 py-1.5 text-xs"
                            >
                              {(assets.npcs.length > 0
                                ? assets.npcs
                                : [
                                    { name: 'pirate', label: 'Pirates', type: 'enemy_faction' },
                                    { name: 'militia', label: 'Militia', type: 'militia' },
                                    { name: 'guardian', label: 'Guardian', type: 'guardian' },
                                    {
                                      name: 'aluxian_resurgence',
                                      label: 'Aluxian Resurgence',
                                      type: 'enemy_faction',
                                    },
                                    {
                                      name: 'pranast_united',
                                      label: 'Pranast United',
                                      type: 'friendly_faction',
                                    },
                                  ]
                              ).map((npc: any) => (
                                <option key={npc.name} value={npc.name}>
                                  {npc.label} ({npc.type.replace('_', ' ')})
                                  {npc.sourceMod ? ` [${npc.sourceMod}]` : ''}
                                </option>
                              ))}
                            </select>

                            {/* Live NPC Ability Range Readout */}
                            {activeNpcDef?.ranges && (
                              <div className="rounded-md bg-slate-950/90 border border-slate-800 p-2 text-[11px] space-y-1">
                                <div className="flex items-center gap-1.5 font-semibold text-rose-300">
                                  <Radar className="w-3.5 h-3.5" />
                                  Live NPC Ability Ranges
                                </div>
                                {typeof activeNpcDef.ranges.rewardRange === 'number' && (
                                  <div className="flex justify-between text-slate-300">
                                    <span>Ability / Reward Range</span>
                                    <span className="font-mono text-cyan-300">
                                      {activeNpcDef.ranges.rewardRange} Wells
                                    </span>
                                  </div>
                                )}
                                {typeof activeNpcDef.ranges.fleetMaxJumps === 'number' && (
                                  <div className="flex justify-between text-slate-300">
                                    <span>Defense Fleet Leash</span>
                                    <span className="font-mono text-amber-300">
                                      {activeNpcDef.ranges.fleetMaxJumps} Jumps
                                    </span>
                                  </div>
                                )}
                                {activeNpcDef.ranges.raidTypes?.map((rt) => (
                                  <div key={rt.raidType} className="flex justify-between text-slate-300">
                                    <span className="capitalize">{rt.raidType.replace('_', ' ')} Raid</span>
                                    <span className="font-mono text-rose-300">
                                      {rt.maxJumpDistance} Jumps
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {ownershipMode !== 'none' && (
                          <label
                            title="When checked, the owner starts with secondary fixtures (extractors/asteroids) in this gravity well already claimed"
                            className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedNode.ownership?.are_secondary_fixtures_owned)}
                              onChange={(e) =>
                                updateNode(selectedNode.id, {
                                  ownership: {
                                    ...selectedNode.ownership,
                                    are_secondary_fixtures_owned: e.target.checked,
                                  },
                                })
                              }
                              className="accent-cyan-400"
                            />
                            Own Secondary Fixtures (Asteroids/Extractors)
                          </label>
                        )}
                      </div>
                    )}

                    {/* Orbital Mechanics (Full Schema — also enabled for satellite stars with a parent!) */}
                    {(!isStar || selectedNode.parent_id !== null) && (
                      <div className="space-y-2.5 p-2.5 bg-black border border-[#5bc8f5]/45">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#c4be54]">
                            <span className="atl-pip-gold" />
                            ORBITAL SUBROUTINES
                          </div>
                          <InfoTip text="Controls how fast and in which direction this body (or satellite star system) orbits its parent during a match. Set speed to 0 for a stationary well." />
                        </div>
                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>Orbit Speed Scalar</span>
                            <span className="text-cyan-300 font-mono">
                              {(selectedNode.orbit_speed_scalar ?? 0.35).toFixed(2)}x
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={2}
                            step={0.05}
                            value={selectedNode.orbit_speed_scalar ?? 0.35}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                orbit_speed_scalar: Number(e.target.value),
                              })
                            }
                            title="Controls how fast this gravity well orbits its parent (0 = stationary, 1.0 = normal speed, 2.0 = double speed)"
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>Retrograde Orbit Chance</span>
                            <span className="text-cyan-300 font-mono">
                              {Math.round((selectedNode.chance_of_retrograde_orbit ?? 0) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.1}
                            value={selectedNode.chance_of_retrograde_orbit ?? 0}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                chance_of_retrograde_orbit: Number(e.target.value),
                              })
                            }
                            title="Probability (0%–100%) that this body orbits counter-clockwise (reverse) instead of clockwise"
                            className="w-full accent-cyan-400"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <label
                            title="Locks this gravity well's orbital angular speed to match its parent so relative positions stay fixed"
                            className="flex items-center gap-2 text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedNode.sync_orbit_to_parent)}
                              onChange={(e) =>
                                updateNode(selectedNode.id, { sync_orbit_to_parent: e.target.checked })
                              }
                              className="accent-cyan-400"
                            />
                            Sync Orbit to Parent
                          </label>
                          <InfoTip text="Locks this gravity well's orbital angular speed to match its parent so relative positions stay fixed." />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            title="Prevents the Sins 2 engine from pushing this planet outward if its orbit ring passes close to another gravity well"
                            className="flex items-center gap-2 text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedNode.ignore_orbit_overlap_checks)}
                              onChange={(e) =>
                                updateNode(selectedNode.id, {
                                  ignore_orbit_overlap_checks: e.target.checked,
                                })
                              }
                              className="accent-cyan-400"
                            />
                            Ignore Orbit Overlap Checks
                          </label>
                          <InfoTip text="Prevents the Sins 2 engine from pushing this planet outward if its orbit ring passes close to another gravity well." />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <label
                            title="Forces this body to spin in the exact same clockwise or counter-clockwise direction as its parent"
                            className="flex items-center gap-2 text-slate-300 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(selectedNode.inherit_original_parent_orbit_direction)}
                              onChange={(e) =>
                                updateNode(selectedNode.id, {
                                  inherit_original_parent_orbit_direction: e.target.checked,
                                })
                              }
                              className="accent-cyan-400"
                            />
                            Inherit Parent Orbit Direction
                          </label>
                          <InfoTip text="Forces this body to spin in the exact same clockwise or counter-clockwise direction as its parent." />
                        </div>
                      </div>
                    )}

                    {/* Planet Bonuses, Loot & Artifacts */}
                    {!isStar && (
                      <div className="space-y-2.5 p-2.5 bg-black border border-[#5bc8f5]/45">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#c4be54]">
                            <span className="atl-pip-gold" />
                            BONUSES, LOOT &amp; ARTIFACTS
                          </div>
                          <InfoTip text="Planet Bonuses are permanent modifiers discovered upon surveying/colonizing. Derelict Loot & Artifacts spawn on unowned planets." />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>1st Planet Bonus Chance</span>
                            <span className="font-mono text-emerald-300">
                              {Math.round((selectedNode.chance_of_first_planet_bonus ?? 0.5) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={selectedNode.chance_of_first_planet_bonus ?? 0.5}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                chance_of_first_planet_bonus: Number(e.target.value),
                              })
                            }
                            title="Probability (0%–100%) that this planet spawns with a 1st discoverable planet bonus"
                            className="w-full accent-emerald-400"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                            <span>2nd Planet Bonus Chance</span>
                            <span className="font-mono text-emerald-300">
                              {Math.round((selectedNode.chance_of_second_planet_bonus ?? 0.25) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={selectedNode.chance_of_second_planet_bonus ?? 0.25}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                chance_of_second_planet_bonus: Number(e.target.value),
                              })
                            }
                            title="Probability (0%–100%) that this planet spawns with an additional 2nd planet bonus"
                            className="w-full accent-emerald-400"
                          />
                        </div>

                        {ownershipMode === 'none' && (
                          <>
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <div>
                                <label className="block text-[11px] text-slate-400 mb-1">
                                  Loot Chance
                                </label>
                                <select
                                  value={selectedNode.chance_of_loot ?? 0}
                                  title="Probability (0%–100%) that derelict salvage loot spawns in this unowned gravity well"
                                  onChange={(e) =>
                                    updateNode(selectedNode.id, {
                                      chance_of_loot: Number(e.target.value),
                                    })
                                  }
                                  className="w-full atl-input px-2 py-1 text-xs"
                                >
                                  {[0, 0.1, 0.25, 0.5, 0.75, 1].map((v) => (
                                    <option key={v} value={v}>
                                      {Math.round(v * 100)}%
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-400 mb-1">
                                  Loot Tier
                                </label>
                                <select
                                  value={selectedNode.loot_level ?? 0}
                                  title="Tier of derelict loot rewards if loot spawns here (0 = None, 1 = Small, 2 = Large, 3 = Epic)"
                                  onChange={(e) =>
                                    updateNode(selectedNode.id, {
                                      loot_level: Number(e.target.value),
                                    })
                                  }
                                  className="w-full atl-input px-2 py-1 text-xs"
                                >
                                  <option value={0}>None (0)</option>
                                  <option value={1}>Small (1)</option>
                                  <option value={2}>Large (2)</option>
                                  <option value={3}>Epic (3)</option>
                                </select>
                              </div>
                            </div>

                            <label
                              title="Guarantee that an empire-wide Artifact spawns on this planet when surveyed"
                              className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(selectedNode.has_artifact)}
                                onChange={(e) =>
                                  updateNode(selectedNode.id, {
                                    has_artifact: e.target.checked,
                                    artifact_name: e.target.checked
                                      ? selectedNode.artifact_name || allArtifacts[0].id
                                      : undefined,
                                  })
                                }
                                className="accent-amber-400"
                              />
                              Guarantee Artifact
                            </label>

                            {selectedNode.has_artifact && (
                              <select
                                value={selectedNode.artifact_name || allArtifacts[0].id}
                                title="Choose the exact Artifact entity that spawns on this planet"
                                onChange={(e) =>
                                  updateNode(selectedNode.id, { artifact_name: e.target.value })
                                }
                                className="w-full atl-input px-2 py-1.5 text-xs"
                              >
                                {allArtifacts.map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </>
                        )}

                        <div className="pt-1">
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-[11px] text-slate-400">
                              Primary Fixture Override (Exact Entity ID)
                            </label>
                            <InfoTip text="Optional: force a specific game or mod entity ID (e.g. terran_planet_0) instead of picking randomly from the filling pool." />
                          </div>
                          <input
                            type="text"
                            value={selectedNode.primary_fixture_override_name || ''}
                            onChange={(e) =>
                              updateNode(selectedNode.id, {
                                primary_fixture_override_name: e.target.value.trim() || undefined,
                              })
                            }
                            placeholder="Optional e.g. terran_planet_0"
                            title="Optional exact Sins 2 or mod entity ID (bypasses the random filling pool)"
                            className="w-full atl-input px-2 py-1 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })()
            )}
          </>
        )}

        {tab === 'scenario' && (
          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                In-Game Display Name *
              </label>
              <input
                type="text"
                value={doc.meta.displayName}
                onChange={(e) => updateMeta({ displayName: e.target.value })}
                title="Map title displayed in the Sins 2 game lobby and mod.io listing"
                className="w-full atl-input px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">File / Mod ID</label>
                <input
                  type="text"
                  value={doc.meta.scenarioSlug}
                  onChange={(e) => updateMeta({ scenarioSlug: e.target.value })}
                  title="Internal filename slug (lowercase letters, numbers, underscores) used for the .scenario file and mod folder"
                  className="w-full atl-input px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Version</label>
                <input
                  type="text"
                  value={doc.meta.displayVersion}
                  onChange={(e) => updateMeta({ displayVersion: e.target.value })}
                  title="Semantic version written to .mod_meta_data for mod.io releases (e.g. 1.0.0)"
                  className="w-full atl-input px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Author</label>
              <input
                type="text"
                value={doc.meta.author}
                onChange={(e) => updateMeta({ author: e.target.value })}
                placeholder="Your mod.io username"
                title="Creator name written into the mod metadata"
                className="w-full atl-input px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Description</label>
              <textarea
                rows={3}
                value={doc.meta.shortDescription}
                onChange={(e) => updateMeta({ shortDescription: e.target.value })}
                title="Summary shown in the Sins 2 scenario picker and mod manager"
                className="w-full atl-input px-2.5 py-1.5 text-xs resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Players (2–10)</label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={doc.meta.playerCount}
                  title="Total number of player homeworld slots required on this scenario (2 to 10)"
                  onChange={(e) =>
                    updateMeta({
                      playerCount: Math.max(2, Math.min(10, Number(e.target.value) || 2)),
                    })
                  }
                  className="w-full atl-input px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Recommended Teams
                </label>
                <select
                  value={doc.meta.teamCount}
                  title="Default team layout suggested in the Sins 2 match lobby (Free-For-All or even teams)"
                  onChange={(e) => updateMeta({ teamCount: Number(e.target.value) })}
                  className="w-full atl-input px-2.5 py-1.5 text-xs"
                >
                  {teamOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Skybox</label>
              <select
                value={doc.meta.skybox}
                title="3D space nebula background rendered in-game (includes skyboxes from active mods)"
                onChange={(e) => updateMeta({ skybox: e.target.value })}
                className="w-full atl-input px-2.5 py-1.5 text-xs"
              >
                {assets.skyboxes.map((sb) => (
                  <option key={sb} value={sb}>
                    {sb}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Resources Label</label>
              <select
                value={doc.meta.resources}
                title="Lobby browser tag describing overall map resource richness (Low, Medium, or High)"
                onChange={(e) => updateMeta({ resources: e.target.value as any })}
                className="w-full atl-input px-2.5 py-1.5 text-xs"
              >
                <option value="scenario_options_view_resources_low">Low</option>
                <option value="scenario_options_view_resources_medium">Medium</option>
                <option value="scenario_options_view_resources_high">High</option>
              </select>
            </div>

            <div className="space-y-2 pt-1">
              <label
                title="Enables Sins 2 real-time orbital planet motion during the match (players can still override in lobby)"
                className="flex items-center gap-2 text-slate-300 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={doc.meta.canGravityWellsMove}
                  onChange={(e) => updateMeta({ canGravityWellsMove: e.target.checked })}
                  className="accent-cyan-400"
                />
                Allow Orbiting Gravity Wells
              </label>
              <label
                title="Randomly shuffles which players spawn in which homeworld slots at match start"
                className="flex items-center gap-2 text-slate-300 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={doc.meta.arePlayerSlotsRandomized}
                  onChange={(e) => updateMeta({ arePlayerSlotsRandomized: e.target.checked })}
                  className="accent-cyan-400"
                />
                Randomize Player Start Positions
              </label>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <label className="block text-[11px] font-medium text-slate-400">
                Custom mod.io Logo (Optional)
              </label>
              <div className="flex items-center gap-2">
                <label
                  title="Upload a custom PNG/JPEG thumbnail to embed as logo.png in the exported mod.io package"
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-700 bg-slate-950/60 py-2 text-xs text-slate-300 hover:border-cyan-500/60 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {doc.meta.logoDataUrl ? 'Change Logo PNG' : 'Upload logo.png'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
                {doc.meta.logoDataUrl && (
                  <button
                    type="button"
                    title="Remove custom logo and revert to the auto-rendered star map thumbnail"
                    onClick={() => updateMeta({ logoDataUrl: null })}
                    className="rounded-md border border-slate-800 px-2.5 py-2 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'checks' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Pre-Export Validation
              </div>
              {issues.length === 0 ? (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>All checks passed! Ready for local test & mod.io upload.</span>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {issues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      title={issue.nodeId != null ? 'Click to center the camera on this gravity well' : issue.message}
                      onClick={() => issue.nodeId != null && onFocusNode(issue.nodeId)}
                      className={`w-full flex items-start gap-2 p-2.5 rounded-lg border text-left transition ${
                        issue.severity === 'error'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      } ${issue.nodeId != null ? 'cursor-pointer hover:brightness-110' : 'cursor-default'}`}
                    >
                      {issue.severity === 'error' ? (
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      )}
                      <span className="leading-snug">{issue.message}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-800/80">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Map Balance Telemetry
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 bg-black border border-[#5bc8f5]/45">
                  <div className="text-[10px] text-slate-400">Stars</div>
                  <div className="text-lg font-bold text-amber-300">{balance.starCount}</div>
                </div>
                <div className="p-2.5 bg-black border border-[#5bc8f5]/45">
                  <div className="text-[10px] text-slate-400">Gravity Wells</div>
                  <div className="text-lg font-bold text-cyan-300">{balance.planetCount}</div>
                </div>
              </div>

              {balance.planetsWithin2Hops.length > 0 && (
                <div className="p-2.5 bg-black border border-[#5bc8f5]/45 space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-300">
                    Expansion Wells (≤ 2 Jumps)
                  </div>
                  {balance.planetsWithin2Hops.map((row) => (
                    <div key={row.playerIndex} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{
                            backgroundColor: PLAYER_COLORS[row.playerIndex % PLAYER_COLORS.length],
                          }}
                        />
                        Player {row.playerIndex + 1}
                      </span>
                      <span className="font-mono text-slate-200">{row.count} wells</span>
                    </div>
                  ))}
                </div>
              )}

              {balance.advancedStartStatus.length > 0 && (
                <div className="p-2.5 bg-black border border-[#5bc8f5]/45 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-medium text-[#c4be54]">
                      Advanced Start Readiness (≤ 2 Normal Jumps)
                    </div>
                    <InfoTip text="In Sins 2 Advanced Start mode (a lobby setting), each player automatically claims up to 3 unowned eligible planets within 2 normal jump lanes (excluding star/wormhole lanes). Equal scores mean fair Advanced Starts!" />
                  </div>
                  {balance.advancedStartStatus.map((row) => (
                    <div key={row.playerIndex} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{
                            backgroundColor: PLAYER_COLORS[row.playerIndex % PLAYER_COLORS.length],
                          }}
                        />
                        Player {row.playerIndex + 1}
                      </span>
                      <span
                        className={`font-mono ${row.ready ? 'text-emerald-300' : 'text-amber-300'}`}
                        title={`Eligible planets within 2 normal jumps: ${row.eligibleCount} (Top-3 priority score: ${row.top3PrioritySum})`}
                      >
                        {row.eligibleCount}/3 {row.ready ? `READY (${row.top3PrioritySum})` : 'SHORT'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {balance.homeworldHops.length > 0 && (
                <div className="p-2.5 bg-black border border-[#5bc8f5]/45 space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-300">
                    Homeworld Jump Distances
                  </div>
                  {balance.homeworldHops.slice(0, 10).map((h) => (
                    <div key={`${h.pA}-${h.pB}`} className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        P{h.pA + 1} ↔ P{h.pB + 1}
                      </span>
                      <span
                        className={`font-mono ${h.hops === null ? 'text-rose-400' : 'text-cyan-300'}`}
                      >
                        {h.hops === null ? 'Disconnected!' : `${h.hops} jumps`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom readout footer — quick sanity check on star/well counts without switching tabs */}
      <div className="shrink-0 pt-2 border-t border-[#5bc8f5]/45 space-y-1.5">
        <div className="font-atlantis text-[9px] font-bold uppercase tracking-[0.18em] text-[#c4be54]">
          PRIMARY STARCHART SUBROUTINES
        </div>
        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-atlantis text-[9px] text-[#dff7ff]/85 tabular-nums">
          <span>** STARS: {String(balance.starCount).padStart(2, '0')}</span>
          <span>** WELLS: {String(balance.planetCount).padStart(3, '0')}</span>
          <span>** LANES: {String(doc.lanes.length).padStart(3, '0')}</span>
          <span className={errorCount > 0 ? 'text-rose-400' : 'text-[#59c8f4]'}>
            ** DIAG: {errorCount > 0 ? `${errorCount} ERR` : 'NOMINAL'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => setTab('checks')}
            title="Jump to Diagnostics & Advanced Start Fairness checks"
            className="atl-key py-1 font-atlantis text-[8.5px] font-bold uppercase tracking-[0.1em] flex items-center justify-center gap-1 cursor-pointer"
          >
            <span className="atl-pip-gold" />
            DIAGNOSTICS
          </button>
          <button
            type="button"
            onClick={() => setTab('scenario')}
            title="Jump to Map Config & Mod Metadata settings"
            className="atl-key py-1 font-atlantis text-[8.5px] font-bold uppercase tracking-[0.1em] flex items-center justify-center gap-1 cursor-pointer"
          >
            <span className="atl-pip-gold" />
            MAP CONFIG
          </button>
        </div>
      </div>
    </aside>
  )
}

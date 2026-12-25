import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FolderOpen, Globe2, Search, Sparkles, X } from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import { importScenarioFromJson } from '../utils/scenarioCodec'
import { createBalancedRingMap, createBlankMap, createStarterDuelMap } from '../utils/templates'

interface VanillaMapsModalProps {
  open: boolean
  onClose: () => void
}

export const VanillaMapsModal: React.FC<VanillaMapsModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const assets = useEditorStore((s) => s.assets)
  const loadDocument = useEditorStore((s) => s.loadDocument)

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open) {
      setErr(null)
      if (!dlg.open) dlg.showModal()
    } else if (dlg.open) {
      dlg.close()
    }
  }, [open])

  const filteredVanilla = useMemo(() => {
    const q = search.trim().toLowerCase()
    return assets.vanillaScenarios.filter((v) =>
      !q ? true : v.displayName.toLowerCase().includes(q) || v.fileName.toLowerCase().includes(q)
    )
  }, [assets.vanillaScenarios, search])

  const handleOpenCustomFile = async () => {
    if (!window.gravityWell) return
    setLoading(true)
    setErr(null)
    try {
      const res = await window.gravityWell.openScenarioDialog()
      if (res) {
        loadDocument(importScenarioFromJson(res.fileName, res.scenarioInfo, res.galaxyChart), res.fileName)
        onClose()
      }
    } catch (e: any) {
      setErr(String(e?.message || e))
    } finally {
      setLoading(false)
    }
  }

  const handleLoadVanilla = async (fullPath: string, displayName: string) => {
    if (!window.gravityWell) return
    setLoading(true)
    setErr(null)
    try {
      const res = await window.gravityWell.loadVanillaScenario(fullPath)
      loadDocument(importScenarioFromJson(res.fileName, res.scenarioInfo, res.galaxyChart), displayName)
      onClose()
    } catch (e: any) {
      setErr(String(e?.message || e))
    } finally {
      setLoading(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="maps-modal-title"
      className="m-auto w-full max-w-3xl atl-dialog-frame text-[#e4f8ff] p-0"
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-black">
        <div className="flex items-center gap-2.5">
          <span className="atl-pip-gold" />
          <h1 id="maps-modal-title" className="font-atlantis text-xs font-bold uppercase tracking-[0.18em] text-[#59c8f4]">
            STARCHART ARCHIVE // TEMPLATES &amp; OFFICIAL SINS 2 MAPS
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close maps dialog"
          title="Close Starchart Archive"
          className="atl-key p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="atl-light-seam" />

      <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
        {err && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {err}
          </div>
        )}

        {/* Quick Templates */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Quick Start Templates
            </div>
            {window.gravityWell && (
              <button
                type="button"
                onClick={handleOpenCustomFile}
                disabled={loading}
                title="Open any existing Sins 2 .scenario file from disk to inspect or edit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-800 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Open .scenario File...
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Blank Star System', sub: '1 Star · Start fresh', fn: createBlankMap },
              { label: 'Gravity Well Duel', sub: '2 Players · 1v1 Balanced', fn: createStarterDuelMap },
              { label: 'Orbital Quadrant', sub: '4 Players · 2v2 / FFA', fn: () => createBalancedRingMap(4) },
              { label: 'Hex Nexus', sub: '6 Players · 3v3 / FFA', fn: () => createBalancedRingMap(6) },
            ].map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                title={`Load "${tpl.label}" template (${tpl.sub})`}
                onClick={() => {
                  loadDocument(tpl.fn(), tpl.label)
                  onClose()
                }}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-left hover:border-cyan-500/60 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-100">{tpl.label}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{tpl.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Official Vanilla Maps from local Sins 2 install */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Clone Official Sins 2 Maps ({assets.vanillaScenarios.length} detected)
            </div>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vanilla maps..."
                title="Filter official Sins 2 and loaded mod scenarios by name or filename"
                className="w-full rounded-md border border-slate-800 bg-slate-950 pl-8 pr-2.5 py-1 text-xs text-slate-200"
              />
            </div>
          </div>

          {assets.vanillaScenarios.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
              Link your Sins of a Solar Empire II installation folder from the top bar to browse and remix all official maps!
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredVanilla.map((m) => (
                <button
                  key={m.fileName}
                  type="button"
                  disabled={loading}
                  title={`Clone "${m.displayName}" (${m.playerCount}P, ${m.starCount} stars, ${m.planetCount} wells) into the editor`}
                  onClick={() => handleLoadVanilla(m.fullPath, m.displayName)}
                  className="rounded-lg border border-slate-800/90 bg-slate-900/50 p-2.5 text-left hover:border-cyan-500/50 hover:bg-slate-800/60 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="text-xs font-semibold text-slate-100 truncate">{m.displayName}</div>
                    {m.sourceMod && (
                      <span className="shrink-0 rounded bg-purple-500/20 px-1 py-0.5 text-[9px] font-medium text-purple-300">
                        {m.sourceMod}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    {m.playerCount}P · {m.starCount} Star{m.starCount !== 1 ? 's' : ''} · {m.planetCount} Wells
                    {m.hasWormholes ? ' · Wormholes' : ''}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}

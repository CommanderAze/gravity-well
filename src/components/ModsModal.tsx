import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Blocks, Check, FolderPlus, RefreshCw, Search, X } from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'

interface ModsModalProps {
  open: boolean
  onClose: () => void
}

export const ModsModal: React.FC<ModsModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const assets = useEditorStore((s) => s.assets)
  const setAssets = useEditorStore((s) => s.setAssets)
  const setStatusMessage = useEditorStore((s) => s.setStatusMessage)

  const [selectedPaths, setSelectedPaths] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)

  const filteredMods = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return assets.installedMods
    return assets.installedMods.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.shortDescription.toLowerCase().includes(q) ||
        m.folderPath.toLowerCase().includes(q)
    )
  }, [assets.installedMods, search])

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open) {
      setSelectedPaths(assets.activeModPaths)
      if (!dlg.open) dlg.showModal()
    } else if (dlg.open) {
      dlg.close()
    }
  }, [open, assets.activeModPaths])

  const toggleMod = (folderPath: string) => {
    setSelectedPaths((prev) =>
      prev.includes(folderPath) ? prev.filter((p) => p !== folderPath) : [...prev, folderPath]
    )
  }

  const handleApply = async () => {
    if (!window.gravityWell) return
    setLoading(true)
    try {
      const updated = await window.gravityWell.setActiveMods(selectedPaths)
      setAssets(updated)
      setStatusMessage(
        selectedPaths.length > 0
          ? `Loaded ${selectedPaths.length} mod(s): +${updated.customBodyTypes.length} fillings, ${updated.npcs.length} NPCs, ${updated.loadedIconCount} icons`
          : 'Reverted to vanilla Sins 2 assets'
      )
      onClose()
    } finally {
      setLoading(false)
    }
  }

  const handleBrowseExtra = async () => {
    if (!window.gravityWell) return
    setLoading(true)
    try {
      const updated = await window.gravityWell.browseExtraModFolder()
      if (updated) {
        setAssets(updated)
        setSelectedPaths(updated.activeModPaths)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="mods-modal-title"
      className="m-auto w-full max-w-2xl atl-dialog-frame text-[#e4f8ff] p-0"
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-black">
        <div className="flex items-center gap-2.5">
          <span className="atl-pip-gold" />
          <div>
            <h1 id="mods-modal-title" className="font-atlantis text-xs font-bold uppercase tracking-[0.18em] text-[#59c8f4]">
              MOD MATRIX // MEM, STARGATE &amp; MOD.IO SUBSYSTEMS
            </h1>
            <p className="text-[11px] text-[#7ec4e2] mt-0.5">
              Merges mod planets, stars, NPCs, ability ranges, skyboxes, textures &amp; scenarios.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mods dialog"
          title="Close Mod Matrix"
          className="atl-key p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="atl-light-seam" />

      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            Detected <strong className="text-slate-200">{assets.installedMods.length}</strong> local &amp; mod.io mods
          </span>
          <div className="flex items-center gap-2">
            <div className="relative w-48">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search mods..."
                title="Filter installed Sins 2 local & mod.io mods by name, description, or folder path"
                className="w-full rounded-lg border border-slate-800 bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs text-slate-200"
              />
            </div>
            {window.gravityWell && (
              <button
                type="button"
                onClick={handleBrowseExtra}
                disabled={loading}
                title="Browse for an unpacked Sins 2 mod folder anywhere on your PC"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-purple-300 hover:bg-slate-800 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Add Folder...
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[46vh] overflow-y-auto space-y-2 pr-1">
          {filteredMods.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
              No matching mods found. Click "Add Folder..." to load any unpacked mod directory.
            </div>
          ) : (
            filteredMods.map((mod) => {
              const checked = selectedPaths.includes(mod.folderPath)
              return (
                <button
                  key={mod.folderPath}
                  type="button"
                  title={`${checked ? 'Disable' : 'Enable'} "${mod.displayName}" (${mod.folderPath})`}
                  onClick={() => toggleMod(mod.folderPath)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    checked
                      ? 'border-purple-500/60 bg-purple-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      checked
                        ? 'bg-purple-500 border-purple-400 text-slate-950'
                        : 'border-slate-700 bg-slate-950'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>

                  {mod.logoDataUrl ? (
                    <img
                      src={mod.logoDataUrl}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover border border-slate-800 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
                      <Blocks className="w-5 h-5 text-slate-600" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100 truncate">
                        {mod.displayName}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">
                        v{mod.displayVersion}
                      </span>
                    </div>
                    {mod.shortDescription && (
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{mod.shortDescription}</p>
                    )}
                    <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px]">
                      {mod.hasGalaxyUniforms && (
                        <span className="rounded bg-cyan-500/15 text-cyan-300 px-1.5 py-0.5">
                          Galaxy Fillings
                        </span>
                      )}
                      {mod.hasEntities && (
                        <span className="rounded bg-amber-500/15 text-amber-300 px-1.5 py-0.5">
                          Entities / NPCs
                        </span>
                      )}
                      {mod.hasTextures && (
                        <span className="rounded bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5">
                          Textures
                        </span>
                      )}
                      {mod.hasScenarios && (
                        <span className="rounded bg-purple-500/15 text-purple-300 px-1.5 py-0.5">
                          Scenarios
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <div className="text-xs text-slate-400">
            {selectedPaths.length} mod(s) selected
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              title="Discard changes and close Mod Matrix"
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleApply}
              title="Load selected mods and merge their planets, stars, NPCs, ranges, icons, skyboxes, and scenarios into the editor"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-500 to-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Apply & Reload Mod Assets
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}

import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  HardDriveDownload,
  Layers,
  Plus,
  Rocket,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import {
  buildMapPackModPackage,
  buildModPackage,
  createMapPackEntryFromDoc,
  parseScenarioFileForPack,
} from '../utils/scenarioCodec'
import { renderMapPicturePng } from '../utils/mapRenderer'
import { validateDocument } from '../utils/validator'

interface ExportModalProps {
  open: boolean
  onClose: () => void
  imageCache: Map<string, HTMLImageElement>
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose, imageCache }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const doc = useEditorStore((s) => s.doc)
  const mapPackMeta = useEditorStore((s) => s.mapPackMeta)
  const mapPackEntries = useEditorStore((s) => s.mapPackEntries)
  const updateMapPackMeta = useEditorStore((s) => s.updateMapPackMeta)
  const addMapPackEntry = useEditorStore((s) => s.addMapPackEntry)
  const updateMapPackEntry = useEditorStore((s) => s.updateMapPackEntry)
  const removeMapPackEntry = useEditorStore((s) => s.removeMapPackEntry)
  const moveMapPackEntry = useEditorStore((s) => s.moveMapPackEntry)
  const clearMapPack = useEditorStore((s) => s.clearMapPack)

  const [mode, setMode] = useState<'single' | 'pack'>('single')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pictureBytes, setPictureBytes] = useState<Uint8Array | null>(null)
  const [busy, setBusy] = useState(false)
  const [resultMsg, setResultMsg] = useState<{
    ok: boolean
    text: string
    folderPath?: string
  } | null>(null)

  const issues = validateDocument(doc)
  const blockingErrors = issues.filter((i) => i.severity === 'error')

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (open) {
      if (!dlg.open) dlg.showModal()
      setResultMsg(null)
      renderMapPicturePng(doc, imageCache).then(({ bytes, dataUrl }) => {
        setPictureBytes(bytes)
        setPreviewUrl(dataUrl)
      })
    } else if (dlg.open) {
      dlg.close()
    }
  }, [open, doc, imageCache])

  const triggerBrowserZipDownload = (slug: string, base64Zip: string) => {
    const binary = atob(base64Zip)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    const blob = new Blob([bytes], { type: 'application/zip' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slug}.zip`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExportModIoZip = async () => {
    if (!pictureBytes) return
    setBusy(true)
    try {
      const pkg = await buildModPackage(doc, pictureBytes)
      if (window.gravityWell) {
        const res = await window.gravityWell.saveModIoZip(pkg.slug, pkg.modIoZipBase64)
        if (res.saved && res.path) {
          setResultMsg({
            ok: true,
            text: `Saved mod.io-ready root ZIP to ${res.path}. Remember to select the "compatibility_version_2" tag on mod.io!`,
          })
        }
      } else {
        triggerBrowserZipDownload(pkg.slug, pkg.modIoZipBase64)
        setResultMsg({ ok: true, text: `Downloaded ${pkg.slug}.zip ready for mod.io upload!` })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleInstallLocalMod = async () => {
    if (!pictureBytes || !window.gravityWell) return
    setBusy(true)
    try {
      const pkg = await buildModPackage(doc, pictureBytes)
      const res = await window.gravityWell.installLocalMod(pkg.slug, pkg.localFiles)
      if (res.ok) {
        setResultMsg({
          ok: true,
          text: `Installed local mod to ${res.modDir}! Enable it in Sins 2 → Modding → Local.`,
          folderPath: res.modDir,
        })
      } else {
        setResultMsg({ ok: false, text: res.error || 'Failed to install local mod.' })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleInstallDropIn = async () => {
    if (!pictureBytes || !window.gravityWell) return
    setBusy(true)
    try {
      const pkg = await buildModPackage(doc, pictureBytes)
      const res = await window.gravityWell.installDropInScenario(pkg.slug, pkg.scenarioZipBase64)
      if (res.ok) {
        setResultMsg({
          ok: true,
          text: `Installed drop-in scenario to ${res.filePath}! It appears immediately in Singleplayer & Multiplayer (auto-streams to other players!).`,
        })
      } else {
        setResultMsg({ ok: false, text: res.error || 'Failed to install drop-in scenario.' })
      }
    } finally {
      setBusy(false)
    }
  }

  // --- MAP PACK ACTIONS ---
  const handleAddCurrentMapToPack = async () => {
    if (!pictureBytes || !previewUrl) return
    if (blockingErrors.length > 0) {
      setResultMsg({
        ok: false,
        text: `Fix ${blockingErrors.length} blocking error(s) on the current map before adding it to a pack.`,
      })
      return
    }
    setBusy(true)
    try {
      const entry = await createMapPackEntryFromDoc(doc, pictureBytes, previewUrl)
      addMapPackEntry(entry)
      setResultMsg({
        ok: true,
        text: `Added "${entry.displayName}" (${entry.slug}.scenario) to Map Pack! Switch maps or add .scenario files to bundle more.`,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleAddScenarioFilesFromDisk = async () => {
    if (window.gravityWell) {
      setBusy(true)
      try {
        const picked = await window.gravityWell.openScenarioFilesForPack()
        if (picked.length === 0) return
        let added = 0
        for (const f of picked) {
          const binary = atob(f.base64Data)
          const bytes = new Uint8Array(binary.length)
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
          const entry = await parseScenarioFileForPack(f.fileName, bytes)
          addMapPackEntry(entry)
          added++
        }
        setResultMsg({ ok: true, text: `Imported ${added} .scenario file(s) into Map Pack.` })
      } catch (err: any) {
        setResultMsg({ ok: false, text: String(err?.message || err) })
      } finally {
        setBusy(false)
      }
    } else {
      fileInputRef.current?.click()
    }
  }

  const handleBrowserScenarioFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setBusy(true)
    try {
      let added = 0
      for (const file of Array.from(files)) {
        const buf = new Uint8Array(await file.arrayBuffer())
        const entry = await parseScenarioFileForPack(file.name, buf)
        addMapPackEntry(entry)
        added++
      }
      setResultMsg({ ok: true, text: `Imported ${added} .scenario file(s) into Map Pack.` })
    } catch (err: any) {
      setResultMsg({ ok: false, text: String(err?.message || err) })
    } finally {
      setBusy(false)
      e.target.value = ''
    }
  }

  const handlePackLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateMapPackMeta({ logoDataUrl: reader.result })
      }
    }
    reader.readAsDataURL(file)
  }

  const handleExportMapPackZip = async () => {
    if (mapPackEntries.length === 0) return
    setBusy(true)
    try {
      const pkg = await buildMapPackModPackage(mapPackMeta, mapPackEntries)
      if (window.gravityWell) {
        const res = await window.gravityWell.saveModIoZip(pkg.slug, pkg.modIoZipBase64)
        if (res.saved && res.path) {
          setResultMsg({
            ok: true,
            text: `Saved ${mapPackEntries.length}-map mod.io pack ZIP to ${res.path}! Upload directly to mod.io/g/sins2 with the "compatibility_version_2" tag.`,
          })
        }
      } else {
        triggerBrowserZipDownload(pkg.slug, pkg.modIoZipBase64)
        setResultMsg({
          ok: true,
          text: `Downloaded ${pkg.slug}.zip containing ${mapPackEntries.length} maps, ready for mod.io upload!`,
        })
      }
    } catch (err: any) {
      setResultMsg({ ok: false, text: String(err?.message || err) })
    } finally {
      setBusy(false)
    }
  }

  const handleInstallMapPackLocalMod = async () => {
    if (mapPackEntries.length === 0 || !window.gravityWell) return
    setBusy(true)
    try {
      const pkg = await buildMapPackModPackage(mapPackMeta, mapPackEntries)
      const res = await window.gravityWell.installLocalMod(pkg.slug, pkg.localFiles)
      if (res.ok) {
        setResultMsg({
          ok: true,
          text: `Installed ${mapPackEntries.length}-map pack to ${res.modDir}! Enable it in Sins 2 → Modding → Local.`,
          folderPath: res.modDir,
        })
      } else {
        setResultMsg({ ok: false, text: res.error || 'Failed to install local map pack.' })
      }
    } catch (err: any) {
      setResultMsg({ ok: false, text: String(err?.message || err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="export-modal-title"
      className="m-auto w-full max-w-3xl atl-dialog-frame text-[#e4f8ff] p-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-black gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="atl-pip-gold" />
          <h1
            id="export-modal-title"
            className="font-atlantis text-xs font-bold uppercase tracking-[0.18em] text-[#59c8f4] truncate"
          >
            EXPORT SUBSYSTEM //{' '}
            {mode === 'single'
              ? (doc.meta.displayName || 'UNTITLED').toUpperCase()
              : `${(mapPackMeta.displayName || 'MAP PACK').toUpperCase()} (${mapPackEntries.length} MAPS)`}
          </h1>
        </div>

        {/* Single Map vs Multi-Map Pack Mode Switcher */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMode('single')
              setResultMsg(null)
            }}
            title="Export the currently open scenario as a single-map mod.io .ZIP, Drop-In scenario, or Local Mod"
            className={`px-3 py-1 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.12em] cursor-pointer ${
              mode === 'single' ? 'atl-key-active' : 'atl-key'
            }`}
          >
            SINGLE MAP
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('pack')
              setResultMsg(null)
            }}
            title="Bundle multiple maps into a single mod.io .ZIP upload with merged scenario.uniforms and localized strings"
            className={`px-3 py-1 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.12em] flex items-center gap-1.5 cursor-pointer ${
              mode === 'pack' ? 'atl-key-active' : 'atl-key'
            }`}
          >
            <Layers className="w-3 h-3" />
            MAP PACK ({mapPackEntries.length})
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            title="Close Export dialog"
            className="atl-key p-1 cursor-pointer ml-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="atl-light-seam" />

      <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
        {mode === 'single' ? (
          <>
            {blockingErrors.length > 0 && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200 space-y-1">
                <div className="font-semibold text-rose-300">
                  Fix {blockingErrors.length} error(s) before exporting:
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {blockingErrors.map((e) => (
                    <li key={e.id}>{e.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Auto-generated thumbnail preview */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Auto-Generated Lobby Preview (800×775)
                </div>
                <div className="aspect-[800/775] w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Map preview" className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-500">Rendering preview...</span>
                  )}
                </div>
              </div>

              {/* Export Actions */}
              <div className="flex flex-col justify-between space-y-3">
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={busy || blockingErrors.length > 0}
                    onClick={handleExportModIoZip}
                    autoFocus
                    title="Save a root-level .zip package containing .mod_meta_data, scenario.uniforms, localized text, 800x775 picture.png, and your .scenario file for mod.io/g/sins2 upload"
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-sm font-semibold text-slate-950 hover:brightness-110 disabled:opacity-40 cursor-pointer transition"
                  >
                    <HardDriveDownload className="w-4 h-4" />
                    Export mod.io Ready .ZIP
                  </button>

                  {window.gravityWell && (
                    <>
                      <button
                        type="button"
                        disabled={busy || blockingErrors.length > 0}
                        onClick={handleInstallDropIn}
                        title="Copy the .scenario directly into %LOCALAPPDATA%\sins2\drop_in_scenarios for instant play without enabling a mod (auto-streams in multiplayer!)"
                        className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer transition"
                      >
                        <Rocket className="w-4 h-4" />
                        1-Click Install Drop-In Scenario (Instant Play)
                      </button>

                      <button
                        type="button"
                        disabled={busy || blockingErrors.length > 0}
                        onClick={handleInstallLocalMod}
                        title="Install the unpacked mod folder into %LOCALAPPDATA%\sins2\mods so you can test it under Sins 2 → Modding → Local"
                        className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition"
                      >
                        <FolderOpen className="w-4 h-4" />
                        1-Click Install to Local Sins 2 Mods Folder
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    disabled={busy || blockingErrors.length > 0}
                    onClick={async () => {
                      await handleAddCurrentMapToPack()
                      setMode('pack')
                    }}
                    title="Snapshot this map into your Multi-Map Pack queue so you can bundle several maps into one mod.io upload"
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40 cursor-pointer transition"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Add This Map to Multi-Map Pack ({mapPackEntries.length})
                  </button>
                </div>

                {/* mod.io checklist */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-[11px] text-slate-300 space-y-1.5">
                  <div className="font-semibold text-cyan-300 flex items-center justify-between">
                    <span>mod.io Upload Checklist</span>
                    <button
                      type="button"
                      title="Open https://mod.io/g/sins2 in your web browser to upload your exported ZIP"
                      onClick={() =>
                        window.gravityWell
                          ? window.gravityWell.openExternal('https://mod.io/g/sins2')
                          : window.open('https://mod.io/g/sins2', '_blank')
                      }
                      className="inline-flex items-center gap-1 text-cyan-400 hover:underline cursor-pointer"
                    >
                      Open mod.io <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-slate-400">
                    <li>
                      Root-level <code className="text-slate-200">.zip</code> generated automatically
                      (no wrapper folder).
                    </li>
                    <li>
                      Includes <code className="text-slate-200">.mod_meta_data</code> (compat v2),{' '}
                      <code className="text-slate-200">scenario.uniforms</code>, and localized
                      strings.
                    </li>
                    <li>
                      On mod.io, check the <strong className="text-slate-200">Map / Scenario</strong>{' '}
                      &amp; <strong className="text-slate-200">compatibility_version_2</strong> tags.
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* MULTI-MAP PACK BUILDER TAB */
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".scenario"
              multiple
              onChange={handleBrowserScenarioFiles}
              className="hidden"
            />

            {/* Pack Metadata Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 bg-black border border-[#5bc8f5]/45">
              <div>
                <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                  Pack Display Name *
                </label>
                <input
                  type="text"
                  value={mapPackMeta.displayName}
                  onChange={(e) => updateMapPackMeta({ displayName: e.target.value })}
                  placeholder="Commander Aze's Galaxy Pack"
                  title="Mod pack title shown in Sins 2 Mod Manager and mod.io"
                  className="w-full atl-input px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                  Pack Mod ID (Slug)
                </label>
                <input
                  type="text"
                  value={mapPackMeta.packSlug}
                  onChange={(e) => updateMapPackMeta({ packSlug: e.target.value })}
                  placeholder="commander_aze_map_pack"
                  title="Filename slug for the exported .zip and local mod folder"
                  className="w-full atl-input px-2.5 py-1.5 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                    Version
                  </label>
                  <input
                    type="text"
                    value={mapPackMeta.displayVersion}
                    onChange={(e) => updateMapPackMeta({ displayVersion: e.target.value })}
                    title="Pack version written to .mod_meta_data (e.g. 1.0.0)"
                    className="w-full atl-input px-2 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                    Author
                  </label>
                  <input
                    type="text"
                    value={mapPackMeta.author}
                    onChange={(e) => updateMapPackMeta({ author: e.target.value })}
                    placeholder="Commander Aze"
                    title="Creator name written to .mod_meta_data"
                    className="w-full atl-input px-2 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                  Pack Description
                </label>
                <input
                  type="text"
                  value={mapPackMeta.shortDescription}
                  onChange={(e) => updateMapPackMeta({ shortDescription: e.target.value })}
                  placeholder="Collection of balanced multiplayer & co-op maps for Sins II."
                  title="Short description shown in Sins 2 Mod Manager"
                  className="w-full atl-input px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block font-atlantis text-[9px] font-bold uppercase tracking-[0.14em] text-[#59c8f4] mb-1">
                  Pack Cover Logo
                </label>
                <div className="flex items-center gap-1.5">
                  <label
                    title="Optional custom PNG/JPEG cover image for the pack (defaults to the first map's preview)"
                    className="flex-1 flex items-center justify-center gap-1.5 atl-key py-1.5 text-[10px] font-atlantis uppercase cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    {mapPackMeta.logoDataUrl ? 'Change Logo' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handlePackLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {mapPackMeta.logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => updateMapPackMeta({ logoDataUrl: null })}
                      title="Revert to first map's auto-rendered preview"
                      className="atl-key px-2 py-1.5 text-[10px] text-rose-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Add Maps Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAddCurrentMapToPack}
                  title="Snapshot the currently open editor map into this Map Pack"
                  className="atl-capsule px-3.5 py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.1em] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ADD CURRENT MAP
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAddScenarioFilesFromDisk}
                  title="Pick one or more existing .scenario files from disk (e.g. drop_in_scenarios) to bundle into this pack"
                  className="atl-key px-3 py-1.5 font-atlantis text-[9.5px] font-bold uppercase tracking-[0.1em] flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[#72e6ff]" />
                  ADD .SCENARIO FILE(S)...
                </button>
              </div>
              {mapPackEntries.length > 0 && (
                <button
                  type="button"
                  onClick={clearMapPack}
                  title="Remove all queued maps from the pack"
                  className="atl-key px-2.5 py-1.5 font-atlantis text-[9px] font-bold uppercase text-rose-300 hover:border-rose-400 cursor-pointer"
                >
                  CLEAR PACK
                </button>
              )}
            </div>

            {/* Queued Maps List */}
            {mapPackEntries.length === 0 ? (
              <div className="p-6 text-center bg-black border border-dashed border-[#5bc8f5]/45 space-y-1.5">
                <div className="font-atlantis text-xs font-bold uppercase tracking-[0.14em] text-[#59c8f4]">
                  NO MAPS QUEUED IN PACK YET
                </div>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  Click <strong className="text-slate-200">ADD CURRENT MAP</strong> to snapshot your
                  open map, then load or generate another map and add it too — or click{' '}
                  <strong className="text-slate-200">ADD .SCENARIO FILE(S)</strong> to bundle
                  existing <code className="text-cyan-300">.scenario</code> files together into a
                  single <code className="text-cyan-300">mod.io</code> upload!
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {mapPackEntries.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 p-2.5 bg-black border border-[#5bc8f5]/45"
                  >
                    {entry.previewDataUrl ? (
                      <img
                        src={entry.previewDataUrl}
                        alt=""
                        className="w-14 h-14 object-contain rounded border border-[#5bc8f5]/40 bg-slate-950 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded border border-slate-800 bg-slate-950 flex items-center justify-center text-[10px] text-slate-500 shrink-0">
                        MAP
                      </div>
                    )}

                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={entry.displayName}
                        onChange={(e) =>
                          updateMapPackEntry(entry.id, { displayName: e.target.value })
                        }
                        title="In-game lobby display name for this map"
                        placeholder="Map Display Name"
                        className="atl-input px-2 py-1 text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={entry.slug}
                        onChange={(e) => updateMapPackEntry(entry.id, { slug: e.target.value })}
                        title="Internal filename slug inside scenarios/<slug>.scenario (auto-deduplicated on export)"
                        placeholder="map_slug"
                        className="atl-input px-2 py-1 text-xs font-mono text-cyan-300"
                      />
                      <input
                        type="text"
                        value={entry.shortDescription}
                        onChange={(e) =>
                          updateMapPackEntry(entry.id, { shortDescription: e.target.value })
                        }
                        title="In-game scenario description written to en.localized_text"
                        placeholder="Map description..."
                        className="atl-input px-2 py-1 text-[11px] sm:col-span-2 text-slate-300"
                      />
                      <div className="sm:col-span-2 flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          {entry.playerCount}P · {entry.starCount} Star
                          {entry.starCount !== 1 ? 's' : ''} · {entry.planetCount} Wells
                        </span>
                        <span className="font-mono text-[#59c8f4]/80 truncate ml-2">
                          {entry.sourceLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveMapPackEntry(entry.id, -1)}
                        title="Move map up in lobby list order"
                        className="atl-key p-1 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mapPackEntries.length - 1}
                        onClick={() => moveMapPackEntry(entry.id, 1)}
                        title="Move map down in lobby list order"
                        className="atl-key p-1 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMapPackEntry(entry.id)}
                        title="Remove map from pack"
                        className="atl-key p-1 text-rose-400 hover:border-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pack Export Actions + Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy || mapPackEntries.length === 0}
                onClick={handleExportMapPackZip}
                title="Export all queued maps as a single root-level mod.io .ZIP with merged scenario.uniforms and localized_text"
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-950 hover:brightness-110 disabled:opacity-40 cursor-pointer transition"
              >
                <HardDriveDownload className="w-4 h-4" />
                Export {mapPackEntries.length}-Map Pack .ZIP (mod.io)
              </button>

              {window.gravityWell ? (
                <button
                  type="button"
                  disabled={busy || mapPackEntries.length === 0}
                  onClick={handleInstallMapPackLocalMod}
                  title="Install the entire multi-map pack straight into %LOCALAPPDATA%\sins2\mods so you can test all maps together in-game"
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer transition"
                >
                  <FolderOpen className="w-4 h-4" />
                  1-Click Install Pack to Local Sins 2 Mods
                </button>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-400 flex items-center">
                  Packages <code className="mx-1 text-cyan-300">uniforms/scenario.uniforms</code> +{' '}
                  <code className="mx-1 text-cyan-300">en.localized_text</code> + all{' '}
                  <code className="mx-1 text-cyan-300">.scenario</code> files at root.
                </div>
              )}
            </div>
          </div>
        )}

        {resultMsg && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${
              resultMsg.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{resultMsg.text}</span>
            </div>
            {resultMsg.folderPath && window.gravityWell && (
              <button
                type="button"
                onClick={() => window.gravityWell?.openPathInExplorer(resultMsg.folderPath!)}
                className="shrink-0 rounded-md bg-emerald-500/20 px-2.5 py-1 font-medium hover:bg-emerald-500/30 cursor-pointer"
              >
                Open Folder
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}

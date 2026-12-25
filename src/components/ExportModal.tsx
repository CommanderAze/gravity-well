import React, { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ExternalLink, FolderOpen, HardDriveDownload, Package, Rocket, X } from 'lucide-react'
import { useEditorStore } from '../store/useEditorStore'
import { buildModPackage } from '../utils/scenarioCodec'
import { renderMapPicturePng } from '../utils/mapRenderer'
import { validateDocument } from '../utils/validator'

interface ExportModalProps {
  open: boolean
  onClose: () => void
  imageCache: Map<string, HTMLImageElement>
}

export const ExportModal: React.FC<ExportModalProps> = ({ open, onClose, imageCache }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const doc = useEditorStore((s) => s.doc)

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [pictureBytes, setPictureBytes] = useState<Uint8Array | null>(null)
  const [busy, setBusy] = useState(false)
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string; folderPath?: string } | null>(null)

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
        // Browser fallback download
        const binary = atob(pkg.modIoZipBase64)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        const blob = new Blob([bytes], { type: 'application/zip' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${pkg.slug}.zip`
        a.click()
        URL.revokeObjectURL(url)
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

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="export-modal-title"
      className="m-auto w-full max-w-2xl atl-dialog-frame text-[#e4f8ff] p-0"
    >
      <div className="flex items-center justify-between px-5 py-3.5 bg-black">
        <div className="flex items-center gap-2.5">
          <span className="atl-pip-gold" />
          <h1 id="export-modal-title" className="font-atlantis text-xs font-bold uppercase tracking-[0.18em] text-[#59c8f4]">
            EXPORT SUBSYSTEM // {(doc.meta.displayName || 'UNTITLED').toUpperCase()}
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export dialog"
          title="Close Export dialog"
          className="atl-key p-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="atl-light-seam" />

      <div className="p-5 space-y-5">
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
            <div className="text-xs font-medium text-slate-400">Auto-Generated Lobby Preview (800×775)</div>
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
                    title="Copy the .scenario directly into %LOCALAPPDATA%\\sins2\\drop_in_scenarios for instant play without enabling a mod (auto-streams in multiplayer!)"
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 cursor-pointer transition"
                  >
                    <Rocket className="w-4 h-4" />
                    1-Click Install Drop-In Scenario (Instant Play)
                  </button>

                  <button
                    type="button"
                    disabled={busy || blockingErrors.length > 0}
                    onClick={handleInstallLocalMod}
                    title="Install the unpacked mod folder into %LOCALAPPDATA%\\sins2\\mods so you can test it under Sins 2 → Modding → Local"
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition"
                  >
                    <FolderOpen className="w-4 h-4" />
                    1-Click Install to Local Sins 2 Mods Folder
                  </button>
                </>
              )}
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
                  Root-level <code className="text-slate-200">.zip</code> generated automatically (no wrapper folder).
                </li>
                <li>
                  Includes <code className="text-slate-200">.mod_meta_data</code> (compat v2),{' '}
                  <code className="text-slate-200">scenario.uniforms</code>, and localized strings.
                </li>
                <li>
                  On mod.io, check the <strong className="text-slate-200">Map / Scenario</strong> &{' '}
                  <strong className="text-slate-200">compatibility_version_2</strong> tags.
                </li>
              </ol>
            </div>
          </div>
        </div>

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

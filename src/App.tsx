import React, { useEffect, useMemo, useState } from 'react'
import { useEditorStore } from './store/useEditorStore'
import { GalaxyCanvas } from './components/GalaxyCanvas'
import { BottomPaletteDeck } from './components/BottomPaletteDeck'
import { InspectorPanel } from './components/InspectorPanel'
import { ExportModal } from './components/ExportModal'
import { VanillaMapsModal } from './components/VanillaMapsModal'
import { ModsModal } from './components/ModsModal'
import { RandomMapModal } from './components/RandomMapModal'
import { TutorialSpotlight } from './components/TutorialSpotlight'
import { AtlJumpLaneIcon, AtlRemoveIcon, AtlSelectIcon } from './components/AtlantisIcons'
import { createBlankMap } from './utils/templates'
import type { LaneType, MirrorOperation } from './types/scenario'

const TUTORIAL_SEEN_KEY = 'gravitywell.seenTutorial.v6'

export default function App() {
  const [exportOpen, setExportOpen] = useState(false)
  const [mapsOpen, setMapsOpen] = useState(false)
  const [modsOpen, setModsOpen] = useState(false)
  const [genOpen, setGenOpen] = useState(false)
  const [tutorialOpen, setTutorialOpen] = useState(() => !localStorage.getItem(TUTORIAL_SEEN_KEY))
  const [mirrorMenuOpen, setMirrorMenuOpen] = useState(false)
  const [focusNodeRequest, setFocusNodeRequest] = useState<{ nodeId: number; ts: number } | null>(null)
  const [imageCacheVersion, setImageCacheVersion] = useState(0)

  const doc = useEditorStore((s) => s.doc)
  const loadDocument = useEditorStore((s) => s.loadDocument)
  const tool = useEditorStore((s) => s.tool)
  const setTool = useEditorStore((s) => s.setTool)
  const laneType = useEditorStore((s) => s.laneType)
  const setLaneType = useEditorStore((s) => s.setLaneType)
  const showGrid = useEditorStore((s) => s.showGrid)
  const setShowGrid = useEditorStore((s) => s.setShowGrid)
  const snapToGrid = useEditorStore((s) => s.snapToGrid)
  const setSnapToGrid = useEditorStore((s) => s.setSnapToGrid)
  const showOrbitRings = useEditorStore((s) => s.showOrbitRings)
  const setShowOrbitRings = useEditorStore((s) => s.setShowOrbitRings)
  const moveChildrenWithParent = useEditorStore((s) => s.moveChildrenWithParent)
  const setMoveChildrenWithParent = useEditorStore((s) => s.setMoveChildrenWithParent)
  const showNpcRanges = useEditorStore((s) => s.showNpcRanges)
  const setShowNpcRanges = useEditorStore((s) => s.setShowNpcRanges)
  const showJumpRangeOverlay = useEditorStore((s) => s.showJumpRangeOverlay)
  const setShowJumpRangeOverlay = useEditorStore((s) => s.setShowJumpRangeOverlay)
  const highlightPlayerPlanets = useEditorStore((s) => s.highlightPlayerPlanets)
  const setHighlightPlayerPlanets = useEditorStore((s) => s.setHighlightPlayerPlanets)
  const customRangeWells = useEditorStore((s) => s.customRangeWells)
  const setCustomRangeWells = useEditorStore((s) => s.setCustomRangeWells)
  const isSimulatingOrbits = useEditorStore((s) => s.isSimulatingOrbits)
  const setIsSimulatingOrbits = useEditorStore((s) => s.setIsSimulatingOrbits)
  const resetOrbitTime = useEditorStore((s) => s.resetOrbitTime)
  const orbitTime = useEditorStore((s) => s.orbitTime)
  const pastCount = useEditorStore((s) => s.past.length)
  const futureCount = useEditorStore((s) => s.future.length)
  const undo = useEditorStore((s) => s.undo)
  const redo = useEditorStore((s) => s.redo)
  const selectedNodeIds = useEditorStore((s) => s.selectedNodeIds)
  const deleteSelectedNodes = useEditorStore((s) => s.deleteSelectedNodes)
  const copySelectedNode = useEditorStore((s) => s.copySelectedNode)
  const pasteNode = useEditorStore((s) => s.pasteNode)
  const duplicateSelectedNode = useEditorStore((s) => s.duplicateSelectedNode)
  const mirrorMap = useEditorStore((s) => s.mirrorMap)
  const assets = useEditorStore((s) => s.assets)
  const setAssets = useEditorStore((s) => s.setAssets)
  const statusMessage = useEditorStore((s) => s.statusMessage)
  const setStatusMessage = useEditorStore((s) => s.setStatusMessage)

  const imageCache = useMemo(() => new Map<string, HTMLImageElement>(), [])

  useEffect(() => {
    if (!window.gravityWell) return
    window.gravityWell.detectSins2().then((loaded) => {
      setAssets(loaded)
      if (loaded.found) {
        const modNote =
          loaded.activeModPaths.length > 0 ? ` + ${loaded.activeModPaths.length} ACTIVE MODS` : ''
        setStatusMessage(
          `SINS 2 LINKED // ${loaded.loadedIconCount} ASSETS · ${loaded.installedMods.length} MODS${modNote}`
        )
      }
    })
  }, [setAssets, setStatusMessage])

  useEffect(() => {
    let pending = 0
    for (const [key, src] of Object.entries(assets.icons)) {
      const existing = imageCache.get(key)
      if (existing && existing.src === src) continue
      const img = new Image()
      pending++
      img.onload = () => {
        pending--
        if (pending <= 0) setImageCacheVersion((v) => v + 1)
      }
      img.src = src
      imageCache.set(key, img)
    }
    if (pending === 0) setImageCacheVersion((v) => v + 1)
  }, [assets.icons, imageCache])

  useEffect(() => {
    if (!statusMessage) return
    const t = setTimeout(() => setStatusMessage(null), 5000)
    return () => clearTimeout(t)
  }, [statusMessage, setStatusMessage])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      // don't hijack backspace/delete while the user is typing a planet name — ask me how many
      // times i accidentally nuked a star while renaming it before adding this guard
      const inInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      if (inInput) return

      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      } else if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        copySelectedNode()
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        pasteNode()
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        duplicateSelectedNode()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 0) {
          e.preventDefault()
          deleteSelectedNodes()
        }
      } else if (e.key === 'Escape') {
        setTool('select')
        setMirrorMenuOpen(false)
      } else if (e.key.toLowerCase() === 'v') {
        setTool('select')
      } else if (e.key.toLowerCase() === 'l') {
        setTool('lane')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    undo,
    redo,
    selectedNodeIds,
    deleteSelectedNodes,
    setTool,
    copySelectedNode,
    pasteNode,
    duplicateSelectedNode,
  ])

  const handleBrowseSins2 = async () => {
    if (!window.gravityWell) return
    const loaded = await window.gravityWell.browseSins2Folder()
    if (loaded) {
      setAssets(loaded)
      setStatusMessage(
        loaded.found
          ? `SINS 2 LINKED // ${loaded.loadedIconCount} ASSETS LOADED`
          : 'Selected folder did not contain Sins 2 assets.'
      )
    }
  }

  const runMirror = (op: MirrorOperation) => {
    mirrorMap(op)
    setMirrorMenuOpen(false)
  }

  void imageCacheVersion

  return (
    <div className="h-screen w-screen bg-black text-[#e4f8ff] p-2 flex flex-col overflow-hidden select-none">
      {/* Outer Sculpted Atlantis Console Chassis */}
      <div className="flex-1 flex flex-col min-h-0 relative border-2 border-[#3fa3d6] rounded-xl bg-black shadow-[0_0_24px_rgba(32,158,218,0.28)]">
        {/* TOP BEZEL */}
        <header className="h-10 shrink-0 px-4 flex items-center justify-between gap-3 relative bg-black border-b border-[#5bc8f5]/45">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-[5px] w-12 bg-gradient-to-r from-[#5bc8f5] to-[#1f7aa8] shrink-0" />
            <span className="font-atlantis text-[11px] font-bold tracking-[0.2em] text-[#59c8f4] uppercase truncate">
              GRAVITY WELL // {(doc.meta.displayName || 'UNTITLED MAP').toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div data-tour="new-gen-maps" className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => loadDocument(createBlankMap(), 'New Blank Single-Star Map')}
                title="Create a brand-new blank map starting with 1 centered Star and 0 planets"
                className="atl-key px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.12em] uppercase cursor-pointer flex items-center gap-1"
              >
                <span className="atl-pip-cyan" />
                NEW MAP
              </button>

              <button
                type="button"
                onClick={() => setGenOpen(true)}
                title="Generate a balanced, Advanced-Start-compatible random galaxy by Players, Stars, Planets/Player, and NPCs"
                className="atl-key px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.12em] uppercase cursor-pointer flex items-center gap-1"
              >
                <span className="atl-pip-gold" />
                GENERATE
              </button>

              <button
                type="button"
                onClick={() => setMapsOpen(true)}
                title="Open starter templates, clone any of the 80+ official Sins 2 maps, or load a custom .scenario file"
                className="atl-key px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.12em] uppercase cursor-pointer flex items-center gap-1"
              >
                <span className="atl-pip-gold" />
                MAPS
              </button>
            </div>

            {window.gravityWell && (
              <button
                type="button"
                data-tour="mods-btn"
                onClick={() => setModsOpen(true)}
                title="Load installed local and mod.io Sins 2 mods (MEM Base Mod, Stargate Race 2, etc.)"
                className={`px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.12em] uppercase cursor-pointer flex items-center gap-1 ${
                  assets.activeModPaths.length > 0 ? 'atl-key-active' : 'atl-key'
                }`}
              >
                <span className="atl-pip-gold" />
                MODS{assets.activeModPaths.length > 0 ? ` [${assets.activeModPaths.length}]` : ''}
              </button>
            )}

            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              title="Open the interactive step-by-step walkthrough & keyboard shortcuts cheat sheet"
              className="atl-key px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.12em] uppercase cursor-pointer"
            >
              GUIDE
            </button>

            {window.gravityWell && (
              <button
                type="button"
                onClick={handleBrowseSins2}
                title={
                  assets.sins2Path
                    ? `Linked to Sins 2 at ${assets.sins2Path} (click to change folder)`
                    : 'Click to locate your Sins of a Solar Empire II folder'
                }
                className={`px-2.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.1em] uppercase cursor-pointer flex items-center gap-1 ${
                  assets.found ? 'atl-capsule' : 'atl-capsule-dim'
                }`}
              >
                <span className={assets.found ? 'atl-pip-cyan' : 'atl-pip-gold'} />
                {assets.found ? 'SINS2' : 'LOCATE'}
              </button>
            )}

            <button
              type="button"
              data-tour="export-btn"
              onClick={() => setExportOpen(true)}
              title="Export a mod.io-ready root .zip, 1-click Drop-In Scenario, or install directly to local Sins 2 Mods"
              className="atl-capsule px-3.5 py-1 font-atlantis text-[9.5px] font-bold tracking-[0.14em] uppercase cursor-pointer"
            >
              EXPORT // MOD.IO
            </button>
          </div>
        </header>

        {/* Bright Glowing White-Cyan Horizontal Seam under Top Bezel */}
        <div className="atl-light-seam shrink-0 mx-3" />

        {/* MAIN CONSOLE BODY */}
        <div className="flex-1 flex min-h-0">
          {/* Far-Left Luminous Segmented LED Ladder Column */}
          <div
            className="w-7 shrink-0 bg-black border-r border-[#3fa3d6]/65 py-6 flex flex-col items-center justify-center relative"
            title="Gravity Well Starchart Console Status Rail"
          >
            <div className="w-2.5 h-[62%] atl-led-ladder" />
          </div>

          {/* Center Main Area */}
          <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-black">
            {/* Galaxy Viewport Canvas */}
            <main className="flex-1 flex min-h-0 relative bg-black">
              <GalaxyCanvas imageCache={imageCache} focusNodeRequest={focusNodeRequest} />

              {statusMessage && (
                <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 atl-console-panel px-4 py-1.5 font-atlantis text-[10px] tracking-[0.14em] text-[#dff7ff] flex items-center gap-2 z-30">
                  <span className="atl-pip-gold" />
                  {statusMessage}
                </div>
              )}
            </main>

            {/* Glowing White-Cyan Seam Separating Viewport From Connected Command Key Strip */}
            <div className="atl-light-seam shrink-0 mx-2" />

            {/* HORIZONTAL CONNECTED ATLANTIS KEY MATRIX RIGHT BELOW THE MAP */}
            <div className="shrink-0 bg-black px-2 py-1.5 flex items-center gap-1.5 min-w-0">
              {/* HIGH-VISIBILITY CORE MODE CALLOUT: SELECT / JUMP LANE / REMOVE */}
              <div
                data-tour="main-tools"
                className="flex items-stretch h-9 border-2 border-[#7ae2ff] divide-x divide-[#7ae2ff]/70 shrink-0 shadow-[0_0_16px_rgba(72,206,255,0.45)]"
              >
                <button
                  type="button"
                  onClick={() => setTool('select')}
                  title="SELECT MODE (V): Click any planet/star to inspect, drag to move, or drag empty space to box-select multiple wells"
                  className={`px-2 font-atlantis text-[9.5px] font-extrabold tracking-[0.1em] uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                    tool === 'select'
                      ? 'bg-[#1fb8f0] text-black shadow-[inset_0_0_14px_rgba(255,255,255,0.45)]'
                      : 'atl-strip-cell'
                  }`}
                >
                  <AtlSelectIcon className="w-3.5 h-3.5" />
                  SELECT
                </button>
                <button
                  type="button"
                  onClick={() => setTool('lane')}
                  title="JUMP LANE MODE (L): Click Planet A then Planet B — or drag from A to B — to link a jump lane (auto-creates Star Lanes between stars and Wormhole Lanes between wormholes)"
                  className={`px-2 font-atlantis text-[9.5px] font-extrabold tracking-[0.1em] uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                    tool === 'lane'
                      ? 'bg-[#e5c158] text-black shadow-[inset_0_0_14px_rgba(255,255,255,0.45)]'
                      : 'atl-strip-cell'
                  }`}
                >
                  <AtlJumpLaneIcon className="w-3.5 h-3.5" />
                  JUMP LANE
                </button>
                {tool === 'lane' && (
                  <select
                    value={laneType}
                    onChange={(e) => setLaneType(e.target.value as LaneType)}
                    title="Choose jump lane type: Normal (planets), Star (star-to-star), or Wormhole (wormhole-to-wormhole)"
                    className="h-full bg-[#062438] px-1 font-atlantis text-[8.5px] font-bold uppercase text-[#f8df8c] focus:outline-none"
                  >
                    <option value="normal">NORM</option>
                    <option value="star">STAR</option>
                    <option value="wormhole">WORM</option>
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setTool('remove')}
                  title="REMOVE MODE: Removes jump lanes, planets, or suns — hover directly over a lane or gravity well until it glows red, then click to delete"
                  className={`px-2 font-atlantis text-[9.5px] font-extrabold tracking-[0.1em] uppercase flex items-center gap-1 whitespace-nowrap cursor-pointer transition ${
                    tool === 'remove'
                      ? 'bg-rose-500 text-white shadow-[inset_0_0_14px_rgba(255,200,210,0.45)]'
                      : 'atl-strip-cell hover:bg-rose-600/40'
                  }`}
                >
                  <AtlRemoveIcon className="w-3.5 h-3.5" />
                  REMOVE
                </button>
              </div>

              {/* Mirror + Undo/Redo Connected Segment */}
              <div className="flex items-stretch h-9 border border-[#74d8ff]/85 divide-x divide-[#74d8ff]/70 shrink-0 relative">
                <button
                  type="button"
                  data-tour="mirror-btn"
                  onClick={() => setMirrorMenuOpen((v) => !v)}
                  title="Copy & Mirror entire map (nodes + jump lanes) across X/Y axes or in 2/3/4/6-way rotational symmetry"
                  className={`px-1.5 font-atlantis text-[8.5px] font-bold tracking-[0.08em] uppercase whitespace-nowrap cursor-pointer ${
                    mirrorMenuOpen ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  MIRROR ▴
                </button>
                <button
                  type="button"
                  disabled={pastCount === 0}
                  onClick={undo}
                  title="Undo last action (Ctrl+Z)"
                  className="atl-strip-cell px-1.5 font-atlantis text-[8.5px] font-bold uppercase disabled:opacity-35 whitespace-nowrap cursor-pointer"
                >
                  UNDO
                </button>
                <button
                  type="button"
                  disabled={futureCount === 0}
                  onClick={redo}
                  title="Redo undone action (Ctrl+Y)"
                  className="atl-strip-cell px-1.5 font-atlantis text-[8.5px] font-bold uppercase disabled:opacity-35 whitespace-nowrap cursor-pointer"
                >
                  REDO
                </button>

                {mirrorMenuOpen && (
                  <div className="absolute left-0 bottom-full mb-2 z-50 w-64 atl-dialog-frame p-2 space-y-1">
                    <div className="px-2 py-1 font-atlantis text-[10px] font-bold uppercase tracking-[0.16em] text-[#c4be54] flex items-center gap-1.5 border-b border-[#5bc8f5]/40">
                      <span className="atl-pip-gold" />
                      MIRROR // CLONE MATRIX
                    </div>
                    {[
                      { op: 'mirror-x' as MirrorOperation, label: 'MIRROR LEFT ↔ RIGHT (X)', tip: 'Mirrors all nodes and jump lanes horizontally across X=0' },
                      { op: 'mirror-y' as MirrorOperation, label: 'MIRROR TOP ↕ BOTTOM (Y)', tip: 'Mirrors all nodes and jump lanes vertically across Y=0' },
                      { op: 'rotate-2' as MirrorOperation, label: '2-WAY ROTATION (180°)', tip: 'Clones and rotates sector 180° around center for balanced 1v1' },
                      { op: 'rotate-3' as MirrorOperation, label: '3-WAY ROTATION (120°)', tip: 'Clones and rotates sector into 3 equal slices (120°)' },
                      { op: 'rotate-4' as MirrorOperation, label: '4-WAY ROTATION (90°)', tip: 'Clones and rotates sector into 4 equal slices (90°)' },
                      { op: 'rotate-6' as MirrorOperation, label: '6-WAY ROTATION (60°)', tip: 'Clones and rotates sector into 6 equal slices (60°)' },
                    ].map((item) => (
                      <button
                        key={item.op}
                        type="button"
                        title={item.tip}
                        onClick={() => runMirror(item.op)}
                        className="w-full text-left atl-key px-2.5 py-1.5 font-atlantis text-[10px] tracking-[0.1em] cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Players Highlight, Ranges, Orbits & Grid Continuous Key Strip */}
              <div
                data-tour="ranges-orbits"
                className="flex-1 flex items-stretch h-9 border border-[#74d8ff]/85 divide-x divide-[#74d8ff]/70 min-w-0 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setHighlightPlayerPlanets(!highlightPlayerPlanets)}
                  title="Highlight all player-owned starting planets with bright targeting beacons (dims unowned worlds to inspect start symmetry)"
                  className={`relative flex-auto px-1.5 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    highlightPlayerPlanets ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {highlightPlayerPlanets && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  PLAYERS
                </button>
                <button
                  type="button"
                  onClick={() => setShowNpcRanges(!showNpcRanges)}
                  title="Toggle real Sins 2 NPC ability/reward range rings around Pirates, Aluxian, and minor factions"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    showNpcRanges ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {showNpcRanges && <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />}
                  NPC
                </button>
                <button
                  type="button"
                  onClick={() => setShowJumpRangeOverlay(!showJumpRangeOverlay)}
                  title="Highlight all planets within 1–4 jump lanes of the currently selected node"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    showJumpRangeOverlay ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {showJumpRangeOverlay && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  JUMPS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const steps = [0, 10, 20, 30]
                    const idx = steps.indexOf(customRangeWells)
                    setCustomRangeWells(steps[(idx + 1) % steps.length])
                  }}
                  title="Click to cycle custom distance ruler ring around the selected gravity well (Off → 10W → 20W → 30W)"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    customRangeWells > 0 ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {customRangeWells > 0 && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  {customRangeWells > 0 ? `RLR:${customRangeWells}W` : 'RLR:0'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsSimulatingOrbits(!isSimulatingOrbits)}
                  title="Play or pause live orbital rotation simulation of all orbiting planets and satellite stars"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    isSimulatingOrbits ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {isSimulatingOrbits && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  {isSimulatingOrbits ? 'PAUSE' : 'ORBITS'}
                </button>
                {orbitTime > 0 && (
                  <button
                    type="button"
                    onClick={resetOrbitTime}
                    title="Reset simulated orbits back to starting positions"
                    className="atl-strip-cell px-1 font-atlantis text-[8px] font-bold uppercase cursor-pointer shrink-0"
                  >
                    RST
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMoveChildrenWithParent(!moveChildrenWithParent)}
                  title="Move Children With Parent: dragging a Star or Planet automatically drags its entire orbiting child system"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    moveChildrenWithParent ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {moveChildrenWithParent && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  CHILD
                </button>
                <button
                  type="button"
                  onClick={() => setShowOrbitRings(!showOrbitRings)}
                  title="Toggle color-coded tactical orbital tracks and directional chevrons"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    showOrbitRings ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {showOrbitRings && (
                    <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />
                  )}
                  RINGS
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid(!showGrid)}
                  title="Toggle the world-space blueprint grid behind the stars"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    showGrid ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {showGrid && <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />}
                  GRID
                </button>
                <button
                  type="button"
                  onClick={() => setSnapToGrid(!snapToGrid)}
                  title="Toggle snap-to-grid alignment when placing or dragging gravity wells"
                  className={`relative flex-auto px-1 font-atlantis text-[8px] font-bold tracking-[0.04em] uppercase flex items-center justify-center whitespace-nowrap cursor-pointer ${
                    snapToGrid ? 'atl-strip-cell-active' : 'atl-strip-cell'
                  }`}
                >
                  {snapToGrid && <span className="absolute top-1 left-1 w-1 h-1 bg-[#e5c158]" />}
                  SNAP
                </button>
              </div>
            </div>

            {/* BOTTOM MACRO DECK */}
            <BottomPaletteDeck />
          </div>

          {/* RIGHT FULL-HEIGHT INSPECTOR COLUMN */}
          <InspectorPanel
            onFocusNode={(nodeId) => setFocusNodeRequest({ nodeId, ts: Date.now() })}
          />
        </div>
      </div>

      {/* Modals & Spotlight Tour */}
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} imageCache={imageCache} />
      <VanillaMapsModal open={mapsOpen} onClose={() => setMapsOpen(false)} />
      <ModsModal open={modsOpen} onClose={() => setModsOpen(false)} />
      <RandomMapModal open={genOpen} onClose={() => setGenOpen(false)} />
      <TutorialSpotlight
        open={tutorialOpen}
        onClose={() => {
          localStorage.setItem(TUTORIAL_SEEN_KEY, '1')
          setTutorialOpen(false)
        }}
      />
    </div>
  )
}

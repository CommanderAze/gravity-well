import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useEditorStore } from '../store/useEditorStore'
import { ARTIFACT_OPTIONS, getBodyDef, isStarNode, PLAYER_COLORS } from '../utils/bodyRegistry'
import { computeSimulatedPositions, drawGalaxyScene } from '../utils/mapRenderer'

interface GalaxyCanvasProps {
  imageCache: Map<string, HTMLImageElement>
  focusNodeRequest: { nodeId: number; ts: number } | null
}

export const GalaxyCanvas: React.FC<GalaxyCanvasProps> = ({ imageCache, focusNodeRequest }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const doc = useEditorStore((s) => s.doc)
  const docLoadVersion = useEditorStore((s) => s.docLoadVersion)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const selectedNodeIds = useEditorStore((s) => s.selectedNodeIds)
  const tool = useEditorStore((s) => s.tool)
  const symmetry = useEditorStore((s) => s.symmetry)
  const snapToGrid = useEditorStore((s) => s.snapToGrid)
  const laneStartNodeId = useEditorStore((s) => s.laneStartNodeId)
  const pendingWormholeNodeId = useEditorStore((s) => s.pendingWormholeNodeId)
  const pickingParentForNodeId = useEditorStore((s) => s.pickingParentForNodeId)
  const cancelPendingWormhole = useEditorStore((s) => s.cancelPendingWormhole)
  const assignPickedParent = useEditorStore((s) => s.assignPickedParent)
  const setTool = useEditorStore((s) => s.setTool)
  const deleteNode = useEditorStore((s) => s.deleteNode)
  const showGrid = useEditorStore((s) => s.showGrid)
  const gridSize = useEditorStore((s) => s.gridSize)
  const showOrbitRings = useEditorStore((s) => s.showOrbitRings)
  const moveChildrenWithParent = useEditorStore((s) => s.moveChildrenWithParent)
  const showNpcRanges = useEditorStore((s) => s.showNpcRanges)
  const showJumpRangeOverlay = useEditorStore((s) => s.showJumpRangeOverlay)
  const highlightPlayerPlanets = useEditorStore((s) => s.highlightPlayerPlanets)
  const customRangeWells = useEditorStore((s) => s.customRangeWells)
  const assets = useEditorStore((s) => s.assets)
  const isSimulatingOrbits = useEditorStore((s) => s.isSimulatingOrbits)
  const orbitTime = useEditorStore((s) => s.orbitTime)

  const selectNode = useEditorStore((s) => s.selectNode)
  const selectNodes = useEditorStore((s) => s.selectNodes)
  const addNodeAt = useEditorStore((s) => s.addNodeAt)
  const moveNodesByDelta = useEditorStore((s) => s.moveNodesByDelta)
  const pushHistorySnapshot = useEditorStore((s) => s.pushHistorySnapshot)
  const addLane = useEditorStore((s) => s.addLane)
  const deleteLane = useEditorStore((s) => s.deleteLane)
  const setLaneStartNodeId = useEditorStore((s) => s.setLaneStartNodeId)
  const advanceOrbitTime = useEditorStore((s) => s.advanceOrbitTime)

  const [size, setSize] = useState({ width: 0, height: 0 })
  const [view, setView] = useState({ x: 450, y: 320, scale: 0.85 })
  const [hoveredNodeId, setHoveredNodeId] = useState<number | null>(null)
  const [hoveredRemoveNodeId, setHoveredRemoveNodeId] = useState<number | null>(null)
  const [hoveredLaneId, setHoveredLaneId] = useState<number | null>(null)
  const [mouseWorld, setMouseWorld] = useState<[number, number] | null>(null)
  const [mouseScreen, setMouseScreen] = useState<{ x: number; y: number } | null>(null)
  const [spacePressed, setSpacePressed] = useState(false)
  const [marqueeBox, setMarqueeBox] = useState<{
    x1: number
    y1: number
    x2: number
    y2: number
  } | null>(null)

  const dragRef = useRef<{
    type: 'pan' | 'nodes' | 'marquee' | 'lane-drag'
    startX: number
    startY: number
    startWorldX: number
    startWorldY: number
    startViewX: number
    startViewY: number
    nodeOrigins?: Record<number, [number, number]>
    laneSourceId?: number
    moved: boolean
  } | null>(null)

  // Spacebar pan modifier
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space') {
        e.preventDefault()
        setSpacePressed(true)
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  const fitView = useCallback(() => {
    if (doc.nodes.length === 0) {
      setView({ x: size.width / 2, y: size.height / 2, scale: 0.9 })
      return
    }
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity
    for (const n of doc.nodes) {
      minX = Math.min(minX, n.position[0] - 60)
      minY = Math.min(minY, n.position[1] - 60)
      maxX = Math.max(maxX, n.position[0] + 60)
      maxY = Math.max(maxY, n.position[1] + 60)
    }
    const w = Math.max(300, maxX - minX)
    const h = Math.max(300, maxY - minY)
    const scale = Math.min(1.5, Math.max(0.25, Math.min((size.width - 100) / w, (size.height - 100) / h)))
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    setView({
      x: size.width / 2 - cx * scale,
      y: size.height / 2 - cy * scale,
      scale,
    })
  }, [doc.nodes, size.width, size.height])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect
      setSize({ width: Math.max(200, Math.floor(rect.width)), height: Math.max(200, Math.floor(rect.height)) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // auto-center on first layout pass + whenever a map/template loads
  // (used to spawn maps shoved into the top-left corner like a lost puppy, never again)
  const lastFittedVersion = useRef<number>(-1)
  useEffect(() => {
    if (size.width > 100 && size.height > 100 && lastFittedVersion.current !== docLoadVersion) {
      lastFittedVersion.current = docLoadVersion
      fitView()
    }
  }, [size.width, size.height, docLoadVersion, fitView])

  useEffect(() => {
    if (!focusNodeRequest) return
    const node = doc.nodes.find((n) => n.id === focusNodeRequest.nodeId)
    if (!node) return
    selectNode(node.id)
    setView((v) => ({
      ...v,
      x: size.width / 2 - node.position[0] * v.scale,
      y: size.height / 2 - node.position[1] * v.scale,
    }))
  }, [focusNodeRequest, doc.nodes, selectNode, size.width, size.height])

  useEffect(() => {
    if (!isSimulatingOrbits) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      advanceOrbitTime(dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [isSimulatingOrbits, advanceOrbitTime])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || size.width <= 0 || size.height <= 0) return
    // HiDPI scaling — without this the orbit rings look like they were drawn on a 2004 CRT
    const dpr = window.devicePixelRatio || 1
    canvas.width = size.width * dpr
    canvas.height = size.height * dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.scale(dpr, dpr)
    drawGalaxyScene(
      ctx,
      doc,
      { x: view.x, y: view.y, scale: view.scale, width: size.width, height: size.height },
      {
        showGrid,
        gridSize,
        showOrbitRings,
        showNpcRanges,
        showJumpRangeOverlay,
        highlightPlayerPlanets,
        customRangeWells,
        npcs: assets.npcs,
        selectedNodeId,
        selectedNodeIds,
        hoveredNodeId,
        hoveredRemoveNodeId: tool === 'remove' ? hoveredRemoveNodeId : null,
        hoveredLaneId: tool === 'remove' ? hoveredLaneId : null,
        laneStartNodeId,
        pendingWormholeNodeId,
        pickingParentForNodeId,
        mouseWorld,
        marqueeBox,
        orbitTime,
        imageCache,
      }
    )
    ctx.restore()
  }, [
    doc,
    view,
    size,
    showGrid,
    gridSize,
    showOrbitRings,
    showNpcRanges,
    showJumpRangeOverlay,
    highlightPlayerPlanets,
    customRangeWells,
    assets.npcs,
    selectedNodeId,
    selectedNodeIds,
    hoveredNodeId,
    hoveredRemoveNodeId,
    hoveredLaneId,
    tool,
    laneStartNodeId,
    pendingWormholeNodeId,
    pickingParentForNodeId,
    mouseWorld,
    marqueeBox,
    orbitTime,
    imageCache,
  ])

  const screenToWorld = (clientX: number, clientY: number): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    return [(sx - view.x) / view.scale, (sy - view.y) / view.scale]
  }

  const hitTestNode = (wx: number, wy: number): number | null => {
    const positions = computeSimulatedPositions(doc.nodes, orbitTime)
    for (let i = doc.nodes.length - 1; i >= 0; i--) {
      const n = doc.nodes[i]
      const pos = positions.get(n.id)!
      const r = Math.max(getBodyDef(n.filling_name).radius + 6, 18 / view.scale)
      if (Math.hypot(pos[0] - wx, pos[1] - wy) <= r) return n.id
    }
    return null
  }

  const hitTestLane = (wx: number, wy: number): number | null => {
    // Never cut a phase lane when hovering directly over a planet or star!
    if (hitTestNode(wx, wy) !== null) return null
    const positions = computeSimulatedPositions(doc.nodes, orbitTime)
    const threshold = 9 / view.scale
    let bestId: number | null = null
    let bestDist = threshold
    for (const l of doc.lanes) {
      const a = positions.get(l.node_a)
      const b = positions.get(l.node_b)
      if (!a || !b) continue
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const lenSq = dx * dx + dy * dy
      if (lenSq === 0) continue
      const t = Math.max(0, Math.min(1, ((wx - a[0]) * dx + (wy - a[1]) * dy) / lenSq))
      // Exclude the immediate endpoints inside the connected nodes
      if (t < 0.08 || t > 0.92) continue
      const projX = a[0] + t * dx
      const projY = a[1] + t * dy
      const dist = Math.hypot(wx - projX, wy - projY)
      if (dist <= bestDist) {
        bestDist = dist
        bestId = l.id
      }
    }
    return bestId
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const [wx, wy] = screenToWorld(e.clientX, e.clientY)

    // Pan: Middle mouse, Right mouse, Alt+Drag, or Space+Drag
    if (e.button === 1 || e.button === 2 || e.altKey || spacePressed) {
      dragRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        startWorldX: wx,
        startWorldY: wy,
        startViewX: view.x,
        startViewY: view.y,
        moved: false,
      }
      return
    }

    if (e.button !== 0) return

    if (tool === 'place') {
      addNodeAt(wx, wy, undefined, e.shiftKey)
      return
    }

    if (tool === 'pick-parent') {
      const targetId = hitTestNode(wx, wy)
      if (targetId != null) {
        assignPickedParent(targetId)
      } else {
        setTool('select')
      }
      return
    }

    if (tool === 'remove') {
      const targetNode = hitTestNode(wx, wy)
      if (targetNode != null) {
        deleteNode(targetNode)
        setHoveredRemoveNodeId(null)
        return
      }
      const laneId = hitTestLane(wx, wy)
      if (laneId != null) {
        deleteLane(laneId)
        setHoveredLaneId(null)
      }
      return
    }

    const hitId = hitTestNode(wx, wy)

    // Link Mode: supports BOTH click-click AND click-drag-release!
    if (tool === 'lane') {
      if (hitId != null) {
        if (laneStartNodeId !== null && laneStartNodeId !== hitId) {
          addLane(laneStartNodeId, hitId)
          setLaneStartNodeId(null)
        } else {
          setLaneStartNodeId(hitId)
          dragRef.current = {
            type: 'lane-drag',
            laneSourceId: hitId,
            startX: e.clientX,
            startY: e.clientY,
            startWorldX: wx,
            startWorldY: wy,
            startViewX: view.x,
            startViewY: view.y,
            moved: false,
          }
        }
      } else {
        setLaneStartNodeId(null)
      }
      return
    }

    // Select Mode: click/drag node(s) or marquee box-select on empty space
    if (hitId != null) {
      let groupIds: number[]
      if (e.shiftKey) {
        selectNode(hitId, true)
        const already = selectedNodeIds.includes(hitId)
        groupIds = already ? selectedNodeIds.filter((x) => x !== hitId) : [...selectedNodeIds, hitId]
      } else if (selectedNodeIds.includes(hitId)) {
        groupIds = selectedNodeIds
      } else {
        selectNode(hitId, false)
        groupIds = [hitId]
      }

      if (!isSimulatingOrbits && groupIds.length > 0) {
        pushHistorySnapshot()
        const toMove = new Set<number>(groupIds)
        if (moveChildrenWithParent) {
          // Recursively include all orbiting child nodes so dragging a star moves its whole system!
          let added = true
          while (added) {
            added = false
            for (const n of doc.nodes) {
              if (n.parent_id !== null && toMove.has(n.parent_id) && !toMove.has(n.id)) {
                toMove.add(n.id)
                added = true
              }
            }
          }
        }
        const origins: Record<number, [number, number]> = {}
        for (const id of toMove) {
          const n = doc.nodes.find((x) => x.id === id)
          if (n) origins[id] = [n.position[0], n.position[1]]
        }
        dragRef.current = {
          type: 'nodes',
          nodeOrigins: origins,
          startX: e.clientX,
          startY: e.clientY,
          startWorldX: wx,
          startWorldY: wy,
          startViewX: view.x,
          startViewY: view.y,
          moved: false,
        }
      }
    } else {
      // Marquee box-select on empty space
      if (!e.shiftKey) selectNode(null)
      setMarqueeBox({ x1: wx, y1: wy, x2: wx, y2: wy })
      dragRef.current = {
        type: 'marquee',
        startX: e.clientX,
        startY: e.clientY,
        startWorldX: wx,
        startWorldY: wy,
        startViewX: view.x,
        startViewY: view.y,
        moved: false,
      }
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    setMouseScreen({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    const [wx, wy] = screenToWorld(e.clientX, e.clientY)
    setMouseWorld([wx, wy])

    const drag = dragRef.current
    if (!drag) {
      if (tool === 'remove') {
        const hitN = hitTestNode(wx, wy)
        setHoveredNodeId(null)
        setHoveredRemoveNodeId(hitN)
        setHoveredLaneId(hitN === null ? hitTestLane(wx, wy) : null)
      } else {
        setHoveredRemoveNodeId(null)
        setHoveredLaneId(null)
        setHoveredNodeId(hitTestNode(wx, wy))
      }
      return
    }

    const dxScreen = e.clientX - drag.startX
    const dyScreen = e.clientY - drag.startY
    if (Math.hypot(dxScreen, dyScreen) > 4) drag.moved = true

    if (drag.type === 'pan') {
      setView((v) => ({ ...v, x: drag.startViewX + dxScreen, y: drag.startViewY + dyScreen }))
    } else if (drag.type === 'nodes' && drag.nodeOrigins) {
      const dxWorld = wx - drag.startWorldX
      const dyWorld = wy - drag.startWorldY
      moveNodesByDelta(drag.nodeOrigins, dxWorld, dyWorld)
    } else if (drag.type === 'marquee') {
      setMarqueeBox({ x1: drag.startWorldX, y1: drag.startWorldY, x2: wx, y2: wy })
    } else if (drag.type === 'lane-drag') {
      setHoveredNodeId(hitTestNode(wx, wy))
    }
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag) return

    if (drag.type === 'marquee') {
      if (drag.moved && marqueeBox) {
        const minX = Math.min(marqueeBox.x1, marqueeBox.x2)
        const maxX = Math.max(marqueeBox.x1, marqueeBox.x2)
        const minY = Math.min(marqueeBox.y1, marqueeBox.y2)
        const maxY = Math.max(marqueeBox.y1, marqueeBox.y2)
        const inside = doc.nodes
          .filter(
            (n) =>
              n.position[0] >= minX &&
              n.position[0] <= maxX &&
              n.position[1] >= minY &&
              n.position[1] <= maxY
          )
          .map((n) => n.id)
        selectNodes(inside)
      }
      setMarqueeBox(null)
    } else if (drag.type === 'lane-drag' && drag.moved && drag.laneSourceId != null) {
      const [wx, wy] = screenToWorld(e.clientX, e.clientY)
      const targetId = hitTestNode(wx, wy)
      if (targetId != null && targetId !== drag.laneSourceId) {
        addLane(drag.laneSourceId, targetId)
      }
      setLaneStartNodeId(null)
    }

    dragRef.current = null
  }

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const rect = canvasRef.current!.getBoundingClientRect()
    const sx = e.clientX - rect.left
    const sy = e.clientY - rect.top
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89
    setView((v) => {
      const nextScale = Math.min(3, Math.max(0.18, v.scale * zoomFactor))
      const ratio = nextScale / v.scale
      return {
        scale: nextScale,
        x: sx - (sx - v.x) * ratio,
        y: sy - (sy - v.y) * ratio,
      }
    })
  }

  // Drag-and-drop from Palette Sidebar directly onto canvas!
  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('application/x-gravitywell-filling')) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const filling = e.dataTransfer.getData('application/x-gravitywell-filling')
    if (!filling || !canvasRef.current) return
    e.preventDefault()
    const [wx, wy] = screenToWorld(e.clientX, e.clientY)
    addNodeAt(wx, wy, filling)
  }

  const cursorClass = spacePressed
    ? 'cursor-grab'
    : tool === 'place' || tool === 'pick-parent'
      ? 'cursor-crosshair'
      : tool === 'lane'
        ? 'cursor-cell'
        : tool === 'remove'
          ? 'cursor-not-allowed'
          : hoveredNodeId != null
            ? 'cursor-grab'
            : 'cursor-default'

  const activeHoverNode = useMemo(() => {
    const id = hoveredRemoveNodeId ?? hoveredNodeId
    if (id == null || dragRef.current) return null
    return doc.nodes.find((n) => n.id === id) ?? null
  }, [hoveredNodeId, hoveredRemoveNodeId, doc.nodes])

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onPointerLeave={() => {
        setHoveredNodeId(null)
        setHoveredRemoveNodeId(null)
        setHoveredLaneId(null)
        setMouseScreen(null)
      }}
      className="relative flex-1 h-full overflow-hidden bg-black"
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${cursorClass}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Top-Left Live Map Telemetry HUD (useful editing info in Atlantis typography) */}
      <div className="pointer-events-none absolute top-3 left-4 select-none space-y-1.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 font-atlantis text-[11px] font-bold tracking-[0.18em] text-[#59c8f4] uppercase">
            <span className="atl-pip-gold" />
            {(doc.meta.displayName || 'UNTITLED MAP').toUpperCase()}
          </div>
          <div className="font-atlantis text-[9.5px] tracking-[0.14em] text-[#c4be54] uppercase pl-3.5">
            TOOL: {tool === 'lane' ? 'JUMP LANE' : tool === 'pick-parent' ? 'PICK PARENT' : tool.toUpperCase()} · SYM:{' '}
            {symmetry.toUpperCase()} · {snapToGrid ? `SNAP ${gridSize}U` : 'FREE MOVE'}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-x-4 gap-y-0.5 pl-3.5 font-atlantis text-[9.5px] tabular-nums text-[#d8f6ff]/90">
          {(() => {
            const starCount = doc.nodes.filter((n) => isStarNode(n.filling_name)).length
            const wellCount = doc.nodes.length - starCount
            return (
              <>
                <span>STARS {String(starCount).padStart(2, '0')}</span>
                <span>WELLS {String(wellCount).padStart(3, '0')}</span>
                <span>LANES {String(doc.lanes.length).padStart(3, '0')}</span>
              </>
            )
          })()}
          <span className="text-[#59c8f4]/80">
            {doc.meta.playerCount}P · {doc.meta.teamCount > 0 ? `${doc.meta.teamCount}T` : 'FFA'}
          </span>
          <span className="text-[#59c8f4]/80">
            ORBITS: {doc.meta.canGravityWellsMove ? 'ON' : 'STATIC'}
          </span>
          <span className="text-[#59c8f4]/80">MODS: {String(assets.activeModPaths.length).padStart(2, '0')}</span>
        </div>
      </div>

      {/* Pick Parent Banner */}
      {pickingParentForNodeId != null && (
        <div className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 atl-dialog-frame px-4 py-2 font-atlantis text-[10px] tracking-[0.14em] text-[#e4f8ff]">
          <span className="atl-pip-cyan animate-pulse" />
          <span className="font-bold uppercase">
            SELECT PARENT ORBIT // CLICK STAR OR PLANET FOR NODE #{pickingParentForNodeId}
          </span>
          <button
            type="button"
            onClick={() => setTool('select')}
            className="atl-key px-2 py-0.5 text-[9px] uppercase cursor-pointer"
          >
            CANCEL (ESC)
          </button>
        </div>
      )}

      {/* Pending Wormhole Banner */}
      {pendingWormholeNodeId != null && (
        <div className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 atl-dialog-frame px-4 py-2 font-atlantis text-[10px] tracking-[0.14em] text-[#e4f8ff]">
          <span className="atl-pip-gold animate-pulse" />
          <span className="font-bold uppercase">
            WORMHOLE GATE LOCKED // CLICK MAP TO PLACE EXIT WORMHOLE
          </span>
          <button
            type="button"
            onClick={cancelPendingWormhole}
            className="atl-key px-2 py-0.5 text-[9px] uppercase cursor-pointer"
          >
            CANCEL (ESC)
          </button>
        </div>
      )}

      {/* Live Planet / Star Hover Telemetry Card */}
      {activeHoverNode && mouseScreen && (() => {
        const def = getBodyDef(activeHoverNode.filling_name)
        const parent =
          activeHoverNode.parent_id !== null
            ? doc.nodes.find((n) => n.id === activeHoverNode.parent_id)
            : null
        const orbitR = parent
          ? Math.round(
              Math.hypot(
                activeHoverNode.position[0] - parent.position[0],
                activeHoverNode.position[1] - parent.position[1]
              )
            )
          : null
        const laneCount = doc.lanes.filter(
          (l) => l.node_a === activeHoverNode.id || l.node_b === activeHoverNode.id
        ).length
        const pIdx = activeHoverNode.ownership?.player_index
        const npcName = activeHoverNode.ownership?.npc_filling_name
        const npcDef = npcName ? assets.npcs.find((n) => n.name === npcName) : null
        const artLabel = activeHoverNode.artifact_name
          ? ARTIFACT_OPTIONS.find((a) => a.id === activeHoverNode.artifact_name)?.label ||
            activeHoverNode.artifact_name
          : null
        const tipX = Math.min(size.width - 256, mouseScreen.x + 18)
        const tipY = Math.max(12, Math.min(size.height - 175, mouseScreen.y - 12))

        return (
          <div
            className="pointer-events-none absolute z-40 w-60 atl-dialog-frame px-3 py-2 text-[11px] space-y-1.5"
            style={{ left: tipX, top: tipY }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#5bc8f5]/40 pb-1">
              <div className="font-atlantis text-[10.5px] font-bold text-white uppercase truncate">
                {activeHoverNode.design_name || def.label}
              </div>
              <span className="font-atlantis text-[8.5px] uppercase text-[#c4be54] shrink-0">
                {def.category}
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#59c8f4] truncate">
              #{activeHoverNode.id} · {activeHoverNode.filling_name}
            </div>
            <div className="space-y-0.5 text-[10.5px] text-[#d8f6ff]">
              {typeof pIdx === 'number' ? (
                <div className="flex items-center gap-1.5 font-semibold">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: PLAYER_COLORS[pIdx % PLAYER_COLORS.length] }}
                  />
                  Player {pIdx + 1} Homeworld
                </div>
              ) : npcName ? (
                <div className="text-rose-300 font-semibold">
                  NPC: {npcDef?.label || npcName}
                  {npcDef?.ranges?.rewardRange ? ` (${npcDef.ranges.rewardRange}W Range)` : ''}
                </div>
              ) : (
                <div className="text-[#8ad4f2]">
                  {def.colonizable ? 'Unowned · Colonizable' : 'Unowned · Non-Colonizable'}
                </div>
              )}

              {parent && (
                <div className="text-[#9be0f7]">
                  Orbits: #{parent.id} {parent.design_name || getBodyDef(parent.filling_name).label} (R:{orbitR} ·{' '}
                  {(activeHoverNode.orbit_speed_scalar ?? 0.35).toFixed(2)}x)
                </div>
              )}

              <div className="flex items-center justify-between text-[#8ad4f2] pt-0.5">
                <span>Jump Lanes: {laneCount}</span>
                <span>
                  Pos: ({Math.round(activeHoverNode.position[0])}, {Math.round(activeHoverNode.position[1])})
                </span>
              </div>

              {(activeHoverNode.chance_of_loot ?? 0) > 0 && (
                <div className="text-[#c4be54]">
                  Loot: {Math.round((activeHoverNode.chance_of_loot ?? 0) * 100)}% (Tier{' '}
                  {activeHoverNode.loot_level ?? 0})
                </div>
              )}
              {activeHoverNode.has_artifact && artLabel && (
                <div className="text-amber-300 font-semibold truncate">Artifact: {artLabel}</div>
              )}
            </div>
          </div>
        )
      })()}

      {/* Bottom-left coordinate readout + emergency "where did my star go" recenter button */}
      <div className="pointer-events-auto absolute bottom-3 left-4 flex items-center gap-3 border-l-2 border-b border-t border-[#59c8f4]/75 bg-black/85 px-3.5 py-1.5 font-atlantis text-[10px] tracking-[0.14em] text-[#8ce0ff] tabular-nums">
        <span className="atl-pip-gold" />
        <span>
          {mouseWorld
            ? `X:${String(Math.round(mouseWorld[0])).padStart(4, ' ')}  Y:${String(Math.round(mouseWorld[1])).padStart(4, ' ')}`
            : 'X:   0  Y:   0'}
        </span>
        <span className="text-[#59c8f4]/40">//</span>
        <span>ZOOM {Math.round(view.scale * 100)}%</span>
        {selectedNodeIds.length > 1 && (
          <>
            <span className="text-[#59c8f4]/40">//</span>
            <span className="text-[#c4be54] font-bold">{selectedNodeIds.length} SELECTED</span>
          </>
        )}
        <span className="text-[#59c8f4]/40">//</span>
        <button
          type="button"
          onClick={fitView}
          className="text-white hover:text-[#72e6ff] font-bold uppercase cursor-pointer"
        >
          RECENTER
        </button>
      </div>
    </div>
  )
}

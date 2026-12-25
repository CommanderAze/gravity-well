import type { MapDocument, MapNode, NpcFillingDef } from '../types/scenario'
import { getBodyDef, isStarNode, PLAYER_COLORS } from './bodyRegistry'

// eyeballed against ~12 vanilla maps in-game: 35 chart units ≈ 1 Sins 2 well-range unit.
// close enough for government work (and pirate raid paranoia).
export const CHART_UNITS_PER_WELL_RANGE = 35

export function computeSimulatedPositions(
  nodes: MapNode[],
  orbitTime: number
): Map<number, [number, number]> {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  const resolved = new Map<number, [number, number]>()

  // future me (Aze): do NOT remove the depth > 5 guard or somebody WILL make two moons orbit
  // each other and turn Electron into a space heater.
  const resolve = (node: MapNode, depth = 0): [number, number] => {
    const cached = resolved.get(node.id)
    if (cached) return cached
    if (orbitTime === 0 || node.parent_id === null || !nodeMap.has(node.parent_id) || depth > 5) {
      resolved.set(node.id, node.position)
      return node.position
    }
    const parent = nodeMap.get(node.parent_id)!
    const parentSimPos = resolve(parent, depth + 1)
    const dx = node.position[0] - parent.position[0]
    const dy = node.position[1] - parent.position[1]
    const radius = Math.hypot(dx, dy)
    if (radius < 1) {
      resolved.set(node.id, parentSimPos)
      return parentSimPos
    }
    const speed = node.orbit_speed_scalar ?? 0.35
    const dir = (node.chance_of_retrograde_orbit ?? 0) >= 0.5 ? -1 : 1
    const omega = dir * speed * (120 / Math.max(radius, 80))
    const baseAngle = Math.atan2(dy, dx)
    const nextAngle = baseAngle + omega * orbitTime
    const pos: [number, number] = [
      parentSimPos[0] + Math.cos(nextAngle) * radius,
      parentSimPos[1] + Math.sin(nextAngle) * radius,
    ]
    resolved.set(node.id, pos)
    return pos
  }

  for (const n of nodes) resolve(n)
  return resolved
}

function computeHopDistances(doc: MapDocument, startNodeId: number): Map<number, number> {
  const adj = new Map<number, number[]>()
  for (const n of doc.nodes) adj.set(n.id, [])
  for (const l of doc.lanes) {
    adj.get(l.node_a)?.push(l.node_b)
    adj.get(l.node_b)?.push(l.node_a)
  }
  const dist = new Map<number, number>([[startNodeId, 0]])
  const q = [startNodeId]
  while (q.length > 0) {
    const u = q.shift()!
    const d = dist.get(u)!
    if (d >= 4) continue
    for (const v of adj.get(u) || []) {
      if (!dist.has(v)) {
        dist.set(v, d + 1)
        q.push(v)
      }
    }
  }
  return dist
}

export const ORBIT_PARENT_COLORS = [
  '#38bdf8', // Cyan
  '#fbbf24', // Amber
  '#34d399', // Emerald
  '#c084fc', // Violet
  '#fb7185', // Rose
  '#fb923c', // Orange
  '#60a5fa', // Blue
  '#f472b6', // Pink
  '#2dd4bf', // Teal
  '#a3e635', // Lime
] as const

export function getParentOrbitColorMap(nodes: MapNode[]): Map<number, string> {
  const parentIds = Array.from(
    new Set(
      nodes
        .map((n) => n.parent_id)
        .filter((pid): pid is number => pid !== null)
    )
  ).sort((a, b) => a - b)
  const map = new Map<number, string>()
  parentIds.forEach((pid, idx) => {
    map.set(pid, ORBIT_PARENT_COLORS[idx % ORBIT_PARENT_COLORS.length])
  })
  return map
}

export interface DrawOptions {
  showGrid?: boolean
  gridSize?: number
  showOrbitRings?: boolean
  showNpcRanges?: boolean
  showJumpRangeOverlay?: boolean
  highlightPlayerPlanets?: boolean
  customRangeWells?: number
  npcs?: NpcFillingDef[]
  selectedNodeId?: number | null
  selectedNodeIds?: number[]
  hoveredNodeId?: number | null
  hoveredRemoveNodeId?: number | null
  hoveredLaneId?: number | null
  laneStartNodeId?: number | null
  pendingWormholeNodeId?: number | null
  pickingParentForNodeId?: number | null
  mouseWorld?: [number, number] | null
  marqueeBox?: { x1: number; y1: number; x2: number; y2: number } | null
  orbitTime?: number
  imageCache: Map<string, HTMLImageElement>
  forThumbnail?: boolean
}

const JUMP_RING_COLORS = ['#22d3ee', '#38bdf8', '#a855f7', '#f59e0b']

export function drawGalaxyScene(
  ctx: CanvasRenderingContext2D,
  doc: MapDocument,
  view: { x: number; y: number; scale: number; width: number; height: number },
  opts: DrawOptions
) {
  const { width, height, x: offsetX, y: offsetY, scale } = view
  const simPositions = computeSimulatedPositions(doc.nodes, opts.orbitTime ?? 0)
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]))
  const npcByName = new Map((opts.npcs || []).map((n) => [n.name, n]))

  // pitch-black space canvas so the cyan astrogation lines actually pop
  ctx.fillStyle = opts.forThumbnail ? '#050811' : '#000000'
  ctx.fillRect(0, 0, width, height)

  // subtle volumetric teal wash behind the galaxy center (fades to pure black at the rim)
  if (!opts.forThumbnail) {
    const cxScreen = offsetX
    const cyScreen = offsetY
    const glowR = Math.max(width, height) * 0.62
    const mainGlow = ctx.createRadialGradient(cxScreen, cyScreen, 20, cxScreen, cyScreen, glowR)
    mainGlow.addColorStop(0, 'rgba(18, 118, 168, 0.34)')
    mainGlow.addColorStop(0.45, 'rgba(10, 68, 104, 0.18)')
    mainGlow.addColorStop(0.78, 'rgba(4, 26, 44, 0.06)')
    mainGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = mainGlow
    ctx.fillRect(0, 0, width, height)
  }

  ctx.save()
  ctx.translate(offsetX, offsetY)
  ctx.scale(scale, scale)

  // 1. world-space blueprint grid (pans & zooms WITH the stars like a real starchart, not wallpaper)
  if (opts.showGrid && !opts.forThumbnail) {
    const gs = opts.gridSize || 40
    const left = Math.floor(-offsetX / scale / gs) * gs - gs
    const top = Math.floor(-offsetY / scale / gs) * gs - gs
    const right = left + width / scale + gs * 3
    const bottom = top + height / scale + gs * 3
    const majorStep = gs * 4

    // fine uniform square grid lines
    ctx.strokeStyle = 'rgba(46, 162, 222, 0.14)'
    ctx.lineWidth = 1 / scale
    ctx.beginPath()
    for (let gx = left; gx <= right; gx += gs) {
      if (Math.round(gx) % majorStep === 0) continue
      ctx.moveTo(gx, top)
      ctx.lineTo(gx, bottom)
    }
    for (let gy = top; gy <= bottom; gy += gs) {
      if (Math.round(gy) % majorStep === 0) continue
      ctx.moveTo(left, gy)
      ctx.lineTo(right, gy)
    }
    ctx.stroke()

    // Major grid lines every 4 cells
    ctx.strokeStyle = 'rgba(84, 198, 248, 0.28)'
    ctx.lineWidth = 1.15 / scale
    ctx.beginPath()
    const firstMajorX = Math.floor(left / majorStep) * majorStep
    const firstMajorY = Math.floor(top / majorStep) * majorStep
    for (let gx = firstMajorX; gx <= right; gx += majorStep) {
      ctx.moveTo(gx, top)
      ctx.lineTo(gx, bottom)
    }
    for (let gy = firstMajorY; gy <= bottom; gy += majorStep) {
      ctx.moveTo(left, gy)
      ctx.lineTo(right, gy)
    }
    ctx.stroke()

    // Origin primary crosshairs
    ctx.strokeStyle = 'rgba(130, 228, 255, 0.42)'
    ctx.lineWidth = 1.4 / scale
    ctx.beginPath()
    ctx.moveTo(left, 0)
    ctx.lineTo(right, 0)
    ctx.moveTo(0, top)
    ctx.lineTo(0, bottom)
    ctx.stroke()
  }

  // vignette has to reset DPR transform first or HiDPI monitors draw a tiny postage-stamp fade in the corner.
  // learned that one the hard way at 1:30am.
  if (!opts.forThumbnail) {
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const dpr = ctx.canvas.width / Math.max(1, width)
    ctx.scale(dpr, dpr)
    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.34,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.68
    )
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vig.addColorStop(0.75, 'rgba(0, 0, 0, 0.35)')
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.88)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  // 1.5 NPC Ability & Raid Range Overlays (Editor only)
  if (opts.showNpcRanges && !opts.forThumbnail) {
    for (const node of doc.nodes) {
      const npcName = node.ownership?.npc_filling_name
      if (!npcName) continue
      const pos = simPositions.get(node.id)!
      const npcDef = npcByName.get(npcName)
      const rewardRange = npcDef?.ranges?.rewardRange ?? (npcName === 'pirate' ? 10 : 20)
      const isFriendly = node.ownership?.npc_filling_type === 'friendly_faction'
      const radiusPx = rewardRange * CHART_UNITS_PER_WELL_RANGE

      ctx.save()
      ctx.fillStyle = isFriendly ? 'rgba(16, 185, 129, 0.05)' : 'rgba(244, 63, 94, 0.06)'
      ctx.strokeStyle = isFriendly ? 'rgba(16, 185, 129, 0.42)' : 'rgba(244, 63, 94, 0.45)'
      ctx.lineWidth = 1.5 / scale
      ctx.setLineDash([8 / scale, 6 / scale])
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], radiusPx, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.setLineDash([])

      const claimRaid = npcDef?.ranges?.raidTypes?.find((r) => r.maxJumpDistance <= 4)
      const tag = `${npcDef?.label || npcName} · Ability Range ${rewardRange}W${
        claimRaid ? ` · Raid ${claimRaid.maxJumpDistance}J` : ''
      }`
      ctx.fillStyle = isFriendly ? 'rgba(110, 231, 183, 0.9)' : 'rgba(253, 164, 175, 0.9)'
      ctx.font = `600 ${Math.max(10, 11 / Math.sqrt(scale))}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(tag, pos[0], pos[1] - radiusPx - 4 / scale)
      ctx.restore()
    }
  }

  // 1.6 Custom Range Ruler Ring from Selected Node
  if (
    !opts.forThumbnail &&
    opts.customRangeWells &&
    opts.customRangeWells > 0 &&
    opts.selectedNodeId != null
  ) {
    const selPos = simPositions.get(opts.selectedNodeId)
    if (selPos) {
      const rPx = opts.customRangeWells * CHART_UNITS_PER_WELL_RANGE
      ctx.save()
      ctx.fillStyle = 'rgba(34, 211, 238, 0.05)'
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)'
      ctx.lineWidth = 1.6 / scale
      ctx.setLineDash([6 / scale, 4 / scale])
      ctx.beginPath()
      ctx.arc(selPos[0], selPos[1], rPx, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.setLineDash([])
      ctx.fillStyle = '#67e8f9'
      ctx.font = `600 ${Math.max(10, 11 / Math.sqrt(scale))}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.fillText(`Ruler: ${opts.customRangeWells}W (${rPx}u)`, selPos[0], selPos[1] - rPx - 4 / scale)
      ctx.restore()
    }
  }

  // 2. Refined Tactical Orbital Tracks (color-coded per Parent Star / Planet, with directional motion chevrons!)
  const parentColorMap = getParentOrbitColorMap(doc.nodes)
  if (opts.showOrbitRings) {
    for (const node of doc.nodes) {
      if (node.parent_id === null || !nodeMap.has(node.parent_id)) continue
      const parentPos = simPositions.get(node.parent_id)!
      const nodePos = simPositions.get(node.id)!
      const dx = nodePos[0] - parentPos[0]
      const dy = nodePos[1] - parentPos[1]
      const r = Math.hypot(dx, dy)
      if (r < 4) continue
      const parentColor = parentColorMap.get(node.parent_id) || '#38bdf8'
      const isHighlighted =
        !opts.forThumbnail &&
        (node.id === opts.selectedNodeId ||
          node.id === opts.hoveredNodeId ||
          node.parent_id === opts.selectedNodeId ||
          (opts.selectedNodeIds?.includes(node.id) ?? false))
      const isDirectFocus =
        !opts.forThumbnail && (node.id === opts.selectedNodeId || node.id === opts.hoveredNodeId)

      ctx.save()
      ctx.strokeStyle = parentColor

      // Hairline continuous inner track (subtle structural ring)
      ctx.globalAlpha = opts.forThumbnail ? 0.14 : isHighlighted ? 0.34 : 0.12
      ctx.lineWidth = (isHighlighted ? 1.1 : 0.9) / scale
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(parentPos[0], parentPos[1], r, 0, Math.PI * 2)
      ctx.stroke()

      // Segmented outer orbital arc dashes (crisp astrogation track feel)
      ctx.globalAlpha = opts.forThumbnail ? 0.2 : isHighlighted ? 0.72 : 0.28
      ctx.lineWidth = (isHighlighted ? 1.8 : 1.15) / scale
      ctx.setLineDash([14 / scale, 8 / scale, 3 / scale, 8 / scale])
      ctx.beginPath()
      ctx.arc(parentPos[0], parentPos[1], r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])

      // Subtle orbital direction chevrons (shows clockwise vs retrograde orbit direction!)
      if (!opts.forThumbnail && r > 45) {
        const bodyAngle = Math.atan2(dy, dx)
        const dir = (node.chance_of_retrograde_orbit ?? 0) >= 0.5 ? -1 : 1
        const chevronOffsets = [0.45 * dir, Math.PI + 0.45 * dir]
        const sz = (isHighlighted ? 5.5 : 4) / scale
        ctx.fillStyle = parentColor
        ctx.globalAlpha = isHighlighted ? 0.88 : 0.42
        for (const off of chevronOffsets) {
          const a = bodyAngle + off
          const cx = parentPos[0] + Math.cos(a) * r
          const cy = parentPos[1] + Math.sin(a) * r
          // Tangent heading along orbit direction
          const tangent = a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2)
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(tangent)
          ctx.beginPath()
          ctx.moveTo(sz, 0)
          ctx.lineTo(-sz * 0.75, -sz * 0.65)
          ctx.lineTo(-sz * 0.35, 0)
          ctx.lineTo(-sz * 0.75, sz * 0.65)
          ctx.closePath()
          ctx.fill()
          ctx.restore()
        }
      }

      // Fine tick marks + radial tether + speed readout when directly selected or hovered
      if (isDirectFocus) {
        ctx.globalAlpha = 0.55
        ctx.lineWidth = 1.1 / scale
        const tickCount = 24
        for (let i = 0; i < tickCount; i++) {
          const a = (i * Math.PI * 2) / tickCount
          const tLen = (i % 6 === 0 ? 6 : 3) / scale
          ctx.beginPath()
          ctx.moveTo(parentPos[0] + Math.cos(a) * (r - tLen), parentPos[1] + Math.sin(a) * (r - tLen))
          ctx.lineTo(parentPos[0] + Math.cos(a) * (r + tLen), parentPos[1] + Math.sin(a) * (r + tLen))
          ctx.stroke()
        }

        // Radial attachment tether line from parent -> node
        ctx.globalAlpha = 0.62
        ctx.lineWidth = 1.25 / scale
        ctx.setLineDash([4 / scale, 4 / scale])
        ctx.beginPath()
        ctx.moveTo(parentPos[0], parentPos[1])
        ctx.lineTo(nodePos[0], nodePos[1])
        ctx.stroke()
        ctx.setLineDash([])

        // Subtle mid-tether telemetry tag (radius + speed)
        const midX = (parentPos[0] + nodePos[0]) / 2
        const midY = (parentPos[1] + nodePos[1]) / 2
        const spd = (node.orbit_speed_scalar ?? 0.35).toFixed(2)
        const retro = (node.chance_of_retrograde_orbit ?? 0) >= 0.5 ? ' CCW' : ''
        ctx.globalAlpha = 0.9
        ctx.fillStyle = parentColor
        ctx.font = `600 ${Math.max(9.5, 10 / Math.sqrt(scale))}px "Orbitron", system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(`R:${Math.round(r)} · ${spd}x${retro}`, midX, midY - 4 / scale)
      }

      ctx.restore()
    }
    ctx.setLineDash([])
  }

  // Compute jump hops if Jump Range Overlay is enabled
  const hopDistances =
    !opts.forThumbnail && opts.showJumpRangeOverlay && opts.selectedNodeId != null
      ? computeHopDistances(doc, opts.selectedNodeId)
      : null

  // 3. Phase lanes
  for (const lane of doc.lanes) {
    const posA = simPositions.get(lane.node_a)
    const posB = simPositions.get(lane.node_b)
    if (!posA || !posB) continue

    const isCutHover = !opts.forThumbnail && opts.hoveredLaneId === lane.id

    ctx.save()
    if (isCutHover) {
      ctx.strokeStyle = '#fb7185'
      ctx.lineWidth = 4.2 / scale
      ctx.shadowColor = '#f43f5e'
      ctx.shadowBlur = 10
    } else if (lane.type === 'wormhole') {
      ctx.strokeStyle = '#22d3ee'
      ctx.lineWidth = 2.2 / scale
      ctx.setLineDash([8 / scale, 6 / scale])
    } else if (lane.type === 'star') {
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 2.6 / scale
      ctx.setLineDash([12 / scale, 5 / scale])
    } else if (hopDistances && hopDistances.has(lane.node_a) && hopDistances.has(lane.node_b)) {
      const maxH = Math.max(hopDistances.get(lane.node_a)!, hopDistances.get(lane.node_b)!)
      ctx.strokeStyle = JUMP_RING_COLORS[Math.min(maxH - 1, JUMP_RING_COLORS.length - 1)] || '#38bdf8'
      ctx.lineWidth = 2.4 / scale
    } else {
      ctx.strokeStyle = opts.forThumbnail ? 'rgba(148, 197, 255, 0.55)' : 'rgba(148, 197, 255, 0.42)'
      ctx.lineWidth = 1.8 / scale
    }
    ctx.beginPath()
    ctx.moveTo(posA[0], posA[1])
    ctx.lineTo(posB[0], posB[1])
    ctx.stroke()
    ctx.restore()
  }

  // Live rubber-band preview for Jump Lane linking, paired Wormhole placement, OR Pick-Parent
  const rubberOriginId =
    opts.laneStartNodeId ?? opts.pendingWormholeNodeId ?? opts.pickingParentForNodeId
  if (rubberOriginId != null && opts.mouseWorld && !opts.forThumbnail) {
    const startPos = simPositions.get(rubberOriginId)
    if (startPos) {
      ctx.save()
      ctx.strokeStyle =
        opts.pickingParentForNodeId != null
          ? '#c084fc'
          : opts.pendingWormholeNodeId != null
            ? '#22d3ee'
            : '#38bdf8'
      ctx.lineWidth = (opts.pendingWormholeNodeId != null || opts.pickingParentForNodeId != null ? 2.6 : 2) / scale
      ctx.setLineDash([8 / scale, 5 / scale])
      ctx.beginPath()
      ctx.moveTo(startPos[0], startPos[1])
      ctx.lineTo(opts.mouseWorld[0], opts.mouseWorld[1])
      ctx.stroke()
      ctx.restore()
    }
  }

  // 4. Nodes
  const orderedNodes = [...doc.nodes].sort((a, b) => {
    const sa = isStarNode(a.filling_name) ? 0 : 1
    const sb = isStarNode(b.filling_name) ? 0 : 1
    return sa - sb
  })

  for (const node of orderedNodes) {
    const pos = simPositions.get(node.id)!
    const def = getBodyDef(node.filling_name)
    const r = def.radius
    const isSelected =
      !opts.forThumbnail &&
      (node.id === opts.selectedNodeId || (opts.selectedNodeIds?.includes(node.id) ?? false))
    const isHovered = node.id === opts.hoveredNodeId && !opts.forThumbnail
    const isLaneStart = node.id === opts.laneStartNodeId && !opts.forThumbnail

    if (def.category === 'star') {
      const glow = ctx.createRadialGradient(pos[0], pos[1], r * 0.2, pos[0], pos[1], r * 2.4)
      glow.addColorStop(0, `${def.color}66`)
      glow.addColorStop(0.5, `${def.color}1f`)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r * 2.4, 0, Math.PI * 2)
      ctx.fill()
    }

    // Orbit-parent indicator ring so each star/parent's orbit color is immediately clear
    if (opts.showOrbitRings && !opts.forThumbnail && parentColorMap.has(node.id)) {
      const pOrbitColor = parentColorMap.get(node.id)!
      ctx.save()
      ctx.strokeStyle = pOrbitColor
      ctx.globalAlpha = 0.75
      ctx.lineWidth = 2 / scale
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r + 3, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    const pIdx = node.ownership?.player_index
    const isPlayerOwned = typeof pIdx === 'number'

    // Dim non-player wells slightly when "Highlight Player Planets" beacon mode is active!
    if (!opts.forThumbnail && opts.highlightPlayerPlanets && !isPlayerOwned && def.category !== 'star') {
      ctx.save()
      ctx.globalAlpha = 0.35
    }

    const img = opts.imageCache.get(node.filling_name)
    if (img && img.complete && img.naturalWidth > 0) {
      const size = def.category === 'star' ? r * 3.1 : r * 2.2
      ctx.drawImage(img, pos[0] - size / 2, pos[1] - size / 2, size, size)
    } else {
      const sphere = ctx.createRadialGradient(
        pos[0] - r * 0.3,
        pos[1] - r * 0.3,
        r * 0.15,
        pos[0],
        pos[1],
        r
      )
      sphere.addColorStop(0, '#ffffff')
      sphere.addColorStop(0.35, def.color)
      sphere.addColorStop(1, '#0f172a')
      ctx.fillStyle = sphere
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = 1.2 / scale
      ctx.stroke()
    }

    if (!opts.forThumbnail && opts.highlightPlayerPlanets && !isPlayerOwned && def.category !== 'star') {
      ctx.restore()
    }

    if (isPlayerOwned) {
      const pColor = PLAYER_COLORS[pIdx % PLAYER_COLORS.length]
      ctx.strokeStyle = pColor
      ctx.lineWidth = 2.8 / scale
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r + 5, 0, Math.PI * 2)
      ctx.stroke()

      // Prominent Player Beacon Target Reticle when Highlight Players mode is toggled ON!
      if (!opts.forThumbnail && opts.highlightPlayerPlanets) {
        ctx.save()
        const beaconR = r + 24 / Math.sqrt(scale)
        ctx.strokeStyle = pColor
        ctx.fillStyle = `${pColor}24`
        ctx.lineWidth = 2.4 / scale
        ctx.shadowColor = pColor
        ctx.shadowBlur = 14
        ctx.beginPath()
        ctx.arc(pos[0], pos[1], beaconR, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        // 4 cardinal targeting brackets
        ctx.shadowBlur = 0
        ctx.lineWidth = 2.2 / scale
        for (let b = 0; b < 4; b++) {
          const a = (b * Math.PI) / 2
          ctx.beginPath()
          ctx.moveTo(pos[0] + Math.cos(a) * (beaconR - 5 / scale), pos[1] + Math.sin(a) * (beaconR - 5 / scale))
          ctx.lineTo(pos[0] + Math.cos(a) * (beaconR + 8 / scale), pos[1] + Math.sin(a) * (beaconR + 8 / scale))
          ctx.stroke()
        }
        ctx.restore()
      }

      const bx = pos[0] + r + 4
      const by = pos[1] - r - 4
      const br = opts.forThumbnail ? 13 : opts.highlightPlayerPlanets ? 14 : 11
      ctx.fillStyle = pColor
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#070b14'
      ctx.lineWidth = 2 / scale
      ctx.stroke()

      ctx.fillStyle = '#070b14'
      ctx.font = `700 ${opts.forThumbnail ? 13 : opts.highlightPlayerPlanets ? 13 : 11}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`P${pIdx + 1}`, bx, by + 0.5)
    } else if (node.ownership?.npc_filling_name) {
      const npcColor = node.ownership.npc_filling_type === 'friendly_faction' ? '#10b981' : '#ef4444'
      ctx.strokeStyle = npcColor
      ctx.lineWidth = 2.2 / scale
      ctx.setLineDash([4 / scale, 3 / scale])
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r + 5, 0, Math.PI * 2)
      ctx.stroke()
      ctx.setLineDash([])
    }

    // Jump distance badge (1J, 2J, 3J, 4J)
    if (hopDistances && hopDistances.has(node.id)) {
      const h = hopDistances.get(node.id)!
      if (h > 0) {
        const jColor = JUMP_RING_COLORS[Math.min(h - 1, JUMP_RING_COLORS.length - 1)]
        const jx = pos[0] + r + 4
        const jy = pos[1] + r + 2
        ctx.fillStyle = '#070b14'
        ctx.strokeStyle = jColor
        ctx.lineWidth = 1.6 / scale
        ctx.beginPath()
        ctx.arc(jx, jy, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = jColor
        ctx.font = `700 9.5px system-ui, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(`${h}J`, jx, jy + 0.5)
      }
    }

    if (node.has_artifact && !opts.forThumbnail) {
      const ax = pos[0] - r - 2
      const ay = pos[1] - r - 2
      ctx.fillStyle = '#fbbf24'
      ctx.beginPath()
      ctx.moveTo(ax, ay - 6)
      ctx.lineTo(ax + 5, ay)
      ctx.lineTo(ax, ay + 6)
      ctx.lineTo(ax - 5, ay)
      ctx.closePath()
      ctx.fill()
    }

    const isRemoveHover = !opts.forThumbnail && opts.hoveredRemoveNodeId === node.id
    if (isRemoveHover) {
      ctx.save()
      ctx.strokeStyle = '#fb7185'
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)'
      ctx.lineWidth = 3 / scale
      ctx.shadowColor = '#f43f5e'
      ctx.shadowBlur = 12
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r + 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    } else if (isSelected || isHovered || isLaneStart) {
      ctx.strokeStyle = isLaneStart ? '#22d3ee' : isSelected ? '#38bdf8' : 'rgba(226, 232, 240, 0.55)'
      ctx.lineWidth = (isSelected || isLaneStart ? 2.5 : 1.5) / scale
      ctx.beginPath()
      ctx.arc(pos[0], pos[1], r + 10, 0, Math.PI * 2)
      ctx.stroke()
    }

    if (!opts.forThumbnail && scale >= 0.45) {
      ctx.fillStyle = isSelected ? '#e0f2fe' : 'rgba(203, 213, 225, 0.75)'
      ctx.font = `500 ${Math.max(10, 11 / Math.sqrt(scale))}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(node.design_name || def.label, pos[0], pos[1] + r + 8)
    }
  }

  // 5. Marquee Box-Selection Rectangle
  if (opts.marqueeBox && !opts.forThumbnail) {
    const rx = Math.min(opts.marqueeBox.x1, opts.marqueeBox.x2)
    const ry = Math.min(opts.marqueeBox.y1, opts.marqueeBox.y2)
    const rw = Math.abs(opts.marqueeBox.x2 - opts.marqueeBox.x1)
    const rh = Math.abs(opts.marqueeBox.y2 - opts.marqueeBox.y1)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)'
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)'
    ctx.lineWidth = 1.5 / scale
    ctx.setLineDash([5 / scale, 4 / scale])
    ctx.fillRect(rx, ry, rw, rh)
    ctx.strokeRect(rx, ry, rw, rh)
    ctx.setLineDash([])
  }

  ctx.restore()
}

export async function renderMapPicturePng(
  doc: MapDocument,
  imageCache: Map<string, HTMLImageElement>
): Promise<{ bytes: Uint8Array; dataUrl: string }> {
  const width = 800
  const height = 775
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const n of doc.nodes) {
    const r = getBodyDef(n.filling_name).radius + 36
    minX = Math.min(minX, n.position[0] - r)
    minY = Math.min(minY, n.position[1] - r)
    maxX = Math.max(maxX, n.position[0] + r)
    maxY = Math.max(maxY, n.position[1] + r)
  }

  if (!isFinite(minX)) {
    minX = -300
    maxX = 300
    minY = -300
    maxY = 300
  }

  const worldW = Math.max(200, maxX - minX)
  const worldH = Math.max(200, maxY - minY)
  const pad = 48
  const scale = Math.min((width - pad * 2) / worldW, (height - pad * 2) / worldH)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const offsetX = width / 2 - cx * scale
  const offsetY = height / 2 - cy * scale

  drawGalaxyScene(
    ctx,
    doc,
    { x: offsetX, y: offsetY, scale, width, height },
    {
      showGrid: false,
      showOrbitRings: true,
      imageCache,
      forThumbnail: true,
    }
  )

  const dataUrl = canvas.toDataURL('image/png')
  const base64 = dataUrl.split(',')[1] || ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return { bytes, dataUrl }
}

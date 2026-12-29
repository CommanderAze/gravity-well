import { create } from 'zustand'
import type {
  LaneType,
  LoadedGameAssets,
  MapDocument,
  MapNode,
  MirrorOperation,
  PhaseLane,
  ScenarioMetadata,
  SymmetryMode,
} from '../types/scenario'
import { isStarNode } from '../utils/bodyRegistry'
import { createStarterDuelMap } from '../utils/templates'
import type { MapPackConfig, MapPackEntry } from '../utils/scenarioCodec'

export type EditorTool = 'select' | 'place' | 'lane' | 'remove' | 'pick-parent'

// because losing a 2-hour map to a random SolarForge crash is literally why this app exists
const AUTOSAVE_KEY = 'gravitywell.autosave.v1'
const MAX_HISTORY = 60

// JSON round-trip clone. pretty? no. zero sneaky shared-reference bugs in undo/redo? every single time.
function cloneDoc(doc: MapDocument): MapDocument {
  return JSON.parse(JSON.stringify(doc))
}

function loadAutosave(): MapDocument {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.lanes) && parsed.meta) {
        return parsed
      }
    }
  } catch {
    // ignore
  }
  return createStarterDuelMap()
}

function saveAutosave(doc: MapDocument) {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(doc))
  } catch {
    // ignore
  }
}

function getSymmetryTransforms(
  mode: SymmetryMode
): ((pos: [number, number]) => [number, number])[] {
  switch (mode) {
    case 'rotational-2':
      return [(p) => p, ([x, y]) => [-x, -y]]
    case 'rotational-3':
      return [0, 1, 2].map((k) => {
        const rad = (k * Math.PI * 2) / 3
        const c = Math.cos(rad)
        const s = Math.sin(rad)
        return ([x, y]) => [Math.round(x * c - y * s), Math.round(x * s + y * c)]
      })
    case 'rotational-4':
      return [
        (p) => p,
        ([x, y]) => [-y, x],
        ([x, y]) => [-x, -y],
        ([x, y]) => [y, -x],
      ]
    case 'rotational-6':
      return [0, 1, 2, 3, 4, 5].map((k) => {
        const rad = (k * Math.PI * 2) / 6
        const c = Math.cos(rad)
        const s = Math.sin(rad)
        return ([x, y]) => [Math.round(x * c - y * s), Math.round(x * s + y * c)]
      })
    case 'mirror-x':
      return [(p) => p, ([x, y]) => [-x, y]]
    case 'mirror-y':
      return [(p) => p, ([x, y]) => [x, -y]]
    default:
      return [(p) => p]
  }
}

interface EditorState {
  doc: MapDocument
  docLoadVersion: number
  past: MapDocument[]
  future: MapDocument[]
  clipboardNodes: MapNode[]
  clipboardLanes: PhaseLane[]
  selectedNodeId: number | null
  selectedNodeIds: number[]
  selectedLaneId: number | null
  tool: EditorTool
  placingFillingName: string
  pendingWormholeNodeId: number | null
  pickingParentForNodeId: number | null
  laneType: LaneType
  laneStartNodeId: number | null
  symmetry: SymmetryMode
  showGrid: boolean
  snapToGrid: boolean
  gridSize: number
  showOrbitRings: boolean
  moveChildrenWithParent: boolean
  showNpcRanges: boolean
  showJumpRangeOverlay: boolean
  highlightPlayerPlanets: boolean
  customRangeWells: number // 0 = off, else well-range units (e.g., 10, 20, 30)
  isSimulatingOrbits: boolean
  orbitTime: number
  assets: LoadedGameAssets
  statusMessage: string | null
  mapPackMeta: MapPackConfig
  mapPackEntries: MapPackEntry[]

  // Actions
  updateMapPackMeta: (patch: Partial<MapPackConfig>) => void
  addMapPackEntry: (entry: MapPackEntry) => void
  updateMapPackEntry: (id: string, patch: Partial<MapPackEntry>) => void
  removeMapPackEntry: (id: string) => void
  moveMapPackEntry: (id: string, direction: -1 | 1) => void
  clearMapPack: () => void
  setAssets: (assets: LoadedGameAssets) => void
  setStatusMessage: (msg: string | null) => void
  setTool: (tool: EditorTool) => void
  setPlacingFillingName: (filling: string) => void
  cancelPendingWormhole: () => void
  startPickParent: (nodeId: number) => void
  assignPickedParent: (parentId: number) => void
  setLaneType: (type: LaneType) => void
  setLaneStartNodeId: (id: number | null) => void
  setSymmetry: (mode: SymmetryMode) => void
  setShowGrid: (v: boolean) => void
  setSnapToGrid: (v: boolean) => void
  setGridSize: (v: number) => void
  setShowOrbitRings: (v: boolean) => void
  setMoveChildrenWithParent: (v: boolean) => void
  setShowNpcRanges: (v: boolean) => void
  setShowJumpRangeOverlay: (v: boolean) => void
  setHighlightPlayerPlanets: (v: boolean) => void
  setCustomRangeWells: (v: number) => void
  setIsSimulatingOrbits: (v: boolean) => void
  advanceOrbitTime: (dt: number) => void
  resetOrbitTime: () => void

  selectNode: (id: number | null, additive?: boolean) => void
  selectNodes: (ids: number[]) => void
  selectLane: (id: number | null) => void
  loadDocument: (doc: MapDocument, label?: string) => void
  updateMeta: (patch: Partial<ScenarioMetadata>) => void
  addNodeAt: (x: number, y: number, fillingName?: string, keepPlacing?: boolean) => void
  moveNode: (id: number, x: number, y: number, recordHistory?: boolean) => void
  moveNodesByDelta: (
    origins: Record<number, [number, number]>,
    dx: number,
    dy: number
  ) => void
  pushHistorySnapshot: () => void
  updateNode: (id: number, patch: Partial<MapNode>) => void
  deleteNode: (id: number) => void
  deleteSelectedNodes: () => void
  copySelectedNode: () => void
  pasteNode: () => void
  duplicateSelectedNode: () => void
  mirrorMap: (op: MirrorOperation) => void
  addLane: (nodeA: number, nodeB: number, type?: LaneType) => void
  deleteLane: (id: number) => void
  undo: () => void
  redo: () => void
}

const initialDoc = loadAutosave()

export const useEditorStore = create<EditorState>((set, get) => ({
  doc: initialDoc,
  docLoadVersion: 0,
  past: [],
  future: [],
  clipboardNodes: [],
  clipboardLanes: [],
  selectedNodeId: initialDoc.nodes[0]?.id ?? null,
  selectedNodeIds: initialDoc.nodes[0] ? [initialDoc.nodes[0].id] : [],
  selectedLaneId: null,
  tool: 'select',
  placingFillingName: 'random_terran_planet',
  pendingWormholeNodeId: null,
  pickingParentForNodeId: null,
  laneType: 'normal',
  laneStartNodeId: null,
  symmetry: 'none',
  showGrid: true,
  snapToGrid: true,
  gridSize: 40,
  showOrbitRings: true,
  moveChildrenWithParent: true,
  showNpcRanges: true,
  showJumpRangeOverlay: false,
  highlightPlayerPlanets: false,
  customRangeWells: 0,
  isSimulatingOrbits: false,
  orbitTime: 0,
  assets: {
    sins2Path: null,
    found: false,
    skyboxes: ['skybox_random'],
    npcs: [],
    customBodyTypes: [],
    customArtifacts: [],
    icons: {},
    vanillaScenarios: [],
    loadedIconCount: 0,
    installedMods: [],
    activeModPaths: [],
  },
  statusMessage: null,
  mapPackMeta: {
    packSlug: 'commander_aze_map_pack',
    displayName: 'Custom Sins 2 Map Pack',
    shortDescription: 'A curated multi-map scenario pack for Sins of a Solar Empire II.',
    author: '',
    displayVersion: '1.0.0',
    compatibilityVersion: 2,
    logoDataUrl: null,
  },
  mapPackEntries: [],

  updateMapPackMeta: (patch) =>
    set((s) => ({ mapPackMeta: { ...s.mapPackMeta, ...patch } })),
  addMapPackEntry: (entry) =>
    set((s) => {
      // If a snapshot with the exact same slug is already in the pack from the editor, replace it cleanly
      const existingIdx = s.mapPackEntries.findIndex(
        (e) => e.slug === entry.slug && e.sourceLabel === entry.sourceLabel
      )
      if (existingIdx >= 0) {
        const next = [...s.mapPackEntries]
        next[existingIdx] = entry
        return { mapPackEntries: next }
      }
      return { mapPackEntries: [...s.mapPackEntries, entry] }
    }),
  updateMapPackEntry: (id, patch) =>
    set((s) => ({
      mapPackEntries: s.mapPackEntries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    })),
  removeMapPackEntry: (id) =>
    set((s) => ({
      mapPackEntries: s.mapPackEntries.filter((e) => e.id !== id),
    })),
  moveMapPackEntry: (id, direction) =>
    set((s) => {
      const idx = s.mapPackEntries.findIndex((e) => e.id === id)
      if (idx < 0) return s
      const target = idx + direction
      if (target < 0 || target >= s.mapPackEntries.length) return s
      const next = [...s.mapPackEntries]
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { mapPackEntries: next }
    }),
  clearMapPack: () => set({ mapPackEntries: [] }),

  setAssets: (assets) => set({ assets }),
  setStatusMessage: (statusMessage) => set({ statusMessage }),
  setTool: (tool) =>
    set({
      tool,
      laneStartNodeId: null,
      pendingWormholeNodeId: null,
      pickingParentForNodeId: null,
    }),
  setPlacingFillingName: (placingFillingName) =>
    set({
      placingFillingName,
      tool: 'place',
      pendingWormholeNodeId: null,
      pickingParentForNodeId: null,
    }),
  cancelPendingWormhole: () => set({ pendingWormholeNodeId: null, tool: 'select' }),
  startPickParent: (nodeId) =>
    set({
      tool: 'pick-parent',
      pickingParentForNodeId: nodeId,
      laneStartNodeId: null,
      pendingWormholeNodeId: null,
      statusMessage: `Click any Star or Planet to assign as parent of Node #${nodeId} (Esc to cancel)`,
    }),
  assignPickedParent: (parentId) => {
    const { doc, past, pickingParentForNodeId } = get()
    if (pickingParentForNodeId === null || pickingParentForNodeId === parentId) {
      set({ tool: 'select', pickingParentForNodeId: null })
      return
    }
    // Cycle check: ensure parentId is not a descendant of pickingParentForNodeId
    let curr: number | null = parentId
    const visited = new Set<number>()
    while (curr !== null && !visited.has(curr)) {
      if (curr === pickingParentForNodeId) {
        set({
          tool: 'select',
          pickingParentForNodeId: null,
          statusMessage: 'Cannot orbit a child/descendant node (would create a loop).',
        })
        return
      }
      visited.add(curr)
      curr = doc.nodes.find((n) => n.id === curr)?.parent_id ?? null
    }
    const next: MapDocument = {
      ...doc,
      nodes: doc.nodes.map((n) =>
        n.id === pickingParentForNodeId ? { ...n, parent_id: parentId } : n
      ),
    }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      tool: 'select',
      pickingParentForNodeId: null,
      statusMessage: `Node #${pickingParentForNodeId} now orbits Node #${parentId}`,
    })
  },
  setLaneType: (laneType) => set({ laneType }),
  setLaneStartNodeId: (laneStartNodeId) => set({ laneStartNodeId }),
  setSymmetry: (symmetry) => set({ symmetry }),
  setShowGrid: (showGrid) => set({ showGrid }),
  setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
  setGridSize: (gridSize) => set({ gridSize }),
  setShowOrbitRings: (showOrbitRings) => set({ showOrbitRings }),
  setMoveChildrenWithParent: (moveChildrenWithParent) => set({ moveChildrenWithParent }),
  setShowNpcRanges: (showNpcRanges) => set({ showNpcRanges }),
  setShowJumpRangeOverlay: (showJumpRangeOverlay) => set({ showJumpRangeOverlay }),
  setHighlightPlayerPlanets: (highlightPlayerPlanets) => set({ highlightPlayerPlanets }),
  setCustomRangeWells: (customRangeWells) => set({ customRangeWells }),
  setIsSimulatingOrbits: (isSimulatingOrbits) => set({ isSimulatingOrbits }),
  advanceOrbitTime: (dt) => set((s) => ({ orbitTime: s.orbitTime + dt })),
  resetOrbitTime: () => set({ orbitTime: 0, isSimulatingOrbits: false }),

  selectNode: (id, additive = false) =>
    set((s) => {
      if (id === null) return { selectedNodeId: null, selectedNodeIds: [], selectedLaneId: null }
      if (additive) {
        const exists = s.selectedNodeIds.includes(id)
        const nextIds = exists
          ? s.selectedNodeIds.filter((x) => x !== id)
          : [...s.selectedNodeIds, id]
        return {
          selectedNodeIds: nextIds,
          selectedNodeId: nextIds[nextIds.length - 1] ?? null,
          selectedLaneId: null,
        }
      }
      return { selectedNodeId: id, selectedNodeIds: [id], selectedLaneId: null }
    }),
  selectNodes: (ids) =>
    set({
      selectedNodeIds: ids,
      selectedNodeId: ids[0] ?? null,
      selectedLaneId: null,
    }),
  selectLane: (id) => set({ selectedLaneId: id, selectedNodeId: null, selectedNodeIds: [] }),

  pushHistorySnapshot: () => {
    const { doc, past } = get()
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
    })
  },

  loadDocument: (newDoc, label) => {
    const { doc, past } = get()
    saveAutosave(newDoc)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: cloneDoc(newDoc),
      docLoadVersion: get().docLoadVersion + 1,
      selectedNodeId: newDoc.nodes[0]?.id ?? null,
      selectedNodeIds: newDoc.nodes[0] ? [newDoc.nodes[0].id] : [],
      selectedLaneId: null,
      laneStartNodeId: null,
      pendingWormholeNodeId: null,
      orbitTime: 0,
      isSimulatingOrbits: false,
      statusMessage: label ? `Loaded: ${label}` : null,
    })
  },

  updateMeta: (patch) => {
    const { doc, past } = get()
    const next: MapDocument = { ...doc, meta: { ...doc.meta, ...patch } }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
    })
  },

  addNodeAt: (x, y, fillingOverride, keepPlacing = false) => {
    const state = get()
    const {
      doc,
      past,
      symmetry,
      placingFillingName,
      pendingWormholeNodeId,
      snapToGrid,
      gridSize,
    } = state
    const filling = fillingOverride || placingFillingName
    const sx = snapToGrid ? Math.round(x / gridSize) * gridSize : Math.round(x)
    const sy = snapToGrid ? Math.round(y / gridSize) * gridSize : Math.round(y)

    const stars = doc.nodes.filter((n) => isStarNode(n.filling_name))
    const findNearestStar = (px: number, py: number): number | null => {
      if (isStarNode(filling) || stars.length === 0) return null
      let best = stars[0]
      let bestDist = Infinity
      for (const s of stars) {
        const d = Math.hypot(s.position[0] - px, s.position[1] - py)
        if (d < bestDist) {
          bestDist = d
          best = s
        }
      }
      return best.id
    }

    // Wormhole paired placement workflow: 1st click places entry, 2nd click places exit + auto-links + stops!
    if (filling === 'wormhole_fixture') {
      const maxNodeId = doc.nodes.reduce((m, n) => Math.max(m, n.id), 0)
      const newId = maxNodeId + 1
      const newWormhole: MapNode = {
        id: newId,
        filling_name: 'wormhole_fixture',
        position: [sx, sy],
        parent_id: findNearestStar(sx, sy),
        orbit_speed_scalar: 0.35,
      }

      if (pendingWormholeNodeId === null) {
        const next: MapDocument = { ...doc, nodes: [...doc.nodes, newWormhole] }
        saveAutosave(next)
        set({
          past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
          future: [],
          doc: next,
          selectedNodeId: newId,
          selectedNodeIds: [newId],
          selectedLaneId: null,
          tool: 'place',
          placingFillingName: 'wormhole_fixture',
          pendingWormholeNodeId: newId,
          statusMessage: 'Wormhole #1 placed — click anywhere to place its paired Exit Wormhole',
        })
        return
      } else {
        const maxLaneId = doc.lanes.reduce((m, l) => Math.max(m, l.id), 0)
        const pairedLane: PhaseLane = {
          id: maxLaneId + 1,
          node_a: pendingWormholeNodeId,
          node_b: newId,
          type: 'wormhole',
        }
        const next: MapDocument = {
          ...doc,
          nodes: [...doc.nodes, newWormhole],
          lanes: [...doc.lanes, pairedLane],
        }
        saveAutosave(next)
        set({
          past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
          future: [],
          doc: next,
          selectedNodeId: newId,
          selectedNodeIds: [newId],
          selectedLaneId: null,
          pendingWormholeNodeId: null,
          tool: 'select',
          statusMessage: 'Wormhole pair linked! Returned to Select tool.',
        })
        return
      }
    }

    const transforms =
      isStarNode(filling) && sx === 0 && sy === 0
        ? [(p: [number, number]) => p]
        : getSymmetryTransforms(symmetry)
    let maxId = doc.nodes.reduce((m, n) => Math.max(m, n.id), 0)
    const added: MapNode[] = []

    const usedPlayers = new Set(
      doc.nodes
        .map((n) => n.ownership?.player_index)
        .filter((p): p is number => typeof p === 'number')
    )

    for (const tf of transforms) {
      const [nx, ny] = tf([sx, sy])
      if (added.some((a) => Math.hypot(a.position[0] - nx, a.position[1] - ny) < 8)) continue
      const id = ++maxId
      const newNode: MapNode = {
        id,
        filling_name: filling,
        position: [nx, ny],
        parent_id: findNearestStar(nx, ny),
        orbit_speed_scalar: isStarNode(filling) ? undefined : 0.35,
      }
      if (filling === 'player_home_planet') {
        for (let p = 0; p < doc.meta.playerCount; p++) {
          if (!usedPlayers.has(p)) {
            newNode.ownership = { player_index: p }
            usedPlayers.add(p)
            break
          }
        }
      } else if (filling === 'pirate_home') {
        newNode.ownership = { npc_filling_name: 'pirate', npc_filling_type: 'enemy_faction' }
      }
      added.push(newNode)
    }

    if (added.length === 0) return
    const next: MapDocument = { ...doc, nodes: [...doc.nodes, ...added] }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      selectedNodeId: added[0].id,
      selectedNodeIds: [added[0].id],
      selectedLaneId: null,
      tool: keepPlacing ? 'place' : 'select',
    })
  },

  moveNode: (id, x, y, recordHistory = false) => {
    const { doc, past, snapToGrid, gridSize } = get()
    const nx = snapToGrid ? Math.round(x / gridSize) * gridSize : Math.round(x)
    const ny = snapToGrid ? Math.round(y / gridSize) * gridSize : Math.round(y)
    const nextNodes = doc.nodes.map((n) =>
      n.id === id ? { ...n, position: [nx, ny] as [number, number] } : n
    )
    const next = { ...doc, nodes: nextNodes }
    saveAutosave(next)
    set({
      ...(recordHistory
        ? { past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)], future: [] }
        : {}),
      doc: next,
    })
  },

  moveNodesByDelta: (origins, dx, dy) => {
    const { doc, snapToGrid, gridSize } = get()
    const nextNodes = doc.nodes.map((n) => {
      const orig = origins[n.id]
      if (!orig) return n
      const rawX = orig[0] + dx
      const rawY = orig[1] + dy
      const nx = snapToGrid ? Math.round(rawX / gridSize) * gridSize : Math.round(rawX)
      const ny = snapToGrid ? Math.round(rawY / gridSize) * gridSize : Math.round(rawY)
      return { ...n, position: [nx, ny] as [number, number] }
    })
    const next = { ...doc, nodes: nextNodes }
    saveAutosave(next)
    set({ doc: next })
  },

  updateNode: (id, patch) => {
    const { doc, past } = get()
    const next: MapDocument = {
      ...doc,
      nodes: doc.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
    })
  },

  deleteNode: (id) => {
    const { doc, past, selectedNodeId } = get()
    const remaining = doc.nodes.filter((n) => n.id !== id)
    const fallbackStar = remaining.find((n) => isStarNode(n.filling_name))?.id ?? null
    const reparented = remaining.map((n) =>
      n.parent_id === id ? { ...n, parent_id: fallbackStar } : n
    )
    const remainingLanes = doc.lanes.filter((l) => l.node_a !== id && l.node_b !== id)
    const next: MapDocument = { ...doc, nodes: reparented, lanes: remainingLanes }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      selectedNodeId: selectedNodeId === id ? null : selectedNodeId,
    })
  },

  deleteSelectedNodes: () => {
    const { doc, past, selectedNodeIds } = get()
    if (selectedNodeIds.length === 0) return
    const delSet = new Set(selectedNodeIds)
    const remaining = doc.nodes.filter((n) => !delSet.has(n.id))
    const fallbackStar = remaining.find((n) => isStarNode(n.filling_name))?.id ?? null
    const reparented = remaining.map((n) =>
      n.parent_id !== null && delSet.has(n.parent_id) ? { ...n, parent_id: fallbackStar } : n
    )
    const remainingLanes = doc.lanes.filter((l) => !delSet.has(l.node_a) && !delSet.has(l.node_b))
    const next: MapDocument = { ...doc, nodes: reparented, lanes: remainingLanes }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      selectedNodeId: null,
      selectedNodeIds: [],
    })
  },

  copySelectedNode: () => {
    const { doc, selectedNodeIds } = get()
    if (selectedNodeIds.length === 0) return
    const selSet = new Set(selectedNodeIds)
    const copiedNodes = doc.nodes.filter((n) => selSet.has(n.id))
    const copiedLanes = doc.lanes.filter((l) => selSet.has(l.node_a) && selSet.has(l.node_b))
    if (copiedNodes.length === 0) return
    set({
      clipboardNodes: JSON.parse(JSON.stringify(copiedNodes)),
      clipboardLanes: JSON.parse(JSON.stringify(copiedLanes)),
      statusMessage: `Copied ${copiedNodes.length} node(s)`,
    })
  },

  pasteNode: () => {
    const { doc, past, clipboardNodes, clipboardLanes } = get()
    if (clipboardNodes.length === 0) return
    let maxNodeId = doc.nodes.reduce((m, n) => Math.max(m, n.id), 0)
    let maxLaneId = doc.lanes.reduce((m, l) => Math.max(m, l.id), 0)
    const idMap = new Map<number, number>()
    const pastedNodes: MapNode[] = []

    for (const orig of clipboardNodes) {
      const newId = ++maxNodeId
      idMap.set(orig.id, newId)
      const clone: MapNode = JSON.parse(JSON.stringify(orig))
      clone.id = newId
      clone.position = [orig.position[0] + 80, orig.position[1] + 80]
      pastedNodes.push(clone)
    }

    for (const n of pastedNodes) {
      if (n.parent_id !== null && idMap.has(n.parent_id)) {
        n.parent_id = idMap.get(n.parent_id)!
      }
    }

    const pastedLanes: PhaseLane[] = clipboardLanes.map((l) => ({
      id: ++maxLaneId,
      node_a: idMap.get(l.node_a)!,
      node_b: idMap.get(l.node_b)!,
      type: l.type,
    }))

    const next: MapDocument = {
      ...doc,
      nodes: [...doc.nodes, ...pastedNodes],
      lanes: [...doc.lanes, ...pastedLanes],
    }
    saveAutosave(next)
    const newIds = pastedNodes.map((n) => n.id)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      selectedNodeId: newIds[0] ?? null,
      selectedNodeIds: newIds,
      statusMessage: `Pasted ${pastedNodes.length} node(s)`,
    })
  },

  duplicateSelectedNode: () => {
    const { copySelectedNode, pasteNode } = get()
    copySelectedNode()
    pasteNode()
  },

  mirrorMap: (op) => {
    const { doc, past } = get()
    if (doc.nodes.length === 0) return

    const transforms: ((p: [number, number]) => [number, number])[] = []
    let isSharedAnchor: (p: [number, number]) => boolean = ([x, y]) => Math.hypot(x, y) < 16

    if (op === 'mirror-x') {
      transforms.push(([x, y]) => [-x, y])
      isSharedAnchor = ([x]) => Math.abs(x) < 16
    } else if (op === 'mirror-y') {
      transforms.push(([x, y]) => [x, -y])
      isSharedAnchor = ([, y]) => Math.abs(y) < 16
    } else {
      const count = op === 'rotate-2' ? 2 : op === 'rotate-3' ? 3 : op === 'rotate-4' ? 4 : 6
      for (let k = 1; k < count; k++) {
        const rad = (k * Math.PI * 2) / count
        const c = Math.cos(rad)
        const s = Math.sin(rad)
        transforms.push(([x, y]) => [Math.round(x * c - y * s), Math.round(x * s + y * c)])
      }
    }

    let maxNodeId = doc.nodes.reduce((m, n) => Math.max(m, n.id), 0)
    let maxLaneId = doc.lanes.reduce((m, l) => Math.max(m, l.id), 0)

    const newNodes: MapNode[] = [...doc.nodes]
    const newLanes: PhaseLane[] = [...doc.lanes]

    // Track highest existing player index so clones get fresh sequential players
    const existingPlayers = doc.nodes
      .map((n) => n.ownership?.player_index)
      .filter((p): p is number => typeof p === 'number')
    let nextPlayerIdx = existingPlayers.length > 0 ? Math.max(...existingPlayers) + 1 : 0

    const laneExists = (a: number, b: number) =>
      newLanes.some((l) => (l.node_a === a && l.node_b === b) || (l.node_a === b && l.node_b === a))

    let addedNodesCount = 0
    let addedLanesCount = 0

    for (const tf of transforms) {
      const idMap = new Map<number, number>()
      const pendingClones: { orig: MapNode; clone: MapNode }[] = []

      for (const orig of doc.nodes) {
        if (isSharedAnchor(orig.position)) {
          idMap.set(orig.id, orig.id)
          continue
        }
        const [nx, ny] = tf(orig.position)
        // snap-dedup within 18u so center stars and shared chokes don't clone on top of themselves
        // and summon Z-fighting demons
        const existingAtSpot = newNodes.find(
          (n) => Math.hypot(n.position[0] - nx, n.position[1] - ny) < 18
        )
        if (existingAtSpot) {
          idMap.set(orig.id, existingAtSpot.id)
          continue
        }

        const newId = ++maxNodeId
        idMap.set(orig.id, newId)
        const clone: MapNode = JSON.parse(JSON.stringify(orig))
        clone.id = newId
        clone.position = [nx, ny]
        if (typeof clone.ownership?.player_index === 'number') {
          if (nextPlayerIdx < 10) {
            clone.ownership = { ...clone.ownership, player_index: nextPlayerIdx++ }
          } else {
            delete clone.ownership
          }
        }
        pendingClones.push({ orig, clone })
      }

      // Remap parent_id & original_parent_id for cloned nodes
      for (const { orig, clone } of pendingClones) {
        if (orig.parent_id !== null) {
          clone.parent_id = idMap.get(orig.parent_id) ?? orig.parent_id
        }
        if (typeof orig.original_parent_id === 'number') {
          clone.original_parent_id = idMap.get(orig.original_parent_id) ?? orig.original_parent_id
        }
        newNodes.push(clone)
        addedNodesCount++
      }

      // Clone phase lanes!
      for (const lane of doc.lanes) {
        const na = idMap.get(lane.node_a)
        const nb = idMap.get(lane.node_b)
        if (na != null && nb != null && na !== nb && !laneExists(na, nb)) {
          newLanes.push({
            id: ++maxLaneId,
            node_a: na,
            node_b: nb,
            type: lane.type,
          })
          addedLanesCount++
        }
      }
    }

    const totalPlayers = Math.max(
      doc.meta.playerCount,
      Math.min(
        10,
        new Set(
          newNodes
            .map((n) => n.ownership?.player_index)
            .filter((p): p is number => typeof p === 'number')
        ).size
      )
    )

    const next: MapDocument = {
      ...doc,
      meta: { ...doc.meta, playerCount: Math.max(2, totalPlayers) },
      nodes: newNodes,
      lanes: newLanes,
    }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      statusMessage: `Mirrored map (${op}): +${addedNodesCount} wells, +${addedLanesCount} lanes`,
    })
  },

  addLane: (nodeA, nodeB, typeOverride) => {
    if (nodeA === nodeB) return
    const { doc, past, laneType } = get()
    const exists = doc.lanes.some(
      (l) => (l.node_a === nodeA && l.node_b === nodeB) || (l.node_a === nodeB && l.node_b === nodeA)
    )
    if (exists) return

    const a = doc.nodes.find((n) => n.id === nodeA)
    const b = doc.nodes.find((n) => n.id === nodeB)
    let resolvedType: LaneType = typeOverride || laneType
    if (a && b) {
      if (isStarNode(a.filling_name) && isStarNode(b.filling_name)) resolvedType = 'star'
      else if (a.filling_name === 'wormhole_fixture' && b.filling_name === 'wormhole_fixture')
        resolvedType = 'wormhole'
    }

    const maxId = doc.lanes.reduce((m, l) => Math.max(m, l.id), 0)
    const nextLane: PhaseLane = { id: maxId + 1, node_a: nodeA, node_b: nodeB, type: resolvedType }
    const next: MapDocument = { ...doc, lanes: [...doc.lanes, nextLane] }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
    })
  },

  deleteLane: (id) => {
    const { doc, past, selectedLaneId } = get()
    const next: MapDocument = { ...doc, lanes: doc.lanes.filter((l) => l.id !== id) }
    saveAutosave(next)
    set({
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: [],
      doc: next,
      selectedLaneId: selectedLaneId === id ? null : selectedLaneId,
    })
  },

  undo: () => {
    const { past, doc, future } = get()
    if (past.length === 0) return
    const prev = past[past.length - 1]
    saveAutosave(prev)
    set({
      doc: prev,
      past: past.slice(0, -1),
      future: [cloneDoc(doc), ...future.slice(0, MAX_HISTORY - 1)],
    })
  },

  redo: () => {
    const { past, doc, future } = get()
    if (future.length === 0) return
    const next = future[0]
    saveAutosave(next)
    set({
      doc: next,
      past: [...past.slice(-(MAX_HISTORY - 1)), cloneDoc(doc)],
      future: future.slice(1),
    })
  },
}))

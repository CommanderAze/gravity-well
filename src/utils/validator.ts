import type { MapDocument, ValidationIssue } from '../types/scenario'
import { getBodyDef, isStarNode } from './bodyRegistry'

// pulled straight from Sins 2's advanced_start_mode.start_mode so we aren't guessing how
// the game picks free starting planets (and yes, terran really does beat everything at 100)
const ADVANCED_START_PRIORITY: Record<string, number> = {
  random_terran_planet: 100,
  random_oceanic_planet: 90,
  random_desert_planet: 85,
  random_crystalline_planet: 80,
  random_ferrous_planet: 75,
  random_magnetic_planet: 75,
  random_swamp_planet: 70,
  random_hive_asteroid: 65,
  hive_asteroid: 65,
  random_ice_planet: 65,
  random_volcanic_planet: 60,
  random_ice_asteroid: 55,
  random_asteroid: 50,
  random_asteroid_line_cluster: 50,
}

export interface AdvancedStartPlayerStatus {
  playerIndex: number
  eligibleCount: number // needs >= 3 within 2 normal jumps (no star/wormhole lanes)
  top3PrioritySum: number
  ready: boolean
}

export interface BalanceReport {
  homeworldHops: { pA: number; pB: number; hops: number | null }[]
  planetsWithin2Hops: { playerIndex: number; count: number }[]
  advancedStartStatus: AdvancedStartPlayerStatus[]
  starCount: number
  planetCount: number
}

export function validateDocument(doc: MapDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]))

  if (!doc.meta.displayName.trim()) {
    issues.push({
      id: 'meta-name',
      severity: 'error',
      message: 'Scenario Display Name is required before exporting.',
    })
  }

  const stars = doc.nodes.filter((n) => isStarNode(n.filling_name))
  if (stars.length === 0) {
    issues.push({
      id: 'no-stars',
      severity: 'error',
      message: 'Map must contain at least 1 star.',
    })
  } else if (stars.length > 15) {
    issues.push({
      id: 'too-many-stars',
      severity: 'error',
      message: `Too many stars (${stars.length}). Sins 2 supports up to 15 stars.`,
    })
  }

  const playerHomes = new Map<number, number[]>()
  for (const node of doc.nodes) {
    const pIdx = node.ownership?.player_index
    if (typeof pIdx === 'number') {
      const def = getBodyDef(node.filling_name)
      if (!def.playerHomeEligible) {
        issues.push({
          id: `home-type-${node.id}`,
          severity: 'warning',
          message: `Node #${node.id} (${def.label}) is assigned to Player ${pIdx + 1}, but Sins 2 expects Player Homeworld / Terran / Desert / Ferrous / City.`,
          nodeId: node.id,
        })
      }
      if (pIdx < 0 || pIdx >= doc.meta.playerCount) {
        issues.push({
          id: `home-range-${node.id}`,
          severity: 'error',
          message: `Node #${node.id} is assigned to Player ${pIdx + 1}, which exceeds the configured Player Count (${doc.meta.playerCount}).`,
          nodeId: node.id,
        })
      }
      const list = playerHomes.get(pIdx) || []
      list.push(node.id)
      playerHomes.set(pIdx, list)
    }

    if (!isStarNode(node.filling_name) && (node.parent_id === null || !nodeMap.has(node.parent_id))) {
      issues.push({
        id: `orphan-${node.id}`,
        severity: 'error',
        message: `Body #${node.id} (${getBodyDef(node.filling_name).label}) has no parent star/body assigned.`,
        nodeId: node.id,
      })
    }
  }

  for (let p = 0; p < doc.meta.playerCount; p++) {
    const homes = playerHomes.get(p) || []
    if (homes.length === 0) {
      issues.push({
        id: `missing-player-${p}`,
        severity: 'error',
        message: `Player ${p + 1} has no starting homeworld assigned.`,
      })
    } else if (homes.length > 1) {
      issues.push({
        id: `multi-player-${p}`,
        severity: 'warning',
        message: `Player ${p + 1} has ${homes.length} starting planets (normally 1 per player).`,
        nodeId: homes[0],
      })
    }
  }

  const adj = new Map<number, number[]>()
  for (const n of doc.nodes) adj.set(n.id, [])

  for (const lane of doc.lanes) {
    const a = nodeMap.get(lane.node_a)
    const b = nodeMap.get(lane.node_b)
    if (!a || !b) {
      issues.push({
        id: `dangling-lane-${lane.id}`,
        severity: 'error',
        message: `Jump lane #${lane.id} connects to a missing node.`,
        laneId: lane.id,
      })
      continue
    }
    if (lane.type === 'star' && (!isStarNode(a.filling_name) || !isStarNode(b.filling_name))) {
      issues.push({
        id: `star-lane-${lane.id}`,
        severity: 'error',
        message: `Star lane #${lane.id} must connect two stars.`,
        laneId: lane.id,
      })
    }
    if (
      lane.type === 'wormhole' &&
      (a.filling_name !== 'wormhole_fixture' || b.filling_name !== 'wormhole_fixture')
    ) {
      issues.push({
        id: `wormhole-lane-${lane.id}`,
        severity: 'error',
        message: `Wormhole lane #${lane.id} must connect two Wormhole fixtures.`,
        laneId: lane.id,
      })
    }
    adj.get(a.id)!.push(b.id)
    adj.get(b.id)!.push(a.id)
  }

  const nonStars = doc.nodes.filter((n) => !isStarNode(n.filling_name))
  if (nonStars.length > 1) {
    // Check connectivity across non-stars (plus star bridges through stars if multi-star)
    const visited = new Set<number>()
    const queue = [nonStars[0].id]
    visited.add(nonStars[0].id)
    while (queue.length > 0) {
      const curr = queue.shift()!
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt)
          queue.push(nxt)
        }
      }
    }
    const unreachable = nonStars.filter((n) => !visited.has(n.id))
    if (unreachable.length > 0) {
      issues.push({
        id: 'unreachable-nodes',
        severity: 'warning',
        message: `${unreachable.length} gravity well(s) are not connected to the main jump lane network (e.g. Node #${unreachable[0].id}).`,
        nodeId: unreachable[0].id,
      })
    }
  }

  return issues
}

export function analyzeBalance(doc: MapDocument): BalanceReport {
  // yes this runs two BFS passes per player. no, nobody is building a 50,000-planet map,
  // so it finishes in under 1ms. please don't "optimize" it into unreadable bitmask soup.
  const adjAll = new Map<number, number[]>()
  const adjNormalOnly = new Map<number, number[]>()
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]))

  for (const n of doc.nodes) {
    adjAll.set(n.id, [])
    adjNormalOnly.set(n.id, [])
  }
  for (const l of doc.lanes) {
    adjAll.get(l.node_a)?.push(l.node_b)
    adjAll.get(l.node_b)?.push(l.node_a)
    if (l.type === 'normal') {
      adjNormalOnly.get(l.node_a)?.push(l.node_b)
      adjNormalOnly.get(l.node_b)?.push(l.node_a)
    }
  }

  const bfsDistances = (startId: number, graph: Map<number, number[]>): Map<number, number> => {
    const dist = new Map<number, number>([[startId, 0]])
    const q = [startId]
    while (q.length > 0) {
      const u = q.shift()!
      const d = dist.get(u)!
      for (const v of graph.get(u) || []) {
        if (!dist.has(v)) {
          dist.set(v, d + 1)
          q.push(v)
        }
      }
    }
    return dist
  }

  const homes = doc.nodes
    .filter((n) => typeof n.ownership?.player_index === 'number')
    .sort((a, b) => a.ownership!.player_index! - b.ownership!.player_index!)

  const homeworldHops: BalanceReport['homeworldHops'] = []
  const planetsWithin2Hops: BalanceReport['planetsWithin2Hops'] = []
  const advancedStartStatus: AdvancedStartPlayerStatus[] = []

  for (let i = 0; i < homes.length; i++) {
    const pIdx = homes[i].ownership!.player_index!
    const dAll = bfsDistances(homes[i].id, adjAll)
    const dNormal = bfsDistances(homes[i].id, adjNormalOnly)

    let nearby = 0
    for (const [nid, d] of dAll.entries()) {
      if (d > 0 && d <= 2) {
        const node = nodeMap.get(nid)
        if (node && !isStarNode(node.filling_name)) nearby++
      }
    }
    planetsWithin2Hops.push({ playerIndex: pIdx, count: nearby })

    // Advanced Start check: unowned eligible planets within 2 normal jumps (no star/wormhole lanes)
    const eligiblePriorities: number[] = []
    for (const [nid, d] of dNormal.entries()) {
      if (d > 0 && d <= 2) {
        const node = nodeMap.get(nid)
        if (!node || node.ownership) continue
        const prio = ADVANCED_START_PRIORITY[node.filling_name]
        if (typeof prio === 'number') eligiblePriorities.push(prio)
      }
    }
    eligiblePriorities.sort((a, b) => b - a)
    const top3 = eligiblePriorities.slice(0, 3)
    advancedStartStatus.push({
      playerIndex: pIdx,
      eligibleCount: eligiblePriorities.length,
      top3PrioritySum: top3.reduce((s, v) => s + v, 0),
      ready: eligiblePriorities.length >= 3,
    })

    for (let j = i + 1; j < homes.length; j++) {
      const hops = dAll.get(homes[j].id) ?? null
      homeworldHops.push({
        pA: pIdx,
        pB: homes[j].ownership!.player_index!,
        hops,
      })
    }
  }

  const starCount = doc.nodes.filter((n) => isStarNode(n.filling_name)).length
  return {
    homeworldHops,
    planetsWithin2Hops,
    advancedStartStatus,
    starCount,
    planetCount: doc.nodes.length - starCount,
  }
}

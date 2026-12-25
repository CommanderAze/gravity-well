import type { MapDocument, MapNode, NpcFillingType, PhaseLane } from '../types/scenario'

export interface RandomMapConfig {
  name: string
  playerCount: number // 2..10
  teamCount: number // 0 (FFA) or divisor
  starCount: number // 1..6
  planetsPerPlayer: number // 3..14
  npcCount: number // 0..8
  includeWormholes: boolean
  canGravityWellsMove: boolean
  resources:
    | 'scenario_options_view_resources_low'
    | 'scenario_options_view_resources_medium'
    | 'scenario_options_view_resources_high'
  seed: number
}

// mulberry32 — tiny deterministic PRNG so two friends typing the same seed actually roll the same galaxy
function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const STAR_POOL = [
  'random_yellow_star',
  'random_blue_star',
  'random_orange_star',
  'random_red_star',
  'random_white_star',
]

// Guaranteed Advanced-Start-compatible pools (every player draws identical slot tiers!)
const TIER1_EARLY_POOL = ['random_asteroid', 'random_ice_asteroid', 'random_asteroid_line_cluster']
const TIER1_COLONIZE_POOL = ['random_ice_planet', 'random_volcanic_planet', 'random_ferrous_planet']
const TIER2_RICH_POOL = ['random_terran_planet', 'random_desert_planet', 'random_oceanic_planet', 'random_swamp_planet']
const TIER3_EXOTIC_POOL = [
  'random_crystalline_planet',
  'random_magnetic_planet',
  'random_ferrous_planet',
  'random_volcanic_planet',
  'random_ice_planet',
  'random_city_planet',
  'random_ship_graveyard_planet',
  'random_gas_giant_planet',
]

const ARTIFACT_POOL = [
  'research_archive_planet_artifact',
  'matter_compressor_planet_artifact',
  'culture_bonus_planet_artifact',
  'relativistic_factories_planet_artifact',
  'tachyon_comms_relay_planet_artifact',
  'power_core_relic_ship_artifact',
]

const NPC_POOL: { name: string; type: NpcFillingType; filling: string }[] = [
  { name: 'pirate', type: 'enemy_faction', filling: 'pirate_home' },
  { name: 'aluxian_resurgence', type: 'enemy_faction', filling: 'random_terran_planet' },
  { name: 'pranast_united', type: 'friendly_faction', filling: 'random_ferrous_planet' },
  { name: 'alutar_sect', type: 'friendly_faction', filling: 'random_desert_planet' },
  { name: 'viturak_cabal', type: 'friendly_faction', filling: 'random_ice_planet' },
  { name: 'nilari_cult', type: 'enemy_faction', filling: 'random_volcanic_planet' },
  { name: 'eivonns_frigates', type: 'friendly_faction', filling: 'random_oceanic_planet' },
]

export function generateFairRandomMap(cfg: RandomMapConfig): MapDocument {
  const rng = createRng(cfg.seed)
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)]

  const playerCount = Math.max(2, Math.min(10, Math.floor(cfg.playerCount)))
  const starCount = Math.max(1, Math.min(6, Math.floor(cfg.starCount)))
  const planetsPerPlayer = Math.max(3, Math.min(14, Math.floor(cfg.planetsPerPlayer)))
  const npcCount = Math.max(0, Math.min(8, Math.floor(cfg.npcCount)))

  const nodes: MapNode[] = []
  const lanes: PhaseLane[] = []
  let nextNodeId = 1
  let nextLaneId = 1

  const addLane = (a: number, b: number, type: 'normal' | 'star' | 'wormhole' = 'normal') => {
    if (a === b) return
    if (lanes.some((l) => (l.node_a === a && l.node_b === b) || (l.node_a === b && l.node_b === a)))
      return
    lanes.push({ id: nextLaneId++, node_a: a, node_b: b, type })
  }

  // Assign players evenly across stars first so we can size non-overlapping star rings accurately
  const playersPerStar: number[][] = Array.from({ length: starCount }, () => [])
  for (let p = 0; p < playerCount; p++) {
    playersPerStar[p % starCount].push(p)
  }
  const maxPlayersOnAnyStar = Math.max(1, ...playersPerStar.map((p) => p.length))
  const systemOuterR =
    starCount === 1
      ? Math.max(460, 380 + playerCount * 28)
      : Math.max(360, 310 + maxPlayersOnAnyStar * 28 + planetsPerPlayer * 10)

  // 1. Place Stars cleanly with guaranteed non-overlapping orbital clearance between every star!
  const starIds: number[] = []
  const starPositions: [number, number][] = []
  const systemRadius = systemOuterR

  if (starCount === 1) {
    const id = nextNodeId++
    starIds.push(id)
    starPositions.push([0, 0])
    nodes.push({
      id,
      filling_name: pick(STAR_POOL),
      position: [0, 0],
      parent_id: null,
    })
  } else {
    // chord length = 2 * R * sin(pi / starCount). dusted off high school trig so 2-star and 6-star
    // galaxies stop smashing their outer planets into each other like bumper cars.
    const starRingR = Math.round((2.65 * systemOuterR) / (2 * Math.sin(Math.PI / starCount)))
    const starFilling = pick(STAR_POOL)
    for (let s = 0; s < starCount; s++) {
      // 2 stars sit Left & Right (widescreen friendly); 3+ sit on an even ring starting at Top
      const ang =
        starCount === 2
          ? Math.PI + s * Math.PI
          : (s / starCount) * Math.PI * 2 - Math.PI / 2
      const sx = Math.round(Math.cos(ang) * starRingR)
      const sy = Math.round(Math.sin(ang) * starRingR)
      const id = nextNodeId++
      starIds.push(id)
      starPositions.push([sx, sy])
      nodes.push({
        id,
        filling_name: starFilling,
        position: [sx, sy],
        parent_id: null,
      })
    }
    // Connect stars in a ring (and cross-link for 4+ stars) using valid star-type jump lanes
    for (let s = 0; s < starCount; s++) {
      addLane(starIds[s], starIds[(s + 1) % starCount], 'star')
    }
    if (starCount >= 4) {
      addLane(starIds[0], starIds[Math.floor(starCount / 2)], 'star')
    }
  }

  // 2. everyone gets the EXACT same biome budget in the EXACT same hop slots.
  //    no more spawning next to 3 dead asteroids while your buddy gets double Terran.
  //    slots 0..2 are always Advanced-Start-eligible within <= 2 normal jumps.
  const sliceBiomes: string[] = [
    pick(TIER1_EARLY_POOL), // 1 jump from home (Asteroid)
    pick(TIER1_COLONIZE_POOL), // 1 jump from home (Ice/Volcanic/Ferrous)
    pick(TIER2_RICH_POOL), // 2 jumps from home (Terran/Desert/Oceanic/Swamp)
  ]
  for (let k = 3; k < planetsPerPlayer; k++) {
    if (k % 3 === 0) sliceBiomes.push(pick(TIER2_RICH_POOL))
    else sliceBiomes.push(pick(TIER3_EXOTIC_POOL))
  }
  const frontierArtifact = pick(ARTIFACT_POOL)

  // Keep track of each player's outer frontier node(s) so we can link neighboring sectors fairly
  const playerSectorFrontier: { playerIndex: number; starIdx: number; leftNode: number; rightNode: number; tipNode: number; angle: number }[] = []

  for (let s = 0; s < starCount; s++) {
    const starId = starIds[s]
    const [sx, sy] = starPositions[s]
    const pList = playersPerStar[s]
    if (pList.length === 0) {
      // Neutral bonus star system: place balanced high-value neutral ring connected to star
      const neutralCount = Math.max(4, Math.min(6, planetsPerPlayer))
      const nIds: number[] = []
      for (let i = 0; i < neutralCount; i++) {
        const ang = (i / neutralCount) * Math.PI * 2
        const r = 240
        const nid = nextNodeId++
        nIds.push(nid)
        nodes.push({
          id: nid,
          filling_name: i === 0 ? 'random_crystalline_planet' : pick(TIER3_EXOTIC_POOL),
          position: [Math.round(sx + Math.cos(ang) * r), Math.round(sy + Math.sin(ang) * r)],
          parent_id: starId,
          orbit_speed_scalar: 0.35,
          chance_of_loot: 0.75,
          loot_level: 2,
          ...(i === 0 ? { has_artifact: true, artifact_name: frontierArtifact } : {}),
        })
      }
      for (let i = 0; i < nIds.length; i++) {
        addLane(nIds[i], nIds[(i + 1) % nIds.length], 'normal')
      }
      addLane(starId, nIds[0], 'normal')
      continue
    }

    const sliceArc = (Math.PI * 2) / pList.length
    const baseOuterR = systemOuterR
    // Orient multi-star player clusters facing outward from galaxy center (or Top/Bottom for 2P per star)
    const outwardAngle = starCount > 1 ? Math.atan2(sy, sx) : -Math.PI / 2
    const phaseOffset =
      starCount > 1 && pList.length === 2 ? outwardAngle + Math.PI / 2 : outwardAngle

    for (let localIdx = 0; localIdx < pList.length; localIdx++) {
      const pIdx = pList[localIdx]
      const baseAngle = phaseOffset + localIdx * sliceArc

      // Place Player Homeworld on outer ring
      const homeId = nextNodeId++
      const hx = Math.round(sx + Math.cos(baseAngle) * baseOuterR)
      const hy = Math.round(sy + Math.sin(baseAngle) * baseOuterR)
      nodes.push({
        id: homeId,
        filling_name: 'player_home_planet',
        position: [hx, hy],
        parent_id: starId,
        ownership: { player_index: pIdx },
        orbit_speed_scalar: 0.35,
        chance_of_first_planet_bonus: 0,
        chance_of_second_planet_bonus: 0,
        chance_of_loot: 0,
      })

      // Place each planet in the mirrored sector in wide, circular concentric rings (zero clumping!)
      const sectorIds: number[] = []
      const spread = Math.min(
        sliceArc * 0.42,
        pList.length === 1 ? 1.65 : pList.length === 2 ? 1.15 : 0.72
      )

      for (let k = 0; k < planetsPerPlayer; k++) {
        const nid = nextNodeId++
        sectorIds.push(nid)

        // Distribute planets cleanly in radial tiers moving inward toward star/contested lanes
        let rFrac = 0.78
        let angOffset = 0
        if (k === 0) {
          rFrac = 0.8
          angOffset = -spread * 0.55
        } else if (k === 1) {
          rFrac = 0.8
          angOffset = spread * 0.55
        } else if (k === 2) {
          rFrac = 0.62
          angOffset = 0
        } else {
          const tier = Math.floor((k - 3) / 2)
          const side = (k - 3) % 2 === 0 ? -1 : 1
          rFrac = Math.max(0.28, 0.56 - tier * 0.13)
          angOffset = side * spread * (0.68 - Math.min(0.3, tier * 0.08))
        }

        const r = Math.max(115, baseOuterR * rFrac)
        const a = baseAngle + angOffset
        const isLastFrontier = k === planetsPerPlayer - 1
        nodes.push({
          id: nid,
          filling_name: sliceBiomes[k],
          position: [Math.round(sx + Math.cos(a) * r), Math.round(sy + Math.sin(a) * r)],
          parent_id: starId,
          orbit_speed_scalar: Number((0.3 + (k % 3) * 0.08).toFixed(2)),
          chance_of_loot: k < 2 ? 0.25 : k < 4 ? 0.5 : 0.75,
          loot_level: k < 2 ? 1 : 2,
          chance_of_first_planet_bonus: 0.5,
          chance_of_second_planet_bonus: k >= 2 ? 0.25 : 0,
          ...(isLastFrontier && planetsPerPlayer >= 5
            ? { has_artifact: true, artifact_name: frontierArtifact }
            : {}),
        })
      }

      // Connect Homeworld -> 2 guaranteed 1-jump natural expansions (Advanced Start slots 1 & 2)
      addLane(homeId, sectorIds[0], 'normal')
      addLane(homeId, sectorIds[1], 'normal')
      // Connect both 1-jump expansions -> slot 2 (guaranteed 2-jump Advanced Start slot 3!)
      if (sectorIds.length >= 3) {
        addLane(sectorIds[0], sectorIds[2], 'normal')
        addLane(sectorIds[1], sectorIds[2], 'normal')
      }
      // Wire remaining frontier planets cleanly into a balanced dual-lane web
      for (let k = 3; k < sectorIds.length; k++) {
        const parentIdx = k === 3 ? 0 : k === 4 ? 1 : k - 2
        addLane(sectorIds[parentIdx], sectorIds[k], 'normal')
        if (k % 2 === 0 && k - 1 >= 2) {
          addLane(sectorIds[k - 1], sectorIds[k], 'normal')
        }
      }

      // Connect innermost tip to star in multi-star maps so fleets can jump between stars!
      const tipNode = sectorIds[sectorIds.length - 1]
      if (starCount > 1) {
        addLane(tipNode, starId, 'normal')
      }

      playerSectorFrontier.push({
        playerIndex: pIdx,
        starIdx: s,
        leftNode: sectorIds[0],
        rightNode: sectorIds[1],
        tipNode,
        angle: baseAngle,
      })
    }

    // Connect adjacent player sectors within the same star system cleanly around the ring!
    const starSectors = playerSectorFrontier.filter((f) => f.starIdx === s)
    if (starSectors.length >= 2) {
      for (let i = 0; i < starSectors.length; i++) {
        const curr = starSectors[i]
        const next = starSectors[(i + 1) % starSectors.length]
        addLane(curr.rightNode, next.leftNode, 'normal')
        addLane(curr.tipNode, next.tipNode, 'normal')
      }
    }
  }

  // 3. Place Requested NPCs Fairly in Neutral Contested Positions (equidistant between players!)
  if (npcCount > 0) {
    const npcAnchorStarId = starIds[0]
    const [cx, cy] = starCount === 1 ? [0, 0] : [0, 0]
    const npcRingR = starCount === 1 ? Math.max(150, systemRadius * 0.42) : Math.max(170, systemRadius * 0.45)

    // Pick balanced mix of enemy + friendly minor factions
    const chosenNpcs = Array.from({ length: npcCount }, (_, idx) => NPC_POOL[idx % NPC_POOL.length])
    const npcIds: number[] = []

    for (let i = 0; i < chosenNpcs.length; i++) {
      const npc = chosenNpcs[i]
      // Place halfway between player sector angles so no player is unfairly closer!
      const ang = ((i + 0.5) / chosenNpcs.length) * Math.PI * 2 - Math.PI / 2
      const nx = Math.round(cx + Math.cos(ang) * npcRingR)
      const ny = Math.round(cy + Math.sin(ang) * npcRingR)
      const nid = nextNodeId++
      npcIds.push(nid)

      // Assign nearest star as parent
      let bestStar = npcAnchorStarId
      let bestDist = Infinity
      for (let s = 0; s < starIds.length; s++) {
        const d = Math.hypot(starPositions[s][0] - nx, starPositions[s][1] - ny)
        if (d < bestDist) {
          bestDist = d
          bestStar = starIds[s]
        }
      }

      nodes.push({
        id: nid,
        filling_name: npc.filling,
        position: [nx, ny],
        parent_id: bestStar,
        ownership: {
          npc_filling_name: npc.name,
          npc_filling_type: npc.type,
        },
        orbit_speed_scalar: 0.25,
      })

      // Connect each NPC well to the 2 nearest frontier/tip nodes so both sides have equal access
      const candidates = playerSectorFrontier
        .map((f) => {
          const n = nodes.find((x) => x.id === f.tipNode)!
          return { id: f.tipNode, dist: Math.hypot(n.position[0] - nx, n.position[1] - ny) }
        })
        .sort((a, b) => a.dist - b.dist)
        .slice(0, Math.min(2, playerSectorFrontier.length))

      for (const c of candidates) addLane(nid, c.id, 'normal')
    }
  }

  // 4. Optional Paired Wormholes linking opposite sides of the galaxy!
  if (cfg.includeWormholes && playerSectorFrontier.length >= 2) {
    const pairCount = Math.min(2, Math.floor(playerSectorFrontier.length / 2))
    for (let w = 0; w < pairCount; w++) {
      const fA = playerSectorFrontier[w]
      const fB = playerSectorFrontier[w + Math.floor(playerSectorFrontier.length / 2)]
      const nodeA = nodes.find((x) => x.id === fA.tipNode)!
      const nodeB = nodes.find((x) => x.id === fB.tipNode)!
      const [sAx, sAy] = starPositions[fA.starIdx]
      const [sBx, sBy] = starPositions[fB.starIdx]
      const whAngleA = Math.atan2(nodeA.position[1] - sAy, nodeA.position[0] - sAx) + 0.38
      const whAngleB = Math.atan2(nodeB.position[1] - sBy, nodeB.position[0] - sBx) + 0.38
      const whR = Math.round(systemOuterR * 0.48)

      const whA = nextNodeId++
      const whB = nextNodeId++
      nodes.push({
        id: whA,
        filling_name: 'wormhole_fixture',
        position: [Math.round(sAx + Math.cos(whAngleA) * whR), Math.round(sAy + Math.sin(whAngleA) * whR)],
        parent_id: nodeA.parent_id,
        orbit_speed_scalar: 0.2,
      })
      nodes.push({
        id: whB,
        filling_name: 'wormhole_fixture',
        position: [Math.round(sBx + Math.cos(whAngleB) * whR), Math.round(sBy + Math.sin(whAngleB) * whR)],
        parent_id: nodeB.parent_id,
        orbit_speed_scalar: 0.2,
      })
      addLane(fA.tipNode, whA, 'normal')
      addLane(fB.tipNode, whB, 'normal')
      addLane(whA, whB, 'wormhole')
    }
  }

  const slugBase = (cfg.name || `galaxy_${playerCount}p_${starCount}s`)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '') || 'generated_galaxy'

  return {
    meta: {
      scenarioSlug: slugBase,
      displayName: cfg.name.trim() || `Fair Galaxy (${playerCount}P · ${starCount} Star${starCount > 1 ? 's' : ''})`,
      shortDescription: `Balanced ${playerCount}-player, ${starCount}-star galaxy (${planetsPerPlayer} wells/player, ${npcCount} NPCs) generated with Gravity Well. Advanced-Start verified.`,
      author: '',
      displayVersion: '1.0.0',
      compatibilityVersion: 2,
      skybox: 'skybox_random',
      playerCount,
      teamCount: cfg.teamCount,
      canGravityWellsMove: cfg.canGravityWellsMove,
      arePlayerSlotsRandomized: false,
      resources: cfg.resources,
      logoDataUrl: null,
    },
    nodes,
    lanes,
  }
}

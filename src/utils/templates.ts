import type { MapDocument, MapNode, PhaseLane } from '../types/scenario'

export function createStarterDuelMap(): MapDocument {
  const nodes: MapNode[] = [
    { id: 1, filling_name: 'random_yellow_star', position: [0, 0], parent_id: null },
    // Player 1 sector (West)
    {
      id: 2,
      filling_name: 'player_home_planet',
      position: [-420, 0],
      parent_id: 1,
      ownership: { player_index: 0 },
      orbit_speed_scalar: 0.4,
    },
    { id: 3, filling_name: 'random_asteroid', position: [-300, -140], parent_id: 1, chance_of_loot: 0.25, loot_level: 1 },
    { id: 4, filling_name: 'random_ice_planet', position: [-300, 140], parent_id: 1, chance_of_loot: 0.25, loot_level: 1 },
    { id: 5, filling_name: 'random_ferrous_planet', position: [-160, -190], parent_id: 1, chance_of_loot: 0.5, loot_level: 1 },
    { id: 6, filling_name: 'random_volcanic_planet', position: [-160, 190], parent_id: 1, chance_of_loot: 0.5, loot_level: 1 },

    // Contested center
    {
      id: 7,
      filling_name: 'random_crystalline_planet',
      position: [0, -240],
      parent_id: 1,
      chance_of_loot: 1.0,
      loot_level: 2,
      has_artifact: true,
      artifact_name: 'research_archive_planet_artifact',
    },
    {
      id: 8,
      filling_name: 'pirate_home',
      position: [0, 240],
      parent_id: 1,
      ownership: { npc_filling_name: 'pirate', npc_filling_type: 'enemy_faction' },
    },

    // Player 2 sector (East)
    {
      id: 9,
      filling_name: 'player_home_planet',
      position: [420, 0],
      parent_id: 1,
      ownership: { player_index: 1 },
      orbit_speed_scalar: 0.4,
    },
    { id: 10, filling_name: 'random_asteroid', position: [300, 140], parent_id: 1, chance_of_loot: 0.25, loot_level: 1 },
    { id: 11, filling_name: 'random_ice_planet', position: [300, -140], parent_id: 1, chance_of_loot: 0.25, loot_level: 1 },
    { id: 12, filling_name: 'random_ferrous_planet', position: [160, 190], parent_id: 1, chance_of_loot: 0.5, loot_level: 1 },
    { id: 13, filling_name: 'random_volcanic_planet', position: [160, -190], parent_id: 1, chance_of_loot: 0.5, loot_level: 1 },
  ]

  const lanes: PhaseLane[] = [
    { id: 1, node_a: 2, node_b: 3, type: 'normal' },
    { id: 2, node_a: 2, node_b: 4, type: 'normal' },
    { id: 3, node_a: 3, node_b: 5, type: 'normal' },
    { id: 4, node_a: 4, node_b: 6, type: 'normal' },
    { id: 5, node_a: 5, node_b: 7, type: 'normal' },
    { id: 6, node_a: 6, node_b: 8, type: 'normal' },
    { id: 7, node_a: 9, node_b: 10, type: 'normal' },
    { id: 8, node_a: 9, node_b: 11, type: 'normal' },
    { id: 9, node_a: 10, node_b: 12, type: 'normal' },
    { id: 10, node_a: 11, node_b: 13, type: 'normal' },
    { id: 11, node_a: 13, node_b: 7, type: 'normal' },
    { id: 12, node_a: 12, node_b: 8, type: 'normal' },
    { id: 13, node_a: 5, node_b: 6, type: 'normal' },
    { id: 14, node_a: 12, node_b: 13, type: 'normal' },
  ]

  return {
    meta: {
      scenarioSlug: 'gravity_well_duel',
      displayName: 'Gravity Well Duel',
      shortDescription: 'A tightly balanced 1v1 orbiting star system with a contested crystalline artifact world and pirate base.',
      author: '',
      displayVersion: '1.0.0',
      compatibilityVersion: 2,
      skybox: 'skybox_random',
      playerCount: 2,
      teamCount: 0,
      canGravityWellsMove: true,
      arePlayerSlotsRandomized: false,
      resources: 'scenario_options_view_resources_medium',
      logoDataUrl: null,
    },
    nodes,
    lanes,
  }
}

export function createBalancedRingMap(playerCount: 4 | 6): MapDocument {
  const nodes: MapNode[] = [
    { id: 1, filling_name: 'random_blue_star', position: [0, 0], parent_id: null },
  ]
  const lanes: PhaseLane[] = []
  let nextId = 2
  let nextLane = 1

  const ringRadius = playerCount === 4 ? 460 : 560
  const midRadius = playerCount === 4 ? 280 : 350
  const sectorHomeIds: number[] = []
  const midIds: number[] = []

  for (let i = 0; i < playerCount; i++) {
    const angle = (i / playerCount) * Math.PI * 2 - Math.PI / 2
    const hx = Math.round(Math.cos(angle) * ringRadius)
    const hy = Math.round(Math.sin(angle) * ringRadius)
    const homeId = nextId++
    sectorHomeIds.push(homeId)
    nodes.push({
      id: homeId,
      filling_name: 'player_home_planet',
      position: [hx, hy],
      parent_id: 1,
      ownership: { player_index: i },
      orbit_speed_scalar: 0.35,
    })

    // Natural expansion 1 (asteroid)
    const a1 = angle - (Math.PI / playerCount) * 0.45
    const exp1Id = nextId++
    nodes.push({
      id: exp1Id,
      filling_name: 'random_asteroid',
      position: [Math.round(Math.cos(a1) * (ringRadius - 90)), Math.round(Math.sin(a1) * (ringRadius - 90))],
      parent_id: 1,
      chance_of_loot: 0.25,
      loot_level: 1,
    })

    // Natural expansion 2 (planet)
    const a2 = angle + (Math.PI / playerCount) * 0.45
    const exp2Id = nextId++
    nodes.push({
      id: exp2Id,
      filling_name: i % 2 === 0 ? 'random_ferrous_planet' : 'random_ice_planet',
      position: [Math.round(Math.cos(a2) * (ringRadius - 90)), Math.round(Math.sin(a2) * (ringRadius - 90))],
      parent_id: 1,
      chance_of_loot: 0.5,
      loot_level: 1,
    })

    // Mid-ring contested world
    const aMid = angle + Math.PI / playerCount
    const midId = nextId++
    midIds.push(midId)
    nodes.push({
      id: midId,
      filling_name: i % 2 === 0 ? 'random_volcanic_planet' : 'random_oceanic_planet',
      position: [Math.round(Math.cos(aMid) * midRadius), Math.round(Math.sin(aMid) * midRadius)],
      parent_id: 1,
      chance_of_loot: 0.75,
      loot_level: 2,
    })

    lanes.push({ id: nextLane++, node_a: homeId, node_b: exp1Id, type: 'normal' })
    lanes.push({ id: nextLane++, node_a: homeId, node_b: exp2Id, type: 'normal' })
    lanes.push({ id: nextLane++, node_a: exp2Id, node_b: midId, type: 'normal' })
  }

  // Connect mid ring + cross-links to neighbors
  for (let i = 0; i < playerCount; i++) {
    const nextIdx = (i + 1) % playerCount
    const prevMid = midIds[(i - 1 + playerCount) % playerCount]
    // connect exp1 of player i to prevMid
    const exp1Id = sectorHomeIds[i] + 1
    lanes.push({ id: nextLane++, node_a: exp1Id, node_b: prevMid, type: 'normal' })
    lanes.push({ id: nextLane++, node_a: midIds[i], node_b: midIds[nextIdx], type: 'normal' })
  }

  return {
    meta: {
      scenarioSlug: playerCount === 4 ? 'orbital_quadrant_2v2' : 'hex_nexus_3v3',
      displayName: playerCount === 4 ? 'Orbital Quadrant (2v2 / FFA)' : 'Hex Nexus (3v3 / FFA)',
      shortDescription: `Symmetrical ${playerCount}-player orbital ring map generated in Gravity Well.`,
      author: '',
      displayVersion: '1.0.0',
      compatibilityVersion: 2,
      skybox: 'skybox_random',
      playerCount,
      teamCount: 2,
      canGravityWellsMove: true,
      arePlayerSlotsRandomized: false,
      resources: 'scenario_options_view_resources_high',
      logoDataUrl: null,
    },
    nodes,
    lanes,
  }
}

export function createBlankMap(): MapDocument {
  return {
    meta: {
      scenarioSlug: 'new_galaxy_map',
      displayName: 'New Galaxy Map',
      shortDescription: 'Custom Sins of a Solar Empire II scenario created with Gravity Well.',
      author: '',
      displayVersion: '1.0.0',
      compatibilityVersion: 2,
      skybox: 'skybox_random',
      playerCount: 2,
      teamCount: 0,
      canGravityWellsMove: true,
      arePlayerSlotsRandomized: false,
      resources: 'scenario_options_view_resources_medium',
      logoDataUrl: null,
    },
    nodes: [{ id: 1, filling_name: 'random_yellow_star', position: [0, 0], parent_id: null }],
    lanes: [],
  }
}

export type BodyCategory = 'star' | 'planet' | 'moon' | 'asteroid' | 'special'

export type LaneType = 'normal' | 'star' | 'wormhole'

export type NpcFillingType = 'militia' | 'guardian' | 'enemy_faction' | 'friendly_faction'

export interface NodeOwnership {
  player_index?: number
  npc_filling_type?: NpcFillingType
  npc_filling_name?: string
  are_secondary_fixtures_owned?: boolean
}

export interface MapNode {
  id: number
  filling_name: string
  position: [number, number]
  parent_id: number | null
  original_parent_id?: number
  design_name?: string
  ownership?: NodeOwnership
  rotation?: number
  orbit_speed_scalar?: number
  chance_of_retrograde_orbit?: number
  sync_orbit_to_parent?: boolean
  ignore_orbit_overlap_checks?: boolean
  inherit_original_parent_orbit_direction?: boolean
  chance_of_loot?: number
  loot_level?: number
  has_artifact?: boolean
  artifact_name?: string
  chance_of_first_planet_bonus?: number
  chance_of_second_planet_bonus?: number
  primary_fixture_override_name?: string
}

export interface PhaseLane {
  id: number
  node_a: number
  node_b: number
  type: LaneType
}

export interface ScenarioMetadata {
  scenarioSlug: string
  displayName: string
  shortDescription: string
  author: string
  displayVersion: string
  compatibilityVersion: number
  skybox: string
  playerCount: number
  teamCount: number
  canGravityWellsMove: boolean
  arePlayerSlotsRandomized: boolean
  resources:
    | 'scenario_options_view_resources_low'
    | 'scenario_options_view_resources_medium'
    | 'scenario_options_view_resources_high'
  logoDataUrl: string | null
}

export interface MapDocument {
  meta: ScenarioMetadata
  nodes: MapNode[]
  lanes: PhaseLane[]
}

export interface BodyTypeDef {
  fillingName: string
  label: string
  category: BodyCategory
  radius: number
  color: string
  colonizable: boolean
  playerHomeEligible: boolean
  description?: string
  sourceMod?: string
}

export interface NpcRangeProfile {
  rewardRange?: number // reward_between_gravity_well_range (e.g., 10 or 30)
  fleetMaxJumps?: number // max_jumps_from_home_planet_for_fleets
  raidTypes?: { raidType: string; maxJumpDistance: number }[]
}

export interface NpcFillingDef {
  name: string
  label: string
  type: NpcFillingType
  playerDefinition?: string
  sourceMod?: string
  ranges?: NpcRangeProfile
}

export interface InstalledModInfo {
  id: string // folder name or path hash
  folderPath: string
  displayName: string
  displayVersion: string
  shortDescription: string
  compatibilityVersion: number
  logoDataUrl: string | null
  hasGalaxyUniforms: boolean
  hasEntities: boolean
  hasTextures: boolean
  hasScenarios: boolean
}

export interface VanillaScenarioSummary {
  fileName: string
  fullPath: string
  displayName: string
  playerCount: number
  teamCount: number
  planetCount: number
  starCount: number
  hasWormholes: boolean
  sourceMod?: string
}

export interface LoadedGameAssets {
  sins2Path: string | null
  found: boolean
  skyboxes: string[]
  npcs: NpcFillingDef[]
  customBodyTypes: BodyTypeDef[]
  customArtifacts: { id: string; label: string; group: 'Planet' | 'Ship'; sourceMod?: string }[]
  icons: Record<string, string>
  vanillaScenarios: VanillaScenarioSummary[]
  loadedIconCount: number
  installedMods: InstalledModInfo[]
  activeModPaths: string[]
}

export interface ValidationIssue {
  id: string
  severity: 'error' | 'warning'
  message: string
  nodeId?: number
  laneId?: number
}

export type SymmetryMode =
  | 'none'
  | 'rotational-2'
  | 'rotational-3'
  | 'rotational-4'
  | 'rotational-6'
  | 'mirror-x'
  | 'mirror-y'

export type MirrorOperation =
  | 'mirror-x'
  | 'mirror-y'
  | 'rotate-2'
  | 'rotate-3'
  | 'rotate-4'
  | 'rotate-6'

export interface GravityWellAPI {
  detectSins2: () => Promise<LoadedGameAssets>
  browseSins2Folder: () => Promise<LoadedGameAssets | null>
  setActiveMods: (modPaths: string[]) => Promise<LoadedGameAssets>
  browseExtraModFolder: () => Promise<LoadedGameAssets | null>
  loadVanillaScenario: (fullPath: string) => Promise<{
    fileName: string
    scenarioInfo: any
    galaxyChart: any
  }>
  openScenarioDialog: () => Promise<{
    fileName: string
    scenarioInfo: any
    galaxyChart: any
  } | null>
  openScenarioFilesForPack: () => Promise<{ fileName: string; base64Data: string }[]>
  saveModIoZip: (suggestedName: string, base64Zip: string) => Promise<{ saved: boolean; path?: string }>
  installLocalMod: (
    modSlug: string,
    files: { relativePath: string; base64Data: string }[]
  ) => Promise<{ ok: boolean; modDir: string; error?: string }>
  installDropInScenario: (
    scenarioSlug: string,
    base64Scenario: string
  ) => Promise<{ ok: boolean; filePath: string; error?: string }>
  openExternal: (url: string) => Promise<void>
  openPathInExplorer: (targetPath: string) => Promise<void>
}

declare global {
  interface Window {
    gravityWell?: GravityWellAPI
  }
}

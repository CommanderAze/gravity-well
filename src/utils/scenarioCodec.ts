import JSZip from 'jszip'
import type { MapDocument, MapNode, PhaseLane, ScenarioMetadata } from '../types/scenario'
import { isStarNode } from './bodyRegistry'

export function sanitizeSlug(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
  return cleaned || 'custom_scenario'
}

export function importScenarioFromJson(
  fileName: string,
  scenarioInfo: any,
  galaxyChart: any
): MapDocument {
  const nodes: MapNode[] = []

  const walk = (rawNode: any, parentId: number | null) => {
    const pos: [number, number] =
      Array.isArray(rawNode.position) && rawNode.position.length >= 2
        ? [Number(rawNode.position[0]) || 0, Number(rawNode.position[1]) || 0]
        : [0, 0]

    const node: MapNode = {
      id: Number(rawNode.id),
      filling_name: String(rawNode.filling_name || 'random_terran_planet'),
      position: pos,
      parent_id: parentId,
      original_parent_id:
        typeof rawNode.original_parent_id === 'number' ? rawNode.original_parent_id : undefined,
      design_name: typeof rawNode.design_name === 'string' ? rawNode.design_name : undefined,
      ownership: rawNode.ownership ? { ...rawNode.ownership } : undefined,
      rotation: typeof rawNode.rotation === 'number' ? rawNode.rotation : undefined,
      orbit_speed_scalar:
        typeof rawNode.orbit_speed_scalar === 'number' ? rawNode.orbit_speed_scalar : undefined,
      chance_of_retrograde_orbit:
        typeof rawNode.chance_of_retrograde_orbit === 'number'
          ? rawNode.chance_of_retrograde_orbit
          : undefined,
      sync_orbit_to_parent:
        typeof rawNode.sync_orbit_to_parent === 'boolean' ? rawNode.sync_orbit_to_parent : undefined,
      ignore_orbit_overlap_checks:
        typeof rawNode.ignore_orbit_overlap_checks === 'boolean'
          ? rawNode.ignore_orbit_overlap_checks
          : undefined,
      inherit_original_parent_orbit_direction:
        typeof rawNode.inherit_original_parent_orbit_direction === 'boolean'
          ? rawNode.inherit_original_parent_orbit_direction
          : undefined,
      chance_of_loot:
        typeof rawNode.chance_of_loot === 'number' ? rawNode.chance_of_loot : undefined,
      loot_level: typeof rawNode.loot_level === 'number' ? rawNode.loot_level : undefined,
      has_artifact: typeof rawNode.has_artifact === 'boolean' ? rawNode.has_artifact : undefined,
      artifact_name: typeof rawNode.artifact_name === 'string' ? rawNode.artifact_name : undefined,
      chance_of_first_planet_bonus:
        typeof rawNode.chance_of_first_planet_bonus === 'number'
          ? rawNode.chance_of_first_planet_bonus
          : undefined,
      chance_of_second_planet_bonus:
        typeof rawNode.chance_of_second_planet_bonus === 'number'
          ? rawNode.chance_of_second_planet_bonus
          : undefined,
      primary_fixture_override_name:
        typeof rawNode.primary_fixture_override_name === 'string'
          ? rawNode.primary_fixture_override_name
          : undefined,
    }
    nodes.push(node)

    if (Array.isArray(rawNode.child_nodes)) {
      for (const child of rawNode.child_nodes) {
        walk(child, node.id)
      }
    }
  }

  if (Array.isArray(galaxyChart?.root_nodes)) {
    for (const root of galaxyChart.root_nodes) {
      walk(root, null)
    }
  }

  const lanes: PhaseLane[] = Array.isArray(galaxyChart?.phase_lanes)
    ? galaxyChart.phase_lanes.map((l: any, idx: number) => ({
        id: typeof l.id === 'number' ? l.id : idx + 1,
        node_a: Number(l.node_a),
        node_b: Number(l.node_b),
        type: l.type === 'star' || l.type === 'wormhole' ? l.type : 'normal',
      }))
    : []

  const baseSlug = sanitizeSlug(fileName.replace(/\.scenario$/i, '').replace(/^public_/, ''))
  const playerCount =
    scenarioInfo?.desired_player_slots_configuration?.player_count ??
    Math.max(
      2,
      new Set(
        nodes
          .map((n) => n.ownership?.player_index)
          .filter((p): p is number => typeof p === 'number')
      ).size
    )

  const displayName = baseSlug
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')

  const meta: ScenarioMetadata = {
    scenarioSlug: `${baseSlug}_remixed`,
    displayName: `${displayName} (Remixed)`,
    shortDescription: `Custom Sins of a Solar Empire II map crafted in Gravity Well.`,
    author: '',
    displayVersion: '1.0.0',
    compatibilityVersion: 2,
    skybox: typeof galaxyChart?.skybox === 'string' ? galaxyChart.skybox : 'skybox_random',
    playerCount: Math.max(2, Math.min(10, playerCount)),
    teamCount:
      typeof scenarioInfo?.desired_player_slots_configuration?.team_count === 'number'
        ? scenarioInfo.desired_player_slots_configuration.team_count
        : typeof galaxyChart?.recommended_team_count === 'number'
          ? galaxyChart.recommended_team_count
          : 0,
    canGravityWellsMove: Boolean(scenarioInfo?.can_gravity_wells_move ?? true),
    arePlayerSlotsRandomized: Boolean(scenarioInfo?.are_player_slots_randomized ?? false),
    resources:
      scenarioInfo?.resources === 'scenario_options_view_resources_low' ||
      scenarioInfo?.resources === 'scenario_options_view_resources_medium' ||
      scenarioInfo?.resources === 'scenario_options_view_resources_high'
        ? scenarioInfo.resources
        : 'scenario_options_view_resources_medium',
    logoDataUrl: null,
  }

  return { meta, nodes, lanes }
}

function serializeNode(node: MapNode, childrenByParent: Map<number, MapNode[]>): any {
  const out: any = {
    id: node.id,
    filling_name: node.filling_name,
    position: [Number(node.position[0].toFixed(2)), Number(node.position[1].toFixed(2))],
  }

  if (node.design_name) out.design_name = node.design_name
  if (node.ownership) {
    const own: any = {}
    if (typeof node.ownership.player_index === 'number') {
      own.player_index = node.ownership.player_index
    } else if (node.ownership.npc_filling_name) {
      own.npc_filling_name = node.ownership.npc_filling_name
      if (node.ownership.npc_filling_type) own.npc_filling_type = node.ownership.npc_filling_type
    }
    if (typeof node.ownership.are_secondary_fixtures_owned === 'boolean') {
      own.are_secondary_fixtures_owned = node.ownership.are_secondary_fixtures_owned
    }
    if (Object.keys(own).length > 0) out.ownership = own
  }

  if (typeof node.original_parent_id === 'number') out.original_parent_id = node.original_parent_id
  if (typeof node.rotation === 'number') out.rotation = node.rotation
  if (typeof node.orbit_speed_scalar === 'number') out.orbit_speed_scalar = node.orbit_speed_scalar
  if (typeof node.chance_of_retrograde_orbit === 'number')
    out.chance_of_retrograde_orbit = node.chance_of_retrograde_orbit
  if (typeof node.sync_orbit_to_parent === 'boolean')
    out.sync_orbit_to_parent = node.sync_orbit_to_parent
  if (typeof node.ignore_orbit_overlap_checks === 'boolean')
    out.ignore_orbit_overlap_checks = node.ignore_orbit_overlap_checks
  if (typeof node.inherit_original_parent_orbit_direction === 'boolean')
    out.inherit_original_parent_orbit_direction = node.inherit_original_parent_orbit_direction

  // Sins 2 ignores loot and artifacts on pre-owned planets anyway, so strip them before writing json
  if (!out.ownership) {
    if (typeof node.chance_of_loot === 'number') out.chance_of_loot = node.chance_of_loot
    if (typeof node.loot_level === 'number') out.loot_level = node.loot_level
    if (node.has_artifact) {
      out.has_artifact = true
      if (node.artifact_name) out.artifact_name = node.artifact_name
    }
  }

  if (typeof node.chance_of_first_planet_bonus === 'number')
    out.chance_of_first_planet_bonus = node.chance_of_first_planet_bonus
  if (typeof node.chance_of_second_planet_bonus === 'number')
    out.chance_of_second_planet_bonus = node.chance_of_second_planet_bonus
  if (node.primary_fixture_override_name)
    out.primary_fixture_override_name = node.primary_fixture_override_name

  const children = childrenByParent.get(node.id)
  if (children && children.length > 0) {
    out.child_nodes = children.map((c) => serializeNode(c, childrenByParent))
  }

  return out
}

export function buildGalaxyChartJson(doc: MapDocument) {
  const nodeMap = new Map(doc.nodes.map((n) => [n.id, n]))
  const childrenByParent = new Map<number, MapNode[]>()
  const rootNodes: MapNode[] = []

  for (const node of doc.nodes) {
    if (node.parent_id !== null && nodeMap.has(node.parent_id) && node.parent_id !== node.id) {
      const list = childrenByParent.get(node.parent_id) || []
      list.push(node)
      childrenByParent.set(node.parent_id, list)
    } else {
      rootNodes.push(node)
    }
  }

  return {
    version: 1,
    skybox: doc.meta.skybox || 'skybox_random',
    recommended_team_count: doc.meta.teamCount,
    root_nodes: rootNodes.map((r) => serializeNode(r, childrenByParent)),
    phase_lanes: doc.lanes.map((l) => ({
      id: l.id,
      node_a: l.node_a,
      node_b: l.node_b,
      type: l.type,
    })),
  }
}

export function buildScenarioInfoJson(doc: MapDocument, slug: string) {
  const starCount = doc.nodes.filter((n) => isStarNode(n.filling_name)).length
  const planetCount = doc.nodes.length - starCount
  const hasWormholes =
    doc.nodes.some((n) => n.filling_name === 'wormhole_fixture') ||
    doc.lanes.some((l) => l.type === 'wormhole')
  const hasNpcs = doc.nodes.some((n) => Boolean(n.ownership?.npc_filling_name))

  return {
    version: 1,
    name: `scenario.${slug}.name`,
    description: `scenario.${slug}.desc`,
    desired_player_slots_configuration: {
      player_count: doc.meta.playerCount,
      team_count: doc.meta.teamCount,
    },
    can_gravity_wells_move: doc.meta.canGravityWellsMove,
    are_player_slots_randomized: doc.meta.arePlayerSlotsRandomized,
    planet_counts: [planetCount, planetCount],
    star_counts: [starCount, starCount],
    has_wormholes: hasWormholes,
    ...(hasNpcs ? { has_npcs: true } : {}),
    resources: doc.meta.resources,
    map_type: 'scenario_options_view_map_type_custom',
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  // chunked at 32k so String.fromCharCode doesn't blow the call stack on chonky 800x775 lobby previews
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || ''
  const binary = atob(base64)
  const arr = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i)
  return arr
}

export interface BuiltModPackage {
  slug: string
  modIoZipBase64: string
  scenarioZipBase64: string
  localFiles: { relativePath: string; base64Data: string }[]
}

export async function buildModPackage(
  doc: MapDocument,
  picturePngBytes: Uint8Array
): Promise<BuiltModPackage> {
  const slug = sanitizeSlug(doc.meta.scenarioSlug || doc.meta.displayName)
  const displayName = doc.meta.displayName.trim() || slug
  const shortDesc =
    doc.meta.shortDescription.trim() || `${displayName} — crafted with Gravity Well for Sins II.`

  // 1. Inner .scenario ZIP
  const scenarioZip = new JSZip()
  const scenarioInfo = buildScenarioInfoJson(doc, slug)
  const galaxyChart = buildGalaxyChartJson(doc)
  scenarioZip.file('scenario_info.json', JSON.stringify(scenarioInfo, null, 2))
  scenarioZip.file('galaxy_chart.json', JSON.stringify(galaxyChart, null, 2))
  scenarioZip.file('galaxy_chart_fillings.json', JSON.stringify({ version: 1 }, null, 2))
  scenarioZip.file('picture.png', picturePngBytes)
  const scenarioBytes = await scenarioZip.generateAsync({ type: 'uint8array' })

  // 2. .mod_meta_data (Root level, no extension, compatibility_version: 2)
  const logoFileName = doc.meta.logoDataUrl ? 'logo.png' : 'picture.png'
  const modMeta: any = {
    compatibility_version: doc.meta.compatibilityVersion || 2,
    display_version: doc.meta.displayVersion.trim() || '1.0.0',
    display_name: displayName,
    short_description: shortDesc,
    logos: {
      large_logo: logoFileName,
      small_logo: logoFileName,
    },
  }
  if (doc.meta.author.trim()) modMeta.author = doc.meta.author.trim()
  const modMetaText = JSON.stringify(modMeta, null, 2)

  // 3. uniforms/scenario.uniforms
  const scenarioUniformsText = JSON.stringify(
    {
      version: 1,
      scenarios: [slug],
      fake_server_scenarios: [],
      dlc_scenarios: [],
      dlc_multiplayer_scenarios: [],
    },
    null,
    2
  )

  // 4. localized_text/en.localized_text
  const localizedText = JSON.stringify(
    {
      [`scenario.${slug}.name`]: displayName,
      [`scenario.${slug}.desc`]: shortDesc,
    },
    null,
    2
  )

  // CRITICAL: mod.io expects .mod_meta_data straight at the root of the zip — NO outer wrapper folder!
  // ask me how many broken test uploads it took to etch that rule into my brain.
  const modZip = new JSZip()
  modZip.file('.mod_meta_data', modMetaText)
  modZip.file('picture.png', picturePngBytes)
  modZip.file('uniforms/scenario.uniforms', scenarioUniformsText)
  modZip.file('localized_text/en.localized_text', localizedText)
  modZip.file(`scenarios/${slug}.scenario`, scenarioBytes)

  const localFiles: { relativePath: string; base64Data: string }[] = [
    { relativePath: '.mod_meta_data', base64Data: btoa(unescape(encodeURIComponent(modMetaText))) },
    { relativePath: 'picture.png', base64Data: uint8ToBase64(picturePngBytes) },
    {
      relativePath: 'uniforms/scenario.uniforms',
      base64Data: btoa(unescape(encodeURIComponent(scenarioUniformsText))),
    },
    {
      relativePath: 'localized_text/en.localized_text',
      base64Data: btoa(unescape(encodeURIComponent(localizedText))),
    },
    {
      relativePath: `scenarios/${slug}.scenario`,
      base64Data: uint8ToBase64(scenarioBytes),
    },
  ]

  if (doc.meta.logoDataUrl) {
    const logoBytes = dataUrlToUint8(doc.meta.logoDataUrl)
    modZip.file('logo.png', logoBytes)
    localFiles.push({ relativePath: 'logo.png', base64Data: uint8ToBase64(logoBytes) })
  }

  const modZipBytes = await modZip.generateAsync({ type: 'uint8array' })

  return {
    slug,
    modIoZipBase64: uint8ToBase64(modZipBytes),
    scenarioZipBase64: uint8ToBase64(scenarioBytes),
    localFiles,
  }
}

export interface MapPackEntry {
  id: string
  slug: string
  displayName: string
  shortDescription: string
  playerCount: number
  starCount: number
  planetCount: number
  scenarioBase64: string
  previewDataUrl: string | null
  sourceLabel: string
}

export interface MapPackConfig {
  packSlug: string
  displayName: string
  shortDescription: string
  author: string
  displayVersion: string
  compatibilityVersion: number
  logoDataUrl: string | null
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64)
  const arr = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i)
  return arr
}

export async function createMapPackEntryFromDoc(
  doc: MapDocument,
  picturePngBytes: Uint8Array,
  previewDataUrl: string
): Promise<MapPackEntry> {
  const slug = sanitizeSlug(doc.meta.scenarioSlug || doc.meta.displayName)
  const displayName = doc.meta.displayName.trim() || slug
  const shortDescription =
    doc.meta.shortDescription.trim() || `${displayName} — custom Sins 2 scenario.`

  const scenarioZip = new JSZip()
  scenarioZip.file('scenario_info.json', JSON.stringify(buildScenarioInfoJson(doc, slug), null, 2))
  scenarioZip.file('galaxy_chart.json', JSON.stringify(buildGalaxyChartJson(doc), null, 2))
  scenarioZip.file('galaxy_chart_fillings.json', JSON.stringify({ version: 1 }, null, 2))
  scenarioZip.file('picture.png', picturePngBytes)
  const scenarioBytes = await scenarioZip.generateAsync({ type: 'uint8array' })

  const starCount = doc.nodes.filter((n) => isStarNode(n.filling_name)).length
  return {
    id: `${slug}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    slug,
    displayName,
    shortDescription,
    playerCount: doc.meta.playerCount,
    starCount,
    planetCount: doc.nodes.length - starCount,
    scenarioBase64: uint8ToBase64(scenarioBytes),
    previewDataUrl,
    sourceLabel: 'Editor Snapshot',
  }
}

export async function parseScenarioFileForPack(
  fileName: string,
  scenarioBytes: Uint8Array
): Promise<MapPackEntry> {
  const zip = await JSZip.loadAsync(scenarioBytes)
  const infoText = await zip.file('scenario_info.json')?.async('text')
  const info = infoText ? JSON.parse(infoText) : {}
  const picEntry = zip.file('picture.png')
  let previewDataUrl: string | null = null
  if (picEntry) {
    const picBytes = await picEntry.async('uint8array')
    previewDataUrl = `data:image/png;base64,${uint8ToBase64(picBytes)}`
  }

  const rawSlug = fileName.replace(/\.scenario$/i, '')
  const slug = sanitizeSlug(rawSlug)
  const niceName = rawSlug
    .replace(/^public_/, '')
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  return {
    id: `${slug}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    slug,
    displayName: niceName || slug,
    shortDescription: `Included in custom Sins of a Solar Empire II map pack.`,
    playerCount: info?.desired_player_slots_configuration?.player_count ?? 2,
    starCount: Array.isArray(info?.star_counts) ? info.star_counts[0] : 1,
    planetCount: Array.isArray(info?.planet_counts) ? info.planet_counts[0] : 0,
    scenarioBase64: uint8ToBase64(scenarioBytes),
    previewDataUrl,
    sourceLabel: fileName,
  }
}

// Bundles N scenarios into a single root-level mod.io .zip:
// one uniforms/scenario.uniforms array + one merged en.localized_text + scenarios/<slug>.scenario for each map.
export async function buildMapPackModPackage(
  packMeta: MapPackConfig,
  entries: MapPackEntry[]
): Promise<BuiltModPackage> {
  if (entries.length === 0) {
    throw new Error('Add at least one map to the pack before exporting.')
  }

  const packSlug = sanitizeSlug(packMeta.packSlug || packMeta.displayName || 'custom_map_pack')
  const packName = packMeta.displayName.trim() || 'Custom Map Pack'
  const packDesc =
    packMeta.shortDescription.trim() ||
    `${packName} — ${entries.length} custom Sins of a Solar Empire II maps.`

  const modZip = new JSZip()
  const localFiles: { relativePath: string; base64Data: string }[] = []
  const scenarioSlugs: string[] = []
  const localizedMap: Record<string, string> = {}
  const usedSlugs = new Set<string>()
  let fallbackCoverBytes: Uint8Array | null = null

  for (const entry of entries) {
    // guarantee unique slugs so two maps in the same pack never clobber each other
    let slug = sanitizeSlug(entry.slug || entry.displayName)
    let suffix = 2
    while (usedSlugs.has(slug)) {
      slug = `${sanitizeSlug(entry.slug || entry.displayName)}_${suffix++}`
    }
    usedSlugs.add(slug)
    scenarioSlugs.push(slug)

    const displayName = entry.displayName.trim() || slug
    const shortDesc = entry.shortDescription.trim() || `${displayName} — custom Sins 2 scenario.`
    localizedMap[`scenario.${slug}.name`] = displayName
    localizedMap[`scenario.${slug}.desc`] = shortDesc

    // sync scenario_info.json name/desc localization keys with the final pack slug
    const innerBytes = base64ToUint8(entry.scenarioBase64)
    const innerZip = await JSZip.loadAsync(innerBytes)
    const infoFile = innerZip.file('scenario_info.json')
    if (infoFile) {
      try {
        const parsedInfo = JSON.parse(await infoFile.async('text'))
        parsedInfo.name = `scenario.${slug}.name`
        parsedInfo.description = `scenario.${slug}.desc`
        innerZip.file('scenario_info.json', JSON.stringify(parsedInfo, null, 2))
      } catch {
        // leave original scenario_info.json untouched if malformed
      }
    }
    if (!fallbackCoverBytes) {
      const pic = innerZip.file('picture.png')
      if (pic) fallbackCoverBytes = await pic.async('uint8array')
    }

    const updatedScenarioBytes = await innerZip.generateAsync({ type: 'uint8array' })
    const relPath = `scenarios/${slug}.scenario`
    modZip.file(relPath, updatedScenarioBytes)
    localFiles.push({ relativePath: relPath, base64Data: uint8ToBase64(updatedScenarioBytes) })
  }

  // Pack cover image (custom logo takes priority, else first map's picture.png)
  let logoFileName: string | undefined
  if (packMeta.logoDataUrl) {
    const logoBytes = dataUrlToUint8(packMeta.logoDataUrl)
    logoFileName = 'logo.png'
    modZip.file('logo.png', logoBytes)
    localFiles.push({ relativePath: 'logo.png', base64Data: uint8ToBase64(logoBytes) })
  } else if (fallbackCoverBytes) {
    logoFileName = 'picture.png'
    modZip.file('picture.png', fallbackCoverBytes)
    localFiles.push({ relativePath: 'picture.png', base64Data: uint8ToBase64(fallbackCoverBytes) })
  }

  const modMeta: any = {
    compatibility_version: packMeta.compatibilityVersion || 2,
    display_version: packMeta.displayVersion.trim() || '1.0.0',
    display_name: packName,
    short_description: packDesc,
  }
  if (logoFileName) {
    modMeta.logos = {
      large_logo: logoFileName,
      small_logo: logoFileName,
    }
  }
  if (packMeta.author.trim()) modMeta.author = packMeta.author.trim()
  const modMetaText = JSON.stringify(modMeta, null, 2)

  const scenarioUniformsText = JSON.stringify(
    {
      version: 1,
      scenarios: scenarioSlugs,
      fake_server_scenarios: [],
      dlc_scenarios: [],
      dlc_multiplayer_scenarios: [],
    },
    null,
    2
  )

  const localizedText = JSON.stringify(localizedMap, null, 2)

  modZip.file('.mod_meta_data', modMetaText)
  modZip.file('uniforms/scenario.uniforms', scenarioUniformsText)
  modZip.file('localized_text/en.localized_text', localizedText)

  localFiles.unshift(
    { relativePath: '.mod_meta_data', base64Data: btoa(unescape(encodeURIComponent(modMetaText))) },
    {
      relativePath: 'uniforms/scenario.uniforms',
      base64Data: btoa(unescape(encodeURIComponent(scenarioUniformsText))),
    },
    {
      relativePath: 'localized_text/en.localized_text',
      base64Data: btoa(unescape(encodeURIComponent(localizedText))),
    }
  )

  const modZipBytes = await modZip.generateAsync({ type: 'uint8array' })

  return {
    slug: packSlug,
    modIoZipBase64: uint8ToBase64(modZipBytes),
    scenarioZipBase64: '',
    localFiles,
  }
}

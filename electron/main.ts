import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'

let mainWindow: BrowserWindow | null = null

interface AppSettings {
  sins2Path?: string
  activeModPaths?: string[]
  extraModPaths?: string[]
}

function getSettingsPath(): string {
  return path.join(app.getPath('userData'), 'gravity-well-settings.json')
}

function readSettings(): AppSettings {
  try {
    const p = getSettingsPath()
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8'))
    }
  } catch {
    // ignore corrupt settings
  }
  return {}
}

function writeSettings(settings: AppSettings): void {
  try {
    fs.writeFileSync(getSettingsPath(), JSON.stringify(settings, null, 2), 'utf8')
  } catch {
    // ignore
  }
}

function isValidSins2Dir(dir: string | undefined): dir is string {
  if (!dir) return false
  return fs.existsSync(path.join(dir, 'sins2.exe')) || fs.existsSync(path.join(dir, 'uniforms'))
}

function parseSteamLibraryFolders(): string[] {
  // yeah we're regex-ing Valve's VDF format instead of pulling in a 400kb parser. live a little.
  const results: string[] = []
  const steamCandidates = [
    'C:\\Program Files (x86)\\Steam\\steamapps\\libraryfolders.vdf',
    'C:\\Program Files\\Steam\\steamapps\\libraryfolders.vdf',
  ]
  for (const vdfPath of steamCandidates) {
    if (!fs.existsSync(vdfPath)) continue
    try {
      const content = fs.readFileSync(vdfPath, 'utf8')
      const matches = content.matchAll(/"path"\s+"([^"]+)"/g)
      for (const m of matches) {
        const libPath = m[1].replace(/\\\\/g, '\\')
        results.push(path.join(libPath, 'steamapps', 'common', 'Sins2'))
      }
    } catch {
      // ignore
    }
  }
  return results
}

function autoDetectSins2Dir(): string | null {
  const saved = readSettings().sins2Path
  if (isValidSins2Dir(saved)) return saved

  const candidates = [
    ...parseSteamLibraryFolders(),
    'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Sins2',
    'D:\\SteamLibrary\\steamapps\\common\\Sins2',
    'E:\\SteamLibrary\\steamapps\\common\\Sins2',
    'F:\\SteamLibrary\\steamapps\\common\\Sins2',
    'C:\\Program Files\\Epic Games\\Sins2',
    'D:\\Games\\Sins2',
  ]

  for (const c of candidates) {
    if (isValidSins2Dir(c)) {
      writeSettings({ ...readSettings(), sins2Path: c })
      return c
    }
  }
  return null
}

const FILLING_TO_TEXTURE_CANDIDATES: Record<string, string[]> = {
  random_star: ['yellow_star_hud_icon200.png', 'yellow_star_hud_icon.png', 'star_hud_icon200.png'],
  random_yellow_star: ['yellow_star_hud_icon200.png', 'yellow_star_hud_icon.png'],
  random_orange_star: ['orange_star_hud_icon200.png', 'orange_star_hud_icon.png'],
  random_red_star: ['red_star_hud_icon200.png', 'red_star_hud_icon.png'],
  random_blue_star: ['blue_star_hud_icon200.png', 'blue_star_hud_icon.png'],
  random_white_star: ['white_star_hud_icon200.png', 'white_star_hud_icon.png'],
  random_neutron_star: ['neutron_star_hud_icon200.png', 'neutron_star_hud_icon.png'],
  random_black_hole: ['black_hole_star_hud_icon200.png', 'black_hole_star_hud_icon.png'],
  random_black_hole_star: ['black_hole_star_hud_icon200.png', 'black_hole_star_hud_icon.png'],
  random_binary_star: ['yellow_star_hud_icon200.png'],

  player_home_planet: ['terran_planet_0_hud_icon200.png', 'terran_planet_0_hud_icon.png'],
  random_terran_planet: ['terran_planet_0_hud_icon200.png', 'terran_planet_0_hud_icon.png'],
  random_desert_planet: ['desert_planet_0_hud_icon200.png', 'desert_planet_0_hud_icon.png'],
  random_volcanic_planet: ['volcanic_planet_0_hud_icon200.png', 'volcanic_planet_0_hud_icon.png'],
  random_ice_planet: ['ice_planet_0_hud_icon200.png', 'ice_planet_0_hud_icon.png'],
  random_oceanic_planet: ['oceanic_planet_0_hud_icon200.png', 'oceanic_planet_0_hud_icon.png'],
  random_ferrous_planet: ['ferrous_planet_0_hud_icon200.png', 'ferrous_planet_0_hud_icon.png'],
  random_swamp_planet: ['swamp_planet_0_hud_icon200.png', 'swamp_planet_0_hud_icon.png'],
  random_crystalline_planet: ['crystalline_planet_0_hud_icon200.png', 'crystalline_planet_0_hud_icon.png'],
  random_city_planet: ['tec_city_planet_hud_icon200.png', 'tec_city_planet_1_hud_icon200.png'],
  random_gas_giant_planet: ['gas_giant_planet_0_hud_icon200.png', 'gas_giant_planet_0_hud_icon.png'],
  random_barren_planet: ['planet_barren_hud_icon200.png', 'barren_planet_shrouded_hud_icon200.png'],
  random_magnetic_planet: ['magnetic_planet_hud_icon200.png'],
  random_irradiated_planet: ['irradiated_planet_hud_icon200.png'],
  random_shattered_planet: ['shattered_planet_hud_icon200.png'],
  random_ship_graveyard_planet: ['ship_graveyard_hud_icon200.png'],
  random_greenhouse_planet: ['swamp_planet_0_hud_icon200.png'],
  random_brown_dwarf_planet: ['brown_dwarf_fixture_bonus_hud_icon200.png'],
  random_uncolonizable_planet: ['unknown_planet_hud_icon200.png'],

  random_moon_planet: ['moon_planet_0_hud_icon200.png'],
  random_moon_planet_weighted: ['moon_planet_0_hud_icon200.png'],
  random_ice_moon_planet: ['ice_moon_hud_icon200.png'],
  random_volcanic_moon_planet: ['volcanic_moon_hud_icon200.png'],

  random_asteroid: ['asteroid_planet_0_hud_icon200.png'],
  random_asteroid_line_cluster: ['asteroid_planet_0_hud_icon200.png'],
  random_dead_asteroid: ['asteroid_planet_shrouded_hud_icon200.png'],
  random_ice_asteroid: ['ice_asteroid_planet_shrouded_hud_icon200.png', 'ice_crystal_asteroid_hud_icon200.png'],
  hive_asteroid: ['planet_hive_hud_icon200.png'],
  random_hive_asteroid: ['planet_hive_hud_icon200.png'],

  pirate_home: ['pirate_base_planet_0_hud_icon200.png'],
  wormhole_fixture: ['wormhole_fixture_0_hud_icon200.png'],
  random_antimatter_fountain_fixture: ['gravity_well_antimatter_hud_icon200.png'],
  random_radiation_storm_fixture: ['gravity_well_radiation_hud_icon200.png'],
  random_plasma_storm_fixture: ['gravity_well_plasma_hud_icon200.png'],
  random_magnetic_cloud_fixture: ['gravity_well_magnetic_hud_icon200.png'],
  random_ice_field_fixture: ['gravity_well_ice_cloud_hud_icon200.png'],
  random_impassable_well_fixture: ['gravity_well_impassable_hud_icon200.png'],
  random_space_junk_fixture: ['ship_graveyard_hud_icon200.png'],
}

function humanizeId(id: string): string {
  return id
    .replace(/^scenario\./, '')
    .replace(/\.name$/, '')
    .replace(/^public_/, '')
    .replace(/^random_/, '')
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function findModToolsNodeGraphics(sins2Path: string): string | null {
  const parent = path.dirname(sins2Path)
  const candidates = [
    path.join(parent, 'Sins of a Solar Empire II Modding Tools', 'SolarForge', 'bin', 'NodeGraphics'),
    path.join(parent, 'sins2modtools', 'SolarForge', 'bin', 'NodeGraphics'),
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  return null
}

function readJsonSafe(filePath: string): any | null {
  try {
    if (!fs.existsSync(filePath)) return null
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function readPngDataUrl(filePath: string): string | null {
  try {
    if (!fs.existsSync(filePath)) return null
    return `data:image/png;base64,${fs.readFileSync(filePath).toString('base64')}`
  } catch {
    return null
  }
}

function discoverInstalledMods(extraModPaths: string[] = []) {
  // Sins 2 hides mods in THREE different folders depending on local dev vs in-game mod.io vs Public.
  // spent a solid evening wondering why half my mod list was invisible before finding Public\mod.io.
  const localAppData = process.env.LOCALAPPDATA || app.getPath('appData')
  const modsRoot = path.join(localAppData, 'sins2', 'mods')
  const publicModIoRoot = 'C:\\Users\\Public\\mod.io\\5762\\mods'
  const foundDirs = new Set<string>()

  const scanDir = (dir: string, depth: number, maxDepth: number) => {
    if (!fs.existsSync(dir) || depth > maxDepth) return
    const metaPath = path.join(dir, '.mod_meta_data')
    if (fs.existsSync(metaPath) && dir !== modsRoot) {
      foundDirs.add(dir)
      return
    }
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          scanDir(path.join(dir, entry.name), depth + 1, maxDepth)
        }
      }
    } catch {
      // ignore unreadable
    }
  }

  // Scan local mods + modio\5762\mods (depth 4) + Public mod.io folder
  scanDir(modsRoot, 0, 5)
  scanDir(publicModIoRoot, 0, 3)
  for (const extra of extraModPaths) {
    if (fs.existsSync(extra)) foundDirs.add(extra)
  }

  // Deduplicate by folder ID / displayName (prefer local mods > local modio > Public mod.io)
  const seenKey = new Map<string, any>()
  const priorityOf = (dir: string) => {
    const lower = dir.toLowerCase()
    if (lower.includes('\\public\\mod.io\\')) return 1
    if (lower.includes('\\modio\\')) return 2
    return 3
  }

  for (const dir of foundDirs) {
    const meta = readJsonSafe(path.join(dir, '.mod_meta_data')) || {}
    const folderName = path.basename(dir)
    const displayName = meta.display_name || folderName
    const logoName = meta.logos?.small_logo || meta.logos?.large_logo || 'logo.png'
    const logoDataUrl = readPngDataUrl(path.join(dir, logoName))
    const prio = priorityOf(dir)
    const sourceTag = prio === 3 ? 'Local' : prio === 2 ? 'mod.io' : 'Public mod.io'

    const entry = {
      id: dir,
      folderPath: dir,
      displayName,
      displayVersion: meta.display_version || '1.0',
      shortDescription: meta.short_description || `[${sourceTag}]`,
      compatibilityVersion: meta.compatibility_version ?? 2,
      logoDataUrl,
      hasGalaxyUniforms: fs.existsSync(path.join(dir, 'uniforms', 'galaxy_generator.uniforms')),
      hasEntities: fs.existsSync(path.join(dir, 'entities')),
      hasTextures: fs.existsSync(path.join(dir, 'textures')),
      hasScenarios: fs.existsSync(path.join(dir, 'scenarios')),
      _prio: prio,
    }

    const dedupKey = `${displayName.toLowerCase()}::${folderName.toLowerCase()}`
    const existing = seenKey.get(dedupKey)
    if (!existing || prio > existing._prio) {
      seenKey.set(dedupKey, entry)
    }
  }

  return Array.from(seenKey.values())
    .map(({ _prio, ...rest }) => rest)
    .sort((a, b) => a.displayName.localeCompare(b.displayName))
}

function parseNpcRangeProfile(playerDefName: string, searchDirs: string[]) {
  // walk backwards so active mods (MEM, race packs, etc.) override vanilla NPC ranges
  for (let i = searchDirs.length - 1; i >= 0; i--) {
    const playerPath = path.join(searchDirs[i], 'entities', `${playerDefName}.player`)
    const data = readJsonSafe(playerPath)
    if (!data) continue
    const profile: {
      rewardRange?: number
      fleetMaxJumps?: number
      raidTypes?: { raidType: string; maxJumpDistance: number }[]
    } = {}

    // recursive json gremlin walk because modders nest these keys differently than vanilla
    const walk = (obj: any) => {
      if (!obj || typeof obj !== 'object') return
      if (typeof obj.reward_between_gravity_well_range === 'number') {
        profile.rewardRange = obj.reward_between_gravity_well_range
      }
      if (typeof obj.max_jumps_from_home_planet_for_fleets === 'number') {
        profile.fleetMaxJumps = obj.max_jumps_from_home_planet_for_fleets
      }
      if (Array.isArray(obj.raid_types)) {
        profile.raidTypes = obj.raid_types
          .filter((r: any) => typeof r?.max_jump_distance === 'number')
          .map((r: any) => ({
            raidType: String(r.raid_type || 'raid'),
            maxJumpDistance: Number(r.max_jump_distance),
          }))
      }
      for (const v of Object.values(obj)) {
        if (v && typeof v === 'object') walk(v)
      }
    }
    walk(data)
    return profile
  }
  return undefined
}

function classifyFilling(name: string): {
  category: 'star' | 'planet' | 'moon' | 'asteroid' | 'special'
  radius: number
  color: string
  colonizable: boolean
  playerHomeEligible: boolean
} {
  const lower = name.toLowerCase()
  if (lower.includes('star') || lower.includes('black_hole')) {
    return { category: 'star', radius: 32, color: '#fbbf24', colonizable: false, playerHomeEligible: false }
  }
  if (lower.includes('moon')) {
    return { category: 'moon', radius: 15, color: '#cbd5e1', colonizable: true, playerHomeEligible: false }
  }
  if (lower.includes('asteroid')) {
    return { category: 'asteroid', radius: 14, color: '#94a3b8', colonizable: true, playerHomeEligible: false }
  }
  if (lower.includes('fixture') || lower.includes('wormhole') || lower.includes('pirate') || lower.includes('gate')) {
    return { category: 'special', radius: 18, color: '#22d3ee', colonizable: false, playerHomeEligible: false }
  }
  return {
    category: 'planet',
    radius: 20,
    color: '#38bdf8',
    colonizable: true,
    playerHomeEligible: lower.includes('home') || lower.includes('terran') || lower.includes('city'),
  }
}

async function loadGameAssetsFromDir(
  sins2Path: string | null,
  activeModPaths: string[] = [],
  extraModPaths: string[] = []
) {
  const installedMods = discoverInstalledMods(extraModPaths)
  const validActiveMods = activeModPaths.filter((p) => fs.existsSync(p))
  const modNameByPath = new Map<string, string>(
    installedMods.map((m) => [m.folderPath, m.displayName])
  )

  const defaultSkyboxes = [
    'skybox_random',
    'skybox_cloud_9',
    'skybox_cloud_10',
    'skybox_cloud_11',
    'skybox_cloud_12',
    'skybox_cloud_13',
    'skybox_cloud_14',
    'skybox_cloud_15',
    'skybox_cloud_16',
    'skybox_cloud_17',
    'skybox_cloud_18',
    'skybox_starfield',
    'skybox_black',
  ]

  if (!sins2Path || !isValidSins2Dir(sins2Path)) {
    return {
      sins2Path: null,
      found: false,
      skyboxes: defaultSkyboxes,
      npcs: [],
      customBodyTypes: [],
      customArtifacts: [],
      icons: {},
      vanillaScenarios: [],
      loadedIconCount: 0,
      installedMods,
      activeModPaths: validActiveMods,
    }
  }

  // load order matters: base game first, then active mods in order so mods win every override fight
  const layerDirs = [sins2Path, ...validActiveMods]

  // 1. Merge localized text
  const localizedEn: Record<string, string> = {}
  for (const dir of layerDirs) {
    const loc = readJsonSafe(path.join(dir, 'localized_text', 'en.localized_text'))
    if (loc && typeof loc === 'object') Object.assign(localizedEn, loc)
  }

  // 2. Merge Skyboxes
  const skyboxSet = new Set<string>(defaultSkyboxes)
  for (const dir of layerDirs) {
    const sb = readJsonSafe(path.join(dir, 'uniforms', 'random_skybox_filling.uniforms'))
    if (Array.isArray(sb?.random_skybox_fillings)) {
      for (const item of sb.random_skybox_fillings) {
        if (typeof item?.name === 'string' && item.name !== 'front_end_scene') {
          skyboxSet.add(item.name)
        }
      }
    }
  }

  // 3. Merge NPCs & Custom Fillings from galaxy_generator.uniforms
  const npcMap = new Map<string, any>()
  const baseFillingNames = new Set<string>()
  const customBodyTypesMap = new Map<string, any>()

  for (let i = 0; i < layerDirs.length; i++) {
    const dir = layerDirs[i]
    const isMod = i > 0
    const modName = isMod ? modNameByPath.get(dir) || path.basename(dir) : undefined
    const gg = readJsonSafe(path.join(dir, 'uniforms', 'galaxy_generator.uniforms'))
    if (!gg?.fillings) continue

    if (Array.isArray(gg.fillings.npc_fillings)) {
      for (const n of gg.fillings.npc_fillings) {
        if (typeof n?.name !== 'string') continue
        const playerDef = n.filling?.player_definition || `${n.name}_npc`
        npcMap.set(n.name, {
          name: n.name,
          label: humanizeId(n.name),
          type: n.filling?.npc_filling_type || 'enemy_faction',
          playerDefinition: playerDef,
          sourceMod: modName,
          ranges: parseNpcRangeProfile(playerDef, layerDirs),
        })
      }
    }

    const collectFillings = (arr: any[]) => {
      for (const f of arr) {
        if (typeof f?.name !== 'string') continue
        if (!isMod) {
          baseFillingNames.add(f.name)
        } else if (!baseFillingNames.has(f.name)) {
          const cls = classifyFilling(f.name)
          customBodyTypesMap.set(f.name, {
            fillingName: f.name,
            label: humanizeId(f.name),
            ...cls,
            sourceMod: modName,
          })
        }
      }
    }
    if (Array.isArray(gg.fillings.node_fillings)) collectFillings(gg.fillings.node_fillings)
    if (Array.isArray(gg.fillings.fixture_fillings)) collectFillings(gg.fillings.fixture_fillings)
  }

  // 4. Discover custom artifacts from active mods' entities/
  const customArtifacts: any[] = []
  const seenArtifacts = new Set<string>()
  for (const modDir of validActiveMods) {
    const modName = modNameByPath.get(modDir) || path.basename(modDir)
    const entDir = path.join(modDir, 'entities')
    if (!fs.existsSync(entDir)) continue
    try {
      for (const f of fs.readdirSync(entDir)) {
        if (f.includes('artifact') && f.endsWith('.unit_item')) {
          const id = f.replace(/\.unit_item$/, '')
          if (!seenArtifacts.has(id)) {
            seenArtifacts.add(id)
            customArtifacts.push({
              id,
              label: `${humanizeId(id)} (${modName})`,
              group: id.includes('ship') ? 'Ship' : 'Planet',
              sourceMod: modName,
            })
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // 5. Load real PNG icons (mods override base textures!)
  const icons: Record<string, string> = {}
  const nodeGraphicsDir = findModToolsNodeGraphics(sins2Path)

  const resolveIconForFilling = (filling: string, candidates: string[]) => {
    // Check active mods' textures first (highest priority)
    for (let i = validActiveMods.length - 1; i >= 0; i--) {
      const texDir = path.join(validActiveMods[i], 'textures')
      if (!fs.existsSync(texDir)) continue
      for (const c of candidates) {
        const d = readPngDataUrl(path.join(texDir, c))
        if (d) return d
      }
    }
    // Then SolarForge NodeGraphics if present
    if (nodeGraphicsDir) {
      const d = readPngDataUrl(path.join(nodeGraphicsDir, `${filling}.png`))
      if (d) return d
    }
    // Then base Sins 2 textures
    const baseTex = path.join(sins2Path, 'textures')
    for (const c of candidates) {
      const d = readPngDataUrl(path.join(baseTex, c))
      if (d) return d
    }
    return null
  }

  for (const [filling, candidates] of Object.entries(FILLING_TO_TEXTURE_CANDIDATES)) {
    const dataUrl = resolveIconForFilling(filling, candidates)
    if (dataUrl) icons[filling] = dataUrl
  }

  // Also try matching icons for custom mod fillings
  for (const [filling] of customBodyTypesMap) {
    const clean = filling.replace(/^random_/, '')
    const candidates = [
      `${filling}_hud_icon200.png`,
      `${filling}_hud_icon.png`,
      `${clean}_hud_icon200.png`,
      `${clean}_hud_icon.png`,
      `${clean}_0_hud_icon200.png`,
      `${clean}_0_hud_icon.png`,
    ]
    const dataUrl = resolveIconForFilling(filling, candidates)
    if (dataUrl) icons[filling] = dataUrl
  }

  // 6. Scan vanilla + active mod scenarios
  const vanillaScenarios: any[] = []
  const scanScenarios = async (dir: string, sourceMod?: string) => {
    const scenariosDir = path.join(dir, 'scenarios')
    if (!fs.existsSync(scenariosDir)) return
    const files = fs
      .readdirSync(scenariosDir)
      .filter((f) => f.endsWith('.scenario') && (sourceMod || (f.startsWith('public_') && !f.includes('_random_'))))
      .sort()

    for (const file of files) {
      const fullPath = path.join(scenariosDir, file)
      try {
        const buf = fs.readFileSync(fullPath)
        const zip = await JSZip.loadAsync(buf)
        const infoEntry = zip.file('scenario_info.json')
        const chartEntry = zip.file('galaxy_chart.json')
        if (!infoEntry || !chartEntry) continue
        const info = JSON.parse(await infoEntry.async('text'))
        const rawName: string = info.name || file.replace(/\.scenario$/, '')
        const displayName = localizedEn[rawName] || humanizeId(rawName)
        vanillaScenarios.push({
          fileName: file,
          fullPath,
          displayName,
          playerCount: info.desired_player_slots_configuration?.player_count ?? 2,
          teamCount: info.desired_player_slots_configuration?.team_count ?? 0,
          planetCount: Array.isArray(info.planet_counts) ? info.planet_counts[0] : 0,
          starCount: Array.isArray(info.star_counts) ? info.star_counts[0] : 1,
          hasWormholes: Boolean(info.has_wormholes),
          sourceMod,
        })
      } catch {
        // skip
      }
    }
  }

  for (const modDir of validActiveMods) {
    await scanScenarios(modDir, modNameByPath.get(modDir) || path.basename(modDir))
  }
  await scanScenarios(sins2Path)

  return {
    sins2Path,
    found: true,
    skyboxes: Array.from(skyboxSet),
    npcs: Array.from(npcMap.values()),
    customBodyTypes: Array.from(customBodyTypesMap.values()),
    customArtifacts,
    icons,
    vanillaScenarios,
    loadedIconCount: Object.keys(icons).length,
    installedMods,
    activeModPaths: validActiveMods,
  }
}

async function readScenarioArchive(fullPath: string) {
  const buf = fs.readFileSync(fullPath)
  const zip = await JSZip.loadAsync(buf)
  const infoText = await zip.file('scenario_info.json')?.async('text')
  const chartText = await zip.file('galaxy_chart.json')?.async('text')
  if (!chartText) {
    throw new Error('This .scenario file does not contain a baked galaxy_chart.json (it may be procedural-only).')
  }
  return {
    fileName: path.basename(fullPath),
    scenarioInfo: infoText ? JSON.parse(infoText) : {},
    galaxyChart: JSON.parse(chartText),
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#070b14',
    title: 'Gravity Well — Sins of a Solar Empire II Map Editor',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(() => {
  createWindow()

  ipcMain.handle('sins2:detect', async () => {
    const settings = readSettings()
    const dir = autoDetectSins2Dir()
    return loadGameAssetsFromDir(dir, settings.activeModPaths || [], settings.extraModPaths || [])
  })

  ipcMain.handle('sins2:browse', async () => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Sins of a Solar Empire II Game Folder (containing sins2.exe)',
      properties: ['openDirectory'],
    })
    if (res.canceled || res.filePaths.length === 0) return null
    const chosen = res.filePaths[0]
    const settings = { ...readSettings(), sins2Path: chosen }
    writeSettings(settings)
    return loadGameAssetsFromDir(chosen, settings.activeModPaths || [], settings.extraModPaths || [])
  })

  ipcMain.handle('mods:set-active', async (_evt, modPaths: string[]) => {
    const settings = { ...readSettings(), activeModPaths: modPaths }
    writeSettings(settings)
    const dir = autoDetectSins2Dir()
    return loadGameAssetsFromDir(dir, modPaths, settings.extraModPaths || [])
  })

  ipcMain.handle('mods:browse-extra', async () => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Select a Sins 2 Mod Folder (containing .mod_meta_data)',
      properties: ['openDirectory'],
    })
    if (res.canceled || res.filePaths.length === 0) return null
    const chosen = res.filePaths[0]
    const settings = readSettings()
    const extra = Array.from(new Set([...(settings.extraModPaths || []), chosen]))
    const active = Array.from(new Set([...(settings.activeModPaths || []), chosen]))
    writeSettings({ ...settings, extraModPaths: extra, activeModPaths: active })
    const dir = autoDetectSins2Dir()
    return loadGameAssetsFromDir(dir, active, extra)
  })

  ipcMain.handle('scenario:load-file', async (_evt, fullPath: string) => {
    return readScenarioArchive(fullPath)
  })

  ipcMain.handle('scenario:open-dialog', async () => {
    if (!mainWindow) return null
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Open Sins 2 Scenario (.scenario)',
      filters: [{ name: 'Sins 2 Scenario', extensions: ['scenario'] }],
      properties: ['openFile'],
    })
    if (res.canceled || res.filePaths.length === 0) return null
    return readScenarioArchive(res.filePaths[0])
  })

  ipcMain.handle('scenario:open-multi-dialog', async () => {
    if (!mainWindow) return []
    const localAppData = process.env.LOCALAPPDATA || app.getPath('appData')
    const dropInDir = path.join(localAppData, 'sins2', 'drop_in_scenarios')
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Add .scenario File(s) to Map Pack',
      defaultPath: fs.existsSync(dropInDir) ? dropInDir : undefined,
      filters: [{ name: 'Sins 2 Scenario', extensions: ['scenario'] }],
      properties: ['openFile', 'multiSelections'],
    })
    if (res.canceled || res.filePaths.length === 0) return []
    return res.filePaths.map((fp) => ({
      fileName: path.basename(fp),
      base64Data: fs.readFileSync(fp).toString('base64'),
    }))
  })

  ipcMain.handle('export:save-modio-zip', async (_evt, suggestedName: string, base64Zip: string) => {
    if (!mainWindow) return { saved: false }
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Export mod.io Ready Map Mod (.zip)',
      defaultPath: `${suggestedName}.zip`,
      filters: [{ name: 'mod.io Mod Archive (.zip)', extensions: ['zip'] }],
    })
    if (res.canceled || !res.filePath) return { saved: false }
    fs.writeFileSync(res.filePath, Buffer.from(base64Zip, 'base64'))
    return { saved: true, path: res.filePath }
  })

  ipcMain.handle(
    'export:install-local-mod',
    async (_evt, modSlug: string, files: { relativePath: string; base64Data: string }[]) => {
      const localAppData = process.env.LOCALAPPDATA || app.getPath('appData')
      const modDir = path.join(localAppData, 'sins2', 'mods', modSlug)
      try {
        fs.mkdirSync(modDir, { recursive: true })
        for (const f of files) {
          const dest = path.join(modDir, f.relativePath)
          fs.mkdirSync(path.dirname(dest), { recursive: true })
          fs.writeFileSync(dest, Buffer.from(f.base64Data, 'base64'))
        }
        return { ok: true, modDir }
      } catch (err: any) {
        return { ok: false, modDir, error: String(err?.message || err) }
      }
    }
  )

  ipcMain.handle('export:install-dropin', async (_evt, scenarioSlug: string, base64Scenario: string) => {
    const localAppData = process.env.LOCALAPPDATA || app.getPath('appData')
    const dropInDir = path.join(localAppData, 'sins2', 'drop_in_scenarios')
    const filePath = path.join(dropInDir, `${scenarioSlug}.scenario`)
    try {
      fs.mkdirSync(dropInDir, { recursive: true })
      fs.writeFileSync(filePath, Buffer.from(base64Scenario, 'base64'))
      return { ok: true, filePath }
    } catch (err: any) {
      return { ok: false, filePath, error: String(err?.message || err) }
    }
  })

  ipcMain.handle('shell:open-external', async (_evt, url: string) => {
    await shell.openExternal(url)
  })

  ipcMain.handle('shell:open-path', async (_evt, targetPath: string) => {
    await shell.openPath(targetPath)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

import type { BodyTypeDef } from '../types/scenario'

export const PLAYER_COLORS = [
  '#38bdf8', // P1 Cyan
  '#f43f5e', // P2 Rose
  '#22c55e', // P3 Emerald
  '#f59e0b', // P4 Amber
  '#a855f7', // P5 Violet
  '#ec4899', // P6 Pink
  '#14b8a6', // P7 Teal
  '#eab308', // P8 Yellow
  '#6366f1', // P9 Indigo
  '#fb923c', // P10 Orange
] as const

export const ARTIFACT_OPTIONS: { id: string; label: string; group: 'Planet' | 'Ship' }[] = [
  { id: 'culture_bonus_planet_artifact', label: 'Culture Bonus (Planet)', group: 'Planet' },
  { id: 'matter_compressor_planet_artifact', label: 'Matter Compressor (Planet)', group: 'Planet' },
  { id: 'relativistic_factories_planet_artifact', label: 'Relativistic Factories (Planet)', group: 'Planet' },
  { id: 'research_archive_planet_artifact', label: 'Research Archive (Planet)', group: 'Planet' },
  { id: 'tachyon_comms_relay_planet_artifact', label: 'Tachyon Comms Relay (Planet)', group: 'Planet' },
  { id: 'universal_terrarium_planet_artifact', label: 'Universal Terrarium (Planet)', group: 'Planet' },
  { id: 'exoforce_matrix_ship_artifact', label: 'Exoforce Matrix (Ship)', group: 'Ship' },
  { id: 'kinetic_intensifier_ship_artifact', label: 'Kinetic Intensifier (Ship)', group: 'Ship' },
  { id: 'mass_negation_core_ship_artifact', label: 'Mass Negation Core (Ship)', group: 'Ship' },
  { id: 'power_core_relic_ship_artifact', label: 'Power Core Relic (Ship)', group: 'Ship' },
  { id: 'resilient_metaloids_ship_artifact', label: 'Resilient Metaloids (Ship)', group: 'Ship' },
  { id: 'weapon_symbiote_ship_artifact', label: 'Weapon Symbiote (Ship)', group: 'Ship' },
]

export const BODY_TYPES: BodyTypeDef[] = [
  // Stars
  { fillingName: 'random_star', label: 'Random Star', category: 'star', radius: 32, color: '#fbbf24', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_yellow_star', label: 'Yellow Star', category: 'star', radius: 32, color: '#facc15', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_blue_star', label: 'Blue Giant', category: 'star', radius: 36, color: '#60a5fa', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_orange_star', label: 'Orange Star', category: 'star', radius: 32, color: '#fb923c', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_red_star', label: 'Red Giant', category: 'star', radius: 35, color: '#ef4444', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_white_star', label: 'White Dwarf', category: 'star', radius: 24, color: '#e2e8f0', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_neutron_star', label: 'Neutron Star', category: 'star', radius: 24, color: '#c084fc', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_black_hole', label: 'Black Hole', category: 'star', radius: 30, color: '#6366f1', colonizable: false, playerHomeEligible: false },

  // Planets
  { fillingName: 'player_home_planet', label: 'Player Homeworld', category: 'planet', radius: 22, color: '#38bdf8', colonizable: true, playerHomeEligible: true, description: 'Adapts to the player faction (Terran / Desert / Volcanic / etc.)' },
  { fillingName: 'random_terran_planet', label: 'Terran', category: 'planet', radius: 20, color: '#22c55e', colonizable: true, playerHomeEligible: true },
  { fillingName: 'random_desert_planet', label: 'Desert', category: 'planet', radius: 20, color: '#f59e0b', colonizable: true, playerHomeEligible: true },
  { fillingName: 'random_ferrous_planet', label: 'Ferrous', category: 'planet', radius: 20, color: '#b45309', colonizable: true, playerHomeEligible: true },
  { fillingName: 'random_city_planet', label: 'City Planet', category: 'planet', radius: 21, color: '#f472b6', colonizable: true, playerHomeEligible: true },
  { fillingName: 'random_oceanic_planet', label: 'Oceanic', category: 'planet', radius: 20, color: '#2563eb', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_ice_planet', label: 'Ice', category: 'planet', radius: 20, color: '#7dd3fc', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_volcanic_planet', label: 'Volcanic', category: 'planet', radius: 20, color: '#ea580c', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_swamp_planet', label: 'Swamp', category: 'planet', radius: 20, color: '#16a34a', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_crystalline_planet', label: 'Crystalline', category: 'planet', radius: 20, color: '#a855f7', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_barren_planet', label: 'Barren', category: 'planet', radius: 18, color: '#a8a29e', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_magnetic_planet', label: 'Magnetic', category: 'planet', radius: 20, color: '#d946ef', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_irradiated_planet', label: 'Irradiated', category: 'planet', radius: 19, color: '#84cc16', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_gas_giant_planet', label: 'Gas Giant', category: 'planet', radius: 25, color: '#7c3aed', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_ship_graveyard_planet', label: 'Ship Graveyard', category: 'planet', radius: 19, color: '#64748b', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_shattered_planet', label: 'Shattered Planet', category: 'planet', radius: 19, color: '#94a3b8', colonizable: false, playerHomeEligible: false },

  // Moons
  { fillingName: 'random_moon_planet', label: 'Moon', category: 'moon', radius: 15, color: '#cbd5e1', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_ice_moon_planet', label: 'Ice Moon', category: 'moon', radius: 15, color: '#bae6fd', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_volcanic_moon_planet', label: 'Volcanic Moon', category: 'moon', radius: 15, color: '#fb923c', colonizable: true, playerHomeEligible: false },

  // Asteroids
  { fillingName: 'random_asteroid', label: 'Asteroid', category: 'asteroid', radius: 14, color: '#94a3b8', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_asteroid_line_cluster', label: 'Asteroid Belt', category: 'asteroid', radius: 15, color: '#64748b', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_dead_asteroid', label: 'Dead Asteroid', category: 'asteroid', radius: 13, color: '#475569', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_ice_asteroid', label: 'Ice Asteroid', category: 'asteroid', radius: 14, color: '#93c5fd', colonizable: true, playerHomeEligible: false },
  { fillingName: 'random_hive_asteroid', label: 'Hive Asteroid', category: 'asteroid', radius: 15, color: '#10b981', colonizable: true, playerHomeEligible: false },

  // Special Fixtures
  { fillingName: 'pirate_home', label: 'Pirate Base', category: 'special', radius: 20, color: '#dc2626', colonizable: false, playerHomeEligible: false },
  { fillingName: 'wormhole_fixture', label: 'Wormhole', category: 'special', radius: 18, color: '#06b6d4', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_antimatter_fountain_fixture', label: 'Antimatter Fountain', category: 'special', radius: 17, color: '#22d3ee', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_radiation_storm_fixture', label: 'Radiation Storm', category: 'special', radius: 17, color: '#eab308', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_plasma_storm_fixture', label: 'Plasma Storm', category: 'special', radius: 17, color: '#f97316', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_magnetic_cloud_fixture', label: 'Magnetic Cloud', category: 'special', radius: 17, color: '#e879f9', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_ice_field_fixture', label: 'Ice Field', category: 'special', radius: 17, color: '#38bdf8', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_impassable_well_fixture', label: 'Impassable Well', category: 'special', radius: 17, color: '#475569', colonizable: false, playerHomeEligible: false },
  { fillingName: 'random_space_junk_fixture', label: 'Space Junk', category: 'special', radius: 16, color: '#78716c', colonizable: false, playerHomeEligible: false },
]

export const BODY_TYPE_MAP = new Map<string, BodyTypeDef>(
  BODY_TYPES.map((b) => [b.fillingName, b])
)

export function getBodyDef(fillingName: string): BodyTypeDef {
  const found = BODY_TYPE_MAP.get(fillingName)
  if (found) return found
  const lower = fillingName.toLowerCase()
  const isStar = lower.includes('star') || lower.includes('black_hole')
  return {
    fillingName,
    label: fillingName
      .replace(/^random_/, '')
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' '),
    category: isStar ? 'star' : lower.includes('moon') ? 'moon' : lower.includes('asteroid') ? 'asteroid' : lower.includes('fixture') || lower.includes('wormhole') ? 'special' : 'planet',
    radius: isStar ? 30 : 18,
    color: isStar ? '#fbbf24' : '#38bdf8',
    colonizable: !isStar,
    playerHomeEligible: lower.includes('home') || lower.includes('terran') || lower.includes('desert') || lower.includes('ferrous') || lower.includes('city'),
  }
}

export function isStarNode(fillingName: string): boolean {
  return getBodyDef(fillingName).category === 'star'
}

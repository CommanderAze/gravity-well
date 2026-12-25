import React from 'react'

interface IconProps {
  className?: string
}

// custom inline svgs because stock icon packs looked way too corporate for a bridge console

/** Tactical astrogation ring emblem */
export const AtlGateIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="12" r="6" strokeDasharray="3 2" />
    <path d="M12 1.5L13.5 4.5H10.5L12 1.5Z" fill="currentColor" stroke="none" />
    <path d="M22.5 12L19.5 13.5V10.5L22.5 12Z" fill="currentColor" stroke="none" />
    <path d="M1.5 12L4.5 10.5V13.5L1.5 12Z" fill="currentColor" stroke="none" />
    <path d="M12 22.5L10.5 19.5H13.5L12 22.5Z" fill="currentColor" stroke="none" />
  </svg>
)

/** Angular targeting chevron for Select */
export const AtlSelectIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <path d="M4 3L19 10.5L12.5 12.5L10.5 19L4 3Z" />
    <path d="M15 15L20 20" strokeLinecap="square" />
    <rect x="18" y="18" width="2.5" height="2.5" fill="currentColor" stroke="none" />
  </svg>
)

/** Subspace Jump Lane dual-node chevron link */
export const AtlJumpLaneIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <polygon points="5,5 9,5 9,9 5,9" />
    <polygon points="15,15 19,15 19,19 15,19" />
    <path d="M9 9L15 15" strokeDasharray="2.5 1.5" />
    <path d="M14 6H18V10" />
    <path d="M10 18H6V14" />
  </svg>
)

/** Angular Lantean purge/remove bracket X */
export const AtlRemoveIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <path d="M4 7V4H7M17 4H20V7M20 17V20H17M7 20H4V17" />
    <path d="M8 8L16 16M16 8L8 16" />
  </svg>
)

/** Symmetry / Mirror split-axis chevrons */
export const AtlMirrorIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <path d="M12 2V22" strokeDasharray="2.5 2" />
    <polygon points="9,6 3,12 9,18" />
    <polygon points="15,6 21,12 15,18" />
  </svg>
)

/** Lantean long-range sensor sweep */
export const AtlRadarIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
    <circle cx="12" cy="12" r="9" strokeDasharray="5 2.5" />
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 12L18.5 5.5" />
    <rect x="10.8" y="10.8" width="2.4" height="2.4" fill="currentColor" stroke="none" />
  </svg>
)

/** Subspace hop-matrix glyph */
export const AtlJumpsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <path d="M4 17L10 7L15 14L20 6" />
    <rect x="2.5" y="15.5" width="3" height="3" fill="currentColor" stroke="none" />
    <rect x="8.5" y="5.5" width="3" height="3" fill="currentColor" stroke="none" />
    <rect x="13.5" y="12.5" width="3" height="3" fill="currentColor" stroke="none" />
    <rect x="18.5" y="4.5" width="3" height="3" fill="currentColor" stroke="none" />
  </svg>
)

/** Ancient modular hex-crystal matrix for Mods */
export const AtlModsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
    <polygon points="12,2 20,6.5 20,17.5 12,22 4,17.5 4,6.5" />
    <path d="M12 2V12M20 6.5L12 12M4 6.5L12 12M12 12V22" />
  </svg>
)

/** Starchart archive grid for Maps */
export const AtlMapsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
    <path d="M3 5L7 3H21V19L17 21H3V5Z" />
    <path d="M3 10H21M10 3V21" strokeOpacity="0.6" />
    <rect x="13.5" y="13.5" width="3" height="3" fill="currentColor" stroke="none" />
  </svg>
)

/** Subspace transmission / Export crystal glyph */
export const AtlExportIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className}>
    <path d="M4 15V19L6 21H18L20 19V15" />
    <path d="M12 3V15M7 8L12 3L17 8" />
  </svg>
)

/** Console Briefing / Guide glyph */
export const AtlGuideIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={className}>
    <path d="M5 3H19L21 5V19L19 21H5L3 19V5L5 3Z" />
    <path d="M8 8H16M8 12H16M8 16H12" />
  </svg>
)

/** Hierarchy Move Children glyph */
export const AtlHierarchyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <rect x="9.5" y="3" width="5" height="5" />
    <rect x="3" y="16" width="4.5" height="4.5" />
    <rect x="16.5" y="16" width="4.5" height="4.5" />
    <path d="M12 8V12M5.25 16V12H18.75V16" />
  </svg>
)

/** Blueprint Grid glyph */
export const AtlGridIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className={className}>
    <rect x="3" y="3" width="18" height="18" />
    <path d="M9 3V21M15 3V21M3 9H21M3 15H21" />
  </svg>
)

/** Precision Snap reticle glyph */
export const AtlSnapIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
    <path d="M12 2V6M12 18V22M2 12H6M18 12H22" />
    <polygon points="12,7 17,12 12,17 7,12" />
  </svg>
)

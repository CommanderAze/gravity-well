import React, { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Keyboard, X } from 'lucide-react'

interface TutorialSpotlightProps {
  open: boolean
  onClose: () => void
}

interface TourStep {
  selector: string
  title: string
  body: string
  steps: string[]
  tip: string
  placement: 'right' | 'left' | 'bottom' | 'top'
}

const TOUR_STEPS: TourStep[] = [
  {
    selector: '[data-tour="new-gen-maps"]',
    title: '1. New Map, Fair Generator & Official Maps',
    body: 'Start a map three different ways right from the top bezel:',
    steps: [
      'Click NEW MAP for a completely blank canvas with 1 centered star and 0 planets.',
      'Click GENERATE to build a guaranteed fair, Advanced-Start-ready random galaxy by Players, Stars, Planets/Player, and NPC count.',
      'Click MAPS to clone and remix any of the 80+ official Sins 2 vanilla scenarios or open a .scenario file.',
    ],
    tip: 'Every generated or cloned map automatically centers itself inside the viewport.',
    placement: 'bottom',
  },
  {
    selector: '[data-tour="palette"]',
    title: '2. Adding Stars, Planets, Asteroids & Wormholes',
    body: 'The bottom deck holds every Sins 2 gravity well (plus any custom wells from your active mods):',
    steps: [
      'Use ALL / STARS / PLANETS / MOONS / ASTEROIDS / SPECIAL tabs or type in FILTER SUBSET.',
      'Drag any body UP onto the canvas — OR click a body, then click the canvas to place it.',
      'Set SYMMETRY (2-Way, 3-Way, 4-Way, 6-Way, Mirror X/Y) first to auto-mirror every planet you place!',
    ],
    tip: 'Placing a planet returns to Select automatically after 1 click — hold SHIFT while clicking to place multiple! Wormholes always prompt for a 2nd exit and auto-link them.',
    placement: 'top',
  },
  {
    selector: '[data-tour="main-tools"]',
    title: '3. Core Modes: Select, Jump Lane & Remove',
    body: 'These three highlighted modes control what clicking on the galaxy map does:',
    steps: [
      'SELECT (V): Click a planet to inspect it, drag to move it, or drag empty space to box-select a group.',
      'JUMP LANE (L): Click Planet A then Planet B — or drag from A to B — to create a jump lane (linking two stars creates a golden Star Lane automatically).',
      'REMOVE: Hover directly over any jump lane or planet until it glows bright red, then click to delete it cleanly.',
    ],
    tip: 'Right-drag, Middle-drag, or hold Space+Drag to pan around. Scroll mouse wheel to zoom toward your cursor.',
    placement: 'top',
  },
  {
    selector: '[data-tour="mirror-btn"]',
    title: '4. Copy & Mirror Entire Player Sectors',
    body: 'Want a perfectly balanced multiplayer map in half the time?',
    steps: [
      'Design just ONE player sector (homeworld, natural expansions, loot, artifacts, and all connecting jump lanes).',
      'Click MIRROR right below the map and choose Left ↔ Right, Top ↕ Bottom, or 2/3/4/6-Way Rotational Clone.',
      'Gravity Well clones all wells AND their jump lanes, keeps center stars un-duplicated, and assigns sequential player slots automatically!',
    ],
    tip: 'Made a mistake? Press Ctrl+Z / Ctrl+Y anytime for full multi-step Undo & Redo.',
    placement: 'top',
  },
  {
    selector: '[data-tour="ranges-orbits"]',
    title: '5. Players Highlight, NPC Ranges & Live Orbits',
    body: 'Use the right half of the command strip to analyze balance and motion live:',
    steps: [
      'PLAYERS: Spotlights every player-owned homeworld with bright targeting beacons so you can verify fairness at a glance.',
      'NPC & JUMPS: Displays real Pirate/Aluxian/Minor Faction ability range rings and 1J–4J hop badges from any selected well.',
      'ORBITS & CHILD: Click ORBITS to watch planets spin along their tactical orbital tracks; enable CHILD so dragging a star moves its entire child system.',
    ],
    tip: 'Each parent star or planet gets its own orbit track color, with directional chevrons showing clockwise vs retrograde spin!',
    placement: 'top',
  },
  {
    selector: '[data-tour="mods-btn"]',
    title: '6. Load Installed Sins 2 Mods (MEM / Stargate / mod.io)',
    body: 'Build maps natively for overhaul mods without manual JSON editing:',
    steps: [
      'Click MODS in the top bezel to see all local and mod.io subscribed mods installed on your PC.',
      'Check mods like MEM Base Mod or Stargate Race 2 and click Apply & Reload.',
      'Their custom planets, stars, NPCs, NPC ranges, artifacts, textures, and scenarios appear directly in Gravity Well!',
    ],
    tip: 'Use the search bar inside the Mods Manager to filter large mod libraries instantly.',
    placement: 'bottom',
  },
  {
    selector: '[data-tour="inspector"]',
    title: '7. Node Details, Map Config & Diagnostics',
    body: 'Customize every Sins 2 engine property on the right column:',
    steps: [
      'NODE DETAILS: Assign Player/NPC ownership, orbit speed & retrograde %, loot, artifacts, planet bonuses, or click PICK to click any Star/Planet to orbit.',
      'MAP CONFIG: Set display name, players, teams, skybox, orbiting toggle, author, and optional custom mod.io logo.',
      'DIAGNOSTICS: Verify 0 errors, check homeworld jump distances, and confirm Advanced Start Readiness (3 eligible planets within 2 normal jumps per player).',
    ],
    tip: 'Hover over ANY planet on the canvas for an instant floating telemetry card, or hover any (?) badge or button for tooltips.',
    placement: 'left',
  },
  {
    selector: '[data-tour="export-btn"]',
    title: '8. 1-Click Play in Sins 2 & mod.io Export',
    body: 'Publish and test without ever touching .mod_meta_data or zipping folders by hand:',
    steps: [
      'Click EXPORT // MOD.IO in the top-right bezel to preview your auto-rendered 800×775 lobby minimap.',
      'Click 1-Click Drop-In Scenario to drop straight into Sins 2 for instant skirmish & auto-streaming multiplayer.',
      'Click Export mod.io Ready .ZIP to save a verified root-level .zip (compat v2) ready to upload directly to mod.io/g/sins2!',
    ],
    tip: 'On mod.io, remember to check the Map/Scenario and compatibility_version_2 tags when publishing.',
    placement: 'bottom',
  },
]

const SHORTCUTS = [
  { keys: 'V', desc: 'Select & Move mode' },
  { keys: 'L', desc: 'Jump Lane mode (click or drag)' },
  { keys: 'Shift + Click (Place)', desc: 'Place multiple bodies in a row' },
  { keys: 'Space / Right-Drag', desc: 'Pan galaxy canvas' },
  { keys: 'Left-Drag Empty Space', desc: 'Box-select multiple nodes' },
  { keys: 'Shift + Click Node', desc: 'Add/remove from selection' },
  { keys: 'Ctrl + Z / Ctrl + Y', desc: 'Undo / Redo' },
  { keys: 'Ctrl + C / V / D', desc: 'Copy / Paste / Duplicate nodes & lanes' },
  { keys: 'Delete / Backspace', desc: 'Delete selected nodes' },
  { keys: 'Esc', desc: 'Return to Select / cancel pick' },
]

export const TutorialSpotlight: React.FC<TutorialSpotlightProps> = ({ open, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [rect, setRect] = useState<DOMRect | null>(null)

  const step = TOUR_STEPS[stepIdx]

  useEffect(() => {
    if (!open) return
    // measure the target button live on resize so the spotlight box doesn't drift off into Narnia
    const updateRect = () => {
      const el = document.querySelector(step.selector)
      if (el) {
        setRect(el.getBoundingClientRect())
      } else {
        setRect(null)
      }
    }
    updateRect()
    window.addEventListener('resize', updateRect)
    return () => window.removeEventListener('resize', updateRect)
  }, [open, step.selector])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight' && !showShortcuts)
        setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))
      else if (e.key === 'ArrowLeft' && !showShortcuts) setStepIdx((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, showShortcuts])

  if (!open) return null

  const cardW = 430
  const cardH = 345
  let cardTop = window.innerHeight / 2 - cardH / 2
  let cardLeft = window.innerWidth / 2 - cardW / 2

  if (rect && !showShortcuts) {
    if (step.placement === 'right') {
      cardLeft = Math.min(window.innerWidth - cardW - 20, rect.right + 18)
      cardTop = Math.max(60, Math.min(window.innerHeight - cardH - 20, rect.top + 30))
    } else if (step.placement === 'left') {
      cardLeft = Math.max(20, rect.left - cardW - 18)
      cardTop = Math.max(60, Math.min(window.innerHeight - cardH - 20, rect.top + 30))
    } else if (step.placement === 'top') {
      cardTop = Math.max(54, rect.top - cardH - 24)
      cardLeft = Math.max(
        20,
        Math.min(window.innerWidth - cardW - 20, rect.left + rect.width / 2 - cardW / 2)
      )
    } else {
      cardTop = Math.min(window.innerHeight - cardH - 20, rect.bottom + 20)
      cardLeft = Math.max(
        20,
        Math.min(window.innerWidth - cardW - 20, rect.left + rect.width / 2 - cardW / 2)
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50">
      {rect && !showShortcuts ? (
        <div
          className="fixed border-2 border-[#6cd6ff] pointer-events-none transition-all duration-200"
          style={{
            top: Math.max(2, rect.top - 5),
            left: Math.max(2, rect.left - 5),
            width: rect.width + 10,
            height: rect.height + 10,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.8), 0 0 26px rgba(92, 208, 255, 0.75)',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/82 backdrop-blur-xs" onClick={onClose} />
      )}

      <div
        className="fixed z-50 atl-dialog-frame text-[#e4f8ff] p-4 transition-all duration-200"
        style={
          showShortcuts
            ? {
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 580,
                maxWidth: '92vw',
              }
            : {
                top: cardTop,
                left: cardLeft,
                width: cardW,
                maxWidth: '92vw',
              }
        }
      >
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 text-[#59c8f4] font-atlantis text-[10px] font-bold uppercase tracking-[0.18em]">
            <span className="atl-pip-gold" />
            {showShortcuts
              ? 'KEYBIND MATRIX // CONTROLS'
              : `CONSOLE BRIEFING // ${stepIdx + 1} OF ${TOUR_STEPS.length}`}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowShortcuts((v) => !v)}
              title="Toggle Keyboard Shortcuts reference"
              className="atl-key inline-flex items-center gap-1 px-2 py-1 font-atlantis text-[9px] uppercase cursor-pointer"
            >
              <Keyboard className="w-3 h-3 text-[#c4be54]" />
              {showShortcuts ? 'TOUR' : 'KEYS'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tutorial"
              className="atl-key p-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="atl-light-seam mb-3" />

        {showShortcuts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs mb-4">
            {SHORTCUTS.map((sc) => (
              <div
                key={sc.keys}
                className="flex items-center justify-between gap-2 border border-[#5bc8f5]/40 bg-black px-2.5 py-1.5"
              >
                <span className="text-[#d8f6ff]">{sc.desc}</span>
                <kbd className="shrink-0 atl-capsule px-2 py-0.5 font-atlantis text-[9px]">
                  {sc.keys}
                </kbd>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5 mb-3.5">
            <h2 className="font-atlantis text-xs font-bold uppercase tracking-[0.12em] text-white">
              {step.title}
            </h2>
            <p className="text-xs text-[#9be0f7]">{step.body}</p>
            <ol className="space-y-1.5 text-[11.5px] text-[#dff7ff] leading-snug">
              {step.steps.map((s, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 atl-pip-cyan" />
                  <span>{s}</span>
                </li>
              ))}
            </ol>
            <div className="border-l-2 border-[#c4be54] bg-[#062033]/75 px-3 py-2 text-[11px] text-[#b4e8fc] leading-snug">
              <strong className="font-atlantis text-[9px] uppercase tracking-wider text-[#c4be54]">
                PRO TIP //{' '}
              </strong>
              {step.tip}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2.5 border-t border-[#5bc8f5]/35">
          {!showShortcuts ? (
            <>
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="atl-key inline-flex items-center gap-1 px-3 py-1.5 font-atlantis text-[10px] font-bold uppercase disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                BACK
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2 py-1.5 font-atlantis text-[10px] uppercase text-[#59c8f4]/80 hover:text-white cursor-pointer"
                >
                  SKIP
                </button>
                {stepIdx < TOUR_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                    className="atl-capsule inline-flex items-center gap-1 px-4 py-1.5 font-atlantis text-[10px] font-bold uppercase cursor-pointer"
                  >
                    NEXT
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="atl-capsule px-4 py-1.5 font-atlantis text-[10px] font-bold uppercase cursor-pointer"
                  >
                    ENGAGE
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="atl-key px-4 py-1.5 font-atlantis text-[10px] font-bold uppercase cursor-pointer"
              >
                CLOSE
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

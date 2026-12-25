import React, { useState } from 'react'
import { HelpCircle } from 'lucide-react'

interface InfoTipProps {
  text: string
  className?: string
}

export const InfoTip: React.FC<InfoTipProps> = ({ text, className = '' }) => {
  const [open, setOpen] = useState(false)

  return (
    <span
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        tabIndex={0}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={text}
        className="text-[#59c8f4]/70 hover:text-white focus:text-white focus:outline-none cursor-help"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full right-0 mb-2 z-50 w-60 atl-dialog-frame px-3 py-2 text-[11px] font-normal leading-relaxed text-[#e4f8ff]"
        >
          <span className="flex items-center gap-1.5 font-atlantis text-[8.5px] uppercase tracking-[0.16em] text-[#c4be54] mb-1">
            <span className="atl-pip-gold" />
            SUBSYSTEM DATA
          </span>
          {text}
        </span>
      )}
    </span>
  )
}

import { BriefcaseBusiness, Mail, PenLine, UserRound } from 'lucide-react'

/** The four ways in, and the piece of the machine each one lives on. */
export const controls = [
  { id: 'about', label: 'About me', icon: UserRound, part: 'leftKnob', effect: 'knob' },
  { id: 'experience', label: 'Work', icon: BriefcaseBusiness, part: 'rightKnob', effect: 'knob' },
  { id: 'recent-posts', label: 'Writing', icon: PenLine, part: 'handle', effect: 'handle' },
  { id: 'contact', label: 'Contact', icon: Mail, part: 'wand', effect: 'steam' },
] as const

export type Section = (typeof controls)[number]['id']

import { interpolate } from 'remotion'
import type { ReactNode } from 'react'
import { ANIM } from './palette'

// Pieces every lesson animation is drawn with: fades, self-drawing arrows, chips, captions, chapters.

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const

/** 0 before `from`, 1 after `to`, linear between */
export const fade = (frame: number, from: number, to: number) => interpolate(frame, [from, to], [0, 1], clamp)

/** 1 inside [from, to], fading in over `edge` frames at the start and out at the end */
export const within = (frame: number, from: number, to: number, edge = 12) =>
  Math.min(fade(frame, from, from + edge), 1 - fade(frame, to - edge, to))

export const arc = (x1: number, y1: number, x2: number, y2: number, bulge: number) =>
  `M ${x1} ${y1} Q ${(x1 + x2) / 2} ${(y1 + y2) / 2 + bulge} ${x2} ${y2}`
export const line = (x1: number, y1: number, x2: number, y2: number) => `M ${x1} ${y1} L ${x2} ${y2}`

/** a path that draws itself from `t` 0 to 1, with its head once it has arrived */
export function Arrow({ d, t, color, width = 2.5, head = true }: { d: string; t: number; color: string; width?: number; head?: boolean }) {
  if (t <= 0) return null
  const id = `head-${color.slice(1)}`
  return (
    <g>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 Z" fill={color} />
        </marker>
      </defs>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - t}
        markerEnd={head && t > 0.97 ? `url(#${id})` : undefined}
      />
    </g>
  )
}

/** a rounded box with a label; `lit` 0..1 strengthens the accent border */
export function Chip({
  x,
  y,
  w = 88,
  h = 46,
  label,
  lit = 0,
  opacity = 1,
  size = 19,
  color = ANIM.text,
  fill = ANIM.card,
}: {
  x: number
  y: number
  w?: number
  h?: number
  label: ReactNode
  lit?: number
  opacity?: number
  size?: number
  color?: string
  fill?: string
}) {
  return (
    <g opacity={opacity}>
      <rect x={x} y={y} width={w} height={h} rx={Math.min(10, h / 3)} fill={fill} stroke={lit > 0 ? ANIM.accent : ANIM.border} strokeWidth={1.5 + lit} />
      <text x={x + w / 2} y={y + h / 2 + size * 0.36} textAnchor="middle" fill={color} fontSize={size} fontWeight={500}>
        {label}
      </text>
    </g>
  )
}

/** the one line of narration under the scene */
export function Caption({ text, t }: { text: ReactNode; t: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: 40,
        right: 40,
        top: 318,
        textAlign: 'center',
        fontSize: 20,
        lineHeight: 1.5,
        color: ANIM.text,
        opacity: t,
        transform: `translateY(${(1 - t) * 6}px)`,
      }}
    >
      {text}
    </div>
  )
}

/** captions in order: the last one whose `from` has passed is shown, fading in over 14 frames */
export function Captions({ frame, items }: { frame: number; items: { from: number; text: ReactNode }[] }) {
  const index = items.reduce((acc, c, i) => (frame >= c.from ? i : acc), -1)
  if (index < 0) return null
  const c = items[index]
  return <Caption text={c.text} t={fade(frame, c.from, c.from + 14)} />
}

/** the chapter's number and name at the top left; the index under the player shows its place among the chapters */
export function ChapterHead({ index, title, opacity }: { index: number; title: string; opacity: number }) {
  return (
    <g opacity={opacity}>
      <text x={40} y={34} fill={ANIM.muted} fontSize={14}>
        <tspan fill={ANIM.accent} fontWeight={600}>
          {index + 1}
        </tspan>
        {'  '}
        {title}
      </text>
    </g>
  )
}

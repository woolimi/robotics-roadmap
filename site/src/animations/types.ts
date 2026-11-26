import type { ComponentType } from 'react'

/** one animation: a Remotion composition the lesson panel plays with @remotion/player */
export interface AnimationSpec {
  component: ComponentType
  durationInFrames: number
  fps: number
  width: number
  height: number
  /** the chapters a reader can jump to, in order; `from` is the chapter's first frame */
  chapters?: { title: string; from: number }[]
}

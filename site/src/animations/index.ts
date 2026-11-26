import type { AnimationSpec } from './types'

// Animations a lesson can embed with a fenced block whose language is `animation` and whose body is the id below.
// Every composition file in this folder registers itself: `TransformerIntro.tsx` is the id `transformer-intro`. A file
// is loaded only when its lesson is open, together with the Remotion player.
const files = import.meta.glob<{ spec: AnimationSpec }>(['./*.tsx', '!./lib.tsx'])

const idOf = (path: string) =>
  path
    .replace(/^\.\//, '')
    .replace(/\.tsx$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()

export const ANIMATIONS: Record<string, () => Promise<AnimationSpec>> = Object.fromEntries(
  Object.entries(files).map(([path, load]) => [idOf(path), () => load().then((m) => m.spec)]),
)

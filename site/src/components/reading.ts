import type { Element, Root, RootContent } from 'hast'
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { CONFIG } from '../config'
import { textOf } from '../curriculum/hast'

// Reading aids of the lesson panel: the focus toggle a reader keeps across lessons, the sections a body is grouped
// into so one can be lit while the others dim, and which of them is under the reader's eyes.

export interface ReadingPrefs {
  /** only the section being read keeps full contrast */
  focus: boolean
}

const DEFAULT_PREFS: ReadingPrefs = { focus: false }

function readPrefs(): ReadingPrefs {
  try {
    const raw = localStorage.getItem(CONFIG.storage.readingKey)
    if (!raw) return DEFAULT_PREFS
    const parsed = JSON.parse(raw) as Partial<ReadingPrefs>
    return { focus: parsed.focus === true }
  } catch {
    return DEFAULT_PREFS
  }
}

export function useReadingPrefs(): [ReadingPrefs, (key: keyof ReadingPrefs) => void] {
  const [prefs, setPrefs] = useState<ReadingPrefs>(readPrefs)
  const toggle = useCallback((key: keyof ReadingPrefs) => {
    setPrefs((p) => {
      const next = { ...p, [key]: !p[key] }
      try {
        localStorage.setItem(CONFIG.storage.readingKey, JSON.stringify(next))
      } catch {
        // private mode or blocked storage: the toggle still works for this page
      }
      return next
    })
  }, [])
  return [prefs, toggle]
}

const isHeading = (n: RootContent): n is Element => n.type === 'element' && n.tagName === 'h2'

/**
 * Wrap a lesson body's top-level nodes into one `<section class="lesson-section">` per `## heading` (the text before
 * the first heading is a section of its own). The heading keeps its id, so section links still land on it.
 */
export function groupSections(tree: Root): Root {
  const sections: Element[] = []
  let current: Element | null = null
  const open = (title: string) => {
    current = {
      type: 'element',
      tagName: 'section',
      properties: { className: ['lesson-section'], dataTitle: title },
      children: [],
    }
    sections.push(current)
  }
  for (const node of tree.children) {
    if (isHeading(node)) open(textOf(node))
    else if (!current) open('')
    current!.children.push(node as Element)
  }
  return { ...tree, children: sections }
}

export interface ActiveSection {
  index: number
  count: number
  title: string
}

/**
 * The section under the reader's eyes: the last one whose top is above the panel's focus line. Scroll events are
 * sampled once a frame; the sections re-measure when the body changes.
 */
export function useActiveSection(scrollRef: RefObject<HTMLElement | null>, bodyKey: unknown): ActiveSection | null {
  const [active, setActive] = useState<ActiveSection | null>(null)
  useEffect(() => {
    const box = scrollRef.current
    if (!box) return
    let frame = 0
    const measure = () => {
      frame = 0
      const sections = [...box.querySelectorAll<HTMLElement>('.lesson-section')]
      if (sections.length === 0) {
        setActive(null)
        return
      }
      const line = box.getBoundingClientRect().top + box.clientHeight * CONFIG.reading.focusAnchor
      let index = 0
      sections.forEach((s, i) => {
        if (s.getBoundingClientRect().top <= line) index = i
      })
      sections.forEach((s, i) => s.classList.toggle('is-active', i === index))
      setActive((prev) =>
        prev && prev.index === index && prev.count === sections.length
          ? prev
          : { index, count: sections.length, title: sections[index].dataset.title ?? '' },
      )
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    box.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      box.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [scrollRef, bodyKey])
  return active
}

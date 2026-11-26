import { useEffect, useRef, useState, type ComponentType } from 'react'
import type { CallbackListener, PlayerRef } from '@remotion/player'
import { CONFIG } from '../config'
import { ANIMATIONS } from '../animations'
import type { AnimationSpec } from '../animations/types'

type PlayerModule = typeof import('@remotion/player')

/**
 * A lesson animation (a ```animation block). The player and the composition arrive on demand, and until then, or when
 * the id is unknown, the block is a plain placeholder so the lesson still reads. It plays from the start whenever the
 * reader scrolls it into view and stops when it leaves, so it never runs unseen. It behaves like an animated figure: nothing to press, nothing to drag.
 * The one exception is the chapter index under it: a chapter's name jumps to that chapter, so a reader can watch one
 * part again without waiting for the loop.
 */
export function Animation({ id }: { id: string }) {
  const [loaded, setLoaded] = useState<{ Player: PlayerModule['Player']; spec: AnimationSpec } | null>(null)
  const [failed, setFailed] = useState(false)
  const load = ANIMATIONS[id]
  const playerRef = useRef<PlayerRef>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const [chapter, setChapter] = useState(0)

  useEffect(() => {
    if (!load) return
    let live = true
    Promise.all([import('@remotion/player'), load()]).then(
      ([player, spec]) => live && setLoaded({ Player: player.Player, spec }),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [load])

  useEffect(() => {
    const box = boxRef.current
    if (!loaded || !box) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        const player = playerRef.current
        if (!player) return
        if (entry.isIntersecting) {
          // a jump from the index also moves the page a little; that re-entry must not restart the player
          if (!player.isPlaying()) {
            player.seekTo(0)
            player.play()
          }
        } else {
          player.pause()
        }
      },
      { threshold: CONFIG.reading.animationVisible },
    )
    observer.observe(box)
    return () => observer.disconnect()
  }, [loaded])

  // which chapter is playing, for the index: found from the frame the player reports
  useEffect(() => {
    const player = playerRef.current
    const chapters = loaded?.spec.chapters
    if (!player || !chapters) return
    const onFrame: CallbackListener<'frameupdate'> = (e) => {
      let i = 0
      while (i + 1 < chapters.length && e.detail.frame >= chapters[i + 1].from) i++
      setChapter(i)
    }
    player.addEventListener('frameupdate', onFrame)
    return () => player.removeEventListener('frameupdate', onFrame)
  }, [loaded])

  const jump = (from: number) => {
    const player = playerRef.current
    if (!player) return
    player.seekTo(from)
    player.play()
  }

  if (!load || failed) {
    return (
      <div className="animation is-empty" role="note">
        애니메이션 {id} 을(를) 불러오지 못했습니다.
      </div>
    )
  }
  if (!loaded) {
    return (
      <div className="animation is-loading" aria-busy="true" />
    )
  }
  const { Player, spec } = loaded
  const Comp = spec.component as ComponentType<Record<string, unknown>>
  return (
    <div className="animation" ref={boxRef}>
      <div className="animation-frame">
      <Player
        ref={playerRef}
        component={Comp}
        durationInFrames={spec.durationInFrames}
        fps={spec.fps}
        compositionWidth={spec.width}
        compositionHeight={spec.height}
        style={{ width: '100%' }}
        loop
        autoPlay
        spaceKeyToPlayOrPause={false}
        numberOfSharedAudioTags={0}
        initiallyMuted
        acknowledgeRemotionLicense
      />
      </div>
      {spec.chapters && (
        <ol className="animation-index" aria-label="애니메이션 장">
          {spec.chapters.map((ch, i) => (
            <li key={ch.title}>
              <button type="button" className={i === chapter ? 'is-current' : ''} aria-current={i === chapter ? 'step' : undefined} onClick={() => jump(ch.from)}>
                <span className="animation-index-number">{i + 1}</span>
                {ch.title}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

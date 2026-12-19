import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Gamepad2, Play, ShieldCheck, Sparkles } from 'lucide-react'
import { GameRuntime, type GameSnapshot } from './GameRuntime'
import { GameHud } from './GameHud'
import {
  ChevronUp,
  CircleHelp,
  Layers,
  LayoutGrid,
  LocateFixed,
  Maximize,
  Minimize,
  Minus,
  Moon,
  Navigation2,
  Plus,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Controller, type Adapter, type Projection } from './city/controller'
import { walkKeys, type Location } from './city/walker'
import { WalkerIcon, WalkHud } from './WalkHud'
import { districts } from './districts'
import { cityAudio } from './audio'
import { CityMark, Compass, DistrictIcon, MouseKey } from './Symbols'
import { accent, AreaInfo, AreaList, Help, Layers as LayerMenu, Panel, type Options } from './MapPanels'

function MapTime() {
  const [start] = useState(Date.now)
  const [minute, setMinute] = useState(0)
  useEffect(() => {
    const interval = setInterval(() => setMinute(Math.floor((Date.now() - start) / 60000)), 3000)
    return () => clearInterval(interval)
  }, [start])
  const time = (22 * 60 + 48 + minute) % (24 * 60)
  return (
    <div className="map-time" title="都市の現地時刻">
      <Moon strokeWidth={2.2} size={19} />
      <time>
        {String(Math.floor(time / 60)).padStart(2, '0')}:{String(time % 60).padStart(2, '0')}
      </time>
    </div>
  )
}

function Tool({
  label,
  click,
  active,
  children,
  extra = '',
}: {
  label: string
  click: () => void
  active?: boolean
  children: ReactNode
  extra?: string
}) {
  return (
    <button
      type="button"
      className={`tool surface ${extra}`}
      aria-pressed={active}
      aria-label={label}
      onClick={click}
    >
      <span>{children}</span>
      <span role="tooltip" className="tool-label">
        {label}
      </span>
    </button>
  )
}

type Menu = 'areas' | 'layers' | null

function Markers({ layout, select, panel }: { layout: Projection; select: (index: number) => void; panel: Menu }) {
  const { pins, width, height } = layout
  const small = width < 650,
    short = height < 610
  const hitboxes: { x: number; y: number }[] = []
  if (layout.player?.visible) hitboxes.push({ x: layout.player.x, y: layout.player.y + (small ? 43 : 55) })
  return (
    <nav className="pins" aria-label="地図上のエリア">
      {pins.map((p, i) => {
        const d = districts[i],
          x = Math.round(p.x),
          y = Math.round(p.y)
        const flip = x > width - (small ? 120 : 197)
        const cx = x + (flip ? -1 : 1) * (small ? 31 : 45)
        const behindMenu =
          panel &&
          cx < (panel === 'areas' || width < 730 ? 448 : 578) &&
          y > height - (panel === 'areas' ? 565 : 420)
        const visible =
          p.visible &&
          x > 20 &&
          x < width - 20 &&
          y > (short ? 89 : small ? 115 : 147) &&
          y < height - (short ? 58 : 76) &&
          !(x > width - (small ? 69 : 89) && y > height - (small ? 237 : 290)) &&
          !behindMenu &&
          !hitboxes.some((b) => Math.abs(b.x - cx) < (small ? 113 : 157) && Math.abs(b.y - y) < (small ? 49 : 78))
        if (visible) hitboxes.push({ x: cx, y })
        return (
          <div
            key={d.key}
            className={`district-pin ${flip ? 'flip' : ''}`}
            style={{
              ...accent(d.color),
              transform: `translate3d(${x}px,${y}px,0)`,
              visibility: visible ? 'visible' : 'hidden',
            }}
          >
            <button type="button" aria-label={d.name} onClick={() => select(i)}>
              <span className="diamond">
                <span>
                  <DistrictIcon id={d.key} />
                </span>
              </span>
              <span className="pin-title">{d.name}</span>
            </button>
            <div className="stem" />
            <span className="point" style={{ animationDelay: `-${i * 0.58}s` }} />
          </div>
        )
      })}
    </nav>
  )
}

function Hints({ top }: { top: boolean }) {
  return (
    <div className="gestures" aria-hidden="true">
      <div>
        <MouseKey part="left" />
        {top ? '移動' : '回転'}
      </div>
      {!top && (
        <div>
          <MouseKey part="right" />
          移動
        </div>
      )}
      <div>
        <MouseKey part="wheel" />
        ズーム
      </div>
    </div>
  )
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const backdrop = useRef<HTMLDivElement>(null)
  const map = useRef<Controller | null>(null)
  const sound = useRef<(() => void) | null>(null)
  const game = useRef<GameRuntime | null>(null)
  const [adapter, setAdapter] = useState<Adapter>()
  const [layout, setLayout] = useState<Projection>()
  const [options, setOptions] = useState<Options>({
    markers: true,
    roads: false,
    grid: false,
    traffic: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  })
  const [panel, setPanel] = useState<Menu>(null)
  const [area, setArea] = useState(-1)
  const [spot, setSpot] = useState(-1)
  const [help, setHelp] = useState(false)
  const [audio, setAudio] = useState(false)
  const [full, setFull] = useState(false)
  const [focus, setFocus] = useState(false)
  const [position, setPosition] = useState<Location>()
  const [walking, setWalking] = useState(false)
  const [gameStarted, setGameStarted] = useState(false)
  const [gameSnapshot, setGameSnapshot] = useState<GameSnapshot>()
  const [gameError, setGameError] = useState('')

  useEffect(() => {
    map.current = new Controller(
      canvas.current!,
      backdrop.current!,
      setLayout,
      (mode) => {
        setAdapter(mode)
        if (mode === 'image') {
          setWalking(false)
          setPosition(undefined)
        }
        if (mode !== 'gpu') setOptions((prev) => ({ ...prev, traffic: false }))
      },
      setPosition,
    )
    const fullscreen = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', fullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', fullscreen)
      game.current?.dispose()
      map.current?.dispose()
      sound.current?.()
    }
  }, [])

  useEffect(() => {
    const { traffic, roads, grid } = options
    map.current?.settings({ traffic, roads, grid })
  }, [options.traffic, options.roads, options.grid])

  function toggle(option: keyof Options) {
    setOptions((prev) => ({ ...prev, [option]: !prev[option] }))
  }

  function select(index: number, place = -1) {
    const district = districts[index]
    setArea(index)
    setSpot(place)
    setPanel(null)
    map.current?.focus(place === -1 ? district.view : district.stops[place].view)
  }

  function reset() {
    if (walking) {
      leave()
      return
    }
    setPanel(null)
    setArea(-1)
    map.current?.home()
  }

  function enter(resume = false) {
    if (!map.current?.enter(area, area < 0 ? -1 : spot, resume)) {
      setHelp(true)
      return
    }
    setPanel(null)
    setArea(-1)
    setSpot(-1)
    setWalking(true)
  }

  function leave() {
    map.current?.leave()
    setWalking(false)
    setFocus(false)
  }

  function startGame() {
    if (!map.current || (adapter !== 'gpu' && adapter !== 'software')) return
    setGameError('')
    if (!map.current.enter(-1, -1)) {
      setGameError('3Dシーンを初期化できませんでした。ページを再読み込みしてください。')
      return
    }
    try {
      map.current.setGameMode(true)
      game.current = new GameRuntime(map.current, canvas.current!, setGameSnapshot)
      setArea(-1)
      setSpot(-1)
      setPanel(null)
      setWalking(true)
      setGameStarted(true)
    } catch (error) {
      map.current.setGameMode(false)
      map.current.leave()
      setWalking(false)
      setGameError(error instanceof Error ? error.message : 'ゲームを開始できませんでした。')
    }
  }

  function exitGame() {
    game.current?.dispose()
    game.current = null
    map.current?.setGameMode(false)
    map.current?.leave()
    setGameStarted(false)
    setGameSnapshot(undefined)
    setWalking(false)
    setFocus(false)
  }

  function restartGame() {
    game.current?.restart()
  }

  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    if (focus) {
      setFocus(false)
      return
    }
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      // Some embedded browsers disallow fullscreen; offer a distraction-free view there.
      setFocus(true)
      setPanel(null)
    }
  }

  function toggleSound() {
    if (sound.current) {
      sound.current()
      sound.current = null
    } else {
      sound.current = cityAudio()
    }
    setAudio(!!sound.current)
  }

  useEffect(() => {
    if (help && walking) map.current?.pause()
  }, [help, walking])

  useEffect(() => {
    const keyboard = (e: KeyboardEvent) => {
      if (help || e.altKey || e.ctrlKey || e.metaKey) return
      const controls = map.current!
      if (game.current) {
        const key = e.key.toLowerCase()
        if (game.current.handleKeyDown(e)) {
          e.preventDefault()
          return
        }
        if (key === 'r') {
          restartGame()
          e.preventDefault()
          return
        }
        if (key === 'escape') {
          if (document.pointerLockElement) document.exitPointerLock()
          else exitGame()
          e.preventDefault()
          return
        }
        if (key === 'm') {
          exitGame()
          e.preventDefault()
          return
        }
      }
      if (walking) {
        const key = e.key.toLowerCase()
        if (walkKeys.has(key)) controls.step(key, true)
        else if (key === 'f' || (key === 'enter' && !(e.target instanceof HTMLButtonElement))) controls.interact()
        else if (key === 'r') controls.restart()
        else if (key === '?') setHelp(true)
        else if (key === 'escape') {
          if (!controls.dismissDialogue() && !controls.exitBuilding()) leave()
        } else if (key === 'm') leave()
        else return
        e.preventDefault()
        return
      }
      switch (e.key.toLowerCase()) {
        case 'escape':
          if (focus) setFocus(false)
          else if (panel) setPanel(null)
          else if (area >= 0) reset()
          break
        case 'r':
          reset()
          break
        case 'q':
          controls.rotate(15)
          break
        case 'e':
          controls.rotate(-15)
          break
        case '=':
        case '+':
          controls.zoom(0.78)
          break
        case '-':
          controls.zoom(1.28)
          break
        case 'arrowup':
        case 'w':
          controls.pan(0, -82)
          break
        case 'arrowdown':
        case 's':
          controls.pan(0, 82)
          break
        case 'arrowleft':
        case 'a':
          controls.pan(-82, 0)
          break
        case 'arrowright':
        case 'd':
          controls.pan(82, 0)
          break
        case 'm':
          toggle('markers')
          break
        case '?':
          setHelp(true)
          break
        default:
          return
      }
      e.preventDefault()
    }
    const release = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (game.current?.handleKeyUp(e)) {
        e.preventDefault()
        return
      }
      if (walking && walkKeys.has(key)) map.current?.step(key, false)
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('keyup', release)
    return () => {
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('keyup', release)
    }
  }, [area, panel, help, focus, walking, gameStarted])

  const top = layout?.top ?? false
  return (
    <MotionConfig reducedMotion="user">
      <main
        className={`scene fixed inset-0 isolate h-dvh w-full overflow-clip select-none ${focus ? 'clear-view' : ''} ${walking ? 'on-foot' : ''} ${gameStarted ? 'game-mode' : ''}`}
      >
        <div className="absolute inset-0">
          <div ref={backdrop} className="backdrop" aria-hidden="true" />
          <canvas
            ref={canvas}
            className="world"
            aria-label={walking ? 'ネオトーキョーの街を歩く 一人称視点' : 'ネオトーキョーの3Dマップ'}
            onPointerDown={() => setPanel(null)}
          />
          <div className="vignette" />
          {layout && options.markers && area < 0 && !focus && !walking && (
            <Markers layout={layout} select={select} panel={panel} />
          )}
          {!walking && !focus && !panel && area < 0 && layout?.player?.visible && position && (
            <button
              className="person-pin"
              aria-label="現在地から歩く"
              title="現在地から歩く"
              onClick={() => enter(true)}
              style={{ left: layout.player.x, top: layout.player.y }}
            >
              <Navigation2
                size={19}
                fill="currentColor"
                style={{ transform: `rotate(${layout.bearing - (position.yaw * 180) / Math.PI}deg)` }}
              />
            </button>
          )}
        </div>

        {!gameStarted && (
          <section className="game-title-screen">
            <div className="game-title-grid" />
            <div className="game-title-card">
              <div className="game-title-eyebrow"><span /> OPEN-WORLD ACTION EXPERIENCE <span /></div>
              <div className="game-title-mark"><Gamepad2 size={22} /> NIGHT CITY / 2077</div>
              <h1>Cyberpunk <i>—</i><br />Night City 3D</h1>
              <p className="game-title-lead">ネオンに染まる街を歩き、敵と対峙し、車で駆け抜ける。</p>
              <div className="game-feature-row">
                <span><ShieldCheck size={15} /> 3D CITY EXPLORATION</span>
                <span><Sparkles size={15} /> STORY MISSIONS</span>
              </div>
              <button className="game-start-button" onClick={startGame} disabled={!adapter || adapter === 'image'}>
                <Play size={18} fill="currentColor" />
                {adapter ? adapter === 'image' ? '3Dグラフィックを利用できません' : 'ゲームを開始' : '3Dシティを読み込み中…'}
              </button>
              {gameError && <p className="game-start-error">{gameError}</p>}
              <div className="game-start-help">
                <span>WASD 移動</span><span>マウス 視点</span><span>SPACE ジャンプ</span><span>E 車両</span>
              </div>
              <div className="game-title-footer">A NEON CITY. YOUR STORY. <span>BUILD 0.1.0</span></div>
            </div>
          </section>
        )}

        <header className="top-bar">
          <button
            className="identity"
            onClick={reset}
            aria-label={walking ? 'NEO TOKYO マップに戻る' : 'NEO TOKYO 3D CITY MAP 全域に戻る'}
          >
            <CityMark />
            <span>
              <span className="wordmark">NEO TOKYO</span>
              <span className="submark">
                {walking
                  ? position?.indoor
                    ? position.indoor.openSky
                      ? 'SKY LOUNGE'
                      : 'INTERIOR'
                    : 'STREET VIEW'
                  : '3D CITY MAP'}
                <i />
                <b />
              </span>
            </span>
          </button>
          <Compass
            bearing={walking && position ? (position.yaw * 180) / Math.PI : (layout?.bearing ?? 0)}
            onNorth={() => map.current?.north()}
          />
          <div className="utilities">
            <MapTime />
            <Tool label={audio ? 'サウンドをオフ' : 'サウンドをオン'} click={toggleSound} active={audio}>
              {audio ? <Volume2 /> : <VolumeX />}
            </Tool>
            <Tool label="操作ガイド" click={() => setHelp(true)}>
              <CircleHelp />
            </Tool>
            <Tool label={full || focus ? '全画面を終了' : '全画面表示'} click={fullscreen} extra="fullscreen">
              {full || focus ? <Minimize /> : <Maximize />}
            </Tool>
          </div>
        </header>

        {walking && position && map.current && <WalkHud controls={map.current} position={position} leave={leave} />}
        {gameStarted && gameSnapshot && (
          <GameHud state={gameSnapshot} restart={restartGame} exit={exitGame} />
        )}
        {!focus && !walking && (
          <>
            <aside className="map-tools" aria-label="視点の操作">
              <Tool label={top ? '3D表示' : '2D表示'} click={() => map.current?.toggleTop()} extra="dimension">
                {top ? '3D' : '2D'}
              </Tool>
              <div className="zoom-group">
                <Tool label="ズームイン" click={() => map.current?.zoom(0.72)}>
                  <Plus />
                </Tool>
                <Tool label="ズームアウト" click={() => map.current?.zoom(1 / 0.72)}>
                  <Minus />
                </Tool>
              </div>
              <Tool label="視点をリセット" click={reset} extra="locate">
                <LocateFixed />
              </Tool>
            </aside>

            <footer className="bottom-bar">
              <div className="flex action-buttons">
                <button
                  className="action surface district-list"
                  onClick={() => setPanel(panel === 'areas' ? null : 'areas')}
                  aria-expanded={panel === 'areas'}
                >
                  <LayoutGrid strokeWidth={2.5} size={18} />
                  エリア一覧
                  <ChevronUp className="expand" size={16} strokeWidth={2.7} />
                </button>
                <button
                  className="action surface layer-button"
                  aria-label="レイヤー"
                  onClick={() => setPanel(panel === 'layers' ? null : 'layers')}
                  aria-expanded={panel === 'layers'}
                >
                  <Layers size={19} />
                  <span>レイヤー</span>
                </button>
              </div>
              <Hints top={top} />
              <div className="entry-group">
                {layout && (
                  <div className="scale-display">
                    <span>{layout.meters} m</span>
                    <i style={{ width: layout.scale }} />
                  </div>
                )}
                <button className="action primary walk-entry" onClick={() => enter()} disabled={!adapter}>
                  <WalkerIcon />
                  {area >= 0 ? 'ここから歩く' : '街を歩く'}
                </button>
              </div>
            </footer>

            <AnimatePresence mode="wait">
              {panel === 'areas' ? (
                <Panel key="area-list" title="エリア一覧" caption="Districts" close={() => setPanel(null)}>
                  <AreaList select={select} />
                </Panel>
              ) : panel === 'layers' ? (
                <Panel key="layers" title="レイヤー" caption="Map layers" close={() => setPanel(null)} secondary>
                  <LayerMenu toggle={toggle} options={options} mode={adapter} />
                </Panel>
              ) : (
                area >= 0 && (
                  <AreaInfo
                    key={area}
                    region={area}
                    area={districts[area]}
                    spot={spot}
                    back={reset}
                    go={(place) => select(area, place)}
                    close={() => setArea(-1)}
                  />
                )
              )}
            </AnimatePresence>
          </>
        )}
        {help && <Help close={() => setHelp(false)} mode={adapter} walking={walking} />}
      </main>
    </MotionConfig>
  )
}

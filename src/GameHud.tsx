import { useEffect, useRef } from 'react'
import { Crosshair, Heart, MapPin, CarFront, RotateCcw, X } from 'lucide-react'
import type { GameSnapshot } from './GameRuntime'

function MiniMap({ state }: { state: GameSnapshot }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const ctx = element.getContext('2d')
    if (!ctx) return
    const w = 160
    const h = 116
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = '#081725'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(72,130,158,.22)'
    ctx.lineWidth = 1
    for (let x = 0; x <= w; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = 0; y <= h; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(53,220,235,.42)'
    ctx.lineWidth = 5
    for (let y = 19; y < h; y += 38) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }
    for (let x = 25; x < w; x += 42) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    const scale = 1.55
    const dx = (state.targetX - state.x) * scale
    const dz = (state.targetZ - state.z) * scale
    const px = w / 2
    const py = h / 2
    ctx.strokeStyle = '#ffe94a'
    ctx.setLineDash([3, 3])
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.max(-68, Math.min(68, dx)), py + Math.max(-48, Math.min(48, dz))); ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#ffe94a'
    ctx.beginPath(); ctx.arc(px + Math.max(-68, Math.min(68, dx)), py + Math.max(-48, Math.min(48, dz)), 4, 0, Math.PI * 2); ctx.fill()
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(-state.yaw)
    ctx.fillStyle = '#4df5ff'
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 7); ctx.lineTo(0, 4); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill()
    ctx.restore()
    ctx.fillStyle = 'rgba(255,255,255,.7)'
    ctx.font = '9px monospace'
    ctx.fillText('N', 7, 12)
  }, [state])
  return <canvas ref={canvas} width={160} height={116} className="game-minimap" aria-label="ミニマップ" />
}

export function GameHud({
  state,
  restart,
  exit,
}: {
  state: GameSnapshot
  restart: () => void
  exit: () => void
}) {
  return (
    <div className="game-hud" aria-live="polite">
      <section className="game-top-left">
        <div className="game-brand"><span className="game-brand-dot" /> NIGHT CITY <small>LIVE OPS</small></div>
        <div className="game-district">{state.district}</div>
        <div className="game-hp">
          <div className="game-stat-label"><Heart size={14} /> VITALS <b>{state.hp}%</b></div>
          <div className="game-meter"><i style={{ width: state.hp + '%' }} /></div>
        </div>
        <div className="game-ammo">
          <Crosshair size={15} /> <b>{state.ammo}</b><span>/ {state.reserve} AMMO</span>
          <small>G リロード</small>
        </div>
      </section>

      <section className="game-mission">
        <div className="game-kicker">CURRENT CONTRACT <span>#{String(state.mission).padStart(2, '0')}</span></div>
        <h2>{state.missionTitle}</h2>
        <p>{state.objective}</p>
        <div className="game-objective-distance"><MapPin size={13} /> 目的地まで <b>{state.distance} m</b></div>
        {state.mission === 2 && <div className="game-kills">撃破数 <b>{state.kills} / 2</b> · 残り <b>{state.enemiesLeft}</b></div>}
      </section>

      <section className="game-map-card">
        <div className="game-map-head"><span>LOCAL SCAN</span><span>NC / 2077</span></div>
        <MiniMap state={state} />
        <div className="game-map-foot"><span>POSITION</span><b>{Math.round(state.x)} / {Math.round(state.z)}</b></div>
      </section>

      <div className="game-crosshair" aria-hidden="true"><i /><b /><i /></div>

      {state.driving && (
        <div className="game-speed"><CarFront size={17} /><b>{state.speed}</b><span>KM/H</span></div>
      )}
      {state.carNearby && <div className="game-interact"><kbd>E</kbd> 車に乗る</div>}
      {state.driving && <div className="game-interact"><kbd>E</kbd> 車から降りる　　<kbd>SHIFT</kbd> ブースト</div>}

      {state.toast && <div className="game-toast">{state.toast}</div>}

      {state.gameOver && (
        <div className="game-over">
          <div className="game-over-panel">
            <span>CONNECTION LOST</span>
            <h2>YOU ARE DOWN</h2>
            <p>体力が尽きました。再挑戦してミッションを続けましょう。</p>
            <button onClick={restart}><RotateCcw size={16} /> 再挑戦</button>
          </div>
        </div>
      )}

      <div className="game-controls">
        <span><kbd>WASD</kbd> 移動</span><span><kbd>SHIFT</kbd> ダッシュ</span><span><kbd>SPACE</kbd> ジャンプ</span>
        <span><kbd>マウス</kbd> 視点</span><span><kbd>左クリック</kbd> 射撃</span><span><kbd>G</kbd> リロード</span><span><kbd>E</kbd> 車両</span><span><kbd>ESC</kbd> マップへ</span>
      </div>
      <button className="game-exit" onClick={exit}><X size={15} /> マップへ戻る</button>
    </div>
  )
}

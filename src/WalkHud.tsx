import { useEffect, useRef, type PointerEvent } from 'react'
import {
  ArrowUpDown,
  Building2,
  ChevronsUp,
  ChevronUp,
  DoorOpen,
  LogOut,
  Map,
  MessageSquare,
  Mouse,
  RotateCcw,
  X,
} from 'lucide-react'
import type { Controller } from './city/controller'
import type { Location, Prompt } from './city/walker'
import { blockSize, type StreetPlan } from './city/streets'
import { neighborhood } from './city/frontage'
import { districts } from './districts'
import { accent } from './MapPanels'
import { DistrictIcon } from './Symbols'

export function WalkerIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="14" cy="3.25" r="2.05" fill="currentColor" stroke="none" />
      <path d="m5.5 12 1.2-3.1 5.4-2.3 3.2 4.6 3.7 1.1M12 7l-1.5 6.3 4.1 3.3 1 5M10 14.3l-2.2 4.4L5 21.5" />
    </svg>
  )
}

function drawPlayerArrow(ctx: CanvasRenderingContext2D, px: number, py: number, yaw: number, coneLen: number) {
  ctx.save()
  ctx.translate(px, py)
  ctx.rotate(-yaw)
  const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, coneLen)
  cone.addColorStop(0, 'rgba(255,245,67,.43)')
  cone.addColorStop(1, 'rgba(255,240,26,0)')
  ctx.fillStyle = cone
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, coneLen, -2.33, -0.812)
  ctx.fill()
  ctx.fillStyle = '#fff329'
  ctx.strokeStyle = '#080e1c'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.lineTo(6.2, 6.2)
  ctx.lineTo(0, 3.5)
  ctx.lineTo(-6.2, 6.2)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}

function LocalMap({ position, plan, leave }: { position: Location; plan: StreetPlan; leave: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { x, z, yaw, indoor, doors } = position
  const district = districts[neighborhood(x, z)]

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    ctx.fillStyle = '#09192b'
    ctx.fillRect(0, 0, 178, 128)

    if (indoor) {
      // Crisp architectural floorplan while inside a building
      const { minX, maxX, minZ, maxZ } = indoor.bounds
      const rw = maxX - minX + 1.2,
        rd = maxZ - minZ + 1.2
      const scale = Math.min(138 / rw, 94 / rd)
      const cx = (minX + maxX) / 2,
        cz = (minZ + maxZ) / 2
      ctx.save()
      ctx.translate(89, 64)
      ctx.scale(scale, scale)
      ctx.translate(-cx, -cz)
      // Room floor & subtle grid
      ctx.fillStyle = '#10243b'
      ctx.fillRect(minX - 0.5, minZ - 0.5, rw - 0.2, rd - 0.2)
      ctx.strokeStyle = '#1c3b57'
      ctx.lineWidth = 0.08
      for (let gx = Math.ceil(minX); gx <= maxX; gx += 2) {
        ctx.beginPath()
        ctx.moveTo(gx, minZ - 0.5)
        ctx.lineTo(gx, maxZ + 0.5)
        ctx.stroke()
      }
      for (let gz = Math.ceil(minZ); gz <= maxZ; gz += 2) {
        ctx.beginPath()
        ctx.moveTo(minX - 0.5, gz)
        ctx.lineTo(maxX + 0.5, gz)
        ctx.stroke()
      }
      // Walls
      ctx.strokeStyle = indoor.accent
      ctx.lineWidth = 0.26
      ctx.strokeRect(minX - 0.5, minZ - 0.5, rw - 0.2, rd - 0.2)
      // Furniture / obstacles
      ctx.fillStyle = '#2b4a69'
      ctx.strokeStyle = '#6ba0c7'
      ctx.lineWidth = 0.12
      for (const ob of indoor.obstacles) {
        ctx.fillRect(ob.x - ob.hw, ob.z - ob.hd, ob.hw * 2, ob.hd * 2)
        ctx.strokeRect(ob.x - ob.hw, ob.z - ob.hd, ob.hw * 2, ob.hd * 2)
      }
      // Exit doorway (emerald)
      if (!indoor.openSky) {
        ctx.fillStyle = '#22ff9e'
        ctx.fillRect(indoor.exit.x - 1.0, maxZ + 0.28, 2.0, 0.42)
      }
      // Elevator marker (gold)
      if (indoor.elevator) {
        ctx.fillStyle = '#fff127'
        ctx.fillRect(indoor.elevator.x - 1.0, indoor.elevator.z - 0.25, 2.0, 0.5)
      }
      // NPC dots
      for (const n of indoor.npcs) {
        ctx.fillStyle = '#' + n.accent.toString(16).padStart(6, '0')
        ctx.beginPath()
        ctx.arc(n.x, n.z, 0.36, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      drawPlayerArrow(ctx, 89 + (x - cx) * scale, 64 + (z - cz) * scale, yaw, 36)
      return
    }

    const midX = Math.floor(x / blockSize),
      midZ = Math.floor(z / blockSize)
    ctx.save()
    ctx.translate(89, 64)
    ctx.scale(0.8, 0.8)
    ctx.translate(-x, -z)
    ctx.lineWidth = 0.5
    ctx.strokeStyle = '#19374c'
    for (let i = -4; i <= 4; i++) {
      const u = (Math.floor(x / 32) + i) * 32,
        v = (Math.floor(z / 32) + i) * 32
      ctx.beginPath()
      ctx.moveTo(u, z - 85)
      ctx.lineTo(u, z + 85)
      ctx.moveTo(x - 115, v)
      ctx.lineTo(x + 115, v)
      ctx.stroke()
    }
    for (let i = midX - 3; i <= midX + 3; i++)
      for (let j = midZ - 3; j <= midZ + 3; j++) {
        for (const lot of plan.tile(i, j)) {
          if (lot.type === 'post') continue
          const water = lot.type === 'water',
            bridge = lot.type === 'bridge'
          ctx.beginPath()
          for (const p of lot.points) ctx.lineTo(...p)
          ctx.closePath()
          ctx.fillStyle = water ? '#075073' : bridge ? '#103c4c' : lot.height > 90 ? '#355678' : '#203c57'
          ctx.strokeStyle = water ? '#075073' : bridge ? '#51f8ff' : '#5782a3'
          ctx.lineWidth = water ? 1.3 : 1
          ctx.fill()
          ctx.stroke()
        }
      }
    // Enterable doorway dots
    if (doors) {
      for (const d of doors) {
        ctx.fillStyle = d.accent
        ctx.beginPath()
        ctx.arc(d.x, d.z, d.isLandmark ? 2.8 : 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
    drawPlayerArrow(ctx, 89, 64, yaw, 54)
  }, [plan, x, z, yaw, indoor, doors])

  return (
    <button
      className="radar"
      aria-label="現在地をマップで見る"
      title="現在地をマップで見る"
      onClick={leave}
      style={accent(indoor ? indoor.accent : district.color)}
    >
      <canvas ref={canvas} width="356" height="256" aria-hidden="true" />
      <span className="radar-n">{indoor ? indoor.floor : 'N'}</span>
      <span className="street-name">
        {indoor ? <Building2 size={15} /> : <DistrictIcon id={district.key} />}
        <span>{indoor ? indoor.name : district.name}</span>
      </span>
    </button>
  )
}

function PromptIcon({ type }: { type: Prompt['type'] }) {
  if (type === 'enter') return <DoorOpen size={18} />
  if (type === 'exit') return <LogOut size={18} />
  if (type === 'elevator') return <ArrowUpDown size={18} />
  return <MessageSquare size={18} />
}

function Joystick({ controls }: { controls: Controller }) {
  const knob = useRef<HTMLSpanElement>(null)
  const id = useRef<number | null>(null)
  const steer = (e: PointerEvent<HTMLDivElement>) => {
    if (id.current !== e.pointerId) return
    const box = e.currentTarget.getBoundingClientRect(),
      r = box.width * 0.306
    const x = (e.clientX - box.left - box.width / 2) / r,
      y = (e.clientY - box.top - box.height / 2) / r
    const d = Math.hypot(x, y),
      m = d < 0.09 ? 0 : 1 / Math.max(1, d)
    knob.current!.style.transform = `translate(${x * m * r}px,${y * m * r}px)`
    controls.stick(x * m, y * m)
  }
  function release() {
    id.current = null
    if (knob.current) knob.current.style.transform = ''
    controls.stick(0, 0)
  }
  useEffect(() => {
    window.addEventListener('blur', release)
    return () => window.removeEventListener('blur', release)
  }, [controls])
  return (
    <div
      className="joystick"
      role="group"
      aria-label="移動スティック"
      onPointerDown={(e) => {
        if (id.current !== null) return
        e.preventDefault()
        id.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        steer(e)
      }}
      onPointerMove={steer}
      onLostPointerCapture={release}
    >
      <ChevronsUp size={19} />
      {[90, 180, 270].map((angle) => (
        <ChevronUp key={angle} size={16} style={{ transform: `rotate(${angle}deg)` }} />
      ))}
      <span ref={knob} />
    </div>
  )
}

export function WalkHud({
  controls,
  position,
  leave,
}: {
  controls: Controller
  position: Location
  leave: () => void
}) {
  const { indoor, prompt, dialogue, transition } = position
  return (
    <div className="walk-hud">
      {!!transition && <div key={transition} className="door-flash" aria-hidden="true" />}
      {controls.streetPlan && <LocalMap position={position} plan={controls.streetPlan} leave={leave} />}

      <div className="interact-stack">
        {dialogue && (
          <div className="dialogue-card" style={accent(dialogue.accent)} role="status" aria-live="polite">
            <div className="dialogue-head">
              <span className="dialogue-speaker">{dialogue.speaker}</span>
              <span className="dialogue-role">{dialogue.role}</span>
              <button
                type="button"
                className="dialogue-close"
                aria-label="会話を閉じる"
                onClick={() => controls.dismissDialogue()}
              >
                <X size={15} />
              </button>
            </div>
            <p>{dialogue.text}</p>
          </div>
        )}
        {prompt && (
          <button
            type="button"
            className="interact-prompt"
            style={accent(prompt.accent)}
            onClick={() => controls.interact()}
          >
            <kbd aria-hidden="true">F</kbd>
            <PromptIcon type={prompt.type} />
            <span className="prompt-text">
              <span className="prompt-label">{prompt.label}</span>
              {prompt.sub && <span className="prompt-sub">{prompt.sub}</span>}
            </span>
          </button>
        )}
      </div>

      <div className="walk-hints" aria-hidden="true">
        <span>
          <kbd>W A S D</kbd>移動
        </span>
        <span>
          <kbd>Shift</kbd>ダッシュ
        </span>
        <span>
          <kbd>F</kbd>入室・会話
        </span>
        <span>
          <Mouse size={18} />
          ドラッグで視点変更
        </span>
      </div>
      <Joystick controls={controls} />
      <div className="walk-back">
        {indoor && (
          <button
            type="button"
            className="action surface exit-building"
            onClick={() => controls.exitBuilding()}
            aria-label="外に出る"
          >
            <LogOut size={18} />
            <span>外に出る</span>
          </button>
        )}
        <button className="tool surface" onClick={() => controls.restart()} aria-label="出発地点に戻る">
          <RotateCcw size={19} />
          <span className="tool-label">出発地点に戻る</span>
        </button>
        <button className="action primary return" onClick={leave}>
          <Map size={18} />
          <span>マップに戻る</span>
        </button>
      </div>
    </div>
  )
}

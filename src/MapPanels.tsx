import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowUpRight, ChevronRight, Crosshair, MapPin, Route, ScanLine, Waves, X } from 'lucide-react'
import { districts, type District } from './districts'
import type { Adapter } from './city/controller'
import type { Effects } from './city/renderer'
import { DistrictIcon } from './Symbols'

export type Options = Effects & { markers: boolean }
export const accent = (color: string) => ({ '--accent': color }) as CSSProperties

export function Close({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="閉じる" className="close" onClick={onClick}>
      <X size={20} />
    </button>
  )
}

export function Panel({
  title,
  caption,
  children,
  close,
  secondary = false,
}: {
  title: string
  caption: string
  children: ReactNode
  close: () => void
  secondary?: boolean
}) {
  return (
    <motion.aside
      aria-label={title}
      className={`sheet ${secondary ? 'secondary' : ''}`}
      initial={{ opacity: 0, y: 9, scale: 0.975 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.984 }}
      transition={{ duration: 0.18, ease: [0.18, 0.75, 0.34, 1] }}
    >
      <div className="sheet-content">
        <div className="sheet-header">
          <div>
            <div className="eyebrow">{caption}</div>
            <h2>{title}</h2>
          </div>
          <Close onClick={close} />
        </div>
        {children}
      </div>
    </motion.aside>
  )
}

export function AreaList({ select }: { select: (index: number) => void }) {
  return (
    <nav className="area-list" aria-label="エリアを選択">
      {districts.map((d, i) => (
        <button key={d.key} onClick={() => select(i)} style={accent(d.color)}>
          <span className="district-icon">
            <DistrictIcon id={d.key} />
          </span>
          <span className="flex flex-col items-start gap-[2px]">
            <span>{d.name}</span>
            <span className="roman">{d.english}</span>
          </span>
          <ChevronRight className="ml-auto" size={16} />
        </button>
      ))}
    </nav>
  )
}

export function AreaInfo({
  area,
  region,
  spot,
  go,
  back,
  close,
}: {
  area: District
  region: number
  spot: number
  go: (place: number) => void
  back: () => void
  close: () => void
}) {
  return (
    <motion.aside
      aria-label={`${area.name}の情報`}
      className="sheet info-sheet"
      style={accent(area.color)}
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      transition={{ duration: 0.2 }}
    >
      <div className="sheet-content">
        <div className="flex justify-between items-center info-nav">
          <button className="back-link" onClick={back}>
            <ArrowLeft size={15} />
            全域に戻る
          </button>
          <Close onClick={close} />
        </div>
        <button className="area-heading flex gap-3 items-center" title="エリア全体を見る" onClick={() => go(-1)}>
          <span className="district-icon">
            <DistrictIcon id={area.key} />
          </span>
          <span>
            <span className="eyebrow">{`0${region + 1} // ${area.english}`}</span>
            <span className="area-name">{area.name}</span>
          </span>
        </button>
        <p className="area-blurb">{area.description}</p>
        <h3 className="spot-label">主要スポット</h3>
        {area.stops.map((stop, index) => (
          <button key={stop.name} className="spot" aria-pressed={spot === index} onClick={() => go(index)}>
            <Crosshair size={16} />
            {stop.name}
            <ArrowUpRight className="ml-auto" size={15} />
          </button>
        ))}
      </div>
    </motion.aside>
  )
}

const switches = [
  ['markers', 'エリアマーカー', MapPin],
  ['roads', '高速道路を強調', Route],
  ['grid', 'ホログラム表示', ScanLine],
  ['traffic', '街のアニメーション', Waves],
] as const

export function Layers({
  options,
  toggle,
  mode,
}: {
  options: Options
  toggle: (item: keyof Options) => void
  mode?: Adapter
}) {
  return (
    <div className="layers">
      {switches.map(
        ([key, title, Icon]) =>
          (mode !== 'image' || key === 'markers' || key === 'grid') && (
            <button key={key} role="switch" aria-checked={options[key]} onClick={() => toggle(key)}>
              <Icon size={17} />
              {title}
              <span aria-hidden className="toggle ml-auto" />
            </button>
          ),
      )}
    </div>
  )
}

const controls = [
  ['回転・傾き', '左ドラッグ'],
  ['平行移動', '右ドラッグ / 矢印キー'],
  ['ズーム', 'ホイール / + / -'],
  ['左右に回転', 'Q / E'],
  ['視点をリセット', 'R'],
  ['マーカー表示', 'M'],
]
const gestures = [
  ['回転・傾き', '1本指でドラッグ'],
  ['平行移動', '2本指でドラッグ'],
  ['ズーム', 'ピンチイン・アウト'],
]

const walkingKeys = [
  ['前後左右に移動', 'W / A / S / D'],
  ['ダッシュ', 'Shift を押しながら移動'],
  ['視点を変える', 'ドラッグ'],
  ['建物に入る・会話', 'F / Enter'],
  ['左右を向く', 'Q / E'],
  ['出発地点に戻る', 'R'],
  ['外に出る / マップ', 'Esc / M'],
]
const walkingTouch = [
  ['移動', '左下のスティック'],
  ['ダッシュ', 'スティックを大きく倒す'],
  ['視点を変える', '画面をスワイプ'],
  ['建物に入る・会話', '画面中央下のボタン'],
]

export function Help({ close, mode, walking }: { close: () => void; mode?: Adapter; walking: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = matchMedia('(pointer:coarse)').matches
  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label="操作ガイド"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="guide">
        <div className="sheet-header">
          <div>
            <div className="eyebrow">{walking ? 'Street view' : 'Controls'}</div>
            <h2>{walking ? '街の歩き方' : '操作ガイド'}</h2>
          </div>
          <Close onClick={close} />
        </div>
        <dl>
          {(walking ? (touch ? walkingTouch : walkingKeys) : touch ? gestures : controls).map(([action, key]) => (
            <div key={action}>
              <dt>{action}</dt>
              <dd>{key}</dd>
            </div>
          ))}
        </dl>
        {mode === 'image' && !walking && (
          <p>この端末では簡易マップを表示しています。高画質での表示にはブラウザでWebGL 2を有効にしてください。</p>
        )}
        {walking ? (
          <p>
            光る入口に近づくとお店やビルの内部に入れます。高層ビルのロビー奥には展望ラウンジ行きのエレベーターもあります。路面を
            {touch ? 'タップ' : 'クリック'}しても移動できます。
          </p>
        ) : (
          <p>
            「街を歩く」で地上に降りられます。エリアやスポットを選んで「ここから歩く」を押すと、その付近から出発します。
          </p>
        )}
      </div>
    </dialog>
  )
}

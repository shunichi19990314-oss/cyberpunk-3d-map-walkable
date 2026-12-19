import {
  AmbientLight,
  DirectionalLight,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Raycaster,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import type { Controller } from './city/controller'
import type { StreetPlan } from './city/streets'
import { districts } from './districts'
import { neighborhood } from './city/frontage'

type DataSignal = {
  root: Group
  hitbox: Mesh
  scanned: boolean
}
type Trace = { line: Line<BufferGeometry, LineBasicMaterial>; expires: number }

export type GameSnapshot = {
  sync: number
  scans: number
  scansRequired: number
  dataLeft: number
  mission: number
  missionTitle: string
  objective: string
  distance: number
  driving: boolean
  carNearby: boolean
  scanNearby: boolean
  speed: number
  toast: string
  x: number
  z: number
  yaw: number
  targetX: number
  targetZ: number
  district: string
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const missions = [
  { title: 'ネオンの街を偵察', objective: '最初のビーコンまで歩いて街を確認する' },
  { title: 'データ信号を回収', objective: '街に隠された2つのデータ信号をスキャンする' },
  { title: '車両を確保', objective: '近くの車に乗り、55m以上ドライブする' },
  { title: 'セーフハウスへ', objective: '次の目的地マーカーまで車で向かう' },
  { title: 'ミッション完了', objective: 'ルート確保！ Night Cityの探索を自由に続けよう' },
]

export class GameRuntime {
  private readonly scene: Scene
  private readonly camera: PerspectiveCamera
  private readonly plan: StreetPlan
  private readonly signals: DataSignal[] = []
  private readonly traces: Trace[] = []
  private readonly keys = new Set<string>()
  private readonly raycaster = new Raycaster()
  private readonly car = new Group()
  private readonly beacon = new Group()
  private readonly lighting = new Group()
  private frame = 0
  private lastFrame = 0
  private lastHud = 0
  private scans = 0
  private mission = 0
  private driving = false
  private carX = 0
  private carZ = 0
  private carYaw = 0
  private speed = 0
  private drivenDistance = 0
  private targetX = 0
  private targetZ = 0
  private jumpOffset = 0
  private jumpVelocity = 0
  private toast = 'ビーコンの方向へ歩いてみよう'
  private toastUntil = performance.now() + 4800
  private active = true
  private readonly onPointerDown = (event: PointerEvent) => {
    if (!this.active || event.button !== 0 || this.driving) return
    if (event.pointerType === 'mouse' && document.pointerLockElement !== this.canvas) {
      try {
        void this.canvas.requestPointerLock()
      } catch {
        // Drag-to-look remains available when pointer lock is unavailable.
      }
    }
    this.scan()
  }
  private readonly onWindowBlur = () => this.keys.clear()
  private readonly onMouseMove = (event: MouseEvent) => {
    if (this.active && document.pointerLockElement === this.canvas && !this.driving) {
      this.controller.gameLook(event.movementX, event.movementY)
    }
  }

  constructor(
    private readonly controller: Controller,
    private readonly canvas: HTMLCanvasElement,
    private readonly onUpdate: (snapshot: GameSnapshot) => void,
  ) {
    const scene = controller.gameScene
    const camera = controller.gameCamera
    const plan = controller.streetPlan
    if (!scene || !camera || !plan) {
      throw new Error('この環境では3Dゲームを開始できません。WebGL2を有効にしてください。')
    }
    this.scene = scene
    this.camera = camera
    this.plan = plan

    const ambient = new AmbientLight(0xb8dfff, 1.7)
    const keyLight = new DirectionalLight(0xffffff, 1.9)
    keyLight.position.set(-35, 65, 24)
    this.lighting.add(ambient, keyLight)
    this.scene.add(this.lighting)

    const bodyMaterial = new MeshStandardMaterial({
      color: 0x162d43,
      metalness: 0.86,
      roughness: 0.25,
      emissive: 0x062238,
      emissiveIntensity: 0.35,
    })
    const glassMaterial = new MeshStandardMaterial({
      color: 0x0b3650,
      metalness: 0.92,
      roughness: 0.12,
      emissive: 0x087eaa,
      emissiveIntensity: 0.85,
    })
    const lightMaterial = new MeshBasicMaterial({ color: 0x36f4ff })
    const tireMaterial = new MeshStandardMaterial({ color: 0x080d15, roughness: 0.9 })
    const carBody = new Mesh(new BoxGeometry(2.25, 0.72, 4.35), bodyMaterial)
    carBody.position.y = 0.76
    this.car.add(carBody)
    const cabin = new Mesh(new BoxGeometry(1.68, 0.74, 2.05), glassMaterial)
    cabin.position.set(0, 1.42, -0.25)
    this.car.add(cabin)
    const hood = new Mesh(new BoxGeometry(1.88, 0.12, 1.12), bodyMaterial)
    hood.position.set(0, 1.05, -1.48)
    this.car.add(hood)
    for (const x of [-1, 1]) {
      for (const z of [-1.48, 1.42]) {
        const wheel = new Mesh(new CylinderGeometry(0.42, 0.42, 0.28, 14), tireMaterial)
        wheel.rotation.z = Math.PI / 2
        wheel.position.set(x * 1.12, 0.48, z)
        this.car.add(wheel)
      }
    }
    for (const x of [-0.72, 0.72]) {
      const lamp = new Mesh(new BoxGeometry(0.34, 0.16, 0.08), lightMaterial)
      lamp.position.set(x, 0.82, -2.2)
      this.car.add(lamp)
    }
    this.scene.add(this.car)

    const beaconStem = new Mesh(
      new CylinderGeometry(0.075, 0.075, 7, 8),
      new MeshBasicMaterial({ color: 0x36f4ff, transparent: true, opacity: 0.48 }),
    )
    beaconStem.position.y = 3.5
    const markerRing = new Mesh(
      new TorusGeometry(2.25, 0.12, 8, 32),
      new MeshBasicMaterial({ color: 0xffed42 }),
    )
    markerRing.rotation.x = Math.PI / 2
    markerRing.position.y = 0.25
    this.beacon.add(beaconStem, markerRing)
    this.scene.add(this.beacon)

    const player = controller.gamePlayer
    if (!player) throw new Error('プレイヤーを初期化できませんでした。')
    const rightX = Math.cos(player.yaw)
    const rightZ = -Math.sin(player.yaw)
    const vehicle = this.plan.nearest(player.x + rightX * 6, player.z + rightZ * 6, player.yaw)
    this.carX = vehicle[0]
    this.carZ = vehicle[1]
    this.carYaw = player.yaw
    this.placeCar()

    this.setTarget(player.x - Math.sin(player.yaw) * 22, player.z - Math.cos(player.yaw) * 22)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    document.addEventListener('mousemove', this.onMouseMove)
    window.addEventListener('blur', this.onWindowBlur)
    this.publish(performance.now())
    this.frame = requestAnimationFrame(this.tick)
  }

  handleKeyDown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    if (key === 'e' && (this.driving || this.carDistance() < 7)) {
      if (this.driving) this.exitVehicle()
      else this.enterVehicle()
      return true
    }
    if (key === 'f' && !this.driving) {
      this.scan()
      return true
    }
    if (event.code === 'Space' && !this.driving) {
      if (!event.repeat) this.jump()
      return true
    }
    if (this.driving && ['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      this.keys.add(key)
      return true
    }
    return false
  }

  handleKeyUp(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    const wasDrivingKey = this.keys.has(key)
    this.keys.delete(key)
    return wasDrivingKey || (this.driving && ['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key))
  }

  restart() {
    this.scans = 0
    this.mission = 0
    this.driving = false
    this.speed = 0
    this.drivenDistance = 0
    this.jumpOffset = 0
    this.jumpVelocity = 0
    this.keys.clear()
    this.clearSignals()
    const player = this.controller.gamePlayer
    if (player) {
      this.carYaw = player.yaw
      const point = this.plan.nearest(player.x + Math.cos(player.yaw) * 6, player.z - Math.sin(player.yaw) * 6, player.yaw)
      this.carX = point[0]
      this.carZ = point[1]
      this.placeCar()
      this.beacon.visible = true
      this.setTarget(player.x - Math.sin(player.yaw) * 22, player.z - Math.cos(player.yaw) * 22)
      this.controller.setGamePose(player.x, player.z, player.yaw, 1.78, 0)
    }
    this.say('ミッションを再開しました', 2600)
    this.publish(performance.now())
  }

  dispose() {
    this.active = false
    cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    document.removeEventListener('mousemove', this.onMouseMove)
    window.removeEventListener('blur', this.onWindowBlur)
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.scene.remove(this.car, this.beacon, this.lighting)
    this.disposeGroup(this.car)
    this.disposeGroup(this.beacon)
    this.clearSignals()
    for (const trace of this.traces) {
      this.scene.remove(trace.line)
      trace.line.geometry.dispose()
      trace.line.material.dispose()
    }
  }

  private disposeGroup(group: Group) {
    group.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material?.dispose()
    })
  }

  private clearSignals() {
    for (const signal of this.signals) {
      this.scene.remove(signal.root)
      this.disposeGroup(signal.root)
    }
    this.signals.length = 0
  }

  private jump() {
    if (this.jumpOffset > 0.04) return
    this.jumpVelocity = 6.2
  }

  private scan() {
    if (this.mission !== 1 || this.driving) return
    const available = this.signals.filter((signal) => !signal.scanned)
    if (!available.length) return
    this.raycaster.setFromCamera(new Vector2(0, 0), this.camera)
    const hits = this.raycaster.intersectObjects(available.map((signal) => signal.hitbox), false)
    let selected = hits.length ? available.find((signal) => signal.hitbox === hits[0].object) : undefined
    if (!selected) {
      const player = this.controller.gamePlayer
      if (player) {
        selected = available
          .map((signal) => ({
            signal,
            distance: Math.hypot(signal.root.position.x - player.x, signal.root.position.z - player.z),
          }))
          .filter((item) => item.distance < 4.8)
          .sort((a, b) => a.distance - b.distance)[0]?.signal
      }
    }
    if (!selected) {
      this.say('データ信号を画面中央に合わせるか、近づいてFキーでスキャン', 2200)
      return
    }
    selected.scanned = true
    selected.root.visible = false
    this.scans += 1
    this.say('データ信号を回収しました  ' + this.scans + ' / 2', 2300)
    if (this.scans >= 2) {
      this.advanceMission()
    } else {
      const next = available.find((signal) => !signal.scanned)
      if (next) this.setTarget(next.root.position.x, next.root.position.z)
    }
    this.publish(performance.now())
  }

  private spawnSignals() {
    const player = this.controller.gamePlayer
    if (!player) return
    this.clearSignals()
    const forwardX = -Math.sin(player.yaw)
    const forwardZ = -Math.cos(player.yaw)
    const rightX = Math.cos(player.yaw)
    const rightZ = -Math.sin(player.yaw)
    const colors = [0x44eeff, 0xff62ba]
    for (let i = 0; i < 2; i++) {
      const spread = i === 0 ? -4 : 4
      const point = this.plan.nearest(
        player.x + forwardX * (13 + i * 5) + rightX * spread,
        player.z + forwardZ * (13 + i * 5) + rightZ * spread,
        player.yaw,
      )
      const root = new Group()
      const crystalMaterial = new MeshStandardMaterial({
        color: colors[i],
        metalness: 0.42,
        roughness: 0.2,
        emissive: colors[i],
        emissiveIntensity: 1.2,
      })
      const crystal = new Mesh(new BoxGeometry(0.72, 1.5, 0.72), crystalMaterial)
      crystal.rotation.y = Math.PI / 4
      crystal.position.y = 1.15
      root.add(crystal)
      const ring = new Mesh(
        new TorusGeometry(1.05, 0.065, 8, 28),
        new MeshBasicMaterial({ color: colors[i] }),
      )
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.2
      root.add(ring)
      const hitbox = new Mesh(
        new SphereGeometry(1.6, 12, 10),
        new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.001, depthWrite: false }),
      )
      hitbox.position.y = 1.2
      root.add(hitbox)
      root.position.set(point[0], this.plan.deck(point[0], point[1]), point[1])
      this.scene.add(root)
      this.signals.push({ root, hitbox, scanned: false })
    }
    this.setTarget(this.signals[0].root.position.x, this.signals[0].root.position.z)
    this.say('データ信号を2つ回収しよう。画面中央に合わせて左クリック、または近くでFキー', 4600)
  }

  private enterVehicle() {
    const player = this.controller.gamePlayer
    if (!player || this.carDistance() >= 7) return
    this.driving = true
    this.controller.stopGameMovement()
    this.keys.clear()
    this.speed = 0
    this.carYaw = player.yaw
    this.say('乗車しました — WASDで運転 / Eで降車', 2400)
    this.controller.setGamePose(this.carX, this.carZ, this.carYaw, 1.12, 0)
  }

  private exitVehicle() {
    this.driving = false
    this.controller.stopGameMovement()
    this.keys.clear()
    this.speed = 0
    const rightX = Math.cos(this.carYaw)
    const rightZ = -Math.sin(this.carYaw)
    const point = this.plan.nearest(this.carX + rightX * 3.1, this.carZ + rightZ * 3.1, this.carYaw)
    this.controller.setGamePose(point[0], point[1], this.carYaw, 1.78, 0)
    this.say('降車しました', 1600)
  }

  private carDistance() {
    const player = this.controller.gamePlayer
    return player ? Math.hypot(player.x - this.carX, player.z - this.carZ) : Infinity
  }

  private placeCar() {
    this.car.position.set(this.carX, this.plan.deck(this.carX, this.carZ), this.carZ)
    this.car.rotation.y = this.carYaw
  }

  private setTarget(x: number, z: number) {
    const point = this.plan.nearest(x, z, this.carYaw)
    this.targetX = point[0]
    this.targetZ = point[1]
    this.beacon.position.set(this.targetX, this.plan.deck(this.targetX, this.targetZ), this.targetZ)
  }

  private advanceMission() {
    const player = this.controller.gamePlayer
    if (!player) return
    this.mission = Math.min(4, this.mission + 1)
    if (this.mission === 1) {
      this.beacon.visible = false
      this.spawnSignals()
    } else if (this.mission === 2) {
      const rightX = Math.cos(player.yaw)
      const rightZ = -Math.sin(player.yaw)
      const point = this.plan.nearest(player.x + rightX * 5, player.z + rightZ * 5, player.yaw)
      this.carX = point[0]
      this.carZ = point[1]
      this.carYaw = player.yaw
      this.placeCar()
      this.drivenDistance = 0
      this.beacon.visible = true
      this.setTarget(this.carX, this.carZ)
      this.say('データ回収完了。近くの車両を確保しよう', 3400)
    } else if (this.mission === 3) {
      const forwardX = -Math.sin(player.yaw)
      const forwardZ = -Math.cos(player.yaw)
      this.beacon.visible = true
      this.setTarget(player.x + forwardX * 28, player.z + forwardZ * 28)
      this.say('次の目的地が更新されました', 2600)
    } else {
      this.say('ルートを確保！ ミッション完了', 4200)
      this.targetX = player.x
      this.targetZ = player.z
      this.beacon.position.set(player.x, this.plan.deck(player.x, player.z), player.z)
      this.beacon.visible = false
    }
  }

  private say(message: string, duration = 2200) {
    this.toast = message
    this.toastUntil = performance.now() + duration
  }

  private updateDriving(dt: number) {
    const throttle = Number(this.keys.has('w') || this.keys.has('arrowup')) -
      Number(this.keys.has('s') || this.keys.has('arrowdown'))
    const steer = Number(this.keys.has('d') || this.keys.has('arrowright')) -
      Number(this.keys.has('a') || this.keys.has('arrowleft'))
    const boost = this.keys.has('shift')
    const maxSpeed = boost ? 36 : 25
    this.speed += throttle * (boost ? 25 : 18) * dt
    if (throttle === 0) this.speed *= Math.exp(-1.15 * dt)
    this.speed = clamp(this.speed, -9, maxSpeed)
    const grip = Math.min(1, Math.abs(this.speed) / 5)
    this.carYaw += steer * grip * dt * 1.45 * (this.speed < 0 ? -1 : 1)
    const dx = -Math.sin(this.carYaw) * this.speed * dt
    const dz = -Math.cos(this.carYaw) * this.speed * dt
    const point = this.plan.move(this.carX, this.carZ, dx, dz)
    const traveled = Math.hypot(point[0] - this.carX, point[1] - this.carZ)
    this.carX = point[0]
    this.carZ = point[1]
    this.drivenDistance += traveled
    this.placeCar()
    this.controller.setGamePose(this.carX, this.carZ, this.carYaw, 1.12, 0)
    if (this.mission === 2 && this.drivenDistance >= 55) this.advanceMission()
  }

  private updateMission(playerX: number, playerZ: number) {
    const distance = Math.hypot(this.targetX - playerX, this.targetZ - playerZ)
    if (this.mission === 0 && distance < 5) {
      this.advanceMission()
    } else if (this.mission === 3 && distance < 7) {
      this.advanceMission()
    }
  }

  private tick = (time: number) => {
    if (!this.active) return
    const dt = this.lastFrame ? clamp((time - this.lastFrame) / 1000, 0, 0.05) : 0
    this.lastFrame = time

    if (this.driving) {
      this.updateDriving(dt)
      const driver = this.controller.gamePlayer
      if (driver && this.mission === 3) this.updateMission(driver.x, driver.z)
    } else {
      const player = this.controller.gamePlayer
      if (player && this.jumpVelocity !== 0) {
        this.jumpOffset += this.jumpVelocity * dt
        this.jumpVelocity -= 16 * dt
        if (this.jumpOffset <= 0) {
          this.jumpOffset = 0
          this.jumpVelocity = 0
        }
        this.controller.setGamePose(player.x, player.z, player.yaw, 1.78, this.jumpOffset)
      }
      if (player) this.updateMission(player.x, player.z)
    }

    this.beacon.rotation.y += dt * 0.45
    for (const signal of this.signals) {
      if (!signal.scanned) {
        signal.root.rotation.y += dt * 0.65
        signal.root.position.y = this.plan.deck(signal.root.position.x, signal.root.position.z) + 0.12 * Math.sin(time / 310 + signal.root.position.x)
      }
    }

    for (let i = this.traces.length - 1; i >= 0; i--) {
      if (time < this.traces[i].expires) continue
      const trace = this.traces.splice(i, 1)[0]
      this.scene.remove(trace.line)
      trace.line.geometry.dispose()
      trace.line.material.dispose()
    }
    if (time - this.lastHud > 100) this.publish(time)
    this.frame = requestAnimationFrame(this.tick)
  }

  private publish(now: number) {
    const player = this.controller.gamePlayer
    if (!player) return
    const targetDistance = Math.hypot(this.targetX - player.x, this.targetZ - player.z)
    const nextSignal = this.signals
      .filter((signal) => !signal.scanned)
      .map((signal) => Math.hypot(signal.root.position.x - player.x, signal.root.position.z - player.z))
    const distance = this.mission === 1 && nextSignal.length ? Math.min(...nextSignal) : targetDistance
    const districtIndex = neighborhood(player.x, player.z)
    const district = districts[districtIndex]?.name ?? 'Night City'
    this.onUpdate({
      sync: 100,
      scans: this.scans,
      scansRequired: 2,
      dataLeft: this.signals.filter((signal) => !signal.scanned).length,
      mission: this.mission + 1,
      missionTitle: missions[this.mission].title,
      objective: missions[this.mission].objective,
      distance: Math.round(distance),
      driving: this.driving,
      carNearby: !this.driving && this.carDistance() < 7,
      scanNearby: !this.driving && this.mission === 1 && nextSignal.some((value) => value < 4.8),
      speed: Math.round(Math.abs(this.speed) * 3.6),
      toast: now < this.toastUntil ? this.toast : '',
      x: player.x,
      z: player.z,
      yaw: player.yaw,
      targetX: this.targetX,
      targetZ: this.targetZ,
      district,
    })
    this.lastHud = now
  }
}
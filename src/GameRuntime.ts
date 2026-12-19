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

type Enemy = {
  root: Group
  hitbox: Mesh
  hp: number
  alive: boolean
  nextAttack: number
}
type Trace = { line: Line<BufferGeometry, LineBasicMaterial>; expires: number }

export type GameSnapshot = {
  hp: number
  ammo: number
  reserve: number
  mission: number
  missionTitle: string
  objective: string
  distance: number
  kills: number
  enemiesLeft: number
  driving: boolean
  carNearby: boolean
  speed: number
  toast: string
  x: number
  z: number
  yaw: number
  targetX: number
  targetZ: number
  district: string
  gameOver: boolean
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const missions = [
  { title: 'ネオンの街を偵察', objective: 'ビーコンの場所まで歩いて街を確認する' },
  { title: '路地の掃討', objective: '接近する敵NPCを2人倒す' },
  { title: '逃走車両を確保', objective: '車に乗り、目的地まで55m以上走行する' },
  { title: 'セーフハウスへ', objective: '最後の目的地マーカーに到達する' },
  { title: 'ミッション完了', objective: 'Night Cityの探索を自由に続けられる' },
]

export class GameRuntime {
  private readonly scene: Scene
  private readonly camera: PerspectiveCamera
  private readonly plan: StreetPlan
  private readonly enemies: Enemy[] = []
  private readonly traces: Trace[] = []
  private readonly keys = new Set<string>()
  private readonly raycaster = new Raycaster()
  private readonly car = new Group()
  private readonly beacon = new Group()
  private readonly lighting = new Group()
  private frame = 0
  private lastFrame = 0
  private lastHud = 0
  private lastShot = 0
  private hp = 100
  private ammo = 12
  private reserve = 72
  private kills = 0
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
  private toast = 'まずはビーコンまで歩いてみよう'
  private toastUntil = performance.now() + 4800
  private gameOver = false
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
    this.shoot()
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

    const player = controller.gamePlayer
    if (!player) throw new Error('プレイヤーを初期化できませんでした。')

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

  get isDriving() {
    return this.driving
  }

  handleKeyDown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    if (key === 'e' && (this.driving || this.carDistance() < 7)) {
      if (this.driving) this.exitVehicle()
      else this.enterVehicle()
      return true
    }
    if (event.code === 'Space' && !this.driving) {
      if (!event.repeat) this.jump()
      return true
    }
    if (key === 'g' && !this.driving) {
      this.reload()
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
    this.hp = 100
    this.ammo = 12
    this.reserve = 72
    this.kills = 0
    this.mission = 0
    this.driving = false
    this.speed = 0
    this.drivenDistance = 0
    this.jumpOffset = 0
    this.jumpVelocity = 0
    this.gameOver = false
    this.keys.clear()
    for (const enemy of this.enemies) this.scene.remove(enemy.root)
    this.enemies.length = 0
    const p = this.controller.gamePlayer
    if (p) {
      this.carYaw = p.yaw
      const point = this.plan.nearest(p.x + Math.cos(p.yaw) * 6, p.z - Math.sin(p.yaw) * 6, p.yaw)
      this.carX = point[0]
      this.carZ = point[1]
      this.placeCar()
      this.beacon.visible = true
      this.setTarget(p.x - Math.sin(p.yaw) * 22, p.z - Math.cos(p.yaw) * 22)
      this.controller.setGamePose(p.x, p.z, p.yaw, 1.78, 0)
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
    this.car.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material?.dispose()
    })
    this.beacon.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else material?.dispose()
    })
    for (const enemy of this.enemies) this.scene.remove(enemy.root)
    for (const trace of this.traces) {
      this.scene.remove(trace.line)
      trace.line.geometry.dispose()
      trace.line.material.dispose()
    }
  }

  private jump() {
    if (this.jumpOffset > 0.04 || this.gameOver) return
    this.jumpVelocity = 6.2
  }

  private reload() {
    if (this.ammo === 12 || this.reserve <= 0) return
    const amount = Math.min(12 - this.ammo, this.reserve)
    this.ammo += amount
    this.reserve -= amount
    this.say('リロード完了', 1500)
  }

  private shoot() {
    const now = performance.now()
    if (this.gameOver || this.mission < 1 || this.mission > 1 || this.driving || now - this.lastShot < 180) return
    this.lastShot = now
    if (this.ammo <= 0) {
      this.say('弾薬切れ — Gキーでリロード', 1900)
      return
    }
    this.ammo -= 1
    this.raycaster.setFromCamera(new Vector2(0, 0), this.camera)
    const living = this.enemies.filter((enemy) => enemy.alive)
    const hits = this.raycaster.intersectObjects(living.map((enemy) => enemy.hitbox), false)
    const origin = this.camera.position.clone()
    const direction = this.raycaster.ray.direction.clone()
    let end = origin.clone().add(direction.multiplyScalar(78))
    let hit = false
    if (hits.length > 0 && hits[0].distance < 78) {
      const target = living.find((enemy) => enemy.hitbox === hits[0].object)
      end = hits[0].point.clone()
      if (target) {
        target.hp -= 1
        hit = true
        if (target.hp <= 0) {
          target.alive = false
          this.scene.remove(target.root)
          this.kills += 1
          this.say('敵を撃破！  ' + this.kills + ' / 2', 2300)
          if (this.kills >= 2) this.advanceMission()
        } else {
          this.say('命中！ 敵HP ' + target.hp, 900)
        }
      }
    }
    const geometry = new BufferGeometry().setFromPoints([origin, end])
    const line = new Line(
      geometry,
      new LineBasicMaterial({ color: hit ? 0x53f6ff : 0xffc46a, transparent: true, opacity: 0.9 }),
    )
    this.scene.add(line)
    this.traces.push({ line, expires: now + 95 })
    this.publish(now)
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

  private spawnEnemies() {
    const player = this.controller.gamePlayer
    if (!player) return
    const forwardX = -Math.sin(player.yaw)
    const forwardZ = -Math.cos(player.yaw)
    const rightX = Math.cos(player.yaw)
    const rightZ = -Math.sin(player.yaw)
    for (let i = 0; i < 2; i++) {
      const spread = i === 0 ? -4 : 4
      const point = this.plan.nearest(
        player.x + forwardX * (15 + i * 3) + rightX * spread,
        player.z + forwardZ * (15 + i * 3) + rightZ * spread,
        player.yaw,
      )
      const root = new Group()
      const armor = new MeshStandardMaterial({
        color: i === 0 ? 0x67233c : 0x29314d,
        metalness: 0.62,
        roughness: 0.34,
        emissive: 0x36091c,
        emissiveIntensity: 0.5,
      })
      const glow = new MeshBasicMaterial({ color: 0xff466f })
      const body = new Mesh(new CylinderGeometry(0.34, 0.48, 1.12, 7), armor)
      body.position.y = 0.97
      root.add(body)
      const head = new Mesh(new SphereGeometry(0.3, 12, 8), armor)
      head.position.y = 1.78
      root.add(head)
      for (const x of [-0.14, 0.14]) {
        const eye = new Mesh(new BoxGeometry(0.095, 0.055, 0.04), glow)
        eye.position.set(x, 1.82, -0.26)
        root.add(eye)
      }
      for (const x of [-0.46, 0.46]) {
        const arm = new Mesh(new BoxGeometry(0.2, 0.78, 0.23), armor)
        arm.position.set(x, 1.05, -0.02)
        arm.rotation.z = x < 0 ? -0.1 : 0.1
        root.add(arm)
      }
      const hitbox = new Mesh(
        new SphereGeometry(0.8, 10, 8),
        new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.001, depthWrite: false }),
      )
      hitbox.position.y = 1.15
      root.add(hitbox)
      root.position.set(point[0], this.plan.deck(point[0], point[1]), point[1])
      this.scene.add(root)
      this.enemies.push({ root, hitbox, hp: 3, alive: true, nextAttack: performance.now() + 4800 })
    }
    this.say('警告：敵対者を検知。射撃で応戦しよう', 4200)
  }

  private advanceMission() {
    const player = this.controller.gamePlayer
    if (!player) return
    this.mission = Math.min(4, this.mission + 1)
    if (this.mission === 1) {
      this.beacon.visible = false
      this.say('敵対者を検知。射撃で応戦しよう', 3200)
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
      this.say('新しい目的：近くの車両を確保しよう', 3400)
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

  private updateEnemies(dt: number, now: number, playerX: number, playerZ: number) {
    if (this.mission !== 1 || this.gameOver) return
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue
      const dx = playerX - enemy.root.position.x
      const dz = playerZ - enemy.root.position.z
      const distance = Math.hypot(dx, dz)
      if (distance > 1.65) {
        const pace = 1.25 * dt
        const nx = dx / Math.max(distance, 0.001)
        const nz = dz / Math.max(distance, 0.001)
        const point = this.plan.move(enemy.root.position.x, enemy.root.position.z, nx * pace, nz * pace)
        enemy.root.position.x = point[0]
        enemy.root.position.z = point[1]
        enemy.root.position.y = this.plan.deck(point[0], point[1])
      }
      enemy.root.rotation.y = Math.atan2(-dx, -dz)
      if (distance < 2.35 && now >= enemy.nextAttack) {
        enemy.nextAttack = now + 1450
        this.hp = Math.max(0, this.hp - 8)
        this.say('攻撃を受けた！ HP ' + this.hp, 1500)
        if (this.hp <= 0) {
          this.gameOver = true
          this.keys.clear()
          this.say('ダウン — 再挑戦してミッションを続けよう', 60000)
        }
      }
    }
  }

  private updateMission(playerX: number, playerZ: number) {
    if (this.gameOver) return
    const distance = Math.hypot(this.targetX - playerX, this.targetZ - playerZ)
    if (this.mission === 0 && distance < 5) {
      this.advanceMission()
      this.spawnEnemies()
    } else if (this.mission === 3 && distance < 7) {
      this.advanceMission()
    }
  }

  private tick = (time: number) => {
    if (!this.active) return
    const dt = this.lastFrame ? clamp((time - this.lastFrame) / 1000, 0, 0.05) : 0
    this.lastFrame = time

    if (this.driving && !this.gameOver) {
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
      if (player) this.updateEnemies(dt, time, player.x, player.z)
      if (player) this.updateMission(player.x, player.z)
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
    const distance = this.mission === 1
      ? Math.min(...this.enemies.filter((enemy) => enemy.alive).map((enemy) => Math.hypot(enemy.root.position.x - player.x, enemy.root.position.z - player.z)), Infinity)
      : targetDistance
    const districtIndex = neighborhood(player.x, player.z)
    const district = districts[districtIndex]?.name ?? 'Night City'
    const remaining = this.enemies.filter((enemy) => enemy.alive).length
    this.onUpdate({
      hp: this.hp,
      ammo: this.ammo,
      reserve: this.reserve,
      mission: this.mission + 1,
      missionTitle: missions[this.mission].title,
      objective: missions[this.mission].objective,
      distance: Math.round(distance),
      kills: this.kills,
      enemiesLeft: remaining,
      driving: this.driving,
      carNearby: !this.driving && this.carDistance() < 7,
      speed: Math.round(Math.abs(this.speed) * 3.6),
      toast: now < this.toastUntil ? this.toast : '',
      x: player.x,
      z: player.z,
      yaw: player.yaw,
      targetX: this.targetX,
      targetZ: this.targetZ,
      district,
      gameOver: this.gameOver,
    })
    this.lastHud = now
  }
}
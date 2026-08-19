import { Controller } from "@hotwired/stimulus"

// Sandclock: a client-side hourglass timer. Sand drains continuously as the
// clock runs and the page reports remaining time live; when the last grain
// falls a browser notification (with a title flash fallback) fires.
//
// The run is recorded as a TimerSession row at start time so a finished run
// survives a refresh. Timing stays client-driven (a Date.now deadline) so a
// backgrounded tab still completes on time.
export default class extends Controller {
  static targets = [
    "glass", "topSand", "bottomSand", "stream", "readout", "state",
    "preset", "start", "startLabel", "reset", "permission", "mirror"
  ]

  static values = { presets: Array }

  // The hourglass is drawn at 220x360. The top bulb spans y=22..128 (its
  // sand surface falls toward the neck as it drains) and the bottom bulb
  // spans y=232..338 (its sand surface rises from the floor as it fills).
  // The neck sits at x=110 and the stream is 12 wide.
  static TOP_NECK_Y = 128
  static BOTTOM_NECK_Y = 232
  static BULB_TOP_Y = 22
  static BULB_BOTTOM_Y = 338
  static BULB_CX = 110
  static STREAM_W = 12

  connect() {
    this.selectedMinutes = null
    this.remainingMs = 0
    this.totalMs = 0
    this.deadline = 0
    this.tickId = null
    this.finished = false
    this.notificationsGranted = false
    this.notificationsSupported = "Notification" in window

    if (this.notificationsSupported && Notification.permission === "granted") {
      this.notificationsGranted = true
    } else if (this.notificationsSupported && Notification.permission === "default") {
      this.permissionTarget.hidden = false
    }

    this.selectPreset(this.presetTargets[0])
    this.syncTopbarClock()
  }

  disconnect() {
    this.stopTicking()
    this.stopTopbarClock()
  }

  select(event) {
    const button = event.currentTarget
    const wasFinished = this.finished
    this.selectPreset(button)
    if (wasFinished) {
      // Picking a new duration on a finished timer starts a fresh run.
      this.resetState()
    }
  }

  selectPreset(button) {
    this.selectedMinutes = parseInt(button.dataset.minutes, 10)
    this.presetTargets.forEach((preset) => {
      const active = preset === button
      preset.classList.toggle("md-button--filled", active)
      preset.classList.toggle("md-button--outlined", !active)
      preset.setAttribute("aria-pressed", active ? "true" : "false")
    })
    if (!this.finished) {
      this.setRemaining(this.selectedMinutes * 60 * 1000)
      this.startTarget.disabled = false
    }
  }

  setRemaining(ms) {
    this.remainingMs = Math.max(0, ms)
    if (this.totalMs === 0) this.totalMs = this.remainingMs
    this.renderReadout()
    this.renderSand()
  }

  async start() {
    if (!this.selectedMinutes) return
    this.finished = false
    this.deadline = Date.now() + this.remainingMs
    this.totalMs = this.selectedMinutes * 60 * 1000
    this.stateTarget.textContent = "Running…"
    this.startTarget.disabled = true
    this.resetTarget.hidden = false
    this.presetTargets.forEach((preset) => { preset.disabled = true })

    if (this.notificationsSupported && Notification.permission === "default") {
      try {
        const permission = await Notification.requestPermission()
        this.notificationsGranted = permission === "granted"
        if (this.notificationsGranted) this.permissionTarget.hidden = true
      } catch (_error) {
        // Permission prompts are best-effort; the timer still runs.
      }
    }

    this.createRun()
    this.tickId = window.setInterval(() => this.tick(), 200)
    this.tick()
    this.syncTopbarClock()
  }

  reset() {
    this.stopTicking()
    this.resetState()
  }

  resetState() {
    this.finished = false
    this.setRemaining(this.selectedMinutes * 60 * 1000)
    this.stateTarget.textContent = "Ready when you are."
    this.startTarget.disabled = false
    this.startLabelTarget.textContent = "Start"
    this.resetTarget.hidden = true
    this.presetTargets.forEach((preset) => { preset.disabled = false })
    this.syncTopbarClock()
  }

  stopTicking() {
    if (this.tickId) {
      window.clearInterval(this.tickId)
      this.tickId = null
    }
  }

  tick() {
    const remaining = Math.max(0, this.deadline - Date.now())
    this.setRemaining(remaining)
    if (remaining <= 0 && !this.finished) this.complete()
  }

  complete() {
    this.finished = true
    this.stopTicking()
    this.stateTarget.textContent = "Time's up!"
    this.startTarget.disabled = false
    this.startLabelTarget.textContent = "Start"
    this.resetTarget.hidden = false
    this.presetTargets.forEach((preset) => { preset.disabled = false })

    this.notify()
    this.flashTitle()
    this.chime()
    this.syncTopbarClock()
  }

  createRun() {
    const formData = new FormData()
    formData.append("duration_minutes", String(this.selectedMinutes))
    fetch(this.element.dataset.sandclockCreateUrl || "/timers", {
      method: "POST",
      headers: { "X-CSRF-Token": this.csrfToken(), "Accept": "application/json" },
      body: formData
    }).catch(() => {
      // Recording a run is best-effort: the timer works fine without it.
    })
  }

  notify() {
    if (!this.notificationsSupported || !this.notificationsGranted) return
    try {
      new Notification("Sandclock", {
        body: "Time's up! Your hourglass has run out.",
        tag: "sandclock-done"
      })
    } catch (_error) {
      // Notification construction is best-effort.
    }
  }

  chime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx()
      const notes = [ 880, 1174.66, 1567.98 ]
      notes.forEach((frequency, index) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = "sine"
        osc.frequency.value = frequency
        const start = ctx.currentTime + index * 0.16
        const end = start + 0.55
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02)
        gain.gain.exponentialRampToValueAtTime(0.0001, end)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(start)
        osc.stop(end + 0.05)
      })
    } catch (_error) {
      // Chimes are best-effort; the visual finish still stands alone.
    }
  }

  flashTitle() {
    const original = document.title
    let flashes = 0
    const interval = window.setInterval(() => {
      flashes += 1
      document.title = flashes % 2 === 1 ? "⏳ Time's up!" : original
      if (flashes >= 8) {
        window.clearInterval(interval)
        document.title = original
      }
    }, 800)
  }

  csrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]')
    return meta ? meta.getAttribute("content") : ""
  }

  renderReadout() {
    const totalSeconds = Math.ceil(this.remainingMs / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    const text = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    if (this.readoutTarget.textContent !== text) this.readoutTarget.textContent = text
  }

  // The top bulb empties and the bottom bulb fills at the same rate. Each
  // pile is a layer scaled from its bulb's neck line (top) or floor line
  // (bottom), so the sand surface stays level while grains fall. When only
  // a sliver remains, the last grains "trickle" with a fine jitter so the
  // finish feels organic.
  renderSand() {
    const fraction = this.totalMs > 0 ? Math.max(0, Math.min(1, this.remainingMs / this.totalMs)) : 0
    const top = this.topSandTarget
    const bottom = this.bottomSandTarget

    top.setAttribute("transform", this.pileTransform(this.constructor.TOP_NECK_Y, fraction))
    bottom.setAttribute("transform", this.pileTransform(this.constructor.BULK_BOTTOM_Y, 1 - fraction))

    const running = (this.finished || fraction >= 1) ? 0 : 1
    this.streamTarget.style.opacity = String(running)

    if (running && fraction < 0.06) {
      const drift = Math.round((Math.random() - 0.5) * 3)
      this.streamTarget.setAttribute("transform", `translate(${drift} 0)`)
    } else {
      this.streamTarget.removeAttribute("transform")
    }
  }

  // Scale the sand layer vertically around a fixed anchor line: the neck
  // for the top bulb (sand drains toward it) and the floor for the bottom
  // bulb (sand piles up from it). Returns an SVG transform string.
  pileTransform(anchorY, fill) {
    const clamped = Math.max(0, Math.min(1, fill))
    const scale = Math.max(0.001, clamped)
    return `translate(${this.constructor.BULB_CX} ${anchorY}) scale(1 ${scale}) translate(${-this.constructor.BULB_CX} ${-anchorY})`
  }

  // Live remaining time in the top bar while a run is active, so the clock
  // follows the user even when they scroll away from the stage.
  syncTopbarClock() {
    this.stopTopbarClock()
    const label = document.querySelector("[data-sandclock-topbar-time]")
    if (!label) return
    const running = this.tickId !== null && !this.finished
    label.hidden = !running
    label.setAttribute("aria-hidden", running ? "false" : "true")
    if (!running) return

    const update = () => {
      if (!this.tickId || this.finished) return
      const remaining = Math.max(0, this.deadline - Date.now())
      const totalSeconds = Math.ceil(remaining / 1000)
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      label.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    }
    update()
    this.topbarId = window.setInterval(update, 1000)
  }

  stopTopbarClock() {
    if (this.topbarId) {
      window.clearInterval(this.topbarId)
      this.topbarId = null
    }
  }
}

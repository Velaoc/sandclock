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
    "preset", "start", "startLabel", "reset", "permission"
  ]

  static values = { presets: Array }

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
  }

  disconnect() {
    this.stopTicking()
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
    this.tickId = window.setInterval(() => this.tick(), 250)
    this.tick()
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

  // Sand animation: the top bulb empties and the bottom bulb fills at the
  // same rate. Each pile is clipped to its bulb; the stream between them is
  // visible only while the timer is running and still has sand to drop.
  renderSand() {
    const fraction = this.totalMs > 0 ? Math.max(0, Math.min(1, this.remainingMs / this.totalMs)) : 0

    const top = this.topSandTarget
    const bottom = this.bottomSandTarget

    const height = top.clientHeight
    if (height > 0) {
      const topHeight = Math.max(4, Math.round(height * fraction))
      const bottomHeight = Math.max(4, Math.round(height * (1 - fraction)))
      top.style.height = `${topHeight}px`
      bottom.style.height = `${bottomHeight}px`
    }

    const running = this.finished || fraction >= 1 ? 0 : 1
    this.streamTarget.style.opacity = String(running)
  }
}

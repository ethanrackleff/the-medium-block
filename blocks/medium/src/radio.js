import { el, button, clip, icon } from "./dom.js"

export function radio(ctx) {
  const { current: row } = ctx
  const synth = window.speechSynthesis
  const title = el("h2", "", row.title)
  const screen = el(
    "div",
    "tm-station",
    el("span", "", clip(ctx.name, 48)),
    el("b", "", "№ " + String(ctx.index + 1).padStart(2, "0")),
  )
  const scale = el("div", "tm-scale")
  scale.setAttribute("aria-hidden", "true")
  scale.style.setProperty("--station", ((ctx.index + 0.5) / ctx.rows.length) * 100 + "%")
  for (let i = 0; i <= 40; i++) scale.append(el("i", ""))
  const narration = [
    row.title,
    row.summary,
    ...row.props.filter((p) => p.value !== row.summary).map((p) => p.label + ". " + p.value),
  ].filter(Boolean)
  const transcript = el(
    "details",
    "tm-transcript",
    el("summary", "", "Transcript"),
    ...narration.map((v) => el("p", "", v)),
  )
  const caption = el("span", "tm-voice")
  caption.setAttribute("role", "status")
  const play = button("tm-play", icon("play"), toggle, "Play record")
  const transport = el("div", "tm-transport", play, caption)
  const state = { active: false, turn: 0, voice: null }
  function showPlaying(playing, message) {
    state.active = playing
    play.replaceChildren(icon(playing ? "stop" : "play"))
    play.setAttribute("aria-label", playing ? "Stop reading" : "Play record")
    play.title = play.getAttribute("aria-label")
    caption.textContent = message
  }
  function stop() {
    state.turn++
    if (state.active) {
      state.active = false
      synth.cancel()
    }
  }
  function voices() {
    if (state.active) return
    const list = synth?.getVoices?.().filter((v) => v.localService === true) ?? []
    const lang = window.navigator.language?.split("-")[0]
    state.voice = list.find((v) => v.lang?.split("-")[0] === lang) || list[0]
    play.disabled = !state.voice || !window.SpeechSynthesisUtterance
    caption.textContent = play.disabled
      ? "No local voice available. Read the transcript below."
      : state.voice.name
  }
  function toggle() {
    if (state.active) {
      stop()
      showPlaying(false, state.voice.name)
      return
    }
    if (!state.voice) return
    const turn = ++state.turn
    const text = narration.join(". ").match(/[\s\S]{1,180}(?:\s|$)|[\s\S]{1,180}/gu) || []
    let i = 0
    function failed() {
      if (turn === state.turn) showPlaying(false, "Playback unavailable. Open the transcript.")
    }
    function next() {
      if (turn !== state.turn) return
      if (i >= text.length) {
        showPlaying(false, state.voice.name)
        return
      }
      try {
        const u = new window.SpeechSynthesisUtterance(text[i++])
        u.voice = state.voice
        u.lang = state.voice.lang
        u.onend = next
        u.onerror = failed
        synth.speak(u)
      } catch {
        failed()
      }
    }
    showPlaying(true, "On air")
    next()
  }
  voices()
  synth?.addEventListener?.("voiceschanged", voices)
  ctx.onCleanup(() => {
    synth?.removeEventListener?.("voiceschanged", voices)
    stop()
  })
  const panel = el("section", "tm-radio", screen, scale, title, transport, transcript)
  if (ctx.rows.length > 1) {
    const next = ctx.rows[(ctx.index + 1) % ctx.rows.length]
    panel.append(
      button(
        "tm-upnext",
        el("span", "", el("small", "", "Up next"), clip(next.title, 72), icon("right")),
        () => ctx.select(next.id),
      ),
    )
  }
  return panel
}

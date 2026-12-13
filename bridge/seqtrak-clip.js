// Runs inside the bridge device's [js]. Applies clip edits from seqtrak-bridge.js to a clip on this device's
// track through the Live API. Written in ES5: older Max versions run [js] on an ES5 engine.
autowatch = 1
inlets = 1
outlets = 0

var edit = null
var clipPath = null

function begin(from, span, length, fromPitch, pitchSpan) {
  edit = { from: from, span: span, length: length, fromPitch: fromPitch, pitchSpan: pitchSpan, notes: [] }
}

function note(pitch, start, duration, velocity) {
  if (edit) edit.notes.push({ pitch: pitch, start_time: start, duration: duration, velocity: velocity })
}

function commit() {
  if (!edit) return
  var e = edit
  edit = null
  // A whole-pattern edit targets the slot of the selected scene; step edits go to the clip it chose.
  if (e.length > 0 || !clipPath) clipPath = slotPath() + ' clip'
  var slot = new LiveAPI(clipPath.replace(/ clip$/, ''))
  if (!slot.id || slot.id === '0') return post('seqtrak bridge: no clip slot\n')
  if (Number(slot.get('has_clip')) !== 1) slot.call('create_clip', e.length > 0 ? e.length : 4)

  var clip = new LiveAPI(clipPath)
  if (e.length > 0) {
    clip.set('loop_start', 0)
    clip.set('loop_end', e.length)
  }
  clip.call('remove_notes_extended', e.fromPitch, e.pitchSpan, e.from, e.span)
  if (e.notes.length) clip.call('add_new_notes', { notes: e.notes })
}

function slotPath() {
  var selected = new LiveAPI('live_set view selected_scene').id
  var scenes = new LiveAPI('live_set').get('scenes')
  var index = 0
  for (var i = 1; i < scenes.length; i += 2) {
    if (String(scenes[i]) === String(selected)) { index = (i - 1) / 2; break }
  }
  return 'this_device canonical_parent clip_slots ' + index
}

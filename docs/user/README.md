# seqtrak-translate

Use your SEQTRAK to control your other MIDI gear: every pad, knob, slider and track change on the SEQTRAK becomes MIDI your other devices understand.

## Getting started

1. Connect the SEQTRAK and the devices you want to control to your computer.
2. Open the seqtrak-translate app and click **Connect MIDI**. (In Chrome or Edge it works the same; allow MIDI access, including SysEx, when the browser asks.)
3. Check that **From** shows your SEQTRAK. Play a pad: its track lights up and the event appears under **Incoming**.
4. Click **Add mapping**, press **Learn**, and touch the control on the SEQTRAK you want to use.
5. Under **Then**, choose what to send (pass through, a CC, or a program change), the channel, and the output device. New mappings send nothing until you choose an output. The square at the left of a mapping blinks each time it sends.

![The Connect screen](../images/connect.png)

Mappings are saved on this computer and come back the next time you open the app.

## FAQ

**Nothing happens when I move an FX slider.**
Your SEQTRAK may have SysEx transmission turned off for the connection you're using. The slider's CC still arrives, but the SysEx parameters don't.

**My mapped notes land on the wrong track.**
SEQTRAK tracks use fixed MIDI channels: KICK is channel 1, and so on up to SAMPLER on channel 11.

**How do I make a step button play a note?**
Add a mapping, press **Learn**, and press the step button. The mapping becomes **Step button · Step N** on any track; choose a track if you want it to fire only while that track is selected. Set **Then** to **Send note**, pick a note (60 is C3) and the output. Every press sends the note, whether it turns the step on or off. Note that pressing still edits the pattern on the SEQTRAK.

**How do I get a SEQTRAK pattern into Ableton as a clip?**
In **Pattern**, pick a drum track (or leave it following the selected track) and press **Read**. The grid fills with the steps, and step buttons you press afterwards update it. Press **Export .mid** and drag the file onto a MIDI track in Ableton. Synth tracks can't be read yet.

**How do I keep an Ableton Drum Rack in step with the SEQTRAK as I edit?**
You need Live 11 or later with Max for Live (Suite). Put a Drum Rack on a MIDI track, then drag **SEQTRAK Bridge.amxd** from the `bridge` folder onto the same track, keeping it next to its two `.js` files. Set the track's **MIDI From** to **No Input**: the SEQTRAK sends every track's notes as it plays, and the track would play them all on top of the clip. Select the scene whose slot should hold the clip, then turn on **Sync to Ableton** in **Pattern**. All seven drum tracks are read into one clip, each on its own pad, and from then on every step you press and every pattern change shows up in the clip. Turn sync off to stop.

Under **Drum Rack pads**, set which pad each SEQTRAK track plays. The defaults follow the General MIDI layout of Ableton's own kits: KICK C1, SNARE D1, CLAP D#1, HAT 1 F#1 (closed hat), HAT 2 A#1 (open hat), PERC 1 A1 and PERC 2 D2. If tracks have different lengths, the clip is as long as the longest and shorter tracks repeat. If a track doesn't answer, the app names it; turn sync off and on to try again. If Ableton isn't answering, load the device and turn sync on again.

**How do I play the Drum Rack live from the SEQTRAK's pads?**
Under **Drum Rack pads**, set **Play live to** to **IAC Driver Bus 1**, and set the Drum Rack track's **MIDI From** to **IAC Driver** (Monitor **Auto** or **In**). Each drum note now plays its track's pad, at the velocity you hit it. The SEQTRAK sends its playing sequence the same way, so if you also sync the clip, stop the SEQTRAK and let Ableton play the clip, or you'll hear every hit twice. Your other mappings to the IAC Driver reach the track too.

**How do I send to Ableton (or another app on this Mac)?**
Use the IAC Driver, the virtual MIDI bus built into macOS. Open Audio MIDI Setup, choose Window → Show MIDI Studio, double-click **IAC Driver** and tick **Device is online**. Reconnect in seqtrak-translate, pick **IAC Driver Bus 1** as a mapping's output, and in Ableton's MIDI preferences turn on **Track** (for notes) and **Remote** (for MIDI-mapping CCs) for the IAC input.

**It doesn't work in Safari.**
Safari has no Web MIDI. Use the seqtrak-translate app, or Chrome or Edge.

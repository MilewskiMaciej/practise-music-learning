# 🎹 Figma Design System Specification
## Collaborative Web Synthesizer & 2-Octave Keyboard (Praca Inżynierska)

### 1. Executive Summary & Architecture
This design specification defines the visual language, spatial geometry, component hierarchy, design tokens, and user experience for a 2-octave responsive Web Audio synthesizer piano built with **HTML, React.js, Tone.js, NexusUI, Tailwind CSS, WebRTC, Django, PostgreSQL, and Figma**.

---

### 2. Physical Piano Proportions & 2-Octave Keybed Geometry
In classical piano manufacturing (Steinway, Bösendorfer), key proportions follow strict ergonomic standards. Our digital model translates these physical specifications into precise CSS / SVG vector tokens:

| Component | Classical Acoustic Metric | Digital Screen Metric | Figma Token |
| :--- | :--- | :--- | :--- |
| **White Key Width** | 23.5 mm – 24 mm | 48 px (fluid down to 36px on mobile) | `--token-white-key-w` |
| **White Key Height** | 144 mm – 150 mm | 220 px (aspect ~ 4.5:1) | `--token-white-key-h` |
| **Black Key Width** | 13.5 mm – 14 mm | 28 px (approx 58% of white key) | `--token-black-key-w` |
| **Black Key Height** | 90 mm – 95 mm | 136 px (approx 62% of white key) | `--token-black-key-h` |
| **Felt Cushion Rail** | 8 mm crimson wool | 8 px gradient felt `#dc2626` | `--token-felt-strip-h` |
| **Key Corner Radius** | 2 mm rounded bottom | `border-radius: 0 0 6px 6px` | `--token-radius-white` |

---

### 3. Component Hierarchy (Atomic Design)

```
[Atom] Keycap Badge (Shortcut 'A' / Note 'C4')
  └─ [Molecule] Piano Key (White Ivory / Ebony Black)
       └─ [Organism] 2-Octave Keybed (24 Keys + 1 High C)
            └─ [Template] Instrument Housing (Mahogany Chassis + Crimson Felt + NexusUI Deck)
                 └─ [Page] Complete Studio Workspace (WebRTC Jam Bar + Presets + Recorder + Figma Inspector)
```

---

### 4. Color Palette & States

#### 4.1 Base Surfaces
- **Obsidian Mahogany Chassis**: `#131118` to `#1e1925` (subtle vertical gradient with top specular highlight)
- **Control Panel Bed**: `#1a1622` (matte dark metal texture)
- **Acoustic Red Felt Rail**: `linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)`
- **Trough / Keybed Gap**: `#09080c` with inset shadow

#### 4.2 Key Interaction States
1. **White Key (Ivory)**:
   - *Default*: Background `#fefefe` with linear gradient to `#e2e8f0`, bottom shadow `0 6px 8px rgba(0,0,0,0.3)`.
   - *Hover*: Background `#f1f5f9`.
   - *Local Press*: Gradient `#fef08a` to `#fde047` (warm stage light glow), depression transform `translateY(3px)`, shadow collapsed.
   - *Remote Peer Press (WebRTC)*: Gradient `#a7f3d0` to `#34d399` (emerald neon), indicating another peer is pressing this key!
2. **Black Key (Ebony)**:
   - *Default*: Background `#1e293b` to `#0f172a`, bevel highlight `inset 0 1px 1px rgba(255,255,255,0.2)`.
   - *Hover*: Background `#334155`.
   - *Local Press*: Background `#eab308` with golden drop shadow, `translateY(2px)`.
   - *Remote Peer Press (WebRTC)*: Background `#10b981` with emerald neon glow.

---

### 5. WebRTC Collaborative Visual Indicators
- **Room Status Pill**: Live pulsing badge (Connected: Emerald `#10b981`, Connecting: Amber `#f59e0b`, Offline: Slate `#64748b`).
- **Peer Presence Badge**: Displays active musicians connected via WebRTC DataChannel.
- **Bi-directional Visual Feedback**: Remote keystrokes light up immediately with distinct peer coloring to prevent collision.

---

### 6. NexusUI & Tone.js Hardware Integration
- **Nexus.Oscilloscope**: Real-time 60fps audio waveform oscilloscope mapped to Tone.js master audio analyser.
- **Nexus.Spectrogram**: Real-time frequency waterfall visualizer showing overtone distribution across octaves.
- **Nexus.Dial**: 4 interactive precision potentiometers:
  1. *Master Gain* (Volume in dB / linear scale)
  2. *Reverb Wet* (Cathedral room impulse response)
  3. *Chorus Wet* (Analog bucket-brigade modulation)
  4. *Filter Cutoff* (24dB/oct low-pass ladder filter)

---

### 7. Exporting to Figma
- Tokens can be imported via **Tokens Studio for Figma** using `figma/piano-tokens.json`.
- Vectors can be dragged directly from `figma/piano-keyboard.svg`.


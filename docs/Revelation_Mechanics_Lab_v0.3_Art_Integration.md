# Revelation Mechanics Lab — v0.3 Art Integration

Status: Wave 1 and Wave 2 implemented; warehouse PNG outstanding
Purpose: improve visual fidelity to Revelation while keeping the Lab deterministic and static.

## Wave 1: Battlefield

| Destination | Original Revelation asset | Intent |
|---|---|---|
| `assets/revelation/actors/mara-idle.png` | `assets/Sprite Sets/Agents/Mara Kincaid - SWAT/poses/idle.png` | Static Host image |
| `assets/revelation/actors/knife-cultist-idle.png` | `assets/Sprite Sets/Monsters/knife cultist/poses/idle.png` | Static enemy image |
| `assets/revelation/actors/ash-hound-idle.png` | `assets/Sprite Sets/Monsters/ashHound/poses/idle.png` | Static enemy image |

The actor art is displayed at its native aspect ratio, bottom-anchored against a separate UI state overlay; it is not embedded in the rules model.

The original `assets/Backdrops/Warehouse 1.png` exists but is >2 MB and cannot currently be retrieved through the read-only binary interface exposed by the connected GitHub tool. The Lab retains a CSS-only environmental backdrop pending an authorized binary import; it **does not** pretend to ship that texture.

## Wave 2: Cards and Dice

The following original artwork is now copied into `assets/revelation/`:

| Lab asset | Source asset | Use |
|---|---|---|
| `cards/border.png` | `assets/CardArt/Border.png` | CSS `border-image` frame for Approach, Operation, Tactic and Action cards |
| `cards/parchment.jpg` | `assets/CardArt/background.jpg` | Subtle card texture beneath opaque dark text contrast overlay |
| `dice/die-alpha.png` | `assets/Dice/die_alpha.png` | Decorative die shell on each DOM-controlled die; no changes to d10 success logic |
| `icons/aggressive.png` | `assets/Icons/badge_red_claw.png` | Provisional Aggressive Approach icon |
| `icons/cautious.png` | `assets/Icons/badge_blue_bat.png` | Provisional Cautious Approach icon |
| `icons/guarded.png` | `assets/Icons/badge_grey_shield.png` | Provisional Guarded Approach icon |
| `icons/methodical.png` | `assets/Icons/badge_white_eye.png` | Provisional Methodical Approach icon |

The HTML components and pointer drag-and-drop remain authoritative for hit testing and text readability. Icons are provisional presentation assignments rather than a canonical taxonomy.


## Non-goals

No Godot scenes, VFX, animation or scene FSM. No game rules or content changes; deterministic replay and dice zones are unchanged.

## Source and permission

User explicitly approved redistribution of the curated Revelation assets into the public Lab on 2026-11-26. The source project remains private and untouched.

# Revelation Mechanics Lab — v0.3 Art Integration

Status: implementation in progress (Wave 1 committed separately from Wave 2)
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

Card art, die shell, and optional decorative emblems are copied as ordinary static assets into `assets/revelation`. The HTML components and pointer drag-and-drop remain authoritative for hit testing and text readability.

## Non-goals

No Godot scenes, VFX, animation or scene FSM. No game rules or content changes; deterministic replay and dice zones are unchanged.

## Source and permission

User explicitly approved redistribution of the curated Revelation assets into the public Lab on 2026-11-26. The source project remains private and untouched.

# MyFamilyTree

> Build, visualize, and preserve your family history — entirely in your browser. No accounts. No servers. No internet required.

MyFamilyTree is a beautiful, interactive family tree editor that runs 100% locally. Drag cards, draw connections, upload photos, and explore generations of your family — all stored safely on your own device.

---

## Features

### Rich Person Profiles
- Store **first name, last name, gender, birthday, city, and country** for each family member
- Upload a **profile photo** — automatically compressed and resized for fast performance
- Birthday supports flexible formats: year only (`1985`), month + year (`06/1985`), or full date (`06/15/1985`)
- **Age is calculated and displayed automatically** from the birthday
- Gender-coded card colors: blue for male, pink for female, purple for other

### Four Relationship Types
- **Parent → Child** — vertical elbow lines show generational hierarchy
- **Spouse** — horizontal lines with a heart symbol (♥) connecting partners
- **Sibling** — curved dashed arcs linking brothers and sisters
- **Drag-to-Connect** — drag from any card and drop on another to instantly create the right relationship

### Intuitive Drag-to-Connect
- Click the link handle on any card and drag to another
- Drop zones highlight automatically:
  - Top of card = Add as Parent
  - Bottom of card = Add as Child
  - Middle of card = Add as Spouse
- No dialogs needed — the relationship is created on drop

### Infinite Canvas Navigation
- **Pan** by clicking and dragging the background
- **Zoom** with the mouse wheel, +/− buttons, or keyboard shortcuts
- **Fit to Screen** — press `F` or click the button to auto-zoom and center your entire tree
- Touch support: one-finger pan, two-finger pinch-to-zoom
- Zoom range: 15% to 300%

### Smart Card Placement
- Cards auto-position themselves when added — no manual arrangement needed
- Collision detection prevents cards from overlapping
- Positions are remembered and restored exactly as you left them

### Edit & Delete Anything
- Hover any card to reveal **edit** and **delete** buttons
- Edit any field at any time — changes save instantly
- Delete a person removes them and all their connections cleanly
- Click the × on any connection line to remove just that relationship

### Backup & Restore
- **Export** your entire tree to a dated JSON file (`family-tree-YYYY-MM-DD.json`) with one click
- **Import** a backup file to restore or transfer your tree to any device
- Backup includes all people, relationships, positions, and photos

### Automatic Persistence
- Your tree is saved to browser `localStorage` after every single change
- Reopen the tab or browser anytime — everything is exactly as you left it
- No save button needed

### Empty State Onboarding
- A friendly illustration and "Add First Member" button greets you on a fresh start
- Disappears the moment you add your first person

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `+` / `=` | Zoom in |
| `-` | Zoom out |
| `F` | Fit tree to screen |
| `Escape` | Close open dialog |

---

## How to Use

**Getting started:**
1. Open `index.html` in any modern browser — no installation, no build step
2. Click **Add Person** or the **Add First Member** button
3. Fill in their details and click **Save**

**Building the tree:**
- Hover a card and click **+** (top for parent, bottom for child, sides for spouse/sibling)
- Or click the **link icon** on a card and drag to another to connect them visually

**Managing data:**
- Click the **pencil icon** to edit any person
- Click **Backup** to download a save file
- Click **Restore** to load a previously saved file

---

## Technology

MyFamilyTree is built with **zero dependencies** — pure HTML, CSS, and vanilla JavaScript.

| Layer | Technology |
|-------|-----------|
| UI | HTML5 + CSS3 (Grid, Flexbox, custom properties) |
| Visualization | SVG for connection lines, DOM for cards |
| Storage | Browser `localStorage` |
| Images | Canvas 2D API (resize + JPEG compression) |
| File I/O | FileReader + Blob + URL APIs |

No npm. No build tools. No frameworks. Just open the file and go.

---

## Privacy

All data stays on your device. Nothing is sent to any server. There is no account, no cloud sync, and no analytics. Your family history is yours alone.

---

## Browser Support

Works in all modern browsers: Chrome, Firefox, Safari, and Edge.

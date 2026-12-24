# Tinselby: design direction

Tinselby is a tiny pixel-art town where friends exchange gifts. The app is the
town. Secret Santa runs out of the **Post Office**, White Elephant runs out of
the **Trading Post**, and everyone who joins an exchange becomes a small
villager standing in that room.

## 1. References

Each of these was opened live at 1280×800. Fonts and colours were read from the
running page, not from a README.

| Reference | What makes it appealing | Palette | Type | Interaction | What we take |
| --- | --- | --- | --- | --- | --- |
| [A Short Hike](https://ashorthike.com/) | The whole page is one illustrated place with one small character. Almost no copy. | Butter sky into sage and forest greens | Hand-lettered logo, Kreon | Scroll through the scene | Landing page is a *place*. Layered hill silhouettes. One colour family per time of day. |
| [Stardew Valley](https://www.stardewvalley.net/) | Pixel sky and hills with real depth, and a title that belongs to the world | Midnight to teal gradient, warm wood | Custom wood logo, Nunito body | Drifting parallax and twinkle | Gradient dusk sky on a strict pixel grid, warm light against cold air |
| [Habitica](https://habitica.com/) | Proves crisp pixel sprites sit comfortably beside a rounded sans and flat modern UI | Purples, white | Varela Round, Roboto | Avatars represent real people | Everyone picks a villager. Sprites at whole-number scale next to clean text. |
| [Unpacking](https://www.unpackinggame.com/) | Layout made of physical things: torn paper, tape, sticky notes | Kraft brown, mauve, yellow | Rubik | Boxes you want to open | Paper objects carry content: notes, tags, invitations, a wrapped box |
| [Poolsuite](https://poolsuite.net/) | Total commitment to one retro interface: single ink outline, bitmap type, little dock | Pink, cream, black ink | Pixolde, ChiKareGo2 | Windows, dock, tactile buttons | One ink outline everywhere, title-bar windows, buttons that physically press |
| [NES.css](https://nostalgic-css.github.io/NES.css/) (GitHub Pages) | Clever stepped corners made of plain box-shadows | Pure primaries on white | Press Start 2P for everything | Hard pressed states | Stepped corners. Also a warning: pixel type for *all* text is tiring. |
| [Tobi's little page](https://teletobe.github.io/pixelpage/) (GitHub Pages) | Friendly cards, each section owning one tint | Off-white with four tints | Press Start 2P, Courier | "Press start" cards | Each game mode owns a colour and a place |

## 2. Visual direction

**Dusk in a small snowy town.** Cold blue-violet air outside, butter-coloured
light in the windows. Interfaces are paper objects lying in that world, so
content always sits on warm paper and the world around it stays dark and quiet.

Three places, three moods:

| Place | Used for | Wall | Accent | Keeper |
| --- | --- | --- | --- | --- |
| Town square | Landing, joining, creating | Dusk sky and snow | Butter | The villagers |
| Post Office | Secret Santa | Evergreen panelling | Cranberry wax | Postmaster penguin |
| Trading Post | White Elephant | Midnight planks | Butter lamplight | Elephant shopkeeper |

No photographs, no gradients pretending to be 3D, no emoji as icons. Every
picture in the app is drawn in code from a character grid (`src/pixel`).

## 3. Colour

The brief's palette, extended into ramps so the pixel art has shadows and
highlights to work with.

| Family | Dark to light |
| --- | --- |
| Ink | `#26303D` |
| Night | `#1B2635` `#263547` **`#34475C`** `#5A708A` `#9DB1C6` `#D9E4EC` |
| Pine | `#152B25` `#1C3A30` **`#244C3C`** `#3F6E56` **`#9EBA9A`** `#D3E0CC` |
| Berry | `#6B2C37` `#94434D` **`#B85C62`** `#DB9A94` `#F2D5CC` |
| Butter | `#8A6128` `#C79A4B` **`#EACB83`** `#F6E3B0` |
| Bark | `#3F2D27` **`#765747`** `#A5826A` `#CDB08F` |
| Paper | `#D9C6A5` `#E9DBC0` **`#F5EBD8`** `#FCF7EC` |
| Snow | `#B9CAD6` `#DCE7EB` `#F2F6F5` |

Rules: ink on paper for reading. Berry is for the one action that matters on a
screen. Butter means "light": countdowns, highlights, your turn. Nothing relies
on colour alone; locked, stolen and chosen states also carry an icon and words.

## 4. Typography

Chosen from a side-by-side render of twelve candidates.

| Role | Face | Why |
| --- | --- | --- |
| Wordmark | Jacquard 24 | Pixel blackletter, like a carol sheet on a handheld console. Wordmark only. |
| Headings, buttons, codes, clock | Jersey 15 | The clearest pixel face at small sizes. Pixelify Sans was rejected because its 2 reads as an 8, which breaks join codes. |
| Body | Rubik | Squared-off curves that agree with a pixel grid |
| Notes and wishlists | Patrick Hand | Handwriting that stays readable on a phone |

Body text is never set in a pixel face. Minimum 16px for inputs (prevents iOS
zoom) and 14px for anything meant to be read.

## 5. Components

- **Panel**: paper with a one-step pixel corner, ink outline, soft shadow below.
- **Window**: a panel with a coloured title bar, for tools and dialogues.
- **Button**: sits on a 4px ledge and drops onto it when pressed.
- **Tag**: gift-tag label with a punched hole, for categories and statuses.
- **Note**: ruled paper in handwriting, for wishlists.
- **Dialogue box**: notifications spoken by a villager, bottom of the screen.
- **Town clock**: seven-segment-style countdown in a wooden frame.

One art pixel is 2, 3 or 4 screen pixels. Fractions are never used.

## 6. Motion

**Sprites step, paper glides.** Pixel art animates in hard frames at about 8fps.
Interface pieces move smoothly for 150 to 300ms with a small settle at the end.

- One living thing per view: the scene. Everything else moves only when touched.
- One big moment: opening your present. It gets about two seconds.
- `prefers-reduced-motion` freezes scenes on a finished frame and swaps the
  reveal for a simple fade. There is also a snow switch in the header.
- Icicles hang from the header, the room banner and the tab bar. The pointer becomes a
  torch near them; warmth makes them drip, fall and shatter, and they grow back. With
  reduced motion they simply hang there. The snow switch clears them.
- Scenes stop drawing when off-screen or in a background tab.

## 7. Pages

| Route | Place | Purpose |
| --- | --- | --- |
| `#/` | Town square | Choose a game, enter a code, see the clock and your exchanges |
| `#/new` | Town square | Fill in an invitation |
| `#/join/CODE` | Doorstep | Read the invitation, pick a villager, write a wishlist |
| `#/x/ID` | Post Office or Trading Post | The exchange itself, plus the host's desk |
| `#/return/KEY` | Doorstep | Get back in from another device |

Primary flows, designed for a phone first:

1. **Friend taps a link in a chat**: invitation → name and villager → wishlist → in the room.
2. **Host starts an exchange**: choose a game → fill the card → share the code → draw or deal → reveal.
3. **Reveal night**: wrapped present → tap → ribbon, lid, card → recipient and their wishlist.
4. **Party night**: whose turn → pick a parcel or steal one → it travels to its new owner → next turn.

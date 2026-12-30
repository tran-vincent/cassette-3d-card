# Cassette 3D Card

A clear 3D cassette tape for your Home Assistant dashboard that plays along with **any media player**. The reels turn with the song, the tape winds from one side to the other as it plays, and the handwritten label shows the artist and title. Drag the cassette to turn it around.

Around it sit Spotify-style controls: a progress bar, shuffle and repeat, volume, synced lyrics, an up-next queue, a Connect panel to switch speakers, and full screen.

![The cassette on a desktop dashboard](docs/images/hero.jpg)

| Lyrics | Connect | Phone | Queue on a phone |
| --- | --- | --- | --- |
| ![Lyrics view](docs/images/lyrics.jpg) | ![Connect panel](docs/images/connect.jpg) | ![Phone layout](docs/images/phone.jpg) | ![Queue sheet on a phone](docs/images/phone-queue.jpg) |

| Tape Recorder theme | Full-screen lyrics on a phone |
| --- | --- |
| ![Tape Recorder theme on a phone](docs/images/tape-recorder.jpg) | ![Full-screen lyrics on a phone](docs/images/phone-lyrics.jpg) |

| Turntable theme (black) | Turntable theme (silver) on a phone held sideways |
| --- | --- |
| ![Turntable theme on a desktop dashboard](docs/images/turntable.jpg) | ![Silver turntable on a phone held sideways](docs/images/turntable-phone.jpg) |

## Features

- **Works with any `media_player`**: Google Cast, Sonos, Music Assistant, Spotify, DLNA, Squeezebox and more. Every button only shows where your player supports it.
- **The tape follows the song**: the tape position matches the track position, and a seek or a new song winds it there.
- **Label from the song**: artist on a small line, title below, in handwriting.
- **Background from the cover art**: the glow behind the cassette takes the album cover's colour.
- **Synced lyrics** from [LRCLIB](https://lrclib.net): one line under the cassette, or the full lyrics with the current line highlighted. Tap a line to jump there. On a phone the lyrics show one line at a time, and the expand button opens them full screen in the cover's colour.
- **Jump back in**: the last song played here, ready to carry on from where it stopped (on the home screen, or the play button of an empty player).
- **This Browser** ([Browser Mod](https://github.com/thomasloven/hass-browser_mod)): Connect lists the browser you're using first, so Music Assistant can play right there. It's the default for starting music.
- **Like** (Music Assistant): a heart next to the song saves it to your Music Assistant favourites.
- **Queue**: Now playing and, for Music Assistant players, the songs coming up next. A *Recently played* tab remembers songs played in this browser.
- **Connect**: pick which player the card shows, or Automatic to follow whatever plays. While Music Assistant plays, picking a speaker moves the music there.
- **Full screen**: the browser's own full screen, or on iPhone, hides Home Assistant's header.
- **Phone layout**, Spotify style: big controls, a queue sheet with the songs as little cassettes, a Connect sheet with the volume, and lyrics one line at a time under a small cassette, with a full-screen lyrics view in the cover's colour. Scroll up under the player for a lyrics card, the next songs in the queue and the device it's playing on. A **Tape Recorder theme** (from the ⋯ menu) turns the phone into a cassette deck with VU meters, a tape counter and piano keys. Held sideways, the cassette sits on the left and the controls on the right.
- **Turntable theme** (⋯ menu on a phone or computer): a black, silver or oak record player replaces the cassette. The record spins, the tonearm follows the song (drag it to jump), START·STOP plays and pauses, the VOL fader sets the volume, and the song is handwritten on the label.
- **CD Player theme**: a top-loading CD player with the song on the disc. The cover fills the disc window when a song starts, and a little display shows the album track number. Five finishes.
- **8-Bit theme**: the Default layout as flat pixel art, in every layout. The cover is redrawn as big dithered pixels in one of five finishes (Game Boy, Pocket, Amber, Ice or Colour), with pixel buttons, a segmented progress bar and the Tiny5 pixel font.
- **Home screen** (Music Assistant): filters for playlists, albums, artists, podcasts and radio, search, full shelves to browse, album and playlist previews with Play next / Add to queue, and pins for your favourites.
- **Album sleeve**: click the cover on a computer for the album, year and track list (on a phone it's a card under the player).
- **Artist bio**: a short biography and photo from Wikipedia, under the phone player or behind the info button on a computer.
- **Lock screen and media keys**: the song shows in your browser's media controls, and play / pause / next work from there.
- **Visual editor** with a media player picker. No YAML needed.

## Install

### HACS (Home Assistant Community Store)

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/tran-vincent/cassette-3d-card` with type **Dashboard**.
3. Find **Cassette 3D Card**, download it, and reload your browser.

### Manual

1. Download the latest release and copy everything in `dist/` (with the `fonts` and `themes` folders) to `/config/www/cassette-3d-card/`.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/cassette-3d-card/cassette-3d-card.js?v=1` as a **JavaScript module**.
3. Reload your browser. After an update, raise the `?v=` number so browsers pick up the new file.

## Use

Add the card from the card picker (search for *Cassette*), or in YAML:

```yaml
type: custom:cassette-3d-card
entity: media_player.living_room
```

Leave out `entity` and the card follows whichever player is playing. It sticks with that player while it plays, and falls back to the first player that is on.

The card looks best in a **panel view** (one card filling the page), where it also offers full screen.

### Options

All options are optional and can be set in the visual editor.

| Option | Default | What it does |
| --- | --- | --- |
| `entity` | the player that is playing | The media player to show and control |
| `controls` | `auto` | `auto` fades the controls while music plays, `tap` shows them on a tap, `always` or `off` |
| `extra_buttons` | `true` | Lyrics, queue, Connect, volume and full screen buttons |
| `lyrics` | `true` | Look up lyrics on lrclib.net (`false` turns lyrics off and makes no requests) |
| `color_from_art` | `true` | Background colour from the cover art |
| `label_from_track` | `true` | Label shows the song; `false` keeps `label_a` / `label_b` |
| `label_a`, `label_b` | `Your mixtape (Side A/B)` | Label text when nothing plays |
| `page_fullscreen` | `true` | On iPhone, full screen hides Home Assistant's header |
| `phone_layout` | `true` | Spotify-style layout on a phone held upright; `false` keeps the simpler one |
| `home` | `true` | Phones and computers: a home screen with your Music Assistant playlists, albums and recent songs when nothing is playing (needs Music Assistant) |
| `theme` | `default` | `default` shows a big cover above the controls, Spotify style; `cassette` the clear 3D cassette; `tape_recorder` turns phones into a cassette deck (VU meters, tape counter, piano keys); `turntable` shows a record player, `cd_player` a CD player and `eight_bit` the Default layout as pixel art, in every layout. Each browser can also switch it in the ⋯ menu |
| `turntable_finish` | `black` | `silver` or `oak` |
| `cd_finish` | `clear` | `black`, `white`, `neon_yellow` or `neo_blue` |
| `px_finish` | `gameboy` | 8-Bit theme finish: `pocket`, `amber`, `ice` or `color` |
| `artist_bio` | `true` | Short artist biographies from Wikipedia (`false` turns them off and makes no requests) |
| `liked_songs` | `true` | A **Liked Songs** tile first on the home screen. It plays Music Assistant's *All favorited tracks* playlist, which collects the songs you favourite with ⊕ (`liked_songs_uri` picks another playlist) |
| `browse_all` | `true` | A **Browse all** page, like Spotify's: colourful tiles for your library (Liked Songs, Recents, Playlists, Albums, Artists, Podcasts, Radio) and for genres and moods. Open it with the drawer button at the right end of the search box on a computer, or the **Search** tab on a phone. A genre tile searches Music Assistant (your library and streaming services) for matching playlists and albums, and the page's search box searches for artists, playlists, albums and songs. (Spotify's own categories aren't available through Home Assistant.) |
| `browse_categories` | Spotify-like genres | Replaces the genre and mood tiles: a list of words (`- Jazz`), or `- { name: City Pop, query: city pop, color: "#e8115b" }` to search for something other than the tile's name or pick its colour |
| `source` | `auto` | `auto`, `entity`, or `always` (the tape always spins, no player) |
| `height` | `460px` | Card height outside panel views |
| `connect_include` | none | Players to always list in Connect |
| `connect_exclude` | none | Players to never list in Connect |

### Themes

Pick a theme in the ⋯ menu (on a computer, the ⋯ button shows top right with the controls), or set `theme` in the card. A theme picked in the menu is remembered in that browser and wins over the card's option; choose *Use card theme* in the ⋯ menu to go back to it.

| Theme | Where | What you get |
| --- | --- | --- |
| Default (`default`) | Everywhere | A big cover above the controls, Spotify style |
| Cassette (`cassette`) | Everywhere | The clear 3D cassette |
| Tape Recorder (`tape_recorder`) | Phones | A cassette deck with VU meters, a tape counter and piano keys |
| Turntable (`turntable`) | Everywhere | A record player in place of the cassette |
| CD Player (`cd_player`) | Everywhere | A top-loading CD player in place of the cassette |
| 8-Bit (`eight_bit`) | Everywhere | The Default layout as flat pixel art |

#### Default

The song's cover, large, where the cassette would be: on top on a phone held upright, on the left when held sideways, and above the controls on a computer. On a computer it's sized and placed like Spotify's full-screen view, with the song title at the top left (it shows with the controls). The small cover next to the song is left out, since the big one already shows it.

- On a phone, **swipe right to left** on the cover for the next song (left to right for the previous one).
- **Tap or click** the cover to see it full screen, with nothing else on the screen. ✕ (top left) or Esc closes it; on a phone, a swipe down does too.
- Full screen on a phone, **pinch outward** with two fingers to zoom in, and move your fingers around to look at other parts of the cover while they stay on the screen. Let go and it springs back, as in Spotify.
- Full screen on a computer, **click** to zoom in where you clicked (click again to zoom out) or use the scroll wheel; while zoomed, the cover follows your mouse, so pointing at a corner shows that corner.

Cards that set `theme: default` from before this version now get this theme; use `theme: cassette` to keep the 3D cassette.

#### Turntable

The record player sits where the cassette would: on top on a phone held upright, on the left when held sideways, and above the controls on a computer, slightly tilted.

- **The record** spins up to speed when music plays and slows to a stop when you pause. The song and artist are handwritten on its paper label.
- **The tonearm** follows the song from the outer groove to the inner one. It lifts when you pause and goes back to its rest when nothing is playing. Drag its head to move through the song; a bubble shows the time you'll land on.
- **A new song** lights the strobe dots on the platter: the arm lifts, the record slides out and comes back with the new label, and the needle drops again.
- **START · STOP** plays and pauses. With nothing playing, it picks up your last song where it stopped.
- **SPEAKER** opens Connect to choose where the music plays. Its light is on while a song is loaded.
- **VOL** sets the volume (dimmed on players that can't change it, and on iPhone and iPad).
- **33 / 45** only change how fast the record looks; the music is unchanged.
- On a computer, a click on the record also plays and pauses.
- **Finish**: black, silver or oak. With the turntable showing, tap *Turntable* again in the ⋯ menu to switch, or set `turntable_finish`.

All the usual parts keep working with it: lyrics, queue, Connect, the heart, the home screen and Jump back in. With *Reduce motion* turned on in your device settings, the record stays still and the arm moves without animation.

```yaml
type: custom:cassette-3d-card
entity: media_player.living_room
theme: turntable
turntable_finish: silver
```

#### CD Player

- **The disc** carries the song and artist and spins while music plays. When a new song starts, its cover fills the disc window for a few seconds; tap the disc to show or hide the cover.
- **The display** shows the album track number (`NO` with no disc, `--` when the player doesn't say).
- On a phone, **swipe left** on the disc for the next song.
- **Finish**: clear, black, white, neon yellow or neon blue. With the CD player showing, tap *CD Player* again in the ⋯ menu to switch, or set `cd_finish`.

```yaml
type: custom:cassette-3d-card
theme: cd_player
cd_finish: neo_blue
```

#### 8-Bit

The Default layout (cover on top, controls below; the same swipe, tap-to-enlarge and zoom) drawn as pixel art, on phones and computers.

- **The cover** is redrawn as a 48 × 48 grid of big pixels in the finish's four shades, with the levels stretched to the picture and a little ordered dither, so every song gets its own pixel portrait. The full-screen view shows the same pixel cover.
- **The screen**: scanlines, square corners, hard shadows, the Tiny5 pixel font, pixel play / pause / previous / next, a segmented progress bar and a block-knob volume bar. The queue and Connect sheets, the cards under the player on a phone, the ⋯ menu and the Library panel take the finish's colours too. The home screen, full-screen lyrics view and album sleeve keep the normal look.
- **Finish**: Game Boy (green), Pocket (grey), Amber, Ice, or Colour (the cover keeps its own colours at four levels per channel). With 8-Bit showing, tap *8-Bit* again in the ⋯ menu to switch, or set `px_finish`.
- A cover from another website that doesn't allow its pixels to be read shows as it is. Covers from Home Assistant, Music Assistant and most streaming services work.

```yaml
type: custom:cassette-3d-card
theme: eight_bit
px_finish: amber
```

### Connect and Music Assistant

Connect does two jobs: it chooses **which player the card shows and controls**, and, while Music Assistant is playing, it **moves the music** to another speaker.

#### What's in the list

- **This Browser** (with [Browser Mod](https://github.com/thomasloven/hass-browser_mod)): the computer or phone you're using, at the top. Music Assistant plays to it through its own player for that browser; the card finds that player by name, or by Music Assistant's stream link when the names differ.
- **Your speakers**: every media player that's available, not hidden, and can play music. New ones appear by themselves. When a speaker has two players (say Google Cast and Music Assistant), it's listed once.
- **Automatic**: shown at the bottom once you've picked something. Tap it to forget your pick.
- **Left out**: other browsers and phones (their Browser Mod and Music Assistant players), TV remotes (Apple TV, Android TV, Fire TV, Roku, Samsung, LG, Sony), and duplicates ending in `_2`, `_3` …. Use `connect_include` to bring one back, or `connect_exclude` to hide one.

#### What happens when you pick a device

| What's playing | What the tap does |
| --- | --- |
| A Music Assistant queue | The music **moves** to that speaker and carries on where it was (`music_assistant.transfer_queue`). The card follows it. |
| Anything else (Spotify Connect, AirPlay, a TV, nothing) | The card **switches** to show and control that player. Nothing moves. |

Your pick is saved in that browser and stays until you pick something else or tap **Automatic**. The card sticks to it even when other speakers start playing. If the device goes offline, the card falls back to Automatic until it's back.

#### Automatic

With nothing picked (and no `entity` set on the card), the card decides by itself:

1. It shows the speaker that **started playing most recently**, and stays with it while it keeps playing. Another speaker starting doesn't make it jump.
2. When that speaker pauses or stops, it moves to whichever other speaker is playing (again, the one that started most recently).
3. With nothing playing, it shows the speaker paused most recently with a song on it, else This Browser.

Other browsers and phones are never picked automatically.

#### What can override your choice for a while

- **Starting music from the home screen or Jump back in** shows that speaker while it plays or is paused. About 4 seconds after it stops (not just the gap between songs), the card goes back to your pick or Automatic.
- **`entity` on the card** always wins over Automatic; tapping Automatic then goes back to that player.

**Spotify**: play from the Spotify app to a speaker (with Music Assistant's Spotify Connect plugin, your Music Assistant speakers show up in Spotify's device list). The card follows it like any player; to move the music, use Spotify's device list, and what plays next stays in the Spotify app.

The queue shows what Music Assistant plays next, using `music_assistant.get_queue`. Tap a song to jump to it (`music_assistant.play_queue_item`). With the [mass_queue](https://github.com/droans/mass_queue) integration, each song also gets *Move to next* and *Remove*. *Clear all* empties the queue and stops the music. Other players don't share their queue, so you see the current song only.

## Privacy

The card talks to your Home Assistant and to two outside sites:

- [lrclib.net](https://lrclib.net), for lyrics: the song title, artist, album and length. Set `lyrics: false` to turn that off.
- [Wikipedia](https://en.wikipedia.org), for artist biographies: the artist's name only, with no cookies and no referrer. Set `artist_bio: false` to turn that off.

Everything the card remembers (theme, pins, recently played, the last song) stays in your browser.

## Build from source

`dist/` holds the built files that Home Assistant loads: the card and three.js, both minified, plus `.gz` copies that Home Assistant sends to browsers that accept gzip. three.js is trimmed to the parts the card uses. Don't edit `dist/` by hand.

To change the card, edit `src/cassette-3d-card.js` (the readable, commented source), then with [Node.js](https://nodejs.org) installed:

```sh
npm install      # once: esbuild and three.js r149
npm run build    # rebuilds everything in dist/
```

Commit `src/` and `dist/` together. The build script is `tools/build.mjs`; its notes at the top explain each step.

## Credits

- The 3D cassette is a port of the pen **"Clear cassette tape in 3D"** by [Lucy Bichakhchyan](https://bichakhchyan.com/), used with credit. The scene code is hers, adapted to run inside a Home Assistant card.
- [three.js](https://threejs.org) r149 (trimmed to the parts the card uses), MIT licence: `dist/LICENSE-three.txt`.
- [Reenie Beanie](https://fonts.google.com/specimen/Reenie+Beanie), [Geist](https://vercel.com/font) and [Tiny5](https://github.com/Gissio/font_tiny5), SIL Open Font License: `dist/fonts/`.
- Lyrics from [LRCLIB](https://lrclib.net). Artist biographies and photos from [Wikipedia](https://en.wikipedia.org) (CC BY-SA; each one links to its page).
- Controls and layout inspired by Spotify. No Spotify fonts or artwork are used; the small Spotify / Qobuz badges on home-screen covers only say where an album comes from.

## Licence

The card's code is MIT licensed. See [LICENSE](LICENSE). Bundled third-party files keep their own licences, listed above.

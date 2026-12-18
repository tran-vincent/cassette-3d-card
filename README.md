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
- **Connect**: pick which player the card shows. While Music Assistant plays, picking a speaker moves the music there.
- **Full screen**: the browser's own full screen, or on iPhone, hides Home Assistant's header.
- **Phone layout**, Spotify style: big controls, a queue sheet with the songs as little cassettes, a Connect sheet with the volume, and lyrics one line at a time under a small cassette, with a full-screen lyrics view in the cover's colour. Scroll up under the player for a lyrics card, the next songs in the queue and the device it's playing on. A **Tape Recorder theme** (from the ⋯ menu) turns the phone into a cassette deck with VU meters, a tape counter and piano keys. Held sideways, the cassette sits on the left and the controls on the right.
- **Turntable theme** (⋯ menu on a phone or computer): a black or silver record player replaces the cassette. The record spins, the tonearm follows the song (drag it to jump), START·STOP plays and pauses, the VOL fader sets the volume, and the song is handwritten on the label.
- **Visual editor** with a media player picker. No YAML needed.

## Install

### HACS (Home Assistant Community Store)

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/tran-vincent/cassette-3d-card` with type **Dashboard**.
3. Find **Cassette 3D Card**, download it, and reload your browser.

### Manual

1. Download the latest release and copy everything in `dist/` (with the `fonts` folder) to `/config/www/cassette-3d-card/`.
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
| `theme` | `default` | `tape_recorder` turns phones into a cassette deck (VU meters, tape counter, piano keys); `turntable` shows a record player in every layout. Each browser can also switch it in the ⋯ menu |
| `turntable_finish` | `black` | `silver` for a brushed-silver turntable |
| `source` | `auto` | `auto`, `entity`, or `always` (the tape always spins, no player) |
| `height` | `460px` | Card height outside panel views |
| `connect_include` | none | Players to always list in Connect |
| `connect_exclude` | none | Players to never list in Connect |

### Themes

Pick a theme in the ⋯ menu (on a computer, the ⋯ button shows top right with the controls), or set `theme` in the card. A theme picked in the menu is remembered in that browser and wins over the card's option.

| Theme | Where | What you get |
| --- | --- | --- |
| Cassette (`default`) | Everywhere | The clear 3D cassette |
| Tape Recorder (`tape_recorder`) | Phones | A cassette deck with VU meters, a tape counter and piano keys |
| Turntable (`turntable`) | Everywhere | A record player in place of the cassette |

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
- **Finish**: black or silver. Choose *Silver finish* in the ⋯ menu, or set `turntable_finish: silver`.

All the usual parts keep working with it: lyrics, queue, Connect, the heart, the home screen and Jump back in. With *Reduce motion* turned on in your device settings, the record stays still and the arm moves without animation.

```yaml
type: custom:cassette-3d-card
entity: media_player.living_room
theme: turntable
turntable_finish: silver
```

### Connect and Music Assistant

Connect lists your media players. New ones appear by themselves. It skips players that are unavailable, hidden, duplicates ending in `_2`, or TV and browser remotes that can't play music.

- **Music Assistant playing**: pick a speaker and the music moves there and keeps playing. This uses Home Assistant's `music_assistant.transfer_queue` action. A Cast or DLNA speaker works too, as long as Music Assistant has its own player for it.
- **Anything else**: picking a player switches which one the card shows and controls. Your choice is remembered in that browser.

**Spotify**: play from the Spotify app to a speaker (with Music Assistant's Spotify Connect plugin, your Music Assistant speakers show up in Spotify's device list). The card follows it like any player; to move the music, use Spotify's device list, and what plays next stays in the Spotify app.

The queue shows what Music Assistant plays next, using `music_assistant.get_queue`. Other players don't share their queue, so you see the current song only. Home Assistant can't jump to a song in a queue, so queue rows can't be tapped.

## Privacy

The card talks to your Home Assistant and, for lyrics, to [lrclib.net](https://lrclib.net). It sends the song title, artist, album and length, nothing else. Set `lyrics: false` to turn that off.

## Credits

- The 3D cassette is a port of the pen **"Clear cassette tape in 3D"** by [Lucy Bichakhchyan](https://bichakhchyan.com/), used with credit. The scene code is hers, adapted to run inside a Home Assistant card.
- [three.js](https://threejs.org) r149, MIT licence: `dist/LICENSE-three.txt`.
- [Reenie Beanie](https://fonts.google.com/specimen/Reenie+Beanie), [Geist](https://vercel.com/font) and [Tiny5](https://github.com/Gissio/font_tiny5), SIL Open Font License: `dist/fonts/`.
- Lyrics from [LRCLIB](https://lrclib.net).
- Controls and layout inspired by Spotify. No Spotify assets or fonts are used.

## Licence

The card's code is MIT licensed. See [LICENSE](LICENSE). Bundled third-party files keep their own licences, listed above.

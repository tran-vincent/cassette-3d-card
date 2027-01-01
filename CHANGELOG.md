# Changelog

## Unreleased

- Tube Amp: the blue meter glass is a softer blue, matched to a real McIntosh MA9500 (upright, sideways and computer pictures).
- Fixes: the iPhone lock screen now shows the song's elapsed time and progress bar, and keeps them right after you seek in the card.
- Tube Amp and Jukebox pictures now load only when that theme is shown. Before, every card downloaded them (about 719 KiB) even on another theme.
- Fixes: Automatic no longer moves to another speaker while the one you follow is buffering between songs (a buffering speaker now counts as active). Holding the CD disc keeps the card on that speaker, and letting go only scrubs and resumes the speaker and song you held. A Play or Pause pressed while the speaker is still answering the last one is no longer lost (deck keys, media keys, the lock-screen controls). The Tape Recorder's Stop pauses a buffering speaker properly and rewinds only once it has paused. The Jukebox's play / pause button shows Pause while a song buffers, matching what a tap does.
- Tube Amp on computers: the wide amp fills the card, with the same working parts as on a sideways phone.
- Tube Amp: tap the song title for one-line lyrics in the same green, each line fading in as the last fades out (upright and sideways; remembered). Songs without synced lyrics show a short note, then the title.
- Tube Amp (upright): a dot-matrix display under the knobs shows the speaker, the volume (MUTE when muted) and where the music comes from with its file type (e.g. QOBUZ · FLAC); it shows a big VOLUME readout while you turn the knob, and a tap opens Connect.
- Theme pictures now live in a `themes` folder (`themes/jukebox/`, `themes/tube-amp/`). When updating, copy the new `themes` folder too.
- New Tube Amp theme (theme: tube_amp, upright phones). A tube amplifier with the song in glowing green, blue power meters whose needles swing with the music, glowing tubes, a progress line, and a volume knob you drag to change the speaker's volume. Mute mutes, Power plays / pauses, Speakers opens Connect, the selector knob opens the queue and Phones opens the lyrics. Works upright and sideways (a wide amp with the meters either side of the song), and on computers.
- New Jukebox theme (theme: jukebox). On an upright phone it is a full jukebox cabinet with a spinning record, title card, swaying VU needles, lit keypad, progress needle and working buttons. Sideways on a phone it is a wide cabinet with the song on the top banner, a selection wall showing the song and the next seven in the queue, the cover in the side card, and the same working parts. Jukebox is for phones only; on a computer it isn't offered and the card uses Default instead.
- Home screen: "Your week in music" shows the time listened in the last 7 days and your top artists and songs, from Home Assistant's history of the Music Assistant players (listening_stats: false hides it).
- Ambient lights: set ambient_lights to some lights and turn on ⋯ → Ambient lights; they take the cover's colour with each song and go back to how they were when you turn it off.
- CD Player: the track number counts up after the disc is read. Turntable: a little dust on the record.
- From December 24 to 26, soft snow drifts over the Now Playing screen. Set seasonal: false to turn it off.
- Turntable on a phone (upright or sideways): swipe the record left for the next song or right for the previous one, like the CD Player's disc.
- Phone full screen (upright): the controls fade after 4 seconds in every theme and come back with a tap; while they are hidden the lyrics show over the bottom of the screen, like the Lyrics card but with no background. The small cover stays next to the song.
- Phone Queue sheet theme covers: in the Turntable theme songs show as record sleeves with the record peeking out, in the CD Player theme as clear jewel cases. In the Now playing card the record (or a disc printed with the cover) slides out and spins while music plays. The sideways Queue sheet uses the same covers, cassettes included.
- Phone Connect sheet: swipe up on its header to expand it to full height (swipe down to shrink, then close). Neither sheet shows a scroll bar.
- Default, Turntable and CD Player themes: the phone Queue sheet shows square covers instead of little cassettes, and anything without a cover (songs, tiles, albums, playlists) shows a plain grey square.
- Phone held sideways in full screen: the top bar (down arrow, album name, ⋯) hides by itself; tap the screen to show it for a few seconds.
- Phone full screen (upright and sideways): swipe down to exit full screen.
- Phone held sideways in full screen: a down arrow at the top left (in line with the ⋯ at the top right) exits full screen.
- The sticker on the cover shows the file type (MP3, FLAC, M4A, OGG …) for more songs, reading it from Music Assistant's stream and library details.
- Phone held sideways: in the Queue sheet, the playing song's title and artist slide back and forth when too long.
- Phone full screen: the album title stays at the top while the controls are showing. The + (favourite) button no longer flickers when you skip a song.
- Phone home screen: the bottom menu stays visible and usable while the Queue or Connect sheet is open.
- Phone Connect sheet: same width, bottom gap, rounded corners and glass as the Queue sheet.
- Phone Connect sheet: a song line too long for the current device card slides back and forth, and it updates when the song changes.
- Phone Queue sheet: sized like Spotify's (narrower side and bottom gaps, rounder corners, a greyer glass), with a Queue title in sentence case, Clear all as a pill, and smaller text, rows and mini player, all scaled with the card.
- Phone Connect sheet: text, icons and spacing sized to match Spotify's sheet (scaled with the card), and no close button.
- Phone Connect sheet redesigned like Spotify's: Connect title alone at the top, the current device as a large grey card (big name, green live bars with the song, a big green device icon), then the other devices as plain rows. Drag the handle down to close it.
- Phone held sideways: lyrics open as a Spotify-style card the size of the Queue sheet (the cover's colour, a Lyrics title and an ✕ to close it), with the line just sung at the top; the header keeps the album's title.
- Phone full screen: the lyrics card scrolls the same way, with the line just sung at the top and the current line under it, never cut in half.
- Phone top bar (after scrolling down): the mini player shows the song title over the artists (joined with commas), like Spotify, without the speaker line.
- Phone lyrics card (under the player): like Spotify, the line just sung sits at the top with the current line below it, and no line is cut in half at the top of the card any more.
- **Browse all** page (`browse_all`, on by default), like Spotify's: colourful tiles for your library and for genres and moods (`browse_categories` to choose your own). Opens from the drawer button in the desktop search box or the phone's Search tab. Genre tiles and the page's search box search Music Assistant, streaming services included.
- Home screen: a **Recents** shelf (with Show all) below Made For You / Pins; on computers the recent tiles at the top are two rows of four, and the search box sits centred in the greeting's row with a white highlight on the selected filter.
- CD Player theme: drag the disc left or right for the next or previous song (it stays inside the window), press and hold to pause, turn it while holding to scrub.
- New **Default** theme (`theme: default`, ⋯ → Theme → Default): a big cover above the controls, Spotify style, on phones (upright and sideways) and computers, with a soft shadow. Swipe the cover right to left for the next song on a phone (left to right for the previous one). Tap or click it to see the cover full screen; pinch with two fingers and move them around to look closer (it springs back when you let go), or on a computer click / scroll to zoom and move the mouse to look around. On a computer the cover is sized like Spotify's full-screen view, with the song title at the top left. The small cover next to the song is hidden in this theme.
- The 3D cassette is now `theme: cassette` (⋯ → Theme → Cassette). Cards with `theme: default`, or no theme, now show the new Default theme.
- Smaller download: the card and three.js are now minified, and three.js is trimmed to the parts the card uses. A first load goes from about 1.3 MB to about 230 KB (the `.gz` copies in `dist/` are sent to browsers that accept gzip). Nothing else changes.
- The readable source moved to `src/cassette-3d-card.js`; `npm run build` makes `dist/` (see *Build from source* in the README).
- Desktop full screen keeps the solid white play / pause button instead of switching to a see-through one.
- Phones (upright and sideways): the song row shows only where the song comes from (Spotify, a local file …) next to a music-library icon. The device is no longer repeated there, since the Connect button already shows it.

## 1.2.0

- CD Player theme for every layout (⋯ → Theme → CD Player, or `theme: cd_player`): a top-loading CD player with the song and artist on the disc. When a song starts, its cover fills the disc window for a few seconds (tap the disc to show or hide it); a segment display shows the album track number. Swipe left on the disc for the next song on a phone. Finishes: clear, black, white, neon yellow and neon blue (`cd_finish`, or tap CD Player again in the ⋯ menu).
- Turntable: an oak finish. Tap Turntable again in the ⋯ menu to switch between black, silver and oak.
- ⋯ menu: *Use card theme* forgets this browser's theme pick, so the card's `theme` option applies again.
- Home screen: filters (playlists, albums, artists, podcasts, radio), search, whole shelves to browse and sort, album and playlist previews with Play all / Play next / Add to queue, pins (a Pins row on phones; a Made For You row and a side panel on computers), service badges on covers, and keyboard keys on computers (/ to search, Esc to go back, arrows between tiles).
- Phones (upright and sideways): the song row always says where it plays and from what ("Playing on iPhone SE · Spotify", or "Paused on …"), like the home screen's mini player.
- Phones: swipe the player down to go to the home screen, whose bottom buttons become Home / Search / Queue / Devices, with a mini player and progress bar.
- Album sleeve: click the cover on a computer for the album, artist, year and track list with the song playing marked; on a phone it's a card under the player.
- Artist bio from Wikipedia (`artist_bio`, on by default): under the phone player, or behind an info button on a computer.
- The song shows in the browser's media controls (lock screen, media keys), and play / pause / previous / next work from there.
- Play / pause waits for the player to confirm and says so if it doesn't, instead of sending the command again.
- Queue: tap a Music Assistant song to jump to it; with the mass_queue integration, Move to next and Remove; the number of songs and time left under the list; the phone sheet drags to full height.
- The quality label shows the source (Spotify, Qobuz, SomaFM, local files) and format.
- *Clear all* now says it also stops the music (it always did).
- Fixed: Connect listed this computer twice ("This Browser" and its Music Assistant name) when Browser Mod and Music Assistant named it differently, and This Browser then skipped Music Assistant. The card now pairs them by Music Assistant's stream link (or a `_ma` / `_2` entity ID).
- Connect leaves out other browsers' Music Assistant players too, so only real speakers and This Browser are listed (`connect_include` brings one back). With no player picked, the card doesn't follow them on its own either.
- Starting music from the home screen or Jump back in no longer locks the card to that speaker: it's shown while it plays, then the card goes back to following your Connect pick, its `entity`, or whatever plays. Connect has an **Automatic** row to forget a speaker you picked.
- Faster: the card repaints only what changed when the player reports, the scenes pause off screen and under sheets, and the like button no longer searches every entity each second.
- Fixed: on a computer, the Full screen button didn't change to Exit and couldn't leave full screen (the card didn't recognise itself as the full-screen element inside Home Assistant).
- Fixed: the turntable kept animating after you left the dashboard; the Tape Recorder meters kept redrawing with nothing playing.

## 1.1.0

- Phone layout: a Spotify-style screen on a phone held upright (top bar, big controls, bottom buttons), a queue sheet with a Now playing card and songs as little cassettes, a Connect sheet with the volume, and lyrics under a small cassette. `phone_layout: false` keeps the old one.
- Phone held sideways: the cassette on the left, the song and controls on the right, a Lyrics button that shows the line being sung, a Connect button with the device name, and Share.
- Sideways on a phone the card now covers the empty strips Home Assistant leaves beside the notch, and everything gets a size smaller on short screens so nothing is squeezed.
- Lyrics on a phone show one line at a time under the cassette. The expand button (or a tap on the line) opens full-screen lyrics in the cover's colour, with the progress bar, play / pause and Share.
- Tape Recorder theme for phones (⋯ menu, or `theme: tape_recorder`): the cassette in a deck window, VU meters, LED level meters, a tape counter, a STEREO lamp and piano keys. RECORD turns shuffle on or off, REW / FF skip songs on a tap and wind through the song while held, PLAY / PAUSE / STOP control the player, and EJECT opens Connect.
- Turntable theme for every layout (⋯ → Theme → Turntable, or `theme: turntable`): a record player in place of the cassette, black or silver (`turntable_finish`, or ⋯ → Silver finish). The record spins up to 33⅓ or 45 RPM and coasts down on pause; the tonearm follows the song from the outer groove to the inner one, lifts on pause and goes back to its rest with nothing playing. A new song lights the strobe dots and swaps the record. START·STOP plays / pauses, the SPEAKER knob opens Connect, the VOL fader sets the volume, and dragging the tonearm moves through the song with a time bubble. The song and artist are handwritten on the paper label. On a computer the deck is slightly tilted and the ⋯ menu has its own button.
- Fixed: "Jump back in" flashed between songs on Music Assistant's browser players, which go idle for about a second when the next song starts. The card now keeps the same player's song on screen for up to 2.5 s.
- Fixed: on a computer, the turntable slid down behind the controls while the queue or Connect panel was open, and the ⋯ button covered the panel's close button.
- On short phone screens the lyric line shrinks to fit instead of being cut off, and the cassette above it gets smaller.
- Queue cassettes: the cover now sits exactly on the cassette's label.
- Scroll up under the phone player, like Spotify: a lyrics card in the cover's colour (tap for full screen), the next three songs in the queue, and the device it's playing on.
- Phone queue: the mini player's play / pause and next buttons work again, and the song time sits on its own line under "Playing".
- While you drag a progress bar, a bubble above it shows the time you'll land on.
- Home screen on phones and computers when nothing is playing (needs Music Assistant): songs you played recently, your playlists and albums, and radio. Tap one to play it on the speaker shown at the top. `home: false` turns it off.
- Phones with Music Assistant: a Home button (top left of the player) opens the home screen any time; while a song plays, a mini player at its bottom plays / pauses and takes you back.
- Like button (heart) next to the song: saves it to your Music Assistant favourites (uses the player's "Favorite current song" button). Home Assistant can't remove a favourite, so do that in Music Assistant.
- "This Browser" in Connect (needs Browser Mod; Music Assistant plays to it): listed first, the default for starting music, and the device shown when nothing plays anywhere.
- Jump back in: the card remembers the last song played (and where it got to) in this browser. With nothing on, the home screen starts with a Jump back in card and an empty player shows that song; play carries on from where it stopped.
- Phone queue: the mini player gets a Previous button and one "Title • Artist" line that scrolls when it's long; the green bars next to "Playing" move while the music plays.
- Clear all in the queue for Music Assistant.
- iPhone full screen covers the whole screen (no strip of the header colour at the top), with the exit button at the top.

## 1.0.0

First public release.

- Follows any Home Assistant media player (`entity`, or whichever player is playing).
- Controls that match each player's features: play / pause, next, previous, seek, volume, mute, shuffle, repeat.
- Built-in synced lyrics (LRCLIB) and cover-art background colours.
- Music Assistant: up-next queue (`get_queue`) and moving the music between speakers (`transfer_queue`).
- Connect panel, Recently played, full screen, phone layout.
- Visual editor with a media player picker.
- Long song titles and artist names scroll, Spotify style, instead of running under the buttons.
- Hover captions on the buttons (desktop), Spotify style.
- Spotify Connect through Music Assistant: shown like any player (no queue lookup or queue move), and a paused song stays on screen.

# Changelog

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

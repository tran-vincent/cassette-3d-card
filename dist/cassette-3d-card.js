/**
 * ============================================================================
 * DEVELOPER NOTES — cassette-3d-card.js (v11.20, standalone 1.1)
 * ============================================================================
 * WHAT IT IS
 *   Custom Lovelace card (type: custom:cassette-3d-card). A port of the pen
 *   "Clear cassette tape in 3D" by Lucy Bichakhchyan (https://bichakhchyan.com/):
 *   a clear compact cassette built in code with three.js. The reels turn, the
 *   tape moves from one reel to the other, and you can drag the cassette (or
 *   use the arrow keys) to turn it. The scene code is the original, unchanged
 *   except that it runs inside a card (see PORT CHANGES).
 *
 * HOW IT LOADS
 *   Lovelace resource (type: module) at /local/cassette-3d-card/cassette-3d-card.js?v=<new value>
 *   On M3 RetroBoot, a second resource next to it adds the iPod and Webamp
 *   sources: /local/cassette-3d-card/cassette-3d-m3-sources.js (see SOURCES).
 *   Files in /config/www/cassette-3d-card/:
 *     cassette-3d-card.js     this card
 *     three.module.min.js     three.js r149 (MIT), minified ES module, loaded
 *                             with import() the first time a card connects, so
 *                             dashboards without this card never download it.
 *                             It is private to this card (no window.THREE), so
 *                             it cannot clash with other cards' three.js.
 *     fonts/                  Reenie Beanie (label handwriting) and Geist 500/600
 *                             (button and credit), both SIL OFL 1.1, from Fontsource.
 *                             v11.5: Tiny5 400/700 (Latin, Latin Extended,
 *                             Vietnamese; the Tape Recorder deck), SIL OFL 1.1,
 *                             loaded only when the deck shows.
 *   The only outside server the card asks is lrclib.net, for lyrics (see LYRICS;
 *   lyrics: false stops it). Covers come from Home Assistant. Not managed by the M3 Extensions
 *   Manager, so it has no Extensions Manager id.
 *
 * SOURCES (v10)
 *   The card follows one song at a time through a "source": an object with the
 *   same methods for every kind of player (read, control, seek, volume,
 *   setVolume, modes, setShuffle, setRepeat, art, file, url, recentId,
 *   recentPlayable, playRecent, queue, playRow, device, devices, connectTo, tip;
 *   all but read optional). The card calls them through srcOf(src.key), so the
 *   scene, controls, panels and lyrics never ask which player is behind them.
 *   - Built in: "entity" (entitySource), any Home Assistant media player. It
 *     reads hass.states (media_title, media_artist / media_album_artist,
 *     media_album_name, entity_picture, media_position +
 *     media_position_updated_at, media_duration, volume_level,
 *     is_volume_muted, shuffle, repeat, supported_features) and controls it
 *     with media_player actions (_call): media_play_pause, media_next_track,
 *     media_previous_track, media_seek, volume_set, volume_mute, shuffle_set,
 *     repeat_set, play_media (Recently played). Each button shows only where
 *     the player's supported_features allow it (src.caps, modes().canShuffle /
 *     canRepeat, volume().can); a song with no length (radio) has no seek bar
 *     and the tape runs on the pen's loop.
 *   - Which player (_entityId): the one picked in Connect (localStorage
 *     c3d-follow), else config entity, else the playing one that started most
 *     recently (kept while it plays), else the one paused most recently with
 *     a song on it (v10.1), else the first one that is on. Candidates
 *     for that automatic pick: _followable() (Connect's rules minus the _2 rule).
 *   - Connect for media players: while a Music Assistant queue plays (the
 *     followed player, or its Music Assistant twin of the same name: maTwin;
 *     maQueuePlayer also needs active_queue not null, so Spotify Connect /
 *     AirPlay sources on a Music Assistant player count as plain players),
 *     picking a speaker moves the queue there with music_assistant.
 *     transfer_queue (source_player = the old one, auto_play if it was playing)
 *     and the card follows that speaker's Music Assistant player. Otherwise
 *     Connect just picks which player the card shows and controls.
 *   - Queue for media players (phase 3): Music Assistant players (or their
 *     twin) are read with music_assistant.get_queue through hass.callWS
 *     (call_service with return_response): once for the queue name and
 *     current_index, then limit 40 from current_index + 1 for the songs after
 *     it (older Home Assistant without limit / offset: next_item only). Read
 *     when the panel opens, on each new song, and at most once a minute while
 *     open (_maQueueFor, cached in el._maq). Rows are read-only: Home Assistant
 *     has no action to jump to a queued song. Other players: Now playing only.
 *   - Other sources register themselves in window.__cassette3dSources
 *     (.list Map, .register(source)); the card listens for
 *     "cassette-3d-sources" and looks again. M3 RetroBoot's
 *     cassette-3d-m3-sources.js adds "ipod" and "webamp" with exactly the v9
 *     behaviour described below; the public card ships without it.
 *   - source: auto — a registered (in-browser) source that plays wins, then
 *     the media player playing, then one paused with a track, then a media
 *     player you chose (config or Connect) even when idle (chooseSource).
 *
 * PHONE LAYOUT (v11)
 *   A narrow card (under NARROW_PX) taller than wide gets the attribute
 *   "phone" (_arrange → _setPhone) and a Spotify-style layout, all in CSS
 *   under :host([phone]) plus a few phone-only elements:
 *   - Top bar (.top): chevron (closes an open view; on the cassette, goes back
 *     a page, hidden when there is none), "Now playing from" + the player
 *     (_paintTop; "Lyrics · title" in the lyrics view), ⋯ menu (.menu:
 *     Recently played, Full screen).
 *   - The controls are a column at the bottom: song row (cover, title,
 *     artist, "Playing on …"), progress bar with the times under it, big
 *     buttons, then the bottom row (lyrics, queue, Connect, full screen). They
 *     stay up (_phoneFixed); only full screen lets them fade.
 *   - Full screen: no top bar or bottom row; a small exit button (.fsx).
 *     (v11.1) iPhone page full screen pins the card over the whole screen
 *     (attribute pagefs, position: fixed) and _pageTop sets --c3d-safe-top to
 *     the status bar room still needed (env(safe-area-inset-top) minus how far
 *     the card already starts below the top). _themeColor sets meta
 *     theme-color to the card colour meanwhile and puts it back after.
 *   - Queue: a sheet from the top (_phoneQueue): header (.qtop: close, "Queue /
 *     Now Playing From …", Clear all for Music Assistant queues =
 *     media_player.clear_playlist after a confirm), a Now playing card, "Next
 *     up (n tracks)" with Shuffle, songs drawn as little cassettes (the cover
 *     is the label) with their length, and a mini player (.qmini).
 *   - Connect: a sheet from the bottom (_phoneConnect): "Currently playing on"
 *     (green, live bars, check), "Select a device" with Wi-Fi / AirPlay icons,
 *     and the volume in the footer (.cfoot; _setPhone moves .vol there).
 *   - Lyrics: the cassette small at the top (_phoneFrame, --c3d-lyv-top), the
 *     line being sung under it (v11.4: one line only, .one, see FULL-SCREEN
 *     LYRICS), then the song row and controls.
 *   The cassette fits between the top bar and the song row (_phoneFrame).
 *   --c3d-nav-h is the bottom row's height (sheets stop above it). --c3d-bot
 *   lifts the controls above M3's Control Strip when it covers the card's
 *   bottom edge (_phoneBottom, checked each second).
 *   phone_layout: false keeps the v9 phone layout.
 *
 * SIDEWAYS PHONE (v11.2)
 *   A touch screen (COARSE: pointer coarse, no fine pointer) with a short, wide
 *   card (under 560 px high, 1.3 x wider than high) gets the attribute "land"
 *   (_arrange → _setLand): the top bar across; the cassette on the left half
 *   (_landFrame, --c3d-top-h, --c3d-nav-h); on the right the song row with a
 *   Share button (navigator.share, _share; hidden where the browser has none),
 *   the progress bar, the buttons, and a bottom row where Lyrics is a pill
 *   with the line being sung (_setLyric fills .plt) and Connect a pill with the
 *   device name (_paintDevice fills .cbt). Queue, Connect (with the volume
 *   footer) and lyrics open on the right half. The controls never fade there.
 *   phone_layout: false turns this off too.
 *   (v11.3) The card stretches over the strips Home Assistant leaves for the
 *   notch on both sides (_landSides: negative margins, --c3d-padl /
 *   --c3d-padr keep the content clear), and a short card (M3's menu bar and
 *   Control Strip, @container max-height 420px) uses smaller sizes.
 *
 * FULL-SCREEN LYRICS (v11.4)
 *   Phone lyrics view: only the line being sung shows, big, under the
 *   cassette (.lyv .one, _paintOne from _lyricTick, with the same fly-in as
 *   the line under the cassette: _flyText). Notes (loading, none, plain
 *   lyrics) show there in small grey. The round expand button (.lyx, phone and
 *   sideways) or a tap on the line opens the sheet (_openLyf; host attribute
 *   "lyf", section .lyf over the whole card, z-index 14): the song and artist
 *   at the top with a chevron to close (_closeLyf; Esc too), every line
 *   (_renderLyf; sung white, current bright white, upcoming dark; tap a synced
 *   line to jump there; _tickLyf follows the song unless you scrolled in the
 *   last LYRIC_USER_MS), a progress bar with the time left (_paintLyfProg, its
 *   own PROGRESS_MS timer while open), play / pause and Share (_paintLyf from
 *   _syncPlayer). The colour comes from the cover (_lyfColour from _syncArt:
 *   the cover's hue at 44% lightness, --c3d-lyf-bg; upcoming lines in a dark
 *   shade of it, --c3d-lyf-up; violet without a cover). In iPhone page full
 *   screen the status bar takes the sheet's colour (_themeColor). Leaving the
 *   lyrics view or the phone layouts closes the sheet. Desktop is unchanged.
 *
 * HOME SCREEN (v11.9; wide screens v11.10)
 *   On the phone (upright, not the Tape Recorder or full screen) and on wide
 *   screens (the whole card: 8 grid tiles, rows that wrap, a play button on
 *   hover), in the player view (it stays under the Queue / Connect panels),
 *   when Music Assistant is installed (hass.config.components) and the followed
 *   player has had no song for 3 s, a Spotify-like home screen covers the
 *   player (host attribute "home"; `home: false` turns it off; without Music
 *   Assistant the empty cassette stays): a greeting, the speaker it plays on
 *   (_homeTarget: Connect pick / entity → its Music Assistant copy, else the
 *   last one used, localStorage c3d-home-player, else the most recently changed
 *   Music Assistant player; the button opens Connect), songs played in this
 *   browser as a 2-column grid (Recently played), then rows of playlists,
 *   albums and radio from music_assistant.get_library (_homeLoad: most recently
 *   played first, 12 each, kept HOME_TTL; config entry from config_entries/get
 *   or a player's entity registry entry). A tile plays with
 *   music_assistant.play_media (_homePlay: uri + type, replace; a recent song by
 *   name + artist) and the card follows that speaker. Rows that are empty hide.
 *
 *   v11.11: on the phone the top-left button of the player is a Home button
 *   (_homeAvail; _paintTop swaps the chevron for it, ICONS.home) that opens the
 *   home screen at any time (_homeManual). With a song on, a mini player sticks
 *   to its bottom (_paintHomeMini: cover, title, play / pause); a tap on it goes
 *   back (_homeLeave). Starting a tile also goes back once it plays.
 *
 * JUMP BACK IN (v11.14)
 *   The card saves the last song played on a media player in this browser
 *   (localStorage c3d-last via _remember: title, artist, cover, the player (its
 *   Music Assistant queue player when there is one), Music Assistant's uri
 *   (get_queue, shared with the like button: _songInfo), the content id, where it
 *   got to; every 5 s, on pause and on a new song). With nothing on, the home
 *   screen opens with a "Jump back in" card (cover, title, artist · speaker,
 *   how far it got, a play button), and an empty player shows that song dimmed
 *   with "Jump back in · <speaker>" and an active play button (_control('play')
 *   → _resumeLast). Resuming: on its own player if it is still there (else the
 *   home screen's speaker); a player still holding the song just plays on;
 *   else Music Assistant plays it again (uri, else name + artist) or a media
 *   player gets its content id back; then _resumeTick jumps to where it was
 *   once it plays, and the card follows that player. Offered for LAST_DAYS.
 *
 * THIS BROWSER (v11.13)
 *   With Browser Mod, Connect lists "This Browser" first: the Browser Mod media
 *   player whose browserID attribute matches window.browser_mod.browserID
 *   (thisBrowser()). Music Assistant plays to it through its own copy of that
 *   player (maTwin; the queue moves there like to any speaker). It is the
 *   default for starting music (home screen tiles) and the device the card
 *   shows when nothing plays anywhere and nothing is picked (_entityId,
 *   _thisBrowserTarget). A browser Browser Mod has not registered shows greyed
 *   "Register this browser in Browser Mod". Other browsers' players stay out of
 *   the list (CONNECT_SKIP browser_mod, and Music Assistant's _2 copies).
 *
 * LIKE (v11.12)
 *   A heart next to the song (.np .lk) when a Music Assistant queue plays it
 *   and that player has Music Assistant's "Favorite current song" button (same
 *   device, translation_key favorite_now_playing): _likeTarget. A tap presses
 *   it (button.press: Music Assistant adds the song to its favourites), the
 *   heart fills green and a toast says so (_like, _toast). Whether a song is
 *   already a favourite comes from get_queue's current item (media_item.favorite)
 *   once per song (_paintLike). Home Assistant cannot unlike, so a liked heart
 *   only says to remove it in Music Assistant.
 *
 * PAGE UNDER THE PHONE PLAYER (v11.7)
 *   On the phone (upright, player view, not the Tape Recorder theme or full
 *   screen) the player scrolls up like Spotify's: .pg covers the card and
 *   scrolls; its first part .pgs (one card tall) holds the controls (_setPhone
 *   moves .ctl in and back out); the cards follow in .pgc. The cassette moves
 *   up with the page (_phoneFrame adds the scroll; _onPgScroll re-arranges)
 *   and the top bar takes the background colour (--c3d-bgc, host attribute
 *   "pgdown"). v11.7a: while it can scroll, .pg takes the touches (iPhone only
 *   scrolls a container that does; touch-action: pan-y): up / down swipes
 *   anywhere scroll it, sideways drags over the cassette turn it (_bindPg →
 *   scene spinStart / spinMove / spinEnd).
 *   - Lyrics card (_renderPgLyr, _tickPgLyr from _lyricTick): every line in
 *     the cover's colour, the current one near the top; a tap opens the
 *     full-screen lyrics. Hidden when the song has none.
 *   - Next in queue (_paintPg from _syncPlayer): the next three songs as little
 *     cassettes (tap to play) and Open queue (Music Assistant: get_queue, cached a minute).
 *   - Playing on: the device (Connect's device()) and a Devices button.
 *   Leaving the player view or the phone layout scrolls back to the top.
 *
 * TAPE RECORDER THEME (v11.5)
 *   theme: tape_recorder (or "Tape Recorder" in the phone ⋯ menu, kept per
 *   browser in localStorage c3d-theme, which wins over the option: _themeName,
 *   _setTheme) turns the phone layouts (upright and sideways) into a cassette
 *   deck: host attribute "deck" (_arrange → _setDeck). Desktop is unchanged.
 *   - Layers: .dkb (deck body + .dk-win, the window behind the cassette) under
 *     the canvas; the scene drops its ground and glow and faces the cassette
 *     front (setDeck); .dk over it: top bar (⋯, or Exit in full screen;
 *     sideways also "Playing on …"), .dk-slot (the window's glass; _deckFrame
 *     measures it, places .dk-win there with --dk-x/y/w/h and fits the cassette
 *     inside), VU meters (vuSvg), LED rows, tape counter, STEREO lamps, keys.
 *     Upright: the LCD (Tiny5 pixel font, loadDeckFont: Latin, Latin
 *     Extended and Vietnamese parts) and small Lyrics / Queue / Connect
 *     buttons. Sideways: the song row, progress bar, Lyrics, Queue, volume.
 *   - Keys (_bindDeck): RECORD = shuffle on / off (down and red while on);
 *     REW / FF: tap = previous / next, hold = wind at CUE_SPEED (_bindCue,
 *     _cueStart/_cueTick/_cueEnd: the time, counter and tape move, the player
 *     jumps there on release); PLAY / PAUSE (_deckPlay: media_play /
 *     media_pause, down while they apply); STOP (_deckStop: media_stop, else
 *     pause and back to 0:00); EJECT = Connect. Lyrics opens the full-screen
 *     lyrics sheet (closing it goes back to the deck).
 *   - Meters (_deckRun, _deckFrameTick, ~30 fps while shown): a web page cannot
 *     hear the speaker, so the needles and LEDs move with a made-up level while
 *     the player plays and fall back when it stops (steady with reduced motion).
 *   - Counter: seconds into the song (_paintDeckTime, _wheel rolls the
 *     wheels), from 000 for each song; the small button resets it (_dkOff).
 *   - Deck classes are all dk-…: a short class such as .g already belongs to
 *     the pen's glass button.
 *
 * TURNTABLE THEME (v11.16)
 *   theme: turntable (or Theme → Turntable in the ⋯ menu; desktop has its own
 *   ⋯ button, .dmore, shown with the controls) replaces the cassette with a
 *   record player in every layout: host attribute "tn" (_arrange → _setTn).
 *   It sits in the cassette's frame (_placeTn: phone on top, sideways on the
 *   left, desktop above the controls and lyric line with a slight CSS tilt);
 *   the 3D cassette is hidden (setTapeVisible(false)), the glow stays.
 *   - Drawing (TN_HTML, units of TN: viewBox 1100 x 800): .tn-base (still:
 *     plinth, labels, pivot, arm rest, fader slot), .tn-plat (platter with
 *     strobe dots; turns), .tn-rec (record with grooves and the paper label in
 *     Reenie Beanie handwriting, _tnLabel; turns and slides), .tn-sheen (light
 *     that stays still), .tn-arm / .tn-arms (tonearm and its blurred shadow,
 *     drawn pointing right from the pivot and turned with CSS).
 *   - Motion (_tnRun / _tnTick, requestAnimationFrame only while busy and on
 *     screen): the record spins up in ~1 s to 33⅓ or 45 RPM (200 / 270 °/s)
 *     and coasts down on pause; the arm angle comes from the song position
 *     (tnAngle: outer groove rOut → inner rIn), lifted while paused or moving
 *     (scale + bigger shadow), at rest (TN.rest) with nothing playing. A new
 *     song (_paintTn): strobe dots glow, the arm lifts and swings out, the
 *     record slides out, gets the new label and slides back, the arm drops.
 *     Reduced motion: no spin, no swap, the arm jumps.
 *   - Parts (_bindTn): START·STOP = play / pause (Jump back in when nothing
 *     plays); the record (desktop only) = play / pause; SPEAKER knob = Connect
 *     (its light: a song is loaded); 33 / 45 = spin speed only (localStorage
 *     c3d-tn-rpm); VOL fader = volume (_setVolume); dragging the tonearm's
 *     head = seek, with a time bubble at the needle (_tnBubble; tnFrac turns
 *     the angle back into a fraction of the song); arrow keys on both.
 *   - Finish: black or silver (class .silver), ⋯ menu "Silver finish"
 *     (localStorage c3d-tn-finish), else the turntable_finish option.
 *   - Stacking: .tn is z-index 2 (desktop), 5 on phones while the page is not
 *     scrolled (above .pg, so its buttons take taps; the plinth itself lets
 *     touches through to scroll), hidden under the phone queue / Connect
 *     sheets and the home screen. Classes are all tn-… (.tt is the top title).
 *
 * VISUAL EDITOR AND CARD PICKER (v10, phase 4)
 *   getConfigElement() returns <cassette-3d-card-editor>, which shows Home
 *   Assistant's own ha-form (editorSchema): media player picker, controls,
 *   the on / off options, and an Advanced fold (source, height, labels,
 *   Connect lists; iPod / Winamp sources and cover_desktop only when M3's
 *   add-on is loaded). Options at their default are left out of the YAML.
 *   getStubConfig(hass) fills in the player playing now (else the first one
 *   that can play music), so a card added from the picker shows something at
 *   once. window.customCards has preview: true and the GitHub link.
 *   page_fullscreen: false stops the iPhone kind of full screen (hiding Home
 *   Assistant's header); the button then only shows where the browser has
 *   real full screen.
 *
 * BUILT-IN LYRICS AND COLOURS (v10, phase 2)
 *   Section 2c carries its own copy of the Now Playing engine's helpers:
 *   fetchLyrics() (LRCLIB /api/get by title, artist, album and length, then
 *   /api/search, then title + length within 2 s; cached per song for the page;
 *   a failed lookup is not cached, so the next song or a reload tries again),
 *   parseLrc(), lyricIndex(), artUrl() (entity_picture_local first) and
 *   paletteFrom() (24 x 24 sample, colourful pixels weighted; returns { hi }).
 *   engine() returns M3's window.__m3NowPlaying.core instead when it is on the
 *   page, so an M3 dashboard keeps one shared lyrics and colour cache. A cover
 *   from another site can only be sampled if that site allows it (CORS);
 *   otherwise the background stays violet.
 *
 * SPOTIFY-STYLE EXTRAS (v9)
 *   The control bar gains (right side, flat icons) Lyrics (microphone), Queue,
 *   a volume icon + bar, and Full screen, and a progress bar under the
 *   Previous / Play / Next buttons (times either side; drag, click or arrow
 *   keys to jump; green with a knob on hover, like Spotify).
 *   - Lyrics view (microphone): every line of the song; the current line
 *     white, sung lines light grey, upcoming lines grey. It follows the song,
 *     keeping the current line about a third of the way down; after you scroll
 *     it yourself it waits LYRIC_USER_MS (3.5 s). Tap a line to jump there.
 *     Plain (unsynced) lyrics show as text with a note; none / instrumental /
 *     error show a short note. Wide cards: lyrics on the right, the cassette
 *     small on the left (setFrame). Phone (card narrower than NARROW_PX, 600 px):
 *     lyrics replace the cassette (setTapeVisible(false)).
 *   - Queue panel: Spotify tabs "Queue" (Now playing, then "Next from: …",
 *     up to 40 songs) and "Recently played". Tap a song to play it (iPod:
 *     P.qi + P.playCurrent(); Webamp: its PLAY_TRACK action). Wide cards: a
 *     panel on the right and the cassette slides left; the controls stay up
 *     while it is open. Phone: a sheet from the bottom (close with ✕, a tap
 *     above it, or by dragging its top edge down). Lists and covers come from
 *     the Now Playing engine (SOURCES[...].queue(), queueArt caches; missing
 *     covers read from the files, 3 at a time); without it, from the player.
 *   - Recently played: songs as they actually play (any cassette card on the
 *     page adds them), newest first, up to RECENT_MAX (50), saved in this
 *     browser (localStorage c3d-recent). A song no longer in its player's
 *     list shows dimmed and cannot be tapped.
 *   - Volume: iPod (in this browser, or the speaker it plays on) and Webamp.
 *     Hidden on iPhone / iPad for music playing on the device (web pages
 *     cannot change it there), and on phone-width cards. A speaker gets at
 *     most one change every 200 ms while dragging. The icon mutes / unmutes.
 *   - Full screen: the browser's own on computers, Android and iPad (the card
 *     element goes full screen). iPhone has none for pages, so the card adds a
 *     style to Home Assistant's hui-root (fsSheet, while hui-root has class
 *     c3d-fs) that hides its header (with the M3 menu bar) and the Control
 *     Strip and lets the view start at the top; it is removed on exit, and
 *     when the card leaves the page. Esc leaves either kind. The button shows
 *     in panel views, or wherever the browser offers full screen. While full
 *     screen and the controls are hidden, the mouse pointer hides too.
 *   - Keys (panel view or full screen; not while typing): F full screen,
 *     L lyrics, Q queue, Space play / pause, Esc closes lyrics / queue, then
 *     leaves full screen.
 *   - Connect (button between Queue and volume): where the iPod plays. The
 *     device playing now sits on top in green; tap another to move the music
 *     there (window.__pocketMedia.switchTarget: the old player stops and the
 *     new one carries on from the same spot where it allows). A panel on the
 *     right on wide cards, a sheet on phones, like the queue. The list is built
 *     from Home Assistant's media players each time (_speakers), so new ones
 *     appear on their own: available, not hidden, PLAY_MEDIA supported, entity
 *     id not ending in _2, _3 … (second copies of a device from another
 *     integration), and not from CONNECT_SKIP (integrations that only
 *     remote-control a TV or a browser tab). Same name twice: the integration
 *     first in CONNECT_RANK wins. snake_case names are shown as words
 *     (niceName). connect_exclude / connect_include (entity ids) adjust it.
 *     Winamp plays in the browser only: while it is the player, the list shows
 *     dimmed with a note. The button turns green, and the now-playing row says
 *     "Playing on …", while the iPod plays on a speaker.
 *   - Shuffle (far left of the buttons) and repeat (far right), like Spotify:
 *     grey when off, green with a dot when on, a 1 in the loop for repeat-one.
 *     iPod: setShuffle(), repeat off → all → one (its "Shuffle" repeat mode
 *     shows as all); Winamp: TOGGLE_SHUFFLE / TOGGLE_REPEAT (no repeat-one).
 *   - Phone held upright (narrow card): the cassette is fitted into the space
 *     above the lyric line and the controls (_arrange), which keep that room
 *     whether the controls show or not, so the lyric never covers the tape.
 *   - iPod artists in sorted form ("Weeknd, The") show as "The Weeknd"
 *     (plainArtist), on the labels, the now-playing row and in lyric lookups.
 *   - Short cards (under 480 px tall, e.g. a phone sideways) get a slimmer
 *     control bar. extra_buttons: false hides the right-hand buttons; lyrics:
 *     false also hides the microphone.
 *
 * LYRICS (v8)
 *   One line of synced lyrics under the cassette, Spotify style, in Geist
 *   SemiBold (the card's own font; Spotify's font is not licensed for use):
 *   white, centred, up to two lines tall, cut with … if longer. It stays in
 *   one fixed place just above where the playback controls appear, shown or
 *   not (--c3d-lyr-bottom, measured from the controls' layout, which keeps its
 *   size while hidden). Lines scroll like Spotify: the old line flies up and
 *   fades out while the new one rises in from below (LYRIC_FLY_MS). Lyrics come from engine().fetchLyrics (LRCLIB;
 *   built in since v10, or M3's Now Playing engine when present); the current
 *   line from engine().lyricIndex at the player position, moved on between the
 *   1-second reads and checked every LYRIC_TICK_MS (250 ms) while playing.
 *   Instrumental songs show "♪ Instrumental"; a gap between lines shows ♪.
 *   No synced lyrics (none found, or only plain text) or no track: no line. lyrics: false turns it off.
 *
 * PLAYBACK CONTROLS (v8)
 *   Flat white Previous / Play-Pause / Next buttons along the bottom, over a
 *   soft dark fade for contrast. When they show depends on `controls`:
 *     auto (default) — Mouse: they appear when the mouse moves over the card and
 *       fade after HIDE_MOUSE_MS (3 s) without movement, or at once when the
 *       mouse leaves the card or starts dragging the cassette. Touch: a tap
 *       (a quick press that does not drag) shows them, another tap hides them,
 *       and they fade HIDE_TOUCH_MS (4 s) after the last tap or button press.
 *       Either way they only fade while music is playing: paused, stopped or
 *       nothing loaded, they stay up (and the timer starts when play begins).
 *     tap — a tap or click toggles them; they fade after HIDE_TOUCH_MS
 *       whether or not music plays (the first v8 behaviour).
 *     always — always shown (e.g. a wall tablet).
 *     off — never shown (show_controls: false still means off).
 *   Enter or Space on the focused cassette also shows them. They control the
 *   player the cassette follows (chooseSource): the iPod card's player through
 *   window.__pocketMedia (playPause / advance, so it also works when the iPod
 *   sends music to a speaker) or Webamp through its own API (play / pause /
 *   nextTrack / previousTrack). Nothing to control: the buttons show dimmed.
 *   Left of the buttons, a Spotify-style now-playing row: the cover art (same
 *   link as the background colours, _artFor), the title in white, the artist in
 *   grey, and the quality: "Lossless" in green for FLAC (fileOf), or the MP3
 *   bitrate in grey ("320 kbps", or "245 kbps VBR" = the average of a variable
 *   bitrate file). The bitrate is read from the file itself (mp3Kbps): one
 *   request for its first 64 KB (more only when a big ID3 tag with cover art
 *   comes first), once per song, kept in memory for the page. Other formats,
 *   or the iPod playing on a speaker (no file to read), show no quality line.
 *   (v10) The row never grows past its column; a title or artist too long for
 *   it scrolls like Spotify (_setMq / _fitMq: 2.5 s wait, slide left at about
 *   55 px/s to show the end, wait, slide back; refitted on resize; none with
 *   reduced motion, which keeps the … ending).
 *   (v10) Hover captions (desktop only: hover + fine pointer): resting the
 *   mouse on a button for 0.5 s shows a small dark box above it with its job,
 *   in Spotify's words (data-tip, else aria-label: "Enable shuffle", "Enable
 *   repeat" / "Enable repeat one" / "Disable repeat", "Lyrics", "Queue",
 *   "Connect to a device", "Mute", "Full screen", ...). Moving on to the next
 *   button within 0.4 s shows its caption at once; a click hides it and it
 *   comes back with the new wording (MutationObserver on data-tip /
 *   aria-label); hidden when the pointer leaves or the controls fade.
 *   _bindTips(), _tipShow(), _tipHide(); element .tip. In a card
 *   narrower than 520 px the row sits above the buttons instead.
 *   (show_controls: false, from the first v8 release, still turns them off.)
 *
 * COVER ART COLOURS (v7)
 *   The ground and the soft glow behind the cassette take their colours from
 *   the playing song's cover art, fading over about a second when it changes:
 *   the cover's main hue (from paletteFrom's highlight) at the pen's own
 *   strength: glow 76% saturation / 53% lightness like the violet, ground a
 *   7.5% dark shade of the same hue. Grey covers stay grey. v10: media players use their entity_picture and
 *   the built-in paletteFrom (see BUILT-IN LYRICS AND COLOURS). On M3, cover and palette come from the Now Playing engine
 *   (window.__m3NowPlaying.core, platinum-now-playing.js): its SOURCES give the
 *   iPod / Winamp cover (HA picture, folder thumbnail, or the picture embedded
 *   in the file), and paletteFrom() is the same sampler as Immersive mode. For
 *   the iPod playing on a speaker, the speaker's own picture is used. No cover,
 *   or no engine on the page: the pen's own violet. color_from_art: false keeps
 *   the violet always.
 *
 * TAPE FOLLOWS THE TRACK (v5)
 *   When the player reports the track length and position, the tape's place
 *   matches the track: start of the tape at 0:00, end of the tape at the last
 *   second. The reels turn at the speed that moves that much tape (a 4-minute
 *   track turns them at the pen's own speed; shorter tracks faster). A new
 *   track or a seek winds the tape there quickly, like the pen's rewind.
 *   The position is read every second (and on iPod changes) and moved on
 *   smoothly in between. No length (a stream), or source: always: the tape
 *   runs on the pen's own 4-minute loop while playing, as in v2.
 *   (v6) Labels show the artist on a small line (50% of the pen's label size)
 *   above the track title (80%), each cut with … if still too wide. A track
 *   with no artist shows the title alone at 80%. The fallback labels keep the
 *   pen's single line at full size. Sizes and line positions: TITLE_SCALE,
 *   ARTIST_SCALE, TITLE_Y, ARTIST_Y next to LABEL in the scene.
 *
 * COVER DESKTOP (v4)
 *   In a panel view the card sends m3-desktop-cover { id, on: true } so the
 *   M3 RetroBoot desktop icons (platinum-desktop-icons.js) hide and their
 *   112px right margin goes: the card covers the whole page. It sends
 *   on: false when it leaves the page or the view stops being a panel.
 *   cover_desktop: false turns this off.
 *
 * TRACK LABELS (v3)
 *   Both paper labels show the current track (format: see v5), from the same player the reels follow (the one playing, else
 *   the one with a track loaded). The paper is redrawn in place only when the
 *   words change. With no track, the labels fall back to label_a / label_b.
 *   label_from_track: false keeps the fixed labels.
 *   v3 also hides the "Make a mixtape" button and the credit line by default
 *   (show_button / show_credit: true bring them back). The design credit stays
 *   in this header.
 *
 * PLAYER SYNC (v2)
 *   The reels and tape run only while a player is playing, and ease to a stop
 *   (about half a second) when it pauses. Same readers as cassette-card.js:
 *   source auto = iPod or Webamp, whichever plays; ipod / webamp = only that
 *   one; always = the original pen's behaviour (always running).
 *   The cassette still sways and can be turned while the tape is stopped.
 *
 * DEPENDS ON (v10: nothing is required — media players come from hass; the
 *   three below are only used by the M3 add-on cassette-3d-m3-sources.js and,
 *   for covers / colours / lyrics until phase 2, the Now Playing engine)
 *   - window.__pocketMedia        (platinum-ipod-card.js) — state() (media_title,
 *       media_artist, media_position, media_position_updated_at, media_duration); sets its
 *       .hass once if it is still empty. The iPod card must be loaded on the
 *       dashboard for this source to work.
 *   - window.__m3NowPlaying.core  (platinum-now-playing.js, optional) — SOURCES
 *       ['local:ipod' | 'local:webamp'].state(onArt), artUrl(), paletteFrom(), mix().
 *       Used only for the cover-art colours; without it the background stays violet.
 *   - window.__webampGlobalHost   (webamp-card.js) — .webamp.store.getState()
 *       (playlist.currentTrack, tracks[id].title/artist/duration, media.timeElapsed),
 *       .webamp.getMediaStatus(). Starts only after a Webamp card has mounted once.
 *   With neither player available, the tape stays stopped (except source: always).
 *
 * WINDOW GLOBALS
 *   Provides: window.customCards (adds this card to the card picker)
 *             window.__cassette3dDeps (the shared promise that loads three.js
 *             and the fonts once for every cassette-3d-card on the page)
 *             window.__cassette3dSources (v10: { list: Map, register(source) },
 *             created by whichever of the card / the M3 add-on loads first)
 *   Uses:     window.__m3NowPlaying (optional); the iPod / Webamp globals only
 *             through the M3 add-on's sources
 *
 * EVENTS
 *   Sends:    "m3-desktop-cover" { detail: { id, on } } (panel views; see COVER DESKTOP)
 *   (v9) Uses: window.__pocketMedia.switchTarget(id) (Connect), hass.states / hass.entities
 *             (the media player list). Listens: document "keydown" (F / L / Q / Space / Esc, panel or full
 *             screen only), document "fullscreenchange" / "webkitfullscreenchange",
 *             pointer events on the progress / volume bars and the queue sheet's
 *             top edge, clicks on queue rows and lyric lines.
 *   Listens:  "m3-np-core-ready" (the Now Playing engine arrived: pick up cover colours).
 *             "cassette-3d-sources" (v10: a source was registered: look again).
 *             set hass: looks again at once when the followed media player changes.
 *             pointerdown / pointermove / pointerup on the canvas (tap or drag),
 *             pointermove / pointerleave on the card (the mouse shows / hides the
 *             controls), keydown Enter / Space on the canvas, click on the buttons.
 *             "pocket-media-changed" (iPod) to start/stop the tape at once; a
 *             1-second timer also checks, which catches Webamp changes.
 *             pointer events on the canvas (drag to turn), keydown on the
 *             canvas (arrow keys), pointermove / pointerdown on the card (glass
 *             button glow), ResizeObserver on the card, IntersectionObserver and
 *             document "visibilitychange" (the render loop only runs while the
 *             card is on screen and the tab is visible), window "resize" in
 *             panel views (full-page height).
 *
 * SAVED SETTINGS
 *   localStorage "c3d-last" (v11.14): the last song played here (Jump back in).
 *   localStorage "c3d-home-player" (v11.9): the Music Assistant player the home
 *   screen last played on.
 *   localStorage "c3d-theme" (v11.5): default | tape_recorder | turntable (v11.16),
 *   picked in the ⋯ menu; wins over the theme option on that browser.
 *   localStorage "c3d-tn-finish" (v11.16): black | silver (turntable finish).
 *   localStorage "c3d-tn-rpm" (v11.16): 33 | 45 (how fast the record turns).
 *   localStorage "c3d-recent" (v9): Recently played, [{ src: ipod | webamp, id,
 *   title, artist, art, at }], newest first, at most 50 (blob: covers not kept).
 *   localStorage "c3d-follow" (v10): the media player picked in Connect (entity
 *   id), shared by the cassette cards in this browser. removeItem to go back to
 *   config entity / automatic.
 *   Recently played entries from media players have src "entity" and id
 *   JSON [entity, content type, content id] so they can play again.
 *   Everything else comes from the card's YAML config.
 *
 * CONFIG (YAML) — every key is optional
 *   type: custom:cassette-3d-card
 *   label_a: Your mixtape (Side A)   # shown when no track is loaded
 *   label_b: Your mixtape (Side B)
 *   button_text: Make a mixtape
 *   button_url: https://tapes.antery.tech/
 *   show_button: false       # the pen's glass button
 *   show_credit: false       # "Built by Lucy Bichakhchyan" footer
 *   height: 460px            # card height outside panel views
 *   entity: media_player.x   # v10: the media player to follow (none: the one playing)
 *   source: auto             # auto | entity | ipod | webamp | always (ipod / webamp need the M3 add-on)
 *   label_from_track: true   # labels show the current track
 *   cover_desktop: true      # panel views: hide the desktop icons and their margin
 *   color_from_art: true     # background colours follow the cover art
 *   controls: auto           # auto | tap | always | off (see PLAYBACK CONTROLS)
 *   lyrics: true             # one line of synced lyrics under the cassette (see LYRICS),
 *                            # and the microphone / lyrics view (v9)
 *   extra_buttons: true      # v9: Lyrics, Queue, Connect, volume and Full screen buttons
 *   connect_exclude: []      # v9: media player entity ids to leave out of Connect
 *   connect_include: []      # v9: entity ids to show even if the rules would hide them
 *   page_fullscreen: true    # v10: iPhone full screen may hide Home Assistant's header
 *   phone_layout: true       # v11: Spotify-style layout on a phone held upright
 *   home: true               # v11.9: phone home screen when nothing plays (needs Music Assistant)
 *   theme: default           # v11.5: tape_recorder = the Tape Recorder deck on phones (see TAPE RECORDER THEME)
 *                            # v11.16: turntable = a record player in every layout (see TURNTABLE THEME)
 *   turntable_finish: black  # v11.16: black or silver
 *
 * PORT CHANGES (everything else is the original pen)
 *   - three.js comes from a local ES module instead of the jsDelivr script tag.
 *   - Fonts come from local files (FontFace) instead of Google Fonts.
 *   - The canvas fills the card instead of the browser window, and vh units in
 *     the button position became cqh (card height).
 *   - The render loop pauses when the card is off screen or the tab is hidden,
 *     and stops when the card leaves the page (scene kept for a quick return).
 *   - Labels, button text/URL and visibility are configurable; the labels show
 *     the current track, and the button and credit are hidden by default.
 *   - The tape runs only while the chosen player plays (see PLAYER SYNC).
 *   - @property rules (not allowed inside shadow DOM) are registered with
 *     CSS.registerProperty once per page.
 *   - The button glow follows the pointer over the card, not the whole window.
 *   - In a panel view the card grows to the full page height below its top.
 *   - (v8) .stage lets pointer events through (pointer-events: none): it lies on
 *     top of the canvas, so without this, clicks, taps and drags never reached it.
 *
 * CODE MAP
 *   1. Paths + defaults ...... BASE, DEFAULTS
 *   2. Loading ............... loadDeps(), registerProps()
 *   2b. Sources (v10) ........ plainArtist(), F, SOURCES (registry), safe(), readEntity(), entAttrs(),
 *                              entitySource, srcOf(), chooseSource(), isPlaying(), trackWords(), fileOf(),
 *                              urlOf(); rgbToHsl(), hslToRgb()
 *   (Music Assistant, v10) ... isMA(), maTwin(), maQueuePlayer(), callWithResponse(), maQueue(); card: _maQueueFor()
 *   2c. Lyrics + colours (v10) cleanTitle(), parseLrc(), songGuesses(), fetchLyrics(), lyricIndex(), artUrl(),
 *                              mixRgb(), lumRgb(), paletteFrom(), BUILT_IN, engine()
 *   (v10, card) .............. set hass, _call(), _followable(), _entityId(), _connectSource()
 *   (scene additions) ........ trackP(), paintGlow(), setGlow(), setTrack(), setLabels(), setPlaying(), state()
 *   (card additions) ......... _trackInfo(), _syncPlayer(), _labels(), _cover(), _artFor(), _syncArt()
 *   (controls, v8) ........... mp3Kbps(), _setMq(), _fitMq(), _bindTips(), _tipShow(), _tipHide() (v10), _ctlMode(), _bindControls(), _showControls(), _hideControls(),
 *                              _toggleControls(), _armHide(), _control(), _paintControls()
 *   (lyrics, v8) ............. _syncLyrics(), _lyricTick(), _setLyric(), _placeLyrics()
 *   (v9, module) ............. IS_IOS, fmtTime(), ICONS + svgIcon(), recent (Recently played store), fsSheet()
 *   (v9, scene) .............. placeCamera(), setFrame(), setTapeVisible() (glow plane now 240 x 240, v11.3)
 *   (v9, shuffle/repeat) ..... _modes(), _toggleShuffle(), _cycleRepeat(), _paintModes()
 *   (v9, Connect) ............ CONNECT_SKIP, CONNECT_VIA, CONNECT_RANK, niceName(); _speakers(),
 *                              _renderConnect(), _deviceRow(), _connectTo(), _paintDevice()
 *   (v9, card) ............... _src(), _bindExtras(), _bindBar(), _posNow(), _progOn(), _paintProgress(), _seekTo(),
 *                              _seekSeconds(), _volInfo(), _setVolume(), _applyVolume(), _toggleMute(), _paintVolume(),
 *                              _fsApi(), _toggleFs(), _enterFs(), _exitFs(), _pagFs(), _huiRoot(), _paintFs(), _key(),
 *                              _setView(), _arrange(), _bindSheetDrag(), _noteRecent(), _queueData(), _renderQueue(),
 *                              _row(), _setRowArt(), _wantArt(), _recentPlayable(), _playFromRow(), _renderLyrics(),
 *                              _tickLyricsView()
 *   3. The scene ............. buildTape(THREE, canvas, opts)  (the original pen)
 *   4. The card .............. class Cassette3dCard (DOM, config, life cycle, player sync, panel fill, desktop cover, button glow)
 *   5. Styles + markup ....... CARD_CSS, CARD_HTML
 *   (v11.1) .................. _pageTop(), _themeColor()
 *   (v11.5, Tape Recorder) ... loadDeckFont(), vuSvg(), DECK_KEYS, DECK_LEDS, DECK_HTML, DECK_BG, THEME_KEY, CUE_SPEED;
 *                              scene setDeck(); card _themeName(), _setTheme(), _setDeck(), _deckFrame(), _bindDeck(),
 *                              _bindCue(), _cueStart(), _cueTick(), _cueEnd(), _deckPlay(), _deckStop(), _paintDeck(),
 *                              _paintDeckTime(), _wheel(), _deckRun(), _deckFrameTick()
 *   (v11.19) .................. turntable 33 / 45 buttons on one line (both y 738 in TN units); v11.20: START · STOP
 *                              moved down to share their bottom edge (y 712-770, label y 700)
 *   (v11.18) .................. desktop turntable stays above the controls with a panel open (_placeTn);
 *                              ⋯ (.dmore) and its menu move left of the queue / Connect panel
 *   (v11.17) .................. _src() holds the last song through a short idle (TRACK_HOLD_MS, _srcHold, _holdT)
 *   (v11.16, Turntable) ...... TN, TN_FINISH_KEY, TN_RPM_KEY, tnAngle(), tnFrac(), tnX(), tnY(), tnBoxStyle(), tnDots(),
 *                              tnArmSvg(), TN_HTML; card _tnFinish(), _setFinish(), _tnRpm(), _tnStill(), _setTn(),
 *                              _placeTn(), _tnLabel(), _paintTn(), _tnRun(), _tnTick(), _tnBubble(), _bindTn();
 *                              ⋯ menu theme choice (menuitemradio) + desktop .dmore
 *   (v11.15) .................. phone queue: mini player Previous (.mpv), one "Title • Artist" line that scrolls
 *                              (_setMq on .qmini .ti), the Now playing card's bars move while it plays (.eq.on)
 *   (v11.14, Jump back in) ... _songInfo(), _remember(), _lastSong(), _resumeLast(), _resumeTick(); LAST_KEY, LAST_DAYS
 *   (v11.13, This Browser) ... thisBrowser(), _thisBrowserTarget(); device() / devices() / connectTo() entries
 *   (v11.12, like) ........... _likeTarget(), _paintLike(), _like(), _toast(); ICONS heart / heartOn
 *   (v11.11, Home button) .... _homeAvail(), _paintHomeMini(), _homeLeave()
 *   (v11.9, home) ............ _homeWanted(), _bindHome(), _paintHome(), _setHome(), _homeTarget(), _homeLoad(),
 *                              _homeDraw(), _homePlay(); HOME_KEY, HOME_TTL
 *   (v11.8) .................. _bubble() (time over a progress bar while dragged; _dragBar from _bindBar)
 *   (v11.7, page) ............ _pgOk(), _pgOn(), _bindPg(), _onPgScroll(), _paintPg(), _renderPgLyr(), _tickPgLyr()
 *   (v11.6) .................. _fitOne() (the phone's lyric line fits its box)
 *   (v11.4, lyrics sheet) .... _flyText(), _paintOne(), _lyfColour(), _bindLyf(), _openLyf(), _closeLyf(), _renderLyf(),
 *                              _tickLyf(), _paintLyf(), _paintLyfProg(); ICONS expand
 *   (v11.2, sideways) ........ COARSE(), _setLand(), _landFrame(), _landSides() (v11.3), _share(); ICONS share
 *   (v11, phone) ............. _phoneFixed(), _setPhone(), _phoneBottom(), _phoneFrame(), _paintTop(), _paintPhone(), _bindPhone(),
 *                              _openMenu(), _closeMenu(), _clearQueue(), _paintQueueHead(), _phoneQueue(),
 *                              _phoneConnect(); ICONS chevDown, more, wifi, airplay, check
 *   5b. Visual editor (v10) .. EDITOR_TEXT, EDITOR_TOGGLES, editorSchema(), class Cassette3dCardEditor
 *                              (setConfig, set hass, _render, _changed); card: getStubConfig(),
 *                              getConfigElement(), _pageFsOk()
 *   6. Registration .......... customElements.define (card + editor) + window.customCards
 *
 * DEBUGGING TIPS
 *   - Blank card: check the console for a failed import of three.module.min.js
 *     (wrong path or file missing in /config/www/cassette-3d-card/).
 *   - Label in a plain font: the Reenie Beanie file did not load; check
 *     fonts/reenie-beanie-latin-400-normal.woff2 in the Network tab.
 *   - Choppy on a phone: the renderer caps pixel ratio at 2; the loop is
 *     already paused off screen. Fewer cards on the view helps.
 *   - Desktop icons still showing on a panel view: platinum-desktop-icons.js
 *     must be v6+ (it listens for m3-desktop-cover); check el.layout is "panel".
 *   - Background stays violet: el._artUrl is the cover link in use ('' = none
 *     found). A cover on another site needs CORS to be read (no colour otherwise).
 *   - Tape not where the track is: el._tape.state() shows p (0.05-0.95), goal
 *     and the track it follows; track null means the player gives no length.
 *   - Reels never move: el._src() is the song the card follows (null: none).
 *     Its key says which source; for media players el._entityId() is the
 *     player and hass.states[id].state its state. source: always ignores players.
 *   - Following the wrong media player: localStorage c3d-follow (Connect's
 *     pick) beats config entity; removeItem('c3d-follow') clears it.
 *   - iPod / Webamp ignored (M3): window.__cassette3dSources.list.keys() must
 *     include ipod and webamp, else cassette-3d-m3-sources.js is not loaded.
 *   - Queue says "This player doesn't share what plays next" on a Music
 *     Assistant speaker: get_queue failed (not playing from an MA queue).
 *     el._maq shows the last read; el._maq = null reads again.
 *   - Connect did not move the music: the speaker needs a Music Assistant
 *     player (maTwin(hass, id) must not be null); check the console for
 *     "transfer_queue failed".
 *   - Editor blank: it needs Home Assistant's ha-form (always there in the card
 *     editor). The editor's own data: document.querySelector(...) the
 *     <cassette-3d-card-editor>, ._config.
 *   - Phone layout not used: el.hasAttribute('phone') needs a card under 600 px
 *     wide and taller than wide, and phone_layout not false. Sheets in the
 *     wrong place: --c3d-nav-h / --c3d-lyv-top on the element.
 *   - A button dimmed on a media player: it does not report that feature
 *     (el._src().caps, el._modes(el._src()), el._volInfo(el._src())).
 *   - Controls never appear: controls must not be off (el._ctlMode()), and on
 *     touch the press must be a tap (under 6 px of movement and 500 ms); a drag
 *     turns the cassette. Controls never fade: in auto mode they stay up while
 *     nothing is playing, by design.
 *     Also check what is under the pointer: anything over the canvas must have
 *     pointer-events: none (see .stage), or taps never reach the canvas.
 *   - Buttons dimmed: nothing to control (el._src() is null); el._control('play') tests.
 *   - No bitrate under an MP3: the player gave no file link (urlOf), or the
 *     file has no MPEG frame in its first 64 KB after the ID3 tag. Console:
 *     el.constructor.kbps(url) shows what mp3Kbps reads.
 *   - No lyric line: el._lyr is the lookup result ({ status: synced | plain |
 *     instrumental | none | error }); only "synced" shows lines. Check that
 *     lrclib.net is reachable (Network tab); "error" = the lookup failed.
 *   - Lyric line early / late: el._lyrPos is the last position read from the
 *     player; LRCLIB timings can differ a little between releases of a song.
 *   - (v9) Views: el._view is cassette | lyrics | queue; el._setView('queue') opens
 *     the queue. el.hasAttribute('narrow') = phone layout (card under 600 px).
 *   - (v11.17) "Jump back in" flashing between songs: Music Assistant's browser players go idle for ~1 s
 *     between songs. _src() keeps the same player's last song for TRACK_HOLD_MS (2.5 s, el._srcHold) and looks
 *     again when it runs out (el._holdT), so a real stop still shows Jump back in, 2.5 s later.
 *   - (v11.16) Turntable: el._setTheme('turntable'); el.hasAttribute('tn') says if it shows;
 *     el._tnS is its state (spin angle, w = °/s, a = arm angle, lift, key = song, swap, drag).
 *     Frozen record: the loop only runs while el._visible; el._tnRun() restarts it. Wrong place:
 *     el._els.tnBox.style (left/top/width/height), el._arrange(). Label too small or cut: _tnLabel fits
 *     196 / 176 units; it is measured again once the Reenie Beanie font loads.
 *   - (v11.14) Jump back in: JSON.parse(localStorage.getItem('c3d-last')) is what it offers;
 *     el._lastCache = undefined re-reads it; el._resumeAt is a jump still waiting for the song.
 *   - (v11.13) This Browser missing in Connect: window.browser_mod.browserID must match a
 *     media_player's browserID attribute (register the browser in Browser Mod). Greyed: its
 *     Music Assistant copy is unavailable (open Home Assistant in that browser).
 *   - (v11.9) Home screen: el.hasAttribute('home'); el._home (the lists and when they came);
 *     el._home = null reloads them. No home? Check hass.config.components has music_assistant
 *     and that the followed player has no song (el._src()).
 *   - (v11.7) Page under the player: el._els.pg.scrollTop; el.hasAttribute('pgdown') once scrolled.
 *     If the cassette does not follow, check el._pgOk() (phone, player view, no deck, no full screen).
 *   - (v11.5) Tape Recorder: el._setTheme('tape_recorder' | 'default' | 'turntable'); el.hasAttribute('deck')
 *     says if it shows; localStorage.removeItem('c3d-theme') goes back to the card's option.
 *     Window in the wrong place: el.style.getPropertyValue('--dk-y') etc., el._arrange().
 *     Fonts: fonts/tiny5-*.woff2 in the Network tab (only when the deck shows).
 *   - (v11.4) Full-screen lyrics: el._openLyf() / el._closeLyf(); el.hasAttribute('lyf')
 *     says if it is open; the colour is el.style.getPropertyValue('--c3d-lyf-bg').
 *     The phone's one line is el._els.lyOne (dataset.t = what it shows).
 *   - Cassette in the wrong place: el._tape.setFrame(null) puts it back in the
 *     middle; el._arrange() recomputes it for the open view.
 *   - Queue empty: el._queueData(el._src()) shows what the card read; Recently
 *     played: localStorage.getItem('c3d-recent') (removeItem to clear it).
 *   - Header / menu bar stuck hidden on iPhone after full screen: Home Assistant's
 *     hui-root still has class c3d-fs; el._exitFs(), or reload the page.
 *   - A speaker missing from Connect: el._speakers() is the list; check the
 *     player is available, supports play_media, has no _2 ending and is not
 *     hidden in HA, or add it with connect_include. Wrong one shown: connect_exclude.
 *   - No volume bar: el._volInfo(el._src()) says why (can: false on iPhone /
 *     iPad, or a speaker without volume control).
 *   - Use a ?v= value never used before (e.g. today's date): HA lets browsers
 *     cache /local files for 31 days, so a reused number can bring back an old copy.
 *   - Console: document.querySelector('home-assistant') ... find the
 *     <cassette-3d-card> element; el._tape is the scene controls
 *     (start / stop / fit / dispose / setPlaying / setTrack / setLabels / setGlow / state). el._tape.state()
 *     shows play (0-1), the target, and how far the tape has played.
 * ============================================================================
 */

  // ---------- 1. paths + defaults ----------

  // the folder this file was loaded from, so the three.js module and fonts are found next to it
  const BASE = new URL('./', import.meta.url).href;

  const DEFAULTS = {
    label_a: 'Your mixtape (Side A)',
    label_b: 'Your mixtape (Side B)',
    button_text: 'Make a mixtape',
    button_url: 'https://tapes.antery.tech/',
    show_button: false,
    show_credit: false,
    height: '460px',
    source: 'auto',
    label_from_track: true,
    cover_desktop: true,
    color_from_art: true,
    controls: 'auto',
    lyrics: true,
    extra_buttons: true,
    page_fullscreen: true,
    phone_layout: true,
    home: true,                // v11.9: phone home screen (Music Assistant playlists, albums, recent songs) when nothing plays
    theme: 'default',          // v11.5: 'tape_recorder' gives phones the Tape Recorder deck; v11.16: 'turntable' (all layouts). The ⋯ menu can change it per browser
    turntable_finish: 'black', // v11.16: the turntable's finish: 'black' or 'silver' (the ⋯ menu can change it per browser)
  };
  const LYRIC_TICK_MS = 250; // how often the lyric line is checked while playing
  const LYRIC_FLY_MS = 450;  // how long a lyric line takes to fly out / in
  const HIDE_MOUSE_MS = 3000; // auto mode: controls fade this long after the mouse stops moving
  const HIDE_TOUCH_MS = 4000; // controls fade this long after the last tap or button press
  const PROGRESS_MS = 250;    // how often the progress bar moves while the controls show (v9)
  // v11.2: a touch screen without a mouse (phones, tablets): the sideways phone layout is only for these
  const COARSE = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches);
  const NARROW_PX = 600;      // narrower cards use the phone layout: queue sheet, lyrics instead of the cassette (v9)
  const RECENT_KEY = 'c3d-recent'; // localStorage: Recently played (v9)
  const RECENT_MAX = 50;
  const LAST_KEY = 'c3d-last';          // localStorage (v11.14): the last song played here, to jump back in
  const LAST_DAYS = 14;                  // v11.14: how long Jump back in offers it
  const HOME_KEY = 'c3d-home-player'; // localStorage (v11.9): the Music Assistant player the home screen last played on
  const HOME_TTL = 10 * 60 * 1000;      // v11.9: how long the home screen keeps the library lists before asking again
  const THEME_KEY = 'c3d-theme'; // localStorage (v11.5): the theme picked in the ⋯ menu on this browser
  const DECK_BG = 'rgb(44,44,46)'; // v11.5: the deck's body colour (the iPhone status bar in page full screen)
  const CUE_SPEED = 12;          // v11.5: seconds of song per second while REW / FF is held
  const TN_FINISH_KEY = 'c3d-tn-finish'; // localStorage (v11.16): the turntable's finish on this browser: black | silver
  const TN_RPM_KEY = 'c3d-tn-rpm';       // localStorage (v11.16): '33' or '45', how fast the record turns (looks only)
  // v11.16: the turntable drawing, in its own units (viewBox 0 0 1100 800): platter centre and radii, the tonearm's
  // pivot, its length (pivot to needle) and rest angle, and the record's outer / inner groove and label radius.
  const TN = { W: 1100, H: 800, cx: 420, cy: 400, rPlat: 350, rRec: 330, rOut: 318, rIn: 132, rLab: 112, px: 900, py: 170, L: 560, rest: 93 };
  const LYRIC_USER_MS = 3500; // after you scroll the lyrics yourself, they stop following the song this long (v9)

  // iPhone / iPad (including iPads that report a Mac): web pages cannot change music volume there, and an
  // iPhone cannot put a page in real full screen.
  const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // Formats seconds as m:ss (or h:mm:ss).
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = String(sec % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }

  // Flat icons for the right-hand buttons (24 x 24, filled with the button's colour).
  const ICONS = {
    // v11.12: the like button (outline, and filled once the song is in the favourites)
    heart: '<path d="M12 20.3l-1.2-1.1C6 14.9 3 12.2 3 8.9 3 6.2 5.1 4 7.8 4c1.5 0 3 .7 4.2 1.9C13.2 4.7 14.7 4 16.2 4 18.9 4 21 6.2 21 8.9c0 3.3-3 6-7.8 10.3zM7.8 6C6.2 6 5 7.3 5 8.9c0 2.4 2.5 4.7 7 8.7 4.5-4 7-6.3 7-8.7C19 7.3 17.8 6 16.2 6c-1.2 0-2.4.8-2.9 1.9h-2.6C10.2 6.8 9 6 7.8 6z"/>',
    heartOn: '<path d="M12 20.3l-1.2-1.1C6 14.9 3 12.2 3 8.9 3 6.2 5.1 4 7.8 4c1.5 0 3 .7 4.2 1.9C13.2 4.7 14.7 4 16.2 4 18.9 4 21 6.2 21 8.9c0 3.3-3 6-7.8 10.3z"/>',
    // v11.11: a house (the phone's Home button)
    home: '<path d="M12 3.2 3 10.4V21h6.5v-6h5v6H21V10.4zm7 15.8h-2.5v-6h-9v6H5v-7.6l7-5.6 7 5.6z"/>',
    // an upright microphone (capsule, yoke, stand) in the same 2 px line as the other icons
    mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm0 2a1 1 0 0 0-1 1v5a1 1 0 0 0 2 0V6a1 1 0 0 0-1-1zM5 11h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.93V20h3v2H8v-2h3v-2.07A7 7 0 0 1 5 11z"/>',
    queue: '<path d="M4 5h16v2H4zM4 11h16v2H4zM4 17h10v2H4zM17 15.5v5.4a.5.5 0 0 0 .78.42l3.9-2.7a.5.5 0 0 0 0-.84l-3.9-2.7a.5.5 0 0 0-.78.42z"/>',
    volHigh: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.5 8.2a5 5 0 0 1 0 7.6l-1.3-1.5a3 3 0 0 0 0-4.6zM18.3 5a9 9 0 0 1 0 14l-1.3-1.5a7 7 0 0 0 0-11z"/>',
    volLow: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.5 8.2a5 5 0 0 1 0 7.6l-1.3-1.5a3 3 0 0 0 0-4.6z"/>',
    volOff: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.3 9.3l1.4-1.4 2.3 2.3 2.3-2.3 1.4 1.4-2.3 2.3 2.3 2.3-1.4 1.4-2.3-2.3-2.3 2.3-1.4-1.4 2.3-2.3z"/>',
    fsOn: '<path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z"/>',
    expand: '<path d="M14 3h7v7h-2V6.41l-5.29 5.3-1.42-1.42L17.59 5H14zM3 14h2v3.59l5.29-5.3 1.42 1.42L6.41 19H10v2H3z"/>',
    fsOff: '<path d="M8 4h2v6H4V8h4zM14 4h2v4h4v2h-6zM4 14h6v6H8v-4H4zM14 14h6v2h-4v4h-2z"/>',
    close: '<path d="M5.3 6.7l1.4-1.4L12 10.6l5.3-5.3 1.4 1.4L13.4 12l5.3 5.3-1.4 1.4L12 13.4l-5.3 5.3-1.4-1.4L10.6 12z"/>',
    // v9: shuffle (two crossing arrows) and repeat (a loop; repeatOne adds a small 1 inside)
    shuffle: '<path d="M16.5 3.5 20 7l-3.5 3.5V8h-1.2a3 3 0 0 0-2.5 1.3l-4.6 6.9A5 5 0 0 1 4 18.5H3v-2h1a3 3 0 0 0 2.5-1.3l4.6-6.9A5 5 0 0 1 15.3 6h1.2zM3 5.5h1a5 5 0 0 1 4.2 2.3l.8 1.2-1.2 1.8-1.3-1.9A3 3 0 0 0 4 7.5H3zm9.4 9.2 1.2-1.8 1.3 1.9a3 3 0 0 0 2.5 1.2h.1V13.5L21 17l-3.5 3.5V18h-.1a5 5 0 0 1-4.2-2.3z"/>',
    repeat: '<path d="M7 5h10a4 4 0 0 1 4 4v3h-2V9a2 2 0 0 0-2-2H7v2.5L3.5 6 7 2.5zm10 14H7a4 4 0 0 1-4-4v-3h2v3a2 2 0 0 0 2 2h10v-2.5l3.5 3.5-3.5 3.5z"/>',
    repeatOne: '<path d="M7 5h10a4 4 0 0 1 4 4v3h-2V9a2 2 0 0 0-2-2H7v2.5L3.5 6 7 2.5zm10 14H7a4 4 0 0 1-4-4v-3h2v3a2 2 0 0 0 2 2h10v-2.5l3.5 3.5-3.5 3.5zM11 10.3l1.6-1.1H14v5.6h-1.6v-3.9l-1.4.9z"/>',
    // v9 Connect: the button (a phone beside a speaker), and one icon per kind of device
    connect: '<path d="M4 4h9a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v12h7V6zm3.5 1.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm0 3.3a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zm0 1.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM16 6h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4v-2h3V8h-3z"/>',
    speaker: '<path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm0 5a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zm0 2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/>',
    group: '<path d="M10 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h10V5zm5 1.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zm0 4.3a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zm0 2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM2 7a2 2 0 0 1 2-2h2v2H4v10h2v2H4a2 2 0 0 1-2-2z"/>',
    tv: '<path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6zm4 13h8v2H8z"/>',
    browser: '<path d="M5 5h14a1 1 0 0 1 1 1v9H4V6a1 1 0 0 1 1-1zm1 2v6h12V7zM2 17h20v2H2z"/>',
    // v11 phone layout: chevron down (close), three dots (more), Wi-Fi and AirPlay (how a device connects), check
    chevDown: '<path d="M4.3 8.3a1 1 0 0 1 1.4 0L12 14.6l6.3-6.3a1 1 0 1 1 1.4 1.4l-7 7a1 1 0 0 1-1.4 0l-7-7a1 1 0 0 1 0-1.4z"/>',
    more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
    wifi: '<path d="M12 18.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 14a6 6 0 0 1 4.24 1.76l-1.42 1.42a4 4 0 0 0-5.64 0l-1.42-1.42A6 6 0 0 1 12 14zm0-4a10 10 0 0 1 7.07 2.93l-1.41 1.41a8 8 0 0 0-11.32 0l-1.41-1.41A10 10 0 0 1 12 10zm0-4a14 14 0 0 1 9.9 4.1l-1.42 1.41a12 12 0 0 0-16.96 0L2.1 10.1A14 14 0 0 1 12 6z"/>',
    airplay: '<path d="M12 14l6 7H6zM4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1.5l-1.7-2H20V6H4v10h3.2l-1.7 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>',
    check: '<path d="M9.5 16.2 4.8 11.5l-1.4 1.4 6.1 6.1L21 7.5l-1.4-1.4z"/>',
    share: '<path d="M12 2.6l4.7 4.7-1.4 1.4L13 6.4V15h-2V6.4L8.7 8.7 7.3 7.3zM5 11h3v2H6v7h12v-7h-2v-2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>',
  };

  // Connect (v9): integrations whose media players only remote-control a TV or a browser tab and cannot play a
  // music file sent to them; their players are left out of the list (connect_include brings one back).
  const CONNECT_SKIP = new Set(['browser_mod', 'androidtv_remote', 'androidtv', 'samsungtv', 'apple_tv', 'braviatv', 'webostv', 'roku', 'firetv']);
  // How each integration is named under a device (others: the integration id, tidied).
  const CONNECT_VIA = { cast: 'Google Cast', music_assistant: 'Music Assistant', dlna_dmr: 'DLNA', wiim: 'WiiM', linkplay: 'LinkPlay', sonos: 'Sonos', squeezebox: 'Squeezebox', heos: 'HEOS', bluesound: 'Bluesound', yamaha_musiccast: 'MusicCast', bose: 'Bose', spotify: 'Spotify', mpd: 'MPD', snapcast: 'Snapcast', kodi: 'Kodi', plex: 'Plex', jellyfin: 'Jellyfin' };
  // When two players share a name, the one from the earliest integration here is shown.
  const CONNECT_RANK = ['cast', 'music_assistant', 'sonos', 'dlna_dmr', 'wiim', 'linkplay'];
  const PLAY_MEDIA = 512; // media_player feature bit

  // A device name for the list: snake_case names ("bedroom_tv") become words ("Bedroom TV").
  function niceName(n) {
    n = String(n || '');
    if (!/^[a-z0-9_]+$/.test(n) || n.indexOf('_') < 0) return n;
    return n.split('_').filter(Boolean).map((w) => (w === 'tv' ? 'TV' : w[0].toUpperCase() + w.slice(1))).join(' ');
  }
  const svgIcon = (name, cls) => `<svg ${cls ? `class="${cls}" ` : ''}viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  // Recently played (v9): songs as they actually played, newest first, kept in this browser (localStorage)
  // and shared by every cassette card on the page. Each entry: { src: 'ipod' | 'webamp', id, title, artist, art, at }.
  const recent = (() => {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') || []; } catch (e) { list = []; }
    // Saves the list (cover links that only live in this page, blob:, are not kept).
    const save = () => {
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX).map((r) => ({ ...r, art: /^blob:/.test(r.art || '') ? '' : r.art })))); } catch (e) { /* storage full or blocked */ }
    };
    return {
      // The list, newest first.
      all: () => list,
      // Adds a song that started playing (moves it to the top if it was already there).
      add(e) {
        if (!e || !e.title) return;
        const top = list[0];
        if (top && top.src === e.src && top.id === e.id && top.title === e.title) return;
        list = [e, ...list.filter((r) => !(r.src === e.src && r.id === e.id && r.title === e.title))].slice(0, RECENT_MAX);
        save();
      },
      // Fills in the cover of the newest entry once it is known.
      setArt(art) { if (list[0] && art && list[0].art !== art) { list[0].art = art; save(); } },
    };
  })();

  let fsSheetObj = null;
  // The style that page full screen (iPhone) adds to Home Assistant's hui-root: while hui-root has the class c3d-fs,
  // its header (with the M3 menu bar) and the Control Strip are hidden and the view starts at the very top.
  function fsSheet() {
    if (!fsSheetObj) {
      fsSheetObj = new CSSStyleSheet();
      fsSheetObj.replaceSync(`
        :host(.c3d-fs) .header, :host(.c3d-fs) .m3cs { display: none !important; }
        :host(.c3d-fs) hui-view-container { padding-top: 0 !important; padding-bottom: 0 !important; }`);
    }
    return fsSheetObj;
  }

  // ---------- 2. loading ----------

  // Loads three.js and the three font files once per page; every card waits on the same promise.
  function loadDeps() {
    if (window.__cassette3dDeps) return window.__cassette3dDeps;
    const fonts = [
      ['Reenie Beanie', 'fonts/reenie-beanie-latin-400-normal.woff2', '400'],
      ['Geist', 'fonts/geist-latin-500-normal.woff2', '500'],
      ['Geist', 'fonts/geist-latin-600-normal.woff2', '600'],
    ].map(([family, file, weight]) => {
      try {
        const f = new FontFace(family, `url("${BASE}${file}") format("woff2")`, { weight, style: 'normal', display: 'swap' });
        document.fonts.add(f);
        return f.load().catch(() => null);
      } catch (e) { return Promise.resolve(null); }
    });
    window.__cassette3dDeps = import(BASE + 'three.module.min.js').then((THREE) => {
      // the label is redrawn when the handwriting arrives, so the scene need not wait for the fonts
      Promise.all(fonts);
      return THREE;
    });
    return window.__cassette3dDeps;
  }

  // v11.5: loads the Tiny5 pixel font (the Tape Recorder deck's title, artist and time) once per page, in three
  // parts (Latin, Latin Extended, Vietnamese) that the browser only fetches when a character needs them.
  function loadDeckFont() {
    if (loadDeckFont.job) return loadDeckFont.job;
    const LA = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
    const LX = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF';
    const VI = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB';
    const jobs = [];
    ['400', '700'].forEach((w) => [['latin', LA], ['latin-ext', LX], ['vietnamese', VI]].forEach(([sub, range]) => {
      try {
        const f = new FontFace('Tiny5', `url("${BASE}fonts/tiny5-${sub}-${w}-normal.woff2") format("woff2")`, { weight: w, style: 'normal', display: 'swap', unicodeRange: range });
        document.fonts.add(f);
        if (sub === 'latin') jobs.push(f.load().catch(() => null));
      } catch (e) { /* no FontFace: the deck falls back to a monospace font */ }
    }));
    loadDeckFont.job = Promise.all(jobs);
    return loadDeckFont.job;
  }

  // v11.5: one VU meter for the Tape Recorder deck (SVG, 120 x 70): a cream face, the dB scale with the red zone,
  // "VU", and a needle (.ndl) the card turns round its pivot below the face (60, 80).
  function vuSvg(id) {
    const cx = 60, cy = 80, at = (a, r) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)].map((v) => v.toFixed(1));
    const marks = [[-46, '20'], [-33, '10'], [-25, ''], [-17, '5'], [-7, '3'], [-1, ''], [5, '1'], [13, '0', 1], [22, '', 1], [31, '', 1], [42, '3', 1]];
    let ticks = '', nums = '';
    marks.forEach(([a, t, red]) => {
      const [x1, y1] = at(a, 50), [x2, y2] = at(a, 56);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${red ? '#c8302a' : '#2b2420'}" stroke-width="1.1"/>`;
      if (t) { const [x, y] = at(a, 62); nums += `<text x="${x}" y="${(+y + 2.5).toFixed(1)}" fill="${red ? '#c8302a' : '#2b2420'}">${t}</text>`; }
    });
    for (let a = -44; a <= 44; a += 4) { const [x1, y1] = at(a, 52), [x2, y2] = at(a, 54); ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2b2420" stroke-width=".5" opacity=".6"/>`; }
    const [ax, ay] = at(-46, 50), [bx, by] = at(13, 50), [rx, ry] = at(46, 50);
    return `<svg viewBox="0 0 120 70" aria-hidden="true"><defs><radialGradient id="${id}f" cx="50%" cy="75%" r="80%"><stop offset="0" stop-color="#fbf1d6"/><stop offset=".6" stop-color="#efdcaf"/><stop offset="1" stop-color="#c8ad7c"/></radialGradient><clipPath id="${id}c"><rect x="2" y="2" width="116" height="66" rx="4"/></clipPath></defs>`
      + `<rect x="2" y="2" width="116" height="66" rx="4" fill="url(#${id}f)"/><g clip-path="url(#${id}c)">`
      + `<path d="M${ax} ${ay}A50 50 0 0 1 ${bx} ${by}" fill="none" stroke="#2b2420" stroke-width=".9"/><path d="M${bx} ${by}A50 50 0 0 1 ${rx} ${ry}" fill="none" stroke="#c8302a" stroke-width="3"/>`
      + ticks + `<g font-family="Geist, system-ui, sans-serif" font-weight="600" font-size="7" text-anchor="middle">${nums}<text x="12" y="32" font-size="9" fill="#2b2420">−</text><text x="108" y="32" font-size="9" fill="#c8302a">+</text><text x="60" y="50" font-size="11" fill="#2b2420" letter-spacing="1">VU</text></g>`
      + `<g class="ndl" transform="rotate(-52 60 80)"><line x1="60" y1="80" x2="60" y2="17" stroke="#151210" stroke-width="1.1" stroke-linecap="round"/></g>`
      + `<ellipse cx="60" cy="70" rx="15" ry="9" fill="#2a241f"/></g><rect x="2" y="2" width="116" height="66" rx="4" fill="none" stroke="rgba(0,0,0,.35)"/></svg>`;
  }

  // Registers the button's animatable custom properties (the pen's @property rules) once per page.
  function registerProps() {
    if (!window.CSS || !CSS.registerProperty || registerProps.done) return;
    registerProps.done = true;
    [['--c', '<number>', '0'], ['--near', '<number>', '0'], ['--a', '<angle>', '220deg']].forEach(([name, syntax, initialValue]) => {
      try { CSS.registerProperty({ name, syntax, inherits: true, initialValue }); } catch (e) { /* already registered */ }
    });
  }

  // ---------- 2b. sources: where the song comes from ----------

  // An artist name in sorted form ("Weeknd, The") the usual way round ("The Weeknd"), as Now Playing shows it (v9).
  function plainArtist(n) {
    return String(n || '').trim().replace(/^(.+),\s*(The|A|An)$/i, '$2 $1');
  }

  // Home Assistant media_player feature bits (MediaPlayerEntityFeature).
  const F = { PAUSE: 1, SEEK: 2, VOLUME_SET: 4, VOLUME_MUTE: 8, PREV: 16, NEXT: 32, PLAY_MEDIA: 512, STOP: 4096, PLAY: 16384, SHUFFLE: 32768, REPEAT: 262144 };
  const FOLLOW_KEY = 'c3d-follow'; // localStorage: the media player picked in Connect (this browser)
  const HAS_TRACK_STATES = ['playing', 'paused', 'buffering', 'on'];
  const TRACK_HOLD_MS = 2500; // v11.17: how long a player that drops its song for a moment (between songs) keeps showing it

  // The source registry, shared by every card on the page. The card brings the media_player source ("entity");
  // other files add theirs with window.__cassette3dSources.register(source) (M3 RetroBoot: cassette-3d-m3-sources.js
  // adds "ipod" and "webamp"). Either file may load first, so both create it the same way.
  const SOURCES = (() => {
    const R = window.__cassette3dSources || (window.__cassette3dSources = { list: new Map() });
    // Adds or replaces a source by its key and tells every card on the page to look again.
    if (!R.register) R.register = (src) => { R.list.set(src.key, src); window.dispatchEvent(new CustomEvent('cassette-3d-sources')); };
    return R;
  })();

  // Runs a source method and returns null if it throws (a player that is half-loaded must not break the card).
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  // Reads one Home Assistant media player into the card's song shape, or null when it is missing or unavailable.
  function readEntity(hass, id) {
    const st = hass && id && hass.states[id];
    if (!st || st.state === 'unavailable' || st.state === 'unknown') return null;
    const a = st.attributes || {}, f = a.supported_features || 0;
    const dur = Number(a.media_duration) || 0;
    // the position is reported with a timestamp, so while playing it is moved on to now
    let pos = a.media_position != null ? Number(a.media_position) : null;
    if (pos != null && st.state === 'playing' && a.media_position_updated_at) pos += (Date.now() - Date.parse(a.media_position_updated_at)) / 1000;
    if (pos != null && dur > 0) pos = Math.min(Math.max(0, pos), dur);
    return { key: 'entity', entity: id, name: a.friendly_name || id, playing: st.state === 'playing',
      hasTrack: !!a.media_title && HAS_TRACK_STATES.indexOf(st.state) >= 0,
      title: a.media_title || '', artist: plainArtist(a.media_artist || a.media_album_artist), album: a.media_album_name || '',
      pos: pos, dur: dur,
      caps: { play: !!(f & (F.PAUSE | F.PLAY)), prev: !!(f & F.PREV), next: !!(f & F.NEXT), seek: !!(f & F.SEEK) && dur > 0 } };
  }

  // ---------- Music Assistant (v10, phase 3) ----------

  // Whether a media player comes from the Music Assistant integration.
  function isMA(hass, id) { const r = hass && hass.entities && hass.entities[id]; return !!(r && r.platform === 'music_assistant'); }

  // The Music Assistant player for a device: the player itself, or the available Music Assistant player with the same
  // name (Music Assistant adds its own copy of each Cast / DLNA speaker, often ending in _2; some have two). When there
  // are several, the one playing the same song wins, then one playing or paused, then the first. null if there is none.
  function maTwin(hass, id) {
    const S = hass && hass.states;
    if (!S || !S[id]) return null;
    if (isMA(hass, id)) return id;
    const me = S[id].attributes || {}, name = String(me.friendly_name || '').toLowerCase();
    const twins = Object.keys(S).filter((x) => x.startsWith('media_player.') && isMA(hass, x) && S[x].state !== 'unavailable' &&
      String((S[x].attributes || {}).friendly_name || '').toLowerCase() === name);
    const busy = (x) => S[x].state === 'playing' || S[x].state === 'paused';
    return twins.find((x) => busy(x) && me.media_title && S[x].attributes.media_title === me.media_title) || twins.find(busy) || twins[0] || null;
  }

  // The Music Assistant player that plays a Music Assistant queue for this device, or null. A Music Assistant player
  // playing an outside source (Spotify Connect, AirPlay) reports active_queue: null: it has no queue to read or move,
  // so the card treats it like any other player. (No active_queue attribute at all, as in older versions: assume a queue.)
  function maQueuePlayer(hass, id) {
    const ma = maTwin(hass, id), st = ma && hass.states[ma];
    if (!st || (st.state !== 'playing' && st.state !== 'paused')) return null; // an idle twin has nothing to read or move
    return (st.attributes || {}).active_queue !== null ? ma : null;
  }

  // Calls a Home Assistant action that sends data back (Music Assistant's get_queue): the response for that player.
  function callWithResponse(hass, domain, service, data, id) {
    return hass.callWS({ type: 'call_service', domain, service, service_data: data || {}, target: { entity_id: id }, return_response: true })
      .then((r) => (r && r.response && r.response[id]) || null);
  }

  // Reads a Music Assistant player's queue: its name and up to 40 songs after the current one (title, artists,
  // cover). Older Home Assistant versions only give the next song (no limit / offset): then that one alone.
  async function maQueue(hass, id) {
    const d = await callWithResponse(hass, 'music_assistant', 'get_queue', {}, id);
    if (!d) throw new Error('no queue');
    let items = null;
    if (d.current_index != null) {
      items = await callWithResponse(hass, 'music_assistant', 'get_queue', { limit: 40, offset: d.current_index + 1 }, id)
        .then((x) => (x && Array.isArray(x.queue_items) ? x.queue_items : null)).catch(() => null);
    }
    // One queue row: the song's own name and artists when Music Assistant knows them, else the queue item's name.
    const row = (q) => {
      const m = q.media_item || {};
      const artist = (m.artists || []).map((a) => a && a.name).filter(Boolean).join(', ');
      return { title: m.name || q.name || '', artist: plainArtist(artist), art: m.image || (m.album && m.album.image) || '', key: 'ma:' + q.queue_item_id, dur: +q.duration || +m.duration || 0 };
    };
    const next = items ? items.map(row) : d.next_item ? [row(d.next_item)] : [];
    return { name: d.name || '', next, sig: `${d.current_index}|${d.items}|${next.length}|${next[0] ? next[0].key : ''}` };
  }

  // The followed media player's attributes and feature bits.
  function entAttrs(card, src) {
    const st = card._hass && src && card._hass.states[src.entity];
    const a = (st && st.attributes) || {};
    return { a, f: a.supported_features || 0 };
  }

  // The built-in source: any Home Assistant media player (config entity, the one picked in Connect, or the first
  // one playing). Every source has these methods; the card calls them through srcOf(src.key).
  const entitySource = {
    key: 'entity',
    // The song on the followed player (null if none can be followed).
    read: (card) => readEntity(card._hass, card._entityId()),
    // Play / pause, next or previous through Home Assistant's media_player actions.
    control(card, src, what) {
      card._call(what === 'play' ? 'media_play_pause' : what === 'next' ? 'media_next_track' : 'media_previous_track', {}, src.entity);
    },
    // Jumps to `sec` seconds.
    seek(card, src, sec) { if (src.caps.seek) card._call('media_seek', { seek_position: Math.round(sec * 10) / 10 }, src.entity); },
    // { can, level 0-1, back: level to return to after mute, throttle: send at most every 200 ms }.
    volume(card, src) {
      const { a, f } = entAttrs(card, src);
      const level = a.volume_level != null ? +a.volume_level : 0;
      return { can: !!(f & F.VOLUME_SET) && a.volume_level != null, level: a.is_volume_muted ? 0 : level, back: level || 0.5, throttle: true };
    },
    // Sets the volume; 0 mutes where the player can mute, and a mute is lifted when the volume goes up again.
    setVolume(card, src, v) {
      const { a, f } = entAttrs(card, src);
      if (v <= 0 && (f & F.VOLUME_MUTE)) { card._call('volume_mute', { is_volume_muted: true }, src.entity); return; }
      if (a.is_volume_muted && (f & F.VOLUME_MUTE)) card._call('volume_mute', { is_volume_muted: false }, src.entity);
      card._call('volume_set', { volume_level: Math.round(v * 100) / 100 }, src.entity);
    },
    // Shuffle and repeat as the player reports them; each button only where the player supports it.
    modes(card, src) {
      const { a, f } = entAttrs(card, src);
      const canShuffle = !!(f & F.SHUFFLE), canRepeat = !!(f & F.REPEAT);
      return { can: canShuffle || canRepeat, canShuffle, canRepeat, shuffle: !!a.shuffle, repeat: a.repeat === 'one' || a.repeat === 'all' ? a.repeat : 'off', one: true };
    },
    // Turns shuffle on or off.
    setShuffle(card, src, on) { card._call('shuffle_set', { shuffle: on }, src.entity); },
    // Sets repeat to 'off', 'all' or 'one'.
    setRepeat(card, src, want) { card._call('repeat_set', { repeat: want }, src.entity); },
    // The cover: the player's entity_picture (served by Home Assistant on the same address).
    art(card, src) {
      const { a } = entAttrs(card, src);
      return artUrl(a);
    },
    // A Recently played id that can play the song again: [player, content type, content id] as JSON.
    recentId(card, src) {
      const { a } = entAttrs(card, src);
      return a.media_content_id ? JSON.stringify([src.entity, a.media_content_type || 'music', String(a.media_content_id)]) : '';
    },
    // A Recently played song can play again if its player is there and can be sent a song.
    recentPlayable(card, r) {
      const x = safe(() => JSON.parse(r.id)), st = x && card._hass && card._hass.states[x[0]];
      return !!(st && st.state !== 'unavailable' && ((st.attributes.supported_features || 0) & F.PLAY_MEDIA) && x[2]);
    },
    // Plays a Recently played song again on the player it played on.
    playRecent(card, id) {
      const x = JSON.parse(id);
      card._call('play_media', { media_content_type: x[1], media_content_id: x[2] }, x[0]);
    },
    // The queue: Now playing, then what Music Assistant plays next (read with get_queue when the panel opens, and
    // again on each new song). Other players don't share their queue: Now playing only. Rows cannot be tapped:
    // Home Assistant has no action to jump to a song in the queue.
    queue(card, src) {
      if (!src.hasTrack) return null;
      // Spotify (cast from the app, or Spotify Connect through Music Assistant) keeps what plays next in the Spotify app
      const H = card._hass, tw = maTwin(H, src.entity);
      const spotify = [src.entity, tw].filter(Boolean).some((id) => {
        const a = (H.states[id] && H.states[id].attributes) || {};
        return /spotify/i.test(`${a.source || ''} ${a.app_name || ''} ${a.media_content_id || ''}`);
      });
      const base = { sig: `ent|${src.entity}|${src.title}|${src.artist}`, context: niceName(src.name), current: { title: src.title, artist: src.artist, art: '' },
        next: [], none: spotify ? 'What plays next is in the Spotify app.' : 'This player doesn’t share what plays next.' };
      const ma = maQueuePlayer(H, src.entity);
      if (!ma) return base;
      const Q = card._maQueueFor(ma, src);
      if (!Q || Q.status === 'loading') return { ...base, sig: base.sig + '|loading', none: 'Loading the queue…' };
      if (Q.status !== 'ok') return { ...base, sig: base.sig + '|none' };
      return { ...base, sig: base.sig + '|' + Q.sig, context: Q.name || base.context, next: Q.next, none: 'Nothing after this song.' };
    },
    // Where the music plays: the followed player.
    device(card, src) {
      const id = (src && src.entity) || card._entityId();
      if (!id) return null;
      const tb = thisBrowser(card._hass); // v11.13
      if (tb && tb.id && (id === tb.id || id === tb.ma)) return { id, name: 'This Browser', kind: 'browser', via: tb.ma ? 'Music Assistant' : 'Browser Mod' };
      const sp = card._speakers().find((x) => x.id === id);
      const a = (card._hass && card._hass.states[id] && card._hass.states[id].attributes) || {};
      const plat = ((card._hass && card._hass.entities && card._hass.entities[id]) || {}).platform || '';
      return sp || { id, name: niceName(a.friendly_name || id.split('.')[1]), via: CONNECT_VIA[plat] || niceName(plat) || '', kind: 'speaker' };
    },
    // The players Connect can switch to (the one playing now left out, also under its other integration's name).
    // While a Music Assistant queue plays, the note says the music moves to Music Assistant speakers.
    devices(card, cur) {
      const name = cur ? cur.name.toLowerCase() : null;
      const list = card._speakers().filter((x) => !cur || (x.id !== cur.id && x.name.toLowerCase() !== name));
      // v11.13: This Browser first (unless it is the device now)
      const tb = thisBrowser(card._hass);
      if (tb && !(cur && cur.kind === 'browser' && cur.name === 'This Browser')) {
        list.unshift({ id: tb.id, name: 'This Browser', kind: 'browser', via: tb.ma ? 'Music Assistant' : tb.id ? 'Browser Mod' : '', off: !tb.ok, note: tb.note });
      }
      const src = card._src(), moving = !!(src && src.key === 'entity' && src.hasTrack && maQueuePlayer(card._hass, src.entity));
      return { list, title: moving ? 'Select a device' : 'Select a player',
        tip: moving ? 'Music Assistant speakers: the music moves there and carries on. Other players: the card shows and controls that player instead.' : '' };
    },
    // Moves a playing Music Assistant queue to the chosen speaker (its Music Assistant player) and follows it there;
    // otherwise just follows the chosen player. The choice is kept in this browser.
    connectTo(card, id) {
      const H = card._hass, src = card._src();
      const from = src && src.key === 'entity' && src.hasTrack ? maQueuePlayer(H, src.entity) : null;
      let to = from ? maTwin(H, id) : null;
      if (to && H.states[to] && H.states[to].state === 'unavailable') to = null; // v11.13: e.g. This Browser not reachable yet
      const move = !!(from && to && to !== from), follow = move ? to : id;
      try { localStorage.setItem(FOLLOW_KEY, follow); } catch (e) { /* storage blocked: this page only */ }
      card._picked = follow; card._auto = null; card._maq = null;
      if (move) {
        Promise.resolve().then(() => H.callWS({ type: 'call_service', domain: 'music_assistant', service: 'transfer_queue',
          service_data: { source_player: from, auto_play: !!src.playing }, target: { entity_id: to } }))
          .catch((e) => console.warn('[cassette-3d-card] transfer_queue failed', e));
      }
    },
    tip: 'The card shows and controls the player you pick. Players come from your media integrations in Home Assistant; new ones show up here on their own.',
  };

  // v11.13: "This Browser": the Browser Mod media player of the browser showing the card (its browserID attribute
  // matches window.browser_mod.browserID). { id, ma (its Music Assistant player, if Music Assistant has it and can
  // reach it), ok (it can play now), note (why not) }, or null without Browser Mod. A browser Browser Mod has not
  // registered has no player: { id: '', ok: false, note }.
  function thisBrowser(h) {
    const bm = window.browser_mod, bid = bm && bm.browserID;
    if (!h || !h.states || !bid) return null;
    const S = h.states, R = h.entities || {};
    const id = Object.keys(S).find((x) => x.startsWith('media_player.') && (R[x] || {}).platform === 'browser_mod' && (S[x].attributes || {}).browserID === bid);
    if (!id) return { id: '', ma: null, ok: false, note: 'Register this browser in Browser Mod to play here' };
    const up = (x) => !!(x && S[x] && S[x].state !== 'unavailable' && S[x].state !== 'unknown');
    const tw = maTwin(h, id), ma = tw && tw !== id && up(tw) ? tw : null;
    return { id, ma, ok: !!ma || up(id), note: ma || up(id) ? '' : 'Open Home Assistant here to play' };
  }

  // The source object for a key ('entity' or a registered one), or null.
  function srcOf(key) { return key === 'entity' ? entitySource : SOURCES.list.get(key) || null; }

  // Picks the song the cassette follows. source: auto — a song playing in this browser (a registered source such
  // as the iPod or Webamp) first, then the media player; then one paused with a track; then a media player you
  // chose (config entity or Connect) even with nothing on it. source: entity / ipod / webamp — only that one.
  function chooseSource(card, mode) {
    const local = [...SOURCES.list.values()].filter((x) => x.key !== 'entity' && (mode === 'auto' || mode === x.key));
    const reads = local.map((x) => safe(() => x.read(card))).filter(Boolean);
    const ent = mode === 'auto' || mode === 'entity' ? safe(() => entitySource.read(card)) : null;
    return reads.find((r) => r.playing) || (ent && ent.playing ? ent : null) || reads.find((r) => r.hasTrack) ||
      (ent && (ent.hasTrack || card._entExplicit) ? ent : null) || null;
  }

  // Says whether the tape should run, from the card's source setting.
  function isPlaying(mode, src) {
    if (mode === 'always') return true;
    return !!(src && src.playing);
  }

  // The words for the paper label: "Artist\nTrack Title" (artist on a small line above; the paper cuts each line with … if too long).
  function trackWords(src) {
    if (!src || !src.hasTrack || !src.title) return '';
    return (src.artist || '') + '\n' + src.title;
  }

  // The file name the followed player is playing ('' when unknown, e.g. a speaker).
  function fileOf(src) {
    const S = src && srcOf(src.key);
    return (S && S.file && safe(() => S.file(src))) || '';
  }

  // The link of the file the followed player is playing ('' when unknown).
  function urlOf(src) {
    const S = src && srcOf(src.key);
    return (S && S.url && safe(() => S.url(src))) || '';
  }

  // ---------- 2c. lyrics and cover colours (built in, v10 phase 2) ----------
  // The same LRCLIB lookup and cover sampler as M3 RetroBoot's Now Playing engine, so the card needs nothing
  // else. When that engine is on the page, engine() returns it instead, so the dashboard keeps one shared cache.

  // Strips "Remastered", "Live" and similar tags so lyric lookups match.
  const cleanTitle = (t) => (t || '')
    .replace(/\s*[-–—]\s*(\d{4}\s+)?(remaster(ed)?|mono|stereo|single version|radio edit|live)\b.*$/i, '')
    .replace(/\s*[([](\d{4}\s+)?(remaster(ed)?|mono|stereo|single version|radio edit|live|feat\.?|ft\.?)[^)\]]*[)\]]/gi, '')
    .trim();

  // Turns LRC text ([mm:ss.xx] lines) into [{ t, text }], sorted by time.
  function parseLrc(lrc) {
    const out = [];
    for (const raw of (lrc || '').split(/\r?\n/)) {
      const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
      if (!stamps.length) continue;
      const text = raw.replace(/\[[^\]]*\]/g, '').trim();
      for (const m of stamps) out.push({ t: +m[1] * 60 + +m[2], text: text || '♪' });
    }
    return out.sort((a, b) => a.t - b.t);
  }

  // Title / artist guesses for a lookup: the tags, then "Artist - Title" file names (track numbers stripped).
  function songGuesses(title, artist) {
    const t0 = cleanTitle((title || '').replace(/\.(mp3|flac|m4a|aac|ogg|wav|opus)$/i, '').replace(/_/g, ' ')
      .replace(/^\s*(\d{1,3}\s*[-.)]\s*|0\d\s+)/, '').trim());
    const a0 = (artist || '').split(/,|&| feat\.? | ft\.? /i)[0].trim();
    const out = [{ t: t0, a: a0 }];
    const m = t0.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m) out.push({ t: cleanTitle(m[2]), a: m[1].trim() });
    return out.filter((g) => g.t);
  }

  const lyricCache = new Map(); // "artist|title" -> Promise of { status: synced | plain | instrumental | none | error, lines }
  // Looks a song up on LRCLIB (exact match, then search, then title + length); kept per song for the page.
  function fetchLyrics({ title, artist, album, duration }) {
    const key = `${artist}|${title}`.toLowerCase();
    if (lyricCache.has(key)) return lyricCache.get(key);
    const guesses = songGuesses(title, artist);
    // Turns an LRCLIB record into the card's lyrics shape.
    const toResult = (j) => {
      if (!j) return { status: 'none', lines: [] };
      if (j.instrumental) return { status: 'instrumental', lines: [] };
      if (j.syncedLyrics) return { status: 'synced', lines: parseLrc(j.syncedLyrics) };
      if (j.plainLyrics) return { status: 'plain', lines: j.plainLyrics.split(/\r?\n/).map((x) => ({ t: -1, text: x.trim() || ' ' })) };
      return { status: 'none', lines: [] };
    };
    const good = (j) => j && (j.syncedLyrics || j.plainLyrics || j.instrumental);
    const near = (x, tol) => !duration || !x.duration || Math.abs(x.duration - duration) < tol;
    const job = (async () => {
      for (const { t, a } of guesses) {
        if (!a) continue;
        const q = new URLSearchParams({ track_name: t, artist_name: a });
        if (album) q.set('album_name', album);
        if (duration) q.set('duration', String(Math.round(duration)));
        const r = await fetch(`https://lrclib.net/api/get?${q}`);
        const j = r.ok ? await r.json() : null;
        if (good(j)) return toResult(j);
        const sr = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: t, artist_name: a })}`);
        const list = sr.ok ? await sr.json() : [];
        const hit = list.find((x) => x.syncedLyrics && near(x, 8)) || list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics);
        if (hit) return toResult(hit);
      }
      // no artist tag: match the title and the song length instead, only when the length is known (within 2 s)
      if (duration && guesses.length) {
        const g = guesses[guesses.length - 1];
        const sr = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ track_name: g.t })}`);
        const list = sr.ok ? await sr.json() : [];
        const hit = list.find((x) => x.syncedLyrics && near(x, 2)) || list.find((x) => x.plainLyrics && near(x, 2));
        if (hit) return toResult(hit);
      }
      return toResult(null);
    })().catch((e) => { console.warn('[cassette-3d-card] lyrics lookup failed:', e); lyricCache.delete(key); return { status: 'error', lines: [] }; });
    lyricCache.set(key, job);
    return job;
  }

  // The index of the synced lyric line playing at `pos` seconds (-1 before the first).
  function lyricIndex(lyr, pos) {
    if (!lyr || lyr.status !== 'synced') return -1;
    let i = -1;
    for (let k = 0; k < lyr.lines.length; k++) { if (lyr.lines[k].t <= pos + 0.25) i = k; else break; }
    return i;
  }

  // A player's cover link: Home Assistant's same-address copy when there is one.
  const artUrl = (a) => (a && (a.entity_picture_local || a.entity_picture)) || '';

  // Mixes two [r,g,b] colours.
  const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // Relative lightness of an [r,g,b] colour (0-1).
  const lumRgb = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  const paletteCache = new Map(); // cover link -> Promise of { hi } or null
  // Samples a cover (24 x 24) and picks its main colour, weighting colourful pixels: { hi: [r,g,b] }, or null.
  function paletteFrom(url) {
    if (!url) return Promise.resolve(null);
    if (paletteCache.has(url)) return paletteCache.get(url);
    const job = new Promise((resolve) => {
      const img = new Image();
      if (!url.startsWith('/')) img.crossOrigin = 'anonymous'; // other sites must allow it (CORS), or there is no colour
      img.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = c.height = 24;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(img, 0, 0, 24, 24);
          const d = x.getImageData(0, 0, 24, 24).data, buckets = new Map();
          for (let i = 0; i < d.length; i += 4) {
            const px = [d[i], d[i + 1], d[i + 2]];
            const mx = Math.max(...px), mn = Math.min(...px), l = (mx + mn) / 510, sat = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
            const w = 0.15 + sat * (1 - Math.abs(l - 0.5) * 1.6);
            const key = px.map((v) => v >> 5).join(',');
            const b = buckets.get(key) || { w: 0, c: [0, 0, 0], n: 0 };
            b.w += w; b.n++; b.c = b.c.map((v, k) => v + px[k]); buckets.set(key, b);
          }
          const best = [...buckets.values()].sort((p1, p2) => p2.w - p1.w)[0];
          let hi = best.c.map((v) => Math.round(v / best.n));
          for (let i = 0; i < 8 && lumRgb(hi) > 0.42; i++) hi = mixRgb(hi, [0, 0, 0], 0.18);
          resolve({ hi });
        } catch (e) { resolve(null); } // a cover from another site without CORS cannot be read
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    paletteCache.set(url, job);
    return job;
  }

  const BUILT_IN = { fetchLyrics, lyricIndex, paletteFrom, artUrl };
  // The lyrics / colour helpers to use: M3's Now Playing engine when it is on the page (shared caches), else the card's own.
  function engine() {
    const C = window.__m3NowPlaying && window.__m3NowPlaying.core;
    return C && C.fetchLyrics && C.lyricIndex && C.paletteFrom ? C : BUILT_IN;
  }

  const kbpsCache = new Map(); // file link (without query) -> Promise of "320 kbps" / "245 kbps VBR" / ''
  // Reads an MP3's bitrate from its first MPEG frame (and the Xing / VBRI header of VBR files).
  function mp3Kbps(url) {
    const key = url.split('?')[0];
    if (kbpsCache.has(key)) return kbpsCache.get(key);
    const KBPS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
    const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
    // fetches bytes [from, from+len) of the file
    const grab = (from, len) => fetch(url, { headers: { Range: `bytes=${from}-${from + len - 1}` }, cache: 'force-cache' })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => new Uint8Array(b));
    const job = (async () => {
      let base = 0, b = await grab(0, 65536);
      if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) { // "ID3": skip the tag (often holds the cover)
        base = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127)) + (b[5] & 16 ? 10 : 0);
        b = base + 4096 <= b.length ? b.subarray(base) : await grab(base, 16384);
      }
      for (let i = 0; i + 4 < b.length; i++) {
        if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
        const ver = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3, bi = b[i + 2] >> 4, si = (b[i + 2] >> 2) & 3;
        if (ver === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) continue; // want a valid MPEG Layer III header
        const v1 = ver === 3, rate = RATES[ver][si], mono = (b[i + 3] >> 6) === 3;
        const spf = v1 ? 1152 : 576, cbr = KBPS[v1 ? 1 : 2][bi];
        const u32 = (o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
        const tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
        const x = i + 4 + (v1 ? (mono ? 17 : 32) : (mono ? 9 : 17));
        let frames = 0, bytes = 0, vbr = false;
        if (x + 16 < b.length && (tag(x) === 'Xing' || tag(x) === 'Info')) {
          vbr = tag(x) === 'Xing';
          const fl = u32(x + 4); let o = x + 8;
          if (fl & 1) { frames = u32(o); o += 4; }
          if (fl & 2) bytes = u32(o);
        } else if (i + 50 < b.length && tag(i + 36) === 'VBRI') { vbr = true; bytes = u32(i + 46); frames = u32(i + 50); }
        if (vbr && frames && bytes) return `${Math.round((bytes * 8) / ((frames * spf) / rate) / 1000)} kbps VBR`;
        return vbr ? 'VBR' : `${cbr} kbps`;
      }
      return '';
    })().catch(() => '');
    kbpsCache.set(key, job);
    return job;
  }

  // Converts [r,g,b] (0-255) to [hue 0-360, saturation 0-1, lightness 0-1].
  function rgbToHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  }

  // Converts hue (0-360), saturation and lightness (0-1) to [r,g,b] (0-255).
  function hslToRgb(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r, g, b].map((v) => Math.round((v + m) * 255));
  }

  // ---------- 3. the scene: the original pen by Lucy Bichakhchyan ----------
  // Every part is built in code with three.js, so the card uses no pictures and no model files.
  // One unit is one centimetre, and the sizes follow a real compact cassette:
  // 10 wide, 6.4 tall, 0.9 deep, and 1.2 deep at the thicker part round the head.

  // Builds the cassette in the given canvas and returns start / stop / fit / dispose / setPlaying / setTrack / setLabels / setGlow / state.
  function buildTape(THREE, canvas, opts) {
    'use strict';
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var deckPose = false; // card (v11.5): the Tape Recorder deck (setDeck)

    var W = 10.04, H = 6.38, D = 0.87, HEAD_D = 1.2;
    var WALL = 0.1;                        // how thick the plastic is
    var HUB_X = 2.125, HUB_Y = 0.2;        // the middle of each reel
    var HUB_R = 1.05;                      // the hub the tape is wound on
    var PACK_MAX = 2.5;                    // a full reel of tape
    var ROLL_X = 4.15, ROLL_Y = -2.45, ROLL_R = 0.33;   // the two tape guides near the bottom corners
    var TAPE_Y = -2.86;                    // where the tape runs past the head

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(26, 1, 1, 200);

    // ---------- the room the plastic reflects: a dark box with a few soft lamps ----------
    function makeRoom() {
      var room = new THREE.Scene();
      room.add(new THREE.Mesh(new THREE.BoxGeometry(60, 40, 60), new THREE.MeshBasicMaterial({ color: 0x121116, side: THREE.BackSide })));
      // one flat glowing panel in the room, facing the cassette
      function lamp(color, strength, w, h, x, y, z) {
        var m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide });
        var p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
        p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
      }
      lamp(0xffffff, 7, 22, 5, 0, 18, 8);       // a long lamp above
      lamp(0xffffff, 5, 4, 16, -25, 3, 10);      // a tall lamp on the left
      lamp(0xffffff, 3, 3, 12, 25, 5, 12);       // a tall lamp on the right
      lamp(0xbfa6f2, 2.5, 14, 3, 6, -17, 8);       // a lilac lamp below
      lamp(0xffffff, 3, 5, 12, -22, 6, -18);       // a lamp behind, for the back of the cassette
      var pm = new THREE.PMREMGenerator(renderer);
      var tex = pm.fromScene(room, 0.02).texture;
      pm.dispose();
      return tex;
    }
    scene.environment = makeRoom();

    // one main lamp from the upper left, a weaker one from behind, and very little light from everywhere else,
    // so white and metal parts keep their shape and never burn out
    var key = new THREE.DirectionalLight(0xfff6ec, 0.72); key.position.set(-5, 9, 12); scene.add(key);
    var back = new THREE.DirectionalLight(0xe9e4ff, 0.45); back.position.set(6, 4, -12); scene.add(back);
    scene.add(new THREE.AmbientLight(0xffffff, 0.07));

    // ---------- small pictures drawn in code ----------
    function draw(w, h, fn) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      fn(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c); t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    }
    // a seeded random number, so the scratches are the same on every visit
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

    // fine scratches on the plastic, as light lines on a clear picture
    var scratch = draw(1024, 1024, function (g, w, h) {
      for (var i = 0; i < 260; i++) {
        var x = rnd() * w, y = rnd() * h, len = 6 + rnd() * 80, a = rnd() * Math.PI * 2;
        g.strokeStyle = 'rgba(255,255,255,' + (0.04 + rnd() * 0.2) + ')';
        g.lineWidth = 0.4 + rnd() * 0.6;
        g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rnd() - 0.5) * 14, y + Math.sin(a) * len * 0.5 + (rnd() - 0.5) * 14, x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
      for (var d = 0; d < 500; d++) { g.fillStyle = 'rgba(255,255,255,' + (0.06 + rnd() * 0.16) + ')'; g.fillRect(rnd() * w, rnd() * h, 1.2, 1.2); }
    });
    scratch.wrapS = scratch.wrapT = THREE.RepeatWrapping; scratch.repeat.set(0.1, 0.1); scratch.encoding = THREE.sRGBEncoding;

    // The label is a strip of cream paper tape, written on with a marker.
    // The same drawing is made twice: once in colour, and once in grey to give the paper its fine ridges.
    var LABEL = { x: 3.92, y0: 1.36, y1: 2.72 };
    // card: two-line labels (artist above title): sizes as shares of the pen's label size, and line positions
    // as shares of the paper height from the pen's baseline (68% down the strip)
    var TITLE_SCALE = 0.8, ARTIST_SCALE = 0.5, ARTIST_Y = 0.37, TITLE_Y = 0.13;
    function drawPaper(g, w, h, words, grey) {
      seed = 99; var i, x;
      g.fillStyle = grey ? '#808080' : '#E6DDC4'; g.fillRect(0, 0, w, h);
      // soft patches, because no strip of tape is one flat colour
      for (i = 0; i < 60; i++) {
        var r = 40 + rnd() * 160, cx = rnd() * w, cy = rnd() * h, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        var tone = rnd() > 0.5 ? (grey ? '255,255,255' : '238,229,205') : (grey ? '0,0,0' : '176,160,126');
        gr.addColorStop(0, 'rgba(' + tone + ',' + (grey ? 0.05 : 0.16) + ')'); gr.addColorStop(1, 'rgba(' + tone + ',0)');
        g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      // the fine ridges of crepe paper, which run across the strip
      for (x = 0; x < w; x += 1 + rnd() * 3) {
        var up = rnd() > 0.5;
        g.fillStyle = grey ? 'rgba(' + (up ? '255,255,255,' : '0,0,0,') + (0.1 + rnd() * 0.3) + ')' : (up ? 'rgba(246,239,220,' : 'rgba(150,134,100,') + (0.05 + rnd() * 0.16) + ')';
        g.fillRect(x, rnd() * h * 0.3 - h * 0.1, 1 + rnd() * 1.5, h * (0.5 + rnd() * 0.7));
      }
      // paper fibres
      for (i = 0; i < 1400; i++) {
        g.strokeStyle = grey ? 'rgba(255,255,255,' + rnd() * 0.25 + ')' : 'rgba(' + (rnd() > 0.5 ? '250,244,228,' : '128,112,84,') + (0.05 + rnd() * 0.18) + ')';
        g.lineWidth = 0.6 + rnd(); var fx = rnd() * w, fy = rnd() * h, fa = rnd() * 6.28, fl = 4 + rnd() * 16;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(fa) * fl, fy + Math.sin(fa) * fl); g.stroke();
      }
      if (grey) return;
      // the edges are a little darker, where a strip of tape picks up dust
      var ed = g.createLinearGradient(0, 0, 0, h);
      ed.addColorStop(0, 'rgba(96,80,54,.22)'); ed.addColorStop(0.07, 'rgba(96,80,54,0)'); ed.addColorStop(0.93, 'rgba(96,80,54,0)'); ed.addColorStop(1, 'rgba(96,80,54,.26)');
      g.fillStyle = ed; g.fillRect(0, 0, w, h);
      // the same hand and ink as the note on my photo in the mixtape app, with the slight bleed a marker leaves on paper
      g.save(); g.translate(w * 0.5, h * 0.68); g.rotate(-0.02);
      var size = h * 0.8, px;
      // the line gets smaller until it fits the paper
      // card: the base size is always the one the pen gives "Your mixtape (Side A)"
      do { px = Math.round(size); g.font = '400 ' + px + 'px "Reenie Beanie", "Caveat", cursive'; size *= 0.96; } while (g.measureText('Your mixtape (Side A)').width > w * 0.84);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      // card: writes one line in marker ink at a share of the base size, cut with … if it is still too wide
      var ink = function (text, scale, y) {
        g.font = '400 ' + Math.round(px * scale) + 'px "Reenie Beanie", "Caveat", cursive';
        if (g.measureText(text).width > w * 0.84) {
          var cut = text;
          while (cut.length > 1 && g.measureText(cut + '\u2026').width > w * 0.84) cut = cut.slice(0, -1);
          text = cut.replace(/\s+$/, '') + '\u2026';
        }
        g.shadowColor = 'rgba(27,21,48,.55)'; g.shadowBlur = 5; g.fillStyle = 'rgba(27,21,48,.55)'; g.fillText(text, 0, y);
        g.shadowBlur = 0; g.fillStyle = 'rgba(27,21,48,.9)'; g.fillText(text, 0, y);
      };
      // card: "Artist\nTitle" puts the artist on a small line above the title (title at 80% of the base size);
      // anything else is one line at the base size, as in the pen
      var lines = String(words).split('\n');
      if (lines.length > 1 && lines[0]) {
        ink(lines[0], ARTIST_SCALE, -h * ARTIST_Y);
        ink(lines.slice(1).join(' '), TITLE_SCALE, h * TITLE_Y);
      } else if (lines.length > 1) {
        ink(lines.slice(1).join(' '), TITLE_SCALE, 0);   // a title with no artist
      } else {
        ink(words, 1, 0);
      }
      g.restore();
    }
    var paperRelief = draw(2048, 356, function (g, w, h) { drawPaper(g, w, h, '', true); });
    // one label for each side of the cassette
    // card: the words are kept in labelWords so setLabels() and the font-load redraw use the current track
    var labelWords = [opts.labelA, opts.labelB];
    var sides = labelWords.map(function (words, i) {
      var tex = draw(2048, 356, function (g, w, h) { drawPaper(g, w, h, words); });
      tex.encoding = THREE.sRGBEncoding;
      // the label is drawn again when the handwriting has loaded
      if (document.fonts && document.fonts.load) {
        document.fonts.load('400 100px "Reenie Beanie"').then(function () { drawPaper(tex.image.getContext('2d'), 2048, 356, labelWords[i]); tex.needsUpdate = true; });
      }
      return tex;
    });

    // The wound tape seen from the side, drawn as a strip that runs from the hub outwards.
    // It has three kinds of detail: very fine lines for the single layers, wider bands where the tape was wound
    // tighter or looser, and a few layers that stand a little proud of the rest.
    function drawLayers(g, w, h, grey) {
      seed = 41;
      g.fillStyle = grey ? '#808080' : '#1c110a'; g.fillRect(0, 0, w, h);
      var x = 0;
      while (x < w) {                                   // the wider bands
        var bw = 6 + rnd() * 70, v = rnd();
        g.fillStyle = grey ? 'rgba(' + (v > 0.5 ? '255,255,255,' : '0,0,0,') + (0.05 + rnd() * 0.12) + ')'
                           : (v > 0.5 ? 'rgba(96,62,40,' + (0.08 + rnd() * 0.2) + ')' : 'rgba(0,0,0,' + (0.1 + rnd() * 0.25) + ')');
        g.fillRect(x, 0, bw, h); x += bw;
      }
      for (x = 0; x < w; x++) {                         // the single layers
        v = rnd();
        g.fillStyle = grey ? 'rgba(' + (v > 0.5 ? '255,255,255,' : '0,0,0,') + (rnd() * 0.22) + ')'
                           : (v > 0.6 ? 'rgba(150,104,70,' + (rnd() * 0.2) + ')' : 'rgba(0,0,0,' + (rnd() * 0.28) + ')');
        g.fillRect(x, 0, 1, h);
      }
      for (var i = 0; i < 26; i++) {                    // the layers that stand proud
        x = rnd() * w;
        g.fillStyle = grey ? 'rgba(255,255,255,' + (0.4 + rnd() * 0.5) + ')' : 'rgba(176,124,84,' + (0.25 + rnd() * 0.35) + ')';
        g.fillRect(x, 0, 1 + rnd() * 1.5, h);
        g.fillStyle = grey ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.45)'; g.fillRect(x + 2, 0, 1.5, h);
      }
    }
    var layers = draw(2048, 4, function (g, w, h) { drawLayers(g, w, h, false); });
    layers.encoding = THREE.sRGBEncoding;
    var layersRelief = draw(2048, 4, function (g, w, h) { drawLayers(g, w, h, true); });

    // ---------- materials ----------
    // Clear plastic is drawn in two layers. One adds a faint grey haze, and one adds only the light the surface reflects.
    // Every wall, rib and plate gets both, so the shell looks hollow and thin, as a real one is.
    var haze = new THREE.MeshBasicMaterial({ color: 0xc9ccd6, transparent: true, opacity: 0.04, depthWrite: false });
    var shine = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.14, metalness: 0, envMapIntensity: 1.0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    var edge = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false });
    var liner = new THREE.MeshBasicMaterial({ color: 0x7d8290, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
    // the white plastic parts are a soft grey white, as moulded plastic is, and they take little light from the room
    var hubMat = new THREE.MeshStandardMaterial({ color: 0xc9c7c1, roughness: 0.48, envMapIntensity: 0.45 });
    var white = new THREE.MeshStandardMaterial({ color: 0xcfcdc7, roughness: 0.42, envMapIntensity: 0.45 });
    // A fine brushed grain for the metal parts. The green channel says how rough the metal is at each point.
    var brushed = draw(256, 256, function (g, w, h) {
      seed = 5;
      g.fillStyle = 'rgb(0,96,0)'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 2200; i++) { g.fillStyle = 'rgba(0,' + Math.round(40 + rnd() * 190) + ',0,' + (0.1 + rnd() * 0.3) + ')'; g.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 120, 1); }
    });
    brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
    // plated steel for the screws, polished steel for the pins, a duller grey for the shield
    var screwMat = new THREE.MeshStandardMaterial({ color: 0xb4b7bc, roughness: 0.42, metalness: 0.6, envMapIntensity: 2.2, side: THREE.DoubleSide });
    var steel = new THREE.MeshStandardMaterial({ color: 0xc2c5ca, roughness: 0.22, metalness: 1, envMapIntensity: 2.2 });
    var shieldMat = new THREE.MeshStandardMaterial({ color: 0xa3a6ab, roughness: 0.9, roughnessMap: brushed, metalness: 1, envMapIntensity: 2.0 });
    var dark = new THREE.MeshStandardMaterial({ color: 0x141318, roughness: 0.6 });
    var bronze = new THREE.MeshStandardMaterial({ color: 0xb07a42, roughness: 0.8, roughnessMap: brushed, metalness: 1, envMapIntensity: 2.0 });
    var felt = new THREE.MeshStandardMaterial({ color: 0x7a5632, roughness: 1, envMapIntensity: 0.2 });
    var tapeEdge = new THREE.MeshStandardMaterial({ color: 0x24160d, roughness: 0.2, metalness: 0.3, envMapIntensity: 0.8 });
    var tapeFace = new THREE.MeshStandardMaterial({ map: layers, roughness: 0.6, metalness: 0, envMapIntensity: 0 });
    // Wound tape shines the way a record does: a soft band of light that crosses the reel and turns as you turn the cassette.
    // This layer adds only that streak, on top of the tape.
    var sheen = new THREE.ShaderMaterial({
      uniforms: { map: { value: layersRelief }, lightA: { value: new THREE.Vector3(-5, 9, 12).normalize() }, lightB: { value: new THREE.Vector3(6, 4, -12).normalize() } },
      vertexShader: [
        'varying vec3 vPos; varying vec3 vAx; varying vec3 vAy; varying vec2 vLocal; varying vec3 vNor; varying vec2 vUv;',
        'void main() {',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vPos = wp.xyz; vUv = uv;',
        '  vLocal = position.xy; vAx = mat3(modelMatrix) * vec3(1.0, 0.0, 0.0); vAy = mat3(modelMatrix) * vec3(0.0, 1.0, 0.0);',
        '  vNor = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'].join('\n'),
      fragmentShader: [
        'uniform sampler2D map; uniform vec3 lightA; uniform vec3 lightB;',
        'varying vec3 vPos; varying vec3 vAx; varying vec3 vAy; varying vec2 vLocal; varying vec3 vNor; varying vec2 vUv;',
        'float streak(vec3 l, vec3 v, vec3 t, vec3 n) {',
        '  vec3 h = normalize(l + v); float th = dot(t, h);',
        '  float facing = clamp(dot(n, l) * 2.0 + 0.4, 0.0, 1.0);',
        '  // when the reel faces the lamp square on, the whole of it would light up, so the light is held back there',
        '  facing *= 1.0 - 0.8 * pow(max(dot(n, h), 0.0), 10.0);',
        '  return (0.55 * pow(max(0.0, 1.0 - th * th), 46.0) + 0.12 * pow(max(0.0, 1.0 - th * th), 9.0)) * facing;',
        '}',
        'void main() {',
        '  vec3 v = normalize(cameraPosition - vPos); vec3 t = normalize(vAy * vLocal.x - vAx * vLocal.y); vec3 n = normalize(vNor);',
        '  float line = texture2D(map, vUv).r;',
        '  float s = streak(lightA, v, t, n) + 0.7 * streak(lightB, v, t, n);',
        '  gl_FragColor = vec4(vec3(0.9, 0.74, 0.6) * s * (0.8 + 0.4 * line) * 0.26, 1.0);',
        '}'].join('\n'),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      // the light sits a hair in front of the tape, so the two never fight over the same depth
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    var nothing = new THREE.MeshBasicMaterial({ visible: false });
    // the running tape has a glossy back and a dull brown side that faces the head
    var ribbonMat = new THREE.MeshStandardMaterial({ color: 0x1d120b, roughness: 0.16, metalness: 0.3, envMapIntensity: 0.9, side: THREE.FrontSide });
    var ribbonDull = new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.7, metalness: 0, envMapIntensity: 0.2, side: THREE.BackSide });
    var paperMats = sides.map(function (tex) { return new THREE.MeshStandardMaterial({ map: tex, bumpMap: paperRelief, bumpScale: 0.006, roughness: 0.95, envMapIntensity: 0.3 }); });
    var ink = new THREE.MeshBasicMaterial({ color: 0xb4b3af });

    // the ground and a soft violet light behind the cassette
    // card: the ground and glow colours can follow the cover art; these are the pen's own (ground #121016, violet glow)
    var GROUND = [18, 16, 22], GLOW = [138, 43, 226];
    var glowNow = { ground: GROUND.slice(), glow: GLOW.slice() }, glowFrom = null, glowTo = null, glowT = 1;
    // draws the ground and the soft light behind the cassette in the given colours (the pen's drawing, coloured)
    function paintGlow(g, w, ground, glowC) {
      var c = glowC.join(',');
      g.fillStyle = 'rgb(' + ground.join(',') + ')'; g.fillRect(0, 0, w, w);
      // card (v9): the plane is wider than the pen's 60 (v11.3: 240), so the glow keeps its size with a radius of w / 8
      var gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 8);
      gr.addColorStop(0, 'rgba(' + c + ',.3)'); gr.addColorStop(0.45, 'rgba(' + c + ',.1)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }
    var glowTex = draw(1024, 1024, function (g, w) { paintGlow(g, w, glowNow.ground, glowNow.glow); });
    glowTex.encoding = THREE.sRGBEncoding;
    // card (v9): bigger than the pen's 60 x 60, so no edge shows when the cassette is framed to one side (setFrame);
    // v11.3: 240 x 240, as a short sideways phone card still showed the top edge at 120
    var glow = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshBasicMaterial({ map: glowTex }));
    glow.position.set(0, 0, -8); scene.add(glow);

    var tape = new THREE.Group(); scene.add(tape);

    // ---------- shapes ----------
    // a rectangle with rounded corners, as a flat shape
    function roundRect(x0, y0, x1, y1, r) {
      var s = new THREE.Shape();
      s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
      s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }
    // a round hole, for cutting out of a shape
    function circle(x, y, r) { var p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; }
    // a small rectangular hole, for cutting out of a shape
    function oblong(x, y, a, b) { var p = new THREE.Path(); p.moveTo(x - a, y - b); p.lineTo(x - a, y + b); p.lineTo(x + a, y + b); p.lineTo(x + a, y - b); p.closePath(); return p; }
    // the openings in each face: two for the capstans and two smaller ones beside the head
    function headOpenings() { return [circle(-2.3, -2.55, 0.23), circle(2.3, -2.55, 0.23), oblong(-1.12, -2.62, 0.2, 0.15), oblong(1.12, -2.62, 0.2, 0.15)]; }
    // turns a flat shape into a solid of the given depth, centred on z = 0
    function extrude(shape, depth, bevel) {
      var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 32 });
      g.translate(0, 0, -depth / 2);
      return g;
    }
    // one piece of clear plastic: the haze, the reflection and its edges
    function plastic(geo, x, y, z, lines) {
      var g = new THREE.Group(); g.position.set(x || 0, y || 0, z || 0);
      g.add(new THREE.Mesh(geo, haze)); g.add(new THREE.Mesh(geo, shine));
      if (lines !== false) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edge));
      tape.add(g); return g;
    }

    // ---------- the shell: two thin faces and a wall round the edge ----------
    var CORNER = 0.26;
    var faceShape = roundRect(-W / 2, -H / 2, W / 2, H / 2, CORNER);
    faceShape.holes = headOpenings().concat([circle(-HUB_X, HUB_Y, 0.6), circle(HUB_X, HUB_Y, 0.6)]);
    var faceGeo = extrude(faceShape, WALL - 0.02, 0.01);
    [1, -1].forEach(function (s) { plastic(faceGeo, 0, 0, s * (D / 2 - WALL / 2)); });

    var wallShape = roundRect(-W / 2, -H / 2, W / 2, H / 2, CORNER);
    wallShape.holes = [roundRect(-W / 2 + 0.14, -H / 2 + 0.14, W / 2 - 0.14, H / 2 - 0.14, CORNER - 0.1)];
    plastic(extrude(wallShape, D - WALL * 2, 0), 0, 0, 0);

    // the thicker part round the head, on both faces
    var headShape = new THREE.Shape();
    headShape.moveTo(-3.75, -H / 2); headShape.lineTo(3.75, -H / 2); headShape.lineTo(3.3, -1.74); headShape.lineTo(-3.3, -1.74); headShape.closePath();
    headShape.holes = headOpenings();
    var headT = (HEAD_D - D) / 2;
    var headGeo = extrude(headShape, headT - 0.02, 0.01);
    [1, -1].forEach(function (s) { plastic(headGeo, 0, 0, s * (D / 2 + headT / 2)); });

    // the ribs inside the shell
    var inner = D - WALL * 2;
    [[0, -1.74, 6.5, 0.07], [-4.72, 0.5, 0.06, 4.6], [4.72, 0.5, 0.06, 4.6], [0, 2.98, 8.6, 0.06], [-3.2, -2.3, 0.06, 0.9], [3.2, -2.3, 0.06, 0.9]].forEach(function (r) {
      plastic(new THREE.BoxGeometry(r[2], r[3], inner), r[0], r[1], 0);
    });
    // the two tabs on the top edge that stop a tape being recorded over
    [-3.75, 3.75].forEach(function (x) { plastic(new THREE.BoxGeometry(0.7, 0.16, inner * 0.8), x, H / 2 - 0.2, 0); });

    // a thin grey liner sheet on each side of the reels
    var linerShape = roundRect(-4.6, -1.66, 4.6, 2.9, 0.2);
    linerShape.holes = [circle(-HUB_X, HUB_Y, 0.66), circle(HUB_X, HUB_Y, 0.66)];
    var linerGeo = new THREE.ShapeGeometry(linerShape, 32);
    [1, -1].forEach(function (s) { var m = new THREE.Mesh(linerGeo, liner); m.position.z = s * (D / 2 - WALL - 0.02); tape.add(m); });

    // fine scratches on both faces
    var scratchMat = new THREE.MeshBasicMaterial({ map: scratch, transparent: true, depthWrite: false, opacity: 0.9 });
    var scratchGeo = new THREE.ShapeGeometry(faceShape, 32);
    [1, -1].forEach(function (s) { var m = new THREE.Mesh(scratchGeo, scratchMat); m.position.z = s * (D / 2 + 0.003); if (s < 0) m.rotation.y = Math.PI; m.renderOrder = 5; tape.add(m); });

    // the paper label on both faces
    // the strip was torn off the roll by hand, so its two short ends are a little ragged
    var tapeShape = new THREE.Shape(), k, ragged = 16;
    seed = 23;
    tapeShape.moveTo(-LABEL.x, LABEL.y0);
    tapeShape.lineTo(LABEL.x, LABEL.y0);
    for (k = 1; k <= ragged; k++) tapeShape.lineTo(LABEL.x + (k === ragged ? 0 : (rnd() - 0.5) * 0.07), LABEL.y0 + (LABEL.y1 - LABEL.y0) * k / ragged);
    tapeShape.lineTo(-LABEL.x, LABEL.y1);
    for (k = ragged - 1; k >= 1; k--) tapeShape.lineTo(-LABEL.x + (rnd() - 0.5) * 0.07, LABEL.y0 + (LABEL.y1 - LABEL.y0) * k / ragged);
    tapeShape.closePath();
    var labelGeo = extrude(tapeShape, 0.008, 0);
    // the picture is stretched over the paper, so the flat faces get their own coordinates
    (function () {
      var p = labelGeo.attributes.position, uv = labelGeo.attributes.uv;
      for (var i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + LABEL.x) / (LABEL.x * 2), (p.getY(i) - LABEL.y0) / (LABEL.y1 - LABEL.y0));
    })();
    [1, -1].forEach(function (s) { var m = new THREE.Mesh(labelGeo, paperMats[s > 0 ? 0 : 1]); m.position.z = s * (D / 2 + 0.008); if (s < 0) m.rotation.y = Math.PI; m.rotation.z = s * 0.006; tape.add(m); });

    // the small white marks printed between the reels
    for (var i = 0; i < 6; i++) {
      [1, -1].forEach(function (s) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.004), ink);
        m.position.set(-0.45 + i * 0.18, HUB_Y, s * (D / 2 + 0.004)); tape.add(m);
      });
    }

    // ---------- the two reels ----------
    // the hub is a ring with three slots, and the hole in its middle has six teeth that the player's spindle grips
    // the outer hub ring, with its three slots
    function hubRing() {
      var s = new THREE.Shape(); s.absarc(0, 0, HUB_R, 0, Math.PI * 2, false);
      s.holes = [circle(0, 0, 0.62)];
      for (var k = 0; k < 3; k++) {
        var a0 = k * Math.PI * 2 / 3 + 0.25, a1 = a0 + 1.35, p = new THREE.Path();
        p.absarc(0, 0, 0.92, a0, a1, false); p.absarc(0, 0, 0.76, a1, a0, true); p.closePath();
        s.holes.push(p);
      }
      return s;
    }
    // the inner hub, with the six teeth the spindle grips
    function hubCore() {
      var s = new THREE.Shape(); s.absarc(0, 0, 0.64, 0, Math.PI * 2, false);
      var h = new THREE.Path(), m = 6, st = Math.PI * 2 / m, x, y;
      for (var k = 0; k < m; k++) {
        var a = -k * st, q = [[0.5, a], [0.5, a - st * 0.6], [0.37, a - st * 0.66], [0.37, a - st * 0.94]];
        for (var j = 0; j < 4; j++) { x = Math.cos(q[j][1]) * q[j][0]; y = Math.sin(q[j][1]) * q[j][0]; if (!k && !j) h.moveTo(x, y); else h.lineTo(x, y); }
      }
      h.closePath(); s.holes = [h];
      return s;
    }
    var ringGeo = extrude(hubRing(), 0.4, 0.01), coreGeo = extrude(hubCore(), D - WALL * 2 - 0.04, 0.01);

    // The wound tape is a flat ring. Its inside edge stays on the hub and its outside edge moves as the reel fills or empties.
    var SEG = 120, HALF = 0.19;
    function makePack() {
      var n = SEG + 1, pos = new Float32Array(n * 6 * 3), nor = new Float32Array(n * 6 * 3), uv = new Float32Array(n * 6 * 2), faces = [], rim = [], k, a, c, s;
      for (k = 0; k < n; k++) {
        a = k / SEG * Math.PI * 2; c = Math.cos(a); s = Math.sin(a);
        // six points for each step round the ring: inside and outside on the front, the same on the back, and two for the outer edge
        var z = [HALF, HALF, -HALF, -HALF, HALF, -HALF], nz = [1, 1, -1, -1, 0, 0];
        for (var j = 0; j < 6; j++) {
          var o = (k * 6 + j) * 3, inside = j === 0 || j === 2;
          pos[o] = c * (inside ? HUB_R : 1); pos[o + 1] = s * (inside ? HUB_R : 1); pos[o + 2] = z[j];
          nor[o] = j > 3 ? c : 0; nor[o + 1] = j > 3 ? s : 0; nor[o + 2] = nz[j];
          uv[(k * 6 + j) * 2 + 1] = k / SEG * 8;   // the second coordinate runs round the ring, so the relief has a direction to work with
        }
        if (k < SEG) {
          var b = k * 6, d = b + 6;
          faces.push(b, b + 1, d + 1, b, d + 1, d);              // front
          faces.push(b + 2, d + 3, b + 3, b + 2, d + 2, d + 3);  // back
          rim.push(b + 4, b + 5, d + 5, b + 4, d + 5, d + 4);    // outer edge
        }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      // the two faces use the layered picture, and the outer edge is plain glossy tape
      g.setIndex(faces.concat(rim)); g.addGroup(0, faces.length, 0); g.addGroup(faces.length, rim.length, 1);
      return g;
    }
    // moves the outside edge of a wound tape ring to radius r
    function setPack(g, r) {
      var pos = g.attributes.position.array, uv = g.attributes.uv.array, n = SEG + 1, u = (r - HUB_R) / (PACK_MAX - HUB_R);
      for (var k = 0; k < n; k++) {
        var a = k / SEG * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
        for (var j = 0; j < 6; j++) { if (j === 0 || j === 2) continue; var o = (k * 6 + j) * 3; pos[o] = c; pos[o + 1] = s; }
        uv[(k * 6 + 1) * 2] = u; uv[(k * 6 + 3) * 2] = u;
      }
      g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true; g.computeBoundingSphere();
    }

    // one reel: hub, clip, wound tape and its sheen, turning together
    function reel(x) {
      var g = new THREE.Group(); g.position.set(x, HUB_Y, 0);
      var spin = new THREE.Group(); g.add(spin);
      spin.add(new THREE.Mesh(ringGeo, hubMat)); spin.add(new THREE.Mesh(coreGeo, hubMat));
      // the small clip that holds the end of the tape in the hub
      var clip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.41), white); clip.position.set(0, HUB_R - 0.06, 0); spin.add(clip);
      var geo = makePack(); spin.add(new THREE.Mesh(geo, [tapeFace, tapeEdge]));
      var gleam = new THREE.Mesh(geo, [sheen, nothing]); gleam.renderOrder = 1; spin.add(gleam);
      tape.add(g);
      return { spin: spin, geo: geo, x: x, r: HUB_R };
    }
    var left = reel(-HUB_X), right = reel(HUB_X);

    // ---------- the tape that runs from one reel, round the guides and past the head, to the other ----------
    var PTS = 11;
    var ribbonGeo = new THREE.BufferGeometry();
    var ribbonPos = new Float32Array(PTS * 2 * 3), ridx = [];
    for (i = 0; i < PTS - 1; i++) { var a0 = i * 2; ridx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
    ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonPos, 3)); ribbonGeo.setIndex(ridx);
    var ribbon = new THREE.Mesh(ribbonGeo, ribbonMat); ribbon.frustumCulled = false; tape.add(ribbon);
    var ribbonIn = new THREE.Mesh(ribbonGeo, ribbonDull); ribbonIn.frustumCulled = false; tape.add(ribbonIn);

    // where a line from a point outside a circle touches the circle
    function touch(px, py, cx, cy, r, wantLeft) {
      var dx = px - cx, dy = py - cy, d = Math.sqrt(dx * dx + dy * dy), th = Math.atan2(dy, dx), a = Math.acos(Math.min(1, r / d));
      var x1 = cx + r * Math.cos(th + a), y1 = cy + r * Math.sin(th + a), x2 = cx + r * Math.cos(th - a), y2 = cy + r * Math.sin(th - a);
      return (wantLeft ? x1 < x2 : x1 > x2) ? [x1, y1] : [x2, y2];
    }
    // lays the running tape from reel to guide, past the head, to the other reel
    function layRibbon() {
      var q = ROLL_R + 0.01, k45 = q * 0.707;
      var lx = -ROLL_X, rx = ROLL_X;
      var a = touch(lx - q, ROLL_Y, -HUB_X, HUB_Y, left.r, true), b = touch(rx + q, ROLL_Y, HUB_X, HUB_Y, right.r, false);
      var path = [a, [lx - q, ROLL_Y], [lx - k45, ROLL_Y - k45], [lx, ROLL_Y - q], [lx + 0.5, TAPE_Y], [0, TAPE_Y + 0.02], [rx - 0.5, TAPE_Y], [rx, ROLL_Y - q], [rx + k45, ROLL_Y - k45], [rx + q, ROLL_Y], b];
      for (var k = 0; k < PTS; k++) {
        ribbonPos[k * 6] = path[k][0]; ribbonPos[k * 6 + 1] = path[k][1]; ribbonPos[k * 6 + 2] = HALF;
        ribbonPos[k * 6 + 3] = path[k][0]; ribbonPos[k * 6 + 4] = path[k][1]; ribbonPos[k * 6 + 5] = -HALF;
      }
      ribbonGeo.attributes.position.needsUpdate = true; ribbonGeo.computeVertexNormals();
    }

    // ---------- the small parts ----------
    // a cylinder lying along z, added to the cassette
    function cyl(r, depth, mat, x, y, z, seg) {
      var g = new THREE.CylinderGeometry(r, r, depth, seg || 40); g.rotateX(Math.PI / 2);
      var m = new THREE.Mesh(g, mat); m.position.set(x, y, z || 0); tape.add(m); return m;
    }
    // a box added to the cassette
    function box(w, h, d, mat, x, y, z) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z || 0); tape.add(m); return m; }

    // the two tape guides: a white roller with a rim at each end, on a steel pin
    [-1, 1].forEach(function (s) {
      cyl(ROLL_R, 0.4, white, s * ROLL_X, ROLL_Y, 0);
      cyl(ROLL_R + 0.07, 0.04, white, s * ROLL_X, ROLL_Y, 0.21); cyl(ROLL_R + 0.07, 0.04, white, s * ROLL_X, ROLL_Y, -0.21);
      cyl(0.07, inner, steel, s * ROLL_X, ROLL_Y, 0);
    });
    // the screw head is a low dome, turned on a lathe from four points
    var screwGeo = new THREE.LatheGeometry([new THREE.Vector2(0, 0.046), new THREE.Vector2(0.07, 0.044), new THREE.Vector2(0.115, 0.03), new THREE.Vector2(0.135, 0)], 36);
    screwGeo.rotateX(Math.PI / 2);
    // five screws with cross heads on side A, each in a clear post
    var postGeo = new THREE.CylinderGeometry(0.2, 0.2, inner, 32); postGeo.rotateX(Math.PI / 2);
    [[-4.6, 2.78], [4.6, 2.78], [-4.6, -2.8], [4.6, -2.8], [0, -1.42]].forEach(function (c) {
      var x = c[0], y = c[1];
      plastic(postGeo, x, y, 0, false);
      var head = new THREE.Mesh(screwGeo, screwMat); head.position.set(x, y, D / 2 - 0.004); tape.add(head);
      var turn = (x * 3.1 + y * 1.7) % Math.PI;
      [0, Math.PI / 2].forEach(function (r) {
        var slot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.028, 0.012), dark);
        slot.position.set(x, y, D / 2 + 0.041); slot.rotation.z = turn + r; tape.add(slot);
      });
    });
    // the felt pad that presses the tape on the head, on its bronze spring, with the steel shield behind it
    box(0.5, 0.14, 0.32, felt, 0, TAPE_Y + 0.1, 0);
    box(1.9, 0.03, 0.3, bronze, 0, TAPE_Y + 0.18, 0);
    box(1.5, 0.03, inner - 0.06, shieldMat, 0, TAPE_Y + 0.42, 0);
    box(0.03, 0.26, inner - 0.06, shieldMat, -0.75, TAPE_Y + 0.3, 0); box(0.03, 0.26, inner - 0.06, shieldMat, 0.75, TAPE_Y + 0.3, 0);
    // two steel pins that keep the tape straight on its way past the head
    [-1, 1].forEach(function (s) { cyl(0.06, inner, steel, s * 3.0, TAPE_Y + 0.08, 0); });

    // ---------- play ----------
    // p runs from 0 to 1 as the tape moves from the left reel to the right reel, then the cassette winds back
    var p = 0.12, dir = 1;   // the tape starts near its beginning, so one reel is full and the other is almost empty
    // sets both reels and the running tape from how far the tape has played
    function setPacks() {
      var r0 = HUB_R * HUB_R, full = PACK_MAX * PACK_MAX - r0;
      left.r = Math.sqrt(r0 + (1 - p) * full); right.r = Math.sqrt(r0 + p * full);
      setPack(left.geo, left.r); setPack(right.geo, right.r);
      layRibbon();
    }
    setPacks();

    // ---------- turning the cassette ----------
    var rotX = -0.14, rotY = 0.32, velX = 0, velY = 0, dragging = false, lastX = 0, lastY = 0, touched = 0;
    canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; lastY = e.clientY; velX = velY = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      velY = (e.clientX - lastX) * 0.008; velX = (e.clientY - lastY) * 0.006;
      rotY += velY; rotX += velX; lastX = e.clientX; lastY = e.clientY; touched = performance.now();
    });
    // ends a drag and starts the coast-down
    function drop() { dragging = false; touched = performance.now(); }
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [0, -0.2], ArrowRight: [0, 0.2], ArrowUp: [-0.15, 0], ArrowDown: [0.15, 0] }[e.key];
      if (!k) return;
      e.preventDefault(); rotX += k[0]; rotY += k[1]; touched = performance.now();
    });

    // sizes the renderer to the canvas and moves the camera so the cassette fits
    // card (v9): the part of the canvas the cassette is fitted into, as fractions { x, y, w, h } (whole canvas = 0, 0, 1, 1).
    // setFrame() moves it there smoothly; the rest of the canvas still shows the ground and glow.
    // m: how much of the pen's room above and below the cassette to keep (1 = all of it; less lets it fill the frame)
    var FULL = { x: 0, y: 0, w: 1, h: 1, m: 1 };
    var frameNow = { x: 0, y: 0, w: 1, h: 1, m: 1 }, frameFrom = null, frameTo = null, frameT = 1;
    function fit() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      placeCamera(w, h);
    }
    // places the camera so the cassette fits the frame (the pen's own fit, done for the frame's size, then shifted there)
    function placeCamera(w, h) {
      var fw = Math.max(1, frameNow.w * w), fh = Math.max(1, frameNow.h * h);
      camera.aspect = fw / fh;
      // the cassette keeps a margin on a wide screen and on a phone held upright
      var half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      var forWidth = (W * 0.6) / (half * camera.aspect), forHeight = (H * 1.02 * frameNow.m) / half;
      var away = Math.max(forWidth, forHeight);
      // a tight range of depth keeps parts that sit close together from flickering
      camera.near = away - 9; camera.far = away + 12;
      // card (v9): with less room kept (m < 1) the camera looks at the cassette's middle, so it sits centred in the frame
      var look = -0.9 * Math.max(0, Math.min(1, (frameNow.m - 0.62) / 0.38));
      camera.position.set(0, look, away);
      camera.lookAt(0, look, 0);
      // card (v9): the frame is the camera's "full view"; the canvas shows a window around it
      if (frameNow.x === 0 && frameNow.y === 0 && frameNow.w === 1 && frameNow.h === 1) camera.clearViewOffset();
      else camera.setViewOffset(fw, fh, -frameNow.x * w, -frameNow.y * h, w, h);
      camera.updateProjectionMatrix();
    }
    fit();

    var clock = new THREE.Clock(), t = 0, raf = 0;
    // card: how fast the tape runs, 0 (stopped) to 1 (playing); it eases toward the player's state
    var play = opts.playing ? 1 : 0, playTarget = play;
    // card: the track the tape follows: position and length in seconds, whether it plays, and when that was read.
    // null means no length is known (a stream, or source: always), and the tape runs on the pen's own loop.
    var track = null;
    var TAPE_CM = 373;   // tape length per unit of p, so a 4-minute track runs at the pen's own speed (1.4 cm/s)
    var WIND = 0.3;      // how fast the tape winds to a new track or a seek, in p per second
    // the place on the tape (0.05 at the start, 0.95 at the end) for the track's position now
    function trackP() {
      var pos = track.pos + (track.playing ? (performance.now() - track.at) / 1000 : 0);
      return 0.05 + 0.9 * Math.max(0, Math.min(1, pos / track.dur));
    }
    if (opts.track && opts.track.dur > 0) { track = opts.track; track.at = performance.now(); p = trackP(); setPacks(); }
    // one animation frame: plays the tape, turns the cassette and draws it
    function frame() {
      var dt = Math.min(clock.getDelta(), 0.05); t += dt;
      // card: the reels spin up and slow down over about half a second when the player starts or stops
      play += (playTarget - play) * Math.min(1, dt * 5);
      if (Math.abs(playTarget - play) < 0.001) play = playTarget;
      if (track && !still) {
        // card: the tape follows the track. Small drift is eased out; a new track or a seek winds there quickly.
        var goal = trackP(), diff = goal - p, before = p, wv;
        if (Math.abs(diff) > 0.01) { p += Math.sign(diff) * Math.min(Math.abs(diff), WIND * dt); wv = Math.sign(diff) * 24; }
        else { p += diff * Math.min(1, dt * 8); wv = dt > 0 ? (p - before) / dt * TAPE_CM : 0; }
        if (p !== before) {
          left.spin.rotation.z += (wv / left.r) * dt; right.spin.rotation.z += (wv / right.r) * dt;
          setPacks();
        }
      } else if (!still && play > 0) {
        // the tape plays to the end in about four minutes, then winds back much faster
        var speed = dir > 0 ? 0.0035 : 0.16;
        p += dir * speed * dt * play;
        if (p >= 0.95) { p = 0.95; dir = -1; } else if (p <= 0.05) { p = 0.05; dir = 1; }
        var v = dir * (dir > 0 ? 1.4 : 18) * play;     // how fast the tape itself moves
        left.spin.rotation.z += (v / left.r) * dt; right.spin.rotation.z += (v / right.r) * dt;
        setPacks();
      }
      // card (v9): slides the cassette to a new frame over about half a second
      if (frameT < 1) {
        frameT = Math.min(1, frameT + dt * 2.2);
        var fe = frameT * frameT * (3 - 2 * frameT);
        ['x', 'y', 'w', 'h', 'm'].forEach(function (k) { frameNow[k] = frameFrom[k] + (frameTo[k] - frameFrom[k]) * fe; });
        if (frameT === 1) frameNow = { x: frameTo.x, y: frameTo.y, w: frameTo.w, h: frameTo.h, m: frameTo.m };
        var cw = canvas.clientWidth, ch = canvas.clientHeight;
        if (cw && ch) placeCamera(cw, ch);
      }
      // card: fades the ground and glow to new colours over about a second
      if (glowT < 1) {
        glowT = Math.min(1, glowT + dt * 1.2);
        var e = glowT * glowT * (3 - 2 * glowT);
        var lerp = function (a, b) { return a.map(function (v, i) { return Math.round(v + (b[i] - v) * e); }); };
        glowNow.ground = lerp(glowFrom.ground, glowTo.ground); glowNow.glow = lerp(glowFrom.glow, glowTo.glow);
        paintGlow(glowTex.image.getContext('2d'), 1024, glowNow.ground, glowNow.glow); glowTex.needsUpdate = true;
        if (opts.onColor) opts.onColor(glowNow.ground);
      }
      if (!dragging) {
        rotY += velY; rotX += velX; velY *= 0.94; velX *= 0.9;
        // left alone, the cassette comes back level and sways slowly
        var idle = performance.now() - touched > 2500;
        // card (v11.5): in the Tape Recorder deck the cassette faces straight out of its window and goes back there
        if (deckPose) { if (performance.now() - touched > 1200) { rotX += (0 - rotX) * 0.08; rotY += (0 - rotY) * 0.08; } }
        else if (idle && !still) { rotX += (-0.14 - rotX) * 0.02; rotY += (0.32 * Math.cos(t * 0.3) - rotY) * 0.004; }
      }
      rotX = Math.max(-1.2, Math.min(1.2, rotX));
      tape.rotation.set(rotX, rotY, 0);
      tape.position.y = still || deckPose ? 0 : Math.sin(t * 0.8) * 0.05;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    }

    // controls for the card: start and stop the loop, refit, and free the GPU memory
    return {
      fit: fit,
      // card (v9): fits the cassette into part of the canvas ({ x, y, w, h } fractions, optional m = room kept around
      // it, 0-1), or null for all of it
      setFrame: function (f, instant) {
        var to = f ? { x: +f.x || 0, y: +f.y || 0, w: +f.w || 1, h: +f.h || 1, m: f.m > 0 ? +f.m : 1 } : FULL;
        if (frameTo && ['x', 'y', 'w', 'h', 'm'].every(function (k) { return Math.abs(frameTo[k] - to[k]) < 0.001; })) return;
        frameFrom = { x: frameNow.x, y: frameNow.y, w: frameNow.w, h: frameNow.h, m: frameNow.m }; frameTo = to;
        frameT = instant || still ? 0.999 : 0;
      },
      // card (v9): shows or hides the cassette itself (the ground and glow stay)
      setTapeVisible: function (on) { tape.visible = !!on; },
      // card (v11.5): the Tape Recorder deck: no ground or glow (the deck shows through), the cassette faces front
      setDeck: function (on) { deckPose = !!on; glow.visible = !on; },
      // card (v11.7a): a sideways drag that reached the page over the canvas (phone) turns the cassette
      spinStart: function (x) { dragging = true; lastX = x; velX = velY = 0; },
      spinMove: function (x) { if (!dragging) return; velY = (x - lastX) * 0.008; rotY += velY; lastX = x; touched = performance.now(); },
      spinEnd: function () { drop(); },
      // card: for debugging, how fast the tape runs (0-1), the target, and how far it has played
      state: function () { return { play: play, playTarget: playTarget, p: p, goal: track ? trackP() : null, track: track, leftAngle: left.spin.rotation.z }; },
      // card: redraws the paper labels on both sides with new words (only the sides that changed)
      setLabels: function (a, b) {
        [a, b].forEach(function (words, i) {
          if (words === labelWords[i]) return;
          labelWords[i] = words;
          drawPaper(sides[i].image.getContext('2d'), 2048, 356, words);
          sides[i].needsUpdate = true;
        });
      },
      // card: fades the ground and glow to new colours ([r,g,b] each); null for either goes back to the pen's own
      setGlow: function (ground, glowC) {
        var to = { ground: ground || GROUND, glow: glowC || GLOW };
        if (glowTo && to.ground.join() === glowTo.ground.join() && to.glow.join() === glowTo.glow.join()) return;
        glowFrom = { ground: glowNow.ground.slice(), glow: glowNow.glow.slice() }; glowTo = to; glowT = still ? 0.999 : 0;
      },
      // card: the track to follow, { pos, dur, playing } in seconds, or null to run on the pen's own loop
      setTrack: function (tr) {
        if (tr && tr.dur > 0 && tr.pos != null) { track = { pos: tr.pos, dur: Math.max(tr.dur, 1), playing: !!tr.playing, at: performance.now() }; }
        else track = null;
      },
      // card: true runs the tape (the player is playing), false eases it to a stop
      setPlaying: function (on) { playTarget = on ? 1 : 0; if (still) play = playTarget; },
      start: function () { if (!raf) { clock.getDelta(); raf = requestAnimationFrame(frame); } },
      stop: function () { if (raf) cancelAnimationFrame(raf); raf = 0; },
      dispose: function () {
        if (raf) cancelAnimationFrame(raf); raf = 0;
        scene.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          var m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(function (x) { if (x.map) x.map.dispose(); x.dispose(); });
        });
        if (scene.environment) scene.environment.dispose();
        renderer.dispose();
      }
    };
  }

  // ---------- 4. the card ----------

  // The card: a dark stage with the cassette canvas, the glass button and the credit.
  class Cassette3dCard extends HTMLElement {
    // Creates the shadow DOM and the button-glow handlers.
    constructor() {
      super();
      this._config = { ...DEFAULTS };
      this._tape = null;
      this._building = false;
      this._visible = true;
      this._panel = false;
      this._onResize = () => this._fit();
      this._onVis = () => this._run();
      this._onPlayer = () => this._syncPlayer();
      this._playTimer = null;
      this._coverId = 'cassette-3d-' + Math.random().toString(36).slice(2);
      this._covering = false;
      this._artUrl = undefined;
      this._onArt = () => { this._artUrl = undefined; this._syncPlayer(); };
      registerProps();
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = CARD_HTML;
      const $ = (s) => this.shadowRoot.querySelector(s);
      this._els = { card: $('ha-card'), canvas: $('#tape'), cta: $('.cta'), btn: $('#make'), lab: $('#make .lab'), foot: $('.foot'),
        ctl: $('.ctl'), play: $('.ctl .pp'), prev: $('.ctl .pv'), next: $('.ctl .nx'), shuf: $('.ctl .sh'), rep: $('.ctl .rp'),
        npArt: $('.np .art img'), npTitle: $('.np .ti'), npArtist: $('.np .ar'), npQ: $('.np .q'), lyr: $('.lyr'),
        // v9: progress bar, right-hand buttons, queue panel, lyrics view
        prog: $('.prog'), bar: $('.prog .bar'), tcur: $('.prog .cur'), ttot: $('.prog .tot'),
        ext: $('.ext'), mic: $('.ext .mic'), qbtn: $('.ext .qb'), fs: $('.ext .fsb'), vol: $('.ext .vol'), vbtn: $('.ext .vb'), vbar: $('.ext .vbar'),
        qp: $('.qp.qu'), qhead: $('.qu .qh'), qx: $('.qu .qx'), qlist: $('.qu .ql'), qdim: $('.qdim'), tabs: [...this.shadowRoot.querySelectorAll('.qu .tab')],
        lyv: $('.lyv'), lyvScroll: $('.lyv .sc'), lyvLines: $('.lyv .lines'),
        // v9 Connect: the button, its panel, and the "Playing on …" line in the now-playing row
        cbtn: $('.ext .cb'), tip: $('.tip'),
        // v11 phone layout: top bar, menu, full-screen exit, queue header + mini player, Connect volume footer
        np: $('.np'), shr: $('.np .shr'), micTxt: $('.ext .mic .plt'), cbTxt: $('.ext .cb .cbt'), top: $('.top'), tdn: $('.top .tdn'), t1: $('.top .t1'), t2: $('.top .t2'), more: $('.top .more'), menu: $('.menu'), fsx: $('.fsx'),
        qdn: $('.qu .qdn'), qt1: $('.qu .qt1'), qt2: $('.qu .qt2'), qclr: $('.qu .qclr'),
        qmini: $('.qmini'), mArt: $('.qmini .art img'), mTi: $('.qmini .ti'), mPrev: $('.qmini .mpv'), mPlay: $('.qmini .mpp'), mNext: $('.qmini .mnx'), mBar: $('.qmini .mbar'),
        cvs: $('.cfoot .cvs'), pct: $('.cfoot .pct'), ctitle: $('.cp .ttl'), cp: $('.cp'), chead: $('.cp .qh'), cx: $('.cp .qx'), clist: $('.cp .ql'), npDev: $('.np .dev'),
        // v11.4: one-line phone lyrics, the expand button, and the full-screen lyrics sheet
        lyOne: $('.lyv .one'), lyx: $('.lyv .lyx'), lyf: $('.lyf'), lfdn: $('.lyf .lfdn'), lft1: $('.lyf .lft b'), lft2: $('.lyf .lft span'),
        lfsc: $('.lyf .lfsc'), lfl: $('.lyf .lfl'), lfp: $('.lyf .lfp'), lfbar: $('.lyf .lfp .bar'), lfcur: $('.lyf .lfp .cur'), lfrem: $('.lyf .lfp .tot'),
        lfpp: $('.lyf .lfpp'), lfshr: $('.lyf .lfshr'),
        // v11.7: the page under the phone player (scrolls up): lyrics, next in queue, playing on
        pg: $('.pg'), pgs: $('.pg .pgs'), pgl: $('.pgl'), pglb: $('.pgl .pglb'), pgll: $('.pgl .pgll'), pgq: $('.pgq'), pgql: $('.pgq .pgql'),
        pgd: $('.pgd'), pgdN: $('.pgd .pgdt b'), pgdS: $('.pgd .pgdt span'),
        // v11.9: the phone home screen (Music Assistant)
        lk: $('.np .lk'), toast: $('.toast'), // v11.12: like button and the little message under it
        home: $('.home'), hmG: $('.home .hmg'), hmP: $('.home .hmp'), hmPT: $('.home .hmp span'), hmB: $('.home .hmb'),
        hmM: $('.hmmini'), hmMI: $('.hmmini img'), hmMT: $('.hmmini .hmmt b'), hmMA: $('.hmmini .hmmt span'), hmMP: $('.hmmini .hmmpp'),
        // v11.5: the Tape Recorder deck (front layer .dk, window .dkb .dk-win)
        dk: $('.dk'), dkWin: $('.dkb .dk-win'), dkSlot: $('.dk-slot'), dkMore: $('.dk-more'), dkExit: $('.dk-exit'), dkDev: $('.dk-top .dk-dev'), dkDevT: $('.dk-top .dk-devt'),
        dkNdl: [...this.shadowRoot.querySelectorAll('.dk-vu .ndl')], dkRows: [...this.shadowRoot.querySelectorAll('.dk-row')].map((r) => [...r.children]),
        dkWh: [...this.shadowRoot.querySelectorAll('.dk-wh')], dkRst: $('.dk-rst'), dkLamps: [...this.shadowRoot.querySelectorAll('.dk-lamp')],
        dkArt: $('.dk-art img'), dkTi: $('.dk-song .dk-ti'), dkAr: $('.dk-song .dk-ar'), dkOn: $('.dk-song .dk-on'), dkOnT: $('.dk-song .dk-on span:last-child'),
        dkp: $('.dkp'), dkBar: $('.dkp .bar'), dkCur: $('.dkp .cur'), dkTot: $('.dkp .tot'),
        dkKeys: Object.fromEntries([...this.shadowRoot.querySelectorAll('.dk-key')].map((b) => [b.dataset.k, b])),
        dkLti: $('.dk-lti'), dkLar: $('.dk-lar'), dkLtm: $('.dk-ltm'),
        dkMic: $('.dk-mic'), dkQ: $('.dk-q'), dkC: $('.dk-c'), dkVol: $('.dk-vol'), dkVb: $('.dk-vb'), dkVbar: $('.dk-vbar'),
        // v11.16: the turntable and the desktop ⋯ button
        dmore: $('.dmore'), tn: $('.tn'), tnBox: $('.tn-box'), tnPlat: $('.tn-plat'), tnRec: $('.tn-rec'), tnSheen: $('.tn-sheen'), tnArm: $('.tn-arm'), tnArms: $('.tn-arms'),
        tnGrab: $('.tn-grab'), tnHit: $('.tn-hit'), tnLt: $('.tn-lt'), tnLa: $('.tn-la'), tnLs: $('.tn-ls'), tnPw: $('.tn-pw'), tnSs: $('.tn-ss'),
        tnSp: [...this.shadowRoot.querySelectorAll('.tn-sp')], tnFd: $('.tn-fd'), tnBub: $('.tn-bub') };
      this._view = 'cassette'; // the view attribute is set on first connect (a constructor may not add attributes)
      this._qtab = 'queue'; this._fs = null; this._pos = null; this._progTimer = null;
      this._lyr = null; this._lyrKey = null; this._lyrPos = null; this._lyrTimer = null;
      this._hideTimer = null;
      this._input = 'touch'; // last way the controls were brought up: 'mouse' or 'touch'
      this._bindButton();
      this._bindControls();
      this._bindExtras();
      this._bindTips();
      this._bindPhone();
      this._bindDeck(); // v11.5: Tape Recorder deck
      this._bindTn(); // v11.16: Turntable
      this._bindPg(); // v11.7: the page under the phone player
      this._bindHome(); // v11.9: the phone home screen
      this._els.lk.addEventListener('click', (e) => { e.stopPropagation(); this._like(); }); // v11.12
    }

    // Builds the scene the first time, then keeps it running only while visible.
    connectedCallback() {
      document.addEventListener('visibilitychange', this._onVis);
      this._ro = new ResizeObserver(() => { if (this._tape) this._tape.fit(); this._placeLyrics(); this._arrange(); this._fitMq(); });
      this._ro.observe(this._els.card);
      this._ro.observe(this._els.ctl);
      this._ro.observe(this._els.dkSlot); // v11.5: the deck's window changes size (fonts, full screen)
      this._io = new IntersectionObserver((e) => { this._visible = e[0].isIntersecting; this._run(); });
      this._io.observe(this);
      this._applyPanel();
      window.addEventListener('pocket-media-changed', this._onPlayer);
      window.addEventListener('m3-np-core-ready', this._onPlayer);
      window.addEventListener('cassette-3d-sources', this._onPlayer);
      this._playTimer = setInterval(this._onPlayer, 1000);
      if (this._ctlMode() === 'always') this._showControls();
      if (!this.hasAttribute('view')) this._setView(this._view);
      this._paintFs();
      document.addEventListener('keydown', this._onKey);
      document.addEventListener('fullscreenchange', this._onFsChange);
      document.addEventListener('webkitfullscreenchange', this._onFsChange);
      if (this.hasAttribute('deck')) this._deckRun(); // v11.5
      this._build();
    }

    // Stops the loop and the observers when the card leaves the page; the scene is kept.
    disconnectedCallback() {
      document.removeEventListener('visibilitychange', this._onVis);
      window.removeEventListener('resize', this._onResize);
      if (this._ro) this._ro.disconnect();
      if (this._io) this._io.disconnect();
      window.removeEventListener('pocket-media-changed', this._onPlayer);
      window.removeEventListener('m3-np-core-ready', this._onPlayer);
      window.removeEventListener('cassette-3d-sources', this._onPlayer);
      this._cover(false);
      if (this._playTimer) clearInterval(this._playTimer);
      this._playTimer = null;
      clearTimeout(this._hideTimer);
      if (this._ctlMode() !== 'always') this._els.ctl.classList.remove('show');
      if (this._lyrTimer) clearInterval(this._lyrTimer);
      this._lyrTimer = null;
      if (this.hasAttribute('lyf')) this._closeLyf(); // v11.4
      if (this._dkRaf) { cancelAnimationFrame(this._dkRaf); this._dkRaf = 0; } // v11.5
      this._cueEnd(true);
      document.removeEventListener('keydown', this._onKey);
      document.removeEventListener('fullscreenchange', this._onFsChange);
      document.removeEventListener('webkitfullscreenchange', this._onFsChange);
      if (this._fs === 'page') this._exitFs(); // never leave Home Assistant's header hidden
      this._progOn(false);
      if (this._tape) this._tape.stop();
    }

    // Reads the YAML config and applies it; the labels are redrawn in place.
    setConfig(config) {
      const c = { ...DEFAULTS, ...(config || {}) };
      if (['auto', 'entity', 'ipod', 'webamp', 'always'].indexOf(c.source) < 0) c.source = 'auto';
      this._auto = null;
      this._config = c;
      this._els.lab.textContent = c.button_text;
      this._els.btn.href = c.button_url;
      this._els.cta.hidden = !c.show_button;
      this._els.foot.hidden = !c.show_credit;
      if (['auto', 'tap', 'always', 'off'].indexOf(c.controls) < 0) c.controls = 'auto';
      this._els.ctl.hidden = this._ctlMode() === 'off';
      if (this._ctlMode() === 'always') this._showControls(); else if (this.isConnected) this._hideControls();
      this.style.setProperty('--c3d-height', typeof c.height === 'number' ? c.height + 'px' : String(c.height));
      // v9: the right-hand buttons (extra_buttons: false hides them; lyrics: false hides the microphone)
      this._els.ext.hidden = c.extra_buttons === false;
      this._els.mic.hidden = c.lyrics === false;
      if ((c.extra_buttons === false && this._view !== 'cassette') || (c.lyrics === false && this._view === 'lyrics')) this._setView('cassette');
      this._labelKey = null;
      if (this.isConnected) this._applyPanel();
      this._syncPlayer();
    }

    // Receives Home Assistant state: handed to sources that want it (the iPod), and the card looks again as soon as
    // the followed media player changes (between the once-a-second checks).
    set hass(h) {
      this._hass = h;
      SOURCES.list.forEach((x) => { if (x.onHass) safe(() => x.onHass(h)); });
      const id = this._entityId(), st = id && h && h.states[id];
      if (st !== this._entSeen) { this._entSeen = st; if (this._config) requestAnimationFrame(() => this._syncPlayer()); }
    }

    // Calls a media_player action on a player (the followed one when no id is given).
    _call(service, data, id) {
      if (!this._hass) return;
      id = id || this._entityId();
      if (!id) return;
      this._hass.callService('media_player', service, { entity_id: id, ...(data || {}) })
        .catch((e) => console.warn('[cassette-3d-card]', service, 'failed on', id, e));
    }

    // Players the card may follow on its own (no entity set): every media player that is there and not hidden, minus
    // browser tabs and TV remotes (CONNECT_SKIP) and connect_exclude. Unlike Connect's list, duplicates such as
    // Music Assistant's _2 players count, since the one playing may be either.
    _followable() {
      const S = this._hass.states, R = this._hass.entities || {};
      const list = (v) => new Set([].concat(v || []).map(String));
      const ex = list(this._config.connect_exclude), inc = list(this._config.connect_include);
      return Object.keys(S).filter((id) => {
        if (!id.startsWith('media_player.') || S[id].state === 'unavailable' || S[id].state === 'unknown') return false;
        const reg = R[id] || {};
        return inc.has(id) || !(ex.has(id) || reg.hidden || CONNECT_SKIP.has(reg.platform || ''));
      });
    }

    // The media player the card follows: the one picked in Connect, else config entity, else (no entity set) the
    // one playing most recently started, kept while it plays, else the one paused most recently with a song on it,
    // else the first that is on. Sets _entExplicit when it
    // was chosen (Connect or config), so it is shown even with nothing on it.
    _entityId() {
      const S = this._hass && this._hass.states;
      this._entExplicit = false;
      if (!S) return null;
      const live = (id) => !!(id && S[id] && S[id].state !== 'unavailable' && S[id].state !== 'unknown');
      if (this._picked === undefined) { try { this._picked = localStorage.getItem(FOLLOW_KEY) || null; } catch (e) { this._picked = null; } }
      if (live(this._picked)) { this._entExplicit = true; return this._picked; }
      if (this._config.entity) { this._entExplicit = true; return this._config.entity; }
      const ids = this._followable();
      const playing = ids.filter((id) => S[id].state === 'playing');
      if (this._auto && playing.indexOf(this._auto) >= 0) return this._auto;
      if (playing.length) {
        playing.sort((x, y) => Date.parse(S[y].last_changed || 0) - Date.parse(S[x].last_changed || 0));
        return (this._auto = playing[0]);
      }
      // nothing plays: the player paused most recently with a song on it (e.g. Spotify you just paused), kept once chosen
      const paused = ids.filter((id) => S[id].state === 'paused' && S[id].attributes.media_title);
      if (this._auto && paused.indexOf(this._auto) >= 0) return this._auto;
      if (paused.length) {
        paused.sort((x, y) => Date.parse(S[y].last_changed || 0) - Date.parse(S[x].last_changed || 0));
        return (this._auto = paused[0]);
      }
      // v11.13: nothing plays or is paused anywhere and nothing is picked: This Browser is the default device
      const tbd = this._thisBrowserTarget();
      if (tbd) return (this._auto = tbd);
      if (live(this._auto) && S[this._auto].state !== 'off' && S[this._auto].state !== 'standby') return this._auto;
      const on = ids.filter((id) => S[id].state !== 'off' && S[id].state !== 'standby');
      return (this._auto = on.find((id) => S[id].attributes.media_title) || on[0] || null);
    }

    // v11.13: the player for This Browser when it can play (its Music Assistant player, else its Browser Mod one), or null.
    _thisBrowserTarget() {
      const tb = thisBrowser(this._hass);
      return tb && tb.ok ? (tb.ma || tb.id) : null;
    }

    // The two label texts: the current track on both sides, or the configured labels when there is none.
    _labels(src) {
      const c = this._config;
      const t = c.label_from_track ? trackWords(src) : '';
      return t ? [t, t] : [c.label_a, c.label_b];
    }

    // The track position for the tape to follow, or null (source: always, or no known length).
    _trackInfo(src) {
      if (this._config.source === 'always' || !src || !src.hasTrack || !(src.dur > 0) || src.pos == null) return null;
      return { pos: src.pos, dur: src.dur, playing: src.playing };
    }

    // The cover art link for the followed song ('' if none), from its source.
    _artFor(src) {
      const S = src && srcOf(src.key);
      return (S && S.art && safe(() => S.art(this, src))) || '';
    }

    // Fades the background to the cover's colours (dark ground, glow in its hue), or back to violet without a cover.
    _syncArt(src) {
      if (!this._tape) return;
      const url = this._config.color_from_art === false ? '' : this._artFor(src);
      if (url === this._artUrl) return;
      this._artUrl = url;
      const C = engine();
      if (!url) { this._tape.setGlow(null, null); this._lyfColour(null); return; }
      C.paletteFrom(url).then((pal) => {
        if (this._artUrl !== url || !this._tape) return;
        this._lyfColour(pal && pal.hi); // v11.4: the full-screen lyrics colour
        if (!pal) { this._tape.setGlow(null, null); return; }
        const [h, sat] = rgbToHsl(pal.hi);
        // the pen's violet is about 76% saturated at 53% lightness on a 7% ground; keep that, in the cover's hue.
        // A grey cover (little colour) stays grey rather than picking a random hue.
        const strength = Math.min(1, sat / 0.25);
        this._tape.setGlow(hslToRgb(h, 0.2 * strength, 0.075), hslToRgb(h, 0.76 * strength, 0.53));
      });
    }

    // Matches the tape and labels to the player (checked every second and on iPod changes).
    _syncPlayer() {
      if ((this.hasAttribute('phone') || this.hasAttribute('land')) && this._phoneBottom()) requestAnimationFrame(() => this._arrange()); // v11: M3 Control Strip came or went
      const src = this._src();
      // v9: song position for the progress bar, Recently played, and the queue panel when it is open
      this._pos = src && src.hasTrack ? { pos: src.pos, dur: src.dur, at: performance.now(), playing: src.playing } : null;
      this._canSeek = !!(src && src.hasTrack && src.dur > 0 && (!src.caps || src.caps.seek !== false));
      this._noteRecent(src);
      this._paintControls(src);
      this._syncLyrics(src);
      if (this._view === 'queue') this._renderQueue();
      if (this._view === 'connect') this._renderConnect();
      this._paintDevice(src);
      if (this.hasAttribute('lyf')) this._paintLyf(src);
      if (this.hasAttribute('deck')) this._paintDeck(src); // v11.5
      if ((this._themeName() === 'turntable') !== this.hasAttribute('tn')) this._arrange(); // v11.16: theme changed elsewhere (another card, the option)
      if (this.hasAttribute('tn')) this._paintTn(src); // v11.16
      if (this._pgOn()) { this._renderPgLyr(); this._paintPg(src); } // v11.7: the cards under the player
      this._paintHome(src); // v11.9: the home screen when nothing plays (phone, Music Assistant)
      this._paintLike(src); // v11.12: the heart next to the song
      this._remember(src); // v11.14: the last song, for Jump back in
      this._resumeTick(src);
      const labels = this._labels(src);
      const key = labels.join('\n');
      if (key !== this._labelKey) {
        this._labelKey = key;
        this._els.canvas.setAttribute('aria-label', `A clear cassette tape in 3D with a paper label on each side. One says ${labels[0].replace(/^\n/, '').replace('\n', ' - ')} and the other says ${labels[1].replace(/^\n/, '').replace('\n', ' - ')}, in handwriting. The two reels turn while music plays. Drag the cassette, or press the arrow keys, to turn it.`);
        if (this._tape) this._tape.setLabels(labels[0], labels[1]);
      }
      if (!this._tape) return;
      if (!this._cue) this._tape.setTrack(this._trackInfo(src)); // v11.5: REW / FF held winds the tape itself
      this._syncArt(src);
      const on = isPlaying(this._config.source, src);
      if (on === this._lastPlaying) return;
      this._lastPlaying = on;
      this._tape.setPlaying(on);
      // auto mode: controls held up while paused start their fade once music plays
      if (on && this._els.ctl.classList.contains('show')) this._armHide();
    }

    // Tells Lovelace how many grid rows the card takes.
    getCardSize() { return 8; }

    // The config the card picker inserts when the card is added: the media player playing now, else the first that
    // can play music, else the first one (so the card shows something at once).
    static getStubConfig(hass) {
      const S = (hass && hass.states) || {};
      const ids = Object.keys(S).filter((id) => id.startsWith('media_player.') && S[id].state !== 'unavailable' && S[id].state !== 'unknown');
      const id = ids.find((x) => S[x].state === 'playing') || ids.find((x) => ((S[x].attributes || {}).supported_features || 0) & F.PLAY_MEDIA) || ids[0];
      return id ? { entity: id } : {};
    }

    // The visual editor shown in Home Assistant's card editor.
    static getConfigElement() { return document.createElement('cassette-3d-card-editor'); }

    // Home Assistant sets this to "panel" when the card fills a panel view.
    set layout(v) { this._layout = v; this._applyPanel(); }
    get layout() { return this._layout; }

    // Older Home Assistant versions set this instead of layout in panel views.
    set isPanel(v) { this._isPanel = v; this._applyPanel(); }
    get isPanel() { return this._isPanel; }

    // Turns full-page height on or off, and the resize listener with it.
    _applyPanel() {
      const on = this._layout === 'panel' || this._isPanel === true;
      this._panel = on;
      this.toggleAttribute('panel', on);
      window.removeEventListener('resize', this._onResize);
      if (on && this.isConnected) {
        window.addEventListener('resize', this._onResize);
        requestAnimationFrame(() => this._fit());
      } else {
        this.style.removeProperty('--c3d-fill-h');
      }
      this._cover(on && this.isConnected && this._config.cover_desktop !== false);
      if (this.hasAttribute('view')) this._paintFs(); // v9: the Full screen button shows in panel views
    }

    // Asks the M3 RetroBoot desktop icons to hide (and drop their right margin) while this card fills the page.
    _cover(on) {
      if (on === this._covering) return;
      this._covering = on;
      window.dispatchEvent(new CustomEvent('m3-desktop-cover', { detail: { id: this._coverId, on: on } }));
      // the card gets wider when the margin goes, so refit the height and the camera
      requestAnimationFrame(() => { this._fit(); if (this._tape) this._tape.fit(); });
    }

    // Sets the panel height to the window space below the card's top edge.
    _fit() {
      if (!this._panel || !this.isConnected) return;
      if (this.hasAttribute('pagefs')) { this.style.setProperty('--c3d-fill-h', window.innerHeight + 'px'); return; }
      const top = this.getBoundingClientRect().top + window.scrollY;
      this.style.setProperty('--c3d-fill-h', Math.max(0, Math.floor(window.innerHeight - top)) + 'px');
    }

    // Loads three.js and builds the scene once; later calls just restart the loop.
    async _build() {
      if (this._tape) { this._tape.fit(); this._run(); return; }
      if (this._building) return;
      this._building = true;
      try {
        const THREE = await loadDeps();
        if (!this._tape) {
          const src = this._src();
          const labels = this._labels(src);
          this._labelKey = labels.join('\n');
          this._lastPlaying = isPlaying(this._config.source, src);
          this._tape = buildTape(THREE, this._els.canvas, { labelA: labels[0], labelB: labels[1], playing: this._lastPlaying, track: this._trackInfo(src),
            onColor: (c) => { this._els.card.style.background = `rgb(${c.join(',')})`; this.style.setProperty('--c3d-bgc', `rgb(${c.join(',')})`); if (this._fs === 'page') this._themeColor(true); } });
          this._artUrl = undefined;
          this._syncArt(src);
          this._els.card.style.background = 'rgb(18,16,22)'; // the pen's ground, so a framed-aside cassette shows no seam
          if (this.hasAttribute('deck')) this._tape.setDeck(true); // v11.5
          this._laidOut = false;
          this._arrange();
        }
      } catch (e) {
        console.error('[cassette-3d-card] could not start the scene', e);
      } finally {
        this._building = false;
      }
      this._run();
    }

    // Runs the render loop only while the card is on the page, on screen, and the tab is visible.
    _run() {
      if (!this._tape) return;
      const go = this.isConnected && this._visible && document.visibilityState !== 'hidden';
      if (go) { this._tape.fit(); this._tape.start(); } else this._tape.stop();
      if (go) this._tnRun(); // v11.16
    }

    // Follows the song for the lyric line: looks lyrics up on a new song, keeps the position, runs the tick.
    _syncLyrics(src) {
      const C = engine();
      if (this._config.lyrics === false || !src || !src.hasTrack || !src.title) {
        this._lyr = null; this._lyrKey = null; this._lyrPos = null;
        if (this._lyrTimer) { clearInterval(this._lyrTimer); this._lyrTimer = null; }
        this._setLyric('');
        this._renderLyrics();
        this._renderLyf();
        this._renderPgLyr();
        return;
      }
      this._lyrPos = { pos: src.pos, at: performance.now(), playing: src.playing };
      const key = (src.artist || '') + '|' + src.title;
      if (key !== this._lyrKey) {
        this._lyrKey = key; this._lyr = null; this._setLyric('');
        C.fetchLyrics({ title: src.title, artist: src.artist, album: src.album || '', duration: src.dur || 0 })
          .then((r) => { if (this._lyrKey === key) { this._lyr = r; this._syncPlayer(); } });
      }
      const run = !!(this._lyr && this._lyr.status === 'synced' && src.playing && this.isConnected);
      if (run && !this._lyrTimer) this._lyrTimer = setInterval(() => this._lyricTick(), LYRIC_TICK_MS);
      if (!run && this._lyrTimer) { clearInterval(this._lyrTimer); this._lyrTimer = null; }
      this._renderLyrics();
      this._renderLyf();
      this._renderPgLyr();
      this._lyricTick();
    }

    // Shows the lyric for the current position (moved on since the last player read): the one line under the
    // cassette, or (v9) the highlighted line in the lyrics view. The one line is hidden while lyrics or queue are open.
    _lyricTick() {
      const L = this._lyr, p = this._lyrPos, C = engine();
      let i = -1;
      if (L && p && C && L.status === 'synced' && p.pos != null) {
        const pos = p.pos + (p.playing ? (performance.now() - p.at) / 1000 : 0);
        i = C.lyricIndex(L, pos);
      }
      if (this._view === 'lyrics') this._tickLyricsView(i);
      if (this._view === 'lyrics' && this.hasAttribute('phone')) this._paintOne(i); // v11.4: one line on the phone
      if (this.hasAttribute('lyf')) this._tickLyf(i);
      if (this.hasAttribute('pgdown')) this._tickPgLyr(i); // v11.7
      if (this._view !== 'cassette' || !L || !p || !C) { this._setLyric(''); return; }
      if (L.status === 'instrumental') { this._setLyric('♪ Instrumental'); return; }
      if (L.status !== 'synced' || p.pos == null) { this._setLyric(''); return; }
      const t = i >= 0 ? String(L.lines[i].text || '').trim() : '';
      this._setLyric(i < 0 ? '' : t || '♪');
    }

    // Scrolls to a new lyric line: the old one flies up and fades, the new one rises in from below.
    _setLyric(text) {
      const box = this._els.lyr;
      if (this._els.micTxt && text !== box.dataset.t) this._els.micTxt.textContent = text;
      this._flyText(box, text);
    }

    // v11.4: puts `text` in a one-line lyric box (the line under the cassette, or the phone lyrics view): the old
    // line flies up and fades, the new one rises in. `cls` is added to the line (note: a smaller grey message).
    _flyText(box, text, cls) {
      const key = (cls || '') + '|' + text;
      if (box.dataset.t === key) return;
      box.dataset.t = key;
      box.querySelectorAll('.ln:not(.out)').forEach((old) => {
        old.classList.add('out');
        setTimeout(() => old.remove(), LYRIC_FLY_MS + 50);
      });
      if (!text) return;
      const ln = document.createElement('div');
      ln.className = 'ln in' + (cls ? ' ' + cls : '');
      ln.textContent = text;
      box.appendChild(ln);
      if (box === this._els.lyOne && !cls) this._fitOne(ln); // v11.6
      void ln.offsetHeight; // start from below, then let the transition run
      ln.classList.remove('in');
    }

    // v11.6: shrinks the phone's one lyric line (30px down to 18px) until it fits its box, so it never gets cut off.
    _fitOne(ln) {
      const H = this._els.lyOne.clientHeight;
      if (!H) return;
      let size = 30;
      ln.style.fontSize = size + 'px';
      while (ln.scrollHeight > H && size > 18) { size -= 2; ln.style.fontSize = size + 'px'; }
    }

    // Fixes the lyric line just above where the controls sit (their layout keeps its size while hidden).
    _placeLyrics() {
      const h = this._els.ctl.offsetHeight;
      if (h) this.style.setProperty('--c3d-lyr-bottom', Math.max(0, h - 32) + 'px');
      else this.style.removeProperty('--c3d-lyr-bottom');
    }

    // The controls mode from the config: auto, tap, always or off (show_controls: false = off).
    _ctlMode() {
      const c = this._config;
      return c.show_controls === false ? 'off' : (c.controls || 'auto');
    }

    // Wires the playback controls: mouse movement / taps show and hide them, the buttons run the player.
    _bindControls() {
      const cv = this._els.canvas, card = this._els.card;
      let down = null;
      cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType, moved: false }; });
      cv.addEventListener('pointermove', (e) => {
        if (!down || down.moved || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
        down.moved = true;
        // dragging the cassette with the mouse puts the controls away (auto mode)
        if (down.type === 'mouse' && this._ctlMode() === 'auto') this._hideControls();
      });
      cv.addEventListener('pointerup', () => {
        if (!down) return;
        const d = down; down = null;
        if (d.moved || performance.now() - d.t >= 500) return;
        const mode = this._ctlMode();
        if (mode === 'auto' && d.type === 'mouse') this._showControls('mouse'); // a click never hides them
        else if (mode === 'auto' || mode === 'tap') this._toggleControls();
      });
      cv.addEventListener('pointercancel', () => { down = null; });
      cv.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._showControls('touch'); } });
      // auto mode, mouse only: moving over the card shows them, leaving the card hides them
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || this._ctlMode() !== 'auto' || (down && down.moved)) return;
        if (this._els.ctl.classList.contains('show') && e.composedPath().includes(this._els.ctl)) return; // over the buttons: keep
        this._showControls('mouse');
      });
      card.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && this._ctlMode() === 'auto') this._hideControls(); });
      [['pv', 'prev'], ['pp', 'play'], ['nx', 'next']].forEach(([cls, what]) => {
        this._els.ctl.querySelector('.' + cls).addEventListener('click', (e) => {
          e.stopPropagation();
          this._control(what);
          this._armHide();
        });
      });
      // keep them up while the pointer or keyboard focus is on them
      this._els.ctl.addEventListener('pointerenter', () => clearTimeout(this._hideTimer));
      this._els.ctl.addEventListener('pointerleave', () => this._armHide());
      this._els.ctl.addEventListener('focusin', () => clearTimeout(this._hideTimer));
    }

    // Shows the controls and (re)starts their fade timer; `input` is 'mouse' or 'touch'.
    _showControls(input) {
      if (this._ctlMode() === 'off') return;
      if (input) this._input = input;
      const ctl = this._els.ctl;
      if (!ctl.classList.contains('show')) { ctl.classList.add('show'); this.setAttribute('ctl', ''); this._paintControls(); this._progOn(true); }
      this._armHide();
    }

    // Hides the controls at once (never in always mode).
    _hideControls() {
      if (this._ctlMode() === 'always') return;
      if (this._phoneFixed()) return; // v11: phone layout (not full screen) keeps its controls, like Spotify
      if ((this._view === 'queue' || this._view === 'connect') && !this.hasAttribute('narrow')) return; // v9: an open panel keeps them up
      clearTimeout(this._hideTimer);
      this._els.ctl.classList.remove('show');
      this.removeAttribute('ctl');
      this._progOn(false);
      this._tipHide();
    }

    // A tap: shows the controls, or hides them if they are already up.
    _toggleControls() {
      if (this._els.ctl.classList.contains('show')) this._hideControls();
      else this._showControls('touch');
    }

    // (Re)starts the fade timer: 3 s after mouse movement, 4 s after a tap. In auto mode the
    // controls only fade while music plays; _syncPlayer re-arms the timer when play starts.
    _armHide() {
      clearTimeout(this._hideTimer);
      const mode = this._ctlMode();
      if (mode === 'always' || mode === 'off' || this._phoneFixed()) return;
      const ms = mode === 'auto' && this._input === 'mouse' ? HIDE_MOUSE_MS : HIDE_TOUCH_MS;
      this._hideTimer = setTimeout(() => {
        if (mode === 'auto' && !this._lastPlaying) return; // paused / nothing loaded: stay up
        this._hideControls();
      }, ms);
    }

    // Runs play/pause, next or previous on the player the cassette follows.
    _control(what) {
      const src = this._src();
      if (what === 'play' && !(src && src.hasTrack) && this._lastSong()) { this._resumeLast(); return; } // v11.14: Jump back in
      if (!src) return;
      const S = srcOf(src.key);
      try {
        if (S && S.control && !(src.caps && src.caps[what] === false)) S.control(this, src, what);
      } catch (e) { console.warn('[cassette-3d-card] control failed', e); }
      setTimeout(() => this._syncPlayer(), 250);
    }

    // Shows play or pause, and dims the buttons when there is nothing to control.
    _paintControls(src) {
      if (!this._els.ctl.classList.contains('show')) return;
      if (src === undefined) src = this._src();
      const none = !src, playing = !!(src && src.playing);
      this._els.play.classList.toggle('on', playing);
      this._els.play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      const caps = (src && src.caps) || {};
      const L0 = !(src && src.hasTrack) ? this._lastSong() : null; // v11.14: nothing on: the last song, ready to resume
      [[this._els.play, 'play'], [this._els.prev, 'prev'], [this._els.next, 'next']].forEach(([b, k]) => { b.disabled = (k === 'play' && L0) ? false : none || caps[k] === false; });
      // now-playing row: cover, title, artist, Lossless for FLAC
      const E = this._els, has = !!(src && src.hasTrack);
      const art = has ? this._artFor(src) : L0 ? L0.art || '' : '';
      E.np.classList.toggle('ghost', !!L0); // v11.14
      if (E.npArt.dataset.src !== art) { E.npArt.dataset.src = art; if (art) E.npArt.src = art; else E.npArt.removeAttribute('src'); }
      E.npArt.hidden = !art;
      const title = has ? src.title : L0 ? L0.t : 'Not playing', artist = has ? src.artist : L0 ? L0.a || '' : '';
      this._setMq(E.npTitle, title);
      this._setMq(E.npArtist, artist);
      this._paintPhone(src, art, title, artist, playing);
      // quality: Lossless (FLAC, green) or the MP3 bitrate (grey), read once per song
      const file = has ? fileOf(src) : '', url = has ? urlOf(src) : '';
      const flac = /\.flac(\?|$)/i.test(file) || /\.flac(\?|$)/i.test(url);
      const mp3 = !flac && (/\.mp3(\?|$)/i.test(file) || /\.mp3(\?|$)/i.test(url)) && url;
      const want = flac ? 'Lossless' : '';
      E.npQ.classList.toggle('ll', flac);
      if (mp3) {
        const key = url.split('?')[0];
        if (this._kbpsFor !== key) {
          this._kbpsFor = key; E.npQ.textContent = ''; E.npQ.hidden = true;
          mp3Kbps(url).then((t) => { if (this._kbpsFor === key) { E.npQ.textContent = t; E.npQ.hidden = !t; } });
        }
      } else {
        this._kbpsFor = null;
        E.npQ.textContent = want; E.npQ.hidden = !want;
      }
      // v9: shuffle and repeat, progress bar and volume
      this._paintModes(src);
      this._paintProgress();
      this._paintVolume(src);
    }

    // Puts text in a now-playing line (title or artist) and makes it scroll if it is too long (_fitMq).
    _setMq(el, text) {
      if (el.dataset.t === text) return;
      el.dataset.t = text;
      el.textContent = '';
      if (text) { const sp = document.createElement('span'); sp.textContent = text; el.appendChild(sp); }
      this._fitMq(el);
    }

    // Long lines scroll like Spotify: wait 2.5 s, slide left (about 55 px a second) to show the end, wait, slide
    // back, repeat. Runs as a Web Animation on the line's text; none when the system asks for reduced motion
    // (the line then ends with …).
    _fitMq(el) {
      const els = el ? [el] : [this._els.npTitle, this._els.npArtist, this._els.mTi]; // v11.15: the queue's mini player too
      const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      els.forEach((x) => {
        if (x._mq) { x._mq.cancel(); x._mq = null; }
        x.classList.remove('mq');
        const over = x.scrollWidth - x.clientWidth;
        if (still || !x.firstChild || !x.clientWidth || over <= 2) return;
        x.classList.add('mq');
        const d = over + 14, hold = 2.5, move = Math.max(1.5, d / 55), T = 2 * (hold + move);
        const at = (v) => ({ transform: `translateX(${v}px)` });
        x._mq = x.firstChild.animate([
          { ...at(0), offset: 0 }, { ...at(0), offset: hold / T, easing: 'ease-in-out' },
          { ...at(-d), offset: (hold + move) / T }, { ...at(-d), offset: (2 * hold + move) / T, easing: 'ease-in-out' },
          { ...at(0), offset: 1 },
        ], { duration: T * 1000, iterations: Infinity });
      });
    }

    // ---------- v9: right-hand buttons, progress bar, volume, full screen, queue panel, lyrics view ----------

    // The player the cassette follows (the same choice as everywhere else in the card).
    _src() {
      const s = chooseSource(this, this._config.source === 'always' ? 'auto' : this._config.source);
      const now = performance.now(), H = this._srcHold;
      if (s && s.hasTrack) { this._srcHold = { src: s, at: now }; return s; }
      // v11.17: Music Assistant's browser players go "idle" for about a second between songs; the same player keeps
      // its last song for TRACK_HOLD_MS so the card does not flash "Jump back in" (then it looks again)
      const same = s ? s.key === H?.src.key && s.entity === H?.src.entity // the same player, or none chosen while ours is still there
        : !!(H && (H.src.key !== 'entity' || readEntity(this._hass, H.src.entity)));
      if (H && same && now - H.at < TRACK_HOLD_MS) {
        if (!this._holdT) this._holdT = setTimeout(() => { this._holdT = null; this._syncPlayer(); }, TRACK_HOLD_MS - (now - H.at) + 50);
        const P = H.src;
        return P.playing && P.pos != null ? { ...P, pos: P.dur > 0 ? Math.min(P.dur, P.pos + (now - H.at) / 1000) : P.pos + (now - H.at) / 1000 } : P;
      }
      return s;
    }

    // Wires the v9 parts: the right-hand buttons, the progress and volume bars, the queue panel and the lyrics view.
    _bindExtras() {
      const E = this._els;
      const tap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(); this._armHide(); });
      tap(E.mic, () => this._setView(this._view === 'lyrics' ? 'cassette' : 'lyrics'));
      tap(E.qbtn, () => this._setView(this._view === 'queue' ? 'cassette' : 'queue'));
      tap(E.cbtn, () => this._setView(this._view === 'connect' ? 'cassette' : 'connect'));
      E.cx.addEventListener('click', () => this._setView('cassette'));
      E.clist.addEventListener('click', (e) => { const row = e.target.closest('.row[data-target]'); if (row) this._connectTo(row.dataset.target); });
      tap(E.fs, () => this._toggleFs());
      tap(E.shuf, () => this._toggleShuffle());
      tap(E.rep, () => this._cycleRepeat());
      tap(E.vbtn, () => this._toggleMute());
      this._bindBar(E.bar, (f, done, step) => this._seekTo(f, done, step));
      this._bindBar(E.vbar, (f, done, step) => this._setVolume(f, done, step));
      E.qx.addEventListener('click', () => this._setView('cassette'));
      E.qdim.addEventListener('click', () => this._setView('cassette'));
      E.tabs.forEach((t) => t.addEventListener('click', () => { this._qtab = t.dataset.tab; this._qsig = null; this._renderQueue(); }));
      E.qlist.addEventListener('click', (e) => { const row = e.target.closest('.row[data-kind]'); if (row) this._playFromRow(row); });
      this._bindSheetDrag(E.qp, E.qhead);
      this._bindSheetDrag(E.cp, E.chead);
      // lyrics: your own scrolling pauses the follow for a moment; a tap on a synced line jumps there,
      // a tap anywhere else shows or hides the controls (the lyrics cover the cassette's tap area)
      ['wheel', 'touchmove', 'pointerdown'].forEach((n) => E.lyvScroll.addEventListener(n, () => { this._lyvUser = performance.now(); }, { passive: true }));
      E.lyv.addEventListener('click', (e) => {
        if (e.target.closest('.one, .lyx')) { e.stopPropagation(); this._openLyf(); return; } // v11.4
        const ln = e.target.closest('.ln[data-t]');
        if (ln) { this._seekSeconds(+ln.dataset.t); this._lyvUser = 0; return; }
        this._toggleControls();
      });
      this._bindLyf(); // v11.4: full-screen lyrics
      // the browser's own full screen ended (Esc, swipe, back button)
      this._onFsChange = () => { const el = document.fullscreenElement || document.webkitFullscreenElement; if (this._fs === 'api' && el !== this) this._exitFs(); };
      this._onKey = (e) => this._key(e);
    }

    // Makes a thin bar draggable (progress or volume): onSet(fraction, done) while dragging and on release; arrow keys step.
    _bindBar(bar, onSet) {
      const frac = (e) => { const r = bar.getBoundingClientRect(); return r.width ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0; };
      bar.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); e.preventDefault();
        try { bar.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        bar.classList.add('drag'); clearTimeout(this._hideTimer);
        this._dragBar = bar; // v11.8: which bar the time bubble goes on (_seekTo)
        onSet(frac(e), false);
        const move = (ev) => onSet(frac(ev), false);
        const up = (ev) => {
          bar.classList.remove('drag'); this._dragBar = null;
          bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up);
          onSet(frac(ev), true); this._armHide();
        };
        bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
      });
      bar.addEventListener('click', (e) => e.stopPropagation());
      bar.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        onSet(null, true, d);
      });
    }

    // The song position now (moved on since the last player read) and its length, or null.
    _posNow() {
      const P = this._pos;
      if ((!P || P.pos == null) && !(this._src() || {}).hasTrack) { const L = this._lastSong(); if (L && L.dur > 0) return { pos: L.pos || 0, dur: L.dur, ghost: true }; } // v11.14
      if (!P || P.pos == null) return null;
      const pos = P.pos + (P.playing ? (performance.now() - P.at) / 1000 : 0);
      return { pos: P.dur > 0 ? Math.min(pos, P.dur) : pos, dur: P.dur };
    }

    // Starts or stops moving the progress bar (only while the controls show).
    _progOn(on) {
      if (on && !this._progTimer) { this._paintProgress(); this._progTimer = setInterval(() => this._paintProgress(), PROGRESS_MS); }
      if (!on && this._progTimer) { clearInterval(this._progTimer); this._progTimer = null; }
    }

    // Draws the progress bar and the two times (dimmed when the song has no known length, e.g. radio).
    _paintProgress() {
      const E = this._els, P = this._posNow(), has = !!(P && P.dur > 0);
      E.prog.classList.toggle('off', !has);
      const pos = this._dragSeek != null ? this._dragSeek : has ? P.pos : 0;
      E.bar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      const cur = has ? fmtTime(pos) : '-:--', tot = has ? fmtTime(P.dur) : '-:--';
      if (E.tcur.textContent !== cur) E.tcur.textContent = cur;
      if (E.ttot.textContent !== tot) E.ttot.textContent = tot;
      E.bar.setAttribute('aria-valuemax', has ? Math.round(P.dur) : 0);
      E.bar.setAttribute('aria-valuenow', Math.round(pos));
      E.bar.setAttribute('aria-valuetext', `${cur} of ${tot}`);
      // v11 phone: the queue's mini player bar and the Now playing card's times
      if (E.mBar) E.mBar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      if (this.hasAttribute('lyf')) this._paintLyfProg(); // v11.4
      if (this.hasAttribute('deck')) this._paintDeckTime(); // v11.5
      const st = this._view === 'queue' && E.qlist.querySelector('.npc .tm');
      if (st) { const t = has ? `${cur} / ${tot}` : ''; if (st.textContent !== t) st.textContent = t; } // v11.7b: own line
      if (st) { const eq = st.parentNode.querySelector('.eq'); if (eq) eq.classList.toggle('on', !!(this._pos && this._pos.playing)); } // v11.15
    }

    // Progress bar dragged / clicked / arrow keys (5 s per press): jumps the song there when released.
    _seekTo(f, done, step) {
      const P = this._posNow();
      if (!P || !(P.dur > 0) || !this._canSeek) return;
      const sec = step ? Math.max(0, Math.min(P.dur, P.pos + step * 5)) : f * P.dur;
      this._dragSeek = done ? null : sec;
      if (!done && !step && this._dragBar) this._bubble(this._dragBar, sec); // v11.8
      this._paintProgress();
      if (done) this._seekSeconds(sec);
    }

    // v11.8: the time bubble over a progress bar while it is dragged (Spotify style), so you can land on a spot.
    _bubble(bar, sec) {
      let b = bar.querySelector('.bub');
      if (!b) { b = document.createElement('span'); b.className = 'bub'; b.setAttribute('aria-hidden', 'true'); bar.appendChild(b); }
      const t = fmtTime(sec);
      if (b.textContent !== t) b.textContent = t;
    }

    // Jumps the followed player to `sec` seconds (the tape, progress bar and lyrics follow at once).
    _seekSeconds(sec) {
      const src = this._src();
      const S = src && srcOf(src.key);
      if (!S || !S.seek || !(sec >= 0) || !this._canSeek) return;
      try {
        S.seek(this, src, sec);
      } catch (e) { console.warn('[cassette-3d-card] seek failed', e); }
      const now = performance.now();
      if (this._pos) this._pos = { ...this._pos, pos: sec, at: now };
      if (this._lyrPos) this._lyrPos = { ...this._lyrPos, pos: sec, at: now };
      this._paintProgress();
      this._lyricTick();
      setTimeout(() => this._syncPlayer(), 300);
    }

    // What the volume control can do for the followed player: { can, level 0-1 }. iPhone / iPad: web pages cannot
    // change music volume (only the side buttons can), so it is offered there only when the iPod plays on a speaker.
    _volInfo(src) {
      const S = src && srcOf(src.key);
      return (S && S.volume && safe(() => S.volume(this, src))) || { can: false, level: 0 };
    }

    // Volume bar dragged / clicked / arrow keys (5% per press). A speaker gets at most one change every 200 ms.
    _setVolume(f, done, step) {
      const src = this._src(), V = this._volInfo(src);
      if (!V.can) return;
      const v = step ? Math.max(0, Math.min(1, V.level + step * 0.05)) : f;
      this._volDrag = done ? null : v;
      if (v > 0) this._unmute = v;
      const now = performance.now();
      if (done || !V.throttle || now - (this._volSent || 0) > 200) { this._volSent = now; this._applyVolume(src, v); }
      this._paintVolume(src, v);
    }

    // Sends a volume (0-1) to the followed player.
    _applyVolume(src, v) {
      try {
        const S = srcOf(src.key);
        if (S && S.setVolume) S.setVolume(this, src, v);
      } catch (e) { console.warn('[cassette-3d-card] volume failed', e); }
    }

    // The speaker icon: mutes (volume 0), or goes back to the level before muting.
    _toggleMute() {
      const src = this._src(), V = this._volInfo(src);
      if (!V.can) return;
      const v = V.level > 0 ? 0 : this._unmute || V.back || 0.5;
      if (V.level > 0) this._unmute = V.level;
      this._applyVolume(src, v);
      this._paintVolume(src, v);
      setTimeout(() => this._paintVolume(), 400);
    }

    // Draws the volume bar and picks the speaker icon; hides both when the volume cannot be changed here.
    _paintVolume(src, level) {
      if (src === undefined) src = this._src();
      const E = this._els, V = this._volInfo(src);
      E.vol.hidden = !V.can;
      if (E.pct) E.pct.hidden = !V.can;
      if (E.dkVol) E.dkVol.hidden = !V.can; // v11.5: the deck's volume (sideways)
      if (!V.can) return;
      const v = level != null ? level : this._volDrag != null ? this._volDrag : V.level;
      E.vbar.style.setProperty('--f', Math.max(0, Math.min(1, v)).toFixed(3));
      E.vbar.setAttribute('aria-valuenow', Math.round(v * 100));
      if (E.pct) E.pct.textContent = Math.round(v * 100) + '%';
      const icon = v <= 0 ? 'volOff' : v < 0.5 ? 'volLow' : 'volHigh';
      if (E.dkVbar) {
        E.dkVbar.style.setProperty('--f', Math.max(0, Math.min(1, v)).toFixed(3)); E.dkVbar.setAttribute('aria-valuenow', Math.round(v * 100));
        if (E.dkVb.dataset.ic !== icon) { E.dkVb.dataset.ic = icon; E.dkVb.innerHTML = svgIcon(icon); E.dkVb.setAttribute('aria-label', v <= 0 ? 'Unmute' : 'Mute'); }
      }
      if (E.vbtn.dataset.ic !== icon) {
        E.vbtn.dataset.ic = icon; E.vbtn.innerHTML = svgIcon(icon);
        E.vbtn.setAttribute('aria-label', v <= 0 ? 'Unmute' : 'Mute');
      }
    }

    // Whether the browser offers real full screen for an element (not on iPhone).
    _fsApi() {
      return !!((this.requestFullscreen || this.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
    }

    // Full screen on / off.
    _toggleFs() { if (this._fs) this._exitFs(); else this._enterFs(); }

    // Full screen: the browser's own (computer, Android, iPad); on iPhone, hides the menu bar, header and Control Strip.
    _enterFs() {
      if (this._fsApi()) {
        this._fs = 'api';
        try {
          const r = (this.requestFullscreen || this.webkitRequestFullscreen).call(this, { navigationUI: 'hide' });
          if (r && r.catch) r.catch(() => { this._fs = null; if (this._pageFsOk()) this._pagFs(true); this._paintFs(); });
        } catch (e) { this._fs = null; if (this._pageFsOk()) this._pagFs(true); }
      } else if (this._pageFsOk()) this._pagFs(true);
      this._paintFs();
    }

    // Whether page full screen (hiding Home Assistant's header) is allowed: config page_fullscreen, default on.
    _pageFsOk() { return this._config.page_fullscreen !== false; }

    // Leaves full screen (either kind).
    _exitFs() {
      const mode = this._fs;
      this._fs = null;
      if (mode === 'api') {
        const el = document.fullscreenElement || document.webkitFullscreenElement;
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (el === this && exit) { try { const r = exit.call(document); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ } }
      } else if (mode === 'page') this._pagFs(false);
      this._paintFs();
    }

    // Page full screen (iPhone): a style in Home Assistant's frame (hui-root) hides its header with the M3 menu bar,
    // and the Control Strip, while hui-root carries the class c3d-fs. The desktop icons are already hidden (COVER DESKTOP).
    _pagFs(on) {
      if (on) {
        const root = this._huiRoot();
        if (!root || !root.shadowRoot) return; // unknown layout: change nothing
        const sr = root.shadowRoot, sheet = fsSheet();
        if (!sr.adoptedStyleSheets.includes(sheet)) sr.adoptedStyleSheets = [...sr.adoptedStyleSheets, sheet];
        root.classList.add('c3d-fs');
        this._fsRoot = root; this._fs = 'page';
        this.setAttribute('pagefs', ''); // v11.1: the card is pinned over the whole screen (see _pageTop)
        this._themeColor(true);
        requestAnimationFrame(() => this._pageTop());
        setTimeout(() => this._pageTop(), 400);
      } else if (this._fsRoot) {
        this._fsRoot.classList.remove('c3d-fs');
        this._fsRoot = null;
        this.removeAttribute('pagefs');
        this.style.removeProperty('--c3d-safe-top');
        this._themeColor(false);
      }
      // the card's top edge moves, so refit its height now and once the page has settled
      requestAnimationFrame(() => this._fit());
      setTimeout(() => { this._fit(); this._arrange(); }, 350);
    }

    // Page full screen: how much room to leave at the top for the iPhone's status bar. The card is pinned to the
    // screen's top edge; if it really starts there, that is the safe area; if something still sits above it (Home
    // Assistant already keeps the page below the status bar, as in the companion app), only what is left of it.
    _pageTop() {
      if (this._fs !== 'page') return;
      const probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px)';
      document.body.appendChild(probe);
      const env = parseFloat(getComputedStyle(probe).paddingTop) || 0;
      probe.remove();
      const top = Math.max(0, this.getBoundingClientRect().top);
      this.style.setProperty('--c3d-safe-top', Math.max(0, Math.round(env - top)) + 'px');
      this._fit(); this._arrange();
    }

    // While page full screen is on, the browser's top bar colour (meta theme-color) matches the card; put back after.
    _themeColor(on) {
      const m = document.querySelector('meta[name="theme-color"]');
      if (!m) return;
      if (on) {
        if (this._tcWas == null) this._tcWas = m.getAttribute('content') || '';
        // (called again as the cover colour fades, so the bar follows it)
        m.setAttribute('content', (this.hasAttribute('lyf') && this._lyfBg) || (this.hasAttribute('deck') && DECK_BG) || this._els.card.style.background || 'rgb(18,16,22)'); // v11.4: the lyrics sheet's colour; v11.5 the deck's
      } else if (this._tcWas != null) { m.setAttribute('content', this._tcWas); this._tcWas = null; }
    }

    // Home Assistant's hui-root above this card (through the shadow roots), or null.
    _huiRoot() {
      let n = this;
      while (n) { if (n.tagName === 'HUI-ROOT') return n; n = n.parentNode || n.host || null; }
      return null;
    }

    // Shows which full screen state the card is in (attribute + button icon).
    _paintFs() {
      if (!this._els) return;
      if (this._fs) this.setAttribute('fs', this._fs); else this.removeAttribute('fs');
      const E = this._els;
      E.fs.innerHTML = svgIcon(this._fs ? 'fsOff' : 'fsOn');
      E.fs.setAttribute('aria-label', this._fs ? 'Exit full screen' : 'Full screen');
      E.fs.setAttribute('aria-pressed', this._fs ? 'true' : 'false');
      const mi = E.menu && E.menu.querySelector('[data-act="fs"]');
      if (mi) { mi.textContent = this._fs ? 'Exit full screen' : 'Full screen'; mi.hidden = E.fs.hidden; }
      if (this.hasAttribute('phone')) { if (this._fs) this._armHide(); else this._showControls(this._input); }
      E.fs.hidden = !(this._fsApi() || this._fs || (this._panel && this._pageFsOk()));
      if (mi) mi.hidden = E.fs.hidden;
      setTimeout(() => this._arrange(), 60);
    }

    // Keys while the card fills the page or is full screen: F full screen, L lyrics, Q queue, Space play / pause,
    // Esc closes the lyrics or queue (then leaves full screen).
    _key(e) {
      if (!this.isConnected || !this._visible || !(this._panel || this._fs)) return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.composedPath()[0];
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      const k = e.key;
      if (k === 'f' || k === 'F') this._toggleFs();
      else if ((k === 'l' || k === 'L') && this._config.lyrics !== false && this._config.extra_buttons !== false) this._setView(this._view === 'lyrics' ? 'cassette' : 'lyrics');
      else if ((k === 'q' || k === 'Q') && this._config.extra_buttons !== false) this._setView(this._view === 'queue' ? 'cassette' : 'queue');
      else if (k === ' ') { if (t && t.tagName === 'BUTTON') return; this._control('play'); }
      else if (k === 'Escape' && this.hasAttribute('lyf')) this._closeLyf(); // v11.4
      else if (k === 'Escape') { if (this._view !== 'cassette') this._setView('cassette'); else if (this._fs === 'page') this._exitFs(); else return; }
      else return;
      e.preventDefault();
      if (k !== 'Escape') this._showControls(this._input);
    }

    // Switches what the card shows: 'cassette', 'lyrics' or 'queue' (lyrics and queue take turns).
    _setView(v) {
      if (v === 'lyrics' && this._config.lyrics === false) v = 'cassette';
      const was = this._view;
      if (v !== 'cassette' && this._els.pg.scrollTop) this._els.pg.scrollTop = 0; // v11.7
      if (v === 'queue') setTimeout(() => this._fitMq(this._els.mTi), 350); // v11.15: measure the mini player's line once the sheet is up
      if (v !== 'lyrics' && this.hasAttribute('lyf')) this._closeLyf(); // v11.4
      this._view = v;
      this.setAttribute('view', v);
      const E = this._els;
      [[E.mic, 'lyrics'], [E.qbtn, 'queue'], [E.cbtn, 'connect']].forEach(([b, name]) => { b.classList.toggle('on', v === name); b.setAttribute('aria-pressed', v === name ? 'true' : 'false'); });
      E.qp.inert = v !== 'queue'; E.qp.setAttribute('aria-hidden', v !== 'queue');
      E.cp.inert = v !== 'connect'; E.cp.setAttribute('aria-hidden', v !== 'connect');
      if (v === 'connect') { this._csig = null; this._renderConnect(); this._showControls(this._input); }
      E.lyv.inert = v !== 'lyrics'; E.lyv.setAttribute('aria-hidden', v !== 'lyrics');
      if (v === 'queue') { this._qsig = null; this._renderQueue(); this._showControls(this._input); }
      if (v === 'lyrics' && was !== 'lyrics') { this._lyvKey = null; this._lyvUser = 0; delete this._els.lyOne.dataset.t; this._renderLyrics(); }
      this._arrange();
      this._lyricTick();
      this._paintTop();
    }

    // Places the cassette for the view and card size: beside the queue panel, small beside the lyrics, or (phone
    // lyrics) hidden. Also sets --c3d-qw (queue panel width) and --c3d-ctl-h (controls height) for the CSS.
    _arrange() {
      const card = this._els.card, w = card.clientWidth, h = card.clientHeight;
      if (!w || !h) return;
      const narrow = w < NARROW_PX;
      this.toggleAttribute('narrow', narrow);
      // v11: phone held upright (narrow and taller than wide): the Spotify-style phone layout
      const phone = narrow && h > w * 1.1 && this._config.phone_layout !== false;
      if (phone !== this.hasAttribute('phone')) this._setPhone(phone);
      // v11.2: a phone held sideways (touch screen, short and wide card): cassette left, song and controls right
      const land = !phone && h < 560 && w > h * 1.3 && this._config.phone_layout !== false && COARSE();
      if (land !== this.hasAttribute('land')) this._setLand(land);
      if (!phone && !land && this.hasAttribute('lyf')) this._closeLyf(); // v11.4: the sheet is for phones only
      // v11.5: the Tape Recorder theme (phone layouts only)
      const theme = this._themeName();
      const deck = (phone || land) && theme === 'tape_recorder';
      if (deck !== this.hasAttribute('deck')) this._setDeck(deck);
      if (this._els.pg.scrollTop && !this._pgOk()) { this._els.pg.scrollTop = 0; this.removeAttribute('pgdown'); } // v11.7
      const ctlH = this._els.ctl.offsetHeight || 0;
      const qw = Math.round(Math.min(380, Math.max(300, w * 0.3)));
      this.style.setProperty('--c3d-qw', qw + 'px');
      this.style.setProperty('--c3d-ctl-h', ctlH + 'px');
      let f = null;
      if (deck) f = this._deckFrame(w, h);
      else if (phone) f = this._phoneFrame(w, h);
      else if (land) f = this._landFrame(w, h);
      else if (narrow && this._view !== 'lyrics') {
        // phone held upright: the bottom is kept for the controls and the lyric line above them (their layout keeps
        // its size while hidden), and the cassette fits the space above, so nothing overlaps and it never jumps
        const lyrH = this._config.lyrics === false ? 0 : this._els.lyr.offsetHeight || 0;
        const reserved = ctlH ? Math.max(0, ctlH - 32) + lyrH + 12 : lyrH + 12;
        f = { x: 0, y: 0, w: 1, h: Math.max(0.35, (h - reserved) / h), m: 0.62 };
      } else if (!narrow && (this._view === 'queue' || this._view === 'connect')) f = { x: 0, y: 0, w: (w - qw - 12) / w, h: 1 };
      else if (!narrow && this._view === 'lyrics') f = { x: 0, y: 0, w: 0.38, h: Math.max(0.4, (h - ctlH * 0.7) / h) };
      // v11.16: the Turntable theme takes the cassette's place (same frame), and the cassette hides
      const show = (phone || land || !(narrow && this._view === 'lyrics')) && !this.hasAttribute('home'); // v11.9: none under the home screen
      const tn = theme === 'turntable';
      if (tn !== this.hasAttribute('tn')) this._setTn(tn);
      if (tn) this._placeTn(f, w, h, show);
      if (!this._tape) return;
      this._tape.setFrame(f, !this._laidOut);
      this._laidOut = true;
      this._tape.setTapeVisible(show && !tn);
    }

    // Phone layout: drag a sheet's (queue or Connect) top edge down to close it.
    _bindSheetDrag(qp, head) {
      let d = null;
      head.addEventListener('pointerdown', (e) => {
        if (!this.hasAttribute('narrow') || e.target.closest('button')) return;
        d = { y: e.clientY };
        try { head.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        qp.classList.add('drag');
      });
      head.addEventListener('pointermove', (e) => { if (d) qp.style.setProperty('--drag', Math.max(0, e.clientY - d.y) + 'px'); });
      const end = (e) => {
        if (!d) return;
        const dy = Math.max(0, e.clientY - d.y);
        d = null; qp.classList.remove('drag'); qp.style.removeProperty('--drag');
        if (dy > 90) this._setView('cassette');
      };
      head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
    }

    // Adds the playing song to Recently played (once it actually plays) and fills in its cover when known.
    _noteRecent(src) {
      if (!src || !src.hasTrack || !src.title) return;
      const S = srcOf(src.key);
      const id = (S && S.recentId && safe(() => S.recentId(this, src))) || '';
      const key = src.key + '|' + id + '|' + src.title;
      if (key !== this._recentKey && src.playing) {
        this._recentKey = key;
        recent.add({ src: src.key, id: id == null ? '' : String(id), title: src.title, artist: src.artist || '', art: '', at: Date.now() });
      }
      if (key === this._recentKey && this._artUrl) recent.setArt(this._artUrl);
    }

    // The queue for the followed song, from its source: { sig, context, current, next: [{ title, artist, art, key,
    // group, fetch, kind, v }], none: text when nothing comes next }, or null.
    _queueData(src) {
      const S = src && srcOf(src.key);
      return (S && S.queue && safe(() => S.queue(this, src))) || null;
    }

    // Draws the queue panel: the Queue tab (Now playing, Next from …) or Recently played. Redraws only on a change.
    _renderQueue() {
      if (this._view !== 'queue') return;
      const src = this._src(), E = this._els, tab = this._qtab || 'queue';
      E.tabs.forEach((t) => { const on = t.dataset.tab === tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
      const data = tab === 'queue' ? this._queueData(src) : null;
      const R = recent.all();
      const phone = this.hasAttribute('phone');
      const sig = (phone ? 'p|' + (src && src.playing) + '|' + this._modes(src).shuffle + '|' : '') +
        (tab === 'queue' ? `q|${data ? data.sig : 'none'}|${this._artUrl || ''}` : `r|${R.length}|${R[0] && R[0].title}|${R[0] && R[0].art}`);
      if (sig === this._qsig) return;
      this._qsig = sig;
      const keep = E.qlist.scrollTop;
      E.qlist.textContent = '';
      const head = (t) => { const h = document.createElement('h3'); h.textContent = t; E.qlist.appendChild(h); };
      const msg = (t) => { const m = document.createElement('p'); m.className = 'msg'; m.textContent = t; E.qlist.appendChild(m); };
      if (phone) this._paintQueueHead(tab, data, src);
      if (tab === 'queue' && phone) {
        if (!data || !data.current) { msg(src ? 'Nothing is queued in this player.' : 'Play something to see its queue.'); return; }
        this._phoneQueue(data, src);
        E.qlist.scrollTop = keep;
        return;
      }
      if (tab === 'queue') {
        if (!data || !data.current) { msg(src ? 'Nothing is queued in this player.' : 'Play something to see its queue.'); return; }
        head('Now playing');
        this._row(E.qlist, { ...data.current, art: this._artUrl || data.current.art }, 'cur');
        if (data.next.length) { head('Next from: ' + data.context); data.next.forEach((it) => this._row(E.qlist, it)); }
        else msg(data.none || 'Nothing after this song.'); // v10.1: no "Next from" heading over an empty list
      } else {
        if (!R.length) { msg('Songs you play here will show up in this list.'); return; }
        R.forEach((r) => {
          const can = this._recentPlayable(r);
          this._row(E.qlist, { title: r.title, artist: r.artist, art: r.art, kind: can ? 'r' + r.src : null, v: r.id }, can ? '' : 'gone');
        });
      }
      E.qlist.scrollTop = keep;
    }

    // One queue row: cover, title, artist. Rows with a kind can be tapped to play.
    _row(list, it, cls) {
      const row = document.createElement('div');
      row.className = 'row' + (cls ? ' ' + cls : '');
      if (it.kind) { row.dataset.kind = it.kind; row.dataset.v = it.v; row.setAttribute('role', 'button'); row.tabIndex = 0; }
      const art = document.createElement('div'); art.className = 'art';
      const tx = document.createElement('div'); tx.className = 'tx';
      const ti = document.createElement('div'); ti.className = 'ti'; ti.textContent = it.title || 'Untitled';
      const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = it.artist || '';
      tx.append(ti, ar); row.append(art, tx);
      if (it.dur > 0) { const du = document.createElement('div'); du.className = 'du'; du.textContent = fmtTime(it.dur); row.appendChild(du); } // v11: length (phone)
      list.appendChild(row);
      // cover: known already (song or album), else read from the file once the row is on the page
      const qa = window.__m3NowPlaying && window.__m3NowPlaying.queueArt;
      const known = it.art || (qa && ((it.key && qa.byKey.get(it.key)) || (it.group && qa.byGroup.get(it.group)))) || '';
      if (known) this._setRowArt(art, known);
      else if (it.fetch && qa) this._wantArt(art, it, qa);
      if (it.kind) row.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._playFromRow(row); } });
    }

    // Puts a cover picture in a queue row.
    _setRowArt(box, url) {
      const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.src = url;
      im.onerror = () => im.remove();
      box.textContent = ''; box.appendChild(im);
    }

    // Loads a missing queue cover (the picture inside the music file), at most 3 at a time, and shares it with
    // Now Playing's cover caches (by song and by album / folder, so one read covers an album).
    _wantArt(box, it, qa) {
      if (!this._artQ) { this._artQ = []; this._artBusy = 0; }
      this._artQ.push({ box, it, qa });
      const pump = () => {
        while (this._artBusy < 3 && this._artQ.length) {
          const job = this._artQ.shift();
          if (!job.box.isConnected) continue;
          const known = (job.it.key && job.qa.byKey.get(job.it.key)) || (job.it.group && job.qa.byGroup.get(job.it.group));
          if (known) { this._setRowArt(job.box, known); continue; }
          this._artBusy++;
          Promise.resolve().then(() => job.it.fetch()).catch(() => '').then((u) => {
            this._artBusy--;
            if (job.it.key) job.qa.byKey.set(job.it.key, u || '');
            if (u && job.it.group && !job.qa.byGroup.get(job.it.group)) job.qa.byGroup.set(job.it.group, u);
            if (u && job.box.isConnected) this._setRowArt(job.box, u);
            pump();
          });
        }
      };
      pump();
    }

    // Whether a Recently played song can still be played (its source says, e.g. the song is still in its list).
    _recentPlayable(r) {
      const S = srcOf(r.src);
      return !!(S && S.recentPlayable && safe(() => S.recentPlayable(this, r)));
    }

    // Plays the song in a tapped row: a queue row (kind = source key) or a Recently played row (kind = 'r' + key).
    _playFromRow(row) {
      const kind = row.dataset.kind, v = row.dataset.v;
      try {
        const Q = srcOf(kind), R = kind[0] === 'r' ? srcOf(kind.slice(1)) : null;
        if (Q && Q.playRow) Q.playRow(this, v);
        else if (R && R.playRecent) R.playRecent(this, v);
      } catch (e) { console.warn('[cassette-3d-card] could not play that song', e); }
      setTimeout(() => { this._qsig = null; this._syncPlayer(); }, 300);
    }

    // ---------- v9: shuffle and repeat ----------

    // The followed player's shuffle and repeat: { can, canShuffle, canRepeat, shuffle, repeat: 'off' | 'all' | 'one',
    // one: repeat-one possible }, from its source.
    _modes(src) {
      const S = src && srcOf(src.key);
      return (S && S.modes && safe(() => S.modes(this, src))) || { can: false, shuffle: false, repeat: 'off', one: false };
    }

    // Shuffle on / off for the followed player.
    _toggleShuffle() {
      const src = this._src(), M = this._modes(src), S = src && srcOf(src.key);
      if (!(M.canShuffle != null ? M.canShuffle : M.can) || !S || !S.setShuffle) return;
      try { S.setShuffle(this, src, !M.shuffle); } catch (e) { console.warn('[cassette-3d-card] shuffle failed', e); }
      this._paintModes(src); this._qsig = null;
      setTimeout(() => this._syncPlayer(), 250);
    }

    // Repeat: off → all → one → off like Spotify (players without repeat-one, such as Winamp: off ↔ all).
    _cycleRepeat() {
      const src = this._src(), M = this._modes(src), S = src && srcOf(src.key);
      if (!(M.canRepeat != null ? M.canRepeat : M.can) || !S || !S.setRepeat) return;
      const want = M.repeat === 'off' ? 'all' : M.repeat === 'all' && M.one ? 'one' : 'off';
      try { S.setRepeat(this, src, want); } catch (e) { console.warn('[cassette-3d-card] repeat failed', e); }
      this._paintModes(src);
      setTimeout(() => this._syncPlayer(), 250);
    }

    // Shuffle and repeat buttons: grey when off, green with a dot when on, a 1 in the loop for repeat-one.
    _paintModes(src) {
      if (src === undefined) src = this._src();
      const E = this._els, M = this._modes(src);
      E.shuf.disabled = !(M.canShuffle != null ? M.canShuffle : M.can);
      E.rep.disabled = !(M.canRepeat != null ? M.canRepeat : M.can);
      E.shuf.classList.toggle('on', M.shuffle); E.shuf.setAttribute('aria-pressed', M.shuffle ? 'true' : 'false');
      E.shuf.setAttribute('aria-label', M.shuffle ? 'Shuffle: on' : 'Shuffle: off');
      E.rep.classList.toggle('on', M.repeat !== 'off'); E.rep.setAttribute('aria-pressed', M.repeat !== 'off' ? 'true' : 'false');
      E.rep.setAttribute('aria-label', M.repeat === 'one' ? 'Repeat: this song' : M.repeat === 'all' ? 'Repeat: all' : 'Repeat: off');
      E.shuf.dataset.tip = M.shuffle ? 'Disable shuffle' : 'Enable shuffle';
      E.rep.dataset.tip = M.repeat === 'off' ? 'Enable repeat' : M.repeat === 'all' && M.one ? 'Enable repeat one' : 'Disable repeat';
      const icon = M.repeat === 'one' ? 'repeatOne' : 'repeat';
      if (E.rep.dataset.ic !== icon) { E.rep.dataset.ic = icon; E.rep.innerHTML = svgIcon(icon); }
    }

    // ---------- v11: phone layout (Spotify-style now playing, phone held upright) ----------

    // Whether the phone layout keeps its controls up (it does, except in full screen, where they fade as elsewhere).
    _phoneFixed() { return (this.hasAttribute('land') || (this.hasAttribute('phone') && !this._fs)) && this._ctlMode() !== 'off'; }

    // Switches the phone layout on or off: the volume moves into the Connect sheet (and back), the panels redraw.
    _setPhone(on) {
      const E = this._els;
      this.toggleAttribute('phone', on);
      if (on) E.cvs.appendChild(E.vol); else E.ext.insertBefore(E.vol, E.fs);
      // v11.7: on the phone the controls live in the page that scrolls up (.pg .pgs); elsewhere back in the card
      if (on) E.pgs.appendChild(E.ctl); else { E.pg.scrollTop = 0; E.pg.parentNode.insertBefore(E.ctl, E.pg); }
      this._qsig = null; this._csig = null; this._lyvKey = null;
      this._closeMenu();
      if (on && !this._fs) this._showControls(this._input);
      this._paintTop();
    }

    // Room to leave at the bottom on the phone for something pinned over the card's bottom edge (M3 RetroBoot's
    // Control Strip): sets --c3d-bot in px and redraws the layout when it changes. 0 elsewhere and in full screen.
    _phoneBottom() {
      let bot = 0;
      const hr = this._huiRoot(), strip = hr && hr.shadowRoot && hr.shadowRoot.querySelector('.m3cs');
      if (strip && !this._fs) {
        const r = strip.getBoundingClientRect(), C = this._els.card.getBoundingClientRect();
        if (r.height && r.top < C.bottom && r.bottom > C.top + C.height / 2 && r.right > C.left && r.left < C.right) bot = Math.round(C.bottom - r.top);
      }
      if (bot === this._bot) return false;
      this._bot = bot;
      this.style.setProperty('--c3d-bot', bot + 'px');
      return true;
    }

    // v11.2: switches the sideways phone layout on or off (like _setPhone: the volume moves into the Connect panel).
    _setLand(on) {
      const E = this._els;
      this.toggleAttribute('land', on);
      if (!on) this._landSides(false);
      if (on) E.cvs.appendChild(E.vol); else if (!this.hasAttribute('phone')) E.ext.insertBefore(E.vol, E.fs);
      this._qsig = null; this._csig = null; this._lyvKey = null;
      this._closeMenu();
      if (on) this._showControls(this._input); else this._armHide();
      this._paintTop();
      E.shr.hidden = true;
    }

    // v11.2: sideways phone: the cassette fills the left half under the top bar; sets --c3d-top-h (top bar) and
    // --c3d-nav-h (bottom row) for the panels and lyrics on the right.
    _landFrame(w, h) {
      this._landSides(true);
      this._phoneBottom();
      const E = this._els, C = E.card.getBoundingClientRect();
      const tb = E.top.getBoundingClientRect(), nav = E.ext.getBoundingClientRect();
      const top = tb.height ? Math.round(tb.bottom - C.top) : 0;
      this.style.setProperty('--c3d-top-h', top + 'px');
      this.style.setProperty('--c3d-nav-h', (nav.height ? Math.max(0, Math.round(C.bottom - nav.top)) : 0) + 'px');
      const pl = (this._gl || 0) / w;
      // the whole height (the backdrop then runs behind the top bar too); the cassette sits in the middle of it
      return { x: 0.01 + pl, y: 0, w: 0.49 - pl, h: 1, m: Math.max(0.42, (top * 2 + 12) / h) };
    }

    // v11.3: sideways, Home Assistant keeps the page clear of the notch and rounded corners on both sides, so a
    // strip of the page shows left and right of the card. The card stretches over them (negative margins, measured
    // from where it would sit without them; only strips up to 80 px) and keeps its own content clear of them
    // (--c3d-padl / --c3d-padr). Off again when not sideways.
    _landSides(on) {
      const r = this.getBoundingClientRect();
      let l = 0, rr = 0;
      if (on) {
        l = Math.round(r.left + (this._gl || 0));
        rr = Math.round(window.innerWidth - r.right + (this._gr || 0));
        if (!(l > 0 && l <= 80)) l = 0;
        if (!(rr > 0 && rr <= 80)) rr = 0;
      }
      if (l === (this._gl || 0) && rr === (this._gr || 0)) return;
      this._gl = l; this._gr = rr;
      this.style.marginLeft = l ? -l + 'px' : '';
      this.style.marginRight = rr ? -rr + 'px' : '';
      this.style.setProperty('--c3d-padl', l + 'px');
      this.style.setProperty('--c3d-padr', rr + 'px');
      requestAnimationFrame(() => { if (this._tape) this._tape.fit(); this._arrange(); });
    }

    // v11.2: shares the song (the phone's share sheet): "Title – Artist".
    _share() {
      const src = this._src();
      if (!navigator.share || !src || !src.hasTrack) return;
      navigator.share({ title: src.title, text: src.artist ? `${src.title} – ${src.artist}` : src.title }).catch(() => {});
    }

    // Where the cassette goes on the phone: between the top bar (or the full-screen button) and the song row; in the
    // lyrics view small at the top, with the lyrics under it (--c3d-lyv-top). Also sets --c3d-nav-h (bottom buttons).
    _phoneFrame(w, h) {
      this._phoneBottom();
      const E = this._els, C = E.card.getBoundingClientRect();
      const nav = E.ext.getBoundingClientRect();
      this.style.setProperty('--c3d-nav-h', (this._fs || !nav.height ? 0 : Math.max(0, Math.round(C.bottom - nav.top))) + 'px');
      const topEl = this._fs ? E.fsx : E.top, tb = topEl.getBoundingClientRect();
      const top = Math.max(0, (tb.height ? tb.bottom - C.top : 0) + 4);
      this.style.setProperty('--c3d-top-b', Math.round(top) + 'px'); // v11.9: where the home screen starts
      if (this._view === 'lyrics') {
        // v11.4: bigger, now the lyrics are one line; v11.6: but always leaves the line ~120px (short cards)
        const ctlH = E.ctl.offsetHeight || 300;
        const ch = Math.max(90, Math.min(h * 0.3, w * 0.6, h - ctlH - top - 6 - 40 - 10 - 120));
        this.style.setProperty('--c3d-lyv-top', Math.round(top + ch + 6) + 'px');
        const fw = Math.min(0.8, (ch * 4 / 3) / w); // v11.6: a smaller frame keeps its 4:3 shape, so the cassette shrinks too
        return { x: (1 - fw) / 2, y: top / h, w: fw, h: ch / h, m: 0.32 };
      }
      const sy = this._pgOk() ? E.pg.scrollTop : 0; // v11.7: the cassette scrolls up with the page
      const npTop = E.np.getBoundingClientRect().top - C.top + sy;
      const avail = Math.max(h * 0.25, npTop - top - 10);
      return { x: 0, y: (top - sy) / h, w: 1, h: Math.min(1 - top / h, avail / h), m: 0.5 };
    }

    // The phone top bar: "Now playing from" + where (cassette view), "Lyrics · title" (lyrics view).
    _paintTop(src) {
      if (!(this.hasAttribute('phone') || this.hasAttribute('land')) || !this._els) return;
      const E = this._els;
      if (src === undefined) src = this._src();
      const has = !!(src && src.hasTrack);
      let t1 = 'Now playing from', t2 = '', one = false;
      if (this._view === 'lyrics') { t1 = 'Lyrics'; t2 = has ? src.title : ''; one = true; }
      else if (src) t2 = src.key === 'entity' ? niceName(src.name) : src.key === 'ipod' ? 'iPod' : src.key === 'webamp' ? 'Winamp' : '';
      if (!t2 && !one) t1 = 'Now playing';
      E.top.classList.toggle('one', one && !!t2);
      if (E.t1.textContent !== t1) E.t1.textContent = t1;
      if (E.t2.textContent !== t2) E.t2.textContent = t2;
      // the chevron closes an open view; on the cassette it goes back a page (hidden when there is none);
      // v11.11: on the phone player with Music Assistant it is the Home button instead (hidden on the home screen)
      const homeBtn = this._homeAvail() && this._view === 'cassette' && !this._fs;
      const ic = homeBtn ? 'home' : 'chevDown';
      if (E.tdn.dataset.ic !== ic) { E.tdn.dataset.ic = ic; E.tdn.innerHTML = svgIcon(ic); }
      E.tdn.style.visibility = this.hasAttribute('home') ? 'hidden' : homeBtn || this._view !== 'cassette' || history.length > 1 ? '' : 'hidden';
      E.tdn.setAttribute('aria-label', homeBtn ? 'Home' : this._view !== 'cassette' ? 'Close' : 'Back');
    }

    // The phone extras that follow the song: top bar and the queue sheet's mini player.
    _paintPhone(src, art, title, artist, playing) {
      const E = this._els;
      if (this.hasAttribute('land')) { this._paintTop(src); E.shr.hidden = !(navigator.share && src && src.hasTrack); return; }
      if (!this.hasAttribute('phone')) return;
      this._paintTop(src);
      if (E.mArt.dataset.src !== art) { E.mArt.dataset.src = art; if (art) E.mArt.src = art; else E.mArt.removeAttribute('src'); }
      E.mArt.hidden = !art;
      // v11.15: title and artist on one line ("Title • Artist") that scrolls when it is too long
      this._setMq(E.mTi, artist ? `${title} • ${artist}` : title);
      E.mPlay.classList.toggle('on', playing);
      E.mPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      E.mPlay.disabled = !src; E.mNext.disabled = !src || (src.caps && src.caps.next === false);
      E.mPrev.disabled = !src || (src.caps && src.caps.prev === false);
    }

    // Wires the phone extras: back chevron, the ⋯ menu, full-screen exit, the queue header, mini player, Clear all.
    _bindPhone() {
      const E = this._els;
      const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
      on(E.tdn, () => {
        if (E.tdn.dataset.ic === 'home') { this._homeManual = true; this._paintHome(); return; } // v11.11
        if (this._view !== 'cassette') this._setView('cassette');
        else if (this._fs) this._exitFs();
        else if (history.length > 1) history.back();
      });
      on(E.more, () => { if (E.menu.hidden) this._openMenu(); else this._closeMenu(); });
      on(E.menu, (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        this._closeMenu();
        if (act.dataset.act === 'recent') { this._qtab = 'recent'; this._qsig = null; if (this._view === 'queue') this._renderQueue(); else this._setView('queue'); }
        if (act.dataset.act === 'fs') this._toggleFs();
        if (act.dataset.act === 'theme') this._setTheme(act.dataset.v); // v11.5; v11.16: a choice of three
        if (act.dataset.act === 'finish') this._setFinish(this._tnFinish() === 'silver' ? 'black' : 'silver'); // v11.16
      });
      on(E.dmore, () => { if (E.menu.hidden) this._openMenu(); else this._closeMenu(); }); // v11.16: desktop ⋯
      E.card.addEventListener('pointerdown', (e) => { if (!E.menu.hidden && !e.composedPath().some((n) => n === E.menu || n === E.more || n === E.dkMore || n === E.dmore)) this._closeMenu(); });
      on(E.fsx, () => this._exitFs());
      on(E.shr, () => this._share());
      on(E.qdn, () => this._setView('cassette'));
      on(E.mPrev, () => this._control('prev')); // v11.15
      on(E.mPlay, () => this._control('play'));
      on(E.mNext, () => this._control('next'));
      on(E.qclr, () => this._clearQueue());
      // the queue button opens the Queue tab on the phone (Recently played is in the ⋯ menu); runs before the toggle
      E.qbtn.addEventListener('click', () => { if (this.hasAttribute('phone') && this._view !== 'queue') this._qtab = 'queue'; }, true);
      E.qlist.addEventListener('click', (e) => { if (e.target.closest('.nxs')) { e.stopPropagation(); this._toggleShuffle(); setTimeout(() => { this._qsig = null; this._renderQueue(); }, 400); } }, true);
    }

    // Opens the ⋯ menu (Recently played, Full screen) under its button.
    _openMenu() {
      const E = this._els;
      E.menu.hidden = false;
      E.more.setAttribute('aria-expanded', 'true');
      E.dmore.setAttribute('aria-expanded', 'true');
      // v11.16: the theme in use is ticked; Tape Recorder is for phones only (desktop shows the cassette for it)
      const small = this.hasAttribute('phone') || this.hasAttribute('land');
      let th = this._themeName();
      if (th === 'tape_recorder' && !small) th = 'default';
      E.menu.querySelectorAll('[data-act="theme"]').forEach((b) => {
        b.setAttribute('aria-checked', String(b.dataset.v === th));
        b.hidden = b.dataset.v === 'tape_recorder' && !small;
      });
      const fin = E.menu.querySelector('[data-act="finish"]');
      fin.hidden = th !== 'turntable';
      fin.setAttribute('aria-checked', String(this._tnFinish() === 'silver'));
      const first = E.menu.querySelector('button:not([hidden])');
      if (first) first.focus({ preventScroll: true });
    }

    // Closes the ⋯ menu.
    _closeMenu() {
      const E = this._els;
      if (!E || !E.menu) return;
      E.menu.hidden = true;
      E.more.setAttribute('aria-expanded', 'false');
      if (E.dmore) E.dmore.setAttribute('aria-expanded', 'false');
    }

    // Clears what Music Assistant plays next (asks first): media_player.clear_playlist on its queue player.
    _clearQueue() {
      const src = this._src(), ma = src && src.key === 'entity' ? maQueuePlayer(this._hass, src.entity) : null;
      if (!ma) return;
      if (!window.confirm('Clear the queue? The song playing now keeps playing.')) return;
      this._call('clear_playlist', {}, ma);
      this._maq = null;
      setTimeout(() => { this._qsig = null; this._renderQueue(); }, 800);
    }

    // The queue sheet's header on the phone: "Queue" + where it plays from (or "Recently played"); Clear all for
    // Music Assistant queues with songs after this one.
    _paintQueueHead(tab, data, src) {
      const E = this._els;
      E.qt1.textContent = tab === 'queue' ? 'Queue' : 'Recently played';
      E.qt2.textContent = tab === 'queue' && data && data.context ? 'Now Playing From ' + data.context : '';
      E.qclr.hidden = !(tab === 'queue' && data && data.next.length && src && src.key === 'entity' && maQueuePlayer(this._hass, src.entity));
    }

    // The phone queue: a Now playing card (little cassette, title, artist, Playing · time), then "Next up (n tracks)"
    // with a Shuffle switch, then the songs with their length.
    _phoneQueue(data, src) {
      const E = this._els, L = E.qlist, playing = !!(src && src.playing);
      const card = document.createElement('div'); card.className = 'npc';
      const art = document.createElement('div'); art.className = 'art';
      const tx = document.createElement('div'); tx.className = 'tx';
      const k = document.createElement('div'); k.className = 'k'; k.textContent = 'Now playing';
      const ti = document.createElement('div'); ti.className = 'ti'; ti.textContent = data.current.title || 'Untitled';
      const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = data.current.artist || '';
      const st = document.createElement('div'); st.className = 'st' + (playing ? ' on' : '');
      st.innerHTML = `<span class="eq${playing ? ' on' : ''}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`; // v11.15: the bars move while it plays
      st.append(playing ? 'Playing' : 'Paused');
      const tm = document.createElement('span'); tm.className = 'tm'; st.appendChild(tm);
      tx.append(k, ti, ar, st); card.append(art, tx); L.appendChild(card);
      const url = this._artUrl || data.current.art;
      if (url) this._setRowArt(art, url);
      const M = this._modes(src);
      const hd = document.createElement('div'); hd.className = 'nxh';
      const h = document.createElement('h3'); h.textContent = 'Next up';
      if (data.next.length) { const n = document.createElement('span'); n.textContent = ` (${data.next.length} track${data.next.length === 1 ? '' : 's'})`; h.appendChild(n); }
      hd.appendChild(h);
      if (M.canShuffle != null ? M.canShuffle : M.can) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'nxs' + (M.shuffle ? ' on' : '');
        b.setAttribute('aria-pressed', M.shuffle ? 'true' : 'false'); b.innerHTML = svgIcon('shuffle') + '<span>Shuffle</span>';
        hd.appendChild(b);
      }
      L.appendChild(hd);
      if (data.next.length) data.next.forEach((it) => this._row(L, it));
      else { const m = document.createElement('p'); m.className = 'msg'; m.textContent = data.none || 'Nothing after this song.'; L.appendChild(m); }
      this._paintProgress();
    }

    // The phone Connect sheet: "Currently playing on" (green, with a live bars icon and a check), then
    // "Select a device" with how each one connects (Wi-Fi or AirPlay), then the volume (footer).
    _phoneConnect(L, S, cur, others, locked, got, playing, msg) {
      const head = (t) => { const h = document.createElement('h4'); h.textContent = t; L.appendChild(h); };
      const sub = (row, t) => { const a = row.querySelector('.ar'); if (a) a.textContent = t; };
      const via = (d) => (d.via ? d.via + ' • ' : '');
      if (cur) {
        head('Currently playing on');
        const r = this._deviceRow(cur, 'cur');
        sub(r, cur.kind === 'browser' ? (cur.name === 'This Browser' ? via(cur) + 'Internal speaker' : 'Internal speaker') : via(cur) + 'Connected');
        const end = document.createElement('div'); end.className = 'end';
        end.innerHTML = `<span class="eq${playing ? ' on' : ''}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${svgIcon('check')}`;
        r.appendChild(end); L.appendChild(r);
      }
      if (locked) msg(locked, 'note');
      if (!others.length) msg('No speakers found.');
      else {
        head(got.title === 'Select a player' ? 'Select a player' : 'Select a device');
        others.forEach((x) => {
          const r = this._deviceRow(x, locked || x.off ? 'gone' : '');
          sub(r, x.off && x.note ? x.note : x.kind === 'browser' ? (x.name === 'This Browser' ? via(x) + 'Internal speaker' : 'Internal speaker') : via(x) + 'Available');
          if (x.kind !== 'browser') {
            const end = document.createElement('div'); end.className = 'end';
            end.innerHTML = svgIcon(/airplay|apple/i.test(x.via || '') ? 'airplay' : 'wifi');
            r.appendChild(end);
          }
          if (!locked && !x.off) {
            r.dataset.target = x.id; r.setAttribute('role', 'button'); r.tabIndex = 0;
            r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._connectTo(x.id); } });
          }
          L.appendChild(r);
        });
      }
      msg(got.tip || S.tip || 'Speakers come from your media integrations in Home Assistant. New ones show up here on their own.', 'tip');
      this._paintVolume();
    }

    // ---------- v10: hover captions (desktop) ----------

    // Hover captions for the buttons, like Spotify's: with a mouse, resting on a button for half a second shows its
    // job in a small dark box above it (data-tip, else aria-label). Moving to the next button shows its caption at
    // once. Hidden on click, when the pointer leaves, and when the controls fade. Touch screens never see them.
    _bindTips() {
      const E = this._els, root = E.card;
      if (!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
      // The button under the pointer that should get a caption, or null.
      const btnOf = (t) => { const b = t && t.closest ? t.closest('.ctl button, .qp .qx') : null; return b && root.contains(b) ? b : null; };
      root.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const b = btnOf(e.target);
        if (!b || b === this._tipFor) return;
        clearTimeout(this._tipTimer);
        const quick = E.tip.classList.contains('on') || Date.now() - (this._tipOffAt || 0) < 400;
        this._tipFor = b;
        this._tipTimer = setTimeout(() => this._tipShow(b), quick ? 0 : 500);
      });
      root.addEventListener('pointerout', (e) => {
        const b = btnOf(e.target);
        if (b && b === this._tipFor && !b.contains(e.relatedTarget)) this._tipHide();
      });
      // a click hides the caption; it comes back with the new wording if the pointer stays (as on Spotify)
      root.addEventListener('pointerdown', () => {
        this._tipHide(true);
        const b = this._tipFor;
        if (b) this._tipTimer = setTimeout(() => { if (this._tipFor === b && b.matches(':hover')) this._tipShow(b); }, 700);
      }, true);
      // a caption that is showing follows its button's new label (e.g. "Enable repeat" → "Enable repeat one")
      this._tipMo = new MutationObserver((list) => {
        if (this._tipFor && E.tip.classList.contains('on') && list.some((m) => m.target === this._tipFor)) this._tipShow(this._tipFor);
      });
      this._tipMo.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-tip', 'aria-label'] });
    }

    // Shows the caption for button `b` centred above it (below it if there is no room), kept inside the card.
    _tipShow(b) {
      const E = this._els, tip = E.tip;
      if (!b.isConnected || b.disabled || b.offsetParent === null) return;
      const text = b.dataset.tip || b.getAttribute('aria-label') || '';
      if (!text) return;
      tip.textContent = text;
      const C = E.card.getBoundingClientRect(), R = b.getBoundingClientRect();
      const w = tip.offsetWidth, h = tip.offsetHeight;
      let x = R.left - C.left + R.width / 2 - w / 2, y = R.top - C.top - h - 8;
      x = Math.max(8, Math.min(C.width - w - 8, x));
      if (y < 4) y = R.bottom - C.top + 8;
      tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px';
      tip.classList.add('on');
    }

    // Hides the caption; `clicked` keeps it away until the pointer moves to another button.
    _tipHide(clicked) {
      clearTimeout(this._tipTimer);
      const tip = this._els && this._els.tip;
      if (tip && tip.classList.contains('on') && !clicked) this._tipOffAt = Date.now(); // the next button within 0.4 s shows its caption at once
      if (tip) tip.classList.remove('on');
      if (!clicked) this._tipFor = null;
    }

    // ---------- v9: Connect (play on a speaker) ----------

    // The speakers Connect offers, from Home Assistant's media players, so new ones appear on their own:
    // available, not hidden, able to play a music file (PLAY_MEDIA), not a duplicate ending in _2, _3 …, and not
    // from an integration that only remote-controls a TV or browser (CONNECT_SKIP). Two left with the same name:
    // the one from the integration first in CONNECT_RANK. connect_exclude / connect_include adjust the list.
    _speakers() {
      const S = this._hass && this._hass.states, R = (this._hass && this._hass.entities) || {};
      if (!S) return [];
      const list = (v) => new Set([].concat(v || []).map(String));
      const ex = list(this._config.connect_exclude), inc = list(this._config.connect_include);
      // names that a Music Assistant group carries (its Google Cast twin of the same name is a group too)
      const groups = new Set();
      Object.keys(S).forEach((id) => {
        const a = id.startsWith('media_player.') ? S[id].attributes || {} : null;
        if (a && (a.mass_player_type === 'group' || (a.group_members || []).length > 1)) groups.add(String(a.friendly_name || '').toLowerCase());
      });
      const byName = new Map();
      Object.keys(S).forEach((id) => {
        if (!id.startsWith('media_player.')) return;
        const st = S[id], a = st.attributes || {}, reg = R[id] || {}, plat = reg.platform || '';
        if (st.state === 'unavailable' || st.state === 'unknown') return;
        if (!inc.has(id) && (ex.has(id) || reg.hidden || /_\d+$/.test(id) || CONNECT_SKIP.has(plat) || !((a.supported_features || 0) & PLAY_MEDIA))) return;
        const name = niceName(a.friendly_name || id.split('.')[1]), key = name.toLowerCase();
        const kind = a.device_class === 'tv' || /\btv\b/i.test(name) ? 'tv' : groups.has(String(a.friendly_name || '').toLowerCase()) ? 'group' : 'speaker';
        const item = { id, name, kind, via: CONNECT_VIA[plat] || niceName(plat) || '', rank: CONNECT_RANK.indexOf(plat) < 0 ? 99 : CONNECT_RANK.indexOf(plat) };
        const had = byName.get(key);
        if (!had || item.rank < had.rank || inc.has(id)) byName.set(key, item);
      });
      return [...byName.values()].sort((x, y) => x.name.localeCompare(y.name));
    }

    // The source that runs the Connect panel: the followed song's source, else the iPod when its card is on the page
    // (so you can pick a speaker before playing), else the media player source.
    _connectSource(src) {
      const S = src && srcOf(src.key);
      if (S && S.device) return S;
      const ip = SOURCES.list.get('ipod');
      return ip && ip.device && safe(() => ip.device(this, null)) ? ip : entitySource;
    }

    // The Music Assistant queue for the song on `ma` (cached per song): { status: loading | ok | error, name, next, sig }.
    // Starts a read when there is none for this song (or the last one is over a minute old, so edits made elsewhere
    // show up); the panel is redrawn when it arrives.
    _maQueueFor(ma, src) {
      const key = `${ma}|${src.title}|${src.artist}`, Q = this._maq, now = Date.now();
      if (Q && Q.key === key && (Q.status === 'loading' || now - Q.at < 60000)) return Q;
      const keep = Q && Q.key === key && Q.status === 'ok' ? Q : null; // keep showing the old list while it refreshes
      this._maq = keep ? { ...keep, at: now } : { key, status: 'loading', at: now };
      maQueue(this._hass, ma).then((r) => ({ key, status: 'ok', at: Date.now(), ...r }), () => ({ key, status: 'error', at: Date.now() }))
        .then((q) => {
          if (!this._maq || this._maq.key !== key) return;
          this._maq = q; this._qsig = null; this._renderQueue();
          if (this._pgOn()) { this._pgqSig = null; this._paintPg(); } // v11.7
        });
      return this._maq;
    }

    // Draws the Connect panel: the device playing now (green), then the others to switch to. A source that cannot
    // move its music (Winamp) shows the list dimmed with its note.
    _renderConnect() {
      if (this._view !== 'connect') return;
      const src = this._src(), E = this._els, S = this._connectSource(src);
      const cur = safe(() => S.device(this, src));
      const got = safe(() => S.devices(this, cur)) || {}, others = got.list || [], locked = got.locked || '';
      const phone = this.hasAttribute('phone'), playing = !!(src && src.playing);
      const sig = JSON.stringify([S.key, cur, locked, others.map((x) => x.id + x.name), phone, phone && playing]);
      if (sig === this._csig) return;
      this._csig = sig;
      const L = E.clist;
      L.textContent = '';
      const msg = (t, cls) => { const m = document.createElement('p'); m.className = 'msg' + (cls ? ' ' + cls : ''); m.textContent = t; L.appendChild(m); };
      E.ctitle.textContent = phone ? 'Connect to a device' : 'Connect';
      if (phone) { this._phoneConnect(L, S, cur, others, locked, got, playing, msg); return; }
      if (cur) {
        const box = document.createElement('div'); box.className = 'now';
        box.appendChild(this._deviceRow(cur, 'cur'));
        L.appendChild(box);
      }
      if (locked) msg(locked, 'note');
      if (!others.length) msg('No speakers found.');
      else {
        const h = document.createElement('h3'); h.textContent = got.title || 'Select a device'; L.appendChild(h);
        others.forEach((x) => {
          const r = this._deviceRow(x, locked || x.off ? 'gone' : '');
          if (x.off && x.note) r.querySelector('.ar').textContent = x.note; // v11.13: why This Browser can't play yet
          if (!locked && !x.off) { r.dataset.target = x.id; r.setAttribute('role', 'button'); r.tabIndex = 0; }
          L.appendChild(r);
        });
      }
      msg(got.tip || S.tip || 'Speakers come from your media integrations in Home Assistant. New ones show up here on their own.', 'tip');
      L.querySelectorAll('.row[data-target]').forEach((r) => r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._connectTo(r.dataset.target); } }));
    }

    // One device row: its icon, name and how it connects.
    _deviceRow(d, cls) {
      const row = document.createElement('div');
      row.className = 'row dev' + (cls ? ' ' + cls : '');
      const ic = document.createElement('div'); ic.className = 'ic'; ic.innerHTML = svgIcon(d.kind || 'speaker');
      const tx = document.createElement('div'); tx.className = 'tx';
      const ti = document.createElement('div'); ti.className = 'ti'; ti.textContent = d.name;
      const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = d.via || '';
      tx.append(ti, ar); row.append(ic, tx);
      return row;
    }

    // Switches the device: the source moves its music there (the iPod) or follows that player (media players).
    _connectTo(id) {
      const S = this._connectSource(this._src());
      if (!S.connectTo) return;
      try { S.connectTo(this, id); } catch (e) { console.warn('[cassette-3d-card] could not switch to', id, e); }
      this._csig = null; this._qsig = null;
      this._syncPlayer();
      this._renderConnect();
      setTimeout(() => { this._csig = null; this._syncPlayer(); }, 600);
    }

    // The Connect button turns green while music plays on a speaker, and the now-playing row says where.
    _paintDevice(src) {
      const S = this._connectSource(src), cur = safe(() => S.device(this, src));
      const away = !!(cur && cur.kind !== 'browser');
      this._els.cbtn.classList.toggle('away', away);
      const L0 = !(src && src.hasTrack) ? this._lastSong() : null; // v11.14
      const t = away && src && src.hasTrack ? 'Playing on ' + cur.name : L0 ? 'Jump back in' + (L0.dev ? ' · ' + L0.dev : '') : '';
      const pill = cur ? (cur.kind === 'browser' ? (cur.name === 'This Browser' ? 'This Browser' : 'This device') : cur.name) : 'Devices';
      if (this._els.cbTxt.textContent !== pill) this._els.cbTxt.textContent = pill;
      if (this._els.npDev.textContent !== t) this._els.npDev.textContent = t;
      this._els.npDev.hidden = !t;
    }

    // Draws the lyrics view for the current song: every line (synced), plain text, or a short note.
    _renderLyrics() {
      if (this._view !== 'lyrics') return;
      const L = this._lyr, E = this._els;
      const key = `${this._lyrKey || ''}|${L ? L.status : 'loading'}`;
      if (key === this._lyvKey) return;
      this._lyvKey = key; this._lyvIdx = -2;
      E.lyvLines.textContent = '';
      E.lyv.classList.toggle('plain', !!(L && L.status === 'plain'));
      E.lyv.classList.toggle('synced', !!(L && L.status === 'synced')); // v11 phone: "Lyrics synced to song" tag
      const note = (t) => { const d = document.createElement('p'); d.className = 'note'; d.textContent = t; E.lyvLines.appendChild(d); };
      if (!this._lyrKey) { note('Play a song to see its lyrics.'); return; }
      if (!L) { note('Loading lyrics…'); return; }
      if (L.status === 'instrumental') { note('♪ Instrumental'); return; }
      if (L.status !== 'synced' && L.status !== 'plain') { note(L.status === 'error' ? "Couldn't load lyrics right now." : "Couldn't find lyrics for this song."); return; }
      if (L.status === 'plain') note("These lyrics aren't synced to the song.");
      L.lines.forEach((ln) => {
        const d = document.createElement('div'); d.className = 'ln';
        d.textContent = String(ln.text || '').trim() || '♪';
        if (L.status === 'synced') d.dataset.t = ln.t;
        E.lyvLines.appendChild(d);
      });
      E.lyvScroll.scrollTop = 0;
    }

    // Lyrics view: the current line white, sung lines light grey, upcoming lines grey; keeps the current line about
    // a third of the way down unless you scrolled yourself a moment ago.
    _tickLyricsView(i) {
      if (i === this._lyvIdx) return;
      this._lyvIdx = i;
      const lines = this._els.lyvLines.querySelectorAll('.ln[data-t]');
      lines.forEach((el, k) => { el.classList.toggle('cur', k === i); el.classList.toggle('past', k < i); });
      if (i < 0 || performance.now() - (this._lyvUser || 0) < LYRIC_USER_MS) return;
      const el = lines[i], sc = this._els.lyvScroll;
      if (!el) return;
      const top = el.offsetTop - sc.clientHeight * 0.33 + el.offsetHeight / 2;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sc.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
    }

    // ---------- v11.4: one-line lyrics on the phone, full-screen lyrics sheet ----------

    // Phone lyrics view: shows only the line being sung (or a short note) in the box under the cassette.
    _paintOne(i) {
      const L = this._lyr, box = this._els.lyOne;
      if (!this._lyrKey) return this._flyText(box, 'Play a song to see its lyrics.', 'note');
      if (!L) return this._flyText(box, 'Loading lyrics…', 'note');
      if (L.status === 'instrumental') return this._flyText(box, '♪ Instrumental', 'note');
      if (L.status === 'plain') return this._flyText(box, "These lyrics aren't synced to the song. Tap to read them.", 'note');
      if (L.status !== 'synced') return this._flyText(box, L.status === 'error' ? "Couldn't load lyrics right now." : "Couldn't find lyrics for this song.", 'note');
      const t = i >= 0 ? String(L.lines[i].text || '').trim() : '';
      this._flyText(box, t || '♪');
    }

    // Sets the full-screen lyrics colours from the cover's main colour (Spotify style: a strong mid colour, upcoming
    // lines in a dark shade of it); null gives the card's violet. Sets --c3d-lyf-bg and --c3d-lyf-up.
    _lyfColour(rgb) {
      const [h, sat] = rgb ? rgbToHsl(rgb) : [270, 1];
      const strength = Math.min(1, sat / 0.25); // a grey cover stays grey
      const bg = hslToRgb(h, 0.06 + 0.66 * strength, strength > 0.3 ? 0.44 : 0.34);
      const up = mixRgb(bg, [0, 0, 0], 0.72);
      this._lyfBg = `rgb(${bg.join(',')})`;
      this.style.setProperty('--c3d-lyf-bg', this._lyfBg);
      this.style.setProperty('--c3d-lyf-up', `rgb(${up.join(',')})`);
      if (this.hasAttribute('lyf') && this._fs === 'page') this._themeColor(true);
    }

    // Wires the full-screen lyrics sheet: close, play / pause, share, the progress bar, scrolling and line taps.
    _bindLyf() {
      const E = this._els;
      const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
      E.lyOne.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._openLyf(); } });
      on(E.lfdn, () => this._closeLyf());
      on(E.lfpp, () => { this._control('play'); });
      on(E.lfshr, () => this._share());
      this._bindBar(E.lfbar, (f, done, step) => this._seekTo(f, done, step));
      ['wheel', 'touchmove', 'pointerdown'].forEach((n) => E.lfsc.addEventListener(n, () => { this._lyfUser = performance.now(); }, { passive: true }));
      on(E.lfl, (e) => { const ln = e.target.closest('.ln[data-t]'); if (ln) { this._seekSeconds(+ln.dataset.t); this._lyfUser = 0; } });
      E.lyf.addEventListener('click', (e) => e.stopPropagation());
    }

    // Opens the full-screen lyrics sheet over the card (phone, upright or sideways).
    _openLyf() {
      if (!(this.hasAttribute('phone') || this.hasAttribute('land')) || this.hasAttribute('lyf')) return;
      const E = this._els;
      this.toggleAttribute('lyf', true);
      E.lyf.inert = false; E.lyf.setAttribute('aria-hidden', 'false');
      this._lyfKey = null; this._lyfIdx = -2; this._lyfUser = 0;
      this._renderLyf();
      this._paintLyf();
      this._paintLyfProg();
      if (!this._lyfTimer) this._lyfTimer = setInterval(() => this._paintLyfProg(), PROGRESS_MS);
      if (this._fs === 'page') this._themeColor(true);
      this._lyricTick();
    }

    // Closes the full-screen lyrics sheet (back to the lyrics view).
    _closeLyf() {
      const E = this._els;
      this.removeAttribute('lyf');
      E.lyf.inert = true; E.lyf.setAttribute('aria-hidden', 'true');
      if (this._lyfTimer) { clearInterval(this._lyfTimer); this._lyfTimer = null; }
      if (this._fs === 'page') this._themeColor(true);
      if (this.hasAttribute('deck') && this._view === 'lyrics') this._setView('cassette'); // v11.5: the deck has no lyrics view
    }

    // Draws every line of the song in the sheet (synced lines can be tapped), plain text, or a short note.
    _renderLyf() {
      if (!this.hasAttribute('lyf')) return;
      const L = this._lyr, E = this._els;
      const key = `${this._lyrKey || ''}|${L ? L.status : 'loading'}`;
      if (key === this._lyfKey) return;
      this._lyfKey = key; this._lyfIdx = -2;
      E.lfl.textContent = '';
      E.lfl.classList.toggle('plain', !!(L && L.status === 'plain'));
      const note = (t) => { const d = document.createElement('p'); d.className = 'note'; d.textContent = t; E.lfl.appendChild(d); };
      if (!this._lyrKey) { note('Play a song to see its lyrics.'); return; }
      if (!L) { note('Loading lyrics…'); return; }
      if (L.status === 'instrumental') { note('♪ Instrumental'); return; }
      if (L.status !== 'synced' && L.status !== 'plain') { note(L.status === 'error' ? "Couldn't load lyrics right now." : "Couldn't find lyrics for this song."); return; }
      if (L.status === 'plain') note("These lyrics aren't synced to the song.");
      L.lines.forEach((ln) => {
        const d = document.createElement('div'); d.className = 'ln';
        d.textContent = String(ln.text || '').trim() || '♪';
        if (L.status === 'synced') d.dataset.t = ln.t;
        E.lfl.appendChild(d);
      });
      E.lfsc.scrollTop = 0;
    }

    // Sheet: sung lines white, the current line bright white, upcoming lines dark; keeps the current line about a
    // third of the way down unless you scrolled yourself a moment ago.
    _tickLyf(i) {
      if (i === this._lyfIdx) return;
      this._lyfIdx = i;
      const lines = this._els.lfl.querySelectorAll('.ln[data-t]');
      lines.forEach((el, k) => { el.classList.toggle('cur', k === i); el.classList.toggle('past', k < i); });
      if (i < 0 || performance.now() - (this._lyfUser || 0) < LYRIC_USER_MS) return;
      const el = lines[i], sc = this._els.lfsc;
      if (!el) return;
      const top = el.offsetTop - sc.clientHeight * 0.3 + el.offsetHeight / 2;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sc.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' });
    }

    // Sheet header (title, artist), play / pause and Share follow the song.
    _paintLyf(src) {
      const E = this._els;
      if (src === undefined) src = this._src();
      const has = !!(src && src.hasTrack), playing = !!(src && src.playing);
      const t = has ? src.title : 'Not playing', a = has ? src.artist || '' : '';
      if (E.lft1.textContent !== t) E.lft1.textContent = t;
      if (E.lft2.textContent !== a) E.lft2.textContent = a;
      E.lfpp.classList.toggle('on', playing);
      E.lfpp.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      E.lfpp.disabled = !src || (src.caps && src.caps.play === false);
      E.lfshr.hidden = !(navigator.share && has);
    }

    // Sheet progress bar: elapsed time on the left, time left ("-2:42") on the right.
    _paintLyfProg() {
      const E = this._els, P = this._posNow(), has = !!(P && P.dur > 0);
      E.lfp.classList.toggle('off', !has);
      const pos = this._dragSeek != null ? this._dragSeek : has ? P.pos : 0;
      E.lfbar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      const cur = has ? fmtTime(pos) : '-:--', rem = has ? '-' + fmtTime(Math.max(0, P.dur - pos)) : '-:--';
      if (E.lfcur.textContent !== cur) E.lfcur.textContent = cur;
      if (E.lfrem.textContent !== rem) E.lfrem.textContent = rem;
      E.lfbar.setAttribute('aria-valuemax', has ? Math.round(P.dur) : 0);
      E.lfbar.setAttribute('aria-valuenow', Math.round(pos));
      E.lfbar.setAttribute('aria-valuetext', has ? `${cur} of ${fmtTime(P.dur)}` : '');
    }

    // ---------- v11.14: Jump back in (the last song played here) ----------

    // What Music Assistant knows about the song on `ma` (asked once per song, shared): { uri, fav, ctx }.
    _songInfo(ma, src) {
      const key = `${ma}|${src.title}|${src.artist}`;
      if (this._sInfo && this._sInfo.key === key) return this._sInfo.p;
      let p;
      try {
        p = Promise.resolve(callWithResponse(this._hass, 'music_assistant', 'get_queue', {}, ma)).then((d) => {
          const mi = d && d.current_item && d.current_item.media_item;
          return { uri: (mi && mi.uri) || '', fav: !!(mi && mi.favorite === true), ctx: (d && d.name) || '' };
        }, () => null);
      } catch (e) { p = Promise.resolve(null); } // never let a failed read stop the update
      this._sInfo = { key, p };
      return p;
    }

    // Saves the song playing on a media player (title, artist, cover, the player, Music Assistant's uri, where it
    // got to) in this browser, at most every 5 s and on pause / new song (localStorage c3d-last).
    _remember(src) {
      if (!src || !src.hasTrack || src.key !== 'entity') return;
      const h = this._hass, P = this._posNow() || {}, now = Date.now();
      const ma = maQueuePlayer(h, src.entity);
      const key = `${src.entity}|${src.title}|${src.artist}`, playing = !!src.playing;
      const R = this._lastSaved;
      if (R && R.key === key && R.playing === playing && Math.abs((P.pos || 0) - R.pos) < 5 && now - R.at < 30000) return;
      const a = (h.states[src.entity] && h.states[src.entity].attributes) || {};
      let dev = '';
      try { const d = entitySource.device(this, src); dev = d ? d.name : ''; } catch (e) { /* none */ }
      const L = { t: src.title, a: src.artist || '', art: this._artFor(src) || '', ent: ma || src.entity, dev, pos: P.pos || 0, dur: P.dur || 0,
        cid: a.media_content_id ? String(a.media_content_id) : '', ctype: a.media_content_type || 'music', uri: '', at: now };
      const old = this._lastSong(true);
      if (old && old.t === L.t && old.a === L.a && old.ent === L.ent) L.uri = old.uri || '';
      this._lastSaved = { key, playing, pos: L.pos, at: now };
      try { localStorage.setItem(LAST_KEY, JSON.stringify(L)); } catch (e) { /* storage blocked */ }
      this._lastCache = L;
      if (ma && !L.uri) this._songInfo(ma, src).then((i) => {
        if (!i || !i.uri) return;
        const cur = this._lastSong(true);
        if (cur && cur.t === L.t && cur.ent === L.ent) { cur.uri = i.uri; try { localStorage.setItem(LAST_KEY, JSON.stringify(cur)); } catch (e) { /* blocked */ } this._lastCache = cur; }
      });
    }

    // The last song played here ({ t, a, art, ent, dev, pos, dur, cid, ctype, uri, at }), or null when there is none,
    // it is older than LAST_DAYS, or (unless `any`) it is the song on now.
    _lastSong(any) {
      let L = this._lastCache;
      if (L === undefined) { try { L = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); } catch (e) { L = null; } this._lastCache = L; }
      if (!L || !L.t || Date.now() - (L.at || 0) > LAST_DAYS * 864e5) return null;
      if (!any) { const src = this._src(); if (src && src.hasTrack && src.title === L.t) return null; }
      return L;
    }

    // Plays the last song again from where it stopped: on its own player if it is still there (else the home
    // screen's speaker). A Music Assistant player still holding the song just resumes; otherwise Music Assistant
    // plays it again (by uri, else by name and artist), or a media player gets its content id back; then the card
    // jumps to where it was once the song is on (_resumeTick) and follows that player.
    _resumeLast() {
      const L = this._lastSong(), h = this._hass;
      if (!L || !h) return;
      const S = h.states, up = (x) => !!(x && S[x] && S[x].state !== 'unavailable');
      const tg = up(L.ent) ? L.ent : this._homeTarget();
      if (!tg) { this._setView('connect'); return; }
      const st = S[tg], a = (st && st.attributes) || {};
      const same = a.media_title === L.t && (st.state === 'paused' || st.state === 'idle' || st.state === 'on');
      let job;
      if (same) job = this._hass.callService('media_player', 'media_play', { entity_id: tg });
      else if (isMA(h, tg)) {
        const d = L.uri ? { media_id: L.uri, media_type: 'track', enqueue: 'play' } : { media_id: L.t, media_type: 'track', enqueue: 'play', ...(L.a ? { artist: L.a } : {}) };
        job = this._hass.callService('music_assistant', 'play_media', { ...d, entity_id: tg });
      } else if (L.cid) job = this._hass.callService('media_player', 'play_media', { entity_id: tg, media_content_id: L.cid, media_content_type: L.ctype || 'music' });
      else { this._toast("Can't play that song again here"); return; }
      this._resumeAt = L.pos > 5 && (!L.dur || L.pos < L.dur - 8) ? { t: L.t, pos: L.pos, until: Date.now() + 30000 } : null;
      this._homeManual = false;
      const mine = [this._picked, this._config.entity].some((c) => c && S[c] && (c === tg || maTwin(h, c) === tg));
      if (!mine) { this._picked = tg; this._auto = null; try { localStorage.setItem(FOLLOW_KEY, tg); } catch (e) { /* blocked */ } }
      Promise.resolve(job).then(() => setTimeout(() => this._syncPlayer(), 600), (e) => {
        this._resumeAt = null; this._toast("Couldn't play it again"); console.warn('[cassette-3d-card] resume failed', e);
      });
    }

    // Once the resumed song plays, jumps to where it was (once; gives up after 30 s).
    _resumeTick(src) {
      const R = this._resumeAt;
      if (!R) return;
      if (Date.now() > R.until) { this._resumeAt = null; return; }
      if (!(src && src.hasTrack && src.playing && src.title === R.t)) return;
      this._resumeAt = null;
      const P = this._posNow();
      if (this._canSeek && (!P || Math.abs((P.pos || 0) - R.pos) > 4)) this._seekSeconds(R.pos);
    }

    // ---------- v11.12: like (Music Assistant favourites) ----------

    // The like button for the followed song: [Music Assistant player, its "Favorite current song" button] when a
    // Music Assistant queue plays it and the player has that button (same device); else null.
    _likeTarget(src) {
      const h = this._hass;
      if (!h || !src || !src.hasTrack || src.key !== 'entity') return null;
      const ma = maQueuePlayer(h, src.entity), E = h.entities || {};
      const dev = ma && E[ma] && E[ma].device_id;
      if (!dev) return null;
      const btn = Object.keys(E).find((id) => id.startsWith('button.') && E[id].device_id === dev && E[id].platform === 'music_assistant' &&
        (E[id].translation_key === 'favorite_now_playing' || /favorite_current_song/.test(id)));
      return btn && h.states[btn] && h.states[btn].state !== 'unavailable' ? [ma, btn] : null;
    }

    // Shows the heart (outline, or filled green once liked) and, once per song, asks Music Assistant whether the
    // song is already a favourite (the queue's current item).
    _paintLike(src) {
      const E = this._els, T = this._likeTarget(src);
      E.lk.hidden = !T;
      if (!T) return;
      const key = `${T[0]}|${src.title}|${src.artist}`;
      this._liked = this._liked || new Map();
      if (key !== this._likeKey) {
        this._likeKey = key;
        if (!this._liked.has(key)) {
          this._songInfo(T[0], src).then((i) => {
            if (i && i.fav && !this._liked.has(key)) { this._liked.set(key, true); this._paintLike(this._src()); }
          });
        }
      }
      const on = this._liked.get(key) === true;
      const ic = on ? 'heartOn' : 'heart';
      if (E.lk.dataset.ic !== ic) { E.lk.dataset.ic = ic; E.lk.innerHTML = svgIcon(ic); }
      E.lk.classList.toggle('on', on);
      const t = on ? 'In your favourites' : 'Save to your favourites';
      E.lk.setAttribute('aria-label', t); E.lk.dataset.tip = t; E.lk.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    // Heart tapped: presses the player's "Favorite current song" button (Music Assistant adds the song to its
    // favourites). Home Assistant has no way to take it out again, so a liked song only says where to do that.
    _like() {
      const src = this._src(), T = this._likeTarget(src);
      if (!T) return;
      const key = `${T[0]}|${src.title}|${src.artist}`;
      this._liked = this._liked || new Map();
      if (this._liked.get(key)) { this._toast('In your favourites. Remove it in Music Assistant.'); return; }
      this._liked.set(key, true);
      this._paintLike(src);
      this._els.lk.classList.add('pop'); setTimeout(() => this._els.lk.classList.remove('pop'), 400);
      Promise.resolve(this._hass.callService('button', 'press', { entity_id: T[1] }))
        .then(() => this._toast('Added to your favourites'), (e) => {
          this._liked.delete(key); this._paintLike(this._src());
          this._toast("Couldn't save it to your favourites");
          console.warn('[cassette-3d-card] like failed', e);
        });
    }

    // A short message near the bottom of the card (2.5 s), like Spotify's.
    _toast(text) {
      const t = this._els.toast;
      t.textContent = text;
      t.classList.add('on');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => t.classList.remove('on'), 2500);
    }

    // ---------- v11.9: the phone home screen (Music Assistant) ----------

    // Shown on the phone (upright, not the Tape Recorder or full screen) and on wide screens (v11.10) when the
    // followed player has no song for a few seconds, Music Assistant is installed, and `home` is not false; it stays
    // under the Queue / Connect panels (not the lyrics). Otherwise the empty cassette stays (and sideways on a phone).
    _homeWanted(src) {
      const h = this._hass, phone = this.hasAttribute('phone');
      if (this._config.home === false || this.hasAttribute('land') || this.hasAttribute('deck') || this._view === 'lyrics' || (phone && this._fs)) return false;
      if (!(h && h.config && (h.config.components || []).indexOf('music_assistant') >= 0)) return false;
      if (phone && this._homeManual) return true; // v11.11: opened with the Home button
      return !(src && src.hasTrack);
    }

    // v11.11: the phone has a Home button (top left on the player): upright layout, not the Tape Recorder, Music
    // Assistant installed and `home` not false.
    _homeAvail() {
      const h = this._hass;
      return this._config.home !== false && this.hasAttribute('phone') && !this.hasAttribute('deck') &&
        !!(h && h.config && (h.config.components || []).indexOf('music_assistant') >= 0);
    }

    // Wires the home screen: the speaker button opens Connect; a tile plays its song, playlist or album.
    _bindHome() {
      const E = this._els;
      E.hmP.addEventListener('click', (e) => { e.stopPropagation(); this._setView('connect'); });
      E.hmB.addEventListener('click', (e) => {
        e.stopPropagation();
        const t = e.target.closest('[data-i]');
        if (t) this._homePlay(t);
      });
      E.hmB.addEventListener('keydown', (e) => {
        const t = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-i]');
        if (t) { e.preventDefault(); this._homePlay(t); }
      });
      E.home.addEventListener('pointerdown', (e) => e.stopPropagation());
      // v11.11: the mini player: play / pause, or back to the player
      E.hmMP.addEventListener('click', (e) => { e.stopPropagation(); this._control('play'); });
      E.hmM.addEventListener('click', (e) => { e.stopPropagation(); this._homeLeave(); });
      E.hmM.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === E.hmM) { e.preventDefault(); this._homeLeave(); } });
    }

    // Shows or hides the home screen (after 3 s without a song, so it does not flash between songs) and fills it.
    _paintHome(src) {
      if (src === undefined) src = this._src();
      const want = this._homeWanted(src), now = Date.now();
      if (!want) { this._homeSince = 0; if (this.hasAttribute('home')) this._setHome(false); return; }
      if (!this._homeSince) this._homeSince = now;
      if (!this.hasAttribute('home') && !this._homeManual && now - this._homeSince < 3000) return;
      if (!this.hasAttribute('home')) this._setHome(true);
      this._paintHomeMini(src);
      const E = this._els, hr = new Date().getHours();
      const g = hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 18 ? 'Good afternoon' : 'Good evening';
      if (E.hmG.textContent !== g) E.hmG.textContent = g;
      const tg = this._homeTarget(), S = this._hass.states;
      const tbh = thisBrowser(this._hass);
      const n = tg ? (tbh && tg === tbh.ma ? 'This Browser' : niceName((S[tg].attributes || {}).friendly_name || tg)) : 'Choose a speaker';
      if (E.hmPT.textContent !== n) E.hmPT.textContent = n;
      if (!this._home || now - this._home.at > HOME_TTL) this._homeLoad();
      else this._homeDraw();
    }

    // v11.11: the mini player at the bottom of a home screen opened with the Home button while a song is on: cover,
    // title, artist and play / pause; a tap on it goes back to the player.
    _paintHomeMini(src) {
      const E = this._els, show = !!(this._homeManual && this.hasAttribute('phone') && src && src.hasTrack);
      E.hmM.classList.toggle('on', show);
      if (!show) return;
      const art = this._artUrl || '', playing = !!src.playing;
      if (E.hmMI.dataset.src !== art) { E.hmMI.dataset.src = art; if (art) E.hmMI.src = art; else E.hmMI.removeAttribute('src'); }
      E.hmMI.hidden = !art;
      if (E.hmMT.textContent !== (src.title || '')) E.hmMT.textContent = src.title || '';
      const ar = src.artist || '';
      if (E.hmMA.textContent !== ar) E.hmMA.textContent = ar;
      E.hmMP.classList.toggle('on', playing);
      E.hmMP.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }

    // v11.11: leaves a home screen opened with the Home button (back to the player).
    _homeLeave() {
      this._homeManual = false;
      this._paintHome();
    }

    // Turns the home screen on or off (the cassette hides under it; the page under the player is off meanwhile).
    _setHome(on) {
      this.toggleAttribute('home', on);
      if (!on) this._homeManual = false;
      if (on && this._els.pg.scrollTop) { this._els.pg.scrollTop = 0; this.removeAttribute('pgdown'); }
      this._homeSig = null;
      this._arrange();
      this._paintTop(); // v11.11: the Home button hides on the home screen
    }

    // The Music Assistant player the home screen plays on: the one picked in Connect or set in `entity` (its Music
    // Assistant copy), else the one it last played on, else the Music Assistant player changed most recently.
    _homeTarget() {
      const h = this._hass, S = h.states, R = h.entities || {};
      const ok = (id) => !!(id && S[id] && S[id].state !== 'unavailable' && S[id].state !== 'unknown');
      let last = null;
      try { last = localStorage.getItem(HOME_KEY); } catch (e) { /* blocked */ }
      for (const c of [this._picked, this._config.entity]) {
        const t = ok(c) && maTwin(h, c);
        if (t && ok(t)) return t;
      }
      const tb = thisBrowser(h); // v11.13: This Browser is the default for starting music
      if (tb && tb.ma) return tb.ma;
      const t = ok(last) && maTwin(h, last);
      if (t && ok(t)) return t;
      const all = Object.keys(S).filter((id) => id.startsWith('media_player.') && isMA(h, id) && ok(id) && !(R[id] || {}).hidden);
      all.sort((a, b) => (S[a].state === 'off') - (S[b].state === 'off') || Date.parse(S[b].last_changed || 0) - Date.parse(S[a].last_changed || 0));
      return all[0] || null;
    }

    // Asks Music Assistant for the library lists (playlists, albums, radio: most recently played first), once per
    // HOME_TTL. Its config entry id comes from Home Assistant (config entries, else a Music Assistant player's entry).
    async _homeLoad() {
      if (this._homeBusy) return;
      this._homeBusy = true;
      const h = this._hass;
      try {
        if (!this._maEntry) {
          const es = await h.callWS({ type: 'config_entries/get', domain: 'music_assistant' }).catch(() => []);
          const e = (es || []).find((x) => x.state === 'loaded') || (es || [])[0];
          this._maEntry = e ? e.entry_id : null;
          if (!this._maEntry) {
            const id = Object.keys(h.entities || {}).find((x) => x.startsWith('media_player.') && isMA(h, x));
            const r = id && await h.callWS({ type: 'config/entity_registry/get', entity_id: id }).catch(() => null);
            this._maEntry = (r && r.config_entry_id) || null;
          }
        }
        if (!this._maEntry) throw new Error('no Music Assistant entry');
        const lib = (media_type) => h.callWS({ type: 'call_service', domain: 'music_assistant', service: 'get_library',
          service_data: { config_entry_id: this._maEntry, media_type, order_by: 'last_played_desc', limit: 12 }, return_response: true })
          .then((r) => ((r && r.response && r.response.items) || []), () => []);
        const [playlists, albums, radio] = await Promise.all([lib('playlist'), lib('album'), lib('radio')]);
        this._home = { at: Date.now(), playlists, albums, radio };
      } catch (e) {
        this._home = { at: Date.now() - HOME_TTL + 60000, playlists: [], albums: [], radio: [], err: true }; // try again in a minute
      }
      this._homeBusy = false;
      this._homeSig = null;
      this._homeDraw();
    }

    // Draws the home screen: songs played here (2-column tiles), then rows of playlists, albums and radio.
    _homeDraw() {
      const H = this._home, E = this._els;
      const many = this.hasAttribute('phone') ? 6 : 8; // v11.10: 8 on wide screens
      const JB = this._lastSong(); // v11.14
      const R = recent.all().filter((r) => r.title).slice(0, many);
      const sig = (H ? `${H.at}|${R.map((r) => r.title + r.art).join('|')}` : 'loading') + (JB ? `|jb:${JB.t}|${JB.dev}|${Math.round((JB.pos || 0) / 10)}` : '');
      if (sig === this._homeSig) return;
      this._homeSig = sig;
      const B = E.hmB, items = [];
      B.textContent = '';
      this._homeItems = items;
      const img = (box, url) => {
        if (!url) return;
        const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = url;
        im.onerror = () => im.remove();
        box.appendChild(im);
      };
      const tile = (it, cls) => {
        const t = document.createElement('div'); t.className = cls; t.tabIndex = 0; t.setAttribute('role', 'button');
        t.dataset.i = items.push(it) - 1;
        t.setAttribute('aria-label', 'Play ' + it.name + (it.sub ? ', ' + it.sub : ''));
        const a = document.createElement('div'); a.className = 'hma'; img(a, it.image);
        const pb = document.createElement('span'); pb.className = 'hmpl'; pb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg>'; a.appendChild(pb); // v11.10: hover play (wide screens)
        const tx = document.createElement('div'); tx.className = 'hmt';
        const b = document.createElement('b'); b.textContent = it.name; tx.appendChild(b);
        if (it.sub && cls !== 'hmq') { const s = document.createElement('span'); s.textContent = it.sub; tx.appendChild(s); }
        t.append(a, tx);
        return t;
      };
      // v11.14: Jump back in: the last song, its speaker and where it got to; tap to carry on
      if (JB) {
        const j = document.createElement('div'); j.className = 'hmjb'; j.tabIndex = 0; j.setAttribute('role', 'button');
        j.dataset.i = items.push({ kind: 'resume', name: JB.t }) - 1;
        j.setAttribute('aria-label', `Jump back in: ${JB.t}${JB.a ? ', ' + JB.a : ''}`);
        const a = document.createElement('div'); a.className = 'hma'; img(a, JB.art);
        const tx = document.createElement('div'); tx.className = 'hmt';
        const k = document.createElement('small'); k.textContent = 'Jump back in';
        const b = document.createElement('b'); b.textContent = JB.t;
        const sp = document.createElement('span'); sp.textContent = [JB.a, JB.dev].filter(Boolean).join(' · ');
        tx.append(k, b, sp);
        if (JB.dur > 0) { const pr = document.createElement('i'); pr.className = 'hmjp'; pr.style.setProperty('--f', Math.min(1, (JB.pos || 0) / JB.dur).toFixed(3)); tx.appendChild(pr); }
        const go = document.createElement('span'); go.className = 'hmjg'; go.setAttribute('aria-hidden', 'true');
        go.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg>';
        j.append(a, tx, go);
        B.appendChild(j);
      }
      // recent songs played in this browser (as Spotify's top grid); the playlists fill it when there are few
      const grid = R.map((r) => ({ kind: 'track', name: r.title, sub: r.artist, artist: r.artist, image: r.art }));
      if (grid.length < many - 2 && H) (H.playlists || []).slice(0, many - grid.length).forEach((x) => grid.push({ kind: 'playlist', name: x.name, uri: x.uri, image: x.image }));
      if (grid.length) {
        const g = document.createElement('div'); g.className = 'hmgrid';
        grid.forEach((it) => g.appendChild(tile(it, 'hmq')));
        B.appendChild(g);
      }
      const row = (title, list, kind) => {
        if (!list || !list.length) return;
        const h = document.createElement('h3'); h.textContent = title; B.appendChild(h);
        const r = document.createElement('div'); r.className = 'hmrow';
        list.forEach((x) => r.appendChild(tile({ kind, name: x.name + (x.version ? ` (${x.version})` : ''), uri: x.uri, image: x.image,
          sub: kind === 'album' ? (x.artists || []).map((a) => a && a.name).filter(Boolean).join(', ') : kind === 'playlist' ? 'Playlist' : 'Radio' }, 'hmc')));
        B.appendChild(r);
      };
      if (H) {
        row('Your playlists', H.playlists, 'playlist');
        row('Your albums', H.albums, 'album');
        row('Radio', H.radio, 'radio');
      }
      if (!H) { const m = document.createElement('p'); m.className = 'hmsg'; m.textContent = 'Loading your music…'; B.appendChild(m); }
      else if (!B.children.length) { const m = document.createElement('p'); m.className = 'hmsg'; m.textContent = H.err ? "Couldn't reach Music Assistant." : 'Your Music Assistant library is empty.'; B.appendChild(m); }
    }

    // Plays a tile on the home screen's speaker (Music Assistant play_media: a playlist / album / radio by its uri,
    // a recent song by name and artist), then follows that speaker.
    _homePlay(el) {
      const it = (this._homeItems || [])[+el.dataset.i], tg = this._homeTarget();
      if (!it) return;
      if (it.kind === 'resume') { el.classList.add('busy'); setTimeout(() => el.classList.remove('busy'), 4000); this._resumeLast(); return; } // v11.14
      if (!tg) { this._setView('connect'); return; }
      const data = it.uri ? { media_id: it.uri, media_type: it.kind, enqueue: 'replace' } : { media_id: it.name, media_type: 'track', enqueue: 'play' };
      if (!it.uri && it.artist) data.artist = it.artist;
      el.classList.add('busy');
      setTimeout(() => el.classList.remove('busy'), 4000);
      this._homeManual = false; // v11.11: back to the player once it plays
      try { localStorage.setItem(HOME_KEY, tg); } catch (e) { /* blocked */ }
      Promise.resolve(this._hass.callService('music_assistant', 'play_media', { ...data, entity_id: tg }))
        .then(() => {
          // follow it, unless Connect / entity already points at this speaker (its Music Assistant copy)
          const S = this._hass.states, mine = [this._picked, this._config.entity].some((c) => c && S[c] && maTwin(this._hass, c) === tg);
          if (!mine) { this._picked = tg; this._auto = null; try { localStorage.setItem(FOLLOW_KEY, tg); } catch (e) { /* blocked */ } }
          setTimeout(() => this._syncPlayer(), 600);
        }, (err) => { el.classList.remove('busy'); console.warn('[cassette-3d-card] home: play failed', err); });
    }

    // ---------- v11.7: the page under the phone player (Spotify style: scroll up for more) ----------

    // The page scrolls only in the phone's player view (not in the Tape Recorder theme or full screen).
    _pgOk() {
      return this.hasAttribute('phone') && !this.hasAttribute('deck') && this._view === 'cassette' && !this._fs && !this.hasAttribute('home');
    }

    // The cards under the player are drawn in the phone's player view (Tape Recorder has none).
    _pgOn() {
      return this.hasAttribute('phone') && !this.hasAttribute('deck') && this._view === 'cassette';
    }

    // Wires the page: scrolling moves the cassette with it; the cards open lyrics, the queue, a song, Connect.
    _bindPg() {
      const E = this._els;
      E.pg.addEventListener('scroll', () => {
        if (this._pgRaf) return;
        this._pgRaf = requestAnimationFrame(() => { this._pgRaf = 0; this._onPgScroll(); });
      }, { passive: true });
      const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
      on(E.pgl, () => this._openLyf());
      E.pgl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._openLyf(); } });
      on(E.pgq.querySelector('.pgqo'), () => this._setView('queue'));
      on(E.pgql, (e) => { const row = e.target.closest('.row[data-kind]'); if (row) this._playFromRow(row); });
      on(E.pgd.querySelector('.pgdo'), () => this._setView('connect'));
      // v11.7a: sideways drags on the empty part over the cassette turn it (up / down drags scroll the page)
      let spin = null;
      E.pgs.addEventListener('pointerdown', (e) => {
        if (e.target !== E.pgs || !this._tape || !this._tape.spinStart) return;
        spin = e.pointerId; this._tape.spinStart(e.clientX);
      });
      E.pgs.addEventListener('pointermove', (e) => { if (spin === e.pointerId) this._tape.spinMove(e.clientX); });
      const stop = (e) => { if (spin !== e.pointerId) return; spin = null; this._tape.spinEnd(); };
      E.pgs.addEventListener('pointerup', stop); E.pgs.addEventListener('pointercancel', stop);
    }

    // While the page scrolls: moves the cassette with it, darkens the top bar, fills the cards once they show.
    _onPgScroll() {
      const y = this._pgOk() ? this._els.pg.scrollTop : 0;
      const down = y > 8;
      if (down !== this.hasAttribute('pgdown')) {
        this.toggleAttribute('pgdown', down);
        if (down) { this._pgLyrIdx = -2; this._lyricTick(); }
      }
      this._arrange();
    }

    // Fills the "Next in queue" and "Playing on" cards (phone player view; Music Assistant's queue is fetched at
    // most once a minute, as for the queue sheet).
    _paintPg(src) {
      const E = this._els;
      if (src === undefined) src = this._src();
      // next in queue: the next three songs, each a little cassette you can tap to play
      const data = src ? this._queueData(src) : null;
      const sig = data ? data.sig + '|' + (data.next || []).length : src ? 'none' : 'off';
      if (sig !== this._pgqSig) {
        this._pgqSig = sig;
        E.pgq.hidden = !src;
        E.pgql.textContent = '';
        const next = (data && data.next) || [];
        if (next.length) next.slice(0, 3).forEach((it) => this._row(E.pgql, it));
        else { const m = document.createElement('p'); m.className = 'msg'; m.textContent = (data && data.none) || (data ? 'Nothing after this song.' : 'Nothing is queued in this player.'); E.pgql.appendChild(m); }
      }
      // playing on: the device the music plays on now, with a button to Connect
      const S = src && this._connectSource(src), cur = S && safe(() => S.device(this, src));
      E.pgd.hidden = !cur;
      if (cur) {
        const n = cur.name || 'This device', sub = cur.kind === 'browser' ? 'This browser' : (cur.via ? cur.via + ' • ' : '') + 'Connected';
        if (E.pgdN.textContent !== n) E.pgdN.textContent = n;
        if (E.pgdS.textContent !== sub) E.pgdS.textContent = sub;
      }
    }

    // Draws the lyrics card: every line (synced ones follow the song), or plain text; hidden when the song has none.
    _renderPgLyr() {
      if (!this._pgOn()) return;
      const L = this._lyr, E = this._els;
      const key = `${this._lyrKey || ''}|${L ? L.status : 'loading'}`;
      if (key === this._pgLyrKey) return;
      this._pgLyrKey = key; this._pgLyrIdx = -2;
      const ok = !!(L && (L.status === 'synced' || L.status === 'plain') && L.lines.length);
      E.pgl.hidden = !ok;
      E.pgll.textContent = '';
      if (!ok) return;
      E.pgll.classList.toggle('plain', L.status === 'plain');
      L.lines.forEach((ln) => { const d = document.createElement('div'); d.className = 'ln'; d.textContent = String(ln.text || '').trim() || '♪'; E.pgll.appendChild(d); });
      E.pglb.scrollTop = 0;
    }

    // Lyrics card: sung lines white, the current one bright, the next ones dark; the current line stays near the top.
    _tickPgLyr(i) {
      if (i === this._pgLyrIdx || !this._lyr || this._lyr.status !== 'synced') return;
      this._pgLyrIdx = i;
      const lines = this._els.pgll.children;
      [...lines].forEach((el, k) => { el.classList.toggle('cur', k === i); el.classList.toggle('past', k < i); });
      const el = lines[Math.max(0, i)], box = this._els.pglb;
      if (!el) return;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight * 0.18), behavior: smooth ? 'smooth' : 'auto' });
    }

    // ---------- v11.16: Turntable theme (all layouts) ----------

    // The turntable's finish on this browser: the one picked in the ⋯ menu, else the card's turntable_finish option.
    _tnFinish() {
      let t = null;
      try { t = localStorage.getItem(TN_FINISH_KEY); } catch (e) { /* private mode */ }
      return t === 'black' || t === 'silver' ? t : this._config.turntable_finish === 'silver' ? 'silver' : 'black';
    }

    // Picks the black or silver finish from the ⋯ menu (kept for this browser).
    _setFinish(name) {
      try { localStorage.setItem(TN_FINISH_KEY, name); } catch (e) { /* private mode: for this visit only */ }
      this._paintTn();
    }

    // The record speed picked on the deck: '33' or '45' (only how fast it looks; the music is unchanged).
    _tnRpm() {
      try { return localStorage.getItem(TN_RPM_KEY) === '45' ? '45' : '33'; } catch (e) { return '33'; }
    }

    // True when the user asks for less motion: the record does not turn and the arm jumps.
    _tnStill() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

    // Switches the turntable on or off (host attribute "tn"); the cassette hides while it shows (_arrange).
    _setTn(on) {
      this.toggleAttribute('tn', on);
      this._closeMenu();
      if (on) {
        if (this._view === 'lyrics' && this.hasAttribute('phone') && !this.hasAttribute('lyf')) this._setView('cassette');
        this._paintTn();
        const fit = () => { const S = this._tnS; if (S && S.label) this._tnLabel(S.label[0], S.label[1]); };
        requestAnimationFrame(fit);
        try { document.fonts.load('400 40px "Reenie Beanie"').then(fit, () => {}); } catch (e) { /* no font loading API */ }
      } else if (this._tnRaf) { cancelAnimationFrame(this._tnRaf); this._tnRaf = 0; }
    }

    // Places the turntable in the cassette's frame f (fractions of the card, null = the whole card above the
    // controls), keeping its 1100:800 shape; desktop gets a slight tilt. show false hides it (lyrics on a phone, home).
    _placeTn(f, w, h, show) {
      const E = this._els, small = this.hasAttribute('phone') || this.hasAttribute('land');
      E.tn.classList.toggle('off', !show);
      let x = 0, y = 0, rw = w, rh = h;
      // whole card (desktop player): above the controls and the lyric line
      const lyrH = this._config.lyrics === false ? 0 : E.lyr.offsetHeight || 0;
      const above = Math.max(h * 0.5, h - (E.ctl.offsetHeight || 0) * 0.85 - lyrH); // v11.18: room above the controls
      if (f) { x = f.x * w; y = f.y * h; rw = f.w * w; rh = f.h * h; } else rh = above;
      if (!small) rh = Math.min(rh, above - y); // v11.18: desktop panels (queue, Connect, lyrics) keep it above the controls too
      const pad = Math.min(rw, rh) * (small ? 0.035 : 0.07);
      const aw = rw - 2 * pad, ah = (rh - 2 * pad) / (small ? 1 : 0.94);
      const bw = Math.max(60, Math.min(aw, ah * TN.W / TN.H)), bh = bw * TN.H / TN.W;
      E.tn.classList.toggle('tilt', !small);
      const s = E.tnBox.style;
      s.left = Math.round(x + (rw - bw) / 2) + 'px'; s.top = Math.round(y + (rh - bh) / 2) + 'px';
      s.width = Math.round(bw) + 'px'; s.height = Math.round(bh) + 'px';
    }

    // Writes the song and artist on the paper label in handwriting, shrinking (then shortening) lines that are too long.
    _tnLabel(title, artist) {
      const E = this._els, S = this._tnS;
      if (S) S.label = [title, artist];
      const fit = (el, text, size, max) => {
        el.textContent = text;
        el.style.fontSize = size + 'px';
        let len = 0;
        try { len = el.getComputedTextLength(); } catch (e) { /* not drawn yet */ }
        if (!(len > max)) return;
        const px = Math.max(size * 0.6, size * max / len * 0.98);
        el.style.fontSize = px.toFixed(1) + 'px';
        let t = text;
        while (t.length > 4 && el.getComputedTextLength() > max * 1.04) { t = t.slice(0, -2); el.textContent = t.trimEnd() + '…'; }
      };
      fit(E.tnLt, title || 'Side A', 48, 196);
      fit(E.tnLa, artist || '', 34, 176);
    }

    // Brings the turntable up to date with the player: label (a new song swaps the record), Start / Stop light,
    // 33 / 45, the speaker light and the volume fader; then runs the animation.
    _paintTn(src) {
      if (!this.hasAttribute('tn')) return;
      if (src === undefined) src = this._src();
      const E = this._els;
      const S = this._tnS || (this._tnS = { spin: 0, w: 0, a: TN.rest, lift: 0, key: undefined, swap: null, drag: null, last: 0 });
      E.tn.classList.toggle('silver', this._tnFinish() === 'silver');
      const has = !!(src && src.hasTrack), L0 = has ? null : this._lastSong();
      const title = has ? src.title || '' : L0 ? L0.t || '' : '', artist = has ? src.artist || '' : L0 ? L0.a || '' : '';
      const key = has ? title + '\n' + artist : null;
      if (key !== S.key) {
        const shown = !E.tn.classList.contains('off') && this._visible && !this._tnStill();
        if (S.key && key && shown) { // a new song: lift the arm, change the record, drop the arm again
          S.swap = { t0: performance.now(), title, artist, done: false };
          E.tnPlat.classList.add('glow');
          clearTimeout(this._tnGlowT);
          this._tnGlowT = setTimeout(() => E.tnPlat.classList.remove('glow'), 1600);
        } else { S.swap = null; this._tnLabel(title, artist); }
        S.key = key;
      }
      const playing = !!(has && src.playing);
      E.tnSs.classList.toggle('on', playing);
      E.tnSs.setAttribute('aria-label', playing ? 'Stop (pause)' : L0 ? 'Start: jump back in' : 'Start');
      E.tnSs.disabled = !src && !L0;
      E.tnPlat.classList.toggle('on', playing);
      E.tnPw.classList.toggle('on', has);
      const rpm = this._tnRpm();
      E.tnSp.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rpm === rpm)));
      E.tnLs.textContent = 'SIDE A · ' + (rpm === '45' ? '45' : '33⅓');
      const V = this._volInfo(src);
      const v = this._volDrag != null ? this._volDrag : S.vol && performance.now() - S.vol.at < 1500 ? S.vol.v : V.level || 0;
      E.tnFd.classList.toggle('off', !V.can);
      E.tnFd.style.setProperty('--v', v.toFixed(3));
      E.tnFd.setAttribute('aria-valuenow', Math.round(v * 100));
      E.tnFd.setAttribute('aria-disabled', String(!V.can));
      const P = this._posNow();
      E.tnGrab.setAttribute('aria-valuemax', P && P.dur > 0 ? Math.round(P.dur) : 0);
      E.tnGrab.setAttribute('aria-valuenow', P ? Math.round(P.pos) : 0);
      this._tnRun();
    }

    // Starts the animation loop (once) while the turntable shows and the card is on screen.
    _tnRun() {
      if (this._tnRaf || !this.hasAttribute('tn') || !this._visible || document.visibilityState === 'hidden') return;
      if (this._tnS) this._tnS.last = 0;
      this._tnFn = this._tnFn || ((ts) => this._tnTick(ts));
      this._tnRaf = requestAnimationFrame(this._tnFn);
    }

    // One animation frame: the record speeds up / coasts down (33⅓ or 45 RPM), the arm follows the song from the
    // outer groove to the inner one (lifted while paused or moving), and a new song swaps the record. Stops when idle.
    _tnTick(ts) {
      this._tnRaf = 0;
      const S = this._tnS, E = this._els;
      if (!S || !this.hasAttribute('tn')) return;
      const dt = S.last ? Math.min(0.05, (ts - S.last) / 1000) : 0;
      S.last = ts;
      const still = this._tnStill(), has = !!this._pos, playing = !!(this._pos && this._pos.playing);
      const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
      let aT = TN.rest, liftT = 0, spinT = playing ? (this._tnRpm() === '45' ? 270 : 200) : 0, dx = 0;
      const sw = S.swap;
      if (sw) { // lift and swing out (0.7 s), slide the record out (0.4 s), new label, slide it in (0.4 s)
        const t = performance.now() - sw.t0;
        spinT = 0; liftT = t < 700 ? 1 : 0.3;
        if (t >= 700 && t < 1100) dx = -ease((t - 700) / 400) * 115;
        else if (t >= 1100) {
          if (!sw.done) { sw.done = true; this._tnLabel(sw.title, sw.artist); }
          dx = -(1 - ease((t - 1100) / 400)) * 115;
          if (t >= 1500) S.swap = null;
        }
      } else if (S.drag != null) { aT = S.drag; liftT = 1; } else if (has) {
        const P = this._posNow(), f = P && P.dur > 0 ? Math.max(0, Math.min(1, P.pos / P.dur)) : 0.12;
        aT = tnAngle(TN.rOut - f * (TN.rOut - TN.rIn));
        liftT = playing ? 0 : 1;
      }
      const tau = spinT > S.w ? 0.35 : sw ? 0.25 : 0.9;
      S.w = still ? 0 : S.w + (spinT - S.w) * (1 - Math.exp(-dt / tau));
      if (S.w < 0.05 && !spinT) S.w = 0;
      S.spin = (S.spin + S.w * dt) % 360;
      if (still || S.drag != null) S.a = aT;
      else { const step = (sw ? 110 : 60) * dt; S.a += Math.max(-step, Math.min(step, aT - S.a)); }
      const moving = Math.abs(aT - S.a) > 0.3;
      if (moving && !sw) liftT = 1;
      S.lift = still ? liftT : S.lift + (liftT - S.lift) * (1 - Math.exp(-dt / 0.12));
      const spin = S.spin.toFixed(2), a = S.a.toFixed(2);
      E.tnPlat.style.transform = `rotate(${spin}deg)`;
      E.tnRec.style.transform = `translateX(${dx.toFixed(2)}%) rotate(${spin}deg)`;
      E.tnRec.style.opacity = (1 - Math.min(1, Math.abs(dx) / 115) * 0.9).toFixed(3);
      E.tnSheen.style.opacity = (1 - Math.min(1, Math.abs(dx) / 30)).toFixed(3);
      E.tnArm.style.transform = `rotate(${a}deg) scale(${(1 + 0.035 * S.lift).toFixed(4)})`;
      E.tnArms.style.transform = `translate(${(0.4 + 1.2 * S.lift).toFixed(2)}%, ${(0.8 + 2.4 * S.lift).toFixed(2)}%) rotate(${a}deg)`;
      const busy = S.w > 0 || spinT > 0 || moving || Math.abs(liftT - S.lift) > 0.004 || S.swap || S.drag != null;
      if (busy && this._visible && document.visibilityState !== 'hidden') this._tnRaf = requestAnimationFrame(this._tnFn); // keeps last (dt)
    }

    // The time bubble at the needle while the tonearm is dragged.
    _tnBubble() {
      const S = this._tnS, E = this._els, P = this._posNow();
      if (!S || S.drag == null || !P || !(P.dur > 0)) return;
      const t = S.drag * Math.PI / 180;
      E.tnBub.style.left = tnX(TN.px + TN.L * Math.cos(t));
      E.tnBub.style.top = tnY(TN.py + TN.L * Math.sin(t));
      E.tnBub.textContent = fmtTime(tnFrac(S.drag) * P.dur);
      E.tnBub.classList.add('on');
    }

    // Wires the turntable: Start / Stop, the record (desktop: tap = play / pause), the speaker knob (Connect),
    // 33 / 45, the volume fader and the tonearm (drag it to move through the song; arrow keys when focused).
    _bindTn() {
      const E = this._els;
      const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
      on(E.tnSs, () => this._control('play'));
      on(E.tnHit, () => this._control('play'));
      on(E.tnPw, () => this._setView(this._view === 'connect' ? 'cassette' : 'connect'));
      E.tnSp.forEach((b) => on(b, () => { try { localStorage.setItem(TN_RPM_KEY, b.dataset.rpm); } catch (e) { /* private mode */ } this._paintTn(); }));
      // the volume fader (up = louder)
      const fd = E.tnFd;
      const level = (e) => { const r = fd.getBoundingClientRect(); return r.height ? Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)) : 0; };
      const setVol = (v, done, step) => {
        this._setVolume(v, done, step);
        const V = this._volInfo(this._src());
        if (V.can) this._tnS.vol = { v: step ? Math.max(0, Math.min(1, V.level + step * 0.05)) : v, at: performance.now() };
        this._paintTn();
      };
      fd.addEventListener('pointerdown', (e) => {
        e.stopPropagation(); e.preventDefault();
        try { fd.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setVol(level(e), false);
        const move = (ev) => setVol(level(ev), false);
        const up = (ev) => {
          fd.removeEventListener('pointermove', move); fd.removeEventListener('pointerup', up); fd.removeEventListener('pointercancel', up);
          setVol(level(ev), true);
        };
        fd.addEventListener('pointermove', move); fd.addEventListener('pointerup', up); fd.addEventListener('pointercancel', up);
      });
      fd.addEventListener('click', (e) => e.stopPropagation());
      fd.addEventListener('keydown', (e) => {
        const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        setVol(null, true, d);
      });
      // the tonearm: the angle under the pointer, kept between the outer and inner groove
      const g = E.tnGrab;
      const angle = (e) => {
        const r = E.tnBox.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width * TN.W, y = (e.clientY - r.top) / r.height * TN.H;
        let a = Math.atan2(y - TN.py, x - TN.px) * 180 / Math.PI;
        if (a < 0) a += 360;
        return Math.max(tnAngle(TN.rOut), Math.min(tnAngle(TN.rIn), a));
      };
      g.addEventListener('pointerdown', (e) => {
        const P = this._posNow();
        e.stopPropagation();
        if (!this._canSeek || !P || !(P.dur > 0) || !this._tnS) return;
        e.preventDefault();
        try { g.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        const S = this._tnS;
        S.drag = angle(e);
        E.tn.classList.add('drag');
        this._tnBubble(); this._tnRun();
        const move = (ev) => { S.drag = angle(ev); this._tnBubble(); this._tnRun(); };
        const up = () => {
          g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
          const f = tnFrac(S.drag);
          S.drag = null;
          E.tn.classList.remove('drag'); E.tnBub.classList.remove('on');
          this._seekTo(f, true);
          this._tnRun();
        };
        g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
      });
      g.addEventListener('click', (e) => e.stopPropagation());
      g.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        this._seekTo(null, true, d);
      });
    }

    // ---------- v11.5: Tape Recorder theme (phone layouts) ----------

    // The theme for this browser: the one picked in the ⋯ menu (localStorage), else the card's `theme` option.
    _themeName() {
      let t = null;
      try { t = localStorage.getItem(THEME_KEY); } catch (e) { /* private mode */ }
      const ok = (v) => v === 'default' || v === 'tape_recorder' || v === 'turntable'; // v11.16: turntable
      return ok(t) ? t : ok(this._config.theme) ? this._config.theme : 'default';
    }

    // Picks a theme from the ⋯ menu (kept for this browser) and redraws.
    _setTheme(name) {
      try { localStorage.setItem(THEME_KEY, name); } catch (e) { /* private mode: for this visit only */ }
      this._themeNow = name;
      this._arrange();
      this._syncPlayer();
    }

    // Switches the deck on or off: scene pose, font, meters loop; leaves the lyrics view (the deck opens the sheet).
    _setDeck(on) {
      this.toggleAttribute('deck', on);
      if (this._tape) this._tape.setDeck(on);
      this._closeMenu();
      if (on) {
        loadDeckFont().then(() => requestAnimationFrame(() => this._arrange()));
        if (this._view === 'lyrics' && !this.hasAttribute('lyf')) this._setView('cassette');
        this.style.setProperty('--c3d-nav-h', '0px');
        this._dkSong = null;
        this._paintDeck();
        this._paintVolume();
        this._deckRun();
      } else if (this._dkRaf) { cancelAnimationFrame(this._dkRaf); this._dkRaf = 0; }
      if (this._fs === 'page') this._themeColor(true);
    }

    // Where the cassette goes in the deck: inside the window (.dk-slot, measured), with the window behind it
    // (.dk-win, --dk-x/y/w/h) placed to match. Sideways: covers the notch strips and sets --c3d-top-h / --c3d-nav-h
    // for the panels on the right.
    _deckFrame(w, h) {
      this._phoneBottom();
      const E = this._els, land = this.hasAttribute('land');
      if (land) this._landSides(true);
      const C = E.card.getBoundingClientRect(), r = E.dkSlot.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const x = r.left - C.left, y = r.top - C.top;
      [['--dk-x', x], ['--dk-y', y], ['--dk-w', r.width], ['--dk-h', r.height]].forEach(([k, v]) => this.style.setProperty(k, Math.round(v) + 'px'));
      if (land) {
        const top = E.dk.querySelector('.dk-top').getBoundingClientRect(), keys = E.dk.querySelector('.dk-keys').getBoundingClientRect();
        this.style.setProperty('--c3d-top-h', Math.round(top.bottom - C.top) + 'px');
        this.style.setProperty('--c3d-nav-h', Math.round(C.bottom - keys.top + 6) + 'px');
      } else this.style.setProperty('--c3d-nav-h', '0px');
      // a little room inside the window's edge
      const px = r.width * 0.03, py = r.height * 0.05;
      return { x: (x + px) / w, y: (y + py) / h, w: (r.width - 2 * px) / w, h: (r.height - 2 * py) / h, m: 0.5 };
    }

    // Wires the deck: keys (REW / FF tap or hold), counter reset, top buttons, lyrics / queue / Connect, volume, progress.
    _bindDeck() {
      const E = this._els, K = E.dkKeys;
      const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
      on(K.rec, () => this._toggleShuffle());
      on(K.play, () => this._deckPlay(true));
      on(K.pause, () => this._deckPlay(false));
      on(K.stop, () => this._deckStop());
      on(K.ej, () => this._setView(this._view === 'connect' ? 'cassette' : 'connect'));
      [[K.rew, -1], [K.ff, 1]].forEach(([b, dir]) => this._bindCue(b, dir));
      on(E.dkRst, () => { const P = this._posNow(); this._dkOff = P ? P.pos : 0; this._paintDeckTime(); });
      on(E.dkMore, () => { if (E.menu.hidden) this._openMenu(); else this._closeMenu(); });
      on(E.dkExit, () => this._exitFs());
      on(E.dkMic, () => { this._setView('lyrics'); this._openLyf(); });
      on(E.dkQ, () => this._setView(this._view === 'queue' ? 'cassette' : 'queue'));
      on(E.dkC, () => this._setView(this._view === 'connect' ? 'cassette' : 'connect'));
      on(E.dkVb, () => this._toggleMute());
      this._bindBar(E.dkVbar, (f, done, step) => this._setVolume(f, done, step));
      this._bindBar(E.dkBar, (f, done, step) => this._seekTo(f, done, step));
      // the keys go down while pressed (CSS .down), so they also work as touch feedback
      Object.values(K).forEach((b) => {
        b.addEventListener('pointerdown', () => b.classList.add('down'));
        ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, () => b.classList.remove('down')));
      });
      E.dk.addEventListener('click', (e) => e.stopPropagation());
    }

    // REW / FF: a tap skips a song; holding (half a second) winds through the song at CUE_SPEED, and the player
    // jumps there on release. Keyboard Enter / Space skips.
    _bindCue(btn, dir) {
      let timer = null, held = false, down = false;
      const skip = () => this._control(dir < 0 ? 'prev' : 'next');
      btn.addEventListener('pointerdown', (e) => {
        down = true; held = false;
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        timer = setTimeout(() => { held = this._cueStart(dir); }, 450);
      });
      const up = (cancel) => {
        if (!down) return;
        down = false; clearTimeout(timer);
        if (held) this._cueEnd(cancel); else if (!cancel) skip();
      };
      btn.addEventListener('pointerup', () => up(false));
      btn.addEventListener('pointercancel', () => up(true));
      btn.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail === 0) skip(); }); // keyboard
    }

    // Starts winding (REW / FF held): returns false when the song cannot be wound (no length or no seeking).
    _cueStart(dir) {
      const P = this._posNow();
      if (!P || !(P.dur > 0) || !this._canSeek) return false;
      this._cue = { dir, pos: P.pos, dur: P.dur, at: performance.now() };
      this._cueTimer = setInterval(() => this._cueTick(), 80);
      return true;
    }

    // One step of winding: moves the place, the progress bar, the time, the counter and the tape (not the player yet).
    _cueTick() {
      const c = this._cue;
      if (!c) return;
      const now = performance.now();
      c.pos = Math.max(0, Math.min(c.dur - 1, c.pos + c.dir * CUE_SPEED * (now - c.at) / 1000)); c.at = now;
      this._dragSeek = c.pos;
      this._paintProgress();
      if (this._tape) this._tape.setTrack({ pos: c.pos, dur: c.dur, playing: false });
    }

    // Stops winding; the player jumps to where the tape got to (unless cancelled).
    _cueEnd(cancel) {
      clearInterval(this._cueTimer); this._cueTimer = null;
      const c = this._cue;
      this._cue = null; this._dragSeek = null;
      if (c && !cancel) this._seekSeconds(c.pos);
      else if (c) this._syncPlayer();
    }

    // PLAY (on) / PAUSE (off): media_play / media_pause on a Home Assistant player (play / pause where it has only
    // that), the play / pause toggle for the other sources; nothing when it is already so.
    _deckPlay(on) {
      const src = this._src();
      if (!src || !!src.playing === on) return;
      if (src.key === 'entity') {
        const { f } = entAttrs(this, src);
        this._call(on ? ((f & F.PLAY) ? 'media_play' : 'media_play_pause') : ((f & F.PAUSE) ? 'media_pause' : 'media_play_pause'), {}, src.entity);
        setTimeout(() => this._syncPlayer(), 300);
      } else this._control('play');
    }

    // STOP: media_stop where the player has it; else pause and back to the start of the song.
    _deckStop() {
      const src = this._src();
      if (!src) return;
      if (src.key === 'entity') {
        const { f } = entAttrs(this, src);
        if (f & F.STOP) this._call('media_stop', {}, src.entity);
        else { if (src.playing) this._call((f & F.PAUSE) ? 'media_pause' : 'media_play_pause', {}, src.entity); if (this._canSeek) this._seekSeconds(0); }
        setTimeout(() => this._syncPlayer(), 300);
      } else if (src.playing) this._control('play');
    }

    // Paints the deck for the song: title, artist, cover, "Playing on …", which keys are down, the lamps.
    _paintDeck(src) {
      const E = this._els;
      if (src === undefined) src = this._src();
      const has = !!(src && src.hasTrack), playing = !!(src && src.playing);
      const title = has ? src.title : 'Not playing', artist = has ? src.artist || '' : '';
      const song = has ? `${src.key}|${title}|${artist}` : '';
      if (song !== this._dkSong) { this._dkSong = song; this._dkOff = 0; } // the counter starts again for each song
      [[E.dkTi, title], [E.dkAr, artist], [E.dkLti, title], [E.dkLar, artist]].forEach(([el, t]) => { if (el.textContent !== t) el.textContent = t; });
      const art = has ? this._artFor(src) : '';
      if (E.dkArt.dataset.src !== art) { E.dkArt.dataset.src = art; if (art) E.dkArt.src = art; else E.dkArt.removeAttribute('src'); }
      E.dkArt.hidden = !art;
      const dev = E.npDev.hidden ? '' : E.npDev.textContent; // "Playing on …" (_paintDevice)
      if (E.dkDevT.textContent !== dev) E.dkDevT.textContent = dev;
      if (E.dkOnT.textContent !== dev) E.dkOnT.textContent = dev;
      E.dkDev.hidden = !dev; E.dkOn.hidden = !dev;
      const K = E.dkKeys, caps = (src && src.caps) || {}, M = this._modes(src);
      const canShuffle = M.canShuffle != null ? M.canShuffle : M.can;
      K.play.classList.toggle('lit', playing); K.play.setAttribute('aria-pressed', playing ? 'true' : 'false');
      K.pause.classList.toggle('lit', has && !playing); K.pause.setAttribute('aria-pressed', has && !playing ? 'true' : 'false');
      K.rec.classList.toggle('lit', !!M.shuffle); K.rec.setAttribute('aria-pressed', M.shuffle ? 'true' : 'false');
      K.rec.disabled = !src || !canShuffle;
      K.play.disabled = K.pause.disabled = K.stop.disabled = !src || caps.play === false;
      K.rew.disabled = !src || caps.prev === false;
      K.ff.disabled = !src || caps.next === false;
      E.dkLamps.forEach((l) => l.classList.toggle('on', playing));
      E.dkC.classList.toggle('away', !!dev);
      this._paintDeckTime();
    }

    // The deck's time: the LCD ("0:39 / 5:44"), the sideways progress bar and the tape counter (seconds into the
    // song since it started or since the counter was reset, rolling wheels like a real counter).
    _paintDeckTime() {
      const E = this._els, P = this._posNow(), has = !!(P && P.dur > 0);
      const pos = this._dragSeek != null ? this._dragSeek : P ? P.pos : 0;
      const t = has ? `${fmtTime(pos)} / ${fmtTime(P.dur)}` : P ? fmtTime(pos) : '-:-- / -:--';
      if (E.dkLtm.textContent !== t) E.dkLtm.textContent = t;
      E.dkp.classList.toggle('off', !has);
      E.dkBar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      const cur = has ? fmtTime(pos) : '-:--', tot = has ? fmtTime(P.dur) : '-:--';
      if (E.dkCur.textContent !== cur) E.dkCur.textContent = cur;
      if (E.dkTot.textContent !== tot) E.dkTot.textContent = tot;
      E.dkBar.setAttribute('aria-valuemax', has ? Math.round(P.dur) : 0);
      E.dkBar.setAttribute('aria-valuenow', Math.round(pos));
      E.dkBar.setAttribute('aria-valuetext', `${cur} of ${tot}`);
      const n = ((Math.floor(Math.max(0, pos - (this._dkOff || 0))) % 1000) + 1000) % 1000;
      if (n !== this._dkN) {
        this._dkN = n;
        [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10].forEach((d, i) => this._wheel(E.dkWh[i], d));
        E.dkWh[0].parentNode.parentNode.setAttribute('aria-label', 'Tape counter ' + String(n).padStart(3, '0'));
      }
    }

    // Rolls one counter wheel to digit d (9 → 0 rolls on to the extra 0 below, then jumps back up unseen).
    _wheel(el, d) {
      const was = +el.dataset.d || 0;
      if (d === was) return;
      el.dataset.d = d;
      clearTimeout(el._snap);
      if (d === 0 && was === 9) {
        el.style.transition = ''; el.style.setProperty('--d', 10);
        el._snap = setTimeout(() => { el.style.transition = 'none'; el.style.setProperty('--d', 0); }, 260);
      } else { el.style.transition = ''; el.style.setProperty('--d', d); }
    }

    // Starts the meters' animation loop (about 30 frames a second while the deck shows).
    _deckRun() {
      if (this._dkRaf || !this.isConnected) return;
      this._dkFn = this._dkFn || ((ts) => this._deckFrameTick(ts));
      this._dkLvl = this._dkLvl || [0, 0];
      this._dkRaf = requestAnimationFrame(this._dkFn);
    }

    // One meters frame: VU needles and LED rows move with a made-up level while music plays (a web page cannot hear
    // the speaker), fall back when it stops; the time and counter follow every 250 ms.
    _deckFrameTick(ts) {
      if (!this.hasAttribute('deck') || !this.isConnected) { this._dkRaf = 0; return; }
      this._dkRaf = requestAnimationFrame(this._dkFn);
      if (this._visible === false || ts - (this._dkLast || 0) < 32) return;
      const dt = Math.min(0.1, (ts - (this._dkLast || ts)) / 1000);
      this._dkLast = ts;
      const E = this._els, P = this._pos, playing = !!(P && P.playing && !this._cue);
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const t = ts / 1000;
      if (!this._dkKick || t > this._dkKick.at) this._dkKick = { at: t + 0.35 + Math.random() * 0.3, v: [0.1 + Math.random() * 0.2, 0.1 + Math.random() * 0.2] };
      this._dkLvl = this._dkLvl.map((lv, c) => {
        let goal = 0;
        if (playing) goal = still ? 0.62 : 0.5 + 0.14 * Math.sin(t * 1.7 + c * 2.1) + 0.08 * Math.sin(t * 5.3 + c) + (this._dkKick.at - t > 0.25 ? this._dkKick.v[c] : 0) + (Math.random() - 0.5) * 0.08;
        goal = Math.max(0, Math.min(1, goal));
        const k = goal > lv ? 14 : 4; // quick to rise, slow to fall, like a real needle
        return lv + (goal - lv) * Math.min(1, dt * k);
      });
      E.dkNdl.forEach((n, c) => n.setAttribute('transform', `rotate(${(-52 + this._dkLvl[c] * 98).toFixed(1)} 60 80)`));
      E.dkRows.forEach((row, c) => {
        const lit = Math.round(this._dkLvl[c] * row.length * 1.08);
        if (row._lit === lit) return;
        row._lit = lit;
        row.forEach((seg, i) => seg.classList.toggle('on', i < lit));
      });
      if (ts - (this._dkTime || 0) > 250) { this._dkTime = ts; this._paintDeckTime(); }
    }

    // The glass button lights up as the pointer comes near, as in the pen.
    _bindButton() {
      const btn = this._els.btn;
      this._els.card.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        if (!r.width) return;
        const cx = Math.max(r.left, Math.min(e.clientX, r.right)), cy = Math.max(r.top, Math.min(e.clientY, r.bottom));
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        btn.style.setProperty('--near', Math.max(0, 1 - dist / 160).toFixed(3));
        btn.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        btn.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
      this._els.card.addEventListener('pointerleave', () => btn.style.setProperty('--near', 0));
      btn.addEventListener('pointerdown', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--px', (e.clientX - r.left) + 'px'); btn.style.setProperty('--py', (e.clientY - r.top) + 'px');
        btn.style.setProperty('--c', 1);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => btn.addEventListener(n, () => btn.style.setProperty('--c', 0)));
    }
  }

  // ---------- 5. styles + markup ----------

  // The pen's stylesheet, scoped to the card. Changes from the pen are marked "card:".
  const CARD_CSS = `
/* Clear cassette tape in 3D, by Lucy Bichakhchyan (card port).
   A dark ground, the cassette in the middle, one glass button under it and one credit link. */

:host {
  display: block;
  color-scheme: dark;
  --ink: #0B0A0D;
  --bone: #F6F6F4;
  --lilac: #BFA6F2;
  --violet: #8A2BE2;
  --muted: #B9B4C0;
  --t: 'Geist', system-ui, -apple-system, 'Segoe UI', sans-serif;
}
*, *::before, *::after { box-sizing: border-box; }
/* card: the pen's body becomes the card; height comes from config, or the page in a panel view */
ha-card {
  position: relative; margin: 0; border: none; border-radius: var(--ha-card-border-radius, 12px);
  background: var(--ink); color: var(--bone); font-family: var(--t); overflow: hidden;
  display: grid; grid-template-rows: 1fr auto; height: var(--c3d-height, 460px);
  container-type: size;
}
:host([panel]) ha-card { height: var(--c3d-fill-h, 100%); border-radius: 0; }
[hidden] { display: none !important; }

/* the cassette fills the stage */
/* card (v8): the stage sits on top of the canvas but is empty apart from .cta, so it lets clicks
   and drags through to the canvas (.cta turns them back on for the glass button) */
.stage { position: relative; min-height: 0; pointer-events: none; }
/* card: absolute to the whole card (behind the credit too), not fixed to the window */
#tape { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; outline: 0; }
#tape:active { cursor: grabbing; }
#tape:focus-visible { outline: 2px solid var(--lilac); outline-offset: -6px; }

.cta { position: absolute; left: 0; right: 0; bottom: clamp(18px, 6cqh, 56px); /* card: vh -> cqh */ display: grid; place-items: center; pointer-events: none; }
.cta > * { pointer-events: auto; }
/* soft light behind the glass, so there is something to see through it */
.cta::before {
  content: ""; position: absolute; width: 17em; height: 5em; border-radius: 999px; filter: blur(26px);
  background: radial-gradient(closest-side, rgba(176, 124, 246, .55), rgba(138, 43, 226, .2) 60%, transparent);
}

/* ---------- the glass button from my brand system ---------- */
.g {
  --near: 0; --c: 0; --mx: 50%; --my: 0%; --fast: 120ms; --base: 240ms; --slow: 520ms; --out: cubic-bezier(.16, 1, .3, 1);
  position: relative; isolation: isolate; overflow: hidden; border: 0; cursor: pointer; text-decoration: none;
  color: var(--bone); font: 600 17px/1 var(--t); letter-spacing: .005em;
  border-radius: 999px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; user-select: none; -webkit-user-select: none;
  display: inline-grid; place-items: center; height: 3.7em; min-width: 11.5em; padding: 0 2em; background: rgba(246, 246, 244, .035);
  box-shadow: 0 16px 30px -14px rgba(0, 0, 0, .8), 0 0 calc(var(--near) * 56px) rgba(138, 43, 226, calc(var(--near) * .45)), inset 0 0 calc(var(--near) * 22px) rgba(138, 43, 226, calc(var(--near) * .28));
  transition: transform var(--slow) var(--out), --near var(--base) var(--out), --c 240ms var(--out);
}
.g.main { background: linear-gradient(135deg, rgba(176, 124, 246, .34), rgba(138, 43, 226, .30) 50%, rgba(98, 40, 176, .36)); }
.g::before {
  content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.5px; z-index: 1; pointer-events: none;
  background: conic-gradient(from var(--a), rgba(255, 255, 255, .95), rgba(255, 255, 255, .14) 20%, rgba(255, 255, 255, .55) 50%, rgba(255, 255, 255, .1) 72%, rgba(255, 255, 255, .95));
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.g .lens, .g .core, .g .light, .g .spec { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
.g .lens {
  z-index: -5; box-shadow: inset 0 1.5px 2px rgba(255, 255, 255, .5), inset 0 -2px 4px rgba(18, 6, 40, .5), inset 0 0 9px rgba(255, 255, 255, .1);
  -webkit-backdrop-filter: blur(2px) saturate(170%) brightness(1.2); backdrop-filter: blur(2px) saturate(170%) brightness(1.2);
}
.g .core {
  z-index: -4; -webkit-backdrop-filter: blur(7px) brightness(.88); backdrop-filter: blur(7px) brightness(.88);
  -webkit-mask-image: linear-gradient(90deg, transparent .81em, #000 1.5em, #000 calc(100% - 1.5em), transparent calc(100% - .81em)), linear-gradient(180deg, transparent .56em, #000 1.06em, #000 calc(100% - 1.06em), transparent calc(100% - .56em)); -webkit-mask-composite: source-in;
  mask-image: linear-gradient(90deg, transparent .81em, #000 1.5em, #000 calc(100% - 1.5em), transparent calc(100% - .81em)), linear-gradient(180deg, transparent .56em, #000 1.06em, #000 calc(100% - 1.06em), transparent calc(100% - .56em)); mask-composite: intersect;
}
.g .light { z-index: -2; background: radial-gradient(calc(var(--c) * 21em) circle at var(--px, 50%) var(--py, 50%), rgba(240, 232, 255, .92), rgba(176, 120, 246, .78) 32%, rgba(138, 43, 226, 0) 100%); }
.g .spec { z-index: -1; background: radial-gradient(7em 4.5em at var(--mx) var(--my), rgba(255, 255, 255, calc(.10 + var(--near) * .34)), transparent 70%), linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, .10) 45%, transparent 58%); }
.g:active { transform: scale(.975); transition-duration: var(--fast); }
.g .lab { position: relative; }
.g:focus-visible { outline: 2px solid currentColor; outline-offset: 5px; }

/* the credit link, as on my other pens */
.foot { position: relative; z-index: 1; display: flex; justify-content: center; padding: 0 16px 8px; }
.credit {
  display: inline-flex; align-items: center; gap: 7px; min-height: 44px;
  color: var(--muted); font-weight: 500; font-size: 16px;
  text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 4px;
}
.credit:hover, .credit:focus-visible { color: var(--bone); text-decoration-color: var(--lilac); }
.credit:focus-visible { outline: 2px solid var(--lilac); outline-offset: 4px; }
.credit .bling { width: 12px; height: 12px; fill: var(--lilac); margin-top: -8px; }

.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

@media (prefers-reduced-motion: reduce) { .g { transition: none; } }

/* card (v8): flat white playback controls along the bottom, shown by a tap / click on the card */
.ctl {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 560px) minmax(0, 1fr); align-items: center; gap: 16px;
  padding: 56px clamp(16px, 4cqw, 32px) clamp(18px, 6cqh, 44px);
  background: linear-gradient(to top, rgba(0, 0, 0, .55), rgba(0, 0, 0, .25) 55%, transparent);
  opacity: 0; visibility: hidden; transform: translateY(8px); pointer-events: none;
  transition: opacity .25s ease, transform .25s ease, visibility 0s linear .25s;
}
.ctl.show { opacity: 1; visibility: visible; transform: none; pointer-events: auto; transition: opacity .25s ease, transform .25s ease, visibility 0s; }
.ctl .btns { display: flex; align-items: center; justify-content: center; gap: 28px; }
/* v9: shuffle (far left) and repeat (far right): smaller, grey when off, green with a dot when on */
.ctl .sh, .ctl .rp { position: relative; width: 40px; height: 40px; border-radius: 50%; color: rgba(255, 255, 255, .7); }
.ctl .sh svg, .ctl .rp svg { width: 20px; height: 20px; }
.ctl .sh:hover, .ctl .rp:hover { color: #fff; }
.ctl .sh.on, .ctl .rp.on { color: #1ed760; }
.ctl .sh.on::after, .ctl .rp.on::after { content: ""; position: absolute; left: 50%; bottom: 2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: #1ed760; }
@container (max-width: 420px) { .ctl .btns { gap: 18px; } }
/* now-playing row (Spotify style): cover, white title, grey artist, green Lossless */
.np { display: flex; align-items: center; gap: 14px; min-width: 0; max-width: 100%; justify-self: start; }
.np .art { flex: none; width: 56px; height: 56px; border-radius: 4px; overflow: hidden; background: rgba(255, 255, 255, .12) center / 24px no-repeat;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23bbb' d='M12 3v10.55A4 4 0 1 0 14 17V7h4V3z'/%3E%3C/svg%3E");
  box-shadow: 0 4px 14px rgba(0, 0, 0, .45); }
.np .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.np .tx { min-width: 0; line-height: 1.25; }
.np .ti { color: #fff; font: 600 17px/1.25 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.np .ar { color: #b3b3b3; font: 500 14px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.np .ar:empty { display: none; }
/* v10: long title / artist lines scroll (Spotify style) instead of running under the buttons; _fitMq sets
   a Web Animation on the inner span (none with reduced motion, then the line ends with …). */
.np .mq { text-overflow: clip; -webkit-mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 14px), transparent);
  mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 14px), transparent); }
.np .mq > span { display: inline-block; will-change: transform; }
.np .q { color: #b3b3b3; font: 500 14px/1.3 var(--t); }
.np .q.ll { color: #1ed760; }
@container (max-width: 520px) {
  .ctl { grid-template-columns: 1fr; gap: 14px; }
  .np { justify-self: center; max-width: 100%; }
  /* v9: phone: the right-hand buttons become a row under the progress bar; no volume (phones use their buttons) */
  .ext { justify-self: stretch; justify-content: space-around; }
  .ext .vol { display: none !important; }
}
.ctl button {
  display: grid; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; transition: transform .12s ease, opacity .15s ease, background-color .15s ease;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, .45));
}
.ctl button svg { display: block; fill: currentColor; }
.ctl .pv, .ctl .nx { width: 44px; height: 44px; border-radius: 50%; opacity: .85; }
.ctl .pv svg, .ctl .nx svg { width: 26px; height: 26px; }
.ctl .pp { width: 60px; height: 60px; border-radius: 50%; background: #fff; color: #000; }
.ctl .pp svg { width: 26px; height: 26px; }
.ctl .pp .ic-pause { display: none; }
.ctl .pp.on .ic-play { display: none; }
.ctl .pp.on .ic-pause { display: block; }
.ctl .pv:hover, .ctl .nx:hover { opacity: 1; }
.ctl .pp:hover { transform: scale(1.06); }
.ctl button:active { transform: scale(.94); }
.ctl button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.ctl button[disabled] { opacity: .35; cursor: default; transform: none; }
@media (prefers-reduced-motion: reduce) { .ctl, .ctl.show, .ctl button { transition: none; } }

/* ---------- v9: progress bar, right-hand buttons, full screen, queue panel, lyrics view ---------- */
.mid { display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; width: 100%; }
.prog { display: flex; align-items: center; gap: 10px; width: 100%; }
.prog .tc { flex: none; min-width: 38px; color: #b3b3b3; font: 500 12px/1 var(--t); font-variant-numeric: tabular-nums; text-align: center; }
/* thin Spotify-style bars: white fill, green while hovered / dragged, a knob on hover */
.bar { position: relative; flex: 1; height: 18px; cursor: pointer; touch-action: none; outline: none; --f: 0; }
.bar::before, .bar .fill { content: ""; position: absolute; left: 0; top: 50%; height: 4px; margin-top: -2px; border-radius: 2px; }
.bar::before { right: 0; background: rgba(255, 255, 255, .3); }
.bar .fill { width: calc(var(--f) * 100%); background: #fff; }
.bar .knob { position: absolute; top: 50%; left: calc(var(--f) * 100%); width: 12px; height: 12px; margin: -6px 0 0 -6px; border-radius: 50%; background: #fff; box-shadow: 0 2px 4px rgba(0, 0, 0, .5); opacity: 0; transition: opacity .15s ease; }
.bar:hover .fill, .bar.drag .fill, .bar:focus-visible .fill { background: #1ed760; }
.bar:hover .knob, .bar.drag .knob, .bar:focus-visible .knob { opacity: 1; }
/* v11.8: the time bubble while dragging a progress bar (stays inside the bar's ends) */
.bar .bub {
  position: absolute; bottom: calc(50% + 14px); left: clamp(22px, calc(var(--f) * 100%), calc(100% - 22px)); z-index: 2; transform: translateX(-50%) scale(.9);
  padding: 5px 9px; border-radius: 6px; background: #fff; color: #121212; font: 700 14px/1 var(--t); font-variant-numeric: tabular-nums; white-space: nowrap;
  box-shadow: 0 4px 14px rgba(0, 0, 0, .45); opacity: 0; pointer-events: none; transition: opacity .12s ease, transform .12s ease;
}
.bar.drag .bub { opacity: 1; transform: translateX(-50%); }
.dk .bar .bub { background: #f2efe8; }
@media (hover: none) { .prog .bar .knob { opacity: 1; } }
.prog.off .bar { pointer-events: none; opacity: .45; }
.prog.off .bar .knob { opacity: 0; }
.ext { justify-self: end; display: flex; align-items: center; gap: 4px; min-width: 0; }
.ctl .ext button { position: relative; width: 40px; height: 40px; border-radius: 50%; color: rgba(255, 255, 255, .78); filter: drop-shadow(0 1px 3px rgba(0, 0, 0, .45)); }
.ctl .ext button svg { width: 20px; height: 20px; }
.ctl .ext button:hover { color: #fff; }
/* on: green, with a dot under it (Spotify) */
.ctl .ext button.on { color: #1ed760; }
.ctl .ext button.on::after { content: ""; position: absolute; left: 50%; bottom: 3px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: #1ed760; }
.vol { display: flex; align-items: center; gap: 2px; }
.vol .vbar { flex: none; width: 96px; }
@container (max-width: 760px) { .vol .vbar { width: 64px; } }
/* short cards (a phone held sideways): a slimmer control bar, so the queue and lyrics keep room */
@container (max-height: 480px) {
  .ctl { padding-top: 30px; padding-bottom: 10px; row-gap: 6px; }
  .mid { gap: 4px; }
  .np .art { width: 44px; height: 44px; }
  .ctl .pp { width: 46px; height: 46px; }
  .ctl .pv, .ctl .nx { width: 38px; height: 38px; }
  .ctl .btns { gap: 20px; }
}

/* full screen: the browser's own (the card is the whole screen), or page full screen on iPhone (see _pagFs) */
:host(:fullscreen) ha-card { height: 100vh !important; border-radius: 0; }
:host([fs="page"]) { --c3d-safe-top: env(safe-area-inset-top, 0px); }
/* v11.1: iPhone full screen pins the card over the whole screen, so no bar of Home Assistant's colour shows above it */
:host([pagefs]) { position: fixed !important; inset: 0; z-index: 8; }
:host([pagefs]) ha-card { height: 100% !important; border-radius: 0; }
:host([fs]:not([ctl])) ha-card, :host([fs]:not([ctl])) #tape { cursor: none; }

/* one-line lyric: only in the cassette view */
:host(:not([view="cassette"])) .lyr { visibility: hidden; }

/* queue panel: on the right on wide cards (the cassette slides left), a sheet from the bottom on phones */
.qp {
  position: absolute; z-index: 5; top: calc(12px + var(--c3d-safe-top, 0px)); right: 12px; bottom: max(12px, calc(var(--c3d-ctl-h, 160px) - 40px));
  width: var(--c3d-qw, 340px); display: flex; flex-direction: column; overflow: hidden;
  background: rgba(18, 18, 18, .78); -webkit-backdrop-filter: blur(22px) saturate(1.3); backdrop-filter: blur(22px) saturate(1.3);
  border-radius: 12px; box-shadow: 0 12px 40px rgba(0, 0, 0, .45); color: #fff; font-family: var(--t);
  transform: translateX(calc(100% + 24px)); opacity: 0; visibility: hidden; pointer-events: none;
  transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .25s ease, visibility 0s linear .35s;
}
:host([view="queue"]) .qp.qu, :host([view="connect"]) .qp.cp { transform: none; opacity: 1; visibility: visible; pointer-events: auto; transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .25s ease, visibility 0s; }
.qh { flex: none; position: relative; display: flex; align-items: center; gap: 8px; padding: 14px 10px 6px 20px; }
.qh .grip { display: none; }
.tabs { display: flex; gap: 22px; flex: 1; min-width: 0; }
.tab { position: relative; padding: 8px 0 10px; border: 0; background: none; color: #b3b3b3; font: 600 16px/1.2 var(--t); cursor: pointer; white-space: nowrap; }
.tab:hover { color: #fff; }
.tab.on { color: #fff; }
.tab.on::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 3px; border-radius: 2px; background: #1ed760; }
.tab:focus-visible, .qx:focus-visible, .ql .row:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.qx { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 50%; background: none; color: #b3b3b3; cursor: pointer; }
.qx svg { width: 22px; height: 22px; fill: currentColor; }
.qx:hover { color: #fff; background: rgba(255, 255, 255, .08); }
.ql { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 8px 16px; scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .25) transparent; }
.ql h3 { margin: 18px 12px 8px; font: 700 17px/1.25 var(--t); color: #fff; }
.ql .msg { margin: 18px 12px; color: #b3b3b3; font: 500 14px/1.4 var(--t); }
.ql .row { display: flex; align-items: center; gap: 12px; padding: 7px 12px; border-radius: 6px; outline: none; }
.ql .row[data-kind] { cursor: pointer; }
.ql .row[data-kind]:hover { background: rgba(255, 255, 255, .08); }
.ql .row .art { flex: none; width: 48px; height: 48px; border-radius: 4px; overflow: hidden; background: rgba(255, 255, 255, .1) center / 22px no-repeat;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23999' d='M12 3v10.55A4 4 0 1 0 14 17V7h4V3z'/%3E%3C/svg%3E"); }
.ql .row .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ql .row .tx { min-width: 0; }
.ql .row .ti { color: #fff; font: 500 16px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ql .row .ar { color: #b3b3b3; font: 500 14px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ql .row.cur .ti { color: #1ed760; }
.ql .row.gone { opacity: .45; }
.qdim { display: none; }
:host([narrow]) .qp {
  left: 12px; right: 12px; top: auto; bottom: 12px; width: auto; height: min(78%, 720px); border-radius: 28px;
  background: rgba(46, 40, 52, .72); border: 1px solid rgba(255, 255, 255, .1);
  transform: translateY(calc(100% + 24px));
}
:host([narrow][view="queue"]) .qp.qu, :host([narrow][view="connect"]) .qp.cp { transform: translateY(var(--drag, 0px)); }
.qp.drag { transition: none !important; }
:host([narrow]) .qh { padding: 22px 10px 4px 22px; touch-action: none; }
:host([narrow]) .qh .grip { display: block; position: absolute; top: 9px; left: 50%; width: 40px; height: 5px; margin-left: -20px; border-radius: 3px; background: rgba(255, 255, 255, .35); }
:host([narrow]) .qdim { display: block; position: absolute; inset: 0; z-index: 4; background: rgba(0, 0, 0, .35); opacity: 0; visibility: hidden; transition: opacity .3s ease, visibility 0s linear .3s; }
:host([narrow][view="queue"]) .qdim, :host([narrow][view="connect"]) .qdim { opacity: 1; visibility: visible; transition: opacity .3s ease, visibility 0s; }

/* lyrics view: every line, the current one white, sung ones light grey, upcoming ones grey.
   Wide cards: lyrics on the right, the cassette small on the left. Phones: lyrics instead of the cassette. */
.lyv {
  position: absolute; z-index: 2; top: 0; bottom: 0; right: 0; left: 38%;
  opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .3s ease, visibility 0s linear .3s;
}
:host([view="lyrics"]) .lyv { opacity: 1; visibility: visible; pointer-events: auto; transition: opacity .3s ease, visibility 0s; }
:host([narrow]) .lyv { left: 0; }
.lyv .sc {
  position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none;
  padding: calc(clamp(24px, 9cqh, 96px) + var(--c3d-safe-top, 0px)) clamp(20px, 5cqw, 64px) calc(var(--c3d-ctl-h, 160px) + 40px) clamp(12px, 2cqw, 32px);
  /* fades in at the top and out just above the controls (--c3d-ctl-h), so lines never run under the buttons */
  --fade: linear-gradient(transparent, #000 9%, #000 calc(100% - var(--c3d-ctl-h, 160px) - 56px), transparent calc(100% - var(--c3d-ctl-h, 160px) + 8px));
  -webkit-mask-image: var(--fade); mask-image: var(--fade);
}
.lyv .sc::-webkit-scrollbar { display: none; }
.lyv .lines { position: relative; max-width: 860px; }
.lyv .ln {
  margin: 0 0 .5em; color: rgba(255, 255, 255, .38); font: 600 clamp(24px, 3.1cqw, 40px)/1.3 var(--t); letter-spacing: -.01em;
  text-shadow: 0 2px 12px rgba(0, 0, 0, .25); transition: color .3s ease; text-wrap: pretty;
}
.lyv .ln.past { color: rgba(255, 255, 255, .62); }
.lyv .ln.cur { color: #fff; }
.lyv .ln[data-t] { cursor: pointer; }
.lyv .ln[data-t]:hover { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 5px; }
.lyv.plain .ln { color: rgba(255, 255, 255, .85); }
.lyv .note { margin: 0 0 1em; color: #b3b3b3; font: 600 18px/1.4 var(--t); }
:host([narrow]) .lyv .ln { font-size: 26px; }
:host([narrow]) .lyv .sc { padding-left: 24px; padding-right: 24px; }
/* Connect panel (v9): the device playing now in a rounded box (green), then the devices to switch to */
.cp .ttl { flex: 1; margin: 6px 0; font: 700 20px/1.2 var(--t); color: #fff; }
.cp .now { margin: 10px 4px 6px; padding: 6px 4px; border-radius: 10px; background: rgba(255, 255, 255, .07); }
.cp .row.dev { gap: 16px; padding: 10px 12px; }
.cp .row.dev .ic { flex: none; width: 32px; height: 32px; display: grid; place-items: center; color: #fff; }
.cp .row.dev .ic svg { width: 28px; height: 28px; fill: currentColor; }
.cp .row.dev.cur .ic, .cp .row.dev.cur .ti { color: #1ed760; }
.cp .row.dev .ti { font-size: 17px; }
.cp .row.dev[data-target] { cursor: pointer; }
.cp .row.dev[data-target]:hover { background: rgba(255, 255, 255, .08); }
.cp .row.dev[data-target]:focus-visible, .cp .qx:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.cp .msg.note { color: #fff; }
.cp .msg.tip { margin-top: 26px; font-size: 13px; }
/* the Connect button is green while music plays on a speaker; the row under the title says where */
.ctl .ext button.cb.away { color: #1ed760; }
.np .dev { color: #1ed760; font: 500 13px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@media (prefers-reduced-motion: reduce) { .qp, .qdim, .lyv, .lyv .ln { transition: none !important; } }

/* card (v8): one line of synced lyrics in a fixed place above the controls (Spotify style, Geist SemiBold).
   Lines scroll: the old one flies up and fades out, the new one rises in from below. */
.lyr {
  position: absolute; left: clamp(16px, 6cqw, 48px); right: clamp(16px, 6cqw, 48px); bottom: var(--c3d-lyr-bottom, clamp(20px, 7cqh, 64px));
  z-index: 4; height: 2.4em; font: 600 clamp(20px, 3.8cqw, 34px)/1.2 var(--t); pointer-events: none; overflow: hidden;
  -webkit-mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent); mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent);
}
.lyr .ln {
  position: absolute; left: 0; right: 0; top: 50%; margin: 0 auto; max-width: 900px; text-align: center; color: #fff;
  letter-spacing: -.01em; text-shadow: 0 2px 12px rgba(0, 0, 0, .45); text-wrap: balance;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  transform: translateY(-50%); opacity: 1;
  transition: transform .45s cubic-bezier(.2, .8, .2, 1), opacity .45s ease;
}
.lyr .ln.in { transform: translateY(40%); opacity: 0; transition: none; }
/* v10: hover captions for the buttons (desktop, Spotify style); placed by _tipShow */
.tip { position: absolute; left: 0; top: 0; z-index: 30; pointer-events: none; padding: 8px 10px; border-radius: 4px; background: #282828; color: #fff;
  font: 600 14px/1 var(--t); white-space: nowrap; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); opacity: 0; transform: translateY(3px); transition: opacity .12s ease, transform .12s ease; }
.tip.on { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .tip { transition: none; transform: none; } }
.lyr .ln.out { transform: translateY(-140%); opacity: 0; }
@media (prefers-reduced-motion: reduce) { .lyr .ln, .lyr .ln.out { transition: opacity .2s ease; transform: translateY(-50%); } }

/* ---------- v11: phone layout (narrow card held upright), Spotify style ----------
   Top bar (chevron, "Now playing from …", ⋯ menu), the cassette, the song row (cover, title, artist, Playing on …),
   the progress bar with times under it, big controls, and a row of buttons at the bottom. The controls stay up
   (they fade only in full screen). Queue: a sheet from the top with a Now playing card and the songs as little
   cassettes. Connect: a sheet from the bottom with the volume. Lyrics: the cassette small at the top. */
.top, .fsx, .qtop, .qmini, .cfoot, .cic { display: none; }
.menu[hidden] { display: none !important; }
:host([phone]) .top {
  display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; align-items: center; position: absolute; z-index: 3; left: 0; right: 0; top: 0;
  padding: calc(8px + var(--c3d-safe-top, 0px)) 10px 4px; color: #fff; pointer-events: none;
}
:host([phone][fs]) .top { display: none; }
.top button, .fsx, .qtop button { pointer-events: auto; display: grid; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.top button { width: 48px; height: 48px; border-radius: 50%; }
.top button svg { width: 28px; height: 28px; fill: currentColor; }
.top .more svg { width: 26px; height: 26px; }
.top .tt { min-width: 0; text-align: center; }
.top .t1, .top .t2 { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: uppercase; letter-spacing: .06em; }
.top .t1 { color: rgba(255, 255, 255, .7); font: 500 13px/1.45 var(--t); }
.top .t2 { color: #fff; font: 700 14px/1.45 var(--t); }
.top.one .tt { display: flex; justify-content: center; gap: .5em; }
.top.one .t1 { flex: none; } .top.one .t1::after { content: " ·"; }
.top.one .t2 { min-width: 0; }
.menu {
  position: absolute; z-index: 12; top: calc(58px + var(--c3d-safe-top, 0px)); right: 14px; min-width: 200px; padding: 6px; border-radius: 12px;
  background: rgba(40, 40, 40, .96); box-shadow: 0 12px 32px rgba(0, 0, 0, .5); display: flex; flex-direction: column;
}
.menu button { padding: 12px 14px; border: 0; border-radius: 8px; background: none; color: #fff; font: 500 16px/1.2 var(--t); text-align: left; cursor: pointer; }
.menu button:hover, .menu button:focus-visible { background: rgba(255, 255, 255, .1); outline: none; }
:host([phone]) .lyr { display: none; }
/* the controls: a column at the bottom (song row, progress, buttons, bottom row), no gradient */
:host([phone]) .ctl {
  display: flex; flex-direction: column; align-items: stretch; gap: 0; background: none; transform: none;
  padding: 0 22px calc(10px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px));
}
:host([phone]) .np { order: 1; justify-self: auto; width: 100%; gap: 16px; margin-bottom: 18px; }
:host([phone]) .np .art { width: 84px; height: 84px; border-radius: 6px; }
:host([phone]) .np .ti { font: 700 25px/1.25 var(--t); }
:host([phone]) .np .ar { font: 500 19px/1.35 var(--t); }
:host([phone]) .np .q { display: none; }
:host([phone]) .np .dev { display: flex; align-items: center; gap: 6px; margin-top: 3px; font: 600 16px/1.35 var(--t); }
:host([phone]) .np .dev[hidden] { display: none; }
:host([phone]) .np .dev::before { content: ""; flex: none; width: 15px; height: 17px; background: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat; }
:host([phone]) .mid { order: 2; flex-direction: column-reverse; gap: 16px; width: 100%; }
:host([phone]) .prog { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "bar bar" "cur tot"; row-gap: 2px; }
:host([phone]) .prog .bar { grid-area: bar; height: 24px; }
:host([phone]) .prog .cur { grid-area: cur; text-align: left; }
:host([phone]) .prog .tot { grid-area: tot; text-align: right; }
:host([phone]) .prog .tc { min-width: 0; font-size: 15px; color: rgba(255, 255, 255, .7); }
:host([phone]) .bar::before, :host([phone]) .bar .fill { height: 5px; margin-top: -2.5px; border-radius: 3px; }
:host([phone]) .bar .fill { background: #fff; }
:host([phone]) .bar .knob { width: 18px; height: 18px; margin: -9px 0 0 -9px; opacity: 1; }
:host([phone]) .btns { width: 100%; justify-content: space-between; gap: 0; margin-bottom: 6px; }
:host([phone]) .ctl .pp { width: 86px; height: 86px; }
:host([phone]) .ctl .pp svg { width: 36px; height: 36px; }
:host([phone]) .ctl .pv, :host([phone]) .ctl .nx { width: 56px; height: 56px; opacity: 1; }
:host([phone]) .ctl .pv svg, :host([phone]) .ctl .nx svg { width: 38px; height: 38px; }
:host([phone]) .ctl .sh, :host([phone]) .ctl .rp { width: 48px; height: 48px; margin: 0 -6px; color: rgba(255, 255, 255, .85); }
:host([phone]) .ctl .sh svg, :host([phone]) .ctl .rp svg { width: 30px; height: 30px; }
:host([phone]) .ext { order: 3; justify-self: auto; justify-content: space-between; width: 100%; margin-top: 18px; padding: 0 4px; }
:host([phone]) .ctl .ext button { width: 52px; height: 52px; color: rgba(255, 255, 255, .85); }
:host([phone]) .ctl .ext button svg { width: 30px; height: 30px; }
:host([phone]) .ctl .ext button.on::after { display: none; }
:host([phone]) .ctl .ext button.on, :host([phone]) .ctl .ext button.cb.away { color: #1ed760; }
/* full screen on the phone: no top bar or bottom row, a small exit button, a bigger song title, a glassy play button */
:host([phone][fs]) .fsx {
  display: grid; position: absolute; z-index: 3; top: calc(16px + var(--c3d-safe-top, 0px)); right: 18px; width: 54px; height: 54px; border-radius: 14px;
  background: rgba(255, 255, 255, .1); border: 1px solid rgba(255, 255, 255, .14); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  transition: opacity .25s ease, visibility 0s;
}
:host([phone][fs]:not([ctl])) .fsx { opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s; }
.fsx svg { width: 26px; height: 26px; fill: #fff; }
:host([phone][fs]) .ext { display: none; }
:host([phone][fs]) .ctl { padding-bottom: calc(44px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); }
:host([phone][fs]) .np .art { display: none; }
:host([phone][fs]) .np .ti { font-size: 30px; }
:host([phone][fs]) .np .ar { font-size: 22px; margin-top: 4px; }
:host([phone][fs]) .np .dev { width: max-content; max-width: 100%; margin-top: 10px; padding: 5px 10px; border-radius: 8px; background: rgba(30, 215, 96, .13); }
:host([phone][fs]) .ctl .pp { background: rgba(255, 255, 255, .13); color: #fff; border: 1px solid rgba(255, 255, 255, .22); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }
/* sheets on the phone: the bottom buttons stay usable (the controls sit above the sheets; the song row and the
   progress / play buttons hide while a sheet is open) */
:host([phone][view="queue"]) .ctl, :host([phone][view="connect"]) .ctl { z-index: 6; }
/* v11.7b: only the bottom buttons take taps there; the rest of the (empty) controls box lets them through to the sheet
   (the queue's mini player sits under it) */
:host([phone][view="queue"]) .ctl.show, :host([phone][view="connect"]) .ctl.show { pointer-events: none; }
:host([phone][view="queue"]) .ctl .ext, :host([phone][view="connect"]) .ctl .ext { pointer-events: auto; }
:host([phone][view="queue"]) .np, :host([phone][view="queue"]) .mid, :host([phone][view="connect"]) .np, :host([phone][view="connect"]) .mid { visibility: hidden; }
:host([phone]) .qdim { bottom: var(--c3d-nav-h, 0px); }
:host([phone]) .qp { left: 0; right: 0; border-radius: 24px 24px 0 0; border: 0; border-top: 1px solid rgba(255, 255, 255, .1); }
:host([phone]) .qp.qu { top: calc(8px + var(--c3d-safe-top, 0px)); bottom: var(--c3d-nav-h, 0px); height: auto; background: rgba(22, 22, 22, .96); }
:host([phone]) .qp.cp { bottom: var(--c3d-nav-h, 0px); height: min(68%, calc(100% - var(--c3d-nav-h, 0px) - 40px)); background: rgba(30, 30, 30, .96); }
:host([phone]) .qu .tabs, :host([phone]) .qu .qx { display: none; }
:host([phone]) .qu .qh { padding: 20px 10px 12px; border-bottom: 1px solid rgba(255, 255, 255, .1); }
:host([phone]) .qtop { display: grid; grid-template-columns: 72px minmax(0, 1fr) 72px; align-items: center; flex: 1; }
.qtop .qdn { width: 48px; height: 48px; }
.qtop .qdn svg { width: 28px; height: 28px; fill: #fff; }
.qtop .qtt { text-align: center; min-width: 0; }
.qtop .qt1 { display: block; color: #fff; font: 700 16px/1.4 var(--t); text-transform: uppercase; letter-spacing: .08em; }
.qtop .qt2 { display: block; color: rgba(255, 255, 255, .65); font: 500 14px/1.4 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qtop .qclr { justify-self: end; padding: 8px 6px; color: rgba(255, 255, 255, .78); font: 600 15px/1.2 var(--t); }
.qtop .qclr[hidden] { display: none; }
/* queue songs as little cassettes: the cover is the label */
:host([phone]) .ql .row .art, .npc .art {
  position: relative; width: 66px; height: 42px; border-radius: 5px; overflow: hidden; border: 1px solid rgba(255, 255, 255, .28);
  /* v11.6: 50% 14.706% = the cover's 7% / 10% (background % positions count from the box minus the label) */
  background: linear-gradient(#e9e1c9, #e9e1c9) 50% 14.706% / 86% 32% no-repeat, linear-gradient(160deg, #3b3b3b, #121212);
}
:host([phone]) .ql .row .art img, .npc .art img { position: absolute; left: 7%; top: 10%; width: 86%; height: 32%; object-fit: cover; border-radius: 2px; }
:host([phone]) .ql .row .art::before, :host([phone]) .ql .row .art::after, .npc .art::before, .npc .art::after {
  content: ""; position: absolute; top: 48%; width: 26%; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, rgba(15, 15, 15, .95) 0 28%, #e6e6e6 31% 58%, rgba(0, 0, 0, .35) 61% 100%);
}
:host([phone]) .ql .row .art::before, .npc .art::before { left: 14%; }
:host([phone]) .ql .row .art::after, .npc .art::after { right: 14%; }
:host([phone]) .ql { padding: 4px 0 12px; }
:host([phone]) .ql .row { gap: 16px; padding: 9px 20px; border-radius: 0; }
:host([phone]) .ql .row:first-of-type { background: rgba(255, 255, 255, .06); }
:host([phone]) .ql .row .tx { flex: 1; }
:host([phone]) .ql .row .ti { font-size: 18px; }
:host([phone]) .ql .row .ar { font-size: 15px; }
.ql .row .du { flex: none; color: rgba(255, 255, 255, .65); font: 500 15px/1 var(--t); font-variant-numeric: tabular-nums; }
.npc { display: flex; align-items: center; gap: 18px; margin: 16px 16px 6px; padding: 16px; border-radius: 18px; border: 1px solid rgba(255, 255, 255, .16); background: rgba(255, 255, 255, .05); }
.npc .art { flex: none; width: 140px; height: 90px; border-radius: 8px; }
.npc .tx { min-width: 0; }
.npc .k { color: rgba(255, 255, 255, .65); font: 600 13px/1.4 var(--t); text-transform: uppercase; letter-spacing: .06em; }
.npc .ti { color: #fff; font: 700 24px/1.25 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.npc .ar { color: rgba(255, 255, 255, .7); font: 500 18px/1.35 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.npc .st { display: flex; align-items: center; gap: 6px; margin-top: 12px; color: rgba(255, 255, 255, .65); font: 500 15px/1.3 var(--t); }
.npc .st.on { color: #1ed760; }
.npc .st { flex-wrap: wrap; }
.npc .st .tm { flex-basis: 100%; margin-top: 2px; color: rgba(255, 255, 255, .65); font-variant-numeric: tabular-nums; } /* v11.7b: the time on its own line */
.npc .st .tm:empty { display: none; }
.nxh { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 20px 20px 8px; }
.nxh h3 { margin: 0; color: #fff; font: 700 16px/1.3 var(--t); text-transform: uppercase; letter-spacing: .04em; }
.nxh h3 span { color: rgba(255, 255, 255, .6); font-weight: 500; text-transform: none; letter-spacing: 0; }
.nxs { display: flex; align-items: center; gap: 8px; padding: 6px 2px; border: 0; background: none; color: rgba(255, 255, 255, .75); font: 500 16px/1 var(--t); cursor: pointer; }
.nxs svg { width: 20px; height: 20px; fill: currentColor; }
.nxs.on { color: #1ed760; }
/* little live bars (Playing): move while the music plays */
.eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
.eq i { width: 2.5px; height: 40%; border-radius: 1px; background: currentColor; }
.eq.on i { animation: c3d-eq .9s ease-in-out infinite alternate; }
.eq i:nth-child(2) { animation-delay: -.3s; } .eq i:nth-child(3) { animation-delay: -.6s; } .eq i:nth-child(4) { animation-delay: -.15s; }
@keyframes c3d-eq { from { height: 25%; } to { height: 100%; } }
@media (prefers-reduced-motion: reduce) { .eq.on i { animation: none; height: 70%; } }
/* the queue sheet's mini player */
:host([phone]) .qmini { display: grid; grid-template-columns: 60px minmax(0, 1fr) auto auto auto; align-items: center; gap: 14px; position: relative; flex: none;
  padding: 12px 18px 16px; border-top: 1px solid rgba(255, 255, 255, .1); background: rgba(18, 18, 18, .98); }
.qmini .art { width: 60px; height: 60px; border-radius: 4px; overflow: hidden; background: rgba(255, 255, 255, .1); }
.qmini .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.qmini .ti { color: #fff; font: 600 17px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* v11.15: one scrolling line, like the song row (_setMq / _fitMq) */
.qmini .mq { text-overflow: clip; -webkit-mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 14px), transparent);
  mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 14px), transparent); }
.qmini .mq > span { display: inline-block; will-change: transform; }
.qmini .mpv, .qmini .mnx { width: 36px; }
:host([phone]) .qmini { column-gap: 8px; }
:host([phone]) .qmini .tx { margin-left: 4px; }
.qmini .ar { color: rgba(255, 255, 255, .65); font: 500 15px/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qmini button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; color: #fff; cursor: pointer; }
.qmini button svg { width: 26px; height: 26px; fill: currentColor; }
.qmini .mpp { background: #fff; color: #000; width: 42px; height: 42px; }
.qmini .mpp svg { width: 20px; height: 20px; }
.qmini .mpp .ic-pause { display: none; } .qmini .mpp.on .ic-play { display: none; } .qmini .mpp.on .ic-pause { display: block; }
.qmini button[disabled] { opacity: .35; }
.qmini .mbar { position: absolute; left: 92px; right: 18px; bottom: 8px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, .25); --f: 0; }
.qmini .mbar i { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--f) * 100%); border-radius: 2px; background: #fff; }
/* Connect sheet on the phone */
:host([phone]) .cp .qh { padding: 24px 14px 6px 22px; }
:host([phone]) .cp .cic { display: grid; place-items: center; width: 34px; height: 34px; color: #fff; }
:host([phone]) .cp .cic svg { width: 32px; height: 32px; fill: currentColor; }
:host([phone]) .cp .ttl { font-size: 26px; }
:host([phone]) .cp .qx { width: 48px; height: 48px; background: rgba(255, 255, 255, .1); color: #fff; }
:host([phone]) .cp .ql h4 { margin: 20px 22px 10px; color: rgba(255, 255, 255, .6); font: 600 14px/1.3 var(--t); text-transform: uppercase; letter-spacing: .06em; }
:host([phone]) .cp .row.dev { gap: 18px; padding: 12px 22px; }
:host([phone]) .cp .row.dev .tx { flex: 1; }
:host([phone]) .cp .row.dev .ti { font-size: 20px; }
:host([phone]) .cp .row.dev .ar { font-size: 16px; }
:host([phone]) .cp .row.dev.cur .ar { font-size: 15px; }
:host([phone]) .cp .row.dev.cur { margin: 0 12px; padding: 14px 18px; border-radius: 14px; background: rgba(30, 215, 96, .16); }
:host([phone]) .cp .row.dev.cur .ic, :host([phone]) .cp .row.dev.cur .ar, :host([phone]) .cp .row.dev.cur .end { color: #1ed760; }
:host([phone]) .cp .row.dev.cur .ti { color: #fff; }
:host([phone]) .cp .row.dev.cur .ic { width: 44px; height: 44px; border-radius: 10px; background: rgba(30, 215, 96, .18); }
.cp .row.dev .end { flex: none; display: flex; align-items: center; gap: 12px; color: rgba(255, 255, 255, .6); }
.cp .row.dev .end svg { width: 24px; height: 24px; fill: currentColor; }
.cp .row.dev .end .eq { height: 20px; }
.cp .row.dev .end .eq i { width: 3px; }
:host([phone]) .cfoot { display: flex; align-items: center; gap: 14px; flex: none; padding: 14px 22px 18px; border-top: 1px solid rgba(255, 255, 255, .1); }
.cfoot .cvs { flex: 1; min-width: 0; }
.cfoot .vol { gap: 12px; }
.cfoot .vol .vb { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; }
.cfoot .vol .vb svg { width: 26px; height: 26px; fill: currentColor; }
.cfoot .vol .vbar { flex: 1; width: auto; }
.cfoot .vol .vbar .fill { background: #1ed760; }
.cfoot .vol .vbar .knob { opacity: 1; width: 22px; height: 22px; margin: -11px 0 0 -11px; }
.cfoot .pct { flex: none; min-width: 44px; color: rgba(255, 255, 255, .75); font: 500 16px/1 var(--t); font-variant-numeric: tabular-nums; text-align: right; }
.cfoot .pct[hidden] { display: none; }
/* lyrics on the phone: the cassette small at the top, the lyrics between it and the song row */
:host([phone]) .lyv { left: 0; top: var(--c3d-lyv-top, 30%); }
:host([phone]) .lyv .sc { padding: 6px 26px calc(var(--c3d-ctl-h, 300px) + 30px);
  --fade: linear-gradient(transparent, #000 6%, #000 calc(100% - var(--c3d-ctl-h, 300px) - 70px), transparent calc(100% - var(--c3d-ctl-h, 300px) - 14px)); }
:host([phone]) .lyv .ln { font-size: 27px; line-height: 1.3; margin-bottom: .35em; }
:host([phone]) .lyv .ln.past { color: rgba(255, 255, 255, .55); }
:host([phone]) .lyv .ln.cur { color: #fff; text-shadow: 0 0 18px rgba(255, 255, 255, .25); }
:host([phone]) .lyv.synced::before { content: "Lyrics synced to song"; position: absolute; z-index: 1; top: -4px; right: 22px; color: rgba(255, 255, 255, .55); font: 500 12px/1 var(--t); }
:host([phone][view="lyrics"]) .np .art { width: 64px; height: 64px; }
:host([phone][view="lyrics"]) .np .ti { font-size: 21px; }
:host([phone][view="lyrics"]) .np .ar { font-size: 17px; }
:host([phone][view="lyrics"]) .np { margin-bottom: 12px; }
:host([phone][view="lyrics"]) .ctl .pp { width: 72px; height: 72px; }
:host([phone][view="lyrics"]) .ext { margin-top: 12px; }

/* ---------- v11.2: phone held sideways (attribute land: touch screen, card short and wide) ----------
   Top bar across, the cassette on the left half, and on the right: the song row (with Share), the progress bar,
   the buttons, and a bottom row where Lyrics shows the current line and Connect shows the device name.
   Queue, Connect and lyrics open on the right half, above the bottom row. */
.ext .pl, .np .shr { display: none; }
:host([land]) .top {
  display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; align-items: center; position: absolute; z-index: 3; left: 0; right: 0; top: 0;
  padding: calc(4px + var(--c3d-safe-top, 0px)) calc(14px + var(--c3d-padr, 0px)) 0 calc(14px + var(--c3d-padl, 0px)); color: #fff; pointer-events: none;
}
:host([land]) .top .t2 { display: flex; align-items: center; justify-content: center; gap: 8px; }
:host([land]) .top .t2::before { content: ""; flex: none; width: 13px; height: 16px; background: #1ed760;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat; }
:host([land]) .top .t2:empty::before { display: none; }
:host([land]) .top.one .t2::before { display: none; }
:host([land]) .lyr { display: none; }
:host([land]) .ctl {
  display: flex; flex-direction: column; justify-content: center; gap: 0; background: none; transform: none;
  left: 51%; right: calc(22px + var(--c3d-padr, 0px)); top: var(--c3d-top-h, 56px); bottom: 0; justify-content: safe center;
  padding: 0 0 calc(10px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px));
}
:host([land]) .np { order: 1; width: 100%; gap: 18px; margin-bottom: 16px; justify-self: auto; }
:host([land]) .np .art { width: 76px; height: 76px; border-radius: 6px; }
:host([land]) .np .tx { flex: 1; }
:host([land]) .np .ti { font: 700 24px/1.25 var(--t); }
:host([land]) .np .ar { font: 500 19px/1.3 var(--t); }
:host([land]) .np .q { display: none; }
:host([land]) .np .dev { display: flex; align-items: center; gap: 6px; margin-top: 3px; font: 600 16px/1.35 var(--t); }
:host([land]) .np .dev[hidden] { display: none; }
:host([land]) .np .dev::before { content: ""; flex: none; width: 14px; height: 16px; background: currentColor;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat; }
:host([land]) .np .shr { display: grid; place-items: center; flex: none; width: 48px; height: 48px; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; }
:host([land]) .np .shr[hidden] { display: none; }
:host([land]) .np .shr svg { width: 28px; height: 28px; fill: currentColor; }
:host([land]) .mid { order: 2; flex-direction: column-reverse; gap: 10px; width: 100%; }
:host([land]) .prog { display: grid; grid-template-columns: 1fr auto; grid-template-areas: "bar bar" "cur tot"; row-gap: 0; }
:host([land]) .prog .bar { grid-area: bar; height: 22px; }
:host([land]) .prog .cur { grid-area: cur; text-align: left; } :host([land]) .prog .tot { grid-area: tot; text-align: right; }
:host([land]) .prog .tc { min-width: 0; font-size: 14px; color: rgba(255, 255, 255, .7); }
:host([land]) .bar::before, :host([land]) .bar .fill { height: 5px; margin-top: -2.5px; border-radius: 3px; }
:host([land]) .bar .fill { background: #fff; }
:host([land]) .bar .knob { width: 16px; height: 16px; margin: -8px 0 0 -8px; opacity: 1; }
:host([land]) .btns { width: 100%; justify-content: space-between; gap: 0; }
:host([land]) .ctl .pp { width: 74px; height: 74px; }
:host([land]) .ctl .pp svg { width: 32px; height: 32px; }
:host([land]) .ctl .pv, :host([land]) .ctl .nx { width: 52px; height: 52px; opacity: 1; }
:host([land]) .ctl .pv svg, :host([land]) .ctl .nx svg { width: 34px; height: 34px; }
:host([land]) .ctl .sh, :host([land]) .ctl .rp { width: 44px; height: 44px; margin: 0 -6px; color: rgba(255, 255, 255, .85); }
:host([land]) .ctl .sh svg, :host([land]) .ctl .rp svg { width: 28px; height: 28px; }
:host([land]) .ext { order: 3; justify-self: auto; width: 100%; justify-content: space-between; gap: 6px; margin-top: 14px; }
:host([land]) .ext .vol { display: none !important; }
:host([land]) .ctl .ext button { flex: none; width: 44px; height: 48px; color: rgba(255, 255, 255, .85); }
:host([land]) .ctl .ext button svg { width: 28px; height: 28px; }
:host([land]) .ctl .ext button.on::after { display: none; }
:host([land]) .ctl .ext button.on, :host([land]) .ctl .ext button.cb.away { color: #1ed760; }
/* the two pill buttons: Lyrics with the line being sung, Connect with the device name */
:host([land]) .ctl .ext .mic, :host([land]) .ctl .ext .cb {
  width: auto; height: 52px; display: flex; align-items: center; gap: 8px; padding: 0 12px; border-radius: 14px; background: rgba(255, 255, 255, .08); filter: none;
}
:host([land]) .ctl .ext .mic { flex: 1 1 auto; min-width: 0; justify-content: flex-start; }
:host([land]) .ctl .ext .cb { flex: 0 0 auto; min-width: 0; max-width: 40%; }
:host([land]) .ctl .ext .mic { flex: 1 1 0; min-width: 96px; }
:host([land]) .ctl .ext .mic svg, :host([land]) .ctl .ext .cb svg { flex: none; width: 26px; height: 26px; }
:host([land]) .ext .pl { display: block; flex: 1; min-width: 0; text-align: left; font: 500 13px/1.25 var(--t); color: rgba(255, 255, 255, .7);
  overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
:host([land]) .ext .pl b { color: #fff; font-weight: 600; }
:host([land]) .ext .mic .pl b::after { content: " · "; color: rgba(255, 255, 255, .5); font-weight: 400; }
:host([land]) .ext .mic .plt:empty ~ b, :host([land]) .ext .mic .pl:has(.plt:empty) b::after { content: ""; }
:host([land]) .ext .cb .pl { color: inherit; font: 600 15px/1.2 var(--t); white-space: nowrap; text-overflow: ellipsis; display: block; }
:host([land]) .ctl .ext .cb.away { background: rgba(30, 215, 96, .14); }
:host([land]) .ctl .ext .mic.on { background: rgba(30, 215, 96, .14); }
/* panels and lyrics on the right half, between the top bar and the bottom row */
:host([land][view="queue"]) .np, :host([land][view="queue"]) .mid, :host([land][view="connect"]) .np, :host([land][view="connect"]) .mid,
:host([land][view="lyrics"]) .np, :host([land][view="lyrics"]) .mid { visibility: hidden; }
:host([land]) .qp { top: var(--c3d-top-h, 56px); bottom: calc(12px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); left: 51%; right: calc(22px + var(--c3d-padr, 0px)); width: auto; }
/* Queue and Connect use the whole right side (their own ✕ closes them) */
:host([land][view="queue"]) .ctl, :host([land][view="connect"]) .ctl { visibility: hidden; }
:host([land]) .cp .now { margin: 4px 4px 2px; }
:host([land]) .cp .row.dev { padding: 8px 12px; }
:host([land]) .cfoot { display: flex; align-items: center; gap: 12px; flex: none; padding: 10px 16px 12px; border-top: 1px solid rgba(255, 255, 255, .1); }
:host([land]) .lyv { left: 51%; right: calc(22px + var(--c3d-padr, 0px)); top: var(--c3d-top-h, 56px); bottom: var(--c3d-nav-h, 80px); }
:host([land]) .lyv .sc { padding: 10px 4px 40px; --fade: linear-gradient(transparent, #000 10%, #000 85%, transparent); }
:host([land]) .lyv .ln { font-size: 24px; }
:host([land]) .lyv .ln.past { color: rgba(255, 255, 255, .55); }
/* v11.3: short sideways cards (M3's menu bar and Control Strip take height): everything a size smaller */
@container (max-height: 420px) {
  :host([land]) .np { margin-bottom: 8px; gap: 14px; }
  :host([land]) .np .art { width: 58px; height: 58px; }
  :host([land]) .np .ti { font-size: 20px; }
  :host([land]) .np .ar { font-size: 16px; }
  :host([land]) .np .dev { font-size: 14px; margin-top: 1px; }
  :host([land]) .np .shr { width: 40px; height: 40px; }
  :host([land]) .mid { gap: 4px; }
  :host([land]) .prog .bar { height: 18px; }
  :host([land]) .prog .tc { font-size: 13px; }
  :host([land]) .ctl .pp { width: 56px; height: 56px; }
  :host([land]) .ctl .pp svg { width: 26px; height: 26px; }
  :host([land]) .ctl .pv, :host([land]) .ctl .nx { width: 44px; height: 44px; }
  :host([land]) .ctl .pv svg, :host([land]) .ctl .nx svg { width: 28px; height: 28px; }
  :host([land]) .ctl .sh svg, :host([land]) .ctl .rp svg { width: 24px; height: 24px; }
  :host([land]) .ext { margin-top: 8px; }
  :host([land]) .ctl .ext button { height: 42px; }
  :host([land]) .ctl .ext .mic, :host([land]) .ctl .ext .cb { height: 44px; padding: 0 10px; border-radius: 12px; }
  :host([land]) .ctl .ext .mic svg, :host([land]) .ctl .ext .cb svg { width: 22px; height: 22px; }
  :host([land]) .ext .cb .pl { font-size: 14px; }
  :host([land]) .ext .pl { font-size: 12px; }
  :host([land]) .top .t1 { font-size: 11px; } :host([land]) .top .t2 { font-size: 12px; }
  :host([land]) .top button { width: 40px; height: 40px; }
}
/* ---------- v11.4: one-line lyrics on the phone, and the full-screen lyrics sheet ----------
   Phone lyrics view: only the line being sung, big, between the cassette and the song row (.one, filled by
   _paintOne with the same fly-in as the line under the cassette). The expand button (.lyx) or a tap on the line
   opens .lyf: the cover's colour (--c3d-lyf-bg), every line (sung white, upcoming dark --c3d-lyf-up), the
   progress bar with the time left, play / pause and Share. */
.lyv .one, .lyv .lyx { display: none; }
:host([phone]) .lyv .sc { display: none; }
:host([phone]) .lyv .one {
  display: block; position: absolute; left: 26px; right: 26px; top: 40px; bottom: calc(var(--c3d-ctl-h, 300px) + 10px);
  overflow: hidden; cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent;
}
:host([phone]) .lyv .one:focus-visible { outline: 2px solid #fff; outline-offset: 4px; border-radius: 6px; }
:host([phone]) .lyv .one .ln {
  position: absolute; left: 0; right: 0; top: 50%; margin: 0; color: #fff; font: 700 30px/1.25 var(--t); letter-spacing: -.015em;
  text-shadow: 0 0 18px rgba(255, 255, 255, .18); text-wrap: balance; cursor: pointer; max-height: 100%; overflow: hidden;
  transform: translateY(-50%); opacity: 1; transition: transform .45s cubic-bezier(.2, .8, .2, 1), opacity .45s ease;
}
:host([phone]) .lyv .one .ln.in { transform: translateY(15%); opacity: 0; transition: none; }
:host([phone]) .lyv .one .ln.out { transform: translateY(-120%); opacity: 0; }
:host([phone]) .lyv .one .ln.note { font: 600 18px/1.4 var(--t); color: rgba(255, 255, 255, .7); text-shadow: none; }
:host([phone]) .lyv .lyx, :host([land]) .lyv .lyx {
  display: grid; place-items: center; position: absolute; z-index: 2; top: -6px; right: 18px; width: 40px; height: 40px; padding: 0;
  border: 0; border-radius: 50%; background: rgba(255, 255, 255, .12); color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent;
}
:host([land]) .lyv .lyx { top: 4px; right: 0; }
:host([land]) .lyv .sc { padding-right: 48px; }
.lyv .lyx svg { width: 20px; height: 20px; fill: currentColor; }
.lyv .lyx:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
:host([phone]) .lyv.synced::before { top: 8px; right: 70px; }

.lyf { display: none; }
:host([phone]) .lyf, :host([land]) .lyf {
  display: flex; flex-direction: column; position: absolute; inset: 0; z-index: 14; overflow: hidden;
  background: var(--c3d-lyf-bg, rgb(122, 60, 200)); color: #fff;
  transform: translateY(100%); visibility: hidden;
  transition: background-color .6s ease, transform .35s cubic-bezier(.2, .8, .2, 1), visibility 0s linear .35s;
}
:host([lyf]) .lyf { transform: none; visibility: visible; transition: background-color .6s ease, transform .35s cubic-bezier(.2, .8, .2, 1), visibility 0s; }
.lfh { flex: none; display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; align-items: center; gap: 8px; padding: calc(10px + var(--c3d-safe-top, 0px)) 14px 4px; }
.lyf button { display: grid; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.lyf button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.lfh button { width: 48px; height: 48px; border-radius: 50%; }
.lfh button svg { width: 28px; height: 28px; fill: currentColor; }
.lft { min-width: 0; text-align: center; }
.lft b, .lft span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lft b { font: 700 16px/1.3 var(--t); }
.lft span { font: 500 15px/1.3 var(--t); color: rgba(255, 255, 255, .9); }
.lfsc {
  flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: 28px 28px 45cqh;
  --fade: linear-gradient(transparent, #000 6%, #000 90%, transparent); -webkit-mask-image: var(--fade); mask-image: var(--fade);
}
.lfsc::-webkit-scrollbar { display: none; }
.lfl .ln { margin: 0 0 .55em; color: var(--c3d-lyf-up, rgba(0, 0, 0, .8)); font: 700 30px/1.22 var(--t); letter-spacing: -.015em; text-wrap: pretty; transition: color .3s ease; }
.lfl .ln[data-t] { cursor: pointer; }
.lfl .ln.past { color: rgba(255, 255, 255, .8); }
.lfl .ln.cur { color: #fff; }
.lfl.plain .ln { color: #fff; }
.lfl .note { margin: 0 0 1em; color: rgba(255, 255, 255, .85); font: 600 18px/1.4 var(--t); }
.lff { flex: none; padding: 4px 28px calc(max(16px, env(safe-area-inset-bottom, 0px)) + var(--c3d-bot, 0px)); }
.lff .prog .tc { color: rgba(255, 255, 255, .8); }
.lff .bar::before { background: rgba(255, 255, 255, .35); }
.lff .bar .fill, .lff .bar:hover .fill, .lff .bar.drag .fill, .lff .bar:focus-visible .fill { background: #fff; }
.lff .bar .knob { opacity: 1; }
.lff .prog.off .bar .knob { opacity: 0; }
.lfb { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; margin-top: 6px; }
.lfb .lfpp { grid-column: 2; justify-self: center; width: 72px; height: 72px; border-radius: 50%; background: #fff; color: #000; transition: transform .1s ease; }
.lfb .lfpp:active { transform: scale(.95); }
.lfb .lfpp svg { width: 30px; height: 30px; fill: currentColor; }
.lfb .lfpp .ic-pause { display: none; }
.lfb .lfpp.on .ic-play { display: none; }
.lfb .lfpp.on .ic-pause { display: block; }
.lfb .lfpp[disabled] { opacity: .5; cursor: default; }
.lfb .lfshr { grid-column: 3; justify-self: end; width: 48px; height: 48px; }
.lfb .lfshr svg { width: 28px; height: 28px; fill: currentColor; }
/* sideways: clear of the notch strips (--c3d-padl / --c3d-padr), smaller lines and button */
:host([land]) .lfh { padding: 6px calc(14px + var(--c3d-padr, 0px)) 0 calc(14px + var(--c3d-padl, 0px)); }
:host([land]) .lfsc { padding: 14px calc(28px + var(--c3d-padr, 0px)) 40cqh calc(28px + var(--c3d-padl, 0px)); }
:host([land]) .lff { padding: 0 calc(28px + var(--c3d-padr, 0px)) calc(10px + var(--c3d-bot, 0px)) calc(28px + var(--c3d-padl, 0px)); }
:host([land]) .lfl .ln { font-size: 24px; }
:host([land]) .lfb { margin-top: 0; }
:host([land]) .lfb .lfpp { width: 52px; height: 52px; }
:host([land]) .lfb .lfpp svg { width: 24px; height: 24px; }
@media (prefers-reduced-motion: reduce) {
  :host([phone]) .lyf, :host([land]) .lyf, :host([lyf]) .lyf { transform: none; transition: visibility 0s, background-color 0s; }
  :host([phone]) .lyv .one .ln, .lfl .ln { transition: none; }
}
/* ---------- v11.5: Tape Recorder theme (attribute "deck": theme tape_recorder on the phone layouts) ----------
   Back layer .dkb (deck body, the window .dk-win behind the cassette at --dk-x/y/w/h), the cassette (canvas, no
   ground), front layer .dk: top bar, the window's glass (.dk-slot, measured for the cassette), VU meters, LED rows,
   tape counter, STEREO lamps, the keys, the LCD (upright) or song row + progress (sideways), and the small buttons. */
.dkb, .dk { display: none; }
:host([deck]) ha-card { background: rgb(44, 44, 46) !important; }
:host([deck]) .top, :host([deck]) .ctl, :host([deck]) .lyr, :host([deck]) .fsx, :host([deck]) .lyv, :host([deck]) .foot, :host([deck]) .stage { display: none !important; }
:host([deck]) .dkb {
  display: block; position: absolute; inset: 0; pointer-events: none;
  background: repeating-linear-gradient(90deg, rgba(255, 255, 255, .012) 0 1px, transparent 1px 3px), linear-gradient(180deg, #39393b 0%, #2d2d2f 45%, #262628 100%);
}
.dk-win {
  position: absolute; left: var(--dk-x, 0); top: var(--dk-y, 0); width: var(--dk-w, 0); height: var(--dk-h, 0); border-radius: 12px;
  background: radial-gradient(70% 45% at 50% 0%, rgba(255, 214, 160, .17), transparent 70%), radial-gradient(120% 100% at 50% 45%, #302f2e 0%, #131313 80%);
  box-shadow: inset 0 3px 14px rgba(0, 0, 0, .85), inset 0 0 0 1px rgba(255, 255, 255, .06), 0 0 0 6px #19191a, 0 0 0 7px rgba(255, 255, 255, .08), 0 0 0 13px #2b2b2d, 0 0 0 14px rgba(0, 0, 0, .55), 0 6px 18px 14px rgba(0, 0, 0, .25);
}
:host([deck]) .dk {
  display: flex; flex-direction: column; justify-content: space-between; gap: 10px; position: absolute; inset: 0; z-index: 3; pointer-events: none; color: #dedbd4; font-family: var(--t);
  padding: calc(6px + var(--c3d-safe-top, 0px)) 16px calc(12px + var(--c3d-bot, 0px));
}
.dk > *:not(.dk-slot):not(.dk-grill):not(.dk-scr) { pointer-events: auto; }
.dk button { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.dk button:focus-visible, .dk .bar:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* top: "Playing on …" (sideways), ⋯ (the menu: theme, full screen, Recently played) or Exit in full screen */
.dk-top { flex: none; position: relative; display: flex; align-items: center; justify-content: flex-end; min-height: 40px; padding: 0 20px; }
.dk-dev { position: absolute; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: 70%; color: #bdbab3; font: 500 15px/1 var(--t); white-space: nowrap; }
.dk-dev[hidden], .dk-on[hidden] { display: none; }
.dk-devi { flex: none; display: grid; }
.dk-devi svg { width: 18px; height: 18px; fill: currentColor; }
.dk-devt { overflow: hidden; text-overflow: ellipsis; }
:host([deck][phone]) .dk-dev { display: none; }
.dk-more, .dk-exit { display: grid; place-items: center; padding: 0; border: 0; background: none; }
.dk-more { width: 44px; height: 40px; border-radius: 50%; color: #e8e5de; }
.dk-more svg { width: 26px; height: 26px; fill: currentColor; }
.dk-exit { display: none; }
:host([deck][fs]) .dk-more { display: none; }
:host([deck][fs]) .dk-exit {
  display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 12px; border-radius: 8px; color: #e8e5de;
  background: linear-gradient(#3b3b3d, #2a2a2c); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .09), 0 0 0 1px rgba(0, 0, 0, .65), 0 2px 4px rgba(0, 0, 0, .5);
  font: 600 13px/1 var(--t); text-transform: uppercase; letter-spacing: .06em;
}
.dk-exit svg { width: 18px; height: 18px; fill: currentColor; }
:host([deck][land][fs]) .dk-exit { background: none; box-shadow: none; padding: 0 6px; }
:host([deck][land]) .dk-exit span { display: none; }
/* the window's glass (the cassette shows through; drags pass to the canvas) */
.dk-slot {
  flex: 0 1 auto; aspect-ratio: 1.45; min-height: 110px; margin: 8px 8px 2px; border-radius: 12px; pointer-events: none;
  background: linear-gradient(118deg, rgba(255, 255, 255, .07) 0 15%, transparent 15.3% 58%, rgba(255, 255, 255, .035) 58% 62%, transparent 62%);
}
.dk-grill { flex: none; height: 14px; margin: 4px 2px 0; border-radius: 3px; background: repeating-linear-gradient(180deg, #1b1b1c 0 2px, #3b3b3d 2px 3px, #2a2a2c 3px 4.6px); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .6); }
/* meters panel (upright): VU meters + LEDs on the left, counter + STEREO on the right */
.dk-side {
  flex: none; display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); grid-template-areas: "vus cnt" "leds st"; gap: 10px 12px; padding: 12px; border-radius: 12px;
  background: linear-gradient(#29292b, #222224); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .05), inset 0 0 0 1px rgba(0, 0, 0, .5), 0 1px 0 rgba(255, 255, 255, .04);
}
.dk-vus { grid-area: vus; display: grid; grid-template-columns: 1fr 1fr; grid-template-areas: "l r" "cap cap"; gap: 7px 8px; padding: 8px; border-radius: 8px; background: #151516; box-shadow: inset 0 2px 6px rgba(0, 0, 0, .8); }
.dk-vu { line-height: 0; border-radius: 5px; box-shadow: 0 0 0 2px #0b0b0b, 0 0 14px rgba(255, 200, 120, .12); }
.dk-vu svg { display: block; width: 100%; height: auto; }
.dk-vu.l { grid-area: l; } .dk-vu.r { grid-area: r; }
.dk-lr { display: none; }
.dk-cap { grid-area: cap; display: flex; align-items: center; gap: 8px; color: #bdbab3; font: 600 10px/1 var(--t); text-transform: uppercase; letter-spacing: .08em; }
.dk-cap span:nth-child(2) { flex: 1; display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.dk-cap span:nth-child(2)::before, .dk-cap span:nth-child(2)::after { content: ""; flex: 1; height: 1px; background: rgba(255, 255, 255, .25); }
.dk-leds { grid-area: leds; display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 6px 8px; border-radius: 6px; background: #0f0f10; box-shadow: inset 0 2px 5px rgba(0, 0, 0, .85); }
.dk-row { display: flex; gap: 2px; height: 20px; }
:host([deck][phone]) .dk-row.r { display: none; }
.dk-row i { flex: 1; border-radius: 1px; background: #1b2a16; transition: background-color .06s linear; }
.dk-row i.am { background: #2e2712; } .dk-row i.rd { background: #2f1512; }
.dk-row i.gr.on { background: #7cf05a; box-shadow: 0 0 6px rgba(124, 240, 90, .55); }
.dk-row i.am.on { background: #f5c242; box-shadow: 0 0 6px rgba(245, 194, 66, .55); }
.dk-row i.rd.on { background: #ff4a3d; box-shadow: 0 0 6px rgba(255, 74, 61, .6); }
.dk-cnt { grid-area: cnt; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-width: 0; }
.dk-cl { color: #d0cdc6; font: 600 11px/1 var(--t); text-transform: uppercase; letter-spacing: .06em; white-space: nowrap; }
.dk-cbox { display: flex; align-items: center; gap: 8px; padding: 7px 8px; border-radius: 8px; background: linear-gradient(#2b2b2d, #1f1f21); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .6), inset 0 1px 0 rgba(255, 255, 255, .06); }
.dk-dgs { display: flex; gap: 3px; padding: 3px; border-radius: 4px; background: #0b0b0b; box-shadow: inset 0 2px 4px rgba(0, 0, 0, .9); }
.dk-dg { display: block; width: 1.05em; height: 1.3em; overflow: hidden; border-radius: 2px; color: #f2efe8; font: 600 20px/1.3em var(--t); text-align: center;
  background: linear-gradient(#090909, #252525 30%, #303030 50%, #252525 70%, #090909); }
.dk-wh { display: flex; flex-direction: column; transform: translateY(calc(var(--d, 0) * -1.3em)); transition: transform .25s ease; }
.dk-wh i { display: block; height: 1.3em; font-style: normal; }
.dk-rst { width: 16px; height: 24px; padding: 0; border: 0; border-radius: 3px; background: linear-gradient(#1c1c1c, #0c0c0c); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .09), 0 1px 2px rgba(0, 0, 0, .6); }
.dk-rst:active { transform: translateY(1px); }
.dk-st {
  grid-area: st; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 9px 10px; border-radius: 8px; color: #e0544a;
  background: linear-gradient(#262628, #1c1c1e); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .6), inset 0 1px 0 rgba(255, 255, 255, .05); font: 600 13px/1 var(--t); text-transform: uppercase; letter-spacing: .06em;
}
.dk-lamp { flex: none; width: 16px; height: 7px; border-radius: 4px; background: #3a1b19; transition: background-color .3s ease, box-shadow .3s ease; }
.dk-lamp.lgrn { background: #1e3519; }
.dk-lamp.lred.on { background: #ff5348; box-shadow: 0 0 8px rgba(255, 83, 72, .8); }
.dk-lamp.lgrn.on { background: #8af06a; box-shadow: 0 0 8px rgba(138, 240, 106, .7); }
.dk-song, .dkp, :host([deck][phone]) .dkp { display: none; }
/* the keys: piano keys with ribbed fronts; PLAY / PAUSE / RECORD stay down while they apply */
.dk-keys { flex: none; display: flex; gap: 4px; padding: 8px 6px 12px; border-radius: 9px; background: #161617; box-shadow: inset 0 2px 6px rgba(0, 0, 0, .8), 0 1px 0 rgba(255, 255, 255, .04); }
.dk-k { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
.dk-kl { color: #cfccc5; font: 600 11px/1 var(--t); text-align: center; text-transform: uppercase; letter-spacing: .02em; white-space: nowrap; }
.dk-key {
  position: relative; display: grid; place-items: center; height: 56px; padding: 0 0 16px; border: 0; border-radius: 5px 5px 4px 4px; color: #efece5;
  background: linear-gradient(#3b3b3d 0%, #2b2b2d 55%, #1f1f21 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .12), 0 0 0 1px #0c0c0d, 0 5px 0 #121213, 0 7px 8px rgba(0, 0, 0, .55);
  transition: transform .08s ease, box-shadow .08s ease;
}
.dk-key::after { content: ""; position: absolute; left: 5px; right: 5px; bottom: 5px; height: 11px; border-radius: 2px; background: repeating-linear-gradient(180deg, #141415 0 1.5px, #343436 1.5px 3px); }
.dk-key svg { width: 22px; height: 22px; fill: currentColor; filter: drop-shadow(0 1px 0 rgba(0, 0, 0, .6)); }
.dk-key[data-k="rec"] svg { fill: #b8352b; }
.dk-key[data-k="rec"].lit svg { fill: #ff4136; filter: drop-shadow(0 0 6px rgba(255, 65, 54, .9)); }
.dk-key.down, .dk-key.lit {
  transform: translateY(4px); background: linear-gradient(#303032, #232325 60%, #1a1a1c);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .06), 0 0 0 1px #0c0c0d, 0 1px 0 #121213, 0 2px 3px rgba(0, 0, 0, .5);
}
.dk-key.lit:not([data-k="rec"]) svg { fill: #fff; filter: drop-shadow(0 0 5px rgba(255, 255, 255, .5)); }
.dk-key[disabled] { opacity: .45; cursor: default; transform: none; }
/* upright: the LCD (Tiny5 pixel font: title, artist, time) and a row of small buttons */
.dk-lcd { flex: none; min-width: 0; text-align: center; font-family: Tiny5, ui-monospace, Menlo, monospace; text-transform: uppercase; line-height: 1.08; }
.dk-lti { overflow: hidden; color: #ece4cf; font-size: clamp(22px, 8.4cqw, 42px); font-weight: 700; white-space: nowrap; text-overflow: ellipsis; text-shadow: 0 0 10px rgba(236, 228, 207, .15); }
.dk-lar { margin-top: 4px; overflow: hidden; color: #d8d0bb; font-size: clamp(15px, 5.4cqw, 28px); white-space: nowrap; text-overflow: ellipsis; }
.dk-ltm { margin-top: 6px; color: #8df05a; font-size: clamp(15px, 5.4cqw, 28px); text-shadow: 0 0 8px rgba(141, 240, 90, .45); font-variant-numeric: tabular-nums; }
.dk-ext { flex: none; display: flex; align-items: center; justify-content: center; gap: 14px; }
.dk-ext > button {
  display: grid; place-items: center; width: 56px; height: 38px; padding: 0; border: 0; border-radius: 8px; color: #e8e5de;
  background: linear-gradient(#3b3b3d, #29292b); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .1), 0 0 0 1px #0c0c0d, 0 3px 0 #141415, 0 4px 6px rgba(0, 0, 0, .5);
}
.dk-ext > button:active { transform: translateY(2px); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .06), 0 0 0 1px #0c0c0d, 0 1px 0 #141415; }
.dk-ext > button svg { width: 22px; height: 22px; fill: currentColor; }
.dk-ext .dk-c.away, :host([deck][view="queue"]) .dk-q, :host([deck][view="connect"]) .dk-c, :host([deck][lyf]) .dk-mic { color: #1ed760; }
.dk-vol { display: none; }
.dk-scr { position: absolute; width: 14px; height: 14px; border-radius: 50%; pointer-events: none; background: radial-gradient(circle at 35% 35%, #8c8c8c, #3c3c3c 60%, #1a1a1a); box-shadow: 0 1px 1px rgba(0, 0, 0, .6); }
.dk-scr::before, .dk-scr::after { content: ""; position: absolute; left: 3px; right: 3px; top: 6px; height: 2px; border-radius: 1px; background: #1a1a1a; transform: rotate(45deg); }
.dk-scr::after { transform: rotate(-45deg); }
.dk-scr.a, .dk-scr.b { top: calc(10px + var(--c3d-safe-top, 0px)); } .dk-scr.c, .dk-scr.d { bottom: calc(10px + var(--c3d-bot, 0px)); }
.dk-scr.a, .dk-scr.c { left: 8px; } .dk-scr.b, .dk-scr.d { right: 8px; }
/* the ⋯ menu: a tick on the theme while it is on */
.menu [role="menuitemcheckbox"] { display: flex; justify-content: space-between; gap: 16px; }
.menu [aria-checked="true"]::after { content: "✓"; color: #1ed760; }
/* short upright cards (M3's menu bar and Control Strip): smaller parts, the grill goes */
@container (max-height: 640px) {
  :host([deck][phone]) .dk { gap: 7px; }
  :host([deck][phone]) .dk-grill { display: none; }
  :host([deck][phone]) .dk-side { padding: 9px; gap: 8px 10px; }
  :host([deck][phone]) .dk-key { height: 46px; padding-bottom: 12px; }
  :host([deck][phone]) .dk-key::after { height: 8px; }
  :host([deck][phone]) .dk-key svg { width: 19px; height: 19px; }
  :host([deck][phone]) .dk-keys { padding: 6px 5px 9px; }
  :host([deck][phone]) .dk-lti { font-size: clamp(20px, 7cqw, 34px); }
  :host([deck][phone]) .dk-lar, :host([deck][phone]) .dk-ltm { font-size: clamp(14px, 4.6cqw, 22px); margin-top: 2px; }
  :host([deck][phone]) .dk-ext > button { height: 34px; }
  :host([deck][phone]) .dk-row { height: 14px; }
}

/* sideways: the window on the left, meters / counter / song / progress on the right, keys and buttons along the bottom */
:host([deck][land]) .dk {
  display: grid; grid-template-columns: minmax(0, 56%) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas: "top top" "slot side" "keys ext"; gap: 6px 18px;
  padding: 2px calc(14px + var(--c3d-padr, 0px)) calc(8px + var(--c3d-bot, 0px)) calc(14px + var(--c3d-padl, 0px));
}
:host([deck][land]) .dk-top { grid-area: top; min-height: 34px; padding: 0; }
:host([deck][land]) .dk-slot { grid-area: slot; aspect-ratio: auto; min-height: 0; margin: 12px 14px 14px; }
:host([deck][land]) .dk-grill, :host([deck][land]) .dk-scr, :host([deck][land]) .dk-lcd, :host([deck][land]) .dk-c, :host([deck][land]) .dk-cap, :host([deck][land]) .dk-cl { display: none; }
:host([deck][land]) .dk-side {
  grid-area: side; min-height: 0; align-content: start; padding: 0; background: none; box-shadow: none;
  grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: auto auto auto auto; grid-template-areas: "vus vus vus" "cnt leds st" "song song song" "prog prog prog"; gap: 8px 12px;
}
:host([deck][land]) .dk-vus { width: min(100%, 96cqh); justify-self: center; grid-template-columns: 1fr auto 1fr; grid-template-areas: "l lr r"; padding: 6px; gap: 6px; }
:host([deck][land]) .dk-lr { display: flex; flex-direction: column; justify-content: space-around; color: #bdbab3; font: 600 12px/1 var(--t); }
:host([deck][land]) .dk-cnt { flex-direction: row; }
:host([deck][land]) .dk-cbox { padding: 4px 6px; gap: 6px; }
:host([deck][land]) .dk-dg { font-size: 17px; }
:host([deck][land]) .dk-rst { width: 13px; height: 20px; }
:host([deck][land]) .dk-leds { align-self: center; padding: 4px 6px; }
:host([deck][land]) .dk-row { height: 6px; }
:host([deck][land]) .dk-st { flex-direction: column; gap: 5px; padding: 0 4px; background: none; box-shadow: none; font-size: 11px; color: #bdbab3; }
:host([deck][land]) .dk-lamp.lgrn { display: none; }
:host([deck][land]) .dk-song { grid-area: song; display: flex; align-items: center; gap: 12px; min-width: 0; }
.dk-art { flex: none; width: 56px; height: 56px; overflow: hidden; border-radius: 6px; background: #1b1b1c; }
.dk-art img { display: block; width: 100%; height: 100%; object-fit: cover; }
.dk-tx { min-width: 0; }
.dk-ti, .dk-ar, .dk-on { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.dk-ti { color: #fff; font: 600 20px/1.2 var(--t); }
.dk-ar { color: #b9b6af; font: 500 15px/1.3 var(--t); }
.dk-on { display: flex; align-items: center; gap: 6px; color: #1ed760; font: 500 13px/1.4 var(--t); }
.dk-on .dk-devi svg { width: 15px; height: 15px; }
:host([deck][land]) .dkp { grid-area: prog; display: flex; align-items: center; gap: 10px; }
:host([deck][land]) .dkp .tc { min-width: 34px; color: #cfccc5; font-size: 14px; }
.dk .bar .fill, .dk .bar:hover .fill, .dk .bar.drag .fill { background: #f2efe8; }
.dk .bar .knob { opacity: 1; }
.dk .prog.off .bar .knob { opacity: 0; }
:host([deck][land]) .dk-keys { grid-area: keys; padding: 6px 6px 10px; }
:host([deck][land]) .dk-k { gap: 5px; }
:host([deck][land]) .dk-kl { font-size: 10px; }
:host([deck][land]) .dk-key { height: 42px; padding-bottom: 12px; }
:host([deck][land]) .dk-key::after { height: 8px; }
:host([deck][land]) .dk-key svg { width: 18px; height: 18px; }
:host([deck][land]) .dk-ext { grid-area: ext; justify-content: flex-end; align-self: end; gap: 12px; padding-bottom: 6px; }
:host([deck][land]) .dk-ext > button { width: 50px; height: 40px; }
:host([deck][land]) .dk-vol {
  display: flex; align-items: center; gap: 8px; flex: 0 1 210px; min-width: 120px; height: 40px; padding: 0 14px 0 8px; border-radius: 10px;
  background: linear-gradient(#343436, #262628); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08), 0 0 0 1px #0c0c0d, 0 3px 0 #141415;
}
.dk-vol[hidden] { display: none !important; }
.dk-vb { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; background: none; color: #e8e5de; }
.dk-vb svg { width: 22px; height: 22px; fill: currentColor; }
.dk-vbar { flex: 1; }
@container (max-height: 360px) {
  :host([deck][land]) .dk-art { width: 44px; height: 44px; }
  :host([deck][land]) .dk-ti { font-size: 16px; } :host([deck][land]) .dk-ar { font-size: 13px; } :host([deck][land]) .dk-on { font-size: 12px; }
  :host([deck][land]) .dk-side { gap: 5px 10px; }
  :host([deck][land]) .dk-key { height: 36px; padding-bottom: 10px; }
  :host([deck][land]) .dk-key::after { height: 6px; bottom: 4px; }
  :host([deck][land]) .dk-kl { font-size: 9px; }
  :host([deck][land]) .dk-ext > button, :host([deck][land]) .dk-vol { height: 34px; }
}
@media (prefers-reduced-motion: reduce) { .dk-wh, .dk-key, .dk-row i, .dk-lamp { transition: none !important; } }
/* ---------- v11.7: the page under the phone player ----------
   .pg covers the card and scrolls (phone player view only); its first part (.pgs) is one card tall and holds the
   controls, so the player looks as before; the cards (.pgc) follow below. v11.7a: while it can scroll it takes the
   touches itself (iPhone does not scroll a container that lets touches through): swipes up and down scroll it,
   sideways drags over the cassette turn the cassette (_bindPg passes them on). */
.pg { display: none; }
:host([phone]:not([deck])) .pg {
  display: block; position: absolute; inset: 0; overflow: hidden; pointer-events: none; overscroll-behavior: contain; scrollbar-width: none;
}
:host([phone][view="cassette"]:not([deck]):not([fs])) .pg { overflow-y: auto; pointer-events: auto; touch-action: pan-y; } /* v11.7a: iPhone only scrolls a page that takes touches */
.pg::-webkit-scrollbar { display: none; }
.pgs { position: relative; height: 100%; }
.pgc { position: relative; z-index: 3; display: flex; flex-direction: column; gap: 16px; padding: 6px 16px calc(28px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); pointer-events: auto; }
:host([fs]) .pgc, :host(:not([view="cassette"])) .pgc { visibility: hidden; }
.pgc > section { border-radius: 14px; padding: 16px; color: #fff; background: rgba(255, 255, 255, .08); }
.pgc > section[hidden] { display: none; }
.pgh { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.pgh h3 { margin: 0; color: #fff; font: 700 17px/1.3 var(--t); }
.pgc button { font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.pgc button:focus-visible, .pgl:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* lyrics card: the cover's colour, like the full-screen lyrics */
.pgl { background: var(--c3d-lyf-bg, rgb(122, 60, 200)) !important; cursor: pointer; outline: none; transition: background-color .6s ease; }
.pglx { display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .2); color: #fff; }
.pglx svg { width: 18px; height: 18px; fill: currentColor; }
.pglb { height: 236px; overflow: hidden; --fade: linear-gradient(#000 78%, transparent); -webkit-mask-image: var(--fade); mask-image: var(--fade); }
.pgll { padding-bottom: 200px; }
.pgll .ln { margin: 0 0 .5em; color: var(--c3d-lyf-up, rgba(0, 0, 0, .8)); font: 700 24px/1.25 var(--t); letter-spacing: -.01em; transition: color .3s ease; }
.pgll .ln.past { color: rgba(255, 255, 255, .8); }
.pgll .ln.cur, .pgll.plain .ln { color: #fff; }
/* next in queue: the queue's little cassettes */
.pgqo, .pgdo { padding: 7px 14px; border: 1px solid rgba(255, 255, 255, .35); border-radius: 999px; background: none; color: #fff; font: 600 14px/1 var(--t) !important; }
.pgql.ql { flex: none; overflow: visible; padding: 0; }
:host([phone]) .pgql .row { padding: 7px 0; background: none !important; }
.pgql .msg { margin: 4px 0; color: rgba(255, 255, 255, .65); font: 500 15px/1.4 var(--t); }
/* playing on */
.pgdr { display: flex; align-items: center; gap: 14px; }
.pgdi { flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 10px; background: rgba(30, 215, 96, .15); color: #1ed760; }
.pgdi svg { width: 26px; height: 26px; fill: currentColor; }
.pgdt { flex: 1; min-width: 0; }
.pgdt b, .pgdt span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.pgdt b { font: 700 17px/1.3 var(--t); }
.pgdt span { color: rgba(255, 255, 255, .65); font: 500 14px/1.3 var(--t); }
/* scrolled: the top bar gets the background colour so the page slides under it */
:host([phone][pgdown]) .top { z-index: 4; background: var(--c3d-bgc, rgb(18, 16, 22)); box-shadow: 0 1px 0 rgba(255, 255, 255, .06); }
@media (prefers-reduced-motion: reduce) { .pgll .ln, .pgl { transition: none; } }
/* ---------- v11.9: the phone home screen (Music Assistant, nothing playing) ----------
   Over the player from under the top bar (--c3d-top-b) to the bottom buttons (--c3d-nav-h): greeting and the
   speaker it plays on, a 2-column grid of songs played here, then rows of playlists, albums and radio. */
.home { display: none; }
:host([home]) .home {
  display: block; position: absolute; left: 0; right: 0; top: var(--c3d-top-b, 56px); bottom: var(--c3d-nav-h, 0px); z-index: 4; overflow-y: auto; overscroll-behavior: contain;
  padding: 6px 0 20px; color: #fff; background: linear-gradient(#1c1922, #121212 40%); scrollbar-width: none;
}
.home::-webkit-scrollbar { display: none; }
:host([home]) .top .tt { visibility: hidden; }
:host([home]) .pgc { visibility: hidden; }
.hmh { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 4px 16px 14px; }
.hmg { margin: 0; font: 700 26px/1.2 var(--t); letter-spacing: -.01em; }
.hmp { display: flex; align-items: center; gap: 6px; min-width: 0; max-width: 55%; padding: 7px 12px; border: 0; border-radius: 999px; background: rgba(30, 215, 96, .14); color: #1ed760; font: 600 14px/1 var(--t); cursor: pointer; -webkit-tap-highlight-color: transparent; }
.hmp svg { flex: none; width: 16px; height: 16px; fill: currentColor; }
.hmp span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.hmb h3 { margin: 22px 16px 10px; font: 700 21px/1.2 var(--t); }
.hmsg { margin: 24px 16px; color: rgba(255, 255, 255, .65); font: 500 16px/1.4 var(--t); }
.hmgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 0 16px; }
.hmq { display: flex; align-items: center; gap: 10px; min-width: 0; height: 56px; overflow: hidden; border-radius: 6px; background: rgba(255, 255, 255, .1); cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
.hmq .hma { flex: none; width: 56px; height: 56px; }
.hmq .hmt { min-width: 0; padding-right: 8px; }
.hmq b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font: 700 13px/1.25 var(--t); }
.hmrow { display: flex; gap: 14px; overflow-x: auto; padding: 0 16px; scroll-padding: 0 16px; scroll-snap-type: x proximity; scrollbar-width: none; overscroll-behavior-x: contain; }
.hmrow::-webkit-scrollbar { display: none; }
.hmc { flex: none; width: 140px; scroll-snap-align: start; cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
.hmc .hma { width: 140px; height: 140px; border-radius: 6px; }
.hmc .hmt { margin-top: 8px; }
.hmc b, .hmc span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.hmc b { font: 600 14px/1.3 var(--t); }
.hmc span { margin-top: 2px; color: rgba(255, 255, 255, .65); font: 500 13px/1.3 var(--t); -webkit-line-clamp: 1; }
.hma { position: relative; overflow: hidden; background: rgba(255, 255, 255, .08) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ffffff55'%3E%3Cpath d='M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z'/%3E%3C/svg%3E") center / 40% no-repeat; }
.hma img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hmq:focus-visible, .hmc:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hmq:active, .hmc:active { opacity: .7; }
.hmq.busy, .hmc.busy { opacity: .55; }
.hmq.busy .hma::after, .hmc.busy .hma::after { content: ""; position: absolute; inset: 0; margin: auto; width: 22px; height: 22px; border: 3px solid rgba(255, 255, 255, .3); border-top-color: #1ed760; border-radius: 50%; animation: c3dspin .8s linear infinite; }
@keyframes c3dspin { to { transform: rotate(360deg); } }
.hmpl { display: none; }
/* v11.14: Jump back in (home screen) and the last song in an empty player */
.hmjb { position: relative; display: grid; grid-template-columns: 72px minmax(0, 1fr) 48px; align-items: center; gap: 14px; margin: 0 16px 16px; padding: 10px; border-radius: 10px;
  background: #3a2f45; background: linear-gradient(110deg, color-mix(in srgb, var(--c3d-lyf-bg, #6a3fc0) 55%, #121212), rgba(255, 255, 255, .06)); cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
.hmjb .hma { width: 72px; height: 72px; border-radius: 6px; }
.hmjb .hmt small { display: block; color: rgba(255, 255, 255, .7); font: 700 11px/1.3 var(--t); letter-spacing: .08em; text-transform: uppercase; }
.hmjb .hmt b { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; margin-top: 2px; font: 700 17px/1.3 var(--t); }
.hmjb .hmt span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: rgba(255, 255, 255, .7); font: 500 13px/1.3 var(--t); }
.hmjp { display: block; height: 3px; margin-top: 8px; border-radius: 2px; background: linear-gradient(90deg, #fff calc(var(--f) * 100%), rgba(255, 255, 255, .25) 0); }
.hmjg { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: #1ed760; color: #000; }
.hmjg svg { width: 24px; height: 24px; fill: currentColor; }
.hmjb:active { opacity: .8; }
.hmjb:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hmjb.busy { opacity: .6; }
:host([home]:not([phone])) .hmjb { margin: 0 0 18px; max-width: 640px; }
:host([home]:not([phone])) .hmjb:hover { filter: brightness(1.12); }
.np.ghost .art, .np.ghost .ti, .np.ghost .ar { opacity: .6; }
/* v11.12: the like button next to the song (Music Assistant favourites) and the toast */
.np .lk { display: grid; place-items: center; flex: none; width: 40px; height: 40px; margin-left: auto; padding: 0; border: 0; border-radius: 50%; background: none; color: rgba(255, 255, 255, .8); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .15s ease, color .15s ease; }
.np .lk[hidden] { display: none; }
.np .lk svg { width: 26px; height: 26px; fill: currentColor; }
.np .lk:hover { color: #fff; transform: scale(1.06); }
.np .lk.on { color: #1ed760; }
.np .lk.pop { transform: scale(1.25); }
.np .lk:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
:host([phone]) .np .lk { width: 48px; height: 48px; margin-right: -8px; }
:host([phone]) .np .lk svg { width: 30px; height: 30px; }
:host([land]) .np .lk + .shr { margin-left: 0; }
/* the phone: the toast sits just above the song row (clear of the play button); "Playing on …" ends in … next to the heart */
:host([phone]) .toast { bottom: calc(var(--c3d-ctl-h, 300px) + 14px); }
:host([phone]) .np .dev:not([hidden]) { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
:host([phone]) .np .dev::before { display: inline-block; vertical-align: -2px; margin-right: 6px; }
.toast {
  position: absolute; left: 50%; bottom: calc(var(--c3d-nav-h, 0px) + 24px + var(--c3d-bot, 0px)); z-index: 20; max-width: calc(100% - 40px); transform: translate(-50%, 12px);
  padding: 10px 16px; border-radius: 8px; background: #fff; color: #121212; font: 600 14px/1.3 var(--t); text-align: center; box-shadow: 0 8px 24px rgba(0, 0, 0, .5);
  opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .2s ease, transform .2s ease, visibility 0s linear .2s;
}
.toast.on { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition: opacity .2s ease, transform .2s ease, visibility 0s; }
@media (prefers-reduced-motion: reduce) { .np .lk, .toast { transition: none; } }
/* v11.11: the mini player on a home screen opened with the Home button (sticks to the bottom while it scrolls) */
.hmmini { display: none; }
:host([home][phone]) .hmmini.on {
  display: grid; grid-template-columns: 44px minmax(0, 1fr) 40px; align-items: center; gap: 12px; position: sticky; bottom: 8px; z-index: 2; margin: 18px 8px 0; padding: 8px 10px 8px 8px;
  border-radius: 10px; background: #3a2f45; background: color-mix(in srgb, var(--c3d-lyf-bg, #6a3fc0) 45%, #121212); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent;
}
.hmmini img { width: 44px; height: 44px; border-radius: 4px; object-fit: cover; }
.hmmini img[hidden] { display: block; visibility: hidden; }
.hmmt { min-width: 0; }
.hmmt b, .hmmt span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.hmmt b { font: 600 15px/1.3 var(--t); }
.hmmt span { color: rgba(255, 255, 255, .7); font: 500 13px/1.3 var(--t); }
.hmmpp { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%; background: none; color: #fff; cursor: pointer; }
.hmmpp svg { width: 26px; height: 26px; fill: currentColor; }
.hmmpp .ic-pause, .hmmpp.on .ic-play { display: none; }
.hmmpp.on .ic-pause { display: block; }
.hmmini:focus-visible, .hmmpp:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* v11.10: wide screens (computer): the whole card, a wider grid, rows that wrap, a green play button on hover */
:host([home]:not([phone])) .home { top: 0; bottom: 0; z-index: 4; padding: clamp(18px, 4cqh, 32px) clamp(18px, 3cqw, 36px) 28px; background: linear-gradient(#24202c, #121212 45%); }
:host([home]:not([phone])) .hmh { padding: 0 0 18px; }
:host([home]:not([phone])) .hmg { font-size: 32px; }
:host([home]:not([phone])) .hmp { max-width: 40%; font-size: 15px; padding: 9px 14px; }
:host([home]:not([phone])) .hmb h3 { margin: 28px 0 12px; font-size: 24px; }
:host([home]:not([phone])) .hmgrid { grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px; padding: 0; }
:host([home]:not([phone])) .hmq { height: 64px; transition: background-color .15s ease; }
:host([home]:not([phone])) .hmq:hover { background: rgba(255, 255, 255, .18); }
:host([home]:not([phone])) .hmq .hma { width: 64px; height: 64px; }
:host([home]:not([phone])) .hmq b { font-size: 15px; }
:host([home]:not([phone])) .hmrow { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; overflow: visible; padding: 0; scroll-snap-type: none; }
:host([home]:not([phone])) .hmc { width: auto; padding: 10px; border-radius: 8px; transition: background-color .15s ease; }
:host([home]:not([phone])) .hmc:hover { background: rgba(255, 255, 255, .08); }
:host([home]:not([phone])) .hmc .hma { width: 100%; height: auto; aspect-ratio: 1; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
:host([home]:not([phone])) .hmc b { font-size: 15px; }
:host([home]:not([phone])) .hmc span { font-size: 14px; }
:host([home]:not([phone])) .hmq:active, :host([home]:not([phone])) .hmc:active { opacity: .8; }
:host([home]:not([phone])) .hmpl {
  display: grid; place-items: center; position: absolute; right: 8px; bottom: 8px; width: 44px; height: 44px; border-radius: 50%; background: #1ed760; color: #000;
  box-shadow: 0 6px 14px rgba(0, 0, 0, .45); opacity: 0; transform: translateY(6px); transition: opacity .15s ease, transform .15s ease;
}
:host([home]:not([phone])) .hmq .hmpl { display: none; } /* the grid tiles use ::after for their play button */
:host([home]:not([phone])) .hmq { position: relative; }
:host([home]:not([phone])) .hmq::after { content: ""; position: absolute; right: 10px; top: 50%; width: 34px; height: 34px; margin-top: -17px; border-radius: 50%; opacity: 0; transition: opacity .15s ease;
  background: #1ed760 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z'/%3E%3C/svg%3E") center / 18px no-repeat; box-shadow: 0 4px 10px rgba(0, 0, 0, .4); }
:host([home]:not([phone])) .hmq:hover::after, :host([home]:not([phone])) .hmq:focus-visible::after { opacity: 1; }
:host([home]:not([phone])) .hmq .hmt { padding-right: 52px; }
.hmpl svg { width: 22px; height: 22px; fill: currentColor; }
:host([home]:not([phone])) .hmc:hover .hmpl, :host([home]:not([phone])) .hmc:focus-visible .hmpl { opacity: 1; transform: none; }
/* ---------- v11.16: Turntable theme ----------
   .tn over the canvas (the cassette is hidden), placed by _placeTn in the cassette's frame; .tn-box keeps the
   drawing's 1100:800 shape and is the size unit (cqw) for the HTML parts. */
.tn { display: none; }
:host([tn]) .tn { display: block; position: absolute; inset: 0; z-index: 2; pointer-events: none; }
:host([tn][phone]:not([pgdown])) .tn, :host([tn][land]) .tn { z-index: 5; }
:host([tn][phone][view="queue"]) .tn, :host([tn][phone][view="connect"]) .tn, :host([tn][home]) .tn, .tn.off { visibility: hidden; }
.tn-box { position: absolute; container-type: inline-size; transform-origin: 50% 100%; }
.tn.tilt .tn-box { transform: perspective(1700px) rotateX(15deg); }
.tn-base, .tn-plat, .tn-rec, .tn-arm, .tn-arms, .tn-sheen { position: absolute; }
.tn-base { inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 2cqw 3cqw rgba(0, 0, 0, .45)); }
.tn-plat, .tn-rec { left: 6.3636%; top: 6.25%; width: 63.6364%; height: 87.5%; will-change: transform; }
.tn-plat svg, .tn-rec svg, .tn-arm svg, .tn-arms svg { display: block; width: 100%; height: 100%; overflow: visible; }
.tn-rec svg { pointer-events: none; }
:host(:not([phone]):not([land])) .tn-hit { pointer-events: all; cursor: pointer; }
.tn-sheen { left: 8.1818%; top: 8.75%; width: 60%; height: 82.5%; border-radius: 50%; pointer-events: none;
  background: conic-gradient(from 25deg, rgba(255, 255, 255, 0) 0deg, rgba(255, 255, 255, .16) 16deg, rgba(255, 255, 255, 0) 40deg, rgba(255, 255, 255, 0) 180deg, rgba(255, 255, 255, .1) 198deg, rgba(255, 255, 255, 0) 222deg);
  -webkit-mask: radial-gradient(circle closest-side, transparent 39.5%, #000 41.5%, #000 99%, transparent 100%); mask: radial-gradient(circle closest-side, transparent 39.5%, #000 41.5%, #000 99%, transparent 100%); }
.tn-arm, .tn-arms { inset: 0; width: 100%; height: 100%; transform-origin: 81.8182% 21.25%; will-change: transform; pointer-events: none; transform: rotate(93deg); }
.tn-arms { opacity: .5; filter: blur(.5cqw); }
.tn-grab { fill: transparent; pointer-events: all; cursor: grab; touch-action: none; outline: none; }
.tn.drag .tn-grab { cursor: grabbing; }
.tn-grab:focus-visible { stroke: #fff; stroke-width: 3; }
.tn-pl { fill: url(#tnBk); } .tn.silver .tn-pl { fill: url(#tnSv); }
.tn-br { display: none; } .tn.silver .tn-br { display: inline; }
.tn-edge { stroke: rgba(255, 255, 255, .13); stroke-width: 2; } .tn.silver .tn-edge { stroke: rgba(255, 255, 255, .8); }
.tn-well { fill: #09090a; } .tn.silver .tn-well { fill: #55555b; }
.tn-ring { fill: #0b0b0d; stroke: rgba(255, 255, 255, .08); stroke-width: 2; } .tn.silver .tn-ring { fill: #9a9aa0; stroke: rgba(0, 0, 0, .18); }
.tn-rest { fill: #3a3a3f; } .tn.silver .tn-rest { fill: #4a4a50; }
.tn-tx { fill: rgba(255, 255, 255, .55); font: 600 17px/1 Geist, system-ui, sans-serif; letter-spacing: .16em; } .tn-tx.sm { font-size: 14px; }
.tn.silver .tn-tx { fill: rgba(0, 0, 0, .58); }
.tn-slot { fill: #040405; } .tn.silver .tn-slot { fill: #2e2e32; }
.tn-tick { stroke: rgba(255, 255, 255, .35); stroke-width: 2; } .tn.silver .tn-tick { stroke: rgba(0, 0, 0, .4); }
.tn-rim { fill: #7d7d83; } .tn.silver .tn-rim { fill: #a7a7ad; }
.tn-dots { fill: #dcdce0; transition: fill .4s ease; }
.tn-plat.on .tn-dots { fill: #f3c7a2; }
.tn-plat.glow .tn-dots { fill: #ff8b3d; filter: drop-shadow(0 0 4px #ff6a00); }
.tn-paper { fill: #efe7d1; }
.tn-rule { stroke: rgba(70, 105, 170, .28); stroke-width: 1.6; fill: none; }
.tn-ls { fill: #a5463b; font: 600 13px/1 Geist, system-ui, sans-serif; letter-spacing: .2em; }
.tn-lt, .tn-la { fill: #1e2a62; font-family: "Reenie Beanie", "Caveat", cursive; }
.tn-lt { font-size: 48px; } .tn-la { font-size: 34px; fill: #34407a; }
.tn-pw, .tn-ss, .tn-sp { position: absolute; padding: 0; border: 0; cursor: pointer; pointer-events: auto; -webkit-tap-highlight-color: transparent; font-family: var(--t); }
.tn-pw { border-radius: 50%; background: radial-gradient(circle at 40% 35%, #f7f7f9, #9a9aa0 62%, #5c5c62); box-shadow: 0 .35cqw .9cqw rgba(0, 0, 0, .55), inset 0 -.25cqw .35cqw rgba(0, 0, 0, .25); }
.tn-pw i { position: absolute; left: 46%; top: 10%; width: 8%; height: 24%; border-radius: 2px; background: #47474c; transition: background .3s, box-shadow .3s; }
.tn-pw.on i { background: #1ed760; box-shadow: 0 0 .9cqw #1ed760; }
.tn-ss { border-radius: .9cqw; background: linear-gradient(#3b3b40, #1b1b1e); box-shadow: 0 .45cqw .9cqw rgba(0, 0, 0, .5), inset 0 1px 0 rgba(255, 255, 255, .16); }
.tn.silver .tn-ss, .tn.silver .tn-sp { background: linear-gradient(#f5f5f7, #b7b7bc); }
.tn-ss i { position: absolute; right: 9%; top: 22%; width: 1cqw; height: 1cqw; border-radius: 50%; background: #4a1c1c; transition: background .3s, box-shadow .3s; }
.tn-ss.on i { background: #ff3b2f; box-shadow: 0 0 .9cqw #ff3b2f; }
.tn-sp { border-radius: .5cqw; background: linear-gradient(#39393e, #1d1d20); color: rgba(255, 255, 255, .62); font-size: 1.6cqw; font-weight: 600; box-shadow: 0 .3cqw .6cqw rgba(0, 0, 0, .45); }
.tn.silver .tn-sp { color: rgba(0, 0, 0, .6); }
.tn-sp[aria-pressed="true"] { color: #ff9b45; } .tn.silver .tn-sp[aria-pressed="true"] { color: #d5590f; }
.tn-pw:active, .tn-ss:active, .tn-sp:active { transform: translateY(.15cqw) scale(.97); }
.tn-pw:focus-visible, .tn-ss:focus-visible, .tn-sp:focus-visible, .tn-fd:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.tn-fd { position: absolute; pointer-events: auto; touch-action: none; cursor: ns-resize; }
.tn-fk { position: absolute; left: 4%; right: 4%; height: 14%; top: calc((1 - var(--v, .5)) * 86%); border-radius: .5cqw; background: linear-gradient(#f7f7f9, #9b9ba1); box-shadow: 0 .35cqw .7cqw rgba(0, 0, 0, .55); }
.tn-fk::after { content: ""; position: absolute; left: 12%; right: 12%; top: 50%; height: 2px; margin-top: -1px; background: #ff6a1a; }
.tn-fd.off { opacity: .45; cursor: default; }
.tn-bub { position: absolute; transform: translate(-50%, -150%); padding: .6cqw 1cqw; border-radius: .7cqw; background: #fff; color: #000; font: 700 max(12px, 1.7cqw)/1 var(--t); opacity: 0; pointer-events: none; transition: opacity .15s ease; white-space: nowrap; }
.tn-bub.on { opacity: 1; }
/* the ⋯ menu's theme choice (v11.16), and a ⋯ button on desktop */
.menu [role="menuitemradio"] { display: flex; justify-content: space-between; gap: 16px; }
.menu .mh { margin: 4px 0 0; padding: 12px 14px 4px; border-top: 1px solid rgba(255, 255, 255, .1); color: rgba(255, 255, 255, .5); font: 600 12px/1 var(--t); letter-spacing: .08em; text-transform: uppercase; }
.dmore { display: none; }
:host(:not([phone]):not([land]):not([deck])) .dmore {
  display: grid; place-items: center; position: absolute; z-index: 6; top: calc(14px + var(--c3d-safe-top, 0px)); right: 16px; width: 44px; height: 44px; padding: 0;
  border: 0; border-radius: 50%; background: rgba(0, 0, 0, .3); color: #fff; cursor: pointer; opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s;
}
:host([ctl]:not([phone]):not([land])) .dmore, .dmore[aria-expanded="true"] { opacity: 1; visibility: visible; transition: opacity .25s ease; }
.dmore svg { width: 24px; height: 24px; fill: currentColor; }
.dmore:focus-visible { outline: 2px solid #fff; outline-offset: 2px; opacity: 1; visibility: visible; }
:host(:not([phone]):not([land])) .menu { top: calc(66px + var(--c3d-safe-top, 0px)); right: 16px; }
/* v11.18: with the queue or Connect panel open, the ⋯ button and its menu sit left of the panel (not over its ✕) */
:host(:not([phone]):not([land])[view="queue"]) .dmore, :host(:not([phone]):not([land])[view="connect"]) .dmore,
:host(:not([phone]):not([land])[view="queue"]) .menu, :host(:not([phone]):not([land])[view="connect"]) .menu { right: calc(var(--c3d-qw, 340px) + 28px); }
@media (prefers-reduced-motion: reduce) { .tn-bub, .tn-dots { transition: none; } }
`;

  // v11.5: the Tape Recorder deck's keys: [key, label, icon path, what it does (aria-label)].
  const DECK_KEYS = [
    ['rec', 'Record', '<circle cx="12" cy="12" r="5.5"/>', 'Record: shuffle on or off'],
    ['rew', 'Rew', '<path d="M11.5 6v12L3 12zM21 6v12l-8.5-6z"/>', 'Rewind: tap for the previous song, hold to rewind'],
    ['play', 'Play', '<path d="M7 5v14l12-7z"/>', 'Play'],
    ['pause', 'Pause', '<path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z"/>', 'Pause'],
    ['stop', 'Stop', '<path d="M6 6h12v12H6z"/>', 'Stop'],
    ['ff', 'FF', '<path d="M12.5 6v12L21 12zM3 6v12l8.5-6z"/>', 'Fast forward: tap for the next song, hold to fast forward'],
    ['ej', 'Eject', '<path d="M12 5l7.5 8.5h-15zM4.5 16h15v3h-15z"/>', 'Eject: choose a speaker'],
  ];
  const DECK_LEDS = 24; // segments per LED row
  // The deck's markup (front layer, over the cassette; the window behind the cassette is .dkb .dk-win).
  const DECK_HTML = `
      <section class="dk" aria-label="Tape recorder">
        <div class="dk-top"><span class="dk-dev"><span class="dk-devi">${svgIcon('connect')}</span><span class="dk-devt"></span></span><button class="dk-more" type="button" aria-label="More" aria-haspopup="menu">${svgIcon('more')}</button><button class="dk-exit" type="button" aria-label="Exit full screen"><span>Exit</span>${svgIcon('fsOff')}</button></div>
        <div class="dk-slot"></div>
        <div class="dk-grill" aria-hidden="true"></div>
        <div class="dk-side">
          <div class="dk-vus"><div class="dk-vu l">${vuSvg('dkl')}</div><div class="dk-lr" aria-hidden="true"><span>L</span><span>R</span></div><div class="dk-vu r">${vuSvg('dkr')}</div><div class="dk-cap" aria-hidden="true"><span>L</span><span>VU meters</span><span>R</span></div></div>
          <div class="dk-leds" aria-hidden="true">${['l', 'r'].map((c) => `<div class="dk-row ${c}">${Array.from({ length: DECK_LEDS }, (_, i) => `<i class="${i >= DECK_LEDS * 0.82 ? 'rd' : i >= DECK_LEDS * 0.62 ? 'am' : 'gr'}"></i>`).join('')}</div>`).join('')}</div>
          <div class="dk-cnt"><span class="dk-cl">Tape counter</span><div class="dk-cbox"><div class="dk-dgs" role="img" aria-label="Tape counter">${[0, 1, 2].map(() => `<span class="dk-dg"><span class="dk-wh">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => `<i>${d}</i>`).join('')}</span></span>`).join('')}</div><button class="dk-rst" type="button" aria-label="Reset the tape counter"></button></div></div>
          <div class="dk-st" aria-hidden="true"><i class="dk-lamp lred"></i><span>Stereo</span><i class="dk-lamp lgrn"></i></div>
          <div class="dk-song"><div class="dk-art"><img alt="" hidden></div><div class="dk-tx"><div class="dk-ti"></div><div class="dk-ar"></div><div class="dk-on"><span class="dk-devi">${svgIcon('connect')}</span><span></span></div></div></div>
          <div class="prog dkp off"><span class="tc cur">-:--</span><div class="bar" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0"><div class="fill"></div><div class="knob"></div></div><span class="tc tot">-:--</span></div>
        </div>
        <div class="dk-keys" role="toolbar" aria-label="Tape recorder keys">${DECK_KEYS.map(([k, label, path, aria]) => `<div class="dk-k"><span class="dk-kl" aria-hidden="true">${label}</span><button class="dk-key" type="button" data-k="${k}" aria-label="${aria}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg></button></div>`).join('')}</div>
        <div class="dk-lcd"><div class="dk-lti"></div><div class="dk-lar"></div><div class="dk-ltm">--:--</div></div>
        <div class="dk-ext"><button class="dk-mic" type="button" aria-label="Lyrics">${svgIcon('mic')}</button><button class="dk-q" type="button" aria-label="Queue">${svgIcon('queue')}</button><button class="dk-c" type="button" aria-label="Connect to a device">${svgIcon('connect')}</button><div class="dk-vol"><button class="dk-vb" type="button" aria-label="Mute">${svgIcon('volHigh')}</button><div class="bar dk-vbar" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="fill"></div><div class="knob"></div></div></div></div>
        <i class="dk-scr a"></i><i class="dk-scr b"></i><i class="dk-scr c"></i><i class="dk-scr d"></i>
      </section>`;

  // ---------- v11.16: Turntable theme (drawing and geometry) ----------

  // The tonearm angle (degrees, 0 = pointing right, turning clockwise) that puts the needle r units from the record's centre.
  function tnAngle(r) {
    const dx = TN.cx - TN.px, dy = TN.cy - TN.py, d = Math.hypot(dx, dy);
    const c = (TN.L * TN.L + d * d - r * r) / (2 * TN.L * d);
    return (Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, c)))) * 180 / Math.PI;
  }

  // How far through the song (0-1) the needle is when the tonearm is at angle a (degrees).
  function tnFrac(a) {
    const t = a * Math.PI / 180, x = TN.px + TN.L * Math.cos(t), y = TN.py + TN.L * Math.sin(t);
    return Math.max(0, Math.min(1, (TN.rOut - Math.hypot(x - TN.cx, y - TN.cy)) / (TN.rOut - TN.rIn)));
  }

  // A position in turntable units as a % of its width (tnX) or height (tnY), for the HTML parts over the drawing.
  function tnX(v) { return (v / TN.W * 100).toFixed(3) + '%'; }
  // The same for a height (% of the turntable's height).
  function tnY(v) { return (v / TN.H * 100).toFixed(3) + '%'; }

  // Inline style that places an HTML part over the drawing (left, top, width, height in turntable units).
  function tnBoxStyle(x, y, w, h) { return `left:${tnX(x)};top:${tnY(y)};width:${tnX(w)};height:${tnY(h)}`; }

  // n small circles on a ring of radius r (the platter's strobe dots).
  function tnDots(r, n, size) {
    let s = '';
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s += `<circle cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="${size}"/>`; }
    return s;
  }

  // The tonearm drawn pointing right from its pivot (it is turned with CSS). shadow: one flat black copy for its shadow.
  function tnArmSvg(shadow) {
    const f = (g) => (shadow ? '#000' : g);
    return `<rect x="746" y="143" width="76" height="54" rx="12" fill="${f('url(#tnCw)')}"/>
      <rect x="818" y="163" width="90" height="14" rx="5" fill="${f('#6c6c72')}"/>
      <rect x="880" y="164.5" width="502" height="11" rx="5.5" fill="${f('url(#tnTube)')}"/>
      <path d="M1376 157 L1436 149 L1490 155 L1490 185 L1436 191 L1376 183 Z" fill="${f('#26262a')}"/>
      <path d="M1424 151 L1431 112 L1443 112 L1440 150 Z" fill="${f('url(#tnTube)')}"/>
      <rect x="1434" y="158" width="44" height="24" rx="3" fill="${f('#b5222c')}"/>
      <circle cx="900" cy="170" r="27" fill="${f('url(#tnCap)')}"/>` + (shadow ? '' : `<circle cx="900" cy="170" r="9" fill="#2a2a2e"/><circle cx="1460" cy="170" r="2.5" fill="#e8e8ea"/>`);
  }

  // The turntable's markup: still drawing (.tn-base), platter (.tn-plat) and record (.tn-rec) that turn, the light on
  // the record (.tn-sheen, still), the tonearm and its shadow, and the HTML controls over the drawing.
  const TN_HTML = `
      <section class="tn" aria-label="Turntable">
        <div class="tn-box">
          <svg class="tn-base" viewBox="0 0 1100 800" aria-hidden="true">
            <defs>
              <linearGradient id="tnBk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2c30"/><stop offset=".06" stop-color="#1d1d20"/><stop offset="1" stop-color="#111113"/></linearGradient>
              <linearGradient id="tnSv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ececef"/><stop offset=".42" stop-color="#c4c4c9"/><stop offset=".58" stop-color="#d6d6da"/><stop offset="1" stop-color="#a2a2a8"/></linearGradient>
              <pattern id="tnBr" width="9" height="3" patternUnits="userSpaceOnUse"><rect width="9" height="1" fill="#000" opacity=".05"/></pattern>
              <filter id="tnBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="12"/></filter>
              <radialGradient id="tnPiv" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f2f2f4"/><stop offset="1" stop-color="#6a6a70"/></radialGradient>
            </defs>
            <rect class="tn-pl" x="4" y="4" width="1092" height="792" rx="30"/>
            <rect class="tn-br" x="4" y="4" width="1092" height="792" rx="30" fill="url(#tnBr)"/>
            <rect class="tn-edge" x="5.5" y="5.5" width="1089" height="789" rx="29" fill="none"/>
            <circle cx="430" cy="418" r="350" fill="#000" opacity=".6" filter="url(#tnBlur)"/>
            <circle class="tn-well" cx="420" cy="400" r="359"/>
            <circle class="tn-ring" cx="78" cy="80" r="42"/>
            <text class="tn-tx" x="78" y="150" text-anchor="middle">SPEAKER</text>
            <text class="tn-tx" x="105" y="700" text-anchor="middle">START · STOP</text>
            <circle class="tn-ring" cx="900" cy="170" r="70"/>
            <circle cx="900" cy="170" r="52" fill="url(#tnPiv)"/>
            <circle cx="900" cy="170" r="40" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/>
            <rect class="tn-ring" x="853" y="617" width="44" height="44" rx="12"/>
            <path class="tn-rest" d="M861 631 h28 v10 a14 14 0 0 1 -28 0 z"/>
            <text class="tn-tx" x="1046" y="356" text-anchor="middle">VOL</text>
            <rect class="tn-slot" x="1040" y="384" width="12" height="312" rx="6"/>
            <path class="tn-tick" d="${Array.from({ length: 9 }, (_, i) => `M1014 ${(392 + i * 37).toFixed(0)}h${i % 4 ? 12 : 20}`).join('')}"/>
            <text class="tn-tx sm" x="1046" y="728" text-anchor="middle">MIN</text>
            <text class="tn-tx sm tn-brand" x="1072" y="778" text-anchor="end">QUARTZ DIRECT DRIVE</text>
          </svg>
          <div class="tn-plat" aria-hidden="true"><svg viewBox="-350 -350 700 700">
            <circle class="tn-rim" r="350"/><circle r="350" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>
            <g class="tn-dots">${tnDots(343, 96, 2.6)}${tnDots(334, 78, 2.6)}</g>
            <circle r="328" fill="#18181a"/>
            <g fill="none" stroke="#222225" stroke-width="7">${[300, 268, 236, 204, 172, 140].map((r) => `<circle r="${r}"/>`).join('')}</g>
            <circle r="7" fill="#c9c9ce"/>
          </svg></div>
          <div class="tn-rec"><svg viewBox="-350 -350 700 700">
            <defs><radialGradient id="tnGr" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="3.4" spreadMethod="repeat"><stop offset="0" stop-color="#151517"/><stop offset=".5" stop-color="#242428"/><stop offset="1" stop-color="#151517"/></radialGradient></defs>
            <circle class="tn-hit" r="330" fill="#0c0c0d"/>
            <circle r="319" fill="url(#tnGr)" pointer-events="none"/>
            <g fill="none" stroke="#0d0d0f" stroke-width="3.5" pointer-events="none"><circle r="276"/><circle r="231"/><circle r="186"/></g>
            <circle r="134" fill="#0f0f11" pointer-events="none"/>
            <g class="tn-lab" pointer-events="none">
              <circle class="tn-paper" r="112"/>
              <path class="tn-rule" d="M-92 -50H92M-110 -2H110M-94 58H94"/>
              <path d="M-40 -96 A104 104 0 0 1 40 -96" fill="none" stroke="#b6453a" stroke-width="2.5"/>
              <text class="tn-ls" y="-66" text-anchor="middle">SIDE A · 33⅓</text>
              <text class="tn-lt" y="-14" text-anchor="middle"></text>
              <text class="tn-la" y="46" text-anchor="middle"></text>
              <circle r="7" fill="#c9c9ce"/><circle r="3" fill="#8a8a90"/>
            </g>
          </svg></div>
          <div class="tn-sheen" aria-hidden="true"></div>
          <div class="tn-arms" aria-hidden="true"><svg viewBox="0 0 1100 800">${tnArmSvg(true)}</svg></div>
          <div class="tn-arm"><svg viewBox="0 0 1100 800">
            <defs>
              <linearGradient id="tnTube" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f6"/><stop offset=".55" stop-color="#8e8e94"/><stop offset="1" stop-color="#cfcfd4"/></linearGradient>
              <linearGradient id="tnCw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d9dd"/><stop offset=".5" stop-color="#6e6e74"/><stop offset="1" stop-color="#a9a9ae"/></linearGradient>
              <radialGradient id="tnCap" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#7c7c82"/></radialGradient>
            </defs>
            ${tnArmSvg(false)}
            <circle class="tn-grab" cx="1452" cy="170" r="52" tabindex="0" role="slider" aria-label="Tonearm: drag to move through the song" aria-valuemin="0"/>
          </svg></div>
          <button class="tn-pw" type="button" aria-label="Choose a speaker" style="${tnBoxStyle(44, 46, 68, 68)}"><i></i></button>
          <button class="tn-ss" type="button" aria-label="Start" style="${tnBoxStyle(40, 712, 130, 58)}"><i></i></button>
          <button class="tn-sp" type="button" data-rpm="33" aria-pressed="true" aria-label="33 RPM" style="${tnBoxStyle(186, 738, 52, 32)}">33</button>
          <button class="tn-sp" type="button" data-rpm="45" aria-pressed="false" aria-label="45 RPM" style="${tnBoxStyle(246, 738, 52, 32)}">45</button>
          <div class="tn-fd" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" style="${tnBoxStyle(1012, 384, 68, 312)}"><i class="tn-fk"></i></div>
          <div class="tn-bub" aria-hidden="true"></div>
        </div>
      </section>`;

  const CARD_HTML = `
    <style>${CARD_CSS}</style>
    <ha-card>
      <div class="dkb" aria-hidden="true"><div class="dk-win"></div></div>
      <canvas id="tape" tabindex="0" role="img"></canvas>
      ${TN_HTML}
      <header class="top"><button class="tdn" type="button" aria-label="Back">${svgIcon('chevDown')}</button><div class="tt"><span class="t1"></span><span class="t2"></span></div><button class="more" type="button" aria-label="More" aria-haspopup="menu">${svgIcon('more')}</button></header>
      <div class="menu" role="menu" hidden><button type="button" role="menuitem" data-act="recent">Recently played</button><button type="button" role="menuitem" data-act="fs">Full screen</button><div class="mh" role="presentation">Theme</div><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="default">Cassette</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="tape_recorder">Tape Recorder</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="turntable">Turntable</button><button type="button" role="menuitemcheckbox" aria-checked="false" data-act="finish">Silver finish</button></div>
      <button class="dmore" type="button" aria-label="More" aria-haspopup="menu" aria-expanded="false">${svgIcon('more')}</button>
      <button class="fsx" type="button" aria-label="Exit full screen">${svgIcon('fsOff')}</button>
      <div class="ctl" role="toolbar" aria-label="Playback controls">
        <div class="np"><div class="art"><img alt="" hidden></div><div class="tx"><div class="ti">Not playing</div><div class="ar"></div><div class="q" hidden>Lossless</div><div class="dev" hidden></div></div><button class="lk" type="button" aria-label="Save to your favourites" data-tip="Save to your favourites" hidden>${svgIcon('heart')}</button><button class="shr" type="button" aria-label="Share" hidden>${svgIcon('share')}</button></div>
        <div class="mid">
        <div class="btns">
        <button class="sh" type="button" aria-label="Shuffle" aria-pressed="false">${svgIcon('shuffle')}</button>
        <button class="pv" type="button" aria-label="Previous"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM19 5.5v13a.5.5 0 0 1-.78.42L9.5 12.42a.5.5 0 0 1 0-.84l8.72-6.5A.5.5 0 0 1 19 5.5z"/></svg></button>
        <button class="pp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button>
        <button class="nx" type="button" aria-label="Next"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5.5v13a.5.5 0 0 0 .78.42l8.72-6.5a.5.5 0 0 0 0-.84L5.78 5.08A.5.5 0 0 0 5 5.5z"/></svg></button>
        <button class="rp" type="button" aria-label="Repeat" aria-pressed="false">${svgIcon('repeat')}</button>
        </div>
        <div class="prog off"><span class="tc cur">-:--</span><div class="bar" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0"><div class="fill"></div><div class="knob"></div></div><span class="tc tot">-:--</span></div>
        </div>
        <div class="ext">
          <button class="mic" type="button" aria-label="Lyrics" aria-pressed="false">${svgIcon('mic')}<span class="pl"><b>Lyrics</b><span class="plt"></span></span></button>
          <button class="qb" type="button" aria-label="Queue" aria-pressed="false">${svgIcon('queue')}</button>
          <button class="cb" type="button" aria-label="Connect to a device" aria-pressed="false">${svgIcon('connect')}<span class="pl cbt"></span></button>
          <div class="vol" hidden><button class="vb" type="button" aria-label="Mute">${svgIcon('volHigh')}</button><div class="bar vbar" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="fill"></div><div class="knob"></div></div></div>
          <button class="fsb" type="button" aria-label="Full screen" aria-pressed="false">${svgIcon('fsOn')}</button>
        </div>
      </div>
      <div class="toast" role="status" aria-live="polite"></div>
      <div class="pg"><div class="pgs"></div><div class="pgc">
        <section class="pgl" role="button" tabindex="0" aria-label="Lyrics: open full screen" hidden><div class="pgh"><h3>Lyrics</h3><button class="pglx" type="button" aria-label="Full-screen lyrics">${svgIcon('expand')}</button></div><div class="pglb"><div class="pgll"></div></div></section>
        <section class="pgq" aria-label="Next in queue" hidden><div class="pgh"><h3>Next in queue</h3><button class="pgqo" type="button">Open queue</button></div><div class="ql pgql"></div></section>
        <section class="pgd" aria-label="Playing on" hidden><div class="pgh"><h3>Playing on</h3></div><div class="pgdr"><span class="pgdi">${svgIcon('connect')}</span><div class="pgdt"><b></b><span></span></div><button class="pgdo" type="button">Devices</button></div></section>
      </div></div>
      <section class="home" aria-label="Home"><div class="hmh"><h2 class="hmg">Good evening</h2><button class="hmp" type="button" aria-label="Choose a speaker">${svgIcon('connect')}<span></span></button></div><div class="hmb"></div><div class="hmmini" role="button" tabindex="0" aria-label="Open the player"><img alt="" hidden><div class="hmmt"><b></b><span></span></div><button class="hmmpp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div></section>
      <section class="lyv" aria-label="Lyrics"><div class="sc"><div class="lines"></div></div><div class="one" role="button" tabindex="0" aria-label="Open full-screen lyrics" aria-live="off"></div><button class="lyx" type="button" aria-label="Full-screen lyrics">${svgIcon('expand')}</button></section>
      <div class="qdim"></div>
      <aside class="qp cp" aria-label="Connect to a device">
        <div class="qh">
          <div class="grip" aria-hidden="true"></div>
          <span class="cic" aria-hidden="true">${svgIcon('connect')}</span>
          <h2 class="ttl">Connect</h2>
          <button class="qx" type="button" aria-label="Close Connect">${svgIcon('close')}</button>
        </div>
        <div class="ql"></div>
        <div class="cfoot"><div class="cvs"></div><span class="pct"></span></div>
      </aside>
      <aside class="qp qu" aria-label="Queue">
        <div class="qh">
          <div class="grip" aria-hidden="true"></div>
          <div class="tabs" role="tablist">
            <button class="tab on" type="button" role="tab" data-tab="queue" aria-selected="true">Queue</button>
            <button class="tab" type="button" role="tab" data-tab="recent" aria-selected="false">Recently played</button>
          </div>
          <button class="qx" type="button" aria-label="Close queue">${svgIcon('close')}</button>
          <div class="qtop"><button class="qdn" type="button" aria-label="Close queue">${svgIcon('chevDown')}</button><div class="qtt"><span class="qt1">Queue</span><span class="qt2"></span></div><button class="qclr" type="button" hidden>Clear all</button></div>
        </div>
        <div class="ql"></div>
        <div class="qmini"><div class="art"><img alt="" hidden></div><div class="tx"><div class="ti"></div></div>
          <button class="mpv" type="button" aria-label="Previous"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM19 5.5v13a.5.5 0 0 1-.78.42l-8.72-6.5a.5.5 0 0 1 0-.84l8.72-6.5a.5.5 0 0 1 .78.42z"/></svg></button>
          <button class="mpp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button>
          <button class="mnx" type="button" aria-label="Next"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM5 5.5v13a.5.5 0 0 0 .78.42l8.72-6.5a.5.5 0 0 0 0-.84L5.78 5.08A.5.5 0 0 0 5 5.5z"/></svg></button>
          <div class="mbar"><i></i></div></div>
      </aside>
      <div class="lyr" aria-hidden="true"></div>
      <section class="lyf" aria-label="Lyrics, full screen" aria-hidden="true" inert>
        <header class="lfh"><button class="lfdn" type="button" aria-label="Close lyrics">${svgIcon('chevDown')}</button><div class="lft"><b></b><span></span></div><span></span></header>
        <div class="lfsc"><div class="lfl"></div></div>
        <footer class="lff">
          <div class="prog lfp off"><span class="tc cur">-:--</span><div class="bar" role="slider" tabindex="0" aria-label="Song position" aria-valuemin="0"><div class="fill"></div><div class="knob"></div></div><span class="tc tot">-:--</span></div>
          <div class="lfb"><button class="lfpp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button><button class="lfshr" type="button" aria-label="Share" hidden>${svgIcon('share')}</button></div>
        </footer>
      </section>
      ${DECK_HTML}
      <main class="stage">
        <div class="cta">
          <a class="g main" id="make" href="${DEFAULTS.button_url}" target="_blank" rel="noopener">
            <span class="lens"></span><span class="core"></span><span class="light"></span><span class="spec"></span>
            <span class="lab">${DEFAULTS.button_text}</span>
          </a>
        </div>
      </main>
      <footer class="foot">
        <a class="credit" href="https://bichakhchyan.com/" target="_blank" rel="noopener">Built by Lucy Bichakhchyan<svg class="bling" viewBox="0 0 8 8" aria-hidden="true"><path d="M4 0c.3 2.4 1.6 3.7 4 4-2.4.3-3.7 1.6-4 4-.3-2.4-1.6-3.7-4-4 2.4-.3 3.7-1.6 4-4z"/></svg></a>
      </footer>
      <div class="tip" aria-hidden="true"></div>
    </ha-card>`;


  // ---------- 5b. visual editor (v10, phase 4) ----------

  // Words for the editor's fields (label, helper line).
  const EDITOR_TEXT = {
    entity: ['Media player', 'Leave empty to follow whichever player is playing.'],
    controls: ['Show controls', ''],
    extra_buttons: ['Extra buttons', 'Lyrics, queue, Connect, volume, full screen'],
    lyrics: ['Lyrics', 'Looks songs up on lrclib.net'],
    color_from_art: ['Colours from the cover', ''],
    label_from_track: ['Song on the label', ''],
    page_fullscreen: ['Full screen on iPhone', 'Hides the Home Assistant header'],
    home: ['Home screen on phones', 'Music Assistant playlists and albums when nothing plays'],
    phone_layout: ['Phone layout', 'Spotify-style screen on a phone held upright'],
    theme: ['Theme', 'Tape Recorder is for phones; each browser can change it in the ⋯ menu'],
    turntable_finish: ['Turntable finish', 'Black or silver'],
    source: ['Source', ''],
    height: ['Height', 'Outside panel views, e.g. 460px'],
    label_a: ['Label side A', 'Shown when nothing plays'],
    label_b: ['Label side B', ''],
    connect_include: ['Always list in Connect', ''],
    connect_exclude: ['Never list in Connect', ''],
    cover_desktop: ['Cover the M3 desktop icons', 'M3 RetroBoot panel views'],
  };
  // The true / false options the editor shows (default on).
  const EDITOR_TOGGLES = ['extra_buttons', 'lyrics', 'color_from_art', 'label_from_track', 'page_fullscreen', 'phone_layout', 'home'];

  // The ha-form layout: player, controls, toggles, then an Advanced fold (source, sizes, labels, Connect lists).
  // ipod / webamp sources and the desktop option appear only when M3's add-on is loaded.
  function editorSchema() {
    const m3 = SOURCES.list.size > 0;
    const opt = (v, l) => ({ value: v, label: l });
    const sources = [opt('auto', 'Automatic'), opt('entity', 'Media player only')]
      .concat(m3 ? [opt('ipod', 'iPod only'), opt('webamp', 'Winamp only')] : []).concat([opt('always', 'Always spin (no player)')]);
    const players = { entity: { multiple: true, filter: { domain: 'media_player' } } };
    return [
      { name: 'entity', selector: { entity: { filter: { domain: 'media_player' } } } },
      { name: 'controls', selector: { select: { mode: 'dropdown', options: [opt('auto', 'Automatic (fade while playing)'), opt('tap', 'On tap'), opt('always', 'Always'), opt('off', 'Never')] } } },
      { name: 'theme', selector: { select: { mode: 'dropdown', options: [opt('default', 'Cassette'), opt('tape_recorder', 'Tape Recorder'), opt('turntable', 'Turntable')] } } }, // v11.5, v11.16
      { name: 'turntable_finish', selector: { select: { mode: 'dropdown', options: [opt('black', 'Black'), opt('silver', 'Silver')] } } }, // v11.16
      { type: 'grid', name: '', flatten: true, schema: EDITOR_TOGGLES.map((n) => ({ name: n, selector: { boolean: {} } })) },
      { type: 'expandable', name: '', flatten: true, title: 'Advanced', schema: [
        { name: 'source', selector: { select: { mode: 'dropdown', options: sources } } },
        { name: 'height', selector: { text: {} } },
        { type: 'grid', name: '', flatten: true, schema: [{ name: 'label_a', selector: { text: {} } }, { name: 'label_b', selector: { text: {} } }] },
        { name: 'connect_include', selector: players },
        { name: 'connect_exclude', selector: players },
      ].concat(m3 ? [{ name: 'cover_desktop', selector: { boolean: {} } }] : []) },
    ];
  }

  // The card's visual editor: Home Assistant's own ha-form. Options left at their default are kept out of the
  // YAML, so a card stays as short as `type` + `entity`.
  class Cassette3dCardEditor extends HTMLElement {
    // Receives the card's config from the editor.
    setConfig(config) { this._config = { ...(config || {}) }; this._render(); }

    // Receives Home Assistant (for the player picker).
    set hass(h) { this._hass = h; if (this._form) this._form.hass = h; }

    // Builds the form once, then only updates its data.
    _render() {
      if (!this._config) return;
      if (!this._form) {
        this._form = document.createElement('ha-form');
        this._form.computeLabel = (f) => (EDITOR_TEXT[f.name] || [f.name])[0];
        this._form.computeHelper = (f) => (EDITOR_TEXT[f.name] || [])[1] || '';
        this._form.addEventListener('value-changed', (e) => this._changed(e.detail.value));
        this.appendChild(this._form);
      }
      const data = { controls: 'auto', source: 'auto', cover_desktop: true, ...this._config };
      EDITOR_TOGGLES.forEach((n) => { if (data[n] === undefined) data[n] = true; });
      this._form.hass = this._hass;
      this._form.schema = editorSchema();
      this._form.data = data;
    }

    // Sends the new config to the card editor, without options that are at their default or empty.
    _changed(v) {
      const out = { ...v };
      Object.keys(out).forEach((k) => {
        const x = out[k];
        if (x === '' || x == null || (Array.isArray(x) && !x.length) || (k !== 'type' && k !== 'entity' && DEFAULTS[k] === x)) delete out[k];
      });
      out.type = this._config.type || 'custom:cassette-3d-card';
      const ordered = { type: out.type, ...out };
      this._config = ordered;
      this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: ordered }, bubbles: true, composed: true }));
    }
  }

  // ---------- 6. registration ----------

  Cassette3dCard.kbps = mp3Kbps; // debugging: el.constructor.kbps(url)

  // Registers the element once, even if the resource loads twice.
  if (!customElements.get('cassette-3d-card')) customElements.define('cassette-3d-card', Cassette3dCard);
  // Registers the visual editor once.
  if (!customElements.get('cassette-3d-card-editor')) customElements.define('cassette-3d-card-editor', Cassette3dCardEditor);

  // Adds the card to Lovelace's card picker.
  window.customCards = window.customCards || [];
  if (!window.customCards.some((c) => c.type === 'cassette-3d-card')) {
    window.customCards.push({
      type: 'cassette-3d-card',
      name: 'Cassette 3D Card',
      description: 'A clear 3D cassette that plays along with any media player: lyrics, queue, Connect and Spotify-style controls.',
      preview: true,
      documentationURL: 'https://github.com/tran-vincent/cassette-3d-card',
    });
  }

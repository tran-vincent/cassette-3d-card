/**
 * ============================================================================
 * DEVELOPER NOTES — cassette-3d-card.js (v11.88, standalone 1.1)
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
 *   THIS FILE is the readable source: src/cassette-3d-card.js in the GitHub repo.
 *   It is not installed; the build (see BUILD below) makes the files in dist/.
 *   Files in /config/www/cassette-3d-card/ (everything in the repo's dist/):
 *     cassette-3d-card.js     the card as browsers load it: built from this file,
 *                             minified (never edit it by hand). Resource:
 *                             /local/cassette-3d-card/cassette-3d-card.js?v=...
 *     *.js.gz                 gzip copies of the two built .js files. Home
 *                             Assistant's web server sends these instead of the .js
 *                             to browsers that accept gzip, so they are rebuilt with it.
 *     three.module.min.js     three.js r149 (MIT), trimmed by the build to the
 *                             classes this card uses (THREE.X), minified ES module, loaded
 *                             with import() the first time a card connects, so
 *                             dashboards without this card never download it.
 *                             It is private to this card (no window.THREE), so
 *                             it cannot clash with other cards' three.js.
 *     fonts/                  Reenie Beanie (label handwriting) and Geist 500/600
 *                             (button and credit), both SIL OFL 1.1, from Fontsource.
 *                             v11.5: Tiny5 400/700 (Latin, Latin Extended,
 *                             Vietnamese; the Tape Recorder deck), SIL OFL 1.1,
 *                             loaded only when the deck shows.
 *   Outside servers the card asks (nothing else leaves Home Assistant):
 *     lrclib.net        lyrics, by title / artist / album / length (see LYRICS; lyrics: false stops it)
 *     en.wikipedia.org  artist biographies, by artist name, plus a free-licence photo from
 *                       upload.wikimedia.org (see ARTIST BIO; artist_bio: false stops it)
 *   Covers come from Home Assistant. Not managed by the M3 Extensions Manager, so it has no
 *   Extensions Manager id.
 *   Optional integrations it uses when present: Music Assistant (queue, home screen, like, sleeve,
 *   track numbers), Browser Mod (This Browser), mass_queue (queue row Move to next / Remove).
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
 *   - Which player (_entityId): (v11.23) a speaker the card just started from
 *     the home screen or Jump back in (_followStarted, el._started; memory
 *     only, kept while it starts, plays or is paused and through the gap
 *     between songs, dropped 4 s after it stops), else the one picked in
 *     Connect (localStorage c3d-follow; Connect's "Automatic" row, _unpick,
 *     forgets it), else config entity, else the playing one that started most
 *     recently (kept while it plays), else the one paused most recently with
 *     a song on it (v10.1), else the first one that is on. Automatic never
 *     picks another browser's Music Assistant player (v11.26, _canFollow). Candidates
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
 *     open (_maQueueFor, cached in el._maq). Upcoming tracks can jump to their
 *     queue item when Music Assistant exposes play_queue_item. Other players: Now playing only.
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
 *     Now Playing From …", Clear all for Music Assistant queues (it stops the music too) =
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
 *   (v11.52) Upright phone: the header is one line (the player's name); once the controls scroll under it, it turns
 *   into a mini player like Spotify's (host attribute topmini; .tmini: title over the artists (v11.106, no source line), ⊕,
 *   play / pause and a thin progress line; a tap on the song scrolls back up). Phones show the time left.
 *   (v11.42) Spotify scale: host attribute "spx" (upright phone, not the deck) and --u = min(card width / 375,
 *   card height / 647), Spotify's iPhone SE screen in points. The CSS block "Spotify-scaled upright phone" at the
 *   end of CARD_CSS sizes the song row, progress bar, buttons, the row under them and the card peek (41 pt) in
 *   Spotify points x --u. Background: a gradient from the cover's hue at 44% lightness to 21% (--c3d-bg-top /
 *   --c3d-bg-bot), as Spotify's. Connect row: "<device> • <source>" in green with a speaker icon while a song plays.
 *   (v11.40) Every theme but the Tape Recorder deck: no bottom row; Connect + the song's source under shuffle and
 *   Queue under repeat (.npx; v11.41: the lyrics microphone left of Queue), a + / green tick for favourites, no source line under the artist, and the page's
 *   first card peeking in at the bottom (see DEFAULT THEME, v11.39). --c3d-nav-h is then 0.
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
 *   (v11.49) The bottom row is now the upright phone's .npx row: a Connect pill on the left ("<device> • <source>",
 *   green while a song plays, ICONS.speakerBox), the lyrics microphone (on / off only; grey / white / green) and
 *   Queue at the right end. Full screen is in the ⋯ menu.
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
 *   name + artist) and the card follows that speaker while it plays (v11.23). Rows that are empty hide.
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
 *   once it plays, and the card follows that player while it plays (v11.23). Offered for LAST_DAYS.
 *
 * THIS BROWSER (v11.13)
 *   With Browser Mod, Connect lists "This Browser" first: the Browser Mod media
 *   player whose browserID attribute matches window.browser_mod.browserID
 *   (thisBrowser()). Music Assistant plays to it through its own copy of that
 *   player (maTwin; the queue moves there like to any speaker). It is the
 *   default for starting music (home screen tiles) and the device the card
 *   shows when nothing plays anywhere and nothing is picked (_entityId,
 *   _thisBrowserTarget). A browser Browser Mod has not registered shows greyed
 *   "Register this browser in Browser Mod". Other browsers stay out of the
 *   list: their Browser Mod players (CONNECT_SKIP browser_mod) and, v11.25,
 *   their Music Assistant copies (_speakers: any Music Assistant player that
 *   maTwin pairs with a Browser Mod player; connect_include brings one back).
 *   (v11.24) This browser's own Music Assistant copy is left out of the
 *   speakers too (it is the This Browser row). Its copy is found
 *   by name, else by the Music Assistant player ID in the stream link Browser
 *   Mod last played (maTwin), else <browser player>_ma / _2.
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
 *     the cover's colour, one sung line above the current one (both whole,
 *     like Spotify); a tap opens the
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
 *     the canvas; the scene faces the cassette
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
 *   the 3D cassette is hidden (setTapeVisible(false)).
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
 *   - Finish: black, silver, or oak, cycled from the ⋯ menu's Turntable entry
 *     (localStorage c3d-tn-finish), else the turntable_finish option.
 *   - Stacking: .tn is z-index 2 (desktop), 5 on phones while the page is not
 *     scrolled (above .pg, so its buttons take taps; the plinth itself lets
 *     touches through to scroll), hidden under the phone queue / Connect
 *     sheets and the home screen. Classes are all tn-… (.tt is the top title).
 *
 * CD PLAYER THEME (v11.21)
 *   theme: cd_player (or Theme → CD Player in the ⋯ menu) shows a top-loading
 *   CD player in every layout, drawn in HTML / CSS (no three.js): host
 *   attribute "cd-player", section .cd-player, placed in the cassette's frame
 *   (_placeCd). _paintCd follows the song: title / artist, .playing, and at
 *   the start of each song the cover fills the disc window for
 *   CD_COVER_HOLD_MS (3 s; .cover-on, _showCdCover; once per song and cover).
 *   - Display (_paintCdNumber → _renderCdNumber → _setCdReadout →
 *     _refreshCdReadout → _renderCdDisplay): the album track number 01-99 as
 *     segment digits (CD_DIGITS). From media_track_number, else Music
 *     Assistant (_songInfo trackNumber, else the album's track list via
 *     _albumSleeveTracks; up to 3 tries, 3 s apart); "--" unknown, "NO" no
 *     disc, "**" while buffering or the cover shows (reading disc).
 *   - Touch (_bindCd): tap the disc = show / hide the cover; swipe left on
 *     the disc window = next song (v11.61: touch and mouse: the disc or the cover follows the finger / pointer inside
 *     the window, which clips it (.cd-sliding); left = next, right = previous, _cdSlide; press and hold CD_HOLD_MS
 *     = pause until let go, only when it was playing, _cdHoldStart / _cdHoldEnd; v11.62: while held, turning the
 *     finger around the disc scrubs, clockwise forward, CD_SCRUB_TURN_S per turn, the disc turns with it and .cd-bub
 *     shows the time; letting go seeks there once and plays: _cdScrubStart / _cdScrubMove / _cdScrubEnd); in full screen a tap on empty space shows
 *     the controls (the canvas that normally takes it is hidden).
 *   - Finish (CD_FINISHES): clear, black, white, neon_yellow, neo_blue. Picked by tapping CD Player again in the ⋯
 *     menu (cycles; localStorage c3d-cd-finish), else the cd_finish option.
 *     CSS: .cd-player[data-finish="…"]. Classes are all cd-….
 *
 * HOME SCREEN ADDITIONS (v11.21)
 *   - Filter chips (.hmfilters: All, Playlists, Albums, Artists, Podcasts,
 *     Radio; _homeFilter). On the phone a filtered grid pages in more with
 *     "Show more" (_loadPhoneHomeGrid, _paintPhoneHomeGridPager).
 *   - Search (.hmsearch; a new prompt from HOME_SEARCH_PROMPTS each time the
 *     home screen opens) and shelves (_openHomeShelf: one kind, sorted and
 *     searchable, HOME_BROWSE_LIMIT per page through _requestLibraryPage =
 *     music_assistant.get_library with offset / order_by / search;
 *     _homeBrowseRequest gives up after 12 s). The browse pane (.hmbrowse,
 *     _showHomeBrowse / _drawHomeBrowse / _backHomeBrowse / _closeHomeBrowse)
 *     stacks: home → shelf → preview.
 *   - Previews (desktop, albums and playlists: _openHomePreview,
 *     _loadHomePreview via media_player/browse_media): the tracks, Play all,
 *     and Play next / Add to queue (_queueHomePreview: play_media enqueue
 *     next / add).
 *   - Pins (_homePins, _toggleHomePin, _homePinButton, _drawHomePins): pin
 *     any library item; pinned items lead their rows and get a row of their
 *     own ("Pins" on phones, "Made For You" on computers: _madeForYouItems). Kept per browser (c3d-home-pins); the old
 *     c3d-home-featured-playlists list is moved into it once and removed.
 *     Desktop shows them in a side panel that folds (c3d-home-panel-collapsed).
 *   - Covers: _paintHomeArtwork (initials on a little tape when there is no
 *     cover) with a Spotify / Qobuz / local badge (_homeCoverProvider).
 *   - Starting a tile (_startHomePlayback → _finishHomePlayback): the tile
 *     stays busy until the speaker really plays it, then the card follows it.
 *   - Phone navigation: swipe the player down (or the Home button) to slide
 *     it away to the home screen (_dismissPhonePlayer); the bottom row turns
 *     into Home / Search / Queue / Devices there (_paintHomeNav), with a mini
 *     player and its progress (_paintHomeMiniProgress).
 *   - Desktop keys (_desktopHomeKey): / search, Esc back, ← → between tiles.
 *
 * ALBUM SLEEVE (v11.21)
 *   Desktop: the cover opens a <dialog> sleeve (_openAlbumSleeve) with the
 *   cover, album, "Artist · Year" (_albumSleeveByline) and the track list
 *   (_albumSleeveTracks: media_player/browse_media on the Music Assistant
 *   player, cached for the last album), the song playing marked
 *   (_syncCurrentTrackMarkers). Phone: the same as a card on the page under
 *   the player (_paintPhoneAlbumSleeve). _fillAlbumSleeve fills either.
 *
 * ARTIST BIO (v11.21)
 *   artist_bio (default true): the first 3 sentences of the artist's English
 *   Wikipedia page and its free-licence photo, with a "Read more on
 *   Wikipedia" link. Phone: a card on the page under the player once it is
 *   scrolled (_paintArtistBio). Desktop: an info button by the song opens a
 *   panel (_bindDesktopArtistBio, _paintDesktopArtistBio,
 *   _closeDesktopArtistBio). _lookupArtistBio asks the Wikipedia API
 *   (credentials omitted, no referrer, 7.5 s timeout) and keeps only pages
 *   whose lead mentions music (singer, band, rapper …), so a place or another
 *   person with the same name is skipped. Cached per artist for the page
 *   (ARTIST_BIO_CACHE, the last ARTIST_BIO_LIMIT = 32); failed lookups are
 *   not cached. Names over 150 characters or with | are not looked up.
 *
 * LOCK-SCREEN AND MEDIA KEYS (v11.21)
 *   _syncMediaSession puts the followed song (title, artist, album, cover) in
 *   navigator.mediaSession and wires play / pause / previous / next to the
 *   card (MEDIA_SESSION_ACTIONS). One card per page owns it
 *   (mediaSessionOwner); _clearMediaSession gives it up when the song goes or
 *   the card leaves the page. Previous / next from This Browser's Browser Mod
 *   player go to its Music Assistant queue when that is what plays
 *   (_skipTarget).
 *
 * CONFIRMED PLAY / PAUSE (v11.21)
 *   Every play / pause button (_bindTransport: player, mini players, lyrics
 *   sheet, home mini player, turntable) records what it showed when pressed
 *   and sends one media_play / media_pause (_requestTransport, _sendTransport).
 *   The button is aria-busy until Home Assistant shows the player in the new
 *   state with the same song (_checkTransport, _transportTrack); after 6 s
 *   without that a toast says to try again (_finishTransport). No retries and
 *   no second call while one is waiting.
 *
 * QUEUE EXTRAS (v11.21)
 *   Music Assistant queue rows can be tapped to jump there (_playQueueItem:
 *   music_assistant.play_queue_item). With the mass_queue integration each
 *   row gets a ⋯ menu with Move to next / Remove (_appendQueueEdit). A summary
 *   under the list gives the number of songs and the time left
 *   (_appendQueueSummary). The phone sheet can be dragged to full height
 *   (_setPhoneQueueExpanded, _dragPhoneQueue).
 *
 * DEFAULT THEME: COVER ART (v11.33)
 *   theme: default (or Theme → Default in the ⋯ menu) is a big cover above the controls, Spotify style, in
 *   every layout. The 3D cassette that used to be the default is now theme: cassette. Host attribute
 *   "art-theme" (_arrange → _placeArt); the canvas is hidden and three.js is never loaded for this theme
 *   (_tapeVisible stays false).
 *   - Size (_placeArt, in the cassette's frame): upright phone 77.6% of the card's width (Spotify on a 375 pt
 *     iPhone: 291 pt), as much of the room between the top bar and the song row as there is (8 px kept), centred
 *     there; sideways the left half; desktop (v11.34, measured from Spotify's desktop full-screen view): 65% of
 *     the height above the controls, its centre 53.7% of the way down, at most 80% of the width (in a side-panel
 *     view: the old fit, 80% of the width / 86% of the height of the frame).
 *     Corners 1.4% round, a soft drop shadow. On the upright phone the cover (.art-box) lives in the page that
 *     scrolls (.pgs, like the controls) so it scrolls with it natively; elsewhere in section .art-player.
 *   - (v11.34) Desktop: the song title top left (.art-title, Geist 700 16px, in line with the ⋯ button), shown
 *     and hidden with the controls like ⋯; corners 2.2% round there (Spotify's desktop cover).
 *   - The small cover in the song row is hidden on phones (:host([art-theme][phone] / [land]) .np-cover): the big
 *     one says the same. Computers show it (v11.88 on the home screen, v11.96 on Now Playing too, like the other
 *     themes), and it opens the album sleeve there.
 *   - Cover (_paintArt): _artFor(src), else the saved song's cover for Jump back in (v11.92: not dimmed). A new picture is
 *     loaded off screen first (_artLoad), so the old one stays until it is ready; no picture: a note on grey.
 *   - Touch (_bindArt): swipe right to left = next song, left to right = previous; the cover follows the
 *     finger and ART_SWIPE_PX (or a quick flick) skips: it slides out and back in (_artSlide). Up / down
 *     drags still scroll the page. Tap / click / Enter opens the viewer. The canvas that normally takes taps
 *     is hidden, so a tap on empty space shows / hides the controls (where they can fade).
 *   - Viewer (<dialog class="art-view">, showModal: the top layer, above Home Assistant's header and the
 *     controls): black with a soft grey glow behind the cover, the cover 89.6% of the screen's width (capped by
 *     its height), a thin ✕ (no circle, v11.34) centred 38 px from the top-left corner, Esc closes.
 *     (v11.35) While open the dialog sits in its own host on document.body (div.c3d-art-view-host, shadow root
 *     with ART_VIEW_CSS, _artViewHost), taken off again on close; focus rings show only after a key press.
 *     (v11.36) Closing it shows the controls again (in full screen they had faded behind it).
 *   - (v11.39; v11.40: every theme but the Tape Recorder deck, see PHONE LAYOUT) Phone held upright, Spotify's layout: the bottom row (Home / Queue / Connect / Full screen) is hidden
 *     (Home is the ⌄ button, Full screen is in ⋯); under shuffle a Connect button with where the song comes from
 *     (_trackSourceName; the icon is green while it plays on another device), under repeat Queue (.npx,
 *     filled in _paintDevice; they press the hidden bottom row's buttons). The like button is a + in a circle, or a
 *     green circle with a tick for a favourite (_paintLike). No source line under the artist (.np .dev.src). The
 *     page's first card shows 52 px at the bottom (.pgs is that much shorter) as a hint to scroll.
 *   - (v11.38) On a phone held upright the controls never fade in this theme, full screen included (_phoneFixed).
 *     _openArtView / _closeArtView; zoom state el._az { s, tx, ty } drawn by _artApply.
 *     Touch: two fingers pinch to zoom and, while they stay down, moving them moves the picture (the spot
 *     under the fingers stays under them); lifting a finger springs it back, as Spotify does. A swipe down
 *     with one finger closes. Mouse: click zooms to ART_ZOOM_CLICK at that spot, click again to go back; the
 *     wheel (or a trackpad pinch) zooms 1 to ART_ZOOM_MAX; while zoomed the picture follows the mouse, so the
 *     pointer's spot on the cover is the part shown (_artHoverPan). A click beside the cover closes.
 *
 * LIKED SONGS (v11.55)
 *   liked_songs (default true): the home screen's grid starts with a Liked Songs tile (gradient + heart, .hm-liked),
 *   like Spotify's. It plays Music Assistant's built-in "All favorited tracks" playlist, which collects the songs
 *   favourited with the ⊕ (Music Assistant's "Favorite current song" button). The playlist is found once per home
 *   load by name (get_library search, _homeLoad → home.liked); liked_songs_uri sets it instead. It can be pinned
 *   like any playlist. Hidden while a filter other than All is on, or a search that does not match it.
 *
 * BROWSE ALL (v11.71)
 *   browse_all (default true): a Spotify-like "Browse all" page over the home screen (view.cats in the browse pane,
 *   .hmcats). Opened by the drawer button at the right end of the desktop search box (.hmsearch-browse) or the
 *   phone's Search tab (_openBrowseAll). Colourful tiles (BROWSE_COLOURS) with a tilted cover in the corner:
 *   - Your library: Liked Songs (preview on computers, plays on phones), Recents (every loaded recent item),
 *     Playlists, Albums, Artists, Podcasts, Radio (their Show all shelves); only kinds with items.
 *   - Genres & moods: browse_categories (strings, or { name, query, color }) or browseDefaults() (Happy Holidays
 *     from Nov 15 to Dec 31). A tile runs music_assistant.search for its query (playlists and albums, library and
 *     streaming services: _browseSearch) and shows the results (view.search: _openBrowseSearch, _loadBrowseSearch).
 *     Each tile's cover is the first matching playlist, looked up once a week per query (c3d-browse-covers,
 *     _loadBrowseCovers). Home Assistant does not pass on Spotify's own categories, so these come from search.
 *   - The page's search box: Enter searches Music Assistant for artists, playlists, albums and songs.
 *   Back goes from a tile's page to Browse all (view.parent, the tile gets focus), then to the home screen.
 *
 * DESKTOP PAGE (v11.58)
 *   Desktop, Default theme, player view, artist_bio on: host attribute "dpage" (_arrange, _dpageOk). The phone's
 *   scrolling page (.pg) is used on the computer too: the cover sits in .pgs and scrolls up with it, the controls
 *   stay at the bottom, and below the first screen About the artist shows as Spotify's card (photo across the top,
 *   the heading over it; _paintArtistBio fills it as on the phone). The other phone cards stay hidden there, and
 *   the "i" button and its panel are not used (_paintDesktopArtistBio hides it). Other desktop themes keep the
 *   "i" button (their scenes would sit under a scrolling page).
 *
 * THEME RESET (v11.22)
 *   While this browser has its own theme pick (localStorage c3d-theme), the ⋯
 *   menu shows "Use card theme (…)": _setTheme(null) forgets the pick so the
 *   card's theme option applies again.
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
 *   A solid, dark background takes its hue from the current cover art and
 *   keeps it when playback pauses. color_from_art: false uses the default.
 *   (v11.43) Every layout but the Tape Recorder deck draws Spotify's gradient over it instead: the cover's hue
 *   at 44% lightness at the top down to 21% (--c3d-bg-top / --c3d-bg-bot, from _syncArt); grey without a cover.
 *   The home screen keeps its own dark background.
 *   (v11.52) The colours come from the cover's main colour (dominantFrom: the most colourful, mid-bright bucket of
 *   similar colours, dark areas skipped), not its most vivid one: top = that colour x 0.7 (at most 60% lightness),
 *   one screen down x 0.35, the lyrics card the same hue at 48% (spotColours). Fitted to Starboy, Relief and Science
 *   Fiction against Spotify's own screen. Covers that cannot be read (CORS) fall back to the old palette.
 *   (v11.50) On the upright phone the gradient scrolls with the page (.pg background, attachment local): the first
 *   screen goes from --c3d-bg-top to --c3d-bg-bot, then it fades to #121212 over 200 pt, as on Spotify.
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
 *             through the M3 add-on's sources; window.browser_mod.browserID
 *             (This Browser, v11.13); navigator.mediaSession (v11.21: lock
 *             screen and media keys; one card per page owns it)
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
 *   localStorage "c3d-theme" (v11.5): default (cover art since v11.33) | cassette (v11.33) | tape_recorder | turntable (v11.16) |
 *   cd_player (v11.21), picked in the ⋯ menu; wins over the theme option on that
 *   browser until "Use card theme" in the ⋯ menu removes it (v11.22).
 *   localStorage "c3d-cd-finish" (v11.21): one of CD_FINISHES (CD Player finish).
 *   localStorage "c3d-home-pins" (v11.21): pinned home items, [{ uri, name, kind,
 *   image, … }] in the order pinned.
 *   localStorage "c3d-home-featured-playlists" (older): read once, moved into
 *   c3d-home-pins and removed.
 *   localStorage "c3d-browse-covers" (v11.71): { query (lower case): { image, at } }, the Browse all genre tile
 *   covers, refreshed after BROWSE_COVER_DAYS.
 *   localStorage "c3d-home-played" (v11.66): home items played from this card, newest first, up to
 *   HOME_PLAYED_MAX: [{ uri, kind, name, image, sub, coverProvider, at }] (the Recents shelf leads with them).
 *   localStorage "c3d-home-panel-collapsed" (v11.21): "true" when the desktop pins
 *   panel is folded.
 *   localStorage "c3d-tn-finish" (v11.16): black | silver | oak (turntable finish).
 *   localStorage "c3d-tn-rpm" (v11.16): 33 | 45 (how fast the record turns).
 *   localStorage "c3d-recent" (v9): Recently played, [{ src: ipod | webamp, id,
 *   title, artist, art, at }], newest first, at most 50 (blob: covers not kept).
 *   localStorage "c3d-follow" (v10): the media player picked in Connect (entity
 *   id), shared by the cassette cards in this browser. Connect's "Automatic" row
 *   (v11.23) or removeItem goes back to config entity / automatic. Home tiles and
 *   Jump back in no longer write it (v11.23).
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
 *   theme: default           # v11.33: default = a big cover, Spotify style (see DEFAULT THEME); cassette = the 3D cassette
 *                            # v11.5: tape_recorder = the Tape Recorder deck on phones (see TAPE RECORDER THEME)
 *                            # v11.16: turntable = a record player in every layout (see TURNTABLE THEME)
 *                            # v11.21: cd_player = a CD player in every layout (see CD PLAYER THEME)
 *   turntable_finish: black  # black, silver, or oak
 *   cd_finish: clear         # v11.21: clear, black, white, neon_yellow, neo_blue
 *   artist_bio: true         # v11.21: artist biographies from Wikipedia (see ARTIST BIO)
 *   liked_songs: true        # v11.55: a Liked Songs tile first on the home screen (see LIKED SONGS)
 *   liked_songs_uri: library://playlist/1   # v11.55: optional; the playlist it plays (found by name when left out)
 *   browse_all: true         # v11.71: the Browse all page (see BROWSE ALL)
 *   browse_categories:       # v11.71: optional; replaces the genre and mood tiles
 *     - Jazz
 *     - { name: City Pop, query: city pop, color: "#e8115b" }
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
 *   (scene additions) ........ trackP(), setTrack(), setLabels(), setPlaying(), state()
 *   (card additions) ......... _trackInfo(), _syncPlayer(), _labels(), _cover(), _artFor(), _syncArt()
 *   (controls, v8) ........... mp3Kbps(), _setMq(), _fitMq(), _bindTips(), _tipShow(), _tipHide() (v10), _ctlMode(), _bindControls(), _showControls(), _hideControls(),
 *                              _toggleControls(), _armHide(), _control(), _paintControls()
 *   (lyrics, v8) ............. _syncLyrics(), _lyricTick(), _setLyric(), _placeLyrics()
 *   (v9, module) ............. IS_IOS, fmtTime(), ICONS + svgIcon(), recent (Recently played store), fsSheet()
 *   (v9, scene) .............. placeCamera(), setFrame(), setTapeVisible()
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
 *   (v11.144) ................. Turning the phone with the queue / Connect sheet open redraws it at once (_setPhone /
 *                              _setLand), so the old layout's covers no longer flash; .npc only on the upright phone
 *   (v11.143) ................. The theme covers in the sideways Queue sheet too (cassettes / sleeves / jewel cases; the
 *                              playing song's reels, record or disc turn while playing)
 *   (v11.142) ................. Phone Queue sheet theme covers: Turntable = record sleeve with the record peeking out,
 *                              CD Player = clear jewel case; in the Now playing card the record / a printed disc (--art)
 *                              slides out and spins while playing (c3d-queue-reel)
 *   (v11.141) ................. Sideways Queue sheet: song lengths line up at the right end (.tx flex 1)
 *   (v11.140) ................. Phone Queue sheet: Shuffle lines up with the songs' lengths on the right
 *   (v11.139) ................. Upright phone, cassette theme: the 3D cassette shows again (the page's solid gradient
 *                              (.pg, v11.50) covered the canvas; its first screen is now see-through for that theme)
 *   (v11.135) ................. Sideways phone: no scroll bar in the Queue and Connect sheets either
 *   (v11.134) ................. Phone sheets, second pass against Spotify: Queue title / pill / Next up alignment, Connect
 *                              title, card inset and row gap; no scroll bars; Connect swipes up to full height
 *                              (connect-expanded, _bindSheetDrag; cleared when the view changes)
 *   (v11.133) ................. Phone Queue head: "Playing" + the album in white (.qt2 b), the device in green with its
 *                              icon (.qt3, the Connect source's device); Next up / count in line with the title; the
 *                              Connect list scrolls vertically only
 *   (v11.132) ................. Phone Connect / Queue sheets measured against Spotify's screenshots: Connect title 20 pt
 *                              further in and down, current-device card 7 pt from the sides, name 24 pt, device rows 9 pt
 *                              left; Queue title 15 pt in with "Playing …" (.qt2), Clear all a 30 pt pill, artists 13 pt
 *   (v11.131) ................. Default / Turntable / CD Player themes: square covers (46 pt, 4 pt corners) in the phone
 *                              Queue sheet instead of little cassettes; missing covers are plain grey (rows, tiles, pins)
 *   (v11.130) ................. Sideways full screen: one card-wide tap handler (_bindLandTopTap) shows / hides the top
 *                              bar; _toggleControls ignores that layout so no second path toggles it straight back
 *   (v11.129) ................. Sideways full screen with a cover theme: a tap on the background shows the top bar (the
 *                              tap handler's canWake skipped the sideways layout, so only the cassette's canvas worked)
 *   (v11.128) ................. Sideways phone full screen: the top bar (⌄, album, ⋯) is hidden until a tap shows it for
 *                              4 s (_toggleControls → _revealLandTop, host attribute ltop; stays while the ⋯ menu is open)
 *   (v11.127) ................. Phone full screen (upright and sideways): swipe down exits full screen (fsSwipe in the
 *                              touch handlers that also dismiss the phone player)
 *   (v11.126) ................. Sideways phone full screen: a ⌄ top left (in line with the ⋯ top right) exits full screen
 *                              (_paintTop shows it, the .tdn tap calls _exitFs); both fade with the controls
 *   (v11.125) ................. Cover sticker shows the file type for more songs: _songInfo reads Music Assistant's
 *                              streamdetails / audio_format and the track's provider mappings (mp3, flac, m4a …)
 *   (v11.124) ................. Sideways Queue sheet: only the playing song's row slides (the others keep their "…")
 *   (v11.123) ................. Sideways phone Queue sheet: song titles / artists too long for a row slide back and forth
 *                              (_pingPongText → _pingPong, .ppx)
 *   (v11.122) ................. Phone home screen: search box and refresh button in the filter pills' grey
 *   (v11.121) ................. Sideways phone: Queue sheet and lyrics card line up with the artwork on the left (its top /
 *                              bottom band and side inset; _landFrame sets --c3d-land-t / -b / -in)
 *   (v11.120) ................. Sideways phone lyrics card sized like the Queue sheet (controls hidden while open) with a
 *                              ✕ (.lyc → _setView('cassette')) in place of the full-screen button (.lyx hidden sideways)
 *   (v11.119) ................. Sideways phone lyrics: the .npx row (microphone, Queue, Connect) takes taps again, so
 *                              the microphone closes the lyrics card (v11.118 had let taps through it)
 *   (v11.118) ................. Sideways phone lyrics: the card's full-screen button works (the empty controls box over
 *                              the right half let no taps through; now only its bottom row takes them)
 *   (v11.117) ................. Phone full screen: the album title stays in the top bar while the controls show (fades
 *                              with them); the + no longer flickers on a skip (_paintLike waits 1.5 s before hiding it,
 *                              _syncPhoneLikeCopies)
 *   (v11.116) ................. Phone home screen: the black bottom menu stays visible (and usable) under the Queue and
 *                              Connect sheets, which sit 10 pt above it (--c3d-nav-h)
 *   (v11.115) ................. Phone home screen: no black strip under the Connect sheet (.ctl::before and .home's
 *                              bottom now treat Connect like the Queue)
 *   (v11.114) ................. Phone Connect sheet: same width, bottom gap, corners and glass as the Queue sheet;
 *                              covers the bottom buttons like the queue (hidden there, dim to the bottom)
 *   (v11.113) ................. Phone Connect sheet: the current device's song line slides back and forth when it is
 *                              too long (_pingPong, .cmq, c3d-pp); the sheet redraws when the song changes
 *   (v11.111) ................. Phone Queue sheet sized like Spotify's x --u: 9 / 10 pt insets, 32 pt corners, greyer
 *                              glass; "Queue" 21 pt (not capitals), Clear all a pill, 16 / 14 pt rows, smaller mini player
 *   (v11.110) ................. Phone Connect sheet: sizes measured from Spotify's (title 21, device card name 26,
 *                              rows 15.5 / 13.5, icons 22 / 42 pt) x --u; the ✕ hidden in every phone layout
 *   (v11.109) ................. Phone Connect sheet like Spotify's (_phoneConnect + CSS): "Connect" alone at the top,
 *                              no section titles; the current device a grey card (big name, green bars + song,
 *                              big green icon on the right); the others plain rows without the Wi-Fi / AirPlay icon
 *   (v11.108) ................. Sideways phone lyrics (land): a Spotify card (cover colour, "Lyrics" title and the
 *                              full-screen button on one row), the line just sung flush at the top; the header
 *                              keeps the album's title instead of "Lyrics · song" (_paintTop)
 *   (v11.107) ................. Phone full screen, lyrics card (fs-lyrics-expanded; _tickLyricsView): one sung line
 *                              above the current one, flush at the top like Spotify's card, never cut in half
 *   (v11.106) ................. Phone top-bar mini player (.tmini): Spotify's two lines, title (16 px white) over the
 *                              artists (14 px grey, joined with ", "); the speaker / source line is hidden
 *   (v11.105) ................. Phone lyrics card (_tickPgLyr): one sung line above the current one, flush at the top
 *                              like Spotify; .pglb is position: relative so offsetTop is measured from the box
 *                              (it was measured from .pgc, which scrolled a line too far and cut the top one in half)
 *   (v11.104) ................. Safari after a page refresh: a tile, Jump back in, a queue row or the play button start
 *                              Browser Mod's empty audio player during the click (_blessBrowserAudio), so Safari
 *                              lets Music Assistant's song play when it arrives a moment later (it blocked the first)
 *   (v11.103) ................. _retryStalledStart: idle on any new song counts (a playlist / album / artist tile
 *                              loads its first song, whose id is not the tile's uri)
 *   (v11.102) ................. _retryStalledStart watches from the click (every 0.5 s for 20 s): idle on the asked-for
 *                              song for 1.5 s = ask once more. Music Assistant's answer can come long after the stall.
 *   (v11.101) ................. A song started on a player that was off (this browser's player after a page refresh)
 *                              is asked for once more if the player is still idle 2 s later: Browser Mod drops
 *                              the first one ~20 ms after starting it (_retryStalledStart; tiles and Jump back in)
 *   (v11.100) ................. Queue / Connect open on Now Playing (computers): the cover keeps its size (Spotify's
 *                              65% of the height; the frame's side flag in _arrange / _placeArt), it only shrinks
 *                              when the space beside the panels is narrower than that
 *   (v11.99) .................. Queue / Connect open on Now Playing (computers): the one-line lyrics stay, centred
 *                              under the cover in the space left of the panel (_lyricTick's side views; .lyr right)
 *   (v11.98) .................. Your Library open on Now Playing (computers): the lyric line (.lyr) starts after the
 *                              panel, so it stays centred under the cover as it moves right
 *   (v11.97) .................. Your Library can be shown in full screen too (computers): the library button in the
 *                              bar opens / closes it there like on the normal Now Playing screen (_placeLibDock)
 *   (v11.96) .................. Default theme on computers: the small cover is back in the player bar on Now Playing,
 *                              as in the other themes (phones still hide it)
 *   (v11.95) .................. Computers always show the volume bar left of full screen, as on Spotify: greyed out
 *                              (.vol.off, the last level: _volLast) while the player cannot change it (off for Jump
 *                              back in, or no volume control); phones still hide it (_paintVolume)
 *   (v11.94) .................. The home screen's background stays #121212, the panels' grey (_setHomeTint returns at
 *                              once: HOME_TINT_ON = false). Now Playing in the Default theme has the other themes'
 *                              player bar again (v11.91's Spotify bar there is removed); the home screen keeps it
 *   (v11.93) .................. Desktop home: the search field is Spotify's #1f1f1f (#2a2a2a on hover). _paintHome
 *                              runs _arrange again when desktop-home-controls changes, so --c3d-ctl-h is the 88px bar
 *                              (after a theme switch the panels stopped 100px above it)
 *   (v11.92) .................. Jump back in: the last song's cover, title and artist are no longer dimmed (.art-box.dim,
 *                              .np.ghost keep their classes but show at full brightness), as on Spotify
 *   (v11.91) .................. Now Playing (Default theme, computers): the same Spotify player bar as the home screen
 *                              (black, 88px). Opening a page with a click no longer moves focus to ‹ (no focus ring);
 *                              from the keyboard it still does (_recentPointer, pointerdown time in _pointerAt)
 *   (v11.90) .................. Desktop home: the player bar sized like Spotify's (72px tall, 8px above and below; 56px
 *                              cover, 14px title / 12px artist and status lines, 32px buttons with 16px icons, a 32px
 *                              play button, 11px times, a 93px volume bar; the middle is 40% wide, up to 722px).
 *                              The home screen's scrolling area is its own layer (.hmscroll z-index 0), so tile
 *                              buttons (pins, ticks) stay under the greeting, pills and their backing
 *   (v11.89) .................. Desktop home: the greeting and pills fade in a backing as the tiles scroll under them,
 *                              as on Spotify (.hmain::after, the panel's top colour; --c3d-hm-fade from .hmscroll's
 *                              scroll position, 0 at the top to 1 after 120px; _paintHomeFade). A ResizeObserver on
 *                              .hmfixed runs _placeSheets again when the pills wrap (Queue / Connect open)
 *   (v11.88) .................. Default theme: the small cover in the player bar shows on the home screen (no big cover
 *                              there), as on Spotify; it stays hidden on the Now Playing screen
 *   (v11.87) .................. Desktop home: ‹ › sit where Spotify has them (58px from the card's left, over the library
 *                              column: --c3d-nav-left); the tiles scroll up under the greeting and pills, which are
 *                              see-through (.hmscroll reaches up to the panel's top: --c3d-hm-over)
 *   (v11.86) .................. Desktop home laid out like Spotify's: a black page with the top bar, then three #121212
 *                              panels side by side with 8px gaps, all from just under the bar to the player bar (black):
 *                              Your Library, the main panel (.hmain::before, with the cover-colour tint) and Queue /
 *                              Connect, which now push the main panel narrower. Sheets are solid #121212 everywhere on
 *                              computers (Now Playing too). --c3d-sheet-top / --c3d-main-top from _placeSheets.
 *   (v11.85) .................. Desktop home: Your Library, Queue and Connect run down to the black player bar
 *                              (_placeSheets measures --c3d-sheet-top; the panel gets a top margin)
 *   (v11.84) .................. Your Library is see-through like the Queue / Connect sheets everywhere: the home screen's
 *                              panel too (rgba(18,18,18,.78) + blur), and its chips and search field are light washes
 *   (v11.83) .................. Your Library on the Now Playing screen is a sheet inside the card like Queue and Connect
 *                              (.libsheet, host attribute "libsheet", --c3d-lw): it slides in on the left, the cover
 *                              and title move right (_arrange's frame, _placeArt via _libW), the player bar stays
 *                              full width. The library button in the bar shows / hides it (c3d-lib-open, open by
 *                              default). On the home screen the panel stays in the home screen. Replaces v11.82's
 *                              .libdock beside the card.
 *   (v11.82) .................. Your Library stays on the left on computers, on the Now Playing screen too (.libdock beside
 *                              ha-card, host attribute "libdock": _placeLibDock; option library_panel), except in full
 *                              screen and under 1000px; a name there opens its preview on the home screen. The home
 *                              screen's top colour comes from the song's own cover first (same-site, always readable),
 *                              then the first top-grid cover (_setHomeTint tries each in turn).
 *   (v11.81) .................. Desktop side panel = Spotify's "Your Library": the library icon + title (folds it to a
 *                              column of covers), chips per kind (✕ clears), a search field and Recents / Alphabetical,
 *                              then Liked Songs, your pins (green pin) and everything played, as rows with the cover
 *                              (plays it), name, kind / artists (opens its preview) and a pin button (_drawHomePins,
 *                              _libraryItems, _homeLib). The device button left it (Connect is in the player bar).
 *   (v11.80) .................. Desktop home: the top of the page takes a dark shade of the last played song's cover
 *                              colour (dominantFrom x HOME_TINT), and of a top-grid tile while the mouse is over it,
 *                              as on Spotify (--hm-tint, _setHomeTint); pages over it stay plain. ‹ › have no circle.
 *   (v11.79) .................. Desktop top bar like Spotify's, on the home screen and every page over it: ‹ › (back and
 *                              forward through the pages: _browseFwd, _forwardHomeBrowse, _paintDesktopNav), a round
 *                              Home button (filled white on the home screen) beside the search box, whose drawer button
 *                              is filled white on Browse all. The greeting moves under the bar; Enter in the search box
 *                              searches Music Assistant; typing on a page goes back to the home screen's live filter.
 *                              The pages lose their own back button and Browse all its own search box. ⋯ only shows on
 *                              the Now Playing screen.
 *   (v11.78) .................. Desktop Browse all: the top row (back button, search box) stays put while the tiles scroll
 *   (v11.77) .................. Desktop Browse all: one grid under a "Browse all" heading (your library, then genres)
 *   (v11.76) .................. Browse all tile names break only between words, so "Releases" or "Classical" stay
 *                              whole; they wrap before the cover (a single long word may run over it)
 *   (v11.75) .................. Desktop Browse all / genre pages like Spotify's: a round back button; Browse all's tiles
 *                              four across in a centred column under a pill search box; a genre page has a coloured
 *                              band with a huge title, then one row of covers per kind (name, kind or artists, pin;
 *                              a cover opens its preview) with a plain Show all; Show all is a plain grid of covers.
 *   (v11.74) .................. Phone genre page rows get Show all (a page of up to 48 of that kind: view.flat); the home
 *                              screen's bottom bar: Home is always Home (back to the home screen), and the four
 *                              buttons are grey, white with a filled icon when on (homeOn, searchOn, queueOn, connectOn)
 *   (v11.73) .................. Browse all's search box gets a random prompt (HOME_SEARCH_PROMPTS); phone genre page:
 *                              colour from the very top, title and rows closer together as on Spotify, covers in a
 *                              row line up, and each has the home tiles' pin button (+)
 *   (v11.72) .................. Phone Browse all matches Spotify's Search tab: "Search" with your initial, a white search
 *                              box, short tiles (no heading over your library, "Browse all" over the genres); a genre
 *                              page has its tile's colour fading down, a big title, and rows of covers per kind
 *                              (_drawBrowseSections). Home / Now Playing closes it; Search is lit while it is open.
 *   (v11.71) .................. BROWSE ALL page (see BROWSE ALL): browse_all / browse_categories options, the drawer
 *                              button in the desktop search box, the phone's Search tab opens it
 *   (v11.70) .................. Desktop home: the search box is centred in the greeting's row (it narrows to 180px
 *                              and the greeting gets "…" when the row is short); the selected filter pill is white
 *   (v11.69) .................. Recents shelf gets Show all: every loaded recent item in the same order
 *                              (view.recents: a fixed list like Made For You, pins not moved to the front)
 *   (v11.68) .................. Desktop home: the search box sits in the greeting's row (_placeHomeSearch moves
 *                              .hmsearch-wrap into .hmh; on the phone it goes back into .hmsearch-area)
 *   (v11.67) .................. Desktop home: the recent tiles above the shelves are 2 rows of 4 (8 tiles, Liked Songs
 *                              included; 2 columns when the home is under 760px wide); search box and Jump back in
 *                              span two of those columns
 *   (v11.66) .................. Home: "Recents" shelf below Made For You / Pins (All filter only): playlists, albums,
 *                              artists, radio and podcasts played from this card's home (c3d-home-played, newest
 *                              first), then Music Assistant's last played of each kind taken in turns
 *                              (_homeRecentsItems, _noteHomePlayed). Home Assistant does not pass on Music
 *                              Assistant's own mixed Recently played list, so the order across kinds is a best guess.
 *   (v11.65) .................. Desktop home: the recent tiles grid shows two rows at most (fixed 64px rows,
 *                              clipped), up to 16 tiles so wide windows still fill both rows
 *   (v11.64) .................. CD swipe: any first movement over 4 px cancels the hold (a slow swipe had become a
 *                              pause + scrub); a drag iOS cancels still skips by its last distance; quicker slide
 *   (v11.63) .................. CD swipe is easier: a fifth of the window or a short flick skips; diagonal drags count
 *   (v11.62) .................. CD player: hold, then turn around the disc to scrub (_cdScrubStart / Move / End, .cd-bub)
 *   (v11.61) .................. CD player: drag to skip with the disc following (mouse too, _cdSlide), hold to pause
 *                              (_cdHoldStart / _cdHoldEnd, CD_HOLD_MS)
 *   (v11.60) .................. the desktop "About the artist" button (other themes) uses ICONS.personCircle, not "i"
 *   (v11.59) .................. sideways header: the album icon is mdi:playlist-music-outline
 *   (v11.58) .................. DESKTOP PAGE: dpage, _dpageOk(); _placeArt / _paintArtistBio / _paintDesktopArtistBio use it
 *   (v11.57) .................. _paintLike(): + / green tick in every layout but the deck (no heart flicker on the phone)
 *   (v11.56) .................. sideways header: an album (disc) icon beside the album's title (.top.album, _paintTop)
 *   (v11.55) .................. LIKED SONGS: liked_songs / liked_songs_uri options, home.liked (_homeLoad), first tile in
 *                              _homeDraw (.hm-liked), editor toggle
 *   (v11.54) .................. phone home mini player like Spotify's: .hmmdev (Connect) and .hmmlk (favourite, copied by
 *                              _paintHomeMiniLike), "<device> • <source>" line, --c3d-bg-bot background, smaller cover
 *   (v11.53) .................. _paintTop(): the phone header shows the album's title (the player's name without one)
 *   (v11.52) .................. dominantFrom(), spotColours(): Spotify-like colours from the cover's main colour (page
 *                              top / bottom, the lyrics card: _lyfColour exact); Default cover 31 pt above the title;
 *                              one-line header (spx); scrolled header mini player (.tmini, host attribute topmini,
 *                              _paintMini, --f from _paintProgress); phones show the time left ("-3:47")
 *   (v11.51) .................. _paintBarColour(): the scrolled top bar takes the page's colour under it (--c3d-bar-bg)
 *   (v11.50) .................. upright phone: the gradient is the scrolling page's own background (.pg, attachment
 *                              local; --c3d-pg-h = one screen) and fades to #121212 below the first screen
 *   (v11.49) .................. sideways phone: the .npx row replaces the bottom row (Connect pill, lyrics toggle, Queue);
 *                              _paintPhoneLyricsButton shows the microphone sideways too; _landFrame measures .npx
 *   (v11.48) .................. CSS: the same see-through fade on the full-screen lyrics header (.lfh floats over .lfsc)
 *                              and on the phone home screen's chips bar (.hmfixed)
 *   (v11.47) .................. CSS: the scrolled top bar fades out (gradient + .top::after 32 pt below it) instead of solid
 *   (v11.46) .................. CSS: the phone's lyrics microphone is grey when the song has no lyrics; the scrolled top
 *                              bar takes --c3d-bg-top (the gradient's top colour), not the old dark --c3d-bgc
 *   (v11.45) .................. CSS: the card peek only in the phone's player view; the lyrics view keeps the controls
 *                              at the bottom so its lyric line no longer slides under the song title
 *   (v11.44) .................. CSS: the .npx row hides while the phone's Queue or Connect sheet is open
 *   (v11.43) .................. the --c3d-bg-top / --c3d-bg-bot gradient on every layout but the deck (desktop, sideways,
 *                              upright), the scrolled top bar and the full-screen status bar too
 *   (v11.42) .................. upright phone (not the deck): host attribute spx, --u (_arrange), Spotify-scaled CSS block at
 *                              the end of CARD_CSS, --c3d-bg-top / --c3d-bg-bot gradient (_syncArt, el._bgTop for the
 *                              status bar), Default cover placement in Spotify points (_placeArt), Connect row "device •
 *                              source" in green with ICONS.speakerBox while a song plays (_paintDevice)
 *   (v11.41) .................. the phone's lyrics microphone (.phone-lyrics) moved from the song row into .npx, left of
 *                              Queue; the like circle 29 px (35 px icon)
 *   (v11.40) .................. the v11.39 upright-phone layout applies to every theme but the Tape Recorder deck
 *   (v11.39) .................. Default theme, upright phone: .npx row (npxC / npxQ → the hidden bottom row's Connect /
 *                              Queue buttons), ICONS likePlus / likedCheck (_paintLike), no .dev source line, .pgs peek
 *   (v11.38) .................. _phoneFixed(): the Default theme keeps the phone controls up in upright full screen
 *   (v11.37) .................. _bindArt(): a tap on empty space (pointerdown / pointerup, not click) shows the controls
 *   (v11.36) .................. closing the cover viewer shows the controls again (_bindArtView 'close')
 *   (v11.35) .................. ART_VIEW_CSS, _artViewHost(): the cover viewer moves into its own shadow root on
 *                              document.body while open (iPhone page full screen drew the card over it, and the
 *                              invisible modal blocked every tap); focus rings on the cover / ✕ only after keys (.kbd)
 *   (v11.34) .................. _placeArt(): Spotify desktop size and place; .art-title (el._els.artTitle, _paintArt);
 *                              the viewer's ✕ is a thin line icon (ICONS.xThin) with no circle; the viewer's glow
 *   (v11.33, Default theme) .. ART_SWIPE_PX, ART_ZOOM_MAX, ART_ZOOM_CLICK; card _placeArt(), _paintArt(), _artLoad(),
 *                              _artSlide(), _bindArt(), _openArtView(), _closeArtView(), _artApply(), _artRect(),
 *                              _artHoverPan(), _bindArtView(); theme value cassette = the 3D cassette
 *   (v11.32) .................. CSS: the song row's source icon is green like its text (fill: currentColor)
 *   (v11.31) .................. _paintDevice(): phones show only the source (ICONS.source) in the song row; the deck's
 *                              "Playing on" comes from el._devLine. Replaces the v11.27 / v11.28 "Playing on / Paused on" line
 *   (v11.30) .................. CSS: desktop full screen keeps the white play / pause button
 *   (v11.29) .................. fsElement(): browser full screen is checked through shadow roots, so the button turns into
 *                              Exit and leaves full screen (document.fullscreenElement is Home Assistant's outer element)
 *   (v11.28) .................. _paintDevice(): the same "Playing on / Paused on" line on a phone held sideways
 *   (v11.27) .................. _paintDevice(): the upright phone's song row always says "Playing on / Paused on
 *                              <player> · <source>", matching the home mini player
 *   (v11.26) .................. browserCopies(): Automatic (_canFollow) skips other browsers' Music Assistant players too
 *   (v11.25) .................. _speakers() leaves out every Browser Mod player's Music Assistant copy (other browsers)
 *   (v11.24) .................. maTwin() pairs a Browser Mod player with its Music Assistant copy by stream link or
 *                              _ma / _2 when the names differ; devices() leaves This Browser's copy out of the list
 *   (v11.23) .................. _followStarted(), _unpick(), _autoRow(); el._started in _entityId(); connectTo clears it
 *   (v11.22) .................. ⋯ menu "Use card theme" (themereset, _setTheme(null)); _likeTarget caches the
 *                              favourite button per device (_likeBtn)
 *   (v11.21, CD Player) ...... CD_FINISH_KEY, CD_FINISHES, CD_CASE_HEIGHT, CD_COVER_HOLD_MS, CD_DIGITS; card _cdFinish(),
 *                              _setCdFinish(), _cdSidePanel(), _cdArtworkVisible(), _placeCd(), _paintCd(),
 *                              _showCdCover(), _paintCdNumber(), _renderCdNumber(), _setCdReadout(),
 *                              _refreshCdReadout(), _renderCdDisplay(), _bindCd()
 *   (v11.21, home) ........... HOME_PINS_KEY, LEGACY_HOME_FEATURED_KEY, HOME_PANEL_KEY, HOME_PIN_KINDS,
 *                              HOME_SHELF_LIMIT, HOME_BROWSE_LIMIT, PHONE_GRID_SHELVES, HOME_SEARCH_PROMPTS; card
 *                              _homePins(), _homePinButton(), _pinnedHomeItems(), _toggleHomePin(), _drawHomePins(),
 *                              _madeForYouItems(), _homeRecentsItems() + _noteHomePlayed() (v11.66), _homeShelfItem(), _homeCoverProvider(), _paintHomeArtwork(),
 *                              _canPreviewHomeItem(), _homePlayButton(), _updateHomePlayLabels(), _desktopHomeKey(),
 *                              _showHomeBrowse(), _closeHomeBrowse(), _backHomeBrowse(), _openHomeShelf(),
 *                              _resetHomeShelf(), _homeBrowseRequest(), _paintPhoneHomeGridPager(),
 *                              _loadPhoneHomeGrid(), _requestLibraryPage(), _loadHomeShelf(), _openHomePreview(),
 *                              _loadHomePreview(), _drawHomeBrowse(), _queueHomePreview(), _homeItemKey(),
 *                              _markHomePlaybackTile(), _clearHomePlaybackTile(), _startHomePlayback(),
 *                              _finishHomePlayback(), _cancelPlaybackRequest(), _dismissPhonePlayer(),
 *                              _canDismissPhonePlayer(), _paintHomeNav(), _paintHomeMiniProgress()
 *   (v11.21, sleeve) ......... _albumSleeveAvailable(), _openAlbumSleeve(), _albumSleeveByline(), _paintPhoneAlbumSleeve(),
 *                              _fillAlbumSleeve(), _albumSleeveTracks(), _syncCurrentTrackMarkers(), _markTrackCandidate()
 *   (v11.21, artist bio) ..... ARTIST_BIO_CACHE, ARTIST_BIO_LIMIT; _paintArtistBio(), _lookupArtistBio(), _fillArtistBio(),
 *                              _bindDesktopArtistBio(), _closeDesktopArtistBio(), _paintDesktopArtistBio()
 *   (v11.21, media keys) ..... MEDIA_SESSION_ACTIONS, mediaSessionOwner; _syncMediaSession(), _clearMediaSession(),
 *                              _skipTarget()
 *   (v11.21, play / pause) ... _bindTransport(), _requestTransport(), _sendTransport(), _checkTransport(),
 *                              _transportTrack(), _finishTransport(), _canPause()
 *   (v11.21, queue) .......... _playQueueItem(), _appendQueueEdit(), _appendQueueSummary(), _setPhoneQueueExpanded(),
 *                              _dragPhoneQueue(), _releaseSheetDrag()
 *   (v11.21, player) ......... loadCardFonts(), nextMobileDraw(), _updatePlayerFields(), _syncPlayerPosition(),
 *                              _canFollow(), _coverKey(), _isVisibleOnScreen(), _sceneVisible(), _runLyricTimer(),
 *                              _trackFormat(), _trackSourceName(), _controlsProgress(), _togglePhoneLyrics(),
 *                              _setPhoneFsLyricsExpanded(), _bindPhoneFullscreenDrag(), _paintPhoneLyricsButton(),
 *                              _phonePlayerHomeButton(), _nextTnFinish(), _paintTnVolume()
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
 * BUILD (v11.30, 2026-12-23)
 *   In the repo: npm install (once), then npm run build
 *   (= node tools/build.mjs src/cassette-3d-card.js dist --no-br). It writes
 *   dist/cassette-3d-card.js, dist/three.module.min.js and their .gz copies.
 *   Commit dist/ with src/. After installing a new build, raise the resource's ?v=.
 *   The build minifies the JS, the CARD_CSS template (esbuild CSS) and the *_HTML
 *   templates (line breaks to single spaces), and keeps strings, element names and
 *   window.* names as they are. A new THREE.X used here is picked up automatically
 *   on the next build; a THREE[name] lookup would need EXTRA_THREE in build.mjs.
 *
 * DEBUGGING TIPS
 *   - Changed this file but the card looks the same: rebuild (BUILD) and raise ?v=.
 *     A stale .gz copy is served in place of a newer .js.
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
 *   - Following the wrong media player: el._started (a speaker just started from the home screen, while it
 *     plays) beats localStorage c3d-follow (Connect's pick), which beats config entity. Connect → Automatic, or
 *     removeItem('c3d-follow'), clears the pick.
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
 *   - (v11.21) CD Player: el.hasAttribute('cd-player'); el._els.cd.dataset.finish; el._cdReadout is what the
 *     display should show, el._cdTrackLookup the track-number lookup (attempts, retryAt). Cover never shows:
 *     el._cdArtworkVisible() must be true and the song must be playing.
 *   - (v11.21) Artist bio missing: the Network tab shows the en.wikipedia.org call; no bio means no page, a
 *     disambiguation page, or a lead that does not mention music. Clear the cache with a page reload.
 *   - (v11.21) Lock screen shows another card's song: only one card per page owns navigator.mediaSession;
 *     the last one to sync with a song wins.
 *   - (v11.21) "Player didn't confirm playback": the player never reported the new state with the same song
 *     within 6 s (el._transport is the pending request).
 *   - (v11.21) Home shelf stuck on loading: el._homeBrowse is the open view (request, error, offset, more);
 *     get_library calls give up after 12 s.
 *   - (v11.22) Theme won't follow the card's option: this browser has its own pick; ⋯ → "Use card theme",
 *     or localStorage.removeItem('c3d-theme').
 *   - (v11.17) "Jump back in" flashing between songs: Music Assistant's browser players go idle for ~1 s
 *     between songs. _src() keeps the same player's last song for TRACK_HOLD_MS (2.5 s, el._srcHold) and looks
 *     again when it runs out (el._holdT), so a real stop still shows Jump back in, 2.5 s later.
 *   - (v11.33) Default (cover art) theme: el.hasAttribute('art-theme') says if it shows; placed by _placeArt
 *     (el._els.artBox.style left / top / width; on the upright phone it sits in .pgs). Cover not changing:
 *     el._artWant is the picture asked for. Viewer: el._els.artView.open, el._az its zoom; el._closeArtView().
 *     Stuck behind an invisible viewer: document.querySelector('.c3d-art-view-host') should be on the page while
 *     it is open (v11.35); el._closeArtView() closes it from the console.
 *   - (v11.16) Turntable: el._setTheme('turntable'); el.hasAttribute('tn') says if it shows;
 *     el._tnS is its state (spin angle, w = °/s, a = arm angle, lift, key = song, swap, drag).
 *     Frozen record: the loop only runs while el._visible; el._tnRun() restarts it. Wrong place:
 *     el._els.tnBox.style (left/top/width/height), el._arrange(). Label too small or cut: _tnLabel fits
 *     196 / 176 units; it is measured again once the Reenie Beanie font loads.
 *   - (v11.14) Jump back in: JSON.parse(localStorage.getItem('c3d-last')) is what it offers;
 *     el._lastCache = undefined re-reads it; el._resumeAt is a jump still waiting for the song.
 *   - (v11.24) Connect lists this computer twice / This Browser says "Browser Mod": maTwin(hass,
 *     thisBrowser(hass).id) must find its Music Assistant copy (same name, the stream link once Music Assistant
 *     has played to it, or <id>_ma). Giving the Browser Mod player the same name as its copy also works.
 *   - (v11.13) This Browser missing in Connect: window.browser_mod.browserID must match a
 *     media_player's browserID attribute (register the browser in Browser Mod). Greyed: its
 *     Music Assistant copy is unavailable (open Home Assistant in that browser).
 *   - (v11.9) Home screen: el.hasAttribute('home'); el._home (the lists and when they came);
 *     el._home = null reloads them. No home? Check hass.config.components has music_assistant
 *     and that the followed player has no song (el._src()).
 *   - (v11.7) Page under the player: el._els.pg.scrollTop; el.hasAttribute('pgdown') once scrolled.
 *     If the cassette does not follow, check el._pgOk() (phone, player view, no deck, no full screen).
 *   - (v11.5) Tape Recorder: el._setTheme('tape_recorder' | 'default' | 'cassette' | 'turntable'); el.hasAttribute('deck')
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
 *   - No volume bar (phones) / a greyed-out one (computers): el._volInfo(el._src()) says why (can: false on
 *     iPhone / iPad, a player that is off, or a speaker without volume control).
 *   - Use a ?v= value never used before (e.g. today's date): HA lets browsers
 *     cache /local files for 31 days, so a reused number can bring back an old copy.
 *   - Console: document.querySelector('home-assistant') ... find the
 *     <cassette-3d-card> element; el._tape is the scene controls
 *     (start / stop / fit / dispose / setPlaying / setTrack / setLabels / state). el._tape.state()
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
    artist_bio: true,
    library_panel: true,       // v11.82: Your Library on the left on computers, also on the Now Playing screen
    browse_all: true,          // v11.71: the Browse all page (drawer button in the desktop search box, phone Search tab)
    liked_songs: true,         // v11.55: a Liked Songs tile (Music Assistant's "All favorited tracks") first on the home screen
    extra_buttons: true,
    page_fullscreen: true,
    phone_layout: true,
    home: true,                // v11.9: phone home screen (Music Assistant playlists, albums, recent songs) when nothing plays
    theme: 'default',          // v11.33: 'default' = big cover art, 'cassette' = the 3D cassette; v11.5: 'tape_recorder' (phones); v11.16: 'turntable'; v11.21: 'cd_player'. The ⋯ menu can change it per browser
    turntable_finish: 'black', // The ⋯ menu can override the finish per browser.
    cd_finish: 'clear',
  };
  const ARTIST_BIO_CACHE = new Map();
  const ARTIST_BIO_LIMIT = 32;
  const LYRIC_TICK_MS = 250; // how often the lyric line is checked while playing
  const LYRIC_FLY_MS = 450;  // how long a lyric line takes to fly out / in
  const HIDE_MOUSE_MS = 3000; // auto mode: controls fade this long after the mouse stops moving
  const HIDE_TOUCH_MS = 4000; // controls fade this long after the last tap or button press
  const PROGRESS_MS = 250;    // how often the progress bar moves while the controls show (v9)
  // v11.2: a touch screen without a mouse (phones, tablets): the sideways phone layout is only for these
  const COARSE = () => !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches);
  // Keep a stable cadence even when refresh rate isn't a multiple of 30 Hz.
  function nextMobileDraw(ts, deadline) {
    const interval = 1000 / 30;
    return (deadline && ts - deadline < interval ? deadline : ts) + interval;
  }
  const COMPACT_PHONE_HEIGHT = 650;
  const NARROW_PX = 600;      // narrower cards use the phone layout: queue sheet, lyrics instead of the cassette (v9)
  const RECENT_KEY = 'c3d-recent'; // localStorage: Recently played (v9)
  const RECENT_MAX = 50;
  const LAST_KEY = 'c3d-last';          // localStorage (v11.14): the last song played here, to jump back in
  const LAST_DAYS = 14;                  // v11.14: how long Jump back in offers it
  const HOME_PINS_KEY = 'c3d-home-pins';
  const LEGACY_HOME_FEATURED_KEY = 'c3d-home-featured-playlists';
  const HOME_PANEL_KEY = 'c3d-home-panel-collapsed';
  const HOME_PIN_KINDS = ['artist', 'playlist', 'album', 'podcast', 'radio'];
  const HOME_SHELF_LIMIT = 12;
  const HOME_PLAYED_KEY = 'c3d-home-played'; // v11.66: localStorage, home items played from this card (Recents)
  const HOME_PLAYED_MAX = 30;                // v11.66: how many of them are kept
  const HOME_TINT_ON = false;               // v11.94: the home screen's colour from the covers (v11.80) is off: flat #121212
  const HOME_TINT = 0.24;                    // v11.80: the desktop home's top colour: the cover's main colour x this
  const HOME_RECENTS_MAX = 20;               // v11.66: tiles on the Recents shelf
  const BROWSE_COVERS_KEY = 'c3d-browse-covers'; // v11.71: localStorage, the genre tiles' covers
  const BROWSE_COVER_DAYS = 7;                   // v11.71: how long a genre tile's cover is kept
  // v11.71: Browse all tile colours, in turn (Spotify-like)
  const BROWSE_COLOURS = ['#dc148c', '#006450', '#1e3264', '#8400e7', '#e8115b', '#477d95', '#ba5d07', '#8d67ab',
    '#e13300', '#27856a', '#0d73ec', '#af2896', '#148a08', '#503750', '#bc5900', '#7358ff', '#8c1932', '#509bf5'];
  // v11.71: the default genre and mood tiles (Happy Holidays from Nov 15 to Dec 31)
  const browseDefaults = () => {
    const now = new Date(), holidays = now.getMonth() === 11 || (now.getMonth() === 10 && now.getDate() >= 15);
    return [{ name: 'New Releases', query: 'New Music Friday' }, ...(holidays ? [{ name: 'Happy Holidays', query: 'Christmas' }] : []),
      'Pop', 'Hip-Hop', 'Rock', 'Indie', 'R&B', 'Jazz', 'Classical', 'Country', 'Latin', 'K-Pop', 'Chill', 'Focus',
      'Workout', 'Sleep', 'Party', 'Love'];
  };
  const HOME_BROWSE_LIMIT = 24;
  const PHONE_GRID_SHELVES = { album: 'albums', artist: 'artists', podcast: 'podcasts', radio: 'radio' };
  const HOME_SEARCH_PROMPTS = [
    'What do you want to play?',
    'What’s the soundtrack today?',
    'What belongs on this mixtape?',
    'What should we put on next?',
    'What’s worth a rewind?',
    'What fits the mood?',
    'What should we play on repeat?',
    'What are we digging for today?',
  ];
  const HOME_KEY = 'c3d-home-player'; // localStorage (v11.9): the Music Assistant player the home screen last played on
  const HOME_TTL = 30 * 60 * 1000;      // v11.21: retain library data for 30 minutes; refresh in background
  const THEME_KEY = 'c3d-theme'; // localStorage (v11.5): the theme picked in the ⋯ menu on this browser
  const DECK_BG = 'rgb(44,44,46)'; // v11.5: the deck's body colour (the iPhone status bar in page full screen)
  const CUE_SPEED = 12;          // v11.5: seconds of song per second while REW / FF is held
  const TN_FINISH_KEY = 'c3d-tn-finish';
  const TN_FINISHES = ['black', 'silver', 'oak'];
  const CD_FINISH_KEY = 'c3d-cd-finish';
  const CD_FINISHES = ['clear', 'black', 'white', 'neon_yellow', 'neo_blue'];
  const CD_CASE_HEIGHT = 7 / 6;
  const CD_COVER_HOLD_MS = 3000;
  const CD_HOLD_MS = 350;        // v11.61: holding the CD this long pauses the song until it is let go
  const CD_SCRUB_TURN_S = 30;    // v11.62: while held, one full turn of the finger around the disc moves the song 30 s
  const ART_SWIPE_PX = 60;       // v11.33: Default theme: a sideways swipe this long on the cover skips a song
  const ART_ZOOM_MAX = 6;        // v11.33: the cover viewer zooms up to 6x
  const ART_ZOOM_CLICK = 2.5;    // v11.33: a mouse click in the viewer zooms this far
  // v11.35: the cover viewer's styles. The viewer is moved into its own shadow root on document.body (_artViewHost),
  // so no card ancestor (iPhone page full screen pins the card with position: fixed) can draw over it.
  const ART_VIEW_CSS = `
.art-view {
  position: fixed; inset: 0; z-index: 2147483647; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
  box-sizing: border-box; overflow: hidden; color: #fff; outline: none;
  background: #000 radial-gradient(ellipse 72% 58% at 50% 50%, #1e1e1e, #141414 35%, #070707 70%, #000); /* v11.34: Spotify: black, a soft glow behind the cover */
  touch-action: none; overscroll-behavior: contain; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  --art-s: min(89.6vw, 100dvh - 40px);
}
.art-view[open] { display: grid; place-items: center; }
.art-view::backdrop { background: #000; }
.art-big {
  display: block; width: min(var(--art-s), var(--art-s) * var(--ar, 1)); height: auto; aspect-ratio: var(--ar, 1);
  border-radius: 1.4%; box-shadow: 0 18px 48px rgba(0, 0, 0, .6); transform-origin: 50% 50%; will-change: transform;
  cursor: zoom-in; -webkit-user-drag: none;
}
.art-big.ease { transition: transform .32s cubic-bezier(.2, .8, .2, 1); }
.art-big.track { transition: transform .12s ease-out; }
.art-view.zoomed .art-big { cursor: zoom-out; }
.art-x {
  position: absolute; z-index: 1; top: calc(env(safe-area-inset-top, 0px) + 16px); left: calc(env(safe-area-inset-left, 0px) + 16px);
  display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%;
  background: none; color: #fff; cursor: pointer; transition: opacity .2s ease, background-color .15s ease; -webkit-tap-highlight-color: transparent;
}
.art-x svg { width: 24px; height: 24px; } /* v11.34: a thin ✕ about 13 px across, no circle (Spotify) */
@media (hover: hover) and (pointer: fine) { .art-x:hover { background: rgba(255, 255, 255, .1); } }
.art-x:focus { outline: none; }
.art-view.kbd .art-x:focus-visible { outline: 2px solid #fff; outline-offset: 2px; } /* v11.35: rings only after a key press */
.art-view:focus { outline: none; }
.art-view.pinching .art-x { opacity: 0; }
@media (prefers-reduced-motion: no-preference) {
  .art-view[open] { animation: c3d-art-in .2s ease both; }
}
@keyframes c3d-art-in { from { opacity: 0; } }
`;
  const CD_DIGITS = {
    0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '111 001 111 100 111',
    3: '111 001 111 001 111', 4: '101 101 111 001 001', 5: '111 100 111 001 111',
    6: '111 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111',
    9: '111 101 111 001 111', '-': '000 000 111 000 000',
    N: '111 101 101 101 101', O: '111 101 101 101 111', '*': '000 000 111 000 000',
  };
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
    info: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm-1 6h2v7h-2zm0-3h2v2h-2z"/>',
    play: '<path d="M8 4v16l13-8z"/>',
    // v11.74: the home screen's bottom bar, filled when on (Spotify style)
    homeOn: '<path d="M12 3.2 3 10.4V21h6.5v-6h5v6H21V10.4z"/>',
    searchOn: '<path d="M10 2.5a7.5 7.5 0 0 1 5.9 12.1l5.3 5.3-1.9 1.9-5.3-5.3A7.5 7.5 0 1 1 10 2.5zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/>',
    queueOn: '<path d="M3.5 4.5h17v3h-17zM3.5 10.5h17v3h-17zM3.5 16.5h11v3h-11zM16.6 14.9v6.4a.6.6 0 0 0 .94.5l4.6-3.2a.6.6 0 0 0 0-1l-4.6-3.2a.6.6 0 0 0-.94.5z"/>',
    connectOn: '<path fill-rule="evenodd" d="M4 4h9a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm4.5 3.2a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm0 3.3a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2zM16 6h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4z"/>',
    search: '<path d="M10 3a7 7 0 1 0 4.9 12l5 5 1.4-1.4-5-5A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/>',
    mic: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm0 2a1 1 0 0 0-1 1v5a1 1 0 0 0 2 0V6a1 1 0 0 0-1-1zM5 11h2a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.93V20h3v2H8v-2h3v-2.07A7 7 0 0 1 5 11z"/>',
    queue: '<path d="M4 5h16v2H4zM4 11h16v2H4zM4 17h10v2H4zM17 15.5v5.4a.5.5 0 0 0 .78.42l3.9-2.7a.5.5 0 0 0 0-.84l-3.9-2.7a.5.5 0 0 0-.78.42z"/>',
    volHigh: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.5 8.2a5 5 0 0 1 0 7.6l-1.3-1.5a3 3 0 0 0 0-4.6zM18.3 5a9 9 0 0 1 0 14l-1.3-1.5a7 7 0 0 0 0-11z"/>',
    volLow: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.5 8.2a5 5 0 0 1 0 7.6l-1.3-1.5a3 3 0 0 0 0-4.6z"/>',
    volOff: '<path d="M3 9.5v5a1 1 0 0 0 1 1h3l4.2 3.6a.5.5 0 0 0 .8-.4V5.3a.5.5 0 0 0-.8-.4L7 8.5H4a1 1 0 0 0-1 1zM15.3 9.3l1.4-1.4 2.3 2.3 2.3-2.3 1.4 1.4-2.3 2.3 2.3 2.3-1.4 1.4-2.3-2.3-2.3 2.3-1.4-1.4 2.3-2.3z"/>',
    fsOn: '<path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z"/>',
    expand: '<path d="M14 3h7v7h-2V6.41l-5.29 5.3-1.42-1.42L17.59 5H14zM3 14h2v3.59l5.29-5.3 1.42 1.42L6.41 19H10v2H3z"/>',
    fsOff: '<path d="M8 4h2v6H4V8h4zM14 4h2v4h4v2h-6zM4 14h6v6H8v-4H4zM14 14h6v2h-4v4h-2z"/>',
    speakerBox: '<rect x="6" y="2.6" width="12" height="18.8" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="14.4" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.2" r="1.3"/>', // v11.42: Spotify's device (speaker) icon
    personCircle: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 17.2c2.5 0 4.71-1.28 6-3.2-.03-2-4-3.1-6-3.1s-5.97 1.1-6 3.1c1.29 1.92 3.5 3.2 6 3.2zM12 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>', // v11.60: About the artist (mdi:account-circle)
    likePlus: '<circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7.7v8.6M7.7 12h8.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>', // v11.39: Spotify's "add" (not a favourite yet)
    likedCheck: '<circle cx="12" cy="12" r="10" fill="#1ed760"/><path d="M7.5 12.4l3 3 6-6.2" fill="none" stroke="#000" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>', // v11.39: a favourite (green circle, black tick)
    xThin: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>', // v11.34: the cover viewer's ✕
    close: '<path d="M5.3 6.7l1.4-1.4L12 10.6l5.3-5.3 1.4 1.4L13.4 12l5.3 5.3-1.4 1.4L12 13.4l-5.3 5.3-1.4-1.4L10.6 12z"/>',
    // v9: shuffle (two crossing arrows) and repeat (a loop; repeatOne adds a small 1 inside)
    shuffle: '<path d="M16.5 3.5 20 7l-3.5 3.5V8h-1.2a3 3 0 0 0-2.5 1.3l-4.6 6.9A5 5 0 0 1 4 18.5H3v-2h1a3 3 0 0 0 2.5-1.3l4.6-6.9A5 5 0 0 1 15.3 6h1.2zM3 5.5h1a5 5 0 0 1 4.2 2.3l.8 1.2-1.2 1.8-1.3-1.9A3 3 0 0 0 4 7.5H3zm9.4 9.2 1.2-1.8 1.3 1.9a3 3 0 0 0 2.5 1.2h.1V13.5L21 17l-3.5 3.5V18h-.1a5 5 0 0 1-4.2-2.3z"/>',
    repeat: '<path d="M7 5h10a4 4 0 0 1 4 4v3h-2V9a2 2 0 0 0-2-2H7v2.5L3.5 6 7 2.5zm10 14H7a4 4 0 0 1-4-4v-3h2v3a2 2 0 0 0 2 2h10v-2.5l3.5 3.5-3.5 3.5z"/>',
    repeatOne: '<path d="M7 5h10a4 4 0 0 1 4 4v3h-2V9a2 2 0 0 0-2-2H7v2.5L3.5 6 7 2.5zm10 14H7a4 4 0 0 1-4-4v-3h2v3a2 2 0 0 0 2 2h10v-2.5l3.5 3.5-3.5 3.5zM11 10.3l1.6-1.1H14v5.6h-1.6v-3.9l-1.4.9z"/>',
    // v9 Connect: the button (a phone beside a speaker), and one icon per kind of device
    connect: '<path d="M4 4h9a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v12h7V6zm3.5 1.2a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm0 3.3a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2zm0 1.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM16 6h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-4v-2h3V8h-3z"/>',
    spotifyBadge: '<circle cx="12" cy="12" r="11" fill="currentColor"/><path d="M6.3 9.1c4.1-1.2 8.7-.8 12.1 1.2m-11.3 2c3.6-.9 7.1-.5 10 1m-9.2 2c2.8-.7 5.6-.4 8 .9" fill="none" stroke="#fff" stroke-width="1.55" stroke-linecap="round"/>',
    qobuzBadge: '<circle cx="12" cy="12" r="11" fill="currentColor"/><ellipse cx="11.4" cy="11.6" rx="4.5" ry="5" fill="none" stroke="#fff" stroke-width="1.8"/><path d="m12.7 13.9 4 3.3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
    localBadge: '<circle cx="12" cy="12" r="11" fill="currentColor"/><path fill="#fff" d="m12 4.5 6 5.8v8.5H6v-8.5z"/><path d="M12 16.8v-5.1m0 3.7-2.8-2.8m2.8 2.8 2.8-2.8" fill="none" stroke="#000" stroke-width="1.15" stroke-linecap="round"/><g fill="#000"><circle cx="12" cy="11.3" r="1"/><circle cx="9" cy="12.4" r=".9"/><circle cx="15" cy="12.4" r=".9"/></g>',
    refresh: '<path d="M19.5 10a7.7 7.7 0 1 0-.5 5m.5-10v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    // v11.31: where the song comes from (music library: a stack of albums with a note), for the phone's song row
    source: '<path d="M20 2H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-2 5h-3v5.5a2.5 2.5 0 1 1-2.5-2.5c.57 0 1.08.19 1.5.51V5h4zM4 6H2v14a2 2 0 0 0 2 2h14v-2H4z"/>',
    speaker: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M17.9 4.8a9.3 9.3 0 1 0-.2 14.5M20.1 7.1a8.1 8.1 0 0 1 0 9.8"/><path fill="currentColor" d="M7.2 10.1h2.4l3.8-3v9.8l-3.8-3H7.2z"/>',
    group: '<path d="M10 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v14h10V5zm5 1.2a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6zm0 4.3a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zm0 2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM2 7a2 2 0 0 1 2-2h2v2H4v10h2v2H4a2 2 0 0 1-2-2z"/>',
    tv: '<path d="M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm1 2v9h16V6zm4 13h8v2H8z"/>',
    browser: '<path d="M5 5h14a1 1 0 0 1 1 1v9H4V6a1 1 0 0 1 1-1zm1 2v6h12V7zM2 17h20v2H2z"/>',
    // v11 phone layout: chevron down (close), three dots (more), Wi-Fi and AirPlay (how a device connects), check
    // v11.71: Browse all (a drawer, as in Spotify's search box)
    // v11.79: Browse all open (filled), and the round arrows of the desktop top bar
    // v11.81: Your Library (Spotify's books on a shelf)
    library: '<path d="M3 3h2v18H3zM8.5 3h2v18h-2zM13.6 3.7l1.9-.6 5.6 17.5-1.9.6z"/>',
    browseOn: '<path fill-rule="evenodd" d="M4 3h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm.5 8h15v9a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1zM9 12.5v2h6v-2z"/>',
    browse: '<path d="M4 3h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-.5v10a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1V10H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm1.5 7v9h13v-9h-13zM5 5v3h14V5H5zm4 7.5h6v2H9v-2z"/>',
    chevDown: '<path d="M4.3 8.3a1 1 0 0 1 1.4 0L12 14.6l6.3-6.3a1 1 0 1 1 1.4 1.4l-7 7a1 1 0 0 1-1.4 0l-7-7a1 1 0 0 1 0-1.4z"/>',
    more: '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>',
    wifi: '<path d="M12 18.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 14a6 6 0 0 1 4.24 1.76l-1.42 1.42a4 4 0 0 0-5.64 0l-1.42-1.42A6 6 0 0 1 12 14zm0-4a10 10 0 0 1 7.07 2.93l-1.41 1.41a8 8 0 0 0-11.32 0l-1.41-1.41A10 10 0 0 1 12 10zm0-4a14 14 0 0 1 9.9 4.1l-1.42 1.41a12 12 0 0 0-16.96 0L2.1 10.1A14 14 0 0 1 12 6z"/>',
    airplay: '<path d="M12 14l6 7H6zM4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1.5l-1.7-2H20V6H4v10h3.2l-1.7 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>',
    pinPlus: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path class="pin-plus-mark" d="M12 8v8m-4-4h8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    pinCheck: '<circle cx="12" cy="12" r="10"/><path d="m7.5 12 3 3 6-6" fill="none" stroke="#122017" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="M9.5 16.2 4.8 11.5l-1.4 1.4 6.1 6.1L21 7.5l-1.4-1.4z"/>',
    pushpin: '<path d="M14.4 2.8a1.3 1.3 0 0 1 1.8 0l5 5a1.3 1.3 0 0 1 0 1.8l-1.1 1.1-1.5-.4-3.8 3.8.3 3-1.3 1.3-3.9-3.9-6.2 6.2-1.4-1.4 6.2-6.2-3.9-3.9 1.3-1.3 3 .3 3.8-3.8-.4-1.5z"/>',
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
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      if (Array.isArray(saved)) list = saved.filter(Boolean).map((entry) =>
        entry.artVerified ? entry : { ...entry, art: '' });
    } catch (e) { /* ignore unreadable history */ }
    // Saves the list (cover links that only live in this page, blob:, are not kept).
    const save = () => {
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX).map((r) => ({ ...r, art: /^blob:/.test(r.art || '') ? '' : r.art })))); } catch (e) { /* storage full or blocked */ }
    };
    return {
      // The list, newest first.
      all: () => list.filter((entry) => entry.src === 'entity'),
      // Adds a song that started playing (moves it to the top if it was already there).
      add(e) {
        if (!e || !e.title) return;
        const top = list[0];
        if (top && top.src === e.src && top.id === e.id && top.title === e.title && top.artist === e.artist) return top;
        list = [e, ...list.filter((r) => !(r.src === e.src && r.id === e.id && r.title === e.title && r.artist === e.artist))].slice(0, RECENT_MAX);
        save();
        return e;
      },
      setUri(entry, uri) {
        if (uri && list.includes(entry) && entry.uri !== uri) {
          entry.uri = uri;
          save();
        }
      },
      // Update the entry that supplied the artwork, even if another card played a song since.
      setArt(entry, art) {
        if (art && list.includes(entry) && (entry.art !== art || !entry.artVerified)) {
          entry.art = art;
          entry.artVerified = true;
          save();
        }
      },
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

  // The CSS player can use the same fonts without importing Three.js.
  function loadCardFonts() {
    if (loadCardFonts.job) return loadCardFonts.job;
    loadCardFonts.job = Promise.all([
      ['Reenie Beanie', 'fonts/reenie-beanie-latin-400-normal.woff2', '400'],
      ['Geist', 'fonts/geist-latin-500-normal.woff2', '500'],
      ['Geist', 'fonts/geist-latin-600-normal.woff2', '600'],
    ].map(([family, file, weight]) => {
      try {
        const f = new FontFace(family, `url("${BASE}${file}") format("woff2")`, { weight, style: 'normal', display: 'swap' });
        document.fonts.add(f);
        return f.load().catch(() => null);
      } catch (e) { return Promise.resolve(null); }
    }));
    return loadCardFonts.job;
  }

  function loadDeps() {
    if (window.__cassette3dDeps) return window.__cassette3dDeps;
    loadCardFonts();
    window.__cassette3dDeps = import(BASE + 'three.module.min.js');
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
  const MEDIA_SESSION_ACTIONS = ['play', 'pause', 'previoustrack', 'nexttrack'];
  let mediaSessionOwner;
  const FOLLOW_KEY = 'c3d-follow'; // localStorage: the media player picked in Connect (this browser)
  const HAS_TRACK_STATES = ['playing', 'paused', 'buffering', 'on'];
  const PREVIOUS_RESTART_SECONDS = 3;
  const PREVIOUS_REPEAT_MS = 800;
  const TRACK_HOLD_MS = 2500; // v11.17: how long a player that drops its song for a moment (between songs) keeps showing it

  // Runs a source method and returns null if it throws (a player that is half-loaded must not break the card).
  function safe(fn) { try { return fn(); } catch (e) { return null; } }

  // Reads one Home Assistant media player into the card's song shape, or null when it is missing or unavailable.
  function readEntity(hass, id) {
    const st = hass && id && hass.states[id];
    if (!st || st.state === 'unavailable' || st.state === 'unknown') return null;
    const a = st.attributes || {}, f = a.supported_features || 0;
    const dur = Number(a.media_duration) || 0;
    const reportedPos = a.media_position != null ? Number(a.media_position) : NaN;
    const positionAt = Date.parse(a.media_position_updated_at);
    let pos = Number.isFinite(reportedPos) ? reportedPos : null;
    if (pos != null && st.state === 'playing' && Number.isFinite(positionAt)) pos += Math.max(0, Date.now() - positionAt) / 1000;
    if (pos != null && dur > 0) pos = Math.min(Math.max(0, pos), dur);
    return { key: 'entity', entity: id, name: a.friendly_name || id, playing: st.state === 'playing',
      hasTrack: !!a.media_title && HAS_TRACK_STATES.indexOf(st.state) >= 0,
      title: a.media_title || '', artist: plainArtist(a.media_artist || a.media_album_artist), album: a.media_album_name || '',
      pos, dur,
      caps: { play: !!(f & (F.PAUSE | F.PLAY)), prev: !!(f & F.PREV), next: !!(f & F.NEXT), seek: !!(f & F.SEEK) && dur > 0 } };
  }

  // Share the list of IDs across lookups of one HA snapshot, never the player states.
  // Bound its lifetime for hosts that add or remove entities in place.
  const playerIndex = new WeakMap();
  function playerIds(states) {
    const now = performance.now();
    let entry = playerIndex.get(states);
    if (!entry || now >= entry.expires) {
      const ids = Object.keys(states).filter((id) => id.startsWith('media_player.'));
      entry = { ids, expires: now + 1000 };
      playerIndex.set(states, entry);
    }
    return entry.ids;
  }

  // ---------- Music Assistant (v10, phase 3) ----------

  // Whether a media player comes from the Music Assistant integration.
  function isMA(hass, id) { const r = hass && hass.entities && hass.entities[id]; return !!(r && r.platform === 'music_assistant'); }

  // The Music Assistant player for a device: the player itself, or the available Music Assistant player with the same
  // name (Music Assistant adds its own copy of each Cast / DLNA speaker, often ending in _2; some have two). When there
  // are several, the one playing the same song wins, then one playing or paused, then the first. v11.24: when no name
  // matches (a Browser Mod player is named after its browser ID, its Music Assistant copy after the device), the
  // copy named in the stream link Music Assistant last sent it (…/flow/<session>/<MA player id>/…, matched to the
  // copy's active_queue), else <id>_ma or <id>_2. null if there is none.
  function maTwin(hass, id) {
    const S = hass && hass.states;
    if (!S || !S[id]) return null;
    if (isMA(hass, id)) return id;
    const me = S[id].attributes || {}, name = String(me.friendly_name || '').toLowerCase();
    const twins = playerIds(S).filter((x) => S[x] && isMA(hass, x) && S[x].state !== 'unavailable' &&
      String((S[x].attributes || {}).friendly_name || '').toLowerCase() === name);
    const busy = (x) => S[x].state === 'playing' || S[x].state === 'paused';
    if (!twins.length) { // v11.24: no copy with the same name
      const ok = (x) => !!(S[x] && isMA(hass, x) && S[x].state !== 'unavailable');
      const flow = /\/flow\/[^/]+\/([^/?#]+)\//.exec(String(me.media_content_id || ''));
      const byFlow = flow && playerIds(S).find((x) => ok(x) && (S[x].attributes || {}).active_queue === flow[1]);
      return byFlow || [id + '_ma', id + '_2'].find(ok) || null;
    }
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
        .then((x) => {
          if (!Array.isArray(x?.queue_items) || (x.current_index != null && x.current_index !== d.current_index) ||
              (x.items != null && d.items != null && x.items !== d.items)) return null;
          return x.queue_items;
        }).catch(() => null);
    }
    // One queue row: the song's own name and artists when Music Assistant knows them, else the queue item's name.
    const row = (q) => {
      const m = q.media_item || {};
      const artist = (m.artists || []).map((a) => a && a.name).filter(Boolean).join(', ');
      return { title: m.name || q.name || '', artist: plainArtist(artist), art: m.image || (m.album && m.album.image) || '', key: 'ma:' + q.queue_item_id, queueItemId: q.queue_item_id, dur: +q.duration || +m.duration || 0 };
    };
    const next = items ? items.map(row) : d.next_item ? [row(d.next_item)] : [];
    let upcomingCount = null;
    if (Number.isInteger(d.current_index) && d.current_index >= 0 && Number.isInteger(d.items) && d.items > d.current_index) {
      upcomingCount = d.items - d.current_index - 1;
    } else if (items && items.length < 40) {
      upcomingCount = items.length;
    }
    const hasAllDurations = next.length === upcomingCount && (items || upcomingCount === 0) &&
      next.every((it) => Number.isFinite(it.dur) && it.dur > 0);
    const upcomingSeconds = hasAllDurations ? next.reduce((total, it) => total + it.dur, 0) : null;
    return { name: d.name || '', next, upcomingCount, upcomingSeconds, sig: `${d.current_index}|${d.items}|${next.length}|${next[0] ? next[0].key : ''}` };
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
    read: (card) => card._readPlayer(),
    // Play and pause need confirmation from the player. Track skips are one-shot.
    control(card, src, what) {
      if (what === 'play' || what === 'pause') card._requestTransport(src, what === 'play');
      else card._call(what === 'next' ? 'media_next_track' : 'media_previous_track', {}, src.entity);
    },
    // Jumps to `sec` seconds.
    seek(card, src, sec) {
      if (!src.caps.seek) return;
      const sample = card._sample?.entity === src.entity
        ? { ...card._sample, pos: sec, at: performance.now() } : null;
      if (sample) card._sample = sample;
      card._call('media_seek', { seek_position: Math.round(sec * 10) / 10 }, src.entity, () => {
        if (sample && card._sample === sample) card._sample = null;
        if (card.isConnected && card._entityId() === src.entity) card._syncPlayer();
      });
    },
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
    // again on each new song). Other players don't share their queue: Now playing only.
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
      const canPlay = !!H.services?.music_assistant?.play_queue_item;
      const edits = ['move_queue_item_next', 'remove_queue_item'].filter((action) => H.services?.mass_queue?.[action]);
      const next = Q.next.map((it, index) => it.queueItemId ? {
        ...it, kind: canPlay ? 'maQueue' : null, v: it.queueItemId, player: ma,
        edits: edits.filter((action) => action !== 'move_queue_item_next' || index > 0),
      } : it);
      return { ...base, sig: `${base.sig}|${ma}|${Q.sig}|${canPlay}|${edits.join(',')}`, context: Q.name || base.context, next,
        upcomingCount: Q.upcomingCount, upcomingSeconds: Q.upcomingSeconds,
        none: Q.upcomingCount > 0 ? 'Upcoming tracks are unavailable.' : 'Nothing after this song.' };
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
      const tb = thisBrowser(card._hass);
      // v11.24: this browser's own Music Assistant copy is the "This Browser" row, so it is not listed again by name
      const list = card._speakers().filter((x) => (!cur || (x.id !== cur.id && x.name.toLowerCase() !== name)) && !(tb && tb.ma && x.id === tb.ma));
      // v11.13: This Browser first (unless it is the device now)
      if (tb && !(cur && cur.kind === 'browser' && cur.name === 'This Browser')) {
        list.unshift({ id: tb.id, name: 'This Browser', kind: 'browser', via: tb.ma ? 'Music Assistant' : tb.id ? 'Browser Mod' : '', off: !tb.ok, note: tb.note });
      }
      const src = card._src(), moving = !!(src && src.key === 'entity' && src.hasTrack && maQueuePlayer(card._hass, src.entity));
      return { list, title: moving ? 'Select a device' : 'Select a player',
        tip: moving ? 'Music Assistant speakers: the music moves there and carries on. Other players: the card shows and controls that player instead.' : '' };
    },
    // Moves a playing Music Assistant queue to the chosen speaker (its Music Assistant player) and follows it there;
    // otherwise just follows the chosen player. The choice is kept in this browser.
    async connectTo(card, id) {
      const H = card._hass, src = card._src();
      const from = src && src.key === 'entity' && src.hasTrack ? maQueuePlayer(H, src.entity) : null;
      const tb = thisBrowser(H), browser = tb?.id === id;
      if (browser && from && !tb.ma) {
        card._toast('This Browser needs an available Music Assistant player to move the queue.');
        return false;
      }
      let to = browser ? tb.ma : from ? maTwin(H, id) : null;
      if (to && ['unavailable', 'unknown'].includes(H.states[to]?.state)) to = null;
      if (from && to && to !== from) {
        await H.callWS({ type: 'call_service', domain: 'music_assistant', service: 'transfer_queue',
          service_data: { source_player: from, auto_play: !!src.playing }, target: { entity_id: to } });
      }
      const follow = to || id;
      try { localStorage.setItem(FOLLOW_KEY, follow); } catch (e) { /* storage blocked: this page only */ }
      card._cancelPlaybackRequest();
      card._picked = follow; card._auto = null; card._maq = null; card._started = null; // v11.23: a Connect pick replaces a just-started speaker
    },
    tip: 'The card shows and controls the player you pick. Players come from your media integrations in Home Assistant; new ones show up here on their own.',
  };

  // v11.13: "This Browser": the Browser Mod media player of the browser showing the card (its browserID attribute
  // matches window.browser_mod.browserID). { id, ma (its Music Assistant player, if Music Assistant has it and can
  // reach it), ok (it can play now), note (why not) }, or null without Browser Mod. A browser Browser Mod has not
  // registered has no player: { id: '', ok: false, note }.
  // v11.29: the element that is really in full screen. document.fullscreenElement only names the outermost element
  // (Home Assistant's <home-assistant>), because the card sits inside shadow roots; each shadow root names the next one in.
  function fsElement() {
    let el = document.fullscreenElement || document.webkitFullscreenElement || null;
    while (el && el.shadowRoot && (el.shadowRoot.fullscreenElement || el.shadowRoot.webkitFullscreenElement)) {
      el = el.shadowRoot.fullscreenElement || el.shadowRoot.webkitFullscreenElement;
    }
    return el;
  }

  function thisBrowser(h) {
    const bm = window.browser_mod, bid = bm && bm.browserID;
    if (!h || !h.states || !bid) return null;
    const S = h.states, R = h.entities || {};
    const id = playerIds(S).find((x) => S[x] && (R[x] || {}).platform === 'browser_mod' && (S[x].attributes || {}).browserID === bid);
    if (!id) return { id: '', ma: null, ok: false, note: 'Register this browser in Browser Mod to play here' };
    const up = (x) => !!(x && S[x] && S[x].state !== 'unavailable' && S[x].state !== 'unknown');
    const tw = maTwin(h, id), ma = tw && tw !== id && up(tw) ? tw : null;
    return { id, ma, ok: !!ma || up(id), note: ma || up(id) ? '' : 'Open Home Assistant here to play' };
  }
  // v11.26: Music Assistant's copies of Browser Mod players: { all: Set of their entity ids, mine: this browser's copy
  // or null }. Worked out once per Home Assistant state snapshot (Connect and Automatic both ask for every player).
  const browserCopyIndex = new WeakMap();
  function browserCopies(h) {
    const S = h && h.states;
    if (!S) return { all: new Set(), mine: null };
    let e = browserCopyIndex.get(S);
    if (!e) {
      const R = h.entities || {}, all = new Set();
      playerIds(S).forEach((id) => {
        if ((R[id] || {}).platform !== 'browser_mod') return;
        const t = maTwin(h, id);
        if (t && t !== id) all.add(t);
      });
      const tb = thisBrowser(h);
      e = { all, mine: (tb && tb.ma) || null };
      browserCopyIndex.set(S, e);
    }
    return e;
  }


  // Sources are Home Assistant media players. Old browser-source history cannot be replayed.
  function srcOf(key) { return key === 'entity' ? entitySource : null; }

  function chooseSource(card, mode) {
    if (mode === 'always') return null;
    const ent = safe(() => entitySource.read(card));
    return ent && (ent.playing || ent.hasTrack || card._entExplicit) ? ent : null;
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
    if (paletteCache.size >= 128) paletteCache.delete(paletteCache.keys().next().value);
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

  // v11.52: the cover's main colour, as Spotify picks it: 32 x 32 samples, near-black skipped, buckets of similar
  // colours weighted by how colourful and mid-bright they are; the best bucket's average. Cached per cover.
  const dominantCache = new Map();
  function dominantFrom(url) {
    if (!url) return Promise.resolve(null);
    if (dominantCache.has(url)) return dominantCache.get(url);
    const job = new Promise((resolve) => {
      const img = new Image();
      if (!url.startsWith('/')) img.crossOrigin = 'anonymous'; // other sites must allow it (CORS)
      img.onload = () => {
        try {
          const n = 32, c = document.createElement('canvas'); c.width = c.height = n;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(img, 0, 0, n, n);
          const d = x.getImageData(0, 0, n, n).data, buckets = new Map();
          for (let i = 0; i < d.length; i += 4) {
            const px = [d[i], d[i + 1], d[i + 2]], [, sat, l] = rgbToHsl(px);
            if (l < 0.15) continue; // dark areas are never the colour
            const w = 0.05 + sat * (1 - Math.abs(l - 0.5) * 1.6);
            const key = px.map((v) => v >> 5).join(',');
            const b = buckets.get(key) || { w: 0, c: [0, 0, 0], n: 0 };
            b.w += w; b.n++; b.c = b.c.map((v, k) => v + px[k]); buckets.set(key, b);
          }
          const best = [...buckets.values()].sort((p1, p2) => p2.w - p1.w)[0];
          resolve(best ? best.c.map((v) => Math.round(v / best.n)) : null);
        } catch (e) { resolve(null); } // a cover from another site without CORS cannot be read
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    if (dominantCache.size >= 64) dominantCache.delete(dominantCache.keys().next().value);
    dominantCache.set(url, job);
    return job;
  }

  // v11.52: Spotify's colours from the main colour (fitted to three covers against Spotify's own screen): the page
  // top is the colour at 70% (never lighter than 60% lightness), one screen down 35%; the lyrics card has the same
  // hue at 48% lightness with the colour's own strength.
  function spotColours(dom) {
    let top = dom.map((v) => Math.round(v * 0.7));
    const [th, ts, tl] = rgbToHsl(top);
    if (tl > 0.6) top = hslToRgb(th, ts, 0.6);
    const [h] = rgbToHsl(dom), chroma = (Math.max(...dom) - Math.min(...dom)) / 255;
    return { top, bot: dom.map((v) => Math.round(v * 0.35)), card: hslToRgb(h, Math.min(0.8, chroma * 1.1), 0.48) };
  }

  // ---------- 3. the scene: the original pen by Lucy Bichakhchyan ----------
  // Every part is built in code with three.js, so the card uses no pictures and no model files.
  // One unit is one centimetre, and the sizes follow a real compact cassette:
  // 10 wide, 6.4 tall, 0.9 deep, and 1.2 deep at the thicker part round the head.

  // Builds the cassette in the given canvas and returns start / stop / fit / dispose / setPlaying / setTrack / setLabels / state.
  function buildTape(THREE, canvas, opts) {
    'use strict';
    var still = opts.motion.matches;
    // Keep the native input rate while dragging. Limit only ordinary touch-screen playback.
    var mobile = COARSE(), nextDraw = 0;
    var limited = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
    var deckPose = false; // card (v11.5): the Tape Recorder deck (setDeck)

    var W = 10.04, H = 6.38, D = 0.87, HEAD_D = 1.2;
    var WALL = 0.1;                        // how thick the plastic is
    var HUB_X = 2.125, HUB_Y = 0.2;        // the middle of each reel
    var HUB_R = 1.05;                      // the hub the tape is wound on
    var PACK_MAX = 2.5;                    // a full reel of tape
    var ROLL_X = 4.15, ROLL_Y = -2.45, ROLL_R = 0.33;   // the two tape guides near the bottom corners
    var TAPE_Y = -2.86;                    // where the tape runs past the head

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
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
      var environment = pm.fromScene(room, 0.02);
      pm.dispose();
      room.children.forEach(function (mesh) { mesh.geometry.dispose(); mesh.material.dispose(); });
      return environment;
    }
    var roomTarget = makeRoom();
    scene.environment = roomTarget.texture;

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
      // A fixed conservative bound covers every winding position, including rapid seeks.
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(PACK_MAX, HALF));
      g.attributes.position.setUsage(THREE.DynamicDrawUsage);
      g.attributes.uv.setUsage(THREE.DynamicDrawUsage);
      g.setIndex(faces.concat(rim)); g.addGroup(0, faces.length, 0); g.addGroup(faces.length, rim.length, 1);
      return g;
    }
    // moves the outside edge of a wound tape ring to radius r
    function setPack(g, r) {
      var pos = g.attributes.position.array, uv = g.attributes.uv.array, n = SEG + 1, u = (r - HUB_R) / (PACK_MAX - HUB_R);
      for (var k = 0; k < n; k++) {
        // The rim normals already hold the unit circle coordinates.
        var rim = (k * 6 + 4) * 3, normals = g.attributes.normal.array;
        var c = normals[rim] * r, s = normals[rim + 1] * r;
        for (var j = 0; j < 6; j++) { if (j === 0 || j === 2) continue; var o = (k * 6 + j) * 3; pos[o] = c; pos[o + 1] = s; }
        uv[(k * 6 + 1) * 2] = u; uv[(k * 6 + 3) * 2] = u;
      }
      g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true;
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
    var packedAt = -1;
    function setPacks() {
      // Spin on every draw, but only upload new geometry when the tape radius has visibly changed.
      if (mobile && Math.abs(p - packedAt) < 0.0005 && p > 0.05 && p < 0.95) return;
      packedAt = p;
      var r0 = HUB_R * HUB_R, full = PACK_MAX * PACK_MAX - r0;
      left.r = Math.sqrt(r0 + (1 - p) * full); right.r = Math.sqrt(r0 + p * full);
      setPack(left.geo, left.r); setPack(right.geo, right.r);
      layRibbon();
    }

    // ---------- turning the cassette ----------
    var rotX = -0.14, rotY = 0.32, velX = 0, velY = 0, dragging = false, lastX = 0, lastY = 0, touched = 0;
    canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; lastY = e.clientY; velX = velY = 0; canvas.setPointerCapture(e.pointerId); wake(); });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      velY = (e.clientX - lastX) * 0.008; velX = (e.clientY - lastY) * 0.006;
      rotY += velY; rotX += velX; lastX = e.clientX; lastY = e.clientY; touched = performance.now();
    });
    // ends a drag and starts the coast-down
    function drop() {
      dragging = false;
      if (still) velX = velY = 0;
      touched = performance.now();
      wake();
    }
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [0, -0.2], ArrowRight: [0, 0.2], ArrowUp: [-0.15, 0], ArrowDown: [0.15, 0] }[e.key];
      if (!k) return;
      e.preventDefault(); rotX += k[0]; rotY += k[1]; touched = performance.now(); wake();
    });

    // sizes the renderer to the canvas and moves the camera so the cassette fits
    // card (v9): the part of the canvas the cassette is fitted into, as fractions { x, y, w, h } (whole canvas = 0, 0, 1, 1).
    // setFrame() moves it there smoothly across the canvas.
    // m: how much of the pen's room above and below the cassette to keep (1 = all of it; less lets it fill the frame)
    var FULL = { x: 0, y: 0, w: 1, h: 1, m: 1 };
    var frameNow = { x: 0, y: 0, w: 1, h: 1, m: 1 }, frameFrom = null, frameTo = null, frameT = 1;
    var fittedWidth = 0, fittedHeight = 0, fittedRatio = 0;
    function fit() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      mobile = COARSE();
      var cap = mobile ? (limited ? 1.25 : 1.5) : 2;
      var ratio = Math.min(window.devicePixelRatio || 1, cap);
      if (!w || !h || (w === fittedWidth && h === fittedHeight && ratio === fittedRatio)) return;
      fittedWidth = w;
      fittedHeight = h;
      fittedRatio = ratio;
      renderer.setDrawingBufferSize(w, h, ratio);
      placeCamera(w, h);
      wake();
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
    var clock = new THREE.Clock(), t = 0, raf = 0, active = false;
    function wake() {
      if (!active || raf) return;
      clock.getDelta();
      nextDraw = 0;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      active = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    fit();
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
    if (opts.track && opts.track.dur > 0) { track = opts.track; track.at = performance.now(); p = trackP(); }
    setPacks();
    function setStill(on) {
      if (still === on) return;
      still = on;
      if (still) {
        play = playTarget;
        velX = velY = 0;
        if (deckPose) rotX = rotY = 0;
      }
      wake();
    }

    // One frame. Check the cached query too, since some browsers update it before firing change.
    function frame(ts) {
      if (still !== opts.motion.matches) setStill(opts.motion.matches);
      // Use a deadline rather than skipping every other frame on 90/120 Hz screens.
      if (mobile && !dragging && !velX && !velY && frameT === 1 && !still) {
        if (ts + 1 < nextDraw) { raf = requestAnimationFrame(frame); return; }
        nextDraw = nextMobileDraw(ts, nextDraw);
      } else nextDraw = 0;
      var dt = Math.min(clock.getDelta(), 0.05); t += dt;
      // card: the reels spin up and slow down over about half a second when the player starts or stops
      play += (playTarget - play) * Math.min(1, dt * 5);
      if (Math.abs(playTarget - play) < 0.001) play = playTarget;
      var winding = false;
      if (tape.visible && track && !still) {
        // card: the tape follows the track. Small drift is eased out; a new track or a seek winds there quickly.
        var goal = trackP(), diff = goal - p, before = p, wv;
        if (!track.playing && Math.abs(diff) < 0.0001) { p = goal; wv = 0; }
        else if (Math.abs(diff) > 0.01) { p += Math.sign(diff) * Math.min(Math.abs(diff), WIND * dt); wv = Math.sign(diff) * 24; }
        else { p += diff * Math.min(1, dt * 8); wv = dt > 0 ? (p - before) / dt * TAPE_CM : 0; }
        winding = Math.abs(goal - p) > 0.0001;
        if (p !== before) {
          left.spin.rotation.z += (wv / left.r) * dt; right.spin.rotation.z += (wv / right.r) * dt;
          setPacks();
        }
      } else if (tape.visible && !still && play > 0) {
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
        if (fittedWidth && fittedHeight) placeCamera(fittedWidth, fittedHeight);
      }
      if (tape.visible && !dragging) {
        rotY += velY; rotX += velX; velY *= 0.94; velX *= 0.9;
        if (Math.abs(velX) < 0.0001) velX = 0;
        if (Math.abs(velY) < 0.0001) velY = 0;
        // left alone, the cassette comes back level and sways slowly
        var idle = performance.now() - touched > 2500;
        // card (v11.5): in the Tape Recorder deck the cassette faces straight out of its window and goes back there
        // Keep the original 60 Hz easing time independent of the refresh rate.
        var steps = dt * 60;
        if (deckPose && !still && performance.now() - touched > 1200) {
          var settle = Math.pow(0.92, steps);
          rotX *= settle; rotY *= settle;
        } else if (!deckPose && idle && !still && playTarget) {
          rotX += (-0.14 - rotX) * (1 - Math.pow(0.98, steps));
          rotY += (0.32 * Math.cos(t * 0.3) - rotY) * (1 - Math.pow(0.996, steps));
        }
      }
      rotX = Math.max(-1.2, Math.min(1.2, rotX));
      tape.rotation.set(rotX, rotY, 0);
      if (still || deckPose) tape.position.y = 0;
      else if (play > 0) tape.position.y = Math.sin(t * 0.8) * 0.05;
      renderer.render(scene, camera);
      const moving = tape.visible && (dragging || velX !== 0 || velY !== 0 ||
        (deckPose && !still && Math.abs(rotX) + Math.abs(rotY) > 0.002) || (!still && (play > 0 || winding)));
      raf = active && (moving || frameT < 1) ? requestAnimationFrame(frame) : 0;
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
        wake();
      },
      // Shows or hides the cassette.
      setTapeVisible: function (on) { if (tape.visible !== !!on) { tape.visible = !!on; wake(); } },
      // The Tape Recorder deck holds the cassette facing front.
      setDeck: function (on) { deckPose = !!on; if (deckPose && still) rotX = rotY = 0; wake(); },
      setStill: setStill,
      // card (v11.7a): a sideways drag that reached the page over the canvas (phone) turns the cassette
      spinStart: function (x) { dragging = true; lastX = x; velX = velY = 0; },
      spinMove: function (x) { if (!dragging) return; velY = (x - lastX) * 0.008; rotY += velY; lastX = x; touched = performance.now(); wake(); },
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
          wake();
        });
      },
      // card: the track to follow, { pos, dur, playing } in seconds, or null to run on the pen's own loop
      setTrack: function (tr) {
        if (tr && tr.dur > 0 && tr.pos != null) { track = { pos: tr.pos, dur: Math.max(tr.dur, 1), playing: !!tr.playing, at: performance.now() }; }
        else track = null;
        if (tape.visible && track && !still && (track.playing || Math.abs(trackP() - p) > 0.0001)) wake();
      },
      // card: true runs the tape (the player is playing), false eases it to a stop
      setPlaying: function (on) { playTarget = on ? 1 : 0; if (still) play = playTarget; wake(); },
      start: function () { if (!active) { active = true; wake(); } },
      stop: stop,
      dispose: function () {
        stop();
        scene.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          var m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(function (x) { if (x.map) x.map.dispose(); x.dispose(); });
        });
        roomTarget.dispose();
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
      this._visible = false; // Wait for the first intersection before starting graphics.
      this._panel = false;
      this._onResize = () => this._fit();
      this._onVis = () => {
        if (document.visibilityState === 'hidden') {
          this._cancelDrag?.();
          if (this._transport) this._transport.retry = false;
        }
        this._run();
      };
      this._playTimer = null;
      this._motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      this._onMotionChange = () => { this._tape?.setStill(this._motion.matches); this._deckRun(); this._tnRun(); };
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
        npCover: $('.np .art'), npArt: $('.np .art img'), npSticker: $('.np .quality-sticker'), formatStickers: this.shadowRoot.querySelectorAll('.quality-sticker'), sleeve: $('.album-sleeve'), pgSleeve: $('.pgsleeve'), npTitle: $('.np .ti'), npArtist: $('.np .ar'), npQ: $('.np .q'), lyr: $('.lyr'),
        // v9: progress bar, right-hand buttons, queue panel, lyrics view
        prog: $('.prog'), bar: $('.prog .bar'), tcur: $('.prog .cur'), ttot: $('.prog .tot'),
        ext: $('.ext'), mic: $('.ext .mic'), qbtn: $('.ext .qb'), fs: $('.ext .fsb'), vol: $('.ext .vol'), vbtn: $('.ext .vb'), vbar: $('.ext .vbar'),
        qp: $('.qp.qu'), qhead: $('.qu .qh'), qresize: $('.qu .qresize'), qx: $('.qu .qx'), qlist: $('.qu .ql'), qdim: $('.qdim'), tabs: [...this.shadowRoot.querySelectorAll('.qu .tab')],
        lyv: $('.lyv'), lyvScroll: $('.lyv .sc'), lyvLines: $('.lyv .lines'),
        // v9 Connect: the button, its panel, and the "Playing on …" line in the now-playing row
        cbtn: $('.ext .cb'), tip: $('.tip'),
        // v11 phone layout: top bar, menu, full-screen exit, queue header + mini player, Connect volume footer
        np: $('.np'), shr: $('.np .shr'), micTxt: $('.ext .mic .plt'), cbTxt: $('.ext .cb .cbt'), top: $('.top'), tdn: $('.top .tdn'), t1: $('.top .t1'), t2: $('.top .t2'), more: $('.top .more'), menu: $('.menu'), fsx: $('.fsx'),
        qt1: $('.qu .qt1'), qclr: $('.qu .qclr'),
        qmini: $('.qmini'), mArt: $('.qmini .art img'), mTi: $('.qmini .ti'), mPrev: $('.qmini .mpv'), mPlay: $('.qmini .mpp'), mNext: $('.qmini .mnx'), mBar: $('.qmini .mbar'),
        cvs: $('.cfoot .cvs'), pct: $('.cfoot .pct'), ctitle: $('.cp .ttl'), cp: $('.cp'), chead: $('.cp .qh'), cx: $('.cp .qx'), clist: $('.cp .ql'), npDev: $('.np .dev'), npDevText: $('.np .dev .dev-text'), npDevSource: $('.np .dev .dev-source'),
        // v11.4: one-line phone lyrics, the expand button, and the full-screen lyrics sheet
        lyOne: $('.lyv .one'), lyx: $('.lyv .lyx'), lyf: $('.lyf'), lfdn: $('.lyf .lfdn'), lft1: $('.lyf .lft b'), lft2: $('.lyf .lft span'),
        lfsc: $('.lyf .lfsc'), lfl: $('.lyf .lfl'), lfp: $('.lyf .lfp'), lfbar: $('.lyf .lfp .bar'), lfcur: $('.lyf .lfp .cur'), lfrem: $('.lyf .lfp .tot'),
        lfpp: $('.lyf .lfpp'), lfshr: $('.lyf .lfshr'),
        // v11.7: the page under the phone player (scrolls up): lyrics, next in queue, playing on
        pg: $('.pg'), pgs: $('.pg .pgs'), pgl: $('.pgl'), pglb: $('.pgl .pglb'), pgll: $('.pgl .pgll'), pgq: $('.pgq'), pgql: $('.pgq .pgql'),
        pgd: $('.pgd'), pgdN: $('.pgd .pgdt b'), pgdS: $('.pgd .pgdt span'),
        // v11.9: the phone home screen (Music Assistant)
        lk: $('.np .lk'), toast: $('.toast'), // v11.12: like button and the little message under it
        home: $('.home'), hmNow: $('.home .hmnow'), hmG: $('.home .hmg'), hmP: $('.home .hmp'), hmPT: $('.home .hmp span'), hmB: $('.home .hmb'),
        hmM: $('.hmmini'), hmMI: $('.hmmini img'), hmMT: $('.hmmini .hmmt b'), hmMA: $('.hmmini .hmmt-detail > span'), hmBar: $('.hmmini .hmmini-progress'), hmMP: $('.hmmini .hmmpp'), hmMDev: $('.hmmini .hmmdev'), hmMLk: $('.hmmini .hmmlk'), // v11.54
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
        dmore: $('.dmore'), tn: $('.tn'), tnBox: $('.tn-box'), tnPlat: $('.tn-plat'), tnRec: $('.tn-rec'), tnSheen: $('.tn-sheen'), tnArm: $('.tn-arm'), tnArms: $('.tn-shadow-pose'),
        cd: $('.cd-player'), cdBox: $('.cd-box'), cdTitle: $('.cd-title'), cdArtist: $('.cd-artist'),
        cdNumber: $('.cd-number'), cdArt: $('.cd-art'),
        artP: $('.art-player'), artBox: $('.art-box'), artImg: $('.art-box img'), artView: $('.art-view'), artBig: $('.art-view .art-big'), artX: $('.art-view .art-x'), artTitle: $('.art-title'), tmini: $('.tmini'), tmTi: $('.tm-ti'), tmAr: $('.tm-ar'), tmSrc: $('.tm-src'), tmL2: $('.tm-l2'), tmLk: $('.tm-lk'), tmPp: $('.tm-pp'), tmOpen: $('.tm-open'), // v11.52
        npxC: $('.npx-c'), npxT: $('.npx-t'), npxQ: $('.npx-q'), // v11.39: phone row under the buttons
        // v11.33; artTitle v11.34
        tnGrab: $('.tn-grab'), tnHit: $('.tn-hit'), tnLt: $('.tn-lt'), tnLa: $('.tn-la'), tnLs: $('.tn-ls'), tnPw: $('.tn-pw'), tnSs: $('.tn-ss'),
        tnSp: [...this.shadowRoot.querySelectorAll('.tn-sp')], tnFd: $('.tn-fd'), tnBub: $('.tn-bub') };
      this._view = 'cassette'; // the view attribute is set on first connect (a constructor may not add attributes)
      this._qtab = 'queue'; this._fs = null; this._pos = null; this._progTimer = null;
      this._lyr = null; this._lyrKey = null; this._lyrPos = null; this._lyrTimer = null;
      this._hideTimer = null;
      this._input = 'touch'; // last way the controls were brought up: 'mouse' or 'touch'
      this._bindButton();
      this._bindControls();
      this._bindTransport();
      this._bindExtras();
      this._bindTips();
      this._bindPhone();
      this._bindDeck(); // v11.5: Tape Recorder deck
      this._bindTn(); // v11.16: Turntable
      this._bindCd();
      this._bindArt(); // v11.33: Default theme (cover art)
      this._bindArtView();
      this._bindPg(); // v11.7: the page under the phone player
      this._bindHome(); // v11.9: the phone home screen
      this._bindDesktopArtistBio();
      this._els.lk.addEventListener('click', (e) => { e.stopPropagation(); this._like(); }); // v11.12
    }

    // Builds the scene the first time, then keeps it running only while visible.
    connectedCallback() {
      document.addEventListener('visibilitychange', this._onVis);
      this._motion.addEventListener?.('change', this._onMotionChange);
      this._ro = new ResizeObserver(() => {
        if (this._tapeRunning) this._tape.fit();
        this._placeLyrics(); this._arrange(); this._fitMq();
        if (this.hasAttribute('home')) this._els.hmB.querySelectorAll('.hmrow').forEach((shelf) => {
          shelf.dispatchEvent(new Event('shelf-resize'));
        });
      });
      this._ro.observe(this._els.card);
      this._ro.observe(this._els.ctl, { box: 'border-box' });
      this._ro.observe(this._els.dkSlot); // v11.5: the deck's window changes size (fonts, full screen)
      this._io = new IntersectionObserver((entries) => { this._visible = entries[entries.length - 1].isIntersecting; this._run(); });
      this._io.observe(this);
      this._sleeveObserver = new IntersectionObserver(([entry]) => {
        this._phoneSleeveVisible = entry.isIntersecting;
        if (entry.isIntersecting) this._paintPhoneAlbumSleeve(this._src());
      }, { root: this._els.pg });
      this._sleeveObserver.observe(this._els.pgSleeve);
      loadCardFonts();
      this._applyPanel();
      if (this._ctlMode() === 'always') this._showControls();
      if (!this.hasAttribute('view')) this._setView(this._view);
      this._paintFs();
      document.addEventListener('keydown', this._onKey);
      document.addEventListener('fullscreenchange', this._onFsChange);
      document.addEventListener('webkitfullscreenchange', this._onFsChange);
      if (this.hasAttribute('deck')) this._deckRun(); // v11.5
      this._run();
    }

    // Stops the loop and the observers when the card leaves the page; the scene is kept.
    disconnectedCallback() {
      this._closeArtView(); // v11.35: the viewer lives on document.body; it goes with the card
      this._visible = false;
      this._buildFailed = false;
      this._finishTransport();
      this._clearMediaSession();
      this._cancelDrag?.();
      this._sample = null;
      this._resumeAt = null;
      clearTimeout(this._holdT);
      this._holdT = null;
      document.removeEventListener('visibilitychange', this._onVis);
      this._motion.removeEventListener?.('change', this._onMotionChange);
      window.removeEventListener('resize', this._onResize);
      if (this._ro) this._ro.disconnect();
      if (this._io) this._io.disconnect();
      this._sleeveObserver?.disconnect();
      this._phoneSleeveVisible = false;
      this._phoneSleeveKey = null;
      this._cover(false);
      if (this._playTimer) clearInterval(this._playTimer);
      this._playTimer = null;
      if (this._playerRaf) cancelAnimationFrame(this._playerRaf);
      this._playerRaf = 0;
      this._renderedState = null;
      clearTimeout(this._cdCoverTimer);
      clearTimeout(this._cdVolumeTimer);
      this._cdVolumeTimer = null;
      this._els.cd.classList.remove('cover-preview');
      this._cdPlayingTrack = null;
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
      this._progOn();
      this._playRequest = null;
      this._finishHomePlayback();
      const dismiss = this._phoneDismiss;
      this._phoneDismiss = null;
      dismiss?.forEach((animation) => animation.cancel());
      this._closeDesktopArtistBio();
      this._closeHomeBrowse();
      this._run();
    }

    // Reads the YAML config and applies it; the labels are redrawn in place.
    setConfig(config) {
      this._finishTransport();
      const c = { ...DEFAULTS, ...(config || {}) };
      if (['auto', 'entity', 'always'].indexOf(c.source) < 0) c.source = 'auto';
      this._auto = null;
      this._config = c;
      this._followFilters = null;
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

    // Compare the latest update with what actually reached the screen. Several HA events
    // can arrive in a single frame, including a track change followed by a volume report.
    set hass(h) {
      this._hass = h;
      // Observe every acknowledgement, even if several updates share a frame.
      if (this._transport) this._checkTransport();
      if (!this._config || !this._isVisibleOnScreen() || this._playerRaf) return;
      const id = this._entityId();
      if (id === this._observedId && h?.states[id] === this._renderedState) return;
      this._playerRaf = requestAnimationFrame(() => {
        this._playerRaf = 0;
        if (!this._isVisibleOnScreen()) return;
        if (this._homePlayback || this._resumeAt || !this._updatePlayerFields()) this._syncPlayer();
      });
    }

    // Paints only what changed (position or volume) when the same player sends an update; false means a full _syncPlayer is needed.
    _updatePlayerFields() {
      const id = this._entityId(), st = this._hass?.states[id], previous = this._renderedState;
      if (!id || id !== this._syncedPlayer || id !== this._observedId || !previous || st?.state !== previous.state) return false;
      const attrs = st.attributes, old = previous.attributes;
      if (!attrs || !old) return false;
      let position = false, volume = false;
      for (const key of new Set([...Object.keys(attrs), ...Object.keys(old)])) {
        if (attrs[key] === old[key]) continue;
        if (key === 'media_position' || key === 'media_position_updated_at') position = true;
        else if (key === 'volume_level' || key === 'is_volume_muted') volume = true;
        else return false;
      }
      const src = this._src();
      if (src?.entity !== id || !src.hasTrack || src.playing !== this._pos?.playing) return false;
      this._renderedState = st;
      if (position) {
        this._syncPlayerPosition(src);
        if (this.hasAttribute('tn')) this._tnRun();
        if (!src.playing) { this._paintProgress(); this._lyricTick(); }
      }
      if (volume) {
        this._paintVolume(src);
        if (this.hasAttribute('tn')) this._paintTnVolume(src);
      }
      return true;
    }

    // Calls a media_player action on a player (the followed one when no id is given).
    _call(service, data, id, onError) {
      if (!this._hass) return;
      id = id || this._entityId();
      if (!id) return;
      this._hass.callService('media_player', service, { entity_id: id, ...(data || {}) })
        .catch((e) => {
          console.warn('[cassette-3d-card]', service, 'failed on', id, e);
          onError?.();
        });
    }

    // Players the card may follow on its own (no entity set): every media player that is there and not hidden, minus
    // browser tabs and TV remotes (CONNECT_SKIP), other browsers' Music Assistant players (v11.26) and connect_exclude. Unlike Connect's list, duplicates such as
    // Music Assistant's _2 players count, since the one playing may be either.
    _canFollow(id) {
      const st = this._hass.states[id];
      if (!st || st.state === 'unavailable' || st.state === 'unknown') return false;
      if (!this._followFilters) {
        const list = (v) => new Set([].concat(v || []).map(String));
        this._followFilters = { ex: list(this._config.connect_exclude), inc: list(this._config.connect_include) };
      }
      const { inc, ex } = this._followFilters;
      const reg = this._hass.entities?.[id];
      if (inc.has(id)) return true;
      // v11.26: other browsers' Music Assistant players are left out, as in Connect (this browser's own one stays)
      const B = browserCopies(this._hass);
      if (B.all.has(id) && id !== B.mine) return false;
      return !(ex.has(id) || reg?.hidden || CONNECT_SKIP.has(reg?.platform || ''));
    }

    // Every media player the card may follow on its own (see _canFollow).
    _followable() {
      return playerIds(this._hass.states).filter((id) => this._canFollow(id));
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
      // v11.23: a speaker the card just started (home tile, Jump back in) is shown while its music starts, plays or is
      // paused; once it stops for more than 4 s (not just the gap between songs), or never starts within 30 s, the
      // card goes back to the Connect pick / entity / automatic.
      const st = this._started;
      if (st) {
        const now = Date.now(), state = S[st.id]?.state;
        const busy = state === 'playing' || state === 'buffering' || state === 'paused';
        if (busy) { st.seen = true; st.idle = 0; } else if (st.seen && !st.idle) st.idle = now;
        const starting = !st.seen && live(st.id) && now - st.at < 30000;
        const between = st.seen && st.idle && now - st.idle < 4000;
        if (busy || starting || between) { this._entExplicit = true; return st.id; }
        this._started = null;
      }
      if (live(this._picked)) { this._entExplicit = true; return this._picked; }
      if (this._config.entity) { this._entExplicit = true; return this._config.entity; }
      // The active auto-selected player is sticky. Unrelated sensor updates need no discovery.
      if (this._auto && S[this._auto]?.state === 'playing' && this._canFollow(this._auto)) return this._auto;
      const ids = this._followable();
      const playing = ids.filter((id) => S[id].state === 'playing');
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
    _coverKey(src) {
      if (!src?.hasTrack) return null;
      const attrs = this._hass?.states[src.entity]?.attributes;
      return JSON.stringify([src.entity, src.title, src.artist, src.album, attrs?.media_content_id]);
    }

    // The cover link for the followed song ('' if none); Home Assistant's shared proxy link gets a per-song cache key so an old cover is not reused.
    _artFor(src) {
      const S = src && srcOf(src.key);
      const url = (S && S.art && safe(() => S.art(this, src))) || '';
      // HA can reuse one player proxy for multiple covers. Leave external and signed URLs intact.
      if (!src?.hasTrack || !url.startsWith('/api/media_player_proxy/') || /[?&]authSig=/.test(url)) return url;
      const key = this._coverKey(src), cached = this._proxyArt;
      // A fetch during buffering can still return the preceding track's pixels.
      if (cached?.key !== key || cached.raw !== url || (cached.buffering && src.playing)) {
        const sep = url.includes('?') ? '&' : '?';
        const buffering = this._hass.states[src.entity].state === 'buffering';
        const revision = (cached?.revision || 0) + 1;
        this._proxyArt = { key, raw: url, revision, buffering, url: url + sep + 'c3d=' + Date.now() + '-' + revision };
      }
      return this._proxyArt.url;
    }

    // The solid player background follows the artwork independently of playback state.
    _syncArt(src) {
      const followArt = this._config.color_from_art !== false;
      const track = this._coverKey(src);
      const art = followArt ? this._artFor(src) : '';
      const url = art || (followArt && track && track === this._backgroundTrack ? this._artUrl : '') || '';
      this._backgroundTrack = track;
      if (url === this._artUrl) return;
      this._artUrl = url;
      const apply = (pal, dom) => {
        if (this._artUrl !== url) return;
        const sp = dom ? spotColours(dom) : null; // v11.52: Spotify's colours from the cover's main colour
        this._lyfColour(sp ? sp.card : pal?.hi, !!sp);
        const [hue, saturation] = pal ? rgbToHsl(pal.hi) : [0, 0];
        const rgb = pal ? hslToRgb(hue, Math.min(.35, saturation), .13) : [18, 16, 22];
        this._els.card.style.backgroundColor = `rgb(${rgb.join(',')})`;
        this.style.setProperty('--c3d-bgc', `rgb(${rgb.join(',')})`);
        // v11.42: Spotify's lighter gradient: the cover's hue at 44% lightness, down to 21% (v11.43: every layout but the deck)
        const top = sp ? sp.top : pal ? hslToRgb(hue, Math.min(.55, saturation), .44) : [83, 83, 83];
        const bot = sp ? sp.bot : pal ? hslToRgb(hue, Math.min(.45, saturation * .8), .21) : [24, 24, 24];
        this._bgTop = `rgb(${top.join(',')})`;
        this._bgRgb = [top, bot]; // v11.51: for the top bar's colour at the scroll position (_paintBarColour)
        this.style.setProperty('--c3d-bg-top', this._bgTop);
        this.style.setProperty('--c3d-bg-bot', `rgb(${bot.join(',')})`);
        this._paintBarColour();
        if (this._fs === 'page') this._themeColor(true);
      };
      if (url) Promise.all([engine().paletteFrom(url), dominantFrom(url)]).then(([pal, dom]) => apply(pal, dom));
      else apply(null, null);
    }

    // A timestamp-less player can repeat the same sample across unrelated HA updates.
    // Anchor it once, then advance it only while playing, without accumulating drift.
    _readPlayer() {
      const src = readEntity(this._hass, this._entityId());
      const a = this._hass?.states[src?.entity]?.attributes;
      if (!src?.hasTrack || src.pos == null || Number.isFinite(Date.parse(a?.media_position_updated_at))) {
        this._sample = null;
        return src;
      }
      const key = JSON.stringify([src.entity, src.title, src.artist, src.album, a.media_content_id, a.media_track]);
      const now = performance.now(), last = this._sample;
      const same = last?.key === key && last.raw === src.pos;
      const pos = same ? last.pos + (last.playing ? (now - last.at) / 1000 : 0) : src.pos;
      if (!same || last.playing !== src.playing) {
        this._sample = { key, entity: src.entity, raw: src.pos, pos, at: now, playing: src.playing };
      }
      src.pos = src.dur > 0 ? Math.min(src.dur, pos) : pos;
      return src;
    }

    // Stores the song position for the progress bar, lyrics and tape, and moves the tape to it.
    _syncPlayerPosition(src) {
      const now = performance.now();
      this._pos = src?.hasTrack ? { pos: src.pos, dur: src.dur, at: now, playing: src.playing } : null;
      if (this._lyrPos && this._pos) this._lyrPos = { pos: src.pos, at: now, playing: src.playing };
      if (this._tapeRunning && !this._cue) {
        this._tape.setStill(this._motion.matches);
        this._tape.setTrack(this._trackInfo(src));
      }
    }

    // State changes drive the UI. Polling still handles delayed Home transitions and background maintenance.
    _pollPlayer() {
      if (this._homePlayback || this._resumeAt || (this._homeSince && !this.hasAttribute('home')) ||
          Date.now() - this._lastPlayerSync >= 5000) this._syncPlayer();
      else if ((this.hasAttribute('phone') || this.hasAttribute('land')) && this._phoneBottom()) this._arrange();
    }

    // Matches everything to the player (checked every second, and when Home Assistant reports a change): controls, lyrics, panels, themes, home screen, like, Jump back in, lock-screen controls.
    _syncPlayer() {
      if (this._transport) this._checkTransport();
      this._lastPlayerSync = Date.now();
      if ((this.hasAttribute('phone') || this.hasAttribute('land')) && this._phoneBottom()) requestAnimationFrame(() => this._arrange()); // v11: M3 Control Strip came or went
      const src = this._src();
      this._syncedPlayer = src?.entity;
      this._observedId = this._entityId();
      this._renderedState = this._hass?.states[this._observedId];
      this._syncPlayerPosition(src);
      this._canSeek = !!(src && src.hasTrack && src.dur > 0 && (!src.caps || src.caps.seek !== false));
      this._syncArt(src);
      this._syncCurrentTrackMarkers(src);
      if (this._els.sleeve.open && src?.hasTrack) this._openAlbumSleeve(src);
      this._noteRecent(src);
      this._paintControls(src);
      this._paintDesktopArtistBio(src);
      this._syncLyrics(src);
      this._paintHomeNav(src);
      if (this._view === 'queue') this._renderQueue();
      if (this._view === 'connect') this._renderConnect();
      this._paintDevice(src);
      if (this.hasAttribute('lyf')) { this._paintLyf(src); if (!this._controlsProgress()) this._paintLyfProg(); }
      if (this.hasAttribute('deck')) this._paintDeck(src); // v11.5
      const theme = this._themeName();
      if ((theme === 'turntable') !== this.hasAttribute('tn') || (theme === 'cd_player') !== this.hasAttribute('cd-player') ||
          (theme === 'default') !== this.hasAttribute('art-theme')) this._arrange();
      if (this.hasAttribute('tn')) this._paintTn(src); // v11.16
      if (this.hasAttribute('cd-player')) this._paintCd(src);
      if (this.hasAttribute('art-theme')) this._paintArt(src); // v11.33
      if (this.hasAttribute('dpage')) this._paintArtistBio(src); // v11.58: the desktop page's About the artist
      if (this._pgOn()) { this._renderPgLyr(); this._paintPg(src); } // v11.7: the cards under the player
      this._paintHome(src); // v11.9: the home screen when nothing plays (phone, Music Assistant)
      this._paintLike(src); // v11.12: the heart next to the song
      this._paintMini(src); // v11.52: the scrolled header's mini player
      if (this.hasAttribute('home')) this._paintHomeMiniLike(); // v11.54: after _paintLike
      this._remember(src); // v11.14: the last song, for Jump back in
      this._resumeTick(src);
      const labels = this._labels(src);
      const key = labels.join('\n');
      if (key !== this._labelKey) {
        this._labelKey = key;
        this._els.canvas.setAttribute('aria-label', `A clear cassette tape in 3D with a paper label on each side. One says ${labels[0].replace(/^\n/, '').replace('\n', ' - ')} and the other says ${labels[1].replace(/^\n/, '').replace('\n', ' - ')}, in handwriting. The two reels turn while music plays. Drag the cassette, or press the arrow keys, to turn it.`);
        if (this._tapeRunning) this._tape.setLabels(labels[0], labels[1]);
      }
      this._syncMediaSession(src);
      this._progOn();
      if (this.hasAttribute('deck')) this._deckRun();
      const on = isPlaying(this._config.source, src);
      if (on === this._lastPlaying) return;
      this._lastPlaying = on;
      if (this._tapeRunning) this._tape.setPlaying(on);
      // auto mode: controls held up while paused start their fade once music plays
      if (on && this._els.ctl.classList.contains('show')) this._armHide();
    }

    // Removes this card's song and buttons from the browser's media controls (lock screen, media keys) if this card owns them.
    _clearMediaSession() {
      clearTimeout(this._mediaSessionRetry);
      if (mediaSessionOwner !== this) return;
      mediaSessionOwner = null;
      this._mediaSessionKey = null;
      const session = navigator.mediaSession;
      if (session.metadata !== this._mediaSessionMetadata) return;
      for (const action of MEDIA_SESSION_ACTIONS) safe(() => session.setActionHandler(action, null));
      session.metadata = null;
      session.playbackState = 'none';
    }

    // Only the local Browser Mod player may delegate skips to its active MA queue.
    _skipTarget(player, direction) {
      if (player.caps?.[direction]) return player;
      const browser = thisBrowser(this._hass);
      if (!browser?.ma || player.entity !== browser.id || !player.title ||
          maQueuePlayer(this._hass, player.entity) !== browser.ma) return null;
      const queue = readEntity(this._hass, browser.ma);
      return queue?.caps[direction] && queue.title === player.title &&
        (!player.artist || !queue.artist || player.artist === queue.artist) ? queue : null;
    }

    // Shows the followed song in the browser's media controls (lock screen, media keys) and wires play, pause, previous and next to the card.
    _syncMediaSession(src) {
      const session = navigator.mediaSession;
      if (!session || typeof MediaMetadata !== 'function') return;
      if ((!src?.hasTrack && !src?.playing) || !this.isConnected) {
        this._clearMediaSession();
        return;
      }

      const art = this._artFor(src);
      const artworkUrl = art && safe(() => new URL(art, document.baseURI).href);
      const state = this._canPause(src) ? 'playing' : 'paused';
      const previous = this._skipTarget(src, 'prev'), next = this._skipTarget(src, 'next');
      const key = JSON.stringify([src.key, src.entity, src.title, src.artist, src.album, artworkUrl, state, src.caps,
        previous?.entity, next?.entity]);
      if (key === this._mediaSessionKey && mediaSessionOwner &&
          (mediaSessionOwner !== this || session.metadata === this._mediaSessionMetadata)) return;

      const metadata = safe(() => new MediaMetadata({
        title: src.title, artist: src.artist, album: src.album,
        artwork: artworkUrl ? [{ src: artworkUrl }] : [],
      }));
      if (!metadata) return;
      this._mediaSessionKey = key;
      mediaSessionOwner = this;
      this._mediaSessionMetadata = metadata;
      session.metadata = metadata;
      const current = () => {
        if (mediaSessionOwner !== this || session.metadata !== metadata || !this.isConnected) return null;
        const player = this._src();
        return player?.key === src.key && player?.entity === src.entity ? player : null;
      };
      const skip = (direction) => {
        const player = current();
        const target = player && this._skipTarget(player, direction);
        if (target) this._control(direction, target);
      };
      const handlers = {
        play: src.caps?.play === false ? null : () => {
          const player = current();
          if (player && !this._canPause(player)) this._control('play', player, true);
        },
        pause: src.caps?.play === false ? null : () => {
          const player = current();
          if (this._canPause(player)) this._control('play', player, false);
        },
        previoustrack: previous ? () => skip('prev') : null,
        nexttrack: next ? () => skip('next') : null,
      };
      const register = () => {
        if (mediaSessionOwner !== this || session.metadata !== metadata || !current()) return;
        for (const action of ['seekbackward', 'seekforward']) safe(() => session.setActionHandler(action, null));
        for (const action of MEDIA_SESSION_ACTIONS) safe(() => session.setActionHandler(action, handlers[action]));
      };
      session.playbackState = state;
      register();
      clearTimeout(this._mediaSessionRetry);
      // WebKit can ignore handlers registered before the underlying audio becomes active.
      if (src.playing) this._mediaSessionRetry = setTimeout(register, 350);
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
      requestAnimationFrame(() => { this._fit(); if (this._tapeRunning) this._tape.fit(); });
    }

    // Sets the panel height to the window space below the card's top edge.
    _fit() {
      if (!this._panel || !this.isConnected) return;
      if (this.hasAttribute('pagefs')) { this.style.setProperty('--c3d-fill-h', window.innerHeight + 'px'); return; }
      const top = this.getBoundingClientRect().top + window.scrollY;
      this.style.setProperty('--c3d-fill-h', Math.max(0, Math.floor(window.innerHeight - top)) + 'px');
    }

    // Only the cassette and Tape Recorder need WebGL. Reuse a stopped scene on return.
    _runTape() {
      const wanted = this._tapeVisible && this._sceneVisible();
      if (!wanted) {
        if (this._tapeRunning) this._tape.stop();
        this._tapeRunning = false;
        return;
      }
      if (!this._tape) { this._build(); return; }
      if (this._tapeRunning) return;
      const src = this._src(), labels = this._labels(src);
      this._tape.setStill(this._motion.matches);
      this._tape.setLabels(labels[0], labels[1]);
      this._tape.setPlaying(isPlaying(this._config.source, src));
      this._tape.setTrack(this._trackInfo(src));
      this._tape.fit();
      this._tapeRunning = true;
      this._tape.start();
    }

    // Loads three.js and builds the 3D scene once, only when the cassette is shown on screen.
    async _build() {
      if (this._building || this._tape || this._buildFailed) return;
      this._building = true;
      try {
        const THREE = await loadDeps();
        if (!this._tapeVisible || !this._sceneVisible()) return;
        if (!this._tape) {
          const src = this._src();
          const labels = this._labels(src);
          this._labelKey = labels.join('\n');
          this._lastPlaying = isPlaying(this._config.source, src);
          this._tape = buildTape(THREE, this._els.canvas, {
            labelA: labels[0], labelB: labels[1], playing: this._lastPlaying, track: this._trackInfo(src), motion: this._motion,
          });
          this._syncArt(src);
          if (this.hasAttribute('deck')) this._tape.setDeck(true); // v11.5
          this._laidOut = false;
          this._arrange();
        }
      } catch (e) {
        this._buildFailed = true;
        console.error('[cassette-3d-card] could not start the scene', e);
      } finally {
        this._building = false;
      }
      if (this._tape) this._runTape();
    }

    // True while the card is on the page, scrolled into view, and the browser tab is visible.
    _isVisibleOnScreen() {
      return this.isConnected && this._visible && document.visibilityState !== 'hidden';
    }

    // True when the cassette / turntable / deck can be seen (on screen, not under the home screen, the lyrics sheet or a full phone sheet).
    _sceneVisible() {
      return this._isVisibleOnScreen() && !this.hasAttribute('home') && !this.hasAttribute('lyf') &&
        !this._artScrolledOut && !(this.hasAttribute('phone') &&
          ((this.hasAttribute('tn') && this._view === 'connect') ||
           (this._view === 'queue' && this.hasAttribute('queue-expanded'))));
    }

    // Run the scene while it remains visible, including behind a partially open phone queue sheet.
    _run() {
      const visible = this._isVisibleOnScreen();
      // Synchronize the current view before deciding whether to load WebGL.
      if (visible && !this._playTimer) {
        this._playTimer = setInterval(() => this._pollPlayer(), 1000);
        this._syncPlayer();
      } else if (!visible && this._playTimer) {
        clearInterval(this._playTimer);
        this._playTimer = null;
      }
      const sceneVisible = this._sceneVisible();
      this._runTape();
      this.toggleAttribute('cd-visible', sceneVisible && this.hasAttribute('cd-player'));
      if (sceneVisible) {
        this._tnRun();
        this._deckRun();
      } else {
        if (this._tnRaf) cancelAnimationFrame(this._tnRaf);
        if (this._dkRaf) cancelAnimationFrame(this._dkRaf);
        this._tnRaf = this._dkRaf = 0;
      }
      this._progOn();
      this._runLyricTimer();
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
      this._runLyricTimer();
      this._renderLyrics();
      this._renderLyf();
      this._renderPgLyr();
      this._lyricTick();
    }

    // Starts or stops the 250 ms lyric tick: only for synced lyrics, while playing and on screen.
    _runLyricTimer() {
      const run = this._lyr?.status === 'synced' && this._lyrPos?.playing &&
        this._isVisibleOnScreen() && !this.hasAttribute('home');
      if (run && !this._lyrTimer) this._lyrTimer = setInterval(() => this._lyricTick(), LYRIC_TICK_MS);
      if (!run && this._lyrTimer) { clearInterval(this._lyrTimer); this._lyrTimer = null; }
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
      if (this._view === 'lyrics' && this.hasAttribute('phone') && !this._fs) this._paintOne(i);
      if (this.hasAttribute('lyf')) this._tickLyf(i);
      if (this.hasAttribute('pgdown')) this._tickPgLyr(i); // v11.7
      // v11.99: computers keep the one line while Queue / Connect is open (it sits under the cover beside the panel)
      const side = (this._view === 'queue' || this._view === 'connect') && !['phone', 'land', 'narrow', 'deck', 'home'].some((a) => this.hasAttribute(a));
      if ((this._view !== 'cassette' && !side) || !L || !p || !C) { this._setLyric(''); return; }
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
      [['pv', 'prev'], ['nx', 'next']].forEach(([cls, what]) => {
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
      if (!ctl.classList.contains('show')) { ctl.classList.add('show'); this.setAttribute('ctl', ''); this._paintControls(); this._progOn(); }
      this._armHide();
    }

    // Hides the controls at once (never in always mode).
    _hideControls() {
      if (this._ctlMode() === 'always') return;
      if (this._phoneFixed() || this.hasAttribute('desktop-home-controls') || this.hasAttribute('artist-info')) return; // v11: phone layout (not full screen) keeps its controls, like Spotify
      if ((this._view === 'queue' || this._view === 'connect') && !this.hasAttribute('narrow')) return; // v9: an open panel keeps them up
      clearTimeout(this._hideTimer);
      this._els.ctl.classList.remove('show');
      this.removeAttribute('ctl');
      if (this._fs && this.hasAttribute('phone') && !this._els.menu.hidden) this._closeMenu();
      this._progOn();
      this._tipHide();
    }

    // A tap: shows the controls, or hides them if they are already up.
    _toggleControls() {
      // v11.128 / v11.130: sideways in full screen the controls stay; taps there are read by _bindLandTopTap instead
      // (several tap paths could each toggle the top bar, so one tap showed and hid it again)
      if (this._fs && this.hasAttribute('land')) return;
      if (this._els.ctl.classList.contains('show')) this._hideControls();
      else this._showControls('touch');
    }

    // v11.130: sideways in full screen, one handler for the whole card reads a short tap (pointerdown → pointerup, under
    // 12 px and 600 ms) anywhere that is not a button, the cover, a sheet or the menu, and shows / hides the top bar.
    _bindLandTopTap() {
      const E = this._els;
      let t0 = null;
      const skip = 'button, a, input, select, textarea, [role="slider"], [role="button"], .art-box, .qp, .lyv, .lyf, .menu, .tn-grab, .cd-box';
      E.card.addEventListener('pointerdown', (e) => {
        t0 = this._fs && this.hasAttribute('land') && e.isPrimary && this._view === 'cassette' ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
      }, true);
      E.card.addEventListener('pointerup', (e) => {
        const d = t0; t0 = null;
        if (!d || d.id !== e.pointerId || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 600) return;
        const el = e.composedPath()[0];
        if (el && el.closest && el.closest(skip)) return;
        this._revealLandTop(!this.hasAttribute('ltop'));
      }, true);
      E.card.addEventListener('pointercancel', () => { t0 = null; }, true);
    }

    // v11.128: shows the sideways full-screen top bar (host attribute ltop) for 4 s, or hides it; it stays while the ⋯
    // menu is open.
    _revealLandTop(on) {
      clearTimeout(this._ltopT);
      this.toggleAttribute('ltop', on);
      if (!on) return;
      const later = () => { this._ltopT = setTimeout(() => { if (this._els.menu.hidden) this.removeAttribute('ltop'); else later(); }, 4000); };
      later();
    }

    // (Re)starts the fade timer: 3 s after mouse movement, 4 s after a tap. In auto mode the
    // controls only fade while music plays; _syncPlayer re-arms the timer when play starts.
    _armHide() {
      clearTimeout(this._hideTimer);
      const mode = this._ctlMode();
      if (mode === 'always' || mode === 'off' || this._phoneFixed() || this.hasAttribute('desktop-home-controls') || this.hasAttribute('artist-info')) return;
      if (this._fs && this.hasAttribute('phone') && this._view === 'lyrics') return;
      const ms = mode === 'auto' && this._input === 'mouse' ? HIDE_MOUSE_MS : HIDE_TOUCH_MS;
      this._hideTimer = setTimeout(() => {
        if (mode === 'auto' && !this._lastPlaying) return; // paused / nothing loaded: stay up
        this._hideControls();
      }, ms);
    }

    // A missing title alone does not mean the player is idle.
    _canResumeLast(src) {
      if (src?.playing || src?.hasTrack) return false;
      const id = src?.entity || this._entityId();
      return !id || ['off', 'idle', 'standby'].includes(this._hass?.states[id]?.state);
    }

    // Keep buffering separate from playback time. A buffering stream still offers Pause.
    _canPause(src) {
      return !!src && (src.playing || this._hass?.states[src.entity]?.state === 'buffering');
    }

    // Wires every play / pause button so a tap remembers what was shown and sends one confirmed play or pause (_requestTransport).
    _bindTransport() {
      const E = this._els;
      const toggles = [E.play, E.mPlay, E.lfpp, E.hmMP, E.tnSs, E.tnHit];
      this._transportButtons = toggles;
      for (const button of toggles) {
        // Capture what was displayed at pointer-down, before HA can repaint the button.
        const intent = () => ({
          entity: this._syncedPlayer,
          play: !(button === E.tnHit ? E.tnSs : button).classList.contains('on'),
        });
        let press;
        button.addEventListener('pointerdown', (e) => {
          if (e.isPrimary && e.button === 0) press = intent();
        });
        button.addEventListener('pointercancel', () => { press = null; });
        button.addEventListener('click', (e) => {
          e.stopPropagation();
          const action = e.detail && press ? press : intent();
          press = null;
          const src = this._src();
          if (action.entity !== src?.entity) { this._syncPlayer(); return; }
          this._control('play', src, action.play);
          if (button === E.play) this._armHide();
        });
      }
    }

    // Ends a pending play / pause: clears its timer and busy state, and shows a message if there is one.
    _finishTransport(message) {
      const pending = this._transport;
      if (!pending) return;
      this._transport = null;
      clearTimeout(pending.timer);
      for (const button of pending.buttons) button.removeAttribute('aria-busy');
      if (message) this._toast(message);
    }

    // A fingerprint of the song a player reports, used to tell a confirmed play / pause from a song change.
    _transportTrack(state) {
      const a = state.attributes;
      if (!a.media_content_id && !a.media_title) return null;
      return JSON.stringify([a.media_content_id, a.media_title, a.media_artist, a.media_album_name,
        a.media_track_number, a.queue_item_id, a.active_queue]);
    }

    // A resolved service call only acknowledges receipt. Confirm using the same HA entity.
    _checkTransport() {
      const p = this._transport;
      if (!p) return;
      const state = this._hass?.states[p.id];
      if (!this.isConnected) return this._finishTransport();
      if (!state || ['unknown', 'unavailable'].includes(state.state)) {
        return this._finishTransport('Player unavailable. Check the connection.');
      }
      if (p.play ? state.state === 'playing' : ['paused', 'idle', 'off', 'standby'].includes(state.state)) {
        return this._finishTransport();
      }
      if (this._entityId() !== p.id || this._transportTrack(state) !== p.track) return this._finishTransport();
      if (state.state !== 'playing') p.retry = false;
      return state;
    }

    // Sends play or pause to the followed player once (media_play / media_pause, or the toggle), unless it is already in that state.
    _requestTransport(src, play) {
      const id = src.entity, st = this._hass?.states[id];
      if (this._transport || !this.isConnected || !st || id !== this._entityId()) return;
      const active = st.state === 'playing' || st.state === 'buffering';
      if (active === play || ['unknown', 'unavailable'].includes(st.state)) return;
      const f = st.attributes.supported_features || 0;
      const explicit = play ? F.PLAY : F.PAUSE;
      const service = f & explicit ? (play ? 'media_play' : 'media_pause') : 'media_play_pause';
      if (service === 'media_play_pause' && st.state === 'buffering') {
        this._toast('Wait for buffering to finish and try again.');
        return;
      }
      const track = this._transportTrack(st);
      const p = this._transport = { id, play, track, service, started: performance.now(),
        retry: service === 'media_pause' && !!track && st.state === 'playing' };
      p.buttons = this._transportButtons ? [...this._transportButtons, this._els.dkKeys[play ? 'play' : 'pause']] : [];
      for (const button of p.buttons) button.setAttribute('aria-busy', 'true');
      this._sendTransport(p);
    }

    // Calls the play / pause action and waits up to 6 s for the player to confirm; shows a message if it never does.
    async _sendTransport(p) {
      const timeout = () => {
        if (this._transport !== p || !this._checkTransport()) return;
        this._finishTransport(p.play ? 'Player didn’t confirm playback. Try again.' : 'Player didn’t confirm pause. Try again.');
      };
      // Never overlap an in-flight call, retry a toggle, or send a delayed command after sleep.
      p.timer = setTimeout(timeout, 6000);
      try {
        await this._hass.callService('media_player', p.service, { entity_id: p.id });
      } catch (err) {
        if (this._transport !== p) return;
        console.warn('[cassette-3d-card]', p.service, 'failed on', p.id, err);
        this._finishTransport(p.play ? 'Couldn’t start playback on this player.' : 'Couldn’t pause playback on this player.');
        return;
      }
      if (this._transport !== p || !this._checkTransport()) return;
      clearTimeout(p.timer);
      p.timer = setTimeout(() => {
        if (this._transport !== p) return;
        const state = this._checkTransport();
        if (!state) return;
        if (p.retry && state.state === 'playing' && (state.attributes.supported_features & F.PAUSE) &&
            this._isVisibleOnScreen() && performance.now() - p.started < 4000) {
          p.retry = false;
          this._sendTransport(p);
        } else timeout();
      }, 2000);
    }

    _control(what, src = this._src(), play = !this._canPause(src)) {
      if (play) this._blessBrowserAudio(); // v11.104: a play press, during the click
      this._resumeAt = null;
      if (what !== 'play') this._finishTransport();
      if (what === 'play' && this._transport) {
        this._checkTransport();
        if (this._transport) return;
      }
      if (what === 'play' && play && this._canResumeLast(src) && this._lastSong()) { this._resumeLast(); return; } // v11.14: Jump back in
      const restart = this._previousRestart;
      this._previousRestart = null;
      if (!src) return;
      const S = srcOf(src.key);
      if (what === 'prev' && src.hasTrack && src.caps?.prev !== false &&
          src.caps?.seek !== false && this._canSeek && S?.seek) {
        const track = JSON.stringify([src.key, src.entity, src.title, src.artist, src.album]);
        const now = performance.now();
        const repeated = restart?.track === track && now - restart.at <= PREVIOUS_REPEAT_MS;
        if (!repeated && src.pos >= PREVIOUS_RESTART_SECONDS) {
          this._previousRestart = { track, at: now };
          this._seekSeconds(0, src);
          return;
        }
      }
      try {
        if (S?.control && src.caps?.[what] !== false) S.control(this, src, what === 'play' && !play ? 'pause' : what);
      } catch (e) { console.warn('[cassette-3d-card] control failed', e); }
      if (what !== 'play') setTimeout(() => this._syncPlayer(), 250);
    }

    // Shows play or pause, and dims the buttons when there is nothing to control.
    _paintControls(src) {
      if (!this._els.ctl.classList.contains('show')) return;
      if (src === undefined) src = this._src();
      const none = !src, playing = this._canPause(src);
      this._els.play.classList.toggle('on', playing);
      this._els.play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      const caps = (src && src.caps) || {};
      const L0 = this._canResumeLast(src) ? this._lastSong() : null; // v11.14: nothing on: the last song, ready to resume
      [[this._els.play, 'play'], [this._els.prev, 'prev'], [this._els.next, 'next']].forEach(([b, k]) => { b.disabled = (k === 'play' && L0) ? false : none || caps[k] === false; });
      // Now-playing row: cover, title, artist, and file format.
      const E = this._els, has = !!(src && src.hasTrack);
      const art = has ? this._artFor(src) : L0 ? L0.art || '' : '';
      E.np.classList.toggle('ghost', !!L0); // v11.14
      if (E.npArt.dataset.src !== art) { E.npArt.dataset.src = art; if (art) E.npArt.src = art; else E.npArt.removeAttribute('src'); }
      E.npArt.hidden = !art;
      E.npCover.disabled = !has || !this._albumSleeveAvailable();
      const title = has ? src.title : L0 ? L0.t : 'Not playing', artist = has ? src.artist : L0 ? L0.a || '' : '';
      this._setMq(E.npTitle, title);
      this._setMq(E.npArtist, artist);
      this._paintPhone(src, art, title, artist, playing);
      // Detect the file format and keep the existing MP3 bitrate readout.
      const file = has ? fileOf(src) : '', url = has ? urlOf(src) : '';
      const format = this._trackFormat(has ? src : null, file, url);
      const flac = format === 'FLAC';
      const hideSticker = !format || !art || this._qualityTrack.dismissed;
      for (const sticker of E.formatStickers) {
        if (sticker.textContent !== format) sticker.textContent = format;
        sticker.hidden = hideSticker;
      }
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
        E.npQ.textContent = want; E.npQ.hidden = !want || !E.npSticker.hidden;
      }
      // v9: shuffle and repeat, progress bar and volume
      this._paintModes(src);
      this._paintProgress();
      this._paintVolume(src);
    }

    // The quality label under the song (MP3 bitrate, Lossless, the file type) from the player or Music Assistant.
    _trackFormat(src, file, url) {
      if (!src) { this._qualityTrack = null; return ''; }
      const attrs = this._hass?.states[src.entity]?.attributes;
      const key = JSON.stringify([src.entity, attrs?.media_content_id, src.title, src.artist]);
      if (key !== this._qualityTrack?.key) this._qualityTrack = { key };
      const quality = this._qualityTrack;
      const formatLabel = (value) => {
        const type = String(value || '').toLowerCase().split(';')[0].trim().replace(/^audio\/(?:x-)?/, '');
        if (type === 'mpeg') return 'MP3';
        if (type === 'mp4') return 'M4A';
        if (type === 'wave' || type === 'vnd.wave') return 'WAV';
        if (type === 'vorbis') return 'OGG'; // v11.125
        if (type === 'aiff' || type === 'aif') return 'AIFF';
        return /^(?:flac|mp3|aac|m4a|alac|wav|aiff|ogg|opus|wma|dsf|dff)$/.test(type) ? type.toUpperCase() : '';
      };
      const knownFormat = [file, url, attrs?.media_content_id]
        .map((value) => formatLabel(value?.match(/\.([a-z0-9]+)(?:[?#]|$)/i)?.[1]))
        .find(Boolean) || formatLabel(attrs?.media_content_type);
      if (!quality.requested) {
        const ma = maQueuePlayer(this._hass, src.entity);
        if (ma) {
          quality.requested = true;
          this._songInfo(ma, src).then((info) => {
            if (this._qualityTrack !== quality || !info) return;
            quality.trackInfo = info;
            quality.format = formatLabel(info.format);
            if (!this.isConnected) return;
            const current = this._src();
            if (quality.format && !knownFormat) this._paintControls(current);
            this._paintDevice(current);
            if (this.hasAttribute('home')) this._paintHomeMini(current);
          });
        }
      }
      return knownFormat || quality.format || '';
    }

    // Where the song comes from (Spotify, Qobuz, SomaFM, a local file …) for the label under the song.
    _trackSourceName(src) {
      if (!src?.hasTrack) return '';
      const attrs = this._hass?.states[src.entity]?.attributes;
      const key = JSON.stringify([src.entity, attrs?.media_content_id, src.title, src.artist]);
      const info = this._qualityTrack?.key === key ? this._qualityTrack.trackInfo : null;
      const candidates = [info?.provider, info?.uri, attrs?.media_content_id, attrs?.media_channel,
        attrs?.app_name, attrs?.source, this._hass?.entities?.[src.entity]?.platform];
      if ([src.title, src.artist, ...candidates].some((value) => /\bsoma[ -]?fm\b/i.test(value || ''))) return 'SomaFM';
      const providers = [
        [/^spotify(?:$|[\s:_/-])/, 'Spotify'], [/^qobuz(?:$|[\s:_/-])/, 'Qobuz'],
        [/^(?:filesystem(?:_local|_smb)?|local|file)(?:$|[\s:_/-])/, 'Local'],
        [/^(?:tidal)(?:$|[\s:_/-])/, 'TIDAL'], [/^(?:deezer)(?:$|[\s:_/-])/, 'Deezer'],
        [/^(?:apple[ _-]?music)(?:$|[\s:_/-])/, 'Apple Music'],
        [/^(?:ytmusic|youtube[ _-]?music)(?:$|[\s:_/-])/, 'YouTube Music'],
        [/^(?:tunein)(?:$|[\s:_/-])/, 'TuneIn'], [/^(?:radio[ _-]?browser)(?:$|[\s:_/-])/, 'Radio Browser'],
        [/^(?:plex)(?:$|[\s:_/-])/, 'Plex'], [/^(?:jellyfin)(?:$|[\s:_/-])/, 'Jellyfin'],
      ];
      for (const value of candidates) {
        const label = providers.find(([pattern]) => pattern.test(String(value || '').trim().toLowerCase()));
        if (label) return label[1];
      }
      return '';
    }

    // Puts text in a now-playing line (title or artist) and makes it scroll if it is too long (_fitMq).
    _setMq(el, text, artist = '') {
      if (el.dataset.t === text && (el.dataset.artist || '') === artist) return;
      el.dataset.t = text;
      el.dataset.artist = artist;
      el.replaceChildren();
      if (text || artist) {
        const line = document.createElement('span');
        line.textContent = text;
        if (artist) {
          const detail = document.createElement('span');
          detail.className = 'hmmt-artist';
          detail.textContent = (text ? ' • ' : '') + artist;
          line.appendChild(detail);
        }
        el.appendChild(line);
      }
      this._fitMq(el);
    }

    // Long lines scroll like Spotify: wait 2.5 s, slide left (about 55 px a second) to show the end, wait, slide
    // back, repeat. Runs as a Web Animation on the line's text; none when the system asks for reduced motion
    // (the line then ends with …).
    _fitMq(el) {
      const E = this._els;
      const els = el ? [el] : [E.npTitle, E.npArtist, E.npDevText, E.mTi, E.hmMT, E.hmMA];
      const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      els.forEach((x) => {
        if (x._mq) { x._mq.cancel(); x._mq = null; }
        x.classList.remove('mq');
        const over = x.scrollWidth - x.clientWidth;
        if (still || !x.firstChild || !x.clientWidth || over <= 2 ||
            (x === E.hmMT && !this._phoneHome())) return;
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
      if (s?.playing && !s.hasTrack) return s;
      const same = s ? s.key === H?.src.key && s.entity === H?.src.entity // the same player, or none chosen while ours is still there
        : !!(H && (H.src.key !== 'entity' || readEntity(this._hass, H.src.entity)));
      if (H && same && now - H.at < TRACK_HOLD_MS) {
        if (!this._holdT) this._holdT = setTimeout(() => { this._holdT = null; this._syncPlayer(); }, TRACK_HOLD_MS - (now - H.at) + 50);
        const P = H.src;
        const elapsed = P.pos == null || !P.playing ? P.pos : P.pos + (now - H.at) / 1000;
        const pos = elapsed != null && P.dur > 0 ? Math.min(P.dur, elapsed) : elapsed;
        if (P.key === 'entity' && this._hass?.states[P.entity]?.state === 'paused') {
          H.src = { ...P, playing: false, pos: s?.pos ?? pos };
          return H.src;
        }
        return pos === P.pos ? P : { ...P, pos };
      }
      return s;
    }

    // Wires the v9 parts: the right-hand buttons, the progress and volume bars, the queue panel and the lyrics view.
    _bindExtras() {
      const E = this._els;
      const tap = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(); this._armHide(); });
      tap(E.ctl.querySelector('.phone-lyrics'), () => this._togglePhoneLyrics());
      tap(E.mic, () => {
        if (!this._phoneHome()) {
          if (this._phonePlayerHomeButton()) {
            if (this._view !== 'cassette') this._setView('cassette');
            this._dismissPhonePlayer();
          } else this._setView(this._view === 'lyrics' ? 'cassette' : 'lyrics');
          return;
        }
        // v11.74: Home only goes to the home screen (out of Browse all or a shelf, back to the top); the mini player opens the song
        if (this._homeBrowse) { this._closeHomeBrowse(); this._homeDraw(); }
        this._setView('cassette');
        this._els.home.querySelector('.hmscroll').scrollTop = 0;
        this._paintHomeNav();
      });
      tap(E.qbtn, () => {
        if (!this._phoneHome()) return this._setView(this._view === 'queue' ? 'cassette' : 'queue');
        this._setView('cassette');
        // v11.71: Search opens Browse all, like Spotify's Search tab
        if (this._config.browse_all !== false) this._openBrowseAll(E.qbtn);
        else this._els.home.querySelector('.hmsearch').focus();
      });
      tap(E.cbtn, () => {
        const view = this._phoneHome() ? 'queue' : 'connect';
        if (view === 'queue') this._qtab = 'queue';
        this._setView(this._view === view ? 'cassette' : view);
      });
      E.cx.addEventListener('click', () => this._setView('cassette'));
      E.clist.addEventListener('click', (e) => { const row = e.target.closest('.row[data-target]'); if (row) this._connectTo(row.dataset.target); });
      tap(E.fs, () => {
        if (this._phoneHome()) return this._setView(this._view === 'connect' ? 'cassette' : 'connect');
        this._toggleFs();
      });
      tap(E.shuf, () => this._toggleShuffle());
      tap(E.rep, () => this._cycleRepeat());
      tap(E.vbtn, () => this._toggleMute());
      this._bindBar(E.bar, (f, done, step) => this._seekTo(f, done, step));
      this._bindBar(E.vbar, (f, done, step) => this._setVolume(f, done, step, E.vbar));
      E.qx.addEventListener('click', () => this._setView('cassette'));
      E.qdim.addEventListener('click', () => this._setView('cassette'));
      E.tabs.forEach((t) => t.addEventListener('click', () => { this._qtab = t.dataset.tab; this._qsig = null; this._renderQueue(); }));
      E.qlist.addEventListener('click', (e) => {
        if (e.target.closest('.queue-edit')) return;
        const row = e.target.closest('.row[data-kind]');
        if (row) this._playFromRow(row);
      });
      this._bindSheetDrag(E.qp, E.qhead);
      E.qresize.addEventListener('click', () => this._setPhoneQueueExpanded(!this.hasAttribute('queue-expanded')));
      let queueSwipe;
      E.card.addEventListener('touchstart', (e) => {
        if (queueSwipe) this._releaseSheetDrag(E.qp);
        queueSwipe = null;
        if (!this.hasAttribute('phone') || this._view !== 'queue' || e.touches.length !== 1) return;
        const expanded = this.hasAttribute('queue-expanded');
        if ((expanded && !E.qp.contains(e.target)) ||
            (E.qhead.contains(e.target) && !E.qclr.contains(e.target))) return;
        const canExpand = E.qlist.contains(e.target) && !e.target.closest('button, summary');
        const { identifier, clientX, clientY } = e.touches[0];
        queueSwipe = { identifier, clientX, clientY, expanded, canExpand, canDragDown: !expanded || E.qlist.scrollTop <= 2 };
      }, { passive: true });
      E.card.addEventListener('touchmove', (e) => {
        const start = queueSwipe;
        if (!start || e.touches.length !== 1 || this._view !== 'queue') return;
        const touch = e.touches[0];
        if (touch.identifier !== start.identifier) return;
        const dy = touch.clientY - start.clientY;
        if (Math.abs(dy) < 8 || Math.abs(dy) <= Math.abs(touch.clientX - start.clientX) * 1.4 ||
            (dy < 0 && (start.expanded || !start.canExpand)) || (dy > 0 && !start.canDragDown)) return;
        if (e.cancelable) e.preventDefault();
        this._dragPhoneQueue(dy);
      }, { passive: false });
      E.card.addEventListener('touchcancel', () => {
        if (queueSwipe) this._releaseSheetDrag(E.qp);
        queueSwipe = null;
      }, { passive: true });
      E.card.addEventListener('touchend', (e) => {
        const start = queueSwipe;
        queueSwipe = null;
        if (!start) return;
        this._releaseSheetDrag(E.qp);
        if (e.touches.length || !this.hasAttribute('phone') || this._view !== 'queue') return;
        const touch = [...e.changedTouches].find((point) => point.identifier === start.identifier);
        if (!touch) return;
        if (start.expanded !== this.hasAttribute('queue-expanded')) return;
        const dy = touch.clientY - start.clientY;
        if (Math.abs(dy) < 55 || Math.abs(dy) <= Math.abs(start.clientX - touch.clientX) * 1.4) return;
        if (dy < 0 && (start.expanded || !start.canExpand)) return;
        if (e.cancelable) e.preventDefault();
        if (dy < 0) this._setPhoneQueueExpanded(true);
        else if (start.expanded) this._setPhoneQueueExpanded(false);
        else this._setView('cassette');
      });
      this._bindSheetDrag(E.cp, E.chead);
      // lyrics: your own scrolling pauses the follow for a moment; a tap on a synced line jumps there,
      // a tap anywhere else shows or hides the controls (the lyrics cover the cassette's tap area)
      ['wheel', 'touchmove', 'pointerdown'].forEach((n) => E.lyvScroll.addEventListener(n, () => { this._lyvUser = performance.now(); }, { passive: true }));
      E.lyv.addEventListener('click', (e) => {
        if (e.target.closest('.lyc')) { e.stopPropagation(); this._setView('cassette'); return; } // v11.120: sideways ✕
        if (e.target.closest('.one, .lyx')) { e.stopPropagation(); this._openLyf(); return; } // v11.4
        const ln = e.target.closest('.ln[data-t]');
        if (ln) { this._seekSeconds(+ln.dataset.t); this._lyvUser = 0; return; }
        this._toggleControls();
      });
      this._bindLyf(); // v11.4: full-screen lyrics
      this._bindLandTopTap(); // v11.130
      // the browser's own full screen ended (Esc, swipe, back button)
      this._onFsChange = () => { if (this._fs === 'api' && fsElement() !== this) this._exitFs(); }; // v11.29: fsElement looks inside Home Assistant's shadow roots
      this._onKey = (e) => this._key(e);
    }

    // One captured gesture per card. A cancelled or superseded drag never commits.
    _bindDrag(el, start, move, finish) {
      el.addEventListener('pointerdown', (e) => {
        if (this._cancelDrag || e.isPrimary === false || e.button > 0) return;
        const id = e.pointerId, player = this._entityId();
        const track = () => this._homePlaybackTrack(this._hass?.states[player]);
        const initial = track();
        const valid = () => this._entityId() === player && track() === initial;
        // A high-rate pointer can report several positions between frames. Only
        // render the newest preview; release always uses its own final coordinates.
        let preview = 0, latest;
        const update = (ev) => {
          if (ev.pointerId !== id) return;
          latest = ev;
          if (!preview) preview = requestAnimationFrame(() => {
            preview = 0;
            if (valid()) move(latest); else cancel();
          });
        };
        const end = (ev) => {
          if (ev && ev.pointerId !== id) return;
          if (preview) cancelAnimationFrame(preview);
          this._cancelDrag = null;
          el.removeEventListener('pointermove', update);
          for (const type of exits) el.removeEventListener(type, end);
          if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
          finish(ev?.type === 'pointerup' && valid() ? ev : null);
        };
        const cancel = () => end(null);
        const exits = ['pointerup', 'pointercancel', 'lostpointercapture'];
        e.stopPropagation(); e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch { return; }
        if (start(e) === false) {
          if (el.hasPointerCapture?.(id)) el.releasePointerCapture(id);
          return;
        }
        this._cancelDrag = cancel;
        el.addEventListener('pointermove', update);
        for (const type of exits) el.addEventListener(type, end);
      });
    }

    // Preview during drag and commit only on release. Arrow keys step directly.
    _bindBar(bar, onSet) {
      const frac = (e) => { const r = bar.getBoundingClientRect(); return r.width ? Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) : 0; };
      this._bindDrag(bar, (e) => {
        bar.classList.add('drag'); clearTimeout(this._hideTimer);
        this._dragBar = bar;
        onSet(frac(e), false);
      }, (ev) => onSet(frac(ev), false), (ev) => {
        bar.classList.remove('drag'); this._dragBar = null;
        this._dragSeek = this._volDrag = null;
        if (ev) onSet(frac(ev), true);
        else {
          bar.classList.remove('show-volume');
          this._paintProgress();
          this._paintVolume();
        }
        this._armHide();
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
      if ((!P || P.pos == null) && this._canResumeLast(this._src())) { const L = this._lastSong(); if (L && L.dur > 0) return { pos: L.pos || 0, dur: L.dur, ghost: true }; } // v11.14
      if (!P || P.pos == null) return null;
      const pos = P.pos + (P.playing ? (performance.now() - P.at) / 1000 : 0);
      return { pos: P.dur > 0 ? Math.min(pos, P.dur) : pos, dur: P.dur };
    }

    // True when the control bar and its progress bar are showing and need painting.
    _controlsProgress() {
      const ctl = this._els.ctl;
      return !this.hasAttribute('fs-lyrics-expanded') && !ctl.hidden && ctl.classList.contains('show');
    }

    // One playback clock for the controls, lyrics sheet, Home mini player and deck counter.
    // Paused seeks and manual winding paint immediately from their event handlers.
    _progOn() {
      const E = this._els;
      const home = this._phoneHome() && E.hmM.classList.contains('on') && !E.hmBar.hidden;
      const deck = this.hasAttribute('deck') && this._sceneVisible();
      const on = this._isVisibleOnScreen() && this._pos?.playing &&
        (this._controlsProgress() || home || deck || this.hasAttribute('lyf'));
      if (on && !this._progTimer) {
        this._progTimer = setInterval(() => {
          if (this._cue || this._dragSeek != null) return;
          if (this._controlsProgress()) this._paintProgress();
          else {
            if (this.hasAttribute('lyf')) this._paintLyfProg();
            if (this.hasAttribute('deck') && this._sceneVisible()) this._paintDeckTime();
            if (this._phoneHome() && E.hmM.classList.contains('on')) this._paintHomeMiniProgress(this._posNow());
          }
        }, PROGRESS_MS);
      }
      if (!on && this._progTimer) { clearInterval(this._progTimer); this._progTimer = null; }
    }

    // Draws the progress bar and the two times (dimmed when the song has no known length, e.g. radio).
    _paintProgress() {
      const E = this._els, P = this._posNow(), has = !!(P && P.dur > 0);
      E.prog.classList.toggle('off', !has);
      const pos = this._dragSeek != null ? this._dragSeek : has ? P.pos : 0;
      E.bar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      const cur = has ? fmtTime(pos) : '-:--', tot = has ? fmtTime(P.dur) : '-:--';
      // v11.52: phones show the time left ("-3:47"), as Spotify does; computers keep the song's length
      const left = has && (this.hasAttribute('phone') || this.hasAttribute('land')) ? '-' + fmtTime(Math.max(0, P.dur - pos)) : tot;
      if (E.tcur.textContent !== cur) E.tcur.textContent = cur;
      if (E.ttot.textContent !== left) E.ttot.textContent = left;
      if (E.tmini && this.hasAttribute('topmini')) E.tmini.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0); // v11.52
      E.bar.setAttribute('aria-valuemax', has ? Math.round(P.dur) : 0);
      E.bar.setAttribute('aria-valuenow', Math.round(pos));
      E.bar.setAttribute('aria-valuetext', `${cur} of ${tot}`);
      // v11 phone: the queue's mini player bar and the Now playing card's times
      if (E.mBar) E.mBar.style.setProperty('--f', has ? Math.max(0, Math.min(1, pos / P.dur)).toFixed(4) : 0);
      if (this._phoneHome() && E.hmM.classList.contains('on')) this._paintHomeMiniProgress(P);
      if (this.hasAttribute('lyf')) this._paintLyfProg(); // v11.4
      if (this.hasAttribute('deck') && !this.hasAttribute('home')) this._paintDeckTime(); // v11.5
      const queue = this._view === 'queue' && E.qlist;
      const eta = queue && queue.querySelector('.queue-remaining');
      if (eta) {
        const remaining = has && !P.ghost && Number.isFinite(P.pos) && this._modes(this._src()).repeat === 'off'
          ? ` · ${fmtTime(+eta.dataset.upcomingSeconds + Math.max(0, P.dur - P.pos))} remaining` : '';
        if (eta.textContent !== remaining) eta.textContent = remaining;
      }
    }

    // Progress bar dragged / clicked / arrow keys (5 s per press): jumps the song there when released.
    _seekTo(f, done, step) {
      const P = this._posNow();
      if (!P || !(P.dur > 0) || !this._canSeek) return;
      const sec = step ? Math.max(0, Math.min(P.dur, P.pos + step * 5)) : f * P.dur;
      this._dragSeek = done ? null : sec;
      if (!done && !step && this._dragBar) this._bubble(this._dragBar, fmtTime(sec)); // v11.8
      this._paintProgress();
      if (done) this._seekSeconds(sec);
    }

    // v11.8: the time bubble over a progress bar while it is dragged (Spotify style), so you can land on a spot.
    _bubble(bar, t) {
      let b = bar.querySelector('.bub');
      if (!b) { b = document.createElement('span'); b.className = 'bub'; b.setAttribute('aria-hidden', 'true'); bar.appendChild(b); }
      if (b.textContent !== t) b.textContent = t;
    }

    // Jumps the followed player to `sec` seconds (the tape, progress bar and lyrics follow at once).
    _seekSeconds(sec, src = this._src()) {
      const S = src && srcOf(src.key);
      if (!S?.seek || !Number.isFinite(sec) || sec < 0 || !this._canSeek || src.caps?.seek === false) return;
      this._resumeAt = null;
      this._finishTransport();
      if (src.dur > 0) sec = Math.min(sec, src.dur);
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
    _setVolume(f, done, step, bar) {
      const src = this._src(), V = this._volInfo(src);
      if (!V.can) return;
      const v = step ? Math.max(0, Math.min(1, V.level + step * 0.05)) : f;
      this._volDrag = done ? null : v;
      if (v > 0) this._unmute = v;
      const now = performance.now();
      if (done || !V.throttle || now - (this._volSent || 0) > 200) { this._volSent = now; this._applyVolume(src, v); }
      this._paintVolume(src, v);
      if (bar && !this.hasAttribute('phone') && !this.hasAttribute('land')) {
        this._bubble(bar, `${Math.round(v * 100)}%`);
        clearTimeout(bar._volumeLabelTimer);
        bar.classList.add('show-volume');
        if (done) bar._volumeLabelTimer = setTimeout(() => bar.classList.remove('show-volume'), 850);
      }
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
      // v11.95: computers always show the volume bar, as on Spotify: greyed out (.off, last level) while the player
      // cannot change it (switched off for Jump back in, or a speaker without volume control); phones still hide it
      const desk = !this.hasAttribute('phone') && !this.hasAttribute('land') && !this.hasAttribute('deck');
      E.vol.hidden = !V.can && !desk;
      E.vol.classList.toggle('off', !V.can);
      E.vbtn.disabled = !V.can;
      E.vbar.setAttribute('aria-disabled', String(!V.can));
      if (E.pct) E.pct.hidden = !V.can;
      if (E.dkVol) E.dkVol.hidden = !V.can; // v11.5: the deck's volume (sideways)
      if (!V.can) {
        if (desk) E.vbar.style.setProperty('--f', (this._volLast ?? 0).toFixed(3));
        return;
      }
      const v = level != null ? level : this._volDrag != null ? this._volDrag : V.level;
      this._volLast = Math.max(0, Math.min(1, v)); // v11.95: shown greyed out while the player cannot change it
      if (level != null && this.hasAttribute('cd-player') && !this.hasAttribute('home')) {
        clearTimeout(this._cdVolumeTimer);
        this._cdVolumeTimer = setTimeout(() => {
          this._cdVolumeTimer = null;
          this._refreshCdReadout();
        }, 1200);
        this._renderCdDisplay(String(Math.round(v * 99)).padStart(2, '0'), `Volume ${Math.round(v * 100)} percent`);
      }
      E.vbar.style.setProperty('--f', Math.max(0, Math.min(1, v)).toFixed(3));
      E.vbar.setAttribute('aria-valuenow', Math.round(v * 100));
      const percent = Math.round(v * 100) + '%';
      if (E.pct && E.pct.textContent !== percent) E.pct.textContent = percent;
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
        const el = fsElement(); // v11.29: the card itself, not Home Assistant's outer element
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
        m.setAttribute('content', (this.hasAttribute('lyf') && this._lyfBg) || (this.hasAttribute('deck') && DECK_BG) || (!this.hasAttribute('deck') && this._bgTop) || this._els.card.style.backgroundColor || 'rgb(18,16,22)'); // v11.4: the lyrics sheet's colour; v11.5 the deck's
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
      if (this._fs) {
        this.setAttribute('fs', this._fs);
        if (this.hasAttribute('phone') && this._view === 'lyrics' && !this.hasAttribute('fs-lyrics-expanded')) {
          this._setView('cassette');
        }
      } else {
        this.removeAttribute('fs');
        this._setPhoneFsLyricsExpanded(false);
      }
      const E = this._els;
      const mi = E.menu && E.menu.querySelector('[data-act="fs"]');
      if (mi) mi.textContent = this._fs ? 'Exit full screen' : 'Full screen';
      if (this.hasAttribute('phone')) { if (this._fs) this._armHide(); else this._showControls(this._input); }
      E.fs.hidden = !(this._fsApi() || this._fs || (this._panel && this._pageFsOk()));
      if (mi) mi.hidden = E.fs.hidden;
      this._paintHomeNav();
      setTimeout(() => {
        this._arrange();
        if (this.hasAttribute('phone') && this._view === 'lyrics') {
          this._lyvIdx = -2;
          this._lyricTick();
        }
      }, 60);
    }

    // Keys while the card fills the page or is full screen: F full screen, L lyrics, Q queue, Space play / pause,
    // Esc closes the lyrics or queue (then leaves full screen).
    _key(e) {
      if (!this.isConnected || !this._visible || this._els.sleeve.open || this._els.artView.open) return; // v11.33: the viewer has its own keys (Esc)
      if (e.key === 'Escape' && this.hasAttribute('artist-info') && !e.defaultPrevented) {
        this._closeDesktopArtistBio(true);
        e.preventDefault();
        return;
      }
      if (this._desktopHomeKey(e)) return;
      if (!(this._panel || this._fs)) return;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.composedPath()[0];
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
      const k = e.key;
      const media = {
        MediaTrackPrevious: 'prev',
        MediaPreviousTrack: 'prev',
        PreviousTrack: 'prev',
        MediaPlayPause: 'play',
        MediaPlay: 'play',
        MediaPause: 'play',
        MediaTrackNext: 'next',
        MediaNextTrack: 'next',
        NextTrack: 'next',
      };
      if (Object.hasOwn(media, k)) {
        const action = media[k], current = this._src();
        const src = current && action !== 'play' ? this._skipTarget(current, action) : current;
        const canResume = action === 'play' && k !== 'MediaPause' && this._canResumeLast(src) && !!this._lastSong();
        if (!canResume && (!src || src.caps?.[action] === false)) return;
        e.preventDefault();
        if (!e.repeat && !(k === 'MediaPause' && !this._canPause(src)) && !(k === 'MediaPlay' && this._canPause(src))) {
          this._control(action, src);
        }
        return;
      }
      if (k === 'f' || k === 'F') this._toggleFs();
      else if ((k === 'l' || k === 'L') && this._config.lyrics !== false && this._config.extra_buttons !== false) this._togglePhoneLyrics();
      else if ((k === 'q' || k === 'Q') && this._config.extra_buttons !== false) this._setView(this._view === 'queue' ? 'cassette' : 'queue');
      else if (k === ' ') { if (t?.tagName === 'BUTTON' || e.repeat) return; this._control('play'); }
      else if (k === 'Escape' && this.hasAttribute('lyf')) this._closeLyf(); // v11.4
      else if (k === 'Escape') { if (this._view !== 'cassette') this._setView('cassette'); else if (this._fs === 'page') this._exitFs(); else return; }
      else return;
      e.preventDefault();
      if (k !== 'Escape') this._showControls(this._input);
    }

    // Switches what the card shows: 'cassette', 'lyrics' or 'queue' (lyrics and queue take turns).
    _setView(v) {
      if (v === 'lyrics' && this._config.lyrics === false) v = 'cassette';
      if (v !== 'lyrics') this._setPhoneFsLyricsExpanded(false);
      const was = this._view;
      if (v !== 'queue' || was !== 'queue') this._setPhoneQueueExpanded(false);
      if (v !== 'connect') this.removeAttribute('connect-expanded'); // v11.134
      if (was === 'queue' && v !== 'queue') this._releaseSheetDrag(this._els.qp);
      if (v !== 'cassette' && this._els.pg.scrollTop) this._els.pg.scrollTop = 0; // v11.7
      if (v === 'queue') setTimeout(() => this._fitMq(this._els.mTi), 350); // v11.15: measure the mini player's line once the sheet is up
      if (v !== 'lyrics' && this.hasAttribute('lyf')) this._closeLyf(); // v11.4
      this._view = v;
      this.setAttribute('view', v);
      const E = this._els;
      this._paintHomeNav();
      E.qp.inert = v !== 'queue'; E.qp.setAttribute('aria-hidden', v !== 'queue');
      E.cp.inert = v !== 'connect'; E.cp.setAttribute('aria-hidden', v !== 'connect');
      if (v === 'connect') { this._csig = null; this._renderConnect(); this._showControls(this._input); }
      E.lyv.inert = v !== 'lyrics'; E.lyv.setAttribute('aria-hidden', v !== 'lyrics');
      if (v === 'queue') { this._qsig = null; this._renderQueue(); this._showControls(this._input); }
      if (v === 'lyrics' && was !== 'lyrics') { this._lyvKey = null; this._lyvUser = 0; delete this._els.lyOne.dataset.t; this._renderLyrics(); }
      this._arrange();
      this._run();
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
      const phoneChanged = phone !== this.hasAttribute('phone');
      if (phoneChanged) this._setPhone(phone);
      this._placeHomeSearch(phone); // v11.68: also on the first layout, which may not change phone
      if (!phone) {
        this._setPhoneFsLyricsExpanded(false);
        this._setPhoneQueueExpanded(false);
      }
      this.toggleAttribute('compact-phone', phone && !this._fs && h <= COMPACT_PHONE_HEIGHT);
      // v11.2: a phone held sideways (touch screen, short and wide card): cassette left, song and controls right
      const land = !phone && h < 560 && w > h * 1.3 && this._config.phone_layout !== false && COARSE();
      const landChanged = land !== this.hasAttribute('land');
      if (landChanged) this._setLand(land);
      if (phoneChanged || landChanged) {
        this._els.npCover.disabled = !this._pos || !this._albumSleeveAvailable();
        if (!this._albumSleeveAvailable() && this._els.sleeve.open) this._els.sleeve.close();
      }
      if (!phone && !land && this.hasAttribute('lyf')) this._closeLyf(); // v11.4: the sheet is for phones only
      // v11.5: the Tape Recorder theme (phone layouts only)
      const theme = this._themeName();
      const deck = (phone || land) && theme === 'tape_recorder';
      if (deck !== this.hasAttribute('deck')) this._setDeck(deck);
      // v11.42: upright phone (not the deck): Spotify-scaled layout; --u = Spotify points to px for this card
      this.toggleAttribute('spx', phone && !deck);
      if (phone) { const u = Math.min(w / 375, h / 647).toFixed(4); if (this.style.getPropertyValue('--u') !== u) this.style.setProperty('--u', u); }
      if (phone && this.style.getPropertyValue('--c3d-pg-h') !== h + 'px') this.style.setProperty('--c3d-pg-h', h + 'px'); // v11.50: one screen, for the page's fade to black
      if (this._els.pg.scrollTop && !this._pgOk() && !this._dpageOk()) { this._els.pg.scrollTop = 0; this.removeAttribute('pgdown'); }
      if (this.hasAttribute('topmini') && !this._pgOk()) { this.removeAttribute('topmini'); this._els.tmini.inert = true; } // v11.52 // v11.7
      const ctlH = this._els.ctl.getBoundingClientRect().height;
      const qw = Math.round(Math.min(380, Math.max(300, w * 0.3)));
      this.style.setProperty('--c3d-qw', qw + 'px');
      this.style.setProperty('--c3d-ctl-h', ctlH + 'px');
      const libW = this._placeLibDock(w, phone, land, deck, narrow); // v11.83: Your Library sheet on the left (0 when hidden)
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
      } else if (!narrow && (this._view === 'queue' || this._view === 'connect')) f = { x: 0, y: 0, w: (w - qw - 12) / w, h: 1, side: true }; // v11.100: side = same cover size
      else if (!narrow && this._view === 'lyrics') f = { x: 0, y: 0, w: 0.38, h: Math.max(0.4, (h - ctlH * 0.7) / h) };
      // v11.83: the open library sheet takes the left of the frame (lib: still the desktop's full-size cover)
      if (libW) f = f ? { ...f, x: f.x + libW / w, w: f.w - libW / w } : { x: libW / w, y: 0, w: 1 - libW / w, h: 1, lib: true };
      // v11.16: the Turntable theme takes the cassette's place (same frame), and the cassette hides
      const show = (phone || land || !(narrow && this._view === 'lyrics')) && !this.hasAttribute('home'); // v11.9: none under the home screen
      const tn = theme === 'turntable';
      const tnChanged = tn !== this.hasAttribute('tn');
      if (tnChanged) this._setTn(tn);
      if (tn) this._placeTn(f, w, h, show);
      const cd = theme === 'cd_player';
      const cdChanged = this.hasAttribute('cd-player') !== cd;
      this.toggleAttribute('cd-player', cd);
      if (cd) this._placeCd(f, w, h);
      const art = theme === 'default'; // v11.33: the Default theme: a big cover in the cassette's frame
      const artChanged = this.hasAttribute('art-theme') !== art;
      this.toggleAttribute('art-theme', art);
      // v11.58: desktop Default theme: the player is a page that scrolls, with About the artist below (Spotify)
      const dpage = this._dpageOk(art, phone, land);
      if (dpage !== this.hasAttribute('dpage')) {
        this.toggleAttribute('dpage', dpage);
        if (!dpage) this._els.pg.scrollTop = 0;
        this._pgArtist = undefined;
        this._closeDesktopArtistBio();
        queueMicrotask(() => { this._paintArtistBio(this._src()); this._paintDesktopArtistBio(this._src()); });
      }
      if (art) this._placeArt(f, w, h, show);
      if (artChanged && art) this._paintArt(this._src());
      if (artChanged && art && this._phoneFixed()) this._showControls(this._input); // v11.38: never faded in this theme on a phone
      if (artChanged && !art) this._closeArtView();
      const scrolledOut = !!(phone && f && f.y + f.h <= 0);
      const scrollChanged = this._artScrolledOut !== scrolledOut;
      this._artScrolledOut = scrolledOut;
      this._tapeVisible = show && !tn && !cd && !art;
      this._els.canvas.classList.toggle('no-tape', !this._tapeVisible || scrolledOut);
      if (this._tape && this._tapeVisible && !scrolledOut) {
        this._tape.setFrame(f, !this._laidOut || !this._tapeRunning);
        this._laidOut = true;
      }
      if (cdChanged && !cd) {
        clearTimeout(this._cdCoverTimer);
        this._cdPlayingTrack = null;
      }
      if (cdChanged || tnChanged || artChanged || scrollChanged || (phoneChanged && this._view === 'queue')) this._run();
      else if (this._tapeRunning || this._tapeVisible) this._runTape();
      requestAnimationFrame(() => this._placeSheets()); // v11.85
    }

    // Phone queue sheet: full height (on) or partly open (off).
    _setPhoneQueueExpanded(on) {
      if (this.hasAttribute('queue-expanded') === on) return;
      this.toggleAttribute('queue-expanded', on);
      this._els.qresize.setAttribute('aria-expanded', String(on));
      this._els.qresize.setAttribute('aria-label', on ? 'Collapse queue' : 'Expand queue');
      this._run();
    }

    // Moves the phone queue sheet with a finger dragging its header.
    _dragPhoneQueue(dy) {
      const sheet = this._els.qp;
      const offset = this.hasAttribute('queue-expanded') ? Math.max(0, dy) : Math.max(8 - sheet.offsetTop, dy);
      sheet.classList.add('drag');
      sheet.style.setProperty('--drag', `${offset}px`);
    }

    // Lets a dragged sheet go back to its CSS position.
    _releaseSheetDrag(sheet) {
      sheet.classList.remove('drag');
      sheet.style.removeProperty('--drag');
    }

    // Drag the header to expand, collapse, or dismiss the portrait queue sheet.
    _bindSheetDrag(qp, head) {
      let drag, suppressHandleClick = false;
      head.addEventListener('click', (e) => {
        if (suppressHandleClick && e.detail && e.target === this._els.qresize) e.stopPropagation();
      }, true);
      head.addEventListener('pointerdown', (e) => {
        suppressHandleClick = false;
        const button = e.target.closest('button');
        if (!this.hasAttribute('narrow') || e.button !== 0 || (button && button !== this._els.qresize)) return;
        const portraitQueue = qp === this._els.qp && this.hasAttribute('phone');
        drag = { id: e.pointerId, y: e.clientY, x: e.clientX, portraitQueue, handle: !!button };
        try { (button || head).setPointerCapture(e.pointerId); } catch (err) { /* inactive pointer */ }
      });
      head.addEventListener('pointermove', (e) => {
        if (drag?.id !== e.pointerId) return;
        const dy = e.clientY - drag.y;
        if (Math.abs(dy) < 6) return;
        if (drag.handle) suppressHandleClick = true;
        if (drag.portraitQueue) this._dragPhoneQueue(dy);
        else {
          qp.classList.add('drag');
          qp.style.setProperty('--drag', `${Math.max(0, dy)}px`);
        }
      });
      const end = (e) => {
        if (drag?.id !== e.pointerId) return;
        const { portraitQueue, x, y } = drag;
        drag = null;
        this._releaseSheetDrag(qp);
        if (e.type !== 'pointerup') return;
        const dy = e.clientY - y;
        if (portraitQueue && Math.abs(dy) > Math.abs(e.clientX - x) * 1.4) {
          if (dy < -55) this._setPhoneQueueExpanded(true);
          else if (dy > 55) {
            if (this.hasAttribute('queue-expanded')) this._setPhoneQueueExpanded(false);
            else this._setView('cassette');
          }
        } else if (!portraitQueue && qp === this._els.cp && this.hasAttribute('phone') && Math.abs(dy) > Math.abs(e.clientX - x) * 1.4 && (dy < -55 || dy > 55)) {
          // v11.134: the phone Connect sheet grows like the queue: up = full height, down = back, then closed
          if (dy < -55) this.toggleAttribute('connect-expanded', true);
          else if (this.hasAttribute('connect-expanded')) this.toggleAttribute('connect-expanded', false);
          else this._setView('cassette');
        } else if (!portraitQueue && dy > 90) this._setView('cassette');
      };
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) head.addEventListener(event, end);
    }

    // Adds the playing song to Recently played (once it actually plays) and fills in its cover when known.
    _noteRecent(src) {
      if (!src || !src.hasTrack || !src.title) {
        this._recentKey = null;
        this._recentEntry = null;
        return;
      }
      const S = srcOf(src.key);
      const id = (S && S.recentId && safe(() => S.recentId(this, src))) || '';
      const key = JSON.stringify([src.key, id, src.title, src.artist || '']);
      if (key !== this._recentKey && src.playing) {
        this._recentKey = key;
        this._recentEntry = recent.add({ src: src.key, id: String(id), title: src.title, artist: src.artist || '', art: '', at: Date.now() });
        this._recentArtCandidate = null;
        this._recentArtAttempts = 0;
        this._recentArtRetryAt = 0;
      }
      const entry = this._recentEntry;
      if (key !== this._recentKey || !entry || !src.playing) return;
      const ma = maQueuePlayer(this._hass, src.entity);
      if (ma) {
        if ((entry.artVerified && entry.uri) || this._recentArtAttempts >= 3 || Date.now() < this._recentArtRetryAt) return;
        this._recentArtAttempts++;
        this._recentArtRetryAt = Date.now() + 3000;
        this._songInfo(ma, src).then((info) => {
          if (!info) return;
          recent.setUri(entry, info.uri);
          recent.setArt(entry, info.art);
        });
        return;
      }
      // Store a stable image URL only. A player proxy can point to a different album later.
      const { a } = entAttrs(this, src);
      const art = a.entity_picture || a.entity_picture_local || '';
      if (entry.artVerified || !art || /(?:media_player_proxy|proxy_image|^blob:)/i.test(art)) return;
      const candidate = this._recentArtCandidate;
      if (candidate?.art !== art) this._recentArtCandidate = { art, at: Date.now() };
      else if (Date.now() - candidate.at >= 2000) recent.setArt(entry, art);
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
      if (data?.current) data.current.art = this._artFor(src) || data.current.art;
      const R = recent.all();
      const phone = this.hasAttribute('phone');
      const sig = (phone ? 'p|' + (src && src.playing) + '|' + this._modes(src).shuffle + '|' : '') +
        (tab === 'queue' ? `q|${data ? data.sig : 'none'}|${data?.current?.art || ''}` : `r|${JSON.stringify(R.map((r) => [r.src, r.id, r.title, r.artist, r.art]))}`);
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
        this._row(E.qlist, data.current, 'cur');
        this._appendQueueSummary(E.qlist, data);
        this._paintProgress();
        if (data.next.length) { head(this.hasAttribute('land') ? 'Next up' : 'Next from: ' + data.context); data.next.forEach((it) => this._row(E.qlist, it)); }
        else msg(data.none || 'Nothing after this song.'); // v10.1: no "Next from" heading over an empty list
        // v11.123: sideways, the playing song's title and artist slide back and forth when too long (v11.124: that row only)
        if (this.hasAttribute('land')) requestAnimationFrame(() => E.qlist.querySelectorAll('.row.cur .ti, .row.cur .ar').forEach((el) => this._pingPongText(el)));
      } else {
        if (!R.length) { msg('Songs you play here will show up in this list.'); return; }
        R.forEach((r) => {
          const can = this._recentPlayable(r);
          const row = this._row(E.qlist, { title: r.title, artist: r.artist, art: r.art, kind: can ? 'r' + r.src : null, v: r.id }, can ? '' : 'gone');
          this._markTrackCandidate(row, { name: r.title, artist: r.artist, uri: r.uri });
        });
      }
      E.qlist.scrollTop = keep;
    }

    // Adds "n upcoming tracks" and the time left in the queue under the list.
    _appendQueueSummary(list, data) {
      if (data.upcomingCount == null) return;
      const summary = document.createElement('p');
      summary.className = 'queue-summary';
      const count = data.upcomingCount;
      summary.textContent = `${count} upcoming track${count === 1 ? '' : 's'}`;
      if (data.upcomingSeconds != null) {
        const remaining = document.createElement('span');
        remaining.className = 'queue-remaining';
        remaining.dataset.upcomingSeconds = data.upcomingSeconds;
        summary.append(remaining);
      }
      list.append(summary);
    }

    // One queue row: cover, title, artist. Rows with a kind can be tapped to play.
    _row(list, it, cls) {
      const row = document.createElement('div');
      row.className = 'row' + (cls ? ' ' + cls : '');
      if (it.kind) { row.dataset.kind = it.kind; row.dataset.v = it.v; row.setAttribute('role', 'button'); row.tabIndex = 0; }
      if (it.kind === 'maQueue') {
        row.dataset.player = it.player;
        row.setAttribute('aria-label', `Play ${it.title || 'Untitled'}${it.artist ? ' by ' + it.artist : ''}`);
      }
      const art = document.createElement('div'); art.className = 'art';
      const tx = document.createElement('div'); tx.className = 'tx';
      const ti = document.createElement('div'); ti.className = 'ti'; ti.textContent = it.title || 'Untitled';
      const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = it.artist || '';
      tx.append(ti, ar); row.append(art, tx);
      if (it.dur > 0) { const du = document.createElement('div'); du.className = 'du'; du.textContent = fmtTime(it.dur); row.appendChild(du); } // v11: length (phone)
      if (list === this._els.qlist && it.edits?.length) this._appendQueueEdit(row, it);
      list.appendChild(row);
      // cover: known already (song or album), else read from the file once the row is on the page
      const qa = window.__m3NowPlaying && window.__m3NowPlaying.queueArt;
      const known = it.art || (qa && ((it.key && qa.byKey.get(it.key)) || (it.group && qa.byGroup.get(it.group)))) || '';
      if (known) this._setRowArt(art, known);
      else if (it.fetch && qa) this._wantArt(art, it, qa);
      if (it.kind) row.addEventListener('keydown', (e) => {
        if (e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this._playFromRow(row); }
      });
      return row;
    }

    // Adds the ⋯ menu to a queue row: Move to next / Remove (needs the mass_queue integration's actions).
    _appendQueueEdit(row, item) {
      const menu = document.createElement('details');
      menu.className = 'queue-edit';
      const toggle = document.createElement('summary');
      toggle.textContent = '⋯';
      toggle.setAttribute('aria-label', `Queue actions for ${item.title || 'Untitled'}`);
      const actions = document.createElement('div');
      for (const action of item.edits) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = action === 'remove_queue_item' ? 'Remove' : 'Move to next';
        button.addEventListener('click', async () => {
          const src = this._src(), hass = this._hass;
          if (this._queueJumpPending || !src || maQueuePlayer(hass, src.entity) !== item.player ||
              !hass.services?.mass_queue?.[action]) return;
          this._queueJumpPending = true;
          button.disabled = true;
          try {
            await hass.callService('mass_queue', action, { entity: item.player, queue_item_id: item.queueItemId });
            menu.open = false;
            this._maq = null;
            this._qsig = null;
            this._renderQueue();
          } catch (err) {
            this._toast('Couldn’t update the queue.');
            console.warn('[cassette-3d-card] queue edit failed', err);
          } finally {
            button.disabled = false;
            this._queueJumpPending = false;
          }
        });
        actions.append(button);
      }
      menu.append(toggle, actions);
      // Keep editing controls separate from the row's play target.
      if (item.kind) {
        row.removeAttribute('role');
        row.removeAttribute('aria-label');
        row.removeAttribute('tabindex');
        const track = document.createElement('div');
        track.className = 'queue-track-target';
        track.setAttribute('role', 'button');
        track.setAttribute('aria-label', `Play ${item.title || 'Untitled'}${item.artist ? ' by ' + item.artist : ''}`);
        track.tabIndex = 0;
        track.append(...row.childNodes);
        track.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._playFromRow(row); }
        });
        row.append(track);
      }
      row.append(menu);
    }

    // Puts a cover picture in a queue row.
    _setRowArt(box, url) {
      const im = document.createElement('img'); im.alt = ''; im.decoding = 'async'; im.loading = 'lazy'; im.src = url;
      im.onerror = () => { im.remove(); box.style.removeProperty('--art'); };
      box.textContent = ''; box.appendChild(im);
      box.style.setProperty('--art', `url("${String(url).replace(/"/g, '%22')}")`); // v11.142: the CD theme prints it on the disc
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
      this._blessBrowserAudio(); // v11.104: during the click
      this._cancelPlaybackRequest();
      const kind = row.dataset.kind, v = row.dataset.v;
      if (kind === 'maQueue') { this._playQueueItem(row.dataset.player, v); return; }
      try {
        const Q = srcOf(kind), R = kind[0] === 'r' ? srcOf(kind.slice(1)) : null;
        if (Q && Q.playRow) Q.playRow(this, v);
        else if (R && R.playRecent) R.playRecent(this, v);
      } catch (e) { console.warn('[cassette-3d-card] could not play that song', e); }
      setTimeout(() => { this._qsig = null; this._syncPlayer(); }, 300);
    }

    // Jumps a Music Assistant queue to a queued song (music_assistant.play_queue_item).
    async _playQueueItem(player, queueItemId) {
      const hass = this._hass, src = this._src();
      if (!player || !queueItemId || !src || maQueuePlayer(hass, src.entity) !== player) return;
      if (this._queueJumpPending) return;
      this._queueJumpPending = true;
      try {
        await hass.callService('music_assistant', 'play_queue_item', { entity_id: player, queue_item_id: queueItemId });
        this._maq = null;
        this._qsig = null;
        this._syncPlayer();
      } catch (err) {
        this._toast('Couldn’t play this queued track.');
        console.warn('[cassette-3d-card] queue: play failed', err);
      } finally {
        this._queueJumpPending = false;
      }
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
    // v11.38: the Default (cover art) theme keeps them up in upright full screen too
    _phoneFixed() { return (this.hasAttribute('land') || (this.hasAttribute('phone') && (!this._fs || this.hasAttribute('art-theme')))) && this._ctlMode() !== 'off'; }

    // v11.68: The home search box: in the greeting's row on computers, in the search row (after Refresh) on the phone.
    _placeHomeSearch(phone) {
      const E = this._els, wrap = E.home.querySelector('.hmsearch-wrap');
      const target = phone ? E.home.querySelector('.hmsearch-area') : E.home.querySelector('.hmh');
      wrap.querySelector('.hmsearch-browse').hidden = this._config.browse_all === false; // v11.71
      this._paintDesktopNav(); // v11.79: the top bar's buttons from the first layout on
      if (wrap.parentNode === target) return;
      if (phone) target.appendChild(wrap);
      else target.querySelector('.hmg').after(wrap);
    }

    // Switches the phone layout on or off: the volume moves into the Connect sheet (and back), the panels redraw.
    _setPhone(on) {
      const E = this._els;
      this.toggleAttribute('phone', on);
      const searchArea = E.home.querySelector('.hmsearch-area');
      const refresh = searchArea.querySelector('.hmrefresh');
      const results = E.home.querySelector('.hmresults');
      if (on) {
        searchArea.prepend(refresh);
        E.hmB.querySelector('.hmrecent').after(searchArea, results);
      } else {
        searchArea.appendChild(refresh);
        E.home.querySelector('.hmtools').prepend(searchArea);
        E.home.querySelector('.hmfixed').appendChild(results);
      }
      if (on) E.cvs.appendChild(E.vol); else E.ext.insertBefore(E.vol, E.fs);
      // v11.7: on the phone the controls live in the page that scrolls up (.pg .pgs); elsewhere back in the card
      if (on) E.pgs.appendChild(E.ctl); else { E.pg.scrollTop = 0; E.pg.parentNode.insertBefore(E.ctl, E.pg); }
      this._qsig = null; this._csig = null; this._lyvKey = null;
      // v11.144: redraw an open queue / Connect sheet for the new layout now (it waited for the next player sync,
      // so turning the phone showed the old layout's covers, e.g. the upright sheet's cassettes, for a moment)
      if (this._view === 'queue') this._renderQueue();
      if (this._view === 'connect') this._renderConnect();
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
      // v11.144: redraw an open queue / Connect sheet for the new layout now (it waited for the next player sync,
      // so turning the phone showed the old layout's covers, e.g. the upright sheet's cassettes, for a moment)
      if (this._view === 'queue') this._renderQueue();
      if (this._view === 'connect') this._renderConnect();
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
      const tb = E.top.getBoundingClientRect(), nav = (E.ext.offsetParent ? E.ext : E.npxC.parentNode).getBoundingClientRect(); // v11.49: the .npx row when the bottom row is hidden
      const top = tb.height ? Math.round(tb.bottom - C.top) : 0;
      this.style.setProperty('--c3d-top-h', top + 'px');
      this.style.setProperty('--c3d-nav-h', (nav.height ? Math.max(0, Math.round(C.bottom - nav.top)) : 0) + 'px');
      // Center the artwork in the same usable vertical space as the controls.
      const rightColumn = w * 0.51;
      const left = (this._gl || 0) + Math.max(14, Math.min(26, w * 0.035));
      const right = rightColumn - Math.max(18, Math.min(28, w * 0.04));
      const bottomInset = Math.max(0, parseFloat(getComputedStyle(E.ctl).paddingBottom) || 0);
      const artworkTop = top + 10;
      const artworkHeight = Math.max(1, h - top - bottomInset - 20);
      // v11.121: the Queue sheet and lyrics card on the right use the artwork's band (same top and bottom) and the same
      // inset from the right edge as the artwork has from the left (--c3d-land-t / -b / -in)
      this.style.setProperty('--c3d-land-t', artworkTop + 'px');
      this.style.setProperty('--c3d-land-b', Math.round(bottomInset + 10) + 'px');
      this.style.setProperty('--c3d-land-in', Math.round(left - (this._gl || 0)) + 'px');
      return {
        x: left / w, y: artworkTop / h,
        w: Math.max(1, right - left) / w, h: artworkHeight / h, m: 0.58,
      };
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
      requestAnimationFrame(() => this._arrange());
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
      if (this._view === 'lyrics' && !this._fs) {
        const ctlH = E.ctl.offsetHeight || 300;
        const ch = Math.max(90, Math.min(h * 0.3, w * 0.6, h - ctlH - top - 6 - 40 - 10 - 120));
        this.style.setProperty('--c3d-lyv-top', Math.round(top + ch + 6) + 'px');
        const fw = Math.min(0.8, (ch * 4 / 3) / w); // v11.6: a smaller frame keeps its 4:3 shape, so the cassette shrinks too
        return { x: (1 - fw) / 2, y: top / h, w: fw, h: ch / h, m: 0.32 };
      }
      const sy = this._pgOk() ? E.pg.scrollTop : 0; // v11.7: the cassette scrolls up with the page
      const npTop = E.np.getBoundingClientRect().top - C.top + sy;
      const compact = this.hasAttribute('compact-phone');
      const avail = compact ? Math.max(1, npTop - top - 8) : Math.max(h * 0.25, npTop - top - 10);
      const artworkHeight = Math.min(h - top, avail);
      if (this._fs && this._view === 'lyrics') {
        this.style.setProperty('--c3d-lyv-top', Math.round(top + artworkHeight + 6) + 'px');
      }
      return { x: 0, y: (top - sy) / h, w: 1, h: artworkHeight / h, m: 0.5 };
    }

    // The phone top bar: "Now playing from" + where (cassette view), "Lyrics · title" (lyrics view).
    _paintTop(src) {
      if (!(this.hasAttribute('phone') || this.hasAttribute('land')) || !this._els) return;
      const E = this._els;
      if (src === undefined) src = this._src();
      const has = !!(src && src.hasTrack);
      let t1 = 'Now playing from', t2 = '', one = false;
      // v11.108: sideways the lyrics card has its own "Lyrics" title, so the header keeps the album's title
      if (this._view === 'lyrics' && !this.hasAttribute('land')) { t1 = 'Lyrics'; t2 = has ? src.title : ''; one = true; }
      else if (src) t2 = src.hasTrack && src.album ? src.album : niceName(src.name); // v11.53: the album's title, as Spotify (the player when there is none)
      E.top.classList.toggle('album', !one && !!(src && src.hasTrack && src.album)); // v11.56: sideways: an album icon beside it
      if (!t2 && !one) t1 = 'Now playing';
      E.top.classList.toggle('one', one && !!t2);
      if (E.t1.textContent !== t1) E.t1.textContent = t1;
      if (E.t2.textContent !== t2) E.t2.textContent = t2;
      // the chevron closes an open view; on the cassette it goes back a page (hidden when there is none);
      // v11.11: on the phone player with Music Assistant it is the Home button instead (hidden on the home screen)
      const homeBtn = this._canDismissPhonePlayer();
      if (E.tdn.dataset.ic !== 'chevDown') { E.tdn.dataset.ic = 'chevDown'; E.tdn.innerHTML = svgIcon('chevDown'); }
      // v11.126: sideways in full screen the ⌄ always shows and exits full screen
      const landFs = this._fs && this.hasAttribute('land') && this._view === 'cassette';
      E.tdn.style.visibility = this.hasAttribute('home') ? 'hidden' : landFs || homeBtn || this._view !== 'cassette' || history.length > 1 ? '' : 'hidden';
      E.tdn.setAttribute('aria-label', landFs ? 'Exit full screen' : homeBtn ? 'Back to Home' : this._view !== 'cassette' ? 'Close' : 'Back');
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
      this._setMq(E.mTi, title, artist);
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
        if (this._fs && this.hasAttribute('land') && this._view === 'cassette') { this._exitFs(); return; } // v11.126: sideways full screen: the ⌄ exits it
        if (this._dismissPhonePlayer()) return;
        if (this._view !== 'cassette') this._setView('cassette');
        else if (this._fs) this._exitFs();
        else if (history.length > 1) history.back();
      });
      let swipe;
      // v11.127: on a phone in full screen (upright or sideways) the same swipe down exits full screen
      const fsSwipe = () => !!this._fs && this._view === 'cassette' && (this.hasAttribute('phone') || this.hasAttribute('land')) &&
        !this.hasAttribute('lyf') && !this.hasAttribute('fs-lyrics-expanded');
      E.card.addEventListener('touchstart', (e) => {
        const target = e.composedPath()[0];
        swipe = null;
        if (!(fsSwipe() || this._canDismissPhonePlayer()) || E.pg.scrollTop > 2 || !E.menu.hidden || e.touches.length !== 1 ||
            target?.closest?.('button, a, input, [role="slider"], .tn-grab, .pgc')) return;
        const touch = e.touches[0];
        swipe = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      }, { passive: true });
      E.card.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });
      E.card.addEventListener('touchend', (e) => {
        const start = swipe;
        swipe = null;
        if (!start || e.touches.length || E.pg.scrollTop > 2) return;
        const touch = [...e.changedTouches].find((point) => point.identifier === start.id);
        if (!touch) return;
        const down = touch.clientY - start.y;
        if (down >= 56 && down > Math.abs(touch.clientX - start.x) * 1.5) { if (fsSwipe()) this._exitFs(); else this._dismissPhonePlayer(); }
      }, { passive: true });
      on(E.more, () => { if (E.menu.hidden) this._openMenu(); else this._closeMenu(); });
      on(E.menu, (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        this._closeMenu();
        if (act.dataset.act === 'fs') this._toggleFs();
        if (act.dataset.act === 'home' && this._desktopHomeAvailable()) {
          this._homeManual = true;
          this._setView('cassette');
          this._paintHome();
        }
        if (act.dataset.act === 'themereset') this._setTheme(null); // v11.22: back to the card's theme option
        if (act.dataset.act === 'theme') {
          if (act.dataset.v === 'turntable' && this._themeName() === 'turntable') {
            this._setFinish(this._nextTnFinish());
          } else if (act.dataset.v === 'cd_player' && this._themeName() === 'cd_player') {
            this._setCdFinish(this._cdFinish(true));
          } else {
            this._setTheme(act.dataset.v);
          }
        }
      });
      on(E.dmore, () => { if (E.menu.hidden) this._openMenu(); else this._closeMenu(); }); // v11.16: desktop ⋯
      E.card.addEventListener('pointerdown', (e) => { if (!E.menu.hidden && !e.composedPath().some((n) => n === E.menu || n === E.more || n === E.dkMore || n === E.dmore)) this._closeMenu(); });
      this._bindPhoneFullscreenDrag();
      const expandedLyrics = () => this.hasAttribute('fs-lyrics-expanded') && !this.hasAttribute('lyf');
      const closeLyrics = () => {
        this._setView('cassette');
        this._showControls('touch');
      };
      let lyricsSwipe;
      let lyricsSlide;
      E.lyv.addEventListener('touchstart', (e) => {
        lyricsSwipe = null;
        if (!expandedLyrics() || e.touches.length !== 1 || e.target.closest('button') ||
            (E.lyvScroll.contains(e.target) && E.lyvScroll.scrollTop > 2)) return;
        const touch = e.touches[0];
        lyricsSwipe = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
      }, { passive: true });
      E.lyv.addEventListener('touchcancel', () => { lyricsSwipe = null; }, { passive: true });
      E.lyv.addEventListener('touchend', (e) => {
        const start = lyricsSwipe;
        lyricsSwipe = null;
        if (!start || !expandedLyrics() || e.touches.length) return;
        const touch = [...e.changedTouches].find((point) => point.identifier === start.id);
        if (!touch) return;
        const down = touch.clientY - start.y;
        if (down < 56 || down <= Math.abs(touch.clientX - start.x) * 1.5) return;
        if (e.cancelable) e.preventDefault();
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !E.lyv.animate) {
          closeLyrics();
        } else if (!lyricsSlide) {
          lyricsSlide = E.lyv.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(105%)' }],
            { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' });
          lyricsSlide.finished.then(() => {
            if (expandedLyrics()) closeLyrics();
          }, () => {}).finally(() => { lyricsSlide.cancel(); lyricsSlide = null; });
        }
      });
      let lyricsTap;
      E.card.addEventListener('pointerdown', (e) => {
        if (this.hasAttribute('fs-lyrics-expanded') && e.isPrimary) lyricsTap = { x: e.clientX, y: e.clientY };
      }, true);
      E.card.addEventListener('pointercancel', () => { lyricsTap = null; }, true);
      E.card.addEventListener('click', (e) => {
        const start = lyricsTap;
        lyricsTap = null;
        if (!expandedLyrics() || e.target.closest('button, a, input, [role="slider"]')) return;
        if (e.detail && (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12)) return;
        e.preventDefault();
        e.stopPropagation();
        closeLyrics();
      }, true);
      on(E.fsx, () => this._exitFs());
      on(E.shr, () => this._share());
      on(E.qmini.querySelector('.mopen'), () => {
        if (!this.hasAttribute('phone') || this._view !== 'queue') return;
        this._setView('cassette');
        this._homeLeave();
      });
      on(E.mPrev, () => this._control('prev')); // v11.15
      on(E.mNext, () => this._control('next'));
      on(E.qclr, () => this._clearQueue());
      // the queue button opens the Queue tab on the phone (Recently played is in the ⋯ menu); runs before the toggle
      E.qbtn.addEventListener('click', () => { if (this.hasAttribute('phone') && this._view !== 'queue') this._qtab = 'queue'; }, true);
      E.qlist.addEventListener('click', (e) => { if (e.target.closest('.nxs')) { e.stopPropagation(); this._toggleShuffle(); setTimeout(() => { this._qsig = null; this._renderQueue(); }, 400); } }, true);
    }

    // Opens the ⋯ menu (Recently played, Full screen) under its button.
    _openMenu() {
      const E = this._els;
      E.menu.querySelector('[data-act="home"]').hidden = !this._desktopHomeAvailable() || this.hasAttribute('home');
      E.menu.hidden = false;
      E.more.setAttribute('aria-expanded', 'true');
      E.dmore.setAttribute('aria-expanded', 'true');
      // v11.16: the theme in use is ticked; Tape Recorder is for phones only (desktop shows the cassette for it)
      const small = this.hasAttribute('phone') || this.hasAttribute('land');
      let th = this._themeName();
      if (th === 'tape_recorder' && !small) th = 'cassette';
      E.menu.querySelectorAll('[data-act="theme"]').forEach((b) => {
        b.setAttribute('aria-checked', String(b.dataset.v === th));
        b.hidden = b.dataset.v === 'tape_recorder' && !small;
      });
      for (const [value, title, finish, next] of [
        ['turntable', 'Turntable', this._tnFinish(), this._nextTnFinish()],
        ['cd_player', 'CD Player', this._cdFinish(), this._cdFinish(true)],
      ]) {
        const button = E.menu.querySelector(`[data-v="${value}"]`);
        const action = th === value ? 'Switch to ' + (next === 'neo_blue' ? 'Neon Blue' : next.replaceAll('_', ' ')) : 'Select ' + title;
        const label = finish === 'neo_blue' ? 'Neon Blue' : niceName(finish);
        button.textContent = title + ' · ' + label;
        button.title = action;
        button.setAttribute('aria-label', button.textContent + '. ' + action);
      }
      // v11.22: "Use card theme (…)" shows while this browser has its own theme pick
      let picked = null;
      try { picked = localStorage.getItem(THEME_KEY); } catch (e) { picked = this._themeNow || null; }
      const reset = E.menu.querySelector('[data-act="themereset"]');
      const cardTheme = { default: 'Default', cassette: 'Cassette', tape_recorder: 'Tape Recorder', turntable: 'Turntable', cd_player: 'CD Player' }[this._config.theme] || 'Default';
      reset.hidden = !picked;
      reset.textContent = `Use card theme (${cardTheme})`;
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

    // Clears the Music Assistant queue (asks first): media_player.clear_playlist on its queue player; the music stops too.
    _clearQueue() {
      const src = this._src(), ma = src && src.key === 'entity' ? maQueuePlayer(this._hass, src.entity) : null;
      if (!ma) return;
      if (!window.confirm('Clear the queue? This also stops the song playing now.')) return;
      this._call('clear_playlist', {}, ma);
      this._maq = null;
      setTimeout(() => { this._qsig = null; this._renderQueue(); }, 800);
    }

    // The queue sheet's header on the phone: "Queue" (or "Recently played"); Clear all for
    // Music Assistant queues with songs after this one.
    _paintQueueHead(tab, data, src) {
      const E = this._els;
      E.qt1.textContent = tab === 'queue' ? 'Queue' : 'Recently played';
      // v11.132 / v11.133: under the title, "Playing" in grey with the album's title in white, then the device it plays
      // on in green with its icon (as Spotify's queue)
      const box = E.qt1.parentNode, qt2 = box.querySelector('.qt2'), qt3 = box.querySelector('.qt3');
      const album = tab === 'queue' && src?.hasTrack ? String(src.album || '') : '';
      if (qt2) {
        qt2.textContent = '';
        if (album) { const b = document.createElement('b'); b.textContent = album; qt2.append('Playing ', b); }
        qt2.hidden = !album;
      }
      if (qt3) {
        const S = tab === 'queue' && src ? safe(() => this._connectSource(src)) : null;
        const dev = S ? safe(() => S.device(this, src)) : null;
        qt3.innerHTML = '';
        if (dev && dev.name) { qt3.innerHTML = svgIcon(dev.kind || 'speaker'); const t = document.createElement('span'); t.textContent = dev.name; qt3.appendChild(t); }
        qt3.hidden = !(dev && dev.name);
      }
      E.qmini.hidden = tab === 'queue' && !data?.current;
      E.qclr.hidden = !(tab === 'queue' && data && data.next.length && src && src.key === 'entity' && maQueuePlayer(this._hass, src.entity));
    }

    // The phone queue: a Now playing card (little cassette, title, and artist), then "Next up (n tracks)"
    // with a Shuffle switch, then the songs with their length.
    _phoneQueue(data, src) {
      const E = this._els, L = E.qlist;
      const card = document.createElement('div'); card.className = 'npc';
      const art = document.createElement('div'); art.className = 'art';
      const tx = document.createElement('div'); tx.className = 'tx';
      const k = document.createElement('div'); k.className = 'k'; k.textContent = 'Now playing';
      const ti = document.createElement('div'); ti.className = 'ti'; ti.textContent = data.current.title || 'Untitled';
      const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = data.current.artist || '';
      tx.append(k, ti, ar); card.append(art, tx); L.appendChild(card);
      const url = data.current.art;
      if (url) this._setRowArt(art, url);
      const M = this._modes(src);
      const hd = document.createElement('div'); hd.className = 'nxh';
      const h = document.createElement('h3'); h.textContent = 'Next up';
      this._appendQueueSummary(L, data);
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
      // v11.109: Spotify's layout: no section titles; the current device is a big grey card (its name large, a green
      // line with live bars and the song, the device icon large and green on the right); the others plain rows.
      if (cur) {
        const r = this._deviceRow(cur, 'cur');
        const s0 = this._src(), song = s0 && s0.hasTrack && s0.title ? s0.title + (s0.artist ? ' – ' + plainArtist(s0.artist) : '') : '';
        sub(r, song || (cur.kind === 'browser' ? (cur.name === 'This Browser' ? via(cur) + 'Internal speaker' : 'Internal speaker') : via(cur) + 'Connected'));
        const a = r.querySelector('.ar'), eq = document.createElement('span');
        eq.className = 'eq' + (playing ? ' on' : ''); eq.setAttribute('aria-hidden', 'true'); eq.innerHTML = '<i></i><i></i><i></i>';
        // v11.113: the song line slides back and forth when it is too long for the card (.cmq, keyframes c3d-pp)
        const box = document.createElement('span'), inner = document.createElement('span');
        box.className = 'cmq'; inner.textContent = a.textContent; box.appendChild(inner);
        a.textContent = ''; a.append(eq, box);
        r.setAttribute('aria-label', 'Playing on ' + cur.name);
        L.appendChild(r);
        requestAnimationFrame(() => this._pingPong(box, inner));
      }
      if (locked) msg(locked, 'note');
      if (!others.length) msg('No speakers found.');
      else {
        if (got.title === 'Select a player') head('Select a player'); // v11.109: only when nothing plays yet
        others.forEach((x) => {
          const r = this._deviceRow(x, locked || x.off ? 'gone' : '');
          sub(r, x.off && x.note ? x.note : x.kind === 'browser' ? (x.name === 'This Browser' ? via(x) + 'Internal speaker' : 'Internal speaker') : via(x) + 'Available');
          if (!locked && !x.off) {
            r.dataset.target = x.id; r.setAttribute('role', 'button'); r.tabIndex = 0;
            r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._connectTo(x.id); } });
          }
          L.appendChild(r);
        });
      }
      this._autoRow(L, true); // v11.23
      msg(got.tip || S.tip || 'Speakers come from your media integrations in Home Assistant. New ones show up here on their own.', 'tip');
      this._paintVolume();
    }

    // v11.113: makes `inner` slide back and forth inside `box` when it is wider (about 30 px a second, pausing at each end).
    _pingPong(box, inner) {
      const over = inner.offsetWidth - box.clientWidth;
      box.classList.toggle('on', over > 4);
      if (over <= 4) return;
      box.style.setProperty('--d', -over + 'px');
      box.style.setProperty('--s', Math.max(3, over / 30 + 1.5).toFixed(2) + 's');
    }

    // v11.123: lets a one-line text element (no child elements) slide back and forth when it is too long (.ppx).
    _pingPongText(el) {
      if (!el.isConnected || (el.children.length && !el.classList.contains('ppx'))) return;
      if (!el.classList.contains('ppx')) { const inner = document.createElement('span'); inner.textContent = el.textContent; el.textContent = ''; el.appendChild(inner); el.classList.add('ppx'); }
      this._pingPong(el, el.firstElementChild);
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
      const players = playerIds(S);
      players.forEach((id) => {
        const a = S[id]?.attributes;
        if (a && (a.mass_player_type === 'group' || (a.group_members || []).length > 1)) groups.add(String(a.friendly_name || '').toLowerCase());
      });
      // v11.25: Music Assistant's copies of Browser Mod players are browsers (this one is the This Browser row, other
      // browsers stay out), so none of them is listed as a speaker
      const browsers = browserCopies(this._hass).all; // v11.26: shared with Automatic (_canFollow)
      const byName = new Map();
      players.forEach((id) => {
        if (!S[id] || (browsers.has(id) && !inc.has(id))) return;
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

    // Connect lists and switches Home Assistant media players.
    _connectSource() { return entitySource; }

    // The Music Assistant queue for the song on `ma` (cached per song): { status: loading | ok | error, name, next, sig }.
    // Starts a read when there is none for this song (or the last one is over a minute old, so edits made elsewhere
    // show up); the panel is redrawn when it arrives.
    _maQueueFor(ma, src) {
      const key = `${ma}|${src.title}|${src.artist}`, Q = this._maq, now = Date.now();
      if (Q && Q.key === key && (Q.status === 'loading' || now - Q.at < 60000)) return Q;
      const keep = Q && Q.key === key && Q.status === 'ok' ? Q : null; // keep showing the old list while it refreshes
      this._maq = keep ? { ...keep, at: now } : { key, status: 'loading', at: now };
      const request = this._maq;
      maQueue(this._hass, ma).then((r) => ({ key, status: 'ok', at: Date.now(), ...r }), () => ({ key, status: 'error', at: Date.now() }))
        .then((q) => {
          if (this._maq !== request) return;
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
      const sig = JSON.stringify([S.key, cur, locked, others.map((x) => x.id + x.name), phone, phone && playing, this._picked || '', phone && src && src.hasTrack ? (src.title || '') + '|' + (src.artist || '') : '']); // v11.113: the song too (the phone card's song line)
      if (sig === this._csig) return;
      this._csig = sig;
      const L = E.clist;
      L.textContent = '';
      const msg = (t, cls) => { const m = document.createElement('p'); m.className = 'msg' + (cls ? ' ' + cls : ''); m.textContent = t; L.appendChild(m); };
      E.ctitle.textContent = 'Connect';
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
      this._autoRow(L, false); // v11.23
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

    // v11.23: follows a speaker the card just started (home tile, Jump back in) until its music stops; kept in memory only.
    _followStarted(id) {
      this._started = { id, at: Date.now(), seen: false, idle: 0 };
      this._auto = null;
    }

    // v11.23: Connect's "Automatic" row: forgets the speaker picked in Connect (localStorage c3d-follow) so the card
    // follows the config entity, else whatever plays.
    _unpick() {
      this._picked = null; this._auto = null; this._started = null; this._maq = null;
      try { localStorage.removeItem(FOLLOW_KEY); } catch (e) { /* storage blocked: this page only */ }
      this._csig = null; this._qsig = null;
      this._syncPlayer();
      this._renderConnect();
      this._toast(this._config.entity ? 'Back to this card’s player' : 'Following whatever plays');
    }

    // v11.23: adds the "Automatic" row to Connect while a speaker is picked there (phone sheet and desktop panel).
    _autoRow(L, phone) {
      const S = this._hass && this._hass.states;
      if (!(this._picked && S && S[this._picked])) return;
      const fixed = this._config.entity && S[this._config.entity];
      const r = this._deviceRow({ name: 'Automatic', kind: 'refresh',
        via: fixed ? 'Back to ' + niceName((fixed.attributes || {}).friendly_name || this._config.entity) : 'Follow whatever is playing' }, 'auto');
      r.dataset.target = '__auto__'; r.setAttribute('role', 'button'); r.tabIndex = 0;
      if (phone) r.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._connectTo('__auto__'); } });
      L.appendChild(r);
    }

    // Move the queue when possible, then follow the chosen player.
    async _connectTo(id) {
      if (id === '__auto__') { this._unpick(); return; } // v11.23
      const S = this._connectSource(this._src());
      if (!S.connectTo || this._connectPending) return;
      this._connectPending = true;
      this._finishTransport();
      try {
        if (await S.connectTo(this, id) === false) return;
      } catch (e) {
        console.warn('[cassette-3d-card] could not switch to', id, e);
        this._toast('Couldn’t switch playback to that device.');
        return;
      } finally {
        this._connectPending = false;
      }
      this._csig = null; this._qsig = null;
      this._syncPlayer();
      this._renderConnect();
      setTimeout(() => { this._csig = null; this._syncPlayer(); }, 600);
    }

    // The Connect button turns green while music plays on a speaker, and the now-playing row says where (desktop) or,
    // v11.31, on a phone (upright or sideways) only where the song comes from, next to the source icon.
    _paintDevice(src) {
      const S = this._connectSource(src), cur = safe(() => S.device(this, src));
      const away = !!(cur && cur.kind !== 'browser');
      this._els.cbtn.classList.toggle('away', away);
      const L0 = this._canResumeLast(src) ? this._lastSong() : null; // v11.14
      const desktop = !this.hasAttribute('phone') && !this.hasAttribute('land');
      const provider = this._trackSourceName(src);
      // v11.31: on a phone (upright or sideways) the row shows only where the song comes from (Spotify, a local file …),
      // with the source icon; the device is already on the Connect button. Jump back in still shows with nothing on.
      const small = !desktop, phoneSource = small && src?.hasTrack;
      const where = cur && away && src?.hasTrack ? 'Playing on ' + cur.name : ''; // the Tape Recorder deck's "Playing on" line
      if (this._devLine !== where) this._devLine = where;
      const detail = phoneSource ? '' : (cur && (away || desktop) && src?.hasTrack
        ? 'Playing on ' + cur.name : L0 ? 'Jump back in' + (L0.dev ? ' · ' + L0.dev : '') : '');
      const suffix = desktop && detail && provider ? '· ' + provider : '';
      const t = phoneSource ? provider : suffix ? detail : [detail, provider].filter(Boolean).join(' · ');
      const icon = phoneSource ? 'source' : 'speaker';
      const ic = this._els.npDev.querySelector('svg');
      if (ic && this._devIcon !== icon) { this._devIcon = icon; ic.outerHTML = svgIcon(icon); }
      const pill = cur ? (cur.kind === 'browser' ? (cur.name === 'This Browser' ? 'This Browser' : 'This device') : cur.name) : 'Devices';
      if (this._els.cbTxt.textContent !== pill) this._els.cbTxt.textContent = pill;
      const { npDev, npDevText, npDevSource } = this._els;
      const suffixChanged = npDevSource.textContent !== suffix;
      if (suffixChanged) npDevSource.textContent = suffix;
      npDevSource.hidden = !suffix;
      npDev.hidden = !t;
      npDev.classList.toggle('src', !!phoneSource); // v11.39: the upright phone hides the source line (the row under the buttons has it; CSS)
      const E = this._els, live = !!src?.hasTrack; // v11.42: Spotify: "<device> • <source>", green, with a speaker icon while a song plays
      const label = live ? [cur ? pill : '', provider].filter(Boolean).join(' • ') : '';
      if (E.npxT.textContent !== label) E.npxT.textContent = label;
      E.npxC.classList.toggle('away', away);
      E.npxC.classList.toggle('live', live);
      const ci = live ? 'speakerBox' : 'connect';
      if (E.npxC.dataset.ic !== ci) { E.npxC.dataset.ic = ci; E.npxC.querySelector('svg').outerHTML = svgIcon(ci); }
      E.npxC.setAttribute('aria-label', 'Connect to a device' + (label ? '. ' + label : ''));
      const previous = npDevText.dataset.t;
      this._setMq(npDevText, t);
      if (suffixChanged && previous === t) this._fitMq(npDevText);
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
      const sc = this._els.lyvScroll, smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // v11.107: the phone's full-screen lyrics card (fs-lyrics-expanded) works like Spotify's card: the line before
      // the current one sits flush at the top (offsetTop is measured from .lines, position: relative), never cut.
      // v11.108: the same in the sideways lyrics card (land).
      if (this.hasAttribute('land') || (this.hasAttribute('phone') && this._fs && this.hasAttribute('fs-lyrics-expanded'))) {
        const prev = lines[Math.max(0, i - 1)];
        if (prev) sc.scrollTo({ top: i > 0 ? prev.offsetTop : 0, behavior: smooth ? 'smooth' : 'auto' });
        return;
      }
      const el = lines[i];
      if (!el) return;
      const top = el.offsetTop - sc.clientHeight * 0.33 + el.offsetHeight / 2;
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
    _lyfColour(rgb, exact = false) {
      const [h, sat] = rgb ? rgbToHsl(rgb) : [270, 1];
      const strength = Math.min(1, sat / 0.25); // a grey cover stays grey
      const bg = exact ? rgb : hslToRgb(h, 0.06 + 0.66 * strength, strength > 0.3 ? 0.44 : 0.34); // v11.52: exact = spotColours' card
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
      this._run();
      if (this._fs === 'page') this._themeColor(true);
      this._lyricTick();
    }

    // Closes the full-screen lyrics sheet (back to the lyrics view).
    _closeLyf() {
      const E = this._els;
      this.removeAttribute('lyf');
      E.lyf.inert = true; E.lyf.setAttribute('aria-hidden', 'true');
      this._run();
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
      const has = !!(src && src.hasTrack), playing = this._canPause(src);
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

    // Reads metadata for the matching Music Assistant queue item and shares the lookup across callers.
    _songInfo(ma, src) {
      const mediaId = this._hass?.states[src.entity]?.attributes?.media_content_id || '';
      const key = `${ma}|${src.title}|${src.artist}|${mediaId}`;
      if (this._sInfo?.key === key) return this._sInfo.p;
      const lookup = { key, p: null };
      let p;
      try {
        p = Promise.resolve(callWithResponse(this._hass, 'music_assistant', 'get_queue', {}, ma)).then((d) => {
          const item = d?.current_item, mi = item?.media_item;
          const normalize = (value) => String(value || '').normalize('NFKC').trim().toLowerCase();
          const title = normalize(mi?.name);
          const artist = normalize(src.artist);
          const queueArtists = (mi?.artists || []).map((a) => normalize(plainArtist(a?.name))).filter(Boolean);
          if (!title || title !== normalize(src.title) ||
              (artist && queueArtists.length && !queueArtists.some((name) => artist.includes(name)))) return null;
          const image = mi.image || mi.album?.image || item.image || '';
          const art = typeof image === 'string' && !/(?:media_player_proxy|proxy_image|^blob:)/i.test(image) ? image : '';
          // v11.125: the file type for the cover sticker from every place Music Assistant may give it: the stream
          // (stream_details, or streamdetails in newer versions, and their audio_format), else the track's own
          // provider mappings (the file in the library: mp3, flac, m4a …)
          const sd = item.stream_details || item.streamdetails || {};
          const pm = (mi.provider_mappings || []).find((m) => m?.audio_format?.content_type && m.audio_format.content_type !== '?');
          const format = sd.content_type || sd.audio_format?.content_type || pm?.audio_format?.content_type || '';
          return { uri: mi.uri || '', art, album: mi.album || null, format,
            provider: sd.provider,
            trackNumber: mi.track_number,
            fav: mi.favorite === true, ctx: d.name || '' };
        }, () => null);
      } catch (e) { p = Promise.resolve(null); } // never let a failed read stop the update
      lookup.p = p.then((info) => {
        if (!info && this._sInfo === lookup) this._sInfo = null;
        return info;
      });
      this._sInfo = lookup;
      return lookup.p;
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
      if (old && old.t === L.t && old.a === L.a && old.cid === L.cid && old.ent === L.ent) L.uri = old.uri || '';
      this._lastSaved = { key, playing, pos: L.pos, at: now };
      try { localStorage.setItem(LAST_KEY, JSON.stringify(L)); } catch (e) { /* storage blocked */ }
      this._lastCache = L;
      if (ma && !L.uri) this._songInfo(ma, src).then((i) => {
        if (!i || !i.uri) return;
        const cur = this._lastSong(true);
        if (cur && cur.t === L.t && cur.a === L.a && cur.cid === L.cid && cur.ent === L.ent) { cur.uri = i.uri; try { localStorage.setItem(LAST_KEY, JSON.stringify(cur)); } catch (e) { /* blocked */ } this._lastCache = cur; }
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
    // jumps to where it was once the song is on (_resumeTick) and follows that player while it plays (not saved).
    _matchesSaved(song, id) {
      const player = readEntity(this._hass, id);
      if (!player || player.title !== song.t || (song.a && player.artist !== song.a)) return false;
      const cid = this._hass.states[id].attributes.media_content_id;
      if (cid && (song.cid || song.uri)) return String(cid) === song.cid || String(cid) === song.uri;
      return !!song.a;
    }

    // Plays the last song again from where it stopped (Jump back in); tile is the home tile to mark busy.
    _resumeLast(tile) {
      this._blessBrowserAudio(); // v11.104: during the click
      const L = this._lastSong(), h = this._hass;
      if (!L || !h) return;
      const S = h.states, up = (x) => !!(x && S[x] && S[x].state !== 'unavailable');
      const tg = up(L.ent) ? L.ent : this._homeTarget();
      if (!tg) { this._setView('connect'); return; }
      const st = S[tg];
      const same = this._matchesSaved(L, tg) && (st.state === 'paused' || st.state === 'idle' || st.state === 'on');
      this._cancelPlaybackRequest();
      const pending = tile && this._startHomePlayback(tile, tg, L.t);
      const request = this._playRequest = pending?.request || {};
      let job;
      if (same) job = this._hass.callService('media_player', 'media_play', { entity_id: tg });
      else if (isMA(h, tg)) {
        const d = L.uri ? { media_id: L.uri, media_type: 'track', enqueue: 'play' } : { media_id: L.t, media_type: 'track', enqueue: 'play', ...(L.a ? { artist: L.a } : {}) };
        const send = () => this._hass.callService('music_assistant', 'play_media', { ...d, entity_id: tg });
        job = send();
        if (st.state === 'off') this._retryStalledStart(tg, request, send, L.uri); // v11.101 / v11.102: watched from the click
      } else if (L.cid) job = this._hass.callService('media_player', 'play_media', { entity_id: tg, media_content_id: L.cid, media_content_type: L.ctype || 'music' });
      else {
        if (pending) this._finishHomePlayback("Couldn’t start playback.");
        else this._toast("Can't play that song again here");
        return;
      }
      this._resumeAt = L.pos > 5 && (!L.dur || L.pos < L.dur - 8) ? { song: L, target: tg, pos: L.pos, until: Date.now() + 30000 } : null;
      if (!pending) this._homeManual = false;
      if (this._entityId() !== tg) this._followStarted(tg); // v11.23: shown while it plays, not saved
      Promise.resolve(job).then(() => setTimeout(() => this._syncPlayer(), 600), (e) => {
        if (this._playRequest !== request) return;
        if (pending && this._homePlayback === pending) this._finishHomePlayback("Couldn’t start playback. Try again.");
        this._resumeAt = null; this._toast("Couldn't play it again"); console.warn('[cassette-3d-card] resume failed', e);
      });
    }

    // Once the resumed song plays, jumps to where it was (once; gives up after 30 s).
    _resumeTick(src) {
      const R = this._resumeAt;
      if (!R) return;
      if (Date.now() > R.until) { this._resumeAt = null; return; }
      if (!src?.hasTrack || !src.playing || !this._canSeek) return;
      if (src.entity !== R.target) { this._resumeAt = null; return; }
      if (this._hass.states[R.target]?.state !== 'playing' || !this._matchesSaved(R.song, R.target)) return;
      this._resumeAt = null;
      const P = this._posNow();
      if (this._canSeek && (!P || Math.abs((P.pos || 0) - R.pos) > 4)) this._seekSeconds(R.pos, src);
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
      // the button for this device is looked up again only when the device or Home Assistant's entity registry changes
      let L = this._likeBtn;
      if (!L || L.dev !== dev || L.reg !== E) {
        const found = Object.keys(E).find((id) => id.startsWith('button.') && E[id].device_id === dev && E[id].platform === 'music_assistant' &&
          (E[id].translation_key === 'favorite_now_playing' || /favorite_current_song/.test(id)));
        L = this._likeBtn = { dev, reg: E, btn: found || null };
      }
      const btn = L.btn;
      return btn && h.states[btn] && h.states[btn].state !== 'unavailable' ? [ma, btn] : null;
    }

    // Shows the heart (outline, or filled green once liked) and, once per song, asks Music Assistant whether the
    // song is already a favourite (the queue's current item).
    _paintLike(src) {
      const E = this._els, T = this._likeTarget(src);
      // v11.117: on a skip the player has no song (or its favourite button is unavailable) for a moment, which hid the
      // + and showed it again (a flicker). A + already showing now waits 1.5 s before hiding; it stays if it comes back.
      if (!T) {
        if (!E.lk.hidden && !this._lkHideT) this._lkHideT = setTimeout(() => { this._lkHideT = null; if (!this._likeTarget(this._src())) { E.lk.hidden = true; this._syncPhoneLikeCopies(); } }, 1500);
        else if (E.lk.hidden) { clearTimeout(this._lkHideT); this._lkHideT = null; }
        return;
      }
      clearTimeout(this._lkHideT); this._lkHideT = null;
      E.lk.hidden = false;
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
      // v11.57: + / green tick in every layout but the deck. It depended on the upright phone layout, so while the card
      // was briefly laid out otherwise (turning the phone, the browser bars resizing it) the heart came back.
      const plus = !this.hasAttribute('deck');
      const ic = on ? (plus ? 'likedCheck' : 'heartOn') : (plus ? 'likePlus' : 'heart');
      if (E.lk.dataset.ic !== ic) { E.lk.dataset.ic = ic; E.lk.innerHTML = svgIcon(ic); }
      E.lk.classList.toggle('on', on);
      const t = on ? 'In your favourites' : 'Save to your favourites';
      E.lk.setAttribute('aria-label', t); E.lk.dataset.tip = t; E.lk.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    // v11.117: after a delayed hide of the +, the copies of it (top-bar and home mini players) follow.
    _syncPhoneLikeCopies() {
      if (this.hasAttribute('topmini')) this._paintMini();
      if (this.hasAttribute('home')) this._paintHomeMiniLike();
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
    _desktopHomeAvailable() {
      return !this.hasAttribute('phone') && !this.hasAttribute('land') && !this.hasAttribute('deck') &&
        this._config.home !== false && !!this._hass?.config?.components?.includes('music_assistant');
    }

    // Whether the home screen should cover the player now (Music Assistant installed, home not false, no song or opened with the Home button).
    _homeWanted(src) {
      const h = this._hass, phone = this.hasAttribute('phone');
      if (this._config.home === false || this.hasAttribute('land') || this.hasAttribute('deck') || this._view === 'lyrics' || (phone && this._fs)) return false;
      if (!(h && h.config && (h.config.components || []).indexOf('music_assistant') >= 0)) return false;
      if (this._homeManual || this._homePlayback) return true;
      if (phone) return !src?.hasTrack && !this._stayOnPhonePlayer;
      return !src?.hasTrack && !this._stayOnDesktopPlayer;
    }

    // v11.11: the phone has a Home button (top left on the player): upright layout, not the Tape Recorder, Music
    // Assistant installed and `home` not false.
    _canDismissPhonePlayer() {
      return this._homeAvail() && this._pgOk();
    }

    // Phone: slides the player down and away to the home screen (swipe down, or the Home button); false when not allowed.
    _dismissPhonePlayer() {
      if (this._phoneDismiss) return true;
      if (!this._canDismissPhonePlayer()) return false;
      const openHome = () => {
        if (!this.isConnected || !this._canDismissPhonePlayer()) return;
        this._homeManual = true;
        this._paintHome();
      };
      const E = this._els;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof E.card.animate !== 'function') {
        openHome();
        return true;
      }

      const distance = Math.min(200, E.card.clientHeight * 0.35);
      const animations = [E.top, E.ctl, E.pg, E.canvas, E.tn].map((layer) => layer.animate([
        { translate: '0 0', opacity: 1 },
        { translate: `0 ${distance * 0.35}px`, opacity: 1, offset: 0.42 },
        { translate: `0 ${distance}px`, opacity: 0 },
      ], { duration: 280, easing: 'cubic-bezier(.32, .08, .2, 1)', fill: 'forwards' }));
      this._phoneDismiss = animations;
      Promise.allSettled(animations.map((animation) => animation.finished)).then((results) => {
        if (this._phoneDismiss !== animations) return;
        this._phoneDismiss = null;
        if (results.every((result) => result.status === 'fulfilled')) {
          openHome();
          if (this.hasAttribute('home')) E.home.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 130, easing: 'ease-out',
          });
        }
        animations.forEach((animation) => animation.cancel());
      });
      return true;
    }

    // Whether the phone has a Home button: upright layout, not the Tape Recorder, Music Assistant installed and home not false.
    _homeAvail() {
      const h = this._hass;
      return this._config.home !== false && this.hasAttribute('phone') && !this.hasAttribute('deck') &&
        !!(h && h.config && (h.config.components || []).indexOf('music_assistant') >= 0);
    }

    // v11.82: The Your Library panel, wherever it is (in the home screen, or in the Now Playing sheet .libsheet).
    _libPanel() {
      return this._els.hmPanel || (this._els.hmPanel = this.shadowRoot.querySelector('.hmpanel'));
    }

    // v11.85: Desktop home: the sheets (Your Library, Queue, Connect) start at the filter pills' row (or the open page's
    // top) and end at the player bar; measures --c3d-sheet-top and gives the panel the top margin that lines it up.
    _placeSheets() {
      const E = this._els, panel = this._libPanel();
      const home = this.hasAttribute('home') && !this.hasAttribute('phone') && !this.hasAttribute('land');
      if (!home || panel?.parentNode !== E.home) {
        this.style.removeProperty('--c3d-sheet-top');
        if (panel) panel.style.marginTop = '';
        return;
      }
      // v11.86: the panels start 8px under the top bar's row (‹ › Home search), as on Spotify
      const bar = E.home.querySelector('.hmnav'), main = E.home.querySelector('.hmain');
      if (!bar || !bar.offsetHeight || !main) return;
      const card = E.card.getBoundingClientRect();
      const top = Math.round(bar.getBoundingClientRect().bottom + 8 - card.top);
      this.style.setProperty('--c3d-sheet-top', top + 'px');
      this.style.setProperty('--c3d-main-top', Math.round(top + card.top - main.getBoundingClientRect().top) + 'px');
      // v11.87: ‹ › 58px from the card's left (Spotify's place, over the library); the tiles reach up under the
      // greeting and pills to the panel's top
      const head = E.home.querySelector('.hmh').getBoundingClientRect();
      this.style.setProperty('--c3d-nav-left', Math.round(58 - (head.left - card.left)) + 'px');
      const fixed = E.home.querySelector('.hmfixed');
      const over = this._homeBrowse ? 0 : Math.max(0, Math.round(fixed.getBoundingClientRect().bottom - card.top - top));
      this.style.setProperty('--c3d-hm-over', over + 'px');
      const now = parseFloat(panel.style.marginTop) || 0;
      const natural = panel.getBoundingClientRect().top - now - card.top;
      const gap = Math.max(0, Math.round(top - natural));
      if (now !== gap) panel.style.marginTop = gap + 'px';
    }

    // v11.83: Your Library on the Now Playing screen (computers): a sheet on the left like Queue / Connect. Moves the panel
    // into .libsheet when it shows, back into the home screen otherwise; returns the width it takes (with its gap) or 0.
    _placeLibDock(w, phone, land, deck, narrow) {
      const E = this._els, sheet = E.libSheet || (E.libSheet = this.shadowRoot.querySelector('.libsheet'));
      const panel = this._libPanel();
      if (!sheet || !panel) return 0;
      if (this._libOpen === undefined) {
        try { this._libOpen = localStorage.getItem('c3d-lib-open') !== 'false'; } catch (e) { this._libOpen = true; }
      }
      const on = this._config.library_panel !== false && this._config.home !== false && !phone && !land && !deck && !narrow &&
        !this.hasAttribute('home') && this._libOpen && !!this._hass?.config?.components?.includes('music_assistant'); // v11.97: full screen too
      this.toggleAttribute('libsheet', on);
      E.lbtn?.classList.toggle('on', !!this._libOpen);
      E.lbtn?.setAttribute('aria-pressed', String(!!this._libOpen));
      if (on && panel.parentNode !== sheet) sheet.appendChild(panel);
      if (!on && panel.parentNode !== E.home) E.home.prepend(panel);
      const lw = on ? (panel.classList.contains('collapsed') ? 72 : Math.round(Math.min(340, Math.max(260, w * 0.24)))) : 0;
      this.style.setProperty('--c3d-lw', lw + 'px');
      this._libW = on ? lw + 12 : 0;
      return this._libW;
    }

    // v11.91: true when the last press / click came less than a second ago (not the keyboard)
    _recentPointer() {
      return performance.now() - (this._pointerAt || -1e9) < 1000;
    }

    // v11.89: fades in the backing behind the greeting and pills as the tiles scroll under them (Spotify's sticky header)
    _paintHomeFade() {
      const scroll = this._els.home?.querySelector('.hmscroll');
      if (!scroll) return;
      const fade = Math.min(1, Math.max(0, scroll.scrollTop / 120));
      if (fade === this._homeFade) return;
      this._homeFade = fade;
      this._els.home.style.setProperty('--c3d-hm-fade', fade.toFixed(3));
    }

    // Wires the home screen: the speaker button opens Connect; a tile plays its song, playlist or album.
    _bindHome() {
      const E = this._els;
      const browser = E.home.querySelector('.hmbrowse');
      browser.querySelector('.hmbback').addEventListener('click', () => this._backHomeBrowse());
      browser.querySelector('.hmb-layout').addEventListener('click', () => {
        const view = this._homeBrowse;
        if (!view?.phoneShelf || view.item) return;
        view.list = !view.list;
        this._drawHomeBrowse();
      });
      browser.querySelector('.hmbmore').addEventListener('click', () => {
        const view = this._homeBrowse;
        if (!view) return;
        if (view.item) this._loadHomePreview(view);
        else this._loadHomeShelf(view);
      });
      const browseSearch = browser.querySelector('.hmbsearch');
      // v11.71: in Browse all, Enter searches Music Assistant
      browseSearch.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || !this._homeBrowse?.cats || !browseSearch.value.trim()) return;
        e.preventDefault();
        this._openBrowseSearch(browseSearch.value.trim(), browseSearch.value.trim(), browseSearch);
      });
      E.home.querySelector('.hmsearch-browse').addEventListener('click', (e) => this._openBrowseAll(e.currentTarget));
      E.home.querySelector('.hmscroll').addEventListener('scroll', () => this._paintHomeFade(), { passive: true }); // v11.89
      this.shadowRoot.addEventListener('pointerdown', () => { this._pointerAt = performance.now(); }, true); // v11.91: _recentPointer
      // v11.89: the greeting / pills can wrap to more lines when Queue / Connect narrow the panel: measure again
      if (window.ResizeObserver) new ResizeObserver(() => this._placeSheets()).observe(E.home.querySelector('.hmfixed'));
      browseSearch.addEventListener('input', () => {
        const view = this._homeBrowse;
        if (!view || view.item || view.cats || view.search) return;
        view.query = browseSearch.value.trim();
        this._resetHomeShelf(view, 250);
      });
      browser.querySelector('.hmbsort').addEventListener('change', (e) => {
        const view = this._homeBrowse;
        if (!view || view.item) return;
        view.sort = e.target.value;
        this._resetHomeShelf(view);
      });
      E.home.querySelector('.hmgrid-more').addEventListener('click', () => this._loadPhoneHomeGrid());
      // v11.80: computers: the page top takes the colour of the top-grid tile under the mouse
      const topGrid = E.home.querySelector('.hmrecent');
      topGrid.addEventListener('pointerover', (e) => {
        const tile = !this.hasAttribute('phone') && e.target.closest('.hmq');
        if (!tile) return;
        const item = (this._homeItems || [])[+tile.dataset.i];
        this._homeTintHover = true;
        this._setHomeTint(item?.liked ? [80, 56, 200] : item?.image || this._homeTintDefault);
      });
      topGrid.addEventListener('pointerleave', () => {
        this._homeTintHover = false;
        this._setHomeTint(this._homeTintDefault);
      });
      const filters = E.home.querySelector('.hmfilters');
      filters.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-filter]');
        if (!chip) return;
        const previous = this._homeFilter || 'all';
        this._homeFilter = chip.dataset.filter;
        filters.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === chip)));
        this._homeDraw();
        if (this.hasAttribute('phone') && previous !== this._homeFilter) {
          E.home.querySelector('.hmscroll').scrollTop = 0;
        }
      });
      const search = E.home.querySelector('.hmsearch');
      const clearSearch = E.home.querySelector('.hmsearch-clear');
      const updateSearch = () => {
        this._homeQuery = search.value.trim().toLowerCase();
        clearSearch.hidden = !search.value;
        this._homeDraw();
      };
      search.addEventListener('input', () => {
        // v11.79: typing on a page (computers) goes back to the home screen, where the loaded library filters live
        if (this._homeBrowse && !this.hasAttribute('phone') && search.value.trim()) { this._closeHomeBrowse(); }
        updateSearch();
      });
      // v11.79: Enter searches Music Assistant (Browse all, then the results)
      search.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || this.hasAttribute('phone') || !search.value.trim() || this._config.browse_all === false) return;
        e.preventDefault();
        if (!this._homeBrowse?.cats) this._openBrowseAll(search);
        this._openBrowseSearch(search.value.trim(), search.value.trim(), search);
      });
      E.home.querySelector('.hmnav-back').addEventListener('click', () => this._backHomeBrowse());
      E.home.querySelector('.hmnav-fwd').addEventListener('click', () => this._forwardHomeBrowse());
      E.home.querySelector('.hmhomebtn').addEventListener('click', () => {
        if (this._homeBrowse) { this._closeHomeBrowse(); this._homeDraw(); }
        this._browseFwd = []; // a new step, as in a browser: nothing to go forward to
        this._paintDesktopNav();
        this._els.home.querySelector('.hmscroll').scrollTop = 0;
      });
      clearSearch.addEventListener('click', () => {
        search.value = '';
        updateSearch();
        search.focus();
      });
      const sort = E.home.querySelector('.hmsort');
      sort.addEventListener('click', () => {
        this._homeAlphabetical = !this._homeAlphabetical;
        sort.textContent = this._homeAlphabetical ? 'A–Z' : 'Recently played';
        sort.setAttribute('aria-pressed', String(this._homeAlphabetical));
        this._homeDraw();
      });
      E.home.querySelector('.hmrefresh').addEventListener('click', () => this._homeLoad());
      E.hmP.addEventListener('click', (e) => { e.stopPropagation(); this._setView('connect'); });
      const panel = this._libPanel();
      const toggle = panel.querySelector('.hmpanel-toggle');
      const setCollapsed = (collapsed) => {
        panel.classList.toggle('collapsed', collapsed);
        toggle.setAttribute('aria-expanded', String(!collapsed));
        const label = collapsed ? 'Open Your Library' : 'Collapse Your Library';
        toggle.setAttribute('aria-label', label);
        toggle.title = label;
      };
      try { setCollapsed(localStorage.getItem(HOME_PANEL_KEY) === 'true'); }
      catch (e) { setCollapsed(false); }
      toggle.addEventListener('click', () => {
        const collapsed = !panel.classList.contains('collapsed');
        setCollapsed(collapsed);
        if (this.hasAttribute('libsheet')) this._arrange(); // v11.83: the sheet's width changes
        requestAnimationFrame(() => this._placeSheets()); // v11.87: ‹ › and the panels follow the new width
        try { localStorage.setItem(HOME_PANEL_KEY, String(collapsed)); } catch (e) { /* storage blocked */ }
      });
      panel.querySelector('.hmpanel-device').addEventListener('click', () => this._setView('connect'));
      // v11.83: the player bar's library button shows / hides the sheet on the Now Playing screen
      E.lbtn = this.shadowRoot.querySelector('.lbtn');
      E.lbtn.addEventListener('click', () => {
        this._libOpen = !this._libOpen;
        try { localStorage.setItem('c3d-lib-open', String(this._libOpen)); } catch (e) { /* storage blocked */ }
        this._arrange();
      });
      // v11.81: Your Library's chips, search and sort (kept per card while the page is open)
      const lib = this._homeLib = { kind: '', query: '', alpha: false };
      panel.querySelector('.hmlib-chips').addEventListener('click', (e) => {
        const chip = e.target.closest('button');
        if (!chip) return;
        lib.kind = chip.dataset.kind && chip.dataset.kind !== lib.kind ? chip.dataset.kind : '';
        this._drawHomePins();
      });
      const libSearch = panel.querySelector('.hmlib-search'), find = panel.querySelector('.hmlib-find');
      find.addEventListener('click', () => {
        libSearch.hidden = false;
        find.hidden = true;
        libSearch.focus();
      });
      libSearch.addEventListener('input', () => { lib.query = libSearch.value.trim().toLowerCase(); this._drawHomePins(); });
      libSearch.addEventListener('blur', () => { if (!libSearch.value) { libSearch.hidden = true; find.hidden = false; } });
      panel.querySelector('.hmlib-sort').addEventListener('click', (e) => {
        lib.alpha = !lib.alpha;
        const label = lib.alpha ? 'Alphabetical' : 'Recents';
        e.currentTarget.querySelector('span').textContent = label;
        e.currentTarget.setAttribute('aria-label', 'Sort: ' + label);
        this._drawHomePins();
      });
      this._drawHomePins();
      E.hmB.addEventListener('click', (e) => {
        e.stopPropagation();
        const t = e.target.closest('[data-i]');
        if (!t) return;
        const it = this._homeItems?.[+t.dataset.i];
        if (e.target.closest('.hmtile-play') && this._canPreviewHomeItem(it)) this._openHomePreview(it, e.target);
        else this._homePlay(t, it);
      });
      E.hmB.addEventListener('keydown', (e) => {
        if (e.target.closest('button')) return;
        const t = (e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-i]');
        if (t) { e.preventDefault(); this._homePlay(t); }
      });
      E.home.addEventListener('pointerdown', (e) => e.stopPropagation());
      // v11.11: the mini player: play / pause, or back to the player
      E.hmNow.addEventListener('click', () => this._homeLeave());
      const trackInfo = E.np.querySelector('.tx');
      const openDesktopPlayer = (e) => {
        if (!this.matches('[home][desktop-home-controls]:not([phone])')) return;
        e.preventDefault();
        e.stopPropagation();
        this._homeLeave();
      };
      E.npCover.addEventListener('click', (e) => {
        if (this.matches('[home][desktop-home-controls]:not([phone])')) openDesktopPlayer(e);
        else if (!this.hasAttribute('home') && this._view === 'cassette') {
          e.stopPropagation();
          this._openAlbumSleeve();
        }
      });
      E.sleeve.addEventListener('close', () => { if (!E.sleeve.open) this._sleeveRequest = null; });
      E.npSticker.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this._qualityTrack) this._qualityTrack.dismissed = true;
        for (const sticker of E.formatStickers) sticker.hidden = true;
        if (!E.npCover.disabled) E.npCover.focus({ preventScroll: true });
      });
      trackInfo.addEventListener('click', openDesktopPlayer);
      trackInfo.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') openDesktopPlayer(e);
      });
      E.hmM.addEventListener('click', (e) => { e.stopPropagation(); this._homeLeave(); });
      // v11.54: the phone mini player's Connect and favourite buttons press the player's own (Spotify's mini player)
      E.hmMDev.addEventListener('click', (e) => { e.stopPropagation(); this._setView('connect'); }); // the home bottom row's buttons are re-used there, so open Connect directly
      E.hmMLk.addEventListener('click', (e) => { e.stopPropagation(); E.lk.click(); setTimeout(() => this._paintHomeMiniLike(), 50); });
      E.hmM.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === E.hmM) { e.preventDefault(); this._homeLeave(); } });
    }

    // Opens Home after playback settles. A paused desktop track can open Home immediately.
    _paintHome(src) {
      if (this._phoneDismiss) return;
      if (src === undefined) src = this._src();
      if (src?.playing) { this._stayOnDesktopPlayer = false; this._stayOnPhonePlayer = false; }
      const pending = this._homePlayback;
      if (pending) {
        const st = this._hass?.states[pending.target];
        const changed = this._homePlaybackTrack(st) !== pending.track;
        const linkedPlayer = src?.key === 'entity' && src.entity !== pending.target &&
          maTwin(this._hass, src.entity) === pending.target;
        const linkedState = linkedPlayer && this._hass.states[src.entity];
        const linkedStarted = linkedState?.state === 'playing' &&
          (!pending.linkedBefore?.playing || this._homePlaybackTrack(linkedState) !== pending.linkedBefore.track);
        if ((st?.state === 'playing' && (changed || !pending.wasPlaying)) || linkedStarted) {
          this._finishHomePlayback();
          this._homeManual = false;
        }
      }
      const want = this._homeWanted(src), now = Date.now();
      const delay = this.hasAttribute('phone') ? 3000 : src?.hasTrack ? 0 : 1000;
      if (!want) { this._homeSince = 0; if (this.hasAttribute('home')) this._setHome(false); return; }
      if (!this._homeSince) this._homeSince = now;
      if (!this.hasAttribute('home') && !this._homeManual && now - this._homeSince < delay) return;
      if (!this.hasAttribute('home')) this._setHome(true);
      const showControls = this._desktopHomeAvailable() && this._ctlMode() !== 'off';
      const changedControls = this.hasAttribute('desktop-home-controls') !== showControls;
      this.toggleAttribute('desktop-home-controls', showControls);
      // v11.93: measure the bar again now that its home-screen size applies. _setHome measured it a moment before
      // (the other themes' 188px bar); it is back to 88px in the same frame, so the ResizeObserver never fires
      if (changedControls) requestAnimationFrame(() => this._arrange());
      this._els.home.classList.toggle('no-track', !src?.hasTrack);
      const { home, hmNow } = this._els;
      const nowPlayingRow = home.querySelector(this.hasAttribute('phone') ? '.hmfilterbar' : '.hmh');
      if (hmNow.parentElement !== nowPlayingRow) {
        if (this.hasAttribute('phone')) nowPlayingRow.append(hmNow);
        else this._els.hmP.before(hmNow);
      }
      this._els.hmNow.classList.toggle('playing', !!src?.playing);
      this._els.hmNow.querySelector('.eq').classList.toggle('on', !!src?.playing);
      if (changedControls) {
        const trackInfo = this._els.np.querySelector('.tx');
        if (showControls) {
          trackInfo.setAttribute('role', 'button');
          trackInfo.setAttribute('tabindex', '0');
          trackInfo.setAttribute('aria-label', 'Open Now Playing');
          this._els.npCover.setAttribute('aria-label', 'Open Now Playing');
          this._els.npCover.removeAttribute('aria-haspopup');
        } else {
          for (const name of ['role', 'tabindex', 'aria-label']) trackInfo.removeAttribute(name);
          this._els.npCover.setAttribute('aria-label', 'Open album sleeve');
          this._els.npCover.setAttribute('aria-haspopup', 'dialog');
        }
      }
      if (showControls) this._showControls();
      else if (changedControls) this._armHide();
      this._paintHomeMini(src);
      this._paintHomeNav(src);
      const E = this._els, hr = new Date().getHours();
      const greeting = hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 18 ? 'Good afternoon' : 'Good evening';
      const name = this._hass?.user?.name?.trim();
      const text = name ? `${greeting}, ${name}` : greeting;
      if (E.hmG.textContent !== text) E.hmG.textContent = text;
      const tg = this._homeTarget(), S = this._hass.states;
      const tbh = thisBrowser(this._hass);
      const n = tg ? (tbh && tg === tbh.ma ? 'This Browser' : niceName((S[tg].attributes || {}).friendly_name || tg)) : 'Choose a speaker';
      if (E.hmPT.textContent !== n) {
        E.hmPT.textContent = n;
        E.hmP.setAttribute('aria-label', tg ? 'Playback device: ' + n + '. Change speaker' : 'Choose a speaker');
      }
      const device = this._libPanel().querySelector('.hmpanel-device'); // v11.82: the panel may sit beside the card
      const deviceName = device.querySelector('span');
      if (deviceName.textContent !== n) {
        deviceName.textContent = n;
        device.title = 'Playback device: ' + n;
        device.setAttribute('aria-label', device.title);
      }
      if (this._homeBrowse && !this._desktopHomeAvailable() &&
          !(this._phoneHome() && this._homeBrowse.phoneShelf)) this._closeHomeBrowse();
      if (!this._homeBrowse) this._homeDraw();
      this._updateHomePlayLabels(n);
      const ttl = this._home && this._home.err ? 60000 : HOME_TTL;
      if (!this._home || now - this._home.at >= ttl) this._homeLoad();
    }

    // v11.11: the mini player at the bottom of a home screen opened with the Home button while a song is on: cover,
    // title, artist and play / pause; a tap on it goes back to the player.
    _paintHomeMini(src) {
      const E = this._els, show = !!(src?.hasTrack && (this._homeManual || this._desktopHomeAvailable()));
      const opening = show && !E.hmM.classList.contains('on');
      E.hmM.classList.toggle('on', show);
      if (!show) {
        this._fitMq(E.hmMT);
        this._fitMq(E.hmMA);
        return;
      }
      const art = this._artFor(src), playing = !!src.playing;
      if (E.hmMI.dataset.src !== art) { E.hmMI.dataset.src = art; if (art) E.hmMI.src = art; else E.hmMI.removeAttribute('src'); }
      E.hmMI.hidden = !art;
      const phone = this._phoneHome();
      this._setMq(E.hmMT, src.title || '', phone ? src.artist || '' : '');
      if (opening) this._fitMq(E.hmMT);
      const device = phone ? niceName(src.name) : '';
      const playback = device ? `${playing ? 'Playing on' : 'Paused on'} ${device}` : '';
      const provider = this._trackSourceName(src);
      // v11.54: phones show "<device> • <source>" (the player row's label), as Spotify's mini player does
      const detail = phone && this._els.npxT.textContent ? this._els.npxT.textContent : [phone ? playback : src.artist, provider].filter(Boolean).join(' · ');
      this._setMq(E.hmMA, detail);
      if (opening) this._fitMq(E.hmMA);
      this._paintHomeMiniProgress(this._posNow());
      const pause = this._canPause(src);
      E.hmMP.classList.toggle('on', pause);
      E.hmMP.setAttribute('aria-label', pause ? 'Pause' : 'Play');
      E.hmMDev.classList.toggle('live', !!src.hasTrack);
      this._paintHomeMiniLike();
    }

    // v11.54: the phone mini player's favourite button copies the player's (+ / green tick, hidden without one).
    _paintHomeMiniLike() {
      const E = this._els;
      if (!E?.hmMLk) return;
      E.hmMLk.hidden = E.lk.hidden;
      if (E.hmMLk.dataset.ic !== (E.lk.dataset.ic || '')) { E.hmMLk.dataset.ic = E.lk.dataset.ic || ''; E.hmMLk.innerHTML = E.lk.innerHTML; }
      E.hmMLk.setAttribute('aria-label', E.lk.getAttribute('aria-label') || 'Save to your favourites');
    }

    // The thin progress bar on the home screen's mini player.
    _paintHomeMiniProgress(position) {
      const bar = this._els.hmBar;
      const known = this._phoneHome() && position?.dur > 0 && !position.ghost;
      bar.hidden = !known;
      if (known) bar.style.setProperty('--f', Math.max(0, Math.min(1, position.pos / position.dur)).toFixed(4));
    }

    // v11.11: leaves a home screen opened with the Home button (back to the player).
    _homeLeave() {
      const src = this._src();
      if (this.hasAttribute('phone') && !src?.hasTrack) this._stayOnPhonePlayer = true;
      if (this._desktopHomeAvailable() && !src?.playing) this._stayOnDesktopPlayer = true;
      this._homeManual = false;
      this._paintHome(src);
    }

    // Turns the home screen on or off (the cassette hides under it; the page under the player is off meanwhile).
    _phoneHome() { return this.hasAttribute('home') && this.hasAttribute('phone'); }

    // Whether the phone player shows its Home button (not on the home screen or in full screen).
    _phonePlayerHomeButton() {
      return !this._phoneHome() && !this._fs && this._homeAvail();
    }

    // Phone lyrics button: opens the lyrics view (expanded in full screen) or goes back to the player.
    _togglePhoneLyrics() {
      if (this._view === 'lyrics') this._setView('cassette');
      else {
        if (this._fs && this.hasAttribute('phone') && !this.hasAttribute('deck')) this._setPhoneFsLyricsExpanded(true);
        this._setView('lyrics');
      }
    }

    // Phone full screen: lyrics fill the screen and the controls are set aside (on), or back (off).
    _setPhoneFsLyricsExpanded(on) {
      if (on === this.hasAttribute('fs-lyrics-expanded')) return;
      this.toggleAttribute('fs-lyrics-expanded', on);
      this._els.ctl.inert = on;
      this._progOn();
      this._lyvIdx = -2;
      if (on) {
        clearTimeout(this._hideTimer);
        this._closeMenu();
      }
    }

    // Phone full screen: drag the controls up to expand the lyrics, down to put them back.
    _bindPhoneFullscreenDrag() {
      const ctl = this._els.ctl;
      let drag = null;
      const available = () => this._fs && this.hasAttribute('phone') && !this.hasAttribute('deck') &&
        !this.hasAttribute('fs-lyrics-expanded') && !this.hasAttribute('lyf') && this._els.menu.hidden &&
        (this._view === 'cassette' || this._view === 'lyrics');
      const reset = () => {
        drag = null;
        ctl.style.removeProperty('--phone-fs-drag');
      };
      ctl.addEventListener('pointerdown', (e) => {
        if (drag || !e.isPrimary || e.button !== 0 || !available() ||
            e.target.closest('button, a, input, [role="slider"]')) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { ctl.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      });
      ctl.addEventListener('pointermove', (e) => {
        if (drag?.id !== e.pointerId) return;
        if (!available()) { reset(); return; }
        const down = e.clientY - drag.y, across = Math.abs(e.clientX - drag.x);
        if (down > 8 && down > across * 1.5) {
          ctl.style.setProperty('--phone-fs-drag', `${Math.min(down, 120)}px`);
        } else {
          ctl.style.removeProperty('--phone-fs-drag');
        }
      });
      ctl.addEventListener('pointerup', (e) => {
        if (drag?.id !== e.pointerId) return;
        const down = e.clientY - drag.y, across = Math.abs(e.clientX - drag.x);
        reset();
        if (available() && down >= 56 && down > across * 1.5) this._exitFs();
      });
      for (const event of ['pointercancel', 'lostpointercapture']) {
        ctl.addEventListener(event, (e) => { if (drag?.id === e.pointerId) reset(); });
      }
    }

    // Shows, dims or ticks the phone's lyrics button for the song's lyrics.
    _paintPhoneLyricsButton() {
      const button = this._els.ctl.querySelector('.phone-lyrics');
      const lyrics = this._lyr;
      const available = !!(lyrics?.lines?.length && ['synced', 'plain'].includes(lyrics.status));
      const loading = !!this._lyrKey && !lyrics;
      const open = this._view === 'lyrics';
      button.hidden = !(this.hasAttribute('phone') || this.hasAttribute('land')) || this.hasAttribute('home') || // v11.49: sideways too
        this.hasAttribute('deck') || this._config.lyrics === false || this._config.extra_buttons === false;
      button.disabled = !available && !open;
      button.classList.toggle('available', available || loading);
      button.classList.toggle('on', open && (available || loading));
      button.setAttribute('aria-pressed', String(open));
      button.setAttribute('aria-label', open ? 'Hide lyrics' : available ? 'Show lyrics' : loading ? 'Loading lyrics' : 'Lyrics unavailable');
    }

    // The phone's bottom buttons: on the home screen Home / Search / Queue / Devices, on the player Lyrics (or Home) / Queue / Connect / Full screen.
    _paintHomeNav(src) {
      const active = this._phoneHome(), E = this._els;
      const playerHome = this._phonePlayerHomeButton();
      if (src === undefined && active) src = this._src();
      const track = !!src?.hasTrack;
      const fullScreen = this._fs ? 'Exit full screen' : 'Full screen';
      const nav = [
        [E.mic, 'Home', 'home', playerHome ? 'Home' : 'Lyrics', playerHome ? 'home' : 'mic', playerHome ? null : 'lyrics'], // v11.74: always Home
        [E.qbtn, 'Search', 'search', 'Queue', 'queue', 'queue'],
        [E.cbtn, 'Queue', 'queue', 'Connect', 'connect', 'connect'],
        [E.fs, 'Devices', 'connect', fullScreen, this._fs ? 'fsOff' : 'fsOn', null],
      ];
      const searching = this._browseInSearch(); // v11.72: Search is lit while Browse all (or a page from it) is open
      for (const [button, homeLabel, homeIcon, playerLabel, playerIcon, view] of nav) {
        const label = active ? homeLabel : playerLabel;
        // v11.74: on the home screen the lit button shows its filled icon
        const homePressed = (button === E.mic && this._view === 'cassette' && !searching) ||
          (button === E.qbtn && this._view === 'cassette' && searching) ||
          (button === E.cbtn && this._view === 'queue') || (button === E.fs && this._view === 'connect');
        const icon = active ? homeIcon + (homePressed ? 'On' : '') : playerIcon;
        if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
        if (button.dataset.navIcon !== icon || !button.querySelector('svg')) {
          button.querySelector('svg')?.remove();
          button.insertAdjacentHTML('afterbegin', svgIcon(icon));
          button.dataset.navIcon = icon;
        }
        const pressed = active ? homePressed : view ? this._view === view : !!this._fs;
        button.classList.toggle('on', pressed);
        button.setAttribute('aria-pressed', String(pressed));
      }
      E.mic.hidden = !active && !playerHome && this._config.lyrics === false;
      this._paintPhoneLyricsButton();
      E.fs.hidden = !active && !(this._fsApi() || this._fs || (this._panel && this._pageFsOk()));
    }

    // Turns the home screen on or off (with a new search prompt each time it opens).
    _setHome(on) {
      if (on && !this.hasAttribute('home')) {
        const search = this._els.home.querySelector('.hmsearch');
        const prompts = HOME_SEARCH_PROMPTS.filter((prompt) => prompt !== search.placeholder);
        search.placeholder = prompts[Math.floor(Math.random() * prompts.length)];
      }
      this.toggleAttribute('home', on);
      this._paintHomeNav();
      if (!on) {
        this._closeHomeBrowse();
        this._els.hmM.classList.remove('on');
        this._fitMq(this._els.hmMT);
        this._fitMq(this._els.hmMA);
        this._homeManual = false;
        if (this.hasAttribute('desktop-home-controls')) {
          this.removeAttribute('desktop-home-controls');
          this._els.npCover.setAttribute('aria-label', 'Open album sleeve');
          this._els.npCover.setAttribute('aria-haspopup', 'dialog');
          const trackInfo = this._els.np.querySelector('.tx');
          for (const name of ['role', 'tabindex', 'aria-label']) trackInfo.removeAttribute(name);
          this._armHide();
        }
      }
      if (on && this._els.pg.scrollTop) { this._els.pg.scrollTop = 0; this.removeAttribute('pgdown'); }
      this._homeSig = null;
      this._arrange();
      this._paintTop(); // v11.11: the Home button hides on the home screen
      this._run();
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
      const all = playerIds(S).filter((id) => S[id] && isMA(h, id) && ok(id) && !(R[id] || {}).hidden);
      all.sort((a, b) => (S[a].state === 'off') - (S[b].state === 'off') || Date.parse(S[b].last_changed || 0) - Date.parse(S[a].last_changed || 0));
      return all[0] || null;
    }

    // Asks Music Assistant for the library lists (playlists, albums, radio: most recently played first), once per
    // HOME_TTL. Its config entry id comes from Home Assistant (config entries, else a Music Assistant player's entry).
    async _homeLoad() {
      // v11.21: stale-while-revalidate + progressive sections.
      // Keep the last good library visible while refreshing, and let each
      // category render as soon as its own Music Assistant request completes.
      if (this._homeBusy) return;
      this._homeBusy = true;
      const refresh = this._els.home.querySelector('.hmrefresh');
      refresh.disabled = true;
      const h = this._hass;
      const startedAt = Date.now();
      const shelves = { playlist: 'playlists', album: 'albums', artist: 'artists', podcast: 'podcasts', radio: 'radio' };
      const timeout = (promise, ms, label) => {
        let timer;
        const deadline = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(label + ' timed out')), ms);
        });
        return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
      };
      const draw = () => {
        this._homeRevision = (this._homeRevision || 0) + 1;
        if (this.hasAttribute('home') && !this._homeBrowse) this._homeDraw();
        else if (this._homeBrowse?.cats) this._drawHomeBrowse(); // v11.71: Browse all's library tiles
      };
      try {
        if (!this._maEntry) {
          // Resolve the config entry once per card instance. Avoid an entity
          // registry round-trip unless config_entries/get has no usable entry.
          const es = await timeout(
            h.callWS({ type: 'config_entries/get', domain: 'music_assistant' }).catch(() => []),
            10000, 'Music Assistant discovery'
          );
          const e = (es || []).find((x) => x.state === 'loaded') || (es || [])[0];
          this._maEntry = e ? e.entry_id : null;
          if (!this._maEntry) {
            const id = Object.keys(h.entities || {}).find((x) => x.startsWith('media_player.') && isMA(h, x));
            if (id) {
              const r = await timeout(
                h.callWS({ type: 'config/entity_registry/get', entity_id: id }).catch(() => null),
                10000, 'Music Assistant entity lookup'
              );
              this._maEntry = (r && r.config_entry_id) || null;
            }
          }
        }
        if (!this._maEntry) throw new Error('no Music Assistant entry');

        // Preserve any previously loaded categories. This prevents a refresh
        // from blanking the screen and allows independent category rendering.
        const previous = this._home || {};
        const next = {
          at: previous.at || startedAt,
          playlists: previous.playlists || [],
          albums: previous.albums || [],
          radio: previous.radio || [],
          err: false,
          loading: true,
          artists: previous.artists || [],
          podcasts: previous.podcasts || [],
          liked: previous.liked || null, // v11.55: the Liked Songs playlist { uri, image }
          pending: Object.keys(shelves).length
        };
        this._home = next;
        draw();

        const lib = async (media_type) => {
          const response = await timeout(
            h.callWS({
              type: 'call_service',
              domain: 'music_assistant',
              service: 'get_library',
              service_data: {
                config_entry_id: this._maEntry,
                media_type,
                order_by: 'last_played_desc',
                limit: HOME_SHELF_LIMIT
              },
              return_response: true
            }),
            15000,
            'Music Assistant ' + media_type + ' request'
          );
          return (response && response.response && response.response.items) || [];
        };

        // v11.55: Liked Songs = Music Assistant's built-in "All favorited tracks" playlist (or liked_songs_uri), found once
        const likedJob = (async () => {
          if (this._config.liked_songs === false || next.liked) return;
          if (this._config.liked_songs_uri) { next.liked = { uri: String(this._config.liked_songs_uri), image: null }; draw(); return; }
          try {
            const response = await timeout(h.callWS({
              type: 'call_service', domain: 'music_assistant', service: 'get_library', return_response: true,
              service_data: { config_entry_id: this._maEntry, media_type: 'playlist', search: 'All favorited tracks', limit: 10 },
            }), 15000, 'Music Assistant Liked Songs lookup');
            const found = ((response && response.response && response.response.items) || [])
              .find((x) => /^all favou?rited tracks$/i.test(String(x.name || '').trim()));
            if (found && this._home === next) { next.liked = { uri: found.uri, image: null }; draw(); }
          } catch (err) { console.warn('[cassette-3d-card] home: Liked Songs lookup failed', err); }
        })();

        // Each category updates the UI independently. Promise.allSettled keeps
        // one failed/slow category from hiding successful categories.
        const jobs = Object.keys(shelves).map(async (type) => {
          try {
            const items = await lib(type);
            if (this._home !== next) return;
            next[shelves[type]] = items;
            next.pending = Math.max(0, (next.pending || 1) - 1);
            next.loading = next.pending > 0;
            draw();
          } catch (err) {
            console.warn('[cassette-3d-card] home: ' + type + ' load failed', err);
            next.err = true;
            next.pending = Math.max(0, (next.pending || 1) - 1);
            next.loading = next.pending > 0;
            draw();
          }
        });
        await Promise.allSettled([...jobs, likedJob]);
        if (this._home === next) { next.at = Date.now(); next.loading = false; }
      } catch (e) {
        console.warn('[cassette-3d-card] home: library load failed', e);
        // Retain cached data on transient errors. Only show the error state
        // when there is no successful data to fall back to.
        if (!this._home || !(this._home.playlists || []).length &&
            !(this._home.albums || []).length && !(this._home.radio || []).length && !(this._home.artists || []).length && !(this._home.podcasts || []).length) {
          this._home = {
            at: Date.now(),
            playlists: [], albums: [], radio: [], err: true
          };
        } else {
          this._home.at = Date.now();
          this._home.err = true;
        }
      } finally {
        refresh.disabled = false;
        this._homeBusy = false;
        draw();
      }
    }

    // The items pinned to the home screen in this browser (localStorage c3d-home-pins), read once.
    _homePins() {
      if (this._pins) return this._pins;
      let pins;
      try { pins = JSON.parse(localStorage.getItem(HOME_PINS_KEY)); } catch (e) { /* storage blocked or invalid */ }
      this._pins = Array.isArray(pins)
        ? pins.filter((it) => typeof it?.uri === 'string' && typeof it.name === 'string')
        : [];
      try {
        const featured = JSON.parse(localStorage.getItem(LEGACY_HOME_FEATURED_KEY));
        if (Array.isArray(featured)) {
          const seen = new Set(this._pins.map((item) => item.uri));
          for (const item of featured) {
            const kind = item?.kind || 'playlist';
            if (typeof item?.uri !== 'string' || typeof item.name !== 'string' ||
                seen.has(item.uri) || !HOME_PIN_KINDS.includes(kind)) continue;
            this._pins.push({ ...item, kind });
            seen.add(item.uri);
          }
          localStorage.setItem(HOME_PINS_KEY, JSON.stringify(this._pins));
          localStorage.removeItem(LEGACY_HOME_FEATURED_KEY);
        }
      } catch (e) { /* storage blocked or legacy data invalid */ }
      return this._pins;
    }

    // The pin / unpin button for a home-screen item.
    _homePinButton(item) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hmpin';
      button.dataset.uri = item.uri;
      const pinned = this._homePins().some((entry) => entry.uri === item.uri);
      button.innerHTML = svgIcon(pinned ? (this.hasAttribute('phone') ? 'pushpin' : 'pinCheck') : 'pinPlus');
      button.title = (pinned ? 'Unpin ' : 'Pin ') + item.name;
      button.setAttribute('aria-label', 'Pin ' + item.name);
      button.setAttribute('aria-pressed', String(pinned));
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        this._toggleHomePin(item, button);
      });
      return button;
    }

    // Puts pinned items first in a list (includeMissing adds pins the list does not have).
    _pinnedHomeItems(items, kind, includeMissing = false) {
      const pins = this._homePins().filter((item) => !kind || item.kind === kind);
      if (!pins.length) return items;
      const byUri = new Map(items.map((item) => [item.uri, item]));
      const pinned = [];
      for (const pin of pins) {
        const item = byUri.get(pin.uri) || (includeMissing ? pin : null);
        if (!item) continue;
        pinned.push(item);
        byUri.delete(pin.uri);
      }
      const pinnedUris = new Set(pinned.map((item) => item.uri));
      return [...pinned, ...items.filter((item) => !pinnedUris.has(item.uri))];
    }

    // Pins or unpins an item and redraws the pins panel and the buttons.
    _toggleHomePin(item, trigger) {
      const pins = this._homePins();
      const index = pins.findIndex((it) => it.uri === item.uri);
      if (index >= 0) pins.splice(index, 1);
      else pins.push(item);
      try { localStorage.setItem(HOME_PINS_KEY, JSON.stringify(pins)); } catch (e) { /* storage blocked */ }
      const panel = this._libPanel();
      const inPanel = panel.contains(trigger);
      const focused = this.shadowRoot.activeElement === trigger;
      const shelf = trigger.closest('.hmrow')?.dataset.shelf;
      this._drawHomePins();
      if (this._homeBrowse) {
        if (this._homeBrowse.featured) this._homeBrowse.items = this._homeBrowse.recents ? this._homeRecentsItems(Infinity) : this._madeForYouItems(this._homeBrowse.featuredFilter);
        this._drawHomeBrowse();
      } else this._homeDraw();
      const row = shelf && [...this._els.hmB.querySelectorAll('.hmrow')].find((el) => el.dataset.shelf === shelf);
      if (row && index < 0) row.scrollLeft = 0;
      if (inPanel) panel.querySelector('.hmpanel-toggle').focus();
      else if (focused) {
        const scope = row || this._els.home.querySelector(this._homeBrowse ? '.hmbrowse' : '.hmb');
        const pin = [...scope.querySelectorAll('.hmpin')].find((el) => el.dataset.uri === item.uri);
        (pin || this._els.home.querySelector(this._homeBrowse ? '.hmbback' : '.hmsearch')).focus({ preventScroll: true });
      }
    }

    // The pinned items for the Made for you shelf, filtered by kind ('all' for every kind).
    _madeForYouItems(filter) {
      const library = new Map();
      for (const kind of HOME_PIN_KINDS) {
        for (const item of this._home?.[kind === 'playlist' ? 'playlists' : PHONE_GRID_SHELVES[kind]] || []) library.set(item.uri, item);
      }
      return this._homePins().filter((item) => filter === 'all' || item.kind === filter)
        .map((item) => this._homeShelfItem(library.get(item.uri) || item, item.kind));
    }

    // v11.66: The Recents shelf: items played from this card first (newest first), then Music Assistant's last played
    // playlists, albums, artists, radio and podcasts taken in turns (Home Assistant gives no order across kinds).
    _homeRecentsItems(max = HOME_RECENTS_MAX) { // v11.69: Show all passes Infinity
      const H = this._home;
      if (!H) return [];
      const library = new Map();
      const lists = [['playlist', H.playlists], ['album', H.albums], ['artist', H.artists], ['radio', H.radio], ['podcast', H.podcasts]]
        .map(([kind, list]) => (list || []).map((item) => {
          const tile = this._homeShelfItem(item, kind);
          library.set(tile.uri, tile);
          return tile;
        }));
      const out = [], seen = new Set();
      const add = (item) => {
        if (!item?.uri || seen.has(item.uri) || out.length >= max) return;
        seen.add(item.uri);
        out.push(item);
      };
      let played = [];
      try { played = JSON.parse(localStorage.getItem(HOME_PLAYED_KEY) || '[]'); } catch (e) { /* blocked or broken */ }
      for (const item of Array.isArray(played) ? played : []) {
        if (item && HOME_PIN_KINDS.includes(item.kind)) add(library.get(item.uri) || { kind: item.kind, name: item.name || '', uri: item.uri, image: item.image || null, sub: item.sub || '', coverProvider: item.coverProvider || '' });
      }
      for (let i = 0; out.length < max && lists.some((list) => i < list.length); i++) {
        for (const list of lists) if (i < list.length) add(list[i]);
      }
      return out;
    }

    // v11.66: Remembers a playlist, album, artist, radio or podcast played from the home screen (Recents leads with it).
    _noteHomePlayed(it) {
      if (!it?.uri || !HOME_PIN_KINDS.includes(it.kind) || it.liked) return;
      try {
        const old = JSON.parse(localStorage.getItem(HOME_PLAYED_KEY) || '[]');
        const entry = { uri: it.uri, kind: it.kind, name: it.name, image: it.image || null, sub: it.sub || '', coverProvider: it.coverProvider || '', at: Date.now() };
        const list = [entry, ...(Array.isArray(old) ? old : []).filter((x) => x && x.uri !== it.uri)].slice(0, HOME_PLAYED_MAX);
        localStorage.setItem(HOME_PLAYED_KEY, JSON.stringify(list));
      } catch (e) { /* storage full or blocked */ }
      this._homeRecentsRev = (this._homeRecentsRev || 0) + 1;
    }

    // v11.80: Sets the desktop home's top colour from a cover (url) or a colour ([r, g, b]); none = the plain default.
    // v11.94: switched off (HOME_TINT_ON): the home screen stays #121212.
    _setHomeTint(source) {
      // v11.94: the home screen keeps Spotify's flat #121212 (the panels' grey): no colour from the covers
      this._els.home?.style.removeProperty('--hm-tint');
      if (HOME_TINT_ON === false) return;
      const token = (this._homeTintToken || 0) + 1;
      this._homeTintToken = token;
      const home = this._els.home;
      const apply = (dom) => {
        if (this._homeTintToken !== token) return;
        if (dom) home.style.setProperty('--hm-tint', `rgb(${dom.map((v) => Math.round(v * HOME_TINT)).join(',')})`);
        else home.style.removeProperty('--hm-tint');
      };
      // v11.82: a list of covers is tried in turn (a cover from another site may not be readable)
      const tryList = (urls) => {
        if (!urls.length) return apply(null);
        dominantFrom(urls[0]).then((dom) => dom ? apply(dom) : tryList(urls.slice(1)));
      };
      if (Array.isArray(source) && typeof source[0] === 'number') apply(source);
      else if (Array.isArray(source)) tryList(source);
      else if (source) tryList([source, ...(this._homeTintDefault || [])]);
      else apply(null);
    }

    // Turns a Music Assistant library item into a home tile (name, subtitle, cover, cover provider).
    _homeShelfItem(item, kind) {
      const type = { playlist: 'Playlist', artist: 'Artist', podcast: 'Podcast', radio: 'Radio' };
      const sub = kind === 'album'
        ? (item.artists || []).map((artist) => plainArtist(artist?.name)).filter(Boolean).join(', ') || item.sub
        : type[kind];
      return { kind, name: item.name + (item.version ? ` (${item.version})` : ''), uri: item.uri,
        image: item.image, coverProvider: this._homeCoverProvider(item, kind), sub };
    }

    // Which service an album or playlist comes from (spotify, qobuz, local), for the small badge on its cover.
    _homeCoverProvider(item, kind = item.kind) {
      if (kind !== 'album' && kind !== 'playlist') return '';
      const provider = (value) => {
        if (/^spotify(?:$|[:_-])/i.test(value || '')) return 'spotify';
        if (/^qobuz(?:$|[:_-])/i.test(value || '')) return 'qobuz';
        if (/^(?:filesystem(?:_local|_smb)?|local|file)(?:$|[:_-])/i.test(value || '')) return 'local';
        return '';
      };
      const known = item.coverProvider || (item.spotifyBadge ? 'spotify' : '') || provider(item.uri) || provider(item.provider);
      if (known) return known;
      const mappings = Array.isArray(item.provider_mappings) ? item.provider_mappings : [];
      const mapped = mappings.map((mapping) => provider(mapping?.provider_domain) || provider(mapping?.provider_instance)).find(Boolean);
      if (mapped || mappings.length || (item.uri && !/^library:\/\//i.test(item.uri))) return mapped || '';
      // Library URIs may identify the provider only in the cover URL.
      const imageProvider = ({ hostname }) => {
        if (/(?:^|\.)(?:scdn\.co|spotifycdn\.com)$/i.test(hostname)) return 'spotify';
        if (/(?:^|\.)qobuz\.com$/i.test(hostname)) return 'qobuz';
        return '';
      };
      return safe(() => {
        const image = new URL(item.image, document.baseURI);
        if (!image.pathname.includes('/imageproxy')) return imageProvider(image);
        const path = image.searchParams.get('path') || image.searchParams.get('url');
        return provider(image.searchParams.get('provider')) || (path ? imageProvider(new URL(path, image)) : '');
      }) || '';
    }

    // Fills a tile's artwork: the cover, or initials on a little tape when there is none, plus the provider badge.
    _paintHomeArtwork(box, url, label, coverProvider = '') {
      const words = String(label || '').match(/[\p{L}\p{N}]+/gu) || [];
      const initials = words.slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();
      const fallback = document.createElement('span');
      fallback.className = 'hm-tape-art';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = initials || '♪';
      box.appendChild(fallback);
      const badgeLabel = { local: 'Local file', spotify: 'Spotify', qobuz: 'Qobuz' }[coverProvider];
      if (badgeLabel) {
        const badge = document.createElement('span');
        badge.className = 'hm-cover-badge';
        badge.dataset.provider = coverProvider;
        badge.title = badgeLabel;
        badge.innerHTML = svgIcon(coverProvider + 'Badge');
        box.appendChild(badge);
      }
      if (!url) return;

      const image = document.createElement('img');
      image.alt = '';
      image.className = 'hm-real-art';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.onload = () => box.classList.add('has-image');
      image.onerror = () => { image.remove(); box.classList.remove('has-image'); };
      image.src = url;
      box.appendChild(image);
    }

    // v11.81: Your Library's rows: Liked Songs, your pins, then everything played (recents across kinds), filtered by
    // the chips and the search field, in that order or A–Z (pinned ones stay on top).
    _libraryItems() {
      const H = this._home || {}, lib = this._homeLib || {}, out = [], seen = new Set();
      const label = { playlist: 'Playlist', album: 'Album', artist: 'Artist', radio: 'Radio', podcast: 'Podcast' };
      const add = (item, pinned) => {
        if (!item?.uri || seen.has(item.uri)) return;
        seen.add(item.uri);
        const by = item.kind === 'album' ? item.sub || '' : '';
        out.push({ ...item, pinned, libSub: [label[item.kind], by].filter(Boolean).join(' • ') });
      };
      if (this._config.liked_songs !== false && H.liked?.uri) add({ kind: 'playlist', uri: H.liked.uri, name: 'Liked Songs', liked: true }, true);
      const known = new Map(this._homeRecentsItems(Infinity).map((item) => [item.uri, item]));
      for (const pin of this._homePins()) add(known.get(pin.uri) || this._homeShelfItem(pin, pin.kind), true);
      for (const item of known.values()) add(item, false);
      let list = out.filter((item) => (!lib.kind || item.kind === lib.kind) &&
        (!lib.query || [item.name, item.libSub].some((text) => String(text || '').toLowerCase().includes(lib.query))));
      if (lib.alpha) {
        const az = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        list = [...list.filter((item) => item.pinned).sort(az), ...list.filter((item) => !item.pinned).sort(az)];
      }
      return list;
    }

    // v11.81: Draws Your Library (desktop side panel): kind chips, then a row per item (only when something changed).
    _drawHomePins() {
      const panel = this._libPanel();
      const list = panel.querySelector('.hmpins');
      const note = panel.querySelector('.hmpin-note');
      const lib = this._homeLib || {};
      const H = this._home || {};
      const kinds = [['playlist', 'Playlists', H.playlists], ['album', 'Albums', H.albums], ['artist', 'Artists', H.artists],
        ['podcast', 'Podcasts', H.podcasts], ['radio', 'Radio', H.radio]].filter(([kind, , items]) => (items || []).length || lib.kind === kind);
      const items = this._libraryItems();
      const sig = JSON.stringify([lib, kinds.map(([kind]) => kind), items.map((item) => [item.uri, item.name, item.image, item.pinned, item.libSub])]);
      if (sig === this._libSig) return;
      this._libSig = sig;
      // chips: every kind, or ✕ and the chosen one
      const chips = panel.querySelector('.hmlib-chips');
      chips.replaceChildren();
      if (lib.kind) {
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'hmlib-clear';
        clear.innerHTML = svgIcon('close');
        clear.setAttribute('aria-label', 'Clear filter');
        chips.appendChild(clear);
      }
      for (const [kind, name] of kinds) {
        if (lib.kind && kind !== lib.kind) continue;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.dataset.kind = kind;
        chip.textContent = name;
        chip.setAttribute('aria-pressed', String(kind === lib.kind));
        chips.appendChild(chip);
      }
      list.replaceChildren();
      note.textContent = items.length ? '' : this._home ? (lib.query || lib.kind ? 'Nothing matches.' : 'Play something and it shows here.') : 'Loading your library…';
      for (const item of items) {
        const row = document.createElement('li');
        row.className = 'hmlib-row';
        // the cover plays it
        const art = document.createElement('button');
        art.type = 'button';
        art.className = 'hmpin-art';
        art.dataset.playItem = item.name;
        art.setAttribute('aria-label', 'Play ' + item.name);
        art.title = item.name;
        art.classList.toggle('hm-artist-cover', item.kind === 'artist');
        if (item.liked) {
          art.classList.add('hm-liked');
          art.insertAdjacentHTML('afterbegin', svgIcon('heartOn'));
        } else this._paintHomeArtwork(art, item.image, item.name, '');
        art.insertAdjacentHTML('beforeend', `<span class="hmlib-playicon" aria-hidden="true">${svgIcon('play')}</span>`);
        art.addEventListener('click', () => this._homePlay(art, item));
        // the name opens its preview (albums, playlists), else plays it
        const info = document.createElement('button');
        info.type = 'button';
        info.className = 'hmpin-play';
        const preview = this._canPreviewHomeItem(item);
        info.setAttribute('aria-label', (preview ? 'Open ' : 'Play ') + item.name);
        if (!preview) info.dataset.playItem = item.name;
        const name = document.createElement('span');
        name.className = 'hmpin-name';
        name.textContent = item.name;
        const type = document.createElement('span');
        type.className = 'hmpin-type';
        if (item.pinned) type.insertAdjacentHTML('afterbegin', `<span class="hmlib-pinned" title="Pinned">${svgIcon('pushpin')}</span>`);
        type.append(item.libSub);
        const details = document.createElement('span');
        details.className = 'hmpin-details';
        details.append(name, type);
        info.appendChild(details);
        info.addEventListener('click', () => {
          if (!preview) return this._homePlay(info, item);
          // v11.82: from the Now Playing screen, the preview opens on the home screen
          if (!this.hasAttribute('home')) { this._homeManual = true; this._setView('cassette'); this._paintHome(); }
          this._openHomePreview(item, info);
        });
        row.append(art, info);
        if (!item.liked && HOME_PIN_KINDS.includes(item.kind)) {
          const pin = this._homePinButton(item);
          pin.classList.add('hmlib-pin');
          row.appendChild(pin);
        }
        list.appendChild(row);
      }
    }

    // Draws the home screen: songs played here (2-column tiles), then rows of playlists, albums and radio.
    _homeDraw() {
      const H = this._home, E = this._els;
      const phone = this.hasAttribute('phone');
      const many = 8; // v11.67: phone 4 rows of 2, desktop 2 rows of 4
      const JB = this._lastSong(); // v11.14
      const filter = this._homeFilter || 'all', query = this._homeQuery || '';
      const page = this._paintPhoneHomeGridPager(filter);
      const history = recent.all().filter((r) => r.title);
      const R = query ? history : history.slice(0, many);
      const remaining = JB?.dur > 0 ? Math.max(0, Math.ceil(JB.dur - (JB.pos || 0))) : null;
      const pins = this._homePins();
      const shelfSig = JSON.stringify([phone, filter, query, !!this._homeAlphabetical, this._homeRevision, this._homeRecentsRev || 0,
        pins.map((item) => item.uri), page?.offset]);
      const sig = JSON.stringify([shelfSig, many, R.map(({ title, artist, art, uri }) => [title, artist, art, uri]), JB?.t, JB?.a, JB?.art, JB?.dev, Math.round((JB?.pos || 0) / 10), remaining]);
      if (sig === this._homeSig) return;
      this._homeSig = sig;
      const B = E.hmB, items = [];
      const redrawShelves = shelfSig !== this._homeShelfSig;
      const shelfState = new Map();
      const recentGrid = B.querySelector('.hmrecent');
      if (redrawShelves) {
        for (const shelf of B.querySelectorAll('.hmrow[data-shelf]')) shelfState.set(shelf.dataset.shelf, shelf.scrollLeft);
        for (const child of B.querySelectorAll(':scope > :is(.hmshelfhead, .hmrow)')) child.remove();
      }
      B.querySelector(':scope > .hmsg')?.remove();
      const recentTiles = document.createDocumentFragment();
      this._homeItems = items;
      const tile = (it, cls) => {
        const t = document.createElement('div'); t.className = cls; t.tabIndex = 0; t.setAttribute('role', 'button');
        t.dataset.i = items.push(it) - 1;
        t.setAttribute('aria-label', 'Play ' + it.name + (it.sub ? ', ' + it.sub : ''));
        const a = document.createElement('div'); a.className = 'hma'; this._paintHomeArtwork(a, it.image, it.kind === 'track' ? it.artist || it.name : it.name, this._homeCoverProvider(it));
        a.classList.toggle('hm-artist-cover', it.kind === 'artist');
        const hasPreview = this._canPreviewHomeItem(it);
        const tx = document.createElement('div'); tx.className = 'hmt';
        const b = document.createElement('b'); b.textContent = it.name; tx.appendChild(b);
        if (it.sub && cls !== 'hmq') { const s = document.createElement('span'); s.textContent = it.sub; tx.appendChild(s); }
        t.append(a, tx);
        if (it.kind === 'track') this._markTrackCandidate(t, it);
        if (!hasPreview && cls === 'hmc') {
          const pb = document.createElement('span');
          pb.className = 'hmpl';
          pb.innerHTML = svgIcon('play');
          a.appendChild(pb);
        }
        if (it.uri && HOME_PIN_KINDS.includes(it.kind)) {
          const play = document.createElement('button');
          play.type = 'button';
          play.className = 'hmtile-play';
          play.setAttribute('aria-label', t.getAttribute('aria-label'));
          t.removeAttribute('tabindex');
          t.removeAttribute('role');
          t.removeAttribute('aria-label');
          t.classList.add('can-pin');
          if (hasPreview) {
            play.setAttribute('aria-label', 'Open ' + it.name);
            const playNow = this._homePlayButton(it, true);
            playNow.classList.add('hmtile-play-now');
            playNow.addEventListener('click', (e) => {
              e.stopPropagation();
              this._homePlay(t, it);
            });
            if (cls === 'hmc') a.appendChild(playNow);
            else t.appendChild(playNow);
          }
          const info = document.createElement('div');
          info.className = 'hm-pin-info';
          tx.before(info);
          info.append(tx, this._homePinButton(it));
          t.append(play);
        }
        return t;
      };
      // v11.14: Jump back in: the last song, its speaker and where it got to; tap to carry on
      if (JB && filter === 'all' && !query) {
        const j = document.createElement('div'); j.className = 'hmjb'; j.tabIndex = 0; j.setAttribute('role', 'button');
        j.dataset.i = items.push({ kind: 'resume', name: JB.t }) - 1;
        j.setAttribute('aria-label', `Jump back in: ${JB.t}${JB.a ? ', ' + JB.a : ''}`);
        const a = document.createElement('div'); a.className = 'hma'; this._paintHomeArtwork(a, JB.art, JB.a || JB.t);
        const tx = document.createElement('div'); tx.className = 'hmt';
        const k = document.createElement('small'); k.textContent = 'Jump back in';
        const b = document.createElement('b'); b.textContent = JB.t;
        const sp = document.createElement('span'); sp.textContent = [JB.a, JB.dev].filter(Boolean).join(' · ');
        tx.append(k, b, sp);
        if (remaining != null) {
          const time = document.createElement('span');
          time.className = 'hmjb-time';
          time.textContent = `${fmtTime(remaining)} left`;
          tx.appendChild(time);
        }
        if (JB.dur > 0) { const pr = document.createElement('i'); pr.className = 'hmjp'; pr.style.setProperty('--f', Math.min(1, (JB.pos || 0) / JB.dur).toFixed(3)); tx.appendChild(pr); }
        const go = document.createElement('span'); go.className = 'hmjg'; go.setAttribute('aria-hidden', 'true');
        go.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg>';
        j.append(a, tx, go);
        recentTiles.appendChild(j);
      }
      const matches = (...values) => !query || values.some((value) => String(value || '').toLowerCase().includes(query));
      const sorted = (items) => this._homeAlphabetical
        ? [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
        : items;
      // recent songs played in this browser (as Spotify's top grid); the playlists fill it when there are few
      const grid = (filter === 'all' ? R.filter((r) => matches(r.title, r.artist)) : []).map((r) => ({ kind: 'track', name: r.title, sub: r.artist, artist: r.artist, uri: r.uri, image: r.art }));
      if (filter === 'all' && !query && grid.length < many - 2 && H) sorted(H.playlists || []).slice(0, many - grid.length).forEach((x) => grid.push({ kind: 'playlist', name: x.name, uri: x.uri, image: x.image, coverProvider: this._homeCoverProvider(x, 'playlist') }));
      // v11.55: Liked Songs leads the grid (Spotify's first tile): the gradient with a heart, plays the favourites playlist
      const liked = this._config.liked_songs !== false && filter === 'all' && H?.liked?.uri && matches('Liked Songs', 'favorites', 'favourites')
        ? { kind: 'playlist', name: 'Liked Songs', uri: H.liked.uri, image: null, liked: true } : null;
      if (liked && grid.length >= many) grid.length = many - 1;
      if (grid.length || liked) {
        const g = document.createElement('div'); g.className = 'hmgrid';
        if (liked) {
          const t = tile(liked, 'hmq'), a = t.querySelector('.hma');
          a.replaceChildren();
          a.removeAttribute('style');
          a.className = 'hma hm-liked';
          a.insertAdjacentHTML('afterbegin', svgIcon('heartOn'));
          g.appendChild(t);
        }
        sorted(grid).forEach((it) => g.appendChild(tile(it, 'hmq')));
        if (phone) recentTiles.prepend(g);
        else recentTiles.appendChild(g);
      }
      recentGrid.replaceChildren(recentTiles);
      this._drawHomePins(); // v11.81: Your Library follows the loaded library
      // v11.80: the page top takes the colour of the last played song's cover (the first tile with a cover)
      // v11.82: the song's own cover first (same site, so its colour can always be read), then the first tile's
      const nowSrc = this._src();
      this._homeTintDefault = [nowSrc?.hasTrack ? this._artFor(nowSrc) : '', JB?.art, sorted(grid).find((it) => it.image)?.image].filter(Boolean);
      if (!this._homeTintHover) this._setHomeTint(this._homeTintDefault);
      const shelfStart = items.length;
      const row = (title, list, kind, shelf = kind) => {
        if (kind && filter !== 'all' && filter !== kind) return;
        if (page?.kind === kind) list = [...list, ...page.items];
        list = (list || []).filter((x) => matches(x.name, ...(x.artists || []).map((a) => a?.name)));
        const recents = shelf === 'recents'; // v11.66: kept in play order, pins not moved to the front
        if (shelf !== 'featured' && !recents) list = sorted(list);
        if (!recents) list = this._pinnedHomeItems(list, kind, shelf !== 'featured' && !query);
        if (!list.length) return;
        const head = document.createElement('div'); head.className = 'hmshelfhead';
        const h = document.createElement('h3'); h.textContent = title;
        const controls = document.createElement('div'); controls.className = 'hmshelfcontrols';
        const filteredGrid = filter === kind && Object.hasOwn(PHONE_GRID_SHELVES, kind);
        head.classList.toggle('hm-grid-heading', filteredGrid);
        const r = document.createElement('div'); r.className = 'hmrow';
        r.dataset.shelf = shelf;
        r.classList.toggle('hmrow-filtered', filteredGrid);
        r.id = this._coverId + '-shelf-' + shelf;
        const previous = shelfState.get(shelf);
        const button = (text, label, action) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = text;
          b.setAttribute('aria-label', label);
          b.setAttribute('aria-controls', r.id);
          b.addEventListener('click', action);
          controls.appendChild(b);
          return b;
        };
        const featured = shelf === 'featured';
        // v11.69: Recents opens every loaded recent item (a fixed list, like Made For You)
        const more = button('Show all', 'Show all: ' + title,
          () => this._openHomeShelf(kind, title, more, featured ? list : recents ? this._homeRecentsItems(Infinity) : null, recents));
        more.className = 'hm-show-all';
        more.dataset.openShelf = featured ? 'featured' : recents ? 'recents' : kind;
        const scroll = (direction) => {
          const tile = r.firstElementChild;
          const step = tile.offsetWidth + (parseFloat(getComputedStyle(r).columnGap) || 0);
          const distance = Math.max(1, Math.floor(r.clientWidth / step)) * step;
          r.scrollBy({
            left: direction * distance,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          });
        };
        const left = button('‹', 'Scroll left: ' + title, () => scroll(-1));
        const right = button('›', 'Scroll right: ' + title, () => scroll(1));
        const paintControls = () => {
          const end = Math.max(0, r.scrollWidth - r.clientWidth);
          left.disabled = r.scrollLeft <= 1;
          right.disabled = r.scrollLeft >= end - 1;
        };
        r.addEventListener('scroll', paintControls, { passive: true });
        r.addEventListener('shelf-resize', paintControls);
        head.append(h, controls);
        B.appendChild(head);
        for (const item of list) r.appendChild(tile(kind ? this._homeShelfItem(item, kind) : item, 'hmc'));
        B.appendChild(r);
        if (previous) r.scrollLeft = previous;
        paintControls();
      };
      if (redrawShelves) {
        if (!query && pins.length) row(phone ? 'Pins' : 'Made For You', this._madeForYouItems(filter), null, 'featured');
        if (H && filter === 'all') row('Recents', this._homeRecentsItems(), null, 'recents'); // v11.66
        if (H) {
          row('Your playlists', H.playlists, 'playlist');
          row('Your albums', H.albums, 'album');
          row('Your artists', H.artists, 'artist');
          row('Podcasts', H.podcasts, 'podcast');
          row('Radio', H.radio, 'radio');
        }
        this._homeShelfItems = items.slice(shelfStart);
        this._homeShelfSig = shelfSig;
      } else {
        items.push(...this._homeShelfItems);
        if (shelfStart !== this._homeShelfStart) {
          B.querySelectorAll('.hmrow > [data-i]').forEach((tile, index) => { tile.dataset.i = shelfStart + index; });
        }
      }
      this._homeShelfStart = shelfStart;
      if (!H) { const m = document.createElement('p'); m.className = 'hmsg'; m.textContent = 'Loading your music…'; B.appendChild(m); }
      else if (!items.length && (!query || H.loading || H.err)) { const m = document.createElement('p'); m.className = 'hmsg'; m.textContent = H.loading ? 'Loading your music…' : H.err ? "Couldn't reach Music Assistant." : filter !== 'all' ? 'No matching items.' : 'Your Music Assistant library is empty.'; B.appendChild(m); }
      this._updateHomePlayLabels();
      const results = E.home.querySelector('.hmresults');
      results.textContent = query ? `${items.length} ${items.length === 1 ? 'match' : 'matches'} in loaded items` : '';
      const pending = this._homePlayback;
      if (pending && !pending.tile.isConnected) {
        const index = items.findIndex((item) => this._homeItemKey(item) === pending.itemKey);
        const tile = index < 0 ? null : B.querySelector(`[data-i="${index}"]`);
        if (tile) this._markHomePlaybackTile(pending, tile);
      }
    }

    // Plays a tile on the home screen's speaker (Music Assistant play_media: a playlist / album / radio by its uri,
    // a recent song by name and artist), then follows that speaker while it plays (not saved).
    _homePlaybackTrack(state) {
      const a = state?.attributes;
      return JSON.stringify([a?.media_content_id, a?.media_title, a?.media_artist]);
    }

    // Whether a home item opens a track preview (desktop home, albums and playlists).
    _canPreviewHomeItem(item) {
      return this._desktopHomeAvailable() && !!item?.uri && ['album', 'playlist'].includes(item.kind);
    }

    // A Play button for a home item (icon only, or the word).
    _homePlayButton(item, icon = false) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hmbplay';
      button.dataset.playItem = item.name;
      if (icon) button.innerHTML = svgIcon('play');
      else button.textContent = 'Play';
      return button;
    }

    // Sets every Play button's label to "Play on <speaker>".
    _updateHomePlayLabels(speaker = this._homeSpeakerName) {
      this._homeSpeakerName = speaker;
      const label = speaker && speaker !== 'Choose a speaker' ? 'Play on ' + speaker : 'Play';
      this._els.home.querySelectorAll('[data-play-item]').forEach((button) => {
        if (button.dataset.playDestination === label) return;
        button.dataset.playDestination = label;
        button.title = label;
        button.setAttribute('aria-label', label + ': ' + button.dataset.playItem);
      });
    }

    // Desktop home keys: / focuses search, Esc clears it or goes back, ← → move between tiles; true when the key was used.
    _desktopHomeKey(e) {
      if (!this.hasAttribute('home') || !this._desktopHomeAvailable() ||
          e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false;
      const target = e.composedPath()[0];
      const editing = target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '');
      const view = this._homeBrowse;
      const input = this._els.home.querySelector(view && !view.item && !view.cats && !view.search ? '.hmbsearch' : '.hmsearch'); // v11.79
      if (e.key === '/' && !editing && !view?.item && this._view === 'cassette' && this._els.menu.hidden) input.focus();
      else if (e.key === 'Escape' && target === input && input.value) {
        input.value = '';
        input.dispatchEvent(new Event('input'));
      } else if (e.key === 'Escape' && view && this._view === 'cassette' && this._els.menu.hidden) {
        this._backHomeBrowse();
      } else if (['ArrowLeft', 'ArrowRight'].includes(e.key) && !editing) {
        const tile = target?.closest?.('.hmrow .hmc, .hmbgrid > article');
        if (!tile) return false;
        const next = e.key === 'ArrowLeft' ? tile.previousElementSibling : tile.nextElementSibling;
        const control = next?.querySelector('.hmtile-play, .hmbcover, .hmbplay') || next;
        if (!control) return false;
        control.focus();
        control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else return false;
      e.preventDefault();
      return true;
    }

    // Opens a shelf, search or preview pane over the home screen.
    _showHomeBrowse(view, keepForward = false) { // v11.79: keepForward: going back or forward, not to a new page
      const home = this._els.home;
      const scroll = home.querySelector('.hmscroll');
      const pane = home.querySelector('.hmbrowse');
      if (!this._homeBrowse) this._homeScrollBeforeBrowse = scroll.scrollTop;
      if (!keepForward) this._browseFwd = [];
      this._homeBrowse = view;
      scroll.hidden = true;
      // v11.79: computers keep the top bar (‹ › Home, search) over the pages; phones hide it
      home.querySelector('.hmfixed').hidden = this.hasAttribute('phone');
      home.classList.add('browsing');
      pane.hidden = false;
      pane.scrollTop = 0;
      pane.querySelector('.hmbtitle').textContent = view.cats && this.hasAttribute('phone') ? 'Search' : view.title; // v11.72
      pane.querySelector('.hmbtools').hidden = !!view.item || !!view.featured || !!view.search;
      // v11.71: Browse all: the search box searches Music Assistant (Enter); no sort
      pane.classList.toggle('browse-all', !!view.cats);
      // v11.72: phone: Browse all is Spotify's Search page; a genre page wears its tile's colour
      const phonePage = this.hasAttribute('phone');
      pane.classList.toggle('search-page', phonePage && !!view.cats);
      pane.classList.toggle('tile-page', !!view.search && !view.flat); // v11.74: a Show all page looks like the home's; v11.75: computers too
      if (view.colour) pane.style.setProperty('--cat', view.colour); else pane.style.removeProperty('--cat');
      const avatar = pane.querySelector('.hmbavatar');
      avatar.hidden = !(phonePage && view.cats);
      avatar.textContent = ([...(this._hass?.user?.name?.trim() || '')][0] || '♪').toUpperCase();
      pane.querySelector('.hmbsort').hidden = !!view.cats;
      const shelfSearch = pane.querySelector('.hmbsearch');
      // v11.73: a random prompt, as in the home screen's search box (kept while this page is open)
      if (view.cats && !view.prompt) view.prompt = HOME_SEARCH_PROMPTS[Math.floor(Math.random() * HOME_SEARCH_PROMPTS.length)];
      shelfSearch.placeholder = view.cats ? view.prompt : 'Search this shelf';
      shelfSearch.setAttribute('aria-label', view.cats ? 'Search Music Assistant' : 'Search this shelf');
      const back = pane.querySelector('.hmbback');
      const backLabel = view.parent ? 'Back to ' + view.parent.title : 'Back to Home';
      const phoneShelf = !!view.phoneShelf && !view.item;
      pane.classList.toggle('phone-shelf', phoneShelf);
      // v11.75: pages from Browse all get a round back button on computers too
      const roundBack = phoneShelf || (!view.item && this._browseInSearch());
      pane.classList.toggle('round-back', roundBack);
      pane.classList.toggle('flat-page', !!view.flat);
      if (roundBack) back.innerHTML = svgIcon('chevDown');
      else back.textContent = view.parent ? '‹ ' + backLabel : '‹ Home';
      back.setAttribute('aria-label', backLabel);
      const search = pane.querySelector('.hmbsearch');
      search.value = view.query || '';
      pane.querySelector('.hmbsort').value = view.sort || 'recent';
      this._drawHomeBrowse();
      this._paintHomeNav(); // v11.72: lights Search while Browse all is open
      this._paintDesktopNav();
      requestAnimationFrame(() => this._placeSheets()); // v11.85: a page's top
      if (this.hasAttribute('phone')) back.focus({ preventScroll: true });
      // v11.79: the page has no back button of its own. v11.91: only when opened from the keyboard (a click would leave
      // a focus ring on ‹)
      else if (!this._recentPointer()) home.querySelector('.hmnav-back').focus({ preventScroll: true });
    }

    // v11.79: The desktop top bar: ‹ when a page is open, › after going back, Home filled on the home screen, the
    // search box's drawer filled on Browse all.
    _paintDesktopNav() {
      const home = this._els.home, view = this._homeBrowse;
      home.querySelector('.hmnav-back').disabled = !view;
      home.querySelector('.hmnav-fwd').disabled = !(this._browseFwd || []).length;
      const homeButton = home.querySelector('.hmhomebtn'), onHome = !view;
      if (homeButton.classList.contains('on') !== onHome || !homeButton.firstElementChild) {
        homeButton.classList.toggle('on', onHome);
        homeButton.innerHTML = svgIcon(onHome ? 'homeOn' : 'home');
        homeButton.setAttribute('aria-pressed', String(onHome));
      }
      const drawer = home.querySelector('.hmsearch-browse'), cats = !!view?.cats;
      if (drawer.classList.contains('on') !== cats || !drawer.firstElementChild) {
        drawer.classList.toggle('on', cats);
        drawer.innerHTML = svgIcon(cats ? 'browseOn' : 'browse');
        drawer.setAttribute('aria-pressed', String(cats));
      }
    }

    // v11.79: › in the desktop top bar: the page last left with ‹ (its own pages behind it still go back).
    _forwardHomeBrowse() {
      const view = (this._browseFwd || []).pop();
      if (!view) return;
      this._showHomeBrowse(view, true);
      if (view.cats) this._loadBrowseCovers();
    }

    // v11.72: Whether Browse all, or a page opened from it, is showing (the phone's Search tab is lit then).
    _browseInSearch() {
      for (let view = this._homeBrowse; view; view = view.parent) if (view.cats) return true;
      return false;
    }

    // Closes the browse pane and goes back to the home screen where it was.
    _closeHomeBrowse() {
      const view = this._homeBrowse;
      if (!view) return;
      clearTimeout(view.searchTimer);
      if (view.parent) clearTimeout(view.parent.searchTimer);
      this._homeBrowse = null;
      const home = this._els.home;
      home.querySelector('.hmbrowse').hidden = true;
      const scroll = home.querySelector('.hmscroll');
      scroll.hidden = false;
      home.querySelector('.hmfixed').hidden = false;
      home.classList.remove('browsing'); // v11.79
      requestAnimationFrame(() => this._placeSheets()); // v11.85
      scroll.scrollTop = this._homeScrollBeforeBrowse || 0;
      this._paintHomeFade(); // v11.89
      this._paintHomeNav(); // v11.72
      this._paintDesktopNav();
    }

    // Back one step in the browse pane (preview → shelf → home).
    _backHomeBrowse() {
      const view = this._homeBrowse;
      if (!view) return;
      (this._browseFwd = this._browseFwd || []).push(view); // v11.79: › comes back to it
      if (view.parent) {
        this._showHomeBrowse(view.parent, true);
        const pane = this._els.home.querySelector('.hmbrowse');
        pane.scrollTop = view.parent.scrollTop || 0;
        const items = [...pane.querySelectorAll('.hmbcover')];
        if (view.item) items.find((button) => button.dataset.uri === view.item.uri)?.focus({ preventScroll: true });
        else if (view.catId) [...pane.querySelectorAll('.hmcat')].find((tile) => tile.dataset.cat === view.catId)?.focus({ preventScroll: true }); // v11.71
        else if (view.trigger?.isConnected) view.trigger.focus({ preventScroll: true });
        return;
      }
      const forward = this._browseFwd;
      this._closeHomeBrowse();
      this._browseFwd = forward; // v11.79: closing by ‹ keeps it for ›
      this._paintDesktopNav();
      this._homeDraw();
      const trigger = view.trigger?.isConnected ? view.trigger : (view.featured || view.kind) && this._els.hmB.querySelector(`[data-open-shelf="${view.recents ? 'recents' : view.featured ? 'featured' : view.kind}"]`);
      trigger?.focus({ preventScroll: true });
    }

    // Opens a whole shelf (playlists, albums, artists, podcasts, radio, or the pinned items) to browse and search.
    _openHomeShelf(kind, title, trigger, featured = null, recents = false) { // v11.69: recents = the Recents list
      const phoneShelf = this._phoneHome();
      if (!phoneShelf && !this._desktopHomeAvailable()) return;
      const view = { kind, title, trigger, items: featured || [], phoneShelf, featured: !!featured, recents,
        featuredFilter: this._homeFilter || 'all', query: '', sort: 'recent', offset: 0, more: !featured };
      this._showHomeBrowse(view);
      if (view.more) this._loadHomeShelf(view);
    }

    // v11.71: Opens Browse all over the home screen (from the home screen, or again from a shelf); if open, focuses its search.
    _openBrowseAll(trigger) {
      const phoneShelf = this._phoneHome();
      if (this._config.browse_all === false || (!phoneShelf && !this._desktopHomeAvailable())) return;
      if (this._homeBrowse?.cats) { this._els.home.querySelector(phoneShelf ? '.hmbsearch' : '.hmsearch').focus(); return; } // v11.79: the top bar's on computers
      this._closeHomeBrowse();
      this._showHomeBrowse({ cats: true, title: 'Browse all', trigger, phoneShelf, items: [], query: '' });
      this._loadBrowseCovers();
    }

    // v11.71: The genre and mood tiles: browse_categories (strings or { name, query, color }), else browseDefaults().
    _browseCategories() {
      const raw = Array.isArray(this._config.browse_categories) ? this._config.browse_categories : browseDefaults();
      return raw.map((c) => typeof c === 'string' ? { name: c, query: c, colour: '' }
        : c && c.name ? { name: String(c.name), query: String(c.query || c.name), colour: String(c.color || c.colour || '') } : null)
        .filter((c) => c && c.query.trim());
    }

    // v11.71: The Browse all tiles: your library (kinds with items), then the genres and moods.
    _browseAllTiles() {
      const H = this._home || {}, tiles = [];
      const first = (list) => (list || []).find((item) => item?.image)?.image || null;
      if (this._config.liked_songs !== false && H.liked?.uri) tiles.push({ id: 'liked', group: 'library', name: 'Liked Songs', liked: true });
      const recents = this._homeRecentsItems();
      if (recents.length) tiles.push({ id: 'recents', group: 'library', name: 'Recents', image: first(recents) });
      for (const [kind, key, name] of [['playlist', 'playlists', 'Playlists'], ['album', 'albums', 'Albums'],
        ['artist', 'artists', 'Artists'], ['podcast', 'podcasts', 'Podcasts'], ['radio', 'radio', 'Radio']]) {
        if ((H[key] || []).length) tiles.push({ id: 'kind:' + kind, group: 'library', kind, name, image: first(H[key]) });
      }
      const covers = this._browseCovers();
      for (const c of this._browseCategories()) {
        const key = c.query.toLowerCase();
        tiles.push({ id: 'q:' + key, group: 'genre', name: c.name, query: c.query, colour: c.colour, image: covers[key]?.image || null });
      }
      tiles.forEach((tile, index) => { tile.colour = tile.colour || BROWSE_COLOURS[index % BROWSE_COLOURS.length]; });
      return tiles;
    }

    // v11.71: The genre tiles' saved covers (localStorage c3d-browse-covers), read once.
    _browseCovers() {
      if (!this._browseCoverCache) {
        try { this._browseCoverCache = JSON.parse(localStorage.getItem(BROWSE_COVERS_KEY) || '{}') || {}; } catch (e) { this._browseCoverCache = {}; }
      }
      return this._browseCoverCache;
    }

    // v11.71: Looks up missing or week-old genre tile covers one by one (first matching playlist) while Browse all is open.
    async _loadBrowseCovers() {
      if (this._browseCoverBusy || !this._maEntry) return;
      this._browseCoverBusy = true;
      const covers = this._browseCovers(), fresh = Date.now() - BROWSE_COVER_DAYS * 864e5;
      try {
        for (const c of this._browseCategories()) {
          if (!this._homeBrowse?.cats) break;
          const key = c.query.toLowerCase();
          if (covers[key]?.at > fresh) continue;
          const found = await this._browseSearch(c.query, ['playlist'], 1).catch(() => null);
          if (!found) continue;
          covers[key] = { image: found[0]?.image || null, at: Date.now() };
          try { localStorage.setItem(BROWSE_COVERS_KEY, JSON.stringify(covers)); } catch (e) { /* storage full or blocked */ }
          const tile = [...this._els.home.querySelectorAll('.hmcat')].find((el) => el.dataset.cat === 'q:' + key);
          if (tile) this._paintBrowseTileArt(tile, covers[key].image);
        }
      } finally {
        this._browseCoverBusy = false;
      }
    }

    // v11.71: Searches Music Assistant (library and streaming services); results of the kinds asked for, taken in turns.
    async _browseSearch(query, types, limit) {
      const response = await this._homeBrowseRequest({ type: 'call_service', domain: 'music_assistant', service: 'search',
        return_response: true, service_data: { config_entry_id: this._maEntry, name: query, media_type: types, limit } });
      const found = response?.response || {};
      const keys = { playlist: 'playlists', album: 'albums', artist: 'artists', track: 'tracks', radio: 'radio', podcast: 'podcasts' };
      const lists = types.map((kind) => (found[keys[kind]] || []).map((item) => ({ item, kind })));
      const out = [];
      for (let i = 0; lists.some((list) => i < list.length); i++) for (const list of lists) if (i < list.length) out.push(list[i]);
      return out.map(({ item, kind }) => ({ ...item, kind }));
    }

    // v11.71: Draws the Browse all tiles (two sections), only when they changed.
    _drawBrowseAll(box) {
      const tiles = this._browseAllTiles();
      const sig = JSON.stringify([this.hasAttribute('phone'), tiles.map((tile) => [tile.id, tile.name, tile.image, tile.colour])]);
      if (box._sig === sig && box.childElementCount) return;
      box._sig = sig;
      box.replaceChildren();
      const phone = this.hasAttribute('phone'); // v11.72: Spotify's phone page: no heading over the first tiles
      // v11.77: computers: one grid under "Browse all" (your library first, then the genres)
      const groups = phone ? [['library', ''], ['genre', 'Browse all']] : [['all', 'Browse all']];
      for (const [group, heading] of groups) {
        const list = tiles.filter((tile) => group === 'all' || tile.group === group);
        if (!list.length) continue;
        const h = document.createElement('h3');
        h.textContent = heading;
        h.hidden = !heading;
        const grid = document.createElement('div');
        grid.className = 'hmcat-grid';
        for (const tile of list) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'hmcat';
          button.dataset.cat = tile.id;
          button.style.setProperty('--cat', tile.colour);
          const name = document.createElement('span');
          name.className = 'hmcat-name';
          name.textContent = tile.name;
          button.appendChild(name);
          if (tile.liked) {
            button.classList.add('hmcat-liked');
            button.insertAdjacentHTML('beforeend', `<span class="hmcat-art hmcat-heart" aria-hidden="true">${svgIcon('heartOn')}</span>`);
          } else this._paintBrowseTileArt(button, tile.image);
          button.addEventListener('click', () => this._openBrowseTile(tile, button));
          grid.appendChild(button);
        }
        box.append(h, grid);
      }
    }

    // v11.72: Phone search results as Spotify's genre page: a heading and a row of covers for each kind.
    _drawBrowseSections(box, view) {
      const phone = this.hasAttribute('phone');
      const sig = JSON.stringify([phone, view.search, view.items.map((item) => item.uri), this._homePins().map((pin) => pin.uri)]); // v11.73: pins redraw
      if (box._sig === sig && box._view === view) return;
      box._sig = sig;
      box._view = view;
      box.replaceChildren();
      for (const [kind, heading] of [['playlist', 'Playlists'], ['album', 'Albums'], ['artist', 'Artists'], ['track', 'Songs']]) {
        const list = view.items.filter((item) => item.kind === kind);
        if (!list.length) continue;
        // v11.74: the heading with Show all, as on the home screen's shelves
        const head = document.createElement('div');
        head.className = 'hmshelfhead hmsec-head';
        const h = document.createElement('h3');
        h.textContent = heading;
        const controls = document.createElement('div');
        controls.className = 'hmshelfcontrols';
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'hm-show-all';
        more.textContent = 'Show all';
        more.setAttribute('aria-label', 'Show all: ' + heading);
        more.addEventListener('click', () => this._openBrowseShelf(view, kind, view.title + ' ' + heading.toLowerCase(), more));
        controls.appendChild(more);
        head.append(h, controls);
        const row = document.createElement('div');
        row.className = 'hmsec-row';
        for (const item of list) {
          // v11.73: the cover plays it; the text sits beside the home tiles' pin button (+)
          const cell = document.createElement('div');
          cell.className = 'hmsec-item';
          const art = document.createElement('button');
          art.type = 'button';
          art.className = 'hmsec-art';
          art.dataset.playItem = item.name;
          art.setAttribute('aria-label', 'Play ' + item.name + (item.sub ? ', ' + item.sub : ''));
          art.classList.toggle('hm-artist-cover', kind === 'artist');
          this._paintHomeArtwork(art, item.image, item.name, this._homeCoverProvider(item));
          // v11.75: on a computer an album or playlist opens its preview (as Spotify opens its page); otherwise it plays
          const preview = !phone && this._canPreviewHomeItem(item);
          if (preview) {
            delete art.dataset.playItem;
            art.setAttribute('aria-label', 'Open ' + item.name);
          }
          art.addEventListener('click', () => preview ? this._openHomePreview(item, art) : this._homePlay(art, item));
          const info = document.createElement('div');
          info.className = 'hm-pin-info hmsec-info';
          const text = document.createElement('span');
          text.className = 'hmsec-text';
          if (phone) text.textContent = kind === 'album' || kind === 'track' ? [item.name, item.artist].filter(Boolean).join(' · ') : item.name;
          else { // v11.75: computers: the name in white, then the kind or the artists in grey (Spotify's two lines)
            const name = document.createElement('b');
            name.textContent = item.name;
            const sub = document.createElement('small');
            sub.textContent = item.sub || '';
            text.append(name, sub);
          }
          info.appendChild(text);
          if (item.uri && HOME_PIN_KINDS.includes(kind)) info.appendChild(this._homePinButton(item));
          cell.append(art, info);
          row.appendChild(cell);
        }
        box.append(head, row);
      }
    }

    // v11.74: Show all on a genre page's row: up to 48 of that kind for the same search, as a home Show all page.
    _openBrowseShelf(parent, kind, title, trigger) {
      if (this._homeBrowse !== parent) return;
      parent.scrollTop = this._els.home.querySelector('.hmbrowse').scrollTop;
      const view = { search: parent.search, flat: true, title, trigger, parent, phoneShelf: this._phoneHome(), items: [], more: false, loading: true };
      this._showHomeBrowse(view);
      this._loadBrowseSearch(view, [kind], 48);
    }

    // v11.71: Puts a cover, tilted, in a Browse all tile's corner (none when there is no picture).
    _paintBrowseTileArt(tile, url) {
      tile.querySelector('img.hmcat-art')?.remove();
      if (!url) return;
      const image = document.createElement('img');
      image.className = 'hmcat-art';
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.onerror = () => image.remove();
      image.src = url;
      tile.appendChild(image);
    }

    // v11.71: A Browse all tile: Liked Songs previews (or plays), library tiles open their shelf, genres search.
    _openBrowseTile(tile, trigger) {
      const parent = this._homeBrowse;
      if (!parent?.cats) return;
      parent.scrollTop = this._els.home.querySelector('.hmbrowse').scrollTop;
      if (tile.liked) {
        const item = { kind: 'playlist', uri: this._home?.liked?.uri, name: 'Liked Songs', liked: true };
        if (!item.uri) return;
        if (this._canPreviewHomeItem(item)) this._openHomePreview(item, trigger);
        else this._homePlay(trigger, item);
        return;
      }
      const base = { title: tile.name, trigger, parent, phoneShelf: this._phoneHome(), catId: tile.id, query: '', sort: 'recent', offset: 0 };
      if (tile.id === 'recents') {
        this._showHomeBrowse({ ...base, items: this._homeRecentsItems(Infinity), featured: true, recents: true, more: false });
      } else if (tile.kind) {
        const view = { ...base, kind: tile.kind, items: [], more: true };
        this._showHomeBrowse(view);
        this._loadHomeShelf(view);
      } else this._openBrowseSearch(tile.name, tile.query, trigger, tile.id, tile.colour);
    }

    // v11.71: Search results over Browse all: a genre tile (playlists and albums) or the typed words (more kinds).
    _openBrowseSearch(title, query, trigger, catId = '', colour = '') { // v11.72: colour = the tile's (phone page header)
      const parent = this._homeBrowse;
      if (!parent?.cats) return;
      parent.scrollTop = this._els.home.querySelector('.hmbrowse').scrollTop;
      const view = { search: query, title, trigger, parent, phoneShelf: this._phoneHome(), catId, colour, items: [], more: false, loading: true };
      this._showHomeBrowse(view);
      this._loadBrowseSearch(view, catId ? ['playlist', 'album'] : ['artist', 'playlist', 'album', 'track'], catId ? 24 : 12);
    }

    // v11.71: Fills a search view with home tiles (name, artists or kind, cover, service badge).
    async _loadBrowseSearch(view, types, limit) {
      try {
        if (!this._maEntry) throw new Error('no Music Assistant entry');
        const found = await this._browseSearch(view.search, types, limit);
        const label = { playlist: 'Playlist', artist: 'Artist', radio: 'Radio', podcast: 'Podcast' };
        view.items = found.filter((item) => item?.uri).map((item) => {
          const artists = (item.artists || []).map((artist) => plainArtist(artist?.name)).filter(Boolean).join(', ');
          return { kind: item.kind, uri: item.uri, name: item.name || 'Untitled', image: item.image, artist: artists,
            sub: label[item.kind] || (item.kind === 'track' ? 'Song' + (artists ? ' · ' + artists : '') : artists),
            coverProvider: this._homeCoverProvider(item, item.kind) };
        });
      } catch (e) {
        view.error = this._maEntry ? 'Couldn’t search Music Assistant.' : 'Music Assistant isn’t ready yet. Try again in a moment.';
      }
      view.loading = false;
      if (this._homeBrowse === view) this._drawHomeBrowse();
    }

    // Starts a shelf over (new search or sort), optionally after a short pause while typing.
    _resetHomeShelf(view, debounce = 0) {
      clearTimeout(view.searchTimer);
      view.request = null;
      view.items = [];
      view.offset = 0;
      view.more = true;
      view.error = '';
      view.loading = true;
      this._drawHomeBrowse();
      if (debounce) view.searchTimer = setTimeout(() => this._loadHomeShelf(view), debounce);
      else this._loadHomeShelf(view);
    }

    // A Home Assistant websocket call for the browse pane that gives up after 12 s.
    async _homeBrowseRequest(payload) {
      let timer;
      try {
        return await Promise.race([
          this._hass.callWS(payload),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Library request timed out')), 12000); }),
        ]);
      } finally { clearTimeout(timer); }
    }

    // Shows the phone grid's "Show more" button when there are more items to load.
    _paintPhoneHomeGridPager(kind) {
      const home = this._els.home;
      const pager = home.querySelector('.hmgrid-pager');
      const base = this.hasAttribute('phone') ? this._home?.[PHONE_GRID_SHELVES[kind]] : null;
      const page = this._phoneHomeGridPages?.get(kind);
      const active = page?.base === base ? page : null;
      pager.hidden = !(base?.length >= HOME_SHELF_LIMIT && (active?.more ?? true));
      const button = pager.querySelector('.hmgrid-more');
      button.disabled = !!active?.loading;
      const label = active?.loading ? 'Loading…' : active?.error ? 'Retry' : 'Load more';
      if (button.textContent !== label) button.textContent = label;
      const status = pager.querySelector('[role="status"]');
      const message = active?.error ? 'Couldn’t load more items.' : '';
      if (status.textContent !== message) status.textContent = message;
      return active;
    }

    // Loads the next page of the phone home grid for the chosen filter.
    async _loadPhoneHomeGrid() {
      const kind = this._homeFilter;
      const base = this.hasAttribute('phone') ? this._home?.[PHONE_GRID_SHELVES[kind]] : null;
      if (!base || base.length < HOME_SHELF_LIMIT) return;
      const pages = this._phoneHomeGridPages ||= new Map();
      let page = pages.get(kind);
      if (page?.base !== base) {
        page = { base, kind, items: [], offset: base.length, more: true };
        pages.set(kind, page);
      }
      if (page.loading || !page.more) return;
      page.loading = true;
      page.error = false;
      this._paintPhoneHomeGridPager(kind);
      try {
        const items = await this._requestLibraryPage(kind, page.offset, 'last_played_desc');
        const seen = new Set([...base, ...page.items].map((item) => item.uri));
        for (const item of items) {
          if (!item?.uri || seen.has(item.uri)) continue;
          seen.add(item.uri);
          page.items.push(item);
        }
        page.offset += items.length;
        page.more = items.length >= HOME_BROWSE_LIMIT;
      } catch (err) {
        page.error = true;
      } finally {
        page.loading = false;
        if (this.hasAttribute('home') && this._homeFilter === kind && !this._homeBrowse) {
          const scroll = this._els.home.querySelector('.hmscroll');
          const top = scroll.scrollTop;
          this._homeDraw();
          scroll.scrollTop = top;
        }
      }
    }

    // One page of Music Assistant's library (music_assistant.get_library: kind, offset, order, search).
    async _requestLibraryPage(kind, offset, orderBy, query) {
      if (!this._maEntry) throw new Error('Music Assistant entry is unavailable');
      const response = await this._homeBrowseRequest({
        type: 'call_service', domain: 'music_assistant', service: 'get_library', return_response: true,
        service_data: {
          config_entry_id: this._maEntry, media_type: kind, limit: HOME_BROWSE_LIMIT, offset,
          order_by: orderBy, ...(query ? { search: query } : {}),
        },
      });
      const items = response?.response?.items;
      if (!Array.isArray(items)) throw new Error('Music Assistant did not return library items');
      return items;
    }

    // Loads the next page of an open shelf and draws it.
    async _loadHomeShelf(view) {
      if (this._homeBrowse !== view || view.request || !view.more) return;
      const request = {};
      view.request = request;
      view.loading = true;
      view.error = '';
      this._drawHomeBrowse();
      try {
        const items = await this._requestLibraryPage(view.kind, view.offset,
          view.sort === 'name' ? 'name' : 'last_played_desc', view.query);
        if (view.request !== request) return;
        const seen = new Set(view.items.map((item) => item.uri));
        let added = 0;
        for (const item of items) {
          if (!item?.uri || seen.has(item.uri)) continue;
          seen.add(item.uri);
          added++;
          const artists = (item.artists || []).map((a) => plainArtist(a?.name)).filter(Boolean).join(', ');
          view.items.push({ kind: view.kind, uri: item.uri, name: item.name || 'Untitled', image: item.image,
            sub: artists, coverProvider: this._homeCoverProvider(item, view.kind) });
        }
        view.offset += items.length;
        view.more = items.length >= HOME_BROWSE_LIMIT && added > 0;
      } catch (e) {
        if (view.request === request) view.error = 'Couldn’t load library items.';
      } finally {
        if (view.request === request) {
          view.request = null;
          view.loading = false;
          if (this._homeBrowse === view) this._drawHomeBrowse();
        }
      }
    }

    // The album sleeve is for computers only (not phone layouts).
    _albumSleeveAvailable() {
      return !this.hasAttribute('phone') && !this.hasAttribute('land');
    }

    // Desktop: opens the album sleeve for the song (cover, album, artist, year, track list).
    async _openAlbumSleeve(current) {
      if (!this._albumSleeveAvailable()) return;
      const src = current || this._src(), sleeve = this._els.sleeve;
      if (!src?.hasTrack) return;
      const key = JSON.stringify([this._coverKey(src), this._artFor(src)]);
      if (sleeve.open && this._sleeveRequest?.key === key) return;
      const request = { key };
      this._sleeveRequest = request;
      this._fillAlbumSleeve(src, sleeve, () => sleeve.open && this._sleeveRequest === request,
        () => { if (!sleeve.open) sleeve.showModal(); });
    }

    // The sleeve's "Artist · Year" line.
    _albumSleeveByline(src, album) {
      const attrs = this._hass?.states[src.entity]?.attributes;
      const artists = (album?.artists || []).map((entry) => plainArtist(entry?.name)).filter(Boolean);
      const year = [album?.year, album?.release_date, attrs?.media_album_year, attrs?.media_album_release_date]
        .map((value) => /^(\d{4})(?:$|-\d{2}(?:-\d{2})?$)/.exec(String(value ?? ''))?.[1])
        .find((value) => value && Number(value) > 0);
      return [artists.join(', ') || src.artist, year].filter(Boolean).join(' · ');
    }

    // Phone: fills the album card on the page under the player.
    _paintPhoneAlbumSleeve(src) {
      const sleeve = this._els.pgSleeve;
      sleeve.hidden = !src?.hasTrack;
      if (sleeve.hidden) { this._phoneSleeveKey = null; return; }
      const attrs = this._hass?.states[src.entity]?.attributes;
      const key = JSON.stringify([src.entity, attrs?.media_content_id, src.album, src.title, src.artist, attrs?.media_album_year, attrs?.media_album_release_date, this._artFor(src)]);
      if (this._phoneSleeveKey === key || !this._pgOk()) return;
      if (!this._phoneSleeveVisible) {
        if (this._phoneSleevePlaceholder !== key) {
          this._phoneSleevePlaceholder = key;
          this._phoneSleeveKey = null;
          sleeve.querySelector('.sleeve-cover').hidden = true;
          sleeve.querySelector('.sleeve-title').textContent = src.album || src.title;
          sleeve.querySelector('.sleeve-artist').textContent = this._albumSleeveByline(src);
          sleeve.querySelector('.sleeve-tracks').hidden = true;
          sleeve.querySelector('.sleeve-status').textContent = '';
        }
        return;
      }
      this._phoneSleeveKey = key;
      this._phoneSleevePlaceholder = null;
      this._fillAlbumSleeve(src, sleeve, () => this.isConnected && this._phoneSleeveKey === key);
    }

    // Fills a sleeve (desktop or phone) with the album and its tracks, marking the one playing.
    async _fillAlbumSleeve(src, sleeve, isCurrent, show) {
      const request = {};
      const cover = sleeve.querySelector('.sleeve-cover');
      const albumTitle = sleeve.querySelector('.sleeve-title');
      const artist = sleeve.querySelector('.sleeve-artist');
      const tracks = sleeve.querySelector('.sleeve-tracks');
      const status = sleeve.querySelector('.sleeve-status');
      const paintCover = (url) => {
        cover.hidden = !url;
        if (url) cover.src = url;
        else cover.removeAttribute('src');
      };
      cover.onerror = () => {
        if (cover.getAttribute('src') === request.albumArt && request.fallbackArt && request.albumArt !== request.fallbackArt) {
          paintCover(request.fallbackArt);
        } else cover.hidden = true;
      };
      request.fallbackArt = this._artFor(src) || '';
      paintCover(request.fallbackArt);
      albumTitle.textContent = src.album || src.title;
      const inline = sleeve === this._els.pgSleeve;
      artist.textContent = inline ? this._albumSleeveByline(src) : src.artist || '';
      tracks.replaceChildren();
      tracks.hidden = true;
      const ma = src.entity && maQueuePlayer(this._hass, src.entity);
      status.textContent = ma ? 'Loading album tracks…' : 'Album tracks are unavailable for this player.';
      show?.();
      if (!ma) return;
      try {
        const song = await this._songInfo(ma, src);
        if (!isCurrent()) return;
        const album = song?.album;
        if (inline) artist.textContent = this._albumSleeveByline(src, album);
        if (!album?.uri) {
          status.textContent = 'Album tracks are unavailable for this song.';
          return;
        }
        albumTitle.textContent = album.name || albumTitle.textContent;
        const artists = (album.artists || []).map((entry) => plainArtist(entry?.name)).filter(Boolean);
        if (!inline && artists.length) artist.textContent = artists.join(', ');
        if (album.image) {
          request.albumArt = album.image;
          paintCover(album.image);
        }
        const children = (await this._albumSleeveTracks(ma, album.uri)).filter((track) => track?.can_play && track.title);
        if (!isCurrent()) return;
        for (const track of children) {
          const row = document.createElement('li');
          row.textContent = track.title;
          if (track.media_content_id === song.uri ||
              [src.title, `${src.artist} - ${src.title}`].includes(track.title)) row.setAttribute('aria-current', 'true');
          tracks.append(row);
        }
        tracks.hidden = !children.length;
        status.textContent = children.length ? '' : 'No tracks were returned for this album.';
      } catch (err) {
        if (isCurrent()) status.textContent = 'Couldn’t load the album tracks.';
      }
    }

    // The album's tracks through media_player/browse_media (cached for the last album).
    _albumSleeveTracks(player, uri) {
      const key = JSON.stringify([player, uri]);
      if (this._sleeveTrackCache?.key === key) return this._sleeveTrackCache.promise;
      const payload = { type: 'media_player/browse_media', entity_id: player,
        media_content_id: uri, media_content_type: 'album' };
      const promise = this._homeBrowseRequest(payload).then((result) =>
        Array.isArray(result?.children) ? result.children : []
      ).catch((err) => {
        if (this._sleeveTrackCache?.promise === promise) this._sleeveTrackCache = null;
        throw err;
      });
      this._sleeveTrackCache = { key, promise };
      return promise;
    }

    // Opens an album or playlist preview (its tracks) from the home screen.
    _openHomePreview(item, trigger) {
      if (!this._canPreviewHomeItem(item)) return;
      const parent = this._homeBrowse;
      if (parent) parent.scrollTop = this._els.home.querySelector('.hmbrowse').scrollTop;
      const view = { item, title: item.name, trigger, parent, items: [] };
      this._showHomeBrowse(view);
      this._loadHomePreview(view);
    }

    // Loads the tracks for an album or playlist preview.
    async _loadHomePreview(view) {
      if (this._homeBrowse !== view || view.loading) return;
      view.loading = true;
      view.error = '';
      this._drawHomeBrowse();
      try {
        const target = this._homeTarget();
        if (!target) throw new Error('No Music Assistant player');
        const result = await this._homeBrowseRequest({
          type: 'media_player/browse_media', entity_id: target,
          media_content_id: view.item.uri, media_content_type: view.item.kind,
        });
        if (!Array.isArray(result?.children)) throw new Error('Track listing unavailable');
        view.items = result.children.filter((child) => child?.can_play && child.media_content_id)
          .map((child) => ({ kind: 'track', name: child.title || 'Untitled', uri: child.media_content_id, image: child.thumbnail }));
      } catch (e) {
        view.error = 'Track preview is unavailable for this item.';
      } finally {
        view.loading = false;
        if (this._homeBrowse === view) this._drawHomeBrowse();
      }
    }

    // Draws the browse pane: shelf grid, search, sort, preview tracks, Play all, queue buttons, errors.
    _drawHomeBrowse() {
      const view = this._homeBrowse;
      if (!view) return;
      const pane = this._els.home.querySelector('.hmbrowse');
      const grid = pane.querySelector('.hmbgrid');
      const playAll = pane.querySelector('.hmbplayall');
      const actions = pane.querySelector('.hmbactions');
      const layout = pane.querySelector('.hmb-layout');
      layout.hidden = !view.phoneShelf || !!view.item || !!view.cats; // v11.71: no List in Browse all
      const showList = !layout.hidden && !!view.list;
      layout.textContent = showList ? 'Grid' : 'List';
      layout.setAttribute('aria-label', showList ? 'Switch to grid view' : 'Switch to list view');
      grid.classList.toggle('shelf-list', showList);
      const canQueue = this._canPreviewHomeItem(view.item);
      for (const button of actions.querySelectorAll('[data-enqueue]')) {
        button.hidden = !canQueue;
        button.disabled = !!view.queuing;
        button.onclick = canQueue ? () => this._queueHomePreview(view, button.dataset.enqueue) : null;
      }
      pane.querySelector('.hmbqueue-status').textContent = canQueue ? view.queueStatus || '' : '';
      const more = pane.querySelector('.hmbmore');
      const focusedLoad = this.shadowRoot.activeElement === more;
      playAll.hidden = !view.item;
      if (view.item) {
        playAll.dataset.playItem = view.item.name;
        playAll.onclick = () => this._homePlay(playAll, view.item);
      }
      grid.classList.toggle('tracks', !!view.item);
      // v11.71: Browse all draws its tiles instead of the grid
      const cats = pane.querySelector('.hmcats');
      cats.hidden = !view.cats;
      grid.hidden = !!view.cats;
      if (view.cats) {
        this._drawBrowseAll(cats);
        pane.querySelector('.hmbstatus').textContent = '';
        more.hidden = true;
        return;
      }
      // v11.72: phone search results: rows of covers per kind, as on Spotify's genre pages
      if (view.search && !view.flat) { // v11.75: computers too
        cats.hidden = false;
        grid.hidden = true;
        this._drawBrowseSections(cats, view);
        pane.querySelector('.hmbstatus').textContent = view.error || (view.loading ? 'Loading…' : view.items.length ? '' : 'Nothing found.');
        more.hidden = true;
        this._updateHomePlayLabels();
        return;
      }
      const items = view.item || view.recents || view.search ? view.items : this._pinnedHomeItems(view.items, view.kind, !view.featured && !view.query && !!view.offset);
      const pins = this._homePins().map((item) => item.uri).join('|');
      if (grid._view !== view || grid._length !== items.length || grid._pins !== pins || !items.length) {
        const appendFrom = grid._view === view && grid._pins === pins && grid._length < items.length
          && grid._items.every((item, index) => item === items[index]) ? grid._length : 0;
        if (!appendFrom) grid.replaceChildren();
        grid._view = view;
        grid._length = items.length;
        grid._items = items.slice();
        grid._pins = pins;
        items.slice(appendFrom).forEach((item, index) => {
          const row = document.createElement('article');
          const play = this._homePlayButton(item, true);
          play.addEventListener('click', () => this._homePlay(play, item));
          if (view.item) {
            const number = document.createElement('span');
            number.textContent = String(appendFrom + index + 1);
            row.appendChild(number);
          } else {
            const cover = document.createElement('button');
            cover.type = 'button';
            cover.className = 'hmbcover';
            cover.classList.toggle('hm-artist-cover', item.kind === 'artist');
            cover.dataset.uri = item.uri;
            const preview = this._canPreviewHomeItem(item);
            if (preview) {
              cover.setAttribute('aria-label', 'Open ' + item.name);
              cover.addEventListener('click', () => this._openHomePreview(item, cover));
            } else {
              cover.dataset.playItem = item.name;
              cover.addEventListener('click', () => this._homePlay(cover, item));
            }
            this._paintHomeArtwork(cover, item.image, item.name, this._homeCoverProvider(item));
            const art = document.createElement('div');
            art.className = 'hmbcover-wrap';
            art.append(cover, play);
            row.appendChild(art);
          }
          const name = document.createElement('b');
          name.textContent = item.name;
          row.appendChild(name);
          if (item.sub) {
            const sub = document.createElement('small');
            sub.textContent = item.sub;
            row.appendChild(sub);
          }
          if (view.item) row.appendChild(play);
          const canPin = item.uri && HOME_PIN_KINDS.includes(item.kind);
          if (!view.item || canPin) {
            const info = document.createElement('div');
            info.className = canPin ? 'hm-pin-info' : 'hmb-shelf-info';
            const text = document.createElement('div');
            name.before(info);
            text.append(name);
            const subtitle = row.querySelector(':scope > small');
            if (subtitle) text.append(subtitle);
            info.appendChild(text);
            if (canPin) {
              row.classList.add('can-pin');
              info.appendChild(this._homePinButton(item));
            }
          }
          if (item.kind === 'track') this._markTrackCandidate(row, {
            ...item, album: view.item?.kind === 'album' ? view.item.name : '',
          });
          grid.appendChild(row);
        });
      }
      const status = pane.querySelector('.hmbstatus');
      status.textContent = view.error || (view.loading ? 'Loading…' : items.length
        ? view.item ? `${items.length} tracks` : view.search ? `${items.length} results` : `${items.length} loaded`
        : view.item ? 'No playable tracks found.' : 'No matching items.');
      more.hidden = view.item ? !view.error : !view.more;
      more.disabled = !!view.loading;
      more.textContent = view.error ? 'Retry' : 'Load more';
      if (focusedLoad && more.hidden) (grid.querySelector('button') || pane.querySelector('.hmbback')).focus({ preventScroll: true });
      this._updateHomePlayLabels();
    }

    // Marks the song playing now in every open list (preview, sleeve).
    _syncCurrentTrackMarkers(src) {
      const attrs = src?.entity && this._hass?.states[src.entity]?.attributes;
      const current = src?.playing && src.hasTrack
        ? { name: src.title, artist: src.artist, album: src.album, uri: attrs?.media_content_id } : null;
      const key = JSON.stringify(current);
      if (this._currentTrackMarkerKey === key) return;
      this._currentTrackMarkerKey = key;
      this._currentTrackMarker = current;
      for (const surface of [this._els.home, this._els.qlist]) {
        for (const row of surface.querySelectorAll('[data-track-marker]')) this._markTrackCandidate(row, row._trackMarker);
      }
    }

    // Remembers a row's song and marks it if it is the one playing.
    _markTrackCandidate(row, item) {
      row._trackMarker = item;
      row.dataset.trackMarker = '';
      const current = this._currentTrackMarker;
      const normal = (value) => String(value || '').normalize('NFKC').trim().toLowerCase();
      const name = normal(item.name), title = normal(current?.name), artist = normal(current?.artist);
      const matchingUri = item.uri && item.uri === current?.uri;
      const matchingAlbum = item.album && normal(item.album) === normal(current?.album);
      const matchingArtist = artist && normal(item.artist || item.sub) === artist;
      const prefixedTitle = artist && name === `${artist} - ${title}`;
      if (current && (matchingUri || (title && (prefixedTitle || (name === title && (matchingArtist || matchingAlbum)))))) {
        row.setAttribute('aria-current', 'true');
      } else {
        row.removeAttribute('aria-current');
      }
    }

    // A key for a home item (kind, uri, name, artist) to match a tile to what started playing.
    _homeItemKey(item) {
      return item && JSON.stringify([item.kind, item.uri || '', item.name, item.artist || '']);
    }

    // Shows a home tile as busy while its music starts.
    _markHomePlaybackTile(pending, tile) {
      pending.tile = tile;
      tile.classList.add('busy');
      tile.setAttribute('aria-busy', 'true');
    }

    // Takes the busy look off a home tile.
    _clearHomePlaybackTile(tile) {
      tile.classList.remove('busy');
      tile.removeAttribute('aria-busy');
    }

    // Forgets any play / pause, Jump back in or home tile still waiting to start.
    _cancelPlaybackRequest() {
      this._finishTransport();
      this._playRequest = this._resumeAt = null;
      if (this._homePlayback) this._finishHomePlayback();
    }

    // Starts a home tile on the speaker and waits (with a timeout) until that speaker plays it.
    _startHomePlayback(tile, target, name, item = this._homeItems?.[+tile.dataset.i]) {
      this._finishTransport();
      const state = this._hass.states[target];
      const src = this._src();
      const linked = src?.key === 'entity' && src.entity !== target && maTwin(this._hass, src.entity) === target
        ? this._hass.states[src.entity] : null;
      const pending = {
        target, tile, itemKey: this._homeItemKey(item), track: this._homePlaybackTrack(state), wasPlaying: state?.state === 'playing',
        linkedBefore: linked && { playing: linked.state === 'playing', track: this._homePlaybackTrack(linked) },
      };
      this._resumeAt = null;
      this._playRequest = pending.request = {};
      this._homePlayback = pending;
      this._markHomePlaybackTile(pending, tile);
      const status = this._els.home.querySelector('.hmstatus');
      status.classList.add('pending');
      status.textContent = 'Starting playback… ' + name;
      pending.timer = setTimeout(() => {
        if (this._homePlayback !== pending) return;
        this._playRequest = this._resumeAt = null;
        this._finishHomePlayback('Your player hasn’t confirmed playback yet.');
      }, 15000);
      return pending;
    }

    // Ends a waiting home tile start (and shows a message if it failed).
    _finishHomePlayback(message = '') {
      const pending = this._homePlayback;
      if (pending) {
        clearTimeout(pending.timer);
        this._clearHomePlaybackTile(pending.tile);
        this._homePlayback = null;
      }
      const status = this._els.home.querySelector('.hmstatus');
      status.classList.remove('pending');
      status.textContent = message;
    }

    // Adds a previewed album or playlist to the speaker's queue (play next or add to the end).
    async _queueHomePreview(view, enqueue) {
      if (this._homeBrowse !== view || view.queuing) return;
      const entity = this._homeTarget();
      if (!entity) { this._setView('connect'); return; }
      view.queuing = true;
      view.queueStatus = 'Updating queue…';
      this._drawHomeBrowse();
      try {
        await this._hass.callService('music_assistant', 'play_media', {
          entity_id: entity, media_id: view.item.uri, media_type: view.item.kind, enqueue,
        });
        this._maq = null;
        view.queueStatus = enqueue === 'next' ? 'Queued to play next.' : 'Added to queue.';
      } catch (err) {
        view.queueStatus = 'Couldn’t update the queue. Try again.';
        console.warn('[cassette-3d-card] home: queue update failed', err);
      } finally {
        view.queuing = false;
        if (this._homeBrowse === view) this._drawHomeBrowse();
      }
    }

    // v11.101: After a page refresh this browser's player starts "off", and the first song sent to it stops at once
    // (Browser Mod: playing, then idle about 20 ms later); asking a second time plays it. So when the speaker was off,
    // send the same request once more if it sits idle on that song for 1.5 s. v11.102: watched from the click (every
    // 0.5 s for up to 20 s), not from when Music Assistant answers: its answer can come much later than the failure.
    _retryStalledStart(tg, request, again, uri) {
      const t0 = Date.now(), before = this._hass?.states[tg]?.attributes?.media_content_id || '';
      let idleSince = 0;
      const check = () => {
        if (this._playRequest !== request || !this._hass || Date.now() - t0 > 20000) return;
        const st = this._hass.states[tg], state = st?.state;
        if (state === 'playing' || state === 'paused' || state === 'buffering') return;
        // v11.103: a playlist / album / artist tile loads its first song, so any new song counts, not just the tile's uri
        const cid = st?.attributes?.media_content_id || '';
        const onSong = !!cid && (cid === uri || cid !== before);
        if (state === 'idle' && onSong) {
          if (!idleSince) idleSince = Date.now();
          else if (Date.now() - idleSince >= 1500) {
            console.info('[cassette-3d-card] the first start stalled (player was off); asking once more');
            Promise.resolve().then(again).then(() => setTimeout(() => this._syncPlayer(), 600), (e) => console.warn('[cassette-3d-card] retry failed', e));
            return;
          }
        } else idleSince = 0;
        setTimeout(check, 500);
      };
      setTimeout(check, 500);
    }

    // v11.104: Safari lets a page start sound only from a click, and only on an audio element that was started from a
    // click before. After a page refresh Browser Mod's player has not been, and Music Assistant's song reaches it too late
    // after the first click (the player is switched on first), so Safari blocks it (paused / idle at once). Starting
    // Browser Mod's empty player during the click (nothing loaded, so nothing plays) lets Safari trust it from then on.
    // Elements that already hold a song are left alone (it would restart). Other browsers do not need it.
    _blessBrowserAudio() {
      const bm = window.browser_mod;
      for (const el of [bm?._audio_player, bm?._video_player]) {
        if (!el || el._c3dBlessed) continue;
        const loaded = !!el.src && el.src !== window.location.href;
        if (loaded) continue;
        el._c3dBlessed = true;
        try { const r = el.play(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed: nothing to do */ }
      }
    }

    _homePlay(el, it = (this._homeItems || [])[+el.dataset.i]) {
      this._blessBrowserAudio(); // v11.104: during the click
      const tg = this._homeTarget();
      if (!it || this._homePlayback) return;
      if (it.kind === 'resume') { this._resumeLast(el); return; }
      if (!tg) { this._setView('connect'); return; }
      const data = it.uri ? { media_id: it.uri, media_type: it.kind, enqueue: it.kind === 'track' ? 'play' : 'replace' } : { media_id: it.name, media_type: 'track', enqueue: 'play' };
      if (!it.uri && it.artist) data.artist = it.artist;
      const cold = this._hass.states[tg]?.state === 'off'; // v11.101: see _retryStalledStart
      const pending = this._startHomePlayback(el, tg, it.name, it);
      try { localStorage.setItem(HOME_KEY, tg); } catch (e) { /* blocked */ }
      this._noteHomePlayed(it); // v11.66: for the Recents shelf
      const send = () => this._hass.callService('music_assistant', 'play_media', { ...data, entity_id: tg });
      if (cold) this._retryStalledStart(tg, pending.request, send, it.uri); // v11.102: watched from the click
      Promise.resolve().then(send)
        .then(() => {
          if (this._playRequest !== pending.request) return;
          // follow it while it plays, unless Connect / entity already points at this speaker (its Music Assistant copy)
          const S = this._hass.states, mine = [this._picked, this._config.entity].some((c) => c && S[c] && maTwin(this._hass, c) === tg);
          if (!mine) this._followStarted(tg); // v11.23: not saved, so the card goes back to its usual choice afterwards
          setTimeout(() => this._syncPlayer(), 600);
        }, (err) => {
          if (this._homePlayback === pending) this._finishHomePlayback('Couldn’t start playback. Try again.');
          console.warn('[cassette-3d-card] home: play failed', err);
        });
    }

    // ---------- v11.7: the page under the phone player (Spotify style: scroll up for more) ----------

    // v11.58: the desktop player page (Default theme, player view, artist_bio on): it scrolls to About the artist.
    // Arguments are _arrange's fresh values; without them the host attributes are used.
    _dpageOk(art = this.hasAttribute('art-theme'), phone = this.hasAttribute('phone'), land = this.hasAttribute('land')) {
      return !phone && !land && art && this._view === 'cassette' && !this.hasAttribute('home') && this._config.artist_bio !== false;
    }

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

    // v11.52: fills the scrolled header's mini player from the player: title • artist, the source line, the like
    // button (a copy of .np .lk) and play / pause (from the big button's state). The progress line is _paintProgress's.
    _paintMini(src) {
      const E = this._els;
      if (!E || !E.tmini || !this.hasAttribute('topmini')) return;
      if (src === undefined) src = this._src();
      const has = !!src?.hasTrack, ti = has ? src.title || '' : '', ar = has ? src.artist || '' : '';
      if (E.tmTi.textContent !== ti) E.tmTi.textContent = ti;
      // v11.106: artists joined with ", " like Spotify ("A/B", "A; B" and "A & B" lists from the player)
      const arList = ar.split(/\s*(?:\/|;|\s&\s)\s*/).filter(Boolean).join(', ');
      if (E.tmAr.textContent !== arList) E.tmAr.textContent = arList;
      E.tmAr.hidden = !ar;
      const where = E.npxT.textContent;
      if (E.tmSrc.textContent !== where) E.tmSrc.textContent = where;
      E.tmL2.hidden = !where;
      E.tmLk.hidden = E.lk.hidden;
      if (E.tmLk.dataset.ic !== (E.lk.dataset.ic || '')) { E.tmLk.dataset.ic = E.lk.dataset.ic || ''; E.tmLk.innerHTML = E.lk.innerHTML; }
      E.tmLk.setAttribute('aria-label', E.lk.getAttribute('aria-label') || 'Save to your favourites');
      const on = E.play.classList.contains('on');
      E.tmPp.classList.toggle('on', on);
      E.tmPp.setAttribute('aria-label', on ? 'Pause' : 'Play');
    }

    // v11.51: the scrolled top bar takes the page's colour just under it (the page fades from the cover's colour to
    // #121212, v11.50), so it matches whether the page shows the colour or the black part; sets --c3d-bar-bg.
    _paintBarColour() {
      const E = this._els, C = this._bgRgb;
      if (!E || !C || !this.hasAttribute('spx')) return;
      const h = E.card.clientHeight || 1, u = Number(this.style.getPropertyValue('--u')) || 1;
      const y = (this._pgOk() ? E.pg.scrollTop : 0) + (E.top.offsetHeight || 0) * 0.6;
      const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t))));
      const rgb = y <= h ? mix(C[0], C[1], y / h) : mix(C[1], [18, 18, 18], (y - h) / (200 * u));
      const css = `rgb(${rgb.join(',')})`;
      if (this.style.getPropertyValue('--c3d-bar-bg') !== css) this.style.setProperty('--c3d-bar-bg', css);
    }

    // While the page scrolls: moves the cassette with it, darkens the top bar, fills the cards once they show.
    _onPgScroll() {
      const y = this._pgOk() ? this._els.pg.scrollTop : 0;
      this._paintBarColour(); // v11.51
      // v11.52: once the controls have scrolled under the top bar, it turns into a mini player (Spotify)
      const E0 = this._els, mini = this.hasAttribute('spx') && this._pgOk() && y > 8 &&
        E0.npxC.parentNode.getBoundingClientRect().bottom <= E0.top.getBoundingClientRect().bottom;
      if (mini !== this.hasAttribute('topmini')) {
        this.toggleAttribute('topmini', mini);
        E0.tmini.setAttribute('aria-hidden', String(!mini));
        E0.tmini.inert = !mini;
        if (mini) { this._paintMini(); this._paintProgress(); }
      }
      const down = y > 8;
      if (down !== this.hasAttribute('pgdown')) {
        this.toggleAttribute('pgdown', down);
        this._paintArtistBio(this._src());
        if (down) { this._pgLyrIdx = -2; this._lyricTick(); }
      }
      this._arrange();
    }

    // Fills the "Next in queue" and "Playing on" cards (phone player view; Music Assistant's queue is fetched at
    // most once a minute, as for the queue sheet).
    _paintPg(src) {
      const E = this._els;
      if (src === undefined) src = this._src();
      this._paintArtistBio(src);
      this._paintPhoneAlbumSleeve(src);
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

    // Phone page: shows a short Wikipedia biography of the artist once the page is scrolled up (artist_bio).
    _paintArtistBio(src) {
      const sheet = this._els.pg.querySelector('.pgartist');
      const artist = this._config.artist_bio !== false && ((this._pgOk() && this.hasAttribute('pgdown')) || this.hasAttribute('dpage')) && src?.hasTrack
        ? String(src.artist || '').trim() : '';
      if (artist === this._pgArtist) return;
      this._pgArtist = artist;
      sheet.hidden = true;
      if (!artist || artist.length > 150 || artist.includes('|')) return;

      this._lookupArtistBio(artist).then((data) => {
        if (!data || !this.isConnected || this._pgArtist !== artist || !(this._pgOk() || this.hasAttribute('dpage'))) return;
        this._fillArtistBio(sheet, artist, data);
        sheet.hidden = false;
      });
    }

    // Asks Wikipedia for the artist's first sentences and picture; only music pages count (cached per artist).
    _lookupArtistBio(artist) {
      let lookup = ARTIST_BIO_CACHE.get(artist);
      if (!lookup) {
        const params = new URLSearchParams({
          action: 'query', origin: '*', format: 'json', formatversion: '2',
          titles: artist, redirects: '1', prop: 'extracts|pageimages|pageprops|info',
          exintro: '1', explaintext: '1', exsentences: '3', piprop: 'thumbnail|name',
          pithumbsize: '640', pilicense: 'free', ppprop: 'disambiguation', inprop: 'url',
        });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7500);
        lookup = fetch('https://en.wikipedia.org/w/api.php?' + params, {
          signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
        }).then((response) => response.ok ? response.json() : null).then((data) => {
          const page = data?.query?.pages?.[0];
          if (!page?.extract || page.missing || page.pageprops?.disambiguation !== undefined) return null;
          const bio = page.extract.trim();
          // Exact titles can also belong to places or other people. Require a music-related lead.
          if (!/\b(singer|songwriter|musician|composer|rapper|band|vocalist|pianist|guitarist|record producer|musical group|saxophonist|music duo|DJ|orchestra|recording artist)\b/i.test(bio)) return null;
          return { bio, url: page.fullurl, image: page.thumbnail?.source, file: page.pageimage };
        }).catch(() => {
          if (ARTIST_BIO_CACHE.get(artist) === lookup) ARTIST_BIO_CACHE.delete(artist);
          return null;
        }).finally(() => clearTimeout(timer));
        ARTIST_BIO_CACHE.set(artist, lookup);
        if (ARTIST_BIO_CACHE.size > ARTIST_BIO_LIMIT) ARTIST_BIO_CACHE.delete(ARTIST_BIO_CACHE.keys().next().value);
      }

      return lookup;
    }

    // Puts the biography, its picture and the Wikipedia link into a bio panel.
    _fillArtistBio(sheet, artist, data) {
      sheet.querySelector('.pgartist-name').textContent = artist;
      sheet.querySelector('.pgartist-bio').textContent = data.bio;
      const source = sheet.querySelector('.pgartist-source');
      source.href = data.url;
      source.hidden = false;
      const cover = sheet.querySelector('.pgartist-cover');
      const image = cover.querySelector('img');
      cover.hidden = !data.image || !data.file;
      if (cover.hidden) image.removeAttribute('src');
      else {
        cover.href = 'https://en.wikipedia.org/wiki/File:' + encodeURIComponent(data.file);
        image.src = data.image;
      }
    }

    // Desktop: the artist info button opens and closes the biography panel.
    _bindDesktopArtistBio() {
      const E = this._els;
      const button = E.ctl.querySelector('.artist-info-toggle');
      const panel = this.shadowRoot.querySelector('.artist-info-panel');
      panel.id = this._coverId + '-artist';
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.hasAttribute('artist-info')) this._closeDesktopArtistBio(true);
        else {
          this.setAttribute('artist-info', '');
          panel.hidden = false;
          button.setAttribute('aria-expanded', 'true');
          this._paintDesktopArtistBio(this._src());
          if (!panel.hidden) panel.querySelector('.artist-info-close').focus({ preventScroll: true });
        }
      });
      panel.querySelector('.artist-info-close').addEventListener('click', () => this._closeDesktopArtistBio(true));
      E.card.addEventListener('pointerdown', (e) => {
        const path = e.composedPath();
        if (this.hasAttribute('artist-info') && !path.includes(panel) && !path.includes(button)) this._closeDesktopArtistBio();
      });
    }

    // Closes the desktop biography panel (and gives focus back to its button).
    _closeDesktopArtistBio(restoreFocus = false) {
      if (!this.hasAttribute('artist-info')) return;
      this.removeAttribute('artist-info');
      this._desktopArtist = null;
      const button = this._els.ctl.querySelector('.artist-info-toggle');
      this.shadowRoot.querySelector('.artist-info-panel').hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (restoreFocus && !button.hidden) button.focus({ preventScroll: true });
      this._armHide();
    }

    // Desktop: shows the artist info button when there is an artist to look up, and keeps the panel on the right artist.
    _paintDesktopArtistBio(src) {
      const button = this._els.ctl.querySelector('.artist-info-toggle');
      const desktop = !this.hasAttribute('phone') && !this.hasAttribute('land');
      const artist = desktop && this._config.artist_bio !== false && src?.hasTrack
        ? String(src.artist || '').trim() : '';
      button.hidden = this.hasAttribute('dpage') || !artist || artist.length > 150 || artist.includes('|'); // v11.58: the page shows it instead
      if (button.hidden) { this._closeDesktopArtistBio(); return; }
      if (!this.hasAttribute('artist-info') || artist === this._desktopArtist) return;

      this._desktopArtist = artist;
      const panel = this.shadowRoot.querySelector('.artist-info-panel');
      panel.querySelector('.pgartist-name').textContent = artist;
      panel.querySelector('.pgartist-bio').textContent = 'Loading biography…';
      panel.querySelector('.pgartist-cover').hidden = true;
      panel.querySelector('.pgartist-source').hidden = true;
      this._lookupArtistBio(artist).then((data) => {
        if (!this.isConnected || this._desktopArtist !== artist || !this.hasAttribute('artist-info')) return;
        if (data) this._fillArtistBio(panel, artist, data);
        else panel.querySelector('.pgartist-bio').textContent = 'No biography found for this artist.';
      });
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

    // Lyrics card: sung lines white, the current one bright, the next ones dark; one sung line stays above the current one (Spotify), both whole.
    _tickPgLyr(i) {
      if (i === this._pgLyrIdx || !this._lyr || this._lyr.status !== 'synced') return;
      this._pgLyrIdx = i;
      const lines = this._els.pgll.children;
      [...lines].forEach((el, k) => { el.classList.toggle('cur', k === i); el.classList.toggle('past', k < i); });
      // v11.105: the line before the current one sits flush at the top of the box, so no line is ever cut in half
      // (offsetTop is measured from .pglb, which is position: relative).
      const el = lines[Math.max(0, i - 1)], box = this._els.pglb;
      if (!el) return;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      box.scrollTo({ top: i > 0 ? el.offsetTop : 0, behavior: smooth ? 'smooth' : 'auto' });
    }

    // ---------- v11.16: Turntable theme (all layouts) ----------

    // The turntable's finish on this browser: the one picked in the ⋯ menu, else the card's turntable_finish option.
    _tnFinish() {
      let t = this._tnFinishChoice;
      if (t) return t;
      try { t = localStorage.getItem(TN_FINISH_KEY); } catch (e) { /* private mode */ }
      return [t, this._config.turntable_finish].find((finish) => TN_FINISHES.includes(finish)) || 'black';
    }

    // The turntable finish after the current one (black → silver → oak).
    _nextTnFinish() {
      return TN_FINISHES[(TN_FINISHES.indexOf(this._tnFinish()) + 1) % TN_FINISHES.length];
    }

    // Sets the turntable finish for this browser and redraws.
    _setFinish(name) {
      try { localStorage.setItem(TN_FINISH_KEY, name); } catch (e) { this._tnFinishChoice = name; }
      this._paintTn();
    }

    // The record speed picked on the deck: '33' or '45' (only how fast it looks; the music is unchanged).
    _tnRpm() {
      try { return localStorage.getItem(TN_RPM_KEY) === '45' ? '45' : '33'; } catch (e) { return '33'; }
    }

    // True when the user asks for less motion: the record does not turn and the arm jumps.
    _tnStill() { return this._motion.matches; }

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
      const finish = this._tnFinish();
      E.tn.classList.toggle('silver', finish === 'silver');
      E.tn.classList.toggle('oak', finish === 'oak');
      const has = !!(src && src.hasTrack), L0 = this._canResumeLast(src) ? this._lastSong() : null;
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
      const pause = this._canPause(src);
      E.tnSs.classList.toggle('on', pause);
      E.tnSs.setAttribute('aria-label', pause ? 'Stop (pause)' : L0 ? 'Start: jump back in' : 'Start');
      E.tnSs.disabled = !src && !L0;
      E.tnPlat.classList.toggle('on', playing);
      E.tnPw.classList.toggle('on', has);
      const rpm = this._tnRpm();
      S.rpm = rpm;
      E.tnSp.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.rpm === rpm)));
      E.tnLs.textContent = 'SIDE A · ' + (rpm === '45' ? '45' : '33⅓');
      this._paintTnVolume(src);
      const P = this._posNow();
      E.tnGrab.setAttribute('aria-valuemax', P && P.dur > 0 ? Math.round(P.dur) : 0);
      E.tnGrab.setAttribute('aria-valuenow', P ? Math.round(P.pos) : 0);
      this._tnRun();
    }

    // The turntable's VOL fader position and whether it can be used.
    _paintTnVolume(src) {
      const S = this._tnS, E = this._els;
      if (!S) return;
      const V = this._volInfo(src);
      const v = this._volDrag != null ? this._volDrag : S.vol && performance.now() - S.vol.at < 1500 ? S.vol.v : V.level || 0;
      E.tnFd.classList.toggle('off', !V.can);
      E.tnFd.style.setProperty('--v', v.toFixed(3));
      E.tnFd.setAttribute('aria-valuenow', Math.round(v * 100));
      E.tnFd.setAttribute('aria-disabled', String(!V.can));
    }

    // Starts the animation loop (once) while the turntable shows and the card is on screen.
    _tnRun() {
      if (this._tnRaf || !this.hasAttribute('tn') || !this._sceneVisible() || this._els.tn.classList.contains('off')) return;
      if (this._tnS) {
        this._tnS.last = this._tnS.nextDraw = 0;
        this._tnS.mobile = COARSE();
      }
      this._tnFn = this._tnFn || ((ts) => this._tnTick(ts));
      this._tnRaf = requestAnimationFrame(this._tnFn);
    }

    // One animation frame: the record speeds up / coasts down (33⅓ or 45 RPM), the arm follows the song from the
    // outer groove to the inner one (lifted while paused or moving), and a new song swaps the record. Stops when idle.
    _tnTick(ts) {
      this._tnRaf = 0;
      const S = this._tnS, E = this._els;
      if (!S || !this.hasAttribute('tn') || !this._sceneVisible() || E.tn.classList.contains('off')) return;
      // Keep arm dragging and record swaps at display rate. Pace steady rotation by elapsed time.
      if (S.mobile && S.drag == null && !S.swap && !this._tnStill()) {
        if (ts + 1 < S.nextDraw) { this._tnRaf = requestAnimationFrame(this._tnFn); return; }
        S.nextDraw = nextMobileDraw(ts, S.nextDraw);
      } else S.nextDraw = 0;
      const dt = S.last ? Math.min(0.05, (ts - S.last) / 1000) : 0;
      S.last = ts;
      const still = this._tnStill(), has = !!this._pos, playing = !!(this._pos && this._pos.playing);
      const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
      let aT = TN.rest, liftT = 0, spinT = playing && !still ? (S.rpm === '45' ? 270 : 200) : 0, dx = 0;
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
      if (Math.abs(S.lift - liftT) < 0.0001) S.lift = liftT;
      const spin = S.spin.toFixed(2), a = S.a.toFixed(2);
      E.tnPlat.style.transform = `rotate(${spin}deg)`;
      E.tnRec.style.transform = `translateX(${dx.toFixed(2)}%) rotate(${spin}deg)`;
      if (S.dx !== dx) {
        S.dx = dx;
        E.tnRec.style.opacity = (1 - Math.min(1, Math.abs(dx) / 115) * 0.9).toFixed(3);
        E.tnSheen.style.opacity = (1 - Math.min(1, Math.abs(dx) / 30)).toFixed(3);
      }
      if (S.drawnAngle !== a || S.drawnLift !== S.lift) {
        S.drawnAngle = a; S.drawnLift = S.lift;
        E.tnArm.style.transform = `rotate(${a}deg) scale(${(1 + 0.035 * S.lift).toFixed(4)})`;
        const shadowX = ((0.004 + 0.012 * S.lift) * TN.W).toFixed(2);
        const shadowY = ((0.008 + 0.024 * S.lift) * TN.H).toFixed(2);
        E.tnArms.setAttribute('transform', `translate(${shadowX} ${shadowY}) rotate(${a} ${TN.px} ${TN.py})`);
      }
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
      on(E.tnPw, () => this._setView(this._view === 'connect' ? 'cassette' : 'connect'));
      E.tnSp.forEach((b) => on(b, () => { try { localStorage.setItem(TN_RPM_KEY, b.dataset.rpm); } catch (e) { /* private mode */ } this._paintTn(); }));
      // the volume fader (up = louder)
      const fd = E.tnFd;
      const level = (e) => { const r = fd.getBoundingClientRect(); return r.height ? Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)) : 0; };
      const setVol = (v, done, step) => {
        this._setVolume(v, done, step);
        const src = this._src(), V = this._volInfo(src);
        if (V.can) this._tnS.vol = { v: step ? Math.max(0, Math.min(1, V.level + step * 0.05)) : v, at: performance.now() };
        this._paintTnVolume(src);
      };
      const dragVolume = (e) => setVol(level(e), false);
      this._bindDrag(fd, dragVolume, dragVolume, (e) => {
        this._volDrag = null;
        if (e) setVol(level(e), true);
        else { this._tnS.vol = null; this._paintVolume(); this._paintTnVolume(this._src()); }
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
      let arm;
      this._bindDrag(g, (e) => {
        const P = this._posNow();
        if (!this._canSeek || !P || !(P.dur > 0) || !this._tnS) return false;
        arm = this._tnS;
        arm.drag = angle(e);
        E.tn.classList.add('drag');
        this._tnBubble(); this._tnRun();
      }, (ev) => {
        arm.drag = angle(ev); this._tnBubble(); this._tnRun();
      }, (ev) => {
        const f = tnFrac(ev ? angle(ev) : arm.drag);
        arm.drag = null;
        E.tn.classList.remove('drag'); E.tnBub.classList.remove('on');
        if (ev && arm === this._tnS) this._seekTo(f, true);
        arm = null;
        this._tnRun();
      });
      g.addEventListener('click', (e) => e.stopPropagation());
      g.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        this._seekTo(null, true, d);
      });
    }

    // The CD player's finish for this browser (menu choice, else cd_finish, else clear); next = the one after it.
    _cdFinish(next = false) {
      let saved = this._cdFinishChoice;
      try { saved = localStorage.getItem(CD_FINISH_KEY) || saved; } catch (e) { /* browser storage is optional */ }
      const finish = [saved, this._config.cd_finish].find((value) => CD_FINISHES.includes(value)) || 'clear';
      return next ? CD_FINISHES[(CD_FINISHES.indexOf(finish) + 1) % CD_FINISHES.length] : finish;
    }

    // Sets the CD player finish for this browser and redraws.
    _setCdFinish(finish) {
      try { localStorage.setItem(CD_FINISH_KEY, finish); } catch (e) { this._cdFinishChoice = finish; }
      this._paintCd(this._src());
    }

    // Wide desktop panels sit beside the CD. Narrow panels can overlap it.
    _cdSidePanel() {
      return (this._view === 'lyrics' || this._view === 'queue') &&
        !this.hasAttribute('narrow') && !this.hasAttribute('phone') && !this.hasAttribute('land');
    }

    // Whether the CD player's cover can be seen now (on screen, not under the home screen or a panel).
    _cdArtworkVisible() {
      return this._isVisibleOnScreen() && !this.hasAttribute('home') && !this._els.cd.classList.contains('off') &&
        (this._view === 'cassette' || this._cdSidePanel() ||
          ((this.hasAttribute('phone') || this.hasAttribute('land')) && (this._view === 'lyrics' || this._view === 'queue')));
    }

    // Places the CD player in the cassette's frame, keeping its shape.
    _placeCd(frame, width, height) {
      const { cd, cdBox, ctl, lyr } = this._els;
      const small = this.hasAttribute('phone') || this.hasAttribute('land');
      const above = small ? height : Math.max(height * .5,
        height - ctl.offsetHeight * .85 - (this._config.lyrics === false ? 0 : lyr.offsetHeight));
      const left = frame ? frame.x * width : 0;
      const top = frame ? frame.y * height : 0;
      const roomWidth = frame ? frame.w * width : width;
      const roomHeight = frame ? Math.min(frame.h * height, above - top) : above;
      const size = Math.max(0, Math.floor(Math.min(roomWidth * .86, roomHeight * .94 / CD_CASE_HEIGHT, 520)));
      const caseHeight = size * CD_CASE_HEIGHT;
      const y = Math.round(top + (roomHeight - caseHeight) / 2);
      cdBox.style.left = Math.round(left + (roomWidth - size) / 2) + 'px';
      cdBox.style.top = y + 'px';
      cdBox.style.width = size + 'px';
      const outOfFrame = size < 48 || y + caseHeight <= 0;
      cd.classList.toggle('off', outOfFrame);
      cd.inert = outOfFrame || !this.hasAttribute('view') || (this._view !== 'cassette' && !this._cdSidePanel()) ||
        this.hasAttribute('home') || this.hasAttribute('fs-lyrics-expanded');
    }

    // Brings the CD player up to date: finish, title, artist, playing, the cover shown at the start of each song, track number.
    _paintCd(src) {
      const { cd, cdTitle, cdArtist, cdArt } = this._els;
      const hasTrack = !!src?.hasTrack;
      const playing = hasTrack && !!src.playing;
      cd.classList.toggle('has-track', hasTrack);
      cd.classList.toggle('playing', playing);
      const finish = this._cdFinish();
      if (cd.dataset.finish !== finish) cd.dataset.finish = finish;
      const title = src?.hasTrack ? src.title || '' : '';
      const artist = src?.hasTrack ? src.artist || '' : '';
      const trackKey = this._coverKey(src);
      if (trackKey !== this._cdPlayingTrack) {
        this._cdPlayingTrack = trackKey;
        this._cdPresentedArt = null;
        clearTimeout(this._cdCoverTimer);
        cd.classList.remove('cover-preview', 'cover-on', 'track-start');
      }
      if (!playing) {
        if (cd.classList.contains('cover-on')) this._cdPresentedArt = null;
        clearTimeout(this._cdCoverTimer);
        cd.classList.remove('cover-on', 'cover-preview', 'track-start');
      }
      if (cdTitle.textContent !== title) cdTitle.textContent = title;
      if (cdArtist.textContent !== artist) cdArtist.textContent = artist;
      if (!this._cdArtworkVisible()) return;
      const last = hasTrack ? this._lastSong(true) : null;
      const sameTrack = last && last.t === title && (last.a || '') === artist &&
        (last.ent === src.entity || last.ent === maQueuePlayer(this._hass, src.entity));
      const art = hasTrack ? this._artFor(src) || (sameTrack && last.art) || '' : '';
      if (cdArt.dataset.src !== art) {
        cdArt.dataset.src = art;
        cdArt.hidden = true;
        if (art) cdArt.src = art;
        else cdArt.removeAttribute('src');
      }
      this._showCdCover();
      this._paintCdNumber(src);
    }

    // Metadata can arrive during buffering, and the image can finish after playback starts.
    // Give the loaded image its own full preview, once per track and artwork change.
    _showCdCover() {
      const { cd, cdArt } = this._els;
      if (!this._cdPlayingTrack || !cd.classList.contains('playing') || !this._cdArtworkVisible()) return;
      const art = cdArt.hidden ? '' : cdArt.dataset.src;
      if (art === this._cdPresentedArt || (!art && this._cdPresentedArt != null)) return;
      this._cdPresentedArt = art;
      clearTimeout(this._cdCoverTimer);
      cd.classList.add('cover-on', 'track-start');
      this._refreshCdReadout();
      this._cdCoverTimer = setTimeout(() => {
        cd.classList.remove('cover-on');
        this._refreshCdReadout();
        this._cdCoverTimer = setTimeout(() => cd.classList.remove('track-start'), 400);
      }, CD_COVER_HOLD_MS);
    }

    // The CD display's track number: from the player, else from Music Assistant (the album's track list); NO with no disc.
    _paintCdNumber(src) {
      this._cdBuffering = !!src?.hasTrack && this._hass?.states[src.entity]?.state === 'buffering';
      if (!src?.hasTrack) {
        this._cdTrackLookup = null;
        this._setCdReadout('NO', 'No disc');
        return;
      }
      const attrs = this._hass?.states[src.entity]?.attributes;
      const track = Number(attrs?.media_track_number ?? attrs?.track_number);
      if (Number.isSafeInteger(track) && track > 0) {
        this._cdTrackLookup = null;
        this._renderCdNumber(track);
        return;
      }
      const ma = src?.hasTrack ? maQueuePlayer(this._hass, src.entity) : null;
      const key = ma ? JSON.stringify([ma, src.title, src.artist, attrs?.media_content_id]) : null;
      if (key !== this._cdTrackLookup?.key) {
        this._cdTrackLookup = { key, attempts: 0, retryAt: 0 };
        this._renderCdNumber();
      }
      this._refreshCdReadout();
      const lookup = this._cdTrackLookup;
      if (!ma) return;
      if (lookup.attempts >= 3 || Date.now() < lookup.retryAt) return;
      lookup.attempts++;
      lookup.retryAt = Infinity;
      this._songInfo(ma, src).then(async (info) => {
        if (this._cdTrackLookup !== lookup) return;
        if (!info) {
          lookup.retryAt = Date.now() + 3000;
          return;
        }
        let number = Number(info.trackNumber);
        if ((!Number.isSafeInteger(number) || number < 1) && info.album?.uri && info.uri) {
          const tracks = await this._albumSleeveTracks(ma, info.album.uri);
          if (this._cdTrackLookup !== lookup) return;
          const index = tracks.findIndex((item) => item?.media_content_id === info.uri);
          if (index >= 0 && !tracks.slice(index + 1).some((item) => item?.media_content_id === info.uri)) {
            number = Number(tracks[index].track_number ?? tracks[index].media_track_number);
            if ((!Number.isSafeInteger(number) || number < 1) &&
                !(Number(info.album.total_discs ?? info.album.disc_count) > 1) &&
                tracks.every((item) => item?.can_play &&
                  (item.media_content_type === 'track' || /:\/\/track\//.test(item.media_content_id || '')) &&
                  !(Number(item.disc_number) > 1))) number = index + 1;
          }
        }
        if (Number.isSafeInteger(number) && number > 0) this._renderCdNumber(number);
      }).catch(() => {
        if (this._cdTrackLookup === lookup) lookup.retryAt = Date.now() + 3000;
      });
    }

    // Shows a track number 01-99 on the CD display, or -- when it is unknown.
    _renderCdNumber(number) {
      const valid = Number.isSafeInteger(number) && number >= 1 && number <= 99;
      this._setCdReadout(valid ? String(number).padStart(2, '0') : '--',
        valid ? `Album track ${number}` : 'Album track number unavailable');
    }

    // Sets what the CD display should show (text and its spoken name).
    _setCdReadout(text, name) {
      this._cdReadout = [text, name];
      this._refreshCdReadout();
    }

    // Shows the CD display's text, or ** (reading disc) while buffering or the cover shows.
    _refreshCdReadout() {
      if (this._cdVolumeTimer) return;
      const cd = this._els.cd;
      if (this._cdReadout?.[0] !== 'NO' &&
          (this._cdBuffering || (cd.classList.contains('playing') && cd.classList.contains('cover-on')))) {
        this._renderCdDisplay('**', 'Reading disc');
      } else if (this._cdReadout) this._renderCdDisplay(...this._cdReadout);
    }

    // Draws the CD display's digits as lit segments.
    _renderCdDisplay(text, name) {
      const display = this._els.cdNumber;
      if (display.dataset.number === text && display.getAttribute('aria-label') === name) return;
      display.dataset.number = text;
      display.setAttribute('aria-label', name);
      display.replaceChildren(...[...text].map((char) => {
        const digit = document.createElement('span');
        digit.className = 'cd-digit';
        digit.setAttribute('aria-hidden', 'true');
        for (const pixel of CD_DIGITS[char].replaceAll(' ', '')) {
          const dot = document.createElement('i');
          if (pixel === '1') dot.className = 'lit';
          digit.appendChild(dot);
        }
        return digit;
      }));
    }

    // Wires the CD player: tap the disc to show or hide the cover, swipe left for the next song, tap in full screen to show the controls.
    _bindCd() {
      const { card, cd, cdBox, cdArt, ctl } = this._els;
      cdArt.addEventListener('load', () => {
        if (!cdArt.complete || !cdArt.dataset.src) return;
        cdArt.hidden = !cdArt.naturalWidth;
        if (!cdArt.hidden) this._showCdCover();
      });
      cdArt.addEventListener('error', () => { cdArt.hidden = true; });
      const canToggleCover = () => cd.classList.contains('playing') && !cdArt.hidden;
      // The CD theme hides the canvas, so empty space needs its own tap target in full screen.
      let wakeTap, swipeStart, movedDisc;
      const discWindow = cdBox.querySelector('.cd-window');
      // v11.61: touch and mouse on the disc window: drag sideways = the disc (or the cover showing) follows and skips
      // (left: next, right: previous; clipped to the acrylic window); hold still CD_HOLD_MS = pause until released.
      const moving = [cdBox.querySelector('.cd-spindle'), cdArt];
      const slideTo = (dx) => moving.forEach((el) => { el.style.translate = dx ? `${Math.round(dx)}px 0` : ''; });
      discWindow.addEventListener('pointerdown', (event) => {
        if (!event.isPrimary || event.button !== 0 || cd.inert || this._cdSliding) return;
        swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), mode: null, mouse: event.pointerType === 'mouse' };
        this._cdHoldGesture = false;
        if (swipeStart.mouse) { try { discWindow.setPointerCapture(event.pointerId); } catch (err) { /* gone */ } }
        const g = swipeStart;
        clearTimeout(this._cdHoldTimer);
        this._cdHoldTimer = setTimeout(() => {
          if (swipeStart !== g || g.mode) return;
          g.mode = 'hold';
          this._cdHoldGesture = true;
          this._cdHoldStart();
          this._cdScrubStart(g.x, g.y);
        }, CD_HOLD_MS);
      });
      discWindow.addEventListener('pointermove', (event) => {
        const g = swipeStart;
        if (!g || event.pointerId !== g.id) return;
        if (g.mode === 'hold') { this._cdScrubMove(event.clientX, event.clientY); return; } // v11.62: turning while held
        const dx = event.clientX - g.x, dy = event.clientY - g.y;
        if (!g.mode) {
          if (Math.hypot(dx, dy) > 4) clearTimeout(this._cdHoldTimer); // v11.64: a hold must be still: any start of a move is a swipe
          if (!g.mouse && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.3) { clearTimeout(this._cdHoldTimer); swipeStart = null; return; } // a scroll (v11.63: diagonal drags still count)
          if (Math.abs(dx) < 6) return;
          g.mode = 'drag';
          clearTimeout(this._cdHoldTimer);
          discWindow.classList.add('cd-sliding', 'cd-dragging');
        }
        slideTo(dx);
        g.dx = dx; // v11.64: kept for a cancelled gesture
        g.vx = (event.clientX - (g.px ?? g.x)) / Math.max(1, event.timeStamp - (g.pt ?? event.timeStamp - 16)); // v11.63: speed of the last move
        g.px = event.clientX; g.pt = event.timeStamp;
      });
      const release = (event) => {
        const g = swipeStart;
        if (!g || event.pointerId !== g.id) return;
        swipeStart = null;
        clearTimeout(this._cdHoldTimer);
        movedDisc = !!g.mode;
        if (g.mode === 'hold') { this._cdScrubEnd(event.type === 'pointerup'); this._cdHoldEnd(); return; }
        if (g.mode !== 'drag') return;
        discWindow.classList.remove('cd-dragging');
        // v11.64: iOS may cancel a drag it decides is a scroll: the last distance still counts then
        const dx = event.type === 'pointercancel' ? g.dx || 0 : event.clientX - g.x, dir = dx < 0 ? -1 : 1, src = this._src();
        // v11.63: easier on a phone: a fifth of the window (about 40 px), or a short flick in the same direction
        const w = discWindow.getBoundingClientRect().width;
        const far = Math.abs(dx) >= Math.min(ART_SWIPE_PX, w * 0.2) || (Math.abs(dx) > 16 && ((Math.sign(g.vx || 0) === Math.sign(dx) && Math.abs(g.vx || 0) > 0.25) || Math.abs(dx) / Math.max(1, performance.now() - g.t) > 0.12));
        if (far && src && src.caps?.[dir < 0 ? 'next' : 'prev'] !== false) this._cdSlide(dir);
        else {
          slideTo(0);
          setTimeout(() => { if (!swipeStart && !this._cdSliding) discWindow.classList.remove('cd-sliding'); }, 300);
        }
      };
      discWindow.addEventListener('pointerup', release);
      discWindow.addEventListener('pointercancel', release);
      discWindow.addEventListener('contextmenu', (event) => { if (swipeStart || this._cdHeld) event.preventDefault(); }); // a long press is a hold, not a menu
      // v11.62: while held, a finger moving up or down turns the disc: the page must not scroll, and the phone player's
      // swipe-down (to the home screen) must not see it
      discWindow.addEventListener('touchmove', (event) => { if (this._cdHeld && event.cancelable) event.preventDefault(); }, { passive: false });
      discWindow.addEventListener('touchend', (event) => { if (this._cdHoldGesture) event.stopPropagation(); });
      const canWake = () => this.hasAttribute('cd-player') && this._fs && this._view === 'cassette' &&
        !this.hasAttribute('home') && !this.hasAttribute('lyf') && !ctl.classList.contains('show') &&
        this._ctlMode() !== 'off';
      card.addEventListener('pointerdown', (event) => {
        movedDisc = false;
        wakeTap = canWake() && event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
      }, true);
      card.addEventListener('pointercancel', () => { wakeTap = null; }, true);
      card.addEventListener('click', (event) => {
        const start = wakeTap;
        wakeTap = null;
        if (movedDisc && cdBox.contains(event.target)) {
          movedDisc = false;
          event.stopPropagation();
          return;
        }
        if (canToggleCover() && cdBox.contains(event.target)) return;
        if (!canWake() || !start || event.target.closest('button, a, input, [role="slider"]') ||
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 12) return;
        event.stopPropagation();
        this._showControls(event.pointerType === 'mouse' ? 'mouse' : 'touch');
      }, true);
      cd.addEventListener('click', (event) => {
        if (canToggleCover()) {
          event.stopPropagation();
          clearTimeout(this._cdCoverTimer);
          const showing = cd.classList.contains('cover-on') || cd.classList.contains('cover-preview');
          cd.classList.remove('cover-on');
          cd.classList.toggle('cover-preview', !showing);
          this._refreshCdReadout();
          return;
        }
        const mode = this._ctlMode();
        if (mode === 'tap' || (mode === 'auto' && event.pointerType !== 'mouse')) this._toggleControls();
      });
    }

    // v11.61: the CD player's swipe: the disc (or the cover) slides out that way inside the window, the song skips,
    // and a disc slides in from the other side. dir -1 = next (out to the left), 1 = previous.
    _cdSlide(dir) {
      const { cdBox, cdArt } = this._els, win = cdBox.querySelector('.cd-window');
      const moving = [cdBox.querySelector('.cd-spindle'), cdArt];
      this._control(dir < 0 ? 'next' : 'prev');
      const from = moving[0].style.translate || '0px 0px';
      moving.forEach((el) => { el.style.translate = ''; });
      if (this._motion.matches || !win.animate) { win.classList.remove('cd-sliding'); return; }
      this._cdSliding = true;
      win.classList.add('cd-sliding', 'cd-dragging');
      const run = (frames, opts) => moving.map((el) => el.animate(frames, opts));
      const out = run([{ translate: from }, { translate: `${dir * 115}% 0` }], { duration: 150, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }); // v11.64: quicker
      Promise.all(out.map((a) => a.finished)).then(() => {
        const back = run([{ translate: `${-dir * 115}% 0` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' });
        out.forEach((a) => a.cancel());
        return Promise.all(back.map((a) => a.finished));
      }).catch(() => {}).finally(() => {
        this._cdSliding = false;
        win.classList.remove('cd-sliding', 'cd-dragging');
      });
    }

    // v11.62: scrubbing starts with the hold: the disc's centre, the finger's angle around it and the song position.
    _cdScrubStart(x, y) {
      const r = this._els.cdBox.querySelector('.cd-spindle').getBoundingClientRect(), P = this._posNow();
      this._cdScrub = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, r: r.width / 2, last: Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)),
        turn: 0, base: P && P.dur > 0 ? P.pos : null, dur: P?.dur || 0, rot: parseFloat(this._els.cdBox.querySelector('.cd-spindle').style.rotate) || 0 };
    }

    // v11.62: the finger turned around the disc: clockwise forward, anticlockwise back (CD_SCRUB_TURN_S per turn); the
    // disc turns with it and the bubble shows where the song will be. Near the centre the angle is unsteady: ignored.
    _cdScrubMove(x, y) {
      const S = this._cdScrub;
      if (!S || S.base == null || !this._canSeek) return;
      if (Math.hypot(x - S.cx, y - S.cy) < S.r * 0.18) return;
      const a = Math.atan2(y - S.cy, x - S.cx);
      let d = a - S.last;
      if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      S.last = a;
      S.turn += d;
      S.to = Math.max(0, Math.min(S.dur, S.base + S.turn / (2 * Math.PI) * CD_SCRUB_TURN_S));
      this._els.cdBox.querySelector('.cd-spindle').style.rotate = `${(S.rot + S.turn * 180 / Math.PI) % 360}deg`;
      const bub = this._els.cdBox.querySelector('.cd-bub'), diff = S.to - S.base;
      bub.textContent = `${fmtTime(S.to)}  ${diff >= 0 ? '+' : '−'}${fmtTime(Math.abs(diff))}`;
      bub.classList.add('on');
    }

    // v11.62: the hold ends: jump to the scrubbed spot (when the finger turned and the hold was let go, not cancelled).
    _cdScrubEnd(apply) {
      const S = this._cdScrub;
      this._cdScrub = null;
      this._els.cdBox.querySelector('.cd-bub').classList.remove('on');
      if (apply && S && S.to != null && Math.abs(S.turn) > 0.1) this._seekSeconds(S.to);
    }

    // v11.61: press and hold on the CD: the disc stops and the song pauses (only if it was playing).
    _cdHoldStart() {
      const src = this._src();
      this._cdHeld = true;
      this._els.cd.classList.add('held');
      this._cdHoldPaused = !!(src?.hasTrack && this._canPause(src));
      if (!this._cdHoldPaused) return;
      if (src.key === 'entity') this._requestTransport(src, false); else this._control('play');
    }

    // v11.61: the hold is over: plays again if the hold paused it, once that pause has gone through (up to 8 s).
    _cdHoldEnd() {
      this._cdHeld = false;
      this._els.cd.classList.remove('held');
      if (!this._cdHoldPaused) return;
      this._cdHoldPaused = false;
      const until = performance.now() + 8000;
      const resume = () => {
        if (this._cdHeld || !this.isConnected) return; // held again: that hold decides
        const src = this._src();
        if (!src?.hasTrack) return;
        if (src.key !== 'entity') { this._control('play'); return; }
        if (!this._transport && !this._canPause(src)) { this._requestTransport(src, true); return; }
        if (performance.now() < until) setTimeout(resume, 150);
      };
      resume();
    }

    // ---------- v11.33: Default theme (a big cover, Spotify style) ----------

    // Places the cover in the cassette's frame f (fractions of the card; null = the whole card above the controls).
    // Upright phone: inside the page that scrolls (.pgs) so it moves with it; elsewhere in .art-player.
    _placeArt(f, w, h, show) {
      const E = this._els, phone = this.hasAttribute('phone'), small = phone || this.hasAttribute('land');
      const inPage = (phone && !this.hasAttribute('deck')) || this.hasAttribute('dpage'); // v11.58: the desktop page too
      const parent = inPage ? E.pgs : E.artP;
      if (E.artBox.parentNode !== parent) parent.appendChild(E.artBox);
      const lyrH = this._config.lyrics === false ? 0 : E.lyr.offsetHeight || 0;
      const above = Math.max(h * 0.5, h - (E.ctl.offsetHeight || 0) * 0.85 - lyrH);
      let x = 0, y = 0, rw = w, rh = above;
      if (f) { x = f.x * w; y = f.y * h; rw = f.w * w; rh = f.h * h; }
      if (!small) rh = Math.min(rh, above - y);
      // sizes measured from Spotify on an iPhone: 77.6% of the width upright
      let size = Math.floor(Math.max(0, phone ? Math.min(rw * 0.776, rh - 8)
        : small ? Math.min(rw * 0.92, rh * 0.94) : Math.min(rw * 0.8, rh * 0.86)));
      let cy = y + rh / 2;
      if (!small && (!f || f.lib || f.side)) { // v11.83: f.lib = beside the library sheet. v11.100: f.side = beside Queue / Connect (same size)
        // v11.34: Spotify's desktop full-screen view: 65% of the height above the player bar, centred 53.7% down
        const room = Math.max(1, h - (E.ctl.offsetHeight || 0) * 0.85);
        size = Math.floor(Math.max(0, Math.min(room * 0.65, rw * 0.8)));
        cy = room * 0.537;
      }
      if (phone && this._view === 'cassette' && f) {
        // v11.42: Spotify (iPhone SE): the cover starts 56.5 pt down, stops 55 pt above the title and is at most the
        // width less 24 pt each side; all in Spotify points x --u
        const u = Number(this.style.getPropertyValue('--u')) || 1, sy = inPage ? E.pg.scrollTop : 0;
        const top0 = Math.max(y, 56.5 * u - sy), bot0 = y + rh + 10 - 31 * u; // v11.52: 31 pt above the title (Spotify without its video button)
        size = Math.floor(Math.max(0, Math.min(w - 48 * u, bot0 - top0)));
        cy = top0 + (bot0 - top0) / 2;
      }
      const left = Math.round(x + (rw - size) / 2);
      const top = Math.round(cy - size / 2 + (inPage && !this.hasAttribute('dpage') ? E.pg.scrollTop : 0)); // v11.58: the desktop frame is not scrolled, so it needs no scroll added
      const off = !show || size < 48;
      E.artBox.classList.toggle('off', off);
      E.artBox.tabIndex = off ? -1 : 0;
      const s = E.artBox.style, px = (v) => v + 'px';
      if (s.left !== px(left)) s.left = px(left);
      if (s.top !== px(top)) s.top = px(top);
      if (s.width !== px(size)) s.width = px(size);
    }

    // Shows the song's cover (with nothing on: the saved song's cover, dimmed, for Jump back in).
    _paintArt(src) {
      const E = this._els, has = !!src?.hasTrack;
      let art = has ? this._artFor(src) || '' : '', dim = false;
      if (has && !art) {
        const last = this._lastSong(true);
        if (last && last.t === src.title && (last.a || '') === (src.artist || '')) art = last.art || '';
      } else if (!has) {
        const last = this._lastSong();
        if (last && last.art) { art = last.art; dim = true; }
      }
      E.artBox.classList.toggle('dim', dim);
      const title = has ? src.title || '' : ''; // v11.34: desktop title top left
      if (E.artTitle.textContent !== title) E.artTitle.textContent = title;
      const label = has && src.title ? `Cover art: ${src.title}${src.artist ? ' – ' + src.artist : ''}. Open full screen` : 'Cover art';
      if (E.artBox.getAttribute('aria-label') !== label) E.artBox.setAttribute('aria-label', label);
      this._artLoad(art);
    }

    // Loads a new cover off screen and swaps it in once ready, so the old one stays until then.
    _artLoad(art) {
      const E = this._els;
      if (art === this._artWant) return;
      this._artWant = art;
      const none = () => { E.artImg.hidden = true; E.artImg.removeAttribute('src'); E.artBox.classList.add('empty'); };
      if (!art) { none(); return; }
      const pre = new Image();
      pre.decoding = 'async';
      pre.onload = () => {
        if (this._artWant !== art) return;
        E.artImg.src = art;
        E.artImg.hidden = false;
        E.artBox.classList.remove('empty');
      };
      pre.onerror = () => { if (this._artWant === art) none(); };
      pre.src = art;
    }

    // Skips (dir -1 = next, 1 = previous): the cover slides out that way and the space slides back from the other side.
    _artSlide(dir) {
      const box = this._els.artBox;
      this._control(dir < 0 ? 'next' : 'prev');
      const from = box.style.translate || '0px 0px';
      box.style.translate = '';
      if (this._motion.matches || !box.animate) return;
      box.classList.add('drag');
      const out = box.animate([{ translate: from, opacity: 1 }, { translate: `${dir * 110}% 0`, opacity: 0 }],
        { duration: 180, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
      out.finished.then(() => {
        const back = box.animate([{ translate: `${-dir * 40}% 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' });
        out.cancel();
        return back.finished;
      }).catch(() => {}).finally(() => box.classList.remove('drag'));
    }

    // Wires the cover: sideways swipes skip songs (touch), a tap / click / Enter opens the viewer; a tap on empty
    // space shows or hides the controls where they can fade (the canvas that normally takes it is hidden).
    _bindArt() {
      const E = this._els, box = E.artBox;
      let g = null, dragged = false;
      box.addEventListener('pointerdown', (e) => {
        dragged = false;
        g = e.pointerType !== 'mouse' && e.isPrimary && !box.classList.contains('off')
          ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), on: false } : null;
      });
      box.addEventListener('pointermove', (e) => {
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.on) {
          if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } // up / down: the page scrolls
          if (Math.abs(dx) < 10) return;
          g.on = true; dragged = true; box.classList.add('drag');
        }
        box.style.translate = `${Math.round(dx)}px 0`;
      });
      const end = (e) => {
        if (!g || e.pointerId !== g.id) return;
        const s = g;
        g = null;
        if (!s.on) return;
        box.classList.remove('drag');
        const dx = e.clientX - s.x, dir = dx < 0 ? -1 : 1, src = this._src();
        const far = Math.abs(dx) >= ART_SWIPE_PX || (Math.abs(dx) > 30 && performance.now() - s.t < 250);
        if (e.type === 'pointerup' && far && src && src.caps?.[dir < 0 ? 'next' : 'prev'] !== false) this._artSlide(dir);
        else box.style.translate = '';
      };
      box.addEventListener('pointerup', end);
      box.addEventListener('pointercancel', end);
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dragged) { dragged = false; return; }
        this._openArtView(e.detail === 0); // detail 0: a keyboard "click"
      });
      box.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault(); e.stopPropagation();
        this._openArtView(true);
      });
      box.addEventListener('keyup', (e) => { if (e.key === 'Tab') box.classList.add('kbd'); }); // tabbed to: show its ring
      box.addEventListener('pointerdown', () => box.classList.remove('kbd'));
      // v11.52: the scrolled header's mini player: a tap on the song goes back up; ⊕ and play / pause press the player's own
      E.tmOpen.addEventListener('click', (e) => {
        e.stopPropagation();
        E.pg.scrollTo({ top: 0, behavior: this._motion.matches ? 'auto' : 'smooth' });
      });
      E.tmLk.addEventListener('click', (e) => { e.stopPropagation(); E.lk.click(); setTimeout(() => this._paintMini(), 50); });
      E.tmPp.addEventListener('click', (e) => { e.stopPropagation(); E.play.click(); });
      // v11.39: the phone row under the buttons opens Connect / the queue through the bottom row's own buttons
      E.npxC.addEventListener('click', (e) => { e.stopPropagation(); E.cbtn.click(); });
      E.npxQ.addEventListener('click', (e) => { e.stopPropagation(); E.qbtn.click(); });
      // v11.37: a tap is read from pointerdown / pointerup (iPhone does not send click for a tap on a plain area)
      const canWake = (e) => this.hasAttribute('art-theme') && this._view === 'cassette' && !this.hasAttribute('home') &&
        (!this._phoneFixed() || (this._fs && this.hasAttribute('land'))) && [E.card, E.artP, E.pg, E.pgs].includes(e.composedPath()[0]); // v11.129: sideways full screen too (shows the top bar)
      let wake = null;
      E.card.addEventListener('pointerdown', (e) => {
        wake = e.isPrimary && e.button === 0 && canWake(e) ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null;
      });
      E.card.addEventListener('pointercancel', () => { wake = null; });
      E.card.addEventListener('pointerup', (e) => {
        const w = wake;
        wake = null;
        if (!w || w.id !== e.pointerId || !canWake(e) || Math.hypot(e.clientX - w.x, e.clientY - w.y) > 12 || performance.now() - w.t > 600) return;
        const mode = this._ctlMode();
        if (mode === 'tap' || (mode === 'auto' && e.pointerType !== 'mouse')) this._toggleControls();
      });
    }

    // Opens the full-screen cover viewer over everything (nothing to open without a cover).
    _openArtView(byKey = false) {
      const E = this._els, v = E.artView, img = E.artImg;
      if (v.open || img.hidden || !img.getAttribute('src')) return;
      // v11.35: on its own layer on document.body, so nothing in the card (page full screen) can cover it
      const host = this._artViewHost();
      if (!host.isConnected) document.body.appendChild(host);
      v.classList.toggle('kbd', byKey);
      E.artBox.classList.toggle('kbd', byKey);
      if (!byKey) E.artBox.blur(); // a tap: no focus to give back (iPhone then drew a ring round the cover)
      const r = img.naturalWidth / img.naturalHeight;
      E.artBig.style.setProperty('--ar', r > 0 && Number.isFinite(r) ? r.toFixed(4) : '1');
      E.artBig.src = img.src;
      this._az = { s: 1, tx: 0, ty: 0 };
      this._artApply();
      this._closeMenu();
      try { v.showModal(); } catch (e) { v.setAttribute('open', ''); }
      (byKey ? E.artX : v).focus({ preventScroll: true }); // v11.35: a tap focuses the viewer itself (no ring on ✕)
    }

    // v11.35: the viewer's own host on document.body (a shadow root with ART_VIEW_CSS), made once; the dialog moves in.
    _artViewHost() {
      if (!this._artHost) {
        const host = document.createElement('div');
        host.className = 'c3d-art-view-host';
        const root = host.attachShadow({ mode: 'open' });
        const style = document.createElement('style');
        style.textContent = ART_VIEW_CSS;
        root.append(style, this._els.artView);
        this._artHost = host;
      }
      return this._artHost;
    }

    // Closes the cover viewer (the 'close' event resets its zoom and takes its host off the page).
    _closeArtView() {
      const v = this._els?.artView;
      if (!v || !v.open) return;
      if (v.close) v.close(); else v.removeAttribute('open');
    }

    // Draws the viewer's picture at el._az; ease = 'ease' (springing back, a click) or 'track' (mouse) animates it.
    _artApply(ease) {
      const z = this._az, img = this._els.artBig;
      if (!z) return;
      img.classList.toggle('ease', ease === 'ease');
      img.classList.toggle('track', ease === 'track');
      img.style.transform = `translate(${z.tx.toFixed(1)}px, ${z.ty.toFixed(1)}px) scale(${z.s.toFixed(4)})`;
      this._els.artView.classList.toggle('zoomed', z.s > 1.01);
    }

    // The viewer picture's box on screen without its zoom (it sits in the middle of the viewer).
    _artRect() {
      const img = this._els.artBig, w = img.offsetWidth, h = img.offsetHeight;
      if (!w || !h) return null;
      const d = this._els.artView.getBoundingClientRect();
      return { left: d.left + (d.width - w) / 2, top: d.top + (d.height - h) / 2, width: w, height: h };
    }

    // Mouse: while zoomed, the pointer's spot on the cover is the part shown (its edges at the cover's edges).
    _artHoverPan(x, y, ease) {
      const z = this._az, r = this._artRect();
      if (!z || !r) return;
      const u = Math.min(1, Math.max(0, (x - r.left) / r.width)), v = Math.min(1, Math.max(0, (y - r.top) / r.height));
      z.tx = (0.5 - u) * (z.s - 1) * r.width;
      z.ty = (0.5 - v) * (z.s - 1) * r.height;
      this._artApply(ease);
    }

    // Wires the viewer: ✕, Esc or a swipe down closes it; two fingers pinch and move the picture (it springs back when
    // they lift); the mouse clicks to zoom, wheels to zoom in or out and moves to look around.
    _bindArtView() {
      const E = this._els, v = E.artView, img = E.artBig, pts = new Map();
      let pinch = null, swipe = null, clickAt = null;
      E.artX.addEventListener('click', (e) => { e.stopPropagation(); this._closeArtView(); });
      v.addEventListener('close', () => {
        pts.clear(); pinch = swipe = clickAt = null; this._az = null;
        img.style.transform = ''; img.classList.remove('ease', 'track'); v.classList.remove('zoomed', 'pinching');
        if (this._artHost) this._artHost.remove(); // v11.35
        if (!v.classList.contains('kbd') && this.shadowRoot.activeElement === E.artBox) E.artBox.blur();
        // v11.36: back from the viewer the controls show again (they had faded in full screen), as in Spotify
        if (this.isConnected && this._ctlMode() !== 'off') this._showControls(v.classList.contains('kbd') ? 'mouse' : this._input || 'touch');
      });
      // keep the viewer's touches and clicks to itself (the card would read a swipe down as "go to the home screen")
      for (const type of ['touchstart', 'touchmove', 'touchend', 'click', 'pointerup']) v.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
      v.addEventListener('gesturestart', (e) => e.preventDefault()); // iPhone: the page itself must not zoom
      const centre = () => { const d = v.getBoundingClientRect(); return { x: d.left + d.width / 2, y: d.top + d.height / 2 }; };
      v.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (!this._az || e.target.closest('.art-x')) return;
        if (e.pointerType === 'mouse') { clickAt = e.button === 0 ? { x: e.clientX, y: e.clientY } : null; return; }
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try { v.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
        if (pts.size === 1) swipe = { x: e.clientX, y: e.clientY };
        if (pts.size !== 2) return;
        const [a, b] = [...pts.values()], z = this._az, c = centre();
        const mx = (a.x + b.x) / 2 - c.x, my = (a.y + b.y) / 2 - c.y;
        // the spot of the picture under the fingers' midpoint, in unzoomed pixels from its centre
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s: z.s, px: (mx - z.tx) / z.s, py: (my - z.ty) / z.s };
        swipe = null;
        v.classList.add('pinching');
      });
      v.addEventListener('pointermove', (e) => {
        const z = this._az;
        if (!z) return;
        if (e.pointerType === 'mouse') { if (z.s > 1.01) this._artHoverPan(e.clientX, e.clientY, 'track'); return; }
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (!pinch || pts.size < 2) return;
        const [a, b] = [...pts.values()], c = centre();
        z.s = Math.min(ART_ZOOM_MAX, Math.max(0.85, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
        z.tx = (a.x + b.x) / 2 - c.x - z.s * pinch.px;
        z.ty = (a.y + b.y) / 2 - c.y - z.s * pinch.py;
        this._artApply();
      });
      const lift = (e) => {
        if (!pts.delete(e.pointerId)) return;
        if (pinch && pts.size < 2) {
          pinch = null;
          v.classList.remove('pinching');
          if (this._az) { Object.assign(this._az, { s: 1, tx: 0, ty: 0 }); this._artApply('ease'); }
        }
        if (swipe && !pts.size) {
          const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
          swipe = null;
          if (e.type === 'pointerup' && dy > 90 && dy > Math.abs(dx) * 1.5) this._closeArtView();
        }
      };
      v.addEventListener('pointerup', lift);
      v.addEventListener('pointercancel', lift);
      v.addEventListener('click', (e) => {
        const z = this._az, start = clickAt;
        clickAt = null;
        if (!z || !start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
        if (z.s > 1.01) { Object.assign(z, { s: 1, tx: 0, ty: 0 }); this._artApply('ease'); return; }
        if (e.target !== img) { this._closeArtView(); return; }
        z.s = ART_ZOOM_CLICK;
        this._artHoverPan(e.clientX, e.clientY, 'ease');
      });
      v.addEventListener('wheel', (e) => {
        const z = this._az;
        if (!z) return;
        e.preventDefault();
        const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
        z.s = Math.min(ART_ZOOM_MAX, Math.max(1, z.s * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015))));
        if (z.s < 1.01) z.s = 1;
        this._artHoverPan(e.clientX, e.clientY, 'track');
      }, { passive: false });
    }

    // ---------- v11.5: Tape Recorder theme (phone layouts) ----------

    // The theme for this browser: the one picked in the ⋯ menu (localStorage), else the card's `theme` option.
    _themeName() {
      let t = null;
      try { t = localStorage.getItem(THEME_KEY); } catch (e) { t = this._themeNow; }
      const ok = (v) => ['default', 'cassette', 'tape_recorder', 'turntable', 'cd_player'].includes(v); // v11.33: cassette
      return ok(t) ? t : ok(this._config.theme) ? this._config.theme : 'default';
    }

    // Picks a theme from the ⋯ menu (kept for this browser) and redraws; null forgets the pick so the card's theme option applies.
    _setTheme(name) {
      try { if (name) localStorage.setItem(THEME_KEY, name); else localStorage.removeItem(THEME_KEY); } catch (e) { /* private mode: for this visit only */ } // name null: back to the card's theme option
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
      this._progOn();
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
      this._bindBar(E.dkVbar, (f, done, step) => this._setVolume(f, done, step, E.dkVbar));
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
      let timer, held;
      const skip = () => this._control(dir < 0 ? 'prev' : 'next');
      this._bindDrag(btn, () => {
        held = false;
        timer = setTimeout(() => { held = this._cueStart(dir); }, 450);
      }, () => {}, (ev) => {
        clearTimeout(timer);
        if (held) this._cueEnd(!ev);
        else if (ev) skip();
      });
      btn.addEventListener('click', (e) => { e.stopPropagation(); if (e.detail === 0) skip(); }); // keyboard
    }

    // Starts winding (REW / FF held): returns false when the song cannot be wound (no length or no seeking).
    _cueStart(dir) {
      const P = this._posNow();
      if (!P || !(P.dur > 0) || !this._canSeek) return false;
      this._cue = { dir, pos: P.pos, dur: P.dur, at: performance.now() };
      this._deckRun();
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
      if (c && this.hasAttribute('deck')) this._deckRun();
      if (c && !cancel) this._seekSeconds(c.pos);
      else if (c) this._syncPlayer();
    }

    // The deck keys carry explicit intent even while buffering.
    _deckPlay(on) {
      const src = this._src();
      if (src && this._canPause(src) !== on) this._control('play', src, on);
    }

    // STOP: media_stop where the player has it; else pause and back to the start of the song.
    _deckStop() {
      this._finishTransport();
      this._resumeAt = null;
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
      const dev = this._devLine || ''; // "Playing on …" while it plays on a speaker (_paintDevice; v11.31: the song row shows the source)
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
      if (this._dkRaf || !this.hasAttribute('deck') || !this._sceneVisible()) return;
      const playing = this._pos?.playing && !this._cue;
      if (this._dkLvl && (!playing || this._motion.matches) &&
          this._dkLvl.every((level) => level === (playing ? .62 : 0))) return;
      this._dkLast = 0;
      this._dkFn = this._dkFn || ((ts) => this._deckFrameTick(ts));
      this._dkLvl = this._dkLvl || [0, 0];
      this._dkRaf = requestAnimationFrame(this._dkFn);
    }

    // One meters frame: VU needles and LED rows move with a made-up level while music plays (a web page cannot hear
    // the speaker), fall back when it stops, then sleep until playback resumes.
    _deckFrameTick(ts) {
      if (!this.hasAttribute('deck') || !this._sceneVisible()) { this._dkRaf = 0; return; }
      if (ts - (this._dkLast || 0) < 32) {
        this._dkRaf = requestAnimationFrame(this._dkFn);
        return;
      }
      const dt = Math.min(0.1, (ts - (this._dkLast || ts)) / 1000);
      this._dkLast = ts;
      const E = this._els, P = this._pos, playing = !!(P && P.playing && !this._cue);
      const still = this._motion.matches;
      const t = ts / 1000;
      if (!this._dkKick || t > this._dkKick.at) this._dkKick = { at: t + 0.35 + Math.random() * 0.3, v: [0.1 + Math.random() * 0.2, 0.1 + Math.random() * 0.2] };
      this._dkLvl = this._dkLvl.map((lv, c) => {
        let goal = 0;
        if (playing) goal = still ? 0.62 : 0.5 + 0.14 * Math.sin(t * 1.7 + c * 2.1) + 0.08 * Math.sin(t * 5.3 + c) + (this._dkKick.at - t > 0.25 ? this._dkKick.v[c] : 0) + (Math.random() - 0.5) * 0.08;
        goal = Math.max(0, Math.min(1, goal));
        const k = goal > lv ? 14 : 4; // quick to rise, slow to fall, like a real needle
        const level = lv + (goal - lv) * Math.min(1, dt * k);
        return still || Math.abs(level - goal) < .001 ? goal : level;
      });
      E.dkNdl.forEach((n, c) => {
        const transform = `rotate(${(-52 + this._dkLvl[c] * 98).toFixed(1)} 60 80)`;
        if (n.getAttribute('transform') !== transform) n.setAttribute('transform', transform);
      });
      E.dkRows.forEach((row, c) => {
        const lit = Math.round(this._dkLvl[c] * row.length * 1.08);
        if (row._lit === lit) return;
        row._lit = lit;
        row.forEach((seg, i) => seg.classList.toggle('on', i < lit));
      });
      const moving = !still && (playing || this._dkLvl.some((level) => level > 0));
      this._dkRaf = moving ? requestAnimationFrame(this._dkFn) : 0;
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
  background: var(--c3d-bgc, rgb(18, 16, 22)); color: var(--bone); font-family: var(--t); overflow: hidden;
  display: grid; grid-template-rows: 1fr auto; height: var(--c3d-height, 460px);
  container: cassette-card / size;
}
:host([panel]) ha-card { height: var(--c3d-fill-h, 100%); border-radius: 0; }
[hidden] { display: none !important; }
/* v11.83: Your Library on the Now Playing screen: a sheet on the left, like Queue and Connect on the right */
.libsheet {
  position: absolute; z-index: 5; top: calc(12px + var(--c3d-safe-top, 0px)); left: 12px; bottom: max(12px, calc(var(--c3d-ctl-h, 160px) - 40px));
  width: var(--c3d-lw, 300px); display: flex; flex-direction: column; overflow: hidden;
  background: rgba(18, 18, 18, .78); -webkit-backdrop-filter: blur(22px) saturate(1.3); backdrop-filter: blur(22px) saturate(1.3);
  border-radius: 12px; box-shadow: 0 12px 40px rgba(0, 0, 0, .45); color: #fff; font-family: var(--t);
  transform: translateX(calc(-100% - 24px)); opacity: 0; visibility: hidden; pointer-events: none;
  transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .25s ease, visibility 0s linear .35s, width .25s ease;
}
:host([libsheet]) .libsheet { transform: none; opacity: 1; visibility: visible; pointer-events: auto; transition: transform .35s cubic-bezier(.2, .8, .2, 1), opacity .25s ease, visibility 0s, width .25s ease; }
.libsheet .hmpanel { display: flex; flex: 1 1 auto; flex-direction: column; gap: 8px; min-height: 0; margin: 0; padding: 10px 8px; background: none; }
:host([libsheet][art-theme]:not([phone]):not([land]):not([home])) .art-title { left: calc(var(--c3d-lw) + 36px); }
:host([libsheet]:not([narrow])) .lyv { left: max(38%, calc(var(--c3d-lw) + 24px)); }
.ext .lbtn { display: none; }
:host(:not([phone]):not([land]):not([home]):not([narrow])) .ext .lbtn { display: grid; }
:host(:is([phone], [land], [home], [narrow])) .ext .lbtn { display: none !important; } /* the home screen has the library itself */

/* the cassette fills the stage */
/* card (v8): the stage sits on top of the canvas but is empty apart from .cta, so it lets clicks
   and drags through to the canvas (.cta turns them back on for the glass button) */
.stage { position: relative; min-height: 0; pointer-events: none; }
/* card: absolute to the whole card (behind the credit too), not fixed to the window */
#tape { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; outline: 0; }
#tape.no-tape { opacity: 0; } /* Keep the existing tap target for controls. */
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
.np-cover, .hmmini-cover, .qmini .art { position: relative; flex: none; }
.np .art { border: 0; padding: 0; }
.ctl .np .art:disabled { opacity: 1; }
.quality-sticker {
  position: absolute; z-index: 1; inset-inline-end: 2px; inset-block-end: 3px; display: block;
  padding: 2px 3px; border: 0; border-radius: 2px; background: #e7d6a9; color: #252017;
  font: 800 7px/1 var(--t); letter-spacing: .025em;
  transform: rotate(-6deg); box-shadow: 0 1px 3px #0008;
}
.quality-sticker[hidden], img[hidden] + .quality-sticker { display: none; }
button.quality-sticker { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.hmmini .quality-sticker, .qmini .quality-sticker { pointer-events: none; }
.np .art:not(:disabled) { cursor: pointer; }
.np .art:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
.np .art img { width: 100%; height: 100%; object-fit: cover; display: block; }
.album-sleeve {
  width: min(640px, calc(100% - 24px)); max-height: calc(100dvh - 32px);
  box-sizing: border-box; padding: 16px; border: 1px solid #ffffff26; border-radius: 16px;
  background: #221e28; color: #fff; font: 500 14px/1.4 var(--t);
}
.album-sleeve::backdrop { background: #0009; }
.album-sleeve header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.album-sleeve h3, .album-sleeve h4 { margin: 0; }
.album-sleeve header button {
  display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 0;
  border-radius: 50%; background: #ffffff16; color: #fff; cursor: pointer;
}
.album-sleeve header svg { width: 18px; height: 18px; fill: currentColor; }
.sleeve-body { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 16px; }
.sleeve-cover { flex: 0 1 220px; width: min(100%, 220px); aspect-ratio: 1; object-fit: contain; border-radius: 9px; }
.sleeve-details { flex: 1 1 220px; min-width: 0; }
.sleeve-title { font-size: 21px; overflow-wrap: anywhere; }
.sleeve-artist, .sleeve-status { margin: 4px 0 10px; color: #c9becd; }
.sleeve-status:empty, .sleeve-artist:empty { display: none; }
.sleeve-tracks { margin: 12px 0 0; padding-inline-start: 28px; }
.sleeve-tracks li { padding: 6px 3px; border-top: 1px solid #ffffff14; overflow-wrap: anywhere; }
.sleeve-tracks li[aria-current="true"] { color: #1ed760; }
@media (max-width: 480px) {
  .sleeve-cover { margin-inline: auto; }
  .sleeve-details { flex-basis: 100%; }
}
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
.ctl button:not(.quality-sticker) {
  display: grid; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; transition: transform .12s ease, opacity .15s ease, background-color .15s ease;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, .45));
}
.ctl button svg { display: block; fill: currentColor; }
.ctl .pv, .ctl .nx { width: 44px; height: 44px; border-radius: 50%; opacity: .85; }
.ctl .pv svg, .ctl .nx svg { width: 26px; height: 26px; }
.ctl button.pp { width: 60px; height: 60px; border-radius: 50%; background: #fff; color: #000; }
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
.bar.drag .bub, :host(:not([phone]):not([land])) .bar.show-volume .bub { opacity: 1; transform: translateX(-50%); }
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
/* v11.95: the player cannot change the volume right now: the bar stays, greyed out (computers) */
.ext .vol.off .vbar { opacity: .4; pointer-events: none; cursor: default; }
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
.queue-summary { margin: 8px 12px 12px; color: #c5bac9; font: 600 13px/1.4 var(--t); }
.queue-remaining { font-variant-numeric: tabular-nums; }
:host([phone]) .queue-summary { margin-inline: 20px; }
.ql .row { display: flex; align-items: center; gap: 12px; padding: 7px 12px; border-radius: 6px; outline: none; }
.ql .row[data-kind] { cursor: pointer; }
.ql .row[data-kind]:hover { background: rgba(255, 255, 255, .08); }
.ql .queue-track-target { display: flex; align-items: center; gap: inherit; min-width: 0; flex: 1; }
.queue-edit { position: relative; flex: none; margin-inline-start: auto; z-index: 1; cursor: default; }
.queue-edit[open] { z-index: 2; }
.queue-edit summary { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; list-style: none; cursor: pointer; }
.queue-edit summary::-webkit-details-marker { display: none; }
.queue-edit > div { position: absolute; inset-inline-end: 0; bottom: 100%; min-width: 124px; padding: 4px; border-radius: 8px; background: #302c35; box-shadow: 0 6px 18px #0008; }
.queue-edit button { display: block; width: 100%; padding: 8px; border: 0; border-radius: 4px; background: transparent; color: #fff; font: inherit; text-align: start; cursor: pointer; }
.queue-edit :is(summary, button):hover { background: #ffffff18; }
[data-track-marker][aria-current="true"] { box-shadow: inset 3px 0 #1ed760; }
[data-track-marker][aria-current="true"] :is(b, .ti) { color: #1ed760; }
:host([land][view="queue"]) .ql [data-track-marker][aria-current="true"] { box-shadow: none; }
:host(:not([phone]):not([land])[view="queue"]) .ql [data-track-marker][aria-current="true"] { box-shadow: none; }
:host(:not([phone]):not([land])) :is(.hmq, .hmc, .hmbgrid button, .hmpin-play, .ql .row, .queue-track-target, .queue-edit summary, .queue-edit button):focus-visible {
  outline: 2px solid #fff; outline-offset: -2px;
}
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
.np .dev { display: flex; align-items: center; color: #1ed760; font: 500 13px/1.3 var(--t); min-width: 0; }
.np .dev > span { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.np .dev > .dev-source { flex: none; }
.np .dev > svg { display: block; flex: none; width: 1em; height: 1em; fill: currentColor; } /* v11.32: the source icon takes the row's green */
.np.ghost .dev > svg { display: none; }
:host(:not([phone]):not([land])) .np .dev { gap: 5px; }
@media (prefers-reduced-motion: reduce) { .qp, .qdim, .lyv, .lyv .ln { transition: none !important; } }

/* card (v8): one line of synced lyrics in a fixed place above the controls (Spotify style, Geist SemiBold).
   Lines scroll: the old one flies up and fades out, the new one rises in from below. */
.lyr {
  position: absolute; left: clamp(16px, 6cqw, 48px); right: clamp(16px, 6cqw, 48px); bottom: var(--c3d-lyr-bottom, clamp(20px, 7cqh, 64px));
  z-index: 4; height: 2.4em; font: 600 clamp(20px, 3.8cqw, 34px)/1.2 var(--t); pointer-events: none; overflow: hidden;
  -webkit-mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent); mask-image: linear-gradient(transparent, #000 18%, #000 82%, transparent);
}
/* v11.98: Your Library open (computers): the line starts after the panel, so it stays centred under the cover, which
   moves right by the same amount (_arrange's frame: --c3d-lw + 12px) */
.lyr { transition: left .35s cubic-bezier(.2, .8, .2, 1); }
:host([libsheet]:not([phone]):not([land])) .lyr { left: calc(var(--c3d-lw, 300px) + 12px + clamp(16px, 6cqw, 48px)); }
/* v11.99: Queue / Connect open (computers): the line stays, centred under the cover in the space left of the panel */
.lyr { transition: left .35s cubic-bezier(.2, .8, .2, 1), right .35s cubic-bezier(.2, .8, .2, 1); }
:host([view="queue"]:not([phone]):not([land]):not([narrow]):not([home])) .lyr, :host([view="connect"]:not([phone]):not([land]):not([narrow]):not([home])) .lyr { visibility: visible; right: calc(var(--c3d-qw, 340px) + 12px + clamp(16px, 6cqw, 48px)); }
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
:host([phone][fs]) .top .tdn { display: none; }
/* v11.117: full screen keeps the album's title at the top while the controls show, and fades it with them */
:host([phone][fs]) .top .tt { grid-column: 2; transition: opacity .25s ease, visibility 0s; }
:host([phone][fs]:not([ctl])) .top .tt { opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s; }
:host([phone][fs][fs-lyrics-expanded]) .top .tt, :host([phone][fs]) ha-card:has(.ctl[hidden]) .top .tt { opacity: 0; visibility: hidden; transition: none; }
:host([phone][fs]) .top .more { grid-column: 3; transition: opacity .25s ease, visibility 0s; }
:host([phone][fs]:not([ctl])) .top .more {
  opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s;
}
:host([phone][fs][fs-lyrics-expanded]) .top .more,
:host([phone][fs]) ha-card:has(.ctl[hidden]) .top .more {
  opacity: 0; visibility: hidden; transition: none;
}
.top button, .qtop button { display: grid; }
.top button, .fsx, .qtop button { pointer-events: auto; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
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
  padding: 0 22px calc(2px + max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)));
}
:host([phone]) .np { order: 1; justify-self: auto; width: 100%; gap: 16px; margin-bottom: 18px; }
:host([phone]) .np .art { width: 84px; height: 84px; border-radius: 6px; }
:host([phone]) .np .ti { font: 700 25px/1.25 var(--t); }
:host([phone]) .np .ar { font: 500 19px/1.35 var(--t); }
:host([phone]) .np .q { display: none; }
:host([phone]) .np .dev { display: flex; align-items: center; gap: 6px; margin-top: 3px; font: 600 16px/1.35 var(--t); }
:host([phone]) .np .dev[hidden] { display: none; }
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
:host([phone]) .ctl .sh.on, :host([phone]) .ctl .rp.on { color: #1ed760; }
:host([phone]) .ext { order: 3; justify-self: auto; justify-content: space-between; width: 100%; margin-top: 18px; padding: 0 4px; }
:host([phone]) .ctl .ext button { width: 52px; height: 52px; color: rgba(255, 255, 255, .85); }
:host([phone]) .ctl .ext button svg { flex: none; width: 30px; height: 30px; }
:host([phone]) .ctl .ext button.on::after { display: none; }
:host([phone]) .ctl .ext button.on, :host([phone]) .ctl .ext button.cb.away { color: #1ed760; }
/* full screen on the phone: no top bar or bottom row, a small exit button, a bigger song title, a glassy play button */
:host([phone][fs]) .fsx {
  display: grid; position: absolute; z-index: 3; top: calc(8px + var(--c3d-safe-top, 0px)); left: 10px;
  width: 48px; height: 48px; border-radius: 50%;
  transition: opacity .25s ease, visibility 0s;
}
:host([phone][fs]:not([ctl])) .fsx { opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s; }
.fsx svg { width: 28px; height: 28px; fill: currentColor; }
:host([phone][fs]) .ext { display: none; }
:host([phone][fs]) .ctl { padding-bottom: calc(44px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); }
:host([phone][fs]:not([deck])) .ctl { touch-action: none; translate: 0 var(--phone-fs-drag, 0px); }
:host([phone][fs]) .np-cover { display: none; }
:host([phone][fs]) .np .ti { font-size: 30px; }
:host([phone][fs]) .np .ar { font-size: 22px; margin-top: 4px; }
:host([phone][fs]) .np .dev { width: max-content; max-width: 100%; margin-top: 10px; padding: 5px 10px; border-radius: 8px; background: rgba(30, 215, 96, .13); }
/* v11.30: desktop full screen keeps the solid white play / pause button (no frosted-glass version) */
/* sheets on the phone: the bottom buttons stay usable (the controls sit above the sheets; the song row and the
   progress / play buttons hide while a sheet is open) */
:host([phone][view="queue"]) .ctl, :host([phone][view="connect"]) .ctl { z-index: 6; }
/* v11.7b: only the bottom buttons take taps there; the rest of the (empty) controls box lets them through to the sheet
   (the queue's mini player sits under it) */
:host([phone][view="queue"]) .ctl.show, :host([phone][view="connect"]) .ctl.show { pointer-events: none; }
:host([phone][view="queue"]) .ctl .ext, :host([phone][view="connect"]) .ctl .ext { pointer-events: auto; }
:host([phone][view="queue"]) .np, :host([phone][view="queue"]) .mid, :host([phone][view="connect"]) .np, :host([phone][view="connect"]) .mid { visibility: hidden; }
:host([phone]:is([view="queue"], [view="connect"])) .npx { visibility: hidden; } /* v11.44: the Connect / lyrics / Queue row goes under the sheets too */
:host([phone]) .qdim { bottom: var(--c3d-nav-h, 0px); }
:host([phone]) .qp { left: 0; right: 0; border-radius: 24px 24px 0 0; border: 0; border-top: 1px solid rgba(255, 255, 255, .1); }
:host([phone]) .qp:is(.qu, .cp) {
  background: rgba(33, 31, 36, .58);
  -webkit-backdrop-filter: blur(16px) saturate(1.25); backdrop-filter: blur(16px) saturate(1.25);
}
:host([phone]) .qp.qu {
  top: max(39%, calc(8px + var(--c3d-safe-top, 0px)));
  bottom: calc(8px + max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)));
  left: 8px; right: 8px; height: auto; border: 1px solid #ffffff24; border-radius: 28px;
}
:host([phone][view="queue"]) .qp.qu {
  transition: top .32s cubic-bezier(.2, .8, .2, 1), bottom .32s cubic-bezier(.2, .8, .2, 1),
    transform .32s cubic-bezier(.2, .8, .2, 1), opacity .25s ease, background-color .25s ease;
}
:host([phone][queue-expanded]) .qp.qu {
  top: calc(8px + var(--c3d-safe-top, 0px));
}
:host([phone]:is([view="queue"], [view="connect"])) .qdim { background: #0006; }
:host([phone][view="queue"]) .qdim { bottom: 0; }
:host([phone][view="queue"]) .ctl .ext { visibility: hidden; pointer-events: none; }
.qresize { display: none; }
:host([phone]) .qresize {
  display: grid; place-items: center; position: absolute; top: 0; left: 50%;
  transform: translateX(-50%); width: 64px; height: 22px; border: 0; padding: 0; background: none;
  cursor: grab; touch-action: none;
}
.qresize::before { content: ""; width: 34px; height: 4px; border-radius: 2px; background: #ffffff55; }

:host([phone]) .qp.cp { bottom: var(--c3d-nav-h, 0px); height: min(68%, calc(100% - var(--c3d-nav-h, 0px) - 40px)); }
:host([phone]) .qu .tabs, :host([phone]) .qu .qx { display: none; }
:host([phone]) .qu .qh { padding: 18px 10px 4px; }
:host([phone]) .qtop { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; flex: 1; min-height: 32px; padding-inline: 8px; }
:host([phone]) .qu .ql > .msg { margin: 6px 18px; }
:host([phone]) .qu .npc { margin-top: 6px; }
.qtop .qtt { min-width: 0; }
.qtop .qt1 { display: block; color: #fff; font: 700 16px/1.4 var(--t); text-transform: uppercase; letter-spacing: .08em; }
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
  background:
    radial-gradient(circle closest-side, #211d1e 0 50%, transparent 52% 71%, #f7f7f7 74% 90%, #211d1e 93%),
    repeating-conic-gradient(from -8deg, #f7f7f7 0deg 16deg, #211d1e 16deg 60deg);
}
:host([phone]) .ql .row .art::before, .npc .art::before { left: 14%; }
:host([phone]) .ql .row .art::after, .npc .art::after { right: 14%; }
@media (prefers-reduced-motion: no-preference) {
  :host([phone][view="queue"]) .qu .npc .art::before,
  :host([phone][view="queue"]) .qu .npc .art::after {
    animation: c3d-queue-reel 2s linear infinite paused;
  }
  :host([phone][view="queue"]) .qu:has(.qmini .mpp.on) .npc .art::before,
  :host([phone][view="queue"]) .qu:has(.qmini .mpp.on) .npc .art::after { animation-play-state: running; }
}
@keyframes c3d-queue-reel { to { transform: rotate(1turn); } }
:host([phone]) .ql { padding: 4px 0 12px; }
:host([phone]) .ql .row { gap: 16px; padding: 9px 20px; border-radius: 0; }
:host([phone]) .ql .row:first-of-type { background: rgba(255, 255, 255, .06); }
:host([phone]) .ql .row .tx { flex: 1; }
:host([phone]) .ql .row .ti { font-size: 18px; }
:host([phone]) .ql .row .ar { font-size: 15px; }
.ql .row .du { flex: none; color: rgba(255, 255, 255, .65); font: 500 15px/1 var(--t); font-variant-numeric: tabular-nums; }
.npc { display: flex; align-items: center; gap: 18px; margin: 16px 16px 6px; padding: 16px; border-radius: 18px; border: 1px solid rgba(255, 255, 255, .16); background: rgba(255, 255, 255, .05); }
.npc .art { flex: none; width: 140px; height: 90px; border-radius: 8px; }
:host(:not([phone])) .npc { display: none; } /* v11.144: the Now playing card is the upright phone's only */
.npc .tx { min-width: 0; }
.npc .k { color: #fff; font: 600 13px/1.4 var(--t); text-transform: uppercase; letter-spacing: .06em; }
.npc .ti { color: #1ed760; font: 700 24px/1.25 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.npc .ar { color: rgba(255, 255, 255, .7); font: 500 18px/1.35 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
@container cassette-card (max-width: 360px) {
  :host([phone]) .npc { gap: 12px; }
  :host([phone]) .npc .art { width: 112px; height: 72px; }
}
.nxh { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 20px 20px 8px; }
.nxh h3 { margin: 0; color: #fff; font: 700 16px/1.3 var(--t); text-transform: uppercase; letter-spacing: .04em; }
.nxh h3 span { color: rgba(255, 255, 255, .6); font-weight: 500; text-transform: none; letter-spacing: 0; }
.nxs { display: flex; align-items: center; gap: 8px; padding: 6px 2px; border: 0; background: none; color: rgba(255, 255, 255, .75); font: 500 16px/1 var(--t); cursor: pointer; }
.nxs svg { width: 20px; height: 20px; fill: currentColor; }
.nxs.on { color: #1ed760; }
/* v11.111: the phone Queue sheet sized like Spotify's (points x --u): 9 pt in from the sides and 10 pt from the bottom,
   32 pt corners, a greyer, more solid glass; "Queue" 21 pt in sentence case, Clear all a grey pill, 16 / 14 pt rows */
:host([phone]) .qp.qu {
  left: calc(var(--u, 1) * 9px); right: calc(var(--u, 1) * 9px); bottom: calc(calc(var(--u, 1) * 10px) + max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)));
  border-radius: calc(var(--u, 1) * 32px); border: 1px solid rgba(255, 255, 255, .14); background: rgba(40, 40, 42, .72);
  -webkit-backdrop-filter: blur(24px) saturate(1.3); backdrop-filter: blur(24px) saturate(1.3);
}
:host([phone]) .qresize { height: calc(var(--u, 1) * 20px); }
:host([phone]) .qresize::before { width: calc(var(--u, 1) * 34px); height: calc(var(--u, 1) * 4px); background: rgba(255, 255, 255, .35); }
:host([phone]) .qu .qh { padding: calc(var(--u, 1) * 22px) calc(var(--u, 1) * 14px) calc(var(--u, 1) * 6px) calc(var(--u, 1) * 15px); }
:host([phone]) .qtop .qt1 { font: 700 calc(var(--u, 1) * 21px)/1.25 var(--t); text-transform: none; letter-spacing: -.01em; }
:host([phone]) .qtop .qclr { padding: calc(var(--u, 1) * 8px) calc(var(--u, 1) * 17px); border-radius: 999px; background: rgba(255, 255, 255, .12); color: #fff; font: 600 calc(var(--u, 1) * 15px)/1.2 var(--t); }
:host([phone]) .qu .npc { gap: calc(var(--u, 1) * 14px); margin: calc(var(--u, 1) * 10px) calc(var(--u, 1) * 14px) calc(var(--u, 1) * 4px); padding: calc(var(--u, 1) * 12px); border-radius: calc(var(--u, 1) * 14px); }
:host([phone]) .qu .npc .art { width: calc(var(--u, 1) * 96px); height: calc(var(--u, 1) * 62px); border-radius: calc(var(--u, 1) * 6px); }
:host([phone]) .qu .npc .k { font: 600 calc(var(--u, 1) * 11px)/1.4 var(--t); letter-spacing: .06em; color: rgba(255, 255, 255, .7); }
:host([phone]) .qu .npc .ti { font: 500 calc(var(--u, 1) * 16px)/1.3 var(--t); }
:host([phone]) .qu .npc .ar { font: 500 calc(var(--u, 1) * 14px)/1.3 var(--t); color: rgba(255, 255, 255, .6); }
:host([phone]) .queue-summary { margin: calc(var(--u, 1) * 6px) calc(var(--u, 1) * 24px) calc(var(--u, 1) * 4px); font: 500 calc(var(--u, 1) * 13px)/1.4 var(--t); color: rgba(255, 255, 255, .6); }
:host([phone]) .nxh { margin: calc(var(--u, 1) * 14px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 6px) calc(var(--u, 1) * 24px); }
:host([phone]) .nxh h3 { font: 700 calc(var(--u, 1) * 16px)/1.3 var(--t); text-transform: none; letter-spacing: 0; }
:host([phone]) .nxs { font: 500 calc(var(--u, 1) * 14px)/1 var(--t); gap: calc(var(--u, 1) * 6px); }
:host([phone]) .nxs svg { width: calc(var(--u, 1) * 18px); height: calc(var(--u, 1) * 18px); }
:host([phone]) .qu .ql .row { gap: calc(var(--u, 1) * 12px); padding: calc(var(--u, 1) * 7px) calc(var(--u, 1) * 14px) calc(var(--u, 1) * 7px) calc(var(--u, 1) * 15px); }
:host([phone]) .qu .ql .row .art { width: calc(var(--u, 1) * 66px); height: calc(var(--u, 1) * 42px); }
:host([phone]) .qu .ql .row .ti { font: 500 calc(var(--u, 1) * 16px)/1.3 var(--t); }
:host([phone]) .qu .ql .row .ar { margin-top: calc(var(--u, 1) * 3px); font: 500 calc(var(--u, 1) * 14px)/1.3 var(--t); color: rgba(255, 255, 255, .6); }
:host([phone]) .qu .ql .row .du { font: 500 calc(var(--u, 1) * 14px)/1 var(--t); }
:host([phone]) .qmini { grid-template-columns: calc(var(--u, 1) * 46px) minmax(0, 1fr) auto auto auto; padding: calc(var(--u, 1) * 10px) calc(var(--u, 1) * 15px) calc(var(--u, 1) * 14px); }
:host([phone]) .qmini .art { width: calc(var(--u, 1) * 46px); height: calc(var(--u, 1) * 46px); }
:host([phone]) .qmini .ti { font: 500 calc(var(--u, 1) * 15px)/1.3 var(--t); }
:host([phone]) .qmini .ar { font: 500 calc(var(--u, 1) * 13px)/1.3 var(--t); }
:host([phone]) .qmini button { width: calc(var(--u, 1) * 40px); height: calc(var(--u, 1) * 40px); }
:host([phone]) .qmini button svg { width: calc(var(--u, 1) * 22px); height: calc(var(--u, 1) * 22px); }
:host([phone]) .qmini .mpp { width: calc(var(--u, 1) * 38px); height: calc(var(--u, 1) * 38px); }
:host([phone]) .qmini .mbar { left: calc(var(--u, 1) * 76px); right: calc(var(--u, 1) * 15px); bottom: calc(var(--u, 1) * 6px); height: calc(var(--u, 1) * 3px); }
/* little live bars (Playing): move while the music plays */
.eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
.eq i { width: 2.5px; height: 40%; border-radius: 1px; background: currentColor; }
.eq.on i { animation: c3d-eq .9s ease-in-out infinite alternate; }
.eq i:nth-child(2) { animation-delay: -.3s; } .eq i:nth-child(3) { animation-delay: -.6s; } .eq i:nth-child(4) { animation-delay: -.15s; }
@keyframes c3d-eq { from { height: 25%; } to { height: 100%; } }
@media (prefers-reduced-motion: reduce) { .eq.on i { animation: none; height: 70%; } }
/* the queue sheet's mini player */
:host([phone]) .qmini { display: grid; grid-template-columns: 60px minmax(0, 1fr) auto auto auto; align-items: center; gap: 14px; position: relative; flex: none;
  padding: 12px 18px 16px; }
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
.qmini .mopen { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; border-radius: 0; }
.qmini .mopen:focus-visible { outline: 2px solid #fff; outline-offset: -3px; }
.qmini :is(.mpv, .mpp, .mnx) { position: relative; z-index: 2; }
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
/* v11.114: the Connect sheet the same width, bottom gap, corners and glass as the Queue sheet (9 / 10 pt x --u); it
   covers the bottom buttons like the queue does, so they are hidden and the dim reaches the bottom */
:host([phone]) .qp.cp {
  left: calc(var(--u, 1) * 9px); right: calc(var(--u, 1) * 9px); bottom: calc(calc(var(--u, 1) * 10px) + max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)));
  height: min(68%, calc(100% - calc(var(--u, 1) * 10px) - max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)) - 40px));
  border-radius: calc(var(--u, 1) * 32px); border: 1px solid rgba(255, 255, 255, .14); background: rgba(40, 40, 42, .72);
  -webkit-backdrop-filter: blur(24px) saturate(1.3); backdrop-filter: blur(24px) saturate(1.3);
}
:host([phone][view="connect"]) .qdim { bottom: 0; }
:host([phone][view="connect"]) .ctl .ext { visibility: hidden; pointer-events: none; }
:host([phone]) .cp .row.dev.cur { margin: 0 12px; padding: 14px 18px; border-radius: 14px; background: rgba(30, 215, 96, .16); }
:host([phone]) .cp .row.dev.cur .ic, :host([phone]) .cp .row.dev.cur .ar, :host([phone]) .cp .row.dev.cur .end { color: #1ed760; }
:host([phone]) .cp .row.dev.cur .ti { color: #fff; }
:host([phone]) .cp .row.dev.cur .ic { width: 44px; height: 44px; border-radius: 10px; background: rgba(30, 215, 96, .18); }
/* v11.109: the phone Connect sheet laid out like Spotify's: "Connect" alone at the top left (no icon, no ✕: drag the
   handle down to close), the current device a grey card, the others plain rows with an outlined icon */
:host([phone]) .cp .cic, :host([phone]) .cp .qx, :host([phone]) .cp .qh .qx, :host([spx]) .cp .qx { display: none !important; }
/* v11.110: sizes measured from Spotify's sheet in points, x --u (the card's Spotify scale) */
:host([phone]) .cp .qh { padding: calc(var(--u, 1) * 20px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 14px) calc(var(--u, 1) * 27px); }
:host([phone]) .cp .ttl { margin: 0; font: 700 calc(var(--u, 1) * 21px)/1.2 var(--t); letter-spacing: -.01em; }
:host([phone]) .cp .row.dev.cur { margin: 0 calc(var(--u, 1) * 16px) calc(var(--u, 1) * 6px); padding: calc(var(--u, 1) * 18px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 18px) calc(var(--u, 1) * 15px); gap: calc(var(--u, 1) * 12px); border-radius: calc(var(--u, 1) * 14px); background: rgba(255, 255, 255, .1); }
:host([phone]) .cp .row.dev.cur .tx { order: 1; min-width: 0; }
:host([phone]) .cp .row.dev.cur .ic { order: 2; width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); border-radius: 0; background: none; color: #1ed760; }
:host([phone]) .cp .row.dev.cur .ic svg { width: calc(var(--u, 1) * 42px); height: calc(var(--u, 1) * 42px); }
:host([phone]) .cp .row.dev.cur .ti { color: #fff; font: 700 calc(var(--u, 1) * 26px)/1.15 var(--t); letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
:host([phone]) .cp .row.dev.cur .ar { display: flex; align-items: center; gap: calc(var(--u, 1) * 6px); margin-top: calc(var(--u, 1) * 8px); color: #1ed760; font: 500 calc(var(--u, 1) * 14px)/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
:host([phone]) .cp .row.dev.cur .ar .eq { flex: none; display: inline-flex; align-items: flex-end; gap: calc(var(--u, 1) * 2px); height: calc(var(--u, 1) * 11px); }
/* v11.113: the song line slides back and forth when it is too long (_pingPong) */
:host([phone]) .cp .cmq { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
:host([phone]) .cp .cmq > span { display: inline-block; }
:host([phone]) .cp .cmq.on { text-overflow: clip;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 12px), transparent); mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 12px), transparent); }
:host([phone]) .cp .cmq.on > span { animation: c3d-pp var(--s, 6s) ease-in-out infinite alternate; will-change: transform; }
/* v11.123: the same back-and-forth for any one-line text (.ppx, _pingPongText) */
.ppx > span { display: inline-block; }
.ppx.on { text-overflow: clip; -webkit-mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 12px), transparent); mask-image: linear-gradient(90deg, transparent, #000 6px, #000 calc(100% - 12px), transparent); }
.ppx.on > span { animation: c3d-pp var(--s, 6s) ease-in-out infinite alternate; will-change: transform; }
@media (prefers-reduced-motion: reduce) { .ppx.on > span { animation: none; } .ppx.on { text-overflow: ellipsis; -webkit-mask-image: none; mask-image: none; } }
@keyframes c3d-pp { 0%, 18% { transform: translateX(0); } 82%, 100% { transform: translateX(var(--d, 0)); } }
@media (prefers-reduced-motion: reduce) { :host([phone]) .cp .cmq.on > span { animation: none; } :host([phone]) .cp .cmq.on { text-overflow: ellipsis; } }
:host([phone]) .cp .row.dev.cur .ar .eq i { width: calc(var(--u, 1) * 2.5px); }
:host([phone]) .cp .row.dev:not(.cur) { gap: calc(var(--u, 1) * 14px); padding: calc(var(--u, 1) * 13px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 13px) calc(var(--u, 1) * 28px); }
:host([phone]) .cp .row.dev:not(.cur) .ic { width: calc(var(--u, 1) * 22px); height: calc(var(--u, 1) * 22px); color: rgba(255, 255, 255, .75); }
:host([phone]) .cp .row.dev:not(.cur) .ic svg { width: calc(var(--u, 1) * 22px); height: calc(var(--u, 1) * 22px); }
:host([phone]) .cp .row.dev:not(.cur) .ti { font: 500 calc(var(--u, 1) * 15.5px)/1.3 var(--t); color: #fff; }
:host([phone]) .cp .row.dev:not(.cur) .ar { margin-top: calc(var(--u, 1) * 2px); font: 500 calc(var(--u, 1) * 13.5px)/1.3 var(--t); color: rgba(255, 255, 255, .6); }
/* v11.132: measured against Spotify's sheets (iPhone screenshots, pt x --u): Connect title 20 pt, 18 pt in and 30 pt
   under the sheet's top; the current-device card 7 pt in from the sheet's sides, name 24 pt; device rows 9 pt further left
   with a 5 pt icon gap. Queue: the title 15 pt in and 17 pt down with "Playing …" under it, Clear all a 30 pt pill, artists 13 pt */
:host([phone]) .cp .qh { padding: calc(var(--u, 1) * 30px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 11px) calc(var(--u, 1) * 18px); }
:host([phone]) .cp .ttl { font-size: calc(var(--u, 1) * 20px); }
:host([phone]) .cp .row.dev.cur { margin: 0 calc(calc(var(--u, 1) * 7px) - 8px) calc(var(--u, 1) * 6px); padding: calc(var(--u, 1) * 15px) calc(var(--u, 1) * 20px) calc(var(--u, 1) * 16.5px) calc(var(--u, 1) * 16px); }
:host([phone]) .cp .row.dev.cur .ti { font-size: calc(var(--u, 1) * 24px); }
:host([phone]) .cp .row.dev:not(.cur) { gap: calc(var(--u, 1) * 5px); padding-left: calc(var(--u, 1) * 20px); }
:host([phone]) .qu .qh { padding: calc(var(--u, 1) * 17px) calc(var(--u, 1) * 14px) calc(var(--u, 1) * 6px) calc(var(--u, 1) * 15px); }
:host([phone]) .qtop { padding-inline: 0; }
:host([phone]) .qtop .qtt { display: flex; flex-direction: column; gap: calc(var(--u, 1) * 2px); }
:host([phone]) .qtop .qt2 { color: rgba(255, 255, 255, .7); font: 500 calc(var(--u, 1) * 14px)/1.3 var(--t); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
:host([phone]) .qtop .qt2[hidden] { display: none; }
:host([phone]) .qtop .qclr { display: grid; place-items: center; height: calc(var(--u, 1) * 30px); padding: 0 calc(var(--u, 1) * 16px); }
:host([phone]) .qu .ql .row .ar { font-size: calc(var(--u, 1) * 13px); }
:host([phone]) .qtop .qt2 b { color: #fff; font-weight: 500; }
:host([phone]) .qtop .qt3 { display: flex; align-items: center; gap: calc(var(--u, 1) * 5px); min-width: 0; color: #1ed760; font: 500 calc(var(--u, 1) * 14px)/1.3 var(--t); }
:host([phone]) .qtop .qt3[hidden] { display: none; }
:host([phone]) .qtop .qt3 svg { flex: none; width: calc(var(--u, 1) * 15px); height: calc(var(--u, 1) * 15px); fill: currentColor; }
:host([phone]) .qtop .qt3 span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* v11.133: "Next up" and the upcoming count start in line with the "Queue" title (15 pt in; the list has 8 px padding) */
:host([phone]) .qu .nxh { margin-left: calc(calc(var(--u, 1) * 15px) - 8px); }
:host([phone]) .qu .queue-summary { margin-left: calc(calc(var(--u, 1) * 15px) - 8px); }
/* v11.133: the Connect sheet scrolls up and down only (the current-device card's sliding song line and its edge margins
   could make it scroll sideways) */
:host([phone]) .cp .ql { overflow-x: hidden; overscroll-behavior-x: none; touch-action: pan-y; }
/* v11.134: second pass against Spotify's screenshots. Queue: title 4.5 pt lower, the Clear all pill level with the title
   (not centred on the three lines), "Next up" / count exactly under the title (the list has no side padding). Connect:
   title 2 pt lower, the device card 7 pt in from the sheet, device names 3.5 pt further from their icons. No scroll bars
   in either sheet. The Connect sheet swipes up to full height like the queue (connect-expanded). */
:host([phone]) .qu .qh { padding-top: calc(var(--u, 1) * 21.5px); }
:host([phone]) .qtop { align-items: start; }
:host([phone]) .qtop .qtt { gap: calc(var(--u, 1) * 1px); }
:host([phone]) .qtop .qclr { margin-top: calc(var(--u, 1) * -2px); }
:host([phone]) .qu .nxh, :host([phone]) .qu .queue-summary { margin-left: calc(var(--u, 1) * 15px); }
/* v11.140: Shuffle ends at the same right edge as the songs' lengths (the rows' 14 pt right padding, no button padding) */
:host([phone]) .qu .nxh { margin-right: calc(var(--u, 1) * 14px); }
:host([phone]) .qu .nxs { padding-inline: 0; }
:host([phone]) .cp .qh { padding-top: calc(var(--u, 1) * 32px); }
:host([phone]) .cp .row.dev.cur { margin: 0 calc(var(--u, 1) * 7px) calc(var(--u, 1) * 6px); }
:host([phone]) .cp .row.dev:not(.cur) { gap: calc(var(--u, 1) * 8.5px); }
:host(:is([phone], [land])) .qp .ql { scrollbar-width: none; } /* v11.135: sideways too */
/* v11.141: sideways Queue sheet: the song text takes the free width, so every length sits at the right end */
:host([land]) .qu .ql .row .tx { flex: 1; min-width: 0; }
:host([land]) .qu .ql .row .du { margin-left: auto; text-align: right; }
:host(:is([phone], [land])) .qp .ql::-webkit-scrollbar { display: none; }
:host([phone][connect-expanded]) .qp.cp { height: calc(100% - calc(var(--u, 1) * 10px) - max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)) - 8px - var(--c3d-safe-top, 0px)); }
:host([home][phone][connect-expanded]) .qp.cp { height: calc(100% - var(--c3d-nav-h, 0px) - calc(var(--u, 1) * 10px) - 8px - var(--c3d-safe-top, 0px)); }
:host([phone][view="connect"]) .qp.cp { transition: height .32s cubic-bezier(.2, .8, .2, 1), transform .32s cubic-bezier(.2, .8, .2, 1), opacity .25s ease; }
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
:host([phone]:not([fs])[view="lyrics"]) .np .art { width: 64px; height: 64px; }
:host([phone]:not([fs])[view="lyrics"]) .np .ti { font-size: 21px; }
:host([phone]:not([fs])[view="lyrics"]) .np .ar { font-size: 17px; }
:host([phone]:not([fs])[view="lyrics"]) .np { margin-bottom: 12px; }
:host([phone]:not([fs])[view="lyrics"]) .ctl .pp { width: 72px; height: 72px; }
:host([phone]:not([fs])[view="lyrics"]) .ext { margin-top: 12px; }

/* ---------- v11.2: phone held sideways (attribute land: touch screen, card short and wide) ----------
   Top bar across, the cassette on the left half, and on the right: the song row (with Share), the progress bar,
   the buttons, and a bottom row where Lyrics shows the current line and Connect shows the device name.
   Queue, Connect and lyrics open on the right half, above the bottom row. */
.ext .pl, .np .shr { display: none; }
:host([land]) .top {
  display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; align-items: center; position: absolute; z-index: 3; left: 0; right: 0; top: 0;
  padding: calc(4px + var(--c3d-safe-top, 0px)) calc(14px + var(--c3d-padr, 0px)) 0 calc(14px + var(--c3d-padl, 0px)); color: #fff; pointer-events: none;
}
:host([land]:not([fs])) .top .tdn { display: none; }
/* v11.126: sideways full screen: the ⌄ (exit) top left in the same 48 px column as the ⋯ top right, so the two line up;
   both fade with the controls */
:host([land][fs]) .top .tdn { grid-column: 1; justify-self: start; }
:host([land][fs]) .top .more { grid-column: 3; justify-self: end; }
:host([land][fs]) .top :is(.tdn, .tt, .more) { transition: opacity .25s ease, visibility 0s; }
/* v11.128: hidden until a tap shows them for 4 s (ltop, _revealLandTop) */
:host([land][fs]:not([ltop])) .top :is(.tdn, .tt, .more) { opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s; }
:host([land]) .top .tt { grid-column: 2; }
:host([land]) .top .t2 { display: flex; align-items: center; justify-content: center; gap: 8px; }
:host([land]) .top .t2::before { content: ""; flex: none; width: 13px; height: 16px; background: #1ed760;
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 2v16h10V4zm5 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM12 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'/%3E%3C/svg%3E") center / contain no-repeat; }
:host([land]) .top .t2:empty::before { display: none; }
/* v11.56: when the header shows the album's title, its icon is in white (v11.59: mdi:playlist-music-outline) */
:host([land]) .top.album .t2::before {
  width: 17px; height: 17px; background: rgba(255, 255, 255, .9);
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M15,6H3V8H15V6M15,10H3V12H15V10M3,16H11V14H3V16M17,6V14.18C16.69,14.07 16.35,14 16,14A3,3 0 0,0 13,17A3,3 0 0,0 16,20A3,3 0 0,0 19,17V8H22V6H17M16,18A1,1 0 0,1 15,17A1,1 0 0,1 16,16A1,1 0 0,1 17,17A1,1 0 0,1 16,18Z'/%3E%3C/svg%3E") center / contain no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill-rule='evenodd' d='M15,6H3V8H15V6M15,10H3V12H15V10M3,16H11V14H3V16M17,6V14.18C16.69,14.07 16.35,14 16,14A3,3 0 0,0 13,17A3,3 0 0,0 16,20A3,3 0 0,0 19,17V8H22V6H17M16,18A1,1 0 0,1 15,17A1,1 0 0,1 16,16A1,1 0 0,1 17,17A1,1 0 0,1 16,18Z'/%3E%3C/svg%3E") center / contain no-repeat;
}
:host([land]) .top.one .t2::before { display: none; }
:host([land]) .lyr { display: none; }
:host([land]) .ctl {
  display: flex; flex-direction: column; justify-content: center; gap: 0; background: none; transform: none;
  left: 51%; right: calc(clamp(12px, 2.6cqw, 22px) + var(--c3d-padr, 0px)); top: var(--c3d-top-h, 56px); bottom: 0; justify-content: safe center;
  padding: 0 0 calc(8px + max(env(safe-area-inset-bottom, 0px), var(--c3d-bot, 0px)));
}
:host([land]) .np { order: 1; width: 100%; gap: 18px; margin-bottom: 16px; justify-self: auto; }
:host([land]) .np .art { width: 76px; height: 76px; border-radius: 6px; }
:host([land]) .np .tx { flex: 1; }
:host([land]) .np .ti { font: 700 24px/1.25 var(--t); }
:host([land]) .np .ar { font: 500 19px/1.3 var(--t); }
:host([land]) .np .q { display: none; }
:host([land]) .np .dev { display: flex; align-items: center; gap: 6px; margin-top: 3px; font: 600 16px/1.35 var(--t); }
:host([land]) .np .dev[hidden] { display: none; }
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
:host([land]) .ctl .sh.on, :host([land]) .ctl .rp.on { color: #1ed760; }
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
/* v11.118: the controls box covers the right half above the lyrics card, so it caught taps on the card's full-screen
   button. With lyrics open only its bottom row takes taps; the rest lets them through to the card. */
:host([land][view="lyrics"]) .ctl, :host([land][view="lyrics"]) .ctl.show { pointer-events: none; }
:host([land][view="lyrics"]) .ctl .ext, :host([land][view="lyrics"]) .ctl .npx { pointer-events: auto; } /* v11.119: .npx too (the microphone that closes lyrics) */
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
  :host([land]) .np { margin-bottom: 8px; gap: 10px; }
  :host([land]) .np .art { width: clamp(44px, 8cqw, 56px); height: clamp(44px, 8cqw, 56px); }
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
  :host([land]) .ctl .ext .mic { min-width: 68px; }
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
:host([phone][fs][fs-lyrics-expanded]) .ctl.show {
  opacity: 0; visibility: hidden; pointer-events: none; transition: none;
}
:host([phone][fs][fs-lyrics-expanded]) .lyv {
  inset-inline: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  border-radius: 14px; overflow: hidden;
  background: var(--c3d-lyf-bg, rgb(122, 60, 200));
}
:host([phone][fs]) .lyv .one { display: none; }
.lyv-card-title { display: none; }
:host([phone][fs][fs-lyrics-expanded]) .lyv-card-title {
  display: block; position: absolute; inset-block-start: 16px; inset-inline-start: 16px;
  margin: 0; color: #fff; font: 700 17px/1.3 var(--t);
}
:host([phone][fs][fs-lyrics-expanded]) .lyv .sc {
  display: block; inset: 56px 0 0; padding: 0 16px 40px;
  touch-action: pan-y; background: transparent;
  --fade: linear-gradient(#000 calc(100% - 36px), transparent);
  -webkit-mask-image: var(--fade); mask-image: var(--fade);
}
:host([phone][fs][fs-lyrics-expanded]) .lyv .ln {
  margin: 0 0 .55em; color: var(--c3d-lyf-up, rgba(0, 0, 0, .8));
  font: 700 24px/1.25 var(--t); letter-spacing: -.01em;
  text-shadow: none;
}
:host([phone][fs][fs-lyrics-expanded]) .lyv .ln.past { color: rgba(255, 255, 255, .8); }
:host([phone][fs][fs-lyrics-expanded]) .lyv .ln.cur,
:host([phone][fs][fs-lyrics-expanded]) .lyv.plain .ln { color: #fff; }
:host([phone][fs]) .lyv .lyx { top: 6px; right: 8px; width: 32px; height: 32px; }
:host([phone][fs][fs-lyrics-expanded]) .lyv .lyx { top: 10px; right: 16px; width: 36px; height: 36px; background: #0003; }
:host([phone][fs][fs-lyrics-expanded]) .lyv.synced::before { content: none; }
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
/* v11.108: sideways lyrics are a Spotify card like the phone's: the cover's colour, "Lyrics" and the full-screen
   button on one 36 px row (16 px in from the card's edges), lines below fading out only at the bottom */
:host([land]) .lyv { border-radius: 14px; overflow: hidden; background: var(--c3d-lyf-bg, rgb(122, 60, 200)); }
:host([land]) .lyv-card-title { display: block; position: absolute; top: 12px; left: 16px; margin: 0; color: #fff; font: 700 17px/36px var(--t); }
.lyv .lyc { display: none; }
/* v11.120: sideways the lyrics card is the size of the Queue sheet (the whole right half under the top bar) and has a
   ✕ that closes it instead of the full-screen button; the controls are hidden while it is open, as with the queue */
:host([land]) .lyv { top: var(--c3d-top-h, 56px); bottom: calc(12px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); }
:host([land][view="lyrics"]) .ctl { visibility: hidden; }
:host([land]) .lyv .lyx { display: none; }
:host([land]) .lyv .lyc { display: grid; place-items: center; position: absolute; z-index: 2; top: 12px; right: 12px; width: 36px; height: 36px; padding: 0;
  border: 0; border-radius: 50%; background: #0003; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
:host([land]) .lyv .lyc svg { width: 20px; height: 20px; fill: currentColor; }
:host([land]) .lyv .lyc:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* v11.121: both right-hand sheets line up with the cassette / cover / CD on the left: same top and bottom as its band,
   and the same gap from the right edge as it has from the left (set in _landFrame) */
:host([land]) .qp, :host([land]) .lyv {
  top: var(--c3d-land-t, var(--c3d-top-h, 56px)); bottom: var(--c3d-land-b, 12px);
  right: calc(var(--c3d-land-in, 22px) + var(--c3d-padr, 0px));
}
:host([land]) .lyv.synced::before { content: none; }
:host([land]) .lyv .sc {
  display: block; inset: 60px 0 0; padding: 0 16px 40px; background: transparent;
  --fade: linear-gradient(#000 calc(100% - 36px), transparent); -webkit-mask-image: var(--fade); mask-image: var(--fade);
}
:host([land]) .lyv .ln { margin: 0 0 .55em; color: var(--c3d-lyf-up, rgba(0, 0, 0, .8)); font: 700 22px/1.25 var(--t); letter-spacing: -.01em; text-shadow: none; }
:host([land]) .lyv .ln.past { color: rgba(255, 255, 255, .8); }
:host([land]) .lyv .ln.cur, :host([land]) .lyv.plain .ln { color: #fff; }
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
/* v11.48: the header floats over the lines (they scroll under it) and fades out like the player's top bar */
.lfh { position: absolute; left: 0; right: 0; top: 0; z-index: 1; display: grid; grid-template-columns: 48px minmax(0, 1fr) 48px; align-items: center; gap: 8px; padding: calc(10px + var(--c3d-safe-top, 0px)) 14px 4px; }
.lyf button { display: grid; place-items: center; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.lyf button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.lfh {
  background: linear-gradient(180deg, var(--c3d-lyf-bg, rgb(122, 60, 200)) 60%, color-mix(in srgb, var(--c3d-lyf-bg, rgb(122, 60, 200)) 85%, transparent));
  transition: background-color .6s ease;
}
.lfh::after {
  content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 32px; pointer-events: none;
  background: linear-gradient(180deg, color-mix(in srgb, var(--c3d-lyf-bg, rgb(122, 60, 200)) 85%, transparent), transparent);
}
.lfh button { width: 48px; height: 48px; border-radius: 50%; }
.lfh button svg { width: 28px; height: 28px; fill: currentColor; }
.lft { min-width: 0; text-align: center; }
.lft b, .lft span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lft b { font: 700 16px/1.3 var(--t); }
.lft span { font: 500 15px/1.3 var(--t); color: rgba(255, 255, 255, .9); }
.lfsc {
  flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none;
  padding: calc(90px + var(--c3d-safe-top, 0px)) 28px 45cqh; /* v11.48: room for the floating header */
  --fade: linear-gradient(#000 90%, transparent); -webkit-mask-image: var(--fade); mask-image: var(--fade); /* v11.48: the top fade is the header's */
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
.pgsleeve .sleeve-body { flex-wrap: nowrap; align-items: center; gap: 12px; }
.pgsleeve .sleeve-cover { flex: none; width: clamp(48px, 18cqw, 72px); margin: 0; border-radius: 6px; }
.pgsleeve .sleeve-details { flex: 1; min-width: 0; display: grid; gap: 3px; }
.pgsleeve .sleeve-title { margin: 0; font: 700 16px/1.25 var(--t); }
.pgsleeve .sleeve-artist { margin: 0; font: 500 13px/1.35 var(--t); overflow-wrap: anywhere; }
.pgsleeve .sleeve-status, .pgsleeve .sleeve-tracks { font: 500 13px/1.4 var(--t); }
.pgsleeve .sleeve-status { margin: 10px 0 0; }
.pgsleeve .sleeve-tracks li { padding-block: 7px; }
.pgc button { font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.pgc button:focus-visible, .pgl:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* lyrics card: the cover's colour, like the full-screen lyrics */
.pgartist-cover { display: block; width: 100%; margin: 0 0 12px; }
.pgartist-cover img { display: block; width: auto; max-width: 100%; max-height: 220px; border-radius: 8px; }
.pgartist-name { margin: 0; font: 700 20px/1.25 var(--t); }
.pgartist-bio { margin: 8px 0; color: #ddd; font: 400 15px/1.5 var(--t); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; overflow: hidden; }
.pgartist-source { color: #fff; font: 600 13px var(--t); text-underline-offset: 3px; }
.ctl .artist-info-toggle {
  flex: none; width: 36px; height: 36px; border-radius: 50%; color: rgba(255, 255, 255, .8);
}
.ctl .artist-info-toggle:hover, .ctl .artist-info-toggle[aria-expanded="true"] { color: #fff; background: rgba(255,255,255,.12); }
.ctl .artist-info-toggle svg { width: 22px; height: 22px; }
.artist-info-panel {
  position: absolute; z-index: 9; left: clamp(12px, 4cqw, 32px);
  bottom: calc(var(--c3d-ctl-h, 120px) + 6px); width: min(360px, calc(100% - 24px));
  max-height: max(100px, calc(100% - var(--c3d-ctl-h, 120px) - 18px)); overflow-y: auto;
  padding: 14px 16px; border-radius: 12px; background: #27222a; color: #fff; box-shadow: 0 12px 32px #0008;
}
.artist-info-panel .pgartist-bio { display: block; }
.artist-info-panel .pgartist-cover img { max-height: 150px; }
.artist-info-close {
  display: grid; place-items: center; width: 32px; height: 32px; padding: 0;
  border: 0; border-radius: 50%; background: rgba(255,255,255,.1); color: #fff; cursor: pointer;
}
.artist-info-close svg { width: 18px; height: 18px; fill: currentColor; }
.pgl { background: var(--c3d-lyf-bg, rgb(122, 60, 200)) !important; cursor: pointer; outline: none; transition: background-color .6s ease; }
.pglx { display: grid; place-items: center; width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .2); color: #fff; }
.pglx svg { width: 18px; height: 18px; fill: currentColor; }
.pglb { position: relative; height: 236px; overflow: hidden; --fade: linear-gradient(#000 78%, transparent); -webkit-mask-image: var(--fade); mask-image: var(--fade); }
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
.hmain { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; min-height: 0; }
:host([home]:not([phone])) .hmain { container-type: inline-size; }
.hmpanel { display: none; }
.can-pin { position: relative; }
.hmtile-play { position: absolute; inset: 0; z-index: 1; border: 0; border-radius: inherit; background: transparent; cursor: pointer; }
.hmtile-play:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
@container cassette-card (min-width: 900px) {
  :host([home]:not([phone])) .hmpanel {
    display: flex; flex: 0 0 clamp(240px, 24cqw, 320px); flex-direction: column; gap: 8px; min-width: 0; /* v11.81: wider, Spotify's */
    margin-left: calc(8px - clamp(18px, 3cqw, 36px));
    margin-right: 14px; padding: 10px 8px;
    border-radius: 12px; background: rgba(18, 18, 18, .78); /* v11.84: see-through like the Queue sheet */
    -webkit-backdrop-filter: blur(22px) saturate(1.3); backdrop-filter: blur(22px) saturate(1.3);
  }
  :host([home]:not([phone])) .hmpanel.collapsed { flex-basis: 72px; padding-inline: 8px; }
  :host([home]:not([phone])) .hmp { display: none; }
}
.hm-pin-info { display: flex; align-items: center; gap: 4px; min-width: 0; }
.hm-pin-info > div { flex: 1; min-width: 0; }
.hmc .hm-pin-info, .hmbgrid .hm-pin-info { align-items: flex-start; margin-top: 8px; }
.hmc .hm-pin-info .hmt, .hmbgrid .hm-pin-info b { margin-top: 0; }
.hmq .hm-pin-info { flex: 1; padding-inline-end: 4px; }
.hmq .hm-pin-info .hmt { padding-inline-end: 0; }
.home .hm-pin-info > .hmpin {
  position: relative; z-index: 2; display: grid; place-items: center; flex: none;
  width: 30px; height: 32px; min-height: 32px; padding: 0; border-radius: 6px;
  color: #fff; background: transparent;
}
.home :is(.hmc, .hmbgrid article) .hm-pin-info > .hmpin { align-items: start; }
.home .hm-pin-info > .hmpin[aria-pressed="true"] { color: #1ed760; }
.home .hmpin .pin-plus-mark { stroke: #aaa; }
@media (hover: hover) {
  .home .hmpin:hover .pin-plus-mark { stroke: #fff; }
}
.home .hmpin svg { display: block; width: 20px; height: 20px; fill: currentColor; }
:host([home][phone]) .home .hmpin[aria-pressed="true"] svg { width: 12px; height: 12px; }
:host([home]:not([phone])) .hmq:has(> .hmtile-play-now) > .hm-pin-info { padding-inline-end: 48px; }
/* v11.81: the top grid's names get the whole tile; its pin button shows over it on hover (or once pinned) */
:host([home]:not([phone])) .hmq .hm-pin-info { padding-inline-end: 8px; }
:host([home]:not([phone])) .hmq .hm-pin-info > .hmpin {
  position: absolute; right: 52px; top: 50%; transform: translateY(-50%); opacity: 0; transition: opacity .15s;
}
:host([home]:not([phone])) .hmq:is(:hover, :focus-within) .hm-pin-info > .hmpin,
:host([home]:not([phone])) .hmq .hm-pin-info > .hmpin[aria-pressed="true"] { opacity: 1; }
.hmpanel button, .hmpin {
  border: 0; border-radius: 6px; color: inherit; background: transparent; cursor: pointer;
}
.hmpanel button:hover { background: rgba(255, 255, 255, .08); }
.hmpanel .hmpanel-device { color: #1ed760; }
.hmpanel button:focus-visible, .hmpin:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hmpanel-head, .hmpin-play, .hmpanel-device { display: flex; align-items: center; gap: 8px; min-width: 0; }
.hmpanel-head { justify-content: space-between; min-height: 38px; padding: 0 5px; color: #f0ebf3; font-size: 15px; }
.hmpanel-toggle, .hmpin-remove { display: grid; place-items: center; flex: none; width: 26px; height: 28px; padding: 0; }
.hmpanel svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
.hmpanel-toggle svg { transform: rotate(90deg); }
.hmpanel.collapsed .hmpanel-toggle svg { transform: rotate(-90deg); }
.hmpanel.collapsed .hmpanel-head { justify-content: center; }
.hmpanel.collapsed :is(.hmpanel-head b, .hmpin-details, .hmpanel-device span) { display: none; }
.hmpin-note { margin: 0; color: #c5bac9; font-size: 12px; }
.hmpin-note:empty { display: none; }
.hmpanel.collapsed .hmpin-note { font-size: 10px; overflow-wrap: anywhere; }
.hmpins { flex: 1 1 auto; overflow-y: auto; margin: 0; padding: 2px; scrollbar-width: thin; list-style: none; }
.hmpins li { position: relative; display: flex; align-items: center; gap: 2px; margin-bottom: 4px; }
.hmpanel.collapsed .hmpins li { margin-bottom: 8px; }
.hmpin-play { flex: 1 1 auto; gap: 10px; min-height: 54px; padding: 5px; text-align: left; }
.hmpanel.collapsed .hmpin-play { justify-content: center; padding: 3px; }
.hmpin-art { position: relative; display: grid; place-items: center; flex: none; width: 44px; height: 44px; overflow: hidden; border-radius: 5px; background: #33263d; }
.hmpin-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hmpin-details { display: grid; gap: 3px; min-width: 0; }
.hmpin-name { font: 600 14px/1.2 var(--t); }
.hmpin-type { color: #b3a9b8; font: 500 12px/1.2 var(--t); }
.hmpin-name, .hmpanel-device span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hmpin-remove { opacity: 0; }
.hmpins li:hover .hmpin-remove, .hmpins li:focus-within .hmpin-remove { opacity: 1; }
.hmpanel.collapsed .hmpin-remove { position: absolute; top: 0; right: 0; width: 18px; height: 18px; opacity: 0; }
.hmpanel.collapsed li:hover .hmpin-remove, .hmpanel.collapsed li:focus-within .hmpin-remove { opacity: 1; }
.hmpanel-device { width: 100%; padding: 8px; text-align: left; }
.hmpanel.collapsed .hmpanel-device { justify-content: center; }
.hmpin-play.busy { opacity: .65; }
/* v11.81: Your Library, Spotify's */
.hmpanel .hmpanel-device { display: none; }
.hmpanel .hmpanel-head { min-height: 40px; padding: 0 4px; }
.hmpanel .hmpanel-toggle { display: flex; align-items: center; gap: 12px; width: auto; height: 40px; padding: 0 8px; color: #b3b3b3; font: 700 16px var(--t); }
.hmpanel .hmpanel-toggle:hover { color: #fff; background: none; }
.hmpanel .hmpanel-toggle svg { width: 24px; height: 24px; transform: none; }
.hmpanel.collapsed .hmpanel-toggle svg { transform: none; }
.hmpanel.collapsed .hmpanel-toggle b, .hmpanel.collapsed :is(.hmlib-chips, .hmlib-tools, .hmlib-pin) { display: none; }
.hmpanel.collapsed .hmpanel-toggle { padding: 0; width: 48px; justify-content: center; }
.hmpanel :is(.hmpanel-head, .hmlib-chips, .hmlib-tools, .hmpin-note) { flex: none; } /* only the list shrinks */
.hmlib-chips { display: flex; gap: 8px; padding: 2px 4px; overflow-x: auto; scrollbar-width: none; }
.hmlib-chips::-webkit-scrollbar { display: none; }
.hmpanel .hmlib-chips button {
  flex: none; height: 32px; padding: 0 12px; border-radius: 16px; background: rgba(255, 255, 255, .1); color: #fff; font: 500 14px var(--t); white-space: nowrap;
}
.hmpanel .hmlib-chips button:hover { background: rgba(255, 255, 255, .16); }
.hmpanel .hmlib-chips button[aria-pressed="true"] { background: #fff; color: #000; }
.hmpanel .hmlib-chips .hmlib-clear { display: grid; place-items: center; width: 32px; padding: 0; }
.hmlib-clear svg { width: 16px; height: 16px; }
.hmlib-tools { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 4px; min-height: 36px; }
.hmpanel .hmlib-find { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border-radius: 50%; color: #b3b3b3; }
.hmpanel .hmlib-find:hover { color: #fff; }
.hmlib-search {
  flex: 1; min-width: 0; height: 34px; padding: 0 10px; border: 0; border-radius: 4px; background: rgba(255, 255, 255, .1); color: #fff; font: 400 14px var(--t);
}
.hmlib-search[hidden], .hmlib-find[hidden] { display: none; }
.hmpanel .hmlib-sort { display: flex; align-items: center; gap: 8px; margin-inline-start: auto; height: 32px; padding: 0 8px; color: #b3b3b3; font: 400 14px var(--t); }
.hmpanel .hmlib-sort:hover { color: #fff; background: none; }
.hmpanel .hmlib-sort svg { width: 16px; height: 16px; }
.hmpanel .hmpins { padding: 0; }
.hmpanel .hmlib-row { display: flex; align-items: center; gap: 0; margin: 0; padding: 0 4px 0 8px; border-radius: 6px; }
.hmpanel .hmlib-row:hover { background: rgba(255, 255, 255, .07); }
.hmpanel.collapsed .hmlib-row { justify-content: center; padding: 4px 0; margin: 0; }
.hmpanel .hmpin-art { width: 48px; height: 48px; padding: 0; border-radius: 4px; cursor: pointer; }
.hmpanel .hmpin-art.hm-artist-cover { border-radius: 50%; }
.hmpanel .hmpin-art.hm-liked { background: linear-gradient(135deg, #450af5, #8e8ee5 60%, #c4efd9); color: #fff; }
.hmpanel .hmpin-art.hm-liked > svg { width: 20px; height: 20px; }
.hmlib-playicon { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .5); opacity: 0; transition: opacity .15s; }
.hmlib-playicon svg { width: 22px !important; height: 22px !important; fill: #fff; }
.hmlib-row:hover .hmlib-playicon, .hmpin-art:focus-visible .hmlib-playicon { opacity: 1; }
.hmpanel .hmlib-row .hmpin-play { min-height: 64px; padding: 8px 4px 8px 12px; background: none; }
.hmpanel.collapsed .hmlib-row .hmpin-play { display: none; }
.hmpanel .hmpin-name { font: 400 16px/1.3 var(--t); color: #fff; }
.hmpanel .hmpin-type { display: flex; align-items: center; gap: 6px; overflow: hidden; color: #b3b3b3; font: 400 14px/1.3 var(--t); white-space: nowrap; text-overflow: ellipsis; }
.hmlib-pinned { display: inline-grid; flex: none; color: #1ed760; }
.hmlib-pinned svg { width: 13px !important; height: 13px !important; }
.hmpanel .hmlib-row .hmlib-pin { flex: none; opacity: 0; }
.hmpanel .hmlib-row:hover .hmlib-pin, .hmpanel .hmlib-row .hmlib-pin:focus-visible { opacity: 1; }
.hmpanel .hmlib-pin { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; color: #fff; }
.hmpanel .hmlib-pin[aria-pressed="true"] { color: #1ed760; }
.hmpanel .hmlib-pin svg { width: 18px; height: 18px; }
.home::-webkit-scrollbar, .hmscroll::-webkit-scrollbar { display: none; }
:host([home][phone]) .home {
  display: flex; flex-direction: column; overflow: hidden;
  top: 0; padding-top: max(8px, var(--c3d-safe-top, 0px)); padding-bottom: 0;
}
:host([home][phone]) .top { display: none; }
:host([home][phone]) .hmh { display: none; }
.hmfixed { flex: none; min-width: 0; }
:host([home]) .hmscroll {
  flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding-bottom: 20px;
}
:host([home]) .top .tt { visibility: hidden; }
:host([home]) .pgc { visibility: hidden; }
:host([home]:not([phone])) .lyr { visibility: hidden; }
:host([phone]:not([fs])) .ctl .ext button:is(.mic, .qb, .cb, .fsb):not([hidden]) {
  display: flex; flex-direction: column; justify-content: center; gap: 3px;
}
:host([phone]:not([fs])) .ctl .ext button:is(.mic, .qb, .cb, .fsb):not([hidden])::after {
  content: attr(aria-label); position: static; display: block; width: auto; height: auto; margin: 0; background: none; font: 600 10px/1 var(--t); white-space: nowrap;
}
:host([home][phone]) .ctl .ext button.cb.away:not(.on) { color: #b3b3b3; } /* v11.74: grey like the others */
/* v11.74: the home screen's bottom bar: grey, white (filled icon) when on */
:host([home][phone]:not([fs])) .ctl .ext button:is(.mic, .qb, .cb, .fsb) { color: #b3b3b3; }
:host([home][phone]:not([fs])) .ctl .ext button:is(.mic, .qb, .cb, .fsb).on { color: #fff; }
.hmtools { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 16px 14px; }
.hmsearch-area { display: contents; }
:host([home][phone]) .hmsearch-area { display: flex; align-items: center; gap: 8px; margin: 12px 16px 14px; }
:host([home][phone]) .hmfixed { position: relative; z-index: 2; pointer-events: none; }
/* v11.48: the chips bar fades out over the page scrolling under it (the home screen's top colour, #1c1922) */
:host([home][phone]) .hmfixed:not([hidden]) { background: linear-gradient(180deg, #1c1922 60%, rgba(28, 25, 34, .85)); }
:host([home][phone]) .hmfixed:not([hidden])::after {
  content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 28px; pointer-events: none;
  background: linear-gradient(180deg, rgba(28, 25, 34, .85), rgba(28, 25, 34, 0));
}
:host([home][phone]) .hmfixed .hmtools { margin-bottom: 7px; }
:host([home][phone]) .hmfixed:not([hidden]) + .hmscroll { margin-top: -49px; padding-top: 49px; }
.hmfilterbar { display: contents; }
.hmfilters { display: flex; flex-wrap: wrap; gap: 6px; }
:host([home][phone]) .hmfilterbar {
  display: flex; gap: 6px; flex: 0 0 100%; min-width: 0; overflow-x: auto;
  overscroll-behavior-x: contain; scrollbar-width: none; padding: 3px; pointer-events: auto;
}
:host([home][phone]) .hmfilterbar::-webkit-scrollbar { display: none; }
:host([home][phone]) .hmfilters { flex: none; flex-wrap: nowrap; }
:host([home][phone]) .hmfilterbar button { flex: none; white-space: nowrap; }
:host([home][phone]) .hmrow { padding-inline-end: 0; }
:host([home][phone]) .hmrow .hmc { width: clamp(110px, 38%, 184px); }
:host([home][phone]) .hmrow.hmrow-filtered {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 12px;
  overflow: visible; padding-inline: 16px; scroll-snap-type: none;
}
:host([home][phone]) .hmrow.hmrow-filtered .hmc { width: 100%; min-width: 0; }
:host([home][phone]) .hmrow .hmc .hma { width: 100%; height: auto; aspect-ratio: 1; }
:host([home][phone]) .hmrow[data-shelf="featured"] { gap: 8px; padding-inline: 16px; }
:host([home][phone]) .hmrow[data-shelf="featured"] .hmc { width: calc((100% - 24px) / 4); }
:host([home][phone]) .hmrow[data-shelf="featured"] .hma { border-radius: 4px; }
:host([home][phone]) .hmrow[data-shelf="featured"] .hmt b { font-size: 12px; }
:host([home][phone]) .hmrow[data-shelf="featured"] .hmt span { font-size: 11px; }
:host([home][phone]) .hmrow[data-shelf="featured"] .hm-pin-info > .hmpin {
  width: 22px; padding-top: 2px;
}
:is(.hmtools, .hmsearch-area, .hmsearch-wrap) button, .hmsearch { min-height: 36px; padding: 0 12px; border: 0; border-radius: 18px; background: #343038; color: inherit; font: 600 13px var(--t); }
:is(.hmtools, .hmsearch-area) button { cursor: pointer; }
.hmrefresh { order: 1; }
.hmrefresh svg { display: none; }
:host([home][phone]) .hmrefresh {
  order: 0; display: grid; place-items: center; flex: none; width: 36px; height: 36px; padding: 0; border-radius: 50%;
}
:host([home][phone]) .hmrefresh svg { display: block; width: 18px; height: 18px; }
:host([home][phone]) .hmrefresh span { display: none; }
.hmfilterbar button { background: rgba(68, 63, 72, .62); }
/* v11.122: the phone home screen's search box and refresh button use the same see-through grey as the filter pills
   above them (they were a solid purple-grey, #343038) */
:host([home][phone]) .hmsearch-area .hmrefresh, :host([home][phone]) .hmsearch-wrap .hmsearch { background: rgba(68, 63, 72, .62); }
.hmfilterbar button[aria-pressed="true"] { background: rgba(30, 215, 96, .86); color: #111; }
:host([home]:not([phone])) .hmfilterbar button[aria-pressed="true"] { background: #fff; color: #000; } /* v11.70 */
:is(.hmtools, .hmsearch-area) button:disabled { opacity: .55; cursor: wait; }
.hmsearch-wrap { position: relative; flex: 1 1 160px; min-width: 0; }
.hmsearch-wrap .hmsearch { width: 100%; min-width: 0; padding-inline: 36px 40px; }
.hmsearch-icon {
  position: absolute; inset-block: 0; inset-inline-start: 12px;
  display: grid; place-items: center; color: rgba(255, 255, 255, .65); pointer-events: none;
}
.hmsearch-icon svg { width: 16px; height: 16px; fill: currentColor; }
.hmsearch::-webkit-search-cancel-button { -webkit-appearance: none; }
.hmsearch-wrap .hmsearch-clear {
  position: absolute; inset-block: 0; inset-inline-end: 2px; display: grid; place-items: center;
  width: 36px; padding: 0; background: transparent; cursor: pointer;
}
.hmsearch-clear svg { width: 18px; height: 18px; fill: currentColor; }
.hmresults { margin: 0 16px 12px; color: #c5bac9; font: 500 13px var(--t); }
.hmresults:empty { display: none; }
:host([home]:not([phone])) .hmresults { margin-inline: 0; }
:host([home]:not([phone])) .hmtools { margin-inline: 0; }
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
.hmc .hmt b, .hmc .hmt span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.hmc .hmt b { font: 600 14px/1.3 var(--t); }
.hmc .hmt span { margin-top: 2px; color: rgba(255, 255, 255, .65); font: 500 13px/1.3 var(--t); -webkit-line-clamp: 1; }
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
:host([home][phone]) .hmrecent .hmgrid + .hmjb { margin-top: 14px; }
.hmjb .hma { width: 72px; height: 72px; border-radius: 6px; }
.hmjb .hmt small { display: block; color: rgba(255, 255, 255, .7); font: 700 11px/1.3 var(--t); letter-spacing: .08em; text-transform: uppercase; }
.hmjb .hmt b { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; margin-top: 2px; font: 700 17px/1.3 var(--t); }
.hmjb .hmt span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: rgba(255, 255, 255, .7); font: 500 13px/1.3 var(--t); }
.hmjp { display: block; height: 3px; margin-top: 8px; border-radius: 2px; background: linear-gradient(90deg, #fff calc(var(--f) * 100%), rgba(255, 255, 255, .25) 0); }
.hmjg { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: #1ed760; color: #000; }
.hmjg svg { width: 24px; height: 24px; fill: currentColor; }
.hmjb .hmt .hmjb-time { margin-top: 3px; color: #eee4f1; font-variant-numeric: tabular-nums; }
.hmjb:active { opacity: .8; }
.hmjb:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hmjb.busy { opacity: .6; }
:host([home]:not([phone])) .hmjb { margin: 0 0 18px; width: var(--hm-two-columns); box-sizing: border-box; }
:host([home]:not([phone])) .hmjb:hover { filter: brightness(1.12); }
/* v11.92: .np.ghost (Jump back in) is no longer dimmed (was .6): Spotify shows the last song as a normal paused one */
/* v11.12: the like button next to the song (Music Assistant favourites) and the toast */
.np-actions { display: contents; }
.np .lk { display: grid; place-items: center; flex: none; width: 40px; height: 40px; margin-left: auto; padding: 0; border: 0; border-radius: 50%; background: none; color: rgba(255, 255, 255, .8); cursor: pointer; -webkit-tap-highlight-color: transparent; transition: transform .15s ease, color .15s ease; }
.np .lk[hidden] { display: none; }
.np .lk svg { width: 26px; height: 26px; fill: currentColor; }
.np .lk:hover { color: #fff; transform: scale(1.06); }
.np .lk.on { color: #1ed760; }
.np .lk.pop { transform: scale(1.25); }
.np .lk:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
:host([phone]) .np .lk { width: 48px; height: 48px; margin-right: -8px; }
:host([phone]) .np .lk svg { width: 30px; height: 30px; }
:host([phone]:not([deck])) .np-actions:has(> :not([hidden])) {
  display: flex; flex: none; flex-direction: column; margin-inline-start: auto;
}
:host([phone]:not([deck])) .np-actions:has(> .phone-lyrics:not([hidden])) :is(.lk, .phone-lyrics) {
  margin: 0; width: 44px; height: 44px;
}
:host([phone]:not([deck])) .np-actions:has(> .phone-lyrics:not([hidden])) {
  display: grid; grid-template-rows: repeat(2, 44px);
}
:host([phone]:not([deck])) .np-actions > .phone-lyrics { grid-row: 2; }
:host([phone]:not([deck])) .np-actions:has(> .phone-lyrics:not([hidden])) .lk svg {
  width: 26px; height: 26px;
}
.ctl .np .phone-lyrics { border-radius: 50%; color: #888; }
.np .phone-lyrics.available { color: #ddd; }
.np .phone-lyrics.on { color: #1ed760; }
.np .phone-lyrics svg { width: 25px; height: 25px; }
.ctl .np .phone-lyrics:disabled { opacity: 1; cursor: default; }
.np .phone-lyrics:focus-visible { outline: 2px solid #fff; outline-offset: -2px; }
:host([land]) .np .lk + .shr { margin-left: 0; }
/* the phone: the toast sits just above the song row (clear of the play button); "Playing on …" ends in … next to the heart */
:host([phone]) .toast { bottom: calc(var(--c3d-ctl-h, 300px) + 14px); }

/* Mark the pending action without moving the button or guessing the player's state. */
:host [aria-busy="true"]:is(.pp, .mpp, .hmmpp, .lfpp, .dk-key, .tn-ss) {
  outline: 2px solid #1ed760; outline-offset: 3px; cursor: progress;
}
.toast {
  position: absolute; left: 50%; bottom: calc(var(--c3d-nav-h, 0px) + 24px + var(--c3d-bot, 0px)); z-index: 20; max-width: calc(100% - 40px); transform: translate(-50%, 12px);
  padding: 10px 16px; border-radius: 8px; background: #fff; color: #121212; font: 600 14px/1.3 var(--t); text-align: center; box-shadow: 0 8px 24px rgba(0, 0, 0, .5);
  opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .2s ease, transform .2s ease, visibility 0s linear .2s;
}
.toast.on { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition: opacity .2s ease, transform .2s ease, visibility 0s; }
@media (prefers-reduced-motion: reduce) { .np .lk, .toast { transition: none; } }
/* v11.11: the mini player on a home screen opened with the Home button (docked below the scrolling library) */
.hmnow { display: none; }
:host([home][desktop-home-controls]:not([phone])) .hmnow,
:host([home]) .home.no-track .hmnow {
  display: inline-flex; flex: none; align-items: center; gap: 7px; margin-inline-start: auto;
  padding: 8px 12px; border: 0; border-radius: 999px;
  background: rgba(255, 255, 255, .1); color: inherit; font: 600 13px var(--t); cursor: pointer;
}
:host([home][phone]) .home.no-track .hmfilterbar .hmnow {
  margin-inline-start: 0; background: rgba(68, 63, 72, .62);
}
.hmnow .eq { display: none; }
:host([home][desktop-home-controls]:not([phone])) .hmnow.playing { background: #1ed760; color: #111; }
.hmnow.playing .eq { display: inline-flex; }
:host([home][desktop-home-controls]:not([phone])) .home {
  bottom: 0; padding-bottom: calc(var(--c3d-ctl-h, 110px) + 6px);
}
/* v11.85: the sheets run down to the player bar. v11.86: Spotify's layout: black page, #121212 panels, 8px gaps */
:host([home]:not([phone]):not([land])) .home { background: #000; padding-inline: 20px; }
:host([home]:not([phone]):not([land])) .hmain { position: relative; isolation: isolate; }
:host([home]:not([phone]):not([land])) :is(.hmscroll, .hmbrowse, .hmtools, .hmresults, .hmg) { transition: margin-right .35s cubic-bezier(.2, .8, .2, 1); }
/* the content measures its own width (the grid's columns follow when Queue / Connect narrow it) */
:host([home]:not([phone]):not([land])) :is(.hmscroll, .hmbrowse) { container-type: inline-size; }
:host([home]:not([phone]):not([land])) .hmain::before {
  content: ''; position: absolute; z-index: -1; top: var(--c3d-main-top, 56px); left: -20px; right: -12px; bottom: -6px;
  border-radius: 8px; pointer-events: none; transition: right .35s cubic-bezier(.2, .8, .2, 1), background-color .6s ease;
  background-color: var(--hm-tint, #121212); background-image: linear-gradient(rgba(18, 18, 18, 0) 0, #121212 340px);
}
:host([home]:not([phone]):not([land])) .home.browsing .hmain::before { background-color: #121212; }
:host([home]:not([phone]):not([land])) .home.browsing { background-color: #000; } /* the page stays black on pages */
:host([home]:not([phone]):not([land])) .hmh { row-gap: 32px; }
/* v11.87: ‹ › where Spotify has them; the greeting and pills are see-through and the tiles scroll up under them */
:host([home]:not([phone]):not([land])) .hmnav { position: relative; left: var(--c3d-nav-left, 0px); }
:host([home]:not([phone]):not([land])) .home:not(.browsing) .hmfixed { position: relative; z-index: 2; pointer-events: none; }
:host([home]:not([phone]):not([land])) .home:not(.browsing) .hmfixed :is(button, input, h2, .hmsearch-wrap) { pointer-events: auto; }
:host([home]:not([phone]):not([land])) .home:not(.browsing) .hmscroll {
  margin-top: calc(-1 * var(--c3d-hm-over, 0px)); padding-top: var(--c3d-hm-over, 0px);
}
:host([home]:not([phone]):not([land])) .home.browsing .hmh { margin-block-end: 24px; }
/* v11.89: Spotify's sticky header: a backing in the panel's top colour fades in behind the greeting and pills as the
   tiles scroll under them (see-through at the top, solid after 120px) */
:host([home]:not([phone]):not([land])) .home:not(.browsing) .hmain::after {
  content: ''; position: absolute; z-index: 1; top: var(--c3d-main-top, 56px); left: -20px; right: -12px;
  height: var(--c3d-hm-over, 0px); border-radius: 8px 8px 0 0; pointer-events: none;
  background-color: var(--hm-tint, #121212); opacity: var(--c3d-hm-fade, 0);
  transition: right .35s cubic-bezier(.2, .8, .2, 1), background-color .6s ease;
}
:host([home]:not([phone]):not([land]):is([view="queue"], [view="connect"])) .home:not(.browsing) .hmain::after { right: calc(var(--c3d-qw, 340px) - 4px); }
/* Queue / Connect open: the main panel and what is in it get narrower; the top bar keeps the whole width */
:host([home]:not([phone]):not([land]):is([view="queue"], [view="connect"])) .hmain::before { right: calc(var(--c3d-qw, 340px) - 4px); }
:host([home]:not([phone]):not([land]):is([view="queue"], [view="connect"])) :is(.hmscroll, .hmbrowse, .hmtools, .hmresults, .hmg) { margin-right: calc(var(--c3d-qw, 340px) + 8px); }
:host([home]:not([phone]):not([land])) .home > .hmpanel {
  margin-left: -12px; margin-right: 28px; border-radius: 8px; background: #121212; -webkit-backdrop-filter: none; backdrop-filter: none;
}
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl { background: #000; }
/* sheets: solid Spotify grey on computers */
:host(:not([phone]):not([land])) :is(.qp, .libsheet) {
  background: #121212; -webkit-backdrop-filter: none; backdrop-filter: none; border-radius: 8px;
}
:host([home]:not([phone]):not([land])) .qp { right: 8px; box-shadow: none; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .home .hmpanel { margin-bottom: -6px; }
:host([home]:not([phone]):not([land])) .qp { top: var(--c3d-sheet-top, 12px); bottom: var(--c3d-ctl-h, 110px);
}
:host([home][desktop-home-controls]:not([phone])) .ctl {
  z-index: 5; padding-block: 6px 8px; background: #121212;
}
:host([home][desktop-home-controls]:not([phone])) .hmmini.on { display: none; }
/* v11.90: the tiles and their buttons stay in their own layer, under the greeting / pills and their backing */
:host([home]) .home:not(.browsing) .hmscroll { position: relative; z-index: 0; }
/* v11.90: Spotify's player bar on the desktop home screen (v11.94: the home screen only; Now Playing keeps the themes' bar): 72px tall with 8px above and below; 56px cover, 14px / 12px
   text, 32px buttons with 16px icons, a 32px play button, 11px times, a 93px volume bar; the middle is 40% (up to 722px) */
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl {
  grid-template-columns: minmax(0, 1fr) minmax(0, min(40%, 722px)) minmax(0, 1fr); grid-template-rows: 72px;
  gap: 8px; padding: 8px; background: #000;
}
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .np { gap: 14px; margin-left: 8px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .np .art { width: 56px; height: 56px; border-radius: 4px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .np .ti { font: 400 14px/1.3 var(--t); }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .np .ar { font: 400 12px/1.4 var(--t); }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .np .dev { gap: 4px; font: 400 12px/1.4 var(--t); }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .artist-info-toggle { width: 32px; height: 32px; color: #b3b3b3; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .artist-info-toggle svg { width: 16px; height: 16px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .mid { gap: 8px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .btns { gap: 8px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl :is(.sh, .rp, .pv, .nx) { width: 32px; height: 32px; color: #b3b3b3; opacity: 1; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl :is(.sh, .rp, .pv, .nx):hover { color: #fff; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl :is(.sh, .rp).on { color: #1ed760; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl :is(.sh, .rp, .pv, .nx) svg { width: 16px; height: 16px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl button.pp { width: 32px; height: 32px; margin-inline: 8px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .pp svg { width: 16px; height: 16px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .prog { gap: 8px; height: 17px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .prog .tc { min-width: 40px; font: 400 11px/1 var(--t); }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .prog .tc.cur { text-align: right; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .prog .tc.tot { text-align: left; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .bar { height: 17px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext { gap: 0; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext button { width: 32px; height: 32px; color: #b3b3b3; filter: none; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext button svg { width: 16px; height: 16px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext button:hover { color: #fff; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext button.on { color: #1ed760; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .ext button.on::after { bottom: 2px; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .vol { gap: 0; }
:host([home][desktop-home-controls]:not([phone]):not([land])) .ctl .vol .vbar { width: 93px; }
:host([home][desktop-home-controls]:not([phone])) .np > .tx { cursor: pointer; }
:host([home][desktop-home-controls]:not([phone])) .np > .tx:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.hmstatus { flex: none; padding: 10px 16px; color: #fff; background: #27232c; font: 600 14px/1.3 var(--t); }
.hmstatus:empty { padding: 0; }
.hm-tape-art {
  position: absolute; inset: 0; display: grid; place-items: center; text-align: center; background: #392c42;
  color: #f7edf7; font: 700 13px/1 var(--t); letter-spacing: .04em;
}
.hm-tape-art::before {
  content: ''; position: absolute; inset: 19% 11%; border: 1px solid #ba9bc8; border-radius: 4px;
  background: linear-gradient(transparent 68%, rgba(215, 181, 224, .24) 68%);
}
/* Keep lazy images in the layout so the browser can start loading them. */
.hm-real-art { opacity: 0; }
.hm-cover-badge {
  position: absolute; z-index: 1; inset-inline-end: 4px; inset-block-end: 4px;
  width: 17px; height: 17px; border-radius: 50%; color: #000; pointer-events: none;
}
.hm-cover-badge svg { display: block; width: 100%; height: 100%; }
.has-image > .hm-real-art { opacity: 1; }
.has-image > .hm-tape-art { display: none; }
.hmpin-art .hm-tape-art { font-size: 10px; }
.hmbcover .hm-tape-art, .hmc .hm-tape-art { font-size: clamp(16px, 3cqw, 28px); }
/* v11.131: every theme but the cassettes (Default, Turntable, CD Player) shows plain square covers like Spotify's
   instead of little cassettes: 46 pt, 4 pt corners in the phone Queue sheet; a song, tile, album or playlist without a
   cover is a plain grey square (the search box's grey, no initials or music note) */
:host([phone]:is([art-theme], [tn], [cd-player])) .ql .row .art, :host([phone]:is([art-theme], [tn], [cd-player])) .npc .art {
  width: calc(var(--u, 1) * 46px); height: calc(var(--u, 1) * 46px); border: 0; border-radius: calc(var(--u, 1) * 4px); background: rgba(68, 63, 72, .62);
}
:host([phone]:is([art-theme], [tn], [cd-player])) .qu .npc .art { width: calc(var(--u, 1) * 56px); height: calc(var(--u, 1) * 56px); border-radius: calc(var(--u, 1) * 4px); }
:host([phone]:is([art-theme], [tn], [cd-player])) .ql .row .art img, :host([phone]:is([art-theme], [tn], [cd-player])) .npc .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
:host([phone]:is([art-theme], [tn], [cd-player])) .ql .row .art::before, :host([phone]:is([art-theme], [tn], [cd-player])) .ql .row .art::after, :host([phone]:is([art-theme], [tn], [cd-player])) .npc .art::before, :host([phone]:is([art-theme], [tn], [cd-player])) .npc .art::after { content: none; }
:host(:is([art-theme], [tn], [cd-player])) .ql .row .art, :host(:is([art-theme], [tn], [cd-player])) .qmini .art { background: rgba(68, 63, 72, .62); background-image: none; }
:host(:is([art-theme], [tn], [cd-player])) .hm-tape-art { background: rgba(68, 63, 72, .62); color: transparent; }
:host(:is([art-theme], [tn], [cd-player])) .hm-tape-art::before { content: none; }
:host(:is([art-theme], [tn], [cd-player])) .hmpin-art { background: rgba(68, 63, 72, .62); }
/* v11.142: theme covers in the phone Queue sheet. Turntable: the cover is a record sleeve with the black record peeking
   out on the right (its label in the cover's colour); in the Now playing card the record is further out and spins while
   music plays. CD Player: the cover sits in a clear jewel case (hinge strip on the left); in the Now playing card a silver
   disc with the cover printed on it (--art, _setRowArt) slides out on the right and spins while music plays. A missing
   cover is the plain grey sleeve / booklet. The spin is the cassette's (c3d-queue-reel, paused unless playing, none with
   reduced motion). */
:host([phone][tn]) .qu .ql .row .art, :host([phone][tn]) .qu .npc .art, :host([phone][cd-player]) .qu .ql .row .art, :host([phone][cd-player]) .qu .npc .art {
  overflow: visible; border: 0; border-radius: 0; background: none;
}
:host([phone][tn]) .qu .ql .row .art { width: calc(var(--u, 1) * 62px); height: calc(var(--u, 1) * 46px); }
:host([phone][tn]) .qu .npc .art { width: calc(var(--u, 1) * 88px); height: calc(var(--u, 1) * 56px); }
:host([phone][tn]) .qu .ql .row .art img, :host([phone][tn]) .qu .npc .art img { position: absolute; inset: auto; left: 0; top: 0; width: calc(var(--u, 1) * 46px); height: calc(var(--u, 1) * 46px); z-index: 2; border-radius: calc(var(--u, 1) * 2px); object-fit: cover; }
:host([phone][tn]) .qu .npc .art img { width: calc(var(--u, 1) * 56px); height: calc(var(--u, 1) * 56px); }
:host([phone][tn]) .qu .ql .row .art::after, :host([phone][tn]) .qu .npc .art::after {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 0; top: 0; width: calc(var(--u, 1) * 46px); height: calc(var(--u, 1) * 46px); z-index: 1;
  border-radius: calc(var(--u, 1) * 2px); background: rgba(68, 63, 72, .62); box-shadow: calc(var(--u, 1) * 2px) 0 calc(var(--u, 1) * 4px) rgba(0, 0, 0, .55);
}
:host([phone][tn]) .qu .npc .art::after { width: calc(var(--u, 1) * 56px); height: calc(var(--u, 1) * 56px); }
:host([phone][tn]) .qu .ql .row .art::before, :host([phone][tn]) .qu .npc .art::before {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: calc(var(--u, 1) * 18px); top: calc(var(--u, 1) * 2px); width: calc(var(--u, 1) * 42px); height: calc(var(--u, 1) * 42px); z-index: 0;
  border-radius: 50%; background: radial-gradient(circle, #111 0 3%, transparent 3.5%), radial-gradient(circle at 50% 38%, rgba(255, 255, 255, .85) 0 2%, transparent 2.6%), radial-gradient(circle, var(--c3d-bg-top, #b0372b) 0 30%, #0a0a0a 31% 33%, transparent 34%), repeating-radial-gradient(circle, #1c1c1c 0 1px, #0b0b0b 1px 2px); box-shadow: 0 calc(var(--u, 1) * 1px) calc(var(--u, 1) * 3px) rgba(0, 0, 0, .6);
}
:host([phone][tn]) .qu .npc .art::before { left: calc(var(--u, 1) * 34px); width: calc(var(--u, 1) * 52px); height: calc(var(--u, 1) * 52px); }
:host([phone][cd-player]) .qu .ql .row .art { width: calc(var(--u, 1) * 50px); height: calc(var(--u, 1) * 46px); }
:host([phone][cd-player]) .qu .npc .art { width: calc(var(--u, 1) * 88px); height: calc(var(--u, 1) * 56px); }
:host([phone][cd-player]) .qu .ql .row .art img, :host([phone][cd-player]) .qu .npc .art img { position: absolute; inset: auto; left: calc(var(--u, 1) * 5px); top: calc(var(--u, 1) * 1px); width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); z-index: 2; border-radius: 0; object-fit: cover; }
:host([phone][cd-player]) .qu .npc .art img { left: calc(var(--u, 1) * 6px); width: calc(var(--u, 1) * 53px); height: calc(var(--u, 1) * 54px); }
:host([phone][cd-player]) .qu .ql .row .art::after, :host([phone][cd-player]) .qu .npc .art::after {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 0; top: 0; width: calc(var(--u, 1) * 50px); height: calc(var(--u, 1) * 46px); z-index: 3; box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, .38); border-radius: calc(var(--u, 1) * 2px); pointer-events: none;
  background: linear-gradient(90deg, rgba(255, 255, 255, .3) 0 calc(var(--u, 1) * 4px), rgba(255, 255, 255, .1) calc(var(--u, 1) * 4px) calc(var(--u, 1) * 5px), transparent calc(var(--u, 1) * 5px)),
    linear-gradient(135deg, rgba(255, 255, 255, .26), transparent 38%, transparent 72%, rgba(255, 255, 255, .1));
  box-shadow: 0 calc(var(--u, 1) * 1px) calc(var(--u, 1) * 4px) rgba(0, 0, 0, .5);
}
:host([phone][cd-player]) .qu .npc .art::after { width: calc(var(--u, 1) * 60px); height: calc(var(--u, 1) * 56px); }
:host([phone][cd-player]) .qu .ql .row .art::before {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: calc(var(--u, 1) * 5px); top: calc(var(--u, 1) * 1px); width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); z-index: 1; border-radius: 0; background: rgba(68, 63, 72, .62);
}
:host([phone][cd-player]) .qu .npc .art { background: linear-gradient(rgba(68, 63, 72, .62), rgba(68, 63, 72, .62)) calc(var(--u, 1) * 6px) calc(var(--u, 1) * 1px) / calc(var(--u, 1) * 53px) calc(var(--u, 1) * 54px) no-repeat; }
:host([phone][cd-player]) .qu .npc .art::before {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: calc(var(--u, 1) * 34px); top: calc(var(--u, 1) * 2px); width: calc(var(--u, 1) * 52px); height: calc(var(--u, 1) * 52px); z-index: 0; border-radius: 50%;
  background: radial-gradient(circle, transparent 0 13%, rgba(255, 255, 255, .75) 13.5% 15%, rgba(205, 210, 217, .92) 15.5% 30%, rgba(255, 255, 255, .5) 30.5% 31%, transparent 31.5%), conic-gradient(from 20deg, rgba(255, 255, 255, .28), rgba(255, 190, 240, .18), rgba(170, 220, 255, .22), rgba(220, 255, 200, .16), rgba(255, 240, 190, .2), rgba(255, 255, 255, .28)), var(--art, none) center / cover no-repeat, conic-gradient(#d4d8de, #f3e8f6, #c8d6e6, #e8f1de, #f5ecd6, #d4d8de);
  -webkit-mask: radial-gradient(circle, transparent 0 6.5%, #000 7%); mask: radial-gradient(circle, transparent 0 6.5%, #000 7%);
  box-shadow: 0 calc(var(--u, 1) * 1px) calc(var(--u, 1) * 3px) rgba(0, 0, 0, .45);
}
:host([phone][view="queue"]:is([tn], [cd-player])) .qu .npc .art::after { animation: none; }
/* v11.143: the same theme covers in the sideways Queue sheet (fixed px: --u is the upright phone's scale). Cassette:
   little cassettes; Turntable: sleeves with the record peeking out; CD Player: jewel cases, the playing song's with its
   printed disc out; the playing song's reels / record / disc turn while music plays (ha-card:has(.ctl .pp.on)).
   Default keeps plain square covers. */
:host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art {
  position: relative; width: 66px; height: 42px; border-radius: 5px; overflow: hidden; border: 1px solid rgba(255, 255, 255, .28);
  background: linear-gradient(#e9e1c9, #e9e1c9) 50% 14.706% / 86% 32% no-repeat, linear-gradient(160deg, #3b3b3b, #121212);
}
:host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art img { position: absolute; left: 7%; top: 10%; width: 86%; height: 32%; object-fit: cover; border-radius: 2px; }
:host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art::before, :host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art::after {
  content: ""; position: absolute; top: 48%; width: 26%; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle closest-side, #211d1e 0 50%, transparent 52% 71%, #f7f7f7 74% 90%, #211d1e 93%),
    repeating-conic-gradient(from -8deg, #f7f7f7 0deg 16deg, #211d1e 16deg 60deg);
}
:host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art::before { left: 14%; }
:host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row .art::after { right: 14%; }
:host([land][tn]) .qu .ql .row .art, :host([land][cd-player]) .qu .ql .row .art { position: relative; overflow: visible; border: 0; border-radius: 0; background: none; }
:host([land][tn]) .qu .ql .row .art { width: 64px; height: 48px; }
:host([land][tn]) .qu .ql .row .art img { position: absolute; inset: auto; left: 0; top: 0; width: 48px; height: 48px; z-index: 2; border-radius: 2px; object-fit: cover; }
:host([land][tn]) .qu .ql .row .art::after { content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 0; top: 0; width: 48px; height: 48px; z-index: 1; border-radius: 2px; background: rgba(68, 63, 72, .62); box-shadow: 2px 0 4px rgba(0, 0, 0, .55); }
:host([land][tn]) .qu .ql .row .art::before { content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 19px; top: 2px; width: 44px; height: 44px; z-index: 0; border-radius: 50%; background: radial-gradient(circle, #111 0 3%, transparent 3.5%), radial-gradient(circle at 50% 38%, rgba(255, 255, 255, .85) 0 2%, transparent 2.6%), radial-gradient(circle, var(--c3d-bg-top, #b0372b) 0 30%, #0a0a0a 31% 33%, transparent 34%), repeating-radial-gradient(circle, #1c1c1c 0 1px, #0b0b0b 1px 2px); box-shadow: 0 1px 3px rgba(0, 0, 0, .6); }
:host([land][cd-player]) .qu .ql .row .art { width: 52px; height: 48px; }
:host([land][cd-player]) .qu .ql .row.cur .art { width: 80px; }
:host([land][cd-player]) .qu .ql .row .art img { position: absolute; inset: auto; left: 5px; top: 1px; width: 46px; height: 46px; z-index: 2; border-radius: 0; object-fit: cover; }
:host([land][cd-player]) .qu .ql .row .art::after {
  content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 0; top: 0; width: 52px; height: 48px; z-index: 3; box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, .38); border-radius: 2px; pointer-events: none;
  background: linear-gradient(90deg, rgba(255, 255, 255, .3) 0 4px, rgba(255, 255, 255, .1) 4px 5px, transparent 5px),
    linear-gradient(135deg, rgba(255, 255, 255, .26), transparent 38%, transparent 72%, rgba(255, 255, 255, .1));
  box-shadow: 0 1px 4px rgba(0, 0, 0, .5);
}
:host([land][cd-player]) .qu .ql .row .art::before { content: ""; position: absolute; top: auto; right: auto; bottom: auto; left: auto; aspect-ratio: auto; animation: none; left: 5px; top: 1px; width: 46px; height: 46px; z-index: 1; border-radius: 0; background: rgba(68, 63, 72, .62); }
:host([land][cd-player]) .qu .ql .row.cur .art { background: linear-gradient(rgba(68, 63, 72, .62), rgba(68, 63, 72, .62)) 5px 1px / 46px 46px no-repeat; }
:host([land][cd-player]) .qu .ql .row.cur .art::before {
  left: 34px; top: 3px; width: 42px; height: 42px; z-index: 0; border-radius: 50%; background: radial-gradient(circle, transparent 0 13%, rgba(255, 255, 255, .75) 13.5% 15%, rgba(205, 210, 217, .92) 15.5% 30%, rgba(255, 255, 255, .5) 30.5% 31%, transparent 31.5%), conic-gradient(from 20deg, rgba(255, 255, 255, .28), rgba(255, 190, 240, .18), rgba(170, 220, 255, .22), rgba(220, 255, 200, .16), rgba(255, 240, 190, .2), rgba(255, 255, 255, .28)), var(--art, none) center / cover no-repeat, conic-gradient(#d4d8de, #f3e8f6, #c8d6e6, #e8f1de, #f5ecd6, #d4d8de);
  -webkit-mask: radial-gradient(circle, transparent 0 6.5%, #000 7%); mask: radial-gradient(circle, transparent 0 6.5%, #000 7%);
  box-shadow: 0 1px 3px rgba(0, 0, 0, .45);
}
@media (prefers-reduced-motion: no-preference) {
  :host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row.cur .art::before, :host([land]:not([art-theme]):not([tn]):not([cd-player]):not([deck])) .qu .ql .row.cur .art::after, :host([land]:is([tn], [cd-player])) .qu .ql .row.cur .art::before { animation: c3d-queue-reel 1.8s linear infinite paused; }
  :host([land]) ha-card:has(.ctl .pp.on) .qu .ql .row.cur .art::before, :host([land]:not([tn]):not([cd-player])) ha-card:has(.ctl .pp.on) .qu .ql .row.cur .art::after { animation-play-state: running; }
}

@media (prefers-reduced-motion: no-preference) {
  :host([phone][view="queue"]:is([tn], [cd-player])) .qu .npc .art::before { animation: c3d-queue-reel 1.8s linear infinite paused; }
  :host([phone][view="queue"]:is([tn], [cd-player])) .qu:has(.qmini .mpp.on) .npc .art::before { animation-play-state: running; }
}
.hmstatus.pending::before {
  content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 8px;
  border: 2px solid #aaa; border-top-color: #fff; border-radius: 50%;
  animation: hmspin .8s linear infinite;
}
@keyframes hmspin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .hmstatus.pending::before { animation: none; } }
.hmmini { display: none; }
:host([home]) .hmmini.on {
  display: grid; grid-template-columns: 44px minmax(0, 1fr) 40px; align-items: center; gap: 12px; flex: none; margin: 0 8px; padding: 8px 10px 8px 8px;
  border-radius: 10px; background: #3a2f45; background: color-mix(in srgb, var(--c3d-lyf-bg, #6a3fc0) 45%, #121212); box-shadow: 0 8px 24px rgba(0, 0, 0, .5); cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent;
}
/* Float the mini player over the library so shelf art shows through its side gutters. */
:host([home][phone]) .hmain:has(.hmmini.on) { position: relative; }
:host([home][phone]) .hmmini.on {
  position: absolute; z-index: 2; inset: auto 8px 0; margin: 0;
  box-shadow: -5px 0 14px -3px rgba(0, 0, 0, .58), 5px 0 14px -3px rgba(0, 0, 0, .58), 0 6px 18px rgba(0, 0, 0, .38);
}
:host([home][phone]) .hmain:has(.hmmini.on) .hmscroll {
  padding-bottom: 80px; scroll-padding-bottom: 68px;
}
:host([home][phone]) .hmain:has(.hmmini.on) .hmstatus:not(:empty) { margin-bottom: 60px; }
/* v11.116: on the home screen the black bottom menu stays visible under the Queue and Connect sheets: they sit
   10 pt above it, the dim stops at it, and its buttons keep working */
:host([home][phone]:is([view="queue"], [view="connect"])) .ctl .ext { visibility: visible; pointer-events: auto; }
:host([home][phone]:is([view="queue"], [view="connect"])) .qdim { bottom: var(--c3d-nav-h, 0px); }
:host([home][phone]) .qp.qu, :host([home][phone]) .qp.cp { bottom: calc(var(--c3d-nav-h, 0px) + calc(var(--u, 1) * 10px)); }
:host([home][phone]) .qp.cp { height: min(68%, calc(100% - var(--c3d-nav-h, 0px) - calc(var(--u, 1) * 10px) - 40px)); }
:host([home][phone]) .ctl::before {
  content: ''; position: absolute; inset: auto 0 0; z-index: -1;
  height: var(--c3d-nav-h, 0px); background: #000; pointer-events: none;
}
:host([home][phone]) #tape { visibility: hidden; }
:host([home]:not([phone])) .hmmini.on { width: min(100%, 440px); box-sizing: border-box; margin: 8px 0 0; }
.hmmini img { display: block; width: 44px; height: 44px; border-radius: 4px; object-fit: cover; }
.hmmini img[hidden] { display: block; visibility: hidden; }
.hmmt { min-width: 0; }
.hmmt b, .hmmt-detail > span { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.hmmt b { font: 600 15px/1.3 var(--t); }
.hmmt-detail { display: flex; align-items: center; gap: 4px; min-width: 0; color: rgba(255, 255, 255, .7); font: 500 13px/1.3 var(--t); }
.hmmt-detail > svg { display: none; width: 13px; height: 13px; flex: none; fill: currentColor; }
:host([home][phone]) .hmmt-detail { color: #1ed760; }
.hmmt-detail:has(> span:not(:empty)) > svg { display: block; }
.hmmt-artist { color: rgba(255, 255, 255, .67); font-size: inherit; font-weight: 500; }
.hmmt .mq { text-overflow: clip; }
.hmmt .mq > span { display: inline-block; will-change: transform; }
.hmmini-progress { display: none; }
:host([home][phone]) .hmmini-progress:not([hidden]) {
  display: block; position: absolute; inset: auto 10px 0; height: 2px; border-radius: 2px;
  pointer-events: none;
  background: linear-gradient(to right, #fff calc(var(--f, 0) * 100%), rgba(255, 255, 255, .2) 0);
}
.hmmpp { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: 0; border-radius: 50%; background: none; color: #fff; cursor: pointer; }
.hmmpp svg { width: 26px; height: 26px; fill: currentColor; }
.hmmpp .ic-pause, .hmmpp.on .ic-play { display: none; }
.hmmpp.on .ic-pause { display: block; }
.hmmini:focus-visible, .hmmpp:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
/* v11.54: the phone home's mini player as Spotify's: the page's dark cover colour, a smaller cover, two lines (title
   • artist, the green "<device> • <source>"), then Connect, the favourite button and play / pause; the progress
   line along its bottom edge. Computers keep the v11.10 one (the two extra buttons are hidden there). */
.hmmdev, .hmmlk { display: none; }
/* v11.58: desktop Default theme: the player is a page that scrolls (the cover in .pgs, the controls stay at the
   bottom); below it About the artist as Spotify's card: the photo across the top with the heading over it. */
:host([dpage]) .pg { display: block; position: absolute; inset: 0; overflow-x: hidden; overflow-y: auto; pointer-events: auto; overscroll-behavior: contain; scrollbar-width: thin; }
:host([dpage]) .pgs { height: 100%; pointer-events: none; }
:host([dpage]) .pgc { z-index: 1; box-sizing: border-box; width: min(100%, 760px); margin: 0 auto; padding: 0 24px calc(var(--c3d-ctl-h, 120px) + 24px); }
:host([dpage]) .pgc > section:not(.pgartist) { display: none; }
:host([dpage]) .pgartist { position: relative; overflow: hidden; padding: 0; border-radius: 16px; background: rgba(255, 255, 255, .08); }
:host([dpage]) .pgartist .pgh { position: absolute; z-index: 1; top: 0; left: 0; right: 0; padding: 22px 24px 48px; background: linear-gradient(rgba(0, 0, 0, .5), transparent); }
:host([dpage]) .pgartist .pgh h3 { margin: 0; font: 700 22px/1.2 var(--t); }
:host([dpage]) .pgartist:has(.pgartist-cover[hidden]) .pgh { position: static; padding-bottom: 6px; background: none; }
:host([dpage]) .pgartist-cover { margin: 0; }
:host([dpage]) .pgartist-cover img { width: 100%; max-width: none; height: clamp(240px, 46cqh, 420px); max-height: none; object-fit: cover; object-position: 50% 25%; border-radius: 0; }
:host([dpage]) .pgartist-name { padding: 18px 24px 0; font: 700 20px/1.3 var(--t); }
:host([dpage]) .pgartist-bio { margin: 8px 0 4px; padding: 0 24px; font-size: 16px; -webkit-line-clamp: 4; }
:host([dpage]) .pgartist-source { display: inline-block; margin: 6px 24px 22px; }
/* v11.55: the Liked Songs tile's cover: Spotify's blue-violet to mint gradient with a white heart */
.hma.hm-liked { display: grid; place-items: center; background: linear-gradient(135deg, #450af5, #8e8ee5 55%, #c4efd9); }
.hma.hm-liked svg { width: 44%; height: 44%; fill: #fff; }
:host([home][phone]) .hmmini.on {
  grid-template-columns: 38px minmax(0, 1fr) auto auto auto; gap: 0 10px; padding: 8px 6px 9px 8px; border-radius: 8px;
  background: var(--c3d-bg-bot, #1f1f1f);
}
:host([home][phone]) .hmmini img { width: 38px; height: 38px; border-radius: 4px; }
:host([home][phone]) .hmmini .quality-sticker { display: none; }
:host([home][phone]) .hmmt b { font: 600 15px/1.3 var(--t); }
:host([home][phone]) .hmmt-detail { font: 500 13px/1.3 var(--t); }
:host([home][phone]) .hmmini-progress:not([hidden]) { inset: auto 8px 0; }
:host([home][phone]) .hmmdev, :host([home][phone]) .hmmlk:not([hidden]) {
  display: grid; place-items: center; width: 38px; height: 40px; padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent;
}
:host([home][phone]) .hmmdev svg { width: 24px; height: 24px; fill: currentColor; }
:host([home][phone]) .hmmdev.live { color: #1ed760; }
:host([home][phone]) .hmmlk svg { width: 28px; height: 28px; fill: currentColor; }
:host([home][phone]) .hmmpp { width: 40px; }
:host([home][phone]) .hmmpp svg { width: 28px; height: 28px; }
.hmmdev:focus, .hmmlk:focus { outline: none; }
/* v11.10: wide screens (computer): the whole card, a wider grid, rows that wrap, a green play button on hover */
:host([home]:not([phone])) .home {
  display: flex; flex-direction: row; overflow: hidden;
  --hm-tile-min: 250px;
  --hm-grid-gap: 10px;
  --hm-two-columns: min(100%, 640px);
  top: 0; bottom: 0; z-index: 4; padding: var(--c3d-desktop-header-top, clamp(18px, 4cqh, 32px)) clamp(18px, 3cqw, 36px) 28px;
  /* v11.80: a dark shade of the last played cover's colour at the top (--hm-tint), fading to Spotify's #121212 */
  background-color: var(--hm-tint, #1c1922); background-image: linear-gradient(rgba(18, 18, 18, 0) 0, #121212 360px);
  transition: background-color .6s ease; }
:host([home]:not([phone])) .home.browsing { background-color: #121212; }
:host([home]:not([phone])) .hmh {
  min-height: var(--c3d-desktop-header-height, 0px); padding: 0; margin-block-end: 18px;
}
/* Keep the desktop header actions clear of the 44px overflow button. */
/* v11.79: ⋯ shows only on the Now Playing screen, so the home bar needs no room for it */
:host([home]:not([phone])) .dmore { display: none !important; }
:host([home]:not([phone])) .hmg { font-size: 32px; }
:host([home]:not([phone])) .hmp { max-width: 40%; font-size: 15px; padding: 9px 14px; }
:host([home]:not([phone])) .hmb h3 { margin: 28px 0 12px; font-size: 24px; }
:host([home]:not([phone])) .hmgrid {
  grid-template-columns: repeat(4, minmax(0, 1fr)); /* v11.67: 2 rows of 4 */
  gap: var(--hm-grid-gap); padding: 0;
  /* v11.65: two rows of recent tiles at most */
  grid-auto-rows: 64px; max-height: calc(2 * 64px + var(--hm-grid-gap)); overflow: hidden;
}
/* v11.67: a narrow home keeps two columns (the tiles would be too small for their names) */
@container (max-width: 760px) { :host([home]:not([phone])) .hmgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
/* v11.68: greeting | search | Now Playing in one row. v11.70: the search sits in the middle of the row (out of the
   flow); it narrows from 440px to 180px as the row gets short, then the greeting gives way (…) */
:host([home]:not([phone])) .hmh {
  position: relative; flex-wrap: wrap; justify-content: flex-start; gap: 18px 24px; min-height: 48px;
  --hm-search-w: clamp(200px, 100cqw - 520px, 480px);
}
/* v11.79: Spotify's top bar: ‹ › on the left, Home + search in the middle, Now Playing on the right; the greeting
   moves under it (and hides on the pages) */
.hmnav, .hmhomebtn { display: none; }
:host([home]:not([phone])) .hmnav { display: flex; align-items: center; gap: 8px; height: 48px; order: 0; }
:host([home]:not([phone])) .hmnav button {
  display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%;
  background: none; color: #fff; cursor: pointer; /* v11.80: plain chevrons, as on Spotify */
}
:host([home]:not([phone])) .hmnav button:disabled { color: #6a6a6a; cursor: default; }
:host([home]:not([phone])) .hmnav button:not(:disabled):hover { background: rgba(255, 255, 255, .08); }
:host([home]:not([phone])) .hmnav svg { width: 22px; height: 22px; fill: currentColor; }
:host([home]:not([phone])) .hmnav-back svg { transform: rotate(90deg); }
:host([home]:not([phone])) .hmnav-fwd svg { transform: rotate(-90deg); }
:host([home]:not([phone])) .hmg {
  order: 2; flex: 0 0 100%; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis;
}
:host([home]:not([phone])) .home.browsing .hmg,
:host([home]:not([phone])) .home.browsing :is(.hmtools, .hmresults) { display: none; }
:host([home]:not([phone])) .home.browsing .hmh { margin-block-end: 12px; }
:host([home]:not([phone])) .hmhomebtn {
  position: absolute; top: 0; left: calc(50cqw - (var(--hm-search-w) + 56px) / 2); display: grid; place-items: center;
  width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: #1f1f1f; color: #b3b3b3; cursor: pointer;
}
:host([home]:not([phone])) .hmhomebtn:hover { color: #fff; background: #2a2a2a; }
:host([home]:not([phone])) .hmhomebtn.on { color: #fff; }
:host([home]:not([phone])) .hmhomebtn svg { width: 24px; height: 24px; fill: currentColor; }
:host([home]:not([phone])) .hmh .hmsearch-wrap {
  position: absolute; left: calc(50cqw + 28px); top: 24px; transform: translate(-50%, -50%);
  width: var(--hm-search-w); box-sizing: border-box;
}
:host([home]:not([phone])) .hmh .hmsearch { min-height: 48px; border-radius: 24px; font-size: 15px; }
:host([home]:not([phone])) .hmh .hmnow { order: 1; margin-inline-start: auto; flex: none; align-self: center; }
:host([home]:not([phone])) .hmh .hmsearch-browse.on { color: #fff; }
/* the pages lose their own back button, and Browse all its own search box (the top bar has both) */
:host([home]:not([phone])) .hmbrowse .hmbback { display: none !important; }
:host([home]:not([phone])) .hmbrowse.browse-all :is(.hmbheading, .hmbtools) { display: none; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcats > h3:first-child { margin-top: 4px; }
/* v11.67: two of the grid's four columns (all of it when it has two) */
:host([home]:not([phone])) :is(.hmtools, .hmb) { --hm-two-columns: calc((100cqw - var(--hm-grid-gap)) / 2); }
@container (max-width: 760px) { :host([home]:not([phone])) :is(.hmtools, .hmb) { --hm-two-columns: 100%; } }
:host([home]:not([phone])) .hmq { height: 64px; transition: background-color .15s ease; }
:host([home]:not([phone])) .hmq:hover { background: rgba(255, 255, 255, .18); }
:host([home]:not([phone])) .hmq .hma { width: 64px; height: 64px; }
:host([home]:not([phone])) .hmq b { font-size: 15px; }
:host([home]:not([phone])) .hmrow { gap: 12px; padding: 0; scroll-padding: 0; }
.hmbrowse { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 2px 4px 16px; scrollbar-width: thin; }
:host([home][phone]) .hmbrowse { padding-inline: 16px; }
:host([home][phone]) .hmain:has(.hmmini.on) .hmbrowse { padding-bottom: 72px; }
:host([home][phone]) .hmbgrid:not(.tracks) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.hmbheading, .hmbtools { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 12px; }
.hmbheading h2 { margin: 0; font-size: clamp(22px, 4cqw, 32px); }
.hmbactions { margin-inline-start: auto; display: flex; flex-wrap: wrap; gap: 8px; }
.hmbactions [hidden] { display: none; }
:host([phone]) .phone-shelf .hmbheading { flex-wrap: nowrap; }
:host([phone]) .phone-shelf .hmbtitle { min-width: 0; overflow-wrap: anywhere; }
:host([phone]) .phone-shelf .hmbback {
  display: grid; place-items: center; flex: none; width: 40px; height: 40px; padding: 0; border-radius: 50%;
}
:host([phone]) .phone-shelf .hmbback svg { width: 22px; height: 22px; fill: currentColor; transform: rotate(90deg); }
.hmbqueue-status { margin-block: 0 12px; color: #c5bac9; font: 500 13px var(--t); }
.hmbqueue-status:empty { margin: 0; }
.hmbrowse button, .hmbtools input, .hmbtools select {
  min-height: 36px; padding: 0 12px; border: 0; border-radius: 8px; background: #343038;
  color: inherit; font: 600 13px var(--t);
}
.hmbrowse button { cursor: pointer; }
.hmbrowse button:disabled { opacity: .5; cursor: wait; }
.hmbtools input { width: min(100%, 320px); }
.hmbstatus { color: #c5bac9; font: 500 13px var(--t); }
.hmbgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 148px), 1fr)); gap: 12px; }
.hmbgrid[hidden] { display: none; }
/* v11.71: Browse all: colourful tiles with a tilted cover in the corner */
.hmcats h3 { margin: 6px 0 14px; font: 700 22px/1.2 var(--t); }
.hmcats .hmcat-grid + h3 { margin-top: 30px; }
.hmcat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: 16px; }
:host([home][phone]) .hmcat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.hmbrowse .hmcat {
  position: relative; display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start;
  overflow: hidden; aspect-ratio: 16 / 9; min-height: 0; padding: 14px 16px;
  border-radius: 8px; background: var(--cat); color: #fff; text-align: start;
  font: 700 clamp(17px, 2cqw, 26px)/1.15 var(--t); letter-spacing: -.01em;
}
:host([home][phone]) .hmbrowse .hmcat { aspect-ratio: 1.75; padding: 10px 12px; border-radius: 6px; font-size: 16px; }
.hmbrowse .hmcat.hmcat-liked { background: linear-gradient(135deg, #450af5, #8e8ee5 60%, #c4efd9); }
/* v11.76: whole words only, wrapping before the cover (a single long word may run over it) */
.hmcat-name { position: relative; z-index: 1; display: block; max-width: 76%; overflow-wrap: normal; word-break: normal; hyphens: none; text-shadow: 0 1px 6px rgba(0, 0, 0, .25); }
.hmcat-art {
  position: absolute; right: -7%; bottom: -9%; width: 46%; aspect-ratio: 1; object-fit: cover; border-radius: 4px;
  transform: rotate(25deg); box-shadow: 0 2px 4px rgba(0, 0, 0, .2), 0 8px 24px rgba(0, 0, 0, .4); transition: transform .2s ease;
}
.hmbrowse .hmcat:hover .hmcat-art { transform: rotate(25deg) scale(1.05); }
.hmcat-heart { display: grid; place-items: center; box-shadow: none; }
.hmcat-heart svg { width: 62%; height: 62%; fill: #fff; }
.hmbrowse .hmcat:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.hmbrowse.browse-all .hmbtools input { width: min(100%, 480px); min-height: 44px; border-radius: 22px; padding-inline: 18px; font-size: 15px; }
:host([home][phone]) .hmbrowse.browse-all .hmbtools input { width: 100%; }
.hmbtools [hidden] { display: none; }
/* the drawer button at the right end of the desktop search box */
.hmsearch-browse { display: none; }
.hmbavatar[hidden], .hmcats h3[hidden] { display: none; }
/* v11.72: no focus rings from taps on the phone's browse pages (focus moves there when a page opens) */
:host([home][phone]) .hmbrowse :focus-visible { outline: none; box-shadow: none; }
/* v11.72: phone Browse all = Spotify's Search page (sizes from an iPhone screenshot, 375pt wide) */
:host([home][phone]) .hmbrowse.search-page .hmbback { display: none; }
/* v11.75: computers: Browse all and its pages like Spotify's */
:host([home]:not([phone])) .hmbrowse.round-back .hmbback {
  display: grid; place-items: center; flex: none; width: 32px; height: 32px; min-height: 0; padding: 0; border-radius: 50%;
  background: rgba(0, 0, 0, .55); color: #fff;
}
:host([home]:not([phone])) .hmbrowse.round-back .hmbback svg { width: 20px; height: 20px; fill: currentColor; transform: rotate(90deg); }
:host([home]:not([phone])) .hmbrowse.round-back .hmbback:hover { background: rgba(0, 0, 0, .75); }
:host([home]:not([phone])) .hmbrowse.browse-all .hmbheading {
  /* v11.78: the top row stays put; the tiles scroll under it */
  position: sticky; top: -2px; z-index: 3; box-sizing: content-box; /* -2px: over the pane's top padding */ min-height: 48px; margin: 0 -4px; padding: 8px 4px;
  background: #1e1b24; box-shadow: 0 6px 12px -6px rgba(0, 0, 0, .5);
}
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtitle {
  position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap;
}
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtools {
  position: sticky; top: 6px; z-index: 4; justify-content: center; margin: -56px auto 16px; max-width: 840px; pointer-events: none;
}
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtools > * { pointer-events: auto; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcats > h3:first-child { margin-top: 12px; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtools input {
  width: min(100% - 96px, 480px); min-height: 48px; padding: 0 16px 0 48px; border-radius: 24px; background: #1f1f1f;
  color: #fff; font: 400 16px var(--t); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .06);
  background: #1f1f1f url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23b3b3b3'%3E%3Cpath d='M10 2.5a7.5 7.5 0 0 1 5.9 12.1l5.3 5.3-1.4 1.4-5.3-5.3A7.5 7.5 0 1 1 10 2.5zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z'/%3E%3C/svg%3E") no-repeat 14px center / 24px;
}
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtools input:hover { box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .2); background-color: #2a2a2a; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmbtools input:focus { box-shadow: inset 0 0 0 2px #fff; outline: none; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcats { max-width: 840px; margin-inline: auto; padding-bottom: 24px; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcats h3 { margin: 28px 0 16px; font: 700 24px/1.2 var(--t); letter-spacing: -.02em; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcat-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 176px), 1fr)); gap: 24px; }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcat { padding: 16px; font-size: clamp(18px, 2cqw, 24px); }
:host([home]:not([phone])) .hmbrowse.browse-all .hmcat-art { width: 43%; right: -6%; bottom: -7%; }
/* the genre page: a coloured band with a huge title, then rows */
:host([home]:not([phone])) .hmbrowse.tile-page {
  padding: 16px 24px 24px; border-radius: 8px;
  background: linear-gradient(var(--cat, #535353) 0, color-mix(in srgb, var(--cat, #535353) 70%, #000) 300px,
    color-mix(in srgb, var(--cat, #535353) 22%, #121212) 300px, #121212 620px) no-repeat;
}
:host([home]:not([phone])) .hmbrowse.tile-page .hmbheading { flex-wrap: wrap; align-content: flex-end; min-height: 268px; margin: 0 0 32px; } /* v11.79: title at the band's foot */
:host([home]:not([phone])) .hmbrowse.tile-page .hmbtitle {
  flex-basis: 100%; font: 800 clamp(48px, 8cqw, 96px)/1 var(--t); letter-spacing: -.04em; overflow-wrap: anywhere;
}
:host([home]:not([phone])) .hmbrowse.tile-page .hmbstatus:empty { display: none; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-head { margin: 8px 0 8px; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-head h3 { margin: 0; font: 700 24px/1.2 var(--t); letter-spacing: -.02em; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-head .hm-show-all {
  min-height: 0; padding: 0; border-radius: 0; background: none; color: #b3b3b3; font: 700 14px var(--t);
}
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-head .hm-show-all:hover { color: #fff; text-decoration: underline; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-row {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); grid-auto-rows: 0; grid-template-rows: auto;
  gap: 0 4px; margin: 0 -12px 28px; padding: 0; overflow: hidden;
}
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-item { width: auto; padding: 12px; border-radius: 8px; transition: background-color .15s ease; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-item:hover { background: rgba(255, 255, 255, .07); }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-art { width: 100%; height: auto; aspect-ratio: 1; border-radius: 6px; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-art.hm-artist-cover { border-radius: 50%; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-info { margin-top: 8px; }
:host([home]:not([phone])) .hmbrowse.tile-page .hmsec-text { display: block; -webkit-line-clamp: unset; }
.hmsec-text b { display: block; overflow: hidden; color: #fff; font: 400 16px/1.35 var(--t); white-space: nowrap; text-overflow: ellipsis; }
.hmsec-text small {
  display: -webkit-box; overflow: hidden; margin-top: 2px; color: #b3b3b3; font: 400 14px/1.35 var(--t);
  -webkit-line-clamp: 2; -webkit-box-orient: vertical;
}
.hmsec-text small:empty { display: none; }
/* a Show all page from it: a plain grid of covers */
:host([home]:not([phone])) .hmbrowse.flat-page .hmbheading { margin: 8px 0 24px; gap: 16px; }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbtitle { font: 700 32px/1.2 var(--t); letter-spacing: -.02em; }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbstatus { display: none; }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbgrid { grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px 4px; margin-inline: -12px; }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbgrid article { padding: 12px; background: none; }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbgrid article:hover { background: rgba(255, 255, 255, .07); }
:host([home]:not([phone])) .hmbrowse.flat-page .hmbgrid .hmbcover { border-radius: 6px; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
:host([home][phone]) .hmbrowse.search-page .hmbheading { gap: 12px; margin: 10px 0 18px; min-height: 40px; }
:host([home][phone]) .hmbrowse.search-page .hmbtitle { font: 700 26px/1.1 var(--t); letter-spacing: -.02em; }
.hmbavatar {
  display: grid; place-items: center; flex: none; width: 32px; height: 32px; border-radius: 50%;
  background: #1ed760; color: #000; font: 500 16px/1 var(--t);
}
:host([home][phone]) .hmbrowse.search-page .hmbtools { margin-bottom: 16px; }
:host([home][phone]) .hmbrowse.search-page .hmbtools input {
  width: 100%; min-height: 48px; padding: 0 12px 0 48px; border-radius: 6px; color: #000; font: 500 16px var(--t);
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M10 2.5a7.5 7.5 0 0 1 5.9 12.1l5.3 5.3-1.4 1.4-5.3-5.3A7.5 7.5 0 1 1 10 2.5zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z'/%3E%3C/svg%3E") no-repeat 14px center / 24px;
}
:host([home][phone]) .hmbrowse.search-page .hmbtools input::placeholder { color: #535353; opacity: 1; }
:host([home][phone]) .hmbrowse.search-page .hmcat-grid { gap: 16px; }
:host([home][phone]) .hmbrowse.search-page .hmcat {
  aspect-ratio: 2.68; padding: 9px 9px; border-radius: 4px; font: 700 17px/1.15 var(--t); letter-spacing: -.01em;
}
:host([home][phone]) .hmbrowse.search-page .hmcat-name { max-width: 76%; }
:host([home][phone]) .hmbrowse.search-page .hmcat-art { width: 31%; right: -3%; bottom: -14%; border-radius: 3px; }
:host([home][phone]) .hmbrowse.search-page .hmcats h3 { margin: 30px 0 14px; font: 700 22px/1.2 var(--t); letter-spacing: -.02em; }
/* v11.72: phone genre page: the tile's colour at the top, a big title, rows of covers */
:host([home][phone]) .hmbrowse.tile-page {
  /* v11.73: the colour starts at the very top (over the home screen's top padding) */
  margin-top: calc(-1 * max(8px, var(--c3d-safe-top, 0px))); padding-top: max(8px, var(--c3d-safe-top, 0px));
  background: linear-gradient(color-mix(in srgb, var(--cat, #535353) 55%, #121212) 0, #121212 220px) no-repeat;
}
:host([home][phone]) .hmbrowse.tile-page .hmbheading { flex-wrap: wrap; row-gap: 0; margin: 4px 0 0; }
:host([home][phone]) .hmbrowse.tile-page .hmbback { width: 44px; height: 44px; background: rgba(0, 0, 0, .22); }
:host([home][phone]) .hmbrowse.tile-page .hmbtitle { flex-basis: 100%; margin-top: 14px; font: 700 40px/1.2 var(--t); letter-spacing: -.03em; }
:host([home][phone]) .hmbrowse.tile-page .hmb-layout { display: none; }
:host([home][phone]) .hmbrowse.tile-page .hmbstatus:empty { display: none; }
:host([home][phone]) .hmbrowse.tile-page .hmcats h3 { margin: 16px 0 10px; font: 700 22px/1.2 var(--t); letter-spacing: -.02em; }
:host([home][phone]) .hmbrowse.tile-page .hmcats > h3:first-child { margin-top: 12px; }
/* v11.74: row headings with Show all on the genre page */
:host([home][phone]) .hmbrowse.tile-page .hmsec-head { margin: 16px 0 10px; }
:host([home][phone]) .hmbrowse.tile-page .hmcats > .hmsec-head:first-child { margin-top: 12px; }
:host([home][phone]) .hmbrowse.tile-page .hmsec-head h3 { margin: 0; }
:host([home][phone]) .hmbrowse.tile-page .hmsec-head .hm-show-all { font: 600 13px var(--t); }
.hmsec-row {
  display: flex; gap: 12px; margin-inline: -16px; padding-inline: 16px; overflow-x: auto; scroll-snap-type: x mandatory;
  scroll-padding-inline: 16px; scrollbar-width: none;
}
.hmsec-row::-webkit-scrollbar { display: none; }
/* v11.73: every cover in a row the same size, lined up at the top */
.hmsec-row { align-items: flex-start; }
.hmsec-item { flex: none; display: flex; flex-direction: column; width: 140px; scroll-snap-align: start; }
.hmbrowse .hmsec-art {
  position: relative; display: block; flex: none; width: 140px; height: 140px; min-height: 0; padding: 0; overflow: hidden;
  border-radius: 4px; background: #282828;
}
.hmsec-info { align-items: flex-start; margin-top: 10px; }
.hmsec-art .hm-real-art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hmsec-art.hm-artist-cover { border-radius: 50%; }
.hmsec-text {
  flex: 1; min-width: 0; display: -webkit-box; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  color: #b3b3b3; font: 400 14px/1.3 var(--t);
}
:host([home]:not([phone])) .hmh .hmsearch-browse:not([hidden]) {
  position: absolute; inset-block: 0; inset-inline-end: 6px; display: grid; place-items: center; width: 40px;
  min-height: 0; padding: 0; border-radius: 50%; background: transparent; color: rgba(255, 255, 255, .7); cursor: pointer;
}
:host([home]:not([phone])) .hmh .hmsearch-browse::before {
  content: ''; position: absolute; inset-inline-start: -5px; inset-block: 10px; width: 1px; background: rgba(255, 255, 255, .3);
}
:host([home]:not([phone])) .hmh .hmsearch-browse:hover { color: #fff; }
/* v11.93: Spotify's search field: #1f1f1f (like the Home button), #2a2a2a with a faint edge on hover */
:host([home]:not([phone])) .hmh .hmsearch { background: #1f1f1f; transition: background-color .2s ease, box-shadow .2s ease; }
:host([home]:not([phone])) .hmh .hmsearch-wrap:hover .hmsearch { background: #2a2a2a; box-shadow: inset 0 0 0 1px #333; }
.hmsearch-browse svg { width: 22px; height: 22px; fill: currentColor; }
:host([home]:not([phone])) .hmh .hmsearch-wrap:has(.hmsearch-browse:not([hidden])) .hmsearch { padding-inline-end: 88px; }
:host([home]:not([phone])) .hmh .hmsearch-wrap:has(.hmsearch-browse:not([hidden])) .hmsearch-clear { inset-inline-end: 50px; }
.hmbgrid article { position: relative; min-width: 0; padding: 8px; border-radius: 8px; background: rgba(255,255,255,.05); }
.hmbgrid article:hover, .hmbgrid article:focus-within { background: rgba(255,255,255,.10); }
.hmbgrid article b, .hmbgrid article small { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; margin-top: 5px; }
.hmbgrid small { color: #c5bac9; }
.hmbgrid .hmbcover { position: relative; display: block; width: 100%; aspect-ratio: 1; overflow: hidden; padding: 0; }
:is(.hmc, .hmbgrid, .hmpin-play) .hm-artist-cover { border-radius: 50%; }
.hmbcover img { display: block; width: 100%; height: 100%; object-fit: cover; }
.hmbcover-wrap { position: relative; }
:host([home][phone]) .hmbgrid.shelf-list { grid-template-columns: minmax(0, 1fr); gap: 6px; }
.hmbgrid.shelf-list article { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: center; gap: 12px; }
.hmbgrid.shelf-list article .hm-pin-info { align-items: center; margin-top: 0; }
.hmbgrid.shelf-list article .hm-pin-info > .hmpin { align-items: center; }
.hmbgrid.shelf-list article b { margin-top: 0; }
:host(:not([phone]):not([land])) .hmbgrid .hmbcover-wrap > .hmbplay {
  opacity: 0; pointer-events: none;
}
:host(:not([phone]):not([land])) .hmbgrid .hmbcover-wrap:is(:hover, :has(:focus-visible)) > .hmbplay {
  opacity: 1; pointer-events: auto;
}
.hmbgrid article .hmbplay, .hmtile-play-now, .hmc .hma > .hmpl {
  position: absolute; top: 14px; inset-inline-end: 14px; z-index: 2; display: grid; place-items: center;
  width: 36px; height: 36px; padding: 0; border: 0; border-radius: 50%; background: #1ed760; color: #111; cursor: pointer;
}
.hmbplay svg, .hmc .hma > .hmpl svg { width: 18px; height: 18px; fill: currentColor; }
:host([phone]) .hmbgrid:not(.tracks) article .hmbplay,
:host([land]) .hmbgrid:not(.tracks) article .hmbplay { display: none; }
.hmbgrid.tracks { grid-template-columns: 1fr; gap: 4px; }
.hmbgrid.tracks article { display: grid; grid-template-columns: 32px minmax(0, 1fr) 36px; align-items: center; gap: 8px; }
.hmbgrid.tracks article b { margin-top: 0; }
.hmbgrid.tracks article .hmbplay { position: relative; inset: auto; }
.hmbmore { margin-top: 14px; }
.hmgrid-pager { margin: 16px 16px 4px; }
.hmgrid-pager p { margin: 0 0 6px; color: #c5bac9; font: 500 13px var(--t); }
.hmgrid-pager p:empty { display: none; }
.hmgrid-more { min-height: 40px; padding: 0 14px; border: 0; border-radius: 8px; background: #343038; color: #fff; font: 600 13px var(--t); cursor: pointer; }
.hmgrid-more:disabled { opacity: .55; cursor: wait; }
.hmtile-play-now, .hmc .hma > .hmpl { display: none; top: auto; bottom: 12px; }
:host([home]:not([phone])) .can-pin .hmtile-play-now,
:host([home]:not([phone])) .hmc .hma > .hmpl {
  display: grid; opacity: 0; bottom: 12px;
}
:host([home]:not([phone])) .can-pin:is(:hover, :focus-within) .hmtile-play-now,
:host([home]:not([phone])) .hmc:is(:hover, :focus-within) > .hmpl { opacity: 1; }
:host([home][land]) .hmc .hma > :is(.hmpl, .hmtile-play-now) {
  inset: 50% auto auto 50%; transform: translate(-50%, -50%);
}
:host([home]:not([phone]):not([land])) .hmc .hma > :is(.hmpl, .hmtile-play-now),
:host(:not([phone]):not([land])) .hmbgrid .hmbcover-wrap > .hmbplay {
  inset: auto 4.7% 4.7% auto;
  width: 28%; min-width: 32px; height: auto; min-height: 0; aspect-ratio: 1;
}
:host([home]:not([phone]):not([land])) .hmc .hma > :is(.hmpl, .hmtile-play-now) svg,
:host(:not([phone]):not([land])) .hmbgrid .hmbcover-wrap > .hmbplay svg { width: 50%; height: 50%; }
:host([home]:not([phone]):not([land])) .hmc .hm-artist-cover > :is(.hmpl, .hmtile-play-now),
:host(:not([phone]):not([land])) .hmbgrid .hmbcover-wrap:has(.hm-artist-cover) > .hmbplay { right: 15%; bottom: 15%; }
.hmc .hma > .hmpl { pointer-events: none; }
:host([home]:not([phone])) .hmq .hmtile-play-now { inset-inline-end: 12px; bottom: 14px; }
.hmbrowse button.busy { opacity: .65; }
.hmbplay[data-play-destination]:is(:hover, :focus-visible)::after {
  content: attr(data-play-destination); position: absolute; inset-inline-end: 0; bottom: calc(100% + 4px);
  z-index: 3; width: max-content; max-width: 145px; padding: 4px 7px; border-radius: 4px;
  color: #fff; background: #252129; font: 600 11px/1.25 var(--t);
  text-align: start; overflow-wrap: anywhere; pointer-events: none;
}
.hmbheading .hmbplayall { position: relative; }
.hmshelfcontrols { display: none; }
:host([home]:not([phone])) .hmshelfhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 28px 0 12px; }
:host([home]:not([phone])) .hmshelfhead h3 { margin: 0; }
:host([home]:not([phone])) .hmshelfcontrols { display: flex; gap: 6px; flex: none; }
.hmshelfcontrols button { min-width: 36px; min-height: 36px; padding: 0 10px; border: 0; border-radius: 18px; background: #343038; color: #fff; font: 600 13px var(--t); cursor: pointer; }
.hmshelfcontrols button + button { font-size: 24px; }
.hmshelfcontrols button:disabled { opacity: .4; cursor: default; }
:host([home][phone]) .hmshelfhead {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 18px 16px 8px;
}
:host([home][phone]) .hmb .hmshelfhead h3 { margin: 0; }
:host([home][phone]) .hmshelfhead:not(.hm-grid-heading) .hmshelfcontrols { display: flex; align-items: baseline; flex: none; }
:host([home][phone]) .hmshelfcontrols button:not(.hm-show-all) { display: none; }
:host([home][phone]) .hmshelfcontrols .hm-show-all {
  display: inline-flex; align-items: baseline; min-height: 0; padding: 10px 0;
  border-radius: 0; background: none; color: #b3b3b3; line-height: 1.3; white-space: nowrap;
}
:host([home][phone]) .hm-show-all:is(:hover, :focus-visible) { color: #fff; text-decoration: underline; }
:host([home]:not([phone])) .hmc { position: relative; width: clamp(148px, 18cqw, 220px); box-sizing: border-box; padding: 10px; border-radius: 8px; transition: background-color .15s ease; }
:host([home]:not([phone])) .hmc:hover { background: rgba(255, 255, 255, .08); }
:host([home]:not([phone])) .hmc .hma { width: 100%; height: auto; aspect-ratio: 1; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
:host([home]:not([phone])) .hmc .hmt b { font-size: 15px; }
:host([home]:not([phone])) .hmc .hmt span { font-size: 14px; }
:host([home]:not([phone])) .hmq:active, :host([home]:not([phone])) .hmc:active { opacity: .8; }
:host([home]:not([phone])) .hmq { position: relative; }
:host([home]:not([phone])) .hmq:not(:has(.hmtile-play-now))::after { content: ""; position: absolute; right: 10px; top: 50%; width: 34px; height: 34px; margin-top: -17px; border-radius: 50%; opacity: 0; transition: opacity .15s ease;
  background: #1ed760 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z'/%3E%3C/svg%3E") center / 18px no-repeat; box-shadow: 0 4px 10px rgba(0, 0, 0, .4); }
:host([home]:not([phone])) .hmq:not(:has(.hmtile-play-now)):hover::after, :host([home]:not([phone])) .hmq:not(:has(.hmtile-play-now)):focus-visible::after { opacity: 1; }
:host([home]:not([phone])) .hmq > .hmt { padding-right: 52px; }
/* ---------- v11.33: Default theme: a big cover (Spotify style) and the full-screen cover viewer ----------
   .art-box is placed by _placeArt (left / top / width); on the upright phone it lives in .pgs and scrolls with the
   page. The viewer is a modal <dialog> (top layer), so it covers Home Assistant's header and the controls. */
.art-player { display: none; }
:host([art-theme]) #tape { visibility: hidden; }
:host([art-theme]:not([home])) .art-player { display: block; position: absolute; inset: 0; z-index: 2; pointer-events: none; }
.art-box {
  display: none; position: absolute; box-sizing: border-box; aspect-ratio: 1; border-radius: 1.4%; overflow: hidden;
  background: rgba(255, 255, 255, .08) center / 26% no-repeat;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23999' d='M12 3v10.55A4 4 0 1 0 14 17V7h4V3z'/%3E%3C/svg%3E");
  box-shadow: 0 14px 36px rgba(0, 0, 0, .42), 0 3px 10px rgba(0, 0, 0, .28);
  pointer-events: auto; cursor: zoom-in; touch-action: pan-y; user-select: none; -webkit-user-select: none;
  -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
  transition: translate .28s cubic-bezier(.2, .8, .2, 1), opacity .3s ease;
}
:host([art-theme]:not([home])) .art-box:not(.off) { display: block; }
.art-box.drag { transition: none; }
.art-box.dim { opacity: 1; } /* v11.92: Jump back in shows the last song at full brightness, as on Spotify (was .45) */
.art-box:focus { outline: none; }
.art-box.kbd:focus-visible { outline: 2px solid #fff; outline-offset: 4px; } /* v11.35: no ring after a tap (iPhone showed one) */
:host(:not([phone]):not([land])) .art-box { border-radius: 2.2%; } /* v11.34: Spotify's desktop cover corners */
/* v11.34: desktop: the song title top left, in line with the ⋯ button, shown with the controls */
.art-title { display: none; }
:host([art-theme]:not([phone]):not([land]):not([home])) .art-title {
  display: block; position: absolute; z-index: 6; top: var(--c3d-desktop-header-top); left: 24px; right: 84px;
  height: var(--c3d-desktop-header-height); line-height: var(--c3d-desktop-header-height);
  overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #fff; font: 700 16px/var(--c3d-desktop-header-height) var(--t);
  opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s;
}
:host([art-theme][ctl]:not([phone]):not([land]):not([home])) .art-title { opacity: 1; visibility: visible; transition: opacity .25s ease; }
.art-box img { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; -webkit-user-drag: none; }
.art-box img[hidden] { display: none; }
/* v11.88: the home screen shows it (no big cover there). v11.96: computers show it on Now Playing too, like the other
   themes; phones (upright or sideways) still hide it */
:host([art-theme][phone]:not([home])) .np-cover, :host([art-theme][land]:not([home])) .np-cover { display: none; }
/* v11.39 (v11.40: every theme but the Tape Recorder deck), phone held upright, Spotify's layout: no bottom row (Home / Queue / Connect / Full screen);
   Connect + where the song comes from under shuffle, Queue under repeat (.npx); no source line under the artist;
   the page's first card peeks in at the bottom (.pgs shorter) so it is clear there is more below. */
.npx { display: none; }
:host([phone]:not([deck]):not([home])) .ctl .ext { display: none; }
:host([phone]:not([deck]):not([home])) .npx { order: 4; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; margin: 0 0 2px; }
.ctl .npx button:not(.quality-sticker) {
  display: inline-flex; align-items: center; gap: 10px; min-width: 0; height: 44px; margin: 0 -6px; padding: 0 6px; border: 0; background: none;
  color: rgba(255, 255, 255, .85); font: 500 15px/1.2 var(--t); cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.ctl .npx svg { flex: none; width: 26px; height: 26px; fill: currentColor; }
.npx-t { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: rgba(255, 255, 255, .75); }
.npx-t:empty { display: none; }
.npx-c.away svg { color: #1ed760; } /* playing on another device */
.npx button:focus { outline: none; }
.npx button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
:host([phone]:not([deck])) .np .dev.src { display: none; }
/* (v11.42: the card peek and the controls' bottom room are in the Spotify-scaled block at the end of CARD_CSS) */
:host([phone]:not([deck])) .np .lk.on { color: inherit; }
.np .lk.on { color: inherit; } /* v11.57: the tick draws its own green */
:host([land]:not([deck])) .np .lk svg { width: 34px; height: 34px; } /* v11.57: sideways, the circle 28 px across */
:host([phone]:not([deck])) .np .lk svg { width: 35px; height: 35px; } /* v11.41: the circle 29 px across, as in Spotify */
/* v11.41: the lyrics microphone sits left of Queue in the row under the buttons */
.npx-r { display: inline-flex; align-items: center; gap: 22px; }
.ctl .npx button.phone-lyrics { color: rgba(255, 255, 255, .35); } /* v11.46: grey without lyrics (button. beats the row's white) */
.ctl .npx button.phone-lyrics.available { color: rgba(255, 255, 255, .85); }
.ctl .npx button.phone-lyrics.on { color: #1ed760; }
.ctl .npx .phone-lyrics:disabled { opacity: 1; cursor: default; }
.ctl .npx .phone-lyrics[hidden] { display: none; }
/* v11.49: phone held sideways (not the deck): the same row as upright instead of the bottom row (no Full screen: it is
   in the ⋯ menu): Connect as a pill on the left ("<device> • <source>", green while a song plays, speaker icon), then
   the lyrics microphone (a plain on / off toggle: grey without lyrics, white with, green while open) and Queue at the
   right end, lined up with the shuffle / repeat icons above. */
:host([land]:not([deck]):not([home])) .ctl .ext { display: none; }
:host([land]:not([deck]):not([home])) .npx { order: 3; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; margin-top: 14px; }
:host([land]) .ctl .npx .npx-c {
  flex: 0 1 auto; min-width: 0; max-width: calc(100% - 106px); height: 48px; margin: 0 0 0 -2px; padding: 0 12px 0 10px; gap: 8px;
  border-radius: 14px; background: rgba(255, 255, 255, .08); font: 600 13px/1.2 var(--t); filter: none;
}
:host([land]) .ctl .npx .npx-c.live { background: rgba(30, 215, 96, .14); }
:host([land]) .npx-c.live, :host([land]) .npx-c.live .npx-t { color: #1ed760; }
:host([land]) .ctl .npx svg { width: 26px; height: 26px; }
:host([land]) .npx-r { gap: 14px; }
:host([land]) .ctl .npx .npx-r button { width: 44px; height: 48px; margin: 0; padding: 0; justify-content: center; }
:host([land]) .ctl .npx .npx-r button:last-child { margin-right: -5px; } /* the icon's right edge under repeat's */
:host([land]:not([deck])) .np .dev.src { display: none; } /* the source is in the Connect pill now */
/* v11.35: the cover viewer's styles are in ART_VIEW_CSS (it lives in its own shadow root on document.body) */
/* CD Player. The case and electronics stay still; only the disc rotates. */
.cd-player { display: none; }
:host([cd-player]) #tape { visibility: hidden; }
:host([cd-player]:not([home])) .cd-player { position: absolute; inset: 0; z-index: 2; display: block; pointer-events: none; }
.cd-player.off { visibility: hidden; }
.cd-box {
  position: absolute; box-sizing: border-box; aspect-ratio: 1 / ${CD_CASE_HEIGHT}; container-type: inline-size;
  border: 1px solid #e6edf1b3; border-radius: 2%; color: #293139;
  background: linear-gradient(145deg, #f3f8ff26, #cedbea09 45%, #b9d5de1c), #25303140;
  box-shadow: inset 0 0 0 2px #edf8ff42, inset 0 0 0 4px #060b114a, 0 12px 30px #0007;
}
:host([cd-player]:not([fs-lyrics-expanded])) .cd-player:not([inert]) .cd-box {
  pointer-events: auto; user-select: none; -webkit-touch-callout: none;
}
.cd-window { position: absolute; inset: 7cqw 7% auto; aspect-ratio: 1; touch-action: pan-y pinch-zoom; }
.cd-board {
  position: absolute; inset: 0; border-radius: 2%; border: 1px solid #a5c2a84d;
  --cd-trace: #a9a58365;
  --cd-solder: #dccdaa9c;
  background:
    repeating-linear-gradient(90deg, transparent 0 1.35cqw, var(--cd-trace) 1.35cqw 1.5cqw) 39% 1% / 53% 8% no-repeat,
    repeating-linear-gradient(0deg, transparent 0 1.45cqw, var(--cd-trace) 1.45cqw 1.6cqw) right 60% / 23% 54% no-repeat,
    linear-gradient(135deg, #212825e6, #101618c2 66%, #252b25e6);
}
.cd-chip {
  position: absolute; width: 10%; height: 7%; right: 4%; top: 5%;
  background: repeating-linear-gradient(90deg, var(--cd-solder) 0 .22cqw, transparent .22cqw .65cqw);
}
.cd-chip::after {
  content: ""; position: absolute; inset: 19% -1px; border: 1px solid #68706a; border-radius: 1px;
  background: radial-gradient(circle at 13% 24%, #929b97 0 5%, transparent 8%), linear-gradient(#292f32, #101416);
}
.cd-chip + .cd-chip { right: 4%; top: auto; bottom: 6%; transform: rotate(90deg); }
.cd-chip.cd-chip-controller { left: 28%; top: 4%; right: auto; width: 13%; height: 10%; }
.cd-board::before {
  content: ""; position: absolute; inset: 10% auto auto 3%; width: 7%; height: 19%;
  background: var(--cd-trace);
  clip-path: polygon(0 0, 100% 0, 100% 24%, 31% 24%, 31% 43%, 100% 43%, 100% 66%, 31% 66%, 31% 83%, 100% 83%, 100% 100%, 87% 100%, 87% 89%, 18% 89%, 18% 60%, 87% 60%, 87% 49%, 18% 49%, 18% 18%, 87% 18%, 87% 6%, 0 6%);
}
.cd-solder-pads {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle, var(--cd-solder) 0 .18cqw, transparent .25cqw) 11% 4% / 1.25cqw 1cqw repeat,
    repeating-linear-gradient(90deg, transparent 0 .9cqw, var(--cd-trace) .9cqw 1cqw) 0 0 / 100% 100%;
  clip-path: polygon(13% 2%, 25% 2%, 25% 12%, 9% 12%, 9% 21%, 3% 21%, 3% 11%, 13% 11%,
    13% 2%, 67% 2%, 95% 2%, 95% 18%, 99% 18%, 99% 91%, 87% 91%, 87% 74%, 94% 74%, 94% 19%, 83% 19%, 83% 10%, 67% 10%, 67% 2%);
}
.cd-board-logic { position: absolute; inset: 5% 11% auto 37%; height: 18%; }
.cd-board-logic .cd-logic-controller {
  inset: 3% auto auto 16%; width: 24%; height: 68%; transform: none;
  background:
    repeating-linear-gradient(90deg, var(--cd-solder) 0 .18cqw, transparent .18cqw .65cqw) center / 78% 100% no-repeat,
    repeating-linear-gradient(0deg, var(--cd-solder) 0 .18cqw, transparent .18cqw .65cqw) center / 100% 78% no-repeat;
}
.cd-board-logic .cd-logic-controller::after { inset: 13%; }
.cd-board-logic .cd-logic-memory { inset: 29% 0 auto auto; width: 33%; height: 61%; transform: none; }
.cd-board-logic .cd-logic-memory::after {
  background: linear-gradient(#d9cc9b, #afa47d) center / 68% 48% no-repeat, linear-gradient(#2b3031, #131819);
}
.cd-board-logic .cd-capacitor { inset: 4% auto auto 49%; width: 8%; }
.cd-board-logic .cd-capacitor + .cd-capacitor { inset: 57% auto auto 46%; width: 6%; }
.cd-board-logic .cd-board-connector { inset: 65% auto auto 2%; width: 15%; height: 34%; transform: rotate(-52deg); }
.cd-board-connector {
  position: absolute; right: 8%; bottom: 6%; width: 10%; height: 4%;
  border: 1px solid #aaa080;
  background: repeating-linear-gradient(90deg, #b5a777 0 .25cqw, #4d4231 .25cqw .55cqw);
  box-shadow: inset 0 .9cqw #d7ccab, 0 .35cqw .5cqw #0009;
}
.cd-capacitor {
  position: absolute; inset: 20% auto auto 61%; width: 6%; aspect-ratio: 1; border-radius: 50%;
  border: 1px solid #96a6a5;
  background: conic-gradient(from 125deg, #151d24 0 26%, #666c70 27% 35%, #bcc5c5 36% 59%, #5c686e 62% 100%);
  box-shadow: inset 0 0 0 1px #283034, 1px 2px 2px #0008;
}
.cd-capacitor::after {
  content: ""; position: absolute; inset: 14%; border-radius: 50%;
  background: linear-gradient(35deg, transparent 45%, #5c666a 47% 52%, transparent 54%),
    linear-gradient(125deg, transparent 45%, #5c666a 47% 52%, transparent 54%), linear-gradient(#cbd2d0, #77858a);
}
.cd-board .cd-capacitor { inset: 15% 4% auto auto; width: 5%; }
.cd-resistors {
  position: absolute; inset: 6% auto auto 5%; display: grid; gap: 1cqw; width: 7%;
}
.cd-resistors i {
  height: 1.3cqw; border-radius: 1px;
  background: linear-gradient(90deg, #acb9b9 0 20%, #202325 20% 80%, #acb9b9 80%);
  box-shadow: 0 1px 1px #000a;
}
.cd-resistors i:nth-child(2) { margin-left: 18%; background: linear-gradient(90deg, #c9cbc1 0 18%, #aa7d4d 18% 82%, #c9cbc1 82%); }
.cd-footer .cd-resistors { inset: auto auto 13% 69%; width: 6%; gap: .65cqw; }
.cd-spindle {
  position: absolute; inset: 4px; border-radius: 50%;
  box-shadow: 0 4px 10px #0009;
}
.cd-disc {
  position: absolute; inset: 0; border-radius: 50%; will-change: transform;
  background: radial-gradient(circle closest-side, transparent 98.7%,
    #a6bcc225 98.9%, #c8d9df4d 99.45%, #a4bcc541 99.8%, transparent 100%);
}
.cd-disc::before {
  /* 0.65% of a 120 mm disc leaves just under 0.8 mm of clear plastic. */
  content: ""; position: absolute; inset: .65%; border-radius: 50%;
  background:
    radial-gradient(circle closest-side, transparent 0 11%, #e6e7dd66 12% 18%, #596875bb 19% 22%, transparent 23% 97.3%,
      #70838d 98%, #c4d0d4 98.85%, #e0e8e9 99.25%, #687e8b 100%),
    conic-gradient(from 30deg, #b0bac5 0deg, #e6edec 42deg, #d6e4d9 60deg, #e4cddc 78deg, #aebbc5 107deg,
      #7e8d98 160deg, #c1c9d2 184deg, #e3d5eb 213deg, #c1e2e2 234deg, #efe7cb 252deg, #a6b4bf 288deg, #b0bac5 360deg);
}
.cd-hub {
  position: absolute; inset: 34%; border: 1px solid #e4e9ec80; border-radius: 50%;
  background: radial-gradient(circle, #c2c9ca 0 4%, #171d23 6% 32%, #4d555b 34%, #252c32 37% 48%,
    #546068 50%, #262d33 52% 62%, #899297 64%, #30383e 66% 83%, #858e91a6 86%);
}
.cd-disc-label {
  position: absolute; inset: 13% 16% auto; text-align: center; color: #151515;
  font: 400 8.6cqw/1 "Reenie Beanie", Noteworthy, cursive;
  -webkit-text-stroke: .18cqw currentColor;
}
.cd-disc-label > * {
  display: block; overflow: hidden; padding: .025em .06em; white-space: nowrap; text-overflow: ellipsis;
  background: linear-gradient(#26303666, #26303666) center bottom / 100% .2cqw no-repeat;
}
.cd-artist { font-size: .8em; }
.cd-disc-type, .cd-disc-specs {
  position: absolute; top: 50%; transform: translateY(-50%); width: 24%; display: grid; justify-items: center; gap: .8cqw;
  color: #252c31; text-align: center; font: 700 3.5cqw/1 var(--t);
}
.cd-disc-type { left: 7.5%; }
.cd-disc-specs { right: 7.5%; }
.cd-disc-specs span {
  width: 100%; padding: .65cqw .15cqw; border: .2cqw solid #26303663; border-radius: .4cqw;
  white-space: nowrap;
}
.cd-disc-specs small { font-size: .68em; }
.cd-drive {
  position: absolute; inset: 3px; border-radius: 1%; overflow: hidden;
}
/* The solid tray masks the pickup assembly at the circular inner wall. */
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-drive {
  clip-path: circle(48.5%);
}
.cd-pickup-slots { fill: #0e1317; stroke: #666e71; stroke-opacity: .5; stroke-width: .15; }
.cd-drive-fastener {
  position: absolute; width: 5.6%; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, #171a1c 0 19%, #939b8d 22% 35%, #515c4d 37% 47%,
    var(--cd-tray-rim, #a4b7bb88) 50% 57%, #202b23 60% 68%, transparent 71%);
  box-shadow: 0 .15cqw .28cqw #0007;
}
.cd-drive-fastener::after {
  content: ""; position: absolute; inset: 34%; border-radius: 50%;
  background: linear-gradient(45deg, #adb3aa 42%, #313735 45% 55%, #adb3aa 58%);
}
.cd-drive-fastener-left { left: 5.5%; top: 53%; }
.cd-drive-fastener-top { left: 55.5%; top: 17%; }
.cd-drive-fastener-bottom { left: 42%; top: 84.5%; }
.cd-board-components {
  position: absolute; left: 58%; top: 69%; width: 23%; height: 18%;
}
.cd-board-components .cd-chip { left: 2%; right: auto; top: 39%; width: 47%; height: 28%; transform: rotate(-43deg); }
.cd-board-components .cd-capacitor { inset: 1% 12% auto auto; width: 25%; }
.cd-board-components .cd-resistors { inset: auto 4% 10% auto; width: 26%; gap: .55cqw; }

/* Trim each bevel where it meets the other opening so the finger inlet shares the tray wall. */
.cd-tray-recess {
  position: absolute; inset: 0; pointer-events: none;
  --cd-tray-outside: radial-gradient(circle closest-side, transparent 96%, #000 97%);
  --cd-inlet-outside: radial-gradient(circle 9.4cqw at 84% 16%, transparent 91%, #000 95%);
}
.cd-tray-recess::before, .cd-tray-recess::after {
  content: ""; position: absolute; inset: 0;
}
.cd-tray-recess::before {
  background: radial-gradient(circle closest-side, transparent 94%,
    var(--cd-recess-shadow, #10171cb3) 96%, var(--cd-tray-rim, #c8daddad) 98%,
    var(--cd-recess-light, #8ca0a78c) 99%, transparent 100%);
  mask-image: var(--cd-inlet-outside);
}
.cd-tray-recess::after {
  background: radial-gradient(circle 9.4cqw at 84% 16%, transparent 75%,
    var(--cd-recess-shadow, #10171cb3) 81%, var(--cd-tray-rim, #c8daddad) 93%,
    var(--cd-recess-light, #8ca0a78c) 97%, transparent 100%);
  mask-image: var(--cd-tray-outside);
}
.cd-pickup-outline, .cd-tray-outline { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.cd-tray-outline { display: none; }
.cd-tray-outline path { fill: none; }
.cd-pickup-outline path { stroke: currentColor; stroke-width: .38; }
.cd-pickup-outline .cd-pickup-extended { stroke: none; }
.cd-pickup-outline .cd-pickup-edge { fill: none; }
.cd-player:is([data-finish="black"], [data-finish="white"])
  :is(.cd-drive-fastener, .cd-pickup-extended, .cd-pickup-edge),
.cd-player:not(:is([data-finish="black"], [data-finish="white"])) .cd-pickup-short {
  display: none;
}
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-pickup-outline {
  color: var(--cd-tray-rim);
}
.cd-player:is([data-finish="clear"], [data-finish="neon_yellow"], [data-finish="neo_blue"]) .cd-tray-outline { display: block; }
.cd-player:is([data-finish="clear"], [data-finish="neon_yellow"], [data-finish="neo_blue"]) .cd-tray-outline path {
  stroke: currentColor; stroke-width: .38;
}
.cd-player[data-finish="clear"] :is(.cd-pickup-outline, .cd-tray-outline) { color: #c8daddad; }
.cd-player[data-finish="neon_yellow"] :is(.cd-pickup-outline, .cd-tray-outline) { color: #c9ed70; }
.cd-tray-outline { overflow: hidden; }
.cd-drive-hub {
  position: absolute; inset: 36%; border-radius: 50%;
  border: 1px solid #9da5a1;
  background: radial-gradient(circle, #858c8d 0 3%, #13171b 5% 34%, #252a2f 36% 45%,
    #101417 47% 60%, #474c50 62% 65%, #22272b 67%);
  box-shadow: 0 0 0 .75cqw #14191c, 0 0 0 1cqw #5f64616b;
}
.cd-laser {
  position: absolute; left: 21%; top: 56%; width: 8%; height: 33%; transform: rotate(43deg);
  border: 1px solid #c4cbd270; border-radius: 9%; background: linear-gradient(90deg, #3e4a51, #181d20 18% 80%, #6d7779);
  box-shadow: 2px 3px 6px #0009;
}
.cd-laser::before {
  content: ""; position: absolute; inset: 13% 13% auto; aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle at 41% 39%, #e6fcff 0 7%, #63a7bd 11%, #244352 23%,
    #0b151c 34%, #85999f 39% 46%, #1a2025 49% 60%, #596469 65%, #1d2327 72%);
  box-shadow: 0 .2cqw .35cqw #0009;
}
.cd-laser::after {
  content: ""; position: absolute; inset: auto 12% 17%; aspect-ratio: 1; border: 1px solid #d8d8da;
  background: linear-gradient(135deg, #a5abad, #d6dbda 48%, #8b969c);
}
.cd-lid {
  position: absolute; inset: 3.2%; border: 1px solid #eaf3f39c; border-radius: 1.5%; pointer-events: none;
  background: linear-gradient(153deg, #f5fbff21, transparent 27% 76%, #f5fbff15);
  box-shadow: inset 0 0 0 2px #d8e4ea26, 0 0 0 2px #05090d56, 0 0 0 4px #d5e6ee38;
}
.cd-lid::before, .cd-lid::after {
  content: ""; position: absolute; left: 14%; right: 14%; height: 4%;
  background: repeating-linear-gradient(90deg, #e9f3fa6b 0 1px, #e9f3fa12 1px 4px, transparent 4px 8px);
}
.cd-lid::before { top: -1.5%; }
.cd-lid::after { bottom: -1.5%; }
.cd-art, .cd-acrylic {
  position: absolute; inset: 0; width: 100%; height: 100%;
  border-radius: 2%;
}
.cd-art { object-fit: cover; background: #181b20; }
.cd-acrylic {
  box-sizing: border-box; pointer-events: none; border: 1px solid #eff7ff40;
  background: linear-gradient(150deg, #f5faff1c, #f7fbff08 23%, transparent 35% 74%, #f7fbff0e);
  box-shadow: inset 1px 1px 0 #ffffff49, inset -1px -1px 0 #c7d9e12e, inset 0 0 5px #080b142b;
}
.cd-acrylic::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit;
  background: radial-gradient(ellipse 45% 36% at 94% 2%, var(--cd-acrylic-glint, #f7fcff2e), transparent 86%);
  box-shadow: inset .65cqw .9cqw 1.65cqw var(--cd-recess-shadow, #1119209c),
    inset -.25cqw -.2cqw .55cqw var(--cd-recess-light, #f0f8ff55);
}
.cd-footer {
  position: absolute;
  inset-inline: 7%; inset-block: 93cqw 4%;
  border-top: 1px solid transparent; border-radius: 0 0 5px 5px;
  background: linear-gradient(90deg, #aabbc328, #727c8321 47%, #202b32d9 51%, #161e23e8);
}
.cd-footer::before {
  content: ""; position: absolute; inset: 14% 3% 10% 46%; border-radius: 3px;
  background:
    repeating-linear-gradient(90deg, transparent 0 5px, #94aaa666 5px 6px, transparent 6px 11px),
    repeating-linear-gradient(0deg, transparent 0 4px, #ab9e693b 4px 5px, transparent 5px 10px);
}
.cd-ribbon {
  position: absolute; inset: auto auto 29% 31%; width: 23%; height: 29%;
  border: 1px solid #d8d7c7b8; border-radius: 2px;
  background: repeating-linear-gradient(90deg, #c6ac71 0 1px, #49463a 1px 3px);
  box-shadow: inset 0 5px #d4d3c7, 0 1px 3px #0009;
}
.cd-player[data-finish="neon_yellow"] {
  --cd-tray-rim: #daf567a3; --cd-recess-shadow: #1e280998; --cd-recess-light: #ecff9c70;
}
.cd-player[data-finish="neon_yellow"] .cd-box {
  border-color: #eaff5cda;
  background: linear-gradient(145deg, #dcff4a65, #afdd1430 44%, #cfff3c58);
  box-shadow: inset 0 0 0 2px #efff7a7a, inset 0 0 0 5px #6b8b235e, 0 12px 30px #0007;
}
.cd-player[data-finish="neon_yellow"] .cd-lid {
  border-color: #f3ff9ca6;
  background: linear-gradient(153deg, #ebff592e, transparent 28% 73%, #dfff4226);
  box-shadow: inset 0 0 0 2px #e5ff6b56, 0 0 0 2px #506d1a70, 0 0 0 4px #c6f21c57;
}
.cd-player[data-finish="neon_yellow"] .cd-acrylic {
  border-color: #efffa74f;
  background: linear-gradient(150deg, #f8ffba35, #defd7414 24%, transparent 39% 74%, #ddff5824);
}
.cd-player[data-finish="neon_yellow"] .cd-number { border-color: #eaff69a6; }
.cd-player[data-finish="neon_yellow"] .cd-footer {
  background: linear-gradient(90deg, #dfff4a4d, #e4ff5a23 49%, #334319dd 53%, #28391ae8);
}
.cd-player { --cd-cover-exit: .45s; }
.cd-player:not(.has-track) :is(.cd-spindle, .cd-art),
.cd-player:is(.cover-on, .cover-preview):has(.cd-art:not([hidden])) .cd-spindle { visibility: hidden; }
.cd-player:not(.cover-on, .cover-preview) .cd-art { opacity: 0; visibility: hidden; pointer-events: none; }
@media (prefers-reduced-motion: no-preference) {
  :host([cd-visible]:not([home]):not([lyf])) .cd-player:not([inert]).playing:not(.cover-on, .cover-preview) .cd-art {
    transform: translateY(-5%) scale(.97);
    transition: opacity var(--cd-cover-exit) ease, transform var(--cd-cover-exit) ease,
      visibility 0s linear var(--cd-cover-exit);
  }
}
.cd-player[data-finish="black"] {
  --cd-shell: #09090a; --cd-edge: #1c1c20; --cd-well: #26272a;
  --cd-tray: #303235; --cd-tray-rim: #7a80874d; --cd-recess-shadow: #07090bad; --cd-recess-light: #777e872e;
  --cd-rim-light: #ffffff14; --cd-acrylic-glint: #f7fcff16;
}
.cd-player[data-finish="white"] {
  --cd-shell: #e4e5e9; --cd-edge: #f2f3f6; --cd-well: #dce0e5;
  --cd-tray: #e8eaee; --cd-tray-rim: #ffffffdc; --cd-recess-shadow: #59667980; --cd-recess-light: #ffffffbf;
  --cd-rim-light: #ffffffb3;
}
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-box {
  border-color: var(--cd-edge); background: var(--cd-shell);
  box-shadow: inset 0 1px 1px var(--cd-rim-light), inset 0 -2px 2px #0003, 0 5px 14px #0003;
}
.cd-player:is([data-finish="black"], [data-finish="white"]) :is(.cd-screw, .cd-lid, .cd-chip, .cd-ribbon, .cd-capacitor, .cd-resistors, .cd-solder-pads, .cd-board-connector, .cd-board-logic, .cd-board-components, .cd-case-label),
.cd-player:is([data-finish="black"], [data-finish="white"]) :is(.cd-board, .cd-footer)::before { display: none; }
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-board {
  border: 0; border-radius: 1%;
  background:
    radial-gradient(circle 9.4cqw at 84% 16%, var(--cd-well) 96%, transparent 100%),
    radial-gradient(circle closest-side, var(--cd-well) 99%, transparent 100%),
    var(--cd-tray);
  box-shadow: inset 0 2px 5px var(--cd-recess-shadow);
}
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-acrylic {
  border-radius: 1%; border-color: transparent;
  box-shadow: none;
}
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-footer {
  background: var(--cd-shell);
}
.cd-number {
  position: absolute; right: 0; top: 50%; transform: translateY(-50%); display: flex; align-items: center; gap: 2cqw;
  padding: .65cqw 0 .65cqw .65cqw; border: 1px solid #b2c4d3b3; border-radius: 2px; background: #0a1018;
  box-shadow: 0 0 0 2px #151b22bc, inset 0 0 0 1px #e2eaf333;
}
.cd-digit {
  display: grid; grid-template-columns: repeat(3, 1.45cqw); grid-template-rows: repeat(5, 1.45cqw); gap: .58cqw;
}
.cd-digit i { border-radius: 50%; background: #1e2b38; }
.cd-digit .lit { background: #f0f9ff; box-shadow: -.15cqw 0 .5cqw #6edcff, .15cqw 0 .48cqw #c68bff; }
.cd-player:is([data-finish="black"], [data-finish="white"]) .cd-number {
  border-color: transparent; background: transparent; box-shadow: none;
}
@media (prefers-reduced-motion: no-preference) {
  :host([cd-visible]:not([home])) .cd-number[data-number="**"] .lit {
    animation: c3d-cd-reading .8s steps(1) infinite;
  }
}
@keyframes c3d-cd-reading { 50% { opacity: .25; } }
.cd-player[data-finish="white"] .cd-digit i { background: #c9ccd3; }
.cd-player[data-finish="white"] .cd-digit .lit { background: #343b48; box-shadow: none; }
/* Translucent cobalt plastic with brighter molded edges. */
.cd-player[data-finish="neo_blue"] {
  --cd-tray-rim: #77c9ffc4; --cd-recess-shadow: #061435b3; --cd-recess-light: #a9dbff6b;
  --cd-acrylic-glint: #c7eaff38;
}
.cd-player[data-finish="neo_blue"] .cd-box {
  border-color: #6bbaffbf;
  background: linear-gradient(145deg, #2b8df0a6, #164bbd78 46%, #242e8f9c);
  box-shadow: inset 0 0 0 2px #a1d7ff68, inset 0 0 0 5px #172a8866, 0 12px 30px #0007;
}
.cd-player[data-finish="neo_blue"] .cd-lid {
  border-color: #8bccffb8;
  background: linear-gradient(153deg, #7bbdff37, transparent 29% 73%, #5968e330);
  box-shadow: inset 0 0 0 2px #96cdff50, 0 0 0 2px #13287591, 0 0 0 4px #518bf263;
}
.cd-player[data-finish="neo_blue"] .cd-acrylic {
  border-color: #9ad5ff66;
  background: linear-gradient(150deg, #8cd0ff29, #64a4ff1a 25%, transparent 62%, #6275ff21);
}
.cd-player[data-finish="neo_blue"] :is(.cd-pickup-outline, .cd-tray-outline) { color: #95d6ff; }
.cd-player[data-finish="neo_blue"] .cd-footer {
  background: linear-gradient(90deg, #4da8ff48, #38599d2b 49%, #152b53db 53%, #151b43e8);
}
.cd-player[data-finish="neo_blue"] .cd-number { border-color: #82b6e6; background: #090f24; }
.cd-player[data-finish="neo_blue"] .cd-digit i { background: #253356; }
.cd-player[data-finish="neo_blue"] .cd-digit .lit {
  background: #bce9ff; box-shadow: 0 0 .5cqw #6da8ffbf;
}
.cd-case-label {
  position: absolute; pointer-events: none; white-space: nowrap;
  color: #fff3d2; font: 600 1.52cqw/1 Arial, sans-serif;
}
.cd-status-label { right: -2.5cqw; bottom: -.7cqw; width: 19cqw; text-align: center; }
.cd-lock-label { right: 2.65%; top: 9.3%; writing-mode: vertical-rl; }
.cd-screw {
  position: absolute; width: 2.8%; aspect-ratio: 1; border: 1px solid #dae7ec42; border-radius: 50%;
  background: radial-gradient(circle at 55% 65%, #53616766, #151b23bb 68%, #b5c2c578);
  box-shadow: inset 0 1px 2px #0008;
}
.cd-screw::after {
  content: ""; position: absolute; inset: 23%; border-radius: 50%;
  background: linear-gradient(45deg, transparent 40%, #343b42 43% 57%, transparent 60%), linear-gradient(#a7b1b6, #626e79);
}
.cd-screw:nth-child(1) { top: 4%; left: 4%; }
.cd-screw:nth-child(2) { bottom: 4%; left: 4%; }
.cd-screw:nth-child(3) { bottom: 4%; right: 4%; }
.cd-screw:nth-child(4) { top: 4%; right: 4%; }
@media (prefers-reduced-motion: no-preference) {
  :host([cd-player][cd-visible]:not([home]):not([phone][view="queue"][queue-expanded]))
    .cd-player.playing.track-start:not(.off, .cover-on, .cover-preview):has(.cd-art:not([hidden])) .cd-spindle {
    animation: c3d-cd-in .32s cubic-bezier(.2, .75, .25, 1) var(--cd-cover-exit) both;
  }
  :host([cd-player][cd-visible]:not([home]):not([phone][view="queue"][queue-expanded])) .cd-player:not(.off) .cd-disc {
    animation: c3d-cd-spin 2.8s linear infinite paused;
  }
  :host([cd-player][cd-visible]:not([home]):not([phone][view="queue"][queue-expanded])) .cd-player.playing:not(.off):not(:is(.cover-on, .cover-preview):has(.cd-art:not([hidden]))) .cd-disc {
    animation-play-state: running;
  }
}
@keyframes c3d-cd-in {
  from { opacity: 0; transform: translateY(8%); clip-path: inset(0 0 8% 0); }
  to { opacity: 1; transform: none; clip-path: inset(0); }
}
@keyframes c3d-cd-spin { to { transform: rotate(1turn); } }
/* v11.61: swiping the CD: the disc / cover slide inside the acrylic window and never show outside it; a hold
   presses the disc in a little and stops it. */
.cd-window.cd-sliding { clip-path: inset(0 round 2%); }
.cd-window .cd-spindle, .cd-window .cd-art { transition: translate .28s cubic-bezier(.2, .8, .2, 1), scale .2s ease; }
.cd-window.cd-dragging .cd-spindle, .cd-window.cd-dragging .cd-art { transition: scale .2s ease; }
.cd-player.held .cd-spindle { scale: .97; }
.cd-player.held .cd-disc { animation-play-state: paused !important; }
.cd-window { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; }
.cd-window.cd-dragging { cursor: grabbing; }
/* v11.62: the time bubble while turning the held disc */
.cd-bub {
  position: absolute; z-index: 3; left: 50%; top: 5%; translate: -50% 0; padding: 4px 10px; border-radius: 12px; white-space: pre;
  background: rgba(0, 0, 0, .72); color: #fff; font: 600 13px/1.3 var(--t); font-variant-numeric: tabular-nums;
  opacity: 0; transition: opacity .15s ease; pointer-events: none;
}
.cd-bub.on { opacity: 1; }

/* ---------- v11.16: Turntable theme ----------
   .tn over the canvas (the cassette is hidden), placed by _placeTn in the cassette's frame; .tn-box keeps the
   drawing's 1100:800 shape and is the size unit (cqw) for the HTML parts. */
.tn { display: none; }
:host([tn]) .tn { display: block; position: absolute; inset: 0; z-index: 2; pointer-events: none; }
:host([tn][phone]:not([pgdown])) .tn, :host([tn][land]) .tn { z-index: 5; }
:host([tn][phone][view="queue"][queue-expanded]) .tn, :host([tn][phone][view="connect"]) .tn, :host([tn][home]) .tn, .tn.off { visibility: hidden; }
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
.tn-arm, .tn-arms { inset: 0; width: 100%; height: 100%; pointer-events: none; }
.tn-arm { transform-origin: 81.8182% 21.25%; will-change: transform; pointer-events: none; transform: rotate(93deg); }
.tn-arms { opacity: .5; }
.tn-grab { fill: transparent; pointer-events: all; cursor: grab; touch-action: none; outline: none; }
.tn.drag .tn-grab { cursor: grabbing; }
.tn-grab:focus-visible { stroke: #fff; stroke-width: 3; }
.tn-pl { fill: url(#tnBk); } .tn.silver .tn-pl { fill: url(#tnSv); }
.tn.oak .tn-pl { fill: url(#tnOak); }
.tn-br { display: none; } .tn.silver .tn-br { display: inline; }
.tn-edge { stroke: rgba(255, 255, 255, .13); stroke-width: 2; } .tn.silver .tn-edge { stroke: rgba(255, 255, 255, .8); }
.tn-grain { display: none; } .tn.oak .tn-grain { display: inline; }
.tn.oak .tn-edge { stroke: #f1c78c80; }
.tn-well { fill: #09090a; } .tn.silver .tn-well { fill: #55555b; }
.tn-ring { fill: #0b0b0d; stroke: rgba(255, 255, 255, .08); stroke-width: 2; } .tn.silver .tn-ring { fill: #9a9aa0; stroke: rgba(0, 0, 0, .18); }
.tn-rest { fill: #3a3a3f; } .tn.silver .tn-rest { fill: #4a4a50; }
.tn-tx { fill: rgba(255, 255, 255, .55); font: 600 17px/1 Geist, system-ui, sans-serif; letter-spacing: .16em; } .tn-tx.sm { font-size: 14px; }
.tn.silver .tn-tx { fill: rgba(0, 0, 0, .58); }
.tn.oak .tn-tx { fill: #392719; }
.tn-slot { fill: #040405; } .tn.silver .tn-slot { fill: #2e2e32; }
.tn-tick { stroke: rgba(255, 255, 255, .35); stroke-width: 2; } .tn.silver .tn-tick { stroke: rgba(0, 0, 0, .4); }
.tn-rim { fill: #7d7d83; } .tn.silver .tn-rim { fill: #a7a7ad; }
.tn.oak .tn-rim { fill: #c4c4ca; }
.tn.oak .tn-ring { fill: #a09a94; stroke: #49332566; }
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
.tn:is(.silver, .oak) :is(.tn-ss, .tn-sp) { background: linear-gradient(#f5f5f7, #b7b7bc); }
.tn-ss i { position: absolute; right: 9%; top: 22%; width: 1cqw; height: 1cqw; border-radius: 50%; background: #4a1c1c; transition: background .3s, box-shadow .3s; }
.tn-ss.on i { background: #ff3b2f; box-shadow: 0 0 .9cqw #ff3b2f; }
.tn-sp { border-radius: .5cqw; background: linear-gradient(#39393e, #1d1d20); color: rgba(255, 255, 255, .62); font-size: 1.6cqw; font-weight: 600; box-shadow: 0 .3cqw .6cqw rgba(0, 0, 0, .45); }
.tn:is(.silver, .oak) .tn-sp { color: rgba(0, 0, 0, .6); }
.tn-sp[aria-pressed="true"] { color: #ff9b45; } .tn:is(.silver, .oak) .tn-sp[aria-pressed="true"] { color: #d5590f; }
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
:host(:not([phone]):not([land])) {
  --c3d-desktop-header-top: calc(clamp(18px, 4cqh, 32px) + var(--c3d-safe-top, 0px));
  --c3d-desktop-header-height: 44px;
}
.dmore { display: none; }
:host(:not([phone]):not([land]):not([deck])) .dmore {
  display: grid; place-items: center; position: absolute; z-index: 6; top: var(--c3d-desktop-header-top); right: 16px; width: 44px; height: var(--c3d-desktop-header-height); padding: 0;
  border: 0; border-radius: 50%; background: rgba(0, 0, 0, .3); color: #fff; cursor: pointer; opacity: 0; visibility: hidden; transition: opacity .25s ease, visibility 0s linear .25s;
}
:host([ctl]:not([phone]):not([land])) .dmore, .dmore[aria-expanded="true"] { opacity: 1; visibility: visible; transition: opacity .25s ease; }
.dmore svg { width: 24px; height: 24px; fill: currentColor; }
.dmore:focus-visible { outline: 2px solid #fff; outline-offset: 2px; opacity: 1; visibility: visible; }
:host(:not([phone]):not([land])) .menu { top: calc(var(--c3d-desktop-header-top) + var(--c3d-desktop-header-height) + 8px); right: 16px; }
/* v11.18: with the queue or Connect panel open, the ⋯ button and its menu sit left of the panel (not over its ✕) */
:host(:not([phone]):not([land])[view="queue"]) .dmore, :host(:not([phone]):not([land])[view="connect"]) .dmore,
:host(:not([phone]):not([land])[view="queue"]) .menu, :host(:not([phone]):not([land])[view="connect"]) .menu { right: calc(var(--c3d-qw, 340px) + 28px); }
@media (prefers-reduced-motion: reduce) { .tn-bub, .tn-dots { transition: none; } }

/* Short portrait cards: give the artwork more room and keep transport hit areas usable. */
:host([compact-phone]:not([deck])) .top {
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  padding-block: calc(4px + var(--c3d-safe-top, 0px)) 2px;
}
:host([compact-phone]:not([deck])) .top button { width: 44px; height: 44px; }
:host([compact-phone]:not([deck])) .menu { top: calc(50px + var(--c3d-safe-top, 0px)); }
:host([compact-phone]:not([deck])) .ctl { padding-inline: 16px; }
:host([compact-phone]:not([deck])) .np { gap: 10px; margin-bottom: 8px; }
:host([compact-phone]:not([deck])) .np .art { width: 56px; height: 56px; }
:host([compact-phone]:not([deck])) .np .ti { font-size: 20px; }
:host([compact-phone]:not([deck])) .np .ar { font-size: 15px; }
:host([compact-phone]:not([deck])) .np .dev { margin-top: 1px; font-size: 13px; }
:host([compact-phone]:not([deck])) .mid { gap: 6px; }
:host([compact-phone]:not([deck])) .prog .tc { font-size: 13px; }
:host([compact-phone]:not([deck])) .btns { margin-bottom: 0; }
:host([compact-phone]:not([deck])) .ctl .pp { width: 64px; height: 64px; }
:host([compact-phone]:not([deck])) .ctl .pp svg { width: 30px; height: 30px; }
:host([compact-phone]:not([deck])) .ctl :is(.pv, .nx, .sh, .rp) { width: 48px; height: 48px; margin-inline: 0; }
:host([compact-phone]:not([deck])) .ctl :is(.pv, .nx) svg { width: 30px; height: 30px; }
:host([compact-phone]:not([deck])) .ctl :is(.sh, .rp) svg { width: 24px; height: 24px; }
:host([compact-phone]:not([deck])) .ext { margin-top: 6px; }
:host([compact-phone]:not([deck])) .ctl .ext button { height: 46px; }
:host([compact-phone]:not([deck])) .ctl .ext button svg { width: 25px; height: 25px; }
:host([compact-phone][home]) .hmtools { gap: 4px; }
:host([compact-phone][home]) .hmjb { grid-template-columns: 48px minmax(0, 1fr) 44px; gap: 8px; padding: 8px; margin-bottom: 8px; }
:host([compact-phone][home]) .hmjb .hma { width: 48px; height: 48px; }
:host([compact-phone][home]) .hmjg { width: 44px; height: 44px; }
:host([compact-phone][home]) .hmjb .hmt b { font-size: 14px; }
:host([compact-phone][home]) .hmjb .hmt span { font-size: 11px; }
:host([compact-phone][home]) .hmjp { margin-top: 4px; }
:host([compact-phone][home]) .hmb h3 { margin-top: 14px; margin-bottom: 8px; font-size: 18px; }
/* ---------- v11.42: Spotify-scaled upright phone (every theme but the deck; host attribute spx) ----------
   Measured from Spotify on an iPhone SE (375 x 647 pt below the status bar). Every size is Spotify's points x --u
   (= min(card width / 375, card height / 647), set in _arrange), so the whole screen keeps Spotify's proportions.
   Last in CARD_CSS so it wins over the phone and compact-phone sizes above. */
/* v11.43: the gradient on every layout (desktop, sideways, upright) but the Tape Recorder deck */
:host(:not([deck])) ha-card { background-image: linear-gradient(180deg, var(--c3d-bg-top, rgb(83, 83, 83)), var(--c3d-bg-bot, rgb(24, 24, 24))); }
:host([pgdown]) .top { background: var(--c3d-bg-top, rgb(83, 83, 83)); }
/* v11.50: as on Spotify, the gradient belongs to the page and scrolls with it: the cover's colour over the first
   screen (top to bottom), then a fade to Spotify's near-black #121212 over the next 200 pt; black below that.
   background-attachment: local makes the scroll container's background move with its content. */
:host([spx]) .pg {
  background: linear-gradient(180deg, var(--c3d-bg-top, rgb(83, 83, 83)) 0, var(--c3d-bg-bot, rgb(24, 24, 24)) var(--c3d-pg-h, 100vh),
    #121212 calc(var(--c3d-pg-h, 100vh) + var(--u, 1) * 200px)) #121212;
  background-attachment: local;
}
/* v11.139: the 3D cassette is drawn on the canvas UNDER the page (.pg), so the page's solid gradient hid it on the
   upright phone. With the cassette theme the first screen of the page is see-through (ha-card's own gradient, the same
   colours, shows behind the cassette) and only the fade to #121212 below it stays. */
:host([spx]:not([art-theme]):not([cd-player]):not([tn])) .pg {
  background: linear-gradient(180deg, transparent 0, transparent var(--c3d-pg-h, 100vh),
    #121212 calc(var(--c3d-pg-h, 100vh) + var(--u, 1) * 200px)) transparent;
  background-attachment: local;
}
:host([spx][phone]:not([deck]):not([home])) .ctl { padding: 0 calc(var(--u, 1) * 24px) calc(var(--u, 1) * 6px); }
:host([spx][phone]:not([deck]):not([home]):not([fs]):not([view="cassette"])) .ctl { padding-bottom: calc(var(--u, 1) * 20px + env(safe-area-inset-bottom, 0px) + var(--c3d-bot, 0px)); }
:host([spx][fs]:not([home])) .ctl { padding-bottom: calc(var(--u, 1) * 47px + env(safe-area-inset-bottom, 0px)); }
/* v11.45: only the player view peeks at the next card (the page scrolls only there); in the lyrics view the controls
   sit at the bottom again, so the lyric line keeps its room above them (it is measured from --c3d-ctl-h) */
:host([spx][view="cassette"]:not([fs]):not([home])) .pgs { height: calc(100% - var(--u, 1) * 41px - var(--c3d-bot, 0px)); }
:host([spx][phone]:not([deck]):not([home])) .pgc { padding-top: 0; padding-inline: calc(var(--u, 1) * 16px); }
:host([spx][phone]:not([deck]):not([home])) .np { gap: calc(var(--u, 1) * 12px); margin-bottom: calc(var(--u, 1) * 17px); }
:host([spx][phone]:not([deck]):not([home])) .np .ti { font: 700 calc(var(--u, 1) * 24px)/1.2 var(--t); }
:host([spx][phone]:not([deck]):not([home])) .np .ar { margin-top: calc(var(--u, 1) * 4px); font: 500 calc(var(--u, 1) * 16px)/1.25 var(--t); color: rgba(255, 255, 255, .7); }
:host([spx][phone]:not([deck]):not([home])) .np .lk { width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); margin: 0 calc(var(--u, 1) * -7.5px) 0 0; }
:host([spx][phone]:not([deck]):not([home])) .np .lk svg { width: calc(var(--u, 1) * 35px); height: calc(var(--u, 1) * 35px); }
:host([spx][phone]:not([deck]):not([home])) .mid { gap: calc(var(--u, 1) * 17px); }
:host([spx][phone]:not([deck]):not([home])) .prog { row-gap: 0; }
:host([spx][phone]:not([deck]):not([home])) .prog .bar { height: calc(var(--u, 1) * 18px); }
:host([spx][phone]:not([deck]):not([home])) .prog .tc { font-size: calc(var(--u, 1) * 11px); line-height: calc(var(--u, 1) * 13px); color: rgba(255, 255, 255, .7); }
:host([spx][phone]:not([deck]):not([home])) .prog .bar::before, :host([spx][phone]:not([deck]):not([home])) .prog .bar .fill { height: calc(var(--u, 1) * 4px); margin-top: calc(var(--u, 1) * -2px); border-radius: calc(var(--u, 1) * 2px); }
:host([spx][phone]:not([deck]):not([home])) .prog .bar .knob { width: calc(var(--u, 1) * 12px); height: calc(var(--u, 1) * 12px); margin: calc(var(--u, 1) * -6px) 0 0 calc(var(--u, 1) * -6px); }
:host([spx][phone]:not([deck]):not([home])) .btns { margin-bottom: 0; }
:host([spx][phone]:not([deck]):not([home])) .ctl .pp { width: calc(var(--u, 1) * 63.5px); height: calc(var(--u, 1) * 63.5px); }
:host([spx][phone]:not([deck]):not([home])) .ctl .pp svg { width: calc(var(--u, 1) * 36px); height: calc(var(--u, 1) * 36px); }
:host([spx][phone]:not([deck]):not([home])) .ctl :is(.pv, .nx) { width: calc(var(--u, 1) * 48px); height: calc(var(--u, 1) * 48px); margin: 0; }
:host([spx][phone]:not([deck]):not([home])) .ctl :is(.pv, .nx) svg { width: calc(var(--u, 1) * 38px); height: calc(var(--u, 1) * 38px); }
:host([spx][phone]:not([deck]):not([home])) .ctl :is(.sh, .rp) { width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); margin: 0 calc(var(--u, 1) * -10px); }
:host([spx][phone]:not([deck]):not([home])) .ctl :is(.sh, .rp) svg { width: calc(var(--u, 1) * 26px); height: calc(var(--u, 1) * 26px); }
:host([spx][phone]:not([deck]):not([home])) .npx { height: calc(var(--u, 1) * 44px); margin: calc(var(--u, 1) * 8px) 0 0; }
:host([spx][phone]:not([deck]):not([home])) .ctl .npx button:not(.quality-sticker) { height: calc(var(--u, 1) * 44px); gap: calc(var(--u, 1) * 8px); margin: 0 calc(var(--u, 1) * -6px); padding: 0 calc(var(--u, 1) * 6px); font: 500 calc(var(--u, 1) * 12px)/1.2 var(--t); }
:host([spx][phone]:not([deck]):not([home])) .ctl .npx svg { width: calc(var(--u, 1) * 22px); height: calc(var(--u, 1) * 22px); }
:host([spx][phone]:not([deck]):not([home])) .npx-r { gap: calc(var(--u, 1) * 24px); }
:host([spx]) .npx-c.live, :host([spx]) .npx-c.live .npx-t { color: #1ed760; }
/* v11.52: the header on one line, as Spotify's (the player's name; "Now playing from" is left out), so the cover can grow */
:host([spx]) .top:not(.one) .t1 { display: none; }
:host([spx]) .top:not(.one) .t2 { font: 700 calc(var(--u, 1) * 15px)/1.3 var(--t); text-transform: none; letter-spacing: 0; }
/* v11.52: scrolled past the controls, the header is a mini player (Spotify): solid in the page's darker colour */
.tmini { display: none; }
:host([spx][phone][pgdown][topmini]) .top { background: var(--c3d-bg-bot, rgb(24, 24, 24)); }
:host([spx][phone][pgdown][topmini]) .top::after { display: none; }
:host([spx][topmini]) .top > :not(.tmini) { visibility: hidden; }
:host([spx][topmini]) .tmini {
  display: flex; align-items: center; gap: calc(var(--u, 1) * 6px); position: absolute; left: 0; right: 0; bottom: 0; top: var(--c3d-safe-top, 0px);
  padding: 0 calc(var(--u, 1) * 10px) 2px calc(var(--u, 1) * 16px); pointer-events: auto;
}
.tm-open { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: calc(var(--u, 1) * 3px); padding: 0; border: 0; background: none; color: #fff; text-align: left; cursor: pointer; -webkit-tap-highlight-color: transparent; }
/* v11.106: Spotify's two lines: the title in white, the artists in grey under it (no speaker line) */
.tm-l1 { display: flex; flex-direction: column; gap: calc(var(--u, 1) * 3px); max-width: 100%; }
.tm-ti, .tm-ar { display: block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tm-ti { color: #fff; font: 500 calc(var(--u, 1) * 16px)/1.25 var(--t); }
.tm-ar { color: rgba(255, 255, 255, .7); font: 500 calc(var(--u, 1) * 14px)/1.25 var(--t); }
.tm-ar[hidden] { display: none; }
.tm-l2 { display: flex; align-items: center; gap: 5px; max-width: 100%; color: #1ed760; font: 500 calc(var(--u, 1) * 12px)/1.2 var(--t); white-space: nowrap; overflow: hidden; }
.tm-l2, .tm-l2[hidden] { display: none; }
.tm-l2 svg { flex: none; width: calc(var(--u, 1) * 15px); height: calc(var(--u, 1) * 15px); fill: currentColor; }
.tm-src { overflow: hidden; text-overflow: ellipsis; }
.tm-lk, .tm-pp { flex: none; display: grid; place-items: center; width: calc(var(--u, 1) * 44px); height: calc(var(--u, 1) * 44px); padding: 0; border: 0; background: none; color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.tm-lk[hidden] { display: none; }
.tm-lk svg { width: calc(var(--u, 1) * 30px); height: calc(var(--u, 1) * 30px); fill: currentColor; }
.tm-pp svg { width: calc(var(--u, 1) * 30px); height: calc(var(--u, 1) * 30px); fill: currentColor; }
.tm-pp .ic-pause, .tm-pp.on .ic-play { display: none; }
.tm-pp.on .ic-pause { display: block; }
.tm-open:focus { outline: none; }
.tm-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: rgba(255, 255, 255, .3); }
.tm-bar::after { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--f, 0) * 100%); background: #fff; }
/* v11.46: scrolled down, the top bar takes the gradient's top colour (it was the old dark one), with no line under it.
   v11.47: not a solid bar: the colour fades out under the bar (Spotify), so the page shows through as it scrolls past. */
:host([spx][phone][pgdown]) .top {
  background: linear-gradient(180deg, var(--c3d-bar-bg, var(--c3d-bg-top, rgb(83, 83, 83))) 60%, color-mix(in srgb, var(--c3d-bar-bg, var(--c3d-bg-top, rgb(83, 83, 83))) 85%, transparent)); /* v11.51: the page's colour under it */
  box-shadow: none;
}
:host([spx][phone][pgdown]) .top::after {
  content: ""; position: absolute; left: 0; right: 0; top: 100%; height: calc(var(--u, 1) * 32px); pointer-events: none;
  background: linear-gradient(180deg, color-mix(in srgb, var(--c3d-bar-bg, var(--c3d-bg-top, rgb(83, 83, 83))) 85%, transparent), transparent);
} /* v11.42: highlighted, as in Spotify */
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
              <linearGradient id="tnOak" x1="0" y1="0" x2=".16" y2="1"><stop offset="0" stop-color="#dbb382"/><stop offset=".38" stop-color="#c99b68"/><stop offset=".72" stop-color="#b78a59"/><stop offset=".97" stop-color="#bb8a57"/><stop offset="1" stop-color="#98683d"/></linearGradient>
              <filter id="tnOakGrain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency=".008 .19" numOctaves="3" seed="17"/>
                <feColorMatrix type="matrix" values="0 0 0 0 .20  0 0 0 0 .10  0 0 0 0 .045  .66 0 0 0 -.11"/>
                <feComposite in2="SourceGraphic" operator="in"/>
              </filter>
              <pattern id="tnBr" width="9" height="3" patternUnits="userSpaceOnUse"><rect width="9" height="1" fill="#000" opacity=".05"/></pattern>
              <filter id="tnBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="12"/></filter>
              <radialGradient id="tnPiv" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#f2f2f4"/><stop offset="1" stop-color="#6a6a70"/></radialGradient>
            </defs>
            <rect class="tn-pl" x="4" y="4" width="1092" height="792" rx="30"/>
            <rect class="tn-br" x="4" y="4" width="1092" height="792" rx="30" fill="url(#tnBr)"/>
            <rect class="tn-grain" x="4" y="4" width="1092" height="792" rx="30" filter="url(#tnOakGrain)"/>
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
          <div class="tn-arms" aria-hidden="true"><svg viewBox="0 0 1100 800">
            <defs><filter id="tnShadowBlur" filterUnits="userSpaceOnUse" x="-120" y="-120" width="1340" height="1040"><feGaussianBlur stdDeviation="5.5"/></filter></defs>
            <g filter="url(#tnShadowBlur)"><g class="tn-shadow-pose" transform="rotate(93 900 170)">${tnArmSvg(true)}</g></g>
          </svg></div>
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

  const CD_HTML = `
      <section class="cd-player cover-on" aria-label="CD Player" inert>
        <div class="cd-box">
          <div aria-hidden="true"><i class="cd-screw"></i><i class="cd-screw"></i><i class="cd-screw"></i><i class="cd-screw"></i></div>
          <div class="cd-window">
            <div class="cd-board" aria-hidden="true">
              <i class="cd-solder-pads"></i>
              <i class="cd-chip"></i><i class="cd-chip"></i><i class="cd-chip cd-chip-controller"></i>
              <i class="cd-capacitor"></i><i class="cd-board-connector"></i>
              <div class="cd-board-logic">
                <i class="cd-chip cd-logic-controller"></i><i class="cd-chip cd-logic-memory"></i>
                <i class="cd-capacitor"></i><i class="cd-capacitor"></i>
                <i class="cd-board-connector"></i>
              </div>
              <div class="cd-board-components">
                <i class="cd-chip"></i><i class="cd-capacitor"></i>
                <span class="cd-resistors"><i></i><i></i><i></i></span>
              </div>
              <span class="cd-resistors"><i></i><i></i><i></i></span>
            </div>
            <div class="cd-drive" aria-hidden="true">
              <svg class="cd-pickup-outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id="cd-pickup-shading" x2="80%" y2="100%">
                  <stop stop-color="#51565a"/><stop offset=".41" stop-color="#2b3035"/><stop offset=".72" stop-color="#14191e"/>
                </linearGradient></defs>
                <path class="cd-pickup-short" fill="url(#cd-pickup-shading)" d="M 23 29 L 43 29 L 48 33 H 50 A 17 17 0 0 1 62 62.04 L 31 95 Q 11 87 3.5 66 L 13 56 L 4 46 Z"/>
                <path class="cd-pickup-extended" fill="url(#cd-pickup-shading)" d="M 23 29 L 43 29 L 48 33 H 50 A 17 17 0 0 1 62 62.04 L 27 99.5 H 8.5 L .5 89 V 69 L 13 56 L 4 46 Z"/>
                <path class="cd-pickup-edge" d="M 3.5 65.88 L 13 56 L 4 46 L 23 29 L 43 29 L 48 33 H 50 A 17 17 0 0 1 62 62.04 L 31 95.24"/>
                <g class="cd-pickup-slots">
                  <rect x="31" y="34" width="3.6" height="1.55" rx=".38" transform="rotate(45 31 34)"/>
                  <rect x="37" y="34" width="4.6" height="1.55" rx=".38" transform="rotate(45 37 34)"/>
                  <rect x="33" y="43" width="2" height="1.55" rx=".25" transform="rotate(45 33 43)"/>
                </g>
              </svg>
              <div class="cd-laser"></div>
              <div class="cd-drive-hub"></div>
              <i class="cd-drive-fastener cd-drive-fastener-left"></i>
              <i class="cd-drive-fastener cd-drive-fastener-top"></i>
              <i class="cd-drive-fastener cd-drive-fastener-bottom"></i>
            </div>
            <div class="cd-tray-recess" aria-hidden="true"><svg class="cd-tray-outline" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M 77.009 9.716 A 48.5 48.5 0 1 0 90.284 22.991 A 9.4 9.4 0 1 0 77.009 9.716 Z"/></svg></div>
            <div class="cd-spindle" aria-hidden="true">
              <div class="cd-disc">
                <div class="cd-disc-label"><span class="cd-artist"></span><span class="cd-title"></span></div>
                <div class="cd-disc-type">
                  <b>CD-R</b>
                </div>
                <div class="cd-disc-specs">
                  <span>700 <small>MB</small></span>
                  <span>52× <small>speed</small></span>
                  <span>80 <small>min</small></span>
                </div>
              </div>
              <div class="cd-hub"></div>
            </div>
            <img class="cd-art" alt="" decoding="async" hidden>
            <div class="cd-acrylic" aria-hidden="true"></div>
            <div class="cd-bub" aria-hidden="true"></div>
          </div>
          <div class="cd-footer">
            <div class="cd-ribbon" aria-hidden="true"></div>
            <div class="cd-capacitor" aria-hidden="true"></div>
            <span class="cd-resistors" aria-hidden="true"><i></i><i></i></span>
            <div class="cd-number" role="img" aria-label="Album track number unavailable"></div>
            <span class="cd-case-label cd-status-label" aria-hidden="true">CHECK CURRENT STATUS</span>
          </div>
          <div class="cd-lid" aria-hidden="true"></div>
          <span class="cd-case-label cd-lock-label" aria-hidden="true">ENSURE LOCKS TIGHT</span>
        </div>
      </section>`;

  const CARD_HTML = `
    <style>${CARD_CSS}</style>
    <ha-card>
      <div class="dkb" aria-hidden="true"><div class="dk-win"></div></div>
      <canvas id="tape" tabindex="0" role="img"></canvas>
      ${TN_HTML}
      ${CD_HTML}
      <section class="art-player" aria-label="Cover art"><div class="art-title" aria-hidden="true"></div><div class="art-box empty off" role="button" tabindex="-1" aria-label="Cover art" aria-haspopup="dialog"><img alt="" draggable="false" hidden></div></section>
      <dialog class="art-view" aria-label="Cover art" tabindex="-1"><button class="art-x" type="button" aria-label="Close">${svgIcon('xThin')}</button><img class="art-big" alt="" draggable="false"></dialog>
      <header class="top"><div class="tmini" aria-hidden="true" inert><button class="tm-open" type="button" aria-label="Back to the player"><span class="tm-l1"><b class="tm-ti"></b><span class="tm-ar"></span></span><span class="tm-l2">${svgIcon('speakerBox')}<span class="tm-src"></span></span></button><button class="tm-lk" type="button" aria-label="Save to your favourites" hidden></button><button class="tm-pp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button><i class="tm-bar"></i></div><button class="tdn" type="button" aria-label="Back">${svgIcon('chevDown')}</button><div class="tt"><span class="t1"></span><span class="t2"></span></div><button class="more" type="button" aria-label="More" aria-haspopup="menu">${svgIcon('more')}</button></header>
      <div class="menu" role="menu" hidden><button type="button" role="menuitem" data-act="home" hidden>Home</button><button type="button" role="menuitem" data-act="fs">Full screen</button><div class="mh" role="presentation">Theme</div><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="default">Default</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="cassette">Cassette</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="tape_recorder">Tape Recorder</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="turntable">Turntable</button><button type="button" role="menuitemradio" aria-checked="false" data-act="theme" data-v="cd_player">CD Player</button><button type="button" role="menuitem" data-act="themereset" hidden>Use card theme</button></div>
      <button class="dmore" type="button" aria-label="More" aria-haspopup="menu" aria-expanded="false">${svgIcon('more')}</button>
      <button class="fsx" type="button" aria-label="Exit full screen">${svgIcon('chevDown')}</button>
      <div class="ctl" role="toolbar" aria-label="Playback controls">
        <div class="np"><div class="np-cover"><button type="button" class="art" aria-label="Open album sleeve" aria-haspopup="dialog" disabled><img alt="" hidden></button><button type="button" class="quality-sticker" aria-label="Remove file format sticker for this track" title="Remove sticker" hidden></button></div><div class="tx"><div class="ti">Not playing</div><div class="ar"></div><div class="q" hidden>Lossless</div><div class="dev" hidden>${svgIcon('speaker')}<span class="dev-text"></span><span class="dev-source" hidden></span></div></div><div class="np-actions"><button class="lk" type="button" aria-label="Save to your favourites" data-tip="Save to your favourites" hidden>${svgIcon('heart')}</button></div><button class="artist-info-toggle" type="button" aria-label="About the artist" title="About the artist" aria-expanded="false" hidden>${svgIcon('personCircle')}</button><button class="shr" type="button" aria-label="Share" hidden>${svgIcon('share')}</button></div>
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
        <div class="npx"><button class="npx-c" type="button" aria-label="Connect to a device">${svgIcon('connect')}<span class="npx-t"></span></button><span class="npx-r"><button class="phone-lyrics" type="button" aria-label="Lyrics unavailable" aria-pressed="false" disabled hidden>${svgIcon('mic')}</button><button class="npx-q" type="button" aria-label="Queue">${svgIcon('queue')}</button></span></div>
        <div class="ext">
          <button class="mic" type="button" aria-label="Lyrics" aria-pressed="false">${svgIcon('mic')}<span class="pl"><b>Lyrics</b><span class="plt"></span></span></button>
          <button class="lbtn" type="button" aria-label="Your Library" aria-pressed="true" data-tip="Your Library">${svgIcon('library')}</button>
          <button class="qb" type="button" aria-label="Queue" aria-pressed="false">${svgIcon('queue')}</button>
          <button class="cb" type="button" aria-label="Connect to a device" aria-pressed="false">${svgIcon('connect')}<span class="pl cbt"></span></button>
          <div class="vol" hidden><button class="vb" type="button" aria-label="Mute">${svgIcon('volHigh')}</button><div class="bar vbar" role="slider" tabindex="0" aria-label="Volume" aria-valuemin="0" aria-valuemax="100"><div class="fill"></div><div class="knob"></div></div></div>
          <button class="fsb" type="button" aria-label="Full screen" aria-pressed="false">${svgIcon('fsOn')}</button>
        </div>
      </div>
      <dialog class="album-sleeve" aria-label="Album sleeve">
        <header><h3>Album sleeve</h3><form method="dialog"><button type="submit" aria-label="Close album sleeve" autofocus>${svgIcon('close')}</button></form></header>
        <div class="sleeve-body">
          <img class="sleeve-cover" alt="" decoding="async" hidden>
          <div class="sleeve-details"><h4 class="sleeve-title"></h4><p class="sleeve-artist"></p>
            <p class="sleeve-status" role="status"></p><ol class="sleeve-tracks" aria-label="Album tracks" hidden></ol>
          </div>
        </div>
      </dialog>
      <aside class="artist-info-panel" role="dialog" aria-label="About the artist" hidden>
        <div class="pgh"><h3>About the artist</h3><button type="button" class="artist-info-close" aria-label="Close artist information">${svgIcon('close')}</button></div>
        <a class="pgartist-cover" target="_blank" rel="noopener noreferrer" aria-label="Artist photo credits and license" hidden><img alt="" loading="lazy" referrerpolicy="no-referrer"></a>
        <h4 class="pgartist-name"></h4><p class="pgartist-bio" aria-live="polite"></p>
        <a class="pgartist-source" target="_blank" rel="noopener noreferrer" hidden>Read more on Wikipedia</a>
      </aside>
      <div class="toast" role="status" aria-live="polite"></div>
      <div class="pg"><div class="pgs"></div><div class="pgc">
        <section class="pgl" role="button" tabindex="0" aria-label="Lyrics: open full screen" hidden><div class="pgh"><h3>Lyrics</h3><button class="pglx" type="button" aria-label="Full-screen lyrics">${svgIcon('expand')}</button></div><div class="pglb"><div class="pgll"></div></div></section>
        <section class="pgartist" aria-label="About the artist" hidden>
          <div class="pgh"><h3>About the artist</h3></div>
          <a class="pgartist-cover" target="_blank" rel="noopener noreferrer" aria-label="Artist photo credits and license" hidden><img alt="" loading="lazy" referrerpolicy="no-referrer"></a>
          <h4 class="pgartist-name"></h4><p class="pgartist-bio"></p>
          <a class="pgartist-source" target="_blank" rel="noopener noreferrer">Read more on Wikipedia</a>
        </section>
        <section class="pgsleeve" aria-label="Album sleeve" hidden>
          <div class="pgh"><h3>Album sleeve</h3></div>
          <div class="sleeve-body">
            <img class="sleeve-cover" alt="" decoding="async" hidden>
            <div class="sleeve-details"><h4 class="sleeve-title"></h4><p class="sleeve-artist"></p></div>
          </div>
          <p class="sleeve-status" role="status"></p><ol class="sleeve-tracks" aria-label="Album tracks" hidden></ol>
        </section>
        <section class="pgq" aria-label="Next in queue" hidden><div class="pgh"><h3>Next in queue</h3><button class="pgqo" type="button">Open queue</button></div><div class="ql pgql"></div></section>
        <section class="pgd" aria-label="Playing on" hidden><div class="pgh"><h3>Playing on</h3></div><div class="pgdr"><span class="pgdi">${svgIcon('connect')}</span><div class="pgdt"><b></b><span></span></div><button class="pgdo" type="button">Devices</button></div></section>
      </div></div>
      <section class="home" aria-label="Home">
        <aside class="hmpanel" aria-label="Your Library">
          <div class="hmpanel-head"><button class="hmpanel-toggle" type="button">${svgIcon('library')}<b>Your Library</b></button></div>
          <div class="hmlib-chips" role="group" aria-label="Your Library filters"></div>
          <div class="hmlib-tools"><button class="hmlib-find" type="button" aria-label="Search in Your Library" title="Search in Your Library">${svgIcon('search')}</button><input class="hmlib-search" type="search" placeholder="Search in Your Library" aria-label="Search in Your Library" hidden><button class="hmlib-sort" type="button" aria-label="Sort: Recents"><span>Recents</span>${svgIcon('queue')}</button></div>
          <p class="hmpin-note" role="status"></p>
          <ul class="hmpins"></ul>
          <button class="hmpanel-device" type="button" aria-label="Choose a speaker" hidden>${svgIcon('connect')}<span>Choose a speaker</span></button>
        </aside>
        <div class="hmain"><div class="hmfixed"><div class="hmh"><div class="hmnav"><button type="button" class="hmnav-back" aria-label="Go back" disabled>${svgIcon('chevDown')}</button><button type="button" class="hmnav-fwd" aria-label="Go forward" disabled>${svgIcon('chevDown')}</button></div><h2 class="hmg">Good evening</h2><button type="button" class="hmhomebtn" aria-label="Home" title="Home">${svgIcon('homeOn')}</button><button type="button" class="hmnow"><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>Now Playing</button><button class="hmp" type="button" aria-label="Choose a speaker">${svgIcon('connect')}<span></span></button></div><div class="hmtools"><div class="hmsearch-area"><div class="hmsearch-wrap"><span class="hmsearch-icon" aria-hidden="true">${svgIcon('search')}</span><input class="hmsearch" type="search" aria-label="Search loaded library" placeholder="What do you want to play?"><button class="hmsearch-clear" type="button" aria-label="Clear search" hidden>${svgIcon('close')}</button><button class="hmsearch-browse" type="button" aria-label="Browse all" title="Browse all">${svgIcon('browse')}</button></div><button class="hmrefresh" type="button" aria-label="Refresh library" title="Refresh library">${svgIcon('refresh')}<span>Refresh</span></button></div><div class="hmfilterbar"><div class="hmfilters" role="group" aria-label="Library filters"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="playlist" aria-pressed="false">Playlists</button><button type="button" data-filter="album" aria-pressed="false">Albums</button><button type="button" data-filter="artist" aria-pressed="false">Artists</button><button type="button" data-filter="podcast" aria-pressed="false">Podcasts</button><button type="button" data-filter="radio" aria-pressed="false">Radio</button></div><button class="hmsort" type="button" aria-label="Sort alphabetically" aria-pressed="false">Recently played</button></div></div><p class="hmresults" role="status"></p></div><div class="hmscroll"><div class="hmb"><div class="hmrecent"></div></div><div class="hmgrid-pager" hidden><p role="status"></p><button type="button" class="hmgrid-more">Load more</button></div></div>
        <section class="hmbrowse" aria-label="Browse library" hidden>
          <div class="hmbheading"><button type="button" class="hmbback">‹ Home</button><span class="hmbavatar" aria-hidden="true" hidden></span><h2 class="hmbtitle"></h2><div class="hmbactions"><button type="button" class="hmb-layout" hidden>List</button><button type="button" class="hmbplayall hmbplay" hidden>Play all</button><button type="button" data-enqueue="next" hidden>Play next</button><button type="button" data-enqueue="add" hidden>Add to queue</button></div></div>
          <div class="hmbqueue-status" role="status"></div>
          <div class="hmbtools"><input class="hmbsearch" type="search" placeholder="Search this shelf" aria-label="Search this shelf"><select class="hmbsort" aria-label="Sort this shelf"><option value="recent">Recently played</option><option value="name">A–Z</option></select></div>
          <p class="hmbstatus" role="status"></p><div class="hmcats" hidden></div><div class="hmbgrid"></div><button type="button" class="hmbmore" hidden>Load more</button>
        </section><div class="hmstatus" role="status" aria-atomic="true"></div><div class="hmmini" role="button" tabindex="0" aria-label="Open the player"><div class="hmmini-cover"><img alt="" hidden><span class="quality-sticker" hidden></span></div><div class="hmmt"><b></b><div class="hmmt-detail">${svgIcon('speaker')}<span></span></div></div><span class="hmmini-progress" aria-hidden="true" hidden></span><button class="hmmdev" type="button" aria-label="Connect to a device">${svgIcon('speakerBox')}</button><button class="hmmlk" type="button" aria-label="Save to your favourites" hidden></button><button class="hmmpp" type="button" aria-label="Play"><svg class="ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a.6.6 0 0 0 .92.5l10.1-6.4a.6.6 0 0 0 0-1L8.92 5.1A.6.6 0 0 0 8 5.6z"/></svg><svg class="ic-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg></button></div></div></section>
      <section class="lyv" aria-label="Lyrics"><h3 class="lyv-card-title">Lyrics</h3><div class="sc"><div class="lines"></div></div><div class="one" role="button" tabindex="0" aria-label="Open full-screen lyrics" aria-live="off"></div><button class="lyx" type="button" aria-label="Full-screen lyrics">${svgIcon('expand')}</button><button class="lyc" type="button" aria-label="Close lyrics">${svgIcon('close')}</button></section>
      <div class="qdim"></div>
      <aside class="libsheet" aria-label="Your Library"></aside>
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
          <button class="qresize" type="button" aria-label="Expand queue" aria-expanded="false"></button>
          <div class="tabs" role="tablist">
            <button class="tab on" type="button" role="tab" data-tab="queue" aria-selected="true">Queue</button>
            <button class="tab" type="button" role="tab" data-tab="recent" aria-selected="false">Recently played</button>
          </div>
          <button class="qx" type="button" aria-label="Close queue">${svgIcon('close')}</button>
          <div class="qtop"><div class="qtt"><span class="qt1">Queue</span><span class="qt2" hidden></span><span class="qt3" hidden></span></div><button class="qclr" type="button" hidden>Clear all</button></div>
        </div>
        <div class="ql"></div>
        <div class="qmini"><div class="art"><img alt="" hidden><span class="quality-sticker" hidden></span></div><div class="tx"><div class="ti"></div></div>
          <button class="mopen" type="button" aria-label="Open Now Playing"></button>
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
    artist_bio: ['Artist biography', 'Looks up artist names on Wikipedia from the phone player or desktop info button'],
    liked_songs: ['Liked Songs on the home screen', 'Music Assistant\'s "All favorited tracks" playlist as the first tile'],
    color_from_art: ['Colours from the cover', ''],
    label_from_track: ['Song on the label', ''],
    page_fullscreen: ['Full screen on iPhone', 'Hides the Home Assistant header'],
    home: ['Home screen on phones', 'Music Assistant playlists and albums when nothing plays'],
    phone_layout: ['Phone layout', 'Spotify-style screen on a phone held upright'],
    theme: ['Theme', 'Tape Recorder is for phones; each browser can change it in the ⋯ menu'],
    turntable_finish: ['Turntable finish', 'Black, Silver, or Oak'],
    cd_finish: ['CD Player finish', 'Clear, Black, White, Neon Yellow or Neon Blue'],
    source: ['Source', ''],
    height: ['Height', 'Outside panel views, e.g. 460px'],
    label_a: ['Label side A', 'Shown when nothing plays'],
    label_b: ['Label side B', ''],
    connect_include: ['Always list in Connect', ''],
    connect_exclude: ['Never list in Connect', ''],
    cover_desktop: ['Cover the M3 desktop icons', 'M3 RetroBoot panel views'],
  };
  // The true / false options the editor shows (default on).
  const EDITOR_TOGGLES = ['extra_buttons', 'lyrics', 'artist_bio', 'liked_songs', 'color_from_art', 'label_from_track', 'page_fullscreen', 'phone_layout', 'home'];

  // The ha-form layout: player, controls, toggles, then an Advanced fold (source, sizes, labels, Connect lists).
  function editorSchema() {
    const opt = (v, l) => ({ value: v, label: l });
    const sources = [opt('auto', 'Automatic'), opt('entity', 'Media player only'), opt('always', 'Always spin (no player)')];
    const players = { entity: { multiple: true, filter: { domain: 'media_player' } } };
    return [
      { name: 'entity', selector: { entity: { filter: { domain: 'media_player' } } } },
      { name: 'controls', selector: { select: { mode: 'dropdown', options: [opt('auto', 'Automatic (fade while playing)'), opt('tap', 'On tap'), opt('always', 'Always'), opt('off', 'Never')] } } },
      { name: 'theme', selector: { select: { mode: 'dropdown', options: [opt('default', 'Default'), opt('cassette', 'Cassette'), opt('tape_recorder', 'Tape Recorder'), opt('turntable', 'Turntable'), opt('cd_player', 'CD Player')] } } },
      { name: 'turntable_finish', selector: { select: { mode: 'dropdown', options: [opt('black', 'Black'), opt('silver', 'Silver'), opt('oak', 'Oak')] } } },
      { name: 'cd_finish', selector: { select: { mode: 'dropdown', options: [opt('clear', 'Clear'), opt('black', 'Black'), opt('white', 'White'), opt('neon_yellow', 'Neon Yellow'), opt('neo_blue', 'Neon Blue')] } } },
      { type: 'grid', name: '', flatten: true, schema: EDITOR_TOGGLES.map((n) => ({ name: n, selector: { boolean: {} } })) },
      { type: 'expandable', name: '', flatten: true, title: 'Advanced', schema: [
        { name: 'source', selector: { select: { mode: 'dropdown', options: sources } } },
        { name: 'height', selector: { text: {} } },
        { type: 'grid', name: '', flatten: true, schema: [{ name: 'label_a', selector: { text: {} } }, { name: 'label_b', selector: { text: {} } }] },
        { name: 'connect_include', selector: players },
        { name: 'connect_exclude', selector: players },
        { name: 'cover_desktop', selector: { boolean: {} } },
      ] },
    ];
  }

  // The card's visual editor: Home Assistant's own ha-form. Options left at their default are kept out of the
  // YAML, so a card stays as short as `type` + `entity`.
  class Cassette3dCardEditor extends HTMLElement {
    // Receives the card's config from the editor.
    setConfig(config) {
      this._config = { ...(config || {}) };
      if (['ipod', 'webamp'].includes(this._config.source)) delete this._config.source;
      this._render();
    }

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

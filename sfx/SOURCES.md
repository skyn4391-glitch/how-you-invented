# Sound sources

Every effect is a real recording from Freesound, downloaded as its hq preview, released under **Creative Commons 0**
(public domain) or **CC-BY** (free to use with a credit). Licence checked on each sound's own page on 2026-12-07.
The picks live in `sounds.json`; the downloads (`src/`) and trimmed hits (`cuts/`) are not in git:
`python3 -I mix.py fetch && python3 -I mix.py cut` rebuilds them.

They were hunted with `scripts/sfx_hunt.py`, which ranks clips by how quiet the background is between hits (most of
these sit 45-59 dB under their peak, except the wind gust, the tyre squeal, the drive-in and the drive-off, which are outdoor sounds by
nature). Nobody has listened to them yet: the sound board (`shorts/garage-door/out/soundboard/index.html`) is where a
human says yes or no.

| Used for | Freesound | Title, author | Licence |
|---|---|---|---|
| the tarp going up, and Gary walking through it | [785112](https://freesound.org/s/785112/) | Tarpaulin - Mouvements, Vrymaa | CC0 |
| the staple gun | [408293](https://freesound.org/s/408293/) | Staple Gun Shooting.wav, Arq1998 | CC0 |
| the wooden doors slam | [571797](https://freesound.org/s/571797/) | Door slamming hard, NachtmahrTV | CC0 |
| the gust that blows the doors | [146932](https://freesound.org/s/146932/) | Wind Gust, crashoverride6 | CC0 |
| the door to the face; the spring to the nuts | [348241](https://freesound.org/s/348241/) | PUNCH-BOXING-04.wav, newagesoup | CC0 |
| him falling on the driveway | [164077](https://freesound.org/s/164077/) | Foley - Fall.wav, BrassKnucklesFilms | CC-BY 3.0 |
| the one-piece door drops into the tracks; the door slams on his neck | [218889](https://freesound.org/s/218889/) | Door Smash 2, qubodup | CC0 |
| the springs snap onto the door | [90955](https://freesound.org/s/90955/) | SPRING 11.wav, sandyrb | CC-BY 4.0 |
| a spring snaps | [877703](https://freesound.org/s/877703/) | Razor Metal Snap, zenosounds | CC-BY 4.0 |
| the door lifted by hand; the panels roll up the track | [202666](https://freesound.org/s/202666/) | Automatic Garage Roller Door Opening.wav, freesoundjon01 | CC0 |
| chopping the door into panels | [240984](https://freesound.org/s/240984/) | Wood_Chop_03.wav, dheming | CC-BY 4.0 |
| the motor bolted to the ceiling | [810170](https://freesound.org/s/810170/) | Heavy object drop, mokasza | CC-BY 4.0 |
| the opener and chain running | [414820](https://freesound.org/s/414820/) | Opening Garage.mp3, bokal | CC0 |
| the door shuts at the end | [383441](https://freesound.org/s/383441/) | Closing Old Garage Door, deleted_user_7146007 | CC0 |
| the thumb on the remote | [340453](https://freesound.org/s/340453/) | Power button on TV remote, pfranzen | CC-BY 4.0 |
| Gary slams the car door | [184896](https://freesound.org/s/184896/) | car door slam.wav, tim.kahn | CC-BY 4.0 |
| Gary reverses off with your car | [71737](https://freesound.org/s/71737/) | Chrysler LHS tire squeal 02 (04-25-2009).wav, audible-edge | CC0 |
| you drive straight in | [425850](https://freesound.org/s/425850/) | Renault Master F3500 dCi135 Exterior Passby Slow Speed Low RPM Mono Follow.wav, Soundholder | CC-BY 3.0 |
| Gary floors it along the road | [450778](https://freesound.org/s/450778/) | auto performance car pull away fast take off big continuous rev.wav, kyles | CC0 |
| his nose pops into a red welt | [329093](https://freesound.org/s/329093/) | Wine Bottle Cork Pop, MrAuralization | CC-BY 4.0 |
| "Hey!" as he runs after the car (a voice, so the hunt's no-speech filter is off for `voice_` kinds) | [179326](https://freesound.org/s/179326/) | Male screams "Hey!", jorickhoofd | CC-BY 4.0 |

## Credit line for the video description (the CC-BY sounds)

Sound effects from Freesound: "Foley - Fall.wav" by BrassKnucklesFilms (freesound.org/s/164077), CC-BY 3.0; "SPRING 11.wav" by sandyrb (freesound.org/s/90955), CC-BY 4.0; "Razor Metal Snap" by zenosounds (freesound.org/s/877703), CC-BY 4.0; "Wood_Chop_03.wav" by dheming (freesound.org/s/240984), CC-BY 4.0; "Heavy object drop" by mokasza (freesound.org/s/810170), CC-BY 4.0; "Power button on TV remote" by pfranzen (freesound.org/s/340453), CC-BY 4.0; "car door slam.wav" by tim.kahn (freesound.org/s/184896), CC-BY 4.0; "Renault Master F3500 dCi135 Exterior Passby Slow Speed Low RPM Mono Follow.wav" by Soundholder (freesound.org/s/425850), CC-BY 3.0; "Wine Bottle Cork Pop" by MrAuralization (freesound.org/s/329093), CC-BY 4.0; "Male screams Hey!" by jorickhoofd (freesound.org/s/179326), CC-BY 4.0.
Car: "Car Concept" by Eric Chadwick / Darmstadt Graphics Group, CC-BY 4.0, from Unity Fan's CC0 model.

No music bed yet (optional; a human should pick it by ear).

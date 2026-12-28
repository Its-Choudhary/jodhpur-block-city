# Areas: what is done, what needs you

The whole city is in the game, but only a part of it was compared with real life. Everything else is made by rules from open map data: the roads and the outlines of houses are right, the colours, shops, walls and trees are guesses.

How to do it: [BUILD-GUIDE.md](BUILD-GUIDE.md). Take a **small** piece: one circle, one building, 100-200 m of a street. Say so in an [issue](https://github.com/Its-Choudhary/jodhpur-block-city/issues) before you start.

## Needs help

The coordinates are real ones. Click on them and you stand there in the game.

| Area | About where | What is missing |
|---|---|---|
| Chopasni Road, west part | [26.2787, 72.9991](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2787,72.9991) to [26.2645, 72.9675](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2645,72.9675) | shops, walls, dividers, Chopasni Housing Board |
| Akhaliya, Bombay Motors, Pulia circles | [26.2778, 72.9915](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2778,72.9915) · [26.2786, 72.9989](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2786,72.9989) · [26.2731, 72.9791](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2731,72.9791) | what stands in the middle, corner shops |
| Sardarpura B Road and D Road | [26.2754, 73.0034](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2754,73.0034) to [26.2811, 73.0145](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2811,73.0145) | houses, shops, boards |
| Paota B Road and C Road | [26.2958, 73.0386](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2958,73.0386) to [26.3048, 73.0612](https://its-choudhary.github.io/jodhpur-block-city/?at=26.3048,73.0612) | everything beside the road |
| Airport Road | [26.2576, 73.0428](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2576,73.0428) to [26.2666, 73.0388](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2666,73.0388) | only seen in parts; public road side only |
| New Pali Road, outside K Mall and JNVU | [26.2380, 73.0146](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2380,73.0146) to [26.2692, 73.0186](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2692,73.0186) | shops, factories, dividers |
| Shastri Nagar | [26.2670, 73.0038](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2670,73.0038) | streets behind Shastri Circle |
| Basni | [26.2187, 73.0142](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2187,73.0142) | industrial roads, gates, circle |
| Mandore Road, north of Mahamandir | [26.3100, 73.0500](https://its-choudhary.github.io/jodhpur-block-city/?at=26.3100,73.0500) to [26.3500, 73.0400](https://its-choudhary.github.io/jodhpur-block-city/?at=26.3500,73.0400) | shops, walls, side streets |
| Pratap Nagar, Baldeo Nagar, Milkman Colony | [26.2820, 72.9967](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2820,72.9967) · [26.2732, 72.9888](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2732,72.9888) · [26.2594, 72.9901](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2594,72.9901) | nearly everything |
| Banar Road, Shakti Nagar, Saran Nagar | [26.3052, 73.0858](https://its-choudhary.github.io/jodhpur-block-city/?at=26.3052,73.0858) | nearly everything |
| Jhanwar Road, Pal village | [26.2360, 72.9357](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2360,72.9357) to [26.2523, 72.9629](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2523,72.9629) | nearly everything |
| Old city lanes, Brahmpuri, Navchokiya, Katla Bazar | [26.2925, 73.0149](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2925,73.0149) to [26.2941, 73.0189](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2941,73.0189) | which house is blue, havelis, temples, stepwells, shops |
| Chandpol and Siwanchi Gate | [26.2989, 73.0112](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2989,73.0112) and [26.2959, 73.0125](https://its-choudhary.github.io/jodhpur-block-city/?at=26.2959,73.0125) | their real shape |
| Ordinary traffic circles everywhere | | many still have the same garden and fountain |
| All famous places at night | | which lights and colours are real |
| Rooms inside famous places | | order of rooms, stairs, doors that visitors may use |

Any other street you know well is just as welcome.

## Compared with real life already

You can still improve these. Change the existing file then, do not build on top.

| Place | File in `game/js` |
|---|---|
| Mehrangarh Fort, gates, courtyards, palace rooms | `fort.js` |
| Clock tower and Sardar Market, Jaswant Thada, Mandore, Ranisar, Umaid Udyan | `famous.js`, `places.js` |
| Umaid Bhawan and the roads around | `places.js`, `umaid.js` |
| Gulab Sagar, Fateh Sagar, Balsamand, Kaylana | `lakes.js` |
| Sojati, Jalori, Nagori Gate and their surroundings | `landmarks.js`, `sojati.js`, `jalori.js` |
| Jalori Gate to Sojati Gate, Nai Sarak, High Court Road, Station Road, Olympic Road, Sardarpura C Road, Mandore Road south, Residency Road, Fort Road | `scenes.js` |
| Junction railway station, Toorji Ka Jhalra | `places.js` |
| Shastri Circle ring with shops and dhabas | `tags.js`, `shastri.js` |
| Pal Road, Barkatullah Khan Stadium | `palroad.js`, `stadium.js` |
| MBM, Lachoo College, KV No. 1 and No. 2 | `campus.js`, `school.js`, `tags.js` |
| JNVU New Campus | `jnvu.js`, `jnvu2.js`, `jnvu3.js` |
| Ratanada: circles, Ganesh temple, police line road | `tags.js`, `rounds.js`, `ratanada.js`, `circles.js` |
| Masuriya Baba Ramdev temple, Santoshi Mata temple | `masuriya.js`, `santoshi.js` |
| Military Hospital front, ECHS polyclinic (public side) | `hospital.js`, `echs.js` |
| Paota and the new bus stand, Shekhaji Ka Talab | `paota.js`, `shekhaji.js` |
| K Mall and the road around it | `kmall.js` |
| Blue City Mall, Ashapurna Mall, Ansal Royal Plaza, Reliance Mall (outside and inside) | `malls.js`, shop parts in `mallkit.js` |
| Umaid Stadium | `umaidstadium.js` |
| 27 shops you can walk into, all over the city | `shops.js` |

## Built by contributors

| Place | File | By |
|---|---|---|
| *yours could be the first* | `game/js/areas/` | |

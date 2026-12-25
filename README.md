# Picture Cart

*Your photos as an Atari 2600 cartridge.*

**[Open Picture Cart](https://picture-cart.retroverse.studio/)**

A web page that turns photos into a cartridge file. Put one picture on it, or fill an album: up to 16 pages that change on a timer or with the joystick. A page can hold one photo or a layout of up to four, with a frame and a caption, and message cards go between them. Curtains close over one page and open on the next, the pages can be shuffled, and an options screen lets the player change all that with the joystick. For a birthday, an anniversary, a new baby, a retirement, a holiday or in memory of someone, one press adds a matching title, frames, tune and last card. Add a title screen, a black and white version for the TV TYPE switch, and scanlines or a steady version for the left difficulty switch. Play it in the page or save the file. Cartridges come for NTSC or PAL televisions. Your photos stay on your computer: there is no upload and no server. To go on another day, save the whole thing as a project file.

| Type | Pixels | |
| --- | --- | --- |
| Detailed | 96 × 192 | 60% of the screen's width. Flickers: each frame draws half the columns |
| Steady | 48 × 192 | No flicker. Best for a title screen |
| Full screen | 40 × 192 | Edge to edge, in wide blocks. No flicker |

A photo has ten looks to choose from: Photo, Flat, Two-tone, Bold, Edges, Shaded, Four-tone, Four-tone colour, Four colours and Colour cells. It can be dyed amber, blue, green or rose, or be black and white.

**[An example album](https://picture-cart.retroverse.studio/#album)**: *Cart of Memories*, 15 pictures of a made-up family with our own song playing over them, as a video and as a 512K cartridge.

Every line has two colours of its own, and some looks get more. The four-tone and four-colour ones show two pictures in turn, so they flicker and take twice the space. The cartridges need no extra chips, and use standard bank switching: 4K for each picture, title and extra version, up to 64K.

A recording can play all the way through while the pages change. That takes a bigger cartridge, 128K to 512K of type 3E, which Stella plays and some flash cartridges may not.

It also saves a picture as source code, in batari Basic or assembly, to use as a title or cutaway screen in a game of your own. [`docs/spec.md`](docs/spec.md) says how it all works.

## Building it

You need Node, and dasm if you change the cartridge program.

```
make          # site/index.html, the whole tool in one file
make test     # runs cartridges in an emulator, then tries the page in Chrome
make serve    # http://localhost:8602
make kernel   # after a change to a src/*.asm file
make share    # site/share.png, the picture links to the page show
```

| Path | What it is |
| --- | --- |
| [`docs/spec.md`](docs/spec.md) | What it does, how, and what comes next |
| [`src/common.asm`](src/common.asm) | The 6502 program every cartridge shares: TV timing, joystick, timer, changing banks |
| [`src/move.asm`](src/move.asm) | What happens between pictures: curtains, a slide, a blind |
| [`src/menu.asm`](src/menu.asm), [`src/core/menu.js`](src/core/menu.js) | The options screen, and its words |
| [`src/tune.asm`](src/tune.asm), [`tools/tunes.txt`](tools/tunes.txt) | The tune player, and the tunes. `node tools/make-tunes.mjs` fits them to the console's notes, with [Song to Atari](https://github.com/retroverse-studios/song-to-atari) in the folder beside this one |
| [`src/music.asm`](src/music.asm), [`src/core/music.js`](src/core/music.js), [`src/core/recording.js`](src/core/recording.js) | A cartridge with a recording that plays all the way through. The last of these comes from Song to Atari |
| [`src/wide.asm`](src/wide.asm), [`steady.asm`](src/steady.asm), [`full.asm`](src/full.asm), [`cells.asm`](src/cells.asm) | The programs that draw a picture: one for each type, and one for Colour cells |
| [`src/core/convert.js`](src/core/convert.js) | Photo to picture: cropping, choosing colours, placing dots |
| [`src/core/styles.js`](src/core/styles.js) | The other looks, the pairs of colours and the dyes |
| [`src/core/cart.js`](src/core/cart.js) | Pictures to cartridge, and the preview |
| [`src/core/page.js`](src/core/page.js) | A page of the album: layouts, frames and captions |
| [`src/core/occasion.js`](src/core/occasion.js) | The words, colours and frames for a birthday, an anniversary and so on |
| [`src/core/title.js`](src/core/title.js) | The title screen. Its letters come from [Title Cart](https://github.com/retroverse-studios/title-cart) |
| [`src/core/settle.js`](src/core/settle.js) | Keeps a picture's bytes from passing for another type of cartridge |
| [`art/album/`](art/album/), [`tools/album.mjs`](tools/album.mjs) | The example album: its paintings, and the script that makes the cartridge and its video |
| [`src/kit.asm`](src/kit.asm), [`src/core/kit.js`](src/core/kit.js) | A picture as source code for another game |
| [`games/catch.bas`](games/catch.bas) | Catch the coin, from [Cartwright](https://github.com/retroverse-studios/cartwright), copied here under MIT by its author. The tests give it a title picture. `node tools/game.mjs` builds that as `build/catch.bin` |
| [`src/player.js`](src/player.js), [`src/worker.js`](src/worker.js) | The emulator in the page |
| [`src/pool.js`](src/pool.js), [`src/converter.js`](src/converter.js) | Converts photos in the background, so the page does not freeze |
| [`src/project.js`](src/project.js) | Saves a cartridge to finish later: photos and settings in one `.picturecart` file |
| [`src/app.js`](src/app.js), [`page/page.html`](page/page.html) | The page |
| [`test/`](test/), [`tools/`](tools/) | The checks, and the scripts that build things |
| [`JOURNAL.md`](JOURNAL.md) | What was asked, tried and decided |

## Credits

**[Atari 2600 Image Optimizer](https://github.com/chjmartin2/atari-2600-image-converter)** (formerly Chrono2) by Chris Martin came first. It is a desktop program that turns pictures into 2600 cartridges in 22 ways, and if you want wider pictures or more colours, try it. Finding it shaped this project: Picture Cart is a web page and aims at slideshows and game screens because the Optimizer already covers so much else.

The Optimizer is written in Python. Code like that can sometimes be run in a browser through WebAssembly, so a web page around it might have been possible. The licence decided against it.

The repository has no overall licence, so its code belongs to its authors and is not ours to reuse. Before this project started, a generative AI model read the Optimizer's documentation and part of its source, to see what it could do. Nothing from it is copied here: the cartridge program, the converter and the page were written for this project. The Optimizer has a 96-wide flickering mode too, and that was the part of its source the model had read most closely, so ours was written by a separate AI session, given only a description of the picture and the hardware documents. If you see anything that looks otherwise, please [open an issue](https://github.com/retroverse-studios/picture-cart/issues).

Others whose work this rests on:

- The 48-pixel picture, made by drawing both sprites three times and changing them as they are drawn, is a long-standing technique among 2600 programmers. Andrew Davie, Eckhard Stolberg and Thomas Jentzsch are the names the Optimizer credits for its own version, and Davie's Interleaved ChronoColour (2003) showed how far pictures on this machine can go.
- Which notes the console can play was worked out by Eckhard Stolberg (2000) and Paul Slocum (2003), among others. The tunes are old ones: [`tools/tunes.txt`](tools/tunes.txt) names who wrote each. All but the wedding march come from [Two Voices](https://github.com/retroverse-studios/two-voices).
- Steve Wright's *Stella Programmer's Guide* and Andrew Towers' notes on the TIA explain the hardware.
- The example photo is [Earthrise](https://images.nasa.gov/details/as08-14-2383) (AS08-14-2383), taken by the crew of Apollo 8 on 24 December 1968. Credit: NASA. [`page/earthrise.jpg`](page/earthrise.jpg) is a part of it. NASA does not endorse this project.
- [6502.ts](https://github.com/6502ts/6502.ts) by Christian Speckner (MIT) supplies the NTSC and PAL colours and the emulator that the page and the tests use, and [dasm](https://dasm-assembler.github.io/) assembles the program.
- The tests build Catch the coin with [batari-basic](https://www.npmjs.com/package/batari-basic) by Haroldo O. Pinheiro (GPL-3.0), which carries batari Basic by Fred Quimby and contributors. It is not part of the page.
- The looks other than Photo come from our [Film to Atari](https://github.com/retroverse-studios/film-to-atari) and rest on published methods: John Canny's edge detector (1986), which starts from the Sobel operator by Irwin Sobel and Gary Feldman (1968), for Edges; Nobuyuki Otsu's way of parting light from dark (1979) for Bold; and adaptive thresholding for Two-tone.
- The dots are spread with Floyd and Steinberg's error diffusion or a Bayer pattern, and colours are compared in Björn Ottosson's Oklab.
- [Dithertron](https://8bitworkshop.com/dithertron/) by Steven Hugg turns pictures into graphics for many old machines, and Nick Bild built a [2600 photo frame](https://hackaday.io/project/202729-atari-2600-digital-photo-frame) around a Raspberry Pi Pico.

## Who made this, and how

I have watched the Atari 2600 scene for years and I am not an expert on this machine. The people above are.

The code, the spec and the words here were written by generative AI models under my direction. [`AI-USE.md`](AI-USE.md) has the details.

## Licence

[MIT](LICENSE) for everything written here. NASA's photo is not covered by it. The pictures you make are yours. This project is not made or approved by Atari.

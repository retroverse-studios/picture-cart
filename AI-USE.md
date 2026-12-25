# How AI is used to make Picture Cart

Some people in the Atari 2600 scene would rather not use or support things made with AI. This page is here so they can decide with the facts in front of them. It will be updated as the work goes on.

## What generative AI models did

- **Research.** Searched for existing tools, and read the documentation and part of the source of Chris Martin's Atari 2600 Image Optimizer to see what it could do.
- **Spec.** Wrote [`docs/spec.md`](docs/spec.md) from a conversation with me, and suggested the name.
- **Cartridge programs.** Wrote the 6502 assembly in [`src/`](src/): the shared part, one program for each type of picture, and one for Colour cells.
- **Code.** Wrote the converter, the page, the build and the tests.
- **Example pictures.** Suggested NASA's Earthrise for the page to open with, and cropped it. Wrote the program that draws the lighthouse used in the tests.
- **Looks.** Wrote the code for the looks, from Two-tone to Colour cells, first for Film to Atari and then again for still pictures here, and chose the pairs of colours and the dyes.
- **Occasions.** Chose the words, colours and frames for each occasion, such as "HAPPY 21ST" on gold.
- **Trailer.** Made with [Trailerwright](https://github.com/retroverse-studios/trailerwright): models wrote the words and the shot list, painted the pictures between the recorded scenes, made the music and spoke the narration. They also painted the four pictures in its album.
- **Tunes.** Wrote the player, chose the seven tunes and the bass under them, and wrote the wedding march down from memory of Wagner's melody. The others came from Two Voices, another project made this way.
- **Music.** Wrote the program that plays a recording while a picture shows, and the code that turns a sound file into levels, first for Song to Atari. The recordings are the ones people choose.
- **The example album.** Suggested the pictures, one for each line or two of the song, and painted them: [`art/album/`](art/album/). The family is made up, and nobody in the pictures is real. Chose the look of each page.
- **Text.** Wrote the page's words, the README, the journal and this file.

## What I did

I asked for a way to show a photo on a 2600. When the search found a tool that already does much of it, I chose a web page as the form, dropped my first idea of a single-colour picture, and asked for the two things that set this apart: several photos on one cartridge, like a picture frame, and pictures that can be used as title or cutaway screens in other games. After trying the first version with a photo I asked for more detail through flicker, a way to fill the screen, stretching as well as cropping, and the slideshow. Then I asked for a title page with my own words and a gradient, options on the console's switches, and a way to play the cartridge in the browser. I chose the demo game from my Cartwright project as the one to test pictures in other games with. The album is my idea too: layouts like a comic page, frames, captions, occasions such as a 21st, and curtains between the pictures. When the page was finished I asked for an audit of it, and then for everything the audit suggested. I asked for the earlier tool to be credited and for a permissive licence. [`JOURNAL.md`](JOURNAL.md) records the decisions as they happen.

## The song

*Cart of Memories*, the song on this project's page, is one to listen to. Generative AI models wrote its words, from the project's README, and made its music and singing. Michael Borck picked it by ear from three takes. [How the song was made](https://third-voice.retroverse.studio/making-of.html) is told in the Third Voice project, which keeps our songs.

## What AI did not make

The techniques, the hardware knowledge and the tools this rests on, and the example photo, which is NASA's. The [credits](README.md#credits) name them.

No code comes from the Atari 2600 Image Optimizer. Its repository has no overall licence, so its code is not ours to reuse. The model that wrote this project's first version had read parts of it, including the assembly it makes for two of its picture modes. One of those is a 96-wide flickering picture. The program for ours, [`src/wide.asm`](src/wide.asm), was written by a separate session that was told not to look at the Optimizer and was given only a description of the picture and the hardware documents. That is stated here so that anyone can compare the two.

## How the work is checked

I check the work by using it: my own photos through the page, and the cartridges it makes in Stella and on a real Atari 2600 from a Harmony cartridge. That is the plan for each stage of this project. I do not review the code line by line; the automated checks below do that job.

`make test` makes cartridges and runs them in an emulator (6502.ts). Every pixel on the screen must match the page's preview, and every frame must be exactly 262 lines, the length an NTSC television expects, or 312 for PAL. Each type of picture is tried with random dots and random colours on all 192 lines, and so are Colour cells and the looks that show two pictures in turn, frame by frame. Cartridges of 2, 3, 8 and 16 pictures are played through with the joystick, and the timer, the hold button, the title and every switch are tried. If Stella is installed, it is asked what type of cartridge each of 256 test files is, and has to get them all right. Another test changes a single dot and confirms the check notices.

The example album is played from start to finish in the emulator when it is made: every page has to match its preview and come on time, and every frame has to be 262 lines.

A cartridge with music is run with random pictures and random sound: every dot and every level has to be right, and every level on time.

It then opens the page in Chrome with no window, gives it photos, one of them 3840 by 2160, tries every control, saves a cartridge and runs that too. It makes a title, plays the cartridge in the page and works its switches and the joystick buttons. It saves a project, opens it on a fresh page and checks that it makes the same cartridge. A picture is added to a small batari Basic game, and the game has to run exactly as it did without it. It dresses an album for an occasion, undoes it, and runs the cartridge. The tunes are checked note by note against what the program sends to the sound chip. It checks that a file that is not a photo gets a message, that the page asks the network for nothing and is refused if it tries, and that it fits a phone.

Mistakes may remain. If you find one, please [open an issue](https://github.com/retroverse-studios/picture-cart/issues) or send a pull request.

## The project history

Commits a model helped with carry a co-author line, from the first one on. Treat the whole project as made with AI help.

More of this kind of work is at [2600.retroverse.studio](https://2600.retroverse.studio/) and [worlds.retroverse.studio](https://worlds.retroverse.studio/), and the way of working is the subject of the book [*Design the Game, Direct the AI*](https://michael-borck.github.io/design-the-game-direct-ai/).

# Picture Cart: spec

## What it is

A web page that turns photos into things an Atari 2600 can show: a cartridge with one picture, a cartridge that works as a picture frame, and picture screens to put in a game.

Everything happens in the browser. The page is one file and sends nothing.

## Stages

| Stage | What | State |
| --- | --- | --- |
| 1 | One photo to a 48-wide, steady, two-colours-a-line cartridge, from a web page | Built |
| 2 | Picture frame: several photos on one cartridge, changing on a timer or with the joystick | Built |
| 3 | Game kit: a picture as assembly files that a game can call for a title or cutaway screen | Built |
| 4 | 96-wide pictures, which flicker, and 40-wide full-screen ones | Built |
| 5 | A title screen, options on the cartridge, and playing it in the page | Built |
| 6 | PAL, projects to finish later, and a page that is quicker and safer to use | Built |
| 7 | An album: pages with layouts, frames and captions, and message cards | Built |
| 8 | Between the pages: curtains, slides, a blind and a moment of black | Built |
| 9 | An options screen on the cartridge, shuffling, and static | Built |
| 10 | Occasions: a birthday, a wedding anniversary, a new baby and three more | Built |
| 11 | A tune on the title and the last card | Built |
| 12 | The tune all the way through | To try |
| 13 | Drawing the new picture over the old, line by line | An idea |

## Stage 1: one picture

- **Size.** 48 pixels wide, up to 192 lines tall, in the middle of the screen. A pixel is about 12/7 as wide as a line is tall, so a square picture is 82 lines and a 3 by 4 portrait is 110.
- **Colour.** Two of the console's 128 colours on each line. Any single hue, grey included, is an option.
- **Cartridge.** 4K, no bank switching and no extra chips. NTSC.
- **Controls.** Shape, zoom, position, colours, kind of dots, brightness, contrast, colour strength, sharpness, automatic range.
- **Output.** `.bin`, and a PNG of the preview.

### The display program

A TV line lasts 76 processor cycles. Setting both colours and six sprite bytes and counting the line takes 79 as a plain loop. The program draws two lines each time round, from separate tables for upper and lower lines, so the counting is shared and each line takes exactly 76. A black playfield hides the second colour outside the picture.

The last four sprite writes have to land in fixed slots. Starting the loop one cycle late, or two early, spoils the picture in the emulator.

The tables take 1.5K, in eight 256-byte pages with 64 spare bytes each.

### The converter

1. Average the light in the part of the photo behind each pixel.
2. Adjust range, sharpness, contrast, brightness and colour.
3. For each line, try every pair of colours and keep the pair whose mixes come closest, counting a little against pairs that are far apart, since those make rough dots.
4. Place the dots, passing each pixel's error to its neighbours.

The pair is chosen mostly from the photo, with a quarter of the error passed down from above. With all of it, neighbouring lines swung between colours and the picture streaked.

## Stage 2: the picture frame

- Up to 16 photos, each with its own type, crop and look. One 4K bank for each: F8, F6, F4 or EF, the smallest that fits.
- Each stays for a chosen time, or until the joystick moves. Left and right change the picture, and the button holds it.
- Every bank holds a whole program: a shared part at the same addresses in all of them ([`src/common.asm`](../src/common.asm)), and the display program for its picture's type. The shared part can switch banks and carry on.
- Emulators and flash cartridges guess a file's type from its bytes. A picture can hold misleading ones, so [`src/core/settle.js`](../src/core/settle.js) finds and breaks them up. It uses the bit of a colour that the console ignores where it can, and otherwise changes one dot.

## Stage 3: the game kit

- The page saves a picture, or the title, as source code: for batari Basic, a block to paste at the end of a program and call with `gosub`; for assembly, a file to include and call with `jsr`.
- It shows the picture until the button or RESET is pressed, then returns. A button that was already down does not count.
- Only the lines that hold something are stored, so a shorter picture, or a title with room around it, takes less ROM. The page says how much at most. It also needs three bytes of RAM (`temp1` to `temp3` in batari Basic), and has to be in the same bank as the call.
- **Height** is a setting for each picture: 192, 128, 96 or 64 lines, in the middle of a black screen. The photo is fitted again to that shape, not sliced.
- Steady and Full screen pictures. A Detailed one would need 4K to itself, so it is saved as Steady.
- The picture takes the whole screen while it shows. It is for titles and cutaways, not for behind play.
- Proved with Catch the coin, a 4K batari Basic game from Cartwright: the title fits in the same 4K, every VSYNC is 262 lines after the last, and the game afterwards matches the plain one dot for dot.
- Later: a time limit, and links to Title Cart and Cartwright.

## Stage 4: wider pictures

- **Detailed**, 96 wide: 60% of the screen's width. Each frame draws every other 8-pixel column, so it flickers at 30 times a second, and a dot looks like a half-and-half blend of its colour and the line's other colour. The converter works with the blends. The page shows the blend, and the flicker only if asked.
- **Full screen**, 40 wide: the playfield, written twice a line. Blocks are four times as wide as a sprite's pixels.
- The Atari 2600 Image Optimizer has a 96-wide mode, and a model had read how it works. So [`src/wide.asm`](../src/wide.asm) was written by a separate session from a description of the picture and the hardware documents.

## Stage 5: title, options and playing

- **Title.** One or two lines of up to ten letters, a line that says how to start, a run of colour in the letters or behind them, and a list of the options. It is a full-screen picture that the page draws, so it needs no program of its own.
- **Options.** A black and white version of every picture, and a second one: scanlines (every other line dark), or steady instead of flickering. Each is another bank for each picture, because changing colours while drawing would not fit in a line. 16 banks hold a title and seven pictures with one option, or three with two.
- **Every switch has a joystick move.** TV TYPE is up, left difficulty is down, RESET is the button held for two seconds. Flipping a switch sets the option, so whichever moved last wins.
- **Playing.** 6502.ts runs the cartridge in the page, with buttons for the switches.

## Stage 6: after an audit

- **Flashing.** A cartridge that flickers asks before it plays in the page, and offers to play without. The cartridge that is saved does not change.
- **Converting in the background.** Workers do it, so a slider does not hold the page up. Only the newest setting is converted.
- **On a phone** a small preview stays at the top while the settings are changed, and there are buttons for the joystick.
- **Position** is set by dragging the preview, or with two sliders.
- **Comparing.** A handle on the preview uncovers the photo from the left. It starts half way on the example and at the edge for a photo of your own.
- **Projects.** A `.picturecart` file is JSON: every setting, and each photo as a PNG of at most 1024 pixels. Settings in it that the page would not allow are put back to the usual ones. Opened beside pictures already on the page, it adds to them.
- **PAL.** 312 lines, 50 frames a second, 26 more black lines above the picture and 24 below it. PAL has 13 hues and four copies of grey, in an order of its own, so a picture is converted for one system or the other. A dot is 2.08 lines wide, not 1.71. The program is the same: the page writes in the waits and the times. Game kits come for either.

## Stage 7: the album

The web page does the layout, the frames and the words. The cartridge shows the results, one page to a bank.

- **Pages.** A page is a layout of one to four photos, or a message card. Photos are put together first and converted as one picture. The cartridge cannot change photos in the middle of a line.
- **Layouts.** Two or three in a stack, two comic pages, one tall with two beside it, two side by side, and four. Photos in a stack keep two colours each on every line. Those side by side share two, and the thin line between them is the darker one, since a third colour would have to come from the photos.
- **Frames.** The playfield covers the sides of a Detailed or Steady picture, and its colour is free. The program sets it from one byte in each bank. Bars of the same colour above and below complete the frame. A Full screen picture is made of the playfield, so it has the bars only.
- **Captions** go under the picture, drawn after converting so they stay sharp: up to three rows, 24 letters each on Detailed, 12 on Steady and 10 on Full screen. On a light frame a Detailed picture gets a black plate behind them, because its letters are lit half the time.
- **Projects** are now version 2, which holds pages. Version 1 files still open.

## Stage 8: between the pages

- **The shade.** The program keeps two numbers, the bank showing and the bank wanted. While they differ, a third number grows, and the picture is covered a little more each frame. When it is covered the banks change, and the number shrinks. A push of the joystick part way through turns it round from where it is.
- **Curtains**, from the sides or from the middle, are the playfield in front of the sprites, in the frame's colour: 12 steps on Detailed and 6 on Steady. A Full screen picture is the playfield, so it gets the slide or the blind.
- **Slide**: the picture begins part way into its tables, and black lines follow it. **Blind**: black lines come first, and the picture begins at the line it has reached.
- Covering takes 24 frames, with 8 of black, and uncovering is the same backwards: about a second in all. A page's time counts from when it is uncovered.
- Changing to black and white or to the second option is still immediate.
- [`src/move.asm`](../src/move.asm) is in pieces, because on a Detailed picture the only room is in the 64-byte gaps between tables. The build stops if a piece does not fit its gap.
- [`test/move.test.mjs`](../test/move.test.mjs) compares every frame of every change, on each type of picture and both kinds of TV, with a drawing of what it should be.

## Stage 9: options, shuffling and static

- **Options screen.** One bank, with three lines to change: order, what happens between pages, and how long each stays. Up and down choose a line, left and right change it, and the button starts. SELECT also moves down a line, so the console's two switches are enough. The page chooses the starting settings. With no title, a cartridge still starts on its pictures.
- **Getting there.** SELECT, or any direction on the title. With no title, holding the button for two seconds.
- **Settings are in RAM.** The program copies them from the cartridge when it starts, and the options screen changes the copy. They are forgotten when the console is switched off.
- **Shuffled** keeps a list of all the pictures in RAM and swaps each place with one before it. Each picture shows once in a round. The next round never begins with the one just seen, and going back shows the ones just passed.
- **Static** needs no bank. The dots are the bytes of the program itself, read from a different place every four frames. Dim grey, for about a quarter of a second.

## Stage 10: occasions

- **Six of them:** a birthday (it starts at 21), a wedding anniversary, a new baby, a retirement, a holiday, and in memory. Two boxes at most ask for a number and a name. The name can be left out.
- **One press** adds a title and a last card, puts the same frame round every photo, and sets what happens between pages and how long each stays. Layouts, captions and picture types are left alone. Undo puts it all back, until something else is changed.
- **They are ordinary settings.** Nothing about an occasion is in the cartridge program, and everything it sets can be changed afterwards.
- **Colours.** A birthday is gold. An anniversary takes the colour people know it by: silver at 25, red at 40, blue at 45, gold at 50, green at 55. Other years are red.
- **The last card stays last.** Photos added later go before it, and choosing another occasion replaces it.
- **Names** lose their accents, because the letters have none. They can be two lines of ten.
- **A full cartridge** goes without the last card, and then without the title, and the page says so.
- [`src/core/occasion.js`](../src/core/occasion.js) holds the words and colours.

## Stage 11: a tune

- **Where.** On the title, over and over, and once on the last page if that is a message card. Both are Full screen pictures, and a bank with one has over 800 bytes to spare. So a tune takes no place on the cartridge.
- **Why not on photos.** The console sees one bank at a time, so a tune can only come from the bank that is showing. A Detailed picture leaves only the gaps between its tables, and those are used.
- **Seven tunes**, all in the public domain: Happy Birthday, a wedding march, Brahms' Lullaby, Jolly Good Fellow, Beside the Seaside, Auld Lang Syne and Amazing Grace. Each occasion picks one, except in memory, which is silent unless one is chosen.
- **The last card waits** for the tune, and then for its own time. On the title there is a second and a half of silence before it goes round.
- **Leaving** the title or the card stops it at once. Changing to black and white does not interrupt it.
- **In tune.** [`tools/make-tunes.mjs`](../tools/make-tunes.mjs) uses the search from Song to Atari to move each tune to the key the console plays best. A note of the tune is 8 to 12 cents off on average, and 34 at worst.
- **The player** is [`src/tune.asm`](../src/tune.asm), in a fourth program that is otherwise the Full screen one. The other programs did not change by a byte. A PAL cartridge has shorter notes, counted in its 50 frames a second.

## Stage 12: looks

- **Six looks to begin with.** Photo is what the page always made. Flat has no dots, and on Full screen it is what Film to Atari calls Blocks. Two-tone, Bold, Edges and Shaded come from [Film to Atari](https://github.com/retroverse-studios/film-to-atari), done again for a still picture of up to 192 lines.
- **A row of small pictures** shows the page in every look, with the settings it has. They wait for a quarter of a second without a change, so a slider stays quick.
- **Any look, any type.** Each works on Detailed, Steady and Full screen, in every layout, and in a game kit. The cartridge programs did not change.
- **Two colours, chosen.** Bold, Edges and Shaded use one of eight pairs. In Bold and Shaded, light stays light whichever of the two is the ink. In Edges the ink is the line.
- **Dyes.** Colours also offers amber, blue, green and rose. The photo becomes one colour from dark to light, and is then converted as usual.
- **Swap light and dark** makes a negative, for any look.
- **Lines in pairs.** In the four from Film to Atari, two lines share their colours. A cartridge with music will need that too.
- [`src/core/styles.js`](../src/core/styles.js) has the looks.

## Stage 13: four tones, four colours and colour cells

- **Four-tone, Four-tone colour and Four colours** are two pictures on the same paper, shown in turn. A dot is lit in both, one, the other or neither, and the eye adds them up. The scene often calls this flicker blending.
- **Two banks for each.** The second pictures come after everything else on the cartridge. Each bank holds the numbers of both, and the program goes to the right one near the start of every frame. In the bank of any other picture both numbers are its own.
- **How much they flicker.** Steady and Full screen take two frames to show everything, 30 times a second, the same as a Detailed picture has always done. Detailed takes four, 15 times a second. The two pictures change places on every other pair of lines, so the screen as a whole stays equally bright.
- **Light stays lighter.** Four colours finds four in the photo, then the paper and two inks that add up nearest to them, out of the sets that keep the four in order from dark to light.
- **Colour cells** has a display program of its own, [`src/cells.asm`](../src/cells.asm), and takes one bank. Every two lines have four colours: columns 0, 4 and 8 of the twelve share one, and so on. The four fit where a Detailed picture keeps its two colours for each line. It is always Detailed.
- **Frames round colour cells.** The dots are on black, with no colour behind them to spare for a frame. The console ignores the lowest bit of a colour, so that bit says whether two lines are black or the frame's colour behind.
- **Without the flashing.** Each has a look that stands in for it in the page's player, in the "Steady" second option and in a game kit: Shaded, Two-tone, Flat and Photo.
- **Ruled out:** Fine cells, from Film to Atari. It needs more bytes for each line than an ordinary cartridge can deliver.
- [`test/four.test.mjs`](../test/four.test.mjs) has random dots in both, on both kinds of TV, and every change between pages.

## Stage 14: music all the way through

- **A recording, not notes.** The page reads a sound file and turns it into 16 levels of volume, about 7,850 a second, the way Song to Atari's Recording does. [`src/core/recording.js`](../src/core/recording.js) is a copy of that file. It is made for a band, a voice or talking, and can be heard on the page first.
- **How it plays.** Every second line needs a level, and a Detailed picture leaves no time to fetch one from another part of the cartridge. So the levels for the lines of the picture are copied to RAM while the beam is off, and played from there. One copy of a photo is then enough, however long it stays.
- **Cartridge type 3E,** 128K, 256K or 512K, in slices of 2K. A photo takes one, or two in a look with four tones. The program takes one. The rest is sound, about half a second to a slice: about 30, 63 or 129 seconds with five photos.
- **What a page can be.** Detailed, 156 lines tall, with each two lines sharing their colours. Layouts, frames and captions work. A title or a message card is drawn in the same 96 dots, and a title is a page like the others. Colour cells does not fit in a slice and becomes Photo.
- **What there is no room for.** Changes between pages, the options screen, shuffling, second versions and PAL. The page turns those settings off, and they come back when the music is taken away.
- **The joystick.** Left and right, the button to hold a page, and RESET for the first page. The music goes on through all of them.
- [`src/music.asm`](../src/music.asm) is the program and [`src/core/music.js`](../src/core/music.js) puts the cartridge together. [`test/music.test.mjs`](../test/music.test.mjs) checks every dot, every level and the time of each.
- **To find out:** which of these sizes a Harmony, an UnoCart and other flash cartridges take.

## Stage 15: an idea

- **Drawing over the old picture** has to change banks in the middle of the screen. Detailed and Full screen may have the time in a line for it. Steady has none to spare. The blind does something close to it over black.
- **Ruled out:** a smooth zoom, and a true fade, which would need darker copies of every picture.

## Not planned

- An ARM chip in the cartridge.
- Accounts, uploads or a server.

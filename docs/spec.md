# Picture Cart: spec

## What it is

A web page that turns photos into things an Atari 2600 can show: a cartridge with one picture, a cartridge that works as a picture frame, and picture screens to put in a game.

Everything happens in the browser. The page is one file and sends nothing.

## Stages

| Stage | What | State |
| --- | --- | --- |
| 1 | One photo to a 48-wide, steady, two-colours-a-line cartridge, from a web page | Built |
| 2 | Picture frame: several photos on one cartridge, changing on a timer or with the joystick | Next |
| 3 | Game kit: a picture as assembly files that a game can call for a title or cutaway screen | Proposed |
| 4 | 96-wide pictures, which flicker | Proposed |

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

- Drop in several photos, put them in order, set each one's crop and look.
- Each stays for a chosen time. Left and right change the picture, and the button holds it.
- Bank-switched: F8, F6 or F4, the smallest that fits. With one 2K half-bank for each picture, a 32K cartridge should hold about 14. That is an estimate until it is built.
- A short black or a fade between pictures.

## Stage 3: the game kit

- A small assembly file with the picture's tables and a routine that shows it until the button is pressed, then returns.
- States plainly what it needs: ROM, RAM, table alignment, and which registers it leaves changed.
- Shorter pictures take less ROM: 8 bytes a line.
- The picture takes the whole screen while it shows. It is for titles and cutaways, not for behind play.
- Proved by putting a picture screen in a copy of one of our own games.
- Later: batari Basic, and links to Title Cart and Cartwright.

## Stage 4: 96 wide

- 60% of the screen's width, with half the columns drawn on each frame, so it flickers at 30 times a second. The page would say so and show it.
- The Atari 2600 Image Optimizer has a mode like this, and a model has read how it does it. Ours is to be written from this description and the hardware documents, in a session that has not read that source.

## Not planned

- An ARM chip in the cartridge.
- Accounts, uploads or a server.

## Open questions

- PAL colours and timing.
- Whether the page should run the cartridge as well as preview it.

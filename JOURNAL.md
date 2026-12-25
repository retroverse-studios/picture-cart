# Journal

What was asked, what came back, what was turned down and why, in the order it happened. Newest at the bottom. Michael's words are shortened and tidied; where they are in quotation marks, only spelling and slips are changed. "The model" is the generative AI model in the session. This is the raw material for a `MAKING-OF.md` later.

The full record of each session is kept on Michael's machine in `journal-raw/`, which is not in git.

## 2026-12-22, session 1: from a question to a working page

### 1. Does it exist?

Michael asked whether anything converts a JPG or PNG to show on a 2600, in as much detail as possible, over about 60% of the screen, in one colour at different brightnesses. "Does something already exist? Is it possible?" If not: name it and make it, with a spec, an AI statement and a journal.

The model searched and found Chris Martin's Atari 2600 Image Optimizer, updated in October 2026. One of its 22 modes is 96 pixels wide, exactly 60% of the screen. So the model did not start a project. It said what the tool does and what it had not found: a simple web page, and a slideshow. It suggested the name Ninety-Six.

### 2. Colour, a picture frame, and screens for games

Michael: "I'm not worried about grey or single colour, I actually thought that would be a restriction." He asked for a web page to the tool, and whether it could roll through photos like a picture frame or give a picture to another game, for a title or a cutaway screen.

The model read part of the Optimizer's source. It saves one picture as a whole cartridge, and does neither. Its repository has no overall licence, so putting a page on it was ruled out. The model proposed our own page and a new name, **Picture Cart**, beside Title Cart. The order: 48 wide first because it is steady, then slideshow, game kit, and 96 wide last.

### 3. A good open source citizen

Michael said yes, and asked how to do it properly: "acknowledgment of Chris Martin's tool", our own code, and MIT or another permissive licence. "I just want to be a good open source citizen."

Decided: MIT, like the other tools. The credits put the Optimizer first and say that a model had read part of its source. The downloaded copy was deleted before any code was written. The 96-wide mode, the one whose workings the model had read closely, will be written in a later session that has not seen that source.

### 4. The cartridge

Both colours changing on every line needs 79 cycles in a plain loop and a line has 76. Drawing two lines per loop shares the counting and fits exactly. A search through every starting position of the sprites found the one that matched the wanted picture with no wrong pixels.

### 5. The converter

The first pictures were bright, sharp and full of coloured streaks. Each line's rounding error was passed whole to the next, which overcorrected. Choosing the colours mostly from the photo calmed it. The automatic range was also too strong and washed out skies, so it was eased.

A test then caught the automatic range changing the colour of a flat, plain photo. It now leaves those alone.

### 6. The model's mistakes

- Two searches of the Optimizer's files failed on a shell quirk and had to be run again before the slideshow question could be answered.
- It linked Title Cart's installed packages into this project just before installing its own, which could have altered Title Cart. It checked: nothing there changed.

### 7. Online

While the first version was being finished, Michael pointed picture-cart.retroverse.studio at GitHub Pages. The model took that as the word to publish, and put up the repo and the page.

### 8. More detail, the whole screen, and many pictures

Michael tried a headshot. It sat small in the middle of the screen. He asked for flicker, "would that provide more detail", for stretch, crop and a "fill screen" option, and for several pictures on a cartridge, looping or chosen with left and right. He also asked whether a large photo is resized by itself, and whether there should be any control over how.

The model added three types of picture: 96 wide with flicker, 48 wide and steady, and 40 blocks wide from edge to edge. It added fill and stretch, a crisp way of shrinking for logos and pixel art, and up to 16 pictures on a cartridge.

The 96-wide program was given to a separate AI session that was told not to look at the Optimizer, with the hardware documents and a description of the picture. It worked the first time the model tested it.

Michael remembered why his first thought, running Chris Martin's Python in the browser, was out: no licence. The README now says so.

### 9. What the tests caught

- Right on the joystick went backwards.
- Frames were a line short for one type of picture, because each type finished at a different point in its last line.
- Some two-picture cartridges were taken for another type of cartridge by both emulators, Stella included, because of what the picture's bytes happened to be. The fix for that then went round in a circle for ever on a picture made to provoke it, and had to be fixed itself.

### 10. A title, options, and playing it in the page

Michael asked for a play in browser option, and for "a simple title page (the user can enter the title, gradient, fire to start)" with options such as scanlines, flicker, and black and white or colour on the console's buttons. He pointed at Title Cart for ideas.

The title uses Title Cart's letters, and the player is Title Cart's too. Following his standing rule, each switch also has a joystick move. The options cost space: each one stores a second copy of every picture, because there is no time to change colours while drawing.

The first version of the page had both switches the wrong way round. The browser test found it: a picture that should have been in colour was grey.

### 11. A picture in somebody's game

Asked which game to try the game kit on first, Michael chose the demo game from Cartwright and suggested copying it here as the test. That is Catch the coin. Cartwright is GPL because of a compiler it carries, and this project is MIT, but he wrote every commit there, so he can offer a copy under MIT.

The first version packed the picture's tables with no gaps and drew nonsense. Its timing depends on no table crossing a 256-byte page. With the gaps back, the picture was right, and the tests then reported one 255-line frame when the game took over. That turned out to be how the emulator counts: from the top of one picture to the top of the next, and batari Basic starts its picture higher. Measured from VSYNC to VSYNC, which is what a TV follows, every frame is 262 lines.

### 12. Shorter pictures

The first kit left Catch the coin 93 bytes to spare. Michael agreed to shorter pictures. The converter could already make them, for a photo that keeps its own shape, so the work was in the kit: it now leaves out black lines above and below, and the assembler packs the tables, moving one to the next page only when it would cross into it. That freed space at full height too.

### 13. An audit

Michael asked for an audit of the page with suggestions. The model tried the live page at desktop and phone sizes and came back with twelve. He said: "Lets do it all, and start with 1 to 4."

The first four were faults. The README still said the game pictures were to come. Five sliders had no name for a screen reader, because their labels had attached themselves to the percentage beside them. "Play it here" started flashing with no warning. The phone was told to use arrow keys.

### 14. The rest of the list

- **Speed.** Each step of a slider held the page for about a quarter of a second. The model first tried to make the converter faster with exactly the same output, got about a fifth off, and threw that away as not worth the extra code. Moving the work to the background took a step down to a few milliseconds.
- **Flicker.** The new tests failed on the flicker preview while the computer was busy. The old way chose which half to show from the clock, and at exactly 30 frames a second that is always the same half. It had been there since the flicker was added.
- **PAL.** The program did not have to change, only the waits and times the page writes into it. The tests then said the picture had moved after a second. It had not: the emulator starts counting its screen two lines later once it has seen 50 frames, and the sync signals stay 312 lines apart.
- **Neighbours.** Film to Atari and two other projects use this one's converter and tests directly. PAL was added beside what they use, and the NTSC program is the same to the byte.

### 15. A real photo

The page opened with a lighthouse that the model's own program drew. Beside its original it looked streaky, because its sky changes colour on every line. The model suggested NASA's Earthrise, one clear subject on black, and Michael said yes. The lighthouse stays in the tests, where a hard picture is useful.

The model's advice was half wrong. A subject on black loses one of each line's two colours to the black, and as a Detailed picture the Earth came out as a plain grey shape. A row of crops and settings, side by side, found what works: Steady, in a tall strip where the Earth fills most of the width.

### 16. Before and after

Michael asked for a bar to slide across the picture, with the original on one side and the new one on the other. It took the place of a small copy of the photo under the preview. Only the handle moves the bar, because dragging the picture already moves the photo.

### 17. An album

Michael asked for ways to make a cartridge of many pictures fun: "make a memory one, like one for 21s", collages, a Ken Burns effect. Over a few messages it became a plan. Smooth zooming was out. Curtains were in. He asked for photos stacked, and for a comic page of two and one, and whether that was better done outside or by the 6507. Outside. He then added frames: "again in the webpage and the frame becomes part of the image to convert".

A frame drawn into the picture would use up one of the two colours on every line. The model noticed that the black at the sides of a picture is the playfield, which has a colour of its own that nothing was using. One byte in each bank and a few instructions turned it into a frame all the way round, for free. Those few instructions pushed the PAL cartridge over by a line, and its waits had to be set again.

Captions on a white frame could hardly be read on a Detailed picture. They now sit on a black plate.

### 18. Curtains

Michael had asked whether pictures could grow from the centre out, slide, or fade, and liked the sound of curtains. Four ways went in, with a moment of black, a straight cut and "a surprise each time".

The curtains take the frame's colour. That was not planned: the side of the screen and the curtain are the same playfield, so they could not be two colours, and it looks better than black.

The program is spread through gaps of 64 bytes between the picture tables. One piece was too long and wrote over the first lines of a table. A check added a few minutes earlier stopped the build. The extra work each frame also left the waits above and below the picture ending almost on the edge of a line, so that some frames had 263 lines. The first fix for that, in the last session, had been to try numbers until one worked. This time they were worked out, to end in the middle of a line.

### 19. Shuffled

"The option of random/loop are part of the game options", Michael had said. So the settings moved into RAM and got a screen of their own, drawn with the same two sprites as a Steady picture. It worked the first time it ran, except that it was seven lines too tall.

Static was going to take a bank. It turned out that the program's own bytes make good static, so it takes none.

The tests found two faults. A cartridge with a title went straight to the options when it was switched on, because a joystick bit that is not used looked as if it had just been pressed. And the random numbers came round again every 255 frames, which gave few different orders. They now depend on the frame count as well.

### 20. A 21st

The last part of the album was the one Michael had begun with: "make a memory one, like one for 21s, or marriage anniversary". An occasion is a set of ordinary settings, put in with one press, so the cartridge program did not change at all.

It was going to be a list with "A 21st" in it. A birthday with a box for the age, starting at 21, does the same and does every other birthday too. Anniversaries then got the colours that go with their years.

Seeing all six in a row showed that the frame called Gold was olive green, and that Cream looked more like gold than Gold did. Both were changed. Projects saved before this will open with the new shades.

## 2026-12-23, the trailer

Made with Trailerwright by recording the page as it made an album, and the cartridge it saved. The pictures in the album are paintings, not photographs. The page still lets no outside script in, so the trailer is a link to the page of trailers on the 2600 site.

### 21. A tune

The model asked whether a tune would "fit on the cartridge". Michael asked what that meant: the person making the album could choose between fewer pictures and a bigger cartridge. Size was not the trouble. The console sees 4K at a time, so the tune has to be in the same 4K as the picture on the screen. The title and the message cards had plenty of room, and a tune there costs no pictures at all. His idea of a choice fits the next step, a tune all the way through, which would take a bank.

The notes were already worked out. Song to Atari finds the best key, and Two Voices had every tune but the wedding march. No free score of the wedding march turned up in a form a program could read, so the model wrote its sixteen bars down from memory.

A last card used to stay for five seconds, which is a third of Happy Birthday. It now waits for the end.

## 2026-12-24

### 22. Music, tried

Michael asked for music all the way through, and for a recording and not notes. A trial cartridge plays one while the photos change. The sound for each frame goes into RAM while the beam is off, so one copy of a photo is enough however long it stays. The first run had every sample right and one TV line missing. He listened to it in Stella and liked it. It is not on the page yet.

### 23. Looks

He then asked whether the looks in Film to Atari could be a choice here, "more artistic choice on image representation, perhaps even a tint". Eight of them were drawn side by side from two photos and two paintings. Two-tone was cleaner than the page's own way on the paintings, and Edges turned one into a line drawing.

Five looks went in first, because they need no change to the cartridge: Flat, Two-tone, Bold, Edges and Shaded. In films, Bold turns a bright scene round so that most of the screen is dark. For a photo that would make a negative of a face, so here it does not, and a negative is a box to tick. Shaded is now two colours only, with finer dots.

### 24. A tall, narrow Earth

He asked why the example on the page was so tall and narrow. It was not the photo. The example was set to Steady, which is 48 of the 160 dots across a screen and all of its height. It now opens as Detailed, the middle 60% of the screen, in the Flat look.

### 25. Four tones, and cells

"Let's get all the artistic looks first, then the music." So the last four came next: Four-tone, Four-tone colour, Four colours and Colour cells.

The first three are two pictures shown in turn, in two banks. The part of the program every bank shares had nine bytes left, too few to choose between two. The choice went in with the curtains instead, where every type of picture had room. Any other picture takes turns with itself.

Colour cells needed a program of its own. Its four colours for each two lines fit where a Detailed picture has two for each line, so no table moved. The program did not fit so easily: it is spread over the 14 gaps between the tables, and one piece fills 63 bytes of its 64. It had no room for the colour of a frame either. The console ignores the lowest bit of every colour, so that bit now says which lines belong to the frame. Every dot was right the first time it ran.

Drawn from two paintings, Four-tone colour looked closer to them than the page's first way of doing it. Four colours made the sun darker than the sky round it, because brown and pink happened to add up well. It now has to keep dark and light in order.

A test found that the page did not say an 8K cartridge was needed when a look took a second place.

### 26. Music, on the page

The trial went onto the page, and could do more than the trial had. A frame needed the colour at the sides of the picture to change with the page, which took one of the spare lines above it. Four tones needed two slices taking turns, which took part of the same line. A title was going to be left out. Its letters fit in the 96 dots of a Detailed picture if each block is two dots wide, so it is the first page.

Curtains, the options screen, second versions and PAL are not there. The page turns those settings off while there is music, and puts them back when it goes.

Random pictures and random sound ran for 300 frames with every dot and level right.

## 2026-12-24: a song

*Cart of Memories*, a piano ballad, is on the page, with a **Listen to the song** button near the top. Generative AI models wrote the words from this project's own documents and made the music and singing, and Michael picked it by ear from three takes. It belongs to [Third Voice](https://third-voice.retroverse.studio/). It is about family photographs, so the plan is an example cartridge with this song playing over a made-up album. The page's rules now let it play a sound file from its own site. It still sends nothing anywhere.

## 2026-12-25: the example album

Visitors add their own photos and their own song, so the page had nothing to show until they did. Michael asked for one to be made up for the landing page, with *Cart of Memories* playing over it.

- **The size of it.** The largest cartridge holds about two minutes of sound beside 16 pages, and the second chorus ends two minutes in. So it plays the title and two verses, and goes round.
- **In time.** Every page stays the same time, 7.6 seconds. The pictures were chosen for the lines being sung then: the windy beach, the cake with too many candles, the baby in the woollen hat, the wedding in the rain. The music is exactly as long as the 16 pages, so they stay together each time round.
- **Painted, not photographed.** The family is made up. The title says so on the cartridge, and the page says so too.
- **What 96 dots will take.** A plain background matters more than anything. A woman on a bicycle in a field could not be found in it, and nor could two dancers in a kitchen. Both were painted again with nothing behind them. Two-tone was the best look for 12 of the 15.
- **A video on the page.** It is made from the pages and the levels on the cartridge, and does not flicker. The page still asks the network for nothing until somebody presses play.

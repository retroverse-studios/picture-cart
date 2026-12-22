; Picture Cart: the part of the program that is the same in every 4K bank.
;
; Each bank holds one picture and the display program for its kind (steady.asm, wide.asm or
; full.asm, which include this file last and names.asm first). This part sits at the same addresses in all of them, so
; the program can switch banks in the middle of it and carry on in the next bank.
;
; It keeps the TV in step, reads the joystick and the console's switches, and decides which
; bank is showing. On the title, the button or RESET starts. On a picture:
;
;   left, right                 the picture before or after
;   button                      hold this picture, or let the timer run again
;   up, or the TV TYPE switch   black and white, or colour
;   down, or LEFT DIFFICULTY    the other version, or the first
;   RESET, or the button for two seconds    the title; with none, the options; with neither, the first
;   SELECT                      the options; with none, the same as RESET
;
; On the title any direction, or SELECT, goes to the options.
;
; The banks are the title and the options, if there are any, and then for each picture its versions: colour,
; black and white, other, other in black and white, leaving out the ones not on the cartridge.
;
; A display program supplies two routines, at any address below $FE00:
;
;   Setup    called every frame while the beam is off. Sets every TIA register the kind uses
;            (another kind may have been showing the frame before). Has about 20 lines.
;   Picture  called when the wait at the top of the screen is over. It does
;              sta WSYNC / lda #0 / sta VBLANK
;            and has the rest of that line as a blank lead-in. Then 192 lines of picture. Then
;            it makes the screen black, before the beam reaches the left of the line after the
;            picture, and returns within that line.
;
; They may change A, X and Y and use RAM from $90 to $EF. `frame` counts frames.

        ORG $FE00
Start
        sei
        cld
        ldy INTIM       ; a number that is different each time the console is switched on
        ldx #$FF
        txs
        inx
        txa
.clear  sta $00,x       ; clear the TIA and RAM
        inx
        bne .clear
        dec stick       ; nothing pressed
        dec shown       ; no bank yet, so the first Step goes to the right one
        tya
        ora #1
        sta seed
        ldx #Tick-Count
.copy   lda Count,x
        sta count,x
        dex
        bpl .copy
        lda #CLOSED
        sta shade
        lda SWCHB
        sta switch
        lda #$48        ; take both settings from the switches
        jsr Flip
        lda begin
        sta title       ; start on the title, if there is one
        jsr Deal
        jsr Show

Frame
        lda #2
        sta VBLANK
        sta WSYNC
        sta VSYNC
        sta WSYNC
        sta WSYNC
        lda #0
        sta WSYNC
        sta VSYNC
TopWait lda #44         ; NTSC. The page writes in PAL's longer waits: more lines at the
        sta TIM64T      ; top and the bottom make 312
        inc frame
        jsr Choose
        jsr Step        ; may come back in another bank
        jsr Setup
        jsr Cover
.above  lda INTIM
        bne .above
        lda Mount       ; the colour at the sides of the picture. Setup made it black
        sta COLUPF
        sta COLUBK      ; and across the blank line above the picture
        jsr Draw
        lda #0          ; still at the left of the line after the picture
        sta COLUPF
        sta WSYNC       ; the kinds come back at different points in the line. Start level
        lda #2
        sta VBLANK
        ldx after
        beq EndWait
.rest   sta WSYNC
        dex
        bne .rest
EndWait lda #33
        sta TIM64T
.under  lda INTIM
        bne .under
        jmp Frame

Choose
        lda SWCHB       ; bit 1 off if RESET is down, and bit 2 if SELECT is
        and #$03
        asl
        sta hit
        lda INPT4       ; the button: bit 0 off if it is down
        asl
        lda #0
        rol
        ora hit
        sta hit
        lda SWCHA       ; right, left, down and up: bits 7 to 4, off if pressed
        and #$F0
        ora hit
        tax
        eor stick       ; what changed,
        and stick       ; and was up before: what has just been pressed
        sta hit
        stx stick

        lda SWCHB
        eor switch
        and #$48
        beq .same
        tax
        lda SWCHB
        sta switch
        txa
        jsr Flip
        jmp Swap
.sit    rts
.same
        lda title
        beq .show
        lda hit
        and #$03
        bne .first
        lda title
        cmp options
        beq .sit        ; on the options screen, which reads the joystick itself: see menu.asm
        lda hit
        and #$F4        ; (bit 3 is nothing, and looks pressed in the first frame)
        beq .sit
.select lda options     ; from the title, SELECT or any direction
        bne .turn
        beq .leave
.first  jsr Deal        ; start
        stx title
        stx picture
        stx held
        jmp Show

.show   lda hit
        and #$06
        cmp #$04
        bcs .select
        cmp #$02
        bcs .leave
        inc long
        lda stick
        lsr
        bcc .down
        lda #0
        sta long
.down   lda long
Press
        cmp #120        ; two seconds, or 100 frames of PAL
        bcc .here
.leave  lda #0
        sta long
        lda home
        beq .first
.turn   sta title
        bne Show

.here   lda hit
        lsr
        bcc .move
        lda held        ; the button
        eor #1
        sta held
.move   lda hit
        bmi .on
        asl
        bmi .back
        asl
        bmi .other
        asl
        bmi .mono
        lda time
        ora time+1
        beq .stay       ; no timer
        lda held
        ora shade       ; the time starts when the picture is uncovered
        bne .stay
        lda left
        bne .low
        dec left+1
.low    dec left
        lda left
        ora left+1
        bne .stay
.on     ldx picture
        inx
        cpx count
        bcc .to
        jsr Again       ; all seen: shuffle them, if they are shuffled
        beq .to
.back   ldx picture
        dex
        bpl .to
        ldx count
        dex
.to     stx picture
        jmp Show
.mono   lda mono
        eor #1
        sta mono
        bpl Swap
.other  lda other
        eor #1
        sta other

; Another version of the same picture: no need to cover it, unless it is covered already
Swap
        jsr Show
        lda shade
        bne .stay
        stx shown
        beq Switch
; Work out which bank is wanted.
Show
        lda time
        sta left
        lda time+1
        sta left+1
        ldx title
        dex
        bpl .want       ; the title or the options, in the first banks
        ldx picture
        lda deck,x
        ldx others
        beq .a
        asl
        ora other
.a      ldx monos
        beq .b
        asl
        ora mono
.b      clc
        adc first
        tax
.want   stx wanted
.stay   rts
Switch  lda $FFF8,x     ; the page writes in the address for the size of cartridge
        rts

; A: which switches to read, bit 3 TV TYPE and bit 6 LEFT DIFFICULTY. The first is off for
; black and white. The second is on for position A, which shows the other version.
Flip
        tax
        and #$08
        beq .left
        lda SWCHB
        lsr
        lsr
        lsr
        and #1
        eor #1
        sta mono
.left   txa
        and #$40
        beq .done
        lda SWCHB
        rol
        rol
        rol
        and #1
        sta other
.done   rts

; Written in by the page
Count   .byte 1         ; how many pictures
Time    .word 0         ; how many frames each one stays; 0 for no timer
First   .byte 0         ; how many banks come before the pictures: the title and the options
Monos   .byte 0         ; 1 if every picture has a black and white version
Others  .byte 0         ; 1 if every picture has another version
Begin   .byte 0         ; what the console starts on. 0: the pictures. 1: the first bank
Home    .byte 0         ; and what holding the button goes back to
Options .byte 0         ; 1 or 2: the bank with the options, counting from 1. 0 if there is none
Order   .byte 0         ; 1 if the pictures are shuffled
Style   .byte 0         ; what happens between pictures: see move.asm
Tick    .byte 0         ; which of the times on the options screen Time is
Mount   .byte 0         ; the colour beside the picture
Sign    ds 3, 0         ; marks a 64K cartridge as one. Never run

        ORG $FFFA
        .word Start, Start, Start

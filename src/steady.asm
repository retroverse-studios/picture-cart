; Picture Cart: the steady kind of picture, 48 pixels wide and 192 lines tall, with
; two colours of its own on every line.
;
; The two player sprites, each drawn three times side by side, make the 48 pixels. The
; background colour is the line's second colour, and a black playfield covers it to the
; left and right of the picture.
;
; Setting both colours and all six sprite bytes takes 79 cycles written as a plain loop, and
; a TV line has 76. So this loop draws two lines each time round, from separate tables for the
; upper and lower line of each pair. The counting is then shared between the two, and each
; line comes to exactly 76.
;
; The tables, 96 bytes each and bottom pair first, are filled in by src/core/pack.js.
; Build: node tools/build-kernel.mjs

        include "names.asm"
        include "move.asm"

        MAC FROM        ; Setup has set `pair` already
        ENDM
        MAC SKIP        ; A lines, in pairs
        lsr
        eor #$FF
        sec
        adc #PAIRS-1
        sta pair
        ENDM

pair    = $90           ; which pair of lines is next, 95 at the top down to 0
hold    = $91

PAIRS   = 96

FINE0   = $40           ; the last few pixels of the sprites' journey: 4 and 5 to the left,
FINE1   = $50           ; found by trying them all against the picture wanted

; Two tables to a page, so that no read crosses a page and costs an extra cycle.
UPAPER  = $F000         ; U: the upper line of each pair
UINK    = $F060
U0      = $F100
U1      = $F160
U2      = $F200
U3      = $F260
U4      = $F300
U5      = $F360
LPAPER  = $F400         ; L: the lower line
LINK    = $F460
L0      = $F500
L1      = $F560
L2      = $F600
L3      = $F660
L4      = $F700
L5      = $F760

        ORG $F000
        ds $800, 1      ; 1 is never a colour. If a bank's first 128 bytes matched the next
                        ; 128, as a plain dark picture's could, emulators would think the
                        ; cartridge had extra RAM there

Setup
        lda #0
        sta COLUPF
        sta COLUBK
        sta GRP0
        sta GRP1
        sta GRP0
        lda #3          ; three copies of each player, close together
        sta NUSIZ0
        sta NUSIZ1
        sta VDELP0      ; bit 0 on: hold each sprite byte back until the other player's is
        sta VDELP1      ; written, so the next bytes can be queued
        lda #1
        sta CTRLPF      ; mirror the playfield
        lda #$FF
        sta PF0
        sta PF1
        lda #$03
        sta PF2         ; black from the edges in to the picture
        lda #PAIRS-1
        sta pair

        ; player 0 at the picture's left edge, player 1 eight pixels to its right
        sta WSYNC
        ldx #7          ; 2
.across dex             ; 7 times round, 34
        bne .across
        nop
        sta RESP0
        sta RESP1
        lda #FINE0
        sta HMP0
        lda #FINE1
        sta HMP1
        sta WSYNC
        sta HMOVE
        rts

Picture
        sta WSYNC
        lda #0
        sta VBLANK      ; the beam on
        ldx #9          ; wait for the point in the line where the loop's sprite writes end
.wait   dex
        bne .wait
        jmp Enter

        align 256
Upper   nop             ; 62
        lda UPAPER,y
        sta COLUBK      ; 69, while the beam is over the black at the right
        lda UINK,y
        sta COLUP0      ; 76
        sta COLUP1      ; 3
        lda U0,y
        sta GRP0        ; 10
        lda U1,y
        sta GRP1        ; 17
        lda U2,y
        sta GRP0        ; 24
        ldx U4,y
        lda U5,y
        sta hold
        lda U3,y
        ldy hold        ; 42
        sta GRP1        ; 45, 48, 51 and 54: each byte as the beam reaches the gap before it
        stx GRP0
        sty GRP1
        sta GRP0        ; (the value does not matter, it only releases the last byte)

        ldy pair        ; 57
        dec pair        ; 62
        lda LPAPER,y
        sta COLUBK
        lda LINK,y
        sta COLUP0
        sta COLUP1
        lda L0,y
        sta GRP0
        lda L1,y
        sta GRP1
        lda L2,y
        sta GRP0
        ldx L4,y
        lda L5,y
        sta hold
        lda L3,y
        ldy hold
        sta GRP1
        stx GRP0
        sty GRP1
        sta GRP0        ; 54
Enter   ldy pair        ; 57
        bpl Upper       ; 60

        lda #0
        sta COLUBK
        sta GRP0
        sta GRP1
        sta GRP0
        rts

        STEP
        PICK
        COVER 1
        TURNS 1
        ACROSS
        DRAW
        STATIC
        SNOW
        DEAL
        MIX
; The playfield, a step at a time: curtains, then doors. A block is 4 pixels and there are six
; of them to each half of the picture.
Outer   ds 24, $FF
Inner   .byte $03,$03,$07,$07,$0F,$0F,$1F,$1F,$3F,$3F,$7F,$7F
        .byte $03,$03,$83,$83,$C3,$C3,$E3,$E3,$F3,$F3,$FB,$FB

        include "common.asm"

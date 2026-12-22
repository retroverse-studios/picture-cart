; Picture Cart: the program inside the cartridge. It shows one still picture,
; 48 pixels wide and 192 lines tall, with two colours of its own on every line.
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
; The tables, 96 bytes each and bottom pair first, are filled in by src/core/cart.js.
; Build: node tools/build-kernel.mjs

        processor 6502

VSYNC   = $00
VBLANK  = $01
WSYNC   = $02
NUSIZ0  = $04
NUSIZ1  = $05
COLUP0  = $06
COLUP1  = $07
COLUPF  = $08
COLUBK  = $09
CTRLPF  = $0A
PF0     = $0D
PF1     = $0E
PF2     = $0F
RESP0   = $10
RESP1   = $11
GRP0    = $1B
GRP1    = $1C
HMP0    = $20
HMP1    = $21
VDELP0  = $25
VDELP1  = $26
HMOVE   = $2A
INTIM   = $284
TIM64T  = $296

pair    = $80           ; which pair of lines is next, 95 at the top down to 0
hold    = $81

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

        SEG CODE
        ORG $F000
        ds $800, 0

Start
        sei
        cld
        ldx #$FF
        txs
        inx
        txa
.clear  sta $00,x       ; clear the TIA and RAM
        inx
        bne .clear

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
        lda #43
        sta TIM64T
        lda #PAIRS-1
        sta pair
.above  lda INTIM
        bne .above
        sta WSYNC
        sta VBLANK      ; A is 0: the beam on
        ldx #9          ; wait for the point in the line where the loop's sprite writes end
.wait   dex
        bne .wait
        nop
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
        sta WSYNC
        lda #2
        sta VBLANK
        lda #35
        sta TIM64T
.under  lda INTIM
        bne .under
        jmp Frame

        ORG $FFFA
        .word Start, Start, Start

; Picture Cart: the wide kind of picture, 96 pixels wide and 192 lines tall, with two
; colours of its own on every line. It flickers.
;
; The two player sprites, each drawn three times 32 pixels apart, with player 1 half way
; between the copies of player 0, make six columns of 8 pixels with gaps of 8 between them.
; One frame shows columns 0, 2, 4, 6, 8 and 10 of the picture. For the next frame the sprites
; stand 8 pixels to the right and show columns 1, 3, 5, 7, 9 and 11. Where a frame draws no
; dots, the line's background colour shows. A black playfield covers it to the left and right
; of the picture.
;
; Each sprite needs a new byte in the 24 pixels, 8 cycles, between one of its copies and the
; next. A line takes 69 or 71 of its 76 cycles, so every line can start from WSYNC.
;
; There are 14 tables of 192 bytes, top line first, filled in by src/core/pack-wide.js. Each
; sits at the end of a page of its own, so a line's number runs from 64 to 255: no read
; crosses a page and costs an extra cycle, and counting up past 255 ends the picture. The
; 64 bytes left at the start of each page hold the program.

        include "names.asm"
        include "move.asm"

        MAC FROM
        lda #TOP
        sta from
        ENDM
        MAC SKIP        ; A lines
        clc
        adc #TOP
        sta from
        ENDM

TOP     = 64            ; the number of the top line

PAPER   = $F040
INK     = $F140
C0      = $F240         ; the columns, from the left
C1      = $F340
C2      = $F440
C3      = $F540
C4      = $F640
C5      = $F740
C6      = $F840
C7      = $F940
C8      = $FA40
C9      = $FB40
C10     = $FC40
C11     = $FD40

; One frame's lines. The arguments are its six columns from the left, and how many NOPs, of
; 2 cycles each, to wait. The numbers are the cycle of the line at which each instruction ends.
;
; The first two bytes only have to be in place before the picture starts. The other four each
; have to land after one copy of their sprite and before the next. These are the limits, in
; cycles. They were worked out from the sprites' positions and from an emulator test that
; moved the sprites a pixel at a time until a dot went wrong.
;
;            even columns   odd columns
;   third      37 to 43       39 to 46
;   fourth     42 to 49       45 to 51
;   fifth      47 to 54       50 to 57
;   sixth      53 to 59       55 to 62
;
; and loading the fifth byte ahead of time keeps all four near the middle.
        MAC LINES
.line   lda PAPER-TOP,y ; 64 + wait, in the line before
        sta WSYNC       ; 67 + wait
        sta COLUBK      ; 3
        lda INK-TOP,y
        sta COLUP0      ; 10
        sta COLUP1      ; 13
        lda {1}-TOP,y
        sta GRP0        ; 20
        lda {2}-TOP,y
        sta GRP1        ; 27: the picture starts at 34
        ldx {5}-TOP,y   ; 31
        REPEAT {7}
        nop
        REPEND
        lda {3}-TOP,y
        sta GRP0        ; 38 + wait
        lda {4}-TOP,y
        sta GRP1        ; 45 + wait
        stx GRP0        ; 48 + wait
        lda {6}-TOP,y
        sta GRP1        ; 55 + wait
        iny
        bne .line       ; 60 + wait
        ENDM

        ORG $F000
Even    LINES C0,C2,C4,C6,C8,C10,1      ; writes at 40, 47, 50 and 57
        jmp Black

        ORG $F100
Odd     LINES C1,C3,C5,C7,C9,C11,2      ; writes at 42, 49, 52 and 59
        jmp Black

        ORG $F200
Picture
        sta WSYNC
        lda #0
        sta VBLANK      ; the beam on
        ldy from
        lda frame
        lsr
        bcs .odd
        jmp Even
.odd    jmp Odd

Black
        lda #0
        sta WSYNC
        sta COLUBK      ; 3: the picture is 192 lines, and this is the one after
        sta GRP0
        sta GRP1
        rts

        ORG $F300
Setup
        lda #0
        sta COLUPF
        sta COLUBK
        sta GRP0
        sta GRP1
        sta VDELP0      ; sprite bytes show as soon as they are written
        sta VDELP1
        sta PF2
        lda #6          ; three copies of each player, 32 pixels apart
        sta NUSIZ0
        sta NUSIZ1
        lda #1
        sta CTRLPF      ; mirror the playfield
        lda #$F0
        sta PF0
        sta PF1         ; black from the edges in to the picture
        jmp Place

        ORG $F400
; Player 0 to position 32 and player 1 to 48, or 8 further right in the odd frames.
Place
        lda frame
        and #1
        tay
        lda Fine0,y
        sta HMP0
        lda Fine1,y
        sta HMP1
        sta WSYNC
        ldx #5          ; 2
.across dex             ; 5 times round, 26
        bne .across
        lda frame       ; 29: only to pass 3 cycles
        sta RESP0       ; 32: position 33
        nop
        sta RESP1       ; 37: position 48
        sta WSYNC
        sta HMOVE
        rts
Fine0   .byte $10, $90  ; 1 to the left, or 7 to the right
Fine1   .byte $00, $80  ; none, or 8 to the right
        TURNS 2

        ORG $F500
        STEP
        ORG $F600
        PICK
        ORG $F700
        COVER 1
        ORG $F800
        DRAW
        ORG $F900
; The playfield, a step at a time: curtains, then doors. A block is 4 pixels and there are
; twelve of them to each half of the picture.
Outer   .byte $F0,$F8,$FC,$FE,$FF,$FF,$FF,$FF,$FF,$FF,$FF,$FF
        .byte $F0,$F0,$F0,$F0,$F0,$F0,$F0,$F0,$F0,$F1,$F3,$F7
Inner   .byte $00,$00,$00,$00,$00,$01,$03,$07,$0F,$1F,$3F,$7F
        .byte $00,$80,$C0,$E0,$F0,$F8,$FC,$FE,$FF,$FF,$FF,$FF

        ORG $FA00
        ACROSS
        SNOW
        ORG $FB00
        DEAL
        ORG $FC00
        MIX
        ORG $FD00
        STATIC

        include "common.asm"

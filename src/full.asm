; Picture Cart: the full-screen kind of picture. 40 blocks wide and 192 lines tall, edge to
; edge, with two colours of its own on every line. It does not flicker.
;
; The playfield makes the 40 blocks. The console repeats its left half on the right, so each
; of the three registers is written twice a line: once before the beam reaches it on the left,
; and again after that, before it comes round on the right.
;
; The tables, 192 bytes each and bottom line first, are filled in by src/core/pack.js.

        include "names.asm"
        include "move.asm"

        MAC FROM
        lda #191
        sta from
        ENDM
        MAC SKIP        ; A lines
        eor #$FF
        sec
        adc #191
        sta from
        ENDM

PAPER   = $F000
INK     = $F100
B0      = $F200         ; PF0, PF1 and PF2 for the left half
B1      = $F300
B2      = $F400
B3      = $F500         ; and for the right
B4      = $F600
B5      = $F700

        ORG $F000
        ds $800, 1      ; 1 is never a colour. If a bank's first 128 bytes matched the next
                        ; 128, as a plain dark picture's could, emulators would think the
                        ; cartridge had extra RAM there

Setup
        lda #0
        sta GRP0
        sta GRP1
        sta GRP0
        sta PF0
        sta PF1
        sta PF2
        sta COLUBK
        sta CTRLPF      ; repeat the left half, not mirror it
        rts

        align 256
Picture
        sta WSYNC
        lda #0
        sta VBLANK
        ldy from
        ldx INK,y
        lda PAPER,y
.line   sta WSYNC
        sta COLUBK      ; 3
        stx COLUPF      ; 6
        lda B0,y
        sta PF0         ; 13
        lda B1,y
        sta PF1         ; 20
        lda B2,y
        sta PF2         ; 27
        lda B3,y
        sta PF0         ; 34: the left PF0 has gone by at 28
        lda B4,y
        sta PF1         ; 41: PF1 at 39
        nop
        lda B5,y
        sta PF2         ; 50: PF2 at 49, and it comes round at 65
        dey
        ldx INK,y       ; ready for the next line. After the last one these are not used
        lda PAPER,y
        cpy #$FF
        bne .line       ; 65
        lda #0
        sta WSYNC
        sta COLUBK
        sta PF0
        sta PF1
        sta PF2
        rts

        STEP
        PICK
        COVER 0         ; curtains become a slide here, and doors a blind
        TURNS 1
        ACROSS
        DRAW
        STATIC
        SNOW
        DEAL
        MIX
        IFCONST TUNE
        include "tune.asm"
        ENDIF

        include "common.asm"

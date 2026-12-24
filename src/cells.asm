; Picture Cart: colour cells. 96 pixels by 192 lines like wide.asm, but with four colours of dots on
; every two lines, on black. It flickers as wide.asm does, and takes the same 4K.
;
; Each sprite has a colour of its own, and the other frame has two more. The three copies of a sprite share its
; colour. So columns 0, 4 and 8 of the twelve have one, then 1, 5 and 9, then 2, 6 and 10, then 3, 7 and 11.
; The idea is from Film to Atari, and before that from MovieCart, by Lodef Mode.
;
; The tables are where wide.asm has them. The two of colours hold other things here, for lines 0 and 1 of each two:
;   PAPER   the colour of columns 0, 4, 8, then of columns 1, 5, 9
;   INK     the colour of columns 2, 6, 10, then of columns 3, 7, 11
; The console takes no notice of bit 0 of a colour. In PAPER it says what is behind the dots: 0 for
; black, or 1 for the mount, which is how a frame goes above and below the picture. Both lines have it.

CELLS   = 1             ; tells move.asm there is never a second bank to take turns with

        include "names.asm"
        include "move.asm"

        MAC FROM
        lda #TOP
        sta from
        ENDM
        MAC SKIP        ; A lines, always an even number
        clc
        adc #TOP
        sta from
        ENDM

TOP     = 64
hold    = $90
back    = $91           ; black, and the mount's colour (2 bytes)

PAPER   = $F040
INK     = $F140
C0      = $F240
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

; Two lines, in two pieces, as a gap is too small for both. The arguments are a frame's six columns, 0 for the even ones
; or 1 for the odd, and for UPPER the NOPs that bring it to the start of a line. The numbers are the cycle
; each instruction ends at, and one more NOP of 2 in the odd frames. The limits are in wide.asm.
;
; There is no time to wait for the TV between a lower line and the next upper one, so those 76 cycles are counted.
        MAC UPPER
        REPEAT {8}
        nop
        REPEND
        lda PAPER-TOP+{7},y     ; 4
        sta COLUP0      ; 7
        lda INK-TOP+{7},y
        sta COLUP1      ; 14
        lda {1}-TOP,y
        sta GRP0        ; 21
        lda {2}-TOP,y
        sta GRP1        ; 28
        ldx {5}-TOP,y   ; 32
        REPEAT {7}
        nop
        REPEND
        lda {3}-TOP,y
        sta GRP0        ; 39
        lda {4}-TOP,y
        sta GRP1        ; 46
        stx GRP0        ; 49
        lda {6}-TOP,y
        sta GRP1        ; 56
        ENDM

        MAC LOWER
        sta WSYNC
        lda PAPER-TOP+2,y       ; 4: what is behind the next two lines. After the last two this is some other byte, a cycle late, and does no harm
        and #1
        tax
        lda back,x
        sta hold        ; 15
        lda {1}-TOP+1,y
        sta GRP0        ; 22
        lda {2}-TOP+1,y
        sta GRP1        ; 29
        ldx {5}-TOP+1,y ; 33
        REPEAT {7}
        nop
        REPEND
        lda {3}-TOP+1,y
        sta GRP0        ; 40
        lda {4}-TOP+1,y
        sta GRP1        ; 47
        stx GRP0        ; 50
        lda {6}-TOP+1,y
        sta GRP1        ; 57
        lda hold
        iny
        iny             ; 64
        sta COLUBK      ; 67: the beam is past the picture
        beq .done       ; 69
        jmp {8}         ; 72
.done   lda #0          ; 72 to 75
        sta COLUBK      ; in the blank at the left of the line after the picture
        sta GRP0
        sta GRP1
        rts
        ENDM

        ORG $F000
Even    UPPER C0,C2,C4,C6,C8,C10,0,2
        jmp Even2

        ORG $F100
Even2   LOWER C0,C2,C4,C6,C8,C10,0,Even

        ORG $F200
Odd     nop
OddNow  UPPER C1,C3,C5,C7,C9,C11,1,0
        jmp Odd2

        ORG $F300
Odd2    LOWER C1,C3,C5,C7,C9,C11,1,Odd

        ORG $F400
; The first line is reached by counting too, with what is behind it already set.
Picture
        sta WSYNC
        lda #0
        sta VBLANK      ; 5: the beam on
        lda frame
        lsr             ; 10
        ldy from
        lda PAPER-TOP,y ; 17
        and #1
        tax
        lda back,x      ; 25
        ldx #7
.wait   dex
        bne .wait       ; 61
        bit frame       ; 64: only passes the time
        sta COLUBK      ; 67
        bcs .odd        ; 69, or 70
        jmp Even        ; 72
.odd    bit frame
        jmp OddNow      ; 76
        ACROSS

        ORG $F500
Setup
        lda Mount
        sta back+1
        lda #0
        sta back
        sta COLUPF
        sta COLUBK
        sta GRP0
        sta GRP1
        sta VDELP0
        sta VDELP1
        sta PF2
        lda #6          ; three copies of each player, 32 pixels apart
        sta NUSIZ0
        sta NUSIZ1
        lda #1
        sta CTRLPF
        lda #$F0
        sta PF0
        sta PF1
        jmp Place

        ORG $F600
; As in wide.asm
Place
        lda frame
        and #1
        tay
        lda Fine0,y
        sta HMP0
        lda Fine1,y
        sta HMP1
        sta WSYNC
        ldx #5
.across dex
        bne .across
        lda frame
        sta RESP0
        nop
        sta RESP1
        sta WSYNC
        sta HMOVE
        rts
Fine0   .byte $10, $90
Fine1   .byte $00, $80
Outer   .byte $F0,$F8,$FC,$FE,$FF,$FF,$FF,$FF,$FF,$FF,$FF,$FF
        .byte $F0,$F0,$F0,$F0,$F0,$F0,$F0,$F0,$F0,$F1,$F3,$F7

        ORG $F700
        STEP
        ORG $F800
        PICK
        ORG $F900
        COVER 1
        ORG $FA00
        DRAW
Inner   .byte $00,$00,$00,$00,$00,$01,$03,$07,$0F,$1F,$3F,$7F
        .byte $00,$80,$C0,$E0,$F0,$F8,$FC,$FE,$FF,$FF,$FF,$FF
        ORG $FB00
        DEAL
        SNOW
        ORG $FC00
        MIX
        ORG $FD00
        STATIC

        include "common.asm"

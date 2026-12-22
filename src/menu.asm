; Picture Cart: the options screen, a bank of its own. Eight lines of words, each up to 12
; letters, made of the two sprites side by side as in steady.asm.
;
; The words are drawn by src/core/menu.js. There are six tables, one for each 8 pixels across.
; A word is five bytes in each, for its five rows, and is known by where it begins.

MENU    = 1             ; tells move.asm that this bank has a Step of its own

        include "names.asm"
        include "move.asm"

        MAC FROM
        ENDM

hold    = $92
which   = $93           ; the line of words being drawn
rows    = $94
place   = $95
words   = $96           ; where each of the 8 begins
shades  = $9E           ; and its colour

FINE0   = $40
FINE1   = $50

W0      = $F000
W1      = $F100
W2      = $F200
W3      = $F300
W4      = $F400
W5      = $F500

        ORG $F000
        ds $600, 1

Setup
        lda #0
        sta COLUPF
        sta COLUBK
        sta GRP0
        sta GRP1
        sta GRP0
        lda #3
        sta NUSIZ0
        sta NUSIZ1
        sta VDELP0
        sta VDELP1
        lda #1
        sta CTRLPF
        lda #$FF
        sta PF0
        sta PF1
        lda #$03
        sta PF2
        ldx #7          ; the words and colours for this frame
.m_word   lda Fixed,x
        sta words,x
        lda Dim
        sta shades,x
        dex
        bpl .m_word
        lda Head
        sta shades
        lda Hint
        sta shades+7
        ldx order
        lda Orders,x
        sta words+2
        ldx style
        lda Styles,x
        sta words+4
        ldx tick
        lda Ticks,x
        sta words+6
        lda row         ; the pair of lines the joystick is on
        asl
        tax
        lda Lit
        sta shades+1,x
        sta shades+2,x

        sta WSYNC
        ldx #7
.m_across dex
        bne .m_across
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

; One line of dots. Y is the place in the tables
        MAC DOTS
        sta WSYNC
        ldy place       ; 3
        lda W0,y
        sta GRP0
        lda W1,y
        sta GRP1
        lda W2,y
        sta GRP0        ; 24
        ldx W4,y
        lda W5,y
        sta hold
        lda W3,y
        ldy hold        ; 42
        sta GRP1        ; 45, 48, 51 and 54, as in steady.asm
        stx GRP0
        sty GRP1
        sta GRP0
        ENDM

        align 256
Picture
        sta WSYNC
        lda #0
        sta VBLANK
        sta which
.m_next   ldx which
        lda Gaps,x
        tay
        lda shades,x
        sta COLUP0
        sta COLUP1
        lda words,x
        sta place
        lda #5
        sta rows
.m_gap    sta WSYNC
        dey
        bne .m_gap
.m_row    DOTS
        DOTS
        DOTS
        inc place       ; 59
        dec rows        ; 64
        bne .m_row        ; 67
        lda #0
        sta WSYNC       ; the first line of the next gap
        sta GRP0
        sta GRP1
        sta GRP0
        inc which
        lda which
        cmp #8
        beq .m_end
        jmp .m_next
.m_end  ldy Rest
.m_rest   sta WSYNC
        dey
        bne .m_rest
        rts

; This bank's Step reads the joystick before doing what the others do.
Step
        lda title
        cmp options
        bne .m_go
        lda hit
        and #$24        ; down, or SELECT
        beq .m_up
        ldx row
        inx
        cpx #3
        bcc .m_to
        ldx #0
.m_to     stx row
.m_up     lda hit
        and #$10
        beq .m_side
        ldx row
        dex
        bpl .m_at
        ldx #2
.m_at     stx row
.m_side   ldx row
        lda hit
        bpl .m_left
        inc order,x
        lda order,x
        cmp Limits,x
        bcc .m_left
        lda #0
        sta order,x
.m_left   lda hit
        asl
        bpl .m_time
        dec order,x
        bpl .m_time
        ldy Limits,x
        dey
        sty order,x
.m_time   lda tick
        asl
        tax
        lda Times,x
        sta time
        lda Times+1,x
        sta time+1
.m_go     jmp Steps
Limits  .byte 2, 8, 6
Gaps    .byte 7, 9, 3, 9, 3, 9, 3, 12         ; black lines above each line of words
Rest    .byte 10

; Written in by the page: where each word begins, the colours, and the times in frames
Fixed   ds 8, 0
Orders  ds 2, 0
Styles  ds 8, 0
Ticks   ds 6, 0
Dim     .byte 0
Lit     .byte 0
Head    .byte 0
Hint    .byte 0
Times   ds 12, 0

Steps
        STEP
        PICK
        COVER 2
        DRAW
        STATIC
        SNOW
        DEAL
        MIX
Outer   ds 24, $FF
Inner   .byte $03,$03,$07,$07,$0F,$0F,$1F,$1F,$3F,$3F,$7F,$7F
        .byte $03,$03,$83,$83,$C3,$C3,$E3,$E3,$F3,$F3,$FB,$FB

        include "common.asm"

; Picture Cart: what happens between one picture and the next. Each kind of picture puts these
; pieces where it has room, so they are at different addresses in different banks.
;
; `shade` says how far the picture is covered: 0 for not at all, SHUT for all of it, and black from
; there to SHUT+HOLD. While the bank showing is not the bank wanted, the shade grows. When it can
; grow no more the banks change, and it shrinks again. So a press part way through needs no
; special care: the shade turns round from wherever it is.
;
; `way` is how the picture is covered. 0: not at all, a straight cut. 1: only the black.
; 2: curtains, from the sides to the middle. 3: doors, from the middle to the sides. 4: the
; picture slides up and away, and the next slides down. 5: a blind comes down over it.
; 6: static, like a TV between channels. `style` is the one chosen, or 7 for a different one
; each time, from 2 to 5.

SHUT    = 24
HOLD    = 8
CLOSED  = SHUT+HOLD

        MAC STEP
        IFCONST TUNE
Steps
        ELSE
        IFNCONST MENU
Step
        ENDIF
        ENDIF
        lda seed        ; a new random number every frame
        lsr
        bcc .even
        eor #$B8
.even   sta seed
        ldx wanted
        cpx shown
        beq .open
        lda shade
        bne .more
        jsr Pick
.more   lda way
        beq .change
        lda shade
        cmp #CLOSED
        bcs .change
        inc shade
        rts
.change stx shown
        jsr Pick        ; the next picture may be uncovered in another way
        jmp Switch      ; which returns to the shared part, in the new bank
.open   lda shade
        beq .done
        dec shade
        jmp Brief
.done   rts
        ENDM

        MAC PICK
Pick
        lda style
        cmp #7
        bne .set
        lda seed
        and #3
        adc #1          ; and 1 for the carry: 2 to 5
.set    sta way
        tay
        bne .black
        sty shade
.black  dey
        beq .short
        cpy #5
        bne .done
.short  lda shade       ; only black, or static: go straight to it
        cmp #SHUT
        bcs .done
        lda #SHUT
        sta shade
.done   rts
Brief   ldy way         ; and straight back from it
        dey
        beq .quick
        cpy #5
        bne .stay
.quick  lda shade
        cmp #SHUT
        bcs .stay
        lda #0
        sta shade
.stay   rts
        ENDM

; A picture in four tones is in two banks, which take turns. The page writes in both numbers in both
; banks, and in the bank of any other picture its own number twice. Both have the same program, so it
; can change over here. {1}: 1 for a turn each frame, or 2 for one every two frames.
        MAC TURNS
Turns   ldx Twin
        lda frame
        and #{1}
        beq .go
        ldx Twin+1
.go     jmp Switch
Twin    .byte 0, 0
        ENDM

; Called after Setup. {1}: 1 if the picture is made of sprites, which the playfield can cover.
        MAC COVER
Cover
        IF {1} < 2
        IFNCONST CELLS
        jsr Turns
        ENDIF
        ENDIF
        ldy #0
        sty before      ; black lines above the picture and below it
        sty after
        sty dark
        FROM
        lda shade
        beq .done
        cmp #SHUT
        bcs .dark
        ldx way
        IF {1}
        cpx #4
        IF {1} == 1
        bcs .far
        ELSE
        bcc .near       ; the options are not a picture, and cannot slide: curtains there too
        dex
        dex
.near
        ENDIF
        lsr             ; a step every two frames
        cpx #3
        bcc .side
        adc #11         ; and 1 for the carry: the second half of the tables
.side   tay
        lda Outer,y
        sta PF1
        lda Inner,y
        sta PF2
        lda #5          ; mirrored, and in front of the sprites
        sta CTRLPF
        rts
.far
        ENDIF
        IF {1} < 2
        jmp Across
        ENDIF
.dark   sta dark
.done   rts
        ENDM

; A: the shade, X: the way, Y: 0
        MAC ACROSS
Across
        asl
        asl
        asl             ; 8 lines a frame
        sta after
        SKIP            ; begin that many lines into the picture
        txa
        lsr
        bcc .done
        lda after       ; the blind: the picture stays where it is
        sta before
        sty after
.done   rts
        ENDM

; Called at the end of the wait at the top, with the beam still off.
        MAC DRAW
Draw
        lda dark
        bne .dark
        ldx before
        beq .now
.wait   sta WSYNC
        dex
        bne .wait
.now    jmp Picture
.dark   lda way
        cmp #6
        bne .plain
        jmp Static
.plain  ldx #194        ; as long as a picture
.black  sta WSYNC
        dex
        bne .black
        rts
        ENDM

; Random grey dots in place of the picture. The dots are the bytes of this program, from a
; different place every four frames. Dim, and not too fast, to be easy on the eyes.
; The addresses stay clear of the ones that change banks.
        MAC STATIC
Static
        sta WSYNC
        lda #0
        sta VBLANK
        sta COLUBK
        sta CTRLPF
        lda frame
        and #$FC
        tay
        lda Start,y
        eor frame
        and #$FC
        tay
        lda #4
        sta COLUPF
        ldx #192
.line   sta WSYNC
        lda $FE00,y
        sta PF0
        lda $FE25,y
        sta PF1
        lda $FE4F,y
        sta PF2         ; 21, or a little later
        jmp Snow
Snowed  dex
        bne .line
        stx PF0         ; the sides are black in the line after the picture
        stx PF1
        stx PF2
        rts
        ENDM
        MAC SNOW
Snow    lda $FE71,y     ; and the right half
        sta PF0
        lda $FE9B,y
        sta PF1
        nop
        lda $FEC3,y
        sta PF2
        iny
        jmp Snowed
        ENDM

; Puts the pictures in order, or shuffles them. Deal is for a new start. Again is for when all
; have been seen, and does not begin with the one that has just been showing. Both leave 0 in X.
        MAC DEAL
Again   ldx picture
        lda deck,x
        .byte $2C       ; skip the next instruction
Deal    lda #$FF
        sta last
        ldx #15
.fill   txa
        sta deck,x
        dex
        bpl .fill
        lda order
        beq .done
        jsr Mix
        lda deck
        cmp last
        bne .done
        ldy deck+1
        sta deck+1
        sty deck
.done   ldx #0
        rts
        ENDM
; Each place from the last down changes with one at or before it.
        MAC MIX
Mix     ldx count
        dex
        beq .done
.next   lda seed
        lsr
        bcc .even
        eor #$B8
.even   sta seed
        stx spot
        eor frame       ; the seed alone comes round again every 255 frames
        and #15
.less   cmp spot
        beq .take
        bcc .take
        clc             ; take away one more than it
        sbc spot
        jmp .less
.take   tay
        lda deck,x
        pha
        lda deck,y
        sta deck,x
        pla
        sta deck,y
        dex
        bne .next
.done   rts
        ENDM

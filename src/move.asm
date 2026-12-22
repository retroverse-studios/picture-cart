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
; Style is the one the page asked for, or 6 for a different one each time.

SHUT    = 24
HOLD    = 8
CLOSED  = SHUT+HOLD

        MAC STEP
Step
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
        lda Style
        cmp #6
        bne .set
        lda seed
        and #3
        adc #1          ; and 1 for the carry: 2 to 5
.set    sta way
        tay
        bne .black
        sty shade
.black  dey
        bne .done
        lda shade       ; only black: go straight to it
        cmp #SHUT
        bcs .done
        lda #SHUT
        sta shade
.done   rts
Brief   ldy way         ; and straight back from it
        dey
        bne .stay
        lda shade
        cmp #SHUT
        bcs .stay
        sty shade
.stay   rts
        ENDM

; Called after Setup. {1}: 1 if the picture is made of sprites, which the playfield can cover.
        MAC COVER
Cover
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
        bcs .far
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
        jmp Across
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
.dark   ldx #194        ; as long as a picture
.black  sta WSYNC
        dex
        bne .black
        rts
        ENDM

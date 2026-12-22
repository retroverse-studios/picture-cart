; Picture Cart: shows one picture inside another game, until the button or RESET is pressed.
; tools/build-kernel.mjs takes this apart and src/core/kit.js puts it together with a picture.
; It keeps the TV in step itself, 262 lines a frame, or 312 for PAL, and uses no RAM but the three bytes.
;
; BASIC lines are for batari Basic, whose timer runs from above 128 down to 127, and which goes
; on with its own work at the bottom of the screen. ASM lines are for assembly: the routine
; comes back when the bottom of the screen is over, ready for the next VSYNC.
; TOP and BOTTOM lines are for a picture with black above or below it, whose black lines are
; counted here and not stored.

Show
        lda #0
        sta seen
Above   lda INTIM       ;BASIC finish the frame the game was in
        bmi Above       ;BASIC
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
        lda #TOPWAIT
        sta TIM64T
        jsr Setup
Top     lda INTIM
        bne Top
        sta WSYNC       ;TOP
        sta VBLANK      ;TOP the beam on (A is 0), and black until the picture starts
        ldx #ABOVE      ;TOP
Lead    sta WSYNC       ;TOP
        dex             ;TOP
        bne Lead        ;TOP
        jsr Picture
        ldx #BELOW      ;BOTTOM
Tail    sta WSYNC       ;BOTTOM
        dex             ;BOTTOM
        bne Tail        ;BOTTOM
        sta WSYNC
        lda #2
        sta VBLANK
        lda #127+ENDWAIT ;BASIC
        lda #ENDWAIT    ;ASM
        sta TIM64T
        lda SWCHB       ; RESET
        lsr
        bcc Down
        lda INPT4       ; the button
        bpl Down
        sta seen        ; not pressed: from now on a press counts
Under   lda INTIM
        bmi Under       ;BASIC
        bne Under       ;ASM
        jmp Frame
Down    lda seen
        beq Under       ; still down from before the picture

        ldx #0          ; leave the TIA as a game expects to find it
        stx NUSIZ0
        stx NUSIZ1
        stx VDELP0
        stx VDELP1
        stx GRP0
        stx GRP1
        stx PF0
        stx PF1
        stx PF2
        stx COLUPF
        stx HMCLR
        inx
        stx CTRLPF
Last    lda INTIM       ;ASM
        bne Last        ;ASM
        rts

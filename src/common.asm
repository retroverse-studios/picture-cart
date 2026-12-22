; Picture Cart: the part of the program that is the same in every 4K bank.
;
; Each bank holds one picture and the display program for its kind (steady.asm, wide.asm or
; full.asm, which include this file last and names.asm first). This part sits at the same addresses in all of them, so
; the program can switch banks in the middle of it and carry on in the next bank.
;
; It keeps the TV in step, reads the joystick and decides which picture is showing:
; left and right change it, the button holds it or lets it go, and a timer moves it on.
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
        ldx #$FF
        txs
        inx
        txa
.clear  sta $00,x       ; clear the TIA and RAM
        inx
        bne .clear
        dec stick       ; nothing pressed
        jsr Show        ; the first picture, whichever bank the console started in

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
        inc frame
        jsr Choose
        jsr Setup
.above  lda INTIM
        bne .above
        jsr Picture
        sta WSYNC       ; the kinds come back at different points in the line. Start level
        lda #2
        sta VBLANK
        lda #34
        sta TIM64T
.under  lda INTIM
        bne .under
        jmp Frame

; Which picture next? Falls into Show when it changes.
Choose
        lda SWCHA
        and #$F0
        ldx INPT4       ; bit 7 off: the button is down
        bpl .down
        ora #$01
.down   tax
        eor stick       ; what changed,
        and stick       ; and was up before: what has just been pressed
        stx stick
        lsr             ; the button?
        bcc .move
        pha
        lda held
        eor #1
        sta held
        pla
.move   asl
        bmi .on         ; bit 7: right
        asl
        bmi .back       ; bit 6: left
        lda Time
        ora Time+1
        beq .stay       ; no timer
        lda held
        bne .stay
        lda left
        bne .low
        dec left+1
.low    dec left
        lda left
        ora left+1
        bne .stay
.on     ldx bank
        inx
        cpx Count
        bcc .to
        ldx #0
        beq .to
.back   ldx bank
        dex
        bpl .to
        ldx Count
        dex
.to     stx bank
Show
        lda Time
        sta left
        lda Time+1
        sta left+1
        ldx bank
Switch  lda $FFF8,x     ; the page writes in the address for the size of cartridge
.stay   rts

; Written in by the page
Count   .byte 1         ; how many pictures
Time    .word 0         ; how many frames each one stays; 0 for no timer
Sign    ds 3, 0         ; marks a 64K cartridge as one. Never run

        ORG $FFFA
        .word Start, Start, Start

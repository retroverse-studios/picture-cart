; Picture Cart, with music: a photo stays on the screen while a recording plays.
;
; A recording is a level from 0 to 15 written to the volume every two TV lines, 131 in a frame of
; 262 lines, about 7,850 a second. Film to Atari plays its films' sound that way, and the picture
; here is drawn as its sharp ones are: 96 pixels wide, half the columns in each TV frame, and two
; lines sharing two colours.
;
; There a picture and its sound share a slice of the cartridge, so a still picture would have to
; be stored again for every few frames of sound. Here the sound for the lines of the picture is
; copied into RAM while the beam is off, and played from there. Then the slice with the picture
; can be switched in to draw it, and one copy of each picture is enough. A picture in four tones is two
; slices that take turns, as in move.asm.
;
; The last 2K is this program. The other 2K slices are pictures first, then sound. A level is half
; a byte. The volume register takes no notice of the other half, so one half can be played as it
; is loaded while the other is put away for later.

        processor 6502

VSYNC   = $40           ; the TV registers at their second address, because cartridges of this
VBLANK  = $41           ; kind change slice on a write to $3F, and some on any below $40
WSYNC   = $42
NUSIZ0  = $44
NUSIZ1  = $45
COLUP0  = $46
COLUP1  = $47
COLUPF  = $48
COLUBK  = $49
CTRLPF  = $4A
PF0     = $4D
PF1     = $4E
RESP0   = $50
RESP1   = $51
AUDV0   = $59
GRP0    = $5B
GRP1    = $5C
HMP0    = $60
HMP1    = $61
HMOVE   = $6A
RAMBANK = $3E
SLICE   = $3F
INPT4   = $3C
SWCHA   = $280
SWCHB   = $282

ROWS    = 78            ; pairs of lines in a picture
BEATS   = 53            ; samples in the 106 lines without one
LOT     = 66            ; bytes of sound for a frame: 53 with a sample for now and one for
                        ; the picture, and 13 with two for the picture
LOTS    = 31            ; in a slice

buf     = $80           ; samples for the picture, played from the end (79 bytes, one not used)
sound   = $D0           ; where this frame's sound is (2 bytes), and in which slice
bank    = $D2
next    = $D3           ; the same for the next frame
nbank   = $D5
lots    = $D6           ; lots left in the slice
togo    = $D7           ; lots left in the recording (2 bytes)
keep    = $D9
frame   = $DA
picture = $DB
left    = $DC           ; frames until the next picture (2 bytes)
stick   = $DE
hit     = $DF
held    = $E0
show    = $E1           ; the slice of the picture for this frame

T       = $F000         ; 26 tables of 78 bytes, bottom row first
PAPER   = T
INK     = T+ROWS
U       = T+ROWS*2      ; the first line of each two: 12 columns
L       = T+ROWS*14     ; the second

; A sample, at the start of a line. Leaves off at cycle 23
        MAC BEAT
        sta WSYNC
        lda (sound),y   ; 5
        sta AUDV0       ; 8
        lsr
        lsr
        lsr
        lsr
        sta.w buf,y     ; 21
        dey             ; 23
        ENDM
        MAC IDLE        ; {1} beats with nothing else to do
        ldx #{1}
.beat   BEAT
        sta WSYNC
        dex
        bne .beat
        ENDM

; Two lines of picture. {1}: 0 for the even columns, 1 for the odd. {2}: how many NOPs
        MAC LINES
.row    sta WSYNC
        sta COLUBK      ; 3
        lda INK,y
        sta COLUP0      ; 10
        sta COLUP1      ; 13
        lda U+ROWS*{1},y
        sta GRP0        ; 20
        lda U+ROWS*[{1}+2],y
        sta GRP1        ; 27
        ldx U+ROWS*[{1}+8],y ; 31
        REPEAT {2}
        nop
        REPEND
        lda U+ROWS*[{1}+4],y
        sta GRP0        ; 38
        lda U+ROWS*[{1}+6],y
        sta GRP1        ; 45
        stx GRP0        ; 48
        lda U+ROWS*[{1}+10],y
        sta GRP1        ; 55
        sta WSYNC
        lda.w buf,y     ; 4
        sta AUDV0       ; 7
        nop
        lda L+ROWS*{1},y
        sta GRP0        ; 16
        lda L+ROWS*[{1}+2],y
        sta GRP1        ; 23
        ldx L+ROWS*[{1}+8],y ; 27
        nop
        nop             ; 31
        REPEAT {2}
        nop
        REPEND
        lda L+ROWS*[{1}+4],y
        sta GRP0        ; 38
        lda L+ROWS*[{1}+6],y
        sta GRP1        ; 45
        stx GRP0        ; 48
        lda L+ROWS*[{1}+10],y
        sta GRP1        ; 55
        lda PAPER-1,y   ; 59: for the next row
        dey             ; 61
        bpl .row        ; 64
        ENDM

        SEG CODE
        ORG $F800
Start
        sei
        cld
        ldx #$FF
        txs
        lda #0
        ldx #$40
.clear  sta $00,x
        inx
        bne .clear
        dec stick       ; nothing pressed
        sta RAMBANK     ; 85 3E A9 00: how emulators know a 3E cartridge
        lda #0
        sta SLICE
        ldx #5
.sound  lda Begin,x     ; sound, bank and next are set from the start of the recording
        sta sound,x
        dex
        bpl .sound
        ldx #LOTS
        stx lots
        lda Length
        sta togo
        lda Length+1
        sta togo+1
        jsr Rest
        lda #6          ; three copies of each sprite, 32 pixels apart
        sta NUSIZ0
        sta NUSIZ1
        lda #1
        sta CTRLPF      ; the playfield, mirrored, is the sides
        lda #$F0
        sta PF0
        sta PF1

Black   lda #0
        sta WSYNC
        sta COLUBK      ; 3
        sta COLUPF
        sta GRP0
        sta GRP1
        lda #2
        sta VBLANK      ; 17
        lda bank
        sta SLICE       ; 23
        ldy #BEATS-1

; The 106 lines with no picture: 48 under it, 3 of sync and 55 above the next.
        ldx #12
.two    BEAT            ; two samples for the picture
        sty keep
        ldy Twos,x      ; 30
        lda (sound),y
        sta buf+BEATS,x ; 40
        lsr
        lsr
        lsr
        lsr
        sta buf+BEATS+13,x
        ldy keep        ; 55
        sta WSYNC
        dex
        bpl .two

        BEAT            ; which sound comes next. X: 0 the next lot, 1 the next slice, 2 the beginning
        ldx #0
        lda togo
        bne .low
        dec togo+1
.low    dec togo
        lda togo
        ora togo+1
        bne .more
        ldx #2
        bne .which
.more   dec lots
        bne .which
        inx
.which  sta WSYNC
        cpx #1
        beq .slice
        bcs .again
        lda sound
        adc #LOT        ; carry is clear
        sta next
        lda sound+1
        adc #0
        sta next+1
        jmp .known
.again  lda Length
        sta togo
        lda Length+1
        sta togo+1
        lda Begin+2
        sta nbank
        jmp .first
.slice  inc nbank
.first  lda #<T
        sta next
        lda #>T
        sta next+1
        lda #LOTS
        sta lots
.known
        BEAT            ; the joystick: what has just been pressed
        lda INPT4
        asl
        lda SWCHB
        and #3          ; RESET and SELECT
        rol
        sta hit
        lda SWCHA
        and #$F0
        ora hit
        tax
        eor stick
        and stick
        sta hit
        stx stick
        sta WSYNC

        BEAT            ; RESET goes to the first picture: the one after number -1
        lda hit
        and #2
        beq .other
        ldx #$FF
        stx picture
        stx hit
.other  sta WSYNC

        BEAT            ; and what it does. X: 0 nothing, 1 the picture after, 2 before, 3 count down
        ldx #1
        lda hit
        bmi .do
        inx
        asl
        bmi .do
        lda hit
        lsr
        bcc .timer
        lda held        ; the button
        eor #1
        sta held
.timer  ldx #0
        lda held
        bne .do
        lda left
        ora left+1
        beq .do         ; no timer
        ldx #3
.do     sta WSYNC
        dex
        bmi .stay
        beq .on
        dex
        beq .back
        lda left
        bne .dec
        dec left+1
.dec    dec left
        lda left
        ora left+1
        bne .stay
.on     ldx picture
        inx
        cpx Count
        bcc .to
        ldx #0
        beq .to
.back   ldx picture
        dex
        bpl .to
        ldx Count
        dex
.to     stx picture
        lda Time
        sta left
        lda Time+1
        sta left+1
.stay
        IDLE 6
        BEAT
        sta WSYNC       ; the sync starts and ends at cycle 28, so it is three lines exactly
        ldx #4
.wait   dex
        bne .wait       ; 21
        nop
        lda #2
        sta VSYNC       ; 28
        BEAT
        sta WSYNC
        BEAT
        lda #0
        sta VSYNC       ; 28
        sta WSYNC

        BEAT            ; player 0 to position 32 and player 1 to 48, or 8 further right in odd frames
        inc frame
        lda frame
        and #1
        tax
        lda Fine0,x
        sta HMP0
        lda Fine1,x
        sta HMP1
        sta WSYNC
        BEAT
        sta WSYNC       ; on a line without a sample, because loading one can take a cycle more
        ldx #5
.across dex
        bne .across     ; 26
        lda frame       ; 29
        sta RESP0       ; 32
        nop
        sta RESP1       ; 37
        BEAT
        sta WSYNC
        sta HMOVE
        IDLE 14
        lda #0
        sta VBLANK      ; the beam on, 18 lines before the picture
        IDLE 8

        BEAT            ; which slice the picture is in, and the colour at its sides
        ldx picture
        lda frame
        and #2
        bne .second
        lda Slices,x
        jmp .show
.second lda Twins,x
.show   sta show        ; 43
        lda Mounts,x
        tax
        sta WSYNC
        stx COLUPF      ; the lines just above it are that colour too
        stx COLUBK

        BEAT            ; the last line before the picture
        lda show
        sta SLICE       ; 29
        lda next
        sta sound
        lda next+1
        sta sound+1
        lda nbank
        sta bank        ; 47
        ldy #ROWS-1
        lda frame
        lsr             ; 54
        lda PAPER+ROWS-1
        bcs .odd
        jmp Even        ; 63
.odd    jmp Odd

Rest    lda Time
        sta left
        lda Time+1
        sta left+1
        rts
Fine0   .byte $10, $90  ; 1 to the left, or 7 to the right
Fine1   .byte $00, $80  ; none, or 8 to the right
Twos    .byte 53,54,55,56,57,58,59,60,61,62,63,64,65

        align 256
Even    LINES 0,1
        jmp Black
        align 256
Odd     LINES 1,2
        jmp Black

; Written in by the page
Count   .byte 1         ; how many pictures
Time    .word 0         ; how many frames each stays. 0: until the joystick is moved
Length  .word 1         ; how many lots in the recording
Begin   .word T         ; where it begins, and the slice; twice over
        .byte 1
        .word T
        .byte 1
Slices  ds 16, 0        ; where each picture is, and its twin: the same slice again if it has none
Twins   ds 16, 0
Mounts  ds 16, 0

        ORG $FFFA
        .word Start, Start, Start

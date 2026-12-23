; Picture Cart: the tune player. One channel has the tune and the other the bass.
;
; A note is two bytes: its tone (the top three bits are half of AUDC, the rest AUDF, and 0 is a
; rest) and how many frames it lasts. A length of 0 is the end. Both parts are in Notes, and
; Parts says where each begins.
;
; On the title the tune goes round. On a card it plays once, and the card waits for it. It stops
; as soon as the bank showing is not the one wanted, and is ready to start again.
;
; The way a note fades is the one in Two Voices: it starts loud, loses a little every four
; frames down to a floor, and is silent for its last two, so that notes stay apart.

AUDC0   = $15
AUDF0   = $17
AUDV0   = $19
AUDV1   = $1A

size    = $B0           ; frames left in the note, for each part
place   = $B2           ; the note after it. All 0: about to begin
loud    = $B4

Step
        lda wanted
        cmp shown
        beq .t_play
        lda #0
        sta AUDV0
        sta AUDV1
        sta size
        sta size+1
        sta place
        sta place+1
        jmp Steps
.t_play ldx #1
.t_part lda size,x
        bne .t_hold
        lda place,x
        clc
        adc Parts,x
        tay
        lda Notes+1,y
        bne .t_new
        lda title
        beq .t_set      ; the end, on a card: silence, with 0 in A
        lda #0
        sta place,x
        beq .t_part
.t_new  sta size,x
        inc place,x
        inc place,x
        lda Notes,y
        sta AUDF0,x
        beq .t_rest
        lsr
        lsr
        lsr
        lsr
        and #$0E
        sta AUDC0,x
        lda Start0,x
.t_rest sta loud,x
        jmp .t_loud
.t_hold lda frame
        and #3
        bne .t_loud
        lda loud,x
        beq .t_loud
        cmp Floor,x
        beq .t_loud
        dec loud,x
.t_loud lda size,x
        dec size,x
        cmp #3
        lda #0
        bcc .t_set
        lda loud,x
.t_set  sta AUDV0,x
        dex
        bpl .t_part
        lda title
        bne .t_go
        lda size
        beq .t_go
        lda time        ; the card's own time begins after the tune
        sta left
        lda time+1
        sta left+1
.t_go   jmp Steps
Start0  .byte 12, 11
Floor   .byte 7, 8

; Written in by the page
Parts   ds 2, 0
Notes   ds 256, 0

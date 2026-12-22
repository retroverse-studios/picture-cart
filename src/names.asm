; The console's registers, and the RAM the shared program uses.

        processor 6502

VSYNC   = $00
VBLANK  = $01
WSYNC   = $02
NUSIZ0  = $04
NUSIZ1  = $05
COLUP0  = $06
COLUP1  = $07
COLUPF  = $08
COLUBK  = $09
CTRLPF  = $0A
PF0     = $0D
PF1     = $0E
PF2     = $0F
RESP0   = $10
RESP1   = $11
GRP0    = $1B
GRP1    = $1C
HMP0    = $20
HMP1    = $21
VDELP0  = $25
VDELP1  = $26
HMOVE   = $2A
HMCLR   = $2B
INPT4   = $3C
SWCHA   = $280
SWCHB   = $282
INTIM   = $284
TIM64T  = $296

frame   = $80           ; goes up by one each frame
picture = $81           ; the picture showing, from 0
left    = $82           ; frames until the next picture (2 bytes)
held    = $84           ; not 0: the timer is stopped
stick   = $85           ; the joystick, button, RESET and SELECT as they were last frame
hit     = $86           ; which of them have just been pressed
title   = $87           ; not 0: the title is showing
mono    = $88           ; 1: the black and white version of each picture
other   = $89           ; 1: its second version
switch  = $8A           ; the console's other switches as they were
long    = $8B           ; how many frames the button has been down
shade   = $8C           ; how far the picture is covered: see move.asm
way     = $8D           ; how it is being covered
wanted  = $8E           ; the bank that should be showing
shown   = $8F           ; the bank that is
seed    = $F0           ; a random number
before  = $F1           ; black lines above the picture, and below it, while it is covered
after   = $F2
dark    = $F3           ; not 0: covered completely
from    = $F4           ; where in its tables the picture begins
row     = $F5           ; the line of the options screen the joystick is on
last    = $90           ; used for a moment while shuffling
spot    = $91
deck    = $D0           ; the pictures in the order they are shown (16 bytes)

; The settings, copied from the cartridge when it starts, in the same order as in common.asm. The
; options screen changes the last three, and `time`.
count   = $E0
time    = $E1           ; 2 bytes
first   = $E3
monos   = $E4
others  = $E5
begin   = $E6
home    = $E7
options = $E8
order   = $E9
style   = $EA
tick    = $EB

        SEG CODE

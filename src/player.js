// Plays a cartridge in the page, with 6502.ts's Stellerator (MIT, Christian Speckner and
// contributors). It runs the bytes it is given and fetches nothing.
import * as stelleratorModule from '6502.ts/lib/web/embedded/stellerator/Stellerator';

let Stellerator = stelleratorModule;
while (typeof Stellerator !== 'function' && 'Stellerator' in Stellerator) Stellerator = Stellerator.Stellerator;
while (typeof Stellerator !== 'function' && 'default' in Stellerator) Stellerator = Stellerator.default;
const TYPES = { 4: 'vanilla_4k', 8: 'bankswitch_8k_F8', 16: 'bankswitch_16k_F6', 32: 'bankswitch_32k_F4', 64: 'bankswitch_64k_EF' };

export function mount({ canvas, worker, keys }) {
  const s = new Stellerator(canvas, worker, {
    keyboardTarget: keys, fullscreenViaKeyboard: false, pauseViaKeyboard: false, resetViaKeyboard: false,
    enableGamepad: true, paddleViaMouse: false, enableTouch: false,
    tvEmulation: 'composite', scalingMode: 'qis', phosphorLevel: 0.4, scanlineLevel: 0.15, volume: 0.5,
  }), panel = () => s.getControlPanel();
  return {
    async start(rom, tv) { if ((await s.run(rom, tv, { cartridgeType: TYPES[rom.length / 1024] ?? 'bankswitch_3E' })) === 'error') throw s.lastError() || new Error('it gave no reason'); s.resize(); },
    reset(down) { panel().reset().toggle(down); },
    select(down) { panel().select().toggle(down); },
    // The emulator's switches are "on" for the console's low side: black and white, and B
    colour(on) { panel().color().toggle(!on); },
    left(a) { panel().difficultyPlayer1().toggle(!a); },
    // The page's own buttons go the same way as the keyboard
    press(code, down) { const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { cancelable: true }); Object.defineProperty(e, 'keyCode', { value: code }); keys.dispatchEvent(e); },
    resize() { s.resize(); },
    stop() { return s.stop(); },
  };
}

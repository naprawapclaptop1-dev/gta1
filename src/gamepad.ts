export interface GamepadState {
  connected: boolean;
  name: string;
  justConnected: boolean;
  justDisconnected: boolean;
  // Analog sticks (-1..1 after radial deadzone)
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  // Analog triggers (0..1)
  lt: number;
  rt: number;
  ltJustPressed: boolean;
  rtJustPressed: boolean;
  // Standard button helpers
  aDown: boolean;
  aJustPressed: boolean;
  bDown: boolean;
  bJustPressed: boolean;
  xJustPressed: boolean;
  yJustPressed: boolean;
  lbDown: boolean;
  lbJustPressed: boolean;
  lbJustReleased: boolean;
  rbDown: boolean;
  rbJustPressed: boolean;
  l3Down: boolean;
  l3JustPressed: boolean;
  r3JustPressed: boolean;
  backJustPressed: boolean;
  startJustPressed: boolean;
  dpadUpJustPressed: boolean;
  dpadDownJustPressed: boolean;
  dpadLeftJustPressed: boolean;
  dpadRightJustPressed: boolean;
  anyInputActive: boolean;
}

const BTN_A = 0;
const BTN_B = 1;
const BTN_X = 2;
const BTN_Y = 3;
const BTN_LB = 4;
const BTN_RB = 5;
const BTN_LT = 6;
const BTN_RT = 7;
const BTN_BACK = 8;
const BTN_START = 9;
const BTN_L3 = 10;
const BTN_R3 = 11;
const BTN_DPAD_UP = 12;
const BTN_DPAD_DOWN = 13;
const BTN_DPAD_LEFT = 14;
const BTN_DPAD_RIGHT = 15;

function formatPadName(rawId: string): string {
  const s = rawId.toLowerCase();
  if (s.includes('dualsense') || s.includes('054c')) return 'PlayStation Pad';
  if (s.includes('dualshock') || s.includes('sony')) return 'DualShock Pad';
  if (s.includes('xbox') || s.includes('xinput') || s.includes('045e')) return 'Xbox Pad';
  if (s.includes('nintendo') || s.includes('pro controller') || s.includes('057e')) return 'Switch Pro Pad';
  return 'Gamepad';
}

function applyRadialDeadzone(x: number, y: number, deadzone: number): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone || mag < 1e-5) return [0, 0];
  const clamped = Math.min(1, (mag - deadzone) / (1 - deadzone));
  // Subtle non-linear response curve for crisp small corrections + full lock
  const curved = Math.pow(clamped, 1.25);
  const scale = curved / mag;
  return [x * scale, y * scale];
}

export class GamepadController {
  private prevConnected = false;
  private lastPadName = '';
  private prevButtons = new Uint8Array(18);
  private prevLtPressed = false;
  private prevRtPressed = false;
  private lastActiveAt = 0;

  private readonly state: GamepadState = {
    connected: false,
    name: '',
    justConnected: false,
    justDisconnected: false,
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    lt: 0,
    rt: 0,
    ltJustPressed: false,
    rtJustPressed: false,
    aDown: false,
    aJustPressed: false,
    bDown: false,
    bJustPressed: false,
    xJustPressed: false,
    yJustPressed: false,
    lbDown: false,
    lbJustPressed: false,
    lbJustReleased: false,
    rbDown: false,
    rbJustPressed: false,
    l3Down: false,
    l3JustPressed: false,
    r3JustPressed: false,
    backJustPressed: false,
    startJustPressed: false,
    dpadUpJustPressed: false,
    dpadDownJustPressed: false,
    dpadLeftJustPressed: false,
    dpadRightJustPressed: false,
    anyInputActive: false,
  };

  public poll(): GamepadState {
    const s = this.state;
    s.justConnected = false;
    s.justDisconnected = false;

    let activePad: Gamepad | null = null;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const p = pads[i];
        if (p && p.connected) {
          activePad = p;
          break;
        }
      }
    }

    if (!activePad) {
      if (this.prevConnected) {
        s.justDisconnected = true;
        this.prevConnected = false;
      }
      s.connected = false;
      s.name = '';
      s.moveX = 0;
      s.moveY = 0;
      s.lookX = 0;
      s.lookY = 0;
      s.lt = 0;
      s.rt = 0;
      s.ltJustPressed = false;
      s.rtJustPressed = false;
      s.aDown = false;
      s.aJustPressed = false;
      s.bDown = false;
      s.bJustPressed = false;
      s.xJustPressed = false;
      s.yJustPressed = false;
      s.lbDown = false;
      s.lbJustPressed = false;
      s.lbJustReleased = false;
      s.rbDown = false;
      s.rbJustPressed = false;
      s.l3Down = false;
      s.l3JustPressed = false;
      s.r3JustPressed = false;
      s.backJustPressed = false;
      s.startJustPressed = false;
      s.dpadUpJustPressed = false;
      s.dpadDownJustPressed = false;
      s.dpadLeftJustPressed = false;
      s.dpadRightJustPressed = false;
      s.anyInputActive = false;
      this.prevButtons.fill(0);
      this.prevLtPressed = false;
      this.prevRtPressed = false;
      return s;
    }

    if (!this.prevConnected) {
      s.justConnected = true;
      this.prevConnected = true;
      this.lastPadName = formatPadName(activePad.id);
    }
    s.connected = true;
    s.name = this.lastPadName;

    const ax = activePad.axes;
    const [mx, my] = applyRadialDeadzone(ax[0] ?? 0, ax[1] ?? 0, 0.15);
    const [lx, ly] = applyRadialDeadzone(ax[2] ?? 0, ax[3] ?? 0, 0.16);
    s.moveX = mx;
    s.moveY = my;
    s.lookX = lx;
    s.lookY = ly;

    const btns = activePad.buttons;
    const readVal = (idx: number): number => {
      const b = btns[idx];
      if (!b) return 0;
      return typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0;
    };
    const isPressed = (idx: number): boolean => {
      const b = btns[idx];
      return !!(b && (b.pressed || b.value > 0.35));
    };

    const rawLt = readVal(BTN_LT);
    const rawRt = readVal(BTN_RT);
    s.lt = rawLt > 0.06 ? Math.min(1, (rawLt - 0.06) / 0.94) : 0;
    s.rt = rawRt > 0.06 ? Math.min(1, (rawRt - 0.06) / 0.94) : 0;

    const ltNow = s.lt > 0.25;
    const rtNow = s.rt > 0.25;
    s.ltJustPressed = ltNow && !this.prevLtPressed;
    s.rtJustPressed = rtNow && !this.prevRtPressed;
    this.prevLtPressed = ltNow;
    this.prevRtPressed = rtNow;

    const aNow = isPressed(BTN_A);
    const bNow = isPressed(BTN_B);
    const xNow = isPressed(BTN_X);
    const yNow = isPressed(BTN_Y);
    const lbNow = isPressed(BTN_LB);
    const rbNow = isPressed(BTN_RB);
    const backNow = isPressed(BTN_BACK);
    const startNow = isPressed(BTN_START);
    const l3Now = isPressed(BTN_L3);
    const r3Now = isPressed(BTN_R3);
    const duNow = isPressed(BTN_DPAD_UP);
    const ddNow = isPressed(BTN_DPAD_DOWN);
    const dlNow = isPressed(BTN_DPAD_LEFT);
    const drNow = isPressed(BTN_DPAD_RIGHT);

    s.aDown = aNow;
    s.aJustPressed = aNow && !this.prevButtons[BTN_A];
    s.bDown = bNow;
    s.bJustPressed = bNow && !this.prevButtons[BTN_B];
    s.xJustPressed = xNow && !this.prevButtons[BTN_X];
    s.yJustPressed = yNow && !this.prevButtons[BTN_Y];
    s.lbDown = lbNow;
    s.lbJustPressed = lbNow && !this.prevButtons[BTN_LB];
    s.lbJustReleased = !lbNow && !!this.prevButtons[BTN_LB];
    s.rbDown = rbNow;
    s.rbJustPressed = rbNow && !this.prevButtons[BTN_RB];
    s.backJustPressed = backNow && !this.prevButtons[BTN_BACK];
    s.startJustPressed = startNow && !this.prevButtons[BTN_START];
    s.l3Down = l3Now;
    s.l3JustPressed = l3Now && !this.prevButtons[BTN_L3];
    s.r3JustPressed = r3Now && !this.prevButtons[BTN_R3];
    s.dpadUpJustPressed = duNow && !this.prevButtons[BTN_DPAD_UP];
    s.dpadDownJustPressed = ddNow && !this.prevButtons[BTN_DPAD_DOWN];
    s.dpadLeftJustPressed = dlNow && !this.prevButtons[BTN_DPAD_LEFT];
    s.dpadRightJustPressed = drNow && !this.prevButtons[BTN_DPAD_RIGHT];

    this.prevButtons[BTN_A] = aNow ? 1 : 0;
    this.prevButtons[BTN_B] = bNow ? 1 : 0;
    this.prevButtons[BTN_X] = xNow ? 1 : 0;
    this.prevButtons[BTN_Y] = yNow ? 1 : 0;
    this.prevButtons[BTN_LB] = lbNow ? 1 : 0;
    this.prevButtons[BTN_RB] = rbNow ? 1 : 0;
    this.prevButtons[BTN_BACK] = backNow ? 1 : 0;
    this.prevButtons[BTN_START] = startNow ? 1 : 0;
    this.prevButtons[BTN_L3] = l3Now ? 1 : 0;
    this.prevButtons[BTN_R3] = r3Now ? 1 : 0;
    this.prevButtons[BTN_DPAD_UP] = duNow ? 1 : 0;
    this.prevButtons[BTN_DPAD_DOWN] = ddNow ? 1 : 0;
    this.prevButtons[BTN_DPAD_LEFT] = dlNow ? 1 : 0;
    this.prevButtons[BTN_DPAD_RIGHT] = drNow ? 1 : 0;

    const moving =
      Math.abs(mx) > 0 ||
      Math.abs(my) > 0 ||
      Math.abs(lx) > 0 ||
      Math.abs(ly) > 0 ||
      s.lt > 0 ||
      s.rt > 0 ||
      aNow ||
      bNow ||
      xNow ||
      yNow ||
      lbNow ||
      rbNow ||
      backNow ||
      startNow ||
      l3Now ||
      r3Now ||
      duNow ||
      ddNow ||
      dlNow ||
      drNow;
    if (moving) {
      this.lastActiveAt = performance.now();
    }
    s.anyInputActive = performance.now() - this.lastActiveAt < 8000;
    return s;
  }
}

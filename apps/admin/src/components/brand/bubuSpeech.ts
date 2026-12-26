export type BubuSpeechEvent =
  | 'first-visit'
  | 'tab-return'
  | 'idle'
  | 'hover'
  | 'click'
  | 'surprised'
  | 'email-focus'
  | 'password-focus'
  | 'peeking'
  | 'password-blur'
  | 'thinking'
  | 'error'
  | 'success'
  | 'sleepy'
  | 'wake';

export const BUBU_SPEECH_POOLS: Record<BubuSpeechEvent, readonly string[]> = {
  'first-visit': ['Hello there! Good to see you.', 'Welcome to BillionBiz!'],
  'tab-return': ['Welcome back!', 'There you are!', 'Good to see you again!'],
  idle: ["Take your time, I'll wait right here.", "Whenever you're ready!"],
  hover: ['Ooh, hello!', 'Tickles!'],
  click: ['Boing!', 'Wheee!', "Let's go!"],
  surprised: ['Whoa! Easy there!', 'Hey! You startled me!'],
  'email-focus': ['Drop your email right there.', "Let's get you signed in!"],
  'password-focus': ["I'm not looking, promise!", 'Eyes shut tight!'],
  peeking: ['Just a tiny peek...', 'Checking for typos!'],
  'password-blur': ['All clear now!', 'Nice and secure!'],
  thinking: ['Checking your details...', 'Almost there...'],
  error: ['Oops! Double-check those details.', 'No worries — give it another try!'],
  success: ["Woohoo! You're in!", 'Awesome, welcome aboard!'],
  sleepy: ["Zzz... still here whenever you're back."],
  wake: ["Oh! I'm up, I'm up!"],
};

const lastLineByEvent = new Map<BubuSpeechEvent, string>();

/** Picks a varied line from the pool, avoiding repeating the previous line when possible. */
export function pickBubuLine(event: BubuSpeechEvent): string {
  const pool = BUBU_SPEECH_POOLS[event];
  if (pool.length === 1) return pool[0]!;
  const prev = lastLineByEvent.get(event);
  const candidates = prev ? pool.filter((l) => l !== prev) : pool;
  const line = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]!;
  lastLineByEvent.set(event, line);
  return line;
}

/** Auto-hide delay in ms. */
export function getSpeechDurationMs(event: BubuSpeechEvent): number {
  switch (event) {
    case 'thinking':
    case 'password-focus':
    case 'peeking':
    case 'sleepy':
      return 6000;
    case 'idle':
      return 3800;
    case 'hover':
      return 2600;
    case 'error':
    case 'success':
      return 4200;
    default:
      return 3800;
  }
}

export type BubuSpeechEvent =
  | 'first-visit'
  | 'tab-return'
  | 'idle'
  | 'hover'
  | 'jump'
  | 'happy'
  | 'spin'
  | 'dance'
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
  'first-visit': [
    'Hello there! Good to see you.',
    'Hey! Ready when you are.',
    'Hi there! Welcome to BillionBiz.',
  ],
  'tab-return': [
    'Welcome back!',
    'There you are!',
    'Good to see you again!',
    'Missed you for a second!',
    "Welcome back — let's pick up where we left off.",
  ],
  idle: ["Take your time — I'll wait.", "Whenever you're ready!"],
  hover: ['Oh, hi!', "Yes, I'm listening!", 'Need a hand?', 'Hey there!'],
  jump: ['Boing!', 'Up we go!', 'Ta-da!'],
  happy: ['Yay!', 'That made my day!', "So glad you're here!"],
  spin: ['Wheee!', 'Watch this spin!', '10/10 landing!'],
  dance: ['Little victory wiggle!', 'Feeling groovy!', "Let's go!"],
  surprised: ['Whoa! Easy there!', 'Okay, okay, you got my attention!', 'Tickles!'],
  'email-focus': ["Take your time — I'll wait.", 'Go ahead, enter your email.', 'No rush at all!'],
  'password-focus': [
    "Promise I won't look!",
    "Eyes covered! Your secret's safe.",
    'Not peeking, I swear!',
  ],
  peeking: [
    "Oops, just making sure it's right!",
    'One tiny peek to double-check.',
    'Checking for typos?',
  ],
  'password-blur': ['All clear now!', 'Nice and secure!'],
  thinking: ['Checking that for you...', 'Just a moment...', 'Almost there!'],
  error: [
    "Hmm, that didn't match. Try again!",
    "Oops — let's double-check that.",
    'Almost! Give it another shot.',
  ],
  success: ["You're in! Welcome aboard!", 'Awesome — taking you right in!', "All set! Let's go!"],
  sleepy: ["Still here whenever you're ready...", 'Taking a quick power nap...'],
  wake: ["Oh! I'm awake!", 'Back in action!'],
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

/** Auto-hide delay in ms (gentle 2.8–4.0s default; slightly longer for active states). */
export function getSpeechDurationMs(event: BubuSpeechEvent): number {
  switch (event) {
    case 'thinking':
    case 'password-focus':
    case 'peeking':
    case 'sleepy':
      return 5500;
    case 'hover':
      return 2800;
    case 'jump':
    case 'happy':
    case 'spin':
    case 'dance':
    case 'surprised':
      return 3000;
    case 'error':
    case 'success':
      return 4000;
    default:
      return 3600;
  }
}

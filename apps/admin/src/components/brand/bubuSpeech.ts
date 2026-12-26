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
  'first-visit': [
    'Hello there! Good to see you.',
    'Hi! Ready to jump in?',
    'Hey friend, welcome to BillionBiz!',
  ],
  'tab-return': [
    'Welcome back!',
    'There you are!',
    'Good to see you again!',
    'Missed you for a second!',
  ],
  idle: [
    "Take your time, I'll wait right here.",
    "Whenever you're ready!",
    'Need a moment? No rush.',
    "I'm right here if you need me.",
  ],
  hover: ['Ooh, hello!', 'Hey there!', 'Tickles!'],
  click: ['Wheee!', "Boop! Let's go!", 'Ready to sign in?'],
  surprised: ['Whoa! Easy there!', 'Hey! You startled me!', "Okay, okay, I'm awake!"],
  'email-focus': ["Ooh, let's get you signed in!", 'Drop your email right there.'],
  'password-focus': [
    "I'm not looking, promise!",
    'Your secret is safe with me.',
    'Eyes shut tight!',
  ],
  peeking: ['Just a tiny peek...', "Making sure there's no typo!"],
  'password-blur': ['All clear now!', 'Nice and secure!'],
  thinking: ['Checking your details...', 'Almost there...', 'Hold on a sec!'],
  error: [
    'Oops! Double-check those details.',
    "Hmm, that didn't quite match.",
    'No worries — give it another try!',
  ],
  success: ["Woohoo! You're in!", 'Awesome, welcome aboard!'],
  sleepy: ["Zzz... still here whenever you're back.", '*yawn* Taking a tiny nap...'],
  wake: ["Oh! I'm up, I'm up!", 'Back to action!'],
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

/** Auto-hide delay in ms (null = keep visible while state stays active). */
export function getSpeechDurationMs(event: BubuSpeechEvent): number | null {
  switch (event) {
    case 'thinking':
    case 'password-focus':
    case 'peeking':
    case 'sleepy':
      return 6500;
    case 'idle':
      return 3800;
    case 'hover':
      return 2600;
    case 'error':
    case 'success':
      return 4500;
    default:
      return 4000;
  }
}

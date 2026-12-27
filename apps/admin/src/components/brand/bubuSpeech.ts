export type BubuSpeechEvent =
  | 'first-visit'
  | 'tab-return'
  | 'idle'
  | 'stretch'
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
  | 'wake'
  | 'dragging'
  | 'landing'
  | 'running-back'
  | 'arrived-home';

export const BUBU_SPEECH_POOLS: Record<BubuSpeechEvent, readonly string[]> = {
  'first-visit': [
    'Hello there! Good to see you.',
    'Hey! Ready to get started?',
    'Hi there! Welcome to BillionBiz.',
  ],
  'tab-return': [
    'Welcome back!',
    'There you are!',
    'Good to see you again!',
    'Missed you for a second!',
  ],
  idle: ["Take your time—I'll wait!", 'No rush at all!'],
  stretch: ["Take your time—I'll wait!", 'Just stretching while you think.', 'No rush at all!'],
  sleepy: ["Zzz... wake me when you're ready.", 'Taking a quick power nap...'],
  wake: ["Oh! I'm awake!", 'Back and ready!'],
  dragging: ['Whoa! Where are we going?', "Wheee! I'm flying!", 'Easy there—that tickles!'],
  landing: ['Oop! Safe landing!', 'Boing!'],
  'running-back': ['Wait for me!', 'Coming right back!', 'Brb—running home!'],
  'arrived-home': ['Phew! Home sweet home!', 'Made it back!'],
  hover: ['Hey there!', 'Need a hand?'],
  jump: ['Woohoo!', 'Nice bounce!'],
  happy: ['Hehe!', "Glad you're here!"],
  spin: ['Wheee!', 'Ta-da!'],
  dance: ['Dance break!'],
  surprised: [
    'Whoa! You startled me!',
    'Whoa, easy there!',
    'Eek! That tickled!',
    'Oh! Five boops at once?!',
  ],
  'email-focus': ['Pop in your email!'],
  'password-focus': ["I'm not looking, promise!", 'Eyes covered. All yours!'],
  peeking: ['Okay, just a tiny peek...'],
  'password-blur': ['All clear now!', 'Nice and secure!'],
  thinking: ['Checking that for you...', 'Hmm, let me verify...'],
  error: ['Oops—check that again?', "Hmm, that didn't match. Try updating it!"],
  success: ['Awesome! Welcome in!', "You're all set!"],
};

const lastLineByEvent = new Map<BubuSpeechEvent, string>();

/** Picks a varied line from the pool, never repeating the same line twice in a row. */
export function pickBubuLine(event: BubuSpeechEvent): string {
  const pool = BUBU_SPEECH_POOLS[event];
  if (pool.length === 1) return pool[0]!;
  const prev = lastLineByEvent.get(event);
  const candidates = prev ? pool.filter((l) => l !== prev) : pool;
  const line = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]!;
  lastLineByEvent.set(event, line);
  return line;
}

/** Returns null for persistent states whose bubble stays readable until the state ends. */
export function getSpeechDurationMs(event: BubuSpeechEvent): number | null {
  switch (event) {
    case 'error':
    case 'thinking':
    case 'sleepy':
    case 'password-focus':
    case 'peeking':
    case 'dragging':
    case 'running-back':
      return null;
    case 'landing':
      return 1200;
    case 'arrived-home':
      return 2400;
    case 'hover':
      return 2800;
    case 'jump':
    case 'happy':
    case 'spin':
    case 'dance':
    case 'surprised':
      return 3200;
    case 'stretch':
    case 'success':
      return 3800;
    default:
      return 3500;
  }
}

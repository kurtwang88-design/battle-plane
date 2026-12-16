// What Tutu says and how he looks. Lines are 8 words or fewer and don't repeat until all are used.
import { pick } from './rules.js';

const LINES = {
  miss: ['So close!', 'Just clouds there!', 'Try another square!', 'Hmm, nothing. Keep looking!'],
  hit: ['A hit! Look nearby!', "Woof! Something's there!", 'Ooh! A plane is close!'],
  down: ['Plane down! WOOF WOOF!', 'Bullseye! {n} left!', 'You got it!'],
  hint: ['I sniffed… no planes in grey!'],
  nohint: ['No new grey squares yet!'],
  home: ['Ready for battle?'],
};
export const POSE = { miss: 'tutu-shrug', hit: 'tutu-wow', down: 'tutu-cheer', hint: 'tutu-sniff', nohint: 'tutu-sniff', home: 'tutu-wave' };
const left = {};

export function line(moment, n) {
  if (!left[moment]?.length) left[moment] = [...LINES[moment]];
  const text = pick(left[moment]);
  left[moment].splice(left[moment].indexOf(text), 1);
  return text.replace('{n}', `${n} ${n === 1 ? 'plane' : 'planes'}`);
}

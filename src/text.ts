// The jokes. The North Pole is a badly run company, and always calm about it.
export const REPORTS = [
  'Cause of failure: overrun by dessert.',
  'Your desk has been reassigned. So has your coat. Please return the coat.',
  'The board observed a minute of silence, then billed for it.',
  'Your absence has been logged as unpaid leave.',
  'An investigation found that you were the investigation.',
  'Witnesses describe the scene as "mostly icing".',
  'Your exit interview is on Monday. Attendance is mandatory.',
  'The company thanks you for your service and denies you had any.',
  'Santa has seen the footage. He asked for it again, slower.',
  'You have been named Employee of the Month. It is a posthumous award. It always is.',
];
export const WINS = [
  'Casualties are within budget. Please spend the difference.',
  'You are still alive. Payroll has been asked to look into it.',
  'The road is jam. Facilities has been told it is jam.',
  'Free cocoa in the break room. There is no break room.',
  'You survived. HR has no form for this.',
  'Well done. Tomorrow we do it again with fewer of you.',
];
export const REVIEW_WINS = [
  'The Regional Manager has left the company, and most of the road.',
  'Christmas is saved. Your overtime was not approved.',
];
export const OVERTIMES = [
  'Overtime is voluntary. So is breathing.',
  'Your extra hours have been rounded down to zero.',
  'Head Office saw the light on and sent more gingerbread.',
];
export const pick = (list: string[]): string => list[Math.floor(Math.random() * list.length)];

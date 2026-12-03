import { Day, Kind, Person, State, Table } from './types';

export const ME: Person = { id: 'me', name: 'You', initials: 'ME', tint: 'study' };

export const PEOPLE: Person[] = [
  ME,
  { id: 'mei', name: 'Mei', initials: 'M', tint: 'make' },
  { id: 'arjun', name: 'Arjun', initials: 'A', tint: 'dinner' },
  { id: 'sofia', name: 'Sofia', initials: 'S', tint: 'walk' },
  { id: 'kai', name: 'Kai', initials: 'K', tint: 'move' },
  { id: 'noor', name: 'Noor', initials: 'N', tint: 'music' },
  { id: 'leo', name: 'Leo', initials: 'L', tint: 'study' },
  { id: 'yuki', name: 'Yuki', initials: 'Y', tint: 'make' },
  { id: 'ben', name: 'Ben', initials: 'B', tint: 'move' },
  { id: 'ada', name: 'Ada', initials: 'A', tint: 'dinner' },
  { id: 'tomas', name: 'Tomás', initials: 'T', tint: 'walk' },
  { id: 'iris', name: 'Iris', initials: 'I', tint: 'music' },
];

export const personById = (id: string): Person =>
  PEOPLE.find((person) => person.id === id) ?? { id, name: 'Guest', initials: '?', tint: 'walk' };

export const DAYS: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DAY_NAMES: Record<Day, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const KINDS: { id: Kind; label: string }[] = [
  { id: 'dinner', label: 'Food' },
  { id: 'move', label: 'Move' },
  { id: 'study', label: 'Study' },
  { id: 'walk', label: 'Walk' },
  { id: 'make', label: 'Make' },
  { id: 'music', label: 'Music' },
];

export const kindLabel = (kind: Kind) => KINDS.find((item) => item.id === kind)?.label ?? kind;

const seed: Table[] = [
  {
    id: 't-dumplings',
    title: 'Dumplings and no small talk',
    kind: 'dinner',
    day: 'Mon',
    time: '18:30',
    place: 'Lotus Kitchen, east gate',
    seats: 4,
    hostId: 'arjun',
    seatedIds: ['arjun', 'mei'],
    note: 'Big round table, shared plates. Bring one weird question.',
    messages: [
      { id: 'm1', authorId: 'arjun', text: 'I booked for four. Come hungry.', time: '10:12' },
      { id: 'm2', authorId: 'mei', text: 'Weird question ready.', time: '10:20' },
    ],
  },
  {
    id: 't-boulder',
    title: 'Beginner bouldering',
    kind: 'move',
    day: 'Tue',
    time: '17:00',
    place: 'Rec center climbing wall',
    seats: 5,
    hostId: 'kai',
    seatedIds: ['kai', 'ben', 'sofia'],
    note: 'Never climbed? Perfect. Shoes are free to borrow.',
    messages: [{ id: 'm3', authorId: 'kai', text: 'Meet at the front desk.', time: '09:02' }],
  },
  {
    id: 't-library',
    title: 'Quiet hours, fourth floor',
    kind: 'study',
    day: 'Tue',
    time: '20:00',
    place: 'Main library, room 412',
    seats: 6,
    hostId: 'leo',
    seatedIds: ['leo', 'yuki', 'ada', 'noor', 'iris'],
    note: 'Fifty minutes of work, ten minutes of snacks. Repeat.',
    messages: [{ id: 'm4', authorId: 'leo', text: 'I have the big whiteboard.', time: '12:40' }],
  },
  {
    id: 't-lake',
    title: 'Sunset walk around the lake',
    kind: 'walk',
    day: 'Wed',
    time: '16:45',
    place: 'Boathouse steps',
    seats: 4,
    hostId: 'sofia',
    seatedIds: ['sofia'],
    note: 'Slow pace. Phones in pockets.',
    messages: [],
  },
  {
    id: 't-zines',
    title: 'Make a tiny zine',
    kind: 'make',
    day: 'Thu',
    time: '19:00',
    place: 'Art building, studio B',
    seats: 5,
    hostId: 'yuki',
    seatedIds: ['yuki', 'mei', 'tomas', 'iris', 'noor'],
    note: 'Paper, glue, old magazines. You leave with an 8 page zine.',
    messages: [
      { id: 'm5', authorId: 'yuki', text: 'Table is full! See you all Thursday.', time: '18:03' },
    ],
  },
  {
    id: 't-jam',
    title: 'Open jam, any instrument',
    kind: 'music',
    day: 'Fri',
    time: '21:00',
    place: 'Music hall practice room 3',
    seats: 6,
    hostId: 'noor',
    seatedIds: ['noor', 'tomas'],
    note: 'Bring anything that makes a sound. Spoons count.',
    messages: [{ id: 'm6', authorId: 'noor', text: 'There is a piano and a cajón.', time: '14:15' }],
  },
  {
    id: 't-pancakes',
    title: 'Saturday pancakes',
    kind: 'dinner',
    day: 'Sat',
    time: '10:00',
    place: 'North dorm kitchen',
    seats: 3,
    hostId: 'ada',
    seatedIds: ['ada'],
    note: 'I make the batter, you bring a topping.',
    messages: [],
  },
  {
    id: 't-run',
    title: 'Easy 5k, nobody gets left',
    kind: 'move',
    day: 'Sun',
    time: '08:30',
    place: 'Track, south side',
    seats: 6,
    hostId: 'ben',
    seatedIds: ['ben', 'kai', 'leo'],
    note: 'Conversation pace. Coffee after.',
    messages: [],
  },
];

const BOOK_BASE = `${import.meta.env.BASE_URL}book/`;

const pastSeed: Table[] = [
  {
    id: 't-coast',
    title: 'Coast walk to the lighthouse',
    kind: 'walk',
    day: 'Sun',
    time: '07:00',
    place: 'North headland trail',
    seats: 5,
    hostId: 'tomas',
    seatedIds: ['tomas', 'sofia', 'kai', ME.id, 'iris'],
    note: 'Early bus, grey sky, very good bread.',
    past: true,
    messages: [
      { id: 'm7', authorId: 'tomas', text: 'Thanks for coming out in the wind, everyone.', time: '13:10' },
      { id: 'm8', authorId: 'iris', text: 'Put your photos in the book!', time: '13:24' },
    ],
    book: [
      { id: 'p1', src: `${BOOK_BASE}cliff.jpg`, caption: 'The cliffs, before the rain', byId: 'tomas' },
      { id: 'p2', src: `${BOOK_BASE}waves.jpg`, caption: 'Kai ran from this wave and lost', byId: 'kai' },
      { id: 'p3', src: `${BOOK_BASE}lighthouse.jpg`, caption: 'We made it', byId: 'sofia' },
      { id: 'p4', src: `${BOOK_BASE}stacks.jpg`, caption: 'Sea stacks, lunch spot', byId: 'iris' },
      { id: 'p5', src: `${BOOK_BASE}headland.jpg`, caption: 'The long way back', byId: 'tomas' },
    ],
  },
];

export const createInitialState = (): State => ({
  view: 'week',
  filter: 'all',
  openTableId: null,
  hosting: false,
  tables: [...seed, ...pastSeed].map((table) => ({
    ...table,
    seatedIds: [...table.seatedIds],
    messages: table.messages.map((message) => ({ ...message })),
    book: table.book?.map((photo) => ({ ...photo })),
  })),
});

// What the limited games of 2027 give to keep: a badge for getting far and a title for reaching the end. They come to the page
// with the month's items of the Seasonal Pass (frixion-season.js, PACKS), so nobody sees them before their game opens.
export const MONTHLY_ITEMS = {
  '2027-01': [
    { cat: 'badges', id: 'lim_x_bd_campfire', name: 'Campfire', desc: 'Survived 10 nights in The Long Freeze.', from: 'monthly', color: '#e0803c',
      svg: '<path d="M12 2.6C13.4 6 17.6 8 17.6 13a5.6 5.6 0 0 1-11.2 0c0-2.2 1-3.6 2-4.7.3 1.2.8 2 1.6 2.3C9.900 7.400 10.500 4.600 12 2.600z" fill="#f0702c"/><path d="M12.300 9.200c.9 1.800 2.600 2.700 2.600 5a2.900 2.900 0 0 1-5.800 0c0-1.300.6-2 1.200-2.600.2.7.5 1 .9 1.200-.1-1.300.2-2.600 1.100-3.600z" fill="#ffd166"/><path d="M4.300 21.800L19 17.600M19.700 21.800L5 17.600" stroke="#6b4128" stroke-width="2.700" stroke-linecap="round"/><path d="M4.300 21.800l1.200-.35M19.700 21.800l-1.200-.35" stroke="#d9a066" stroke-width="2.700" stroke-linecap="round"/>' },
    { cat: 'badges', id: 'lim_x_bd_rime', name: 'The Rime', desc: 'Survived all 99 nights in The Long Freeze.', from: 'monthly', color: '#8fcfe6',
      svg: '<path d="M12 6.200c3.700 0 6 2.700 6 6.300 0 2.700-.9 4.300-2.100 5.300l.3 2.900-2.200-1-2 2.100-2-2.100-2.200 1 .3-2.900C6.900 16.800 6 15.200 6 12.500c0-3.600 2.300-6.300 6-6.300z" fill="#d8eef6"/><path d="M7.200 8.700C5 7.900 3.700 5.700 4 2.200c1.300 1.400 2.300 2 3.900 2.500M16.800 8.700c2.200-.8 3.500-3 3.200-6.500-1.300 1.400-2.300 2-3.900 2.500M8 7.600C7.300 5.600 7.600 4 8.700 2.400c.5 1.500 1.200 2.400 2.300 3.700M16 7.600c.7-2 .4-3.600-.7-5.200-.5 1.500-1.200 2.400-2.300 3.700" fill="#8fcfe6"/><path d="M8.100 11.600l3 1.500-.4 1.500c-1.500.4-2.700-.7-2.600-3zM15.900 11.600l-3 1.500.4 1.500c1.500.4 2.700-.7 2.600-3z" fill="#16384a"/><path d="M12 15.300l.9 1.700h-1.800z" fill="#16384a"/>' },
    { cat: 'titles', id: 'lim_x_ti_99nights', name: '99 Nights', desc: 'Survived all 99 nights in The Long Freeze.', from: 'monthly', colors: ['#e9f6fc', '#1f5874'] },
  ],
};
export const MONTHLY_ITEM = Object.fromEntries(Object.values(MONTHLY_ITEMS).flat().map(i => [i.id, i]));
// The Update Log's part, like the one of a Seasonal Pass: there from the day the game opens
export const MONTHLY_LOG = [
  { id: 'mg-freeze', from: Date.UTC(2027, 0, 1, 5), title: 'New game: The Long Freeze', notes: [
    'Survive 99 nights at a campfire in a frozen valley, alone or with up to 5 friends.',
    'Every night is colder than the last. By day you chop wood, hunt, fish, search huts, find lost people and build up your camp.',
    'Your progress is saved. Nights pay up to 56,000 Orbs in total, and there are two badges and a title to earn.',
    "It's available until January 31 and comes back in December.",
  ] },
];

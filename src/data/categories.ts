import type { CategoryIcon } from '../pixel/sprites';

export const CATEGORIES: { id: CategoryIcon; name: string; short: string }[] = [
  { id: 'tech', name: 'Technology and gadgets', short: 'Tech' },
  { id: 'books', name: 'Books and literature', short: 'Books' },
  { id: 'clothing', name: 'Clothing and accessories', short: 'Clothing' },
  { id: 'food', name: 'Food and snacks', short: 'Snacks' },
  { id: 'coffee', name: 'Coffee and tea', short: 'Coffee and tea' },
  { id: 'gaming', name: 'Gaming', short: 'Gaming' },
  { id: 'art', name: 'Art and stationery', short: 'Art' },
  { id: 'home', name: 'Home and decor', short: 'Home' },
  { id: 'experiences', name: 'Experiences', short: 'Experiences' },
  { id: 'sports', name: 'Sports and outdoors', short: 'Outdoors' },
  { id: 'beauty', name: 'Beauty and skincare', short: 'Beauty' },
  { id: 'misc', name: 'Miscellaneous', short: 'Surprise me' },
];
export const categoryName = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
export const categoryShort = (id: string) => CATEGORIES.find((c) => c.id === id)?.short ?? id;

/**
 * How Part 1 topics and Part 2 categories look and group on the Speaking screens. Pure data and functions, so the
 * hub stays easy to test and new content (new ids, new categories) falls back to sensible defaults.
 */
import {
  Apple, AppWindow, Bike, BookOpen, Brain, Briefcase, Building2, Bus, Cake, Camera, CarTaxiFront, Castle, ChefHat,
  Clapperboard, Clock, CloudRain, CloudSun, Coffee, Cookie, Croissant, Dices, Droplets, Dumbbell, Focus, Footprints,
  Gamepad2, Gem, Gift, Glasses, GraduationCap, Guitar, HandHeart, Hash, Hourglass, House, KeyRound, Landmark, Languages,
  Laptop, Laugh, Leaf, Mail, Map, MapPin, MapPinned, Megaphone, MessageCircle, MicVocal, Moon, MoonStar, Mountain,
  Music, Newspaper, Package, Paintbrush, Palette, PartyPopper, PawPrint, PenLine, Plane, Sailboat, School,
  ScrollText, Share2, Shirt, ShoppingBag, Smartphone, Smile, Sofa, Sparkles, Split, Sprout, Store, Sunrise, Telescope,
  TreePine, Trees, Tv, User, Users, UtensilsCrossed, Waves, Wrench, Film, CalendarCheck, CalendarDays, FlaskConical,
  Volume2, Meh, Candy, Scan, Library, Sandwich, Ticket, Handshake, Lightbulb, Star, Bot, Wallet, Watch, Rabbit,
  CarFront, Scissors, Flower, Hammer, Tent, FishingHook, Bridge, Gavel, PlaneTakeoff, Crown, Umbrella, Pencil,
  Headphones, ToyBrick, AlarmClock, Armchair, TreePalm, Shell, Sun, FerrisWheel, Tractor, Squirrel, Puzzle,
  Flower2, BedSingle, Bird, CakeSlice, CloudMoon, BookA, NotebookPen,
  type LucideIcon,
} from 'lucide-react';
import { CUE_CATEGORIES, type CueCardEntry, type Part1Entry } from '@/content';
import { topicStyle, type TopicKey } from '@/graphics/art';

export type CueCategory = (typeof CUE_CATEGORIES)[number];

/* ------------------------------------------------------------------ Part 1 topic looks */

export interface TopicLook {
  icon: LucideIcon;
  /** Gradient stops borrowed from the content topic palette, so colours match the rest of the app. */
  from: string;
  to: string;
}

/** Part 1 id (without "p1-") -> pictogram and the content topic whose hue it borrows. */
const LOOKS: Record<string, readonly [LucideIcon, TopicKey]> = {
  work: [Briefcase, 'work'], study: [GraduationCap, 'education'], hometown: [Building2, 'cities'],
  'your-home': [House, 'housing'], 'the-area': [MapPinned, 'cities'], 'daily-routine': [Clock, 'lifestyle'],
  weather: [CloudSun, 'nature'], music: [Music, 'arts'], reading: [BookOpen, 'education'], sleep: [Moon, 'psychology'],
  'public-transport': [Bus, 'transport'], shopping: [ShoppingBag, 'economy'], food: [UtensilsCrossed, 'food'],
  sport: [Dumbbell, 'sport'], 'mobile-phones': [Smartphone, 'technology'], 'social-media': [Share2, 'media'],
  art: [Palette, 'arts'], colours: [Paintbrush, 'arts'], numbers: [Hash, 'science'], maps: [Map, 'travel'],
  pets: [PawPrint, 'nature'], plants: [Sprout, 'environment'], neighbours: [Users, 'society'],
  festivals: [PartyPopper, 'culture'], holidays: [Plane, 'travel'], friends: [Smile, 'society'], family: [Users, 'family'],
  clothes: [Shirt, 'lifestyle'], photography: [Camera, 'arts'], films: [Clapperboard, 'media'], television: [Tv, 'media'],
  'the-news': [Newspaper, 'media'], weekends: [CalendarDays, 'lifestyle'], mornings: [Sunrise, 'lifestyle'],
  'time-management': [Hourglass, 'work'], patience: [Hourglass, 'psychology'], noise: [Volume2, 'cities'],
  concentration: [Focus, 'psychology'], memory: [Brain, 'psychology'], handwriting: [PenLine, 'education'],
  'learning-languages': [Languages, 'language'], museums: [Landmark, 'history'], parks: [Trees, 'nature'],
  walking: [Footprints, 'health'], cycling: [Bike, 'transport'], swimming: [Waves, 'sport'], 'the-sky': [Telescope, 'space'],
  rain: [CloudRain, 'nature'], seasons: [Leaf, 'environment'], birthdays: [Cake, 'family'], gifts: [Gift, 'culture'],
  snacks: [Cookie, 'food'], tea: [Coffee, 'food'], breakfast: [Croissant, 'food'], housework: [Sofa, 'housing'],
  furniture: [Sofa, 'housing'], emails: [Mail, 'communication'], apps: [AppWindow, 'technology'],
  computers: [Laptop, 'technology'], teachers: [School, 'education'], 'school-subjects': [BookOpen, 'education'],
  childhood: [Dices, 'family'], games: [Gamepad2, 'lifestyle'], laughing: [Laugh, 'psychology'],
  'being-bored': [Meh, 'psychology'], 'staying-up-late': [MoonStar, 'lifestyle'], 'crowded-places': [Users, 'cities'],
  taxis: [CarTaxiFront, 'transport'], boats: [Sailboat, 'travel'], trees: [TreePine, 'nature'],
  mountains: [Mountain, 'nature'], 'the-sea': [Waves, 'nature'], 'the-countryside': [Trees, 'environment'],
  'city-life': [Building2, 'cities'], 'old-buildings': [Castle, 'history'], 'street-markets': [Store, 'economy'],
  advertisements: [Megaphone, 'media'], singing: [MicVocal, 'arts'], dancing: [Music, 'culture'],
  'musical-instruments': [Guitar, 'arts'], drawing: [PenLine, 'arts'], 'collecting-things': [Gem, 'lifestyle'],
  'helping-others': [HandHeart, 'society'], 'being-polite': [Smile, 'culture'], names: [MessageCircle, 'language'],
  shoes: [Footprints, 'lifestyle'], bags: [ShoppingBag, 'lifestyle'], sunglasses: [Glasses, 'lifestyle'],
  chocolate: [Candy, 'food'], water: [Droplets, 'environment'], fruit: [Apple, 'food'], cooking: [ChefHat, 'food'],
  keys: [KeyRound, 'housing'], mirrors: [Scan, 'lifestyle'], science: [FlaskConical, 'science'],
  history: [ScrollText, 'history'], libraries: [Library, 'education'], picnics: [Sandwich, 'food'],
  concerts: [Ticket, 'arts'], zoos: [Rabbit, 'nature'], sharing: [Handshake, 'society'], advice: [Lightbulb, 'psychology'],
  smiling: [Smile, 'psychology'], jewellery: [Gem, 'lifestyle'], volunteering: [HandHeart, 'society'],
  celebrities: [Star, 'media'], robots: [Bot, 'technology'], scenery: [Mountain, 'travel'],
  'rivers-and-lakes': [Waves, 'environment'], 'spending-money': [Wallet, 'economy'], 'watches-and-clocks': [Watch, 'lifestyle'],
  restaurants: [UtensilsCrossed, 'food'], running: [Footprints, 'sport'],
  driving: [CarFront, 'transport'], hairstyles: [Scissors, 'lifestyle'], smells: [Flower, 'lifestyle'],
  'fixing-things': [Hammer, 'technology'], camping: [Tent, 'travel'], fishing: [FishingHook, 'nature'],
  bridges: [Bridge, 'cities'], rules: [Gavel, 'society'], flying: [PlaneTakeoff, 'travel'],
  hats: [Crown, 'lifestyle'], umbrellas: [Umbrella, 'nature'], 'letters-and-postcards': [Mail, 'communication'],
  'pens-and-stationery': [Pencil, 'education'], headphones: [Headphones, 'technology'], toys: [ToyBrick, 'family'],
  'being-on-time': [AlarmClock, 'work'], 'making-plans': [CalendarCheck, 'lifestyle'], relaxing: [Armchair, 'health'],
  islands: [TreePalm, 'travel'], beaches: [Shell, 'travel'], deserts: [Sun, 'environment'], cafes: [Coffee, 'food'],
  'theme-parks': [FerrisWheel, 'lifestyle'], farms: [Tractor, 'environment'], gyms: [Dumbbell, 'health'],
  'wild-animals': [Squirrel, 'nature'], puzzles: [Puzzle, 'psychology'],
  flowers: [Flower2, 'nature'], napping: [BedSingle, 'health'], birds: [Bird, 'nature'], fireworks: [Sparkles, 'culture'],
  'cakes-and-desserts': [CakeSlice, 'food'], dreams: [CloudMoon, 'psychology'], dictionaries: [BookA, 'language'],
  't-shirts': [Shirt, 'lifestyle'], diaries: [NotebookPen, 'communication'],
};

/** Words in a topic name that point at a look, for ids the table does not know yet. */
const KEYWORDS: readonly (readonly [RegExp, LucideIcon, TopicKey])[] = [
  [/music|song|sing/i, Music, 'arts'], [/book|read/i, BookOpen, 'education'], [/food|cook|eat|meal/i, UtensilsCrossed, 'food'],
  [/sport|exercise|game/i, Dumbbell, 'sport'], [/travel|holiday|trip/i, Plane, 'travel'], [/phone|app|computer|internet|tech/i, Smartphone, 'technology'],
  [/home|house|flat/i, House, 'housing'], [/school|study|teach|learn/i, GraduationCap, 'education'], [/work|job/i, Briefcase, 'work'],
  [/friend|family|people|neighbour/i, Users, 'society'], [/weather|rain|sun|sky/i, CloudSun, 'nature'], [/tree|park|garden|nature|animal/i, Trees, 'nature'],
  [/art|paint|draw|photo/i, Palette, 'arts'], [/film|tv|television|news|media/i, Tv, 'media'],
];

const FALLBACK: readonly [LucideIcon, TopicKey] = [MessageCircle, 'communication'];

/** Pictogram and colours for a Part 1 topic; unknown topics are matched by keyword, then get a speech bubble. */
export function part1Look(id: string, topic = ''): TopicLook {
  const key = id.replace(/^p1-/, '');
  const known = Object.hasOwn(LOOKS, key) ? LOOKS[key] : undefined;
  const match = known ?? KEYWORDS.find(([re]) => re.test(topic) || re.test(key))?.slice(1);
  const [icon, hue] = (match as readonly [LucideIcon, TopicKey] | undefined) ?? FALLBACK;
  const { from, to } = topicStyle(hue);
  return { icon, from, to };
}

/** Core frames first (examiners nearly always open with one), then the rest in bank order. */
export function sortPart1<T extends Pick<Part1Entry, 'frame'>>(entries: readonly T[]): T[] {
  return [...entries.filter((e) => e.frame === 'core'), ...entries.filter((e) => e.frame !== 'core')];
}

/** Case-insensitive search over topic names (all words must match). */
export function filterPart1<T extends Pick<Part1Entry, 'topic'>>(entries: readonly T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...entries];
  return entries.filter((e) => words.every((w) => e.topic.toLowerCase().includes(w)));
}

/* ------------------------------------------------------------------ Part 2 categories */

export interface CategoryMeta {
  label: string;
  icon: LucideIcon;
}

export const CUE_CATEGORY_META: Record<CueCategory, CategoryMeta> = {
  person: { label: 'People', icon: User },
  place: { label: 'Places', icon: MapPin },
  object: { label: 'Objects', icon: Package },
  event: { label: 'Events', icon: PartyPopper },
  experience: { label: 'Experiences', icon: Sparkles },
  activity: { label: 'Activities', icon: Bike },
  media: { label: 'Media', icon: Film },
  plan: { label: 'Plans', icon: CalendarCheck },
  skill: { label: 'Skills', icon: Wrench },
  decision: { label: 'Decisions', icon: Split },
};

export function isCueCategory(value: string): value is CueCategory {
  return (CUE_CATEGORIES as readonly string[]).includes(value);
}

export function categoryMeta(category: string): CategoryMeta {
  return isCueCategory(category) ? CUE_CATEGORY_META[category] : { label: 'Other', icon: Sparkles };
}

export interface CueGroup<T> {
  category: string;
  label: string;
  items: T[];
}

/** Cue cards grouped by category in the canonical order; unknown categories go last; empty groups are dropped. */
export function groupCueCards<T extends Pick<CueCardEntry, 'category'>>(entries: readonly T[]): CueGroup<T>[] {
  const order = [...CUE_CATEGORIES, ...new Set(entries.map((e) => e.category).filter((c) => !isCueCategory(c)))];
  return order
    .map((category) => ({ category, label: categoryMeta(category).label, items: entries.filter((e) => e.category === category) }))
    .filter((g) => g.items.length > 0);
}

/** "Describe a teacher who ..." -> "a teacher who ..." (for the examiner's Part 3 introduction). */
export function cueSubject(title: string): string {
  const trimmed = title.trim().replace(/[.!?]+$/, '');
  const m = /^(describe|talk about|tell me about)\s+(.*)$/i.exec(trimmed);
  return m?.[2] ? m[2] : lowerFirst(trimmed);
}

/** Lower-case the first letter unless the word is an acronym ("TV", "UK"). */
export function lowerFirst(text: string): string {
  if (!text) return text;
  const first = text.split(/\s+/)[0] ?? '';
  if (first.length > 1 && first === first.toUpperCase() && /[A-Z]/.test(first)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

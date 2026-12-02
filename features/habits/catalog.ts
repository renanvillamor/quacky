/**
 * The habits people can track. The ids are stored (on the phone and in Supabase) and
 * must match the habit_streaks_kind check (latest: supabase/migrations/*_800_habit_sexual_activity.sql).
 * The order here is the order tiles appear on the dashboard.
 */
export const HABIT_KINDS = [
  'sweets',
  'soft_drinks',
  'alcohol',
  'refined_carbs',
  'sugary_drinks',
  'junk_food',
  'late_snacks',
  'smoking',
  'sexual_activity',
] as const;

export type HabitKind = (typeof HABIT_KINDS)[number];

export interface HabitInfo {
  /** What is being cut out, as a tile title. */
  label: string;
  /** Lowercase, for sentences: "Had alcohol?" */
  noun: string;
  /** What counts, so people know when to reset. */
  examples: string;
}

export const HABITS: Record<HabitKind, HabitInfo> = {
  sugary_drinks: { label: 'Sugary drinks', noun: 'a sugary drink', examples: 'Juice, sweet tea, milk tea, energy drinks' },
  soft_drinks: { label: 'Softdrinks', noun: 'a softdrink', examples: 'Soda and cola, diet ones included' },
  alcohol: { label: 'Alcohol', noun: 'alcohol', examples: 'Beer, wine, spirits' },
  sweets: { label: 'Sweets', noun: 'sweets', examples: 'Candy, chocolate, desserts' },
  refined_carbs: {
    label: 'Refined carbs',
    noun: 'refined carbs',
    examples: 'White bread, pastries, pasta, white rice',
  },
  junk_food: { label: 'Junk food', noun: 'junk food', examples: 'Chips, fries, burgers, instant noodles' },
  late_snacks: { label: 'Late-night snacks', noun: 'a late-night snack', examples: 'Eating after dinner' },
  smoking: { label: 'Smoking', noun: 'a smoke', examples: 'Cigarettes and vapes' },
  sexual_activity: { label: 'Sexual activity', noun: 'any sexual activity', examples: 'Sex and masturbation' },
};

export const isHabitKind = (v: string): v is HabitKind => (HABIT_KINDS as readonly string[]).includes(v);

/** Tracked automatically the first time the dashboard loads (each only once, ever). */
export const DEFAULT_HABITS: readonly HabitKind[] = ['sweets', 'soft_drinks', 'alcohol', 'refined_carbs'];

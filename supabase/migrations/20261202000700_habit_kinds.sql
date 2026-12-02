-- Adds the "refined_carbs" habit (white bread, pastries, pasta, white rice).
-- Keep in step with HABIT_KINDS in features/habits/catalog.ts.

alter table public.habit_streaks drop constraint habit_streaks_kind;
alter table public.habit_streaks add constraint habit_streaks_kind check (
  kind in ('sugary_drinks', 'soft_drinks', 'alcohol', 'sweets', 'refined_carbs', 'junk_food', 'late_snacks', 'smoking')
);

-- Adds the "sexual_activity" habit (sex and masturbation).
-- Keep in step with HABIT_KINDS in features/habits/catalog.ts.

alter table public.habit_streaks drop constraint habit_streaks_kind;
alter table public.habit_streaks add constraint habit_streaks_kind check (
  kind in (
    'sugary_drinks', 'soft_drinks', 'alcohol', 'sweets', 'refined_carbs',
    'junk_food', 'late_snacks', 'smoking', 'sexual_activity'
  )
);

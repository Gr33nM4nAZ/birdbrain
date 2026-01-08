-- Create social_share_fragments table for Mad-Lib 2.0 engine
CREATE TABLE public.social_share_fragments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'NEW_BIRD_SEXED_TAGGED', 'BIRD_SICK', 'BIRD_HEALS',
    'BIRD_FOR_SALE', 'BIRD_FIRST_EGG', 'HATCH_REVEAL', 'OTHER'
  )),
  tone TEXT NOT NULL CHECK (tone IN (
    'ENTHUSIASTIC', 'SCIENTIFIC', 'FUNNY', 'PROUD', 'NEUTRAL'
  )),
  fragment_type TEXT NOT NULL CHECK (fragment_type IN (
    'OPENER', 'DETAIL', 'CLOSER'
  )),
  text_template TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.social_share_fragments ENABLE ROW LEVEL SECURITY;

-- Public read access (fragments are system content)
CREATE POLICY "Anyone can read fragments"
ON public.social_share_fragments
FOR SELECT
USING (true);

-- Seed initial fragments

-- BIRD_FIRST_EGG + ENTHUSIASTIC
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'OPENER', 'Guess what just happened on our farm!'),
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'OPENER', 'BIG NEWS from the coop! 🎉'),
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'DETAIL', '[BIRD_NAME] laid its first [EGG_COLOR] egg!'),
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'DETAIL', 'Our [BREED_NAME] [BIRD_NAME] just gave us the most beautiful [EGG_COLOR] egg!'),
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'CLOSER', 'We are SO proud! 🥚✨ #FirstEgg #FarmLife'),
('BIRD_FIRST_EGG', 'ENTHUSIASTIC', 'CLOSER', 'The egg basket is officially growing! #ChickenKeeper');

-- BIRD_FIRST_EGG + FUNNY
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_FIRST_EGG', 'FUNNY', 'OPENER', 'Well, folks, it finally happened...'),
('BIRD_FIRST_EGG', 'FUNNY', 'OPENER', 'Breaking news from the backyard! 🐔'),
('BIRD_FIRST_EGG', 'FUNNY', 'DETAIL', '[BIRD_NAME] figured out what she''s supposed to do and dropped a [EGG_COLOR] egg!'),
('BIRD_FIRST_EGG', 'FUNNY', 'DETAIL', 'After weeks of freeloading, [BIRD_NAME] finally paid rent with a [EGG_COLOR] egg!'),
('BIRD_FIRST_EGG', 'FUNNY', 'CLOSER', 'Our [BREED_NAME] is officially in business! #ChickenLife'),
('BIRD_FIRST_EGG', 'FUNNY', 'CLOSER', 'About time! The feed bill was getting out of hand 😂');

-- BIRD_FIRST_EGG + PROUD
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_FIRST_EGG', 'PROUD', 'OPENER', 'A milestone worth celebrating!'),
('BIRD_FIRST_EGG', 'PROUD', 'DETAIL', '[BIRD_NAME], our beautiful [BREED_NAME], has laid her first [EGG_COLOR] egg.'),
('BIRD_FIRST_EGG', 'PROUD', 'CLOSER', 'So grateful for this journey. #BackyardChickens');

-- NEW_BIRD_SEXED_TAGGED + PROUD
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'OPENER', 'Introducing the newest member of [FARM_NAME]!'),
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'OPENER', 'Welcome to the flock! 🐣'),
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'DETAIL', 'Meet [BIRD_NAME], a gorgeous [COLOR_DESCRIPTION] [BREED_NAME].'),
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'DETAIL', 'Say hello to [BIRD_NAME] — a stunning [SEX] [BREED_NAME] with [COLOR_DESCRIPTION] plumage.'),
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'CLOSER', 'Already strutting around like they own the place! #FarmLife'),
('NEW_BIRD_SEXED_TAGGED', 'PROUD', 'CLOSER', 'Can''t wait to watch this one grow! #NewAddition');

-- NEW_BIRD_SEXED_TAGGED + ENTHUSIASTIC
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('NEW_BIRD_SEXED_TAGGED', 'ENTHUSIASTIC', 'OPENER', 'NEW BIRD ALERT! 🚨🐔'),
('NEW_BIRD_SEXED_TAGGED', 'ENTHUSIASTIC', 'DETAIL', 'Everyone meet [BIRD_NAME]! This adorable [BREED_NAME] just joined [FARM_NAME]!'),
('NEW_BIRD_SEXED_TAGGED', 'ENTHUSIASTIC', 'CLOSER', 'We are SO excited! Follow along for updates! #FlockGoals');

-- NEW_BIRD_SEXED_TAGGED + FUNNY
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('NEW_BIRD_SEXED_TAGGED', 'FUNNY', 'OPENER', 'Oops, we did it again... 🙈'),
('NEW_BIRD_SEXED_TAGGED', 'FUNNY', 'DETAIL', 'Meet [BIRD_NAME], the [BREED_NAME] that looked at us with those eyes at the feed store. We had no choice.'),
('NEW_BIRD_SEXED_TAGGED', 'FUNNY', 'CLOSER', 'Yes, we know we said no more birds. No, we don''t care. #ChickenMath');

-- HATCH_REVEAL + ENTHUSIASTIC
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('HATCH_REVEAL', 'ENTHUSIASTIC', 'OPENER', 'HATCH DAY SUCCESS! 🐣🎉'),
('HATCH_REVEAL', 'ENTHUSIASTIC', 'DETAIL', 'We have [HATCH_COUNT] adorable [BREED_NAME] chicks from our latest batch!'),
('HATCH_REVEAL', 'ENTHUSIASTIC', 'CLOSER', 'The peeping is SO loud and we LOVE it! #HatchDay #BabyChicks');

-- HATCH_REVEAL + PROUD
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('HATCH_REVEAL', 'PROUD', 'OPENER', 'Our incubator worked its magic!'),
('HATCH_REVEAL', 'PROUD', 'DETAIL', 'Thrilled to announce [HATCH_COUNT] healthy [BREED_NAME] chicks have hatched.'),
('HATCH_REVEAL', 'PROUD', 'CLOSER', 'From egg to fluff in 21 days. Nature is amazing. #Hatching');

-- BIRD_FOR_SALE + NEUTRAL
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_FOR_SALE', 'NEUTRAL', 'OPENER', 'Looking for a new home:'),
('BIRD_FOR_SALE', 'NEUTRAL', 'DETAIL', '[BIRD_NAME] is a [SEX] [BREED_NAME], [AGE] old. [COLOR_DESCRIPTION] coloring.'),
('BIRD_FOR_SALE', 'NEUTRAL', 'CLOSER', 'Serious inquiries only. Located at [FARM_NAME]. #BirdsForSale');

-- BIRD_FOR_SALE + ENTHUSIASTIC
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_FOR_SALE', 'ENTHUSIASTIC', 'OPENER', 'One of our beautiful birds is ready for their forever home! 🏠'),
('BIRD_FOR_SALE', 'ENTHUSIASTIC', 'DETAIL', '[BIRD_NAME] is a fantastic [BREED_NAME] with gorgeous [COLOR_DESCRIPTION] feathers!'),
('BIRD_FOR_SALE', 'ENTHUSIASTIC', 'CLOSER', 'DM us if you''re interested in adding this beauty to your flock! #ChickensForSale');

-- BIRD_SICK + NEUTRAL
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_SICK', 'NEUTRAL', 'OPENER', 'Sending healing vibes to our girl.'),
('BIRD_SICK', 'NEUTRAL', 'DETAIL', '[BIRD_NAME] our [BREED_NAME] isn''t feeling well today.'),
('BIRD_SICK', 'NEUTRAL', 'CLOSER', 'Any tips from fellow chicken keepers are welcome. #ChickenHealth');

-- BIRD_HEALS + ENTHUSIASTIC
INSERT INTO public.social_share_fragments (event_type, tone, fragment_type, text_template) VALUES
('BIRD_HEALS', 'ENTHUSIASTIC', 'OPENER', 'RECOVERY UPDATE! 🙌'),
('BIRD_HEALS', 'ENTHUSIASTIC', 'DETAIL', '[BIRD_NAME] is back to her old self! Our [BREED_NAME] is healthy again!'),
('BIRD_HEALS', 'ENTHUSIASTIC', 'CLOSER', 'Thank you to everyone who sent good vibes! #HealthyChicken');
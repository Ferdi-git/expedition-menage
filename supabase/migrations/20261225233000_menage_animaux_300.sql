-- 85 animaux de plus (300 en tout, dont 50 petites bêtes) et 7 pages. Mêmes listes que dans animaux.js, faits.js et cartes.js.
insert into public.menage_animaux (cle, groupe, rang) values
  ('fourmi', 'i', 3), ('moustique', 'i', 2), ('mouche', 'i', 2), ('syrphe', 'i', 1), ('morpho', 'i', 3), ('paonjour', 'i', 2),
  ('machaon', 'i', 2), ('sphinx', 'i', 1), ('actias', 'i', 1), ('rhino', 'i', 2), ('lucane', 'i', 2), ('cetoine', 'i', 1),
  ('hanneton', 'i', 1), ('charancon', 'i', 1), ('phasme', 'i', 2), ('sauterelle', 'i', 2), ('sautfeuille', 'i', 1), ('grillon', 'i', 2),
  ('frelon', 'i', 2), ('sauteuse', 'i', 2), ('argiope', 'i', 1), ('veuve', 'i', 2), ('crabespider', 'i', 1), ('scolopendre', 'i', 1),
  ('scutigere', 'i', 1), ('millepattes', 'i', 2), ('cloporte', 'i', 1), ('punaise', 'i', 1), ('limace', 'i', 2), ('chenille', 'i', 2),
  ('luciole', 'i', 2), ('ephemere', 'i', 1), ('cafard', 'i', 2), ('hamster', 'm', 4), ('mulot', 'm', 2), ('rat', 'm', 3),
  ('castor', 'm', 3), ('taupe', 'm', 2), ('morse', 'e', 3), ('fennec', 'm', 3), ('sanglier', 'm', 3), ('belette', 'm', 2),
  ('loutremer', 'e', 3), ('glouton', 'm', 1), ('mouflon', 'm', 2), ('bouquetin', 'm', 2), ('buffle', 'm', 2), ('poney', 'm', 4),
  ('chinchilla', 'm', 2), ('loris', 'm', 1), ('ornitho', 'm', 3), ('pigeon', 'o', 3), ('mouette', 'o', 3), ('hirondelle', 'o', 2),
  ('oie', 'o', 3), ('corbeau', 'o', 2), ('effraie', 'o', 3), ('harfang', 'o', 4), ('perruche', 'o', 3), ('inseparable', 'o', 2),
  ('vautour', 'o', 2), ('albatros', 'o', 2), ('coq', 'o', 3), ('pintade', 'o', 1), ('kiwi', 'o', 2), ('poissonrouge', 'e', 3),
  ('koi', 'e', 2), ('crabe', 'e', 3), ('bernard', 'e', 2), ('crevette', 'e', 2), ('globe', 'e', 2), ('anemone', 'e', 1),
  ('mandarinp', 'e', 1), ('piranha', 'e', 2), ('grenouille', 'r', 3), ('crapaud', 'r', 2), ('cobra', 'r', 4), ('boa', 'r', 2),
  ('gecko', 'r', 2), ('lezard', 'r', 2), ('pogona', 'r', 2), ('basilic', 'r', 1), ('vipere', 'r', 2), ('tortueb', 'r', 2),
  ('alligator', 'r', 3)
on conflict do nothing;
insert into public.menage_faits (cle, poids, vitesse, vie) values                  -- kg, km/h, années
  ('fourmi', 0.00001, 0.3, 2), ('moustique', 0.0000025, 2.5, 0.1), ('mouche', 0.00003, 8, 0.1), ('syrphe', 0.00005, 12, 0.1), ('morpho', 0.0005, 12, 0.3), ('paonjour', 0.0003, 15, 0.9),
  ('machaon', 0.0004, 15, 0.1), ('sphinx', 0.001, 30, 0.1), ('actias', 0.001, 10, 0.03), ('rhino', 0.005, 8, 3), ('lucane', 0.006, 6, 5), ('cetoine', 0.001, 10, 2),
  ('hanneton', 0.001, 9, 4), ('charancon', 0.0001, 1, 1), ('phasme', 0.005, 1, 1), ('sauterelle', 0.002, 10, 0.5), ('sautfeuille', 0.003, 6, 0.6), ('grillon', 0.001, 4, 0.3),
  ('frelon', 0.0005, 24, 0.5), ('sauteuse', 0.0001, 3, 1), ('argiope', 0.0005, 1, 1), ('veuve', 0.001, 1, 2), ('crabespider', 0.0002, 0.5, 1.5), ('scolopendre', 0.01, 1.8, 7),
  ('scutigere', 0.0003, 1.5, 5), ('millepattes', 0.01, 0.2, 7), ('cloporte', 0.0001, 0.1, 3), ('punaise', 0.0001, 3, 1), ('limace', 0.01, 0.01, 1.5), ('chenille', 0.002, 0.05, 0.1),
  ('luciole', 0.00005, 2, 1.5), ('ephemere', 0.00005, 3, 1), ('cafard', 0.001, 5, 1), ('hamster', 0.13, 8, 2.5), ('mulot', 0.02, 13, 2), ('rat', 0.35, 13, 3),
  ('castor', 20, 35, 12), ('taupe', 0.1, 4, 4), ('morse', 1000, 35, 35), ('fennec', 1.2, 40, 11), ('sanglier', 80, 48, 10), ('belette', 0.06, 25, 3),
  ('loutremer', 30, 9, 15), ('glouton', 14, 48, 10), ('mouflon', 90, 50, 12), ('bouquetin', 80, 40, 16), ('buffle', 650, 57, 20), ('poney', 300, 45, 28),
  ('chinchilla', 0.6, 24, 12), ('loris', 0.2, 3, 14), ('ornitho', 1.5, 8, 15), ('pigeon', 0.33, 90, 5), ('mouette', 0.3, 60, 15), ('hirondelle', 0.02, 65, 4),
  ('oie', 5, 60, 20), ('corbeau', 1.2, 70, 15), ('effraie', 0.35, 80, 5), ('harfang', 2, 80, 10), ('perruche', 0.035, 55, 8), ('inseparable', 0.05, 55, 15),
  ('vautour', 8, 80, 30), ('albatros', 3, 90, 45), ('coq', 3, 15, 7), ('pintade', 1.3, 35, 12), ('kiwi', 2.5, 19, 30), ('poissonrouge', 0.2, 5, 12),
  ('koi', 6, 12, 35), ('crabe', 0.2, 5, 8), ('bernard', 0.05, 0.2, 15), ('crevette', 0.01, 10, 3), ('globe', 3, 8, 10), ('anemone', 0.3, 0.0001, 50),
  ('mandarinp', 0.02, 1, 10), ('piranha', 1, 25, 10), ('grenouille', 0.05, 8, 7), ('crapaud', 0.1, 3, 10), ('cobra', 2, 19, 20), ('boa', 15, 1.6, 25),
  ('gecko', 0.06, 15, 10), ('lezard', 0.006, 11, 7), ('pogona', 0.4, 14, 10), ('basilic', 0.2, 11, 8), ('vipere', 0.15, 3, 12), ('tortueb', 1.5, 2, 30),
  ('alligator', 250, 32, 45)
on conflict do nothing;
insert into public.menage_moments (cle, moment) values
  ('morse', 'hiver'), ('harfang', 'hiver'), ('glouton', 'hiver'), ('effraie', 'nuit'), ('fennec', 'nuit'), ('loris', 'nuit'),
  ('luciole', 'nuit'), ('actias', 'nuit'), ('coq', 'matin'), ('hirondelle', 'matin')
on conflict do nothing;
insert into public.menage_collections (id, cle) values
  ('papillons', 'monarque'), ('papillons', 'morpho'), ('papillons', 'machaon'), ('papillons', 'paonjour'), ('papillons', 'sphinx'), ('papillons', 'actias'),
  ('carapaces', 'rhino'), ('carapaces', 'lucane'), ('carapaces', 'cetoine'), ('carapaces', 'hanneton'), ('carapaces', 'charancon'), ('carapaces', 'luciole'),
  ('frissons', 'veuve'), ('frissons', 'sauteuse'), ('frissons', 'argiope'), ('frissons', 'crabespider'), ('frissons', 'scolopendre'), ('frissons', 'scorpion'),
  ('canape', 'cafard'), ('canape', 'cloporte'), ('canape', 'scutigere'), ('canape', 'mouche'), ('canape', 'moustique'), ('canape', 'millepattes'),
  ('bassecour', 'coq'), ('bassecour', 'oie'), ('bassecour', 'pintade'), ('bassecour', 'pigeon'), ('bassecour', 'canard'), ('bassecour', 'dindon'),
  ('reptiles', 'cobra'), ('reptiles', 'boa'), ('reptiles', 'alligator'), ('reptiles', 'gecko'), ('reptiles', 'pogona'), ('reptiles', 'vipere'),
  ('montagne', 'bouquetin'), ('montagne', 'mouflon'), ('montagne', 'glouton'), ('montagne', 'belette'), ('montagne', 'vautour'), ('montagne', 'marmotte')
on conflict do nothing;

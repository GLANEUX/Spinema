import type { IconName } from '../components/icons';

export type HelpTopic = 'a-voir' | 'categories' | 'piocher' | 'rechercher' | 'moi';

/** What Bobine says of each page: a title, then its keys, with the icons they carry there. */
export const HELP: Record<HelpTopic, { title: string; lines: readonly [IconName, string][] }> = {
  'a-voir': {
    title: 'Ici, c’est ta liste',
    lines: [
      ['cassette', 'Touche un film pour ouvrir sa fiche.'],
      ['tranches', 'Affiche tes films en affiches ou en tranches.'],
      ['trier', 'Trie-les par date d’ajout, titre, durée, note ou année.'],
    ],
  },
  categories: {
    title: 'Ici, tu ranges tes films',
    lines: [
      [
        'categories',
        'Un carton, c’est un groupe de films à toi, par exemple «\u00a0Soirée doudou\u00a0».',
      ],
      ['baguette', '«\u00a0Automatiques\u00a0» les range sans toi, par genre ou par durée.'],
      ['piocher', 'Ouvre un carton pour piocher dedans.'],
    ],
  },
  piocher: {
    title: 'Ici, je choisis pour toi',
    lines: [
      ['avoir', '«\u00a0À voir\u00a0»\u00a0: je pioche dans ta liste.'],
      ['categories', '«\u00a0Un carton\u00a0»\u00a0: je pioche dans celui que tu veux.'],
      ['surprise', '«\u00a0Surprise\u00a0»\u00a0: je sors un film qui n’est pas dans ta liste.'],
      ['telecommande', '«\u00a0Réglages\u00a0»\u00a0: tu choisis la durée, l’âge et les genres.'],
    ],
  },
  rechercher: {
    title: 'Ici, c’est le vidéo-club',
    lines: [
      ['rechercher', 'Tape un titre, ou fais glisser les rayons.'],
      ['plus', 'Touche le + d’une affiche\u00a0: le film va dans «\u00a0À voir\u00a0».'],
      ['aime', '«\u00a0Pour toi\u00a0» suit tes goûts. Dis-moi quels films tu as aimés\u00a0!'],
    ],
  },
  moi: {
    title: 'Ici, c’est chez toi',
    lines: [
      ['vu', 'Retrouve tes films déjà vus et ceux que tu as aimés.'],
      ['ecriture', 'Dans «\u00a0Réglages\u00a0», rends l’app plus lisible ou plus calme.'],
      ['compte', 'Dans «\u00a0Mon compte\u00a0», change ton mot de passe ou déconnecte-toi.'],
    ],
  },
};

/** « Toutes les questions », and what Bobine answers. */
export const QUESTIONS: readonly [question: string, answer: string][] = [
  [
    'Comment piocher un film\u00a0?',
    'Va dans «\u00a0Piocher\u00a0», choisis où, puis touche le gros bouton. Il ne te plaît pas\u00a0? Touche «\u00a0Un autre\u00a0».',
  ],
  [
    'Comment ajouter un film\u00a0?',
    'Dans «\u00a0Rechercher\u00a0», touche le + d’une affiche. Tu peux aussi ouvrir sa fiche et toucher «\u00a0À voir\u00a0».',
  ],
  [
    'C’est quoi, un carton\u00a0?',
    'Un groupe de films que tu ranges ensemble, par exemple «\u00a0Soirée doudou\u00a0». Tu les crées dans «\u00a0Catégories\u00a0», et un film peut aller dans plusieurs cartons.',
  ],
  [
    'Je ne veux pas de film trop long',
    'Dans «\u00a0Piocher\u00a0», touche «\u00a0Réglages\u00a0» et choisis une durée maximum. Je ne sortirai rien de plus long.',
  ],
  [
    'Où sont mes films déjà vus\u00a0?',
    'Dans «\u00a0Moi\u00a0», touche «\u00a0Mes films déjà vus\u00a0». Un film s’y range quand tu touches «\u00a0Je l’ai vu\u00a0» sur sa fiche.',
  ],
  [
    'Pourquoi un film n’apparaît pas\u00a0?',
    'Je cache les films interdits à ton âge. S’il n’est pas dans «\u00a0Rechercher\u00a0», essaie aussi son titre original. S’il ne sort jamais de la machine, regarde tes réglages dans «\u00a0Piocher\u00a0».',
  ],
  [
    'J’ai du mal à lire l’écriture',
    'Dans «\u00a0Moi\u00a0», ouvre «\u00a0Réglages\u00a0» et allume «\u00a0Écriture simple\u00a0». Pour des lettres plus grandes, agrandis le texte dans les réglages de ton téléphone\u00a0: je le suis.',
  ],
];

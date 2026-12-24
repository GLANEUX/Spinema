/**
 * Spinema's own icon bank: one path per icon on a 24 × 24 grid, drawn with a 2.3 stroke.
 * One icon, one meaning: never use the same drawing for two different things.
 */
export const ICONS = {
  /** À voir */
  avoir: 'M3.2 4H8v16H3.2zM8 4h4.8v16H8zM14.7 5.3l4.1-1.2 3.6 14.7-4.2 1.1z',
  /** Catégories */
  categories: 'M3 9l2.5-5h13L21 9v11H3zM3 9h18M12 4v5',
  /** Piocher */
  piocher:
    'M5.4 7h13.2a2.6 2.6 0 0 1 2.6 2.6v7.2a2.6 2.6 0 0 1 -2.6 2.6h-13.2a2.6 2.6 0 0 1 -2.6 -2.6v-7.2a2.6 2.6 0 0 1 2.6 -2.6zM8 2.6l4 4.2 4-4.2M7.5 22h9',
  /** Rechercher */
  rechercher: 'M3.3 10.3a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM15.6 15.6 21.2 21.2',
  /** Moi */
  moi: 'M7.8 7.4a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0 -8.4 0zM3.6 21c.5-4.6 3.7-7 8.4-7s7.9 2.4 8.4 7z',
  /** Affiches */
  affiches: 'M4 3.5h6.5v8H4zM13.5 3.5H20v8h-6.5zM4 14.5h6.5v6H4zM13.5 14.5H20v6h-6.5z',
  /** Tranches */
  tranches: 'M3 3.8h18v4.6H3zM3 9.8h18v4.6H3zM3 15.8h18v4.6H3z',
  /** Trier */
  trier: 'M7 4v16M3.4 16.4 7 20l3.6-3.6M14 6h7M14 12h5M14 18h3',
  /** Filtrer */
  filtrer: 'M3 5h18l-7 8.4V20l-4-2v-4.6z',
  /** Changer l’ordre */
  ordre: 'M7 20V4M3.5 7.5 7 4l3.5 3.5M17 4v16M13.5 16.5 17 20l3.5-3.5',
  /** Cassette */
  cassette:
    'M4.2 4.5h15.6a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-15.6a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2zM6 14.2a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM14 14.2a2 2 0 1 0 4 0a2 2 0 1 0 -4 0zM2.5 10h19',
  /** Télécommande */
  telecommande:
    'M10.5 2h3a4 4 0 0 1 4 4v12a4 4 0 0 1 -4 4h-3a4 4 0 0 1 -4 -4v-12a4 4 0 0 1 4 -4zM10 6.5h4M10 11h.01M14 11h.01M10 14.5h.01M14 14.5h.01M10 18h.01M14 18h.01',
  /** Surprise */
  surprise:
    'M7 3.5h10a3.5 3.5 0 0 1 3.5 3.5v10a3.5 3.5 0 0 1 -3.5 3.5h-10a3.5 3.5 0 0 1 -3.5 -3.5v-10a3.5 3.5 0 0 1 3.5 -3.5zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  /** Lecture */
  lecture: 'M6.5 3.8v16.4L20 12z',
  /** Rembobiner */
  rembobiner: 'M11.3 5.5v13L3 12zM21 5.5v13L12.7 12z',
  /** Éjecter */
  ejecter: 'M12 4l8 10H4zM4 19.5h16',
  /** Je l’ai vu */
  vu: 'M2 12s3.8-6.8 10-6.8S22 12 22 12s-3.8 6.8-10 6.8S2 12 2 12zM9.2 12a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0z',
  /** Caché */
  cache: 'M2 12s3.8-6.8 10-6.8S22 12 22 12s-3.8 6.8-10 6.8S2 12 2 12zM4 20 20 4',
  /** Mettre en carton */
  carton: 'M3 9l2.5-5h13L21 9v11H3zM3 9h18M12 11.9v5.5M9.25 14.65h5.5',
  /** Nouveau */
  nouveau: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  /** Époque */
  oublie: 'M6 3h12M6 21h12M7.5 3c0 5 9 6 9 9s-9 4-9 9M16.5 3c0 5-9 6-9 9s9 4 9 9',
  /** Titre */
  titre: 'M3 19 7.5 5 12 19M4.6 14.5h5.8M14.5 9H21l-6.5 10H21',
  /** Durée */
  duree: 'M3.2 12a8.8 8.8 0 1 0 17.6 0a8.8 8.8 0 1 0 -17.6 0zM12 7v5.4l3.6 2.1',
  /** Note */
  note: 'M12 3l2.7 5.7 6.2.8-4.5 4.3 1.1 6.2L12 17l-5.5 3 1.1-6.2L3.1 9.5l6.2-.8z',
  /** Date de sortie */
  sortie: 'M3.5 5.5h17v15h-17zM3.5 10h17M8 3v4M16 3v4',
  /** Ajouter */
  plus: 'M12 4.5v15M4.5 12h15',
  /** C’est fait */
  ok: 'M4.5 12.5l5 5L19.5 7',
  /** Fermer */
  fermer: 'M5.5 5.5l13 13M18.5 5.5l-13 13',
  /** Retour */
  retour: 'M15 4.5 7.5 12l7.5 7.5',
  /** Renommer */
  renommer: 'M4 20l1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5',
  /** Jeter */
  jeter: 'M4 6.5h16M9 6.5v-3h6v3M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6',
  /** Déconnexion */
  partir: 'M14 4H5v16h9M10.5 12H21M17.3 8.3 21 12l-3.7 3.7',
  /** E-mail */
  mail: 'M2.8 5h18.4v14H2.8zM3.5 6l8.5 7 8.5-7',
  /** Mot de passe */
  cadenas: 'M5 10.5h14v10H5zM8 10.5v-3a4 4 0 0 1 8 0v3M12 14.2v2.6',
  /** Aide */
  aide: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0zM9.3 9.3a2.8 2.8 0 1 1 4.3 2.4c-1.1.7-1.6 1.2-1.6 2.3M12 17.2h.01',
  /** Erreur */
  alerte: 'M12 3.5l10 17H2zM12 10v4.3M12 17.4h.01',
  /** Sons */
  son: 'M3.5 9.5h4l5-4.5v14l-5-4.5h-4zM16 9c1.8 1.8 1.8 4.2 0 6M18.8 6.5c3.2 3 3.2 8 0 11',
  /** Vibrations */
  vibration:
    'M10 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-4a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2zM4.5 8v8M19.5 8v8M1.8 10v4M22.2 10v4',
  /** Écriture simple */
  ecriture:
    'M2.5 18.5l5-13 5 13M4.2 14.5h6.6M14 15a3.6 3.6 0 1 0 7.2 0a3.6 3.6 0 1 0 -7.2 0zM21.2 11.2v7.5',
  /** Moins d’animations */
  calme: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0zM9.7 8.5v7M14.3 8.5v7',
  /** Remettre à zéro */
  arret: 'M12 3v8.5M6.8 6.2a8 8 0 1 0 10.4 0',
  /** Annuler */
  annuler: 'M8 5 3.5 9.5 8 14M3.5 9.5H15a5.5 5.5 0 0 1 0 11h-4',
  /** Genre */
  genre: 'M4 4h16v7.5a8 8 0 0 1-16 0zM8.7 9h.01M15.3 9h.01M8.5 13.3c2 2.2 5 2.2 7 0',
  /** Type */
  type: 'M3 5h18v14H3zM7.2 5v14M16.8 5v14M3 9.7h4.2M3 14.3h4.2M16.8 9.7H21M16.8 14.3H21',
  /** Langue */
  langue: 'M3 4h18v12h-9l-5 4.5V16H3zM8 10h.01M12 10h.01M16 10h.01',
  /** Réalisateur */
  realisateur: 'M3 10h18v10.5H3zM3.2 9.8 20 4.3l.9 2.9M8.7 8l1.5 2M14 6.3l2.2 3.7',
  /** Âge conseillé */
  age: 'M12 3l8 3v6c0 4.8-3.3 7.9-8 9.3C7.3 19.9 4 16.8 4 12V6zM8.7 12h6.6',
  /** Réglages de l’app */
  reglages:
    'M3.5 7.5H11M18.5 7.5h2M3.5 16.5h2M13 16.5h7.5M11.5 7.5a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0zM6 16.5a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0z',
  /** Mon compte */
  compte:
    'M3.2 16a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0zM11.2 12.7 20.3 3.6M15.8 8.1l3 3M18.6 5.3l1.9 1.9',
  /** À propos */
  apropos: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0zM12 11.3v5M12 7.7h.01',
  /** J’ai aimé */
  aime: 'M12 20.3C7 16.8 3 13.3 3 8.9A4.8 4.8 0 0 1 12 6.7 4.8 4.8 0 0 1 21 8.9C21 13.3 17 16.8 12 20.3z',
  /** Pas pour moi */
  pasaime:
    'M20.3 11.5c.500-.900.7-1.7.700-2.6A4.8 4.8 0 0 0 12 6.7c-.700-1.2-1.8-2-3-2.4M5 6.1a4.8 4.8 0 0 0-2 2.8c0 4.4 4 7.9 9 11.4 1.7-1.2 3.3-2.4 4.7-3.6M3.5 3.5l17 17',
  /** Automatique */
  baguette:
    'M3.3 17.6 14 6.9l3.1 3.1L6.4 20.7zM10.9 10l3.1 3.1M19 2.6v3.6M17.2 4.4h3.6M8 3.2v3.2M6.4 4.8h3.2M20 13.4v3.2M18.4 15h3.2',
} as const;

export type IconName = keyof typeof ICONS;

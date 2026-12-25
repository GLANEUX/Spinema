import type { MailTemplates } from '../mail-contract';

// Colours of the charte (design/charte-graphique.html), the same as the app (packages/shared theme).
const C = {
  wall: '#2B211A',
  wallStripe: '#30251D',
  paper: '#F7F2E6',
  ink: '#1D1B2E',
  text: '#4A443C',
  muted: '#6B6358',
  dust: '#A59B90',
  mustard: '#D9A441',
  mustardEdge: '#8C6A28',
  pin: '#6FA3A0',
  stripes: ['#A8453A', '#F08A3C', '#D9A441', '#6FA3A0'],
};
// Fonts every mail client has. No web or handwritten font: Gmail falls back to a script font.
const FONT = "'Helvetica Neue', Roboto, Arial, sans-serif";

/**
 * The striped wall, 44×4 px: 22 px of wall then 22 px of a lighter stripe. Gmail drops CSS
 * gradients but shows a background image, so the API serves this one at WALL_PATH.
 */
export const WALL_PATH = '/mail/mur.png';
export const WALL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAACwAAAAECAIAAAB6GUoNAAAAGUlEQVR42mPQVpSiEBmoylKIGEYdMZgcAQCxSEpBDYshCQAAAABJRU5ErkJggg==',
  'base64',
);

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

const paragraph = (html: string, size = 16, color = C.text) =>
  `<p style="margin:0 0 12px;font:${size}px/1.5 ${FONT};color:${color};">${html}</p>`;

/** The app's logo: four coloured bands and the SPINEMA wordmark. */
const logo =
  `<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr>` +
  `<td style="padding-right:6px;"><table role="presentation" cellpadding="0" cellspacing="0">` +
  C.stripes
    .map(
      (colour) =>
        `<tr><td style="width:22px;height:4px;background:${colour};font-size:0;line-height:0;">&nbsp;</td></tr>`,
    )
    .join('') +
  `</table></td>` +
  `<td style="font:italic 900 22px/1 ${FONT};color:${C.mustard};letter-spacing:1px;">SPINEMA</td>` +
  `</tr></table>`;

/** The app's mustard key: a block with its darker edge underneath. */
const key = (label: string, url: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 14px;"><tr>` +
  `<td align="center" style="background:${C.mustard};border-radius:6px;border-bottom:4px solid ${C.mustardEdge};">` +
  `<a href="${escapeHtml(url)}" style="display:block;padding:14px 16px;font:bold 17px ${FONT};color:${C.ink};text-decoration:none;">${label}</a>` +
  `</td></tr></table>`;

interface Memo {
  /** Short line shown by mail apps next to the subject. */
  preview: string;
  greeting: string;
  /** Already escaped. */
  paragraphs: string[];
  button?: { label: string; url: string };
  /** Small print under the button (already escaped). */
  note?: string;
  /** Why this address gets the e-mail, under the memo. */
  reason: string;
}

/**
 * A memo pinned on the striped wall, like the app's screens. Table-based with inline styles: what
 * mail clients render.
 */
function memoLayout(wallUrl: string, title: string, memo: Memo) {
  const button = memo.button
    ? key(memo.button.label, memo.button.url) +
      (memo.note ? paragraph(memo.note, 14) : '') +
      paragraph(
        `Le bouton ne marche pas ? Copie ce lien :<br /><a href="${escapeHtml(memo.button.url)}" style="color:${C.muted};font-size:11px;line-height:1.4;word-break:break-all;">${escapeHtml(memo.button.url)}</a>`,
        13,
        C.muted,
      )
    : memo.note
      ? paragraph(memo.note, 14)
      : '';
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light only" />
    <title>${title}</title>
  </head>
  <body style="margin:0;padding:0;background:${C.wall};">
    <div style="display:none;max-height:0;overflow:hidden;">${memo.preview}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.wall}" background="${wallUrl}" style="background:${C.wall} url('${wallUrl}') repeat;">
      <tr>
        <td align="center" style="padding:28px 14px 24px;">
          ${logo}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin-top:22px;">
            <tr>
              <td bgcolor="${C.paper}" style="background:${C.paper};padding:10px 20px 16px;box-shadow:0 6px 12px rgba(0,0,0,0.35);">
                <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 14px;"><tr>
                  <td style="width:14px;height:14px;border-radius:7px;background:${C.pin};border-bottom:2px solid #4E7C79;font-size:0;line-height:0;">&nbsp;</td>
                </tr></table>
                <h1 style="margin:0 0 12px;font:italic 900 26px/1.15 ${FONT};color:${C.ink};">${memo.greeting}</h1>
                ${memo.paragraphs.map((p) => paragraph(p)).join('\n                ')}
                ${button}
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;max-width:420px;font:12px/1.5 ${FONT};color:${C.dust};text-align:center;">${memo.reason}<br />Spinema · la soirée film, tirée au sort</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/** The e-mails, with the wall image served by the API at publicUrl. */
export function createTemplates(publicUrl: string): MailTemplates {
  const wallUrl = escapeHtml(new URL(WALL_PATH, publicUrl).href);
  const layout = (title: string, memo: Memo) => memoLayout(wallUrl, title, memo);
  return {
    verificationEmail({ username, url }) {
      const subject = 'Confirme ton adresse e-mail';
      const text = [
        `Salut ${username},`,
        '',
        'Tu y es presque : confirme que cette adresse est bien la tienne pour ouvrir ton compte Spinema.',
        url,
        '',
        'Le lien marche pendant 24 heures.',
        "Si ce n'est pas toi, ignore ce message : aucun compte ne sera ouvert.",
      ].join('\n');
      const html = layout(subject, {
        preview: 'Un clic pour ouvrir ton compte.',
        greeting: `Salut ${escapeHtml(username)} !`,
        paragraphs: [
          'Tu y es presque : confirme que cette adresse est bien la tienne pour ouvrir ton compte Spinema.',
        ],
        button: { label: 'Confirmer mon e-mail', url },
        note: 'Le lien marche pendant 24 heures. Ce n’est pas toi ? Ignore ce message, aucun compte ne sera ouvert.',
        reason:
          'Tu reçois cet e-mail parce que tu viens de créer un compte Spinema avec cette adresse.',
      });
      return { subject, text, html };
    },

    existingAccountEmail({ username, confirmed }) {
      const subject = 'Tu as déjà un compte Spinema';
      const intro = 'Tu viens de t’inscrire avec cette adresse, mais tu as déjà un compte :';
      const signIn = confirmed
        ? 'Ouvre l’app et connecte-toi avec ton pseudo ou ton adresse e-mail.'
        : 'Il te reste à confirmer ton adresse. Connecte-toi dans l’app avec ton pseudo : tu recevras un nouveau lien.';
      const forgotten =
        'Tu as oublié ton mot de passe ? Tu peux en choisir un nouveau depuis l’écran de connexion.';
      const notYou = confirmed
        ? 'Ce n’est pas toi ? Ignore ce message, rien ne change sur ton compte.'
        : 'Ce n’est pas toi ? Ignore ce message : si tu ne confirmes pas ton adresse, ce compte sera effacé au bout d’une semaine.';
      const text = [
        `Salut ${username},`,
        '',
        `${intro} ton pseudo est ${username}.`,
        signIn,
        '',
        forgotten,
        notYou,
      ].join('\n');
      const html = layout(subject, {
        preview: 'Pas besoin de t’inscrire à nouveau : connecte-toi dans l’app.',
        greeting: `Salut ${escapeHtml(username)} !`,
        paragraphs: [
          `${intro} ton pseudo est <strong>${escapeHtml(username)}</strong>.`,
          signIn,
          forgotten,
        ],
        note: notYou,
        reason:
          'Tu reçois cet e-mail parce que tu viens de t’inscrire à Spinema avec cette adresse.',
      });
      return { subject, text, html };
    },

    resetPasswordEmail({ username, url }) {
      const subject = 'Choisis un nouveau mot de passe';
      const text = [
        `Salut ${username},`,
        '',
        'Tu as demandé à changer ton mot de passe Spinema. Choisis-en un nouveau avec ce lien :',
        url,
        '',
        'Le lien marche pendant 1 heure, une seule fois.',
        "Si ce n'est pas toi, ignore ce message : ton mot de passe ne change pas.",
      ].join('\n');
      const html = layout(subject, {
        preview: 'Le lien marche pendant 1 heure.',
        greeting: `Salut ${escapeHtml(username)} !`,
        paragraphs: ['Tu as demandé à changer ton mot de passe. Choisis-en un nouveau ici :'],
        button: { label: 'Nouveau mot de passe', url },
        note: 'Le lien marche pendant 1 heure, une seule fois. Ce n’est pas toi ? Ignore ce message, ton mot de passe ne change pas.',
        reason:
          'Tu reçois cet e-mail parce que tu as demandé un nouveau mot de passe pour ton compte Spinema.',
      });
      return { subject, text, html };
    },

    passwordChangedEmail({ username }) {
      const subject = 'Ton mot de passe a changé';
      const lines = [
        'Le mot de passe de ton compte Spinema vient de changer.',
        'Par sécurité, tes autres appareils ont été déconnectés.',
      ];
      const notYou =
        'Ce n’est pas toi ? Choisis vite un nouveau mot de passe : dans l’app, sur l’écran de connexion, touche « Mot de passe oublié ? ».';
      const text = [`Salut ${username},`, '', ...lines, '', notYou].join('\n');
      const html = layout(subject, {
        preview: 'C’est bien toi ? Alors tu n’as rien à faire.',
        greeting: `Salut ${escapeHtml(username)} !`,
        paragraphs: lines,
        note: notYou,
        reason:
          'Tu reçois cet e-mail parce que tu as un compte Spinema, et que son mot de passe vient de changer.',
      });
      return { subject, text, html };
    },

    accountDeletedEmail({ username }) {
      const subject = 'Ton compte Spinema est supprimé';
      const lines = [
        'Ton compte Spinema et tout ce qu’il contenait sont supprimés.',
        'Les dernières copies disparaissent de nos sauvegardes sous 14 jours.',
      ];
      const thanks = 'Merci d’être passé·e par la vidéothèque.';
      const text = [`Salut ${username},`, '', ...lines, thanks].join('\n');
      const html = layout(subject, {
        preview: 'Ton compte et tout ce qu’il contenait sont supprimés.',
        greeting: `Au revoir ${escapeHtml(username)}`,
        paragraphs: lines,
        note: thanks,
        reason: 'Tu reçois cet e-mail parce que tu viens de supprimer ton compte Spinema.',
      });
      return { subject, text, html };
    },
  };
}

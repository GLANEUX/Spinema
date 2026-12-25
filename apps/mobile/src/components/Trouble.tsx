import { FilmsError, messageOf } from '../lib/films';
import { Empty } from './Empty';
import { Key } from './Key';

/** Nothing can be shown: no network, or a catalogue that does not answer. */
export function Trouble({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = error instanceof FilmsError && error.status === 0;
  return (
    <Empty
      mood="dort"
      title={offline ? 'Pas de connexion' : 'Le catalogue fait une pause'}
      text={
        offline
          ? 'Regarde si ton Wi-Fi ou tes données mobiles sont activés, puis réessaie.'
          : messageOf(error)
      }
    >
      <Key label="Réessayer" onPress={onRetry} />
    </Empty>
  );
}

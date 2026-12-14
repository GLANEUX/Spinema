import { useState } from 'react';
import { COLLECTION_NAME_MAX, messageOf } from '../lib/films';
import { Field } from './Field';
import { Key } from './Key';
import { Memo, Note } from './Memo';
import { TextLink } from './TextLink';

/** The memo that names a box: to create one, or rename it. */
export function CartonForm({
  title,
  submitLabel,
  initial = '',
  onSubmit,
  onCancel,
}: {
  title: string;
  submitLabel: string;
  initial?: string;
  /** Saves the name; a rejection shows its message on the memo. */
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();

  async function submit() {
    if (!trimmed) {
      setError('Donne un nom au carton.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <Memo title={title} tilt={-0.6}>
      <Field
        label="Nom du carton"
        value={name}
        onChangeText={setName}
        maxLength={COLLECTION_NAME_MAX}
        autoFocus
        autoCapitalize="sentences"
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        hint={`${COLLECTION_NAME_MAX} caractères au plus · un film peut aller dans plusieurs cartons`}
      />
      {error ? <Note tone="error">{error}</Note> : null}
      <Key label={submitLabel} busy={busy} onPress={() => void submit()} />
      <TextLink label="Annuler" onPress={onCancel} />
    </Memo>
  );
}

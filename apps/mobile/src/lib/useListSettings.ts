import { useEffect, useState } from 'react';
import {
  DEFAULT_LIST,
  loadListSettings,
  saveListSettings,
  type ListName,
  type ListSettings,
} from './settings';

/** How a list is shown (posters or lying boxes, order), remembered on the phone. */
export function useListSettings(list: ListName) {
  const [settings, setSettings] = useState<ListSettings>(DEFAULT_LIST);
  useEffect(() => {
    void loadListSettings(list).then(setSettings);
  }, [list]);

  function change(patch: Partial<ListSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveListSettings(list, next);
  }
  return { settings, change };
}

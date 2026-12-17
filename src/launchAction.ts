export type LaunchAction = 'new-contact' | 'quick-log';

/** Reads the app-icon shortcut action from the URL query. Unknown values are ignored. */
export function readLaunchAction(search: string): LaunchAction | null {
  const a = new URLSearchParams(search).get('action');
  return a === 'new-contact' || a === 'quick-log' ? a : null;
}

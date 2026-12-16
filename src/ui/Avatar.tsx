export const initials = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join('') || '?';

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  return <span class={large ? 'avatar large' : 'avatar'} aria-hidden="true">{initials(name)}</span>;
}

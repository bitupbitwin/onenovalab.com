import { authorOf } from './content';

export function Avatar({ authorId, small = false }: { authorId: string; small?: boolean }) {
  const author = authorOf(authorId);
  return <span className={`community-avatar community-tone-${author.tone}${small ? ' community-avatar-small' : ''}`} aria-hidden="true">{author.initials}</span>;
}

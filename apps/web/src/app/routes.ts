import type { TuneId } from '@notes/domain';

/** Hash-router links (ADR 3). Plain `href`s, so src/ui does not depend on the router. */
export const HOME_HREF = '#/';

export const PRACTICE_PATH = '/practice';
export const PRACTICE_HREF = `#${PRACTICE_PATH}`;

export const tunePath = (id: TuneId) => `/tune/${encodeURIComponent(id)}`;
export const tuneHref = (id: TuneId) => `#${tunePath(id)}`;

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Client Discogs (axios.create) remplacé par un mock contrôlé —
// interceptors.request.accepte le throttle de débit du service.
const { discogsGet } = vi.hoisted(() => ({ discogsGet: vi.fn() }));
vi.mock('axios', () => ({
  default: {
    create: () => ({
      get: discogsGet,
      interceptors: { request: { use: vi.fn() } },
    }),
  },
}));

import { DiscogsService } from '../../services/discogs.service.js';

const searchResults = (results) => ({ data: { results } });

describe('DiscogsService.findReleaseId — validation du match', () => {
  beforeEach(() => {
    discogsGet.mockReset();
  });

  it('refuse un homonyme dont le titre ne correspond pas', async () => {
    // Requête « Kruder Dorfmeister Inside » : le 1er résultat Discogs est
    // The K&D Sessions™ (1998) — c'est le bug « Inside ».
    discogsGet.mockResolvedValue(
      searchResults([
        { id: 75137, title: 'Kruder Dorfmeister* - The K&D Sessions™' },
        { id: 110174, title: 'Kruder & Dorfmeister - DJ-Kicks:' },
      ]),
    );

    const id = await DiscogsService.findReleaseId({
      query: 'Kruder Dorfmeister Inside',
      title: 'Inside',
      artist: 'Kruder & Dorfmeister',
    });

    expect(id).toBeNull();
  });

  it('accepte le bon match situé plus bas dans les résultats', async () => {
    discogsGet.mockResolvedValue(
      searchResults([
        { id: 75137, title: 'Kruder Dorfmeister* - The K&D Sessions™' },
        { id: 999001, title: 'Kruder Dorfmeister* - Inside' },
      ]),
    );

    const id = await DiscogsService.findReleaseId({
      query: 'Kruder Dorfmeister Inside bis',
      title: 'Inside',
      artist: 'Kruder & Dorfmeister',
    });

    expect(id).toBe(999001);
    // La recherche doit bien être paginée pour pouvoir comparer.
    expect(discogsGet).toHaveBeenCalledWith('/database/search', {
      params: { type: 'release', per_page: 10, q: 'Kruder Dorfmeister Inside bis' },
    });
  });

  it('refuse un titre trouvé mais un artiste différent', async () => {
    discogsGet.mockResolvedValue(
      searchResults([{ id: 4242, title: 'Autre Groupe - Inside' }]),
    );

    const id = await DiscogsService.findReleaseId({
      query: 'Kruder Dorfmeister Inside artiste',
      title: 'Inside',
      artist: 'Kruder & Dorfmeister',
    });

    expect(id).toBeNull();
  });

  it('tolère casse, accents et ponctuation', async () => {
    discogsGet.mockResolvedValue(
      searchResults([{ id: 555001, title: 'Björk - Homogénic' }]),
    );

    const id = await DiscogsService.findReleaseId({
      query: 'bjork homogenic',
      title: 'Homogénic',
      artist: 'Björk',
    });

    expect(id).toBe(555001);
  });

  it('le code-barres reste prioritaire et sans validation titre', async () => {
    discogsGet.mockResolvedValue(
      searchResults([{ id: 777001, title: 'N Importe Quoi - Le Titre' }]),
    );

    const id = await DiscogsService.findReleaseId({
      barcode: '0724384960611',
      query: 'ignoré',
      title: 'Ignoré',
      artist: 'Ignoré',
    });

    expect(id).toBe(777001);
    expect(discogsGet).toHaveBeenCalledWith('/database/search', {
      params: { type: 'release', per_page: 1, barcode: '0724384960611' },
    });
  });
});

describe('DiscogsService.getCollectionReleases', () => {
  beforeEach(() => {
    discogsGet.mockReset();
  });

  it('résout l’identité puis pagine la collection complète (dossier 0)', async () => {
    discogsGet.mockImplementation(async (url, config) => {
      if (url === '/oauth/identity') {
        return { data: { id: 1, username: 'Tupeupastest' } };
      }
      if (config?.params?.page === 1) {
        return {
          data: { releases: [{ id: 1 }, { id: 2 }], pagination: { page: 1, pages: 2 } },
        };
      }
      return { data: { releases: [{ id: 3 }], pagination: { page: 2, pages: 2 } } };
    });

    const items = await DiscogsService.getCollectionReleases();

    expect(items.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(discogsGet).toHaveBeenCalledWith(
      '/users/Tupeupastest/collection/folders/0/releases',
      { params: { page: 1, per_page: 100 } },
    );
    expect(discogsGet).toHaveBeenCalledWith(
      '/users/Tupeupastest/collection/folders/0/releases',
      { params: { page: 2, per_page: 100 } },
    );
  });
});

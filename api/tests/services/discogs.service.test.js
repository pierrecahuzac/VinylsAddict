import { describe, it, expect } from 'vitest';
import { DiscogsService, parseReleasedDate } from '../../services/discogs.service.js';

describe('parseReleasedDate', () => {
  it('date complète "1995-06-13"', () => {
    expect(parseReleasedDate('1995-06-13')).toEqual({ year: 1995, month: 6, day: 13 });
  });

  it('mois seul "1995-06"', () => {
    expect(parseReleasedDate('1995-06')).toEqual({ year: 1995, month: 6, day: null });
  });

  it('année seule "1995"', () => {
    expect(parseReleasedDate('1995')).toEqual({ year: 1995, month: null, day: null });
  });

  it('vide ou invalide → tout null', () => {
    expect(parseReleasedDate('')).toEqual({ year: null, month: null, day: null });
    expect(parseReleasedDate(undefined)).toEqual({ year: null, month: null, day: null });
    expect(parseReleasedDate('n/a')).toEqual({ year: null, month: null, day: null });
  });

  it('mois 13 → mois et jour abandonnés', () => {
    expect(parseReleasedDate('1995-13-01')).toEqual({ year: 1995, month: null, day: null });
  });

  it('jour invalide pour le mois → jour abandonné, mois gardé', () => {
    expect(parseReleasedDate('1995-02-31')).toEqual({ year: 1995, month: 2, day: null });
    expect(parseReleasedDate('1995-02-29')).toEqual({ year: 1995, month: 2, day: null });
    expect(parseReleasedDate('1996-02-29')).toEqual({ year: 1996, month: 2, day: 29 });
  });
});

describe('DiscogsService', () => {
  it('recherche des albums sur Discogs', async () => {
    // Si pas de token ou test hors ligne, on peut soit skipper soit tester si l'appel fonctionne
    if (!process.env.DISCOGS_TOKEN) {
      console.warn('DISCOGS_TOKEN non défini, test Discogs ignoré');
      return;
    }

    const result = await DiscogsService.search({ query: 'Daft Punk', type: 'release', per_page: 5 });
    expect(result).toBeDefined();
    expect(result.results).toBeInstanceOf(Array);
    expect(result.results.length).toBeGreaterThan(0);
  }, 10000);

  it('récupère une release spécifique sur Discogs', async () => {
    if (!process.env.DISCOGS_TOKEN) {
      console.warn('DISCOGS_TOKEN non défini, test Discogs ignoré');
      return;
    }

    // ID 249504 correspond généralement à Discovery de Daft Punk par exemple
    const release = await DiscogsService.getRelease('249504');
    expect(release).toBeDefined();
    expect(release.id).toBe(249504);
    expect(release.title).toBeDefined();
  }, 10000);
});

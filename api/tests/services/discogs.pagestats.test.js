import { describe, it, expect, vi, beforeEach } from 'vitest';

// Navigateur fictif : la page rend toujours le texte de challenge
// Cloudflare (cas d'une IP de datacenter bloquée).
const launchMock = vi.hoisted(() => vi.fn());

vi.mock('playwright-core', () => ({
  chromium: { launch: launchMock },
}));

const CHALLENGE_TEXT =
  'www.discogs.com\nVérification de sécurité en cours\nRay ID: test';

const fakeBrowser = () => {
  const page = {
    goto: vi.fn().mockResolvedValue({ status: () => 403 }),
    evaluate: vi.fn().mockResolvedValue(CHALLENGE_TEXT),
  };
  return {
    newContext: vi.fn().mockResolvedValue({ newPage: vi.fn().mockResolvedValue(page) }),
    close: vi.fn().mockResolvedValue(undefined),
  };
};

describe('DiscogsService.getPageStats — coupe-circuit Cloudflare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    launchMock.mockImplementation(async () => fakeBrowser());
    // Timeout de challenge court pour que le test dure ~1 s par tentative.
    process.env.DISCOGS_CHALLENGE_TIMEOUT_MS = '150';
  });

  it('suspend le navigateur après 2 challenges bloqués', async () => {
    vi.resetModules();
    const { DiscogsService } = await import('../../services/discogs.service.js');

    // Tentative 1 : bloqué → null (repli suggestions côté contrôleur).
    expect(await DiscogsService.getPageStats(111)).toBeNull();
    expect(launchMock).toHaveBeenCalledTimes(1);

    // Tentative 2 : bloqué → 2e échec, le coupe-circuit s'arme.
    expect(await DiscogsService.getPageStats(222)).toBeNull();
    expect(launchMock).toHaveBeenCalledTimes(2);

    // Suspendu : plus aucun lancement navigateur, réponse immédiate.
    expect(await DiscogsService.getPageStats(333)).toBeNull();
    expect(launchMock).toHaveBeenCalledTimes(2);
  });

  it('un succès remet le compteur d’échecs à zéro', async () => {
    vi.resetModules();
    const { DiscogsService } = await import('../../services/discogs.service.js');

    // 1er échec.
    expect(await DiscogsService.getPageStats(444)).toBeNull();
    expect(launchMock).toHaveBeenCalledTimes(1);

    // Succès : le challenge est passé, la page porte le prix moyen.
    launchMock.mockImplementation(async () => {
      const page = {
        goto: vi.fn().mockResolvedValue({ status: () => 200 }),
        evaluate: vi
          .fn()
          .mockResolvedValue('Clayman\nDernière vente: 26 août 2026 Faible: 29,00 € Le prix moyen: 39,74 € Élevée: 84,72 €'),
      };
      return {
        newContext: vi.fn().mockResolvedValue({ newPage: vi.fn().mockResolvedValue(page) }),
        close: vi.fn().mockResolvedValue(undefined),
      };
    });
    const stats = await DiscogsService.getPageStats(555);
    expect(stats).toMatchObject({ average: 39.74, low: 29, high: 84.72 });

    // Compteur remis à zéro : la tentative suivante a le droit d'exister.
    launchMock.mockImplementation(async () => fakeBrowser());
    expect(await DiscogsService.getPageStats(666)).toBeNull();
    expect(launchMock).toHaveBeenCalledTimes(3);
  });
});

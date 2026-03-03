// tests/commands/update.test.js
import { jest } from '@jest/globals';

// ==========================================
// MOCKS
// ==========================================

jest.mock('../../models/Series.js', () => ({
  __esModule: true,
  default: { findOne: jest.fn() }
}));

jest.mock('../../models/Chapter.js', () => {
  const ChapterMock = jest.fn().mockImplementation(() => ({
    _id:  'chapter-new-1',
    save: jest.fn().mockResolvedValue(undefined)
  }));
  ChapterMock.findOne           = jest.fn();
  ChapterMock.findByIdAndUpdate = jest.fn();
  return { __esModule: true, default: ChapterMock };
});

jest.mock('../../models/Contribution.js', () => {
  const ContributionMock = jest.fn().mockImplementation(() => ({
    _id:  'contrib-id-123',
    save: jest.fn()
  }));
  ContributionMock.findOne = jest.fn();
  ContributionMock.find    = jest.fn();
  return { __esModule: true, default: ContributionMock };
});

jest.mock('../../middleware/rateLimiter.js', () => ({
  __esModule: true,
  enforceRateLimit: jest.fn().mockResolvedValue(true)
}));

jest.mock('../../utils/auditLogger.js', () => ({
  __esModule: true,
  logProgressAction: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../../builders/completeEmbed.js', () => ({
  __esModule: true,
  buildCompleteEmbed: jest.fn().mockReturnValue({ title: 'embed-mock' })
}));

// ==========================================
// IMPORTS (after jest.mock)
// ==========================================

import Series       from '../../models/Series.js';
import Chapter      from '../../models/Chapter.js';
import Contribution from '../../models/Contribution.js';

// ==========================================
// HELPERS
// ==========================================

function makeInteraction(overrides = {}) {
  return {
    channel: { id: 'channel-999' },
    user:    { id: 'user-123' },
    client:  { channels: { fetch: jest.fn().mockResolvedValue(null) } },
    replied: false,
    options: {
      getChannel: jest.fn().mockReturnValue({ id: 'series-channel-1' }),
      getNumber:  jest.fn().mockReturnValue(1),
      getString:  jest.fn().mockReturnValue('TRAD'),
    },
    reply: jest.fn().mockResolvedValue(undefined),
    ...overrides
  };
}

// ==========================================
// TESTS
// ==========================================

describe('/update', () => {

  // Mock references retrieved after import
  let mockSeriesFindOne;
  let mockChapterFindOne;
  let mockChapterFindByIdAndUpdate;
  let mockContributionFindOne;
  let mockContributionFind;
  let mockContributionSave;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.UPDATES_CHANNEL;

    // Bind fresh references after clearAllMocks
    mockSeriesFindOne            = Series.findOne;
    mockChapterFindOne           = Chapter.findOne;
    mockChapterFindByIdAndUpdate = Chapter.findByIdAndUpdate;
    mockContributionFindOne      = Contribution.findOne;
    mockContributionFind         = Contribution.find;

    mockContributionSave = jest.fn();
    Contribution.mockImplementation(() => ({
      _id:  'contrib-id-123',
      save: mockContributionSave
    }));

    mockContributionFindOne.mockResolvedValue(null); // no duplicate by default
    mockContributionFind.mockResolvedValue([]);       // no contributions by default
  });

  // ----------------------------------------
  // HAPPY PATH
  // ----------------------------------------

  describe('✅ Happy path', () => {

    it('saves the contribution and replies correctly', async () => {
      const { execute } = await import('../../commands/update.js');

      mockSeriesFindOne.mockResolvedValue({ _id: 'series-1', name: 'One Piece', channelId: 'series-channel-1' });
      mockChapterFindOne.mockResolvedValue({ _id: 'chapter-1', seriesId: 'series-1', number: 1 });
      mockContributionSave.mockResolvedValue(undefined);

      const interaction = makeInteraction();
      await execute(interaction);

      expect(mockContributionSave).toHaveBeenCalledTimes(1);
      expect(interaction.reply).toHaveBeenCalledWith(
        expect.stringContaining('One Piece')
      );
    });

    it("creates the chapter if it doesn't exist yet", async () => {
      const { execute } = await import('../../commands/update.js');

      mockSeriesFindOne.mockResolvedValue({ _id: 'series-1', name: 'Naruto', channelId: 'series-channel-1' });
      mockChapterFindOne.mockResolvedValue(null);
      mockContributionSave.mockResolvedValue(undefined);

      const interaction = makeInteraction();
      await execute(interaction);

      expect(mockContributionSave).toHaveBeenCalledTimes(1);
    });

  });

  // ----------------------------------------
  // ERROR CASES
  // ----------------------------------------

  describe('❌ Error cases', () => {

    it('replies ephemerally if series not found', async () => {
      const { execute } = await import('../../commands/update.js');

      mockSeriesFindOne.mockResolvedValue(null);

      const interaction = makeInteraction();
      await execute(interaction);

      expect(interaction.reply).toHaveBeenCalledWith(
        expect.objectContaining({
          flags:   64,
          content: expect.stringContaining('setup')
        })
      );
      expect(mockContributionSave).not.toHaveBeenCalled();
    });

    it('replies ephemerally on duplicate (code 11000)', async () => {
      const { execute } = await import('../../commands/update.js');

      mockSeriesFindOne.mockResolvedValue({ _id: 'series-1', name: 'Bleach', channelId: 'series-channel-1' });
      mockChapterFindOne.mockResolvedValue({ _id: 'chapter-1', seriesId: 'series-1', number: 1 });

      const duplicateError  = new Error('duplicate');
      duplicateError.code   = 11000;
      mockContributionSave.mockRejectedValue(duplicateError);

      const interaction = makeInteraction();
      await execute(interaction);

      expect(interaction.reply).toHaveBeenCalledWith(
        expect.objectContaining({
          flags:   64,
          content: expect.stringContaining('déjà enregistré')
        })
      );
    });

    it('replies ephemerally on generic DB error', async () => {
      const { execute } = await import('../../commands/update.js');

      mockSeriesFindOne.mockResolvedValue({ _id: 'series-1', name: 'Bleach', channelId: 'series-channel-1' });
      mockChapterFindOne.mockResolvedValue({ _id: 'chapter-1', seriesId: 'series-1', number: 1 });
      mockContributionSave.mockRejectedValue(new Error('DB crash'));

      const interaction = makeInteraction();
      await execute(interaction);

      expect(interaction.reply).toHaveBeenCalledWith(
        expect.objectContaining({
          flags:   64,
          content: expect.stringContaining('erreur')
        })
      );
    });

    it('blocks if used outside allowed channel', async () => {
      process.env.UPDATES_CHANNEL = 'salon-autorise-1';

      const { execute } = await import('../../commands/update.js');
      const interaction = makeInteraction(); // channel.id = 'channel-999' ≠ 'salon-autorise-1'
      await execute(interaction);

      expect(interaction.reply).toHaveBeenCalledWith(
        expect.objectContaining({ flags: 64 })
      );
      expect(mockSeriesFindOne).not.toHaveBeenCalled();
    });

  });

});

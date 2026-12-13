import { describe, expect, it } from 'vitest';
import { QSE_WORKBOOK_CLOUD_PATH } from '../workbookCloudPaths';

describe('QSE cloud workbook path', () => {
  it('uses the existing QSE Firebase workbook node for sync and reviewed imports', () => {
    expect(QSE_WORKBOOK_CLOUD_PATH).toBe('workbook');
  });
});

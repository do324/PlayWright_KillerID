// ============================================================================
// T88023 — 헤더 로고 삭제
// ----------------------------------------------------------------------------
// TC 목적: 사용자 업로드 헤더 로고를 "삭제" 하면 기본 로고로 복원되는지 검증.
// 전략:
//   1) (Setup) 커스텀 로고를 먼저 업로드 & 저장 → baseline 확보
//   2) 재진입하여 삭제(reset) 버튼 동작 실행
//   3) 저장 → 해시가 변경(=기본 로고로 복원)되는지 확인
//   4) 재진입 후에도 복원 상태가 유지되는지 확인
// ============================================================================

import * as path from 'path';
import { test, expect } from '../fixtures/base';
import { LogoHelper } from '../utils/logoHelper';

const TEST_IMAGE = path.resolve(__dirname, '..', 'images', 'headerLOGO.png');

test('T88023 - 업로드된 헤더 로고 삭제', async ({ loginPage, companyPage, page, logger }) => {
  const logo = new LogoHelper(page);

  // Step 1) Setup: 커스텀 로고 업로드 (삭제 대상 확보)
  logger.step(1, '로그인 + 편집 진입 + 커스텀 로고 업로드');
  await loginPage.loginAsAdmin();
  await companyPage.navigateToEdit();
  await logo.upload('header', TEST_IMAGE);
  await companyPage.clickSave();

  // Baseline) 업로드된 커스텀 로고의 해시를 기록
  logger.baseline('커스텀 로고 해시 기록');
  const customHash = await logo.getHash('header');
  logger.log(`custom hash=${customHash.substring(0, 30)}...`);
  expect(customHash).not.toBe('empty');

  // Expected) 커스텀 로고 이미지가 실제로 로드되었는지 확인
  logger.expected('커스텀 로고 로드 확인');
  const loaded = await page.evaluate(() => {
    const el = document.getElementById('header') as HTMLImageElement | null;
    return !!el && el.naturalWidth > 0;
  });
  expect(loaded).toBe(true);

  // Step 2) 편집 재진입 후 삭제(reset) 실행
  logger.step(2, '편집 재진입 및 로고 삭제');
  await companyPage.reEnterEdit();
  await logo.delete('header');

  // Step 3) 저장 → 서버에 삭제 반영
  logger.step(3, '저장');
  await companyPage.clickSave();

  // Expected) 기본 로고로 복원 = 해시가 customHash 와 달라짐
  //   waitForHashChange 로 최대 30초 polling (캐시/서버 반영 지연 대응)
  logger.expected('기본 로고로 복원 (해시 변경)');
  const defaultHash = await logo.waitForHashChange('header', customHash, 30);
  expect(defaultHash).not.toBe(customHash);
  expect(defaultHash).not.toBe('empty');

  // Step 4) 재진입 시에도 "삭제 상태" 유지 확인
  logger.step(4, '재진입 후 삭제 상태 유지 검증');
  await companyPage.reEnterEdit();
  const persistedHash = await logo.getHash('header');
  expect(persistedHash).not.toBe(customHash);
});

// ============================================================================
// T88025 — 테마 로고 삭제
// ----------------------------------------------------------------------------
// TC 목적: 커스텀 테마 로고 삭제 시 기본 테마 로고로 복원되는지, 그리고 이 복원이
//          로그인 페이지/새로고침 후에도 유지되는지 검증.
//
// 전략:
//   1) Setup: 커스텀 테마 로고 업로드 → 로그아웃 → 로그인 화면에서 해시 기록
//   2) 재로그인 → 편집 재진입 → 테마 로고 삭제 → 저장
//   3) 로그아웃 → 로그인 화면에서 해시가 customHash 와 달라짐 (= 기본값 복원)
//   4) 새로고침 후에도 해시 유지
// ============================================================================

import * as path from 'path';
import { test, expect } from '../fixtures/base';
import { LogoHelper } from '../utils/logoHelper';

const TEST_IMAGE = path.resolve(__dirname, '..', 'images', 'headerLOGO.png');

test('T88025 - 테마 로고 삭제 시 기본 로고 표시 검증', async ({ loginPage, companyPage, page, logger }) => {
  const logo = new LogoHelper(page);

  // Step 1) Setup — 커스텀 테마 로고 업로드 후 로그아웃
  //  (테마 로고는 로그인 화면에서 검증해야 하므로 반드시 로그아웃 필요)
  logger.step(1, 'Setup: 커스텀 테마 로고 업로드 (baseline 구축)');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();
  await logo.upload('theme', TEST_IMAGE);
  await companyPage.clickSave();
  await loginPage.logout();
  await loginPage.goto();

  // Expected) 로그인 화면에 커스텀 테마 로고가 노출 + 해시 기록
  logger.expected('로그인 페이지에 커스텀 테마 노출');
  const customVisible = await logo.waitForLogoVisible('theme', 30);
  expect(customVisible).toBe(true);
  const customHash = await logo.getHash('theme');
  logger.baseline(`custom theme hash=${customHash.substring(0, 30)}...`);
  expect(customHash).not.toBe('empty');

  // Step 2) 재로그인 → 편집 재진입
  logger.step(2, '재로그인 및 편집 재진입');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();

  // Step 3) 테마 로고 삭제
  logger.step(3, '테마 로고 삭제');
  await logo.delete('theme');

  // Step 4) 저장
  logger.step(4, '저장');
  await companyPage.clickSave();

  // Step 5) 로그아웃 → 로그인 페이지에서 검증 (로그인 화면 노출 해시 확인)
  logger.step(5, '로그아웃 후 로그인 페이지 확인');
  await loginPage.logout();
  await loginPage.goto();

  // Expected) customHash 와 달라진 defaultHash 확인 + 로고 실제 노출 확인
  logger.expected('기본 테마 로고로 복원 (해시 변경)');
  const defaultHash = await logo.waitForHashChange('theme', customHash, 30);
  expect(defaultHash).not.toBe(customHash);
  expect(defaultHash).not.toBe('empty');
  const defaultVisible = await logo.waitForLogoVisible('theme', 15);
  expect(defaultVisible).toBe(true);

  // Step 6) 새로고침 후에도 기본 로고 유지
  logger.step(6, '새로고침 후 유지 확인');
  await page.reload({ waitUntil: 'load' });
  await logo.waitForLogoVisible('theme', 15);
  const persistedHash = await logo.getHash('theme');
  expect(persistedHash).not.toBe(customHash);
});

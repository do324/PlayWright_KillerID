// ============================================================================
// T88024 — 테마 로고 업로드
// ----------------------------------------------------------------------------
// TC 목적: 관리자 화면에서 업로드한 "테마 로고" 가 로그인 페이지에 실제로 반영되는지
//          검증. (헤더 로고는 관리자 전용이지만, 테마 로고는 로그인 화면에도 노출됨)
//
// 흐름:
//   1) 로그인 페이지에서 기본 테마 로고 해시 측정 (baseline)
//   2) 관리자 로그인 → 편집 진입 → 이미지 A 업로드 → 저장
//   3) 로그아웃 → 로그인 페이지에서 해시가 바뀌었는지 확인 (= 반영 성공)
//   4) 해시가 그대로면 이미지 B 로 재시도
//   5) 새로고침 후에도 유지 확인
// Cleanup: 테마 로고 삭제 → 기본값 복원 (해시 변경) 확인.
// ============================================================================

import * as path from 'path';
import { test, expect } from '../fixtures/base';
import { LogoHelper } from '../utils/logoHelper';

const IMG_A = path.resolve(__dirname, '..', 'images', 'headerLOGO.png');
const IMG_B = path.resolve(__dirname, '..', 'images', 'headerLOGO_B.png');

test('T88024 - 테마 로고 업로드 확인', async ({ loginPage, companyPage, page, logger }) => {
  const logo = new LogoHelper(page);

  // Step 1) 로그인 페이지 진입 후, 기존 테마 로고 해시를 측정
  //         (로그인 없이도 로그인 화면의 theme 로고는 로드됨)
  logger.step(1, '로그인 페이지 진입 및 기본 테마 해시 기록');
  await loginPage.goto();
  const baselineHash = await logo.getHash('theme');
  logger.baseline(`theme baseline hash=${baselineHash.substring(0, 30)}...`);

  // Step 2) 관리자 로그인 → 편집 진입
  logger.step(2, '관리자 로그인 및 편집 진입');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();

  // Step 3) 이미지 A 업로드 → 미리보기 DataURL 확인
  logger.step(3, '테마 로고 이미지 A 업로드');
  await logo.upload('theme', IMG_A);
  const previewA = await logo.getPreviewSrc('theme');
  logger.expected('미리보기에 data:image 포함');
  expect(previewA).toContain('data:image');

  // Step 4) 저장 → 로그아웃 → 로그인 페이지로 (반영 확인을 위해 관리자 세션 종료)
  logger.step(4, '저장 및 로그아웃');
  await companyPage.clickSave();
  await loginPage.logout();
  await loginPage.goto();

  // Expected) 로그인 페이지에서 새 테마 로고가 실제로 보이는지 (최대 30초 대기)
  logger.expected('로그인 페이지에서 새 테마 로고 노출');
  const visible = await logo.waitForLogoVisible('theme', 30);
  expect(visible).toBe(true);

  // 해시 비교 + 동일 시 이미지 B 재시도 (IMG_A 가 기본 로고와 우연히 비슷한 경우 대비)
  let hashAfter = await logo.getHash('theme');
  if (hashAfter === baselineHash) {
    logger.step(5, '해시 동일 - 이미지 B로 재시도');
    await loginPage.loginAsAdmin();
    await companyPage.reEnterEdit();
    await logo.upload('theme', IMG_B);
    await companyPage.clickSave();
    await loginPage.logout();
    await loginPage.goto();
    await logo.waitForLogoVisible('theme', 30);
    hashAfter = await logo.getHash('theme');
  }
  expect(hashAfter).not.toBe(baselineHash);

  // Step 6) 페이지 새로고침 후에도 변경된 테마 로고가 유지되는지 확인
  logger.step(6, '페이지 새로고침 후 유지 확인');
  await page.reload({ waitUntil: 'load' });
  await logo.waitForLogoVisible('theme', 15);
  const persistedHash = await logo.getHash('theme');
  expect(persistedHash).not.toBe(baselineHash);

  // Cleanup) 테마 로고 삭제 → 로그아웃 → 기본값으로 복원된 해시 확인
  logger.cleanupVerify('테마 로고 삭제 및 원복 확인');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();
  await logo.delete('theme');
  await companyPage.clickSave();
  await loginPage.logout();
  await loginPage.goto();
  const cleanupHash = await logo.waitForHashChange('theme', persistedHash, 30);
  expect(cleanupHash).not.toBe(persistedHash);
});

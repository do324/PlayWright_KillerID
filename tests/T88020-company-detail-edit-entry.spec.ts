// ============================================================================
// T88020 — 회사 상세 편집 모드 진입
// ----------------------------------------------------------------------------
// TC 목적: 관리자 권한 사용자가 "Company" 메뉴에서 Edit 버튼으로 편집 모드에
//          정상 진입할 수 있는지 검증.
// 검증 포인트:
//   1) Edit 버튼이 노출됨 (= 관리자 권한 체크 통과)
//   2) Edit 클릭 후 Save 버튼이 보이면 편집 모드 진입 성공
// ============================================================================

import { test, expect } from '../fixtures/base';

test('T88020 - 회사 상세 정보 편집 모드 진입 확인', async ({ loginPage, companyPage, page, logger }) => {
  // Step 1) 관리자 로그인
  logger.step(1, '관리자 로그인');
  await loginPage.loginAsAdmin();

  // Step 2) Company 메뉴 이동 (상세 페이지 로드 대기 포함)
  logger.step(2, 'Company 메뉴 이동');
  await companyPage.companyMenu().click();
  await page.waitForLoadState('load');
  await page.waitForTimeout(2000); // Angular 바인딩 완료 여유

  // Expected) 관리자에게만 노출되는 Edit 버튼이 보여야 함
  logger.expected('Edit 버튼 노출(관리자 권한 확인)');
  await expect(companyPage.editBtn()).toBeVisible();

  // Step 3) Edit 클릭 → 편집 모드 전환
  logger.step(3, 'Edit 버튼 클릭');
  await companyPage.editBtn().click();
  await page.waitForLoadState('load');
  await page.waitForTimeout(2000);

  // Expected) Save 버튼이 보이면 편집 모드로 판정 (expectInEditMode 내부에서 단언)
  logger.expected('편집 모드 전환 - Save 버튼 노출');
  await companyPage.expectInEditMode();
});

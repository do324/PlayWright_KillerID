// ============================================================================
// T88035 — Domain Settings 편집 모드 진입
// ----------------------------------------------------------------------------
// TC 목적: 관리자 권한으로 "Company" → "Domain Settings" 탭에서 편집 모드에
//          진입 가능한지 확인하고, 편집 가능한 필드가 실제로 존재하는지 검증.
// 검증 포인트:
//   1) Save 버튼 노출 (= 편집 모드 진입 성공)
//   2) 편집 가능한 input/select/textarea 가 1개 이상
// ============================================================================

import { test, expect } from '../fixtures/base';

test('T88035 - Domain Settings 편집 모드 진입 기능 검증', async ({ loginPage, domainPage, logger }) => {
  // Step 1) 로그인 + Domain Settings 편집 진입
  logger.step(1, '로그인 + Domain Settings 편집 진입');
  await loginPage.loginAsAdmin();
  await domainPage.navigateToEdit();

  // Expected 1) Save 버튼 가시성 = 편집 모드 확인
  logger.expected('Save 버튼 노출');
  await domainPage.expectInEditMode();

  // Expected 2) 편집 가능 필드가 1개 이상 있어야 정상 화면
  logger.expected('편집 가능 필드 1개 이상 존재');
  const count = await domainPage.countEditableFields();
  logger.log(`editable fields=${count}`);
  expect(count).toBeGreaterThan(0);
});

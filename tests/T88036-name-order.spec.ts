// ============================================================================
// T88036 — Domain Settings 이름 표시 순서 변경
// ----------------------------------------------------------------------------
// TC 목적: Domain Settings 의 "이름 표시 순서" 라디오 값을 바꿔 저장 → 뷰에서
//          "First Name Last Name" 또는 "Last Name First Name" 으로 반영되는지 검증.
//
// value 매핑:
//   '0' → "First Name Last Name"
//   '1' → "Last Name First Name"
//
// (라디오의 ng-model 은 오타 속성 "nameOder" 를 그대로 사용 — DomainSettingsPage 주석 참고)
// ============================================================================

import { test, expect } from '../fixtures/base';

test('T88036 - Domain Settings 이름 표시 순서 변경 기능 검증', async ({ loginPage, domainPage, page, logger }) => {
  // Step 1) 로그인 + Domain Settings 편집 진입
  logger.step(1, '로그인 + Domain Settings 편집 진입');
  await loginPage.loginAsAdmin();
  await domainPage.navigateToEdit();

  // Baseline) 현재 이름 순서 값 기록 (Cleanup 에서 원복)
  logger.baseline('현재 이름 순서 값 기록');
  const origOrder = await domainPage.getCurrentNameOrder();
  logger.log(`orig nameOrder=${origOrder}`);

  // 현재와 반대 순서로 테스트 (반드시 값이 바뀌도록)
  const testOrder: '0' | '1' = origOrder === '0' ? '1' : '0';
  const expectedView = testOrder === '0' ? 'First Name Last Name' : 'Last Name First Name';

  // Step 2) 반대 순서 선택 후 값 확인
  logger.step(2, `반대 순서 선택: ${testOrder} (${expectedView})`);
  await domainPage.selectNameOrder(testOrder);
  expect(await domainPage.getCurrentNameOrder()).toBe(testOrder);

  // Step 3) 저장
  logger.step(3, '저장');
  await domainPage.clickSave();

  // Expected) 뷰에 기대 텍스트 노출 (최대 15초 대기)
  logger.expected(`뷰에서 "${expectedView}" 텍스트 노출`);
  await expect(page.locator('p').filter({ hasText: expectedView }).first()).toBeVisible({ timeout: 15_000 });

  // Step 4) 편집 재진입 시에도 선택 값 유지 확인
  logger.step(4, '재진입 후 라디오 유지 확인');
  await domainPage.reEnterEdit();
  expect(await domainPage.getCurrentNameOrder()).toBe(testOrder);

  // Cleanup) 원본 순서로 복원
  logger.cleanupVerify('원본 순서 복원 및 검증');
  await domainPage.selectNameOrder(origOrder as '0' | '1');
  await domainPage.clickSave();
  await domainPage.reEnterEdit();
  expect(await domainPage.getCurrentNameOrder()).toBe(origOrder);
});

// ============================================================================
// T88026 — 관리자 이름/이메일 수정
// ----------------------------------------------------------------------------
// TC 목적: 회사 상세 편집 화면에서 관리자 정보 4개 필드
//   (adminFirstName / adminLastName / adminEmail / secondaryEmail)
// 를 동시에 수정 → 저장 → 재진입해도 반영되는지 검증.
//
// 주의: 관리자 이메일을 바꾸면 로그인 계정 자체가 바뀌는 리스크가 있으므로,
//       테스트는 반드시 Cleanup 에서 원본 값으로 복원해야 함 (절대 누락 금지).
// ============================================================================

import { test, expect } from '../fixtures/base';

/**
 * 짧은 유니크 토큰 (Date.now 의 뒤 8자리).
 * - 필드 간 충돌 방지 + 로그 가독성.
 */
function stamp(): string {
  return Date.now().toString().slice(-8);
}

test('T88026 - 관리자 이름, 이메일 수정 기능 검증', async ({ loginPage, companyPage, logger }) => {
  // Step 1) 로그인 + 편집 진입
  logger.step(1, '로그인 + 편집 진입');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();

  // Baseline) 4개 필드 원본 값 백업 (Cleanup 에서 복원)
  logger.baseline('원본 값 백업');
  const origFirst = await companyPage.getInputValue(companyPage.adminFirstName());
  const origLast = await companyPage.getInputValue(companyPage.adminLastName());
  const origEmail = await companyPage.getInputValue(companyPage.adminEmail());
  const origSecondary = await companyPage.getInputValue(companyPage.secondaryEmail());
  logger.log(`orig first=${origFirst}, last=${origLast}, email=${origEmail}, secondary=${origSecondary}`);

  // Step 2) 새 값 생성 — 타임스탬프 suffix 로 유니크 보장
  logger.step(2, '새 값 생성');
  const s = stamp();
  const newFirst = `First${s}`;
  const newLast = `Last${s}`;
  const newEmail = `admin${s}@example.com`;
  const newSecondary = `second${s}@example.com`;

  // Step 3) 4개 필드 순차 업데이트 (updateInput 이 Angular 바인딩까지 처리)
  logger.step(3, '각 필드 업데이트');
  await companyPage.updateInput(companyPage.adminFirstName(), 'company.adminFirstName', newFirst);
  await companyPage.updateInput(companyPage.adminLastName(), 'company.adminLastName', newLast);
  await companyPage.updateInput(companyPage.adminEmail(), 'company.adminEmail', newEmail);
  await companyPage.updateInput(companyPage.secondaryEmail(), 'company.secondaryEmail', newSecondary);

  // Step 4) 저장 + 재진입
  logger.step(4, '저장 및 재진입');
  await companyPage.clickSave();
  await companyPage.reEnterEdit();

  // Expected) 4개 필드 모두 새 값으로 유지되고, 원본과 다름을 확인
  logger.expected('4개 필드 모두 새 값으로 유지 + 원본과 다름');
  expect(await companyPage.getInputValue(companyPage.adminFirstName())).toBe(newFirst);
  expect(await companyPage.getInputValue(companyPage.adminFirstName())).not.toBe(origFirst);
  expect(await companyPage.getInputValue(companyPage.adminLastName())).toBe(newLast);
  expect(await companyPage.getInputValue(companyPage.adminLastName())).not.toBe(origLast);
  expect(await companyPage.getInputValue(companyPage.adminEmail())).toBe(newEmail);
  expect(await companyPage.getInputValue(companyPage.adminEmail())).not.toBe(origEmail);
  expect(await companyPage.getInputValue(companyPage.secondaryEmail())).toBe(newSecondary);
  expect(await companyPage.getInputValue(companyPage.secondaryEmail())).not.toBe(origSecondary);

  // Cleanup) 원본 복원 — 이메일을 다시 원래대로 돌려야 다음 테스트가 로그인 가능
  logger.cleanupVerify('원본 복원 + 복원 검증');
  await companyPage.updateInput(companyPage.adminFirstName(), 'company.adminFirstName', origFirst);
  await companyPage.updateInput(companyPage.adminLastName(), 'company.adminLastName', origLast);
  await companyPage.updateInput(companyPage.adminEmail(), 'company.adminEmail', origEmail);
  await companyPage.updateInput(companyPage.secondaryEmail(), 'company.secondaryEmail', origSecondary);
  await companyPage.clickSave();
  await companyPage.reEnterEdit();
  expect(await companyPage.getInputValue(companyPage.adminFirstName())).toBe(origFirst);
  expect(await companyPage.getInputValue(companyPage.adminLastName())).toBe(origLast);
  expect(await companyPage.getInputValue(companyPage.adminEmail())).toBe(origEmail);
  expect(await companyPage.getInputValue(companyPage.secondaryEmail())).toBe(origSecondary);
});

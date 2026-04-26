// ============================================================================
// T88021 — 조직명 / 국가 수정
// ----------------------------------------------------------------------------
// TC 목적: 회사 상세 화면에서 조직명(orgName) 과 국가(country) 를 수정 → 저장 →
//          재진입 시에도 반영 유지 여부 검증.
// 패턴: Baseline 백업 → 변경 → 저장 → 재진입 검증 → 원본 복원(Cleanup).
// ============================================================================

import { test, expect } from '../fixtures/base';

// 테스트용 국가 목록 — 현재 값과 다른 값을 고르기 위한 후보군
const COUNTRIES = [
  'Argentina', 'Australia', 'Bangladesh', 'Brazil', 'China',
  'France', 'India', 'South Korea', 'United Kingdom', 'United States',
];

/** 조직명이 테스트마다 달라지도록 타임스탬프(YYYYMMDD_HHMMSS) 생성 */
function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

test('T88021 - 조직명 및 국가 정보 수정 기능 검증', async ({ loginPage, companyPage, logger }) => {
  // Step 1) 로그인 + 편집 진입
  logger.step(1, '로그인 + 회사 상세 편집 진입');
  await loginPage.loginAsAdmin();
  await companyPage.navigateToEdit();

  // Baseline) 원본 값 백업 (마지막 Cleanup 단계에서 복원 시 사용)
  logger.baseline('원본 값 백업');
  const origName = await companyPage.getInputValue(companyPage.orgName());
  const origCountry = await companyPage.getSelectedOptionText(companyPage.country());
  logger.log(`origName=${origName}, origCountry=${origCountry}`);

  // Step 2) 새 값 생성 및 입력
  //  - 조직명: 타임스탬프 붙여 유니크 보장
  //  - 국가: 원본과 다른 국가를 선택 (없으면 기본 'United States')
  logger.step(2, '새 조직명/국가 설정');
  const newName = `TestOrg_${stamp()}`;
  const newCountry = COUNTRIES.find((c) => c !== origCountry) ?? 'United States';
  await companyPage.updateInput(companyPage.orgName(), 'company.name', newName);
  await companyPage.selectCountry(newCountry);

  // Step 3) 저장 → 재진입 (서버 반영 여부를 DOM 재로드로 확인)
  logger.step(3, '저장 및 재진입');
  await companyPage.clickSave();
  await companyPage.reEnterEdit();

  // Expected) 변경된 값이 유지되며, 원본과 다름을 확인
  logger.expected('변경된 조직명/국가 확인');
  expect(await companyPage.getInputValue(companyPage.orgName())).toBe(newName);
  expect(await companyPage.getInputValue(companyPage.orgName())).not.toBe(origName);
  const savedCountry = await companyPage.getSelectedOptionText(companyPage.country());
  expect(savedCountry).toBe(newCountry);
  expect(savedCountry).not.toBe(origCountry);

  // Cleanup) 원본 값으로 복원 → 다른 테스트에 영향 주지 않도록
  logger.cleanupVerify('원본 값 복원');
  await companyPage.updateInput(companyPage.orgName(), 'company.name', origName);
  await companyPage.selectCountry(origCountry);
  await companyPage.clickSave();
  await companyPage.reEnterEdit();
  expect(await companyPage.getInputValue(companyPage.orgName())).toBe(origName);
  expect(await companyPage.getSelectedOptionText(companyPage.country())).toBe(origCountry);
});

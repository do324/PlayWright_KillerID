// ============================================================================
// T88027 — 타임존 변경
// ----------------------------------------------------------------------------
// TC 목적: 회사 상세의 타임존을 다른 지역으로 변경 → 저장 → 뷰에 반영되고,
//          편집 재진입 시 값이 유지되는지 검증.
//
// 타임존 로직:
//  - 원본 타임존이 Kiev 를 포함하면 London 으로 변경 (다른 값 선택 보장)
//  - 그 외에는 Kiev 로 변경
//  - Cleanup 에서 원본 타임존으로 복원
// ============================================================================

import { test, expect } from '../fixtures/base';

// 타임존 후보 (option 텍스트 부분 일치로 검색)
const TZ_SEOUL = 'Seoul';
const TZ_KIEV = 'Kiev';
const TZ_LONDON = 'London';

test('T88027 - 타임존 변경 및 적용 확인', async ({ loginPage, companyPage, page, logger }) => {
  // Step 1) 로그인 + 편집 진입
  logger.step(1, '로그인 + 편집 진입');
  await loginPage.loginAsAdmin();
  await companyPage.reEnterEdit();

  // Baseline) 현재 타임존 전체 라벨 기록 (예: "GMT+09:00 Asia/Seoul")
  logger.baseline('현재 타임존 기록');
  const origTz = await companyPage.getCurrentTimezoneLabel();
  logger.log(`orig timezone=${origTz}`);

  // 원본이 Kiev 면 London 으로, 아니면 Kiev 로 변경 → 반드시 값이 바뀌도록
  const testPartial = origTz.includes(TZ_KIEV) ? TZ_LONDON : TZ_KIEV;
  logger.step(2, `테스트 타임존 선택: ${testPartial}`);
  const selectedLabel = await companyPage.selectTimezoneByPartialText(testPartial);
  expect(selectedLabel).toContain(testPartial);

  // Step 3) 저장
  logger.step(3, '저장');
  await companyPage.clickSave();

  // Expected) 뷰 모드로 돌아온 후, 해당 타임존 텍스트가 화면의 <p> 에 노출되는지
  logger.expected('뷰 모드에서 새 타임존 노출');
  const viewText = await page.locator('p').filter({ hasText: new RegExp(testPartial) }).first().textContent({ timeout: 15_000 });
  expect(viewText).toContain(testPartial);

  // Step 4) 편집 재진입 후에도 선택값 유지
  logger.step(4, '재진입 후 유지 확인');
  await companyPage.reEnterEdit();
  const persisted = await companyPage.getCurrentTimezoneLabel();
  expect(persisted).toContain(testPartial);

  // Cleanup) 원본 타임존 복원
  //  - 원본 라벨이 "GMT..(지역명)" 형태라면 괄호 안 지역명만 뽑아 매칭
  //  - 그 외에는 기본값 Seoul 로 복귀 (방어 로직)
  logger.cleanupVerify('원본 타임존 복원 (기본 Seoul)');
  const restoreTarget = origTz.includes('GMT') ? origTz.split('(')[1]?.split(')')[0] ?? TZ_SEOUL : TZ_SEOUL;
  await companyPage.selectTimezoneByPartialText(origTz || TZ_SEOUL);
  await companyPage.clickSave();
  await companyPage.reEnterEdit();
  const restored = await companyPage.getCurrentTimezoneLabel();
  expect(restored).toContain(restoreTarget === TZ_SEOUL ? TZ_SEOUL : restoreTarget);
});

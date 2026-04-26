// ============================================================================
// T88022 — 헤더 로고 업로드
// ----------------------------------------------------------------------------
// TC 목적: 관리자 화면 헤더 로고 업로드 기능 검증.
// 검증 포인트:
//   1) 업로드 후 미리보기 src 가 data:image 로 바뀜 (파일 주입 성공)
//   2) 저장 후 실제 #header 이미지가 로드됨 (naturalWidth > 0)
//   3) 업로드 전/후 해시가 다름 (실제로 이미지가 교체됨)
//      └ 만약 우연히 해시가 같으면 이미지 B 로 재시도 (기본 로고와 동일한 픽셀일 수도 있어서)
//   4) 재진입해도 해시가 유지됨 (서버에 저장 완료)
// Cleanup: 업로드한 로고 삭제 → 기본값으로 복원.
// ============================================================================

import * as path from 'path';
import { test, expect } from '../fixtures/base';
import { LogoHelper } from '../utils/logoHelper';

// 테스트용 이미지 2장 (해시 충돌 회피를 위한 A/B 페어)
const IMG_A = path.resolve(__dirname, '..', 'images', 'headerLOGO.png');
const IMG_B = path.resolve(__dirname, '..', 'images', 'headerLOGO_B.png');

test('T88022 - 헤더 로고 업로드 테스트', async ({ loginPage, companyPage, page, logger }) => {
  const logo = new LogoHelper(page);

  // Step 1) 로그인 + 편집 진입
  logger.step(1, '로그인 + 편집 진입');
  await loginPage.loginAsAdmin();
  await companyPage.navigateToEdit();

  // Baseline) 업로드 전 현재 헤더 로고의 해시를 기록 → 이후 변경 여부 비교용
  logger.baseline('업로드 전 헤더 로고 해시 기록');
  const baselineHash = await logo.getHash('header');
  logger.log(`baseline hash=${baselineHash.substring(0, 30)}...`);

  // Step 2) 이미지 A 업로드
  logger.step(2, '이미지 A 업로드');
  await logo.upload('header', IMG_A);
  const previewA = await logo.getPreviewSrc('header');

  // Expected) 미리보기 src 에 data:image 가 포함되어야 함 (파일 → DataURL 변환 성공)
  logger.expected('미리보기에 data:image 표시');
  expect(previewA).toContain('data:image');

  // Step 3) 저장
  logger.step(3, '저장');
  await companyPage.clickSave();

  // Expected) 저장 후 실제 헤더 이미지가 로드되는지 (naturalWidth > 0 로 판정)
  logger.expected('헤더 로고 로드 확인 (naturalWidth > 0)');
  const loadedA = await page.evaluate(() => {
    const el = document.getElementById('header') as HTMLImageElement | null;
    return !!el && el.naturalWidth > 0;
  });
  expect(loadedA).toBe(true);

  // Step 4) 해시가 baseline 과 동일하면 이미지 B 로 재시도
  //   - IMG_A 가 기본 로고와 동일한 경우 / 캐시로 인해 같아 보이는 경우 회피책
  let hashAfter = await logo.getHash('header');
  if (hashAfter === baselineHash) {
    logger.step(4, '해시 동일 - 이미지 B로 재시도');
    await companyPage.reEnterEdit();
    await logo.upload('header', IMG_B);
    await companyPage.clickSave();
    hashAfter = await logo.getHash('header');
  }

  // Expected) 변경 후 해시가 반드시 원본과 달라야 함
  logger.expected('변경 후 해시 != 원본 해시');
  expect(hashAfter).not.toBe(baselineHash);
  expect(hashAfter).not.toBe('empty');

  // Step 5) 재진입 시에도 해시 유지 = 서버 저장 성공 검증
  logger.step(5, '재진입 후 해시 유지 확인');
  await companyPage.reEnterEdit();
  const persistedHash = await logo.getHash('header');
  expect(persistedHash).not.toBe(baselineHash);

  // Cleanup) 업로드한 로고 삭제 → 해시가 다시 바뀌어야 함
  logger.cleanupVerify('업로드 로고 삭제 및 복원');
  await logo.delete('header');
  await companyPage.clickSave();
  await companyPage.reEnterEdit();
  const cleanupHash = await logo.getHash('header');
  expect(cleanupHash).not.toBe(hashAfter);
});

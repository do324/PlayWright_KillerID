// ============================================================================
// T87998 — 관리자 로그인
// ----------------------------------------------------------------------------
// TC 목적: 관리자 계정으로 KillerID 관리자 대시보드에 로그인할 수 있는지 검증.
// 검증 포인트:
//   1) 로그인 페이지 URL 에서 벗어남 → 인증 성공
//   2) 대시보드의 사용자 메뉴 링크가 노출됨 → 관리자 화면 진입 성공
// ============================================================================

import { test, expect } from '../fixtures/base';

test('T87998 - 관리자 계정으로 KillerID 대시보드에 로그인', async ({ loginPage, page, logger }) => {
  // Step 1) 로그인 수행
  logger.step(1, '로그인 페이지 이동 및 관리자 로그인');
  await loginPage.loginAsAdmin();

  // Expected 1) URL 에 'login' 이 포함되지 않아야 함 → 로그인 성공 지표
  logger.expected('URL이 로그인 페이지에서 변경됨');
  await expect(page).not.toHaveURL(/login/i);

  // Expected 2) 대시보드 진입 시 사용자 메뉴 노출 (대시보드 렌더링까지 최대 15초 대기)
  logger.expected('대시보드 내 사용자 메뉴 노출');
  await expect(loginPage.userMenuLink()).toBeVisible({ timeout: 15_000 });
});

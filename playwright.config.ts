// ============================================================================
// playwright.config.ts
// ----------------------------------------------------------------------------
// Playwright 테스트 러너 전역 설정.
// - 실행 방식(병렬/순차, worker 수, retries)
// - 리포터 설정 (list, html, junit)
// - 브라우저 컨텍스트 기본값 (viewport, locale, timezone, trace, screenshot)
// - `.env` 로부터 환경변수 로딩
// ============================================================================

import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

// 프로젝트 루트의 .env 파일 로딩 → process.env.* 에 주입
// (env.ts 와 baseURL 등에서 사용)
dotenv.config({ path: path.resolve(__dirname, '.env') });

export default defineConfig({
  testDir: './tests',                       // 테스트 스펙 디렉토리
  fullyParallel: false,                     // 테스트 파일 간 병렬 실행 OFF (로그인/쿠키 상태 충돌 방지)
  forbidOnly: !!process.env.CI,             // CI 환경에서는 test.only() 사용 금지
  retries: process.env.CI ? 1 : 0,          // CI 에서만 1회 재시도
  workers: 1,                               // 워커 1개 (순차 실행) — 상태 공유 자원 충돌 최소화

  // 테스트 결과 리포팅 방식 (3가지 병행)
  reporter: [
    ['list'],                                            // 콘솔 실시간 출력
    ['html', { outputFolder: 'reports/html', open: 'never' }], // HTML 리포트 (npm run report 로 오픈)
    ['junit', { outputFile: 'reports/junit.xml' }],      // CI 연동용 JUnit XML
  ],
  outputDir: 'reports/test-results',        // 실패 시 스크린샷/트레이스 저장 위치
  timeout: 120_000,                         // 테스트 전체 제한시간 120초 (업로드/저장 지연 고려)
  expect: { timeout: 10_000 },              // expect() 단건 검증 대기시간 10초

  // 모든 테스트의 브라우저 컨텍스트 기본값
  use: {
    baseURL: process.env.BASE_URL,          // page.goto('/...') 상대 경로 기준
    headless: process.env.HEADLESS !== 'false', // HEADLESS=false 이면 브라우저 실제 표시
    viewport: { width: 1440, height: 900 }, // 데스크톱 표준 해상도
    ignoreHTTPSErrors: true,                // 사내/QA 환경 self-signed 인증서 허용
    trace: 'retain-on-failure',             // 실패한 테스트만 trace 파일 보존
    screenshot: 'only-on-failure',          // 실패 시 스크린샷 저장
    video: 'retain-on-failure',             // 실패 시 녹화 영상 보존
    actionTimeout: 15_000,                  // click/fill 등 액션 1건 대기 15초
    navigationTimeout: 30_000,              // 페이지 전환 대기 30초
    locale: 'ko-KR',                        // 브라우저 언어 한국어
    timezoneId: 'Asia/Seoul',               // 브라우저 시간대 서울 (시간 관련 UI 일관성)
  },

  // 브라우저 프로젝트 (필요시 firefox/webkit 추가 가능)
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});

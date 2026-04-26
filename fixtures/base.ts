// ============================================================================
// fixtures/base.ts
// ----------------------------------------------------------------------------
// Playwright 커스텀 fixture.
//
// 각 테스트 스펙에서 아래처럼 쓰게 해준다:
//   import { test, expect } from '../fixtures/base';
//   test('...', async ({ loginPage, companyPage, domainPage, logger, page }) => { ... });
//
// 왜 필요한가?
//  - 반복되는 `new LoginPage(page)` 생성을 자동화
//  - logger 는 테스트 이름을 파일명으로 사용하면서, 테스트 종료 시점에 파일 저장까지
//    자동으로 마무리 (teardown)
// ============================================================================

import { test as base } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { CompanyDetailsPage } from '../pages/CompanyDetailsPage';
import { DomainSettingsPage } from '../pages/DomainSettingsPage';
import { Logger } from '../utils/logger';

// 테스트 함수의 인자로 주입될 추가 fixture 타입 정의
type Fixtures = {
  logger: Logger;                    // 테스트별 파일 로거
  loginPage: LoginPage;              // 로그인 Page Object
  companyPage: CompanyDetailsPage;   // 회사 상세 Page Object
  domainPage: DomainSettingsPage;    // Domain Settings Page Object
};

/**
 * base.extend 로 기본 test 에 커스텀 fixture 를 얹은 확장 test.
 * - 각 fixture 함수 signature: async ({ 의존성 }, use, testInfo) => {}
 * - use(value) 호출 전/후 로직이 setup/teardown 이 된다.
 */
export const test = base.extend<Fixtures>({
  /**
   * logger fixture.
   * - testInfo.title 을 파일명에 쓰기 위해 공백 → 언더스코어로 치환
   * - use() 이후(= 테스트 종료 후) logger.save() 로 파일에 플러시
   */
  logger: async ({}, use, testInfo) => {
    const logger = new Logger(testInfo.title.replace(/\s+/g, '_'));
    await use(logger);
    logger.save();
  },

  // Page Object fixture들 — Playwright 의 page fixture 를 의존성으로 받아 생성해서 넘겨줌
  loginPage:   async ({ page }, use) => { await use(new LoginPage(page)); },
  companyPage: async ({ page }, use) => { await use(new CompanyDetailsPage(page)); },
  domainPage:  async ({ page }, use) => { await use(new DomainSettingsPage(page)); },
});

// expect 는 Playwright 기본 것을 그대로 re-export → 테스트에서 별도 import 불필요
export { expect } from '@playwright/test';

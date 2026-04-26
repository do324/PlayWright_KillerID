// ============================================================================
// LoginPage.ts
// ----------------------------------------------------------------------------
// KillerID 로그인 페이지에 대한 Page Object Model(POM) 클래스.
// - 테스트 스크립트에서 로그인/로그아웃/쿠키 배너 처리 등 반복되는 동작을
//   한 곳에 모아두기 위한 목적.
// - 각 테스트(spec)에서는 `new LoginPage(page).loginAsAdmin()` 형태로 재사용.
// ============================================================================

import { Page, expect } from '@playwright/test';
// env: 로그인 URL, 관리자 계정 정보 등 환경변수 묶음 (utils/env.ts)
import { env } from '../utils/env';

export class LoginPage {
  // 생성자에서 Playwright Page 객체를 주입받아 내부에서 사용.
  // private readonly 로 선언하여 외부에서 직접 건드리지 못하게 캡슐화.
  constructor(private readonly page: Page) {}

  // --------------------------------------------------------------------------
  // [Locators] 화면 요소 선택자 정의
  // - 함수 형태(() => ...)로 선언한 이유:
  //   호출 시점에 Locator 를 새로 만들어야 DOM 변경(재렌더) 이후에도 유효하기 때문.
  // --------------------------------------------------------------------------
  readonly emailInput     = () => this.page.locator('#inputEmail5');          // 이메일 입력창
  readonly passwordInput  = () => this.page.locator('#inputPassword3');       // 비밀번호 입력창
  readonly adminCheckbox  = () => this.page.locator('#admin-login');          // "관리자 로그인" 체크박스
  readonly submitBtn      = () => this.page.locator('button[type="submit"]'); // 로그인 제출 버튼
  // 로그인 후 노출되는 상단 네비 "User" 탭 (href 기반 안정 매칭).
  // 텍스트 기반으로 하면 사이드바의 숨겨진 <a href="#!/user/detail/..."> 다수가 먼저 매칭되어 hidden 판정됨.
  readonly userMenuLink   = () => this.page.locator('a[href="#!/users"]').first();
  readonly themeLogo      = () => this.page.locator('img#theme');             // 테마 로고 (로고 업로드/삭제 테스트에서 사용)

  // --------------------------------------------------------------------------
  // [Actions] 화면에 대한 동작(행위) 메서드
  // --------------------------------------------------------------------------

  /**
   * 로그인 페이지로 이동.
   * - waitUntil: 'load' → 모든 리소스(이미지/스타일 등) 로딩까지 대기.
   */
  async goto() {
    await this.page.goto(env.loginUrl, { waitUntil: 'load' });
  }

  /**
   * 관리자(admin) 계정으로 로그인하는 전체 플로우.
   *
   *  1) 로그인 페이지 접속
   *  2) 이메일/비밀번호 입력 (env 에서 가져옴)
   *  3) "관리자 로그인" 체크박스가 존재하면 체크
   *  4) 제출 버튼 클릭
   *  5) 페이지 로드 대기 + 여유시간 2초
   *  6) URL 에 'login' 문자열이 없음을 확인 → 로그인 성공 검증
   *  7) 쿠키 배너가 떠 있으면 닫아줌
   */
  async loginAsAdmin() {
    // 매 로그인 시작 시 쿠키/저장소 클리어 — 연속 실행 시 서버가 직전 도메인을 기억해
    // "도메인 기반 로그인 폼" 으로 변형되는 것을 원천 차단.
    await this.page.context().clearCookies().catch(() => {});

    await this.goto();

    // 그래도 도메인 기반 로그인 폼이면 "다른 도메인 계정으로 로그인" 버튼 fallback.
    // 클릭 후 #inputEmail5 가 visible 될 때까지 명시적 대기.
    const emailVisible = await this.emailInput().first().isVisible().catch(() => false);
    if (!emailVisible) {
      const otherLoginBtn = this.page.locator('button', { hasText: /다른 도메인|다른 계정/ }).first();
      if (await otherLoginBtn.count() > 0) {
        await otherLoginBtn.click({ timeout: 5000 }).catch(() => {});
      }
      await this.emailInput().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
    }

    // 자격 증명 입력
    await this.emailInput().fill(env.adminEmail);
    await this.passwordInput().fill(env.adminPassword);

    // 관리자 체크박스 처리:
    //  - count() 로 요소 존재 여부 확인 (환경에 따라 없을 수도 있음)
    //  - 이미 체크되어 있지 않을 때만 체크 (force: true 로 가려짐/CSS 이슈 회피)
    const cb = this.adminCheckbox();
    if (await cb.count() && !(await cb.isChecked())) {
      await cb.check({ force: true });
    }

    // 로그인 제출
    await this.submitBtn().click();

    // 로그인 후 리다이렉트 완료 대기
    await this.page.waitForLoadState('load');
    await this.page.waitForTimeout(2000); // 서버 응답/렌더 지연 여유분

    // 현재 URL 에 'login' 이 포함되지 않아야 → 로그인 성공으로 간주
    await expect(this.page).not.toHaveURL(/login/i);

    // 쿠키 동의 배너가 떠 있다면 제거 (후속 클릭 방해 방지)
    await this.dismissCookieBanner();
  }

  /**
   * 로그아웃 처리.
   *
   * 이전엔 `/page/logout` 으로 navigate 했으나 해당 path 는 서버가 로그아웃 처리하지
   * 않아 실제 세션이 남음. 유저 드롭다운 안의 "Logout" 링크는 실제로 로그아웃 동작을
   * 수행하므로 DOM 에서 찾아 직접 click (링크가 드롭다운 안에 숨겨져 있어도 click 가능).
   */
  async logout() {
    await this.page.evaluate(() => {
      const links = document.querySelectorAll('a');
      for (const l of Array.from(links)) {
        if ((l.textContent || '').trim() === 'Logout') {
          (l as HTMLAnchorElement).click();
          return;
        }
      }
    });
    await this.page.waitForLoadState('load');
    await this.page.waitForTimeout(1500); // 로그아웃 후 redirect 여유
  }

  /**
   * 쿠키 동의 배너가 있으면 "Ok" 버튼을 눌러 닫는다.
   * - 배너가 없을 수도 있으므로 count() 로 먼저 확인.
   * - catch(() => {}) : 닫는 도중 실패해도 테스트가 죽지 않도록 무시.
   */
  async dismissCookieBanner() {
    const btn = this.page.locator('//button[text()="Ok"]').first();
    if (await btn.count()) {
      await btn.click({ timeout: 3000 }).catch(() => {});
    }
  }
}

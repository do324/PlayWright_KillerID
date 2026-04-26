// ============================================================================
// pages/CompanyDetailsPage.ts
// ----------------------------------------------------------------------------
// "Company" 메뉴 → 회사 상세 정보 페이지에 대한 Page Object.
//
// 포함 기능:
//  - Company 메뉴 이동 / Edit 모드 진입 / Save 클릭
//  - 조직명, 국가, 관리자 이름/이메일, 보조 이메일, 타임존 입력/조회
//  - 헤더/테마 로고 이미지 요소 노출
//
// 설계 포인트:
//  - AngularJS ng-model 기반이라 일반 fill() 만으로는 바인딩이 안 되는 케이스가 있음
//    → updateInput() 처럼 DOM 값을 비우고 input/change 이벤트를 수동 발생시키는 방식 사용
//  - 모든 locator 는 "함수"로 선언 (호출 시점에 새로 생성되어 재렌더링에도 안전)
// ============================================================================

import { Page, expect } from '@playwright/test';

export class CompanyDetailsPage {
  constructor(private readonly page: Page) {}

  // --------------------------------------------------------------------------
  // [Locators] 화면 요소 선택자
  // --------------------------------------------------------------------------

  // 상단 네비게이션
  // href 기반 매칭 — 텍스트 "Company" 앞에 아이콘(빈 generic)이 붙어서 `/^Company$/` 로는 못 잡힘
  readonly companyMenu = () => this.page.locator('a[href="#!/company"]').first();                     // "Company" 메뉴 링크
  // 버튼 내부 아이콘(generic) 때문에 텍스트가 " Edit" 형태 → 앵커 없이 단어 경계로 매칭
  readonly editBtn     = () => this.page.locator('button', { hasText: /\bEdit\b/ }).first();          // 우상단 Edit 버튼
  readonly saveBtn     = () => this.page.locator('div.page-footer.text-center > button.btn.btn-sky'); // 하단 Save 버튼 (편집 모드에서만 노출)

  // 회사 기본 정보 입력 요소
  readonly orgName          = () => this.page.locator('input[name="orgName"]');                       // 조직명
  readonly country          = () => this.page.locator('select[ng-model="company.country"]');         // 국가 드롭다운
  readonly adminFirstName   = () => this.page.locator('input[name="adminFirstName"]');               // 관리자 이름
  readonly adminLastName    = () => this.page.locator('input[name="adminLastName"]');                // 관리자 성
  readonly adminEmail       = () => this.page.locator('input[name="adminEmail"]');                   // 관리자 이메일
  readonly secondaryEmail   = () => this.page.locator('input[ng-model="company.secondaryEmail"]');   // 보조 이메일
  readonly timeZone         = () => this.page.locator('select[ng-model="company.timeZoneId"]');      // 타임존 select
  readonly timezoneView     = () => this.page.locator('p').filter({ hasText: /GMT/ }).first();       // 뷰 모드에서 "GMT..." 문구 표시 영역

  // 로고 이미지 요소 (LogoHelper 에서 주로 사용)
  readonly headerLogoImg = () => this.page.locator('img#header');
  readonly themeLogoImg  = () => this.page.locator('img#theme');

  // --------------------------------------------------------------------------
  // [Actions] 네비게이션 / 저장
  // --------------------------------------------------------------------------

  /**
   * AngularJS 로딩 오버레이(`div.loading-bg`) 가 사라질 때까지 대기.
   * - 이 오버레이는 pointer-events 를 가로채서 Edit 버튼 등 클릭을 막음.
   * - 15초까지 기다리고 그래도 안 사라지면 그냥 진행.
   */
  private async waitForLoadingDone() {
    await this.page
      .locator('div.loading-bg')
      .first()
      .waitFor({ state: 'hidden', timeout: 15_000 })
      .catch(() => {});
  }

  /**
   * Company 메뉴 클릭 → 상세 로딩 대기 → Edit 버튼 클릭 → 편집 모드 진입.
   * waitForLoadingDone() 으로 AngularJS 로딩 오버레이 차단 회피.
   */
  async navigateToEdit() {
    await this.companyMenu().click();
    await this.page.waitForLoadState('load');
    await this.waitForLoadingDone();
    await this.page.waitForTimeout(1000);
    await this.editBtn().click();
    await this.page.waitForLoadState('load');
    await this.waitForLoadingDone();
    await this.page.waitForTimeout(1000);
  }

  /**
   * 저장 후 검증을 위해 다시 편집 모드로 재진입할 때 사용.
   * 현재는 navigateToEdit 과 동일하지만, 의도를 드러내기 위해 별도 메서드로 분리.
   */
  async reEnterEdit() {
    await this.navigateToEdit();
  }

  /**
   * Save 버튼 클릭.
   *
   * 왜 locator.click() 이 아니라 evaluate + querySelector().click() 을 쓰는가?
   *  - 해당 버튼은 일부 화면에서 다른 요소에 가려지거나 Angular 바인딩 타이밍 문제로
   *    Playwright 기본 click 이 실패하는 케이스가 있었음.
   *  - DOM 수준에서 직접 클릭하면 hit-test 를 우회할 수 있음.
   */
  async clickSave() {
    await this.saveBtn().scrollIntoViewIfNeeded();
    await this.page.waitForTimeout(1000);
    await this.page.evaluate(() => {
      (document.querySelector('div.page-footer.text-center > button.btn.btn-sky') as HTMLButtonElement)?.click();
    });
    await this.page.waitForLoadState('load');
    await this.page.waitForTimeout(3000); // 저장 후 서버 반영 + 뷰 재렌더 여유
  }

  // --------------------------------------------------------------------------
  // [Form helpers] 입력 값 set/get
  // --------------------------------------------------------------------------

  /**
   * AngularJS 바인딩된 input 에 새 값을 "안전하게" 주입.
   *
   *  1) 스크롤 → 보이게
   *  2) DOM value 를 비우고 input/change 이벤트 발생 (Angular 가 이전 값 해제하도록)
   *  3) Playwright fill() 로 새 값 입력
   *  4) input/change 이벤트 재발생 → ng-model 최종 반영
   *
   * ngModel 인자는 해당 input 의 ng-model 속성 문자열 (예: 'company.name')
   */
  async updateInput(locator: ReturnType<Page['locator']>, ngModel: string, value: string) {
    await locator.scrollIntoViewIfNeeded();

    // 기존 값 초기화 + 이벤트 발생 (Angular 바인딩 리셋)
    await this.page.evaluate(
      ({ model }) => {
        const el = document.querySelector(`[ng-model="${model}"]`) as HTMLInputElement;
        if (!el) return;
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      },
      { model: ngModel },
    );
    await this.page.waitForTimeout(500);

    // 신규 값 입력 + 이벤트 전파
    await locator.click();
    await locator.fill(value);
    await locator.dispatchEvent('input');
    await locator.dispatchEvent('change');
  }

  /** input 의 현재 값(trim) 반환 */
  async getInputValue(locator: ReturnType<Page['locator']>): Promise<string> {
    return (await locator.inputValue()).trim();
  }

  /** select 의 현재 선택된 option 텍스트(trim) 반환 */
  async getSelectedOptionText(select: ReturnType<Page['locator']>): Promise<string> {
    return (
      await select.evaluate((el: HTMLSelectElement) => {
        const opt = el.options[el.selectedIndex];
        return opt ? opt.text.trim() : '';
      })
    );
  }

  // --------------------------------------------------------------------------
  // [도메인 특화 helpers]
  // --------------------------------------------------------------------------

  /** 국가 선택 (label 기준, 예: 'United States') */
  async selectCountry(label: string) {
    await this.country().selectOption({ label });
  }

  /**
   * 타임존 select 에서 "부분 문자열"로 option 을 찾아 선택.
   * (예: 'Kiev' → '(GMT+02:00) Kiev' 선택)
   *
   * - selectOption({ label }) 는 완전 일치만 되므로, 옵션 텍스트 내부에 포함된
   *   도시명만 알고 있을 때 사용.
   * - Angular 반영을 위해 change/input 이벤트 + scope.$apply 까지 수동 트리거
   *   (`sel.value` 만 바꾸고 change 만 던지면 디지스트가 안 돌아 ng-model 미반영 → 저장 시 원복됨)
   * - 반환값: 매칭된 option 의 전체 텍스트 (검증/로깅에 활용)
   */
  async selectTimezoneByPartialText(partial: string): Promise<string> {
    return await this.timeZone().evaluate(
      (sel: HTMLSelectElement, needle: string) => {
        const opt = Array.from(sel.options).find((o) => o.text.includes(needle));
        if (!opt) return '';
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        // AngularJS scope 반영 — change 이벤트만으론 ng-model 업데이트가 안 됨
        const scope = (window as any).angular?.element(sel)?.scope?.();
        if (scope && typeof scope.$apply === 'function') {
          try { scope.$apply(); } catch {}
        }
        return opt.text.trim();
      },
      partial,
    );
  }

  /** 현재 선택된 타임존 option 의 텍스트 */
  async getCurrentTimezoneLabel(): Promise<string> {
    return this.page.evaluate(() => {
      const opt = document.querySelector('select[ng-model="company.timeZoneId"] option:checked') as HTMLOptionElement | null;
      return opt ? opt.text.trim() : '';
    });
  }

  /**
   * 편집 모드에 진입했는지 단언 (Save 버튼이 보이면 편집 모드로 간주).
   * - 테스트의 expected 단계에서 호출.
   */
  async expectInEditMode() {
    await expect(this.saveBtn()).toBeVisible();
  }
}

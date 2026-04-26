// ============================================================================
// pages/DomainSettingsPage.ts
// ----------------------------------------------------------------------------
// "Company" → "Domain Settings" 탭에 대한 Page Object.
//
// 포함 기능:
//  - Company 메뉴 → Domain Settings 탭 이동 → Edit 진입 / Save
//  - 이름 표시 순서 (First-Last / Last-First) 라디오 조작
//  - 편집 가능한 필드 개수 카운트 (진입 검증용)
//
// 참고:
//  - 화면 속성명이 실제로 "nameOder" (오타) 로 되어 있는데, 서버 DTO 속성과 일치시키기
//    위해 그대로 사용. 임의로 고치면 바인딩이 깨지므로 수정 금지.
// ============================================================================

import { Page, expect } from '@playwright/test';

export class DomainSettingsPage {
  constructor(private readonly page: Page) {}

  // --------------------------------------------------------------------------
  // [Locators]
  // --------------------------------------------------------------------------
  // href 기반 매칭 — 텍스트 앞의 아이콘(빈 generic) 때문에 `/^Company$/` 로는 못 잡힘
  readonly companyMenu = () => this.page.locator('a[href="#!/company"]').first();                    // "Company" 메뉴
  readonly domainTab   = () => this.page.locator('a').filter({ hasText: /Domain\s*Setting/i }).first(); // "Domain Setting(s)" 탭
  // 버튼 내부에 아이콘(generic)이 있어서 텍스트가 " Edit" 형태 → 앵커 없이 매칭
  readonly editBtn     = () => this.page.locator('button', { hasText: /\bEdit\b/ }).first();
  readonly saveBtn     = () => this.page.locator('div.page-footer.text-center > button.btn.btn-sky');

  // 이름 순서 라디오 (AngularJS 오타 속성 "nameOder" 그대로 사용)
  readonly firstLastRadio = () => this.page.locator('input[ng-model="company.nameOder"][value="0"]'); // First Last
  readonly lastFirstRadio = () => this.page.locator('input[ng-model="company.nameOder"][value="1"]'); // Last First

  // --------------------------------------------------------------------------
  // [Navigation / Save]
  // --------------------------------------------------------------------------

  /**
   * AngularJS 로딩 오버레이(`div.loading-bg`) 가 사라질 때까지 대기.
   * - 이 오버레이는 pointer-events 를 가로채서 탭/버튼 클릭을 막음.
   * - 15초까지 기다리고, 그래도 안 사라지면 그냥 진행 (catch).
   */
  private async waitForLoadingDone() {
    await this.page
      .locator('div.loading-bg')
      .first()
      .waitFor({ state: 'hidden', timeout: 15_000 })
      .catch(() => {});
  }

  /** Company 메뉴 → Domain Settings 탭 → Edit 버튼 순차 클릭 */
  async navigateToEdit() {
    await this.companyMenu().click();
    await this.page.waitForLoadState('load');
    await this.waitForLoadingDone();
    await this.page.waitForTimeout(1000);
    await this.domainTab().click();
    await this.waitForLoadingDone();
    await this.page.waitForTimeout(1000);
    await this.editBtn().click();
    await this.page.waitForLoadState('load');
    await this.waitForLoadingDone();
    await this.page.waitForTimeout(1000);
  }

  /** 저장 후 재진입 (의미 명확화를 위해 래퍼로 분리) */
  async reEnterEdit() {
    await this.navigateToEdit();
  }

  /**
   * Save 버튼 클릭 (CompanyDetailsPage 와 동일한 이유로 DOM 레벨 클릭 사용).
   */
  async clickSave() {
    await this.saveBtn().scrollIntoViewIfNeeded();
    await this.page.waitForTimeout(1000);
    await this.page.evaluate(() => {
      (document.querySelector('div.page-footer.text-center > button.btn.btn-sky') as HTMLButtonElement)?.click();
    });
    await this.page.waitForLoadState('load');
    await this.page.waitForTimeout(3000);
  }

  // --------------------------------------------------------------------------
  // [도메인 특화 동작]
  // --------------------------------------------------------------------------

  /**
   * 현재 체크된 name order 라디오의 value 반환.
   * - '0' = First Last / '1' = Last First / '' = 선택 없음
   */
  async getCurrentNameOrder(): Promise<string> {
    return this.page.evaluate(() => {
      const el = document.querySelector('input[ng-model="company.nameOder"]:checked') as HTMLInputElement | null;
      return el ? el.value : '';
    });
  }

  /**
   * 이름 순서 라디오 선택.
   * - force: true 로 CSS 가려짐 회피 (라디오가 커스텀 스타일로 숨겨진 경우 대비)
   */
  async selectNameOrder(order: '0' | '1') {
    const radio = order === '0' ? this.firstLastRadio() : this.lastFirstRadio();
    await radio.click({ force: true });
    await this.page.waitForTimeout(500);
  }

  /**
   * 현재 편집 가능한 입력 요소 개수 카운트.
   * - disabled / hidden 제외한 input, select, textarea 를 모두 합산.
   * - "편집 모드 진입 성공 시 필드가 1개 이상 존재함" 을 증명하는 용도.
   */
  async countEditableFields(): Promise<number> {
    return this.page.evaluate(() => {
      const sel = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';
      return document.querySelectorAll(sel).length;
    });
  }

  /** 편집 모드 진입 단언 (Save 버튼 노출 여부) */
  async expectInEditMode() {
    await expect(this.saveBtn()).toBeVisible();
  }
}

// ============================================================================
// utils/logoHelper.ts
// ----------------------------------------------------------------------------
// 헤더 로고 / 테마 로고 업로드·삭제·검증을 담당하는 헬퍼.
//
// 왜 별도 파일인가?
//  - KillerID 관리자 화면은 AngularJS 기반으로, <input type="file"> 가 숨겨져 있거나
//    ng-model 로 바인딩되어 있어서 단순 setInputFiles / click 만으로는 업로드/삭제가
//    먹지 않는다. DOM 조작 + Angular scope.$apply 트리거가 필요함.
//  - 또한 실제 "로고가 바뀌었는지" 확인하려면 이미지의 픽셀을 해시(=앞부분 일부)해서
//    비교해야 한다. 이를 공통 로직으로 모아둔 것이 이 파일.
//
// 두 로고 공통 패턴 (header/theme) 을 LogoKind 로 추상화.
// ============================================================================

import { Page } from '@playwright/test';

/** 로고 종류 — header: 관리자 헤더 로고, theme: 로그인 페이지 테마 로고 */
type LogoKind = 'header' | 'theme';

// 로고 종류별 상수 맵 — 한 곳에서 관리해서 오타/누락 방지
const IMG_ID: Record<LogoKind, string> = { header: 'header', theme: 'theme' };
const REST_PATH: Record<LogoKind, string> = {
  header: '/rest/public/headerLogo',   // 헤더 로고 이미지 REST 엔드포인트
  theme:  '/rest/public/themeLogo',    // 테마 로고 이미지 REST 엔드포인트
};
const UPLOAD_INPUT_ID: Record<LogoKind, string> = {
  header: 'headerLogoUpload',          // 헤더 로고 업로드용 input[type=file] id
  theme:  'themeLogoUpload',           // 테마 로고 업로드용 input[type=file] id
};

export class LogoHelper {
  constructor(private readonly page: Page) {}

  /**
   * 현재 로고 이미지의 "해시"를 반환.
   *
   * 실제 SHA 가 아니라, 캔버스로 그린 PNG DataURL 의 특정 구간 문자열(50..250)을
   * 지문(fingerprint) 으로 사용. 두 호출 결과가 다르면 이미지가 변경됐다고 판단.
   *
   * 주의:
   *  - cache-busting 을 위해 img.src 에 `?t=<timestamp>` 부착
   *  - naturalWidth === 0 이면 아직 로드 안 됨 → 'empty' 반환
   *  - getContext 실패 등 예외 시 'error' 반환
   */
  async getHash(kind: LogoKind): Promise<string> {
    return this.page.evaluate(
      async ({ imgId, restPath }) => {
        try {
          // id 로 찾거나 CSS selector 로 폴백
          const img: HTMLImageElement = document.getElementById(imgId) as HTMLImageElement
            ?? (document.querySelector(`img#${imgId}`) as HTMLImageElement);
          if (!img) return 'empty';

          // 캐시 무효화 + 로드 대기
          img.src = `${restPath}?t=${Date.now()}`;
          await new Promise((res) => setTimeout(res, 3000));
          if (!img.naturalWidth) return 'empty';

          // 캔버스에 그려 PNG DataURL 얻기
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) return 'error';
          ctx.drawImage(img, 0, 0);
          const data = canvas.toDataURL('image/png');

          // 전체 DataURL 대신 일부 구간만 반환 → 메모리/로그 효율
          return data.substring(50, 250);
        } catch (e) {
          return 'error';
        }
      },
      { imgId: IMG_ID[kind], restPath: REST_PATH[kind] },
    );
  }

  /**
   * 업로드 직후 "미리보기" 영역의 이미지 src 를 반환.
   *
   * DOM 구조:
   *  - div.logo-placeholder                       (0번: header 미리보기 자리)
   *  - div.logo-placeholder.tlogo-placeholder     (1번: theme 미리보기 자리)
   *
   * ⚠ 주의: 업로드 전엔 header 자리에 img 가 아예 없을 수 있음.
   *         이 때 `document.querySelectorAll('.logo-placeholder img')` 로 flat 쿼리하면
   *         img 배열의 인덱스가 placeholder 인덱스와 어긋나므로,
   *         반드시 placeholder 단위로 먼저 선택한 뒤 그 안에서 img 를 찾아야 함.
   *
   * 업로드 직후에는 src 가 `data:image/...` (DataURL) 형식이어야 정상.
   */
  async getPreviewSrc(kind: LogoKind): Promise<string> {
    const phIndex = kind === 'header' ? 0 : 1;
    return this.page.evaluate(
      (i) => {
        const phs = document.querySelectorAll('div.logo-placeholder');
        const ph = phs[i];
        if (!ph) return '';
        const img = ph.querySelector('img') as HTMLImageElement | null;
        return img?.src ?? '';
      },
      phIndex,
    );
  }

  /**
   * 로고 파일 업로드.
   *
   *  1) 숨겨진 <input type="file"> 를 강제로 보이게 만들고 (Playwright 가 파일 선택 가능하도록)
   *  2) setInputFiles() 로 파일 경로 주입
   *  3) AngularJS 의 ng-model 반영을 위해 'change' 이벤트를 수동 발생 + scope.$apply()
   *  4) UI 반영 여유 대기 (2초)
   */
  async upload(kind: LogoKind, filePath: string): Promise<void> {
    const id = UPLOAD_INPUT_ID[kind];

    // 1) input 요소 가시화 (display/visibility/opacity/hidden 속성 제거)
    await this.page.evaluate((inputId) => {
      const el = document.getElementById(inputId) as HTMLInputElement;
      if (el) {
        el.style.display = 'block';
        el.style.visibility = 'visible';
        el.style.opacity = '1';
        el.removeAttribute('hidden');
      }
    }, id);

    // 2) 파일 주입
    const input = this.page.locator(`#${id}`);
    await input.setInputFiles(filePath);

    // 3) Angular 반영 트리거
    await this.page.evaluate((inputId) => {
      const el = document.getElementById(inputId) as HTMLInputElement;
      if (!el) return;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      // AngularJS scope 에 수동 반영
      const scope = (window as any).angular?.element(el)?.scope?.();
      const ngModel = el.getAttribute('ng-model');
      if (scope && ngModel && typeof scope.$apply === 'function') {
        try { scope.$apply(); } catch {}
      }
    }, id);

    // 4) UI/바인딩 완료 대기
    await this.page.waitForTimeout(2000);
  }

  /**
   * 로고 삭제 (reset 버튼 클릭).
   *
   * - 삭제 버튼은 ng-click="resetHeaderLogo();" / "resetThemeLogo();" (뒤에 세미콜론 붙음)
   *   → [ng-click^="resetHeaderLogo"] 처럼 starts-with 매칭 필요
   * - confirm 다이얼로그가 뜨므로 page.once('dialog') 로 accept 예약
   * - 클릭 방법 3중 폴백:
   *     (a) 버튼 DOM 직접 click
   *     (b) jQuery trigger
   *     (c) angular scope 함수 직접 호출 + $apply
   *   → AngularJS 환경에서 하나가 막혀도 나머지로 성공 가능성 확보
   */
  async delete(kind: LogoKind): Promise<void> {
    const resetFn = kind === 'header' ? 'resetHeaderLogo' : 'resetThemeLogo';

    // confirm 다이얼로그 자동 수락 (한 번만 작동)
    this.page.once('dialog', (d) => d.accept().catch(() => {}));

    await this.page.evaluate((fn) => {
      // ng-click 값에 세미콜론(`;`)이 붙어있어 완전 일치 selector 는 실패
      //   ex) ng-click="resetHeaderLogo();"
      // → starts-with 매칭으로 변경
      const sel = `button[ng-click^="${fn}"]`;

      // (a) DOM 직접 클릭
      const btn = document.querySelector(sel) as HTMLButtonElement;
      if (btn) { btn.click(); return; }

      // (b) jQuery 있으면 trigger
      const jq = (window as any).jQuery;
      if (jq) { jq(sel).trigger('click'); return; }

      // (c) Angular scope 함수 직접 호출
      const scope = (window as any).angular?.element(document.body)?.scope?.();
      if (scope && typeof scope[fn] === 'function') {
        scope[fn](); scope.$apply?.();
      }
    }, resetFn);

    await this.page.waitForTimeout(1500);
  }

  /**
   * 로고 이미지가 실제로 로드될 때까지 polling.
   *
   * - naturalWidth > 0 이면 "표시되고 있음" 으로 판정.
   * - 5회 시도마다 페이지 reload → 브라우저 이미지 캐시로 인해 안 바뀌어 보이는 현상 회피.
   * - timeout 초과 시 false.
   */
  async waitForLogoVisible(kind: LogoKind, timeoutSec: number): Promise<boolean> {
    const imgId = IMG_ID[kind];
    const deadline = Date.now() + timeoutSec * 1000;
    let attempts = 0;
    while (Date.now() < deadline) {
      const ok = await this.page.evaluate((id) => {
        const el = document.getElementById(id) as HTMLImageElement | null;
        return !!el && el.naturalWidth > 0;
      }, imgId);
      if (ok) return true;
      attempts++;
      if (attempts % 5 === 0) {
        await this.page.reload({ waitUntil: 'load' }).catch(() => {});
      }
      await this.page.waitForTimeout(1000);
    }
    return false;
  }

  /**
   * 해시가 known 값과 달라질 때까지 polling.
   *
   * - 로고 업로드/삭제가 실제 반영됐는지 확인할 때 사용.
   * - 'empty' / 'error' 는 과도기 상태로 간주하고 계속 polling.
   * - 5회 시도마다 reload 로 캐시 회피.
   * - timeout 초과 시 마지막으로 읽은 해시를 그대로 반환 (실패 판정은 호출부에서).
   */
  async waitForHashChange(kind: LogoKind, known: string, timeoutSec: number): Promise<string> {
    const deadline = Date.now() + timeoutSec * 1000;
    let attempts = 0;
    while (Date.now() < deadline) {
      const h = await this.getHash(kind);
      if (h && h !== known && h !== 'empty' && h !== 'error') return h;
      attempts++;
      if (attempts % 5 === 0) {
        await this.page.reload({ waitUntil: 'load' }).catch(() => {});
      }
      await this.page.waitForTimeout(1000);
    }
    return await this.getHash(kind);
  }
}

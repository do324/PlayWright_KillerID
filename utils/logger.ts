// ============================================================================
// utils/logger.ts
// ----------------------------------------------------------------------------
// 테스트 실행 로그를 파일과 콘솔에 동시에 남기는 경량 로거.
// - 테스트 케이스(TC) 단위로 `reports/logs/<testName>_<timestamp>.log` 생성
// - step / expected / baseline / cleanupVerify 등 TC 서식에 맞춰진 전용 메서드 제공
// - 기존 Katalon 테스트의 로그 스타일과 1:1 매칭되도록 설계됨
// ============================================================================

import * as fs from 'fs';
import * as path from 'path';

export class Logger {
  private readonly testName: string;   // 테스트 이름 (파일명에 사용)
  private readonly logFile: string;    // 저장될 로그 파일 절대 경로
  private readonly buffer: string[] = []; // 실행 중 누적되는 라인 버퍼

  /**
   * @param testName 테스트 제목 (공백은 호출부에서 '_'로 치환해서 넘기는 것이 일반적)
   */
  constructor(testName: string) {
    this.testName = testName;
    // 파일 시스템에 안전한 타임스탬프 (콜론/점 → 하이픈)
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const dir = path.resolve(__dirname, '..', 'reports', 'logs');
    fs.mkdirSync(dir, { recursive: true });       // 디렉토리 없으면 생성
    this.logFile = path.join(dir, `${testName}_${ts}.log`);
    this.log(`=== ${testName} start ===`);        // 시작 마커
  }

  /** 일반 로그 한 줄 출력 + 버퍼에 적재 */
  log(msg: string): void {
    const line = `[${new Date().toISOString()}] ${msg}`;
    this.buffer.push(line);
    console.log(line);
  }

  // ── TC 서식 전용 헬퍼들 (가독성 있는 태그로 prefix) ──

  /** [TC Step N] 태그로 단계 로그 남김 */
  step(n: number, msg: string): void {
    this.log(`[TC Step ${n}] ${msg}`);
  }

  /** [TC Expected] 태그로 기대결과 로그 남김 */
  expected(msg: string): void {
    this.log(`[TC Expected] ${msg}`);
  }

  /** [Baseline] 원본 값 백업 단계 표시 */
  baseline(msg: string): void {
    this.log(`[Baseline] ${msg}`);
  }

  /** [Cleanup Verify] 원복/정리 검증 단계 표시 */
  cleanupVerify(msg: string): void {
    this.log(`[Cleanup Verify] ${msg}`);
  }

  /**
   * 예외 로깅.
   * - 메시지 + 스택 상위 10줄까지만 기록 (너무 길어지는 것을 방지)
   */
  error(err: unknown): void {
    const e = err as Error;
    this.log(`ERROR: ${e.message}`);
    if (e.stack) {
      e.stack.split('\n').slice(0, 10).forEach((l) => this.log(`  ${l}`));
    }
  }

  /**
   * 버퍼 내용을 실제 파일에 플러시.
   * - fixtures/base.ts 의 logger fixture teardown 에서 호출 → 테스트 1건당 1파일.
   */
  save(): void {
    this.buffer.push(`=== ${this.testName} end ===`); // 종료 마커
    fs.writeFileSync(this.logFile, this.buffer.join('\n'), 'utf8');
  }
}

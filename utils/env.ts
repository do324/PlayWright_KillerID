// ============================================================================
// utils/env.ts
// ----------------------------------------------------------------------------
// 프로젝트 전역에서 사용하는 환경변수 접근 유틸.
// - .env 파일은 playwright.config.ts 의 dotenv.config() 에서 로드됨
// - 필수 변수는 requireEnv() 로 강제 → 누락 시 즉시 에러로 조기 실패
// - 선택 변수는 기본값("")을 반환
// ============================================================================

/**
 * 필수 환경변수를 가져온다.
 * @throws 환경변수가 설정되지 않았거나 빈 문자열이면 예외 발생.
 *         (테스트가 잘못된 설정으로 돌다가 엉뚱한 곳에서 실패하는 상황을 막기 위함)
 */
export function requireEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing required env var: ${key}`);
  return v;
}

/**
 * 환경변수 묶음 (Lazy getter).
 * - getter 로 선언한 이유:
 *   모듈 import 시점이 아니라 실제 접근 시점에 process.env 를 읽으므로,
 *   dotenv 로딩이 끝난 뒤에 값이 정상적으로 보이게 된다.
 */
export const env = {
  // ── 필수 값 (없으면 즉시 에러) ──
  get baseUrl()       { return requireEnv('BASE_URL'); },       // 서비스 베이스 URL (QA/스테이징 등)
  get loginUrl()      { return requireEnv('LOGIN_URL'); },      // 로그인 페이지 절대 URL
  get adminEmail()    { return requireEnv('ADMIN_EMAIL'); },    // 관리자 계정 이메일
  get adminPassword() { return requireEnv('ADMIN_PASSWORD'); }, // 관리자 계정 비밀번호

  // ── 선택 값 (없으면 빈 문자열) ──
  get domainUserEmail()    { return process.env.DOMAIN_USER_EMAIL ?? ''; },    // 일반 도메인 유저 (옵션)
  get domainUserPassword() { return process.env.DOMAIN_USER_PASSWORD ?? ''; }, // 일반 도메인 유저 비번 (옵션)
};

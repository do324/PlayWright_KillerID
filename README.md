# KillerID Playwright Test Suite

Katalon Studio 프로젝트(`KillerID`)의 Groovy 스크립트를 Playwright(TypeScript)로 이식한 테스트 스위트.

## 구조

```
Play_Wright/
├── tests/              # 테스트 스펙 (11개 TC)
├── pages/              # Page Object Model
│   ├── LoginPage.ts
│   ├── CompanyDetailsPage.ts
│   └── DomainSettingsPage.ts
├── fixtures/
│   └── base.ts         # 공통 fixture (logger, pages)
├── utils/
│   ├── env.ts          # 환경변수 로딩
│   ├── logger.ts       # TC Step/Expected/Baseline 로그
│   └── logoHelper.ts   # 헤더/테마 로고 업로드·삭제·해시
├── images/             # 테스트용 이미지 (headerLOGO.png, headerLOGO_B.png)
├── reports/            # 실행 결과 (logs/, html/, junit.xml)
├── playwright.config.ts
├── tsconfig.json
└── package.json
```

## 설치

```bash
cd path/to/PlayWright_KillerID
npm install
npx playwright install chromium
cp .env.example .env
# .env 편집: BASE_URL, LOGIN_URL, ADMIN_EMAIL, ADMIN_PASSWORD 기입
```

## 실행

```bash
npm test                                    # 전체 실행
npm run test:headed                         # 브라우저 창 보이기
npm run test:ui                             # Playwright UI 모드
npx playwright test T88022                  # 특정 TC
npm run report                              # HTML 리포트 열기
```

## 테스트 케이스

| ID      | 내용                                          |
|---------|-----------------------------------------------|
| T87998  | 관리자 로그인                                 |
| T88020  | Company Details 편집 모드 진입                |
| T88021  | 조직명/국가 수정                              |
| T88022  | 헤더 로고 업로드                              |
| T88023  | 헤더 로고 삭제                                |
| T88024  | 테마 로고 업로드 (로그인 페이지 반영)         |
| T88025  | 테마 로고 삭제 (기본 로고 복원)               |
| T88026  | 관리자 이름/이메일 수정                       |
| T88027  | 타임존 변경                                   |
| T88035  | Domain Settings 편집 모드 진입                |
| T88036  | 이름 순서(First Last / Last First) 변경       |

## Katalon 대비 차이점

- **로케이터**: XPath 대신 ng-model / id / placeholder 기반 CSS 우선 (memory 규칙 준수)
- **폼 입력**: `Keys.COMMAND` 이슈 없음 — Playwright `fill()` 사용. Angular 호환을 위해 JS로 `input`/`change` 이벤트 디스패치 병행
- **로그**: `utils/logger.ts`가 `reports/logs/`에 `[TC Step N] / [TC Expected] / [Baseline] / [Cleanup Verify]` 라벨로 저장
- **검증**: 양방향(신값 일치 + 원본과 다름) + 재진입 + 원복 검증 모두 유지
- **독립성**: 각 TC는 단독 실행 가능하며 종료 시 서버 상태 원복

## 환경변수

| 변수                 | 설명                    |
|---------------------|-------------------------|
| `BASE_URL`          | 애플리케이션 베이스 URL |
| `LOGIN_URL`         | 로그인 페이지 URL       |
| `ADMIN_EMAIL`       | 관리자 이메일           |
| `ADMIN_PASSWORD`    | 관리자 비밀번호         |
| `HEADLESS`          | `false`면 창 표시       |

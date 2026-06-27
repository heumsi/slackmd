# slackmd 설계 문서

- **상태**: 설계 승인됨 (구현 전)
- **작성일**: 2026-06-27
- **패키지**: `@heumsi/slackmd` (CLI 명령어: `slackmd`)
- **영감**: [emailmd](https://www.emailmd.dev) — "마크다운으로 작성하면 이메일용 HTML로 렌더링"의 Slack 버전

---

## 1. 개요

slackmd는 **마크다운을 Slack Block Kit JSON으로 변환**하는 도구다. emailmd가 마크다운을 이메일-safe HTML로 바꿔주듯, slackmd는 마크다운을 `chat.postMessage`의 `blocks`에 그대로 넣을 수 있는 Block Kit JSON으로 바꾼다.

핵심 가치(= "그냥 `markdown` 블록 하나에 던지기"보다 나은 이유):

- 진짜 **이미지 블록**(Slack의 `markdown` 블록은 이미지를 링크 텍스트로 격하시킨다)
- **header 블록**으로 시각적 위계
- **버튼·푸터** 같은 Slack 고유 블록(디렉티브)
- 검토·버전관리 가능한 **결정론적 Block Kit JSON** 출력

### 타깃 surface

slackmd는 **메시지(`chat.postMessage`) surface**를 1급 타깃으로 한다. 따라서 메시지에서 검증된 블록 집합에만 앵커링하고, 모달 전용 블록(`alert`, `input` 등)은 매핑 대상에서 제외한다.

---

## 2. 목표 / 비목표

### 목표 (v1)

- CommonMark + GFM 표준 마크다운을 Block Kit JSON으로 변환
- 두 렌더링 엔진 지원: `rich_text`(기본), `markdown`(옵션)
- Slack 고유 디렉티브 4종: `buttons`, `context`, `fields`, `callout`
- CLI + 라이브러리 두 가지 사용 방식
- Slack의 각종 한도(150/3000자, 50블록, table 한도)에 대한 분할/경고 처리
- 픽스처 기반 스냅샷 테스트

### 비목표 (v1에서 제외)

- Slack API로 **실제 전송** (변환만 한다)
- 로컬 **미리보기 렌더링**(HTML 프리뷰 등)
- `card` / `carousel` 등 브랜드뉴 합성 블록의 1급 지원 (→ 이후 디렉티브 옵션)
- 멘션 ID 해석(`@user` → `<@U…>`) — 이후
- 커스텀 테마/스타일 (Slack이 스타일을 통제하므로 대응물 없음)

---

## 3. 렌더링 엔진

마크다운 → 블록 변환 전략을 두 가지로 제공한다. 기본은 `rich_text`, `markdown`은 옵션.

### 3.1 `rich_text` 엔진 (기본)

마크다운을 직접 파싱해 구조화된 Block Kit으로 변환한다. 출력 JSON을 완전히 통제하고, 마크다운의 블록 구조(단락/리스트/인용/코드)가 Slack `rich_text` 요소에 거의 1:1로 매핑된다. 가장 넓은 호환·충실도를 가진다.

### 3.2 `markdown` 엔진 (옵션)

본문을 Slack의 네이티브 `markdown` 블록에 통째로 통과시키고, 그것이 처리하지 못하는 것만 가로챈다(이미지 → `image` 블록, 디렉티브 → 각 블록). 구현이 가볍고 텍스트/표/코드 충실도가 높다.

> **알려진 제약**: Slack 문서는 `markdown` 블록을 "platform AI features를 사용하는 앱"과 연결지어 설명한다. 일반 봇 토큰에서의 동작 여부는 구현 단계에서 실측 검증이 필요하다. 이 불확실성 때문에 기본 엔진을 `rich_text`로 둔다. (→ §11 리스크)

엔진 선택 우선순위: **호출자 명시 옵션(CLI 플래그/API 인자) > 프론트매터 > 기본값(`rich_text`)**.

---

## 4. 매핑 테이블

기본(`rich_text`) 엔진 기준. `markdown` 엔진 차이는 우측에 표기.

| 마크다운 | rich_text 엔진 | markdown 엔진 |
|---|---|---|
| 단락 | `rich_text` › `rich_text_section` | markdown 텍스트로 통과 |
| `**bold**` `__bold__` | text `style.bold` | `**bold**` 유지 |
| `*italic*` `_em_` | text `style.italic` | 유지 |
| `~~strike~~` | text `style.strike` | 유지 |
| `` `code` `` | text `style.code` | 유지 |
| `[txt](url)`, `<url>`, bare URL | `link` 요소 | 유지 |
| `- ` / `* ` 비순서 리스트 | `rich_text_list` style=`bullet` (+`indent` 중첩) | 유지 |
| `1.` 순서 리스트 | `rich_text_list` style=`ordered` (`offset`) | 유지 |
| `- [ ]` / `- [x]` 태스크 | 리스트 + `☐`/`☑` 프리픽스 (기본 `unicode`) | 네이티브 체크박스 유지 |
| `> 인용` | `rich_text_quote` | 유지 |
| ```` ```lang ```` 코드블록 | `rich_text_preformatted` | 유지(하이라이트) |
| `---` 수평선 | `divider` 블록 | 유지 |
| `# … ###### ` 헤딩 | §5 헤딩 전략 | 유지(모든 레벨 동일 렌더) |
| `![alt](url)` 이미지 | `image` 블록 | **가로채 `image` 블록** (격하 회피) |
| GFM 표 | `table` 블록 (셀 rich_text, 정렬 `column_settings`) | 유지 |
| `:emoji:` | `emoji` 요소 | 유지 |
| raw HTML | 태그 제거, 텍스트만 유지(+warning) | 동일 |

### 세부 규칙

- **중첩 리스트**: Slack 방식대로 같은 `rich_text` 블록 안에서 `indent` 레벨이 다른 복수의 `rich_text_list` 요소로 직렬화한다. 예: `A / B / (B1 B2) / C` → `list(indent0:[A,B])`, `list(indent1:[B1,B2])`, `list(indent0:[C])`.
- **태스크리스트**: `rich_text`에는 체크박스 요소가 없다. 기본 `taskList: unicode`는 항목 텍스트 앞에 `☑`(checked)/`☐`(unchecked)를 붙인다. `taskList: emoji`는 `:white_check_mark:`/`:white_large_square:` 이모지 요소를 사용한다.
- **표(table)**: GFM 셀은 인라인 서식을 가질 수 있으므로 `rich_text` 셀로 변환한다. 컬럼 정렬(`:---`, `:--:`, `---:`)은 `column_settings[].align`(left/center/right)로 매핑. 표가 한도(100행 / 20열 / 10,000자)를 초과하면 §8에 따라 경고하고 분할 또는 `rich_text_preformatted` 폴백.
- **인라인 이미지**: `rich_text`는 인라인 이미지를 담을 수 없다. 단락 안의 `![]()`는 별도의 top-level `image` 블록으로 승격하고, 주변 텍스트는 별도 블록으로 분리한다.
- **인용 안의 블록**: `rich_text_quote`는 인라인 요소만 받는다. 인용 안의 리스트·코드블록은 평탄화하거나 별도 블록으로 분리(+warning).
- **중첩 인용**: Slack 인용은 중첩되지 않는다. 평탄화(+warning).

---

## 5. 헤딩 전략 (rich_text 엔진)

Slack `header` 블록은 ① `plain_text`만(링크·볼드 불가) ② 크기 단일(레벨 위계 표현 불가) ③ 150자 제한이라, 6단계 마크다운 헤딩을 다음과 같이 접는다.

- **H1–H2** → `header` 블록 (경계는 `headerLevel` 옵션, 기본 2)
- **H3–H6** → `rich_text_section`의 **볼드** 텍스트 한 줄
- 폴백: `header`로 갈 헤딩이 (a) 링크/인라인 코드 등 서식을 포함하거나 (b) 150자를 초과하면 → 볼드 `rich_text`로 폴백(+warning `HEADER_FALLBACK_BOLD` / `HEADER_TRUNCATED`).

---

## 6. 디렉티브

[remark-directive](https://github.com/remarkjs/remark-directive) 표준 문법을 사용한다(컨테이너 `:::name{attrs}`, 리프 `::name{attrs}`, 인라인 `:name[text]{attrs}`). v1은 4종 지원.

### 6.1 `buttons` → `actions` 블록

```markdown
:::buttons
::button[문서 보기]{url=https://example.com style=primary}
::button[취소]{value=cancel style=danger}
:::
```
각 `::button`은 `actions.elements[]`의 `button`으로: `text`(plain_text), `url` 또는 `value`, `style`(`primary`|`danger`, 생략 시 기본).

### 6.2 `context` → `context` 블록

```markdown
:::context
보낸이: slackmd • 2026-06-27
:::
```
컨텍스트 블록 요소는 `mrkdwn`/`plain_text` 텍스트와 `image` 요소만 받으므로, 내부 인라인을 **mrkdwn 문자열**로 변환한다(여기서만 rich_text 대신 mrkdwn 경로 사용). 이미지가 있으면 `image` 요소로.

### 6.3 `fields` → `section`(fields) 블록

```markdown
:::fields
- 상태: 정상
- 담당: @me
:::
```
소스가 마크다운 리스트면 각 **리스트 항목**이, 리스트가 아니면 각 **비어있지 않은 줄**이 `section.fields[]`의 `mrkdwn` 항목이 된다(최대 10개, 초과분은 잘라내고 warning, 2열 자동 배치).

### 6.4 `callout` → `rich_text_quote` + 이모지

```markdown
:::callout{level=warning}
배포 중에는 머지를 피하세요.
:::
```
`alert` 블록은 모달 전용이라 메시지에서 못 쓴다. 대신 `rich_text_quote`에 level별 선행 이모지를 붙여 우회한다.

| level | 이모지 |
|---|---|
| `info` | ℹ️ |
| `warning` | ⚠️ |
| `error` | ⛔ |
| `success` | ✅ |
| `note`(기본) | 📝 |

---

## 7. 프론트매터

전송 기능이 없으므로 프론트매터는 **렌더링 옵션 오버라이드**만 담는다.

```yaml
---
engine: rich_text      # rich_text(기본) | markdown
headerLevel: 2         # 이 레벨까지 header 블록
taskList: unicode      # unicode(☑/☐) | emoji
---
```

- 우선순위: **호출자 명시 옵션 > 프론트매터 > 기본값**.
- 알 수 없는 키는 무시(+warning `UNKNOWN_FRONTMATTER_KEY`).

---

## 8. 한도 처리

| 대상 | 한도 | 처리 |
|---|---|---|
| `header.text` | 150자 | 초과 시 볼드 `rich_text` 폴백(+warning) |
| `section.text` | 3,000자 | 분할(+warning) |
| 메시지당 블록 수 | 50 | 초과 시 warning `BLOCK_LIMIT_EXCEEDED` (분할은 호출자 몫; v1은 경고만) |
| `table` | 100행 / 20열 / 10,000자 | 초과 시 분할 또는 preformatted 폴백(+warning) |
| `markdown` 블록 누적 | 12,000자 | 복수 markdown 블록으로 분할(+warning) |

경고는 결과의 `warnings: { code, message, node? }[]`로 반환한다. v1에서는 변환을 중단하지 않고 최선 변환 + 경고를 원칙으로 한다.

---

## 9. 공개 인터페이스

### 9.1 라이브러리 API

```ts
import { slackmd } from "@heumsi/slackmd";

const { blocks, warnings } = slackmd(md, {
  engine: "rich_text",   // 기본
  headerLevel: 2,
  taskList: "unicode",
});
// blocks: KnownBlock[]   → chat.postMessage 의 blocks 로 그대로 사용
// warnings: Warning[]
```

- 순수 함수, 부수효과 없음.
- 프론트매터는 함수 내부에서 파싱해 옵션과 병합(§7 우선순위).
- 타입은 `@slack/types` 기반. 신규 블록(`table`, `markdown`)은 자체 타입으로 보강.

### 9.2 CLI

```
slackmd [input.md]                 # 입력 없으면 stdin
  -o, --out <file>                 # 기본 stdout
  -e, --engine <rich_text|markdown>
      --header-level <n>
      --task-list <unicode|emoji>
      --wrap <message|blocks>      # message: {"blocks":[…]}(기본) | blocks: […]
      --pretty | --minify
```

예시:
```bash
slackmd notes.md -o out.json
cat notes.md | slackmd --engine markdown --pretty
```

---

## 10. 아키텍처

작고 독립적인 단위로 분해한다.

```
src/
  parse.ts        markdown → mdast (unified + remark-parse/gfm/directive/frontmatter)
  inline.ts       mdast 인라인 → rich_text 인라인 요소 (단락·리스트·인용·셀·헤딩이 공유)
  mrkdwn.ts       mdast 인라인 → mrkdwn 문자열 (context 디렉티브 등에서 사용)
  blocks/         top-level 노드별 핸들러
    heading.ts    list.ts    blockquote.ts    code.ts
    thematicBreak.ts    image.ts    table.ts
    directives/   button.ts   context.ts   fields.ts   callout.ts
  engines/
    richText.ts   mdast → Block Kit (기본)
    markdown.ts   mdast → markdown 텍스트(remark-stringify) + 이미지/디렉티브 가로채기
  limits.ts       150/3000자·50블록·table 한도 → 분할/경고
  options.ts      옵션 + 프론트매터 병합, 기본값
  types.ts        Block Kit 보강 타입(table/markdown), Warning
  index.ts        공개 API slackmd()
  cli.ts          CLI 래퍼 (commander)
```

데이터 흐름: `markdown 문자열 → parse() → mdast → 엔진(richText|markdown) → limits() → { blocks, warnings }`.

각 단위 책임:
- **parse**: 텍스트 → AST. 순수.
- **inline / mrkdwn**: 인라인 노드 → 두 표현(rich_text 요소 / mrkdwn 문자열). 여러 블록 핸들러가 공유.
- **blocks/**: 한 종류의 top-level 노드를 하나의(또는 몇 개의) Block Kit 블록으로. 서로 독립.
- **engines/**: 블록 핸들러들을 조합해 전체 blocks 배열 생성. 엔진 교체 지점.
- **limits**: 생성된 blocks를 후처리해 한도 적용 + 경고 수집.

---

## 11. 스택 / 의존성

- **언어/런타임**: TypeScript, ESM, Node 20+
- **파싱**: `unified`, `remark-parse`, `remark-gfm`, `remark-directive`, `remark-frontmatter`, `yaml`
- **직렬화(markdown 엔진)**: `remark-stringify`
- **타입**: `@slack/types`
- **빌드**: `tsup` (ESM+CJS+`.d.ts`, `bin` 생성)
- **CLI**: `commander`
- **테스트**: `vitest`

---

## 12. 테스트 전략

- **스냅샷(골든) 테스트**가 변환기의 1차 방어선. 픽스처 디렉터리 구조:
  ```
  test/fixtures/<name>/
    input.md
    expected.richtext.json
    expected.markdown.json   # 해당하는 경우
  ```
- **단위 테스트**: `inline` 변환, 헤딩 폴백, 중첩 리스트 직렬화, 한도 분할, 프론트매터 병합 우선순위.
- 매핑 테이블의 각 행을 최소 1개 픽스처로 커버.

---

## 13. 리스크 / 오픈 이슈

1. **`markdown` 블록의 "AI 기능 앱" 제약** — 일반 봇에서의 렌더 여부 실측 필요. 기본 엔진을 `rich_text`로 둬 완화. markdown 엔진은 "제약 가능성 있는 옵션"으로 문서화.
2. **`@slack/types`의 신규 블록 미포함 가능성** — `table`/`markdown` 블록 타입을 `types.ts`에서 자체 정의. 추후 upstream 기여 고려.
3. **`table` 블록 SDK 미성숙** — JSON을 직접 생성하므로 SDK 의존 없음. 셀 스키마(`raw_text`/`raw_number`/`rich_text`)는 확인됨.
4. **블록 50개 초과 메시지 분할** — v1은 경고만. 다중 메시지 분할은 이후.

---

## 14. 이후 (v1 이후)

- `card` / `carousel` 디렉티브
- 멘션 ID 해석(`@user` → `<@U…>`, `#channel` → `<#C…>`)
- 레거시 `attachments` 색 테두리 기반 callout 모드
- watch 모드 / 디렉터리 일괄 변환
- 50블록 초과 시 다중 메시지 자동 분할

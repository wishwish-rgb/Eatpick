# 잇픽

오늘 뭐 먹을지 고민될 때 조건을 고르고 메뉴를 추천받는 한국어 웹앱입니다. 한식부터 중동·아랍·유럽·베이커리까지 **160개 메뉴, 메뉴마다 다른 음식 이미지와 레시피 또는 간편 조합 안내, 17개 음식 분류**를 제공합니다. 화면과 배포에는 선명도를 유지한 경량 WebP 이미지를 사용합니다. 메뉴 검색·정렬, 빠른 조건 프리셋, 주간 식단 계획, 먹은 메뉴 기록도 지원합니다. 추천 예산은 최대 100,000원까지 고를 수 있습니다. 정확히 일치하는 후보가 없어도 매운 음식·고기 제외 조건은 지키면서 가장 가까운 메뉴를 추천하고, 넓힌 조건을 결과 카드에 표시합니다. 메뉴 추천, 찜, 레시피, 장보기 체크와 OpenStreetMap 기반 지도 검색은 별도의 API 키 없이 이용할 수 있습니다.

## 기술 선택

- **React + Vite + TypeScript**: 반응형 화면을 빠르게 개발하고 정적 파일로 빌드할 수 있습니다.
- **Express + TypeScript**: 메뉴·레시피·주변 장소를 내부 API로 제공합니다. 주변 지도는 키가 필요 없는 OpenStreetMap 공개 서비스를 사용합니다.
- **기기 저장 + Supabase 계정 동기화**: 찜, 장보기, 식단 계획, 식사 기록, 필터, 테마, 현재 추천을 IndexedDB에 저장합니다. Supabase 로그인이 활성화되면 계정의 `user_app_data` 행으로 찜·식단·기록을 동기화합니다. 테이블은 RLS를 켜고 `auth.uid()`가 현재 사용자와 같은 행만 읽고 쓸 수 있게 제한합니다. 로그아웃 후에도 이 기기의 데이터는 유지됩니다.
- **ChatGPT 로그인/로그아웃**: Sites가 제공하는 로그인과 로그아웃 경로를 사용합니다. 로그인은 잇픽 데이터베이스를 계정에 연결하지 않으며, 찜과 식단은 현재 기기에 저장됩니다.
- **Google·네이버·카카오 OAuth**: 앱은 Supabase Auth PKCE 로그인을 사용합니다. 전용 Supabase 프로젝트와 RLS 테이블은 연결되어 있습니다. Google·카카오 앱 키와 네이버 Custom OAuth 등록은 각 개발자 콘솔 발급 및 Supabase Auth 설정이 끝나야 버튼을 켤 수 있습니다. 현재 세 제공자 키는 아직 등록되지 않아 해당 버튼은 비활성 상태입니다.
- **맞춤 7일 식단 생성**: 식사 방향, 고기·매운 메뉴 제외, 한 끼 예산, 조리 시간에 맞춰 7일 메뉴를 매번 새로 조합하고 원하는 날짜를 식단표에 담습니다. 생성기는 저장된 메뉴 정보로 동작하는 규칙 기반 추천이며 칼로리·영양 성분이나 건강 처방은 임의로 만들지 않습니다.
- **시각 디자인**: macOS 사이드바와 iOS 하단 탭 구조를 참고해 앱 셸로 구성했습니다. 사이드바와 선택한 조작부에는 Liquid Glass를, 음식 일러스트와 내용 카드에는 선명한 표면을 적용했습니다. 화면·모달·요리 단계가 짧고 부드럽게 움직이며 시스템의 동작 줄이기 설정도 따릅니다. 밝은 화면과 다크 모드를 지원합니다.
- **메뉴 탐색**: 메뉴명·분류·설명뿐 아니라 레시피 재료, 먹는 상황, 예산, 조리 시간, 맵기, 고기 제외, 집밥/간편 조합으로 검색 결과를 좁힙니다. 가격·시간·맵기·이름순으로 정렬할 수 있습니다. 페이지 이동은 브라우저 View Transition API를 지원하는 환경에서 부드럽게 전환되고, 결과 카드와 상세 필터도 짧은 등장 모션을 사용합니다.
- **광고 수익화 준비**: AdSense 승인 후 게시자 ID와 탐색 화면 광고 단위 ID를 환경 변수에 설정하면 “광고” 출처를 표시하는 반응형 슬롯이 노출됩니다. 현재 설정이 비어 있어 외부 광고 스크립트는 실행되지 않으며, 실제 광고 송출·정산은 게시자 계정 승인과 광고 노출 조건을 충족해야 합니다. 구독 요금제는 추가하지 않았습니다.
- **요리 모드**: 재료 수량을 인분에 맞춰 조절하고 장보기 항목을 저장합니다. 레시피마다 조리 전 준비, 필요한 도구, 단계별 익힘·불 조절 확인, 완성 기준과 안전 안내를 제공합니다. 요리 모드에서는 한 단계씩 따라갈 수 있습니다. 실제 영상 18개는 조리 메뉴에 직접 연결하며, 나머지 메뉴도 각각의 정확한 메뉴명으로 YouTube 검색 결과를 엽니다. 앱 레시피와 영상의 재료 분량이 다를 수 있음을 표시합니다. 바로 먹는 편의점 메뉴는 임의 조리법 대신 포장 안내를 따르는 간편 조합 가이드로 표시합니다.

Node.js 22 이상을 권장합니다.

정적 배포에서도 메뉴·추천·레시피를 이용하도록 JSON 카탈로그를 웹앱 번들에 포함합니다. Express API가 없는 Netlify Drop에서는 이 카탈로그로 자동 전환하며 찜과 기록은 브라우저에 저장됩니다. 주변 지도 검색도 서버가 없으면 브라우저에서 Photon과 Nominatim 공개 API를 직접 호출합니다. 지도 타일은 OpenStreetMap 타일 서버에서 불러옵니다.

## 로컬 실행

```bash
npm install
npm run dev
```

`npm run dev`는 사용 가능한 포트를 찾아 화면과 API를 함께 실행하고, 접속 주소를 터미널에 표시합니다. 기본 주소는 `http://127.0.0.1:5173`이며, 기본 화면 포트가 이미 사용 중이면 다음 빈 포트를 자동으로 선택합니다. API도 같은 방식으로 빈 포트를 선택하고 화면의 API 프록시에 연결합니다. 포트를 직접 지정하려면 `.env`에 `VITE_PORT=5174`, `PORT=3002`처럼 설정할 수 있습니다.

Windows PowerShell에서 환경 파일을 만들려면:

```powershell
Copy-Item .env.example .env
```

macOS/Linux에서는 `cp .env.example .env`를 사용하세요. 지도 API 키가 필요하지 않습니다. `.env` 파일 없이도 앱과 장소 검색을 실행할 수 있습니다.

### Supabase 계정 및 Google·네이버·카카오 로그인

잇픽 전용 프로젝트 참조값은 `oyajgntjzatwxfwddniw`입니다. 공개 URL과 publishable 키는 `.env.example`에 들어 있습니다. Supabase의 RLS 마이그레이션은 `supabase/migrations/20261208110303_create_user_app_data.sql`에 기록돼 있습니다.

1. Supabase Dashboard의 Authentication에서 Google과 Kakao 제공자를 켜고, 각 서비스 개발자 콘솔이 발급한 Client ID/Secret을 등록합니다. 네이버는 Supabase의 Custom OAuth 제공자 `custom:naver`로 설정합니다.
2. 개발자 콘솔에 Supabase 콜백 `https://oyajgntjzatwxfwddniw.supabase.co/auth/v1/callback`을 등록합니다. Supabase의 허용 리디렉션 URL에는 `https://average-violet-n00xngwf.edgeone.dev/`와 로컬 개발 주소 `http://localhost:5173/`를 추가합니다.
3. 제공자 설정을 마친 뒤 `.env`의 `VITE_SOCIAL_AUTH_PROVIDERS`에 실제 켜 둔 제공자만 적습니다.

```dotenv
VITE_SOCIAL_AUTH_PROVIDERS=google,kakao,custom:naver
```

4. `npm run build`를 다시 실행하고 빌드된 정적 파일을 배포합니다. 제공자 Client Secret, Supabase `service_role` 또는 secret 키는 `.env`나 `VITE_` 변수에 넣지 마세요. 공개 publishable 키만 브라우저 번들에 포함됩니다. OAuth 앱 등록과 비밀 키 입력은 Supabase 및 각 제공자의 Dashboard에서 완료해야 합니다.

### 학교 급식과 맞춤 식단

메뉴 고르기 화면의 **오늘 학교 급식**에서 학교 이름을 검색해 주소를 확인한 뒤, 날짜별 공개 급식과 나이스가 제공한 알레르기·열량 정보를 봅니다. Prompie의 학교 정보 페이지도 나이스 급식 자료를 소개하므로, 잇픽은 특정 화면을 긁어오지 않고 원본인 나이스 조회 자료를 사용합니다. 정적 사이트는 브라우저에서 공개 읽기 전용 조회를 하고, Express 서버는 서버 환경변수에 `NEIS_API_KEY`가 있으면 키를 서버 안에서만 사용합니다. 키가 없어도 검색을 시도하며, 네트워크 오류나 공개 자료가 없는 날짜는 설명과 함께 알려 줍니다. 날짜 이동과 학교 변경도 지원합니다. 검색은 나이스 서버가 반환한 학교·급식 자료 범위에 한정됩니다.

- `GET /api/school/search?q=학교명`은 학교 이름, 주소, 학교 및 교육청 코드를 반환합니다. 급식 API는 분당 20회로 제한됩니다.
- `GET /api/school/meals?office=교육청코드&school=학교코드&date=YYYY-MM-DD`는 공개된 급식만 반환합니다.
- AI 식단 생성은 **메뉴 고르기**에서 열 수 있습니다. 메뉴 카탈로그의 가격·시간·분류를 바탕으로 조건에 맞는 7일 아침·점심·저녁을 자동 구성하고, 하루 단위로 식단표에 담습니다. 외부 생성형 AI나 영양 데이터 API는 연결하지 않았으므로 영양 수치 대신 조건에 맞는 메뉴 조합만 제안합니다.

### 광고 연결 (선택)

전체 메뉴 탐색 결과 위에 반응형 광고 슬롯을 둘 수 있습니다. Google AdSense 게시자 승인을 받은 뒤 `.env`의 `VITE_ADSENSE_CLIENT=ca-pub-...`와 `VITE_ADSENSE_SLOT_EXPLORE=광고단위ID`를 채우고 다시 빌드하세요. 값이 비어 있으면 광고 영역과 Google 광고 스크립트를 불러오지 않습니다. 이 두 값은 공개 식별자이며 비밀 API 키가 아닙니다. 이 프로젝트에는 광고 계정이나 실제 광고주를 등록하지 않았고, 빌드만으로 광고가 표시되거나 수익이 발생하지 않습니다. 실제 운영 전에는 광고 제공자의 개인정보·동의 요구와 사이트 검토 절차를 확인하세요.

## 빌드 및 서버 실행

```bash
npm run check
npm run build
npm test
npm run format:check
npm start
```

`npm start`는 빌드된 `dist/` 화면과 API를 `http://127.0.0.1:3001`에서 제공합니다. 코드를 수정한 뒤에는 `npm run build`를 다시 실행하세요. `npm test`는 메뉴 데이터, 추천, 입력 검증, OpenStreetMap 응답 처리를 검사합니다. 서버 수신 주소는 `HOST`, 포트는 `PORT` 환경변수로 바꿀 수 있습니다. 외부 배포나 가입은 이 프로젝트에서 진행하지 않았습니다.

단계에 적힌 기본 양념·기름·계량 액체가 재료표에 빠진 경우를 보완하려면 `npm run recipes:ingredients`를 실행하세요. 단계에 맞춘 조리 전 준비·도구·단계별 확인·완성 기준·안전 안내를 다시 만들려면 `npm run recipes:enrich`를 실행합니다. 두 작업은 기존 레시피를 보존하면서 해당 데이터만 갱신합니다.

빌드 결과를 API 없이 로컬에서 확인하려면 `npm run preview`를 실행하고 터미널에 표시된 주소(기본 `http://127.0.0.1:4173`)로 접속하세요. `dist/index.html`을 파일로 직접 열면 모듈과 이미지 경로가 웹 서버 기준으로 해석되지 않아 화면이 제대로 나오지 않습니다.

메뉴 그림은 메뉴 JSON의 `image` 경로에 연결합니다. 배포용 이미지는 `public-light/images/food/illustrations/`의 WebP 파일이며, 900px 크기·80 품질로 선명도를 유지하면서 원본보다 전체 용량을 56% 줄였습니다. 원본 자료는 `public/images/food/illustrations/`에 보관합니다. 새 메뉴 이미지를 만들 때는 `npm run generate:food`로 JPEG를 만든 다음 `npm run assets:optimize`로 배포용 WebP 세트를 다시 생성하세요.

## Netlify Drop 정적 배포

1. 프로젝트 폴더에서 `npm install`과 `npm run build`를 실행합니다.
2. Netlify Drop에 프로젝트 폴더가 아니라 `dist/` 폴더를 올립니다.
3. 배포 화면에서 메뉴 160개, 추천, 레시피가 나오는지 확인합니다.

Netlify Drop은 정적 파일 호스팅이라 Express 서버를 함께 실행하지 않습니다. 앱은 이를 감지해 메뉴 JSON 카탈로그로 자동 전환하며, 장소 검색은 브라우저에서 공개 지도 API를 직접 요청합니다. 따라서 메뉴 추천과 장소 찾기 모두 별도 API 키 없이 작동합니다. 브라우저가 외부 공개 지도 서비스에 접속할 수 있도록 인터넷 연결이 필요합니다.

## 무료 지도와 장소 검색

지도는 **Leaflet**으로 표시하고, 바탕 지도 타일은 OpenStreetMap에서 불러옵니다. 주소 검색에는 Nominatim, 주변 음식점·편의점 검색에는 Photon의 OpenStreetMap 기반 공개 지오코더를 사용합니다. 앱이 Express API를 사용하면 공개 서비스 요청은 서버에서 처리하고, Netlify Drop처럼 정적 배포된 화면에서는 브라우저에서 공개 서비스를 직접 호출합니다. API 키나 계정은 필요하지 않습니다.

주변 찾기를 열면 브라우저 위치 권한을 요청합니다. 권한이 거부되거나 위치를 사용할 수 없으면 주소나 장소 이름을 직접 입력할 수 있습니다. 검색은 **선택 위치 반경 1.8km 내 최대 35개 결과**로 제한하며, 지도 데이터가 빠져 있을 수 있고 주변 장소 전체 목록을 보장하지 않습니다. 음식점은 먼저 선택한 메뉴 이름으로 Photon 텍스트 검색을 하고, 검색 결과가 없으면 가까운 음식점 목록을 표시합니다. 실제 메뉴 판매 여부는 이 데이터만으로 확인할 수 없습니다. 거리 표시는 좌표를 이용한 직선거리입니다. 영업 여부는 계산하거나 추정하지 않으며, 공개 데이터에 영업시간이 등록된 경우 원문 그대로 표시합니다. 주소·전화·웹사이트·음식 종류도 공개 데이터에 실제로 기록된 항목만 보여 줍니다.

지도에는 OpenStreetMap 출처를 항상 표시합니다. 공개 타일 서버는 무제한 무료 호스팅이나 가용성 보장을 제공하지 않습니다. 타일을 대량으로 내려받거나 오프라인 저장하지 않고 화면에 필요한 타일만 요청합니다. Nominatim 주소 검색은 자동완성이 아니라 사용자가 직접 실행한 검색만 보내고, 앱 메모리에서 같은 검색을 잠시 캐시합니다. Photon 공개 서버도 적정 사용을 전제로 제공되며 많은 요청은 제한될 수 있습니다. 이용 정책: [타일 사용 정책](https://operations.osmfoundation.org/policies/tiles/), [Nominatim 사용 정책](https://operations.osmfoundation.org/policies/nominatim/), [Photon 프로젝트 및 공개 서버](https://github.com/komoot/photon), [Photon API 문서](https://github.com/komoot/photon/blob/master/docs/api-v1.md).

위치 좌표와 주소 검색어는 장소 조회를 위해 해당 공개 지도 서비스에 전달됩니다. 앱은 검색 내역을 브라우저 저장소에 저장하지 않습니다. 서버 모드에서는 최근 조회 결과를 잠시 메모리에 보관해 같은 요청을 줄입니다. 앱에는 `/terms.html`과 `/privacy.html`이 포함되어 있습니다. 공개 운영 전에 운영자 연락처와 실제 데이터 처리 정책에 맞게 검토해야 합니다.

## API

모든 JSON API는 성공 시 `{ "ok": true, "data": ... }`, 오류 시 `{ "ok": false, "error": { "code": "...", "message": "..." } }`를 반환합니다.

| 경로                                                | 설명                                              |
| --------------------------------------------------- | ------------------------------------------------- |
| `GET /api/health`                                   | 서버 상태와 지도 제공자                           |
| `GET /api/menu`                                     | 메뉴 목록 및 필터 결과                            |
| `GET /api/recommend`                                | 조건에 맞는 랜덤 메뉴 추천                        |
| `GET /api/recipes/:menuId`                          | 레시피, 직접 연결된 영상 또는 메뉴별 YouTube 검색 |
| `GET /api/geocode?address=...`                      | 입력 주소를 좌표로 변환                           |
| `GET /api/places?lat=...&lng=...&type=...&menu=...` | 음식점 또는 편의점 검색                           |
| `GET /api/places/:placeId`                          | 장소 상세 정보                                    |

`/api/menu`와 `/api/recommend`의 필터는 `category`, `situation`, `noSpicy=true`, `noMeat=true`, `maxPrice`, `maxMinutes`입니다. 추천 API는 쉼표로 구분한 `disliked`와 `recent` 메뉴 ID도 받습니다. `fallback=true`를 보내면 정확한 후보가 없을 때 음식 종류, 상황, 예산, 조리 시간 중 가장 적은 조건만 완화합니다. `noSpicy`와 `noMeat`는 완화하지 않으며 싫어요 메뉴도 계속 제외합니다. 정확한 후보가 모두 최근 추천에 들어 있으면 새 후보를 우선 찾고, 조건을 최대한 유지한 가까운 메뉴부터 범위를 넓힙니다. 그래도 새 후보가 없을 때에만 최근 목록을 완화하며 바로 직전 메뉴는 피합니다. 응답의 `fallback`, `relaxedFilters`, `reason`으로 완화 여부와 이유를 확인할 수 있습니다. 기본 요청 제한은 15분 동안 API 120회이고 장소·주소 검색은 별도 제한이 적용됩니다.

데이터 파일은 `data/menus*.json`, `data/recipes*.json`, `data/recipe-index.json`, `data/recipe-videos.json`입니다. 음식 종류는 한식, 중식, 일식, 양식, 분식, 패스트푸드, 디저트, 편의점, 동남아, 인도·커리, 멕시칸, 해산물, 샐러드·건강식, 브런치, 중동·아랍, 유럽·지중해, 베이커리·빵입니다. `public-light/images/food/illustrations/`에는 160개 WebP 이미지가 있고 메뉴 데이터의 `image` 경로로 연결됩니다. 모든 메뉴에 레시피 또는 간편 조합 가이드가 있습니다. 레시피 JSON은 기존 재료·순서와 함께 `prepNotes`, `equipment`, `stepHints`, `finishCue`, `safetyNotes`를 저장합니다. 메뉴의 가격은 예상 가격이고 조리 시간은 대략적인 기준입니다.

## 확인한 동작

- 조건에 맞는 음식 분류를 먼저 균형 있게 추첨한 뒤 해당 분류에서 메뉴를 골라, 후보가 많은 분류가 계속 추천을 차지하지 않게 합니다.
- `npm run build`로 TypeScript 검사와 Vite 빌드 완료
- `npm test`로 API·데이터·정적 배포 추천·가까운 메뉴 자동 추천 검사 통과. Nominatim과 Photon 응답은 모의 응답으로 검사했으며 API 키는 사용하지 않습니다.
- 레시피 API가 출처가 확인된 영상 임베드 또는 해당 메뉴 전용 YouTube 검색 주소를 제공하는지 확인
- 160개 레시피·조합 가이드의 준비 안내, 도구, 단계별 조리 확인, 완성 기준과 안전 안내 필드 확인. 조리 기름·소금·계량 액체와 간장·마늘·후추·식초·전분·버터가 단계에 나오면 장보기 재료표에도 있는지 검사합니다.
- 재료 수량과 단위가 비어 있지 않은지, 조리 기름이 필요한 볶음·팬 조리에 재료표가 맞는지 검사
- 가까운 메뉴 후보 상위 목록과 정확히 맞는 후보가 최근 기록으로 모두 소진된 경우, 서버·정적 추천 양쪽에서 새 후보를 우선하는지 검사
- `/api/health`, 조건별 `/api/menu`, `/api/recommend`, `/api/recipes/:menuId` 응답 확인
- 키 설정 없이 `/api/geocode`, `/api/places`, `/api/places/:placeId` 응답 및 입력 오류 확인
- 실제 공개 API를 서울시청 좌표로 확인: Nominatim 주소 좌표 변환, Photon 메뉴명 검색 10곳, 음식점·편의점 검색 각 35곳
- 정적 화면에서 사용할 Photon·Nominatim 응답의 CORS 허용 헤더 확인
- 로컬 브라우저에서 앱 사이드바, 조건 초기화와 추천, 160개 메뉴 탐색, 다크 모드 화면 확인
- 조리 레시피와 편의식 조합 가이드, 인분 조절에 따른 재료 수량 변경, 장보기 체크, 단계별 요리 모드 확인
- 메뉴별로 직접 연결한 YouTube 영상 18개와 나머지 메뉴 전용 검색 링크 확인
- 모바일 하단 탭과 반응형 화면 규칙 적용. 레이아웃은 700px 이하에서 모바일 형태로 전환

자동화 테스트는 공개 지도 API를 반복 호출하지 않도록 모의 응답을 사용하고, 실제 서버 연결은 위 공개 API 확인 항목에서 소량으로 점검했습니다.

## 참고 문서

- [OpenStreetMap 타일 사용 정책](https://operations.osmfoundation.org/policies/tiles/)
- [Nominatim 사용 정책](https://operations.osmfoundation.org/policies/nominatim/)
- [Photon 프로젝트](https://github.com/komoot/photon)
- [Photon API 문서](https://github.com/komoot/photon/blob/master/docs/api-v1.md)
- [Leaflet API 문서](https://leafletjs.com/reference.html)
- [식품안전나라 식중독 예방·익힘 기준](https://www.foodsafetykorea.go.kr/portal/board/board.do?menu_grp=MENU_NEW02&menu_no=4419)

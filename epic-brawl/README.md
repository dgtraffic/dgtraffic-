# 에픽난투

보드게임 《에픽난투》의 2~3인용 규칙으로 만든 안드로이드 카드 게임. 화면은 `www/`(HTML/JS), 앱 포장은 Capacitor(`android/`)입니다.

- 바로 해보기: `www/index.html`을 브라우저로 열기
- 규칙 테스트: `npm test` / 카드 균형 확인: `npm run balance`
- 카드 능력과 수치: `www/engine.js`
- 앱 빌드: 이 폴더를 푸시하면 GitHub Actions가 APK와 AAB를 만듭니다

- 카드 그림: `www/art/<캐릭터>-<단계>.webp`(492x600, 1=수련생, 2=정예, 3=전설). 같은 이름으로 바꾸면 교체됩니다. `node tools/stages.js`가 `tools/art/`의 그림으로 세 단계를 만듭니다. 작은 주민, 골렘, 쾅쾅 고블린, 소환사 개구리, 이즈, 빛의 마법사, 백기사, 마도사 까마귀, 전략가 거북이는 원화가 없어 임시 그림(`tools/paint.js`)입니다
- 효과음: `www/sound.js`(음원 파일 없이 합성)

## 육성
| 레벨 | 모습 | 효과 | 비용 |
|---|---|---|---|
| 1 | 수련생 | 전투력 -1 | |
| 2 | 수련생 | 기본 능력 | 금 20 |
| 3 | 정예 | 길 선택: 힘(전투력 +1) / 재물(승리 시 은 +4) / 인내(패배 시 은 +1) | 금 50 |
| 4 | 정예 | 전투력 +1 추가 | 금 100 |
| 5 | 전설 | 길 효과 2배 | 금 200 |

처음에 금 60을 갖고 시작. 컴퓨터 상대의 레벨은 쉬움 1, 보통 2, 어려움 3, 전설 5. 함께 대전은 육성과 무관하게 모두 기본 능력. 수치는 `www/engine.js`의 `PATHS`, `COST`, `perk`에서 바꿉니다.

## 원문에서 정해지지 않아 새로 정한 규칙
- 캐릭터 18종: 원문의 2인용 표 13종 + 원화 목록에 있는 음유시인 여우, 천둥 호랑이, 숲의 수호자 사슴, 강철 대장장이, 그림자 사냥꾼
- 3인전: 최고 전투력 한 명만 승리. 승리 효과는 점수가 가장 높은 상대에게, 패배 효과는 승자에게 적용
- 천둥 호랑이가 빼앗는 전리품은 은 우선, 없으면 금
- 교전 승리 보상은 금 1개, 시작할 때 각자 은 2개
- 중앙 카드는 모두 공개하고 직접 골라 영입. 손패도 서로 공개
- 선공은 매 라운드 교대. 최고 전투력이 동률이면 모두 패배(패배 효과 발동)
- 봉인된 백기사의 전투력은 1, 전략가 거북이는 2

## 출시 순서
1. **개발자 계정**: play.google.com/console 에서 가입(등록비 25달러, 1회)하고 본인 확인
2. **애드몹**: apps.admob.com 에서 앱을 등록하고 전면 광고, 보상형 광고 단위를 생성
   - 앱 ID(`~` 포함) → `android/app/src/main/res/values/strings.xml`의 `admob_app_id`
   - 광고 단위 ID(`/` 포함) 2개 → `www/config.js`, 그리고 `testing: false`
   - 지금 들어 있는 것은 구글 테스트 ID라 **수익이 나지 않습니다**
   - 자기 앱의 실제 광고를 직접 누르면 애드몹 계정이 정지될 수 있습니다
3. **업로드 키 등록**: 저장소 Settings → Secrets and variables → Actions → New repository secret 에서 추가

   | 이름 | 값 |
   |---|---|
   | `EB_KEYSTORE_BASE64` | 키 파일을 base64로 바꾼 한 줄 전체 |
   | `EB_STORE_PASSWORD` | 키 비밀번호 |
   | `EB_KEY_ALIAS` | `upload` (생략하면 `upload`) |

   키 파일과 비밀번호는 저장소에 넣지 말고 따로 백업하세요. 키를 직접 만들려면:
   ```
   keytool -genkeypair -keystore upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10950
   base64 -w0 upload.jks   # 맥: base64 -i upload.jks
   ```
4. **AAB 받기**: Actions에서 빌드를 다시 실행하고 `epic-brawl-aab-signed`를 내려받기. 비밀값이 없으면 이 파일은 만들어지지 않습니다. versionCode는 빌드 번호로 자동 증가하므로, 스토어에 새로 올릴 때는 '다시 실행'이 아니라 새 빌드(푸시)를 사용하세요
5. **콘솔 등록**: AAB, `store/listing.md` 문구, `store/` 이미지, 개인정보처리방침 주소를 입력
   - 방침 주소: 이 브랜치를 기본 브랜치에 합치면 `https://dgtraffic.github.io/dgtraffic-/epic-brawl/www/privacy.html`
   - 데이터 보안: 애드몹이 처리하는 대략적 위치, 앱 활동, 진단 정보를 신고
   - 대상 연령: 만 13세 미만을 포함해 선택. 앱은 아동 대상 광고 처리, 전체 이용가 광고, 광고 ID 권한 제거로 설정되어 있습니다
   - 광고 ID 선언: "사용 안 함"
   - 구글 가족 정책 때문에 애드몹 미디에이션으로 인증되지 않은 광고 네트워크를 추가하면 안 됩니다. 애드몹 콘솔에서도 앱을 아동 대상으로 표시하세요
   - 콘텐츠 등급 설문 작성(국내 등급 포함)
6. **비공개 테스트**: 새 개인 계정은 테스터 12명 이상이 14일 연속 참여해야 정식 출시를 신청할 수 있습니다. 모집 안내문과 진행 방법은 [`store/closed-test.md`](store/closed-test.md)

앱 ID `com.dgtraffic.epicbrawl`은 첫 업로드 후 바꿀 수 없으니 그 전에 확정하세요. 광고 수익이 생기면 게임제작업 등록과 사업자등록이 필요한지 관할 구청과 세무서에 확인하세요.

글꼴: Black Han Sans (SIL OFL, `www/fonts/LICENSE.txt`)

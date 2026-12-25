# 말씀의 성당

매일의 묵상 글을 붙여 넣고, 세 성당 가운데 한 곳에 들어가 읽거나 듣는 설치형 웹앱(PWA)입니다.

- **글 넣기**: 앱의 ‘오늘의 말씀 넣기’에 붙여 넣으면 첫 줄이 제목이 됩니다. 그 기기에 저장되고, 지우는 기능은 없습니다.
- **모두에게 올리기**: 설정에서 ‘발행자 모드’를 켜고 글의 ‘모두에게 올리기’를 누릅니다. 제목이 `[묵상]`인 GitHub 이슈가 만들어지면
  `.github/workflows/cathedral-publish.yml`이 음성으로 변환해 기본 브랜치의 `data/`, `audio/`에 추가합니다.
- **그림**: 글마다 4장까지. 발행할 때는 이슈 본문에 그림을 첨부하면 `data/pics/`에 저장됩니다.
- **신부님 소개**: `data/priests.json` · **성가**: `data/choir.json`(유튜브 영상 번호) · **성당 그림**: `img/`
- 사진: Wikimedia Commons — 성 베드로 대성당(Wilfredor, CC0), 사그라다 파밀리아(Bxalber, CC BY-SA 4.0), 밀라노 대성당(Angels1964, CC BY-SA 4.0). 크기를 줄이고 잘라 사용
- 음성: [Supertonic](https://huggingface.co/Supertone/supertonic-3) (OpenRAIL) · 3D: three.js (MIT)
- 파일 구성을 바꾸면 `sw.js`의 `V`를 올리세요.

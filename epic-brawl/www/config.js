// 출시 설정. 아래 광고 ID는 구글이 공개한 "테스트용" ID라 수익이 발생하지 않습니다.
// 출시 전에 애드몹에서 발급받은 ID로 바꾸고 testing 을 false 로 바꾸세요.
// (앱 ID는 android/app/src/main/res/values/strings.xml 의 admob_app_id)
window.EB_CONFIG = {
  ads: {
    testing: true,
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
    matchesPerInterstitial: 2, // 몇 판마다 전면 광고를 낼지
    childDirected: true, // 만 13세 미만 대상: 아동용 광고 처리 + 전체 이용가 광고만
  },
};

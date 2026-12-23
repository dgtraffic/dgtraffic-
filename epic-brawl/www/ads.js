// 광고: 안드로이드 앱에서만 동작하고, 웹이나 오류 시에는 조용히 건너뜁니다.
(function () {
  const cfg = window.EB_CONFIG.ads;
  const cap = window.Capacitor;
  const AdMob = cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.registerPlugin('AdMob') : null;
  let ready = false, privacyOptions = false, played = 0;
  let starting = false, tries = 0, timer = 0;
  const RETRY = [5, 15, 30, 60]; // 실패 후 재시도 간격(초), 이후에는 60초마다
  async function init() {
    if (!AdMob || ready || starting) return;
    starting = true; clearTimeout(timer);
    let retry = false;
    try { // 동의 확인을 먼저 하고, 허용된 경우에만 광고 SDK를 시작
      let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: cfg.childDirected });
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
      privacyOptions = info.privacyOptionsRequirementStatus === 'REQUIRED';
      if (info.canRequestAds !== false) {
        await AdMob.initialize({
          initializeForTesting: cfg.testing,
          tagForChildDirectedTreatment: cfg.childDirected,
          maxAdContentRating: cfg.childDirected ? 'General' : 'ParentalGuidance',
        });
        ready = true;
        console.log('광고 준비 완료');
      }
      window.dispatchEvent(new Event('eb-ads')); // 열려 있는 화면에 광고 버튼 표시
    } catch (e) { retry = true; console.warn('광고 초기화 실패, 다시 시도 예정', e); }
    starting = false;
    if (retry) timer = setTimeout(init, RETRY[Math.min(tries++, RETRY.length - 1)] * 1000);
  }
  window.addEventListener('online', init);
  // 두 판마다 한 번, 결과 화면을 떠날 때만 전면 광고
  async function afterMatch() {
    played++;
    if (!ready || played % cfg.matchesPerInterstitial) return;
    try { await AdMob.prepareInterstitial({ adId: cfg.interstitial, isTesting: cfg.testing }); await AdMob.showInterstitial(); } catch (e) { console.warn(e); }
  }
  // 끝까지 시청했을 때만 true
  async function reward() {
    if (!ready) return false;
    try {
      await AdMob.prepareRewardVideoAd({ adId: cfg.rewarded, isTesting: cfg.testing });
      return !!(await AdMob.showRewardVideoAd());
    } catch (e) { console.warn(e); return false; }
  }
  const showPrivacy = () => AdMob && AdMob.showPrivacyOptionsForm().catch(console.warn);
  window.EBAds = { init, afterMatch, reward, showPrivacy, available: () => ready, needsPrivacy: () => privacyOptions };
})();

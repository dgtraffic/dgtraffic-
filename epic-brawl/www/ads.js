// 광고: 안드로이드 앱에서만 동작하고, 웹이나 오류 시에는 조용히 건너뜁니다.
(function () {
  const cfg = window.EB_CONFIG.ads;
  const cap = window.Capacitor;
  const AdMob = cap && cap.isNativePlatform && cap.isNativePlatform() ? cap.registerPlugin('AdMob') : null;
  let ready = false, privacyOptions = false, played = 0;
  async function init() {
    if (!AdMob) return;
    try { // 동의 확인을 먼저 하고, 허용된 경우에만 광고 SDK를 시작
      let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: cfg.childDirected });
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
      if (info.canRequestAds !== false) await AdMob.initialize({
        initializeForTesting: cfg.testing,
        tagForChildDirectedTreatment: cfg.childDirected,
        maxAdContentRating: cfg.childDirected ? 'General' : 'ParentalGuidance',
      });
      ready = info.canRequestAds !== false;
      privacyOptions = info.privacyOptionsRequirementStatus === 'REQUIRED';
    } catch (e) { console.warn('광고 초기화 실패', e); }
  }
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

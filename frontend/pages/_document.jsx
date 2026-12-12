import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Merriweather:wght@300;400;700;900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=STIX+Two+Text:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="icon" type="image/png" sizes="32x32" href="/rasoicraft-pot-icon.png?v=20261117_v306" />
        <link rel="icon" type="image/png" sizes="16x16" href="/rasoicraft-pot-icon.png?v=20261117_v306" />
        <link rel="shortcut icon" href="/favicon.ico?v=20261117_v306" />
        <link rel="apple-touch-icon" href="/rasoicraft-pot-icon.png?v=20261117_v306" />
        <link rel="stylesheet" href="/css/style.css?v=20261120_v346" />
        <link

          rel="stylesheet"
          href="/css/home-dashboard-upgrade.css?v=20261105_v129"
        />
        <link
          rel="stylesheet"
          href="/css/fable-dashboard-embed.css?v=20261105_v129"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('rc_theme') || localStorage.getItem('ss_theme');
                  var isDark = saved === 'dark';
                  if (isDark) {
                    document.documentElement.setAttribute('data-theme', 'dark');
                    document.documentElement.classList.add('dark-theme');
                    document.documentElement.classList.remove('light-theme');
                  } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                    document.documentElement.classList.remove('dark-theme');
                    document.documentElement.classList.add('light-theme');
                  }
                  window.addEventListener('DOMContentLoaded', function() {
                    var logo = document.getElementById('rcBrandLogoImg');
                    if (logo) {
                      logo.src = isDark ? (logo.getAttribute('data-dark-src') || '/images/logo-dark.png') : (logo.getAttribute('data-light-src') || '/assets/rasoicraft-login-logo.png');
                    }
                  });
                } catch(e) {}
              })();
            `
          }}
        />
      </Head>
      <body>
        <Main />
        <NextScript />
        <div id="google_translate_element" style={{ position: "absolute", top: "-9999px", left: "-9999px", opacity: 0, pointerEvents: "none" }}></div>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              function googleTranslateElementInit() {
                new google.translate.TranslateElement({
                  pageLanguage: 'en',
                  includedLanguages: 'en,hi,gu,mr,pa,bn,ta,te,es,fr,de,ar,ja,it',
                  autoDisplay: false
                }, 'google_translate_element');
              }
            `
          }}
        />
        <script
          type="text/javascript"
          src="//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
        />
      </body>
    </Html>
  );
}

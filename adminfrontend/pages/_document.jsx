import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en" data-theme="dark">
      <Head>
        <title>RasoiCraft Admin Studio</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" type="image/png" sizes="32x32" href="/rasoicraft-chef-icon.png?v=20261116_v10" />
        <link rel="icon" type="image/png" sizes="16x16" href="/rasoicraft-chef-icon.png?v=20261116_v10" />
        <link rel="shortcut icon" href="/favicon.ico?v=20261116_v10" />
        <link rel="apple-touch-icon" href="/rasoicraft-chef-icon.png?v=20261116_v10" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Merriweather:ital,wght@0,300;0,400;0,700;0,900;1,400&display=swap"
          rel="stylesheet"
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

import Head from "next/head";

export default function RasoiCraftApp({ Component, pageProps }) {
  return (
    <>
      <Head>
        <title>RasoiCraft — Indian Recipes</title>
        <meta name="description" content="RasoiCraft recipe website" />
        <link rel="icon" href="/favicon.png" type="image/png" />
        <link rel="shortcut icon" href="/favicon.png" type="image/png" />
        <link rel="apple-touch-icon" href="/favicon.png" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}

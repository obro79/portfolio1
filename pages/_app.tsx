
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '../public/styles.css';
import '../public/activity.css';
import '../public/project-visual.css';

import type { AppProps } from 'next/app';

export default function MyApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}

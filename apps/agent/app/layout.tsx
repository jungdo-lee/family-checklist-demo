import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Family Check Agent',
  description: 'Demo of an AI assistant that takes care of family to-dos through chat',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}

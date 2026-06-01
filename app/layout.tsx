import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'News Framing Dashboard',
  description: 'Reveals how 5 AI models frame the same news event differently',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-bg">{children}</body>
    </html>
  );
}

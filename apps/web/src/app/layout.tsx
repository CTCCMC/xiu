import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Xiu: Học tiếng Trung, HSK 1 đến 9',
  description: 'Tiếng Trung, kiểu người Việt. Học chữ Hán qua Hán Việt, câu nhớ và ôn tập thông minh.',
};

export const viewport: Viewport = { themeColor: '#F6F1E7' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

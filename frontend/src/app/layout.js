import "./globals.css"

export const metadata = {
  title: "CyberGuard",
  description:
    "CyberGuard analyzes password strength, detects patterns, estimates crack time, and suggests stronger alternatives."
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}

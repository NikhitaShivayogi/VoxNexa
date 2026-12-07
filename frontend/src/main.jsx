import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const validPaths = ['/', '/index.html']
const currentPath = window.location.pathname

if (!validPaths.includes(currentPath)) {
  // Show a clean 404 page for unknown URLs
  document.title = 'Page Not Found — VoxNexa'
  document.getElementById('root').innerHTML = `
    <div style="
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #0d0d0f;
      color: #fff;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      text-align: center;
      padding: 20px;
    ">
      <div style="font-size: 72px; margin-bottom: 16px;">404</div>
      <h1 style="font-size: 24px; font-weight: 700; margin: 0 0 12px 0; color: #fff;">Page Not Found</h1>
      <p style="font-size: 15px; color: #94a3b8; margin: 0 0 32px 0;">
        The page <strong style="color:#f97316">${currentPath}</strong> does not exist.
      </p>
      <a href="/" style="
        display: inline-block;
        background: #f97316;
        color: #fff;
        text-decoration: none;
        padding: 12px 28px;
        border-radius: 8px;
        font-weight: 600;
        font-size: 15px;
      ">Go to VOXNexa Store</a>
      <p style="margin-top: 24px; font-size: 13px; color: #64748b;">
        Looking for the admin panel? Visit <a href="/admin.html" style="color:#f97316;">/admin.html</a>
      </p>
    </div>
  `
} else {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

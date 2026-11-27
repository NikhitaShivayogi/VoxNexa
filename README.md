# 🛒 VoxNexa - AI-Powered Voice Commerce Platform

**VoxNexa** is a modern e-commerce platform with AI-powered voice shopping capabilities. Built with accessibility in mind, it allows customers to browse, search, and purchase products using natural voice commands or traditional text input.

---

## 📋 Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Project Structure](#project-structure)
4. [Getting Started](#getting-started)
5. [Configuration](#configuration)
6. [Usage Guide](#usage-guide)
7. [Admin Panel](#admin-panel)
8. [API Documentation](#api-documentation)
9. [Development](#development)
10. [Troubleshooting](#troubleshooting)
11. [Contributing](#contributing)
12. [License](#license)

---

## ✨ Features

### 🎤 Customer Features

- **Voice-First Shopping** - Browse and shop using natural voice commands via Browser Web Speech API
- **AI Shopping Assistant** - Powered by Google Gemini for intelligent product recommendations
- **Smart Product Search** - RAG (Retrieval-Augmented Generation) with vector embeddings
- **Multi-Category Catalog** - Electronics, Clothing, Home & Kitchen, Education, and more
- **User Accounts** - Registration, login, profile management
- **Shopping Cart** - Add, remove, update quantities
- **Order Management** - Place orders, track status, view history
- **Responsive Design** - Works seamlessly on desktop, tablet, and mobile

### 🎯 Admin Features

- **Professional Dashboard** - Real-time analytics and insights
- **Product Management** - Full CRUD with image upload, stock control, advanced filters
- **Order Management** - Complete fulfillment workflow (Order placed → Processing → Shipped → Delivered)
- **Customer Insights** - View purchase history, spending patterns, customer analytics
- **Inventory Alerts** - Low stock and out-of-stock warnings
- **Advanced Search & Filters** - Multi-criteria search and sorting
- **Modern UI/UX** - Dark theme, smooth animations, responsive design

### 🤖 AI Capabilities

- **Gemini 3.5-Flash LLM** - Natural language understanding and conversational responses
- **Voice-to-Text** - Browser Speech Recognition (Chrome ASR model)
- **Text-to-Voice** - Browser Speech Synthesis (Chrome WaveNet model)
- **Semantic Search** - Text-Embedding-004 model for RAG-based product search
- **Context-Aware Responses** - AI remembers conversation context and page state

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|------------|---------|
| **React 19** | Modern UI library with hooks |
| **Vite 8** | Fast build tool and dev server |
| **Lucide Icons** | Beautiful, consistent icons |
| **Web Speech API** | Browser-native voice recognition |
| **CSS3** | Custom styling with animations |

### Backend

| Technology | Purpose |
|------------|---------|
| **FastAPI** | High-performance Python web framework |
| **Python 3.8+** | Backend language |
| **Motor** | Async MongoDB driver |
| **Uvicorn** | ASGI server |
| **Pydantic** | Data validation |
| **Python-Jose** | JWT token handling |
| **Bcrypt** | Password hashing |

### AI & Database

| Technology | Purpose |
|------------|---------|
| **Google Gemini 3.5-Flash** | FREE LLM for conversational AI |
| **Text-Embedding-004** | FREE vector embeddings for semantic search |
| **Browser Speech Recognition** | Built-in voice-to-text (Chrome ASR) |
| **Browser Speech Synthesis** | Built-in text-to-voice (Chrome WaveNet) |
| **MongoDB** | NoSQL database |
| **RAG Architecture** | Semantic product search with embeddings |

### Key Advantages

- ✅ **100% FREE AI** - No OpenAI costs, uses Google Gemini
- ✅ **No WebRTC Costs** - Browser Web Speech API instead of paid services
- ✅ **Fast & Modern** - React 19, Vite 8, FastAPI
- ✅ **Fully Async** - Non-blocking I/O throughout
- ✅ **Type Safe** - Pydantic schemas, TypeScript-like validation

---

## 🧠 AI Models Used

| Model | Type | Provider | Purpose | Configuration |
|-------|------|----------|---------|----------------|
| **`gemini-3.5-flash`** | LLM | Google Gemini | Chat & Q&A | `.env`: `GEMINI_MODEL` |
| **`models/text-embedding-004`** | Embedding | Google Gemini | Embeddings | `.env`: `GEMINI_EMBEDDING_MODEL` (legacy configured ID; see [MODELS_USED.md](./MODELS_USED.md)) |
| **Chrome Speech Recognition** | ASR | Browser Built-in | Voice → Text | Automatic |
| **Chrome Speech Synthesis** | TTS | Browser Built-in | Text → Voice | Automatic |

Google model availability and pricing depend on the API account and model. Browser speech implementations vary by browser.

---

## 📁 Project Structure

```
VoxNexa/
├── frontend/                    # React frontend
│   ├── src/
│   │   ├── admin/              # Admin panel
│   │   │   ├── AdminApp.jsx    # Main admin component
│   │   │   ├── admin.css       # Admin styling
│   │   │   └── admin-main.jsx  # Admin entry point
│   │   ├── assets/             # Images and static files
│   │   ├── pages/              # Customer pages
│   │   │   ├── CartPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── ProfilePage.jsx
│   │   │   └── ForgotPasswordPage.jsx
│   │   ├── App.jsx             # Main customer app
│   │   ├── App.css             # Customer styling
│   │   ├── index.css           # Global styles
│   │   └── main.jsx            # Customer entry point
│   ├── public/                 # Public assets
│   ├── index.html              # Customer app entry
│   ├── admin.html              # Admin panel entry
│   ├── package.json            # Node dependencies
│   └── vite.config.js          # Vite configuration
│
├── backend/                     # FastAPI backend
│   ├── app/
│   │   ├── services/           # Business logic
│   │   │   ├── gemini_service.py    # Gemini AI integration
│   │   │   ├── rag_service.py       # Vector search
│   │   │   ├── tools.py             # AI function tools
│   │   │   └── tool_executor.py     # Tool execution
│   │   ├── routers/            # API route modules
│   │   ├── main.py             # FastAPI app & endpoints
│   │   ├── config.py           # Configuration
│   │   ├── db.py               # MongoDB connection
│   │   └── schemas.py          # Pydantic models
│   ├── admin/                  # Admin CLI scripts and account guide
│   │   ├── create_admin.py     # Create admin account
│   │   ├── list_admins.py      # List all admins
│   │   ├── delete_admin.py     # Delete admins
│   │   ├── reset_admin_password.py  # Reset password
│   │   └── CREATE_ADMIN_ACCOUNT.md  # Admin account guide
│   ├── uploads/                # Product image uploads
│   ├── requirements.txt        # Python dependencies
│   └── .venv/                  # Python virtual environment
│
├── .env                        # Environment variables (DO NOT COMMIT)
├── .env.example                # Example environment config
├── .gitignore                  # Git ignore rules
├── start-dev.ps1               # PowerShell start script
└── README.md                   # This file
```

---

## 🚀 Getting Started

### Prerequisites

Before you begin, ensure you have:

- ✅ **Node.js** (v16 or higher) - [Download](https://nodejs.org/)
- ✅ **Python** (v3.8 or higher) - [Download](https://www.python.org/)
- ✅ **MongoDB** (Local or Cloud) - [Download](https://www.mongodb.com/try/download/community) or use [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
- ✅ **Git** (Optional) - For cloning the repository

**Check Your System:**
```powershell
# Verify installations
node --version        # Should show v16.0.0 or higher
python --version      # Should show Python 3.8 or higher
mongod --version      # Should show MongoDB version (if local)
```

---

### Step 1: Clone or Download the Project

**Option A: Clone with Git**
```powershell
git clone https://github.com/yourusername/voxnexa.git
cd VoxNexa
```

**Option B: Download ZIP**
1. Download ZIP from GitHub
2. Extract to desired location (e.g., `C:\Users\YourName\Desktop\VoxNexa`)
3. Open PowerShell in that folder

---

### Step 2: Install Dependencies

#### Frontend Dependencies

Open PowerShell in the VoxNexa directory:

```powershell
# Navigate to frontend folder
cd frontend

# Install all npm packages
npm install

# Wait for installation to complete (may take 2-3 minutes)

# Go back to root
cd ..
```

**Expected Output:**
```
added 245 packages, and audited 246 packages in 2m
```

#### Backend Dependencies

```powershell
# Navigate to backend folder
cd backend

# Create Python virtual environment
python -m venv .venv

# Activate virtual environment (IMPORTANT!)
.\.venv\Scripts\Activate.ps1

# Your prompt should now show (.venv) at the start

# Install Python packages
pip install -r requirements.txt

# Wait for installation to complete (may take 3-5 minutes)

# Go back to root
cd ..
```

**Expected Output:**
```
Successfully installed fastapi-0.109.0 motor-3.3.2 ...
```

**Troubleshooting:**
- If activation fails, run: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`
- If pip fails, try: `python -m pip install --upgrade pip` then retry

---

### Step 3: Set Up MongoDB

#### Option A: Local MongoDB (Recommended for Development)

**Install MongoDB:**
1. Download MongoDB Community Edition from [mongodb.com](https://www.mongodb.com/try/download/community)
2. Install with default settings
3. MongoDB should auto-start as a Windows service

**Verify MongoDB is Running:**
```powershell
# Check if MongoDB service is running
Get-Service MongoDB

# Should show Status: Running

# OR manually start MongoDB
net start MongoDB
```

**Connect to MongoDB:**
```powershell
# Open MongoDB shell
mongosh

# Should connect to: mongodb://127.0.0.1:27017

# Create database (will be created automatically on first use)
use voxnexa

# Exit shell
exit
```

#### Option B: MongoDB Atlas (Cloud - Free Tier)

1. Go to [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
2. Create free account
3. Create a free cluster (M0)
4. Click "Connect" → "Connect your application"
5. Copy connection string (looks like: `mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/`)
6. Replace `<password>` with your password
7. Use this in `.env` file

---

### Step 4: Configure Environment Variables

#### Create `.env` File

In the **root folder** (VoxNexa), create a `.env` file:

```powershell
# Copy example file
Copy-Item .env.example .env

# OR create manually
New-Item -Path .env -ItemType File
```

#### Edit `.env` File

Open `.env` in any text editor and configure:

```env
# ========================
# MongoDB Configuration
# ========================
# For local MongoDB:
MONGODB_URI=mongodb://localhost:27017

# For MongoDB Atlas (cloud):
# MONGODB_URI=mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/

# Database name
ECHO_MONGODB_DB=voxnexa

# ========================
# Google Gemini API
# ========================
GEMINI_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
GEMINI_MODEL=gemini-3.5-flash
GEMINI_EMBEDDING_MODEL=models/text-embedding-004

# ========================
# JWT Security
# ========================
# Generate a random string (32+ characters)
JWT_SECRET=my-super-secret-jwt-key-change-this-in-production-123456789
JWT_ALGORITHM=HS256

# ========================
# Frontend Configuration
# ========================
FRONTEND_ORIGIN=http://localhost:5173
```

#### Get Free Gemini API Key

1. **Visit:** https://aistudio.google.com/app/apikey
2. **Sign in** with Google account
3. **Click:** "Create API Key" button
4. **Copy** the generated key (starts with `AIza`)
5. **Paste** into `.env` file as `GEMINI_API_KEY`

**Important:** Keep your API key private! Never commit `.env` to Git.

---

### Step 5: Start MongoDB (if using local)

```powershell
# Check if MongoDB service is running
Get-Service MongoDB

# If not running, start it:
net start MongoDB

# OR run manually:
mongod --dbpath C:\data\db
```

---

### Step 6: Start the Application

You have **two options** to start both frontend and backend:

#### Option A: Quick Start Script (Easiest)

```powershell
# From VoxNexa root directory
.\start-dev.ps1
```

This will:
- ✅ Start backend on port 8000
- ✅ Start frontend on port 5173
- ✅ Open both in separate windows

#### Option B: Manual Start (More Control)

**Open TWO separate PowerShell windows:**

**Terminal 1 - Backend:**
```powershell
# Navigate to backend
cd C:\Users\YourName\Desktop\VoxNexa\backend

# Activate virtual environment
.\.venv\Scripts\Activate.ps1

# Start FastAPI server
python -m uvicorn app.main:app --port 8000 --reload

# Wait for: "Application startup complete"
# Keep this terminal running!
```

**Terminal 2 - Frontend:**
```powershell
# Navigate to frontend
cd C:\Users\YourName\Desktop\VoxNexa\frontend

# Start Vite dev server
npm run dev

# Wait for: "Local: http://localhost:5173/"
# Keep this terminal running!
```

---

### Step 7: Verify Installation

#### Check Backend

1. Open browser: http://localhost:8000/health
2. Should show: `{"status":"healthy"}`
3. Open: http://localhost:8000/docs
4. Should see interactive API documentation

#### Check Frontend

1. Open browser: http://localhost:5173
2. Should see VoxNexa customer store
3. Open: http://localhost:5173/admin.html
4. Should see admin panel

---

### Step 8: Create Admin Account (First Time Only)

To access the admin panel, create an admin account:

```powershell
# Navigate to backend
cd backend

# Activate virtual environment (if not already active)
.\.venv\Scripts\Activate.ps1

# Run admin creation script
python admin/create_admin.py

# Follow the prompts for email, password, and admin name.
# The password is hidden while typing; use a strong password.
```

**Success:** The script confirms that the admin account was created.

---

### Step 9: Add Products Through the Admin Panel

The store has no default or sample products. Sign in to the Admin Panel and add products; saved products will appear in the customer store.

---

### Step 10: Test the System

#### Test Customer Store

1. **Go to:** http://localhost:5173
2. **Click microphone** icon (allow permissions)
3. **Say:** "Show me [a product you added in the Admin Panel]"
4. **Should see:** The matching product list
5. **Try:** "Tell me about option 1"
6. **Should hear:** Full product details

#### Test Admin Panel

1. **Go to:** http://localhost:5173/admin.html
2. **Login** with admin credentials
3. **View:** Dashboard with analytics
4. **Navigate:** Products, Orders, Customers tabs
5. **Try:** Adding a new product

---

### Access Points Summary

Once everything is running:

| Service | URL | Purpose |
|---------|-----|---------|
| 🛒 **Customer Store** | http://localhost:5173 | Main shopping interface |
| 👨‍💼 **Admin Panel** | http://localhost:5173/admin.html | Product/order management |
| 📚 **API Docs** | http://localhost:8000/docs | Interactive API documentation |
| ❤️ **Health Check** | http://localhost:8000/health | Backend status |
| 📊 **Redoc** | http://localhost:8000/redoc | Alternative API docs |

---

### Quick Start Commands Reference

```powershell
# Start everything (from root)
.\start-dev.ps1

# OR start manually:

# Backend (Terminal 1)
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --port 8000 --reload

# Frontend (Terminal 2)
cd frontend
npm run dev

# Admin tools (backend folder, venv active)
python admin/create_admin.py        # Create admin
python admin/list_admins.py         # List admins
```

---

### Stopping the Application

```powershell
# Press Ctrl+C in each terminal window
# Or close the terminal windows

# To stop MongoDB service (if needed)
net stop MongoDB
```

---

## ⚙️ Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017` | Yes |
| `ECHO_MONGODB_DB` | Database name | `voxnexa` | Yes |
| `GEMINI_API_KEY` | Google Gemini API key | - | Yes |
| `GEMINI_MODEL` | Gemini chat model ID | `gemini-3.5-flash` | Yes |
| `GEMINI_EMBEDDING_MODEL` | Embedding model | `models/text-embedding-004` | Yes |
| `JWT_SECRET` | Secret for JWT tokens | - | Yes |
| `JWT_ALGORITHM` | JWT algorithm | `HS256` | No |
| `FRONTEND_ORIGIN` | Frontend URL for CORS | `http://localhost:5173` | Yes |

### MongoDB Setup

**Local MongoDB:**
```powershell
# Install MongoDB Community Edition
# Start MongoDB service
mongod --dbpath C:\data\db
```

**MongoDB Atlas (Cloud):**
1. Create free account at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a cluster
3. Get connection string
4. Update `MONGODB_URI` in `.env`

### Port Configuration

Default ports:
- **Frontend**: 5173 (or 5174, 5175 if 5173 is in use)
- **Backend**: 8000

To change backend port, modify the start command:
```powershell
uvicorn app.main:app --port 8080 --reload
```

---

## 📖 Usage Guide

### For Customers

#### 1. Voice Shopping

**Enable Microphone:**
- Click the microphone button or tap the voice icon
- Allow microphone permissions in your browser
- Speak naturally: "Show me wireless headphones"

**Voice Commands Examples:**
```
✓ "Show headphones under 2000 rupees"
✓ "I need a notebook for school"
✓ "What electronics do you have?"
✓ "Add this to my cart"
✓ "Show my cart"
✓ "Place order"
```

#### 2. Text Shopping

- Type in the search box
- Browse categories
- Filter and sort products
- Click "Add to Cart"

#### 3. Account Management

**Register:**
- Click "Sign In" → "Create account"
- Fill name, email, password
- Submit

**Login:**
- Click "Sign In"
- Enter credentials

**Profile:**
- Click "Account" after login
- Update profile information
- View order history

#### 4. Checkout

1. Add products to cart
2. Click shopping bag icon
3. Review items
4. Click "Checkout"
5. Enter delivery address
6. Confirm order

### For Administrators

See **[CREATE_ADMIN_ACCOUNT.md](backend/admin/CREATE_ADMIN_ACCOUNT.md)** for admin account creation instructions.

**Quick Start:**
1. Go to: http://localhost:5173/admin.html
2. Create master admin (first time)
3. Log in
4. Manage products, orders, customers

---

## 👨‍💼 Admin Panel

### Features Overview

| Feature | Description |
|---------|-------------|
| **Dashboard** | Real-time revenue, orders, products, customers analytics |
| **Products** | Add, edit, delete products with images and stock management |
| **Orders** | Process orders through complete fulfillment workflow |
| **Customers** | View customer database with purchase history and insights |
| **Inventory** | Low stock alerts and quick stock adjustments |
| **Search** | Advanced multi-criteria search across all sections |
| **Filters** | Filter by category, status, date range, stock level |

### Admin Account Management

**Create First Admin:**
```powershell
cd backend
.\.venv\Scripts\python.exe admin/create_admin.py
```

**List All Admins:**
```powershell
.\.venv\Scripts\python.exe admin/list_admins.py
```

**Delete Admin:**
```powershell
.\.venv\Scripts\python.exe admin/delete_admin.py
```

**Reset Password:**
```powershell
.\.venv\Scripts\python.exe admin/reset_admin_password.py
```

**Add Products:** Sign in to the Admin Panel and create products there. The store does not load sample/default products.

For detailed admin documentation, see: **[CREATE_ADMIN_ACCOUNT.md](backend/admin/CREATE_ADMIN_ACCOUNT.md)**

---

## 📡 API Documentation

### Authentication Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/register` | Create customer account |
| POST | `/api/login` | Customer login |
| GET | `/api/profile` | Get user profile |
| PUT | `/api/profile` | Update user profile |

### Product Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List products with filters |
| GET | `/api/products/{id}` | Get single product |
| POST | `/api/admin/products` | Create product (admin) |
| PUT | `/api/admin/products/{id}` | Update product (admin) |
| DELETE | `/api/admin/products/{id}` | Delete product (admin) |

### Order Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/orders` | Create order |
| GET | `/api/orders` | Get user orders |
| GET | `/api/orders/{id}` | Get order details |
| GET | `/api/admin/orders` | List all orders (admin) |
| PUT | `/api/admin/orders/{id}/status` | Update order status (admin) |

### AI Chat Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat` | Send message to AI assistant |
| POST | `/api/chat/feedback` | Submit feedback on AI response |

### Admin Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/status` | Check if admin setup needed |
| POST | `/api/admin/setup` | Create master admin |
| POST | `/api/admin/login` | Admin login |
| GET | `/api/admin/overview` | Dashboard analytics |
| GET | `/api/admin/customers` | List customers with insights |

### Interactive API Documentation

Visit http://localhost:8000/docs for full interactive API documentation with:
- ✅ Try-it-out feature
- ✅ Request/response schemas
- ✅ Authentication testing
- ✅ Code examples

---

## 🔧 Development

### Frontend Development

**Run Dev Server:**
```powershell
cd frontend
npm run dev
```

**Build for Production:**
```powershell
npm run build
```

**Preview Production Build:**
```powershell
npm run preview
```

**Lint Code:**
```powershell
npm run lint
```

### Backend Development

**Run with Auto-Reload:**
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

**Run on Different Port:**
```powershell
uvicorn app.main:app --port 8080 --reload
```

**Check Dependencies:**
```powershell
pip list
```

**Update Dependencies:**
```powershell
pip install --upgrade -r requirements.txt
```

### Database Management

**Connect to MongoDB:**
```powershell
mongosh mongodb://localhost:27017/voxnexa
```

**Common MongoDB Commands:**
```javascript
// Show collections
show collections

// Count products
db.products.countDocuments()

// Find all products
db.products.find()

// Find admins
db.users.find({ role: "admin" })

// Delete all products (careful!)
db.products.deleteMany({})
```

### Testing AI Features

**Test Gemini Connection:**
```powershell
cd backend
.\.venv\Scripts\python.exe test_gemini.py
```

**List Available Models:**
```powershell
.\.venv\Scripts\python.exe list_models.py
```

**List Embedding Models:**
```powershell
.\.venv\Scripts\python.exe list_embedding_models.py
```

---

## 🐛 Troubleshooting

### Common Issues

#### Frontend Won't Start

**Problem:** `Port 5173 is in use`

**Solution:**
- Kill the process using port 5173
- Or Vite will automatically use port 5174, 5175, etc.

```powershell
# Find process on port 5173
netstat -ano | findstr :5173

# Kill process (replace PID)
taskkill /PID <PID> /F
```

#### Backend Connection Error

**Problem:** `Connection refused on port 8000`

**Solution:**
- Check if backend is running
- Verify MongoDB is accessible
- Check `.env` configuration

```powershell
# Check if port 8000 is in use
netstat -ano | findstr :8000

# Test MongoDB connection
mongosh mongodb://localhost:27017
```

#### MongoDB Connection Failed

**Problem:** `MongoServerError: Connection refused`

**Solution 1:** Start MongoDB
```powershell
# Windows
net start MongoDB

# Or start manually
mongod --dbpath C:\data\db
```

**Solution 2:** Check MongoDB URI in `.env`

#### Gemini API Error

**Problem:** `Invalid API key` or `HTTP 400`

**Solution:**
1. Verify API key is correct in `.env`
2. Check key has proper permissions
3. Check `GEMINI_MODEL` is set as intended; see [MODELS_USED.md](./MODELS_USED.md) for the configured model ID.
4. Try regenerating API key at https://aistudio.google.com/app/apikey

#### Voice Not Working

**Problem:** Microphone permission denied

**Solution:**
1. Check browser permissions (click lock icon in address bar)
2. Use HTTPS or localhost (HTTP only works on localhost)
3. Allow microphone access when prompted
4. Check browser compatibility (Chrome, Edge, Safari recommended)

#### Admin Panel Not Loading

**Problem:** Shows customer page instead of admin

**Solution:**
- Ensure you're accessing `/admin.html` not just `/`
- Correct URLs:
  - ✅ `http://localhost:5173/admin.html`
  - ❌ `http://localhost:5173/admin`

#### Products Not Visible in the Store

**Problem:** Products added in the Admin Panel don't appear in the customer store

**Solution:**
1. Confirm the product was saved in the Admin Panel
2. Refresh the customer store so it reloads the catalog from the database
3. Check the backend and MongoDB logs if the product is still missing

### Getting Help

If you encounter issues not covered here:

1. Check the **API logs** in backend terminal
2. Check **browser console** for frontend errors (F12)
3. Review **MongoDB logs** for database issues
4. Verify **all environment variables** are set correctly
5. Ensure **all dependencies** are installed

---

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        VoxNexa System                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐         ┌──────────────┐                 │
│  │   Customer   │◄───────►│    Admin     │                 │
│  │   Frontend   │         │   Frontend   │                 │
│  │  (React 19)  │         │  (React 19)  │                 │
│  └──────┬───────┘         └──────┬───────┘                 │
│         │                        │                          │
│         │ REST API               │ REST API                 │
│         │                        │                          │
│  ┌──────▼────────────────────────▼───────┐                 │
│  │         FastAPI Backend               │                 │
│  │  ┌─────────────────────────────────┐  │                 │
│  │  │  Authentication & Authorization  │  │                 │
│  │  └─────────────────────────────────┘  │                 │
│  │  ┌─────────────────────────────────┐  │                 │
│  │  │      Product Management         │  │                 │
│  │  └─────────────────────────────────┘  │                 │
│  │  ┌─────────────────────────────────┐  │                 │
│  │  │      Order Management           │  │                 │
│  │  └─────────────────────────────────┘  │                 │
│  │  ┌─────────────────────────────────┐  │                 │
│  │  │      AI Chat Service            │  │                 │
│  │  │  ┌──────────┐  ┌──────────┐    │  │                 │
│  │  │  │  Gemini  │  │   RAG    │    │  │                 │
│  │  │  │   LLM    │  │  Search  │    │  │                 │
│  │  │  └──────────┘  └──────────┘    │  │                 │
│  │  └─────────────────────────────────┘  │                 │
│  └────────────────┬──────────────────────┘                 │
│                   │                                         │
│            ┌──────▼──────┐         ┌──────────────┐        │
│            │   MongoDB   │         │Google Gemini │        │
│            │  Database   │         │  API (FREE)  │        │
│            └─────────────┘         └──────────────┘        │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

**Customer Shopping:**
```
Customer → Voice/Text Input → React App → FastAPI → Gemini AI → RAG Search → MongoDB → Products → Response → Customer
```

**Admin Management:**
```
Admin → Admin Panel → Authentication → FastAPI → MongoDB → CRUD Operations → Updated Data → Admin Panel
```

### AI Architecture

**RAG (Retrieval-Augmented Generation):**
1. User query → Text embedding (text-embedding-004)
2. Vector search in MongoDB
3. Retrieve relevant products
4. Pass to Gemini with context
5. Generate intelligent response

---

## 🤝 Contributing

Contributions are welcome! Here's how you can help:

### Reporting Bugs

1. Check existing issues first
2. Create detailed bug report with:
   - Steps to reproduce
   - Expected behavior
   - Actual behavior
   - Screenshots if applicable
   - System information

### Suggesting Features

1. Open an issue with `[Feature Request]` prefix
2. Describe the feature and use case
3. Explain why it would be valuable

### Pull Requests

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

### Code Style

- **Frontend:** Follow React best practices, use functional components
- **Backend:** Follow PEP 8 for Python code
- **Commits:** Use clear, descriptive commit messages
- **Documentation:** Update docs for new features

---

## 📄 License

This project is licensed under the MIT License - see below for details:

```
MIT License

Copyright (c) 2026 VoxNexa

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 📚 Additional Documentation

- **[CREATE_ADMIN_ACCOUNT.md](backend/admin/CREATE_ADMIN_ACCOUNT.md)** - Complete guide for admin account creation and management

---

## 🌟 Key Highlights

✨ **Google Gemini 3.5-Flash** - FREE LLM for intelligent conversations  
🎤 **Chrome Speech APIs** - Built-in voice recognition & synthesis (no API costs)  
🔍 **Text-Embedding-004** - FREE semantic search model  
🚀 **Modern Stack** - React 19, Vite 8, FastAPI, MongoDB  
🎨 **Professional UI** - Clean design with dark theme admin panel  
🔒 **Secure** - JWT auth, bcrypt passwords, role-based access  
📱 **Responsive** - Works on all devices  
🤖 **AI-Powered** - Gemini LLM + RAG for intelligent recommendations  
♿ **Accessible** - Voice-first design for all users  

---

## 🙏 Acknowledgments

- **Google Gemini** - For providing free, powerful AI capabilities
- **FastAPI** - For the amazing Python web framework
- **React** - For the excellent UI library
- **MongoDB** - For flexible, scalable database
- **Lucide** - For beautiful icons
- **Open Source Community** - For all the tools and libraries

---

## 📧 Support

Need help? Check these resources:

- **Documentation:** Read the guides in this repository
- **API Docs:** http://localhost:8000/docs (when backend is running)
- **Issues:** Report bugs or request features on GitHub
- **Discussions:** Ask questions in GitHub Discussions

---

## 🎯 Roadmap

Future enhancements planned:

- [ ] Payment gateway integration
- [ ] Email notifications
- [ ] Product reviews and ratings
- [ ] Wishlist functionality
- [ ] Multi-language support
- [ ] Analytics dashboard improvements
- [ ] Bulk product import/export
- [ ] Order tracking with delivery updates
- [ ] Customer support chat
- [ ] Mobile app (React Native)

---

<div align="center">

**Built with ❤️ for accessible e-commerce**

**VoxNexa** - Shop with your voice, manage with ease

[⭐ Star this repo](https://github.com/yourusername/voxnexa) | [🐛 Report Bug](https://github.com/yourusername/voxnexa/issues) | [✨ Request Feature](https://github.com/yourusername/voxnexa/issues)

</div>

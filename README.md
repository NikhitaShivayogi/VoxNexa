# VoxNexa - AI Voice Shopping

VoxNexa is an e-commerce platform where customers shop using voice commands or text. Place orders, track them, and manage your profile—all with AI-powered voice assistance.

## Features

- **Voice Shopping** - Browse and buy using voice commands
- **AI Assistant** - Google Gemini-powered product recommendations
- **Smart Search** - Find products by voice or text
- **Shopping Cart** - Add items, view totals, place orders
- **Order Tracking** - Check order status and history
- **Mobile Responsive** - Works on phones, tablets, and desktops
- **Admin Dashboard** - Manage products, orders, and customers

## Prerequisites

- Python 3.8 or later
- Node.js 16 or later
- MongoDB (local or cloud)
- Google Gemini API key (free tier available)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd VOXNexa
   ```

2. **Set up the backend**
   ```bash
   cd backend
   python -m venv venv
   # On Windows: venv\Scripts\activate
   # On macOS/Linux: source venv/bin/activate
   pip install -r requirements.txt
   ```

3. **Configure environment**
   Create a `.env` file in the `backend` folder:
   ```
   MONGODB_URL=mongodb+srv://username:password@cluster.mongodb.net/voxnexa
   GEMINI_API_KEY=your-google-gemini-api-key
   JWT_SECRET_KEY=your-secret-key
   ```

4. **Set up the frontend**
   ```bash
   cd ../frontend
   npm install
   ```

5. **Start the backend**
   ```bash
   cd backend
   python -m uvicorn app.main:app --reload
   ```
   The backend runs at `http://localhost:8000`

6. **Start the frontend** (in a new terminal)
   ```bash
   cd frontend
   npm run dev
   ```
   The frontend runs at `http://localhost:5173`

## How to Use

### Customer Shopping

1. Open the app in your browser
2. Click the microphone icon to speak, or type in the search box
3. Browse products or say "show me [product type]"
4. Add items to your cart
5. Proceed to checkout and place your order
6. Track your order from your profile

### Admin Dashboard

1. Log in as an admin user
2. Access the dashboard to:
   - Add, edit, or remove products
   - Manage orders and customer information
   - View sales analytics

## Verification

To verify the app is working:

1. Open the frontend URL in your browser
2. Try a voice search: click the microphone and say "show me headphones"
3. Verify products appear on the screen
4. Add an item to your cart
5. Check the cart shows the product and total price

## Troubleshooting

**Backend not connecting?**
- Verify MongoDB is running and the connection string is correct in `.env`
- Check your Gemini API key is valid
- Run `python -m uvicorn app.main:app --reload` and look for errors

**Voice not working?**
- Use Chrome, Edge, or another browser that supports Web Speech API
- Allow microphone access when prompted
- Check your microphone is connected

**Products not loading?**
- Clear your browser cache
- Restart both backend and frontend
- Verify MongoDB has sample data

## Getting Help

If you encounter issues:
1. Check the error message in your browser console (F12)
2. Check the backend logs in your terminal
3. Verify all prerequisites are installed
4. Ensure `.env` file is in the correct location with correct values

## Tech Stack

- **Frontend**: React 19, Vite, Lucide Icons
- **Backend**: FastAPI, Python
- **Database**: MongoDB
- **AI**: Google Gemini 3.5-Flash, Web Speech API
